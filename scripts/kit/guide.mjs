// What somebody needs who writes an ingredient, a language model above all: node scripts/kit.mjs --words. Lists and limits come from the code
// that enforces them, so this cannot fall behind it.
import {AIR, HOMES, KINDS, MOMENTS, NEW, RARE, SOURCES, VERSION} from "../../public/sea/kit-check.js"
import {MOST} from "../../public/sea/kit-make.js"
import {WORDS} from "../../public/sea/kit-words.js"
const SAY = {atan: "atan(y, x)", clamp: "clamp(x) or clamp(x, least, most)", smooth: "smooth(from, to, x): 0 to 1, soft", if: "if(a > b, this, that)", tri: "a zigzag from -1 to 1, once for each whole number", hump: "hump(x, p): 0 at x=0 and x=1, 1 in the middle; small p is blunt", bell: "1 at x=0, gone at 2", line: "line(x, w): a fine line for each whole number of x, w wide (.05)", hash: "hash(a, b, c): chance 0..1 for whole numbers", noise: "noise(x, y, z): 0..1, smooth", cloud: "three noises on each other", cells: "cells(x, y): distance from the walls between cells", turnx: "turnx(x, y, a), turny(x, y, a): the point turned by a", arcx: "arcx(a, c, s), arcy(a, c, s): where a line of length s ends that sets off at angle a and turns by c"}
export const guide = example => `AN INGREDIENT is one JSON file. It is data: no code, no shader. Work it out, run node scripts/kit.mjs FILE.json, do what it says, look at the pictures, make it better.

  kit ${VERSION} | id small-letters | name | about: one sentence, what somebody sees | kind ${KINDS.join(", ")} | rare ${RARE.join(", ")}
  size      metres for one unit of your shape. Draw the shape about 1 long round the middle (y is up, x is the way it faces). The lead jellyfish is about 1 m.
  colours   1 to 6 rows of ["#body", "#hot", "#gem"]. Each copy wears a row. body is the skin in the light, hot and gem also glow. Take hues far apart.
  body      {seconds: one loop, parts: 1 to ${MOST.parts} of {name, as, copies, grid: [across, along], thin: 0 stone .. 1 petal, lines, skin}}
            as "sheet": lines give x y z for every u and v (both 0..1). as "tube": x y z are the middle line along v, r its thickness round u, flat (may be left out) presses it.
            given: u v, k = which copy (0..n-1), n, r1 r2 r3 = chance 0..1 of the copy, w = the loop (0..tau), loud = 0 quiet .. 1 loud
            skin lines give any of body hot gem (0..1.5, weights of the colours), clear (0..1), glow (light of hot, 0..2), spark (light of gem, 0..2),
            wait (0..1.5 seconds until a beat reaches this spot: so light runs over the body), shine (0..1). Given: u v k n r1 r2 r3, and wide and long, the size of the part
  skin      {thin, lines}: one skin for all parts. A "material" is only this, for others to wear
  company   {count to ${MOST.company}, seconds, face: way | out | in | same, lines}: x y z in metres for each i (0..n-1), size (a share), roll, late (0..1: when its loop begins; chance if left out. Give it from x or i and a wave runs through them all). Given: i n r1 r2 r3 w loud. Without it: one alone
  answers   {open: [hears, 0..1], glow: [hears, 0..1], hurry: [hears, 0..1], swell: [hears, 0 to .3], beat: 0 to .8}. It can hear ${SOURCES.join(", ")}. open is what drives \`loud\` in your lines
  lives     {home, air, moments, stay: seconds}. home: pass = comes out of the haze, crosses, goes | stand = stays at a place | field = without end, everywhere round us | lead = round the jellyfish
            air ${AIR.join(", ")} | moments ${MOMENTS.join(", ")}
  meets     {skins: ["any"] or ids it may wear, companies: whose ways it may go in, bodies: for a material, who may wear it, never: ids}

LINES are \`name = sum\`, one after the other; each may use the names above it. + - * / ^ < > ( ) numbers, pi, tau, and:
${Object.entries(WORDS).map(([k, [a, b, price]]) => `  ${k.padEnd(7)} ${SAY[k] ?? `takes ${a}`}${price > 5 ? ` [costs ${price}]` : ""}`).join("\n")}

WHAT IS REFUSED: w that is not inside sin or cos times a whole number up to 4 (6 in company) | more than ${MOST.points} points or ${MOST.tiles} skins (one that uses k or r1 counts up to 4) |
  a flat thing | a thing the music does not move | a blot of light | a copy: ${NEW} is the least distance from everything there is, and new paint does not count
WHAT IS GOOD: one idea that can be said in a sentence and seen in a second. Something it does when the song opens that nobody expects. Nothing from an aquarium. Few parts, each with a reason.

ONE THAT PASSED:
${JSON.stringify(example, null, 1)}`
