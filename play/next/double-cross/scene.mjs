// The whole picture of a match, drawn by the graphics card. It only ever
// looks at the match. What it remembers for itself (which way a little
// fish faces, its colour) never goes back into the rules.
import { W, H, TAU, clamp, mix } from "../../kit/run.mjs";
import { LAST, LEVELS, SNAP as N } from "./rules.mjs";
import { BEATEN, STILL, VIOLET } from "./evening.mjs";
import { arrived, curled, freed, ripe, scored } from "./sight.mjs";
import { seen, under } from "../../kit/moment.mjs";
import { ended, runs } from "./last.mjs";
import { programs, rows } from "./gl.mjs";
import { createPace } from "./pace.mjs";
import { strand, trace, MOST } from "./ribbon.mjs";
import { PLACE, heard, rule } from "./drawing.mjs";
import * as lagoon from "./lagoon.mjs";
import { wake, shine, spill } from "./wash.mjs";
import { BILL, JOINT, MANY, fry, grid, swimmer } from "./creature.mjs";
import { ARROW, BAR, CUT, RING, SPARK, TOUCH, letter, mark, sheet } from "./mark.mjs";

const MAP = [200, 380], LAND = [800, 1520], WAVES = 256;
const EDGE = 12, STRANDS = 10, FANS = 6000, FISH = 96, MARKS = 256, LETTERS = 60;
const FINEST = [2, 1.5, 1];
const WHOLE = { near: 1, x: 0, y: 0 }; // The picture that shows all of the water.
const EMPTY = 130; // How long an empty ring must be to be told from a turn on the spot.
const SHUT = .5, HOME = .5, LAND_ = j => SHUT + .022 * j + HOME; // Seconds: the ring closes, the catch swims to its bar.
const square = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
const soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const spin = a => Math.atan2(Math.sin(a), Math.cos(a));

// The two bars of the score. Both grow from the outside to the 21 between them.
export const BARS = { y: 59, from: 17, half: 83 };
export const barX = (side, part) => { const x = BARS.from + 2 * BARS.half * part; return side ? W - x : x; };
// Where the water beside a catch is free for its number and a word under it: nobody swims there, and nobody was caught there.
export function free({ catch: caught, x, y }, needles) {
  const midX = caught.reduce((n, f) => n + f.x, 0) / caught.length, midY = caught.reduce((n, f) => n + f.y, 0) / caught.length; let best = null;
  for (let i = 0; i < 12; i++) {
    const q = { x: clamp(midX + 92 * Math.cos(i * TAU / 12), 76, W - 76), y: clamp(midY + 92 * Math.sin(i * TAU / 12), N.top + 24, N.bottom - 60) };
    const room = Math.min(90, Math.hypot(q.x - midX, q.y + 14 - midY), ...[{ x, y }, ...needles].map(p => Math.hypot((q.x - p.x) * .7, q.y + 14 - p.y)));
    if (!best || room > best.room) best = { ...q, room };
  }
  return best;
}

// How far the loose ends of a broken line have sprung open. calm: they open once, and do not whip.
export const springs = (age, calm) => age <= 0 ? 0 : 1 - Math.exp(-age * 13) * (calm ? 1 : Math.cos(age * 17));
export function createScene(canvas, paper) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const inks = programs(gl, { ...lagoon.painted, water: lagoon.water, wake, shine, spill, swimmer, fry, mark, letter });
  const strips = rows(gl, 3, STRANDS * (MOST * 2 + 2) * EDGE), fans = rows(gl, 1, FANS * 4);
  const shoal = rows(gl, 2, FISH * 8, square), signs = rows(gl, 2, MARKS * 8, square), words = rows(gl, 3, LETTERS * 12, square);
  const bodies = rows(gl, 1, 16, grid()), empty = gl.createVertexArray();

  const edge = new Float32Array(STRANDS * (MOST * 2 + 2) * EDGE), fan = new Float32Array(FANS * 4);
  const fish = new Float32Array(FISH * 8), sign = new Float32Array(MARKS * 8), word = new Float32Array(LETTERS * 12);
  const spine = new Float32Array(MANY * 28), kind = new Float32Array(MANY * 4), coat = new Float32Array(MANY * 4);
  const line = strand(), pools = Array.from({ length: 12 }, () => new Float32Array(4));
  const face = new Float32Array(FISH), hue = new Float32Array(FISH), known = new Uint8Array(FISH);
  let edges = 0, corners = 0, fishes = 0, signs_ = 0, letters = 0, swimmers = 0, areas = 0, glass = 0;
  let land, waves, glow, map, page, cuts, digit, match = null, painted = false;
  let tier = 0, wanted = 1, ask = false, asking = null, since = 0;
  const pace = createPace();

  function texture(w, h, wrap, small) {
    const id = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return id;
  }
  function target(id) {
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0);
    return frame;
  }
  function paint() {
    land = texture(LAND[0], LAND[1], gl.CLAMP_TO_EDGE, gl.LINEAR);
    waves = texture(WAVES, WAVES, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    glow = texture(MAP[0], MAP[1], gl.CLAMP_TO_EDGE, gl.LINEAR);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    for (const [name, id, w, h] of [["land", land, ...LAND], ["waves", waves, WAVES, WAVES]]) {
      const frame = target(id);
      gl.viewport(0, 0, w, h);
      inks.use(name);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteFramebuffer(frame);
    }
    gl.bindTexture(gl.TEXTURE_2D, waves);
    gl.generateMipmap(gl.TEXTURE_2D);
    map = target(glow);
    const mask = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, mask);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.STENCIL_INDEX8, ...MAP);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, mask);
    cuts = sheet(paper);
    digit = Array.from({ length: 10 }, (_, i) => cuts.get(String(i)));
    page = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, page);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    painted = true;
  }

  // A ring that has closed is pulled together around its catch.
  let pull = 0, midX = 0, midY = 0, turnC = 1, turnS = 0;
  function gather(e, age, calm) {
    midX = e.x; midY = e.y;
    if (e.catch.length) {
      midX = midY = 0;
      for (let i = 0; i < e.catch.length; i++) { midX += e.catch[i].x; midY += e.catch[i].y; }
      midX /= e.catch.length; midY /= e.catch.length;
    }
    pull = clamp((age - .1) / (SHUT - .1), 0, 1) ** 2 * .97; // An empty one is reeled in to the place of the crossing.
    const a = calm ? 0 : pull * pull * 1.5 * (e.side ? -1 : 1);
    turnC = Math.cos(a); turnS = Math.sin(a);
  }
  const loose = () => { pull = 0; turnC = 1; turnS = 0; };
  const pulledX = (x, y) => pull ? midX + (1 - pull) * ((x - midX) * turnC - (y - midY) * turnS) : x;
  const pulledY = (x, y) => pull ? midY + (1 - pull) * ((x - midX) * turnS + (y - midY) * turnC) : y;

  // One side of a ribbon, then the other. Doubled ends keep ribbons apart.
  function corner(i, v, side, solid, lit, whole, stay, wide) {
    const at = edges++ * EDGE, x = line.x[i], y = line.y[i], d = line.d[i];
    edge[at] = pulledX(x, y); edge[at + 1] = pulledY(x, y);
    edge[at + 2] = line.nx[i] * turnC - line.ny[i] * turnS;
    edge[at + 3] = line.nx[i] * turnS + line.ny[i] * turnC;
    edge[at + 4] = v;
    edge[at + 5] = whole ? 200 : Math.max(line.first, line.last) - d;
    edge[at + 6] = whole ? 900 : d - Math.min(line.first, line.last) + stay;
    edge[at + 7] = d;
    edge[at + 8] = side; edge[at + 9] = solid; edge[at + 10] = lit; edge[at + 11] = wide;
  }
  // whole: a closed ring or a dead piece, which no longer ends in a tail. Only a line in play burns, and lit() says how much of that is seen.
  let burns = 1;
  function ribbon(points, side, solid, from, whole, stay = 0, wide = 0) {
    trace(points, line);
    if (line.n < 2 || edges + line.n * 2 + 2 > edge.length / EDGE) return;
    const low = Math.min(line.first, line.last), high = Math.max(line.first, line.last);
    for (let i = 0; i < line.n; i++) {
      const lit = line.d[i] >= from ? 1 : 0, w = whole ? wide : burns * ripe(low, high, line.d[i]);
      if (!i) corner(i, -1, side, solid, lit, whole, stay, w);
      corner(i, -1, side, solid, lit, whole, stay, w);
      corner(i, 1, side, solid, lit, whole, stay, w);
      if (i === line.n - 1) corner(i, 1, side, solid, lit, whole, stay, w);
    }
  }
  function area(points, from, side, bright) {
    const n = points.length - from;
    if (n < 3 || areas === pools.length || corners + n > FANS) return;
    const a = pools[areas++];
    a[0] = corners; a[1] = n; a[2] = side; a[3] = bright;
    for (let i = from; i < points.length; i++) {
      const p = points[i], at = corners++ * 4;
      fan[at] = pulledX(p.x, p.y); fan[at + 1] = pulledY(p.x, p.y);
    }
  }
  function put(what, x, y, size, angle, side, solid, own) {
    if (signs_ === MARKS || solid <= 0) return;
    const at = signs_++ * 8;
    sign[at] = x; sign[at + 1] = y; sign[at + 2] = size; sign[at + 3] = angle;
    sign[at + 4] = what; sign[at + 5] = side; sign[at + 6] = solid; sign[at + 7] = own;
  }
  function little(x, y, a, size, stroke, light, solid) {
    if (fishes === FISH || size <= 0) return;
    const at = fishes++ * 8;
    fish[at] = x; fish[at + 1] = y; fish[at + 2] = a; fish[at + 3] = size;
    fish[at + 4] = stroke; fish[at + 5] = 0; fish[at + 6] = light; fish[at + 7] = solid;
  }
  function creature(x, y, bend, angle, side, solid, stroke, speed, scars = 0, size = 1, hot = 0) {
    if (swimmers === MANY) return;
    for (let i = 0; i < 7; i++) {
      const a = (bend ? bend[i] : angle) + Math.sin(stroke - i) * (i / 6) ** 2 * (.2 + .3 * speed);
      const dx = Math.cos(a), dy = Math.sin(a), at = (swimmers * 7 + i) * 4;
      if (i) { x -= dx * size * (i === 1 ? BILL : JOINT); y -= dy * size * (i === 1 ? BILL : JOINT); }
      spine[at] = x; spine[at + 1] = y; spine[at + 2] = dx; spine[at + 3] = dy;
    }
    const at = swimmers++ * 4;
    coat[at] = size; coat[at + 1] = scars; coat[at + 2] = hot;
    kind[at] = side; kind[at + 1] = solid; kind[at + 2] = stroke; kind[at + 3] = speed;
  }
  function glyph(c, x, y, w, h, side, solid) {
    if (letters === LETTERS || solid <= 0) return;
    const at = letters++ * 12;
    word[at] = x; word[at + 1] = y; word[at + 2] = w; word[at + 3] = h;
    word[at + 4] = c.x; word[at + 5] = c.y; word[at + 6] = c.w; word[at + 7] = c.h;
    const warm = side === 1, plain = side === 2, dark = side === 3, gold = side === 4, bright = side === 5;
    word[at + 8] = dark ? .045 : warm || gold || bright ? 1 : plain ? .90 : .74;
    word[at + 9] = dark ? .04 : bright ? 1 : warm ? .62 : gold ? .91 : plain ? .86 : .98;
    word[at + 10] = dark ? .11 : warm ? .47 : gold ? .54 : plain ? .90 : 1;
    word[at + 11] = solid;
  }
  // Size is the height of a capital M box. Returns the next place to write.
  function type(c, x, y, size, side, solid) {
    const h = size * 72 / 52 / 2, w = h * c.room;
    glyph(c, x + c.wide * size / 2, y, w, h, side, solid);
    return x + c.wide * size;
  }
  const say = (text, x, y, size, side, solid) => type(cuts.get(text), x - cuts.get(text).wide * size / 2, y, size, side, solid);
  function number(n, x, y, size, side, solid, plus) {
    const ten = Math.floor(n / 10) % 10, one = n % 10;
    let wide = digit[one].wide + (n > 9 ? digit[ten].wide : 0) + (plus ? cuts.get("+").wide : 0);
    x -= wide * size / 2;
    if (plus) x = type(cuts.get("+"), x, y, size, side, solid);
    if (n > 9) x = type(digit[ten], x, y, size, side, solid);
    type(digit[one], x, y, size, side, solid);
  }

  // Words and numbers in one line, with their shadow. A space stands before each, but not before a sign.
  function line_(parts, x, y, size, side, solid = .95) {
    const all = parts.flatMap(q => typeof q === "number" ? [...String(q)].map((c, i) => [cuts.get(c), i ? 0 : .3]) : [[cuts.get(q), q === "!" ? .02 : .3]]); all[0][1] = 0;
    const wide = all.reduce((sum, [c, gap]) => sum + c.wide + gap, 0) * size, start = x - wide / 2, off = Math.min(2, size / 18);
    for (const [o, ink, a] of [[off, 3, solid * .8], [0, side, solid]]) { let x = start + o; for (const [c, gap] of all) x = type(c, x + gap * size, y + o, size, ink, a); }
  }

  // What was won on the water, the cut that decided most, what it came to, and Red, who shows what comes next.
  function closes(it, t, says) {
    it = heard(it, says);
    for (const q of [...it.lines, ...it.rope.lines]) {
      if (q.fill) area(q.line, 0, q.side, q.fill * q.solid);
      // No ribbon is longer than its share, so a long ring takes several.
      const { line } = q, most = (MOST - 4) * 2;
      for (let i = 0; i < line.length - 1;) { let j = i + 1; while (j < line.length - 1 && line[j + 1].d - line[i].d < most) j++; ribbon(line.slice(i, j + 1), q.side, q.solid, Infinity, true, 0, q.fire); i = j; }
    }
    for (const f of it.fish) little(f.x, f.y, Math.atan2(f.vy, f.vx), 1.15, f.id * 1.7 + t * 7, f.side === null ? 0 : f.side ? 1 : -1, f.solid);
    for (const q of it.rope.open) put(RING, q.x, q.y, q.size, 0, 0, .75 * q.show, .8);
    for (const q of it.sparks) put(SPARK, q.x, q.y, q.size, 0, q.side, 1, 0);
    const { red, cut, touch } = it, won = it.winner === 0, ink = it.winner === null ? 2 : it.news ? 4 : it.winner; // What was won is ice, the biggest win is gold.
    if (cut) line_(cut.took ? [cut.by ? "Red took" : "You took", cut.fish, "fish!"] : cut.by ? ["Red cut", cut.fish, "fish!"] : ["You cut", cut.fish, "!"], 200, PLACE.cut.words, 25, cut.by, cut.show);
    if (it.crown) { line_([BEATEN], 200, PLACE.result, 38, 4, it.words); line_(["Won by", it.lead], 200, PLACE.score, 20, 0, it.second); }
    else line_(it.winner === null ? ["Draw"] : [won ? "Won by" : "Red won by", it.lead], 200, PLACE.result, 40, ink, it.words);
    if (!it.crown) { for (const i of [0, 1]) line_([it.score[i]], i ? 232 : 168, PLACE.score, 26, i, it.words); line_([":"], 200, PLACE.score - 1, 24, 2, it.words * .8); }
    if (it.news) { line_(["Your biggest win!"], 200, PLACE.best, 23, 4, it.second); for (let i = 0; i < 10; i++) { const a = (i % 2) * Math.PI + ((i >> 1) - 2) * .36; put(SPARK, 200 + (122 + 34 * it.second) * Math.cos(a), PLACE.result - 8 + (34 + 14 * it.second) * Math.sin(a), 13 + 5 * Math.sin(t * 4 + i * 2), 0, 2, it.second * .9, 0); } }
    else if (it.best) line_(["Your biggest win", ":", it.best], 200, PLACE.best, 17, 2, it.second * .8);
    if (red) {
      const stroke = t * 5 + (1 - red.swims) * 14, bend = Array.from({ length: 7 }, (_, i) => -.62 * red.turn * (1 - i / 6) ** 2);
      creature(red.x, red.y, bend, 0, 1, red.show, stroke, .25 + .75 * red.swims, red.scars, red.size, red.hot);
      if (red.hot) put(SPARK, red.x - 31 * red.size, red.y, 90 * red.hot, 0, 0, red.hot * .8, 0);
    }
    if (it.tells) line_(["Red remembers."], PLACE.says.x, PLACE.says.y, 18, 1, it.tells);
    if (says) says.text.split("\n").forEach((text, i) => line_([text], 200, rule(it)[i], i ? 32 : 38, 5, says.show));
    const { x, y } = PLACE.touch, beat = .5 + .5 * Math.sin(t * 4.2);
    if (touch) { put(SPARK, x, y, 62 + 8 * beat, 0, 2, touch * .75, 0); put(TOUCH, x, y, 16 - 2.5 * beat, 0, 2, touch, 0); put(RING, x, y, 18 + 12 * beat, 0, 2, touch * (1 - beat), 2.2); line_(["Again"], x, PLACE.again, 31, 4, touch); }
  }

  function names(it, t) {
    for (const q of it.lines) { if (q.fill) area(q.line, 0, q.side, q.fill); ribbon(q.line, q.side, q.solid, Infinity, true, 0, q.fire); }
    for (const f of it.fish) little(f.x, f.y, f.a, f.size, f.x + t * 7, f.side === null ? 0 : f.side ? 1 : -1, f.solid);
    for (const q of it.sparks) put(SPARK, q.x, q.y, q.size, 0, q.side, q.solid, 0);
  }

  function shoaling(s, look, dt, t, solid) {
    const need = s.needles, loose_ = freed(look.effects, look.clock);
    for (let i = 0; i < s.fish.length; i++) {
      const f = s.fish[i], id = f.id % FISH;
      let a = Math.atan2(f.vy, f.vx) + .34 * Math.sin(t * .9 + f.x * .012 + f.y * .017), scare = 0;
      for (let j = 0; j < 2; j++) {
        const n = need[j], dx = f.x - n.x, dy = f.y - n.y, near = 1 - Math.hypot(dx, dy) / 62;
        if (near > scare && n.speed > 25) { scare = near; a = Math.atan2(dy, dx); }
      }
      if (!known[id]) { face[id] = a; hue[id] = 0; known[id] = 1; }
      const turn = spin(a - face[id]) * (1 - Math.exp(-dt * (3 + 16 * scare)));
      face[id] = spin(face[id] + turn);
      // A dart to the side is for the eye only, and stays under three units.
      const dart = scare * 2.6;
      // Whoever would get it now gives it a colour, which comes and goes softly.
      const side = look.whose?.get(f.id), goal = side === undefined ? 0 : side ? 1 : -1;
      hue[id] += (goal - hue[id]) * (1 - Math.exp(-dt * 14));
      // When a line has been cut its fish leap up, gold again, each out of a ring of its own.
      const free_ = loose_.get(f.id), up = free_ === undefined ? 0 : Math.sin(free_ * Math.PI), late = f.id >= LAST;
      if (up) put(RING, f.x, f.y, 7 + 13 * free_, 0, 2, (1 - free_) * 1.0, 1.8);
      little(f.x + Math.cos(a) * dart, f.y + Math.sin(a) * dart - (look.calm ? 0 : 9 * up), face[id], (late ? 1.4 * soft(0, .5, s.t - (N.seconds - N.late)) : 1) + .7 * up, f.id * 1.7 + t * (9 + scare * 16 + 20 * up), hue[id], solid * (look.title?.dim(f.y) ?? 1));
    }
  }

  // Red is about to cut a line: a blade across it at the place, and arrows on Red's way there.
  function warning(s, m, t) {
    const n = s.needles[m.side], dx = m.x - n.x, dy = m.y - n.y, far = Math.hypot(dx, dy), a = Math.atan2(dy, dx), beat = 2.5 * Math.sin(t * (6 + 8 * m.sure));
    for (let d = 24 + t * 40 % 15; d < far - 22; d += 15) put(ARROW, n.x + dx * d / far, n.y + dy * d / far, 6.5, a, 1, m.show * soft(20, 34, d) * soft(far - 20, far - 32, d), 0);
    put(CUT, m.x, m.y, 30 + beat, m.along, m.side, m.show, m.sure);
  }

  // A broken line. The rules drop the old piece at once. In the picture both loose ends spring apart and curl up,
  // each on its own side, and the old piece burns away from the break to its end. Its owner tumbles until the
  // rules let him swim again. Light runs along the line of whoever swam through.
  const tumbling = [0, 0], broken = [null, null];
  // Bubbles rise from whoever has lost something. p: how far, 0 to 1, again and again.
  function bubbles(n, side, time, solid) { for (let i = 0; i < 7; i++) { const p = (time * 1.5 + i / 7) % 1; put(RING, n.x - 20 * Math.cos(n.angle) + 24 * Math.sin(i * 2.4 + 1), n.y - 20 * Math.sin(n.angle) + 14 * Math.cos(i * 1.9) - 34 * p, 3.5 + i % 3 * 2, 0, side, solid * Math.sin(p * Math.PI), 1.3); } }
  function broke(e, age, s, t, calm) {
    const swing = calm ? 0 : age, last = e.dead.at(-1).d, first = e.dead[0].d, eaten = soft(.3, 1.15, age) * (last - first), rest = e.dead.filter(p => p.d <= last - eaten);
    if (rest.length > 2 && age < 1.15) {
      const shape = curled(rest, true, springs(age, calm), e.turn), tip = shape.at(-1);
      ribbon(shape, e.side, 1 - .45 * soft(.2, 1.1, age), age < .3 ? -1 : Infinity, true, 0, .5 * (1 - soft(0, .5, age)));
      put(SPARK, tip.x, tip.y, 20, 0, e.side, .95, 0);
      for (let i = 1; i < 5; i++) { const p = rest.at(-1 - Math.min(rest.length - 1, i * 5)); put(SPARK, p.x + 7 * Math.sin(i * 9 + swing * 11), p.y + 7 * Math.cos(i * 5 + swing * 13), 9 - i, 0, e.side, .7, 0); }
    }
    if (age < .5) { put(SPARK, e.x, e.y, 46 * (1 - age / .5) + 10, 0, 2, 1 - soft(.2, .5, age), 0); put(RING, e.x, e.y, 10 + 95 * age, 0, 2, 1 - age / .5, 2.6); }
    const lost = s.needles[e.side], won = s.needles[e.by];
    if (age < .95) bubbles(lost, e.side, age, .95);
    if (age < .9) { const p = age / .9; put(SPARK, won.x - 14 * Math.cos(won.angle), won.y - 14 * Math.sin(won.angle), 54 * (1 - p * .5), 0, e.by, .8 * (1 - p), 0); }
  }

  // The last touch: a flash where it was, and light that runs once round the ring to both sides.
  function strikes({ deed: e, strike: p }) {
    if (p >= 1) return; const a = 1 - soft(.6, 1, p);
    put(SPARK, e.x, e.y, 60 + 70 * p, 0, 2, a, 0); put(RING, e.x, e.y, 10 + 90 * p, 0, 2, a, 4 * (1 - p) + 1);
    for (let i = 0; i < 9; i++) for (const q of runs(e, clamp(p - i * .035, 0, 1))) put(SPARK, q.x, q.y, 30 - 2.4 * i, 0, 2, a * (1 - i / 10), 0);
  }
  // The number of the last touch, on the glass and not in the water. What has become enough is gold.
  function counts({ n, x, y, size, show, gold, beat, burst }) {
    if (show <= 0) return; const figures = [...String(n)].map(c => cuts.get("big" + c)), wide = figures.reduce((sum, c) => sum + c.wide, 0) * size;
    put(SPARK, x, y, size * (1.1 + .5 * burst), 0, gold ? 2 : 0, show * (.25 + .15 * beat + .25 * burst), 0); if (burst) put(RING, x, y, size * (1.7 - burst), 0, 2, show * burst, 5 * burst + 1);
    for (const [o, side, a] of [[size / 22, 3, .85], [0, gold ? 4 : 0, 1]]) { let from = x - wide / 2 + o; for (const c of figures) from = type(c, from, y + o, size, side, show * a); }
  }
  // Fish that leap from their place to the number.
  function leaps({ deed: e, number: q, gain, view }, clock, from, own) {
    const to = under(view, q);
    for (let j = 0; j < e.catch.length; j++) {
      const p = gain(j); if (p <= 0 || p >= 1) continue; const a = from(e.catch[j]), way = j % 2 ? 1 : -1, at = p => { const g = p * p * (3 - 2 * p), up = Math.sin(p * Math.PI) * (20 + j % 3 * 9); return [mix(a.x, to.x, g) + way * up * .6, mix(a.y, to.y, g) - up]; };
      for (let k = 0; k < 4; k++) { const f = clamp(p - k * .07, 0, 1), [x, y] = at(f), [nextX, nextY] = at(f + .02); put(SPARK, x, y, 12 - k * 2, 0, e.side, (1 - k * .22) * .95, 0); if (!k) little(x, y, Math.atan2(nextY - y, nextX - x), 1.35, clock * 30 + j, own, 1); }
    }
  }

  // A crossing where the line holds: it rings, and light runs out from there.
  function held(e, age) {
    if (age > .5) return; const p = age / .5, a = 1 - p;
    put(SPARK, e.x, e.y, 13 + 12 * p, 0, e.by, a, 0); put(RING, e.x, e.y, 5 + 20 * soft(0, 1, p * 1.2), 0, e.by, a * .95, 2.2 * a + .5); put(RING, e.x, e.y, 3 + 9 * p, 0, 2, a * .7, 1.2);
  }
  // The last school comes up out of a wide ring of light.
  function risen(e, age) {
    if (age > 1.4) return; for (let i = 0; i < 3; i++) { const p = clamp((age - .22 * i) / .9, 0, 1); if (p > 0) put(RING, e.x, e.y, 14 + 62 * p, 0, 2, 1 - p, 3 * (1 - p) + .6); }
    put(SPARK, e.x, e.y, 80 * soft(0, .3, age), 0, 2, .8 * (1 - soft(.3, 1.4, age)), 0);
  }

  function moment(e, age, calm, quiet, look) {
    const caught = e.catch.length;
    gather(e, age, calm);
    const fade = (caught ? 1 : .8) * (1 - soft(SHUT - .06, SHUT + .03, age));
    // What lay before the ring goes too: it runs into the ring from its old end.
    if (e.rest?.length > 2 && age < .5) { const from = e.rest[0].d, gone = from + soft(0, .5, age) * (e.rest.at(-1).d - from), left = e.rest.filter(p => p.d >= gone); loose(); if (left.length > 1) { ribbon(left, e.side, .9, Infinity, true); put(SPARK, left[0].x, left[0].y, 15, 0, e.side, .9, 0); } gather(e, age, calm); }
    if (fade > 0) {
      if (caught) area(e.polygon, 0, e.side, (.62 + .3 * soft(.1, SHUT, age)) * fade);
      for (const path of e.paths) if (path.length > 1) ribbon(path, e.side, fade, caught ? -1 : Infinity, true, 0, caught ? .7 : 0);
    }
    loose();
    if (age < .3) put(RING, e.x, e.y, 8 + 100 * age, 0, e.side, (1 - age / .3) * (caught ? 1 : .5), 2.6);
    if (!caught) { // Nothing was in it: bubbles, and a nought.
      if (e.paths[0].at(-1).d - e.paths[0][0].d < EMPTY) return;
      for (let i = 0; i < 6; i++) { const p = clamp((age - SHUT + .12 - .03 * i) / .55, 0, 1); if (p > 0) put(RING, e.x + 15 * Math.sin(i * 2.4), e.y + 9 * Math.cos(i * 1.9) - 26 * p, 3 + i % 3 * 1.6, 0, e.side, .8 * Math.sin(p * Math.PI), 1.2); }
      // In an evening numbers only say what somebody got.
      if (!quiet) { const show = soft(.1, .22, age) * (1 - soft(.8, 1.05, age)), y = Math.max(N.top + 14, e.y - 30 - 12 * age); const q = seen(look, { x: e.x, y }); number(0, q.x + 1, q.y + 2, 27, 3, show * .7, true); number(0, q.x, q.y, 27, 2, show * .8, true); }
      return;
    }
    if (age > SHUT - .08 && age < SHUT + .35) {
      const p = (age - SHUT + .08) / .43;
      put(SPARK, midX, midY, 26 + 26 * p, 0, e.side, 1 - p, 0);
      put(RING, midX, midY, 6 + 50 * p, 0, e.side, 1 - p, 2.4 * (1 - p) + .6);
    }
  }
  // A cut took the fish of the other's ring: the ring lights up in the colour of whoever cut, and in it the fish leap and turn to that colour.
  // Then they stream out where the line was cut, and on to their new side. The place in the middle of the way is the gap.
  function taken(e, age, s, calm, last) {
    const own = e.side ? 1 : -1, light = soft(0, .08, age) * (1 - soft(.3, .62, age)); if (light > 0) area(e.polygon, 0, e.side, .55 * light);
    for (let j = 0; j < e.catch.length; j++) {
      const f = e.catch[j], late = SHUT + .022 * j, a = Math.atan2(f.vy, f.vx), up = calm ? 0 : Math.sin(clamp((age - .012 * j) / .42, 0, 1) * Math.PI), turned = mix(hue[f.id % FISH], own, soft(.05, .28, age));
      if (age < late) {
        if (age < .5) put(RING, f.x, f.y, 7 + 26 * age, 0, e.side, 1 - 2 * age, 1.8);
        little(f.x, f.y - 9 * up, a + spin(Math.atan2(e.y - f.y, e.x - f.x) - a) * soft(.25, .5, age), 1.12 + .7 * up, age * 40 + j, turned, 1); continue;
      }
      if (last) { if (!last.gain(j)) little(f.x, f.y, a + spin(Math.atan2(e.y - f.y, e.x - f.x) - a), 1.12, age * 40 + j, turned, 1); continue; } // From here on it leaps to the number.
      const p = (age - late) / HOME; if (p >= 1) continue;
      const tx = barX(e.side, clamp((s.score[e.side] - e.catch.length + j + 1) / N.goal, 0, 1)), ty = BARS.y, mx = 2 * e.x - (f.x + tx) / 2, my = 2 * e.y - (f.y + ty) / 2;
      const at = q => [(1 - q) ** 2 * f.x + 2 * q * (1 - q) * mx + q * q * tx, (1 - q) ** 2 * f.y + 2 * q * (1 - q) * my + q * q * ty];
      for (let k = 0; k < 4; k++) {
        const q = clamp(p - k * .05, 0, 1), [x, y] = at(q), [nextX, nextY] = at(q + .02); put(SPARK, x, y, 11 - k * 2, 0, e.side, (1 - k * .22) * .95, 0);
        if (!k) little(x, y, Math.atan2(nextY - y, nextX - x), 1.12, age * 40 + j, own, 1);
      }
    }
  }
  function haul(e, age, s, calm, quiet, left, look, last) {
    const caught = e.catch.length;
    if (!caught) return;
    const own = e.side ? 1 : -1;
    if (e.kind === "prize") taken(e, age, s, calm, last); else gather(e, age, calm);
    if (e.kind === "loop") for (let j = 0; j < caught; j++) {
      const f = e.catch[j], late = SHUT + .022 * j, a = Math.atan2(f.vy, f.vx);
      if (age < late) {
        const x = pulledX(f.x, f.y), y = pulledY(f.x, f.y), home = Math.atan2(midY - f.y, midX - f.x);
        little(x, y, a + spin(home - a) * soft(0, .15, age), 1.12 - .2 * pull, age * 40 + j, mix(hue[f.id % FISH], own, soft(0, .16, age)), 1);
        continue;
      }
      if (last) { if (!last.gain(j)) little(midX + 7 * Math.sin(j * 2.4), midY + 7 * Math.cos(j * 1.9), age * 9 + j, 1, age * 40 + j, own, 1); continue; }
      const p = (age - late) / HOME;
      if (p >= 1) continue;
      const tx = barX(e.side, clamp((s.score[e.side] - caught + j + 1) / N.goal, 0, 1)), ty = BARS.y;
      for (let k = 0; k < 4; k++) {
        const at = q => { const g = q * q * (3 - 2 * q); return [midX + (tx - midX) * g + Math.sin(q * Math.PI) * (18 + j % 4 * 9) * (j % 2 ? 1 : -1), midY + (ty - midY) * g]; };
        const q = clamp(p - k * .05, 0, 1), [x, y] = at(q), [nextX, nextY] = at(q + .02);
        put(SPARK, x, y, 11 - k * 2, 0, e.side, (1 - k * .22) * .95, 0);
        if (!k) little(x, y, Math.atan2(nextY - y, nextX - x), 1.12, age * 40 + j, own, 1);
      }
    }
    loose(); if (last) return leaps(last, age, f => e.kind === "prize" ? f : { x: midX, y: midY }, own);
    if (quiet) return;
    const show = soft(.12, .22, age) * (1 - soft(1.0, 1.25, age)) * left; // The drawing of the end needs its place.
    const { x, y } = seen(look, e.spot ?? free(e, s.needles));
    number(caught, x + 1.2, y + 2, 36, 3, show * .75, true);
    number(caught, x, y, 36, e.side, show, true);
  }

  // time_, all: how much is there of the clock, and of the rest.
  function shore(s, effects, clock, waits, quiet, calm, time_ = 1, all = 1, last = null) {
    // What both bars run to: a gold ring that they reach. It beats when somebody is near, and says at the start what it is.
    const near = Math.max(...s.score) >= N.goal - 6 && !s.over, begins = s.t < 2.4, throb = near || begins ? .5 + (calm ? 0 : .5 * Math.sin(clock * 9)) : 0;
    put(RING, W / 2, BARS.y + 1, 16 + 2 * throb, 0, 2, all, 2 + throb); glyph(cuts.get("veil"), W / 2, BARS.y + 1, 17, 17, 3, all); number(N.goal, W / 2, BARS.y + 2, 19, 4, all, false);
    if (s.t && !quiet && !s.over) { const show = 1 - soft(1.9, 2.4, s.t); glyph(cuts.get("veil"), W / 2, 97, 130, 27, 3, show * .8); say("First to 21!", W / 2, 97, 27, 4, show); }
    const time = Math.max(0, Math.ceil(N.seconds - s.t)), late = time <= 5 && !s.over, bright = time_ * (waits ? .55 + .35 * Math.cos(clock * 4) : .9); // A clock that waits for the finger breathes.
    let x = 200 - (digit[0].wide + cuts.get(":").wide + digit[Math.floor(time / 10)].wide + digit[time % 10].wide) * 10;
    x = type(digit[0], x, 34, 20, late ? 1 : 2, bright);
    x = type(cuts.get(":"), x, 33, 20, late ? 1 : 2, bright);
    x = type(digit[Math.floor(time / 10)], x, 34, 20, late ? 1 : 2, bright);
    type(digit[time % 10], x, 34, 20, late ? 1 : 2, bright);
    for (let side = 0; side < 2; side++) {
      let fresh = 0, age = 9;
      for (let i = 0; i < effects.length; i++) {
        const e = effects[i];
        if (e.side === side && e.catch?.length) { fresh = e.catch.length; age = clock - e.at; }
      }
      const score = scored(s, side, last), high = last && s.score[side] === Math.max(...s.score), hit = last?.number && high ? last.number.beat : 1 - soft(.1, .7, age), more = last?.swell ? last.swell * (high ? 13 : 5) : 0;
      number(score, (side ? W - 34 : 34) + 1, 35.5, 27 + 7 * hit + more, 3, .8 * all, false);
      number(score, side ? W - 34 : 34, 34, 27 + 7 * hit + more, side, all, false);
      put(BAR, side ? W - BARS.from - BARS.half : BARS.from + BARS.half, BARS.y, BARS.half, side ? Math.PI : 0, side, all, arrived(s, side, effects, clock, LAND_, last));
    }
  }

  function gatherAll(s, look, dt) {
    const { clock, calm, effects } = look, t = calm ? 0 : clock;
    edges = corners = fishes = signs_ = letters = swimmers = areas = 0; burns = look.burns ?? 1;
    loose();
    if (match !== s) { match = s; known.fill(0); }
    let bright = [Infinity, Infinity]; broken.fill(null); tumbling.fill(0);
    for (const e of effects) if (e.kind === "snap") { const age = clock - e.at; if (age < 1.3 && s.needles[e.side].wake[0].d <= e.dead.at(-1).d + 1) broken[e.side] = e; if (age < .9) bright[e.by] = e.from; if (s.needles[e.side].still > 0) tumbling[e.side] = age; }
    const end = s.over && look.end?.(ended(look)), left = end ? end.left : 1; // How much of the match is still there.
    const last = look.last ?? null, near = last?.view ?? WHOLE, dim = last ? last.dark : 0, beaten = last?.fall ? 1 - s.winner : -1;
    for (let i = 1; i >= 0; i--) if (left && s.needles[i].wake.length > 1) {
      const e = broken[i], age = e ? clock - e.at : 0, back = 1 - soft(.8, 1.3, age);
      ribbon(e ? curled(s.needles[i].wake, false, springs(age, calm) * back, -e.turn) : s.needles[i].wake, i, left * (1 - .55 * dim) * (i === beaten ? 1 - .6 * last.fall : 1), bright[i], false, e ? 900 * back : 0);
    }
    for (let i = 1; i >= 0; i--) {
      const n = s.needles[i], age = tumbling[i], roll = age && !calm ? TAU * soft(0, 1, n.still / (N.still * 120)) : 0;
      if (left && i === beaten) { // Its light goes out, it rolls over and sinks a little.
        const p = last.fall, over = calm ? 0 : p * Math.PI * 1.1; creature(n.x, n.y + 9 * p * !calm, look.spines[i].map((a, j) => a + over + .22 * j * p * !calm), n.angle, i, left * (1 - .62 * p), look.tails[i], 0, look.scars ?? (s.evening ? LEVELS : s.level - 1));
        if (!calm) bubbles(n, i, clock, left * (1 - .5 * p));
      } else if (left) creature(n.x, n.y, roll ? look.spines[i].map((a, j) => a + roll + .16 * j) : look.spines[i], n.angle, i, left * (!age ? 1 : calm ? .74 : .74 + .26 * Math.cos(age * 30)), (calm ? 0 : t * 5) + look.tails[i], n.speed / N.speed, i && !look.practice ? look.scars ?? (s.evening ? LEVELS : s.level - 1) : 0);
    }
    if (left) shoaling(s, look, dt, t, left * (1 - .45 * dim));
    if (look.title) names(look.title, t);
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i], age = clock - e.at;
      const its = last?.number && e === last.deed ? last : null, quiet = look.quiet || e === last?.deed; // The score says it already.
      if (e.kind === "loop") { moment(e, age, calm, quiet || !!s.evening, near); haul(e, age, s, calm, quiet, left, near, its); }
      if (e.kind === "prize") haul(e, age, s, calm, quiet, left, near, its);
      if (e.kind === "snap") broke(e, age, s, t, calm);
      if (e.kind === "hold") held(e, age);
      if (e.kind === "rise") risen(e, age);
    }
    if (left) for (const m of look.marks) warning(s, { ...m, show: m.show * left * (1 - (last?.strike ?? 0)) }, t); // After the last touch nobody cuts any more.
    if (last?.deed && !calm) strikes(last);
    put(SPARK, 211, 82, 15 + 1.2 * Math.sin(t * 5.1) + .8 * Math.sin(t * 8.3), 0, 2, .85, 0); // The lantern of the boat.
    glass = signs_; // What follows lies on the glass, and stays where it is when the picture goes near.
    if (!look.practice) {
      shore(s, effects, clock, !look.started && !calm, look.quiet, calm, left, end?.board, last);
      if (look.level) line_(s.evening ? [VIOLET] : ["Level", s.level], 200, look.title ? 97 : 126, 19, 2);
    }
    if (last?.number) counts(last.number);
    if (end) closes(end, t, look.says);
  }

  function bind(unit, id) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, id); }
  function live(px, shade) {
    let p = inks.use("fry");
    inks.set(p, "px", px); inks.set(p, "shade", shade); inks.set(p, "shift", 0, 0);
    shoal.bind();
    if (fishes) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fishes);
  }
  function rivals(px, shade) {
    const p = inks.use("swimmer");
    inks.set(p, "px", px); inks.set(p, "shade", shade); inks.set(p, "shift", 0, 0);
    inks.many(p, "spine", spine); inks.many(p, "kind", kind); inks.many(p, "coat", coat);
    bodies.bind();
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 192, swimmers);
  }

  // The small picture of light and shadow. The brightest of each wins, so
  // that a tight curl is no brighter than a straight wake.
  function shining(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, map);
    gl.viewport(0, 0, MAP[0], MAP[1]);
    gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.stencilMask(1);
    gl.colorMask(true, true, true, true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
    inks.set(inks.use("shine"), "t", t);
    strips.bind();
    if (edges) gl.drawArrays(gl.TRIANGLE_STRIP, 0, edges);
    if (areas) {
      const p = inks.use("spill");
      fans.bind();
      gl.enable(gl.STENCIL_TEST);
      for (let i = 0; i < areas; i++) {
        const a = pools[i];
        inks.set(p, "taken", a[2], a[3]);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 0, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        gl.drawArrays(gl.TRIANGLE_FAN, a[0], a[1]);
        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
        gl.drawArrays(gl.TRIANGLE_FAN, a[0], a[1]);
      }
      gl.disable(gl.STENCIL_TEST);
    }
    live(2, .75);
    rivals(2, 1);
  }

  function answer() {
    if (!asking) return;
    const done = gl.getSyncParameter(asking, gl.SYNC_STATUS) === gl.SIGNALED;
    // An alarm that rang late can only prove that the card was busy.
    if (!done || performance.now() - since < 19) pace.answer(done);
    gl.deleteSync(asking);
    asking = null;
  }

  return {
    // "waiting" while the browser still compiles, and "late" when that takes too long.
    ready(dt) {
      if (painted) return "ready";
      const now = inks.ready(dt);
      if (now === "ready") paint();
      return now;
    },
    fit(ratio) {
      wanted = ratio;
      const fine = Math.min(ratio, FINEST[tier]);
      canvas.width = Math.round(W * fine);
      canvas.height = Math.round(H * fine);
    },
    get tier() { return tier; },
    pace(gap) {
      if (tier === FINEST.length - 1) return;
      ask = pace.note(gap) && !asking;
      if (pace.drop()) { tier++; this.fit(wanted); }
    },
    draw(s, look, dt) {
      const t = look.calm ? 0 : look.clock % 3600, { near, x: fromX, y: fromY } = look.last?.view ?? WHOLE, px = W / canvas.width / near;
      gatherAll(s, look, dt);
      strips.fill(edge, edges * EDGE);
      shoal.fill(fish, fishes * 8); words.fill(word, letters * 12);
      if (corners) fans.fill(fan, corners * 4);
      shining(t);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // Going near is a bigger picture of which only a part is on the glass.
      const wide = canvas.width * near, high = canvas.height * near, whole = () => gl.viewport(0, 0, canvas.width, canvas.height); if (near > 1) gl.viewport(-fromX / W * wide, canvas.height - high + fromY / H * high, wide, high); else whole();
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
      bind(0, land); bind(1, waves); bind(2, glow);
      let p = inks.use("water");
      inks.texture(p, "land", 0); inks.texture(p, "waves", 1); inks.texture(p, "glow", 2); inks.set(p, "t", t);
      const { x, y, r, was, is } = look.water ?? STILL; inks.set(p, "dusk", x, y, Math.min(r, 9999), is); inks.set(p, "before", was); const deed = look.last?.deed; inks.set(p, "dim", deed?.x ?? 0, deed?.y ?? 0, 60, deed ? .62 * look.last.dark : 0);
      // One slow visit now and then, up one side of the lagoon, then the other.
      const pass = look.calm ? 2 : t % 46 / 19, turn = Math.floor(t / 46) % 2 ? -1 : 1;
      inks.set(p, "ray", pass > 1 ? -999 : 200 + turn * (340 * pass - 290 - 24 * Math.sin(pass * 5)), 690 - 640 * pass, .47 * turn, -.88);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      p = inks.use("wake");
      inks.set(p, "px", px); inks.set(p, "t", t);
      strips.bind();
      if (edges) gl.drawArrays(gl.TRIANGLE_STRIP, 0, edges);
      live(px, 0);
      const marks = (from, to, px) => { if (to <= from) return; signs.fill(from ? sign.subarray(from * 8) : sign, (to - from) * 8); inks.set(inks.use("mark"), "px", px); signs.bind(); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, to - from); };
      if (near === 1) marks(0, signs_, px); else marks(0, glass, px);
      rivals(px, 0);
      if (near > 1) { whole(); marks(glass, signs_, W / canvas.width); }
      bind(0, page);
      inks.texture(inks.use("letter"), "sheet", 0);
      words.bind();
      if (letters) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, letters);
      if (ask) {
        ask = false; since = performance.now();
        asking = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        setTimeout(answer, 14);
      }
    },
  };
}
