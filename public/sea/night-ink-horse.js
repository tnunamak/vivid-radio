// A horse in some fifty strokes, made anew for every picture, so that it can run. Its own measure: the trunk is about one long, it looks to the right, (0, 0) is its middle.
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k
// The run, four moments of it, as angles from straight down, forward is positive: [upper, lower, hand] of a fore leg, [thigh, shank, foot] of a hind leg
const FORE = [[1.45, .25, -.9], [1.15, .95, .75], [.1, .1, .25], [-.45, -1.15, -1.9]], HIND = [[-.72, -1.25, -1.15], [.0, -1.1, -1.5], [1.0, -.15, .15], [.55, -.35, .0]]
const turn = (key, phase, j) => { const f = ((phase % 1) + 1) % 1 * 4, i = Math.floor(f), k = f - i, a = key[(i + 3) % 4][j], b = key[i][j], c = key[(i + 1) % 4][j], d = key[(i + 2) % 4][j]; return b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))) }

/** pen: night-ink-brush.js. x, y, size, lean: where it is. run: how far its run is, in turns. wind: a clock for mane and tail. lift: 0..1 how high the head. */
export function horse(pen, x, y, size, lean, turns, wind, lift) {
  const run = turns - .10 * Math.sin(turns * TAU) // it lingers in the leap
  const co = Math.cos(lean) * size, si = Math.sin(lean) * size, X = (a, b) => x + a * co - b * si, Y = (a, b) => y + a * si + b * co; let seed = .1
  const bow = (ax, ay, bx, by, cx, cy, dx, dy, w0, w1, kind, t0, t1, dry) => pen.put(X(ax, ay), Y(ax, ay), X(bx, by), Y(bx, by), X(cx, cy), Y(cx, cy), X(dx, dy), Y(dx, dy), w0 * size, w1 * size, kind, seed += .137, t0, t1, dry)
  const limb = (ax, ay, dx, dy, w0, w1, t0, t1, dry = 0) => bow(ax, ay, mix(ax, dx, .33), mix(ay, dy, .33), mix(ax, dx, .67), mix(ay, dy, .67), dx, dy, w0, w1, 0, t0, t1, dry)
  const rock = .05 * Math.sin(run * TAU), sx = .34, sy = -.06 + rock, hx = -.38, hy = .0 - rock
  const fore = (phase, far, t) => { const a = turn(FORE, phase, 0), b = turn(FORE, phase, 1), c = turn(FORE, phase, 2), ox = sx - .02 + far * .05, oy = sy - .13, kx = ox + Math.sin(a) * .29, ky = oy - Math.cos(a) * .29, fx = kx + Math.sin(b) * .23, fy = ky - Math.cos(b) * .23, ex = fx + Math.sin(c) * .08, ey = fy - Math.cos(c) * .08
    limb(ox, oy, kx, ky, .088, .038, t, t + .35); limb(kx, ky, fx, fy, .034, .024, t + .3, t + .55); limb(fx, fy, ex, ey, .026, .040, t + .5, t + .7) }
  const hind = (phase, far, t) => { const a = turn(HIND, phase, 0), b = turn(HIND, phase, 1), c = turn(HIND, phase, 2), ox = hx + far * .05, oy = hy - .05, kx = ox + .05 + Math.sin(a) * .26, ky = oy - Math.cos(a) * .26, fx = kx + Math.sin(b) * .30, fy = ky - Math.cos(b) * .30, gx = fx + Math.sin(c) * .24, gy = fy - Math.cos(c) * .24, ex = gx + Math.sin(c + .5) * .08, ey = gy - Math.cos(c + .5) * .08
    limb(ox, oy, kx, ky, .17, .088, t, t + .35); limb(kx, ky, fx, fy, .085, .036, t + .25, t + .55); limb(fx, fy, gx, gy, .034, .025, t + .5, t + .75); limb(gx, gy, ex, ey, .027, .040, t + .7, t + .9); if (!far) { pen.hoofX = X(ex, ey); pen.hoofY = Y(ex, ey) } }
  fore(run + .16, 1, 1.0); hind(run + .20, 1, 1.0)
  // trunk
  bow(hx - .02, hy + .03, -.15, .07, .12, .02, sx + .02, sy + .03, .195, .205, 0, .15, .8, 0); bow(hx + .02, hy - .04, -.12, -.12, .12, -.17, sx, sy - .06, .15, .17, 0, .1, .7, 0)
  // neck and head
  const px = mix(.80, .74, lift), py = mix(.34, .50, lift) + rock, nod = -.62 - .25 * (1 - lift) + rock, mx = px + Math.cos(nod) * .33, my = py + Math.sin(nod) * .33
  bow(sx + .02, sy + .04, sx + .12, sy + .20, px - .18, py - .06, px - .01, py - .02, .185, .072, 0, .6, 1.15, 0); limb(px, py - .015, mix(px, mx, .45), mix(py, my, .45) - .012, .086, .070, 1.0, 1.3); limb(mix(px, mx, .35), mix(py, my, .35), mx, my, .066, .043, 1.15, 1.45)
  for (let i = 0; i < 2; i++) bow(px - .03 + i * .045, py + .05, px - .05 + i * .045, py + .10, px - .03 + i * .05, py + .14, px + i * .05, py + .18, .026, .02, 1, 1.3, 1.5, 0)
  hind(run, 0, .7); fore(run, 0, .8)
  // where the brush ran dry: paper and sun shine through
  bow(hx - .10, hy + .13, -.18, .185, .10, .13, sx - .04, sy + .17, .040, .022, 3, 1.0, 1.7, .80); bow(sx + .13, sy + .08, sx + .22, sy + .20, px - .10, py - .13, px - .01, py - .06, .030, .016, 3, 1.2, 1.8, .85); bow(hx + .16, hy - .14, -.08, -.20, .10, -.235, sx - .10, sy - .16, .030, .020, 3, 1.1, 1.8, .85)
  // mane and tail: long loose hairs of ink
  for (let i = 0; i < 15; i++) { const k = i / 14, cx = mix(px - .02, sx - .02, k), cy = mix(py + .06, sy + .20, k) + .05 * Math.sin(k * 3.1), L = (.30 + .30 * Math.sin(i * 2.4) ** 2), w = Math.sin(wind * 1.5 - i * .5), z = Math.sin(wind * 2.1 - i * .7 - 1.3)
    bow(cx, cy, cx - L * .3, cy + .10 + .03 * w, cx - L * .7, cy + .08 + .08 * w, cx - L, cy + .02 + .15 * z, .050, .028, 1, 1.2 + k * .5, 1.9 + k * .6, .5) }
  for (let i = 0; i < 12; i++) { const k = i / 11 - .5, L = .50 + .36 * Math.sin(i * 1.9 + .6) ** 2, w = Math.sin(wind * 1.25 - i * .28), z = Math.sin(wind * 1.7 - i * .35 - 1.6)
    bow(hx - .15, hy + .11 + k * .07, hx - .16 - L * .30, hy + .36 + k * .22 + .04 * w, hx - .16 - L * .74, hy + .30 + k * .55 + .13 * w, hx - .16 - L, hy + .02 + k * 1.0 + .22 * z, .050, .034, 1, 1.0 + .05 * i, 2.0 + .06 * i, .5) }
}
