import { killDistribution, roundHalfUp } from "../blockade/blockade.js";

export const DEFAULTS = {
  offense: 0.6,
  defense: 0.7,
  luck: 0,
  rounding: "straight",
};

export const MAX_ATTACKERS = 5000;
const EPS = 1e-9;

function atLeast(dist, n) {
  let p = 0;
  for (const [k, pr] of dist) if (k >= n) p += pr;
  return p;
}

function below(dist, n) {
  let p = 0;
  for (const [k, pr] of dist) if (k < n) p += pr;
  return p;
}

function killRange(armies, rate, settings) {
  const expected = armies * rate;
  const ends = settings.luck > 0 ? [rate >= 1 ? armies : 0, rate <= 0 ? 0 : armies] : [expected, expected];
  const [lo, hi] = ends.map((k) => settings.luck * k + (1 - settings.luck) * expected);
  if (settings.rounding === "weighted") return [Math.floor(lo + EPS), Math.ceil(hi - EPS)];
  return [roundHalfUp(lo), roundHalfUp(hi)];
}

export function sure(attackers, defenders, settings = DEFAULTS) {
  if (attackers <= 0) return false;
  return killRange(attackers, settings.offense, settings)[0] >= defenders && killRange(defenders, settings.defense, settings)[1] < attackers;
}

export function chance(attackers, defenders, settings = DEFAULTS) {
  if (attackers <= 0) return 0;
  const onDefenders = killDistribution(attackers, settings.offense, settings);
  const onAttackers = killDistribution(defenders, settings.defense, settings);
  return Math.min(1, atLeast(onDefenders, defenders) * below(onAttackers, attackers));
}

function add(map, k, prob) {
  if (prob > 0) map.set(k, (map.get(k) || 0) + prob);
}

function sorted(map) {
  return [...map].map(([armies, prob]) => ({ armies, prob })).sort((a, b) => a.armies - b.armies);
}

export function fight(attackers, defenders, settings = DEFAULTS) {
  const onDefenders = killDistribution(attackers, settings.offense, settings);
  const onAttackers = killDistribution(defenders, settings.defense, settings);
  const wipe = attackers > 0 ? atLeast(onDefenders, defenders) : 0;
  const survive = below(onAttackers, attackers);
  const taken = new Map(), theyKeep = new Map(), youKeep = new Map();
  for (const [ka, pa] of onAttackers) {
    const left = Math.max(0, attackers - ka);
    if (left > 0) add(taken, left, pa * wipe), add(youKeep, left, pa * (1 - wipe));
    else add(youKeep, 0, pa);
  }
  for (const [kd, pd] of onDefenders) if (kd < defenders) add(theyKeep, defenders - kd, pd);
  add(theyKeep, 0, wipe * (1 - survive));
  return { chance: wipe * survive, taken: sorted(taken), theyKeep: sorted(theyKeep), youKeep: sorted(youKeep) };
}

export function needed(defenders, target, settings = DEFAULTS, limit = MAX_ATTACKERS) {
  const enough = target >= 1 ? (a) => sure(a, defenders, settings) : (a) => chance(a, defenders, settings) >= target;
  if (!enough(limit)) return null;
  let lo = 1, hi = limit;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (enough(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export function likely(outcomes) {
  return outcomes.length ? outcomes.reduce((a, b) => (b.prob > a.prob ? b : a)) : null;
}
