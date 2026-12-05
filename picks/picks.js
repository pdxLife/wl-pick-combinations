export const MAX_STARTS = 8;

export function firstPickerOwns(slot) {
  return ((slot + 1) >> 1) % 2 === 0;
}

export function slotOrder(starts) {
  const order = [];
  for (let slot = 0; slot < 2 * starts; slot++) order.push(firstPickerOwns(slot) ? "first" : "second");
  return order;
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

export function enumerate(starts, listLength, youFirst) {
  const total = 2 * starts;
  const results = new Map();
  const seen = new Set();
  const path = [];

  function rec(slot, avail, got, randoms) {
    const key = `${slot}|${avail}|${got}|${randoms}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (slot === total) {
      const rkey = `${got}|${randoms}`;
      if (!results.has(rkey)) results.set(rkey, { got, randoms, path: path.slice() });
      return;
    }
    if (firstPickerOwns(slot) === youFirst) {
      if (!avail) {
        path.push({ slot, who: "you", pick: null });
        rec(slot + 1, avail, got, randoms + 1);
      } else {
        const low = avail & -avail;
        path.push({ slot, who: "you", pick: positions(low)[0] });
        rec(slot + 1, avail & ~low, got | low, randoms);
      }
      path.pop();
      return;
    }
    path.push({ slot, who: "them", pick: null });
    rec(slot + 1, avail, got, randoms);
    path.pop();
    for (let rest = avail; rest; rest &= rest - 1) {
      const bit = rest & -rest;
      path.push({ slot, who: "them", pick: positions(bit)[0] });
      rec(slot + 1, avail & ~bit, got, randoms);
      path.pop();
    }
  }

  rec(0, (1 << listLength) - 1, 0, 0);
  return [...results.values()];
}

function compareMasks(a, b) {
  const pa = positions(a), pb = positions(b);
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return pb.length - pa.length;
}

export function combinations(starts, listLength) {
  const rows = new Map();
  for (const youFirst of [true, false]) {
    for (const r of enumerate(starts, listLength, youFirst)) {
      const key = `${r.got}|${r.randoms}`;
      if (!rows.has(key)) rows.set(key, { got: r.got, picks: positions(r.got), randoms: r.randoms, first: null, second: null });
      rows.get(key)[youFirst ? "first" : "second"] = r.path;
    }
  }
  return [...rows.values()].sort((a, b) => compareMasks(a.got, b.got) || a.randoms - b.randoms);
}

export function regionReport(rows, regionMask) {
  const report = {};
  for (const order of ["first", "second"]) {
    let min = Infinity, max = -Infinity, shutout = null;
    for (const row of rows) {
      if (!row[order]) continue;
      const n = popcount(row.got & regionMask);
      if (n < min) min = n;
      if (n > max) max = n;
      if (n === 0 && !shutout) shutout = row;
    }
    report[order] = { min, max, shutout };
  }
  return report;
}

export function lostTogether(rows, topK, size) {
  const out = [];
  const top = (1 << topK) - 1;
  for (let mask = 1; mask <= top; mask++) {
    if (popcount(mask) !== size) continue;
    const first = rows.some((r) => r.first && !(r.got & mask));
    const second = rows.some((r) => r.second && !(r.got & mask));
    if (first || second) out.push({ picks: positions(mask), first, second });
  }
  return out;
}
