// The picture may be as rich as it likes, but a crossing decides the match.
// So what is drawn has to lie where the rules have it, and looking at a
// match must never change it. No browser: the graphics card is made up.
import assert from "node:assert/strict";
import test from "node:test";
import { W, H, random } from "../../kit/run.mjs";
import { EVENINGS, LEVELS, SNAP as N, start, step } from "./rules.mjs";
import { red } from "./red.mjs";
import { breaks, claims, inside } from "./wake.mjs";
import { FREE, arrived, freed, marks, ripe } from "./sight.mjs";
import { SLOW, createPace } from "./pace.mjs";
import { BARS, barX, createScene, springs } from "./scene.mjs";
import { draw } from "./water.mjs";
import { PLACE, ending, rule } from "./drawing.mjs";
import { sheet } from "./mark.mjs";
import { BEATEN, DOOR, SAYS, VIOLET } from "./evening.mjs";
import { crown } from "./crown.mjs";
import { NAME } from "./name.mjs";
import { ABC, write } from "./letters.mjs";
import { opening } from "./title.mjs";
import { finale } from "./last.mjs";
import { seen as onGlass } from "../../kit/moment.mjs";

const nothing = () => {}, begin = (seed, more) => start(seed, { snap: true, level: 1 + seed % LEVELS, force: 40 * (1 + seed % LEVELS), ...more });
// The plain picture bakes its glow on a second canvas.
globalThis.document = { createElement: () => pencil() };
function card() {
  const sent = [], numbers = new Map();
  let bent = null, kinds = null;
  const known = { getExtension: () => null, getProgramParameter: () => true, getShaderParameter: () => true,
    getUniformLocation: (_, name) => name, bufferSubData: (_, __, data, ___, n) => sent.push([data, n]),
    uniform4fv: (name, list) => { if (name === "spine") bent = list; if (name === "kind") kinds = Array.from(list); } };
  const gl = new Proxy(known, { get(o, name) {
    if (name in o) return o[name];
    if (/^[A-Z]/.test(name)) return numbers.get(name) ?? numbers.set(name, numbers.size + 1).get(name);
    return name.startsWith("create") ? () => ({}) : nothing;
  } });
  return { gl, sent, get bent() { return bent; }, get kinds() { return kinds; } };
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
  let farthest = 0, pictures = 0, nets = 0, cuts = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil());
    prepare(scene);
    const s = begin(seed), hand = thumb(seed), watch = marks();
    let effects = [];
    while (!s.over) {
      step(s, [hand(s.tick)]);
      for (const e of s.events) { effects.push({ ...e, at: s.t, ...(e.kind === "snap" && { free: [1, 2], from: 0, turn: 1 }) }); if (e.kind === "loop") nets++; if (e.kind === "snap") cuts++; }
      if (s.tick % 100 && !s.over) continue;
      effects = effects.filter(e => s.t - e.at < 1.45);
      const seen = freeze(structuredClone(s)), look = { clock: s.t, tails: [s.t, s.t], started: true, calm: false, marks: watch(s), whose: new Map(),
        spines: seen.needles.map(n => Array(7).fill(n.angle)), effects: freeze(structuredClone(effects)) };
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
        const real = seen.needles[i].wake; if (effects.some(e => e.kind === "snap" && e.side === i && s.t - e.at < 1.31)) continue; // Its loose end springs back first.
        if (real.length < 2 || real.at(-1).d - real[0].d < .02) continue;
        for (const p of wake) farthest = Math.max(farthest, away(p, real));
        for (const p of real) farthest = Math.max(farthest, away(p, wake));
        for (const [p, q] of [[wake[0], real[0]], [wake.at(-1), real.at(-1)]]) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < .001, "both ends are exact");
      }
      // The rival is drawn first, then the player. A bill is the scoring point.
      for (const i of [0, 1]) assert.ok(Math.hypot(made.bent[(1 - i) * 28] - seen.needles[i].x, made.bent[(1 - i) * 28 + 1] - seen.needles[i].y) < .001);
    }
  }
  assert.ok(pictures > 500 && nets > 200 && cuts > 5, `${pictures} pictures, ${nets} nets, ${cuts} cuts`);
  assert.ok(farthest < 2, `a wake is drawn ${farthest.toFixed(2)} from where it is`);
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

// Who would get a fish now gives it a colour, so that it is seen what a cut is worth.
test("a fish has the colour of whoever is about to catch it, and is caught in that colour", () => {
  let caught = 0, told = 0, shown = 0, kept = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = begin(seed), hand = thumb(seed), got = new Map(), rows = []; let before = claims(s);
    assert.deepEqual([...before.values()], [0, 0, 0, 0], "the opening loop is three quarters round its fish");
    while (!s.over) {
      step(s, [hand(s.tick)]);
      for (const e of s.events) if (e.kind === "loop") for (const f of e.catch) { got.set(f.id, [s.tick, e.side]); if (e.side) { caught++; told += before.get(f.id) === 1; } }
      if (s.tick % 3) continue;
      before = claims(s);
      for (const [id, side] of before) if (side) rows.push([id, s.tick]);
    }
    for (const [id, tick] of rows) { shown++; const g = got.get(id); kept += !!g && g[1] === 1 && g[0] - tick < 360; }
  }
  assert.ok(caught > 90 && told > caught * .93, `${told} of ${caught} were red before Red had them`);
  assert.ok(kept > shown * .55, `${kept} of ${shown} red fish were Red's within three seconds`);
});

const shoalOf = sent => { const [data, n] = sent.find(([d]) => d.length === 768); return Array.from({ length: n / 8 }, (_, i) => data.slice(i * 8, i * 8 + 8)); };
const plainLook = s => ({ clock: 0, tails: [0, 0], started: true, calm: false, marks: [], whose: new Map(), spines: s.needles.map(n => Array(7).fill(n.angle)), effects: [] });
test("a caught fish swims to the bar of whoever caught it, and the bar grows when it is there", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(3); prepare(scene);
  for (const side of [0, 1]) {
    const f = s.fish.shift(), polygon = [[-30, -30], [30, -30], [30, 30], [-30, 30]].map(([x, y], d) => ({ x: f.x + x, y: f.y + y, d })); s.score = side ? [1, 1] : [1, 0]; const others = s.fish.length;
    const effects = [{ kind: "loop", side, catch: [f], polygon, paths: [polygon], x: f.x, y: f.y, at: 1 }], bar = age => arrived(s, side, effects, 1 + age, () => 1);
    const at = age => { made.sent.length = 0; scene.draw(s, { ...plainLook(s), clock: 1 + age, effects }, 1 / 60); const all = shoalOf(made.sent); return all.length > others ? all[others] : null; };
    const far = age => { const q = at(age); return Math.hypot(q[0] - barX(side, 1 / N.goal), q[1] - BARS.y); };
    assert.ok(far(.6) > far(.75) && far(.75) > far(.9) && far(.98) < 12, "it swims to its bar"); assert.equal(Math.sign(at(.9)[6]), side ? 1 : -1); assert.equal(at(1.1), null);
    assert.equal(bar(.9), 0); assert.equal(bar(1.01), 1 / N.goal);
  }
  assert.ok(barX(0, 0) > 8 && barX(0, 1) < W / 2 - 14 && barX(1, 0) < W - 8 && barX(1, 1) > W / 2 + 14, "both bars leave room for the 21");
});

test("a line burns exactly where it can break, in both pictures", () => {
  for (const long of [40, 200, 290, 310, 400, N.length]) { const w = Array.from({ length: 200 }, (_, i) => ({ x: i, y: 0, d: 500 + long * i / 199 })); let some = 0;
    for (const { d } of w) { const it = ripe(500, 500 + long, d); some += it > 0; if (it > 0) assert.ok(breaks(w, d, N), "it looks weak at " + d); if (breaks(w, d - 13, N) && breaks(w, d + 13, N)) assert.equal(it, 1, "it does not look weak at " + d); }
    assert.equal(some > 0, long > N.long + N.fresh, "a line of " + long); }
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(2), widths = []; prepare(scene);
  s.needles[1].wake = Array.from({ length: 181 }, (_, i) => ({ x: 20 + 2 * i, y: 400, d: 2 * i })); Object.assign(s.needles[1], { x: 380, y: 400 });
  scene.draw(s, plainLook(s), 1 / 60); const [data, n] = made.sent[0]; for (let i = 0; i < n; i += 12) if (data[i + 8] === 1) widths.push([data[i + 7], data[i + 11]]);
  assert.ok(widths.some(([, w]) => w === 1)); for (const [d, w] of widths) assert.ok(!(w > 0) || breaks(s.needles[1].wake, d, N));
  const lines = [], g = pencil().getContext(); let path = []; Object.assign(g, { beginPath() { path = []; }, moveTo(x, y) { path.push([x, y]); }, lineTo(x, y) { path.push([x, y]); }, stroke() { if (path.length > 9 && path.every(p => p[1] === 400)) lines.push([g.lineWidth, path[0][0], path.at(-1)[0]]); } });
  draw(g, s, plainLook(s)); const whole = lines.filter(q => q[2] - q[1] > 350), weak = lines.filter(q => q[2] - q[1] < 350);
  assert.ok(whole.length && weak.length && Math.max(...weak.map(q => q[0])) > 1.3 * Math.max(...whole.filter(q => q[0] < 8).map(q => q[0])), "nothing burns in the plain picture"); for (const [, a, b] of weak) assert.ok(a - 20 >= N.long && 380 - b >= N.fresh);
});

test("the blade stands where Red is about to cut, for as long as it looks and goes, and is full when it goes", () => {
  const watch = marks(), q = begin(1, { level: 5, force: 245 }); assert.equal(red(q).wait, 42); q.cpu.plan = "look"; q.cpu.eye = { x: 101, y: 511, since: 0 }; q.tick = 21; let it; for (let i = 0; i < 12; i++) [it] = watch(q); assert.ok(it.side === 1 && it.show === 1 && it.sure === .5 && it.x === 101); q.cpu.plan = "cut"; [it] = watch(q); assert.equal(it.sure, 1); q.cpu.eye = null; for (let i = 0; i < 12; i++) it = watch(q); assert.equal(it.length, 0);
});

const signsOf = sent => { const [data, n] = sent.find(([d]) => d.length === 2048); return Array.from({ length: n / 8 }, (_, i) => data.slice(i * 8, i * 8 + 8)); };
test("a crossing that breaks nothing is seen, an empty ring says that nothing was in it, and the last school is announced", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(3); prepare(scene); s.t = 5;
  const line = Array.from({ length: 60 }, (_, i) => ({ x: 200 + 40 * Math.cos(i / 9), y: 300 + 40 * Math.sin(i / 9), d: 4.4 * i })), near = (effect, age) => { made.sent.length = 0; const effects = effect ? [{ x: 200, y: 300, at: 1, ...effect }] : []; scene.draw(s, { ...plainLook(s), clock: 1 + age, effects }, 1 / 60); draw(pencil().getContext(), s, { ...plainLook(s), clock: 1 + age, effects }); return signsOf(made.sent).filter(q => Math.hypot(q[0] - 200, q[1] - 300) < 40).length; };
  const letters = (effect, evening) => { made.sent.length = 0; scene.draw({ ...s, ...evening }, { ...plainLook(s), clock: 1.4, effects: [{ x: 200, y: 300, at: 1, ...effect }] }, 1 / 60); return made.sent.find(([d]) => d.length === 720)[1] / 12; };
  assert.equal(near(null, .2), 0); assert.ok(near({ kind: "hold", side: 1, by: 0 }, .2) >= 2); assert.equal(near({ kind: "hold", side: 1, by: 0 }, .6), 0); assert.ok(near({ kind: "rise" }, .3) >= 2);
  const empty = long => ({ kind: "loop", side: 0, catch: [], polygon: line.slice(0, long), paths: [line.slice(0, long)], rest: line.slice(40) }), none = letters({ kind: "rise" }); assert.equal(letters(empty(40)) - none, 4, "+0 and its shadow"); assert.equal(letters(empty(12)) - none, 0, "a turn on the spot is no ring"); assert.equal(letters(empty(40), { evening: "loyal" }) - none, 0, "in an evening a number says what somebody got");
});

test("both pictures show the whole rope: every Red still to come has its open ring", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(3); prepare(scene); Object.assign(s, { over: true, winner: 1, score: [3, 21] });
  const paint = scars => { made.sent.length = 0; const g = pencil().getContext(), rounds = [], pen = [], end = ending({ rings: [], cuts: [] }, { winner: 1, score: s.score, had: scars, scars }), look = { ...plainLook(s), end, clock: 9, calm: true, effects: [{ kind: "end", winner: 1, at: 0 }] }; g.arc = (x, y, r) => rounds.push([x, y, r]); g.lineTo = (x, y) => pen.push([x, y]); scene.draw(s, look, 1 / 60); draw(g, s, look); const [strip, n] = made.sent[0]; return { signs: signsOf(made.sent), rounds, pen, strip: Array.from({ length: n / 12 }, (_, i) => strip.slice(i * 12, i * 12 + 2)), rope: end(9).rope }; };
  for (const scars of [0, 1, 6, 7]) {
    const { signs, rounds, pen, strip, rope: { lines, open } } = paint(scars), here = (x, y, list) => list.some(q => Math.abs(q[0] - x) < .01 && Math.abs(q[1] - y) < .01); assert.equal(open.length, scars && 7 - scars);
    for (const q of open) assert.ok(here(q.x, q.y, signs) && here(q.x, q.y, rounds), "a place is missing");
    for (const p of lines.flatMap(q => q.line)) { assert.ok(here(p.x, p.y, pen) || p === lines[0].line[0], "the plain rope has a gap"); assert.ok(strip.some(q => Math.hypot(q[0] - p.x, q[1] - p.y) < 2.5), "the rope has a gap"); }
  }
});

test("nothing burns before the lesson has lit it", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(2); prepare(scene); s.needles[1].wake = Array.from({ length: 181 }, (_, i) => ({ x: 20 + 2 * i, y: 400, d: 2 * i })); Object.assign(s.needles[1], { x: 380, y: 400 });
  const most = burns => { made.sent.length = 0; scene.draw(s, { ...plainLook(s), burns }, 1 / 60); const [data, n] = made.sent[0]; let all = 0; for (let i = 0; i < n; i += 12) all = Math.max(all, data[i + 11]); return all; };
  assert.equal(most(0), 0); assert.equal(most(.5), .5); assert.equal(most(1), 1);
});

test("the fish of a broken loop leap up and are nobody's before anybody has them again", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(3), [a, b] = s.fish; prepare(scene);
  const dead = [0, 1, 2, 3].map(i => ({ x: 100 + 9 * i, y: 300, d: 9 * i })), effects = [{ kind: "snap", side: 1, by: 0, x: 127, y: 300, dead, free: [a.id], from: 0, turn: 1, at: 1 }], at = age => { made.sent.length = 0; scene.draw(s, { ...plainLook(s), clock: 1 + age, effects }, 1 / 60); return shoalOf(made.sent); };
  let top = 0; for (let age = 0; age < FREE; age += 1 / 60) { const [one, two] = at(age); top = Math.max(top, one[3]); assert.equal(two[3], 1); assert.ok(Math.abs(one[6]) < .01, "it has a colour"); } assert.ok(top > 1.5); assert.equal(at(FREE)[0][3], 1); assert.equal(b.id, 1);
  assert.equal(freed(effects, 1.4).size, 1); assert.equal(freed(effects, 1 + FREE).size, 0);
});

test("whoever closes a ring gets exactly the fish that show the colour, but for one that lies on the line itself", () => {
  let rings = 0, fish = 0; const wrong = [];
  for (let seed = 1; seed <= 40; seed++) {
    const s = begin(seed), hand = thumb(seed); let shown = claims(s);
    while (!s.over) {
      const was = s.fish.map(({ id, x, y }) => ({ id, x, y })); step(s, [hand(s.tick)]);
      for (const { kind, side, catch: got, polygon: line } of s.events) {
        if (kind !== "loop" || !got.length && line.at(-1).d - line[0].d < 130) continue; // A turn on the spot is no ring.
        rings++; fish += got.length;
        for (const f of was) if ((shown.get(f.id) === side) !== got.some(g => g.id === f.id) && Math.min(...line.map(p => Math.hypot(p.x - f.x, p.y - f.y))) > 3) wrong.push(`${seed}: ${f.id} at ${s.t.toFixed(1)}`);
      }
      if (s.tick % 3 === 0 || s.events.length) shown = claims(s);
    }
  }
  assert.ok(rings > 200 && fish > 900, `${rings} rings, ${fish} fish`); assert.deepEqual(wrong, []);
});

// Whose colour is seen when a line has come along these corners.
const LOYAL = EVENINGS.loyal.loyal; // How open a ring of an evening may be, where the colour also says what a cut takes.
function on(...corners) { const plain = seen(corners), loyal = seen(corners, LOYAL); assert.deepEqual(loyal, plain, "an evening has other colours"); return plain; }
function seen(corners, open) {
  const wake = [{ x: corners[0][0], y: corners[0][1], d: 0 }]; for (const [x, y] of corners.slice(1)) { const a = wake.at(-1), far = Math.hypot(x - a.x, y - a.y); for (let i = 5; i <= far; i += 5) wake.push({ x: a.x + (x - a.x) * i / far, y: a.y + (y - a.y) * i / far, d: a.d + i }); }
  const all = [0, 1].map(side => { const needles = [{ wake: [{ x: 9, y: 700, d: 0 }], still: 0 }]; needles.splice(side, 0, { wake, ...wake.at(-1), still: 0 }); return [...claims({ fish: [{ id: 1, x: 150, y: 308 }, { id: 2, x: 280, y: 400 }], needles }, [], open)].map(([id, whose]) => { assert.equal(whose, side); return id; }).sort(); });
  assert.deepEqual(all[0], all[1], "Red's line is read in another way"); return all[0];
}
test("a fish loses its colour as soon as the shortest way to close leaves it out", () => {
  assert.deepEqual(on([40, 300], [340, 300], [340, 500], [40, 500], [40, 340]), [1, 2], "back to the beginning");
  assert.deepEqual(on([40, 300], [340, 300], [340, 500], [200, 500], [200, 340]), [2], "up to the middle, past the first fish");
});

test("a sharp turn before the ring closes does not take the colour from its fish, unless the swimmer runs into the turn itself", () => {
  const big = [[40, 300], [340, 300], [340, 500], [40, 500], [40, 380]];
  assert.deepEqual(on(...big), [1, 2]); assert.deepEqual(on(...big, [70, 380], [70, 390], [55, 390]), [1, 2], "it turns beside its line");
  assert.deepEqual(on(...big, [70, 380], [70, 390], [45, 390]), [], "it is about to close the small one");
  let groups = 0; const gone = [];
  for (let seed = 1; seed <= 40; seed++) {
    const s = begin(seed), hand = thumb(seed); let was = claims(s), lost = [];
    while (!s.over) {
      step(s, [hand(s.tick)]); const now = claims(s);
      if (s.events.some(e => e.kind === "loop" || e.kind === "snap")) lost = [];
      else for (const side of [0, 1]) {
        const w = s.needles[side].wake, head = w.at(-1); let at = null, left = Infinity;
        for (const [j, p] of w.entries()) { const long = head.d - p.d, far = Math.hypot(p.x - head.x, p.y - head.y); if (long >= 30 && far <= long * .4 && far < left) { at = j; left = far; } }
        const turn = at !== null && head.d - w[at].d < 130 && !s.fish.some(f => inside(f, w.slice(at))), ids = s.fish.filter(f => was.get(f.id) === side && !now.has(f.id)).map(f => f.id);
        if (ids.length > 2) { groups++; if (turn) lost.push({ side, ids, tick: s.tick }); }
      }
      lost = lost.filter(q => { if (s.tick - q.tick > 24) return false; const back = q.ids.filter(id => now.get(id) === q.side).length > 2; if (back) gone.push(`${seed}: ${q.ids.length} at ${q.tick}`); return !back; });
      was = now;
    }
  }
  assert.ok(groups > 30, groups + " groups"); assert.deepEqual(gone, []);
});

test("in the plain picture too a colour comes and goes softly", () => {
  const s = begin(4), g = pencil().getContext(), f = s.fish[0], all = []; let at = null; s.fish = [f]; const fill = Object.getOwnPropertyDescriptor(g, "fillStyle");
  Object.assign(g, { fill() { if (String(g.fillStyle).startsWith("rgb(")) at = g.fillStyle.match(/\d+/g).map(Number); } });
  const see = (clock, whose) => { at = null; draw(g, s, { ...plainLook(s), clock, whose }); all.push(at); return at; }, none = new Map(), yours = new Map([[f.id, 0]]);
  const gold = see(100, none), first = see(100 + 1 / 60, yours); let last; for (let i = 2; i < 60; i++) last = see(100 + i / 60, yours);
  assert.ok(first[0] < gold[0] && first[0] > gold[0] - 60, `${gold} jumps to ${first}`); assert.ok(last[0] < 140, "it never gets there"); const back = see(101, none); assert.ok(back[0] > last[0] && back[0] < last[0] + 60, "it goes at once");
});

test("with reduced motion a cut neither flickers nor whips", () => {
  const ages = Array.from({ length: 24 }, (_, i) => .03 * (i + 1)), turns = calm => ages.filter((q, i) => i && springs(q, calm) < springs(ages[i - 1], calm)).length; assert.equal(turns(true), 0); assert.ok(turns(false) > 3);
  for (const calm of [true, false]) {
    const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()); prepare(scene);
    const s = begin(2), hand = thumb(2); for (let i = 0; i < 240; i++) step(s, [hand(i)]); const dead = s.needles[0].wake.slice(0, 40); s.needles[0].still = 60;
    const seen = new Set(); for (const age of ages) { scene.draw(s, { ...plainLook(s), calm, clock: 5 + age, effects: [{ kind: "snap", side: 0, by: 1, ...dead.at(-1), dead, at: 5, free: [], from: 0, turn: 1 }] }, 1 / 30); seen.add(made.kinds.filter((_, i) => i % 4 === 1).slice(0, 2).join()); }
    assert.equal(seen.size === 1, calm, calm + ": " + [...seen].slice(0, 4).join(" | "));
  }
});

test("the fish that a cut takes stay in their place at first, turn to the colour of whoever cut, leave through the gap and reach that bar when the score does", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()); prepare(scene);
  for (const side of [0, 1]) {
    const s = begin(3), taken = s.fish.splice(0, 4), polygon = [[-40, -40], [40, -40], [40, 40], [-40, 40]].map(([x, y], d) => ({ x: 200 + x, y: 400 + y, d })), others = s.fish.length, own = side ? 1 : -1; taken.forEach((f, i) => Object.assign(f, { x: 190 + 7 * i, y: 396 })); s.score = side ? [0, 4] : [4, 0];
    scene.draw({ ...s, fish: [...taken, ...s.fish] }, { ...plainLook(s), whose: new Map(taken.map(f => [f.id, 1 - side])) }, 9); // Before the cut they had the other colour.
    const effects = [{ kind: "prize", side, x: 160, y: 400, catch: taken, polygon, at: 1 }], at = age => { made.sent.length = 0; const look = { ...plainLook(s), clock: 1 + age, effects }; scene.draw(s, look, 1 / 60); draw(pencil().getContext(), s, look); return shoalOf(made.sent).slice(others); };
    const now = at(.01), near = age => Math.min(...at(age).map(f => Math.hypot(f[0] - 160, f[1] - 400))); assert.equal(now.length, 4); for (const [i, f] of now.entries()) { assert.ok(Math.hypot(f[0] - taken[i].x, f[1] - taken[i].y) < 4); assert.ok(f[6] * own < -.9, "it had no colour of the other's before"); }
    for (const f of at(.3)) assert.ok(f[6] * own > .99, "it is not yet of the new side"); for (const [i, f] of at(.45).entries()) assert.ok(Math.hypot(f[0] - taken[i].x, f[1] - taken[i].y) < 10, "it leaves before it was seen to turn");
    assert.ok(Math.min(...[.7, .74, .78, .82].map(near)) < 12, "they do not pass the gap"); const last = at(1.06).at(-1); assert.ok(Math.hypot(last[0] - barX(side, 4 / N.goal), last[1] - BARS.y) < 24); assert.equal(at(1.2).length, 0);
    assert.equal(arrived(s, side, effects, 1.9, () => 1), 0); assert.equal(arrived(s, side, effects, 2.1, () => 1), 4 / N.goal); assert.equal(arrived(s, 1 - side, effects, 2.1, () => 1), 0);
  }
});

test("the longest drawing gets onto the card whole, in the winner's rope, and the match has left the water", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(3); prepare(scene); Object.assign(s, { over: true, winner: 1, score: [3, 21] });
  // Rings as long as a line in the water can be, each with many bends, and a cut with the most letters.
  const circle = (n, r, side, fish, at) => { let d = 0, was = null; const line = Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / (n - 1), q = r + 12 * Math.sin(9 * a), p = { x: 200 + q * Math.cos(a), y: 400 + q * Math.sin(a) }; d += was ? Math.hypot(p.x - was.x, p.y - was.y) : 0; was = p; return { ...p, d }; }); return { side, line, fish, at }; };
  const cut = { ...circle(120, 90, 0, s.fish.slice(0, 11)), angle: 1 }, rings = [3, 5, 6].map((n, i) => circle(150, 110, 1, s.fish.slice(0, n), i)), end = ending({ rings, cuts: [{ ...cut, at: cut.line[0] }] }, { winner: 1, score: s.score, had: 7, scars: 7 });
  const paint = age => { made.sent.length = 0; const look = { ...plainLook(s), end, clock: age, effects: [{ kind: "end", winner: 1, at: 0 }] }; scene.draw(s, look, 1 / 60); draw(pencil().getContext(), s, look); return made.sent; };
  const [data, n] = paint(9)[0], far = [0, 0], burns = [0, 0]; let was = null; assert.ok(n < data.length * .97, "the ribbons are full");
  for (let i = 0; i < n; i += 12) { const side = data[i + 8], p = { x: data[i], y: data[i + 1] }; if (was && was.side === side && Math.hypot(p.x - was.x, p.y - was.y) < 14) far[side] += Math.hypot(p.x - was.x, p.y - was.y); was = { ...p, side }; if (p.y < PLACE.bottom) burns[side] = Math.max(burns[side], data[i + 11]); }
  const real = q => q.reduce((all, p, i) => i ? all + Math.hypot(p.x - q[i - 1].x, p.y - q[i - 1].y) : 0, 0), all = end(9).lines.filter(q => q.side === 1).reduce((sum, q) => sum + real(q.line), 0);
  assert.ok(Math.abs(far[1] / all - 1) < .03, `${Math.round(far[1])} of ${Math.round(all)} is drawn`); assert.equal(burns[1], 1); assert.ok(burns[0] < .5, "the cut ring burns like a catch");
  assert.equal(shoalOf(made.sent).length, 3 + 5 + 6 + 11, "only the fish of the drawing are left"); assert.equal(made.kinds[1], 1); assert.equal(made.bent[0], Math.fround(end(9).red.x));
  const [words, letters] = made.sent.find(([d]) => d.length === 720); assert.ok(letters < words.length, "there is no room for all words");
  for (let age = 0; age < 3; age += .05) paint(age);
  // Red may have been about to cut when the match ended. Its blade goes with the match, in both pictures.
  const seen = (age, marks, more = []) => { const g = pencil().getContext(), look = { ...plainLook(s), end, marks, clock: age, effects: [{ kind: "end", winner: 1, at: 0 }, ...more] }; let fills = 0; g.fill = () => void fills++; made.sent.length = 0; scene.draw(s, look, 1 / 60); const all = made.sent.map(q => q[1]).join(); draw(g, s, look); return [all, fills]; }, blade = [{ side: 1, x: 200, y: 400, along: 1, sure: 1, show: 1 }];
  for (const i of [0, 1]) { assert.notEqual(seen(.05, blade)[i], seen(.05, [])[i], "the blade is not seen at all"); assert.equal(seen(9, blade)[i], seen(9, [])[i], "the blade lies across the drawing"); }
  // Where a cut has decided an evening, its number goes, too, before the result needs the place.
  const took = [{ kind: "prize", side: 1, x: 200, y: 400, spot: { x: 200, y: 520 }, catch: s.fish.slice(0, 5), polygon: circle(9, 40, 0).line, at: -.35 }]; assert.notEqual(seen(.05, [], took)[0], seen(.05, [])[0]); assert.equal(seen(.86, [], took)[0], seen(.86, [])[0], "a number lies across the result");
});

test("the ending after the last Red says that all seven are beaten, and then what is new, and both pictures have room for it", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), s = begin(6); prepare(scene); Object.assign(s, { over: true, winner: 0, score: [21, 7] }); const cuts = [...sheet(pencil())];
  const paint = (age, had, says, end = crown({ had, score: s.score, touch: DOOR.pool })) => {
    made.sent.length = 0; const look = { ...plainLook(s), end, clock: age, effects: [{ kind: "end", winner: 0, at: 0 }], says }, g = pencil().getContext(), plain = []; g.fillText = text => plain.push(text); scene.draw(s, look, 1 / 60); draw(g, s, look);
    const [data, n] = made.sent.find(([d]) => d.length === 720), words = new Set(); for (let i = 0; i < n; i += 12) words.add(cuts.find(([, c]) => Math.abs(c.x - data[i + 4]) < 1e-4 && Math.abs(c.y - data[i + 5]) < 1e-4)?.[0]); assert.ok(n < 720 && made.sent[0][1] < made.sent[0][0].length * .97, "there is no room for all"); return [[...words], plain, made.sent[0][1]];
  };
  const news = SAYS.news.split("\n"), full = paint(9, 6, { text: SAYS.news, show: 1 }); for (const said of full.slice(0, 2)) { for (const word of [BEATEN, ...news, "Again"]) assert.ok(said.includes(word), `"${word}" is missing among ${said}`); assert.ok(!said.some(word => /biggest|You cut|:$/.test(word) && !news.includes(word)), "something else is said: " + said); }
  assert.ok(full[0].includes("Won by") && full[1].includes("Won by 14")); for (const said of paint(2.7, 6).slice(0, 2)) { assert.ok(said.includes(BEATEN)); assert.ok(!said.some(word => news.includes(word) || word === "Again"), "it says too much at once"); }
  assert.ok(paint(9, 6)[2] > paint(1.2, 6)[2], "the rings are not drawn"); for (let age = 0; age < 6; age += .1) for (const had of [0, 5, 7]) paint(age, had);
  // After any other match the two lines take the place of the result, and only while they are there.
  const usual = ending({ rings: [], cuts: [] }, { winner: 0, score: s.score, had: 7, scars: 7, best: 20 }), result = /^(Won by|Your biggest win)/; for (const text of [SAYS.plain, SAYS.loyal]) for (const said of paint(9, 7, { text, show: 1 }, usual).slice(0, 2)) { for (const word of [...text.split("\n"), "Again"]) assert.ok(said.includes(word), `"${word}" is missing among ${said}`); assert.ok(!said.some(word => result.test(word)), "the result lies under the words: " + said); }
  for (const says of [null, { text: SAYS.plain, show: 0 }]) for (const said of paint(9, 7, says, usual).slice(0, 2)) assert.ok(said.some(word => /^Won by/.test(word)) && said.some(word => /^Your biggest/.test(word)) && !said.includes("Plain water:"), "the result is gone: " + said);
});

test("the last ring is gone near to while clock, scores and its number stay on the glass, and after a loss there is no number, in both pictures", () => {
  const made = card(), scene = createScene({ getContext: () => made.gl, width: W, height: H }, pencil()), cuts = [...sheet(pencil())]; prepare(scene); let view = null, shows = []; made.gl.viewport = (...v) => void (view = v); made.gl.drawArraysInstanced = () => { const it = made.sent.at(-1); if (shows.at(-1)?.[0] !== it) shows.push([it, view]); };
  for (const side of [0, 1]) for (const kind of ["loop", "prize"]) {
    const s = begin(3), taken = s.fish.splice(0, 4), polygon = Array.from({ length: 40 }, (_, i) => ({ x: 90 + 45 * Math.cos(i * Math.PI / 20), y: 250 + 45 * Math.sin(i * Math.PI / 20), d: i * 7 })); taken.forEach((f, i) => Object.assign(f, { x: 80 + 7 * i, y: 250 })); Object.assign(s, { over: true, winner: side, score: side ? [5, 23] : [23, 5] });
    const deed = { kind, side, ...polygon[0], catch: taken, polygon, paths: [polygon], at: 1, finish: true }, effects = [deed, { kind: "end", winner: side, at: 1 }], it = finale(s, effects, { first: true }), blade = [{ side: 1, x: 200, y: 400, along: 1, sure: 1, show: 1 }];
    const paint = (since, marks = []) => {
      let clock = 1; for (let t = 0; t < since; t += 1 / 120) clock += it.runs(t) / 120; const last = it.at(since), look = { ...plainLook(s), clock, effects, last, marks }, g = pencil().getContext(), stack = [], plain = []; let now = [1, 0, 0], scales = [], plus = 0; made.sent.length = 0; shows = [];
      Object.assign(g, { save: () => stack.push(now), restore: () => { now = stack.pop(); }, translate: (x, y) => { now = [now[0], now[1] + now[0] * x, now[2] + now[0] * y]; }, scale: k => { now = [now[0] * k, now[1], now[2]]; scales.push(k); }, fillText: (text, x, y) => plain.push([text, now[0], now[1] + now[0] * x, now[2] + now[0] * y]) });
      const before = JSON.stringify(s); scene.draw(s, look, 1 / 60); draw(g, s, look); assert.equal(JSON.stringify(s), before); assert.equal(stack.length, 0); const [data, n] = made.sent.find(([d]) => d.length === 720), big = []; for (let i = 0; i < n; i += 12) { const c = cuts.find(([, c]) => Math.abs(c.x - data[i + 4]) < 1e-4 && Math.abs(c.y - data[i + 5]) < 1e-4)?.[0]; if (c?.startsWith("big")) big.push(c[3]); if (c === "+") plus++; }
      return { last, plain, scales, plus, all: made.sent.map(q => q[1]).join(), big: big.slice(big.length / 2).join("") };
    };
    const { last, plain, big, scales } = paint(it.all), whole = v => v.join() === [0, 0, W, H].join(), rows = [...shows].flatMap(([[data, n], v]) => Array.from({ length: n / 8 }, (_, i) => ({ y: data[i * 8 + 1], size: data[i * 8 + 2], v }))), bars = rows.filter(q => q.y === BARS.y && q.size === BARS.half); assert.ok(last.near > 1.1); assert.ok(scales.includes(last.near), "the plain picture stays away"); assert.equal(bars.length, 2); assert.ok(bars.every(q => whole(q.v)), "the bars went near with the water"); assert.ok(shows.some(([, v]) => !whole(v) && v[2] > W * 1.1 && v[0] <= 0 && v[0] + v[2] >= W && v[1] <= 0 && v[1] + v[3] >= H), "nothing went near"); for (const t of [.6, .8]) { const { plain, plus } = paint(t); assert.ok(!plus && !plain.some(q => String(q[0]).includes("+")), "it is said twice"); }
    for (const n of s.score) assert.ok(plain.some(q => String(q[0]) === String(n) && q[1] === 1 && q[3] < 60), n + " left its place in the plain picture");
    const number = plain.filter(q => String(q[0]) === "23" && q[3] > 100); if (side) { assert.equal(number.length, 0, "a loss is counted before the eyes"); assert.equal(big, ""); assert.equal(last.fall, 0); }
    else { assert.ok(number.length && number.every(q => q[1] === 1 && Math.hypot(q[2] - last.number.x, q[3] - last.number.y) < 12), JSON.stringify(number)); assert.equal(big, "23"); const { x, y } = onGlass(last.view, { x: 90, y: 250 }); assert.ok(Math.hypot(last.number.x - x, last.number.y - y) > 100); assert.equal(paint(.05).big, ""); assert.equal(paint(it.wait + 1.2).big, "", "it lies across the result"); }
    assert.notEqual(paint(0, blade).all, paint(0).all); assert.equal(paint(.3, blade).all, paint(.3).all, "a cut still threatens after the last touch"); for (let t = 0; t < 3; t += .1) paint(t);
  }
});

test("every word has its own place on the sheet, in a wide letter too, and what a water does stands clear of the sign", () => {
  for (const each of [.4, .5, .56]) { // The width of a letter in different phones' type.
    const paper = pencil(), g = paper.getContext(); g.measureText = word => ({ width: word.length * each * 52 }); const cuts = [...sheet(paper)];
    for (const [i, [word, a]] of cuts.entries()) {
      assert.ok(a.x >= 0 && a.x + a.w <= 1 && a.y + a.h <= 1, `"${word}" runs off the sheet at ${each}`);
      for (const [other, b] of cuts.slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y + 1e-9 || b.y + b.h <= a.y + 1e-9, `"${word}" lies on "${other}" at ${each}`);
    }
  }
  assert.ok(rule({})[1] + 16 < PLACE.pool.y - 26 && rule({})[0] - 19 > PLACE.cut.words + 13, "the words lie on the sign or on those about the cut"); for (const line of Object.values(SAYS).flatMap(q => q.split("\n"))) assert.ok(line.length * .56 * 32 < W, `"${line}" is wider than the water`);
  for (const line of Object.values(SAYS).flatMap(q => q.split("\n"))) assert.ok(line.length * .58 * 26 < 320, `"${line}" runs off a narrow phone`); assert.ok(SAYS.loyal.startsWith(VIOLET));
});

test("the name of the game can be written, and a name of 15 letters is still big enough to read", () => {
  assert.match(NAME, /^[a-z]+( [a-z]+)*$/i); assert.ok(NAME.replaceAll(" ", "").length <= 15, "too long a name"); assert.equal(Object.keys(ABC).join(""), "abcdefghijklmnopqrstuvwxyz");
  for (const name of [NAME, "Vex Fjord Waltz", "Big Pack Hymn Quiz", "Mmmmmmmm Wwwwwww"]) {
    const { strokes, k } = write(name, { left: 30, right: 370, top: 116, bottom: 282 }); assert.ok(k > (name[0] === "M" ? 20 : 30), name + " is only " + k); const all = opening(name)(9, null, false);
    for (const { points, dot } of strokes) for (const { x, y } of points ?? [dot]) assert.ok(x > 29 && x < 371 && y > 115 && y < 283, name + " leaves its place");
    assert.equal(all.lines.length, strokes.filter(q => !q.dot).length); assert.equal(opening(name)(9, .4, false), null);
  }
});
