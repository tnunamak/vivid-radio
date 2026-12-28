// Writes down a visit as it happens, so somebody who was not there can see what it was like.
// It only watches: it reads the desk and never commands it. Everything it does may fail, and
// then the game goes on without it. A match is kept as the finger that played it, and the
// rest as short events in order: [milliseconds since the page opened, what, details].
//
// Events leave in small numbered pieces. Each piece waits on the phone until the site has
// taken it, so a lost signal or a closed page costs a delay and not the visit.
import { FRAMES, TOUCHES, bar, pack } from "./tape.mjs";
import { consentOf } from "./consent.mjs";
import { mark } from "./session.mjs";

const EVERY = 5000, PIECE = 24e3, INFLIGHT = 6e4, ROOM = 9e5, STEPS = 3000, SHELF = "lab:trace:";
const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");
const zeros = edges => new Array(edges.length + 1).fill(0);

// keep       remembers small answers for this phone, as the desk does.
// shelf      a localStorage, or nothing.
// post       (text, late, signal) => the status the site gave, or 0 for no answer.
// about      facts about the screen, asked for once.
// rules      a promise of the name of the exact rules on this page.
// sound      () => [state, clock] of the audio, or nothing.
// may        () => may a visit begin here at all? Asked again until it may.
export function createRecorder({ keep, shelf = null, post, about = () => ({}), rules = null, sound = () => null, may = () => true, muted = () => false, clock = Date.now, wait = (f, ms) => setTimeout(f, ms), every = (f, ms) => setInterval(f, ms) }) {
  let visit, phone, started, n, events, queue, size, flying, cancel, run, runs, frames, heard, faults, skip, touched, rate, pause = 0, strikes = 0, hold = 0, pumping = false, stamp = null, seen = null;

  // A visit has one stamp (consent.mjs), and all that is in it goes under that stamp or not at all.
  const consent = consentOf(keep), sessionOf = desk => desk.match?.session ?? desk.match;
  // Is somebody in a match that may not be told of? Then nothing they do to it is said either.
  const apart = () => !!(seen && sessionOf(seen)) && !consent.good(seen.permit);

  const say = (kind, more) => { events.push(more ? [Math.max(0, Math.round(clock() - started)), kind, more] : [Math.max(0, Math.round(clock() - started)), kind]); };
  const stampOf = name => name.split("~")[1];
  const stored = () => { const names = []; try { for (let i = 0; i < shelf.length; i++) { const name = shelf.key(i); if (name.startsWith(SHELF)) names.push(name); } } catch { /* A private window has no shelf. */ } return names.sort(); };
  const drop = piece => { queue = queue.filter(q => q !== piece); size -= piece.text.length; try { shelf.removeItem(piece.name); } catch { /* As above. */ } };
  const queued = piece => { queue.push(piece); size += piece.text.length; while (size > ROOM && queue.length > 1) drop(queue[0]); };

  function begin() {
    stamp = consent.stamp();
    phone = stamp; // The stamp is this phone's number.
    visit = hex(); started = clock(); n = 0; events = []; queue = []; size = 0; flying = 0; cancel = new AbortController(); run = null; runs = 0; frames = null; heard = ""; faults = 0; skip = true; touched = null; rate = [];
    const opened = (keep.get("visits") ?? 0) + 1; keep.set("visits", opened); let facts = {}; try { facts = about(); } catch { faults++; } say("visit", { clock: started, opened, ...facts });
    const mine = visit; rules?.then(name => { if (mine === visit && consent.good(stamp) && name) say("rules", { name }); }, () => {});
    // What an earlier visit could not send. The page is still loading, so it waits its turn.
    wait(safe(() => { if (mine !== visit) return; for (const name of stored()) if (!consent.good(stampOf(name))) shelf.removeItem(name); else if (!name.startsWith(SHELF + visit)) { const text = shelf.getItem(name); if (text) queued({ name, text, late: true }); } pump(); }), 2000);
  }

  // Cuts what has happened into pieces the site will take.
  function cut() {
    note(); if (!events.length) return;
    const piece = list => { const name = SHELF + visit + "." + String(n).padStart(5, "0") + "~" + stamp, text = JSON.stringify({ v: 1, visit, phone, n: n++, events: list }); try { shelf.setItem(name, text); } catch { /* Full or missing. It is still sent. */ } queued({ name, text }); };
    let list = [], long = 0; const all = events; events = [];
    for (const e of all) { const more = JSON.stringify(e).length; if (list.length && (long + more > PIECE || list.length >= 1000)) { piece(list); list = []; long = 0; } list.push(e); long += more; }
    piece(list);
  }
  async function deliver(piece) {
    if (!consent.good(stamp)) return true; // Asked right before each piece goes, however it goes.
    const from = cancel; piece.going = true; flying += piece.text.length; let status = 0;
    try { status = await post(piece.text, !!piece.late, from.signal); } catch { /* No signal. */ }
    if (from !== cancel) return true; // Recording was switched meanwhile.
    flying -= piece.text.length; piece.going = false;
    if (status >= 200 && status < 300 || status >= 400 && status < 500 && status !== 429 && status !== 408) { drop(piece); pause = 0; return true; }
    pause = Math.min(60000, pause * 2 || 5000); hold = clock() + pause; return false;
  }
  async function pump() {
    if (pumping || clock() < hold) return; pumping = true;
    try { let piece; while (consent.good(stamp) && (piece = queue.find(q => !q.going))) if (!await deliver(piece)) { wait(safe(pump), pause); break; } } finally { pumping = false; }
  }
  // The page may be gone in a moment. A phone lets only so much go out behind a closed page.
  function flush() { cut(); for (const piece of queue) if (!piece.going && flying + piece.text.length < INFLIGHT) deliver(piece); }

  // The finger since last time, with a mark to prove it was read back right, and how the picture kept up with it.
  function note() {
    if (run && !run.over) {
      const { s, log } = run.session;
      if (s.tick !== run.tick || log.length > run.at) do { const upto = Math.min(log.length, run.at + STEPS); say("hand", { run: run.id, tick: s.tick, ...(upto > run.at && { log: pack(log.slice(run.at, upto)) }), ...(upto === log.length && { mark: mark(s) }) }); run.at = upto; } while (run.at < log.length);
      run.tick = s.tick;
    }
    if (frames) { say("frames", frames); frames = null; }
    listen();
  }
  // Whether it can be heard, in every match and whenever that changes.
  function listen() {
    const now = run && !run.over && sound(); if (now) { // A match that is over is not heard, and the one after it may be one that is not told of.
      // Its clock is only asked again after a while, or a sound that runs would seem to stand still.
      const [admits, beat] = now, since = clock() - (run.asked ?? -Infinity), state = muted() ? "muted" : admits !== "running" ? admits : since > 1000 && since < 60000 && beat === run.beat ? "stuck" : heard === "stuck" && since <= 1000 ? heard : admits; if (!(since <= 1000)) { run.beat = beat; run.asked = clock(); }
      if (state !== heard) say("sound", { state: heard = state }); }
  }
  const here = () => ({ run: run.id, tick: run.session.s.tick, score: Math.round(run.session.s.score), mark: mark(run.session.s) });
  function finish(how, more) { note(); const { s } = run.session; say("end", { ...here(), how, ...(s.why && { why: s.why }), ...(s.won && { won: true }), ...more }); run.over = true; }
  function follow(desk, by) {
    const session = consent.good(desk.permit) ? sessionOf(desk) : null;
    if (run && run.session !== session) { if (!run.over) finish(by, { quit: true }); run = null; }
    if (!run && session) {
      const { game, turn } = desk, card = turn ? null : desk.do("games").find(q => q.id === game.id), carried = by === "carry";
      run = { session, id: runs++, at: 0, tick: -1, over: false, beat: -1 };
      say("start", { run: run.id, game: turn ? turn.pair.game : game.id, ...(turn && { version: Object.keys(turn.pair.rules).find(name => turn.pair.rules[name] === game) }), edition: game.edition ?? 1, seed: session.seed, height: session.height, ...(session.tune && { tune: session.tune }), level: session.level ?? 0, ...(card && !consent.ever && card.told), ...(carried && { carried, tick: session.s.tick }) });
      if (carried) note();
    }
    if (run && !run.over && session.s.over) finish("over");
  }

  const does = {
    // After every command, whether it was allowed or not.
    see(desk, name, more = {}, refused = false) {
      if (name === "touch") return; seen = desk; if (name === "lesson" || name === "drawn") { if (!apart()) say(name, more); return; } const spot = more.seen;
      if (name === "prefer" ? desk.asked : !(["carry", "pause", "resume", "beckon", "follow"].includes(name) && apart())) say("do", { name, ...(more.game && { game: more.game }), ...(more.side && { side: more.side }), ...(more.feel && { feel: more.feel }), ...(more.level != null && !refused && { level: more.level }), ...(spot != null && { seen: spot }), ...(refused && { refused }), screen: desk.screen });
      if (refused) return; follow(desk, name);
      if (run && !run.over && (name === "pause" || name === "resume")) { note(); say(name, here()); skip = true; }
    },
    // Every picture. ms is how long since the one before.
    frame(desk, ms) {
      seen = desk;
      if (rate) { if (ms > 0 && ms < 100) rate.push(ms); if (rate.length === 90) { rate.sort((a, b) => a - b); say("rate", { hz: Math.round(1000 / rate[45]) }); rate = null; } }
      if (desk.screen !== "play" || !run || run.over) { if (desk.screen !== "play") skip = true; return; }
      if (run.session.s.over) return follow(desk, "over");
      if (!(ms > 0)) return; // Somebody only looked. There was no picture.
      if (skip) { skip = false; return; } // The wait before the first picture is not a slow one.
      frames ??= { run: run.id, h: zeros(FRAMES), late: zeros(TOUCHES), long: [] };
      frames.h[bar(FRAMES, ms)]++; if (ms > 50 && frames.long.length < 30) frames.long.push([run.session.s.tick, Math.round(ms)]);
    },
    // When the glass was touched, and when a picture that knows of it was ready.
    touch(at) { touched ??= at; },
    drew(at) { if (touched == null) return; if (frames) frames.late[bar(TOUCHES, at - touched)]++; touched = null; },
    soft(sharp) { if (run) say("soft", { run: run.id, sharp }); },
    idle(where, x, y) { if (!apart()) say("idle", { where, x: Math.round(x), y: Math.round(y), ...(run && !run.over && { run: run.id, tick: run.session.s.tick }) }); },
    fault(what, where = "") { if (!apart() && faults++ < 20) say("fault", { what: String(what).slice(0, 160), where: String(where).slice(-80), ...(run && { run: run.id, tick: run.session.s.tick }) }); },
    away(hidden) { say(hidden ? "hidden" : "shown"); skip = true; if (hidden) flush(); else { hold = 0; pump(); } },
    // From here on the match goes on untold, with what it holds from now. What was told of it stays.
    cease() { if (run && !run.over) finish("ceased", { quit: true }); },
    // The game says that its sound may have changed, for this looks only now and then. It is sent with the rest.
    listen,
    flush,
    tick() { cut(); pump(); },
  };
  // Nothing here may reach the game. After a few failures it stops trying.
  function safe(work) { return (...a) => { try { if (attend()) work(...a)?.catch?.(() => { strikes++; }); } catch { strikes++; } }; }
  // Before anything else: is this visit still good? If not it is thrown away, with what of it
  // waits on the phone. When recording is on again a new one begins.
  function attend() {
    if (stamp !== null && !consent.good(stamp)) { stamp = null; cancel?.abort(); events = []; queue = []; run = frames = touched = null; for (const name of stored()) if (name.startsWith(SHELF + visit)) shelf.removeItem(name); }
    if (stamp === null && consent.on && strikes <= 5 && may()) begin();
    return stamp !== null && strikes <= 5;
  }
  // Off means off: what was not sent is thrown away, and so is this phone's number.
  // A page that was `told` by another only looks at what the phone has written down.
  function turn(on, told = false) {
    try { if (on) strikes = 0; if (!told) { try { if (!on) for (const name of stored()) shelf.removeItem(name); } finally { consent.turn(on); } } attend(); } catch { strikes++; }
  }
  const recorder = Object.fromEntries(Object.entries(does).map(([name, work]) => [name, safe(work)]));
  every(() => recorder.tick(), EVERY); safe(() => {})();
  // Not Object.assign, which would read these once and keep the first answer.
  return Object.defineProperties(recorder, Object.getOwnPropertyDescriptors({
    get on() { return consent.on; },
    get visit() { return consent.good(stamp) ? visit : null; }, get run() { return run?.id ?? null; },
    turn,
  }));
}
