// Draws steps.json, the newer games step by step, then climb.json, which measure.mjs writes for the
// earlier ones, and what people really played of all of them, for whoever has the key.
import { load } from "./games/index.mjs";
import { gather, tally } from "./gather.mjs";
import { rowsOf } from "./kit/tape.mjs";
import { GAMES, SHOWN } from "./next/games.mjs";

// Above this a habit earns half of what playing does, and the game is next in line for work.
const LIMIT = .5, KEY = "climb-key", $ = id => document.getElementById(id);
const make = (tag, more = {}, ...inside) => { const e = document.createElementNS(/^(svg|path|line|circle|rect|text|g)$/.test(tag) ? "http://www.w3.org/2000/svg" : "http://www.w3.org/1999/xhtml", tag); for (const [k, v] of Object.entries(more)) v != null && e.setAttribute(k, v); e.append(...inside); return e; };
const percent = v => Math.round(v * 100) + "%", number = v => v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? Math.round(v / 1e3) + "K" : v < 10 && v % 1 ? v.toFixed(2) : Math.round(v).toLocaleString("en-US");
const span = s => !Number.isFinite(s) ? "?" : s < 100 ? Math.round(s) + " s" : (s / 60).toFixed(1) + " min", cap = s => s >= 179 ? "3 min or more" : span(s);
const day = at => new Date(at).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CST";
const table = (heads, rows) => make("table", {}, make("thead", {}, make("tr", {}, ...heads.map(h => make("th", { scope: "col", class: h.words ? "words" : null }, h.name ?? h)))), make("tbody", {}, ...rows.map(r => make("tr", {}, ...r.map((c, i) => make("td", { class: heads[i].words ? "words" : null }, String(c)))))));

function tip(e, text) {
  const box = $("tip"), show = (x, y) => { box.textContent = text; box.hidden = false; const w = box.offsetWidth, h = box.offsetHeight; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px"; box.style.top = (y - h - 14 < 8 ? y + 22 : y - h - 14) + "px"; };
  e.setAttribute("tabindex", "0"); e.addEventListener("pointermove", q => show(q.clientX, q.clientY)); e.addEventListener("pointerdown", q => show(q.clientX, q.clientY));
  e.addEventListener("focus", () => { const r = e.getBoundingClientRect(); show(r.left + r.width / 2, r.top); }); for (const off of ["pointerleave", "blur"]) e.addEventListener(off, () => { box.hidden = true; });
}
const tile = (name, value, note) => make("div", { class: "tile" }, make("span", {}, name), make("b", {}, value), make("span", {}, note));

// ---- The newer games ----
function newerGames(told) {
  const title = id => GAMES[id]?.name ?? "In the sea", late = (a, b) => Date.parse(b.at) - Date.parse(a.at);
  const sheetsOf = id => told.sheets.filter(s => s.game === id).sort(late), stepsOf = id => told.steps.map((s, i) => [s, i]).filter(([s]) => s.game === id).sort((a, b) => (b[0].end === "waiting") - (a[0].end === "waiting") || late(a[0], b[0]) || b[1] - a[1]).map(([s]) => s);
  // By the weights. A part that nobody could judge is left out of both sides, so two scorings compare only if they judged the same parts.
  const total = sheet => { let got = 0, most = 0; for (const [part, { mark }] of Object.entries(sheet.marks)) if (mark != null) { got += told.weights[part] * mark / 5; most += told.weights[part]; } return { got: Math.round(got), most, share: got / most }; }, judged = sheet => Object.entries(sheet.marks).filter(([, m]) => m.mark != null).map(([part]) => part).join();
  const newer = SHOWN.map(([id]) => id).sort((a, b) => total(sheetsOf(b)[0]).share - total(sheetsOf(a)[0]).share);
  // The match in the sea is not on the games page. A sheet with `one` comes from a single reader who had worked on the game, so it stands behind the others, whatever its total.
  const one = id => sheetsOf(id)[0].one; if (sheetsOf("river").length) newer.push("river");
  for (const id of newer) { const [sheet, before] = sheetsOf(id), { got, most, share } = total(sheet), step = before && judged(before) === judged(sheet) ? got - total(before).got : null; $("totals").append(make("li", {}, make("a", { href: "#" + id }, title(id)), make("div", {}, make("b", {}, String(got)), make("small", {}, " of the " + most + " points that could be judged" + (step == null ? "" : (step < 0 ? ", −" + -step : ", +" + step) + " since " + day(before.at)))), make("div", { class: "track" }, make("div", { class: "fill", style: "width:" + share * 100 + "%" })), make("p", {}, "What would lift it most: " + sheet.lift), ...(one(id) ? [make("p", { class: "one" }, "Marked by one AI reader who had worked on it, so it may be too kind. Do not rank it with the others.")] : []))); }
  const STEP = { live: "Live", refused: "Refused", rests: "Rests", waiting: "Waiting" }, WHEN = { goal: "What it is about", move: "What the finger does", confirmation: "That it worked" }, say = mark => mark == null ? "not known" : String(mark), next = part => told.checks?.[part] ? "Next check: " + told.checks[part] : "Nobody could judge it yet.";
  const lastLive = told.steps.filter(s => s.end === "live").sort(late)[0], counted = end => told.steps.filter(s => s.end === end).length;
  $("last").textContent = "Last step: " + title(lastLive.game) + ", " + day(lastLive.at) + ". So far " + counted("live") + " steps went live, and " + (counted("refused") + counted("rests")) + " were refused or put to rest." + (counted("waiting") ? " Waiting for the next release: " + counted("waiting") + "." : "");
  { const all = newer.filter(id => !one(id)).flatMap(id => Object.values(sheetsOf(id)[0].marks)).filter(m => m.mark != null), apart = all.filter(m => m.other !== m.mark).length;
    $("marksabout").textContent = "Each part has a mark from 0 to 5, by the scoring sheet of a game design handbook. Where the two readers differ, the lower mark stands. Touch a mark to see why." + newer.filter(one).map(id => " " + title(id) + " had only one reader, who had worked on it.").join("");
    $("marksend").textContent = "The two readers differed in " + apart + " of " + all.length + " marks" + (all.some(m => m.other - m.mark > 1) ? ", nearly always by one." : ", never by more than one.") + " A difference of one between two games may mean nothing.";
    $("marksnot").append(...Object.keys(told.checks ?? {}).map(part => make("li", {}, make("strong", {}, part + " is not known yet. "), next(part))));
    $("marks").append(make("table", { class: "marks" }, make("thead", {}, make("tr", {}, make("th", { scope: "col" }, "Part, and its weight"), ...newer.map(id => make("th", { scope: "col" }, make("a", { href: "#" + id }, title(id), one(id) ? make("small", { class: "one" }, "one reader") : ""))))), make("tbody", {}, ...Object.entries(told.weights).map(([part, weight]) => make("tr", {}, make("td", {}, part + " ", make("small", {}, String(weight))), ...newer.map(id => { const m = sheetsOf(id)[0].marks[part], cell = make("td", { class: m.mark == null ? "m not" : "m", style: "--v:" + (m.mark ?? 0) }, m.mark ?? "?"); tip(cell, title(id) + ", " + part.toLowerCase() + ": " + say(m.mark) + "\n" + (m.mark == null ? next(part) : m.why)); return cell; }))))));
  }
  for (const id of newer) {
    const [sheet, before] = sheetsOf(id), hands = told.hands[id], steps = stepsOf(id), FIRST = 3;
    const line = s => make("li", {}, make("span", { class: "end " + s.end }, STEP[s.end]), s.end === "waiting" ? make("span", { class: "yet" }, "Not live yet") : make("time", { datetime: s.at }, day(s.at)), make("strong", {}, s.what), ...[["before", "Viewers before: "], ["after", "Viewers after: "], ["why", ""]].filter(([k]) => s[k]).map(([k, lead]) => make("p", { class: "what" }, (s.before || k !== "after" ? lead : "Viewers: ") + s[k])));
    const list = some => make("ul", { class: "tries" }, ...some.map(line));
    $("newer").append(make("section", { id, class: "game", "aria-labelledby": "h-" + id }, make("h2", { id: "h-" + id }, make("img", { loading: "lazy", src: "art/" + id + ".webp", alt: "" }), title(id)),
      make("p", {}, make("strong", {}, total(sheet).got + " of the " + total(sheet).most + " points that could be judged. "), "Marked " + day(sheet.at) + (sheet.one ? ", by one AI reader who had worked on it." : ".")), make("p", {}, make("strong", {}, "What holds it down most: "), sheet.holds),
      make("h3", {}, "Clear at first sight?"), make("ul", { class: "gate" }, ...Object.entries(sheet.gate).map(([k, g]) => make("li", {}, make("b", {}, WHEN[k] + ": " + g.state), make("p", {}, (g.state === "not yet shown" ? (sheet.one ? "The reader" : "Both readers") + " saw it: " : "") + g.why)))),
      make("h3", {}, "Does practice pay?"), make("div", { class: "key" }, make("span", {}, hands.of), make("span", {}, make("i", { class: "dot" }), "Clumsy hand"), make("span", {}, make("i", { class: "dot on" }), "Good hand")),
      ...hands.rows.map(([name, low, mid, high]) => { const row = make("div", { class: "hand" }, make("span", {}, name), make("div", { class: "reach" }, ...(low == null ? [] : [make("i", { style: `left:${Math.min(low, high)}%;width:${Math.abs(high - low)}%` }), make("b", { style: `left:${low}%` })]), make("b", { class: "on", style: `left:${high}%` })), make("span", {}, (low ?? "–") + " → " + high)); tip(row, name + ", " + hands.of.toLowerCase() + "\nClumsy hand: " + (low ?? "not tried") + (mid == null ? "" : "\nMiddling hand: " + mid) + "\nGood hand: " + high); return row; }),
      make("p", { class: "soft" }, hands.say),
      make("details", {}, make("summary", {}, "Why each mark"), make("ul", { class: "reason" }, ...Object.entries(sheet.marks).map(([part, m]) => make("li", {}, make("span", { class: m.mark == null ? "n not" : "n" }, m.mark ?? "?"), make("div", {}, make("strong", {}, part), " ", make("small", {}, "weight " + told.weights[part] + (m.mark == null ? ", not known" : "") + (m.mark == null || m.other == null || m.other === m.mark ? "" : ", the other reader gave " + say(m.other)) + (before && before.marks[part].mark !== m.mark ? ", was " + say(before.marks[part].mark) : ""))), make("p", {}, (m.mark == null ? "The pictures show: " : "") + m.why), ...(m.mark == null ? [make("p", {}, next(part))] : []))))),
      make("h3", {}, "Steps, newest first"), list(steps.slice(0, FIRST)), ...(steps.length > FIRST ? [make("details", {}, make("summary", {}, steps.length - FIRST === 1 ? "The step before" : "The " + (steps.length - FIRST) + " steps before"), list(steps.slice(FIRST)))] : [])));
  }
  if (newer.includes(location.hash.slice(1))) $(location.hash.slice(1)).scrollIntoView(); // It did not exist when the browser looked for it.
}
const told = await fetch("steps.json").then(r => r.ok ? r.json() : null).catch(() => null);
if (told) newerGames(told);
else { // The earlier games below do not need it.
  $("last").textContent = "The marks and steps of the newer games are missing, because they could not be loaded. Reload to try again. The earlier games are here.";
  for (const id of ["totals", "marks", "h-steps"]) $(id).closest("section").hidden = true;
}

// ---- The earlier games ----
const data = await fetch("climb.json").then(r => r.json()), names = Object.fromEntries((await load()).map(g => [g.id, g.name])), called = id => names[id] ?? id;
const lines = Object.fromEntries(Object.keys(names).map(id => [id, data.measured.filter(m => m.game === id).sort((a, b) => a.live < b.live ? -1 : 1)]).filter(([, l]) => l.length));
const now = Object.values(lines).map(l => l.at(-1)).sort((a, b) => b.habit.share - a.habit.share), clear = now.filter(m => m.habit.sure[1] < LIMIT), weak = now.filter(m => m.habit.sure[0] >= LIMIT);
const climbs = [...data.climbs ?? []].sort((a, b) => a.at < b.at ? 1 : -1);
$("when").textContent = "Simulated players last measured a changed game " + day(data.measured.map(m => m.live).sort().at(-1)) + ".";
$("tiles").append(
  ...(climbs.length ? [tile("Design score of " + called(climbs[0].game), "+" + climbs[0].height, climbs[0].tries.length + " ideas tried, " + climbs[0].tries.filter(t => t.end === "kept").length + " kept")] : []),
  tile("Playing clearly beats a habit", clear.length + " of " + now.length, now.length - clear.length - weak.length + " unclear, " + weak.length + (weak.length === 1 ? " does not" : " do not")),
  tile("Weakest by this measure", called(now[0].game), "a habit earns " + percent(now[0].habit.share)),
  tile("Changes tried", String(data.tries.length), data.tries.filter(t => t.end === "live").length + " went live"));

{ // A long bar would squeeze all the others, so the scale stops a little past the longest.
  const top = Math.max(1, Math.ceil(now[0].habit.share * 5) / 5), at = v => Math.min(100, v / top * 100) + "%";
  $("habitkey").append(make("span", {}, make("i", { style: "width:0;height:14px;border-left:1.5px dashed var(--soft)" }), "Next in line for work: 50% or more"), make("span", {}, make("i", { style: "width:18px;height:1.5px;background:var(--ink)" }), "Likely range"));
  for (const m of now) {
    const row = make("div", { class: "bar", "aria-label": called(m.game) + ", " + percent(m.habit.share) }, make("span", {}, called(m.game)), make("div", { class: "track" }, make("div", { class: "fill", style: "width:" + at(m.habit.share) }), make("div", { class: "limit", style: "left:" + at(LIMIT) }), make("div", { class: "sure", style: "left:" + at(m.habit.sure[0]) + ";width:calc(" + at(m.habit.sure[1]) + " - " + at(m.habit.sure[0]) + ")" })), make("span", {}, percent(m.habit.share)));
    tip(row, called(m.game) + ": " + percent(m.habit.share) + "\nLikely between " + m.habit.sure.map(percent).join(" and ") + "\nBest habit: " + m.habit.name + "\nNext in line at " + percent(LIMIT)); $("habit").append(row);
  }
}

// Every idea of a climb in the order it was tried. The line is the best version so far, held against the game the climb began with.
const WHY = { kept: "Kept", fell: "Thrown out", worse: "Not better", liked: "Liked, but another idea was liked more", little: "Added too little for one more rule", lost: "Lost the second round, before stricter judges and on fresh matches", broken: "Did not run" };
$("designabout").textContent = "AI judges compare each version with the game as it was when the climb began, by the tests of a game design handbook. 0 is just as good, 100 is better in everything without a doubt. An idea reaches the judges only if simulated players show that lazy play and short runs did not get worse. The one that is kept was judged again by stricter judges, so it can stand a little below a first mark.";
for (const c of climbs) {
  const W = Math.max(290, Math.min(640, $("design").clientWidth)), H = 210, L = 34, R = 20, T = 16, B = 30, n = c.tries.length, top = Math.max(40, ...c.tries.map(t => t.height ?? 0)) + 10, x = i => L + i / n * (W - L - R), y = v => T + (1 - v / top) * (H - T - B), kept = c.tries.filter(t => t.end === "kept").length;
  const svg = make("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": called(c.game) + ": " + n + " ideas, the best stands at " + c.height + " against the version before" });
  for (const v of [0, 20, 40]) svg.append(make("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--line)" }), make("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
  let path = "M" + x(0) + " " + y(0), best = 0; c.tries.forEach((t, i) => { if (t.end === "kept") { path += "H" + x(i + 1) + "V" + y(t.height); best = t.height; } });
  svg.append(make("path", { d: path + "H" + x(n), fill: "none", stroke: "var(--mark)", "stroke-width": 2, "stroke-linejoin": "round" }));
  c.tries.forEach((t, i) => { const at = x(i + 1), g = make("g", {}, make("rect", { x: at - 11, y: T, width: 22, height: H - T - B + 8, fill: "transparent" }), t.height == null ? make("line", { x1: at, x2: at, y1: y(0) - 5, y2: y(0) + 5, stroke: "var(--soft)", "stroke-width": 2 }) : make("circle", { cx: at, cy: y(t.height), r: 5, fill: t.end === "kept" ? "var(--mark)" : "var(--card)", stroke: "var(--mark)", "stroke-width": 2 })); tip(g, t.name + (t.height == null ? "" : ": +" + t.height) + "\n" + t.idea + "\n" + WHY[t.end] + (t.why ? ": " + t.why : "")); svg.append(g); });
  svg.append(make("text", { x: L, y: H - 6 }, "First idea"), make("text", { x: W - R, y: H - 6, "text-anchor": "end" }, "Idea " + n), make("text", { class: "now", x: W - R, y: y(best) - 10, "text-anchor": "end" }, best ? "Best: +" + best : "Nothing better yet"));
  $("design").append(make("div", { class: "design" }, make("h3", {}, called(c.game) + ", " + day(c.at)), svg, make("details", {}, make("summary", {}, "All " + n + " ideas, and why " + (n - kept) + " were not kept"), make("ul", { class: "tries" }, ...c.tries.map(t => make("li", {}, make("span", { class: "end" + (t.end === "kept" ? " live" : "") }, t.height == null ? "Out" : "+" + t.height), make("strong", {}, t.name), make("p", {}, t.idea), make("p", { class: "what" }, WHY[t.end] + (t.why ? ": " + t.why : "") + ".")))))));
}

// What the lines can show. `limit` is where a game becomes the next in line.
const SHOWS = [
  { name: "What a mindless habit earns", better: "Lower is better.", of: m => m.habit.share, say: percent, limit: LIMIT, more: m => "\nLikely " + m.habit.sure.map(percent).join(" to ") + "\nBest habit: " + m.habit.name },
  { name: "Strong player's score over a beginner's", better: "Higher means that practice pays. Below 1× it does not.", of: m => m.score.strong / (m.score.beginner || 1), say: v => v.toFixed(1) + "×" },
  { name: "How long an ordinary run lasts", better: "Stopped after 3 minutes. Longer is not always better.", of: m => m.seconds.ordinary, say: span },
  { name: "Longest wait for a point", better: "Lower is better.", of: m => m.quiet, say: span },
];
// A version whose runs came out the same only changed in words or colour, and is no step.
const steps = Object.entries(lines).map(([id, l]) => [id, l.filter((m, i) => !i || JSON.stringify(m.score) !== JSON.stringify(l[i - 1].score))]).filter(([, l]) => l.length > 1);
function draw({ of, say, limit, better, more }) {
  $("better").textContent = better; $("moves").replaceChildren(...steps.map(([id, all]) => {
    const W = 280, H = 130, L = 46, R = 48, T = 14, B = 24, most = Math.max(...all.map(of), limit ? 1 : 0), step = 10 ** Math.floor(Math.log10(most || 1)), top = Math.ceil(most / step * 2 - 1e-9) / 2 * step, last = all.length - 1, y = v => T + (1 - v / top) * (H - T - B), x = i => L + i / last * (W - L - R);
    const svg = make("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": called(id) + ": " + all.map(m => say(of(m))).join(", then ") });
    for (const v of [0, top]) svg.append(make("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--line)" }), make("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, say(v)));
    if (limit) svg.append(make("line", { x1: L, x2: W - R, y1: y(limit), y2: y(limit), stroke: "var(--soft)", "stroke-width": 1.5, "stroke-dasharray": "6 4" }), make("text", { x: L - 6, y: y(limit) + 4, "text-anchor": "end" }, say(limit)));
    svg.append(make("path", { d: all.map((m, i) => (i ? "L" : "M") + x(i) + " " + y(of(m))).join(""), fill: "none", stroke: "var(--mark)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    all.forEach((m, i) => { const g = make("g", {}, make("circle", { cx: x(i), cy: y(of(m)), r: 16, fill: "transparent" }), make("circle", { cx: x(i), cy: y(of(m)), r: 4.5, fill: "var(--mark)", stroke: "var(--card)", "stroke-width": 2 })); tip(g, (i === last ? "Live now, since " : "Live from ") + day(m.live) + "\n" + say(of(m)) + (more?.(m) ?? "")); svg.append(g); });
    svg.append(make("text", { class: "now", x: x(last) + 9, y: y(of(all[last])) + 4 }, say(of(all[last]))), make("text", { x: L, y: H - 4 }, "First version"), make("text", { x: W - R, y: H - 4, "text-anchor": "end" }, "Live now"));
    return make("div", {}, make("h3", {}, called(id)), svg);
  }));
}
$("which").append(...SHOWS.map((q, i) => make("option", { value: i }, q.name))); $("which").addEventListener("change", e => draw(SHOWS[e.target.value])); draw(SHOWS[0]);

$("allabout").textContent = "Scores and lengths are the middle of 16 runs, or 6 for the strong player, stopped after 3 minutes. Two and a Sun is different: it shows the share won of 48 whole matches, and waits for a goal by either side.";
$("all").append(table(["Game", "Habit earns", "Beginner scores", "Ordinary scores", "Strong scores", "A run lasts", "Longest wait for a point", { name: "Best habit", words: true }], now.map(m => { const won = m.game === "bowl", show = v => won ? percent(v) : number(v); return [called(m.game), percent(m.habit.share), show(m.score.beginner), show(m.score.ordinary), show(m.score.strong), won ? span(m.seconds.ordinary) : cap(m.seconds.ordinary), span(m.quiet), m.habit.name]; })));

const ENDS = { live: "Live", dropped: "Dropped", paused: "Paused", beside: "To compare" };
$("tries").append(...[...data.tries].sort((a, b) => a.at < b.at ? 1 : -1).map(t => make("li", {}, make("span", { class: "end " + t.end }, ENDS[t.end]), make("strong", {}, called(t.game)), make("p", {}, t.what), make("p", { class: "what" }, t.found))));

// ---- Real plays ----
// The key comes once, behind the #, which a browser never sends to a site. Then this browser keeps it.
const given = /^#k=([0-9a-f]{64})$/.exec(location.hash)?.[1]; let key = given;
try { key ??= localStorage.getItem(KEY); } catch { /* A private window forgets it. */ }
const kept = async kind => { const r = await fetch("api/" + kind, { headers: { authorization: "Bearer " + key } }); if (!r.ok) throw r.status; return rowsOf(await r.text()); };
if (!key) $("realabout").textContent = "What people really played is private. Open this page once with the owner's link and this browser remembers it.";
else try {
  const [trace, play] = await Promise.all([kept("trace"), kept("play")]); try { localStorage.setItem(KEY, key); } catch { /* It still works this once. */ }
  if (given) history.replaceState(null, "", location.pathname); // Only now, so that a reload after a failure still has the key.
  // A game on the games page is here by itself, also while nobody has played it. The others are folded away, and only those that somebody played.
  const all = gather({ trace, play }), title = { river: "In the sea", ...Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.name])), ...names }, live = ["river", ...SHOWN.map(([id]) => id)];
  const { games, visits } = tally(all, Object.keys(title)), of = id => games.find(g => g.game === id), plays = games.reduce((n, g) => n + g.plays, 0), minutes = games.reduce((n, g) => n + g.seconds, 0) / 60;
  const HEADS = ["Game", "Plays", "Time", "Usual length", "Left or cut off", "Played again at once", "Phones"], row = g => [title[g.game], g.plays, span(g.seconds), span(g.usual), g.left, g.again, g.phones], others = games.filter(g => !live.includes(g.game));
  $("realabout").textContent = "Together " + plays + (plays === 1 ? " play, " : " plays, ") + Math.round(minutes) + " minutes in " + visits.length + (visits.length === 1 ? " visit" : " visits") + ". Our own test phones are left out, and anybody can send the site a made-up play. This is still few enough to read as stories, not as numbers.";
  $("plays").append(table(HEADS, live.map(id => of(id) ? row(of(id)) : [title[id]])));
  for (const tr of $("plays").querySelectorAll("tbody tr")) if (tr.cells.length === 1) tr.append(make("td", { class: "words", colspan: HEADS.length - 1 }, "no plays yet"));
  $("older").hidden = false; $("olderplays").append(others.length ? table(HEADS, others.map(row)) : make("p", { class: "about" }, "No plays yet."));
  // Single visits are told of the earlier games only.
  const before = tally(all, Object.keys(names)).visits; if (before.length) $("visits").append(make("h2", { style: "margin:22px 0 4px;font-size:16px" }, "Latest visits to the earlier games"), table(["When", "Played", { name: "Games, in order", words: true }], before.slice(-12).reverse().map(v => [day(v.began), span(v.runs.reduce((n, r) => n + (r.end?.tick ?? r.ticks) / 120, 0)), v.runs.map(r => called(r.game)).filter((n, i, l) => n !== l[i - 1]).join(", ")])));
} catch (e) {
  $("realabout").textContent = "The real plays could not be read just now. Reload to try again. If it stays like this, the link may have been replaced.";
}
document.body.dataset.ready = "yes";
