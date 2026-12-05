export const GAMES = [
  { id: "1v1", label: "1v1", players: 2 },
  { id: "2v2", label: "2v2", players: 4 },
  { id: "3v3", label: "3v3", players: 6 },
  { id: "ffa3", label: "Free for all, 3 players", players: 3 },
  { id: "ffa4", label: "Free for all, 4 players", players: 4 },
  { id: "ffa5", label: "Free for all, 5 players", players: 5 },
  { id: "ffa6", label: "Free for all, 6 players", players: 6 },
];

const MAX_LIST = 16;
const MAX_STARTS = { 2: 8, 3: 8, 4: 8, 5: 6, 6: 5 };

export function maxStarts(players) {
  return MAX_STARTS[players];
}

export function listLengths(starts, players) {
  const out = [];
  const max = Math.min(players * starts, MAX_LIST);
  for (let n = starts; n <= max; n++) out.push(n);
  return out;
}

export function seatOf(slot, players) {
  const i = slot % players;
  return Math.floor(slot / players) % 2 === 0 ? i : players - 1 - i;
}

export function slotOrder(starts, players = 2) {
  return Array.from({ length: starts * players }, (_, slot) => seatOf(slot, players));
}

export function positions(mask) {
  const out = [];
  for (let p = 0; mask; p++, mask >>= 1) if (mask & 1) out.push(p + 1);
  return out;
}

export function maskOf(list) {
  return list.reduce((m, p) => m | (1 << (p - 1)), 0);
}

function popcount(mask) {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
}

function lowest(mask, k) {
  let out = 0;
  for (; mask && k > 0; k--) {
    const bit = mask & -mask;
    out |= bit;
    mask &= ~bit;
  }
  return out;
}

function forEachSubset(bits, size, visit) {
  const n = bits.length;
  if (size === 0) return visit(0);
  for (let idx = (1 << size) - 1; idx < 1 << n; ) {
    let mask = 0;
    for (let rest = idx, i = 0; rest; rest >>= 1, i++) if (rest & 1) mask |= bits[i];
    visit(mask);
    const low = idx & -idx;
    const ripple = idx + low;
    idx = ripple | ((((idx ^ ripple) >> 2) / low) | 0);
  }
}

function turns(starts, seat, players) {
  const out = [];
  let run = null;
  for (let slot = 0; slot < starts * players; slot++) {
    const s = seatOf(slot, players);
    if (s === seat) {
      out.push({ you: true });
      run = null;
    } else {
      if (!run) out.push((run = { you: false, seats: [] }));
      run.seats.push(s);
    }
  }
  while (out.length && !out[out.length - 1].you) out.pop();
  // Only the lowest `reach` free picks can still come to you: you take one per turn of yours
  // and the others can take at most one per turn of theirs before your last turn.
  let reach = 0;
  for (let j = out.length - 1; j >= 0; j--) {
    reach += out[j].you ? 1 : out[j].seats.length;
    out[j].reach = reach;
  }
  return out;
}

function layer() {
  return { avail: [], got: [], taken: [], prev: [], move: [] };
}

export function enumerate(starts, listLength, seat, players = 2) {
  const plan = turns(starts, seat, players);
  // Every pick you got lies below every pick still free, because you always take the lowest free
  // one, so (got | free, lowest free position) identifies a state.
  const size = (listLength + 1) << listLength;
  const stamp = new Int32Array(size).fill(-1);
  const where = new Int32Array(size);
  const first = layer();
  first.avail.push((1 << listLength) - 1);
  first.got.push(0);
  first.taken.push(0);
  first.prev.push(-1);
  first.move.push(0);
  const layers = [first];

  plan.forEach((turn, gen) => {
    const cur = layers[layers.length - 1];
    const next = layer();
    const add = (avail, got, taken, prev, move) => {
      const low = avail ? 31 - Math.clz32(avail & -avail) : listLength;
      const key = (avail | got) * (listLength + 1) + low;
      if (stamp[key] === gen) {
        const i = where[key];
        if (taken < next.taken[i]) {
          next.taken[i] = taken;
          next.prev[i] = prev;
          next.move[i] = move;
        }
        return;
      }
      stamp[key] = gen;
      where[key] = next.avail.length;
      next.avail.push(avail);
      next.got.push(got);
      next.taken.push(taken);
      next.prev.push(prev);
      next.move.push(move);
    };
    const after = turn.reach - (turn.you ? 1 : turn.seats.length);
    const bits = [];
    for (let i = 0; i < cur.avail.length; i++) {
      const avail = lowest(cur.avail[i], turn.reach);
      if (turn.you) {
        const low = avail & -avail;
        add(avail & ~low, cur.got[i] | low, cur.taken[i], i, low);
        continue;
      }
      bits.length = 0;
      for (let rest = avail; rest; rest &= rest - 1) bits.push(rest & -rest);
      const hi = Math.min(bits.length, after);
      for (let m = Math.max(0, bits.length - turn.seats.length); m <= hi; m++) {
        forEachSubset(bits, m, (keep) => {
          // Free picks above the highest one kept are out of reach after this run anyway,
          // so nobody needs to take them for this outcome.
          let gone = avail & ~keep;
          if (m === after) gone &= keep - 1;
          add(keep, cur.got[i], cur.taken[i] + popcount(gone), i, gone);
        });
      }
    }
    layers.push(next);
  });

  const yourTurns = plan.filter((t) => t.you).length;
  const last = layers[layers.length - 1];
  const best = new Map();
  for (let i = 0; i < last.got.length; i++) {
    const j = best.get(last.got[i]);
    if (j === undefined || last.taken[i] < last.taken[j]) best.set(last.got[i], i);
  }
  return [...best.values()].map((i) => {
    const path = [];
    for (let t = plan.length - 1, at = i; t >= 0; at = layers[t + 1].prev[at], t--) {
      const move = layers[t + 1].move[at];
      path.push(plan[t].you ? { who: "you", pick: move ? positions(move)[0] : null } : { who: "others", seats: plan[t].seats, picks: positions(move) });
    }
    const got = last.got[i];
    return { got, randoms: yourTurns - popcount(got), path: path.reverse() };
  });
}

function compareMasks(a, b) {
  const pa = positions(a), pb = positions(b);
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return pb.length - pa.length;
}

export function combinations(starts, listLength, players = 2) {
  const rows = new Map();
  for (let seat = 0; seat < players; seat++) {
    for (const r of enumerate(starts, listLength, seat, players)) {
      const key = `${r.got}|${r.randoms}`;
      if (!rows.has(key)) rows.set(key, { got: r.got, picks: positions(r.got), randoms: r.randoms, seats: Array(players).fill(null) });
      rows.get(key).seats[seat] = r.path;
    }
  }
  return [...rows.values()].sort((a, b) => compareMasks(a.got, b.got) || a.randoms - b.randoms);
}

export function resultFor(rows, picks, starts) {
  const got = maskOf(picks);
  return rows.find((r) => r.got === got && r.randoms === starts - picks.length);
}

export function regionReport(rows, regionMask) {
  const players = rows.length ? rows[0].seats.length : 0;
  return Array.from({ length: players }, (_, seat) => {
    let min = Infinity, max = -Infinity, shutout = null;
    for (const row of rows) {
      if (!row.seats[seat]) continue;
      const n = popcount(row.got & regionMask);
      if (n < min) min = n;
      if (n > max) max = n;
      if (n === 0 && !shutout) shutout = row;
    }
    return { min, max, shutout };
  });
}

export function lostTogether(rows, topK, size) {
  const out = [];
  const players = rows.length ? rows[0].seats.length : 0;
  const top = (1 << topK) - 1;
  const kept = Array.from({ length: players }, (_, seat) => [...new Set(rows.filter((r) => r.seats[seat]).map((r) => r.got & top))]);
  for (let mask = 1; mask <= top; mask++) {
    if (popcount(mask) !== size) continue;
    const seats = kept.map((list) => list.some((got) => !(got & mask)));
    if (seats.some(Boolean)) out.push({ picks: positions(mask), seats });
  }
  return out;
}
