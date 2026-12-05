export const DEFAULTS = {
  offense: 0.6,
  defense: 0.7,
  luck: 0,
  rounding: "straight",
  guard: true,
  multiplier: 3,
};

const EPS = 1e-9;

export function roundHalfUp(v) {
  return Math.floor(v + 0.5 + EPS);
}

export function roundHalfDown(v) {
  return Math.ceil(v - 0.5 - EPS);
}

function binomial(n, p) {
  const out = new Array(n + 1).fill(0);
  if (p <= 0) return (out[0] = 1), out;
  if (p >= 1) return (out[n] = 1), out;
  const logFact = [0];
  for (let i = 1; i <= n; i++) logFact[i] = logFact[i - 1] + Math.log(i);
  const lp = Math.log(p), lq = Math.log(1 - p);
  for (let k = 0; k <= n; k++) out[k] = Math.exp(logFact[n] - logFact[k] - logFact[n - k] + k * lp + (n - k) * lq);
  return out;
}

export function killDistribution(armies, rate, settings) {
  const { luck, rounding } = settings;
  const dist = new Map();
  const add = (k, pr) => pr > 0 && dist.set(k, (dist.get(k) || 0) + pr);
  const expected = armies * rate;
  const rolls = luck > 0 ? binomial(armies, rate) : [1];
  rolls.forEach((pr, k) => {
    const v = luck > 0 ? luck * k + (1 - luck) * expected : expected;
    if (rounding === "weighted") {
      const lo = Math.floor(v + EPS);
      const frac = Math.max(0, v - lo);
      add(lo, pr * (1 - frac));
      add(lo + 1, pr * frac);
    } else {
      add(roundHalfUp(v), pr);
    }
  });
  return dist;
}

export function afterOrders(remaining, marked, percent, settings) {
  const guard = settings.guard ? 1 : 0;
  const free = Math.max(0, remaining - marked - guard);
  const moved = Math.max(0, roundHalfDown((percent / 100) * free));
  const stay = remaining - moved;
  return { free, moved, stay, blockade: roundHalfDown(stay * settings.multiplier) };
}

export function battle(stack, attackers, settings = DEFAULTS) {
  const guard = settings.guard ? 1 : 0;
  if (!attackers) return [{ prob: 1, lost: false, remaining: stack }];
  const onDefenders = killDistribution(attackers, settings.offense, settings);
  const onAttackers = killDistribution(stack, settings.defense, settings);
  const merged = new Map();
  for (const [kd, pd] of onDefenders) {
    for (const [ka, pa] of onAttackers) {
      const prob = pd * pa;
      const attackersLeft = attackers - Math.min(ka, attackers);
      let remaining = Math.max(0, stack - kd);
      const lost = remaining === 0 && attackersLeft > 0;
      if (remaining === 0 && !lost && guard) remaining = 1;
      const key = lost ? "lost" : remaining;
      const prev = merged.get(key);
      merged.set(key, { prob: (prev ? prev.prob : 0) + prob, lost, remaining: lost ? 0 : remaining });
    }
  }
  return [...merged.values()];
}

function applyOrders(results, stack, marked, percent, settings) {
  const guard = settings.guard ? 1 : 0;
  const mark = Math.min(marked, Math.max(0, stack - guard));
  return results.map((o) =>
    o.lost ? { ...o, free: 0, moved: 0, stay: 0, blockade: 0 } : { ...o, ...afterOrders(o.remaining, mark, percent, settings) },
  );
}

export function outcome(stack, attackers, marked, percent, settings = DEFAULTS) {
  return applyOrders(battle(stack, attackers, settings), stack, marked, percent, settings);
}

function mostLikely(outcomes) {
  return outcomes.reduce((a, b) => (b.prob > a.prob ? b : a));
}

export function solve(stack, attackers, wantUnattacked, wantAttacked, settings = DEFAULTS) {
  const guard = settings.guard ? 1 : 0;
  const calmBattle = battle(stack, 0, settings);
  const hitLikely = [mostLikely(battle(stack, attackers, settings))];
  let best = null;
  for (let marked = 0; marked <= Math.max(0, stack - guard); marked++) {
    for (let percent = 0; percent <= 100; percent++) {
      const calm = applyOrders(calmBattle, stack, marked, percent, settings)[0].stay;
      const hit = applyOrders(hitLikely, stack, marked, percent, settings)[0];
      const hitMiss = !attackers ? 0 : hit.lost ? 1e6 : Math.abs(hit.stay - wantAttacked);
      const miss = Math.abs(calm - wantUnattacked) + hitMiss;
      if (!best || miss < best.miss) best = { marked, percent, miss, calm, hit: hit.lost ? null : hit.stay };
      if (miss === 0) return best;
    }
  }
  return best;
}

export function summarize(outcomes) {
  const kept = outcomes.filter((o) => !o.lost);
  const lostProb = outcomes.filter((o) => o.lost).reduce((s, o) => s + o.prob, 0);
  if (!kept.length) return { lostProb, min: null, max: null, likely: null };
  const stays = kept.map((o) => o.stay);
  const likely = mostLikely(kept);
  return { lostProb, min: Math.min(...stays), max: Math.max(...stays), likely: likely.stay, likelyBlockade: likely.blockade, likelyProb: likely.prob };
}
