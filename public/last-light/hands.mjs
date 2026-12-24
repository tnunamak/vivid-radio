// Mouse, touch, keys and a pad, all saying the same few things: where you swim,
// where you aim if you do, whether you hold, and that you dashed. Each press has
// one meaning. On glass one side swims and the other is the hand: hold and let go,
// and slide only if you want to aim for yourself.
// Nobody has to choose a scheme: whatever you reach for is the one that works.
const REACH = 420, STICK = 58, DEAD = 7, FAR = 84, REST = 4000;
// The hand: how far a slide is an aim, how near the middle takes it back, and how
// long before a thumb leaves the glass its roll is not a decision.
const AIM = 20, BACK = 12, ROUND = 66, SLIP = 70, ROLL = 16;
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function createHands(el, { place, dashAt = () => null, lefty = () => false, pads = () => navigator.getGamepads?.() || [] }) {
  const input = { x: 0, y: 0, sx: undefined, sy: undefined, hold: false, burst: false, auto: false, near: false, edges: [] };
  const keys = new Set();
  const touch = matchMedia("(pointer: coarse)").matches, home = touch ? "touch" : "keys"; // where a lost pad leaves you: at rest
  let kind = touch ? "touch" : "mouse", mouse = null, pressed = false, clicked = false, right = false, dash = false, padDash = false, edges = [];
  let stick = null, thumb = null, padHold = false, face = [1, 0], moused = -1e9, keyed = -1e9;
  const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  // Which way a slid thumb points, or null while it aims at nothing.
  const slide = (t, p = t.p) => { const d = apart(p, t.from); return t.aimed && d > BACK ? [(p[0] - t.from[0]) / d * REACH, (p[1] - t.from[1]) / d * REACH] : null; };
  // Every time the hand closes or opens is written down in order, with where it pointed
  // just then. So no press is lost between two frames, however quick, none runs into the
  // one before it, and moving on after you let go never bends a throw.
  const level = () => pressed || !!thumb || padHold || holding();
  const change = (act, more) => { const was = level(); act(); if (level() !== was) { const { x, y, auto } = look(); edges.push({ hold: !was, x, y, auto, ...more }); } };
  // A second mouse button arrives as a move, not as a press of its own. So the buttons
  // are read from every event, once a press has landed here.
  const buttons = e => { const r = !!(e.buttons & 2); if (r && !right) dash = true; right = r; change(() => { pressed = !!(e.buttons & ~2); }); };
  const on = {
    pointerdown(e) {
      if (e.target !== el) return;
      e.preventDefault(); el.setPointerCapture?.(e.pointerId); const p = at(e);
      if (e.pointerType === "touch") {
        kind = "touch"; const b = dashAt();
        // The side decides, and always the same way, so a thumb is never taken for the other one.
        if (p[0] < (el.clientWidth || 1) / 2 !== lefty()) stick ??= { id: e.pointerId, from: p, p, moved: false };
        else if (b && apart(p, b) < b[2]) dash = true;
        else if (!thumb) change(() => { thumb = { id: e.pointerId, from: p, p, aimed: false, path: [[e.timeStamp, p]] }; });
      } else { moused = e.timeStamp; kind = kind === "both" || (kind === "keys" && e.timeStamp - keyed < REST) ? "both" : "mouse"; mouse = p; clicked = true; buttons(e); }
    },
    pointermove(e) {
      if (e.pointerType !== "touch") {
        // A brushed trackpad does not interrupt a thumb, or a pad at rest in the hand.
        mouse = at(e); if (clicked) buttons(e); const far = Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (!far || stick || thumb || ((kind === "touch" || kind === "pad") && far < 4)) return;
        moused = e.timeStamp;
        // A nudged mouse never takes the keys out of your hands. It joins them.
        if (kind !== "keys" && kind !== "both") kind = "mouse"; else if (kind === "keys" && ["KeyW", "KeyA", "KeyS", "KeyD"].some(k => keys.has(k))) kind = "both"; else if (e.timeStamp - keyed > REST && !swimming()) kind = "mouse";
        return;
      }
      const t = thumb?.id === e.pointerId ? thumb : stick?.id === e.pointerId ? stick : null; if (!t) return;
      const p = t.p = at(e), d = apart(p, t.from), most = t === stick ? FAR : ROUND;
      if (t === stick) { if (d > DEAD) t.moved = true; if (d > 1) face = [(p[0] - t.from[0]) / d, (p[1] - t.from[1]) / d]; }
      else { if (d > AIM && !t.aimed) { t.aimed = true; t.since = e.timeStamp; } t.path.push([e.timeStamp, p]); while (t.path.length > 2 && e.timeStamp - t.path[1][0] >= SLIP) t.path.shift(); }
      // The centre follows a thumb that runs out of room, so it can always turn back at once.
      if (d > most) t.from = [p[0] - (p[0] - t.from[0]) / d * most, p[1] - (p[1] - t.from[1]) / d * most];
    },
    pointerup(e) {
      if (e.pointerType !== "touch") { if (clicked) { mouse = at(e); buttons(e); } clicked = false; return; }
      if (stick?.id === e.pointerId) stick = null;
      if (thumb?.id !== e.pointerId) return;
      // A thumb rolls as it leaves. Unless it was really moving, what counts is where it was.
      const was = thumb.path.findLast(([t]) => e.timeStamp - t >= SLIP)?.[1] || thumb.path[0][1], p = apart(was, thumb.p) < ROLL ? was : thumb.p;
      if (thumb.aimed && e.timeStamp - thumb.since < SLIP && apart(p, thumb.from) <= AIM) thumb.aimed = false;
      // Slid out and back to the middle: you thought better of it.
      const aim = slide(thumb, p), cancel = thumb.aimed && !aim; change(() => { thumb = null; }, { ...aim && { x: aim[0], y: aim[1], auto: false }, cancel });
    },
    // Taken away by the system, not let go. What was held is put down, never thrown.
    pointercancel(e) { if (stick?.id === e.pointerId) stick = null; change(() => { if (thumb?.id === e.pointerId) thumb = null; if (e.pointerType !== "touch") pressed = clicked = right = false; }, { cancel: true }); },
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
    change(() => keys.add(e.code));
  }
  const keyup = e => { if (move[e.code]) keyed = e.timeStamp; change(() => keys.delete(e.code)); }, drop = () => { keys.clear(); stick = thumb = null; pressed = clicked = right = dash = padHold = false; edges = []; };
  function padNow() {
    const pad = [...pads()].find(p => p?.connected); if (!pad) return null;
    const [ax = 0, ay = 0, bx = 0, by = 0] = pad.axes, down = i => pad.buttons[i]?.pressed;
    return { ax, ay, bx, by, l: Math.hypot(ax, ay), r: Math.hypot(bx, by), a: [0, 5, 7].some(down), b: [1, 2, 4, 6].some(down) };
  }
  // Where you point and where you swim, at this moment.
  function look() {
    // At rest you still face the way you last did, or a dash would have nowhere to go.
    const last = Math.hypot(input.x, input.y) || 1, rest = { x: input.x / last, y: input.y / last, sx: undefined, sy: undefined, auto: true };
    if (kind === "pad") {
      const p = padNow(); if (!p) return rest;
      const { ax, ay, bx, by, l, r } = p, swim = l > .25;
      return r > .35 ? { x: bx * REACH, y: by * REACH, sx: swim ? ax * REACH : 0, sy: swim ? ay * REACH : 0, auto: false } : swim ? { ...rest, x: ax * REACH, y: ay * REACH } : rest;
    }
    if (kind === "touch") {
      // Lift the thumb and you coast, still facing the way you swam.
      const k = Math.min(1, (stick?.moved ? apart(stick.p, stick.from) : 0) / STICK) * REACH, aim = thumb && slide(thumb);
      return aim ? { x: aim[0], y: aim[1], sx: face[0] * k, sy: face[1] * k, auto: false } : { ...rest, x: face[0] * Math.max(1, k), y: face[1] * Math.max(1, k) };
    }
    let kx = 0, ky = 0; for (const c of keys) if (move[c]) { kx += move[c][0]; ky += move[c][1]; }
    const l = Math.hypot(kx, ky), swim = l ? [kx / l * REACH, ky / l * REACH] : [0, 0];
    if (kind === "keys") return l ? { ...rest, x: swim[0], y: swim[1] } : rest;
    if (!mouse) return { ...rest, x: input.x, y: input.y, auto: false };
    const [hx, hy] = place(), [sx, sy] = kind === "both" ? swim : []; return { x: mouse[0] - hx, y: mouse[1] - hy, sx, sy, auto: false };
  }
  for (const [n, f] of Object.entries(on)) el.addEventListener(n, f);
  addEventListener("keydown", keydown); addEventListener("keyup", keyup); addEventListener("blur", drop);
  return {
    get kind() { return kind; }, get stick() { return stick; }, get thumb() { return !!thumb; }, drop,
    // Where the hand is aiming, if it is, and whether letting go now would only put things down.
    get aiming() { return thumb && slide(thumb); }, get back() { return !!thumb?.aimed && !slide(thumb); },
    // How much a throw may bend to meet a rival. A thumb needs more help than a mouse.
    get assist() { return kind === "mouse" || kind === "both" ? .1 : .2; },
    read() {
      const pad = padNow();
      if (pad) {
        // Drift is not a hand. Taking over needs a real push, and never from fingers already at work.
        const { l, r, a, b } = pad, start = kind === "pad" ? .25 : .5;
        if (!stick && !thumb && !pressed && !swimming() && !holding() && (l > start || r > start || a || b)) kind = "pad";
        if (kind === "pad" && b && !padDash) dash = true;
        // Reaching for something else does not open a hand that is still closed.
        padDash = b; change(() => { padHold = a && (kind === "pad" || padHold); });
      } else { if (kind === "pad") kind = home; padDash = false; change(() => { padHold = false; }, { cancel: true }); }
      Object.assign(input, look(), { hold: level(), burst: dash, near: kind !== "mouse" && kind !== "both", edges }); dash = false; edges = [];
      return input;
    },
    dispose() { for (const [n, f] of Object.entries(on)) el.removeEventListener(n, f); removeEventListener("keydown", keydown); removeEventListener("keyup", keyup); removeEventListener("blur", drop); },
  };
}
// The screen and the sea keep different time. Presses wait in line for the steps of the
// sea, one for each, so each happens once and in order, pointed as it was made.
export function createPresses() {
  let line = [], burst = false, kept = false;
  const scaled = (v, k) => v === undefined ? undefined : v * k;
  return {
    get cancelled() { return line.some(e => e.cancel); },
    take(raw, holding = true) {
      burst ||= !!raw?.burst; if (!holding) kept = false;
      // Taken away before the sea saw it, a press never happened. If something was still in
      // the hand from before a pause, that is put down.
      for (const e of raw?.edges || []) { const unseen = e.cancel && line.at(-1)?.hold; if (unseen) line.pop(); if (!unseen || (kept && !line.length)) line.push(e); }
    },
    next(raw, k = 1) {
      if (!raw) return raw;
      const e = line.shift(); if (e) kept = false;
      const input = { x: raw.x * k, y: raw.y * k, sx: scaled(raw.sx, k), sy: scaled(raw.sy, k), hold: e ? e.hold : kept || raw.hold, burst, cancel: !!e?.cancel, auto: raw.auto, near: raw.near };
      if (e) { input.sx ??= input.x; input.sy ??= input.y; input.x = e.x * k; input.y = e.y * k; input.auto = e.auto; }
      // A dash goes the way you steer as it happens. A direction and a dash seldom land at
      // the same instant, and the one that lands last is the one that was meant.
      burst = false; return input;
    },
    // After a pause you still hold what you held, until you press again. Only a cancel is
    // remembered over it, so that what it lets go of is not thrown.
    rest(holding = false) { line = line.filter(e => e.cancel).slice(-1); burst = false; kept = holding && !line.length; }, clear() { line = []; burst = kept = false; },
  };
}
