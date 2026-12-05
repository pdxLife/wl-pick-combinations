import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, afterOrders, killDistribution, outcome, roundHalfDown, roundHalfUp, solve, summarize } from "../blockade/blockade.js";

const only = (outcomes) => {
  assert.equal(outcomes.length, 1);
  return outcomes[0];
};

test("rounding: combat halves go up, percentages and blockades halves go down", () => {
  assert.equal(roundHalfUp(3.5), 4);
  assert.equal(roundHalfUp(6.6), 7);
  assert.equal(roundHalfDown(10.5), 10);
  assert.equal(roundHalfDown(2.5), 2);
  assert.equal(roundHalfDown(7.2), 7);
});

test("the guide's example: 12 on the border, transfer-only 1, then 72% back", () => {
  const calm = only(outcome(12, 0, 1, 72));
  assert.deepEqual([calm.free, calm.moved, calm.stay], [10, 7, 5]);
  const hit = only(outcome(12, 11, 1, 72));
  assert.equal(hit.lost, false);
  assert.deepEqual([hit.remaining, hit.free, hit.moved, hit.stay], [5, 3, 2, 3]);
});

test("the wiki's combat examples", () => {
  const take = only(outcome(5, 10, 0, 0));
  assert.equal(take.lost, true);
  const hold = only(outcome(10, 10, 0, 0));
  assert.equal(hold.lost, false);
  assert.equal(hold.remaining, 4);
});

test("a 1 attacking a 1 kills it but one defender comes back with a guard", () => {
  const o = only(outcome(1, 1, 0, 0));
  assert.equal(o.lost, false);
  assert.equal(o.remaining, 1);
});

test("the wiki's percentage example: 50% of 41 moves 20", () => {
  assert.equal(afterOrders(41, 0, 50, DEFAULTS).moved, 20);
});

test("marked armies are never moved, and free armies never go below zero", () => {
  const o = afterOrders(3, 5, 100, DEFAULTS);
  assert.deepEqual([o.free, o.moved, o.stay], [0, 0, 3]);
});

test("the blockade multiplies what stays", () => {
  assert.equal(only(outcome(12, 0, 1, 72)).blockade, 15);
  assert.equal(only(outcome(12, 0, 1, 72, { ...DEFAULTS, multiplier: 1.5 })).blockade, 7);
});

test("the solver finds the guide's orders for 5 unattacked and 3 when hit by 11", () => {
  const s = solve(12, 11, 5, 3);
  assert.equal(s.miss, 0);
  assert.equal(only(outcome(12, 0, s.marked, s.percent)).stay, 5);
  assert.equal(only(outcome(12, 11, s.marked, s.percent)).stay, 3);
});

test("the solver finds every pair of sizes some orders can reach", () => {
  const stack = 30, attackers = 20;
  const reachable = new Set();
  for (let marked = 0; marked <= stack - 1; marked++) {
    for (let percent = 0; percent <= 100; percent++) {
      reachable.add(`${outcome(stack, 0, marked, percent)[0].stay}/${outcome(stack, attackers, marked, percent)[0].stay}`);
    }
  }
  assert.ok(reachable.size > 100);
  for (const pair of reachable) {
    const [calm, hit] = pair.split("/").map(Number);
    assert.equal(solve(stack, attackers, calm, hit).miss, 0, pair);
  }
});

test("GiantFrog's formula: z1 = d - p(d - f - 1), z2 = d - 0.6a - p(d - 0.6a - f - 1)", () => {
  const d = 40, a = 20, f = 3, p = 0.55;
  const z1 = d - p * (d - f - 1);
  const z2 = d - 0.6 * a - p * (d - 0.6 * a - f - 1);
  assert.equal(outcome(d, 0, f, 55)[0].stay, roundHalfUp(z1));
  assert.equal(outcome(d, a, f, 55)[0].stay, roundHalfUp(z2));
});

test("a target no orders can reach gets the closest pair", () => {
  const s = solve(30, 20, 4, 1);
  assert.ok(s.miss > 0 && s.miss < 10);
});

test("with luck the outcomes are a spread that adds up to one", () => {
  const settings = { ...DEFAULTS, luck: 0.16, rounding: "weighted" };
  const outcomes = outcome(20, 15, 2, 60, settings);
  const total = outcomes.reduce((s, o) => s + o.prob, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  const sum = summarize(outcomes);
  assert.ok(sum.min < sum.max);
});

test("weighted rounding averages to the exact kill rate", () => {
  const dist = killDistribution(7, 0.6, { ...DEFAULTS, rounding: "weighted" });
  const mean = [...dist].reduce((s, [k, p]) => s + k * p, 0);
  assert.ok(Math.abs(mean - 4.2) < 1e-9);
});

test("big stacks with full luck stay finite", () => {
  const dist = killDistribution(1500, 0.7, { ...DEFAULTS, luck: 1 });
  const total = [...dist.values()].reduce((s, p) => s + p, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test("with no attack expected, only the unattacked size counts", () => {
  const r = solve(12, 0, 4, 8);
  assert.equal(r.miss, 0);
  assert.equal(r.calm, 4);
});
