// Mouse, touch, keys and a pad, all saying the same three things:
// where you point, whether you hold, and that you dashed.
// On glass one thumb points from wherever it lands. The other holds and lets go.
const TAP = 190, REACH = 420, STICK = 58, DEAD = 7, FAR = 84;
export function createHands(el, { place, button = () => null, pads = () => navigator.getGamepads?.() || [] }) {
  const input = { x: 0, y: 0, hold: false, burst: false, tap: false };
  const keys = new Set();
  let kind = matchMedia("(pointer: coarse)").matches ? "touch" : "mouse", mouse = null, down = 0, pressed = false, dash = false, padDash = false;
  let stick = null, thumb = null, tap = false, fresh = false;
  const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const on = {
    pointerdown(e) {
      if (e.target !== el) return;
      e.preventDefault(); el.setPointerCapture?.(e.pointerId); const p = at(e);
      if (e.pointerType === "touch") {
        kind = "touch"; const b = button();
        // Beside a thumb that points, any other touch is the hand. So is a touch on the button.
        if (thumb === null && (stick || (b && Math.hypot(p[0] - b[0], p[1] - b[1]) < b[2]))) { thumb = { id: e.pointerId, t: e.timeStamp }; fresh = true; }
        else if (!stick) stick = { id: e.pointerId, from: p, p, t: e.timeStamp, moved: false };
      } else { kind = "mouse"; mouse = p; if (e.button === 2) dash = true; else { down = e.timeStamp; pressed = fresh = true; } }
    },
    pointermove(e) {
      if (e.pointerType !== "touch") { mouse = at(e); if (e.movementX || e.movementY) kind = "mouse"; return; }
      if (stick?.id !== e.pointerId) return;
      const p = stick.p = at(e), x = p[0] - stick.from[0], y = p[1] - stick.from[1], d = Math.hypot(x, y);
      if (d > DEAD) stick.moved = true;
      // The centre follows a thumb that runs out of room, so it can always turn back at once.
      if (d > FAR) stick.from = [p[0] - x / d * FAR, p[1] - y / d * FAR];
    },
    pointerup(e) {
      if (e.pointerType === "touch") {
        if (thumb?.id === e.pointerId) { if (e.timeStamp - thumb.t < TAP) dash = tap = true; thumb = null; }
        else if (stick?.id === e.pointerId) { if (!stick.moved && e.timeStamp - stick.t < TAP) dash = true; stick = null; }
      } else if (e.button !== 2) { if (pressed && e.timeStamp - down < TAP) dash = tap = true; pressed = false; }
    },
    pointercancel(e) { if (thumb?.id === e.pointerId) thumb = null; if (stick?.id === e.pointerId) stick = null; if (e.pointerType !== "touch") pressed = false; },
    lostpointercapture(e) { on.pointercancel(e); },
    contextmenu(e) { e.preventDefault(); },
  };
  const move = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const holds = ["Space", "KeyJ", "Enter"], dashes = ["ShiftLeft", "ShiftRight", "KeyK"];
  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || (!move[e.code] && !holds.includes(e.code) && !dashes.includes(e.code))) return;
    if (document.activeElement && document.activeElement !== el && document.activeElement.matches?.("button,a,input")) return;
    e.preventDefault(); if (e.repeat) return;
    if (move[e.code]) kind = "keys";
    if (dashes.includes(e.code)) dash = true;
    keys.add(e.code);
  }
  const keyup = e => keys.delete(e.code), drop = () => { keys.clear(); stick = thumb = null; pressed = dash = tap = fresh = false; };
  for (const [n, f] of Object.entries(on)) el.addEventListener(n, f);
  addEventListener("keydown", keydown); addEventListener("keyup", keyup); addEventListener("blur", drop);
  return {
    get kind() { return kind; }, get stick() { return stick; }, get thumb() { return !!thumb; }, drop,
    // How much a throw may bend to meet a rival. A thumb needs more help than a mouse.
    get assist() { return kind === "mouse" ? .1 : .2; },
    read() {
      let x = input.x, y = input.y, hold = false;
      const still = () => { const d = Math.hypot(x, y) || 1; x /= d; y /= d; };
      const pad = [...pads()].find(p => p?.connected);
      if (pad) {
        const [ax = 0, ay = 0] = pad.axes, l = Math.hypot(ax, ay), a = [0, 5, 7].some(i => pad.buttons[i]?.pressed), b = [1, 2, 4, 6].some(i => pad.buttons[i]?.pressed);
        if (l > .25 || a || b) kind = "pad";
        if (kind === "pad") { if (l > .25) { x = ax * REACH; y = ay * REACH; } else still(); hold = a; if (b && !padDash) dash = true; }
        padDash = b;
      }
      if (kind === "keys") {
        let kx = 0, ky = 0; for (const c of keys) if (move[c]) { kx += move[c][0]; ky += move[c][1]; }
        const l = Math.hypot(kx, ky); if (l) { x = kx / l * REACH; y = ky / l * REACH; } else still();
      } else if (kind === "mouse" && mouse) { const [hx, hy] = place(); x = mouse[0] - hx; y = mouse[1] - hy; }
      else if (kind === "touch") {
        // Lift the thumb and you coast, still facing the way you pointed.
        if (stick?.moved) { const dx = stick.p[0] - stick.from[0], dy = stick.p[1] - stick.from[1], d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / STICK); x = dx / d * k * REACH; y = dy / d * k * REACH; }
        else if (!stick) still();
      }
      // A tap quicker than one frame still counts as a press, so it can still catch.
      hold ||= pressed || fresh || !!thumb || holds.some(k => keys.has(k));
      input.x = x; input.y = y; input.hold = hold; input.burst = dash; input.tap = tap; dash = tap = fresh = false;
      return input;
    },
    dispose() { for (const [n, f] of Object.entries(on)) el.removeEventListener(n, f); removeEventListener("keydown", keydown); removeEventListener("keyup", keyup); removeEventListener("blur", drop); },
  };
}
