import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { seen } from "./glass.mjs";
import { lens, onGlass, onPicture, onWater } from "./lens.mjs";
import { shadow, start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";

// Point from the fish to the gold, run to the gold on the glass, or pull
// back from it like a slingshot: all three players are right.
const lift = { down: false, x: 0, y: 0 }, HEIGHT = 700;
const turn = by => Math.atan2(Math.sin(by), Math.cos(by));
const degrees = d => d * Math.PI / 180, inDegrees = r => r * 180 / Math.PI;
const leaps = s => s.events.filter(e => e.kind === "leap" && !e.who).length;

// Where a screen of this shape draws a place, in the picture all of them share.
function drawn(fish, at, aspect = .557) {
  const camera = new PerspectiveCamera(50, 1, .1, 500);
  lens(camera, "", fish.x, fish.y, aspect, HEIGHT);
  camera.updateMatrixWorld();
  const p = new Vector3(at.x, -at.y, 0).project(camera);
  return onPicture((1 + p.x) / 2 * aspect * HEIGHT, (1 - p.y) / 2 * HEIGHT, aspect * HEIGHT, HEIGHT);
}

// He sits on the shore after his second leap, with nobody else about and
// one school ASIDE degrees off straight across the water. Or with one on
// each side of him, so many degrees along the shore.
function landed(a = 0, { level = 1, league, aside = 0, sides } = {}) {
  const s = start(51, { level, league }), f = s.players[0];
  delete s.mind; delete s.minds;
  s.players.length = 1;
  s.tick = 300;
  const across = a + Math.PI - 2 * degrees(aside);
  const places = sides ? [a + degrees(sides[0]), a - degrees(sides[1])] : [across, across + .5];
  s.grounds = places.map((at, i) => ({ n: 2 + i, a: turn(at), phase: 1, rate: .6, drift: 0 }));
  Object.assign(f, { launches: 2, since: s.tick, a, lean: 0, coast: 0, x: 39 * Math.sin(a), y: 39 * Math.cos(a) });
  return s;
}
const gold = (s, i = 0) => { const f = s.players[0], g = schools(s)[i]; return Math.atan2(g.y - f.y, g.x - f.x); };
// How far he flew off the way ANGLE, in degrees.
const off = (f, angle) => inDegrees(turn(Math.atan2(f.vy, f.vx) - angle));
const on = (from, angle, far) => ({ down: true, x: from.x + far * Math.cos(angle), y: from.y + far * Math.sin(angle) });

// Down at FROM, a stroke of a tenth of a second, held and lifted.
function stroke(s, from, angle, { far = 100, held = 24 } = {}) {
  const f = s.players[0], ways = [];
  const note = () => { const w = f.hand?.way; ways.push(w?.back ? "back" : w?.eye ? "eye" : "points"); };
  step(s, { down: true, ...from });
  for (let i = 1; i <= 12; i++) { step(s, on(from, angle, far * i / 12)); note(); }
  for (let i = 0; i < held; i++) { step(s); note(); }
  assert.ok(f.wet, "still on the shore");
  const aim = shadow(s), line = aim.dots[0], at = { x: f.x, y: f.y };
  step(s, lift);
  while (f.wet) step(s);
  return { f, way: ways.at(-1), ways, line: Math.atan2(line.y - at.y, line.x - at.x), flown: Math.atan2(f.vy, f.vx) };
}
const every = (levels, places, asides, run) => {
  for (const level of levels) for (const a of places) for (const aside of asides) run({ level, a, aside, name: `race ${level}, fish at ${a}, gold ${aside} aside` });
};
// Everywhere a thumb goes down on a phone.
const THUMBS = [];
for (const x of [60, 200, 340]) for (const y of [260, 400, 540, 650]) THUMBS.push({ x, y });

test("the rules know where the phone draws the sea", () => {
  for (const fish of [{ x: 0, y: 39 }, { x: 30, y: 25 }, { x: -38, y: 5 }, { x: 20, y: -30 }]) for (const at of [{ x: 0, y: -37 }, { x: -30, y: -20 }, { x: 36, y: 6 }]) for (const from of THUMBS) {
    // The same way as a finger goes there over a real screen.
    for (const [w, h] of [[390, 844], [390, 700], [430, 690], [320, 560], [1200, 760]]) {
      const camera = new PerspectiveCamera(50, 1, .1, 500);
      lens(camera, "", fish.x, fish.y, w / h, h);
      camera.updateMatrixWorld();
      const p = new Vector3(at.x, -at.y, 0).project(camera), to = { x: (1 + p.x) * w / 2, y: (1 - p.y) * h / 2 };
      const down = { x: from.x / 400 * w, y: from.y / 718 * h }, place = onPicture(down.x, down.y, w, h);
      const real = onWater(to.x - down.x, to.y - down.y, w / h), ours = seen(fish, at, place.x, place.y);
      if (Math.hypot(ours.x, ours.y) < 80) continue;
      const wrong = Math.abs(inDegrees(turn(Math.atan2(ours.y, ours.x) - Math.atan2(real.y, real.x))));
      // Exactly on a usual phone. A short screen draws the sea smaller.
      assert.ok(wrong < (h / w > 1.7 && w > 380 ? .5 : 8), `${wrong} degrees off on a screen of ${w} by ${h}`);
    }
  }
});

test("a slingshot sends the fish to the gold it is pulled back from", () => {
  every([1, 2, 3, 4], [0, 1.3, -2.4], [0, 35, -35], ({ level, a, aside, name }) => {
    for (const error of [0, 20, -20]) {
      const s = landed(a, { level, aside }), f = s.players[0], to = gold(s);
      const { way } = stroke(s, drawn(f, f), to + Math.PI + degrees(error));
      assert.equal(way, "back", name);
      assert.ok(Math.abs(off(f, to) - error) < 6, `${name}: ${off(f, to)} off, not ${error}`);
    }
  });
});

test("a thumb that runs to the gold on the glass sends him there, wherever it went down", () => {
  every([1, 2, 3, 4], [0, 1.3, 2.6, -2.4, -1.5], [0, 40, -40], ({ level, a, aside, name }) => {
    for (const thumb of THUMBS) {
      const s = landed(a, { level, aside }), f = s.players[0], p = drawn(f, schools(s)[0]), goals = schools(s).map((_, i) => gold(s, i));
      const run = onWater(p.x - thumb.x, p.y - thumb.y, 400 / 718), far = Math.hypot(run.x, run.y);
      if (far < 80) continue;
      const { way } = stroke(s, thumb, Math.atan2(run.y, run.x), { far: Math.min(far, 140) });
      assert.notEqual(way, "back", `${name}, thumb at ${thumb.x}, ${thumb.y}`);
      // To that school, or to the other one that he points at as well. While
      // nothing is known of him, a finger points if it does so within 20.
      const wrong = Math.min(...goals.map(to => Math.abs(off(f, to))));
      assert.ok(wrong < 21, `${name}, thumb at ${thumb.x}, ${thumb.y}: ${wrong} off`);
    }
  });
});

test("a finger that points, well or badly, is never a slingshot and never sent farther from the gold", () => {
  every([1, 3], [0, 1.3, 2.6, -2.4, -1.5], [0, 25, -25], ({ level, a, aside, name }) => {
    for (const thumb of THUMBS) for (const error of [0, 15, -15, 30, -30, 45, -45]) {
      const s = landed(a, { level, aside }), f = s.players[0], goals = schools(s).map((_, i) => gold(s, i));
      const { way } = stroke(s, thumb, goals[0] + degrees(error));
      assert.notEqual(way, "back", name);
      const wrong = Math.min(...goals.map(to => Math.abs(off(f, to))));
      assert.ok(wrong < Math.abs(error) + 6, `${name}, thumb at ${thumb.x}, ${thumb.y}, ${error} wrong: ${wrong} off`);
    }
  });
});

test("with gold on both sides, a finger that points at one does not pull back from the other", () => {
  for (const sides of [[20, 35], [35, 20], [35, 50], [50, 50], [70, 20]]) every([1, 3], [0, 1.3, -2.4], [0], ({ level, a }) => {
    for (const thumb of THUMBS) for (const error of [0, 15, -15]) for (const from of [error, 25, -25]) {
      const s = landed(a, { level, sides }), f = s.players[0], name = `race ${level}, gold at ${sides}, ${error} wrong`;
      // Some start another way and curve towards it.
      step(s, { down: true, ...thumb });
      for (let i = 1; i <= 16; i++) step(s, on(thumb, gold(s) + degrees(error + (from - error) * (1 - i / 16)), 100 * i / 16));
      for (let i = 0; i < 12; i++) step(s);
      assert.ok(f.wet && !f.hand.way.back, `${name}, from ${from}`);
    }
  });
});

test("the line shows where a lift sends him, with every finger", () => {
  every([1, 2, 3], [.3, 2], [0, 30], ({ level, a, aside, name }) => {
    const read = new Set();
    for (const thumb of [THUMBS[1], THUMBS[6], THUMBS[11]]) for (let i = 0; i < 24; i++) {
      const { way, line, flown } = stroke(landed(a, { level, aside }), thumb, degrees(15 * i));
      read.add(way);
      assert.ok(Math.abs(turn(line - flown)) < .12, `${name}, finger at ${15 * i}: the line is ${turn(line - flown)} off`);
    }
    assert.equal(read.size, 3, "all three ways were tried");
  });
});

test("before a stroke is clear the line turns nowhere, and a slingshot never starts the wrong way", () => {
  const ahead = s => { const f = s.players[0], [dot] = shadow(s).dots; return Math.atan2(dot.y - f.y, dot.x - f.x); };
  every([1, 2, 3], [0, 1.3, -2.4], [0, 35, -35], ({ level, a, aside, name }) => {
    for (const error of [0, 25, -25]) {
      const pulled = landed(a, { level, aside }), rests = landed(a, { level, aside }), f = pulled.players[0];
      const from = { x: 200, y: 430 }, back = gold(pulled) + Math.PI + degrees(error);
      let unclear = 0;
      step(pulled, { down: true, ...from }); step(rests, { down: true, ...from });
      for (let i = 1; i <= 24; i++) {
        step(pulled, on(from, back, i)); step(rests);
        if (f.hand.way) { assert.ok(f.hand.way.back, `${name}: ${i} points along`); continue; }
        unclear++;
        assert.ok(Math.abs(inDegrees(turn(ahead(pulled) - ahead(rests)))) < 3, `${name}: ${i} points along`);
      }
      assert.ok(unclear > 5 && unclear < 15);
    }
  });
});

test("while the finger is still, the reading stays, however far the fish slides", () => {
  every([1, 3], [-.8, 2], [0, 40], ({ level, a, aside, name }) => {
    for (const thumb of [THUMBS[1], THUMBS[6], THUMBS[11]]) for (let i = 0; i < 24; i++) for (const coast of [0, 35, -35]) {
      const s = landed(a, { level, aside });
      s.players[0].coast = coast;
      const held = stroke(s, thumb, degrees(15 * i), { held: 30 }).ways.slice(12);
      assert.equal(new Set(held).size, 1, `${name}, finger at ${15 * i}`);
    }
  });
});

test("a finger that wavers between two readings hardly ever flickers", () => {
  // Faster than any thumb, a little and then widely, all round the clock.
  for (const [wave, share] of [[4, 0], [6, .04]]) for (const sides of [undefined, [20, 20], [20, 35], [50, 50]]) {
    let strokes = 0, flickers = 0;
    every([1, 3], [-.8, 2], sides ? [0] : [0, 40], ({ level, a, aside }) => {
      for (const thumb of [THUMBS[1], THUMBS[6], THUMBS[11]]) for (let middle = 0; middle < 360; middle += 3) {
        const s = landed(a, { level, aside, sides }), f = s.players[0];
        let changes = 0, before = null;
        step(s, { down: true, ...thumb });
        for (let i = 0; i < 40 && f.wet && f.hand; i++) {
          step(s, on(thumb, degrees(middle + wave * Math.sin(i * 1.1)), 100));
          const w = f.hand?.way, now = w?.back ? 1 : w?.eye ? 2 : 0;
          if (before !== null && now !== before) changes++;
          before = now;
        }
        strokes++;
        if (changes > 1) flickers++;
      }
    });
    assert.ok(flickers <= share * strokes, `${flickers} of ${strokes} with ${wave} degrees either way, gold ${sides ?? "across"}`);
  }
});

test("a stroke that ends in the air counts, with either way of aiming", () => {
  for (const level of [1, 2, 3, 4]) for (const wait of [4, 30]) {
    const fly = sling => {
      const s = landed(0, { level }), f = s.players[0];
      stroke(s, drawn(f, f), gold(s) + (sling ? Math.PI : 0));
      for (let i = 0; i < wait; i++) step(s);
      // Back to the older school, which nobody has eaten yet.
      const to = gold(s) + (sling ? Math.PI : 0), from = drawn(f, f);
      step(s, { down: true, ...from });
      for (let i = 1; i <= 8; i++) step(s, on(from, to, 100 * i / 8));
      assert.equal(!!f.hand.way?.back, sling);
      step(s, lift);
      assert.ok(!f.wet && f.launches === 3, "all of it in the air");
      let landing = null;
      while (f.launches === 3 && !(s.tick > landing?.tick + 12)) {
        step(s);
        if (s.events.some(e => e.kind === "land")) landing = { a: f.a, tick: s.tick };
      }
      assert.equal(f.launches, 4, `race ${level}, ${wait} ticks after the leap`);
      return { a: landing.a, way: Math.atan2(f.vy, f.vx) };
    };
    const pulled = fly(true), dragged = fly(false);
    assert.ok(Math.abs(turn(pulled.a - dragged.a)) < .02, `race ${level}, ${wait}: he lands somewhere else`);
    assert.ok(Math.abs(turn(pulled.way - dragged.way)) < .05, `race ${level}, ${wait}: flew ${pulled.way}, not ${dragged.way}`);
  }
});

test("a thumb that rolls off the glass does not turn the slingshot round", () => {
  for (const sling of [true, false]) {
    const s = landed(0), f = s.players[0], to = gold(s), from = drawn(f, f), way = to + (sling ? Math.PI : 0);
    step(s, { down: true, ...from });
    for (let i = 1; i <= 20; i++) step(s, on(from, way, 100 * Math.min(1, i / 12)));
    step(s, on(from, way + 2, 100)); step(s, on(from, way + 2, 100));
    step(s, lift);
    assert.equal(leaps(s), 1);
    assert.ok(Math.abs(off(f, to)) < 6, `${off(f, to)} off`);
  }
});

test("a finger that goes down on the gold can pull back from it", () => {
  for (const by of [0, 10, 20]) {
    const s = landed(0), f = s.players[0], to = gold(s), at = drawn(f, schools(s)[0]);
    // A little too far, so that he runs over the gold first.
    const { way } = stroke(s, { x: at.x, y: at.y - by }, to + Math.PI);
    assert.equal(way, "back", `${by} beyond it`);
    assert.ok(Math.abs(off(f, to)) < 6);
  }
});

test("older races only point", () => {
  for (const [level, league] of [[1, 3], [1, 7], [2, 4], [2, 8], [3, 6], [3, 9], [4, 9]]) for (const angle of [40, 140, -40, -140]) {
    const s = landed(0, { level, league }), f = s.players[0];
    // Straight across is up. The side of the finger is the side he goes.
    stroke(s, drawn(f, f), degrees(angle - 90));
    assert.equal(f.hand?.way, undefined);
    assert.equal(Math.sign(f.vx), Math.sign(angle));
  }
});

test("a recording shows the finger where it was, on every shape of glass", () => {
  for (const [w, h] of [[390, 844], [300, 560], [1280, 720]]) for (const [x, y] of [[20, 60], [w / 2, h / 2], [w - 30, h - 80]]) {
    const p = onPicture(x, y, w, h), q = onGlass(p.x, p.y, w, h); assert.ok(Math.hypot(q.x - x, q.y - y) < 1e-6, `${[w, h, x, y]} came back at ${[q.x, q.y]}`);
  }
});
