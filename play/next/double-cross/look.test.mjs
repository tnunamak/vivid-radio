// The picture may be as rich as it likes, but a crossing decides the match.
// So what is drawn has to lie where the rules have it, and looking at a
// match must never change it. No browser: the graphics card is made up.
import assert from "node:assert/strict";
import test from "node:test";
import { W, H, random } from "../../kit/run.mjs";
import { N, start, step } from "./rules.mjs";
import { claims, offer, steady } from "./wake.mjs";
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

// Who would get a fish now gives it a colour, so that a theft is seen before and as it happens.
test("a fish has the colour of whoever is about to catch it, and is caught in that colour", () => {
  let caught = 0, told = 0, shown = 0, kept = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = start(seed), hand = thumb(seed), got = new Map(), rows = []; let before = claims(s), hints = [];
    assert.deepEqual([...before.values()], [0, 0, 0, 0], "the opening loop is three quarters round its fish");
    while (!s.over) {
      step(s, [hand(s.tick)]);
      for (const e of s.events) if (e.kind === "loop") for (const f of e.catch) { got.set(f.id, [s.tick, e.side]); if (e.side) { caught++; told += before.get(f.id) === 1; } }
      if (s.tick % 3) continue;
      hints = s.pearl ? [offer(s, 0, N), offer(s, 1, N)] : []; before = claims(s, hints);
      for (const [id, side] of before) if (side) rows.push([id, s.tick]);
    }
    for (const [id, tick] of rows) { shown++; const g = got.get(id); kept += !!g && g[1] === 1 && g[0] - tick < 240; }
  }
  assert.ok(caught > 90 && told > caught * .93, `${told} of ${caught} were red before Red had them`);
  assert.ok(kept > shown * .6, `${kept} of ${shown} red fish were Red's within two seconds`);
});

test("a stolen fish turns from Red's colour to yours and swims to your number, and Red's stays as it is", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = start(3); prepare(scene);
  const [f] = s.fish, polygon = [[-30, -30], [30, -30], [30, 30], [-30, 30]].map(([x, y], d) => ({ x: f.x + x, y: f.y + y, d }));
  const look = { tails: [0, 0], started: true, calm: false, near: -1, spines: s.needles.map(n => Array(7).fill(n.angle)), effects: [], hints: [] };
  const shoal = () => { const [data, n] = made.sent.find(([d]) => d.length === 768); return Array.from({ length: n / 8 }, (_, i) => data.slice(i * 8, i * 8 + 8)); };
  for (let i = 0; i < 30; i++) { made.sent.length = 0; scene.draw(s, { ...look, clock: i / 60, whose: new Map([[f.id, 1]]) }, 1 / 60); }
  assert.ok(shoal()[0][6] > .9, "red while Red has it"); assert.equal(shoal().at(-1)[6], 0);
  s.fish.shift(); s.score = [1, 0]; const others = s.fish.length;
  const at = age => { made.sent.length = 0; scene.draw(s, { ...look, clock: 1 + age, whose: new Map(), effects: [{ kind: "loop", side: 0, catch: [f], polygon, paths: [polygon, []], pearl: { x: f.x, y: f.y }, x: f.x, y: f.y, at: 1 }] }, 1 / 60); const all = shoal(); return all.length > others ? all[others] : null; };
  assert.ok(at(0)[6] > .9); assert.ok(at(.2)[6] < -.9);
  const far = age => { const q = at(age); return Math.hypot(q[0] - lampX(0, 0), q[1] - 59); };
  assert.ok(far(.6) > far(.75) && far(.75) > far(.9) && far(.98) < 12, "it swims to its lamp"); assert.equal(at(1.1), null);
});

test("the colour of a fish stays for a quarter of a second at least, comes at once, and is the true one after that", () => {
  const show = steady(), at = (tick, side) => show(new Map(side == null ? [] : [[7, side]]), tick).get(7);
  assert.equal(at(0, 0), 0); assert.equal(at(3), 0, "it flickered"); assert.equal(at(27, 1), 0); assert.equal(at(30, 1), 1); assert.equal(at(57), 1); assert.equal(at(60), undefined); assert.equal(at(61, 1), 1);
  // In whole matches, too, nothing that is shown is shorter.
  let seen = 0, short = 0;
  for (let seed = 3; seed < 9; seed++) { const s = start(seed), hand = thumb(seed), show = steady(), since = new Map(); for (let i = 0; i < 3000 && !s.over; i++) { step(s, [hand(s.tick)]); if (s.tick % 3) continue; const now = show(claims(s), s.tick); for (const [id, q] of since) if (now.get(id) !== q.side) { seen++; if (s.tick - q.at < 30) short++; since.delete(id); } for (const [id, side] of now) if (!since.has(id)) since.set(id, { side, at: s.tick }); } }
  assert.ok(seen > 20, seen + " colours"); assert.equal(short, 0);
});
