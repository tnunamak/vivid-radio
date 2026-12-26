// The picture may be as rich as it likes, but a crossing decides the match.
// So what is drawn has to lie where the rules have it, and looking at a
// match must never change it. No browser: the graphics card is made up.
import assert from "node:assert/strict";
import test from "node:test";
import { W, H, random } from "../../kit/run.mjs";
import { N, start, step } from "./rules.mjs";
import { offer } from "./wake.mjs";
import { SLOW, createPace } from "./pace.mjs";
import { WAY, createScene, lampX } from "./scene.mjs";
import { draw } from "./water.mjs";

const nothing = () => {};
// The plain picture bakes its glow on a second canvas.
globalThis.document = { createElement: () => pencil() };
function card() {
  const sent = [], numbers = new Map();
  let bent = null;
  const known = { getExtension: () => null, getProgramParameter: () => true, getShaderParameter: () => true,
    getUniformLocation: (_, name) => name, bufferSubData: (_, __, data, ___, n) => sent.push([data, n]),
    uniform4fv: (name, list) => { if (name === "spine") bent = list; } };
  const gl = new Proxy(known, { get(o, name) {
    if (name in o) return o[name];
    if (/^[A-Z]/.test(name)) return numbers.get(name) ?? numbers.set(name, numbers.size + 1).get(name);
    return name.startsWith("create") ? () => ({}) : nothing;
  } });
  return { gl, sent, get bent() { return bent; } };
}
function pencil() {
  const g = new Proxy({}, { get: (o, name) => name in o ? o[name] : name === "measureText" ? () => ({ width: 30 }) :
    name.startsWith("create") ? () => ({ addColorStop: nothing }) : nothing, set: (o, name, v) => (o[name] = v, true) });
  return { getContext: () => g };
}
function prepare(scene) {
  for (let i = 0; i < 100; i++) if (scene.ready(1 / 60) === "ready") return;
  assert.fail("the fake card did not become ready");
}
function freeze(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); }
  return o;
}
function away(p, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], x = line[i].x - a.x, y = line[i].y - a.y, all = x * x + y * y;
    const f = all ? Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / all)) : 0;
    best = Math.min(best, Math.hypot(a.x + x * f - p.x, a.y + y * f - p.y));
  }
  return best;
}
// A thumb that circles, doubles back and stops, never twice the same.
function thumb(seed) {
  const r = random(seed);
  let x = 200, y = 400, a = 0, bend = 0, until = 0, down = true;
  return tick => {
    if (tick >= until) { until = tick + r.in(12, 90); bend = r.in(-.11, .11); down = r.in(0, 1) > .12; if (r.in(0, 1) < .3) a += r.in(1.5, 4); }
    a += bend; x += Math.cos(a) * 2.4; y += Math.sin(a) * 2.4;
    return { down, x, y };
  };
}

test("the drawn wake stays where the rules have it, and the picture leaves the match alone", () => {
  let farthest = 0, pictures = 0, nets = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil());
    prepare(scene);
    const s = start(seed), hand = thumb(seed);
    let effects = [];
    while (!s.over) {
      step(s, [hand(s.tick)]);
      for (const e of s.events) { effects.push({ ...e, at: s.t }); if (e.kind === "loop") nets++; }
      if (s.tick % 100 && !s.over) continue;
      effects = effects.filter(e => s.t - e.at < 1.45);
      const seen = freeze(structuredClone(s)), look = { clock: s.t, tails: [s.t, s.t], started: true, calm: false, near: -1,
        spines: seen.needles.map(n => Array(7).fill(n.angle)), effects: freeze(structuredClone(effects)),
        hints: seen.pearl ? [offer(seen, 0, N), offer(seen, 1, N)] : [] };
      made.sent.length = 0;
      scene.draw(seen, look, 1 / 60);
      pictures++;
      if (s.tick % 200 === 0) draw(pencil().getContext(), seen, look);
      const [data, n] = made.sent[0], drawn = [[], []];
      for (let i = 0; i < n; i += 12) {
        const whole = data[i + 5] === 200 && data[i + 6] === 900;
        if (!whole) drawn[data[i + 8]].push({ x: data[i], y: data[i + 1] });
      }
      for (const [i, wake] of drawn.entries()) {
        const real = seen.needles[i].wake;
        if (real.length < 2 || real.at(-1).d - real[0].d < .02) continue;
        for (const p of wake) farthest = Math.max(farthest, away(p, real));
        for (const p of real) farthest = Math.max(farthest, away(p, wake));
        for (const [p, q] of [[wake[0], real[0]], [wake.at(-1), real.at(-1)]]) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < .001, "both ends are exact");
      }
      // The rival is drawn first, then the player. A bill is the scoring point.
      for (const i of [0, 1]) assert.ok(Math.hypot(made.bent[(1 - i) * 28] - seen.needles[i].x, made.bent[(1 - i) * 28 + 1] - seen.needles[i].y) < .001);
    }
  }
  assert.ok(pictures > 1000 && nets > 200, `${pictures} pictures, ${nets} nets`);
  assert.ok(farthest < 2, `a wake is drawn ${farthest.toFixed(2)} from where it is`);
});

test("every point to win has its lamp, inside the picture and on its own side", () => {
  for (let i = 0; i < N.goal; i++) {
    assert.ok(lampX(0, i) > 8 && lampX(0, i) < W / 2 - 10);
    assert.ok(lampX(1, i) < W - 8 && lampX(1, i) > W / 2 + 10);
  }
});

test("the finger's hint lies clear of every little fish and of the first loop", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const scene = createScene({ getContext: () => card().gl, width: W, height: H }, pencil()), s = start(seed);
    prepare(scene);
    scene.draw(s, { clock: 0, tails: [0, 0], started: false, calm: false, near: -1, spines: s.needles.map(n => Array(7).fill(n.angle)), effects: [], hints: [] }, 0);
    const { x, y } = scene.spot, [ox, oy] = N.opening;
    for (const f of s.fish) assert.ok(Math.hypot(Math.max(x - f.x, 0, f.x - x - WAY), f.y - y) > 20, `seed ${seed}`);
    assert.ok(y - oy > N.radius + 12 && y < N.bottom && x > N.left && x + WAY < N.right, `seed ${seed}`);
  }
});

test("only a phone that is busy drawing gets fewer dots, not one that shows thirty pictures a second", () => {
  const dropped = (gap, busy) => {
    const pace = createPace();
    for (let t = 0, i = 0; t < 30; t += gap, i++) { if (pace.note(gap)) pace.answer(!busy(i)); if (pace.drop()) return t; }
    return null;
  };
  assert.equal(dropped(1 / 60, () => true), null, "a quick phone");
  assert.equal(dropped(1 / 30, () => false), null, "a phone that saves its battery");
  assert.equal(dropped(1 / 30, i => i % 3 === 0), null, "a hiccup now and then");
  assert.ok(dropped(1 / 30, () => true) < 3, "a phone that can't keep up");
  assert.ok(SLOW > 1 / 60);
});
