// THE MATCH IN THE SEA AND THE RADIO'S PAGE. Everything the page does for a match stands here: whether there is one at all, when its files are loaded, what it may know
// of the radio, and the phone's own Back. It needs no openings to the games (doors.js), and they know nothing of it.
//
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

/** page: the window. below: the line of the settings under which this one stands. visible(): does the radio show the sea? home(): somebody has come home, and the radio shows itself again. */
export function createHost({page = window, below = null, visible = () => true, home = () => {}, load = files}) {
  const back = createBack(page), games = createSwitch((() => { try { return page.localStorage } catch { return null } })()), can = suits(page), line = can && below ? lineIn(page.document, below, games) : () => {}
  let all = null, coming = null, river = null, world = null, canvas = null, gone = false, owed = false // owed: it was turned on, and no sea has been built with the match since
  const fetched = () => coming ??= load().then(got => { all = got; make(); return true }, () => { coming = null; return false }) // a weak signal: the sea is whole without it
  function make() {
    if (gone || river || !all || !games.on) return
    river = all.page.createRiver({load: game, sound: soundOf(page), station: stationOf(page), cuesFrom: all.cues.cuesFrom, page, stop: () => games.turn(false), moved: on => { if (on) { world?.hand?.home(); /* whoever still held the view lets go of it here: no lifted finger reaches it from now on (live.js) */ return back.set(host, () => river.end()) } back.clear(host); home() }})
    if (world) river.built(world, canvas)
  }
  const deaf = games.hear(on => { river?.rest(!on); if (owed = on) { make(); fetched() } })
  const host = {
    /** The one step in the page's history, which the openings share when they are there too (doors.js). */
    back,
    /** Asks for the files, if there is to be a match here at all. True once they are there. Never fails. */
    ready: async () => can && games.on && fetched(),
    /** What the sea takes in: calm water stands before the match that swims in it, and what else there is (others) between them. Undefined when there is nothing. A sea that was built without them has no match. */
    parts(others) { if (!all || !games.on) return others; owed = false; return {calm: all.calm, ...others, river: all.river} },
    /** Somebody has turned it on, and the sea on the page was built while it was off. No heart could come in it, so it has to be built once more. */
    get lacks() { return owed && games.on && !!all && !!world && !world.water.match },
    /** Somebody is in a match, or reads how it ended. */
    get on() { return !!river?.on },
    /** What the radio plays, before every step of the sea: the recording, what the sea hears of it, the place in it, whether it plays, and how loud it is. */
    hear(id, rows, at, playing, bands) { river?.hear(id, rows, at, playing, bands) },
    built(now, on) { world = now; canvas = on; river?.built(now, on) },
    lost() { world = null; river?.lost() },
    /** After every picture of the sea. busy: somebody is on the way into a game. */
    picture(now, on, busy = false) { if (now !== world) host.built(now, on); river?.picture(visible() && !busy && all.page.mayAsk(world.water)) },
    dispose() { gone = true; deaf(); line(); try { river?.dispose() } finally { river = null; back.dispose() } },
  }
  return host
}
