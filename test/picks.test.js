import { test } from "node:test";
import assert from "node:assert/strict";
import { combinations, lostTogether, maskOf, regionReport, slotOrder } from "../picks/picks.js";

const key = (picks) => picks.join("-");

function byPicks(rows) {
  return new Map(rows.filter((r) => !r.randoms).map((r) => [key(r.picks), r]));
}

test("slots go first, second, second, first, first, ...", () => {
  assert.deepEqual(slotOrder(4), ["first", "second", "second", "first", "first", "second", "second", "first"]);
});

test("3 starts of 6: which results tell who picked first", () => {
  const rows = byPicks(combinations(3, 6));
  const r = rows.get("1-4-5");
  assert.ok(r.first && !r.second);
  for (const k of ["1-2-6", "1-3-6", "2-3-4", "2-3-5", "2-3-6"]) {
    assert.ok(rows.get(k).second && !rows.get(k).first, k);
  }
  const onlyOne = [...rows.values()].filter((r) => !r.first !== !r.second).map((r) => key(r.picks)).sort();
  assert.deepEqual(onlyOne, ["1-2-6", "1-3-6", "1-4-5", "2-3-4", "2-3-5", "2-3-6"]);
});

test("4 starts: losing 2 and 3 gives 1, 4, 5 and means you picked first", () => {
  const rows = combinations(4, 8).filter((r) => r.picks.includes(1) && !r.picks.includes(2) && !r.picks.includes(3));
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.deepEqual(r.picks.slice(0, 3), [1, 4, 5]);
    assert.ok(r.first && !r.second);
  }
});

test("4 starts: losing 3, 4 and 5 gives 1, 2, 6, 7 and means you picked second", () => {
  const rows = combinations(4, 8).filter((r) => [1, 2].every((p) => r.picks.includes(p)) && ![3, 4, 5].some((p) => r.picks.includes(p)));
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].picks, [1, 2, 6, 7]);
  assert.ok(rows[0].second && !rows[0].first);
});

test("4 starts: losing just 3 and 4 gives 1, 2 and 5", () => {
  const rows = combinations(4, 8).filter((r) => r.picks.slice(0, 3).join() === "1,2,5");
  assert.ok(rows.length > 0);
});

test("3 starts: losing pick 1 can give you 2 and 3", () => {
  const rows = combinations(3, 6).filter((r) => !r.picks.includes(1));
  assert.ok(rows.some((r) => r.picks[0] === 2 && r.picks[1] === 3));
});

for (const starts of [3, 4, 5, 6]) {
  test(`${starts} starts: the only three of the first five you can lose together`, () => {
    const lost = lostTogether(combinations(starts, 2 * starts), 5, 3);
    assert.deepEqual(lost.map((l) => key(l.picks)), ["1-4-5", "2-4-5", "3-4-5"]);
    for (const l of lost) assert.ok(l.second && !l.first);
  });
}

test("picks 2, 3 and 4 in one region always give you one there", () => {
  for (const starts of [3, 4, 5]) {
    const rows = combinations(starts, 2 * starts);
    for (const region of [[2, 3, 4], [2, 3, 5]]) {
      const rep = regionReport(rows, maskOf(region));
      assert.ok(rep.first.min >= 1 && rep.second.min >= 1, `${starts} ${region}`);
    }
  }
});

test("a short list can run out and give a random start", () => {
  const rows = combinations(3, 3);
  assert.ok(rows.some((r) => r.randoms > 0));
});
