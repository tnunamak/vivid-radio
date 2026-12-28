// THE PAGE'S HALF OF A MATCH IN THE RIVER (river.js has the sea's half): when it begins and ends, what the song is, the finger, and the numbers.
//
// The rules, the song's beats, where the player stands and the recording are the game's own (visit.mjs), which is not even loaded before somebody enters.
// Its view is the only thing that both halves read. The numbers are words of the page that are moved and faded, never laid out again while a match runs.
// Whatever goes wrong or is left, end() gives the sea its water back at once.
import {ROOM, MIDDLE, HIGH, highOf} from "./river.js"
import {CALL, createCall, createTact} from "./river-call.js"
import {createBelief} from "./river-belief.js"
import {AWAY, setOut} from "./back.js"
import {COUNTED, PICTURES, createCount} from "./river-switch.js"

export const REST = 6, LAST = 15, SHORT = 100, PATIENCE = 65, AFTER = 30, WATER = 155, FAREWELL = 4, TELLS = .4, READING = 5, SWIPES = 150, SHOWS = 1.5, IDLE = 45, EDGE = .5, LEFT = 40, HOLDS = 20 // seconds of the open sea before a match is asked for; how long the end of one stays; with less calm water than this left the next match needs other water; how long to wait for calm water (the sea itself says no after 60 at the most); how long to leave the sea alone when it has none; how much of it a match asks for; how long what is said of a match that broke off stays; when the line about the recording comes after an end; how long the way in may last for somebody who has not read that line yet; how far the finger goes that shows a swipe, and how long it takes each time; how long a match waits for its first touch; so close to the end of its water a match is broken off, whatever the song does; how much of the song must be left for a heart to come, so that the call, the way in and the first touch all fall into it: after that the match runs on into the next song; and how long the sea is held at the most for a heart that has not come yet
/** Nobody is asked to play at fewer pictures a second than this, counted over so many seconds. The sign before a rival takes the heart lasts a third of a second: seven pictures of it can be read and answered, three cannot. The sea's own clock keeps up down to 15 (world-clock.js), so above this every clock agrees. */
export {PICTURES, COUNTED}
/** May a match ask for its water now? What cannot be cut short would only use up the time of the search: a dive, a visit inside, somebody on the way through a gate, and a drawn world, which comes seldom. And whoever has the view or the lead in hand is busy with the sea. An open gate that nobody is in closes by itself (portal.js). */
export const mayAsk = ({portal, door, dive, plane, temple, looks, free}) => !looks && !(free > .02) && !!portal && !portal.lead && !portal.cam && portal.ink !== 1 && !door?.stage && !dive?.active && !(dive?.k > 0) && !plane?.active && !temple?.on
/** What the radio lays over the sea: a dialog, the settings, a sheet, the view for drivers. Nobody is asked anything behind it. */
export const COVERS = "dialog[open],#console:not([hidden]),#sheet:not([hidden]),body.drive"
/** What somebody reads whose match was broken off with its sea. Nobody has won or lost. */
export const soFar = ([you, ...others]) => you > Math.max(...others) ? "You were ahead" : you > 0 ? "You had " + you : "The sea moved on"
export const FLY = 98 / 60, LEADS = 36, FLIES = 38, UNDER = (LEADS + FLIES) / 2 + 1 // seconds a number takes to its owner and on to the score; how large the best score is, and a number that sets out; how far below a score it stays, so that they never touch, also beside a swimmer at the top
const soft = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v) }, NAMES = ["You", "Blue", "Gold"], COLOURS = ["#ff8f7e", "#6cc9f5", "#f0c84e"], SCORES = [[200, 34], [80, 34], [320, 34]]

/** What one reads at the end: always your own distance. Whoever shares the most has won by the rules, and a loss is never by nothing. */
export const endOf = (scores, winner) => { const best = Math.max(...scores.filter((n, i) => i !== 0)), by = Math.abs(scores[winner] - (winner ? scores[0] : best)); return winner ? `${NAMES[winner]} beat you by ${by}` : by ? `You won by ${by}` : "You won the tie" }
/** Where a finger is in the picture of the rules. box: the sea's canvas on the page. high: how much of the plane it shows from top to bottom. */
export const onPlane = (x, y, box, high) => [200 + (x - box.left - box.width / 2) * high / box.height, MIDDLE + (y - box.top - box.height / 2) * high / box.height]
/** And back: a place of the rules on the page. */
export const onPage = (x, y, box, high) => [box.left + box.width / 2 + (x - 200) * box.height / high, box.top + box.height / 2 + (y - MIDDLE) * box.height / high]
/** A number that flies: first to whoever owns it now, so that one sees who, and then up to the score, but never onto it. What was saved begins at its owner. from, to, score: [x, y]. */
export function flight(age, from, to, score) {
  const a = soft(age / FLY / .45), e = soft((age / FLY - .5) / .5), x = from[0] + (to[0] - from[0]) * a, y = from[1] + (to[1] - from[1]) * a
  return [x + (score[0] - x) * e, y + (score[1] - y) * e, 1 - .32 * e]
}

/** load() -> {createVisit, withSound}: the game and its sounds, without which it can also be played. sound, station: what they may use of the radio and which station it plays (doors.js, soundOf, stationOf). moved(on): somebody has entered, or is home again. stop(): somebody who never played has left the heart alone so often that it should not come again. now(): real seconds, which also pass while the sea rests. */
export function createRiver({load, sound, station, cuesFrom, moved = () => {}, stop = () => {}, page = window, numbers: asks = CALL, now = () => performance.now() / 1000}) {
  const {document} = page, el = (kind, more) => Object.assign(document.createElement(kind), more), style = el("style"), layer = el("div", {id: "river"}), out = el("button", {type: "button", className: "out", textContent: "×"}), grip = el("button", {type: "button", id: "riverTake", hidden: true}), again = el("button", {type: "button", className: "again"}), line = el("div", {className: "line", hidden: true})
  style.textContent = AWAY + `#river{position:fixed;z-index:1;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;font:700 1px/1 system-ui,sans-serif;visibility:hidden}#river.on{visibility:visible}
#river>span,#river>i{pointer-events:none;position:absolute;left:0;top:0;transform-origin:0 0;opacity:0;will-change:transform,opacity;white-space:nowrap;font-style:normal;font-variant-numeric:tabular-nums;text-shadow:0 0 3px #14060f,0 1px 6px #14060fcc}
#river>.told::before{content:"";position:absolute;z-index:-1;inset:-34px -76px;background:radial-gradient(closest-side,#14060fd9,#14060fb3 45%,#14060f00)}
#river .stake{color:#4a0713;text-shadow:none}#river .word{color:#fff3ec}#river>i{width:46px;height:46px;border-radius:50%;background:currentColor}#river>.way{width:100px;border-radius:0;background:linear-gradient(90deg,transparent,currentColor)}
#river>.out{position:absolute;left:8px;top:calc(8px + env(safe-area-inset-top));width:48px;height:48px;border:0;border-radius:50%;background:none;color:#fff3ec;font:500 26px/48px system-ui,sans-serif;opacity:.6;text-shadow:0 0 4px #14060f;cursor:pointer}
#river>.again{position:absolute;left:50%;bottom:calc(13% + env(safe-area-inset-bottom));min-width:210px;height:76px;margin-left:-105px;border:0;border-radius:38px;background:#fff3ec;color:#3a0a1c;font:700 28px/76px system-ui,sans-serif;cursor:pointer;visibility:hidden;opacity:0;transform:translateY(16px)}#river.asks>.again{visibility:visible;opacity:1;transform:none;transition:opacity .2s,transform .25s cubic-bezier(.2,.8,.3,1)}
#river>.line{visibility:hidden;opacity:0;position:absolute;left:60px;right:4px;max-width:400px;top:calc(8px + env(safe-area-inset-top));display:flex;align-items:center;min-height:48px;pointer-events:none;color:#fff3ec;font:500 13px/1.35 system-ui,sans-serif;text-shadow:0 0 3px #14060f,0 1px 6px #14060f}#river>.line[hidden]{display:none}#river.told>.line{visibility:visible;opacity:1;transition:opacity .25s}#river>.line::before{content:"";position:absolute;z-index:-1;left:-60px;width:100vw;top:calc(-8px - env(safe-area-inset-top));bottom:-44px;background:linear-gradient(#14060fd9,#14060fb3 50%,#14060f00)}
#river .line button{flex:none;min-width:44px;height:44px;border:0;padding:0 12px;background:none;color:inherit;cursor:pointer;font:650 13px/44px system-ui,sans-serif;text-decoration:underline;opacity:1;pointer-events:auto}
#riverTake{position:fixed;z-index:1;left:-48px;top:-48px;width:96px;height:96px;padding:0;border:0;border-radius:50%;background:none;pointer-events:none;opacity:0}#riverTake[hidden],body.drive #riverTake{display:none}#riverTake:focus-visible{opacity:1;outline:3px solid #fff3ec;outline-offset:0;box-shadow:0 0 0 6px #14060f99}` // the line about the recording: at the top edge beside the button; on a dark that fades out downwards. The final scores make room for it before it comes
  out.setAttribute("aria-label", "To the sea"); grip.setAttribute("aria-label", "Take the beating heart and play"); layer.append(line, out, again)
  // One number: it writes only what has changed, and moves without a new layout.
  const word = (kind, tag = "span") => { const node = el(tag, {className: kind}), it = {node, said: null, dim: -1, hue: ""}; layer.append(node); return it }
  const put = (it, text, x, y, size, dim, hue = "") => {
    if (it.dim !== dim) it.node.style.opacity = it.dim = dim; if (!dim) return
    if (text !== null && it.said !== text) it.node.textContent = it.said = text; if (it.hue !== hue) it.node.style.color = it.hue = hue
    it.node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${size.toFixed(3)}) translate(-50%,-50%)`
  }
  const scores = [0, 1, 2].map(() => word("score")), stake = word("stake"), way = word("way", "i"), hand = word("hand", "i") /* under the words */, said = word("word"), you = word("word"), told = word("told"), fly = Array.from({length: 4}, () => ({...word("fly"), who: 0, n: 0, from: [0, 0], at: -9}))
  for (const it of [...scores, stake, said, you, told, ...fly]) it.node.style.fontSize = "40px" // drawn large and made smaller, so that a number that grows stays sharp
  document.head.append(style); document.body.append(layer, grip)

  const radio = {id: "", rows: null, at: 0, playing: false, bands: null}, box = {left: 0, top: 0, width: 1, height: 1}, OFF = {phase: "off", events: [], count: 0}
  const counts = createCount(); let visit = null, coming = null, view = OFF
  let world = null, on = false, here = false, calm = 0, clock = null, wall = 0, memory = null, quick = false, t = 0, turn = 0, early = null, held = null, since = 0, turnOf = 0, bye = 0, call = null, waited = 0, holds = 0, there = false, clear = false, idle = 0, off = false, eyes = false, mouse = null, over = false
  const tact = createTact((() => { try { return page.localStorage } catch { return null } })(), asks, () => stop()), still = () => !!page.matchMedia?.("(prefers-reduced-motion: reduce)").matches, covered = () => !!document.querySelector(COVERS)
  /** What the sea's half reads (river.js). */
  const part = {shown: 0, high: HIGH, heart: {x: 200, y: MIDDLE, r: 20}, us: null, news: false, call: null, /** Where the rivals of later evenings will strike, who remember the player (river-belief.js), or null. */ belief: null, step: () => view, /** Seconds that the way in must still last (visit.mjs, unread). */ get left() { return since < READING ? visit?.unread || 0 : 0 }}
  let freed = null // the number of the last one who let go, until the heart has another holder
  function notice() { for (let j = 0; j < view.count; j++) { const e = view.events[j]; if (e.kind === "theft" && e.loose && freed) freed.at = -9 /* caught before it was safe: the rings are taken back */; if (/theft|save|free|catch|opening/.test(e.kind)) freed = null; if (e.kind === "theft" || e.kind === "save" || e.kind === "free" || e.kind === "opening" && e.who >= 0) if (e.n > 0) { const f = fly[turn++ % fly.length]; f.who = e.who; f.n = e.n; f.from[0] = e.x; f.from[1] = e.y; f.at = t; if (f.own = e.kind === "save" || e.kind === "free") freed = f } } }
  function lay() {
    const b = world.canvas.getBoundingClientRect(); if (b.left === box.left && b.top === box.top && b.width === box.width && b.height === box.height) return
    if (held) { touch("c", held); held = null } // the same place of the glass is another place of the match now: that is no swipe, so the finger is let go where it was. A finger that does not play yet (early) stays: on the way in the sea always slides, for the radio's bar goes away
    box.left = b.left; box.top = b.top; box.width = b.width; box.height = b.height; part.high = highOf(b.width / b.height)
  }
  /** Can the line about the recording be read? What the radio lays over the sea lies over the line too, and at an end the line comes a moment later (numbers). */
  const legible = () => here && !covered() && !(view.phase === "over" && view.over <= TELLS)
  const fetched = () => coming ??= load().then(game => { there = true; return game })
  async function enter() {
    const mine = ++turnOf; on = true; since = 0; for (const f of fly) f.at = -9
    try { const {createVisit, withSound} = await fetched(); if (!on || mine !== turnOf || left()) return; if (!visit) { const sounds = withSound && sound, plain = createVisit({cuesFrom, line, sound: sounds || null, station, readable: legible, remembers: true}); visit = sounds ? withSound(plain, {...sound, bands: () => radio.bands}) : plain } } catch { coming = null; if (mine === turnOf) end(); return } // a weak signal: the sea stays as it is
    view = visit.view; world.water.river = part; visit.begin({room: ROOM, seconds: WATER}, world.water.match)
  }
  /** From now on somebody is in the match and no longer in the radio. */
  function appear() { if (bye) end(); here = true; layer.classList.add("on"); setOut(document, true); moved(true) }
  /** The invitation (river-call.js). Whoever listens keeps the sea as it is, so at first somebody only looks out (calm.js, watch). Once calm water is near the sea is asked for it, which takes some seconds, and then the heart comes. */
  const enough = () => radio.rows.length / 60 - radio.at >= LEFT
  const watch = yes => { if (eyes !== yes) { eyes = yes; world?.water.match?.watch?.(yes ? {seconds: WATER, room: ROOM} : null) } }
  function offer(dt, free) {
    const water = world.water.match; if (!water || off && !call) return
    if (calm === Infinity && !call?.shown && !call?.going && (holds += dt) > HOLDS) return retract() // whoever listens gets the sea back, and later it is tried again
    if (call) {
      if (call.done) return retract()
      if (call.going) { if (!call.told) { call.told = true; tact.ignored() } return } // it sinks because nobody took it, and that belongs to the song in which it came
      if (!heard()) return breaks()
      if (!free || water.state !== "ready") return call.shown ? sinks() : retract()
      if (!call.shown && (waited += dt) > asks.wait) retract(); return
    }
    if (radio.playing && radio.rows) tact.hears(dt)
    if (calm === Infinity && !heard()) return breaks()
    if (water.state === "ready" && calm === Infinity) { if (!free || !quick || !there && (waited += dt) > asks.wait) return retract(); if (!there || !tact.due) return; if (!radio.rows || !enough()) return retract(); call = part.call = createCall({still: still(), numbers: asks}); waited = 0; world.water.river = part; return }
    if (calm === Infinity) { if (water.state !== "looking" || !free) retract(); return }
    calm = free && radio.rows && enough() && tact.may && heard() ? calm + dt : Math.min(calm + dt, 0)
    watch(calm > REST && quick); if (eyes && water.near != null && tact.soon(water.near) && water.ask({seconds: WATER, room: ROOM})) { watch(false); tact.tried(); calm = Infinity; waited = holds = 0; fetched().catch(() => { coming = null }) } // from here on the sea gives way, and the game comes: nobody is invited to one that is not there
  }
  /** It is over, and the sea is the sea again. */
  function retract() { if (call) call = part.call = world.water.river = null; calm = -asks.again; world.water.match?.give() }
  /** Something came between, so nobody has left it alone. It sinks, and from now on no finger takes it. */
  function sinks() { if (call.going) return; call.going = call.told = true; call.can = false; tact.was() }
  /** Nobody looks any more. What was only looked for has cost no try. */
  function withdraw() { if (on || !world || !call && calm !== Infinity) return; untold(); call = part.call = world.water.river = null; calm = 0; world.water.match?.give() }
  const untold = () => { if (!call?.told) call?.shown ? tact.was() : tact.untried() }
  /** The song has stopped or another one begins, or something of the radio lies over the sea. */
  const heard = () => radio.playing && !covered(), breaks = () => call?.shown ? sinks() : withdraw()
  /** A finger on the heart takes it. That is not yet play: the lens rises first, and until then one can read what is recorded. */
  function take(e) {
    idle = 0
    if (!offered() || e.isPrimary === false /* the first finger is busy with the sea */ || e.button || e.target !== world.canvas) return
    lay(); const [x, y] = onPage(call.x, call.y, box, part.high); if (Math.hypot(e.clientX - x, e.clientY - y) > asks.finger) return
    e.stopImmediatePropagation(); e.preventDefault(); seize(); early = e; try { layer.setPointerCapture(e.pointerId) } catch { /* the finger has gone already */ } enter()
  }
  function seize() { call.taken = true; call.can = false; call = null; tact.taken(); appear(); mark() }
  /** May the heart be taken now? */
  const offered = () => !on && !!call?.can && clear && heard() && world?.water.match?.state === "ready"
  /** Whoever cannot see it, or uses keys, finds a button while the heart is there. A mouse sees that it can be taken. */
  function mark() {
    const can = offered(); if (grip.hidden === can) grip.hidden = !can; let near = false
    if (can) { lay(); const [x, y] = onPage(call.x, call.y, box, part.high); grip.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; near = !!mouse && mouse.target === world.canvas && Math.hypot(mouse.x - x, mouse.y - y) <= asks.finger }
    if (near !== over && world?.canvas) world.canvas.style.cursor = (over = near) ? "pointer" : ""
  }
  grip.onclick = () => { if (!offered()) return; idle = 0; seize(); out.focus?.({preventScroll: true}); enter() }
  const points = e => { mouse = e.pointerType === "mouse" ? {x: e.clientX, y: e.clientY, target: e.target} : null }; document.addEventListener("pointermove", points, {passive: true})
  document.addEventListener("pointerdown", take, true)
  /** Another match, in the same calm water if enough of it is left. */
  function once() {
    if (left() || !on || view.phase !== "over") return
    since = 0; for (const f of fly) f.at = -9; const water = world.water.match; visit.begin({room: ROOM, seconds: WATER}, water); const {ready} = water /* longer by now, if the sea could */; if (!ready || (ready.length - water.gone) / ready.speed < SHORT) { visit.stop(); visit.begin({room: ROOM, seconds: WATER}, water) }
  }
  again.onclick = once
  function end() {
    if (bye) { clearTimeout(bye); bye = 0; return hide() }
    if (!on) return
    on = false; part.call = part.belief = memory = null; calm = world?.water.match?.refused ? -AFTER : 0; early = held = null
    try { visit?.stop() } finally { view = OFF; try { if (world) { world.water.river = null; world.water.match?.give() } } finally { if (here) hide() } }
  }
  function hide() { here = false; turnOn("asks", false); turnOn("told", false) /* both show themselves even in a hidden layer */; layer.classList.remove("on"); setOut(document, false); moved(false) }
  /** A match breaks off and nobody has lost: its sea has gone, and the page keeps the last picture until another is built, or its water is at an end. The numbers stay for a moment. */
  function lost() {
    if (!on || !here || !view.scores || view.phase === "ready" || view.phase === "asking") return end()
    const {scores, phase} = view, told = phase !== "over"; if (told) farewell([...scores])
    here = false; end(); here = true; turnOn("asks", false); turnOn("told", false); bye = setTimeout(end, FAREWELL * 1000)
  }
  /** The sea has let the match's half go, because it had a fault. Whoever is in a match comes home as from any that breaks off, and an invitation goes unseen. Another half may join later and is asked anew. */
  function gone() { if (!on && !call && !eyes && calm !== Infinity) return; if (on) lost(); else withdraw(); eyes = false; calm = 0; part.shown = 0; part.us = null }
  /** Has it? Asked before anything of a match goes on, for a picture may be long in coming while the song is heard and fingers move. */
  const left = () => { if (!world || world.water.match) return false; gone(); return true }
  function farewell(all) {
    const k = box.height / part.high, at = (x, y) => onPage(x, y, box, part.high), [x, y] = at(200, 520); for (const it of [stake, said, hand, you, ...fly]) put(it, null, 0, 0, 1, 0)
    for (let i = 0; i < 3; i++) scores[i].node.textContent = scores[i].said = String(all[i]); put(told, soFar(all), x, y, 34 / 40 * k, 1, COLOURS[0])
  }
  const ready = () => view.phase === "ready" && part.shown === 1 // nobody plays before the lens is up
  const thumb = [200, 668] // where the finger was last, in the picture of the rules
  const touch = (letter, e) => (onPlane(e.clientX, e.clientY, box, part.high).forEach((v, i) => { thumb[i] = v }), !!visit && !left() && on && (letter !== "d" || view.phase !== "ready" || ready()) && visit.touch(letter, ...thumb, e))
  const down = e => { if (left() || !on || e.target === out || line.contains(e.target)) return; if (view.phase === "over" || again === e.target) return; if (!touch("d", e)) { if (!early && e.isPrimary !== false && (view === OFF || view.phase === "asking" || view.phase === "ready")) early = e } else { held = e; try { layer.setPointerCapture(e.pointerId) } catch { /* the finger has gone already */ } } }
  const up = letter => e => { if (early?.pointerId === e.pointerId) early = null; if (touch(letter, e)) held = null }
  layer.addEventListener("pointerdown", down); layer.addEventListener("pointermove", e => { if (early?.pointerId === e.pointerId) early = e; if (touch("m", e)) held = e }); layer.addEventListener("pointerup", up("u")); layer.addEventListener("pointercancel", up("c")); out.onclick = end
  const hidden = () => { if (document.hidden) { end(); withdraw() } }; document.addEventListener("visibilitychange", hidden)

  const kept = {}, turnOn = (name, yes) => { if (kept[name] !== yes) layer.classList[(kept[name] = yes) ? "add" : "remove"](name) }
  function numbers() {
    const k = box.height / part.high, at = (x, y) => onPage(x, y, box, part.high), show = part.shown, waits = view.phase === "ready" || view.phase === "asking", edge = MIDDLE - part.high / 2 + (out.offsetTop - 8 + (view.phase === "over" ? 52 * soft(view.over / .2) : 0)) / k; let first = -1, best = 0
    const held = [0, 0, 0]; for (const f of fly) if (t - f.at < FLY) held[f.who] += f.n
    for (let i = 0; i < 3; i++) { const n = view.scores[i] - held[i]; if (n > best) { best = n; first = i } }
    for (let i = 0; i < 3; i++) { const [x, y] = at(SCORES[i][0], edge + SCORES[i][1]), best = view.phase === "over" ? view.winner : first; put(scores[i], String(view.scores[i] - held[i]), x, y, (i === best ? LEADS : 21) / 40 * k, waits ? 0 : show, COLOURS[i]) }
    const {heart} = part, [hx, hy] = at(heart.x, heart.y - 1); put(stake, String(view.heart.stake), hx, hy, (view.heart.stake > 99 ? 19 : 24) / 40 * k, view.heart.stake > 0 && view.heart.holder >= 0 ? show : 0)
    for (const f of fly) { const age = t - f.at; if (age >= FLY) { put(f, null, 0, 0, 1, 0); continue } const p = (part.us ?? view.swimmers)[f.who], low = edge + SCORES[f.who][1] + UNDER, under = (x, y) => at(x, Math.max(low, y)), mine = under(p.x, p.y - 44), [x, y, s] = flight(age, f.own ? mine : under(...f.from), mine, under(SCORES[f.who][0], low)); put(f, "+" + f.n, x, y, FLIES / 40 * k * s, show * Math.min(1, (FLY - age) * 6), COLOURS[f.who]) }
    if (waits) { const p = (part.us ?? view.swimmers)[0], [x, y] = at(p.x + (p.x > 260 ? -80 : 80), p.y - 6); put(you, "You", x, y, 34 / 40 * k, show) } else put(you, null, 0, 0, 1, 0)
    // The end: who has won and by how much, and one thing to do. Whoever has lost can go on at once.
    const over = view.phase === "over", {winner} = view, comes = over ? soft((view.over - (winner ? .3 : .8)) / .2) : 0, looks = view.phase === "asking" && !world.water.match?.ready && since > 1
    if (over) { const next = visit.career?.evening, [x, y] = at(200, 520); put(told, endOf(view.scores, winner), x, y, (winner ? 34 : 44) / 40 * k, comes, COLOURS[winner]); again.textContent = next > visit.match.s.evening ? "Evening " + next : "Again" }
    else { const [x, y] = at(200, 560); put(told, "Looking for calm water", x, y, 24 / 40 * k, looks ? 1 : 0, "#fff3ec") }
    turnOn("asks", comes > 0); turnOn("told", !over || view.over > TELLS)
    // The words of a first match, and the finger that shows what they mean.
    const w = view.word; if (w.text !== lesson) { lesson = w.text; read = t } if (!w.text || view.phase !== "playing" && view.phase !== "ready") { put(said, null, 0, 0, 1, 0); put(hand, null, 0, 0, 1, 0); put(way, null, 0, 0, 1, 0); round = -1; return }
    const in_ = Math.min(1, (t - read) * 8) * show; put(said, w.text, ...at(200, 598), k, in_); if (w.hand === "swipe") return swipes(w, k, at, in_); put(way, null, 0, 0, 1, 0)
    const a = (t - read) % 1.1 / 1.1, e = a * a * (3 - 2 * a), moves = w.hand === "drag", [fx, fy] = at(200 + (moves ? (e - .5) * 80 * w.dx : 0), 668 + (moves ? (e - .5) * 80 * w.dy : w.hand === "lift" ? -34 * e : w.hand === "hold" ? -26 * Math.max(0, 1 - 3 * a) : 0))
    put(hand, null, fx, fy, k, (w.hand === "lift" ? 1 - e : w.hand === "hold" ? Math.min(1, 3 * a) : 1) * in_ * .85, "#fff")
  }
  // The finger that shows a swipe sets out under the player's own, goes the very way that counts, and leaves a trail that stays for a moment: one only has to do the same. Near an edge the whole of it moves inwards.
  function swipes(w, k, at, in_) {
    const a = (t - read) % SHOWS / SHOWS, n = Math.floor((t - read) / SHOWS), wide = box.width / k / 2 - 30, low = MIDDLE + part.high / 2 - 30, inside = (x, dx, a, b) => Math.max(a - Math.min(0, dx), Math.min(b - Math.max(0, dx), x)); if (n !== round) { round = n; begins[0] = thumb[0]; begins[1] = thumb[1] }
    const dx = w.dx * SWIPES, dy = w.dy * SWIPES, x = inside(begins[0], dx, 200 - wide, 200 + wide), y = inside(begins[1], dy, 0, low), e = soft(a / .4), much = in_ * (1 - soft((a - .8) / .2)), [fx, fy] = at(x + dx * e, y + dy * e), [mx, my] = at(x + dx * e / 2, y + dy * e / 2)
    put(hand, null, fx, fy, k, much * .95, COLOURS[0]); put(way, null, mx, my, k, much * .8, COLOURS[0]); way.node.style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scale(${(SWIPES * e * k / 100).toFixed(3)},${(.7 * k).toFixed(3)}) translate(-50%,-50%)`
  }
  let lesson = "", read = 0, round = -1; const begins = [0, 0]
  return {
    get on() { return on || !!bye }, get view() { return view }, end, lost,
    /** What the radio plays, once before the steps of every picture. bands: how loud the song is, two rows a second, or null while nobody knows. The match goes on here. */
    hear(id, rows, at, playing, bands = null) {
      left(); if (id !== radio.id) breaks(); if (playing) tact.song(id); radio.id = id; radio.rows = rows; radio.at = at; radio.playing = playing; radio.bands = bands; if (view === OFF) return
      t = world.frame.t; visit.picture(now(), radio, t); if (visit.memory !== memory) { memory = visit.memory; part.belief = memory && createBelief(memory) } part.news = true; notice()
    },
    /** A sea was built, or built again: a match in the old one is over. */
    built(now, canvas) { if (!bye) end(); withdraw(); calm = 0; world = {water: now.water, canvas, frame: now.frame} },
    /** After every picture. free: nothing else has the sea now. */
    picture(free) {
      // Whoever listens and waits does so in real seconds. The sea's clock takes four steps in a picture at most, so with few pictures it falls behind, and a slow phone would wait for a heart that never comes. While the sea rests nothing counts, and after a long sleep only one second does.
      clear = free; const {t: sea} = world.frame, real = now(), step = clock === null ? 0 : Math.max(0, Math.min(.25, sea - clock)); let dt = 0; if (sea !== clock) { if (clock !== null) dt = Math.max(0, Math.min(1, real - wall)); clock = sea; wall = real }
      quick = !!counts(real)
      if (left()) return mark()
      if (!on) { offer(dt, free); return mark() }
      since += dt; if (view === OFF) { if (since > 20) end(); return } // the game is still on its way
      if (view.phase === "off") return end()
      lay(); if (early && ready()) { if (touch("d", early)) held = early; early = null }
      if (view.phase === "over") for (const f of fly) f.at -= 4 * step // the last ones hurry: what has been won stands there with who has won
      numbers(); if (view.phase === "asking") { const water = world.water.match; if (water?.refused || since > PATIENCE) end(); else if (water?.state === "none") water.ask({seconds: WATER, room: ROOM}) /* it takes no word while its lens goes home from the last match */ } // no free water, or a song that nobody knows
      else if (view.phase === "over") { if (view.over > LAST || world.water.match.ends - sea < 1) end() }
      // Somebody took the heart and laid the phone down: the sea gets its water back.
      else if (view.phase === "ready") { if ((idle += dt) > IDLE) end() }
      // A match ends with a beat of the song (bridge.mjs). If the sound only creeps that beat never comes, but the sea swims on.
      else if (world.water.match.ends - sea < EDGE) lost()
      if (view.phase !== "ready") idle = 0; if (view.phase === "playing" && !off) tact.plays()
    },
    /** Turned off in the settings, or on again (river-switch.js). A heart that is there sinks; a match goes on to its end. */
    rest(yes) { if (off === yes) return; off = yes; tact.anew(); /* and so nothing is kept from here on */ if (!off) { calm = Math.max(calm, 0); return } if (call) call.told = true; watch(false); if (call?.shown) sinks(); else withdraw() },
    dispose() { if (bye) end(); try { end(); withdraw() } finally { try { visit?.dispose?.() } finally { visit = null; document.removeEventListener("visibilitychange", hidden); document.removeEventListener("pointerdown", take, true); document.removeEventListener("pointermove", points); if (over && world?.canvas) world.canvas.style.cursor = ""; grip.remove(); layer.remove(); style.remove() } } },
  }
}
