import { DEFAULTS, MAX_ATTACKERS, fight, likely, needed, sure } from "./attack.js";

const $ = (id) => document.getElementById(id);

const TARGETS = [
  [1, "Every time"],
  [0.99, "99%"],
  [0.9, "90%"],
  [0.75, "75%"],
  [0.5, "50%"],
];

const state = { attackers: 8, defenders: 5, settings: { ...DEFAULTS } };

function int(v, lo, hi, fallback) {
  if (v === null || String(v).trim() === "") return fallback;
  const x = Math.trunc(Number(v));
  return Number.isFinite(x) && x >= lo && x <= hi ? x : fallback;
}

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  state.attackers = int(h.get("a"), 1, MAX_ATTACKERS, 8);
  state.defenders = int(h.get("t"), 1, 3000, 5);
  const st = state.settings;
  st.offense = int(h.get("o"), 1, 100, 60) / 100;
  st.defense = int(h.get("d"), 1, 100, 70) / 100;
  st.luck = int(h.get("l"), 0, 100, 0) / 100;
  st.rounding = h.get("r") === "w" ? "weighted" : "straight";
}

function writeHash() {
  const st = state.settings;
  const h = new URLSearchParams({ a: state.attackers, t: state.defenders });
  if (st.offense !== 0.6) h.set("o", Math.round(st.offense * 100));
  if (st.defense !== 0.7) h.set("d", Math.round(st.defense * 100));
  if (st.luck) h.set("l", Math.round(st.luck * 100));
  if (st.rounding === "weighted") h.set("r", "w");
  history.replaceState(null, "", "#" + h.toString());
}

function fillInputs() {
  const st = state.settings;
  $("attackers").value = state.attackers;
  $("defenders").value = state.defenders;
  $("offense").value = Math.round(st.offense * 100);
  $("defense").value = Math.round(st.defense * 100);
  $("luck").value = Math.round(st.luck * 100);
  $("rounding").value = st.rounding;
}

function random() {
  return state.settings.luck > 0 || state.settings.rounding === "weighted";
}

function pct(p, certain) {
  if (certain) return "100%";
  if (p <= 0) return "0%";
  if (p < 0.01) return "&lt;1%";
  if (p > 0.99) return "&gt;99%";
  return `${Math.round(p * 100)}%`;
}

function spread(list) {
  const o = likely(list);
  if (!o) return null;
  const lo = list[0].armies, hi = list[list.length - 1].armies;
  return { likely: o.armies, lo, hi, text: lo === hi ? `${o.armies}` : `${o.armies} <span class="muted">(${lo}–${hi})</span>` };
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function renderVerdict(r, certain, need) {
  const taken = spread(r.taken), held = spread(r.theyKeep), back = spread(r.youKeep);
  const needLine = need === null ? "" : ` You need ${need} to take it every time.`;
  let kind, title, detail;
  if (certain) {
    kind = "v-tells";
    title = "Takes it every time";
    detail = random() ? `Likely ${taken.likely} move in, ${taken.lo === taken.hi ? "always" : `${taken.lo} to ${taken.hi}`}.` : `${plural(taken.likely, "army", "armies")} move in.`;
    if (need !== null && need < state.attackers) detail += ` ${need} would do.`;
  } else if (r.chance <= 0) {
    kind = "v-bad";
    title = "Never takes it";
    detail = `They keep ${held.likely}, you keep ${back.likely}.${needLine}`;
  } else {
    kind = r.chance < 0.5 ? "v-bad" : "v-either";
    title = `${pct(r.chance, false)} to take it`;
    detail = `If it works, likely ${taken.likely} move in; if not, they likely keep ${held.likely}.${needLine}`;
  }
  $("verdict").className = `verdict ${kind}`;
  $("verdict").innerHTML = `<div class="verdict-title">${title}</div><div class="verdict-detail">${detail}</div>`;
}

function renderNeeded(needs) {
  const sureNeed = needs.get(1);
  if (!random()) {
    $("needed").innerHTML = sureNeed === null
      ? `<p class="note">Out of reach with up to ${MAX_ATTACKERS} attackers.</p>`
      : `<p class="note"><b>${sureNeed}</b> take ${plural(state.defenders, "defender", "defenders")} every time; ${sureNeed - 1} never do.</p>`;
    return;
  }
  const reached = TARGETS.find(([target]) => needs.get(target) !== null && needs.get(target) <= state.attackers)?.[0];
  const rows = TARGETS.map(([target, label]) => {
    const n = needs.get(target);
    return `<tr${target === reached ? ` class="expected"` : ""}><td>${label}</td><td class="num">${n === null ? "Out of reach" : n}</td></tr>`;
  });
  $("needed").innerHTML = `<div class="table-wrap"><table><thead><tr><th>Takes it</th><th class="num">Attackers</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

function attackSizes(needs) {
  const first = needed(state.defenders, 0.01, state.settings) ?? state.attackers;
  const last = needs.get(1) ?? needed(state.defenders, 0.999, state.settings) ?? first;
  const lo = Math.max(1, first - Math.max(2, Math.ceil(first / 4))), hi = Math.min(MAX_ATTACKERS, last + Math.max(2, Math.ceil(last / 4)));
  const step = Math.max(1, Math.ceil((hi - lo + 1) / 30));
  const sizes = new Set([state.attackers]);
  for (let a = lo; a <= hi; a += step) sizes.add(a);
  for (const n of needs.values()) if (n !== null) sizes.add(n);
  return [...sizes].sort((a, b) => a - b);
}

function renderTable(needs) {
  const rows = attackSizes(needs).map((a) => {
    const r = fight(a, state.defenders, state.settings);
    const certain = sure(a, state.defenders, state.settings);
    const taken = spread(r.taken), held = spread(r.theyKeep);
    const cls = a === state.attackers ? ` class="expected"` : "";
    return `<tr${cls}><td class="num">${a}</td><td class="num"><b>${pct(r.chance, certain)}</b></td><td class="num">${taken ? taken.text : "–"}</td><td class="num">${certain || !held ? "–" : held.text}</td></tr>`;
  });
  $("rows").innerHTML = rows.join("");
  $("tableNote").textContent = random()
    ? "With luck: the likely result, and the range in brackets. Your attack is highlighted."
    : "Without luck every attack ends the same way. Your attack is highlighted.";
}

function update() {
  const needs = new Map(TARGETS.map(([target]) => [target, needed(state.defenders, target, state.settings)]));
  const r = fight(state.attackers, state.defenders, state.settings);
  renderVerdict(r, sure(state.attackers, state.defenders, state.settings), needs.get(1));
  renderNeeded(needs);
  renderTable(needs);
  writeHash();
}

const armies = { attackers: [1, MAX_ATTACKERS], defenders: [1, 3000] };
for (const [id, [lo, hi]] of Object.entries(armies)) {
  $(id).addEventListener("input", (e) => {
    const v = int(e.target.value, lo, hi, null);
    if (v === null) return;
    state[id] = v;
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
window.addEventListener("hashchange", () => {
  readHash();
  fillInputs();
  update();
});

readHash();
fillInputs();
update();
