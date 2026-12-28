// Games in the sea (?sea=play). Now and then an opening comes past, and in it one of today's games is to be seen: one flat picture that
// lies as if far behind the opening. A touch flies in. When the picture is everything the same picture lies over the page as an image,
// the sea rests, and only then the game's page starts under it. It fades when the game has drawn itself. Leaving takes the page away
// again, with all that it held. So the sea and a game never run side by side, and whoever only listens pays for one small picture.
//
// door.js carries the lens there and back. This file has the picture, the page, the words beside the opening, and the way back.
// No game knows about the sea: the games page hears of it by seaDoor alone (play/next/page.mjs).
import * as THREE from "/vendor/three-160.module.js"
import * as door from "./door.js"
import * as pearls from "./pearls.js"
// ?sea=play&river: a match in the sea itself, on trial. Nobody else loads a byte of it.
const match = new URLSearchParams(globalThis.location?.search).has("river") ? await Promise.all([import("./river.js"), import("./river-page.js"), import("./cues.js"), import("./calm.js")]) : null, RIVER = "/play/heart/river/"
/** What a match may use of the radio's sound: the page's own small sound machine, never the music's way, and how loud the radio is here, which is not at all when it plays on another device. */
export const soundOf = page => { const audio = page.document.getElementById("audio"); return {context: () => page.effectsContext?.() ?? null, volume: () => !audio || audio.muted || page.remotePlayback?.() ? 0 : audio.volume} }
/** Which station the radio plays: "" for what everybody can hear, live or again; the name of a listener's own station or private room, whose songs were made for them; null when nobody can say. */
export const stationOf = page => () => {
  try {
    const {mode, track} = page.jamPlayer.state(); if (mode === "live") return ""; if (mode !== "private" || !track) return null
    return page.jamPlayer.queue().context?.station ?? track.station ?? (track.private || track.room ? null : "")
  } catch { return null }
}
export const parts = {...(match && {calm: match[3]}), door, pearls, ...(match && {river: match[0]})} // the calm water stands before the match that swims in it

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/** Where a finger asks the lead to swim, from the middle of the picture: -1..1 each way. Near the middle means straight on. */
export function steerTo(at, box) {
  if (!at) return null
  const r = Math.min(box.width, box.height) * .42, x = (at.x - box.left - box.width / 2) / r, y = -(at.y - box.top - box.height / 2) / r, l = Math.hypot(x, y)
  if (l < .12) return {x: 0, y: 0, zoom: .04} // still held: the lead goes on, straight
  const k = Math.min(1, (l - .12) / .88) / l; return {x: x * k, y: y * k, zoom: 0}
}

/** The opening on the screen, in pixels of the box: its middle and how far it reaches. Null when it is behind the lens. */
export function openingOn(gate, camera, box, v = new THREE.Vector3()) {
  v.copy(gate.at).applyMatrix4(camera.matrixWorldInverse); if (v.z > -.5) return null
  const deep = -v.z; v.applyMatrix4(camera.projectionMatrix)
  return {x: box.left + (v.x + 1) / 2 * box.width, y: box.top + (1 - v.y) / 2 * box.height, r: gate.R * gate.open * camera.projectionMatrix.elements[5] / deep * box.height / 2, deep}
}
/** The picture behind is small and far while the opening is, always covers it, and lies exactly in its place once the opening is everything. */
export function layBehind(hole, wide, high) {
  if (!hole) return {s: 1, x: 0, y: 0}
  const s = clamp(hole.r * 3 / Math.min(wide, high), .02, 1), room = clamp((1 - s) / .45, 0, 1) // it slides home as it fills the picture
  return s === 1 ? {s, x: 0, y: 0} : {s, x: (hole.x - wide / 2) * room, y: (hole.y - high / 2) * room}
}

/** How much of a picture shows where it has to cover a box, as object-fit: cover does it: the share of its width and of its height. */
export const covers = (picture, box) => { const k = picture / box; return k > 1 ? [1 / k, 1] : [1, k] }

/** The phone's own Back leads to the sea and never off the page: one step in the history from the moment somebody sets out until they are home. */
export function createTrail(history) {
  const here = () => history.state?.door === 1; let going = false // a step back that was asked for and has not been taken yet
  const trail = {
    set() { if (!here()) history.pushState({door: 1}, "") },
    clear() { if (here() && !going) { going = true; history.back() } },
    /** The history moved. Was it somebody who wants out? */
    moved() { const ours = going; going = false; return !ours && !here() },
    /** After every move: one step while somebody is away, none once they are home. */
    fit(away) { away ? trail.set() : trail.clear() },
  }
  trail.clear(); return trail // the page was loaded again inside a game: nobody is in one now
}

/** Where the canvas lies on a picture that is laid behind it: the picture's point under the canvas' first corner, and how much of the picture it spans. */
export const onStill = ({s, x, y}, box, wide, high, [across, down]) => [(box.left - wide / 2 - x) / (s * wide) * across + .5, (box.top - high / 2 - y) / (s * high) * down + .5, box.width / (s * wide) * across, box.height / (s * high) * down]

const STILL = 512, SPOKEN = 5000, LONG = 6000, STALLS = 20000 // dots from top to bottom of the picture in the opening; how long the words stay after a touch; when the way out is offered during a long wait; when a picture that does not come is asked for again
export function createDoors({reduced, wake, setImmersive, visible = () => true, page = window, next = null}) {
  const {document} = page, el = (kind, more) => Object.assign(document.createElement(kind), more), style = el("style"), sign = el("button", {id: "doorSign", type: "button"}), cover = el("div", {id: "doorCover"}), image = el("img", {alt: ""}), out = el("button", {type: "button", textContent: "To the sea"})
  style.textContent = `#doorGame,#doorCover{position:fixed;z-index:0;left:0;top:0;width:100%;height:100%;border:0}
#doorCover{z-index:1;opacity:0;visibility:hidden;background:#06111b;transition:opacity .35s,visibility .35s}#doorCover.on{opacity:1;visibility:visible}#doorCover img{width:100%;height:100%;object-fit:cover;display:block}
#doorCover button{position:absolute;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translateX(-50%);opacity:0;visibility:hidden;transition:opacity .5s,visibility .5s}#doorCover.long button{opacity:1;visibility:visible}
body.atDoor{--lift:0px}#abyss{transition:top .9s cubic-bezier(.4,0,.2,1)}body.atDoor :is(.shell,.welcome,#rising){visibility:hidden}#abyss.gone{visibility:hidden}
#doorSign,#doorCover button{min-height:48px;padding:8px 20px;border-radius:28px;border:0;background:#06111bb8;color:var(--paper);font:650 16px/1.2 var(--font);white-space:nowrap;cursor:pointer}
#doorSign{position:fixed;z-index:1;left:0;top:0;opacity:0;pointer-events:none;transition:opacity .5s}#doorSign:is(.on,:focus-visible){opacity:1;pointer-events:auto}`
  cover.append(image, out); sign.hidden = true; document.head.append(style); document.body.append(cover, sign)
  let world = null, canvas = null, frame = null, inside = false, away = false, turned = false, hole = null, game = null, still = null, asks = 0, asking = false, line = null, speaks = false, hush = 0, first = true, offered = null, slow = 0, sized = [0, 0], seen = false
  const KEY = "jj-sea-door", kept = () => { try { return page.localStorage.getItem(KEY) } catch { return null } }, keep = id => { try { page.localStorage.setItem(KEY, id) } catch { /* then the turns begin again */ } }
  const dear = () => !!page.navigator?.connection?.saveData, choose = next ?? (async (last, first) => (await import("/play/next/seen.mjs")).next(last, first))
  // The next game and its picture, a few seconds before its door is due. It is read away from the page's own thread. A door without a picture does not come.
  async function fetchStill() {
    const mine = ++asks, own = line = new AbortController(), limit = setTimeout(() => { if (mine === asks && asking) { asks++; asking = false; own.abort() } }, STALLS); asking = true
    try {
      const it = await choose(offered ?? kept(), first), answer = await page.fetch(it.picture, {signal: own.signal}); if (!answer.ok) throw Error(it.picture)
      const small = await page.createImageBitmap(await answer.blob(), {resizeHeight: STILL, resizeQuality: "high"})
      if (mine !== asks) return small.close()
      still?.close?.(); still = small; game = it; image.src = it.picture; first = false; offered = it.id; title(it.name)
    } catch { if (mine === asks) setTimeout(() => { if (mine === asks) asking = false }, 30000); return } finally { clearTimeout(limit) } // a weak signal: again a little later
    asking = false
  }
  const title = name => { sign.textContent = "Play " + name; sized = [0, 0] }
  function enter() {
    if (inside || away || !game || !still) return false
    if (reduced.matches ? !world?.water.door?.ready : !world?.water.door?.enter()) return false
    set(); if (reduced.matches) arrive(); return true // no flight for whoever asked for less motion: the picture comes up over the sea
  }
  const set = () => { away = true; keep(game.id); sign.hidden = true; document.body.classList.add("atDoor"); trail.set() }
  function arrive() { // the picture is everything
    if (turned) { turned = false; return back() } // Back was pressed on the way in
    inside = true; cover.classList.add("on"); setTimeout(() => { if (inside && !frame) begin() }, 400)
  }
  function begin() {
    doors.inside = true; canvas.classList.add("gone"); const mine = frame = el("iframe", {id: "doorGame", title: game.name}); slow = setTimeout(() => cover.classList.add("long"), LONG)
    page.seaDoor = {drawn() { if (frame !== mine) return; clearTimeout(slow); cover.classList.remove("on", "long"); mine.focus({preventScroll: true}) }, leave() { if (frame === mine) leave() }}
    mine.src = game.page; cover.before(mine)
  }
  function leave() {
    if (!inside) return
    inside = false; clearTimeout(slow); cover.classList.remove("long"); cover.classList.add("on")
    const left = frame; frame = null
    const goes = () => { // the picture lies over it again: now the game may go, and the sea comes back behind the picture
      left?.remove(); if (inside) return // somebody was quick and is in another one already
      delete page.seaDoor; doors.inside = false; canvas.classList.remove("gone"); back(); wake()
    }
    left ? setTimeout(goes, 360) : goes()
  }
  function back() { if (!world) return /* the picture stays until the new sea stands: built() */; const flies = !reduced.matches && world?.water.door?.leave(); requestAnimationFrame(() => requestAnimationFrame(() => { if (!inside) cover.classList.remove("on") })); if (!flies) home() }
  function home() { away = turned = false; trail.clear(); document.body.classList.remove("atDoor"); setImmersive(false) } // the opening may still be there with its picture, and somebody may go in again
  const drop = () => { asks++; asking = false; line?.abort(); game = null; still?.close?.(); still = null; sign.hidden = true } // once the opening has gone: the next one shows another game
  sign.onclick = enter; out.onclick = leave
  const trail = createTrail(page.history), moved = () => { if (trail.moved()) { if (river?.on) river.end(); else if (inside) leave(); else turned = away && world?.water.door?.stage === "go" } trail.fit(away || !!river?.on) }; page.addEventListener("popstate", moved)
  const river = match && match[1].createRiver({load: async () => { const sound = import(RIVER + "sound.mjs").catch(() => null); return {...await import(RIVER + "visit.mjs"), ...await sound} }, sound: soundOf(page), station: stationOf(page), cuesFrom: match[2].cuesFrom, page, moved: on => { if (on) return trail.set(); trail.clear(); setImmersive(false) }})
  const doors = {
    inside: false, // the sea may rest
    /** What the radio plays, before every step of the sea: the recording, what the sea hears of it, the place in it, whether it plays, and how loud it is. */
    hear(id, rows, at, playing, bands) { river?.hear(id, rows, at, playing, bands) },
    /** Somebody is in a game, or its picture already covers the sea. */
    get held() { return inside || doors.inside },
    /** A sea was built: the first one, or again for a turned phone or a new song. Whoever is in a game stays in it, and the new sea waits behind. */
    built(now, on) { world = now; canvas = on; river?.built(now, on); if (inside) { if (doors.inside) canvas.classList.add("gone") } else if (away) { cover.classList.remove("on"); home() } },
    /** The sea has gone, and another is built now or when they come home. Whoever leaves a game before it stands keeps the game's picture. */
    lost() { world = null; river?.lost() },
    /** After every picture of the sea. */
    picture(now, on) {
      if (now !== world) doors.built(now, on)
      const {portal, door: way} = world.water; river?.picture(visible() && !away && match[1].mayAsk(world.water)); if (!portal || !way) return
      const there = portal.state !== "away" && !!portal.door && !!portal.gate, wide = page.innerWidth, high = page.innerHeight
      way.offer = visible() && !dear() && !river?.on; way.still = still; way.able = !!still
      if (way.offer && way.soon && !still && !asking && !there) fetchStill()
      if (away) { if (inside) return; if (way.stage === "in") arrive(); else if (!way.stage) home() }
      else if (way.stage === "go") set() // somebody swam in
      if (!there) { hole = way.view = null; sign.hidden = true; if (seen && !away) drop(); seen = false; return }
      const box = canvas.getBoundingClientRect(); hole = openingOn(portal.gate, world.camera, box); seen = true
      const lay = layBehind(hole, wide, high); way.view = still && {still, lay: onStill(lay, box, wide, high, covers(still.width / still.height, wide / high))}
      const open = !away && hole && way.ready && !!game && hole.x > -hole.r && hole.x < wide + hole.r && hole.y > -hole.r && hole.y < high + hole.r
      if (sign.hidden === !!open) sign.hidden = !open
      if (!open) return
      if (!sized[0]) sized = [sign.offsetWidth, sign.offsetHeight]
      const [w, h] = sized; sign.style.transform = `translate(${clamp(hole.x - w / 2, 12, wide - w - 12).toFixed(1)}px,${clamp(hole.y + hole.r * 1.05 + 10, world.water.looks ? 116 : 84, high * .74 - h).toFixed(1)}px)`
      sign.classList.toggle("on", way.near || speaks) // no words until somebody comes near or touches the sea
    },
    /** A tap on the opening itself is the plainest way in. A tap beside it brings its name. */
    tap(e) { if (away) return false; speaks = true; clearTimeout(hush); hush = setTimeout(() => { speaks = false }, SPOKEN); return !!hole && Math.hypot(e.clientX - hole.x, e.clientY - hole.y) < Math.max(hole.r * 1.1, 44) && enter() },
    dispose() { try { river?.dispose() } finally { page.removeEventListener("popstate", moved); trail.clear(); clearTimeout(slow); clearTimeout(hush); drop(); inside = away = false; delete page.seaDoor; for (const it of [frame, cover, sign, style]) it?.remove(); document.body.classList.remove("atDoor") } },
  }
  return doors
}
