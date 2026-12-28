import assert from "node:assert/strict";
import test from "node:test";
import { aim, paintDiver, pose } from "./divers.mjs";
import { lens } from "./lens.mjs";
import { choreography } from "./motion.mjs";
import { engraving, OPEN, teamColour, triangles } from "./moon.mjs";
import { silkOf } from "./divers.mjs";
import { asleep, call, far, heedless, leads, practice, say, slide, worth } from "./first.mjs";
import { foreground } from "./picture.mjs";
import { altitude } from "./meeting.mjs";
import { K, ocean, start, step, throwPath } from "./rules.mjs";
import { carried, crossing, offer, parting } from "./signals.mjs";
import { shower } from "./shower.mjs";
import { wake } from "./wake.mjs";

const noop = () => {};

test("the split at a racing wrist shows both departure directions even when the pair are falling", () => {
  const s = start(919208997, { level: 6 }), [p] = s.bodies, jade = s.bodies[s.crew[1].id];
  Object.assign(s, { awake: true, tick: 2538, focus: jade.id });
  Object.assign(p, { x: 7.33, y: 2.92, vx: 5.31, vy: -2.93, link: null });
  Object.assign(jade, { x: -7.25, y: 5.37, vx: -.04, vy: .86, link: null });
  const path = throwPath(s, jade);
  assert.ok(path.red.vy > 3 && path.rival.vy < -10);
  const v = lens(s, 400, 720);
  const red = { b: p, hand: { x: 233, y: 423 } }, other = { b: jade, hand: { x: 272, y: 298 } };
  const tips = new Map();
  const g = { tri: noop, disc: noop, line(x, y, u, w, width, colour) {
    tips.set(colour, { x: u, y: w });
  } };
  crossing(g, s, v, red, other, 0);
  assert.ok(tips.get(teamColour(0)).y < other.hand.y - 30);
  assert.ok(tips.get(teamColour(jade.badge)).y > other.hand.y + 30);
  // If a splash cuts off the swing, neither arrow should survive.
  tips.clear();
  p.y -= 2.8; jade.y -= 2.8;
  crossing(g, s, v, red, other, 0);
  assert.equal(tips.has(teamColour(0)) || tips.has(teamColour(jade.badge)), false);
});

test("the red bead measures time to contact, even on a frozen animation clock", () => {
  const s = start(417), [p, b] = s.bodies;
  s.awake = true;
  Object.assign(p, { x: 0, y: 9, vx: 0, vy: 5 });
  Object.assign(b, { x: K.reach + K.step * 59.5 * 4, y: 9, vx: -4, vy: 5 });
  s.crew = [];
  s.bodies.length = 2;
  const red = { b: p, hand: { x: 100, y: 300 } };
  const other = { b, hand: { x: 300, y: 300 } };
  const v = lens(s, 400, 731);
  for (const tick of [0, 15, 30, 49, 59]) {
    while (s.tick < tick) step(s);
    const sparks = [];
    const g = { line: noop, tri: noop, disc(x, y, r, colour) {
      if (colour === 0xff6a47) sparks.push(x);
    } };
    crossing(g, s, v, red, other, 0);
    assert.equal(sparks.length, 1);
    const progress = (sparks[0] - red.hand.x) / (other.hand.x - red.hand.x);
    assert.equal(Math.ceil(K.preview * (1 - progress)), 60 - tick);
  }
  step(s, [["d", 200, 441]]);
  assert.equal(s.grip.id, b.id);
});

test("the handful of stars follows the released pair around the seam, a whip throws a wider fan", () => {
  const p = { x: 7.4, y: 4, vx: -1.2, vy: 8 };
  const b = { x: -7.4, y: 6, vx: 2, vy: 5.4 };
  const soft = shower(p, b, 0, 338), hard = shower(p, b, 1, 338);
  assert.ok(soft.length >= 6 && hard.length > 2 * soft.length);
  const span = stars => Math.max(...stars.map(q => Math.hypot(q.vx - .4, q.vy - 6.7)));
  assert.ok(span(hard) > 1.4 * span(soft));
  for (const stars of [soft, hard]) for (let i = 0; i < stars.length; i += 2) {
    assert.ok(Math.abs(stars[i].vx + stars[i + 1].vx - (p.vx + b.vx)) < 1e-8);
    assert.ok(Math.abs(stars[i].vy + stars[i + 1].vy - (p.vy + b.vy)) < 1e-8);
  }
  const central = shower({ ...p, x: 0 }, { ...b, x: .2 }, 0, 338);
  for (const [i, q] of soft.entries()) {
    assert.ok(Math.abs(q.vx - central[i].vx) < 1e-9);
    assert.ok(Math.abs(q.vy - central[i].vy) < 1e-9);
  }
  assert.notDeepEqual(soft, shower(p, b, 0, 339));
});

test("a tap between pictures sends out tumblers. A cancellation and reduced motion do not", () => {
  function count(letter, calm, ticks) {
    const s = start(478), water = wake();
    step(s, [["d", 200, 480], [letter, 200, 480]]);
    water.tick(s);
    for (let i = 0; i < ticks; i++) { step(s); water.tick(s); }
    let heads = 0;
    const g = { line: noop, disc(x, y, r, c, alpha, sides) { if (sides === 7) heads++; } };
    water.air(g, s, lens(s, 400, 731), 0, 0, 0, calm);
    return heads;
  }
  assert.ok(count("u", false, 32) >= 4);
  assert.equal(count("u", false, 86), 0);
  assert.equal(count("c", false, 32), 0);
  assert.equal(count("u", true, 32), 0);
});

test("a lift marks the exact spot where I let go, even between pictures. A partner letting go does not", () => {
  for (const who of ["you", "them", "cancel"]) {
    const s = start(77), group = choreography();
    group.reset(s);
    const advance = (rows = []) => { step(s, rows); group.tick(s, rows); };
    const tap = [["d", 91, 456]];
    if (who !== "them") tap.push([who === "you" ? "u" : "c", 97, 465]);
    advance(tap);
    while (s.grip && s.tick < 220) advance();
    assert.equal(s.events.find(e => e.kind === "release")?.who, who);
    const mark = group.dancers[0].parted;
    if (who === "cancel") { assert.equal(mark, null); continue; }
    assert.equal(mark.who, who);
    const v = lens(s, 400, 731);
    const points = [];
    const g = { line(x, y) { points.push({ x, y }); }, tri: noop, disc: noop };
    const draw = () => {
      points.length = 0;
      const people = group.dancers.map(m => pose(s, v, m, 0));
      for (const p of people) aim(s, p, people[0]);
      parting(g, s, v, people);
      return points.length;
    };
    assert.ok(draw() > 0);
    for (let i = 0; i < 48; i++) advance();
    if (who === "you") {
      assert.ok(draw() > 0);
      assert.ok(points.every(p => Math.hypot(p.x - 97, p.y - 465) < 46));
    } else assert.equal(draw(), 0);
    for (let i = 0; i < 36; i++) advance();
    assert.equal(draw(), 0);
  }
});

test("both open hands point toward the side that takes the offered partner", () => {
  const s = ocean(11), [p, left, right] = s.bodies, group = choreography();
  s.bodies.length = 3; s.awake = true; s.focus = null;
  Object.assign(p, { x: 0, y: 11, vx: 0, vy: -1 });
  Object.assign(left, { x: -1.74, y: 10.5, vx: 0, vy: 5 });
  Object.assign(right, { x: 1.6, y: 11.7, vx: 0, vy: 6 });
  step(s);
  group.reset(s);
  const v = lens(s, 400, 731), people = group.dancers.map(m => pose(s, v, m, 0));
  const a = people[0];
  aim(s, a, people[s.focus], people[s.other]);
  for (const [wrist, id] of [[a.hand, s.focus], [a.second, s.other]]) {
    const sign = Math.sign(wrist.x - a.p.x);
    assert.equal(sign, Math.sign(people[id].p.x - a.p.x));
    const copy = structuredClone(s);
    step(copy, [["d", 200 + sign * 68, 431]]);
    assert.equal(copy.grip.id, id);
  }
});

test("the red scarf stays red when the moon turns a lone diver into a shadow", () => {
  const s = start(521), [hero, stranger] = s.bodies, group = choreography();
  s.awake = true; s.focus = null;
  for (const p of [hero, stranger]) Object.assign(p, { x: s.moon, y: altitude(s) });
  group.reset(s);
  const v = lens(s, 400, 731);
  function red(b) {
    const d = pose(s, v, group.dancers[b.id], .21);
    aim(s, d, null);
    assert.ok(d.dark);
    const colours = [];
    const g = { line: noop, disc: noop, tri: noop, quad(...args) { colours.push(args[8]); } };
    paintDiver(g, d, .21, false);
    return colours.some(c => (c >> 16) > 195 && (c >> 8 & 255) < 90);
  }
  assert.equal(red(hero), true);
  assert.equal(red(stranger), false);
});

test("only the player has the light forked ribbon, even when everyone wears the same shadow", () => {
  const s = start(8), group = choreography();
  s.awake = true; s.focus = null;
  for (const b of s.bodies) Object.assign(b, { x: s.moon, y: altitude(s) });
  group.reset(s);
  const v = lens(s, 400, 720);
  for (const m of group.dancers) {
    const d = pose(s, v, m, .2);
    aim(s, d, null);
    const strokes = [];
    paintDiver({
      tri: noop, disc: noop, quad: noop,
      line(x, y, u, v, width, colour, alpha, end) {
        if (colour === 0xfff7de && end === 0) strokes.push({ u, v });
      },
    }, d, .2, false);
    if (d.hero) {
      assert.equal(strokes.length, 2);
      assert.ok(Math.hypot(strokes[0].u - strokes[1].u, strokes[0].v - strokes[1].v) > .11 * d.k);
    } else assert.equal(strokes.length, 0);
  }
});

test("an open wrist crossing the red coat keeps its ring without washing out the coat", () => {
  const s = start(11), [p, b] = s.bodies, group = choreography();
  s.awake = true; s.focus = b.id;
  const v = lens(s, 400, 731);
  function paint(dx) {
    Object.assign(b, { x: p.x + dx, y: p.y + .24, vy: 6 });
    group.reset(s);
    const pair = group.dancers.slice(0, 2).map(m => pose(s, v, m, 0));
    aim(s, pair[0], pair[1]); aim(s, pair[1], pair[0]);
    const layers = [];
    let glow;
    foreground({
      tri: noop, line: noop,
      quad(...points) { if (points[8] === pair[0].c.silk) layers.push("red"); },
      disc(x, y, r, c, alpha) {
        if (r < 30) return;
        glow = alpha;
        layers.push("ring");
      },
    }, s, v, pair, 0);
    assert.ok(layers.includes("red"));
    assert.equal(layers.at(-1), "ring");
    return glow;
  }
  assert.ok(paint(.14) < .4);
  assert.ok(paint(2.4) > .7);
});

test("two crossing wrists keep separate lights on the two playable halves of the screen", () => {
  const s = ocean(73), [p, left, right] = s.bodies;
  s.awake = true; s.bodies.length = 3;
  Object.assign(p, { x: 7.43, y: 7, vy: 3 });
  Object.assign(left, { x: 7.1, y: 8, vy: 1 });
  Object.assign(right, { x: -7.43, y: 8, vy: 1 });
  step(s);
  assert.ok(s.focus && s.other);
  for (const w of [400, 979]) {
    const v = lens(s, w, 682);
    for (const [b, sign] of [[left, -1], [right, 1]]) {
      const hand = { x: w / 2 - sign * 7, y: 203 };
      const light = offer(s, v, { b, hand });
      assert.ok(sign * (light.x - w / 2) >= 26);
      const copy = structuredClone(s);
      step(copy, [["d", light.x - w / 2 + 200, light.y]]);
      assert.equal(copy.grip.id, b.id);
      assert.equal(offer(copy, v, { b, hand }), hand);
    }
    const low = offer(s, v, { b: right, hand: { x: w + 18, y: v.h + 8 } });
    assert.ok(low.x < w - 24 && low.y < v.h - 78);
  }
});

test("a lone rival puts the lit wrist on the side that can catch it", () => {
  for (const sign of [-1, 1]) {
    const s = start(918), [r] = s.crew, gold = s.bodies[r.id], p = s.bodies[0];
    for (const b of s.bodies) { b.link = null; b.wait = 400; }
    r.grip = null; r.ready = 300;
    s.awake = true; s.focus = gold.id;
    Object.assign(gold, { x: p.x + sign * 1.4, y: p.y + 1, wait: 0 });
    const v = lens(s, 400, 686), hand = { x: 200 - sign * 26, y: 244 };
    const point = offer(s, v, { b: gold, hand });
    assert.ok(sign * (point.x - 200) >= 26);
    step(s, [["d", point.x, point.y]]);
    assert.equal(s.grip?.id, gold.id);
  }
});

test("both lights and both arms stay in view while a pressed thumb can change its choice", () => {
  const s = start(73), [p, left, right] = s.bodies, group = choreography();
  s.awake = true; s.focus = left.id; s.other = right.id;
  s.finger = { sx: 140, x: 140, sy: 390, y: 390, spent: false };
  s.contest = { by: s.crew[0].id, id: right.id, since: 0, at: 90, left: false };
  Object.assign(p, { x: 0, y: 8, vy: 4 });
  Object.assign(left, { x: -3, y: 8, vx: 1.5, vy: 4 });
  Object.assign(right, { x: 4, y: 8, vx: -3.5, vy: 4 });
  group.reset(s);
  const v = lens(s, 400, 721);
  const people = group.dancers.slice(0, 3).map(m => pose(s, v, m, 0));
  const [me, a, b] = people;
  aim(s, me, a, b); aim(s, a, me); aim(s, b, me);
  assert.ok(me.second.x > me.p.x && me.hand.x < me.p.x);
  const lights = [];
  foreground({
    tri: noop, quad: noop, line: noop,
    disc(x, y, radius) { if (radius >= 30) lights.push(x); },
  }, s, v, people, 0);
  assert.equal(lights.length, 2);
  assert.ok(Math.min(...lights) <= 172 && Math.max(...lights) >= 228);
  right.x = -.21;
  const past = offer(s, v, { b: right, hand: { x: 170, y: 405 } });
  assert.equal(past.x, 228);
});

test("the moon keeps two places for the whole race, and each is filled only while its body is in", () => {
  const s = start(277, { level: 1 }), [p, b] = s.bodies, group = choreography(); group.reset(s);
  const colours = () => { const inside = [new Map(), new Map()], v = lens(s, 400, 731), g = { line: noop, disc: noop, tri(ax, ay, bx, by, cx, cy, c) { const side = inside[+(ax + bx + cx > 3 * v.moon.x)]; side.set(c, (side.get(c) ?? 0) + Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax))); for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) assert.ok(Math.hypot(x - v.moon.x, y - v.moon.y) < v.moon.r, "a dancer sticks out of the moon"); } };
    assert.equal(engraving(g, s, v, group.dancers[0], 1.83), 1); return inside.map(m => [...m].sort((a, b) => b[1] - a[1])[0][0]); };
  const suit = 0xff5935, partner = silkOf(b), put = (q, y) => Object.assign(q, { x: s.moon, y, vx: 0, vy: 0 });
  assert.deepEqual(colours(), [OPEN, OPEN]); s.awake = true; s.tick = 900; assert.deepEqual(colours(), [OPEN, OPEN], "also long after the start");
  put(p, altitude(s)); let now = colours(); assert.equal(now[0], suit); assert.notEqual(now[1], partner, "alone, the other stays empty");
  put(b, altitude(s)); assert.notEqual(colours()[1], partner, "a stranger fills nothing"); s.grip = { id: 1 }; assert.deepEqual(colours(), [suit, partner]); put(p, 6); assert.deepEqual(colours(), [OPEN, partner]);
});

test("sliding back is told once where it ends, by as much as the metres at the moon grew, and a short slide is not", () => {
  const s = start(277, { level: 1 }), [p] = s.bodies, slid = slide(), at = (y, ...events) => { Object.assign(p, { x: s.moon, y }); s.events = events; return [slid(s), far(s)]; };
  const [, top] = at(9); assert.equal(at(6)[0], 0, "it is told while it still goes on"); const [lost, low] = at(1, { kind: "splash", id: 0 }); assert.equal(lost, low - top); assert.ok(lost >= 5);
  assert.equal(at(1, { kind: "catch", id: 2 })[0], 0, "told twice"); at(3); assert.equal(at(1, { kind: "splash", id: 0 })[0], 0, "a short one"); at(9); assert.equal(at(1, { kind: "splash", id: 3 })[0], 0, "somebody else fell"); assert.ok(at(1, { kind: "release", who: "them" })[0] >= 5);
});

test("over many races nobody is scolded for a throw that the page has just ordered, and its metres are told", () => {
  let scolded = 0, saved = 0;
  for (let i = 0; i < 80; i++) {
    let r = i * 31 + 7; const rnd = () => (r = r * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff, s = start(100005 + i * 7919, { level: 1 + i % 18 }), left = heedless(); let stage = 0, t = 0, wait, far, long, thrown = -999;
    while (!s.over && s.tick < 9000) {
      const rows = []; t++;
      if (!stage && !s.grip && s.focus != null) { rows.push(["d", 200, 400]); stage = 1; t = 0; wait = 6 + rnd() * 120; far = 50 + rnd() * 110; long = 12 + rnd() * 30; }
      else if (stage === 1) { if (s.grip) { stage = 2; t = 0; } else if (t > 150) { rows.push(["u", 200, 400]); stage = 0; } }
      else if (stage && !s.grip) { rows.push(["u", 200, 400]); stage = 0; }
      else if (stage && t > wait) { const u = Math.min(1, (t - wait) / long); rows.push(["m", 200, 400 + far * u]); if (u === 1) { rows.push(["u", 200, 400 + far]); stage = 0; } }
      if (say(s) === "Pull down, let go!") thrown = s.tick; const ordered = s.tick - thrown < 50; step(s, rows); const e = s.events.find(e => e.kind === "release" && e.who === "you"), no = left(s);
      if (no) { scolded++; assert.ok(e && !ordered, "scolded for what it ordered, seed " + s.seed); } else if (e && ordered && leads(s, e.id) && worth(s, s.bodies[0], e) > 0) saved++;
    }
  }
  assert.ok(scolded >= 3 && saved >= 3, scolded + " scolded, " + saved + " told their metres");
});

test("a figure is cut into triangles that cover it once, whichever way round it is drawn", () => {
  const comb = [[0, 0], [6, 0], [6, 4], [5, 4], [5, 1], [4, 1], [4, 4], [3, 4], [3, 1], [1, 1], [1, 4], [0, 4]], area = 6 + 3 + 3 + 3;
  for (const points of [comb, comb.slice().reverse()]) { const cut = triangles(points).flat(2), all = []; for (let i = 0; i < cut.length; i += 3) { const [a, b, c] = cut.slice(i, i + 3).map(q => typeof q === "number" ? points[q] : q); all.push(Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2); } assert.equal(all.length, comb.length - 2); assert.ok(Math.abs(all.reduce((a, b) => a + b) - area) < 1e-9); }
});

test("alone in the moon, the hand that is ringed is the one that the race then brings", () => {
  let found = 0;
  for (let seed = 1; seed < 60 * 7919 && found < 12; seed += 7919) {
    const s = start(seed, { level: 1 }), group = choreography(); s.awake = true; s.bodies[1].wait = 9999; Object.assign(s.bodies[0], { x: s.moon, y: altitude(s) - 1, vx: 0, vy: 9 }); group.reset(s); let told = null;
    for (let i = 0; i < 300 && s.focus == null | i < 2; i++) { step(s); group.tick(s); const { next } = group.dancers[0]; if (next != null) told = next; if (told != null && s.focus != null) break; }
    if (told != null && s.focus != null) { found++; assert.equal(told, s.focus, "seed " + seed); }
  }
  assert.ok(found >= 8, "found " + found);
});

test("holding on that leads to the moon lights the way there, and a hand that leads elsewhere does not", () => {
  const s = practice(1, 1), lines = q => { let n = 0, last = null; const v = lens(q, 400, 731), g = { line(a, b, x, y) { n++; last = [x, y]; }, disc: noop, tri: noop }; carried(g, q, v, q.bodies[1], 0); return { n, near: Math.hypot(last[0] - v.moon.x, last[1] - v.moon.y) / v.moon.r }; };
  asleep(s); step(s, [["d", 200, 400]]); assert.ok(leads(s)); for (let i = 0; i < 90; i++) { asleep(s); step(s, []); assert.ok(leads(s)); assert.ok(lines(s).near < .8, "it ends inside, not at " + lines(s).near); }
  const q = practice(1); asleep(q); step(q, [["d", 200, 400]]); assert.ok(q.grip && !leads(q));
});

test("the way that asks to hold on ends in the moon, in whole races and not past it in the sea", () => {
  let all = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const s = start(seed, { level: 1 + seed % 6 }); let from = 0;
    while (!s.over && s.tick < 2400) {
      const t = s.tick - from, led = s.grip && leads(s), lift = s.finger && !s.grip && s.finger.spent || s.grip && !led && t > 95;
      if (led && s.tick % 4 === 0) {
        const v = lens(s, 360, 640), way = []; carried({ line: (x, y, u, w) => way.push([u, w]), disc: noop, tri: noop }, s, v, s.bodies[s.grip.id], 0);
        if (way.length) { all++; const [x, y] = way.at(-1); assert.ok(Math.hypot(x - v.moon.x, y - v.moon.y) < 1.05 * v.moon.r, "seed " + seed + ", tick " + s.tick); }
      }
      step(s, !s.finger ? t > 12 ? [["d", 200, 400]] : [] : lift ? [["u", 200, 530]] : s.grip && !led && t > 36 && t <= 66 ? [["m", 200, 400 + 130 * (t - 36) / 30]] : []);
      if (lift || s.events.some(e => e.kind === "catch")) from = s.tick;
    }
  }
  assert.ok(all > 100, all + " pictures");
});

test("the word for the empty place stays off the hand that is coming, and does not move once that is known", () => {
  const s = start(1, { level: 1 }), moon = altitude(s); let next = null; const above = call(s, () => next), below = call(s, () => next); assert.ok(above.y > moon);
  next = 3; s.bodies[3].y = 30; assert.ok(above.y < moon - K.radius); s.bodies[3].y = 3; assert.ok(above.y < moon - K.radius); assert.ok(below.y > moon + K.radius);
});
