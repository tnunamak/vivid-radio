// Writes down a visit as it happens, so somebody who was not there can see what it was like.
// It only watches: it reads the desk and never commands it. Everything it does may fail, and
// then the game goes on without it. A match is kept as the finger that played it, and the
// rest as short events in order: [milliseconds since the page opened, what, details].
//
// Events leave in small numbered pieces. Each piece waits on the phone until the site has
// taken it, so a lost signal or a closed page costs a delay and not the visit.
import { FRAMES, TOUCHES, bar, pack } from "./tape.mjs";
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
export function createRecorder({ keep, shelf = null, post, about = () => ({}), rules = null, sound = () => null, muted = () => false, clock = Date.now, wait = (f, ms) => setTimeout(f, ms), every = (f, ms) => setInterval(f, ms) }) {
  let visit, phone, started, n, events, queue, size, flying, cancel, run, runs, frames, heard, faults, skip, touched, rate, pause = 0, strikes = 0, off = keep.get("quiet") === true, stopped = off, hold = 0, pumping = false, latest = null;

  // What was played while recording was off stays on the phone for good. A match that began or
  // ran then is `apart` as long as this page lives. Its seed is kept too, because a long run may
  // be carried on in a later visit. That there is a list at all says it was off once.
  const apart = new WeakSet(), sessionOf = desk => desk.match?.session ?? desk.match, hushed = () => keep.get("hushed") ?? [];
  const remember = seeds => keep.set("hushed", [...hushed().filter(q => !seeds.includes(q)), ...seeds].slice(-500));
  const hush = session => { if (!session || apart.has(session)) return; apart.add(session); remember([session.seed]); };
  const waiting = () => { const seeds = []; try { for (let i = 0; i < shelf.length; i++) { const name = shelf.key(i); if (name.startsWith("lab:run:")) seeds.push(JSON.parse(shelf.getItem(name))?.seed); } } catch { /* As below. */ } return seeds.filter(Number.isInteger); };

  const say = (kind, more) => { if (!stopped) events.push(more ? [Math.max(0, Math.round(clock() - started)), kind, more] : [Math.max(0, Math.round(clock() - started)), kind]); };
  const stored = () => { const names = []; try { for (let i = 0; i < shelf.length; i++) { const name = shelf.key(i); if (name.startsWith(SHELF)) names.push(name); } } catch { /* A private window has no shelf. */ } return names.sort(); };
  const drop = piece => { queue = queue.filter(q => q !== piece); size -= piece.text.length; try { shelf.removeItem(piece.name); } catch { /* As above. */ } };
  const queued = piece => { queue.push(piece); size += piece.text.length; while (size > ROOM && queue.length > 1) drop(queue[0]); };

  function begin() {
    phone = keep.get("phone"); if (!/^[0-9a-f]{16}$/.test(phone ?? "")) keep.set("phone", phone = hex());
    visit = hex(); started = clock(); n = 0; events = []; queue = []; size = 0; flying = 0; cancel = new AbortController(); run = null; runs = 0; frames = null; heard = ""; faults = 0; skip = true; touched = null; rate = [];
    const opened = (keep.get("visits") ?? 0) + 1; keep.set("visits", opened); let facts = {}; try { facts = about(); } catch { faults++; } say("visit", { clock: started, opened, ...facts });
    const mine = visit; rules?.then(name => { if (mine === visit && name) say("rules", { name }); }, () => {});
    // What an earlier visit could not send. The page is still loading, so it waits its turn.
    wait(safe(() => { if (stopped || mine !== visit) return; for (const name of stored()) if (!name.startsWith(SHELF + visit)) { const text = shelf.getItem(name); if (text) queued({ name, text, late: true }); } pump(); }), 2000);
  }

  // Cuts what has happened into pieces the site will take.
  function cut() {
    note(); if (!events.length) return;
    const piece = list => { const name = SHELF + visit + "." + String(n).padStart(5, "0"), text = JSON.stringify({ v: 1, visit, phone, n: n++, events: list }); try { shelf.setItem(name, text); } catch { /* Full or missing. It is still sent. */ } queued({ name, text }); };
    let list = [], long = 0; const all = events; events = [];
    for (const e of all) { const more = JSON.stringify(e).length; if (list.length && (long + more > PIECE || list.length >= 1000)) { piece(list); list = []; long = 0; } list.push(e); long += more; }
    piece(list);
  }
  async function deliver(piece) {
    const from = cancel; piece.going = true; flying += piece.text.length; let status = 0;
    try { status = await post(piece.text, !!piece.late, from.signal); } catch { /* No signal. */ }
    if (from !== cancel) return true; // Recording was turned off meanwhile.
    flying -= piece.text.length; piece.going = false;
    if (status >= 200 && status < 300 || status >= 400 && status < 500 && status !== 429 && status !== 408) { drop(piece); pause = 0; return true; }
    pause = Math.min(60000, pause * 2 || 5000); hold = clock() + pause; return false;
  }
  async function pump() {
    if (pumping || stopped || clock() < hold) return; pumping = true;
    try { let piece; while (!stopped && (piece = queue.find(q => !q.going))) if (!await deliver(piece)) { wait(safe(pump), pause); break; } } finally { pumping = false; }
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
    const now = run && sound(); if (now) {
      // Its clock is only asked again after a while, or a sound that runs would seem to stand still.
      const [admits, beat] = now, since = clock() - (run.asked ?? -Infinity), state = muted() ? "muted" : admits !== "running" ? admits : since > 1000 && since < 60000 && beat === run.beat ? "stuck" : heard === "stuck" && since <= 1000 ? heard : admits; if (!(since <= 1000)) { run.beat = beat; run.asked = clock(); }
      if (state !== heard) say("sound", { state: heard = state }); }
  }
  const here = () => ({ run: run.id, tick: run.session.s.tick, score: Math.round(run.session.s.score), mark: mark(run.session.s) });
  function finish(how, more) { note(); const { s } = run.session; say("end", { ...here(), how, ...(s.why && { why: s.why }), ...(s.won && { won: true }), ...more }); run.over = true; }
  function follow(desk, by) {
    let session = sessionOf(desk); if (session) latest = session;
    if (by === "carry" && hushed().includes(session?.seed)) hush(session); if (session && apart.has(session)) session = null;
    if (run && run.session !== session) { if (!run.over) finish(by, { quit: true }); run = null; }
    if (!run && session) {
      const { game, turn } = desk, card = turn ? null : desk.do("games").find(q => q.id === game.id), carried = by === "carry";
      run = { session, id: runs++, at: 0, tick: -1, over: false, beat: -1 };
      say("start", { run: run.id, game: turn ? turn.pair.game : game.id, ...(turn && { version: Object.keys(turn.pair.rules).find(name => turn.pair.rules[name] === game) }), edition: game.edition ?? 1, seed: session.seed, height: session.height, ...(session.tune && { tune: session.tune }), level: session.level ?? 0, ...(card && !keep.get("hushed") && { best: card.best, plays: card.plays }), ...(carried && { carried, tick: session.s.tick }) });
      if (carried) note();
    }
    if (run && !run.over && session.s.over) finish("over");
  }

  const does = {
    // After every command, whether it was allowed or not.
    see(desk, name, more = {}, refused = false) {
      if (name === "touch") return; const seen = more.seen; say("do", { name, ...(more.game && { game: more.game }), ...(more.side && { side: more.side }), ...(more.feel && { feel: more.feel }), ...(more.level != null && { level: more.level }), ...(seen != null && { seen }), ...(refused && { refused }), screen: desk.screen });
      if (refused) return; follow(desk, name);
      if (run && !run.over && (name === "pause" || name === "resume")) { note(); say(name, here()); skip = true; }
    },
    // Every picture. ms is how long since the one before.
    frame(desk, ms) {
      if (rate) { if (ms > 0 && ms < 100) rate.push(ms); if (rate.length === 90) { rate.sort((a, b) => a - b); say("rate", { hz: Math.round(1000 / rate[45]) }); rate = null; } }
      if (desk.screen !== "play" || !run || run.over) { if (desk.screen !== "play") skip = true; return; }
      if (run.session.s.over) return follow(desk, "over");
      if (skip) { skip = false; return; } // The wait before the first picture is not a slow one.
      frames ??= { run: run.id, h: zeros(FRAMES), late: zeros(TOUCHES), long: [] };
      frames.h[bar(FRAMES, ms)]++; if (ms > 50 && frames.long.length < 30) frames.long.push([run.session.s.tick, Math.round(ms)]);
    },
    // When the glass was touched, and when a picture that knows of it was ready.
    touch(at) { touched ??= at; },
    drew(at) { if (touched == null) return; if (frames) frames.late[bar(TOUCHES, at - touched)]++; touched = null; },
    soft(sharp) { if (run) say("soft", { run: run.id, sharp }); },
    idle(where, x, y) { say("idle", { where, x: Math.round(x), y: Math.round(y), ...(run && !run.over && { run: run.id, tick: run.session.s.tick }) }); },
    fault(what, where = "") { if (faults++ < 20) say("fault", { what: String(what).slice(0, 160), where: String(where).slice(-80), ...(run && { run: run.id, tick: run.session.s.tick }) }); },
    away(hidden) { say(hidden ? "hidden" : "shown"); skip = true; if (hidden) flush(); else { hold = 0; pump(); } },
    flush,
    tick() { cut(); pump(); },
  };
  // Nothing here may reach the game. After a few failures it stops trying.
  function safe(work) { return (...a) => {
    // A page that was asleep missed being told. What the phone has written down counts.
    try { if (!off && ![does.frame, does.touch, does.drew].includes(work) && keep.get("quiet") === true) turn(false, true); if (off && [does.see, does.frame].includes(work)) hush(latest = sessionOf(a[0]) ?? latest); } catch { /* As below. */ }
    if (stopped && work !== does.tick) return; try { const answer = work(...a); answer?.catch?.(() => { strikes++; }); } catch { if (++strikes > 5) stopped = true; }
  }; }
  // Off means off: what was not sent is thrown away, and so is this phone's number.
  // A page that was `told` by another cleans up after itself, and leaves what they share alone.
  function turn(on, told = false) {
    try {
      off = !on; if (!told) keep.set("quiet", off); if (on === !stopped) return; hush(latest); for (const name of stored()) if (!told || name.startsWith(SHELF + visit)) shelf.removeItem(name);
      if (on) { remember(waiting()); stopped = false; strikes = 0; return void safe(begin)(); }
      stopped = true; cancel?.abort(); events = []; queue = []; run = frames = null; if (!told) for (const name of ["phone", "visits", "unsent"]) keep.set(name, null);
    } catch { stopped = true; }
  }
  const recorder = Object.fromEntries(Object.entries(does).map(([name, work]) => [name, safe(work)]));
  every(() => { if (!stopped) recorder.tick(); }, EVERY);
  if (!stopped) safe(begin)();
  // Not Object.assign, which would read these once and keep the first answer.
  return Object.defineProperties(recorder, Object.getOwnPropertyDescriptors({
    get on() { return !off; }, // Known here too, for a phone that keeps nothing.
    get visit() { return stopped ? null : visit; }, get run() { return run?.id ?? null; },
    turn,
    // May a match be sent by any other way? The one on the desk, or a run that waits, by its seed.
    hears(desk, seed) { try { return !off && keep.get("quiet") !== true && !apart.has(sessionOf(desk) ?? {}) && !hushed().includes(seed); } catch { return false; } },
  }));
}
