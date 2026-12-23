// Mouse, touch, keys and a pad, all saying the same three things:
// where you point, whether you hold, and that you dashed.
// On glass one thumb points from wherever it lands. The other holds and lets go.
// Keys with a mouse, or two sticks, swim one way and point another. Nobody has to
// choose a scheme: whatever you reach for is the one that works.
const TAP = 190, REACH = 420, STICK = 58, DEAD = 7, FAR = 84, BACK = 2500, REST = 4000;
export function createHands(el, { place, button = () => null, pads = () => navigator.getGamepads?.() || [] }) {
  const input = { x: 0, y: 0, sx: undefined, sy: undefined, hold: false, burst: false, tap: false, cancel: false };
  const keys = new Set();
  const touch = matchMedia("(pointer: coarse)").matches, home = touch ? "touch" : "keys"; // where a lost pad leaves you: at rest
  let kind = touch ? "touch" : "mouse", mouse = null, down = 0, pressed = false, dash = false, padDash = false;
  let stick = null, thumb = null, tap = false, fresh = false, side = 0, cancel = false, padHold = false, lifted = -1e9, moused = -1e9, keyed = -1e9;
  const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const on = {
    pointerdown(e) {
      if (e.target !== el) return;
      e.preventDefault(); el.setPointerCapture?.(e.pointerId); const p = at(e);
      if (e.pointerType === "touch") {
        kind = "touch"; const b = button();
        // Beside a thumb that points, any other touch is the hand. So is a touch on the button.
        // And so is a tap on the other side from where you were steering a moment ago.
        const other = side && !stick && e.timeStamp - lifted < BACK && (p[0] / (el.clientWidth || 1) > .5 ? 1 : -1) === -side;
        if (thumb === null && (stick || other || (b && Math.hypot(p[0] - b[0], p[1] - b[1]) < b[2]))) { thumb = { id: e.pointerId, t: e.timeStamp, from: p, other: other && !stick }; fresh = true; }
        else if (!stick) { stick = { id: e.pointerId, from: p, p, t: e.timeStamp, moved: false }; side = p[0] / (el.clientWidth || 1) > .5 ? 1 : -1; }
      } else { moused = e.timeStamp; kind = kind === "both" || (kind === "keys" && e.timeStamp - keyed < REST) ? "both" : "mouse"; mouse = p; if (e.button === 2) dash = true; else { down = e.timeStamp; pressed = fresh = true; } }
    },
    pointermove(e) {
      if (e.pointerType !== "touch") {
        // A brushed trackpad does not interrupt a thumb, or a pad at rest in the hand.
        mouse = at(e); const far = Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (!far || stick || thumb || ((kind === "touch" || kind === "pad") && far < 4)) return;
        moused = e.timeStamp;
        // A nudged mouse never takes the keys out of your hands. It joins them.
        if (kind !== "keys" && kind !== "both") kind = "mouse"; else if (kind === "keys" && ["KeyW", "KeyA", "KeyS", "KeyD"].some(k => keys.has(k))) kind = "both"; else if (e.timeStamp - keyed > REST && !swimming()) kind = "mouse";
        return;
      }
      // Taken for the hand, but it pushes like a thumb that steers. So it steers.
      if (thumb?.id === e.pointerId && !stick) { const p = at(e); if (Math.hypot(p[0] - thumb.from[0], p[1] - thumb.from[1]) > (thumb.other ? 34 : 62)) { stick = { id: e.pointerId, from: thumb.from, p, t: thumb.t, moved: true }; side = p[0] / (el.clientWidth || 1) > .5 ? 1 : -1; thumb = null; fresh = false; cancel = true; } return; }
      if (stick?.id !== e.pointerId) return;
      const p = stick.p = at(e), x = p[0] - stick.from[0], y = p[1] - stick.from[1], d = Math.hypot(x, y);
      if (d > DEAD) stick.moved = true;
      // The centre follows a thumb that runs out of room, so it can always turn back at once.
      if (d > FAR) stick.from = [p[0] - x / d * FAR, p[1] - y / d * FAR];
    },
    pointerup(e) {
      if (e.pointerType === "touch") {
        if (thumb?.id === e.pointerId) { if (e.timeStamp - thumb.t < TAP) dash = tap = true; thumb = null; }
        else if (stick?.id === e.pointerId) { if (!stick.moved && e.timeStamp - stick.t < TAP) dash = true; stick = null; lifted = e.timeStamp; }
      } else if (e.button !== 2) { if (pressed && e.timeStamp - down < TAP) dash = tap = true; pressed = false; }
    },
    // Taken away by the system, not let go. What was held is put down, never thrown.
    pointercancel(e) { if (thumb?.id === e.pointerId || (e.pointerType !== "touch" && pressed)) { cancel = true; fresh = false; } if (thumb?.id === e.pointerId) thumb = null; if (stick?.id === e.pointerId) { stick = null; lifted = e.timeStamp; } if (e.pointerType !== "touch") pressed = false; },
    lostpointercapture(e) { on.pointercancel(e); },
    contextmenu(e) { e.preventDefault(); },
  };
  const move = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const holds = ["Space", "KeyJ", "Enter"], swimming = () => [...keys].some(k => move[k]), holding = () => holds.some(k => keys.has(k)), dashes = ["ShiftLeft", "ShiftRight", "KeyK"];
  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || (!move[e.code] && !holds.includes(e.code) && !dashes.includes(e.code))) return;
    if (document.activeElement && document.activeElement !== el && document.activeElement.matches?.("button,a,input")) return;
    e.preventDefault(); if (e.repeat) return;
    if (move[e.code]) { keyed = e.timeStamp; if (kind !== "both") kind = mouse && e.code.startsWith("Key") && e.timeStamp - moused < REST ? "both" : "keys"; }
    if (dashes.includes(e.code)) dash = true;
    keys.add(e.code);
  }
  const keyup = e => { if (move[e.code]) keyed = e.timeStamp; keys.delete(e.code); }, drop = () => { keys.clear(); stick = thumb = null; pressed = dash = tap = fresh = cancel = false; };
  for (const [n, f] of Object.entries(on)) el.addEventListener(n, f);
  addEventListener("keydown", keydown); addEventListener("keyup", keyup); addEventListener("blur", drop);
  return {
    get kind() { return kind; }, get stick() { return stick; }, get thumb() { return !!thumb; }, drop,
    // How much a throw may bend to meet a rival. A thumb needs more help than a mouse.
    get assist() { return kind === "mouse" || kind === "both" ? .1 : .2; },
    // The side the pointing thumb likes: -1 left, 1 right. The button keeps to the other.
    get side() { return side; },
    read() {
      let x = input.x, y = input.y, hold = false, sx, sy;
      const still = () => { const d = Math.hypot(x, y) || 1; x /= d; y /= d; };
      const pad = [...pads()].find(p => p?.connected);
      if (pad) {
        const [ax = 0, ay = 0, bx = 0, by = 0] = pad.axes, l = Math.hypot(ax, ay), r = Math.hypot(bx, by), a = [0, 5, 7].some(i => pad.buttons[i]?.pressed), b = [1, 2, 4, 6].some(i => pad.buttons[i]?.pressed);
        const start = kind === "pad" ? .25 : .5;
        // Drift is not a hand. Taking over needs a real push, and never from fingers already at work.
        if (!stick && !thumb && !pressed && !swimming() && !holding() && (l > start || r > start || a || b)) kind = "pad";
        if (kind === "pad") { if (r > .35) { x = bx * REACH; y = by * REACH; sx = l > .25 ? ax * REACH : 0; sy = l > .25 ? ay * REACH : 0; } else if (l > .25) { x = ax * REACH; y = ay * REACH; } else still(); hold = a; if (b && !padDash) dash = true; }
        padDash = b; padHold = kind === "pad" && a;
      } else if (kind === "pad") { kind = home; still(); cancel ||= padHold; padDash = padHold = false; }
      if (kind === "keys" || kind === "both") {
        let kx = 0, ky = 0; for (const c of keys) if (move[c]) { kx += move[c][0]; ky += move[c][1]; }
        const l = Math.hypot(kx, ky);
        if (kind === "both") { const [hx, hy] = place(); x = mouse[0] - hx; y = mouse[1] - hy; sx = l ? kx / l * REACH : 0; sy = l ? ky / l * REACH : 0; }
        else if (l) { x = kx / l * REACH; y = ky / l * REACH; } else still();
      } else if (kind === "mouse" && mouse) { const [hx, hy] = place(); x = mouse[0] - hx; y = mouse[1] - hy; }
      else if (kind === "touch") {
        // Lift the thumb and you coast, still facing the way you pointed.
        if (stick?.moved) { const dx = stick.p[0] - stick.from[0], dy = stick.p[1] - stick.from[1], d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / STICK); x = dx / d * k * REACH; y = dy / d * k * REACH; }
        else if (!stick) still();
      }
      // A tap quicker than one frame still counts as a press, so it can still catch.
      hold ||= pressed || fresh || !!thumb || holding();
      input.x = x; input.y = y; input.sx = sx; input.sy = sy; input.hold = hold; input.burst = dash; input.tap = tap; input.cancel = cancel; dash = tap = fresh = cancel = false;
      return input;
    },
    dispose() { for (const [n, f] of Object.entries(on)) el.removeEventListener(n, f); removeEventListener("keydown", keydown); removeEventListener("keyup", keyup); removeEventListener("blur", drop); },
  };
}
// The screen and the sea keep different time. A press between two steps waits for the
// next one, and happens once, on that step and no other.
export function createPresses() {
  let hold = false, burst = false, tap = false, cancel = false;
  const scaled = (v, k) => v === undefined ? undefined : v * k;
  return {
    get cancelled() { return cancel; },
    take(raw) {
      // A hand that turned out to be steering takes back the press it was mistaken for.
      if (raw?.cancel) { cancel = true; hold = false; }
      hold ||= !!raw?.hold; burst ||= !!raw?.burst; tap ||= !!raw?.tap;
    },
    next(raw, k = 1) {
      const input = raw && { x: raw.x * k, y: raw.y * k, sx: scaled(raw.sx, k), sy: scaled(raw.sy, k), hold, burst, tap, cancel };
      burst = tap = cancel = false; hold = !!raw?.hold; return input;
    },
    // Over a pause only a cancel is remembered, so that what it lets go of is not thrown.
    rest() { hold = burst = tap = false; }, clear() { hold = burst = tap = cancel = false; },
  };
}
