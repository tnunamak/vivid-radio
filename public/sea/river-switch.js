// GAMES IN THE SEA, ON OR OFF. The one choice a listener has about the match in the sea (river-page.js), and its line in the settings.
//
// This file is read before anything of the match is, so that a page on which it is off loads, asks and keeps nothing else. On is what is kept when nothing is.
// Two hands turn it off: the listener's, here, and the match's own, when somebody who has never played has left its heart alone often enough (river-call.js).
import {NOTE} from "./river-note.js"
const KEY = "jj-sea-games"

/** store: the phone's memory, which may be missing or full. Then the choice holds for this visit. */
export function createSwitch(store) {
  let on = true; const heard = new Set(); try { on = store?.getItem(KEY) !== "off" } catch { /* a private window */ }
  return {
    get on() { return on },
    /** Either way the count of hearts that were left alone begins again. What somebody has won stays. */
    turn(next) {
      if (on === next) return; on = next; try { store?.removeItem(NOTE); on ? store?.removeItem(KEY) : store?.setItem(KEY, "off") } catch { /* for this visit then */ }
      for (const f of heard) f(on)
    },
    /** f(on) after every turn. Returns how to stop hearing. */
    hear(f) { heard.add(f); return () => heard.delete(f) },
  }
}
/** Can somebody take a heart here at all? Not on a television, nor where nothing points at the picture. */
export const suits = page => page.location?.pathname !== "/tv" && !page.matchMedia?.("(any-pointer: none)").matches

/** So many pictures a second a device must draw to have room for a match, looked at for so many seconds. */
export const PICTURES = 20, COUNTED = 5
/** Called with the seconds of a clock at every picture. Says whether the last look was enough; null until there is one. The middle one of all gaps between pictures counts, so a few stops do not make a phone slow that draws well in between, and a sleep is one gap. */
export function createCount() {
  const gaps = []; let last = null, seen = 0, enough = null
  return now => {
    if (last !== null) { const gap = now - last; gaps.push(gap); seen += Math.min(gap, 1) } last = now
    if (seen >= COUNTED) { gaps.sort((a, b) => a - b); enough = gaps[gaps.length >> 1] < 1.04 / PICTURES; gaps.length = seen = 0 } return enough
  }
}

/** The line in the settings, below another one there. Returns how to take it away. */
export function lineIn(document, below, games) {
  const el = (kind, more) => Object.assign(document.createElement(kind), more), row = el("div", {className: "settings-row"}), words = el("div"), button = el("button", {type: "button", className: "quiet", id: "seaGames"})
  words.append(el("h3", {textContent: "Games in the sea"}), el("p", {textContent: "Now and then a glowing heart swims up beside the jellyfish. Touch it to play a short match against two others."})); row.append(words, button); below.after(row)
  const says = () => { button.textContent = games.on ? "On" : "Off"; button.setAttribute("aria-label", "Games in the sea: " + (games.on ? "on" : "off")) }
  button.onclick = () => games.turn(!games.on); says(); const deaf = games.hear(says)
  return () => { deaf(); row.remove() }
}
