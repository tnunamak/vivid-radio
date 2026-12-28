// Watch any recorded match, with the finger that played it. Only for whoever holds the key to
// the records, or on the lab's own computer. Nothing here is loaded for somebody who plays,
// and nothing from a record is ever put on the page as anything but text.
import { lazy, playable, rowsOf, tapeOf, visits } from "./tape.mjs";

const STYLE = `#watch{position:fixed;inset:0;z-index:9;display:grid;grid-template-columns:minmax(260px,360px) 1fr;background:var(--ink);color:var(--paper);font-size:15px}
#watch nav{overflow:auto;padding:16px;border-right:1px solid #ffffff1c}#watch h1{font-size:24px;margin:0 0 12px}#watch h2{font-size:15px;margin:18px 0 6px;color:var(--soft)}
#watch nav button{display:block;width:100%;text-align:left;padding:9px 12px;min-height:44px;border-radius:12px;background:#ffffff12;margin:4px 0}#watch nav button.on{background:var(--sun);color:#3a2b00;font-weight:800}#watch nav button:disabled{opacity:.45;cursor:default}
#watch section{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0;min-height:0;padding:12px}#watch canvas{flex:1;min-height:0;max-width:100%;object-fit:contain}
#watch .bar{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center;max-width:100%}#watch .bar button{min-height:40px;padding:0 12px;border-radius:10px;background:#ffffff1c;font-weight:700}#watch .bar button.on{background:var(--paper);color:var(--ink)}#watch .moments{max-height:96px;overflow:auto}
#watch input[type=range]{width:min(720px,100%)}#watch input[type=password]{width:100%;padding:12px;border-radius:12px;border:0;font:inherit;margin:8px 0}#watch .say{min-height:22px;color:var(--soft);text-align:center;margin:0}
@media(max-width:700px){#watch{grid-template-columns:1fr;grid-template-rows:34% 1fr}#watch nav{border:0}}`;
const make = (tag, text, more = {}) => Object.assign(document.createElement(tag), text == null ? {} : { textContent: text }, more), seconds = tick => (tick / 120).toFixed(1) + " s", RATES = [.25, .5, 1, 2, 4, 8];

async function read(kind, key) { const res = await fetch("api/" + kind, { headers: key ? { authorization: "Bearer " + key } : {} }); if (res.status === 404) return null; if (!res.ok) throw new Error("The site answered " + res.status + "."); return rowsOf(await res.text()); }
export function lists(trace, play) {
  const found = visits(trace), ids = new Set(found.map(v => v.visit));
  const all = found.filter(v => v.runs.length).map(v => ({ title: new Date(v.began).toLocaleString() + (v.phone ? ", phone " + v.phone.slice(0, 6) : ""), began: v.began, rules: v.rules, runs: v.runs.map(run => Object.assign(tapeOf(run), { version: run.version, score: run.end?.score, how: run.end ? run.end.quit ? "left" : "ended" : "cut off", pauses: run.pauses.map(p => p.tick) })) }));
  const days = new Map(); for (const p of play) if (playable(p) && !ids.has(p.visit)) { const day = p.at.slice(0, 10); if (!days.has(day)) days.set(day, { title: day + ", before visits were recorded", began: Date.parse(p.at), runs: [] }); days.get(day).runs.push(lazy({ ...p, check: { ticks: p.ticks, mark: p.mark }, how: p.quit ? "left" : "ended", pauses: [] }, p.log?.length ? [p.log] : null)); }
  return [...all, ...days.values()].sort((a, b) => b.began - a.began);
}

export async function open() {
  const root = make("div", null, { id: "watch" }), nav = make("nav"), side = make("section"); document.head.append(make("style", STYLE)); document.title = "Recorded matches"; document.body.append(root); root.append(nav, side); nav.append(make("h1", "Recorded matches"));
  const kept = (() => { try { return sessionStorage.getItem("lab:key"); } catch { return null; } })(); let key = kept, trace = null;
  try { trace = await read("trace"); if (!trace) trace = key && await read("trace", key); } catch (e) { nav.append(make("p", e.message)); return; }
  if (!trace) { // The site says nothing about records to somebody without the key.
    const form = make("form"), field = make("input", null, { type: "password", autocomplete: "off" }), say = make("p"); field.setAttribute("aria-label", "Key"); form.append(make("p", "Paste the key to the records. It is kept only until this tab is closed."), field, make("button", "Show them", { className: "on" }), say); nav.append(form); field.focus();
    await new Promise(done => { form.onsubmit = async e => { e.preventDefault(); key = field.value.trim(); try { trace = await read("trace", key); } catch (e) { say.textContent = e.message; return; } if (!trace) { say.textContent = "That key does not open them, or nothing has been recorded."; return; } try { sessionStorage.setItem("lab:key", key); } catch { /* Asked again next time. */ } form.remove(); done(); }; });
  }
  const list = lists(trace, await read("play", key).catch(() => null) ?? []), own = await fetch("stamp.json").then(r => r.json()).then(q => q.rules, () => null);
  if (!list.length) nav.append(make("p", "Nothing has been recorded yet."));
  const canvas = make("canvas"), g = canvas.getContext("2d"), range = make("input", null, { type: "range", min: 0, step: 1 }), says = make("p", "Pick a match.", { className: "say" }), controls = make("div", null, { className: "bar" }), moments = make("div", null, { className: "bar moments" }), playing = make("button", "Pause"); range.setAttribute("aria-label", "Moment in the match"); side.append(canvas, says, range, controls, moments);
  let show = null, rate = 1, going = true, last = 0, trail = [], turn = 0; const speeds = RATES.map(r => { const b = make("button", r + "×"); b.onclick = () => { rate = r; speeds.forEach(q => q.classList.toggle("on", q === b)); }; b.classList.toggle("on", r === 1); return b; });
  playing.onclick = () => { if (show && !going && show.match.finished) seek(0); going = !going; playing.textContent = going ? "Pause" : "Play"; }; controls.append(playing, ...speeds);
  // Going back means playing it again from the start, quickly and unseen.
  const seek = tick => { if (!show) return; if (tick < show.match.s.tick) show.match = show.begin(); while (show.match.s.tick < tick && !show.match.finished) show.match.run(Math.min(1 / 12, (tick - show.match.s.tick + .5) / 120)); trail = []; };
  range.oninput = () => seek(+range.value);

  async function watch(visit, tape, button) {
    const mine = ++turn; nav.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === button)); says.textContent = "Getting it ready."; show = null; moments.replaceChildren();
    const file = tape.version?.includes("-") ? "versions/" + tape.version : "games/" + (tape.version ?? tape.game), from = async base => { const { GAMES, rulesOf } = await import(new URL(base + "next/games.mjs", document.baseURI)).catch(() => ({ GAMES: {} })); if (Object.hasOwn(GAMES, tape.game)) { const { game, replay } = await rulesOf(tape.game), { createMatch } = await import(new URL(base + game.picture, document.baseURI)); return { game, createMatch, replay }; } const [{ default: game }, { createMatch }, { replay }] = await Promise.all([base + file + ".mjs", base + "kit/match.mjs", base + "kit/session.mjs"].map(name => import(new URL(name, document.baseURI)))); return { game, createMatch, replay }; };
    // The rules it was played by. The lab can take old ones out of git, and the site cannot.
    const here = new URL("./", document.baseURI).href; let parts = null; if (visit.rules && visit.rules !== own) parts = await from(here + "at/" + visit.rules + "/").catch(() => null); try { parts ??= await from(here); } catch { says.textContent = "That game is not here any more."; return; }
    const { game, createMatch, replay } = parts, found = []; let hearts, score = 0, best = null, exact = false;
    try { const end = replay(game, { ...tape, ticks: tape.check?.ticks ?? tape.ticks }, (q, heard = []) => { const { s = q } = q, add = (what, early = 1) => found.push([Math.max(0, s.tick - early * 120), what]); if (s.hearts < hearts) add("lost a life"); hearts = s.hearts; if (!score && s.score > 0) add("first points"); if (s.score - score > (best?.[2] ?? 0) && !s.over) best = [Math.max(0, s.tick - 120), "best moment", s.score - score]; score = s.score; for (const e of heard) { if (e.kind === "offer") add("a choice", 0); if (e.kind === "end") add("the end", 3); } }); exact = !!tape.check && end.record().mark === tape.check.mark; } catch { says.textContent = "This match cannot be played again by these rules."; return; }
    if (mine !== turn) return; if (best) found.push(best); for (const tick of tape.pauses) found.push([tick, "a pause"]); found.sort((a, b) => a[0] - b[0]);
    show = { begin: () => createMatch(game, { recording: tape, calm: true /* sped up, flashes would come too quickly */ }), tape, exact }; show.match = show.begin(); trail = []; going = true; playing.textContent = "Pause"; range.max = tape.ticks; canvas.width = 800; canvas.height = tape.height * 2;
    show.note = tape.whole === false ? "Part of the finger never arrived, so this may not be what happened." : exact ? "" : tape.check ? "Played by other rules than these, so this may not be what happened. Open it in the lab, or use theatre.mjs film." : "Nothing was left to check this against.";
    moments.replaceChildren(...found.slice(0, 60).map(([tick, what]) => { const b = make("button", seconds(tick) + " " + what); b.onclick = () => { seek(tick); going = true; playing.textContent = "Pause"; }; return b; }));
  }
  for (const visit of list) { nav.append(make("h2", visit.title)); visit.runs.forEach(tape => { const b = make("button", (tape.version ?? tape.game) + ", " + seconds(tape.ticks) + ", " + (tape.score ?? "no score") + ", " + tape.how, { disabled: !tape.parts?.length }); if (b.disabled) b.title = "Its finger was not kept."; b.onclick = () => watch(visit, tape, b); nav.append(b); }); }
  const frame = now => {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000) * rate; last = now; if (!show) return; const { match, tape } = show;
    if (going) for (let left = dt; left > 0 && !match.finished; left -= 1 / 12) match.run(Math.min(left, 1 / 12));
    g.setTransform(2, 0, 0, 2, 0, 0); match.draw(g); const { input } = match.session; trail.push(input.down ? [input.x, input.y] : null); if (trail.length > 14) trail.shift();
    g.lineCap = "round"; g.lineWidth = 5; trail.forEach((p, i) => { const q = trail[i - 1]; if (!p || !q) return; g.strokeStyle = "rgba(255,255,255," + i / 30 + ")"; g.beginPath(); g.moveTo(...q); g.lineTo(...p); g.stroke(); });
    if (input.down) { g.beginPath(); g.arc(input.x, input.y, 24, 0, 7); g.fillStyle = "#ffffff40"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke(); }
    const { s } = match; range.value = s.tick; says.textContent = seconds(s.tick) + " of " + seconds(tape.ticks) + ", score " + Math.round(s.score) + (s.hearts != null ? ", " + s.hearts + " left" : "") + (show.note ? ". " + show.note : "");
  };
  requestAnimationFrame(frame); return { list, seek, get show() { return show; } };
}
