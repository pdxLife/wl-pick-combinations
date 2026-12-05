export function gameOf(players, teamSize = 1) {
  if (!teamSize) return;
  if (teamSize > 1) return teamSize <= 3 && players === teamSize * 2 ? `${teamSize}v${teamSize}` : undefined;
  if (players === 2) return "1v1";
  if (players >= 3 && players <= 6) return `ffa${players}`;
}

function describeSize(players, teamSize) {
  if (teamSize > 1) return `${players} players in teams of ${teamSize}`;
  return `${players} players, no teams`;
}

function moveOrderOf(v) {
  if (/cycl/i.test(v)) return "cyclic";
  if (/random/i.test(v)) return "random";
}

function distributionOf(v) {
  if (/pick|manual/i.test(v)) return "manual";
  if (/random|automatic|full|warlord|cit(y|ies)|scenario/i.test(v)) return "automatic";
}

const words = (label) => label.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase().trim();
const firstNumber = (v) => Number(String(v).match(/\d+/)?.[0]);

function sizeOf(v) {
  const vs = String(v).match(/\b([1-9])\s*v\s*([1-9])\b/i);
  if (vs) {
    const a = Number(vs[1]);
    if (Number(vs[2]) === a) return a === 1 ? { players: 2, teamSize: 1 } : { players: a * 2, teamSize: a };
    return { players: a + Number(vs[2]), teamSize: 0 };
  }
  const ffa = String(v).match(/(\d+)\s*(?:players?\s*)?(?:ffa|free[\s-]*for[\s-]*all)|(?:ffa|free[\s-]*for[\s-]*all)\D{0,20}(\d+)/i);
  if (ffa) return { players: Number(ffa[1] || ffa[2]), teamSize: 1 };
}

function jsonFields(value, label, fields, rosters) {
  if (Array.isArray(value)) {
    if (/players?$/i.test(label) && value.length && value.every((p) => p && typeof p === "object")) rosters.push(value);
    value.forEach((v) => jsonFields(v, label, fields, rosters));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) jsonFields(v, k, fields, rosters);
  } else if (label) {
    fields.push({ label: words(label), value: String(value) });
  }
}

function textFields(text) {
  const fields = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l !== "?");
  for (let i = 0; i < lines.length; i++) {
    const own = lines[i].match(/^([^:\t=]{2,100}?)\s*:$/);
    if (own) {
      if (i + 1 < lines.length && !/:$/.test(lines[i + 1])) fields.push({ label: words(own[1]), value: lines[++i] });
      continue;
    }
    const m = lines[i].match(/^([^:\t=]{2,60}?)\s*(?:[:=]|\t+)\s*(.+)$/);
    if (m) fields.push({ label: words(m[1].replace(/^["']|["']$/g, "")), value: m[2].replace(/^["']|["',]+$/g, "") });
  }
  return fields;
}

function rosterSize(roster) {
  const teams = new Map();
  for (const p of roster) {
    const team = p.team ?? p.Team;
    if (team === undefined || team === null || team === -1 || /^(none|-1)$/i.test(String(team))) continue;
    teams.set(String(team), (teams.get(String(team)) || 0) + 1);
  }
  if (!teams.size) return { players: roster.length, teamSize: 1 };
  const sizes = [...new Set(teams.values())];
  return { players: roster.length, teamSize: sizes.length === 1 && teams.size * sizes[0] === roster.length ? sizes[0] : 0 };
}

function findTemplate(text, templates) {
  const id = text.match(/TemplateID=(-?\d+)|\/templates\/(-?\d+)/i);
  if (id) {
    const t = templates.find((t) => String(t.id) === (id[1] || id[2]));
    if (t) return t;
  }
  const lower = text.toLowerCase();
  return templates
    .filter((t) => lower.includes(t.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
}

export function readSettings(text, templates = []) {
  const fields = [];
  const rosters = [];
  let json;
  try {
    json = JSON.parse(text);
  } catch {}
  if (json && typeof json === "object") jsonFields(json, "", fields, rosters);
  else fields.push(...textFields(text));

  const out = {};
  let size;
  let players;
  let teamSize;
  for (const { label, value } of fields) {
    if (/move order/.test(label)) out.moveOrder ??= moveOrderOf(value);
    else if (/automatic territory distribution|automatic or manual distribution/.test(label)) out.distribution ??= /^\s*(true|yes|auto)/i.test(value) ? "automatic" : /^\s*(false|no|manual)/i.test(value) ? "manual" : undefined;
    else if (/^(territory )?distribution$/.test(label)) out.distribution ??= distributionOf(value);
    else if (/^starts?\b|territory limit|starting territories|territories per player|starts per player|picks? per player/.test(label)) out.starts ??= firstNumber(value) || undefined;
    else if (/^(size|game size|game type|mode|format)$/.test(label)) size ??= sizeOf(value);
    else if (/^(number of )?players$|^player count$/.test(label) && /^\s*\d+\s*$/.test(value)) players ??= Number(value);
    else if (/^teams?$|team size|teams of/.test(label)) {
      if (/^\s*(none|no teams?|no|0|false)\s*$/i.test(value)) teamSize ??= 1;
      else if (/of\s*(\d+)/i.test(value)) {
        const [, count, each] = value.match(/(?:(\d+)\s*teams?\s*)?of\s*(\d+)/i);
        teamSize ??= Number(each);
        if (count) players ??= Number(count) * Number(each);
      }
      else if (/team size/.test(label)) teamSize ??= firstNumber(value) || undefined;
    }
  }
  const loose = !fields.length;
  if (loose && !out.distribution && /players pick|manual(ly)? distribut|manual territory distribution/i.test(text)) out.distribution = "manual";
  if (loose && !out.moveOrder) {
    const m = text.match(/(no[\s-]*luck\s*cycl\w*|cycl\w*|random)\s+move\s+order/i);
    if (m) out.moveOrder = moveOrderOf(m[1]);
  }
  if (loose && !out.starts) {
    const m = text.match(/(\d+)\s+(?:starts|starting territories|territories|picks)\s+(?:per|for each|each)\s+player/i);
    if (m) out.starts = Number(m[1]);
  }

  if (!size && rosters.length) size = rosterSize(rosters[0]);
  if (!size && players) size = { players, teamSize: teamSize ?? 1 };
  if (!size && loose) size = sizeOf(text);
  if (size) {
    out.game = gameOf(size.players, size.teamSize);
    if (!out.game) out.size = size.teamSize ? describeSize(size.players, size.teamSize) : `${size.players} players in uneven teams`;
  }

  const template = findTemplate(text, templates);
  if (template) out.template = template;
  return out;
}
