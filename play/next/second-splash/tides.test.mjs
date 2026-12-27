// Each tide has its own water. The race and its recording know the tide, and no fin gets lost in it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { tideOf, TIDES } from "./career.mjs";
import { colours, names } from "./crew.mjs";
import { shoal } from "./shoal.mjs";
import { shelfOf } from "../../kit/shelf.mjs";

const page = await openPage(new URL("page.mjs", import.meta.url).href), { ember, WATERS, mood, water } = await import("./tides.mjs"), { WAKES } = await import("./looks.mjs"), { night } = await import("./coats.mjs");

test("the tide follows the seasons and stays at the last one", () => {
  assert.deepEqual([1, 2, 3, 4, 40].map(season => tideOf({ season })), [1, 2, 2, 2, 2]);
  assert.equal(WATERS.length, TIDES.length, "a tide without a water");
});

test("a recording plays in the water of its own race, and an old one in the first", () => {
  const { playing } = page, game = globalThis.secondSplash, now = game.record();
  assert.equal(playing.s.tide, undefined); assert.equal(now.tide, undefined);
  game.replay({ ...now, tide: 2, mercy: 2 }); assert.deepEqual([playing.s.tide, playing.s.mercy], [2, 2]);
  const again = game.record(), { s } = playing; assert.deepEqual([again.tide, again.mercy], [2, 2]);
  // A race these rules do not know is not swum as another one. The page says why.
  for (const odd of [{ tide: 3 }, { league: 99 }, { mercy: 9 }]) { document.querySelector("#home").innerHTML = ""; game.replay({ ...now, ...odd }); assert.equal(playing.s, s); assert.match(document.querySelector("#home").textContent + document.querySelector("#home").innerHTML, /newer version/); }
  const { tide, mercy, ...old } = now; game.replay(old); assert.deepEqual([playing.s.tide, playing.s.mercy, game.record().tide], [undefined, undefined, undefined]);
});

test("the first water is the painted one, and its evening ends in a night without a moon", () => {
  const { uniforms: u, set, leave } = mood(), here = { set, leave };
  here.set(water(1)); assert.equal(u.turn.value, 0); assert.equal(u.glow.value, 0);
  assert.equal(water(undefined), water(1)); assert.equal(water(99), water(5));
  here.leave(water(1), water(2), 0); assert.equal(u.turn.value, 0, "the evening begins with a jump");
  here.leave(water(1), water(2), 1); assert.equal(u.turn.value, water(2).turn); assert.equal(u.glow.value, 0);
  here.set(water(2)); assert.equal(u.glow.value, 1);
});

test("at night a wave flashes and is dim .4 s later, a rival's always below the own one, and by day nothing changes", () => {
  for (const players of [2, 3, 6]) for (let age = 0; age < 400; age++) {
    const own = ember(age, 1, 0, players), old = ember(age, 0, 0, players), theirs = ember(age, 0, 1, players);
    assert.ok(theirs < own && theirs <= old && old <= own, `at ${age} with ${players}: ${[own, old, theirs]}`);
    if (age) assert.ok(own <= ember(age - 1, 1, 0, players), "it lights up again");
    for (const follow of [1, 2]) assert.ok(age < 48 || ember(age, follow, 1, players) < ember(age, 0, 0, players) + .03, "a rival's wave outshines his own");
    if (age >= 48) assert.ok(own < .45 && theirs < .2, `still ${[own, theirs]} bright at ${age}`);
  }
  assert.ok(ember(0, 1, 0, 3) > .8 && ember(300, 2, 0, 3) > ember(300, 1, 0, 3), "the wave he aims at does not show");
  const { set } = mood(); set(water(1)); assert.equal(night.value, 0); set(water(2)); assert.equal(night.value, 1); set(water(1));
});

// CIE 1976. By day the nearest pair in play is about 50 apart.
const lab = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92);
  const [x, y, z] = [(.4124 * r + .3576 * g + .1805 * b) / .95047, .2126 * r + .7152 * g + .0722 * b, (.0193 * r + .1192 * g + .9505 * b) / 1.08883].map(t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
test("every fin stands off from the open water and the depth of every tide", () => {
  for (const [i, w] of WATERS.entries()) if (w.turn) for (const place of ["deep", "open"]) for (const [j, c] of [...colours, "#ffb512"].entries()) {
    const a = lab(w[place]), far = Math.hypot(...lab(c).map((v, k) => v - a[k]));
    assert.ok(far > 45, `${names[j] ?? "The gold"} is only ${far.toFixed()} from the ${place} of the ${TIDES[i]}`);
  }
});
test("each tide has a wake to win, and nobody takes one for a rival's or for the gold", () => {
  assert.equal(WAKES.length, 1 + TIDES.length);
  for (const [i, w] of WAKES.entries()) for (const c of [...colours.slice(1), "#ffb512", ...WAKES.slice(0, i)]) {
    const a = lab(w), far = Math.hypot(...lab(c).map((v, k) => v - a[k]));
    assert.ok(far > 34, `the wake ${w} is only ${far.toFixed()} from ${c}`);
  }
});

test("who loses the same race of the second tide twice meets rested rivals, also after coming back, until he wins", async () => {
  const shelf = shelfOf(new Map()); let visit = 0;
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 2, beaten: 0 }); shelf(shelf.stamp()).set("level:secondsplash", { at: 1 });
  const come = () => openPage(new URL("page.mjs?visit" + ++visit, import.meta.url).href, { parent: { shelf } });
  const finish = (page, who) => {
    page.down(125); page.up(125);
    const { s } = page.playing; s.score[who] = 4; s.score[1 - who] = 2; s.players[who].a = shoal(s).a;
    for (let i = 0; i < 160 && !s.over; i++) page.frame();
    assert.equal(s.winner, who); page.again(); return page.playing.s;
  };
  let page = await come(); assert.deepEqual([page.playing.s.tide, page.playing.s.mercy], [2, undefined]);
  assert.equal(finish(page, 1).mercy, undefined);
  page = await come(); assert.equal(page.playing.s.mercy, undefined);
  assert.equal(finish(page, 1).mercy, 1); assert.equal(globalThis.secondSplash.record().mercy, 1);
  page = await come(); assert.equal(page.playing.s.mercy, 1, "the losses of the visit before are forgotten");
  assert.equal(finish(page, 0).mercy, undefined, "another race has its own losses");
});

test("at night White's water is pearl, by day it is what it was, and a wake that was won keeps its colour", async () => {
  const { coats, dusk, PEARL, wake } = await import("./coats.mjs"), hex = c => c.getHexString(), [own] = coats, chosen = own.clone().set(1, .5, .2);
  const plain = own.clone().set(.5, .9, 1), rivals = coats.slice(1).map(hex);
  wake(plain, 0); dusk(0); assert.equal(hex(own), hex(plain));
  dusk(1); assert.equal(hex(own), hex(PEARL)); assert.equal(coats[0], own, "the shaders hold another colour");
  dusk(0); assert.equal(hex(own), hex(plain), "the night stays in the water");
  wake(chosen, .8); dusk(1); assert.equal(hex(own), hex(chosen)); assert.deepEqual(coats.slice(1).map(hex), rivals);
  wake(plain, 0); dusk(0);
});
