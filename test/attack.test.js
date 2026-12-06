import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, chance, fight, likely, needed, sure } from "../attack/attack.js";

const luck = (l, rounding = "straight") => ({ ...DEFAULTS, luck: l, rounding });

test("the wiki's combat examples", () => {
  const take = fight(10, 5);
  assert.equal(take.chance, 1);
  assert.deepEqual(take.taken, [{ armies: 6, prob: 1 }]);
  const hold = fight(10, 10);
  assert.equal(hold.chance, 0);
  assert.deepEqual(hold.theyKeep, [{ armies: 4, prob: 1 }]);
  assert.deepEqual(hold.youKeep, [{ armies: 3, prob: 1 }]);
});

test("without luck: the usual armies to take a neutral", () => {
  const usual = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 8, 10: 16 };
  for (const [defenders, attackers] of Object.entries(usual)) {
    assert.equal(needed(Number(defenders), 1), attackers, `${defenders} defenders`);
    assert.equal(chance(attackers - 1, Number(defenders)), 0);
  }
});

test("both sides wiped out: the defender keeps the territory, empty", () => {
  const r = fight(1, 1, { ...DEFAULTS, offense: 1, defense: 1 });
  assert.equal(r.chance, 0);
  assert.deepEqual(r.theyKeep, [{ armies: 0, prob: 1 }]);
  assert.deepEqual(r.youKeep, [{ armies: 0, prob: 1 }]);
});

test("chance matches the outcomes, and taken or held adds up to 1", () => {
  for (const settings of [DEFAULTS, luck(0.16), luck(0.5, "weighted"), luck(1, "weighted")]) {
    for (const [a, d] of [[8, 5], [20, 12], [3, 7], [45, 30]]) {
      const r = fight(a, d, settings);
      const sum = (list) => list.reduce((s, o) => s + o.prob, 0);
      assert.ok(Math.abs(sum(r.taken) - r.chance) < 1e-9);
      assert.ok(Math.abs(sum(r.theyKeep) + r.chance - 1) < 1e-9);
      assert.ok(Math.abs(sum(r.youKeep) + r.chance - 1) < 1e-9);
      assert.ok(Math.abs(r.chance - chance(a, d, settings)) < 1e-9);
    }
  }
});

test("more attackers never lower the chance", () => {
  for (const settings of [DEFAULTS, luck(0.16), luck(0.3, "weighted")]) {
    let prev = 0;
    for (let a = 0; a <= 80; a++) {
      const c = chance(a, 30, settings);
      assert.ok(c >= prev - 1e-12, `${a} attackers`);
      prev = c;
    }
  }
});

test("needed finds the fewest attackers for each chance", () => {
  const settings = luck(0.16);
  for (const target of [0.5, 0.9, 0.99, 1]) {
    const a = needed(20, target, settings);
    if (target === 1) {
      assert.ok(sure(a, 20, settings) && !sure(a - 1, 20, settings));
    } else {
      assert.ok(chance(a, 20, settings) >= target && chance(a - 1, 20, settings) < target);
    }
  }
  assert.ok(needed(20, 0.9, settings) < needed(20, 1, settings));
});

test("a sure win can be out of reach with full luck", () => {
  assert.equal(needed(5, 1, luck(1)), null);
  assert.ok(needed(5, 0.99, luck(1)) > 8);
});

test("sure means no roll of the dice can fail, not just a rounded 100%", () => {
  for (const settings of [DEFAULTS, luck(0.16), luck(0.5, "weighted")]) {
    let wasSure = false;
    for (let a = 1; a <= 60; a++) {
      const isSure = sure(a, 25, settings);
      if (isSure) assert.ok(Math.abs(chance(a, 25, settings) - 1) < 1e-12, `${a} attackers`);
      assert.ok(isSure || !wasSure, `${a} attackers`);
      wasSure = isSure;
    }
  }
  assert.equal(sure(37, 5, luck(1)), false);
  assert.equal(sure(4, 1, luck(1)), false);
});

test("likely picks the most probable outcome", () => {
  assert.equal(likely([]), null);
  assert.deepEqual(likely([{ armies: 3, prob: 0.2 }, { armies: 4, prob: 0.5 }, { armies: 5, prob: 0.3 }]), { armies: 4, prob: 0.5 });
});
