// Games in the sea (?sea=play). An opening in the picture is a real hole (post.js), and under the picture lies the page of the phone games,
// showing one of them being played. So whatever stands before the opening hides the game, the light of the sea falls over its edge, and
// going in changes nothing on the screen: the hole has simply become everything. Every game works, and none of them knows about the sea.
//
// door.js carries the lens through. This file keeps the page behind the hole, the words beside it, and who has the touches.
import * as THREE from "/vendor/three-160.module.js"
import * as door from "./door.js"
import * as pearls from "./pearls.js"
export const parts = {door, pearls}

export const SHELF = ["sun", "bowl", "swallow", "moon", "drum", "splash", "root", "honey", "after", "cake", "pleat", "lead"] // the two with depth first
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
/** The page behind is small and far while the opening is, always covers it, and lies exactly in its place once the opening is everything. */
export function layBehind(hole, wide, high) {
  if (!hole) return {s: 1, x: 0, y: 0}
  const s = clamp(hole.r * 3 / Math.min(wide, high), .02, 1), room = clamp((1 - s) / .45, 0, 1) // it slides home as it fills the picture
  return s === 1 ? {s, x: 0, y: 0} : {s, x: (hole.x - wide / 2) * room, y: (hole.y - high / 2) * room}
}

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

/** Where the sign may begin under the button that leads back to the ride. */
export const under = button => button?.offsetHeight ? button.offsetTop + button.offsetHeight + 16 : 116

export function createDoors({reduced, wake, setImmersive, visible = () => true, page = window}) {
  const {document} = page, style = document.createElement("style"), frame = document.createElement("iframe"), sign = document.createElement("button")
  style.textContent = `#doorGame{position:fixed;z-index:0;left:0;top:calc(-1 * var(--lift));width:100%;height:100%;border:0;pointer-events:none;visibility:hidden;transform-origin:50% 50%}
body.atDoor{--lift:0px}#abyss,#doorGame{transition:top .9s cubic-bezier(.4,0,.2,1)}
body.atDoor :is(.shell,.welcome,#rising){visibility:hidden}
#doorSign{position:fixed;z-index:1;left:0;top:0;min-height:48px;padding:8px 20px;border-radius:28px;border:0;background:#06111bb8;color:var(--paper);font:650 16px/1.2 var(--font);white-space:nowrap;opacity:0;visibility:hidden;transition:opacity .5s,visibility .5s;cursor:pointer;backdrop-filter:blur(10px)}
#doorSign small{display:block;font:500 13px/1.3 var(--font);opacity:.85;margin-top:2px}#doorSign.on{opacity:1;visibility:visible}#abyss.gone{visibility:hidden}#abyss.fades{opacity:0;transition:opacity .35s}`
  frame.id = "doorGame"; frame.title = "A game"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); sign.id = "doorSign"; sign.type = "button"; const title = document.createElement("span"), told = document.createElement("small"); sign.append(title, told); document.head.append(style); document.body.append(sign)
  let world = null, canvas = null, inside = false, count = 0, game = "", loading = false, left = 0, turned = false, hole = null, sized = [0, 0]
  const lab = () => { try { const it = frame.contentWindow?.lab; return it?.desk ? it : null } catch { return null } }
  const show = () => { // the next game, as soon as there is a door to see it through
    game = SHELF[count++ % SHELF.length]; const it = lab(); if (it) { it.peek(game); it.rest(true); return }
    if (!loading) { loading = true; frame.src = "/play/?inside#" + game }
  }
  const name = () => { const it = lab(); return it?.desk.game?.id === game ? it.desk.game.name : "" }
  // Said on the first sign, before anybody plays. Afterwards it stands on the game's own pause sheet, with the way to turn it off.
  const KEY = "jj-sea-door", been = () => { try { return page.localStorage.getItem(KEY) === "1" } catch { return false } }
  function arrive() { // from here on the game has the glass
    try { page.localStorage.setItem(KEY, "1") } catch { /* then it is said again */ }
    inside = true; if (turned) return leave() // Back was pressed on the way in
    trail.set(); frame.style.pointerEvents = "auto"; frame.style.transform = ""; frame.removeAttribute("aria-hidden"); sign.classList.remove("on")
    const it = lab(); if (!it) return leave(); it.out = leave; it.enter(); frame.focus({preventScroll: true})
  }
  function rest() { doors.inside = true; canvas.classList.add("gone") }
  function leave() {
    if (!inside) return
    inside = turned = false; doors.inside = false; frame.style.pointerEvents = "none"; frame.setAttribute("aria-hidden", "true"); frame.blur(); canvas.classList.remove("gone", "fades")
    const it = lab(); if (it?.desk.screen === "play") it.go("pause"); it?.rest(true)
    if (reduced.matches || !world?.water.door?.leave()) home()
    wake()
  }
  function home() { turned = false; trail.clear(); document.body.classList.remove("atDoor"); frame.style.visibility = "hidden"; setImmersive(false); game = "" }
  function enter() {
    const it = lab(); if (inside || !it?.able || !world?.water.door?.ready) return false
    sign.classList.remove("on"); document.body.classList.add("atDoor"); it.rest(false)
    if (reduced.matches) { frame.style.visibility = "visible"; frame.style.transform = ""; canvas.classList.add("fades"); arrive(); setTimeout(() => inside && rest(), 400); return true } // no flight for whoever asked for less motion
    trail.set(); world.water.door.enter(); return true
  }
  sign.onclick = enter
  const trail = createTrail(page.history), back = () => { const stage = () => world?.water.door?.stage; if (trail.moved()) { if (inside) leave(); else turned = stage() === "go" } trail.fit(inside || !!stage()) }; page.addEventListener("popstate", back)
  // The game's page began again under somebody who is in it ("Try again" after a weak signal): let them in once more.
  frame.addEventListener("load", async () => { if (!inside) return; for (let i = 0; i < 100 && inside && !lab(); i++) await new Promise(done => setTimeout(done, 100)); const it = lab(); if (inside && it) { it.out = leave; it.enter() } })
  const doors = {
    inside: false, // the sea may rest
    /** A sea was built: the first one, or again for a turned phone or a new song. Whoever is in a game stays in it, and the new sea waits behind. */
    built(now, on) { world = now; canvas = on; left = 0; if (frame.parentNode !== canvas.parentNode || frame.nextSibling !== canvas) canvas.before(frame); if (inside) rest(); else home() },
    /** After every picture of the sea. While the listener has the view, the sign keeps clear of the way back to the ride, wherever that ends. */
    picture(now, on) {
      if (now !== world) { doors.built(now, on); if (inside) return }
      const {portal, door: way} = world.water; if (!portal || !way) return
      const gate = portal.gate, there = portal.state !== "away" && portal.door && gate, wide = page.innerWidth, high = page.innerHeight
      way.offer = visible(); way.able = !game || !!lab()?.able
      if (way.stage === "in") { if (!inside) arrive(); else if (way.age > .9) rest(); return }
      if (!there) { if (game && !way.stage) { game = ""; lab()?.rest(true); frame.style.visibility = "hidden"; sign.classList.remove("on") } if (!way.stage && (left || document.body.classList.contains("atDoor"))) { left = 0; home() } return }
      if (!game) show()
      if (way.stage === "go" && !document.body.classList.contains("atDoor")) { trail.set(); document.body.classList.add("atDoor"); sign.classList.remove("on") } // somebody swam in
      if (!way.stage && left) { left = 0; home(); return }
      if (way.stage === "back" || way.stage === "home") { left = 1; if (way.stage === "home") { frame.style.visibility = "hidden"; document.body.classList.remove("atDoor") } return }
      if (inside && !way.stage) return // let in without a flight (less motion): the game lies in its place already
      const top = world.water.looks ? under(document.getElementById("seaBack")) : 84, box = canvas.getBoundingClientRect(); hole = openingOn(gate, world.camera, box)
      const it = lab(), seen = hole && hole.r > 6 && hole.x > -hole.r && hole.x < wide + hole.r && hole.y > -hole.r && hole.y < high + hole.r, going = way.stage === "go"
      frame.style.visibility = seen || going ? "visible" : "hidden"
      const near = hole && hole.r > Math.min(wide, high) * .07; if (it && it.rests === !!(near || going)) it.rest(!(near || going)) // a far one is a still picture
      const lay = layBehind(hole, wide, high); frame.style.transform = lay.s === 1 && !lay.x && !lay.y ? "" : `translate(${lay.x.toFixed(1)}px,${lay.y.toFixed(1)}px) scale(${lay.s.toFixed(4)})`
      const label = seen && near && way.ready && it?.able && name(), says = label ? "Play " + label : ""
      if (says) { if (title.textContent !== says) { title.textContent = says; told.textContent = been() ? "" : "Plays are recorded without names"; sized = [sign.offsetWidth, sign.offsetHeight] } const [w, h] = sized; sign.style.transform = `translate(${clamp(hole.x - w / 2, 12, wide - w - 12).toFixed(1)}px,${clamp(hole.y + hole.r * 1.05 + 10, top, high * .74 - h).toFixed(1)}px)` }
      sign.classList.toggle("on", !!says)
    },
    /** A tap on the opening itself is the plainest way in. */
    tap(e) { return !!hole && Math.hypot(e.clientX - hole.x, e.clientY - hole.y) < Math.max(hole.r * 1.1, 44) && enter() },
    dispose() { page.removeEventListener("popstate", back); trail.clear(); inside = false; frame.remove(); sign.remove(); style.remove(); document.body.classList.remove("atDoor") },
  }
  return doors
}
