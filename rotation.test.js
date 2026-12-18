'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chooseRoute } = require('./rotation.js');

const routes = (n) => Array.from({ length: n }, (_, i) => ({ brief: 'b' + i, voice: 'v' + i }));
// Deterministic PRNG in [0,1).
const lcg = (seed) => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

test('zero and one route; one draw for nonempty only', () => {
  let draws = 0;
  const rnd = () => { draws++; return 0.5; };
  assert.equal(chooseRoute([], [], rnd), undefined);
  assert.equal(draws, 0);
  const [only] = routes(1);
  assert.equal(chooseRoute([only], ['b0', 'b0'], rnd), only);
  assert.equal(draws, 1);
});

test('unused routes first, uniform in original order', () => {
  const r = routes(4);
  assert.equal(chooseRoute(r, ['b1'], () => 0), r[0]);
  assert.equal(chooseRoute(r, ['b1'], () => 0.999), r[3]);
  assert.equal(chooseRoute(r, [], () => 0.5), r[2]);
});

test('cooldown excludes most recent ceil(n/2)', () => {
  const r = routes(4);
  // history newest-first b0,b1,... cooldown {b0,b1}; eligible b2,b3
  assert.equal(chooseRoute(r, ['b0', 'b1', 'b2', 'b3'], () => 0), r[2]);
  assert.equal(chooseRoute(r, ['b0', 'b1', 'b2', 'b3'], () => 0.999), r[3]);
});

test('oldest forced once its last occurrence is >= 2n-2 back', () => {
  const r = routes(3);
  // b2 last placed 4 back (=2*3-2): forced regardless of draw.
  assert.equal(chooseRoute(r, ['b0', 'b1', 'b0', 'b1', 'b2'], () => 0), r[2]);
  assert.equal(chooseRoute(r, ['b0', 'b1', 'b0', 'b1', 'b2'], () => 0.999), r[2]);
});

test('unknown briefs ignored; no mutation; same object returned', () => {
  const r = routes(3);
  const played = ['nope', 'b0', 'also-nope'];
  const before = JSON.stringify([r, played]);
  const got = chooseRoute(r, played, () => 0);
  assert.equal(got, r[1]);
  assert.equal(JSON.stringify([r, played]), before);
});

test('100 songs n=1..6: first cycle complete, gaps <= 2n-1, low/high draws', () => {
  for (let n = 1; n <= 6; n++) {
    for (const rnd of [lcg(42 + n), () => 0, () => 0.999999]) {
      const r = routes(n);
      const played = [];
      const lastAt = new Map();
      let maxGap = 0;
      for (let song = 0; song < 100; song++) {
        const got = chooseRoute(r, played.slice(0, 16), rnd);
        assert.ok(r.includes(got));
        if (lastAt.has(got.brief)) maxGap = Math.max(maxGap, song - lastAt.get(got.brief));
        lastAt.set(got.brief, song);
        played.unshift(got.brief);
        if (song === n - 1) assert.equal(new Set(played).size, n, 'all in first cycle');
      }
      assert.equal(lastAt.size, n);
      if (n >= 2) assert.ok(maxGap <= 2 * n - 1, `n=${n} gap ${maxGap}`);
    }
  }
});

test('case where cooldown-only selection could strand a direction', () => {
  // After 0,1,2,3 the original cooldown alone cycles 0,1,2 forever.
  const r = routes(4);
  const played = ['b3', 'b2', 'b1', 'b0'];
  const seq = [];
  for (let i = 0; i < 7; i++) {
    const got = chooseRoute(r, played, () => 0);
    seq.push(got.brief);
    played.unshift(got.brief);
  }
  assert.deepEqual(seq, ['b0', 'b1', 'b2', 'b0', 'b1', 'b2', 'b3']);
});

test('every requested sound gets a turn before extra combinations, which still play', () => {
  const pool = routes(5);
  for (const r of pool.slice(0,3)) r.turn = r.brief;
  for (const draw of [()=>0, ()=>.999999, lcg(34)]) {
    const heard = [];
    for (let n=0;n<5;n++) {
      const picked = chooseRoute(pool, heard, draw);
      assert.equal(!picked.turn, n>=3);
      heard.unshift(picked.brief);
    }
    assert.equal(new Set(heard).size,5);
  }
  assert.equal(chooseRoute(pool.slice(3), [], ()=>0), pool[3]);
  assert.equal(chooseRoute(pool, ['b3','b1','b0'], ()=>.99), pool[2]);
});
