const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const THREE = require("three");

const window = {};
vm.runInNewContext(fs.readFileSync("public/shoal.js", "utf8"), {window}, {filename:"public/shoal.js"});
const Y = new THREE.Vector3(0, 0, 1); // a turn swings the bell axis (local y)

function turned(trail, body, degrees, seconds, dt = 1 / 60) {
  const q = new THREE.Quaternion().setFromAxisAngle(Y, THREE.MathUtils.degToRad(degrees));
  const history = [];
  for (let t = 0; t < seconds; t += dt) {
    body.slerp(q, 1 - Math.exp(-dt * 9));
    trail.step(body, dt);
    history.push(trail.knots.map(k => k.clone()));
  }
  return history;
}

test("a turn travels down the tail and the tip lags behind the root", () => {
  const trail = window.createTrail(THREE);
  const body = new THREE.Quaternion();
  trail.step(body, 1 / 60);
  const history = turned(trail, body, 120, 0.25);
  const at = history[history.length - 1];
  assert.ok(at[3].length() > at[0].length() * 1.3, "tip swings further than the first segment");
  // The tip keeps its old trajectory: it responds later than the root.
  const peak = i => history.findIndex(h => h[i].length() > 0.5 * Math.max(...history.map(x => x[i].length())));
  assert.ok(peak(3) >= peak(0));
  assert.ok(at[3].length() > 0.15);
});

test("the tail flows into the new heading and comes to rest", () => {
  const trail = window.createTrail(THREE);
  const body = new THREE.Quaternion();
  trail.step(body, 1 / 60);
  turned(trail, body, 120, 0.3);
  turned(trail, body, 120, 8);
  for (const k of trail.knots) assert.ok(k.length() < 1e-3, "settled " + k.length());
});

test("a steady course leaves the tail straight, and stays finite at any frame rate", () => {
  for (const dt of [1 / 144, 1 / 30, 0.045]) {
    const trail = window.createTrail(THREE);
    const body = new THREE.Quaternion().setFromAxisAngle(Y, 1);
    for (let i = 0; i < 200; i++) trail.step(body, dt);
    for (const k of trail.knots) assert.ok(k.length() < 1e-6);
  }
});

test("reduced motion and a hidden animal snap rather than whip", () => {
  const trail = window.createTrail(THREE);
  const body = new THREE.Quaternion();
  trail.step(body, 1 / 60);
  turned(trail, body, 150, 0.1);
  trail.step(body, 1 / 60, false);
  for (const k of trail.knots) assert.equal(k.length(), 0);
  trail.reset();
  body.setFromAxisAngle(Y, 3);
  trail.step(body, 1 / 60);
  for (const k of trail.knots) assert.equal(k.length(), 0);
});

test("the stick pivot follows the thumb so reversing is immediate", () => {
  const stick = window.createStick({radius: 46});
  stick.begin(100, 400);
  let r = stick.move(100, 300);
  assert.ok(Math.abs(r.z + 1) < 1e-9 && Math.abs(r.x) < 1e-9, "full push forward");
  assert.equal(stick.base.y, 346);
  r = stick.move(100, 360);
  assert.ok(r.z > 0, "a short thumb move back past the pivot reverses");
  assert.ok(Math.hypot(r.x, r.z) <= 1 + 1e-9);
});

test("the stick has a dead zone and a gentle centre", () => {
  const stick = window.createStick({radius: 46, dead: .14});
  stick.begin(0, 0);
  assert.equal(stick.move(4, 0).x, 0);
  const small = stick.move(14, 0).x, big = stick.move(32, 0).x;
  assert.ok(small > 0 && small < .25 && big > small * 2.5);
});

test("flight is abandoned only after a full quiet spell, once", () => {
  const guide = window.createIdleGuide(35);
  guide.touch(0);
  assert.equal(guide.update(34.9, false, true), false);
  assert.equal(guide.update(35, false, true), true);
  assert.equal(guide.update(36, false, true), false, "fires once");
  guide.touch(40);
  assert.equal(guide.update(74, false, true), false);
  assert.equal(guide.update(75, false, true), true);
});

test("a touch, held key or open menu restarts the clock and never fights the person", () => {
  const guide = window.createIdleGuide(35);
  guide.touch(0);
  assert.equal(guide.update(34, true, true), false);
  assert.equal(guide.update(60, false, true), false, "clock restarted at the last busy frame");
  assert.equal(guide.update(69, false, true), true);
  // Already guided: nothing to resume, and the clock does not run in the background.
  assert.equal(guide.update(200, false, false), false);
  assert.equal(guide.update(220, false, true), false);
  assert.equal(guide.update(255, false, true), true);
});
