import { DEFAULTS, outcome, solve } from "./blockade.js";

const $ = (id) => document.getElementById(id);

const state = {
  stack: 12,
  attack: 11,
  wantCalm: 5,
  wantHit: 3,
  marked: 1,
  percent: 72,
  manual: false,
  settings: { ...DEFAULTS },
};

function int(v, lo, hi, fallback) {
  if (v === null || String(v).trim() === "") return fallback;
  const x = Math.trunc(Number(v));
  return Number.isFinite(x) && x >= lo && x <= hi ? x : fallback;
}

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  state.stack = int(h.get("s"), 1, 2000, 12);
  state.attack = int(h.get("a"), 0, 3000, 11);
  state.wantCalm = int(h.get("c"), 1, 2000, 5);
  state.wantHit = int(h.get("h"), 1, 2000, 3);
  const st = state.settings;
  st.offense = int(h.get("o"), 1, 100, 60) / 100;
  st.defense = int(h.get("d"), 1, 100, 70) / 100;
  st.luck = int(h.get("l"), 0, 100, 0) / 100;
  st.rounding = h.get("r") === "w" ? "weighted" : "straight";
  const m = Number(h.get("m"));
  st.multiplier = Number.isFinite(m) && m >= 0 && m <= 20 && h.has("m") ? m : 3;
  st.guard = h.get("g") !== "0";
  state.manual = h.has("f") && h.has("p");
  if (state.manual) {
    state.marked = int(h.get("f"), 0, 2000, 0);
    state.percent = int(h.get("p"), 0, 100, 0);
  }
}

function writeHash() {
  const st = state.settings;
  const h = new URLSearchParams({ s: state.stack, a: state.attack, c: state.wantCalm, h: state.wantHit });
  if (state.manual) h.set("f", state.marked), h.set("p", state.percent);
  if (st.offense !== 0.6) h.set("o", Math.round(st.offense * 100));
  if (st.defense !== 0.7) h.set("d", Math.round(st.defense * 100));
  if (st.luck) h.set("l", Math.round(st.luck * 100));
  if (st.rounding === "weighted") h.set("r", "w");
  if (st.multiplier !== 3) h.set("m", st.multiplier);
  if (!st.guard) h.set("g", "0");
  history.replaceState(null, "", "#" + h.toString());
}

function fillInputs() {
  const st = state.settings;
  $("stack").value = state.stack;
  $("attack").value = state.attack;
  $("wantCalm").value = state.wantCalm;
  $("wantHit").value = state.wantHit;
  $("marked").value = state.marked;
  $("percent").value = state.percent;
  $("offense").value = Math.round(st.offense * 100);
  $("defense").value = Math.round(st.defense * 100);
  $("luck").value = Math.round(st.luck * 100);
  $("rounding").value = st.rounding;
  $("multiplier").value = st.multiplier;
  $("guard").checked = st.guard;
}

function random() {
  return state.settings.luck > 0 || state.settings.rounding === "weighted";
}

function likely(outcomes) {
  return outcomes.reduce((a, b) => (b.prob > a.prob ? b : a));
}

function pct(p) {
  if (p >= 0.9995) return "100%";
  if (p > 0 && p < 0.005) return "<1%";
  return `${Math.round(p * 100)}%`;
}

function renderSolve(result) {
  const note = $("solveNote");
  if (state.manual) {
    note.innerHTML = `Your own orders. <button type="button" class="btn" id="resolve">Work them out again</button>`;
    $("resolve").addEventListener("click", () => {
      state.manual = false;
      update();
    });
    return;
  }
  if (!result) return (note.textContent = "");
  const hit = result.hit === null ? "lose the territory" : `keep ${result.hit}`;
  const what = state.attack ? `Keeps ${result.calm} if not attacked; hit by ${state.attack}, you ${hit}.` : `Keeps ${result.calm}.`;
  note.textContent = result.miss === 0 ? what : `No orders give exactly that. Closest: ${what.charAt(0).toLowerCase()}${what.slice(1)}`;
}

function renderTable() {
  const rnd = random();
  const top = Math.min(300, Math.max(10, state.attack + Math.ceil(state.attack / 2)));
  const rows = [];
  for (let a = 0; a <= top; a++) {
    const outs = outcome(state.stack, a, state.marked, state.percent, state.settings);
    const lostProb = outs.filter((o) => o.lost).reduce((s, o) => s + o.prob, 0);
    const kept = outs.filter((o) => !o.lost);
    const cls = a === state.attack ? ` class="expected"` : "";
    if (!kept.length) {
      rows.push(`<tr${cls}><td class="num">${a}</td><td class="num" colspan="4">Taken</td><td>${pct(1)}</td></tr>`);
      break;
    }
    const o = likely(kept);
    const stays = kept.map((k) => k.stay);
    const lo = Math.min(...stays), hi = Math.max(...stays);
    const range = rnd && lo !== hi ? ` <span class="muted">(${lo}–${hi})</span>` : "";
    rows.push(`<tr${cls}><td class="num">${a || "None"}</td><td class="num">${o.remaining}</td><td class="num">${o.moved}</td><td class="num"><b>${o.stay}</b>${range}</td><td class="num">${o.blockade}</td><td>${lostProb ? pct(lostProb) : "–"}</td></tr>`);
  }
  $("rows").innerHTML = rows.join("");
  $("tableNote").textContent = rnd
    ? "With luck: the likely result, the range of what stays, and the chance they take the territory."
    : "Attack sizes up to half again your guess. Your guess is highlighted.";
}

function showSteps() {
  $("markedSkip").hidden = state.marked !== 0;
  $("wantHit").disabled = !state.attack;
}

function update() {
  let result = null;
  if (!state.manual) {
    result = solve(state.stack, state.attack, state.wantCalm, state.wantHit, state.settings);
    state.marked = result.marked;
    state.percent = result.percent;
    $("marked").value = state.marked;
    $("percent").value = state.percent;
  }
  showSteps();
  renderSolve(result);
  renderTable();
  writeHash();
}

const targets = { stack: [1, 2000], attack: [0, 3000], wantCalm: [1, 2000], wantHit: [1, 2000] };
for (const [id, [lo, hi]] of Object.entries(targets)) {
  $(id).addEventListener("input", (e) => {
    const v = int(e.target.value, lo, hi, null);
    if (v === null) return;
    state[id] = v;
    state.manual = false;
    update();
  });
}
for (const id of ["marked", "percent"]) {
  $(id).addEventListener("input", (e) => {
    const v = int(e.target.value, 0, id === "percent" ? 100 : 2000, null);
    if (v === null) return;
    state[id] = v;
    state.manual = true;
    update();
  });
}
const rates = { offense: [1, 100], defense: [1, 100], luck: [0, 100] };
for (const [id, [lo, hi]] of Object.entries(rates)) {
  $(id).addEventListener("input", (e) => {
    const v = int(e.target.value, lo, hi, null);
    if (v === null) return;
    state.settings[id] = v / 100;
    update();
  });
}
$("rounding").addEventListener("change", (e) => {
  state.settings.rounding = e.target.value;
  update();
});
$("multiplier").addEventListener("input", (e) => {
  const v = Number(e.target.value);
  if (!(v >= 0 && v <= 20)) return;
  state.settings.multiplier = v;
  update();
});
$("guard").addEventListener("change", (e) => {
  state.settings.guard = e.target.checked;
  update();
});
window.addEventListener("hashchange", () => {
  readHash();
  fillInputs();
  update();
});

readHash();
fillInputs();
update();
