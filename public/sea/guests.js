// Which guest comes, and when. Guests are the things on the shelf that were written as data (kit.js). This is water.kit.choose.
//
// Nobody should meet all of them on the first evening, nor one of them twice in the same dress. So this file keeps four rules:
//   one at most in a song, at a moment that it likes, never while a wonder holds the picture
//   a new one only when it is time: the listener knows one from the first day, and one more for each two days of coming, or forty songs. When
//   the shelf is long, each thirteen songs, so that one evening has something new too. Thirty on it still last a month, one by one
//   each stays away for some time after it was here, and what is rare stays away for months (REST)
//   whoever comes back comes in another skin or with other company than before, as long as the shelf knows one
// What was met is in the journal (almanac.js) as "kit-peel", and "kit-peel-in-knot" or "kit-peel-by-fans" for the way it was dressed.
import {createAlmanac} from "./almanac.js"
import {goes} from "./kit-check.js"

export const REST = {often: {rest: 5}, sometimes: {rest: 12}, seldom: {rest: 40, rare: 40, odds: .3}, once: {rest: 200, rare: 200, odds: .1}} // in songs; rare and odds as almanac.js has them
const GAP = 8 // songs between two that are new
const word = (id, o = {}) => "kit-" + id + (o.skin ? "-in-" + o.skin : "") + (o.company ? "-by-" + o.company : "")

/** Who comes in this song: [id, {skin, company}], or null. Pure: the same shelf and journal give the same guest. */
export function guestOf(shelf, almanac) {
  const bodies = shelf.filter(x => x.kind !== "material"), known = bodies.filter(x => almanac.met.has(word(x.id))).length
  const more = known < 1 + Math.floor((Math.max(1, almanac.days) - 1) / 2) + Math.floor(almanac.songs / (bodies.length < 12 ? 40 : 13)) && almanac.ago("kit-new") >= GAP
  const one = almanac.pick(bodies.map(x => ({...REST[x.rare], name: word(x.id), x})), "guest", r => almanac.met.has(r.name) ? almanac.ago(r.name) >= r.rest : more)?.x; if (!one) return null
  if (!almanac.met.has(word(one.id))) return [one.id, {}] // the first time as it was meant
  const skins = shelf.filter(x => goes(one, x, "skin")).map(x => ({skin: x.id})), friends = shelf.filter(x => goes(one, x, "company")).map(x => ({company: x.id})), worn = [{}, ...skins, ...friends].map(o => ({name: word(one.id, o) + (o.skin || o.company ? "" : "-bare"), o}))
  return [one.id, almanac.pick(worn, "dress").o]
}

const LIKES = {quiet: h => h.loud < .45, loud: h => h.loud > .6, gather: h => h.gather > .3, release: h => h.burst > .4, after: h => h.hush > .4}
export function createHosting(water, seed) {
  const almanac = water.almanac ?? createAlmanac(seed, []); let song = null, since = 0, at = 0, who = null, asked = false, here = null
  return (frame, kit) => {
    const t = frame.t
    if (song !== almanac.songs) { song = almanac.songs; since = t; asked = false; who = null }
    if (here?.guest.met != null) { if (!almanac.met.has(word(here.id))) almanac.note("kit-new"); almanac.note(word(here.id)); almanac.note(word(here.id, here.o) + (here.o.skin || here.o.company ? "" : "-bare")); here = null } else if (here?.guest.state === "gone") here = null
    if (!asked && t > since + 6 && kit.shelf.list.length) { asked = true; who = guestOf(kit.shelf.list, almanac); at = t + Math.max(60, (water.ends ?? since + 180) - t) * (.12 + .5 * almanac.chance("guest at")) }
    if (!who || t < at - 12) return; const dish = kit.ready(...who); if (t < at || dish.state === "making" || kit.guests.length || water.match?.on || ["wonder", "meet"].includes(water.stage?.focus)) return
    if (dish.state !== "ready") { who = who[1].skin || who[1].company ? [who[0], {}] : null; return } // a dress that does not fit: then as it was meant
    // For half a minute it waits for its moment and its light; then it comes anyway
    const {moments, air} = kit.shelf.of(who[0]).lives, m = water.medium, suits = (moments.includes("any") || moments.some(x => LIKES[x]?.(kit.heard))) && (air.includes("any") || !m || air.some(a => m[a] > .4))
    if (suits || t > at + 30) { here = {id: who[0], o: who[1], guest: kit.call(...who)}; who = null }
  }
}
