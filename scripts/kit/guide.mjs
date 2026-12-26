// What somebody needs who writes an ingredient, a language model above all: node scripts/kit.mjs --words. Lists and limits come from the code
// that enforces them, so this cannot fall behind it.
import {AIR, HOMES, KINDS, MOMENTS, NEW, RARE, SOURCES, VERSION} from "../../public/sea/kit-check.js"
import {MOST} from "../../public/sea/kit-make.js"
import {WORDS} from "../../public/sea/kit-words.js"
const SAY = {atan: "atan(y, x)", clamp: "clamp(x) or clamp(x, least, most)", smooth: "smooth(from, to, x): 0 at from, 1 at to, soft. from may be the larger one", if: "if(a > b, this, that)", tri: "a zigzag from -1 to 1, once for each whole number", hump: "hump(x, p) = sin(pi*x)^p: 0 at x=0 and x=1, 1 in the middle; small p is blunt", bell: "bell(x) = exp(-x*x): 1 at x=0, gone at 2", line: "line(x, w): 1 on a fine line wherever x is a half (.5, 1.5, 2.5 ..), 0 elsewhere, w wide to each side (.05)", hash: "hash(a, b, c): chance 0..1 for whole numbers", noise: "noise(x, y, z): 0..1, smooth", cloud: "three noises on each other", cells: "cells(x, y): distance from the walls between cells", turnx: "turnx(x, y, a), turny(x, y, a): the point turned by a", arcx: "arcx(a, c, s), arcy(a, c, s): where a line of length s ends that sets off at angle a and turns by c"}
export const guide = (example, others, held = {}, lock = "") => `AN INGREDIENT is one JSON file. It is data: no code, no shader. No engine code has to change for a new one, and none should. THE WAY OF ONE:
  1  write scripts/kit/held/ID.json (the file is named like its id) and run  node scripts/kit.mjs scripts/kit/held/ID.json --sketch --out FOLDER
     It says what is wrong and draws a sketch, in a second, without a browser. Do what it says, LOOK at the picture, make it better. Most need three rounds
  2  film it in the whole sea:  ${lock || "node "}scripts/kit.mjs scripts/kit/held/ID.json --sea --out FOLDER
     The film's song is loud from second 9 to 22 of every 30. If your thing opens where nobody sees it, add --late 10, 20 or 30: it comes so many seconds later. At most two files in one run (about 40 s). It needs a graphics chip and Chrome (CHROME=/path/to/chrome).${lock ? " Others film on this chip too: go through that script and never round it, it lets one in at a time and may wait long. Change no file while a run waits." : ""}
     FOLDER/ID-sea.jpg shows five moments of a phone's picture. A list tells for each second how much of the picture is really yours, where it is (0 0 is the middle, 1 the edge), what it hides and what it costs
  3  THE BAR: (a) it ends without a NO or a ?: 4 to 25 % of the picture for 6 s on end, the jellyfish hidden in 2 seconds at most, no more than 1.5 ms of the chip by sound readings
     (b) you looked at FOLDER/ID-sea.jpg and can say what it is without its name, quiet and loud look plainly different, and one wants to look longer. A number never outweighs the picture
     Too small: size up, fewer in the company, nearer together. A phone's picture is tall and narrow: 20 m off it shows about 18 m of height and 10 m of width, and most stand 10 to 30 m off. Too large or before the jellyfish: size down. Fine lines and dark skins vanish in the haze
  4  only then:  git mv scripts/kit/held/ID.json public/kit/  , take its line out of scripts/kit/held.json, run  node scripts/kit.mjs --shelf  , then  node --test scripts/kit.test.mjs scripts/kit-guests.test.mjs
     From there listeners meet it, a new one about each evening. What does not reach the bar stays in held, with one line in scripts/kit/held.json that says what it needs

  kit ${VERSION} | id small-letters | name | about: one sentence, what somebody sees | kind ${KINDS.join(", ")} | rare ${RARE.join(", ")}
  size      0.1 to 40: metres for one unit of your shape. Draw the shape about 1 long, its middle at 0 0 0: x, y and z each from about -.5 to .5 (y is up, x is the way it goes and faces). The sketch looks along -z, so x and y lie flat in it, and a flat front in x and y is seen best. Nothing farther than 1.6 from 0 0 0. The lead jellyfish is about 1 m.
  colours   1 to 6 rows of ["#body", "#hot", "#gem"]. Each one of the company wears a row by chance, and all parts of one wear the same. body is the skin in the light, hot and gem also glow. Take hues far apart. The weights body, hot and gem of a skin mix the three; about 1 in all is a full colour. It is often seen against dark blue and violet: a dark skin needs light edges.
  body      {seconds: one loop, 1 to 120 (8 to 40 is usual), parts: 1 to ${MOST.parts} of {name, as, copies, grid: [across, along], thin: 0 stone .. 1 petal, lines, skin}}
            as "sheet": lines give x y z for every u and v (both 0..1). as "tube": x y z are the middle line along v, r its thickness round u, flat (may be left out) presses it (0 round .. 1).
            A sheet is seen from both sides, wears the same paint on both and has no thickness: for an inside of another colour lay a second, slightly smaller sheet in it. r is half the thickness of a tube. thin lets light through: 0 for wood and stone, 1 for a petal, the same for tubes.
            POINTS = (across + 1) * (along + 1) * copies, all parts together at most ${MOST.points}. A round wants 8 across, a curve 16 to 60 along, and a wave at least 4 for each hill of it: an edge with 5 lobes wants 20 or more, or it turns into corners
            given: u v, k = which copy (0..n-1), n, r1 r2 r3 = chance 0..1 of the copy, w = the loop (0..tau), loud = 0 quiet .. 1 loud (it follows answers.open: up in a third of a second, down in one)
            skin lines give any of body hot gem (0..1.5, weights of the colours), clear (0..1), glow (light of hot, 0..2), spark (light of gem, 0..2),
            wait (0..1.5 seconds until a beat reaches this spot: the least is lit first, so wait = v runs along it), shine (0..1). Given: u v k n r1 r2 r3, and wide and long, the size of the part
            A skin has no w and no loud: it is painted once. Music lights it through answers.glow and answers.beat. Light in lines, edges and spots; .03 to .4 on the average is good
            HOW THEY ADD UP: colour = body*#body + hot*#hot + gem*#gem, lit like cloth, then clear lets that much of the water behind through, then glow*#hot and spark*#gem are added as light, whatever the shade. So hot paints and glow shines, both in #hot; gem paints and spark shines, both in #gem
            HOW FINE: a skin has 128 dots across u and 128 along v (a long part up to eight times that along it, two or three plain parts alone twice as many both ways). A line thinner than one dot breaks into dashes: line(u*N, w) wants w above N/250, so u*20 takes .08
            SKINS: each part is one, or up to 4 if its skin uses k, r1, r2 or r3. At most ${MOST.tiles} in all. So many copies share four skins, painted for four of the k from first to last
  skin      {thin, lines}: one skin for all parts. A "material" is only this, for others to wear
  company   {count to ${MOST.company}, seconds, face: way | out | in | same, lines}: x y z in metres for each i (0..n-1), size (a share, 1 if left out), roll (radians about the way it faces), late (0..1: when its loop begins; chance if left out. Give it from x or i and a wave runs through them all). Given: i n r1 r2 r3 w loud. Without it: one alone. y is up. The whole company is turned about the upright axis by chance, so it must look right from every side. All have the same form: they differ in size, colour row, late and place only
            face: way = along its own path | out, in = away from the middle, towards it | same = all alike. w is in both: one loop of body.seconds there, of company.seconds here
  answers   what it hears and how much: {open: [hears, 0..1], glow: [hears, 0..1], hurry: [hears, 0..1], swell: [hears, 0 to .3], beat: 0 to .8}. It can hear ${SOURCES.join(", ")}. open is what drives \`loud\` in your lines, hurry makes the loops run faster, swell makes all of it larger by that share, beat is how bright glow and spark flash with each beat
            loud: how full the song is | burst: a release and the seconds after | gather: the rise before one | low, air: bass, treble | voice: the tune | breath: each phrase | hush: silence | life: how lively the listener wants it
  lives     {home, air, moments, stay: seconds}. home: pass = comes out of the haze, crosses, goes | stand = stays at a place | field = without end, everywhere round us: the company comes again every 60 m, so spread x, y and z each from -28 to 28 | lead = round the jellyfish
            air and moments are lists, ["any"] or some of: air ${AIR.join(", ")} | moments ${MOMENTS.join(", ")}
  meets     {skins: ["any"] or ids it may wear, companies: whose ways it may go in, bodies: for a material, who may wear it, never: ids}. Name only those you have filmed it with: --with FILE.json as skin, or as company

LINES are \`name = sum\`, one after the other; each may use the names above it. + - * / ^ < > ( ) numbers, pi, tau, and:
${Object.entries(WORDS).map(([k, [a, b, price]]) => `  ${k.padEnd(7)} ${SAY[k] ?? `takes ${a}`}${price > 5 ? ` [costs ${price}]` : ""}`).join("\n")}

MAY BE LEFT OUT: company, answers.glow, hurry, swell and beat, meets, rare, and in a part copies (1), as ("sheet"), thin (.7)

WHAT IS REFUSED: w that is not inside sin or cos times a whole number up to 4 (6 in company; a thing that turns round and round is cos(w + tau*k/n), sin(w + tau*k/n)) | more than ${MOST.points} points or ${MOST.tiles} skins (one that uses k or r1 counts up to 4) |
  a flat thing | a thing whose shape or company the music does not move (8 % of its size at least) | a blot of light | a copy: ${NEW} is the least distance from everything there is, and new paint does not count. It weighs the form quiet and loud, the outline from seven sides, how much it moves, and the company. If it says "again" for a thing that looks new, give it a company, another stance or another way of opening
THERE ARE ALREADY: ${others.map(d => `${d.id} (${d.about.split(/[.:] /)[0]})`).join(" | ")}
THE SKETCH shows one of them, in its first colours, five times: quiet, half, loud, loud from behind, loud and close. It is fitted to its frame, so size is only seen in the film, and the shares named under "outline" are of that frame, not of a phone's picture. The first two and the third are at 0, .3 and .1 of the loop: that much of the difference between them is w and not the music. It shows no company, no movement and no answer to a beat. The pictures without --sketch do.
${Object.keys(held).length ? `THESE WAIT IN scripts/kit/held, and this is what each still needs. To mend one is as good as a new one:
${Object.entries(held).map(([id, needs]) => `  ${id}: ${needs}`).join("\n")}
` : ""}WHAT IS GOOD: one idea that can be said in a sentence and seen in a second. Something it does when the song opens that nobody expects. Nothing from an aquarium. Uncanny as in a dream, never horror: no staring eyes, no wounds. Few parts, each with a reason.

IT MUST BELONG TO THE WORLD. The first walking chairs were known at once and passed every number, and yet looked like plastic furniture laid over the picture. What made them so, and what made them good:
  NO EVEN GLOW. They had "glow = .3" all over. That is light which comes from nowhere: it fills the shade, and the shape goes flat. Leave body without glow. Put light where it has a reason: rims, veins, tips, knots, a seam (smooth(.88, .98, v) for a rim, line(u*20, .07) for veins), at .1 to .3 for wide things and up to 1 for thin ones
  SOMETHING RUNS THROUGH THE SKIN. An empty face is plastic. Give each part one drawing that follows its growth: veins from the middle outwards, grain along a stem with a little sin(v*17) in it, folds along a cloth. Not two that cross: a net looks like wire, and a grid like a tablecloth. Faint (spark .04 to .16): bright lines drown the shape
  COLOUR WANDERS from body to hot along the part (body = 1 - .5*v*v, hot = .5*v*v). One even colour is a toy. body in deep, full hues that take the light of the water, pale ones look pasted on. gem near hot for veins, near white only for small bright things. A cool gem over a warm hot turns green
  LIGHT COMES THROUGH what is thin: thin .85 to 1, clear about .2. More clear than .4 and only the veins are left
  GROWN, NOT BUILT. What stands round it is stems, petals, folds. Bend a leg twice, let it taper, bring it out of the seat with a thicker root, let the edge of a sheet wave (r0*(1 + .07*cos(a*5))). No box, no straight bar, no flat board
  ITS EVENT IS LARGE. The first zipper opened by a hand, and all one saw was cloth. What happens at the loud should take half of its body, be the brightest thing in it, and show a little already in the quiet, so that one waits for it. A hole cannot be cut into the world, but a lit sheet just behind an opening is another place to the eye
  ITS FRONT is what the sketch shows: +z. What stands (home stand, face same) arrives with it towards the lens
  FEW AND APART. Ten chairs with four long legs were a tangle, six are a procession

ONE THAT PASSED:
${JSON.stringify(example, null, 1)}`
