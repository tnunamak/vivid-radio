// The words of a real match, on the real page without a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { GAMES } from "../games.mjs";
import * as rules from "./rules.mjs";

// A finger that goes round and round, whose knot closes in the very tick in which the jaws bite.
const SEED = 1070093478, LAST = 484;
function finger() {
  let q = 7919554331; const next = () => { q = Math.imul(q ^ q >>> 15, q | 1) + 0x6d2b79f5 | 0; return ((q ^ q >>> 14) >>> 0) / 2 ** 32; };
  next(); let angle = next() * 6.28, speed = (next() < .5 ? 1 : -1) * (.02 + next() * .06), was = false; const far = 40 + next() * 70, rows = [];
  for (let t = 0; t < LAST; t++) {
    angle += speed; if (next() < .01) speed = (next() < .5 ? 1 : -1) * (.02 + next() * .06);
    const down = t % 240 < 225; if (down || was) rows.push([t, down ? was ? "m" : "d" : "u", Math.round(200 + far * Math.cos(angle)), Math.round(460 + far * Math.sin(angle))]); was = down;
  }
  return rows;
}

test("a knot that closes in the tick of the bite is told, and the page goes on", async () => {
  const rows = finger(), { s, step } = GAMES.hitch.begin(rules, SEED, { level: 1 }), due = []; let i = 0;
  while (s.tick < LAST) { while (rows[i]?.[0] === s.tick) due.push(rows[i++].slice(1)); step(due); }
  assert.deepEqual([s.events.map(e => e.kind), s.grab], [["grab", "knot", "slip"], null], "the rules changed: look for another match in which both fall in one tick");
  // One tick for each picture.
  let waits = [], now = 0; const picture = () => { now += 8.34; const all = waits; waits = []; for (const f of all) f(now); };
  const pump = setInterval(picture, 1), page = await openPage(new URL("./page.mjs?words", import.meta.url).href, { search: "?quiet&seed=" + SEED, requestAnimationFrame: f => waits.push(f) }); clearInterval(pump);
  const { playing } = page; let sent = 0; assert.equal(playing.s.tick, 0);
  const said = () => page.made.map(e => e.textContent).filter(Boolean);
  for (let n = 0; n < 700 && playing.s.tick < LAST; n++) {
    while (rows[sent]?.[0] === playing.s.tick) { const [, letter, x, y] = rows[sent++]; page[{ d: "down", m: "move", u: "up" }[letter]](x, y); }
    page.frame(); picture();
  }
  assert.deepEqual([playing.s.tick, playing.s.score], [LAST, [1, 0]]); assert.deepEqual(playing.log.map(r => r.slice()), rows);
  assert.ok(said().includes("You tied it! +1"), "said: " + said()); assert.ok(!said().includes("Pull sideways!"), "the jaws are open again");
  for (let n = 0; n < 30; n++) picture(); assert.ok(playing.s.tick > LAST);
});
