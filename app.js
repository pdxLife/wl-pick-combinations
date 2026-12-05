import { MAX_STARTS, combinations, lostTogether, maskOf, regionReport } from "./picks.js";

const REGIONS = ["A", "B", "C", "D"];
const $ = (id) => document.getElementById(id);

const state = {
  starts: 4,
  listLength: 8,
  moveOrder: "cyclic",
  names: [],
  regions: [],
  filter: "all",
  lostTop: 5,
  lostSize: 3,
  open: new Set(),
};

let rows = [];

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const starts = Number(h.get("s"));
  state.starts = starts >= 1 && starts <= MAX_STARTS ? starts : 4;
  const n = Number(h.get("n"));
  state.listLength = n >= state.starts && n <= 2 * state.starts ? n : 2 * state.starts;
  state.moveOrder = h.get("m") === "r" ? "random" : "cyclic";
  const r = h.get("r") || "";
  state.regions = [...r].map((c) => (REGIONS.includes(c) ? c : ""));
  state.names = (h.get("p") || "").split("|").map((s) => s.slice(0, 40));
  const whole = (v, fallback) => {
    const x = Math.trunc(Number(v));
    return x >= 1 && x <= 2 * MAX_STARTS ? x : fallback;
  };
  state.lostTop = whole(h.get("k"), 5);
  state.lostSize = whole(h.get("z"), 3);
}

function writeHash() {
  const h = new URLSearchParams();
  h.set("s", state.starts);
  h.set("n", state.listLength);
  if (state.moveOrder === "random") h.set("m", "r");
  const r = state.regions.slice(0, state.listLength).map((c) => c || ".").join("").replace(/\.+$/, "");
  if (r) h.set("r", r);
  const p = state.names.slice(0, state.listLength).join("|").replace(/\|+$/, "");
  if (p) h.set("p", p);
  if (state.lostTop !== 5) h.set("k", state.lostTop);
  if (state.lostSize !== 3) h.set("z", state.lostSize);
  history.replaceState(null, "", "#" + h.toString());
}

function fillSelect(sel, values, current, label = (v) => v) {
  sel.innerHTML = values.map((v) => `<option value="${v}"${v === current ? " selected" : ""}>${label(v)}</option>`).join("");
}

function pickChip(p, withName = false) {
  const region = state.regions[p - 1] || "";
  const name = state.names[p - 1] || "";
  const cls = region ? ` r-${region}` : "";
  const title = name ? ` title="${esc(name)}"` : "";
  const label = withName && name ? `${p}<span class="pname">${esc(name)}</span>` : `${p}`;
  return `<span class="pick${cls}"${title}>${label}</span>`;
}

function describeTell(row) {
  if (row.first && row.second) return `<span class="muted">Could be either</span>`;
  const who = row.first ? "first" : "second";
  if (state.moveOrder === "random") return `You picked ${who}`;
  const turns = row.first ? "2, 4, 6" : "1, 3, 5";
  return `You picked ${who}: you move first on turns ${turns} …`;
}

function describePath(path) {
  return path
    .map((step) => {
      if (step.who === "you") {
        return step.pick === null
          ? `<span class="step you">You: random start</span>`
          : `<span class="step you">You get ${pickChip(step.pick, true)}</span>`;
      }
      return step.pick === null
        ? `<span class="step them other">They pick elsewhere</span>`
        : `<span class="step them">They take ${pickChip(step.pick, true)}</span>`;
    })
    .join("");
}

function renderSetup() {
  fillSelect($("starts"), Array.from({ length: MAX_STARTS }, (_, i) => i + 1), state.starts);
  const lengths = [];
  for (let n = state.starts; n <= 2 * state.starts; n++) lengths.push(n);
  fillSelect($("listLength"), lengths, state.listLength);
  $("moveOrder").value = state.moveOrder;
}

function renderPickList() {
  const items = [];
  for (let i = 0; i < state.listLength; i++) {
    const region = state.regions[i] || "";
    const chips = ["", ...REGIONS]
      .map((r) => `<button type="button" class="rchip${r ? ` r-${r}` : ""}${r === region ? " on" : ""}" data-pick="${i}" data-region="${r}" aria-pressed="${r === region}" aria-label="${r ? `Region ${r}` : "No region"}">${r || "–"}</button>`)
      .join("");
    items.push(`<li><span class="num">${i + 1}</span><input type="text" maxlength="40" placeholder="Pick ${i + 1}" value="${esc(state.names[i] || "")}" data-name="${i}" aria-label="Name of pick ${i + 1}"><span class="rchips">${chips}</span></li>`);
  }
  $("pickList").innerHTML = items.join("");
}

function regionLine(rep, order, count) {
  const r = rep[order];
  if (r.min === Infinity) return "";
  const span = r.min === r.max ? `${r.min}` : `${r.min} to ${r.max}`;
  const label = order === "first" ? "Picking first" : "Picking second";
  let verdict;
  if (r.min > 0) verdict = `<span class="good">always at least ${r.min}</span>`;
  else if (r.max === 0) verdict = `<span class="bad">never any</span>`;
  else verdict = `<span class="bad">can be shut out</span>`;
  const how = r.min === 0 && r.max > 0 && r.shutout
    ? `<details><summary>How</summary><div class="path">${describePath(r.shutout[order])}</div></details>`
    : "";
  return `<div class="rline"><b>${label}</b> you get ${span} of ${count}: ${verdict}${how}</div>`;
}

function renderRegions() {
  const used = REGIONS.filter((r) => state.regions.slice(0, state.listLength).includes(r));
  if (!used.length) {
    $("regions").innerHTML = `<p class="small">No regions yet. Mark picks with A to D on the left, for example the picks around one bonus you want to be sure of.</p>`;
    return;
  }
  $("regions").innerHTML = used
    .map((r) => {
      const picks = [];
      state.regions.slice(0, state.listLength).forEach((c, i) => c === r && picks.push(i + 1));
      const rep = regionReport(rows, maskOf(picks));
      return `<div class="region"><div class="region-head"><span class="rbadge r-${r}">${r}</span> ${picks.map((p) => pickChip(p, true)).join("")}</div>${regionLine(rep, "first", picks.length)}${regionLine(rep, "second", picks.length)}</div>`;
    })
    .join("");
}

function visibleRows() {
  return rows.filter((row) => {
    if (state.filter === "tells") return !row.first !== !row.second;
    if (state.filter === "first") return row.first;
    if (state.filter === "second") return row.second;
    return true;
  });
}

const ROW_LIMIT = 200;

function renderResults() {
  const matching = visibleRows();
  const shown = state.showAll ? matching : matching.slice(0, ROW_LIMIT);
  const tells = rows.filter((r) => !r.first !== !r.second).length;
  const results = rows.length === 1 ? "1 possible result" : `${rows.length} possible results`;
  const tellText = tells === 1 ? "1 of which tells" : `${tells} of which tell`;
  $("resultSummary").textContent = `${results}, ${tellText} you who picked first.`;
  const more = $("showAll");
  more.hidden = shown.length === matching.length;
  more.textContent = `Show all ${matching.length} results`;
  const mark = (ok) => (ok ? `<span class="yes" aria-label="possible">✓</span>` : `<span class="no" aria-label="not possible">–</span>`);
  $("results").innerHTML = shown
    .map((row) => {
      const key = `${row.got}|${row.randoms}`;
      const picks = row.picks.map(pickChip).join("") + (row.randoms ? `<span class="pick random">+${row.randoms} random</span>` : "");
      const open = state.open.has(key);
      let html = `<tr class="result${open ? " open" : ""}" data-key="${key}" tabindex="0"><td class="picks">${picks}<div class="tell-sm">${describeTell(row)}</div></td><td>${mark(row.first)}</td><td>${mark(row.second)}</td><td class="tell">${describeTell(row)}</td></tr>`;
      if (open) {
        const ways = ["first", "second"]
          .filter((o) => row[o])
          .map((o) => `<div class="way"><b>Picking ${o}</b><div class="path">${describePath(row[o])}</div></div>`)
          .join("");
        html += `<tr class="detail"><td colspan="4"><div class="ways">${ways}</div></td></tr>`;
      }
      return html;
    })
    .join("");
  document.querySelectorAll("#rowFilter button").forEach((b) => {
    const on = b.dataset.filter === state.filter;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on);
    b.setAttribute("role", "radio");
  });
}

function renderLost() {
  const tops = [];
  for (let k = 1; k <= state.listLength; k++) tops.push(k);
  state.lostTop = Math.min(Math.max(state.lostTop, 1), state.listLength);
  const sizes = [];
  for (let m = 1; m <= state.lostTop; m++) sizes.push(m);
  state.lostSize = Math.min(Math.max(state.lostSize, 1), state.lostTop);
  fillSelect($("lostTop"), tops, state.lostTop);
  fillSelect($("lostSize"), sizes, state.lostSize);
  const lost = lostTogether(rows, state.lostTop, state.lostSize);
  const one = state.lostSize === 1;
  if (!lost.length) {
    $("lost").innerHTML = one
      ? `<p>None: you always get every one of your first ${state.lostTop} picks.</p>`
      : `<p>None: you always end up with at least one of any ${state.lostSize} of your first ${state.lostTop} picks.</p>`;
    return;
  }
  const when = (l) => (l.first && l.second ? "whoever picked first" : l.first ? "only if you picked first" : "only if you picked second");
  const intro = one
    ? `You can lose each of these. You always get the rest of your first ${state.lostTop}.`
    : `You can end up with none of these ${state.lostSize} together. Any other ${state.lostSize} of your first ${state.lostTop} always give you at least one.`;
  $("lost").innerHTML =
    `<p class="small">${intro}</p>` +
    `<ul class="lost-list">${lost.map((l) => `<li>${l.picks.map((p) => pickChip(p, true)).join("")} <span class="muted">${when(l)}</span></li>`).join("")}</ul>`;
}

function recompute() {
  rows = combinations(state.starts, state.listLength);
  state.open.clear();
  state.showAll = false;
  renderAll();
}

function renderAll() {
  renderSetup();
  renderPickList();
  renderRegions();
  renderResults();
  renderLost();
  writeHash();
}

function renderAfterPickChange() {
  renderRegions();
  renderResults();
  renderLost();
  writeHash();
}

$("starts").addEventListener("change", (e) => {
  state.starts = Number(e.target.value);
  state.listLength = 2 * state.starts;
  recompute();
});
$("listLength").addEventListener("change", (e) => {
  state.listLength = Number(e.target.value);
  recompute();
});
$("moveOrder").addEventListener("change", (e) => {
  state.moveOrder = e.target.value;
  renderResults();
  writeHash();
});
$("pickList").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-pick]");
  if (!b) return;
  state.regions[Number(b.dataset.pick)] = b.dataset.region;
  renderPickList();
  renderAfterPickChange();
});
$("pickList").addEventListener("input", (e) => {
  const i = e.target.dataset.name;
  if (i === undefined) return;
  state.names[Number(i)] = e.target.value.replace(/\|/g, "");
  renderAfterPickChange();
});
$("clearRegions").addEventListener("click", () => {
  state.regions = [];
  renderPickList();
  renderAfterPickChange();
});
$("copyLink").addEventListener("click", async (e) => {
  try {
    await navigator.clipboard.writeText(location.href);
    e.target.textContent = "Link copied";
  } catch {
    e.target.textContent = "Copy the address bar";
  }
  setTimeout(() => (e.target.textContent = "Copy link"), 1800);
});
$("rowFilter").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-filter]");
  if (!b) return;
  state.filter = b.dataset.filter;
  state.showAll = false;
  renderResults();
});
$("showAll").addEventListener("click", () => {
  state.showAll = true;
  renderResults();
});
function toggleRow(tr) {
  const key = tr.dataset.key;
  if (state.open.has(key)) state.open.delete(key);
  else state.open.add(key);
  renderResults();
}
$("results").addEventListener("click", (e) => {
  const tr = e.target.closest("tr.result");
  if (tr) toggleRow(tr);
});
$("results").addEventListener("keydown", (e) => {
  const tr = e.target.closest("tr.result");
  if (tr && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    toggleRow(tr);
  }
});
$("lostTop").addEventListener("change", (e) => {
  state.lostTop = Number(e.target.value);
  renderLost();
  writeHash();
});
$("lostSize").addEventListener("change", (e) => {
  state.lostSize = Number(e.target.value);
  renderLost();
  writeHash();
});

window.addEventListener("hashchange", () => {
  readHash();
  recompute();
});

readHash();
recompute();
