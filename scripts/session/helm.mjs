import {current} from "./current.mjs"

const direction = {
  ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1],
  KeyA: [-1,0], KeyD: [1,0], KeyW: [0,1], KeyS: [0,-1]
}

// Steering has no way to claim a catch. An accepted pass feeds the same
// current as the other hand, without losing a held direction on contact.
export function helm({sheet,ring}, now) {
  const flow = current({sheet,ring})
  const held = new Set()
  let swim = flow.initial, stick = null
  function update(input) {
    swim = flow.step(swim, {atMs: Math.max(swim.atMs, now()), ...input})
  }
  function command() {
    let x = stick?.x ?? 0, y = stick?.y ?? 0
    for (const code of held) {
      x += direction[code][0]
      y += direction[code][1]
    }
    update({command: {x,y}})
  }
  return {
    key(code, down) {
      if (!Object.hasOwn(direction, code)) return false
      if (down) held.add(code)
      else held.delete(code)
      command()
      return true
    },
    stick(vector) { stick = vector; command() },
    accept(attempt) { update({attempt}) },
    sample: atMs => flow.sample(swim, atMs),
    clear() { held.clear(); stick = null; swim = flow.initial }
  }
}

export function bindHelm({pad, thumb, enabled, keys, now, hint}) {
  let pilot, pointer = null
  function clear() {
    pilot?.clear()
    if (pointer && pad.hasPointerCapture(pointer.id)) pad.releasePointerCapture(pointer.id)
    pointer = null
    thumb.removeAttribute("transform")
  }
  function move(event) {
    if (event.pointerId !== pointer?.id) return
    if (!enabled()) return clear()
    const x = event.clientX - pointer.x, y = pointer.y - event.clientY
    const extent = Math.max(28, Math.hypot(x,y))
    pilot.stick({x: x / extent, y: y / extent})
  }
  pad.addEventListener("pointerdown", event => {
    if (!enabled() || event.button !== 0 || pointer) return
    event.preventDefault()
    pointer = {x: event.clientX, y: event.clientY, id: event.pointerId, type: event.pointerType}
    pad.setPointerCapture(event.pointerId)
    hint()
  })
  pad.addEventListener("pointermove", move)
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    pad.addEventListener(type, event => {
      if (pointer?.id !== event.pointerId) return
      pointer = null
      pilot.stick(null)
    })
  }
  window.addEventListener("keydown", event => {
    if (!enabled() || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.matches?.("input,select,textarea,[contenteditable=true]") || keys().includes(event.code)) return
    if (pilot.key(event.code,true)) {
      event.preventDefault()
      if (!event.repeat) hint()
    }
  })
  window.addEventListener("keyup", event => { if (pilot) pilot.key(event.code,false) })
  window.addEventListener("blur", clear)
  document.addEventListener("visibilitychange", clear)
  return {
    reset(config) { clear(); pilot = config ? helm(config,now) : null },
    clear,
    accept: event => pilot?.accept(event),
    touch: () => pointer?.type === "touch",
    sample: atMs => pilot?.sample(atMs) ?? null,
    draw(atMs) {
      const {x,y} = pilot.sample(atMs)
      const transform = "translate(" + (x*17).toFixed(1) + " " + (-y*17).toFixed(1) + ")"
      if (thumb.getAttribute("transform") !== transform) thumb.setAttribute("transform", transform)
    }
  }
}
