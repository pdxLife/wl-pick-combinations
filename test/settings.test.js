import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gameOf, readSettings } from "../picks/settings.js";

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

const TEMPLATES = [
  { id: 989118, name: "1v1 Atlantis", game: "1v1", starts: 4, moveOrder: "cyclic", lists: ["AWP"] },
  { id: 1, name: "2v2 Europe", game: "2v2", starts: 3, moveOrder: "random", lists: ["CL"] },
  { id: 2, name: "2v2 Europe Plus", game: "2v2", starts: 2, moveOrder: "cyclic", lists: ["CL"] },
];

test("reads the settings table copied from wl-stats", () => {
  const text = "Size\t1v1\nType\tStraight round (SR)\nStarts × initial armies\t4 × 4\nDistribution\tPlayers pick\nIn-distribution neutrals\t2\nMove order\tNo-luck cycle";
  assert.deepEqual(readSettings(text), { game: "1v1", starts: 4, distribution: "manual", moveOrder: "cyclic" });
});

test("reads the settings window of a war.app game", async () => {
  const text = await fixture("game-45838507.txt");
  assert.deepEqual(readSettings(text), { starts: 6, distribution: "manual", moveOrder: "cyclic" });
  const hosted = `Message from host:\n?\nGood luck! 2v2 rematch next week, random move order there\n${text}`;
  assert.deepEqual(readSettings(hosted), { starts: 6, distribution: "manual", moveOrder: "cyclic" });
  const automatic = text.replace("Automatic or Manual distribution:\n?\nManual", "Automatic or Manual distribution:\n?\nAutomatic");
  assert.equal(readSettings(automatic).distribution, "automatic");
});

test("reads label: value lines in any wording", () => {
  const r = readSettings("Teams: 2 teams of 3\nTerritory limit: 5\nAutomatic or manual distribution: Manual\nMove order: Random");
  assert.equal(r.game, "3v3");
  assert.equal(r.starts, 5);
  assert.equal(r.distribution, "manual");
  assert.equal(r.moveOrder, "random");
  assert.equal(readSettings("Players: 4\nTeams: None\nTerritory limit: 3").game, "ffa4");
  assert.equal(readSettings("Players: 6\nTeams: Teams of 3").game, "3v3");
  assert.equal(readSettings("4 player FFA, 3 starts per player, players pick, cyclic move order").game, "ffa4");
});

test("reads settings JSON from the war.app API", () => {
  const json = JSON.stringify({
    players: [{ id: "1", team: "0" }, { id: "2", team: "1" }, { id: "3", team: "0" }, { id: "4", team: "1" }],
    settings: { AutomaticTerritoryDistribution: false, TerritoryLimit: 2, MoveOrder: "NoLuckCycle", InitialPlayerArmiesPerTerritory: 5 },
  });
  assert.deepEqual(readSettings(json), { game: "2v2", starts: 2, distribution: "manual", moveOrder: "cyclic" });
  const ffa = JSON.stringify({ players: [{ team: "None" }, { team: "None" }, { team: "None" }], settings: { MoveOrder: "Random" } });
  assert.equal(readSettings(ffa).game, "ffa3");
});

test("tells automatic distribution and unsupported sizes apart", () => {
  assert.equal(readSettings("Distribution: Random").distribution, "automatic");
  assert.equal(readSettings("Distribution mode: Random Warlords Distribution").distribution, undefined);
  assert.equal(readSettings('{"AutomaticTerritoryDistribution": true}').distribution, "automatic");
  const big = readSettings("Size: 4v4");
  assert.equal(big.game, undefined);
  assert.equal(big.size, "8 players in teams of 4");
  assert.equal(readSettings("Size: 1v2").size, "3 players in uneven teams");
});

test("finds a bundled template by link or name", () => {
  assert.equal(readSettings("https://custom.wl-stats.com/templates/989118", TEMPLATES).template.id, 989118);
  assert.equal(readSettings("https://war.app/MultiPlayer?TemplateID=989118", TEMPLATES).template.id, 989118);
  assert.equal(readSettings("Template: 2v2 Europe Plus", TEMPLATES).template.id, 2);
  assert.equal(readSettings("Size: 1v1", TEMPLATES).template, undefined);
});

test("names games by players and team size", () => {
  assert.equal(gameOf(2), "1v1");
  assert.equal(gameOf(4, 2), "2v2");
  assert.equal(gameOf(6, 3), "3v3");
  assert.equal(gameOf(5), "ffa5");
  assert.equal(gameOf(7), undefined);
  assert.equal(gameOf(6, 2), undefined);
});
