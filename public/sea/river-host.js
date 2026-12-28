// THE MATCH IN THE SEA AND THE RADIO'S PAGE. Everything the page does for a match stands here: whether there is one at all, when its files are loaded, what it may know
// of the radio, and the phone's own Back. It needs no openings to the games (doors.js), and they know nothing of it.
//
// The sea stands and rests before any of this is loaded, and then the match joins it (sea.js, join). If a file does not come or the join fails, the listener keeps the sea and no heart ever comes.
// With the switch off (river-switch.js), or where nobody could take a heart, not one of its files is asked for. The game itself comes later still, when a heart is on its way (river-page.js).
import {createBack} from "./back.js"
import {createSwitch, lineIn, suits} from "./river-switch.js"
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

/** page: the window. below: the line of the settings under which this one stands. visible(): does the radio show the sea? home(): somebody has come home, and the radio shows itself again. back: the step in the page's history, if the openings have it already (doors.js). */
export function createHost({page = window, below = null, visible = () => true, home = () => {}, back: given = null, load = files}) {
  const back = given ?? createBack(page), games = createSwitch((() => { try { return page.localStorage } catch { return null } })()), can = suits(page), line = can && below ? lineIn(page.document, below, games) : () => {}
  let all = null, coming = null, river = null, world = null, canvas = null, gone = false, still = null, asked = null // still: the sea that has come to rest. asked: the one that was asked to take the match in, which happens once
  const fetched = () => coming ??= load().then(got => { all = got; make(); return true }, () => { coming = null; return false }) // a weak signal: the sea is whole without it
  /** The match joins the sea on show: calm water stands before the match that swims in it. */
  async function joins() {
    if (!can || !games.on || !still || still === asked || !await fetched() || gone || !games.on || !still || still !== world || still === asked) return
    asked = still; try { await asked.join({calm: all.calm, river: all.river}) } catch (error) { console.warn("[jam] the match could not join the sea", error) }
  }
  function make() {
    if (gone || river || !all || !games.on) return
    river = all.page.createRiver({load: game, sound: soundOf(page), station: stationOf(page), cuesFrom: all.cues.cuesFrom, page, stop: () => games.turn(false), moved: on => { if (on) { world?.hand?.home(); /* whoever still held the view lets go of it here: no lifted finger reaches it from now on (live.js) */ return back.set(host, () => river.end()) } back.clear(host); home() }})
    if (world) river.built(world, canvas)
  }
  const deaf = games.hear(on => { river?.rest(!on); if (on) { make(); joins() } })
  const host = {
    /** The one step in the page's history, which the openings share when they are there too (doors.js). */
    back,
    /** This sea stands on the page and has made all of itself ready. If there is to be a match here at all, its files are asked for now. Never fails. */
    rested(now, on) { if (now !== world) host.built(now, on); still = now; return joins() },
    /** Somebody is in a match, or reads how it ended. */
    get on() { return !!river?.on },
    /** What the radio plays, before every step of the sea: the recording, what the sea hears of it, the place in it, whether it plays, and how loud it is. */
    hear(id, rows, at, playing, bands) { river?.hear(id, rows, at, playing, bands) },
    built(now, on) { world = now; canvas = on; river?.built(now, on) },
    lost() { world = still = null; river?.lost() },
    /** After every picture of the sea. busy: somebody is on the way into a game. */
    picture(now, on, busy = false) { if (now !== world) host.built(now, on); river?.picture(visible() && !busy && all.page.mayAsk(world.water)) },
    dispose() { gone = true; deaf(); line(); try { river?.dispose() } finally { river = null; if (given) back.clear(host); else back.dispose() } },
  }
  return host
}
