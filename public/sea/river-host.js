// THE MATCH IN THE SEA AND THE RADIO'S PAGE. Everything the page does for a match stands here: whether there is one at all, when its files are loaded, what it may know
// of the radio, and the phone's own Back. It needs no openings to the games (doors.js), and they know nothing of it.
//
// The sea has come to rest, or has stood for almost half a minute, before any of this is loaded. Then the pictures are counted, and only a device that draws enough of them loads the match, which joins the sea (sea.js, join). If a file does not come or the join fails, the listener keeps the sea and no heart ever comes.
// With the switch off (river-switch.js), or where nobody could take a heart, not one of its files is asked for. The game itself comes later still, when a heart is on its way (river-page.js).
import {createBack} from "./back.js"
import {createCount, createSwitch, lineIn, suits} from "./river-switch.js"
/** What a match may use of the radio's sound: the page's own small sound machine, never the music's way, and how loud the radio is here, which is not at all when it plays on another device. */
export const soundOf = page => { const audio = page.document.getElementById("audio"); return {context: () => page.effectsContext?.() ?? null, volume: () => !audio || audio.muted || page.remotePlayback?.() ? 0 : audio.volume} }
/** Which station the radio plays: "" for what everybody can hear, live or again; the name of a listener's own station or private room, whose songs were made for them; null when nobody can say. */
export const stationOf = page => () => {
  try {
    const {mode, track} = page.jamPlayer.state(); if (mode === "live") return ""; if (mode !== "private" || !track) return null
    return page.jamPlayer.queue().context?.station ?? track.station ?? (track.private || track.room ? null : "")
  } catch { return null }
}
const RIVER = "/play/heart/river/"
/** The two halves of the match, the calm water it swims in, and the song's own marks. */
const files = () => Promise.all([import("./calm.js"), import("./river.js"), import("./river-page.js"), import("./cues.js")]).then(([calm, river, page, cues]) => ({calm, river, page, cues}))
const game = async () => { const sound = import(RIVER + "sound.mjs").catch(() => null); return {...await import(RIVER + "visit.mjs"), ...await sound} }

/** page: the window. below: the line of the settings under which this one stands. visible(): does the radio show the sea? home(): somebody has come home, and the radio shows itself again. back: the step in the page's history, if the openings have it already (doors.js). says(what): for the report of how fast pictures come (live.js), and so never what somebody does: the match joins ("join"), "ten" seconds are over since, it could not or broke off ("unjoined"), its files did not come ("missing"), or this device is too "slow" for one. */
export function createHost({page = window, below = null, visible = () => true, home = () => {}, back: given = null, says = () => {}, clock = () => performance.now() / 1000, load = files}) {
  const back = given ?? createBack(page), games = createSwitch((() => { try { return page.localStorage } catch { return null } })()), can = suits(page), line = can && below ? lineIn(page.document, below, games) : () => {}
  let all = null, coming = null, river = null, world = null, canvas = null, gone = false, still = null, asked = null, counts = null, quick = null, joined = null, again = null, missed = false, broken = false, taken = null, out = false, more = 2 // broken: the page's half had a fault. taken: the sea that has the match. out: it has let the match go again. more: how often the switch may bring a match back after a fault, so that a broken one cannot come for ever. still: the sea that has come to rest or has stood long enough. asked: the one that was asked to take the match in, which happens once
  const tells = what => { try { says(what) } catch { /* a report never touches a match */ } }
  const fetched = () => coming ??= load().then(got => { all = got; return true }, () => { coming = null; again = clock() + 60; if (!missed) { missed = true; tells("missing") } return false }) // a weak signal: the sea is whole without it, and in a minute it is tried again. WebKit asks again only for these four themselves: if a file that one of them loads did not come, there is no match until the page is opened again
  /** The match joins the sea on show: calm water stands before the match that swims in it. */
  async function join() {
    if (!can || broken || !games.on || !quick || !still || still === asked || !await fetched()) return
    make(); if (gone || broken || !games.on || !still || still !== world || still === asked) return
    asked = still; joined = clock(); tells("join"); const mine = asked; try { await mine.join({calm: all.calm, river: all.river}); taken = mine } catch (error) { joined = null; tells("unjoined"); console.warn("[jam] the match could not join the sea", error) }
  }
  const joins = () => join().catch(breaks)
  /** A fault in the page's half would come again with every picture, and the page gives up a sea that fails so often. So the listener loses the match, and keeps the sea. */
  function breaks(error) {
    if (gone || broken) return; const had = river; broken = true; river = joined = again = null; if (taken && taken === world && !world.water.match) { taken = null; out = true } /* the sea's half went first: one end, told once */ tells("unjoined"); console.warn("[jam] the match broke off", error)
    try { had?.dispose() } catch { /* by now it has let go of the page all the same (river-page.js) */ } finally { back.clear(host) }
  }
  /** The sea has let its half of the match go (sea.js). The page's half has seen it too and ended what was on. */
  const parted = () => { if (!taken || taken !== world || world.water.match) return; taken = joined = null; out = true; tells("unjoined") }
  /** After a fault the listener may have the match again: off, and on. A half that the sea still has does not join twice. */
  function revive() { if (!broken && !out || !more) return; more--; if (out) asked = null; broken = out = false }
  function make() {
    if (gone || broken || river || !all || !games.on) return
    river = all.page.createRiver({load: game, sound: soundOf(page), station: stationOf(page), cuesFrom: all.cues.cuesFrom, page, stop: () => games.turn(false), moved: on => { if (on) { world?.hand?.home(); /* whoever still held the view lets go of it here: no lifted finger reaches it from now on (live.js) */ return back.set(host, () => river.end()) } back.clear(host); home() }})
    if (world) river.built(world, canvas)
  }
  const deaf = games.hear(on => { try { river?.rest(!on); if (on) { revive(); make(); joins() } } catch (error) { breaks(error) } })
  const host = {
    /** The one step in the page's history, which the openings share when they are there too (doors.js). */
    back,
    /** This sea stands on the page and has made all of itself ready, or has taken long enough over it (live.js). Said twice, it counts once. If there is to be a match here at all, its files are asked for once the pictures come fast enough. */
    rested(now, on) { if (now !== world) host.built(now, on); if (still !== now) { still = now; counts = createCount(); quick = null } },
    /** Somebody is in a match, or reads how it ended. */
    get on() { return !!river?.on },
    /** What the radio plays, before every step of the sea: the recording, what the sea hears of it, the place in it, whether it plays, and how loud it is. */
    hear(id, rows, at, playing, bands) { river?.hear(id, rows, at, playing, bands) },
    built(now, on) { if (now !== world) { taken = null; out = false } world = now; canvas = on; river?.built(now, on) },
    lost() { world = still = joined = taken = null; out = false; river?.lost() },
    /** After every picture of the sea. busy: somebody is on the way into a game. */
    picture(now, on, busy = false) {
      if (now !== world) host.built(now, on); if (still === now && !quick && can && games.on) { const was = quick; quick = counts(clock()); if (quick) joins(); else if (was === null && quick === false) tells("slow") }
      if (again !== null && clock() >= again) { again = null; joins() }
      river?.picture(visible() && !busy && all.page.mayAsk(world.water)); parted(); if (joined !== null && clock() - joined >= 10) { joined = null; tells("ten") }
    },
    dispose() { gone = true; deaf(); line(); try { river?.dispose() } finally { river = null; if (given) back.clear(host); else back.dispose() } },
  }
  for (const name of ["rested", "hear", "built", "lost", "picture"]) { const does = host[name]; host[name] = (...what) => { if (!gone) try { does(...what) } catch (error) { breaks(error) } } }
  return host
}
