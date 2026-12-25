// The brushes every game shares, as far as they can be checked without looking.
import test from "node:test";
import assert from "node:assert/strict";
import { big, fmt } from "./kit/ink.mjs";

test("a big number is short, and never says a thousand thousands", () => {
  for (const [n, said] of [[0, "0"], [-1200, "-1,200"], [999, "999"], [1000, "1,000"], [9999, "9,999"], [999.6, "1,000"], [12300, "12,300"], [99999, "99,999"], [99999.6, "100k"], [340200, "340k"], [999499, "999k"], [999500, "1.00M"], [999999, "1.00M"], [1e6, "1.00M"], [1254000, "1.25M"], [9994000, "9.99M"], [9999000, "10.0M"], [2.2e7, "22.0M"]]) assert.equal(fmt(n), said);
});
test("big words get their edge first and their colour on top", () => {
  const done = [], g = { strokeText: (...at) => done.push(["edge", g.lineWidth, g.strokeStyle, ...at]), fillText: (...at) => done.push(["fill", g.fillStyle, ...at]) };
  big(g, "NOW", 200, 640, 34, "#fff"); big(g, "OUT", 10, 20, 18, "#f00", 5, "#000"); assert.match(g.font, /^900 18px /); assert.equal(g.lineJoin, "round");
  assert.deepEqual(done, [["edge", 7, "#240c2ce0", "NOW", 200, 640], ["fill", "#fff", "NOW", 200, 640], ["edge", 5, "#000", "OUT", 10, 20], ["fill", "#f00", "OUT", 10, 20]]);
});
