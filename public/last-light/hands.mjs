// Mouse, touch, keys and a pad, all saying the same three things:
// where you point, whether you hold, and that you dashed.
const TAP = 190, REACH = 420;
export function createHands(el, { place, near }) {
  const input = { x: 0, y: 0, hold: false, burst: false };
  const keys = new Set(), fingers = new Map();
  let kind = matchMedia("(pointer: coarse)").matches ? "touch" : "mouse", mouse = null, down = 0, touchAim = null, dash = false, padHeld = false, padDash = false;
  const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const on = {
    pointerdown(e) {
      if (e.target !== el) return;
      e.preventDefault(); el.setPointerCapture?.(e.pointerId); const p = at(e);
      if (e.pointerType === "touch") {
        kind = "touch";
        // Beside a finger that steers, another is always a dash.
        if ([...fingers.values()].some(f => f.p)) { dash = true; fingers.set(e.pointerId, { extra: true }); return; }
        fingers.set(e.pointerId, { p, t: e.timeStamp, holds: near(...p) }); touchAim = null;
      } else { kind = "mouse"; mouse = p; if (e.button === 2) dash = true; else { down = e.timeStamp; input.held = true; } }
    },
    pointermove(e) { if (e.pointerType === "touch") { const f = fingers.get(e.pointerId); if (f?.p) f.p = at(e); } else { mouse = at(e); if (e.movementX || e.movementY) kind = "mouse"; } },
    pointerup(e) {
      if (e.pointerType === "touch") { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.p) { const [x, y] = place(); touchAim = [f.p[0] - x, f.p[1] - y]; if (e.timeStamp - f.t < TAP) dash = true; } }
      else if (e.button !== 2) { if (input.held && e.timeStamp - down < TAP) dash = true; input.held = false; }
    },
    pointercancel(e) { fingers.delete(e.pointerId); input.held = false; },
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
  const keyup = e => keys.delete(e.code), drop = () => { keys.clear(); fingers.clear(); input.held = false; dash = false; };
  for (const [n, f] of Object.entries(on)) el.addEventListener(n, f);
  addEventListener("keydown", keydown); addEventListener("keyup", keyup); addEventListener("blur", drop);
  return {
    get kind() { return kind; }, drop,
    read() {
      let x = input.x, y = input.y, hold = false;
      const [hx, hy] = place(), pad = [...(navigator.getGamepads?.() || [])].find(p => p?.connected);
      if (pad) {
        const [ax = 0, ay = 0] = pad.axes, l = Math.hypot(ax, ay), a = [0, 5, 7].some(i => pad.buttons[i]?.pressed), b = [1, 2, 4, 6].some(i => pad.buttons[i]?.pressed);
        if (l > .25 || a || b) kind = "pad";
        if (kind === "pad") { if (l > .25) { x = ax * REACH; y = ay * REACH; } else { const d = Math.hypot(x, y) || 1; x /= d; y /= d; } hold = a; if (b && !padDash) dash = true; }
        padHeld = a; padDash = b;
      }
      if (kind === "keys") {
        let kx = 0, ky = 0; for (const c of keys) if (move[c]) { kx += move[c][0]; ky += move[c][1]; }
        const l = Math.hypot(kx, ky); if (l) { x = kx / l * REACH; y = ky / l * REACH; } else { const d = Math.hypot(x, y) || 1; x /= d; y /= d; }
      } else if (kind === "mouse" && mouse) { x = mouse[0] - hx; y = mouse[1] - hy; hold ||= !!input.held; }
      else if (kind === "touch") {
        const f = [...fingers.values()].find(f => f.p);
        if (f) { x = f.p[0] - hx; y = f.p[1] - hy; hold = f.holds; } else if (touchAim) [x, y] = touchAim;
      }
      if (holds.some(k => keys.has(k))) hold = true;
      input.x = x; input.y = y; input.hold = hold; input.burst = dash; dash = false;
      return input;
    },
    dispose() { for (const [n, f] of Object.entries(on)) el.removeEventListener(n, f); removeEventListener("keydown", keydown); removeEventListener("keyup", keyup); removeEventListener("blur", drop); },
  };
}
