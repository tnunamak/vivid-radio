import test from "node:test";
import assert from "node:assert/strict";
import { STEP } from "../../kit/run.mjs";
import { flow, ring, rise } from "./water.mjs";
import { start, step, REACH } from "./rules.mjs";

const near = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, a + " should equal " + b);

test("water alone trades the lead twice and the smaller ring emerges faster", () => {
  const a = ring(0, 0), b = ring(0, 1), rings = [a, b];
  flow(rings);
  assert.ok(a.dr < 0 && b.dr > 0);
  near(a.dh, b.dh, .03);
  const seen = [];
  let front = b;
  for (let tick = 2; tick < 520; tick++) {
    flow(rings);
    const leader = a.h > b.h ? a : b;
    if (leader === front) continue;
    assert.ok(leader.r < .72 && front.r > 1.19);
    assert.ok(leader.dh > front.dh * 2.5);
    near(a.x, b.x);
    seen.push(leader === a ? "silver" : "red");
    front = leader;
  }
  assert.deepEqual(seen.slice(0, 2), ["silver", "red"]);
});

test("a bank tips a free ring and gives up height, lifting lets it coast", () => {
  const solo = ring(1, 0), tank = [solo];
  for (let i = 0; i < 120; i++) flow(tank);
  near(solo.h, rise(1));
  solo.bank = 1;
  for (let i = 0; i < 120; i++) flow(tank);
  assert.ok(solo.x > 1.6 && solo.dh < rise(1) * .85);
  solo.bank = 0;
  const before = solo.x;
  for (let i = 0; i < 30; i++) flow(tank);
  assert.ok(solo.x > before && solo.a > 0 && solo.a < .07);
  near(solo.r, 1);
});

function race(offset, height, leave, chase = false, wait = false) {
  const s = start(1, { offset, height, gap: 1.28, pair: true });
  const crossings = [];
  const seen = [];
  let bank = 0, direction = 0, target = 0, pull = 0, flare = 0;
  while (!s.over && s.tick < 2000) {
    const [a, b] = s.rings, t = s.tick;
    seen.push({ x: b.x - a.x, dx: a.dx, side: b.dx, behind: b.h > a.h, left: height - a.h });
    // Same view of the water a quarter second late, same 133 ms sweep.
    if (t >= 240 && t % 12 === 0) bank = -seen[t - 30].x;
    if (t >= 30 && t % 6 === 0) {
      const v = seen[t - 30];
      if (leave) target = t > 144 && t < 294 ? -Math.sign(offset || 1) : 0;
      else if (!chase && t > 432) {
        target = (v.x + .19 * v.side) * 1.49 - .12 * v.dx;
        flare = +(wait && v.behind && v.left < 6.7 && v.left > 3.7);
      }
    }
    const dx = Math.max(-1, Math.min(1, target)) - direction, dy = flare - pull;
    const rate = .0625 / Math.max(.0625, Math.hypot(dx, dy));
    direction += dx * rate; pull += dy * rate;
    step(s, { down: true, x: 200 + REACH * direction, y: 450 + pull * REACH }, chase ? { bank } : undefined);
    for (const e of s.events) if (e.kind === "through") crossings.push(e.who);
  }
  assert.ok(s.over);
  return { ...s, crossings };
}

test("moving the ceiling one exchange changes which decision wins, even off axis", () => {
  for (const chase of [true, false]) for (const offset of [0, .27, -.32]) {
    const stayed = race(offset, 10, false, chase), left = race(offset, 10, true, chase);
    assert.deepEqual(stayed.crossings, [0, 1]);
    assert.deepEqual(left.crossings, [0]);
    assert.equal(stayed.winner, 1);
    assert.equal(left.winner, 0);
    const give = race(offset, 16, false, chase, true), refuse = race(offset, 16, true, chase);
    assert.deepEqual(give.crossings, [0, 1, 0]);
    assert.equal(give.winner, 0);
    assert.equal(refuse.winner, 1);
  }
});

test("delaying the return beats chasing every hole, even from opposite edges of the wake", () => {
  for (const offset of [0, .27, -.32, .55, -.58]) {
    const wait = race(offset, 16, false, false, true), hurry = race(offset, 16, false);
    assert.equal(wait.winner, 0);
    assert.deepEqual(wait.crossings, [0, 1, 0]);
    assert.equal(hurry.winner, 1);
    assert.deepEqual(hurry.crossings, [0, 1, 0, 1]);
  }
});

test("the lip flares under a pull and folds back on lift, even if the phone takes the finger", () => {
  for (const cancel of [true, false]) {
    const s = start(8, { pair: true, gap: 10 });
    const a = s.rings[0];
    step(s, { down: true, x: 12, y: 50 });
    for (let i = 1; i <= 40; i++) step(s, { down: true, x: 12 + 3 * i, y: 50 + 2 * i });
    assert.ok(a.r > 1.16 && a.a > .5 && a.dh < rise(1));
    assert.equal(a.bank, 1);
    step(s, { down: true, x: 92, y: 130 });
    near(a.bank, .5);
    step(s, { cancel, down: false, x: 143, y: 159 });
    assert.equal(s.hand, null);
    assert.equal(a.bank, 0);
    assert.equal(a.pull, 0);
    for (let j = 0; j < 37; j++) step(s);
    assert.ok(a.r < 1 && a.dh > rise(1));
  }
});

function carry(offset, when) {
  const s = start(8, { pair: true, offset, gap: 1.28 });
  const seen = [], times = [];
  let x = 0, y = 0;
  while (s.tick < 860) {
    const t = s.tick, [a, b] = s.rings;
    seen.push(b.x - a.x);
    const side = seen[Math.max(0, t - 30)];
    const dx = Math.max(-1, Math.min(1, 1.55 * side)) - x;
    const dy = -(t >= when && t < when + 145) - y;
    const rate = .055 / Math.max(.055, Math.hypot(dx, dy));
    x += dx * rate; y += dy * rate;
    step(s, { down: true, x: 200 + REACH * x, y: 450 + REACH * y }, { bank: -side });
    if (s.events[0]?.kind === "through") times.push(s.tick);
  }
  return times;
}

test("curling early gives red a quicker return, curling as we pass carries the lead", () => {
  for (const x of [-.32, 0, .27, .44]) {
    const coast = carry(x, Infinity), early = carry(x, 42), just = carry(x, 189), late = carry(x, 222);
    assert.equal(coast[0], just[0]);
    assert.ok(early[1] < coast[1] - 110);
    // A well-timed curl may carry us clear of the wake entirely.
    assert.ok((just[1] ?? 860) > coast[1] + 260);
    assert.ok(late[1] > coast[1] + 90);
  }
});

test("a curl in closing water is worth a metre in a second, a pump in still water has no kick", () => {
  function stroke(seed, startAt, pull, alone = false) {
    const s = start(seed), [body, other] = s.rings;
    if (alone) other.x = 20;
    let kick = 0, h;
    for (let t = 0; t < startAt + 120; t++) {
      if (t === startAt) h = body.h;
      const up = pull * Math.max(0, Math.min(1, (t - startAt) / 19));
      step(s, { down: true, x: 200, y: 440 - up * REACH }, alone ? { bank: 0 } : undefined);
      kick = Math.max(kick, body.kick);
    }
    return { kick, climbed: body.h - h };
  }
  let gain = 0, late = 0;
  for (const seed of [14, 147, 489, 1303, 8345, 9204, 77814, 913879]) {
    const onTime = stroke(seed, 186, 1);
    assert.ok(onTime.kick > 3);
    gain += onTime.climbed - stroke(seed, 186, 0).climbed;
    late += stroke(seed, 292, 1).climbed - stroke(seed, 292, 0).climbed;
    assert.equal(stroke(seed, 10, 1, true).kick, 0);
  }
  assert.ok(gain > 8 && late < 3, JSON.stringify({ gain, late }));
});

test("a glance is not a pass through a hole", () => {
  const s = start(5);
  s.rings = [ring(-1.4, 0, .6), ring(1.4, .001)];
  step(s);
  assert.equal(s.events[0].kind, "beside");
  assert.equal(s.passes, 0);
});

test("a crossing in the last step cannot steal a race that ended earlier in that step", () => {
  const s = start(8, { height: 1 });
  s.rings = [ring(0, .992, .56), ring(0, .999, 1.29)];
  step(s);
  assert.ok(s.rings[0].h > s.rings[1].h && s.rings[1].h > 1);
  assert.equal(s.winner, 1);
  assert.equal(s.lead, 1);
  assert.ok(s.finish.time > 0 && s.finish.time < STEP);
  assert.ok(s.finish.margin > 0 && s.finish.margin < .007);
  const photo = structuredClone(s);
  step(s, { down: true, x: 100, y: 405 });
  assert.deepEqual(s, photo);
});

function chaseWithPull(seed, when) {
  const s = start(seed), seen = [], last = [];
  let x = 0, y = 0, nx = 0, ny = 0, wakes = 0;
  while (!s.over && s.tick < 10000) {
    const [a, b] = s.rings;
    if (s.tick % 6 === 0) {
      seen.push({ x: b.x - a.x, h: b.h - a.h, left: s.height - a.h });
      if (seen.length > 5) {
        const v = seen.shift();
        nx = Math.min(1, Math.max(-1, 1.5 * v.x));
        ny = +(v.left < 6 && v.left > 2.5 && when * v.h > 0);
      }
    }
    const k = .05 / Math.max(.05, Math.hypot(nx - x, ny - y));
    x += (nx - x) * k; y += (ny - y) * k;
    step(s, { down: true, x: 200 + REACH * x, y: 430 + REACH * y });
    for (const e of s.events) {
      if (e.kind === "wake" && e.who === 0) wakes++;
      if (e.kind === "through" && s.height - a.h < 6) last.push(e.who);
    }
  }
  assert.ok(s.over && wakes > 0);
  return { last, s };
}

test("letting red through earlier wins the same full race by one final pass", () => {
  const seed = 324;
  const follow = chaseWithPull(seed, 0), flare = chaseWithPull(seed, -1), late = chaseWithPull(seed, 1);
  assert.deepEqual(follow.last, [0, 1]);
  assert.equal(follow.s.winner, 1);
  assert.equal(late.s.winner, 1);
  assert.deepEqual(flare.last, [0, 1, 0]);
  assert.equal(flare.s.winner, 0);
  assert.ok(flare.s.finish.margin > 0 && flare.s.finish.margin < .2);
});

test("on seeing a two-metre lead red opens and waits, then races the last few metres", () => {
  const s = start(489, { pair: true, gap: 3.2, height: 20 });
  s.tick = 222;
  const red = s.rings[1];
  for (let i = 0; i < 30; i++) step(s);
  assert.equal(red.pull, 0);
  for (let i = 0; i < 65; i++) step(s);
  assert.ok(s.red.returning && red.pull > .95 && red.r > 1.2);
  s.height = red.h + 4.8;
  for (let i = 0; i < 90; i++) step(s);
  assert.ok(!s.red.returning && red.pull < .4);
});

test("holding the hole open really brings the separated rings back together, once the hand steers again", () => {
  for (const seed of [147, 489, 1303, 77814]) for (const wakes of [true, false]) {
    const s = start(seed), [you, red] = s.rings;
    let apart = 0, waiting = 0, back = 0;
    while (s.tick < 2000 && !back) {
      if (apart && wakes) step(s, { down: true, x: 200 + Math.max(-70, Math.min(70, 80 * (red.x - you.x))), y: 470 });
      else step(s, { down: s.tick < 23, x: 192, y: 529 });
      if (!apart && red.h - you.h > 2) apart = s.tick;
      if (s.red.returning) waiting++;
      if (apart && red.h - you.h < 1.68) back = s.tick;
    }
    assert.ok(apart && waiting > (wakes ? 60 : 150), seed + " waited " + waiting);
    assert.equal(back > 0 && back - apart < 1080, wakes, String(seed));
  }
});

test("a ring that nobody steers does not win, wherever the thumb lies, and one that is held up keeps some of its spin", () => {
  // The thumb comes down in the middle, slides to its place within a fifth of a second, and stays there.
  const wins = (down, still, x = 0, y = 0, many = 24) => { let won = 0; for (let i = 0; i < many; i++) { const s = start(3100 + 17 * i, { still }); while (!s.over) { const way = Math.min(1, s.tick / 24); step(s, { down, x: 200 + way * x, y: 430 + way * y }); } won += s.winner === 0; } return won; };
  assert.equal(wins(false), 0); assert.equal(wins(true), 0);
  for (const [x, y] of [[0, 80], [0, 40], [80, 0], [-80, 0], [15, 0], [-40, 0]]) assert.equal(wins(true, 1, x, y, 12), 0, "a thumb that lies at " + x + ", " + y + " wins");
  assert.ok(wins(true, 0) > 2, "before, it won by itself");
  assert.ok(wins(true, 1, 0, -80) >= wins(true, 0, 0, -80), "who holds the thumb up wins less than before");
});

test("red offers the first exchange to a long sideways stroke, after seeing it", () => {
  // Touch near the middle of the glass, sweep to full bank, lift at 1.2 s.
  // The rival can only decide from the picture in its delayed queue.
  const trial = (seed, sign, hold) => {
    const s = start(seed);
    const through = [];
    let turn = 0, first = Infinity;
    while (s.tick < 960) {
      const t = s.tick;
      const bank = sign * Math.max(0, Math.min(1, (t - 18) / 18));
      step(s, { down: t < hold, x: 200 + REACH * bank, y: 420 });
      if (s.rings[1].bank && !turn) turn = s.tick;
      for (const e of s.events) if (e.kind === "through") {
        first = Math.min(first, s.tick);
        through.push(e.who);
      }
    }
    return { turn, through, first };
  };
  let offers = 0, exchanges = 0, breaks = 0;
  for (const seed of [14, 147, 489, 1303, 8345, 9204, 77814, 913879]) {
    for (const direction of [-1, 1]) {
      const swipe = trial(seed, direction, 144);
      assert.ok(swipe.turn > 18 + 30, "red reacted sooner than the delayed hand");
      offers += +(swipe.turn < 155);
      exchanges += +(swipe.through[0] === 0 && swipe.through[1] === 1);
      breaks += +(trial(seed, direction, 960).first > 480);
    }
  }
  assert.ok(offers >= 12 && exchanges >= 12, JSON.stringify({ offers, exchanges }));
  assert.ok(breaks >= 14, "a committed break must buy four seconds clear of the first pass");
});

test("a second tap bends the physical lip, changes a pass and cannot keep a free squeeze", () => {
  function press(at) {
    const s = start(393, { pair: true, offset: .14, gap: 1.3 });
    const seen = [], through = [];
    for (let t = 0; t < 720; t++) {
      const down = t < 6 || t >= at && t < at + 7;
      step(s, { x: 177, y: 531, down }, { bank: 0 });
      seen.push({ r: s.rings[0].r, h: s.rings[0].h, open: s.rings[0].open });
      for (const e of s.events) if (e.kind === "through") through.push(s.tick);
    }
    return { seen, through };
  }
  const coast = press(Infinity), tap = press(101);
  assert.deepEqual(coast.seen.slice(0, 101), tap.seen.slice(0, 101));
  assert.ok(Math.abs(tap.seen[115].r - coast.seen[115].r) > .05);
  assert.ok(Math.abs(tap.through[0] - coast.through[0]) >= 3);
  assert.ok(Math.abs(tap.seen[205].open) < .01);
});

test("pressing again before the spring recovers cannot keep a free contraction", () => {
  for (const interval of [2, 3, 7, 12, 22, 43]) {
    const s = start(803, { height: 90, pair: true });
    s.rings[1].x = 21;
    let low = 1, deep = 0;
    for (let t = 0; t < 500; t++) {
      step(s, { down: t % interval === 0, x: 174, y: 560 }, { bank: 0 });
      low = Math.min(low, s.rings[0].r);
      deep = Math.min(deep, s.rings[0].open);
    }
    assert.ok(low >= .76 && deep > -.21, JSON.stringify({ interval, low, deep }));
    assert.ok(s.rings[0].h < 500 * STEP * rise(1) * 1.11);
  }
});

test("from the same last seven metres an aligned pursuer can catch a cautious finish", () => {
  function pursue(bold) {
    const s = start(276), seen = [], changes = [];
    let x = 0, side = 0, from;
    while (!s.over && s.tick < 10000) {
      const [you, red] = s.rings;
      if (s.height - red.h < 7) {
        from ??= s.tick;
        s.red.bold = bold;
      }
      seen.push(red.x - you.x);
      if (s.tick > 30 && s.tick % 14 === 0) side = Math.max(-1, Math.min(1, seen[s.tick - 30] * 1.44));
      x += Math.max(-.05, Math.min(.05, side - x));
      step(s, { down: true, x: 192 + x * REACH, y: 480 });
      if (from && s.events[0]?.kind === "through") changes.push(s.events[0].who);
    }
    return { from, changes, winner: s.winner };
  }
  const cautious = pursue(.89), bold = pursue(1.37);
  assert.equal(cautious.from, bold.from);
  assert.deepEqual(cautious.changes, [1, 0]);
  assert.deepEqual(bold.changes, [1, 0, 1]);
  assert.equal(cautious.winner, 0);
  assert.equal(bold.winner, 1);
});
