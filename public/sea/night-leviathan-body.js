// The shape of the being, once, on the processor: a long hill with a sleeping head, and everything that stands on it or hangs from it.
// Head at -x, tail at +x, the side we see at +z. The shaders (night-leviathan-skin.js) only bend it.
import {built, normals} from "./night-pieces.js"
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const X = [-44, -40, -36, -30, -23, -17, -10, 0, 12, 26, 42, 60, 78, 98, 125]
const TOP = [6.8, 7.7, 8.6, 10.1, 9.7, 7.6, 6.5, 9.0, 12.4, 11.6, 8.2, 4.9, 3.1, 1.7, .12], UNDER = [6, 6.3, 7, 8, 8.4, 8.0, 8.2, 9.8, 11.2, 10.2, 7.4, 4.3, 2.7, 1.5, .1], WIDE = [9.6, 10, 10.4, 10.8, 10.6, 10.0, 10.4, 12.6, 15, 14.2, 10.8, 6.4, 3.7, 1.9, .15]
function along(table, x) { let i = 0; while (i < X.length - 2 && x > X[i + 1]) i++; const k = clamp((x - X[i]) / (X[i + 1] - X[i])), m = j => j <= 0 || j >= X.length - 1 ? 0 : (table[j + 1] - table[j - 1]) / (X[j + 1] - X[j - 1]), h = X[i + 1] - X[i], k2 = k * k, k3 = k2 * k
  return (2 * k3 - 3 * k2 + 1) * table[i] + (k3 - 2 * k2 + k) * h * m(i) + (3 * k2 - 2 * k3) * table[i + 1] + (k3 - k2) * h * m(i + 1) }
const nose = x => { const k = clamp((x + 44) / 13); return Math.sqrt(Math.max(0, 1 - (1 - k) ** 2.3)) }
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t
  const r = d => m(m(hash(i, j, k + d), hash(i + 1, j, k + d), u), m(hash(i, j + 1, k + d), hash(i + 1, j + 1, k + d), u), v); return m(r(0), r(1), w) }
export const EYE_X = -27.5, EYE_Y = -.6
const signed = (v, p) => Math.sign(v) * Math.abs(v) ** p
// A point of the skin: x along, a round (0 towards us, a quarter turn is the top).
export function skin(x, a) {
  const c = Math.cos(a), s = Math.sin(a), n = nose(x), up = s > 0, top = along(TOP, x) * n, under = along(UNDER, x) * n, wide = along(WIDE, x) * n
  let z = signed(c, up ? .78 : .9) * wide, y = signed(s, up ? .86 : .95) * (up ? top : under)
  const back = smooth(-18, 4, x), low = smooth(.1, -.8, s), crag = noise(x * .21, a * 2.2, 3.7) - .5, fine = noise(x * .63, a * 5.1, 9.1) - .5, k = 1 + (crag * .22 + fine * .07) * (.35 + .65 * back) * (1 - .5 * smooth(.3, 1, s)) * smooth(125, 70, x) + low * .30 * (noise(x * .34, z * .25, 5.) - .35) * back
  y *= k; z *= k
  if (s < 0) y -= low * (1.5 + 7.5 * smooth(-20, 2, x) * smooth(74, 44, x)) * Math.max(0, noise(x * .31 + 3, z * .22, 8.) - .42) * 2.2 // rags of rock below
  if (c > 0) { const d = Math.hypot((x - EYE_X) / 5.2, (y - EYE_Y) / 3.9), brow = Math.exp(-(((y - EYE_Y - 4.3 + .05 * (x - EYE_X) ** 2) / 1.3) ** 2) - ((x - EYE_X) / 7) ** 2); z += 1.15 * Math.exp(-d * d * 1.3) + .75 * brow }
  // a long closed mouth that smiles a little in its sleep, and a nostril: from afar a crack in the rock and a hollow
  if (x < -18) { const lip = -4.1 + .012 * (x + 35) ** 2 - .03 * (x + 35), cut = Math.exp(-(((y - lip) / .42) ** 2)) * smooth(-20.5, -24, x), low2 = smooth(lip + .3, lip - 1.2, y) * smooth(-21, -28, x), hole = Math.exp(-(((x + 41.3) / .9) ** 2) - ((y - 1.1) / .55) ** 2), rim = Math.exp(-(((x + 41) / 2) ** 2) - ((y - 1.5) / 1.3) ** 2), side = Math.abs(c) ** .4, k2 = 1 - (.085 * cut + .05 * low2 + .10 * hole - .07 * rim) * side; z *= k2; const f = nose(x); if (f < .8) return [x + (1 - k2) * 9 * (1 - f), y, z] }
  return [x, y, z]
}
// The ground under something that stands at (x, z) on the back, found by halving.
export function ground(x, z) { let a = .001, b = Math.PI - .001; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (skin(x, m)[2] > z) a = m; else b = m } return skin(x, (a + b) / 2)[1] }
export const widthAt = x => along(WIDE, x) * nose(x)
export const underAt = x => along(UNDER, x) * nose(x)
export const pathZ = x => 4.6 + 1.5 * Math.sin(x * .21 + .6) + smooth(4, 30, x) * 1.6 // the way from the chapel over the shoulder

// ASLEEP it lies curled: the back arched into a hill, its near side run out into a slope one can walk, and the long tail laid round the front and up into a ring,
// which everybody takes for an arch of rock. lie() is that for a place on the being (LIE in the skin file is the same for what stands on it), and asleep() for the skin itself.
export const HILL = {high: 12, x: 21, out: 1.5, outX: 19}, RING = {x: 0, y: 10.5, z: 33.5, r: 12}, ROUND = 152, TAIL = 40 // from x = TAIL on the skin follows the line of the curled tail
export function lie([x, y, z]) { return [x, y + HILL.high * Math.exp(-((x / HILL.x) ** 2)) * smooth(-2, 7, y), z > 0 ? z * (1 + HILL.out * Math.exp(-((x / HILL.outX) ** 2)) * smooth(10, -1, y)) : z] }
/** A place on the near slope that lies at (x, z) when it sleeps, as a place of the being. */
export function slope(x, z) { let a = .001, b = Math.PI / 2; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (lie(skin(x, m))[2] > z) a = m; else b = m } return skin(x, (a + b) / 2) }
/** The line of the sleeping tail, in even steps: place, and the two ways across it, the first towards us where the tail leaves the body. */
export const coil = (() => {
  const P = [[28, 0, 0], [40, -.3, 0], [50, -1.2, 3.5], [56.5, -2.6, 12], [54, -3.6, 21.5], [43, -3.6, 26.5], [29, -3.2, 29.5], [15, -2.2, 32]], pts = []
  for (let i = 1; i < P.length - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2] ?? [RING.x + 3, -1.45, RING.z]]; pts.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))) }
  for (let i = 0; i <= 150; i++) { const k = i / 150, a = (-58 - 348 * k) * Math.PI / 180, r = RING.r * (1 + .05 * Math.sin(a * 2 + .6) + .06 * smooth(.86, 1, k)); pts.push([RING.x + Math.cos(a) * r, RING.y + Math.sin(a) * r, RING.z - 1.2 + 4.2 * smooth(.5, .95, k)]) }
  const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j]))); const all = far.at(-1), out = []; let side = [0, 0, 1], j = 0
  for (let i = 0; i <= 300; i++) { const d = all * i / 300; while (j < far.length - 2 && far[j + 1] < d) j++; const k = (d - far[j]) / (far[j + 1] - far[j]), at = pts[j].map((v, n) => v + (pts[j + 1][n] - v) * k), q = pts[Math.min(pts.length - 1, j + 3)], o = pts[Math.max(0, j - 3)], m = Math.hypot(...q.map((v, n) => v - o[n])), T = q.map((v, n) => (v - o[n]) / m)
    const dot = side[0] * T[0] + side[1] * T[1] + side[2] * T[2]; side = side.map((v, n) => v - dot * T[n]); const l = Math.hypot(...side); side = side.map(v => v / l); out.push({at, side, up: [side[1] * T[2] - side[2] * T[1], side[2] * T[0] - side[0] * T[2], side[0] * T[1] - side[1] * T[0]]}) }
  return out })()
export const thick = k => .1 + (1.55 * smooth(1, .93, k) + 6 * Math.pow(Math.max(0, 1 - k), 1.05)) * (1 - .2 * smooth(0, .25, k)) // half the tail's breadth when it sleeps, k: 0 at the body, 1 at its tip
function asleep(x, a, q) {
  const k = clamp((x - TAIL) / (125 - TAIL)), own = lie(q); if (x <= TAIL - 10) return own
  const f = k * 300, i = Math.min(299, Math.floor(f)), t = f - i, A = coil[i], B = coil[i + 1], rock = 1 + .55 * (noise(k * 34, a * 1.4 + 9, 2.2) - .5) * smooth(0, .1, k) * smooth(1, .9, k) + .2 * (noise(k * 90, a * 3.1, 5.2) - .5), r = thick(k) * rock, c = Math.cos(a) * r, s = Math.sin(a) * r, h = smooth(TAIL - 10, TAIL + 8, x), line = x < TAIL ? [x, 0, 0] : null
  return [0, 1, 2].map(n => { const p = (line ? line[n] : A.at[n] + (B.at[n] - A.at[n]) * t) + c * (A.side[n] + (B.side[n] - A.side[n]) * t) + s * (A.up[n] + (B.up[n] - A.up[n]) * t); return own[n] + (p - own[n]) * h })
}

export function* bodyGeometry(THREE, detail) {
  // the side of the head round the eye, as far as the lid and what goes with it reach: it has a shader of its own
  const facing = i => { const x = p[i * 3] - EYE_X, y = p[i * 3 + 1] - EYE_Y; return p[i * 3 + 2] > 0 && (Math.hypot(x / 3.75, y / 2.6) < 2.45 || (x + 2.6) ** 2 * .25 + (y + 4.4) ** 2 * .5 < 7) }, fx = []
  const nb = Math.round(132 + 50 * detail), nt = Math.round(84 + 44 * detail), nx = nb + nt, na = Math.round(52 + 24 * detail), p = new Float32Array((nx + 1) * (na + 1) * 3), q = new Float32Array(p.length), w = new Float32Array((nx + 1) * (na + 1) * 2), ix = []
  for (let i = 0, k = 0; i <= nx; i++) { const s = i / nb, x = i < nb ? -44 + 84 * (.35 * s * s + .65 * s ** 1.2) : TAIL + (125 - TAIL) * (i - nb) / nt; for (let j = 0; j <= na; j++) { const a = -Math.PI / 2 + j / na * Math.PI * 2, o = skin(x, a), l = asleep(x, a, o); for (let n = 0; n < 3; n++) { p[k] = o[n]; q[k++] = l[n] }
    // where its picture of rock and moss lies: on the head as seen from the side, on the hill and the tail as they lie asleep, or it would be drawn out long there
    const on = smooth(-20, -8, x), t = smooth(TAIL - 8, TAIL + 6, x), c = (i * (na + 1) + j) * 2, e = l[1] - .8 * l[2]; w[c] = x + Math.max(0, x - TAIL) * .8 - (along(WIDE, x) - Math.abs(o[2])) * .8 * smooth(-33, -41, x); w[c + 1] = o[1] + (e + ((a - .8) * 4.4 - e) * t - o[1]) * on } yield "skin" }
  for (let n = 0; n < nx; n++) {for (let j = 0; j < na; j++) { const i = n < nt ? nb + n : n - nt /* the tail first: asleep it lies before all else, and what it hides costs nothing */, a = i * (na + 1) + j, b = a + na + 1; (facing(a) || facing(b) || facing(a + 1) || facing(b + 1) ? fx : ix).push(a, b, a + 1, b, b + 1, a + 1) } if(n%5===4)yield "skin indices"}
  yield "skin"; const g = new THREE.BufferGeometry(), l = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); l.setAttribute("position", new THREE.BufferAttribute(q, 3)); yield "skin"; const all=new Uint16Array(ix.length+fx.length);for(let i=0;i<all.length;i+=4096){for(let j=i;j<Math.min(i+4096,all.length);j++)all[j]=j<ix.length?ix[j]:fx[j-ix.length];yield "skin index buffers"}g.setIndex(new THREE.BufferAttribute(all,1)); yield "skin"; l.setIndex(g.index); yield* normals(THREE, g); yield* normals(THREE, l)
  g.setAttribute("aLie", l.attributes.position); g.setAttribute("aLieN", l.attributes.normal); g.setAttribute("aLay", new THREE.BufferAttribute(w, 2)); const face = new THREE.BufferGeometry(); for (const k in g.attributes) face.setAttribute(k, g.attributes[k]); face.setIndex(new THREE.BufferAttribute(all.subarray(ix.length),1)); g.setIndex(new THREE.BufferAttribute(all.subarray(0,ix.length),1)); return {rest: g, face}
}
export function grid(THREE, a, b) { const p = [], ix = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) p.push(i / a, j / b, 0); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = i * (b + 1) + j; ix.push(k, k + b + 1, k + 1, k + b + 1, k + b + 2, k + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
// Many of one small shape: rows is a list of arrays, parts names the instanced attributes and their sizes.
export function many(THREE, base, rows, parts) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", base.getAttribute("position")); g.setIndex(base.getIndex()); let at = 0
  for (const [name, size] of Object.entries(parts)) { const d = new Float32Array(rows.length * size); rows.forEach((r, i) => { for (let k = 0; k < size; k++) d[i * size + k] = r[at + k] }); g.setAttribute(name, new THREE.InstancedBufferAttribute(d, size)); at += size }
  g.instanceCount = rows.length; return g
}
export const VILLAGE = [[-17.6,6.6,1.07,.5],[-14.2,3.0,.87,-.35],[-11.6,6.9,.91,.15]], CHAPEL = [-22.2, 3.4, 1.2, .3]
// The street up the slope: where it stands when the giant sleeps (x, z), size, turn. The stair goes up between them to the small church on the crest.
export const STREET = [[-3.3,18.6,1.2,.5],[3.1,15.2,.9,-.5],[-2.9,11.6,1.0,.4],[-3.0,8.6,.80,.15]], CHURCH = [.9, 3.6, 1.25, -.35]
export const stairX = z => .7 * Math.sin(z * .3 + .4) - 2.2 * smooth(18, 30, z)
// Houses, a chapel and a church: walls, steep roofs, chimneys. aWall: metres along and up the wall, what it is (0 wall, 1 roof, 2 stone), and a number of its own.
export function* houses(THREE) {
  const pos = [], nor = [], wall = [], foot = [], glow = [], smoke = []; let F = [0, 0, 0]
  const quad = (a, b, c, d, n, uv, kind, id) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...[a, b, c, d][i]); nor.push(...n); wall.push(uv[i][0], uv[i][1], kind, id); foot.push(...F) } }
  const frame = ([x, y, z], s, turn, lean=0) => { const c = Math.cos(turn), q = Math.sin(turn), at = (u, v, w) => [x + (u * c + w * q + Math.max(0,v)*lean) * s, y + v * s, z + (-u * q + w * c) * s], n = (u, v, w) => [u * c + w * q, v, -u * q + w * c]
    const box = (u0, v0, w0, L, W, H, kind, k) => { const f = (a, b, c2, d, m, l) => quad(at(...a), at(...b), at(...c2), at(...d), n(...m), [[0, 0], [l, 0], [l, H], [0, H]], kind, k); const a = u0 - L / 2, b = u0 + L / 2, e = w0 - W / 2, h = w0 + W / 2, t = v0 + H
      f([a, v0, h], [b, v0, h], [b, t, h], [a, t, h], [0, 0, 1], L); f([b, v0, e], [a, v0, e], [a, t, e], [b, t, e], [0, 0, -1], L); f([a, v0, e], [a, v0, h], [a, t, h], [a, t, e], [-1, 0, 0], W); f([b, v0, h], [b, v0, e], [b, t, e], [b, t, h], [1, 0, 0], W); f([a, t, h], [b, t, h], [b, t, e], [a, t, e], [0, 1, 0], L) }
    const roof = (u0, v0, w0, L, W, R, k) => { const a = u0 - L / 2, b = u0 + L / 2, e = w0 - W / 2, h = w0 + W / 2, t = v0 + R, m = Math.hypot(R, W / 2), uv = [[0, 0], [L, 0], [L, 1], [0, 1]]
      quad(at(a, v0, h), at(b, v0, h), at(b, t, w0), at(a, t, w0), n(0, W / 2 / m, R / m), uv, 1, k); quad(at(b, v0, e), at(a, v0, e), at(a, t, w0), at(b, t, w0), n(0, W / 2 / m, -R / m), uv, 1, k)
      for (const [o, d] of [[a + .14, -1], [b - .14, 1]]) quad(at(o, v0, h - .1), at(o, v0, e + .1), at(o, t, w0), at(o, t, w0), n(d, 0, 0), [[0, 3], [1, 3], [1, 4], [0, 4]], 0, k) }
    return {at, n, box, roof} }
  const build = (p, s, turn, id, chapel) => { F = p; const {at, box, roof} = frame([p[0], p[1] - .35, p[2]], s, turn,.086*Math.sin(id*2.2))
    if (chapel) { box(0, 0, 0, 2.1, 1.1, 1.5, 0, id); box(0, -2.4, 0, 2.2, 1.2, 2.4, 2, id); roof(0, 1.5, 0, 2.4, 1.6, 1.1, id); box(-1.25, -2, 0, .8, .8, 4.9, 0, id + .5)
      const t = 5.3, b = 2.8, o = -1.25, r = .56; for (const [a, c2, m] of [[[o - r, b, r], [o + r, b, r], [0, .2, 1]], [[o + r, b, r], [o + r, b, -r], [1, .2, 0]], [[o + r, b, -r], [o - r, b, -r], [0, .2, -1]], [[o - r, b, -r], [o - r, b, r], [-1, .2, 0]]]) quad(at(...a), at(...c2), at(o, t, 0), at(o, t, 0), n3(m, turn), [[0, 0], [1, 0], [1, 1], [0, 1]], 1, id)
      glow.push([...at(.2, .8, .7), ...F, 1.5, .8, id]); glow.push([...at(-1.25, 2.4, .5), ...F, .9, .7, id + .3]) }
    else { box(0, 0, 0, 2, 1.3, 1.25, 0, id); box(0, -2.6, 0, 2.1, 1.4, 2.6, 2, id); roof(0, 1.16, 0, 2.5, 1.95, 1.3, id); box(.55, 1.5, -.2, .3, .3, 1.2, 2, id)
      box(.1, 0, .66, .34, .05, .72, 3, id) /* the door stands open and is lit */; box(.1, .74, .78, .62, .36, .07, 1, id); glow.push([...at(0, .75, .75), ...F, 1.7, 1, id]); glow.push([...at(.1, .12, 1.5), ...F, 2.1, 2.4, 20 + id]) /* its light on the ground */; smoke.push([...at(.55, 2.6, -.2), s, id]) } }
  const n3 = ([u, v, w], t) => [u * Math.cos(t) + w * Math.sin(t), v, -u * Math.sin(t) + w * Math.cos(t)]
  const lamp = (x, y, z, h, id) => { const {box} = frame([x, y, z], 1, .4); box(0, -.5, 0, .07, .07, h + .5, 2, id+500); box(0, h, 0, .2, .2, .26, 3, id+500); const r = frame([x, y, z], 1, .4).at(0, h + .13, 0); glow.push([...r, ...F, .95, 1.2, 5]); glow.push([x, y + .1, z + .1, ...F, 1.5, 1.5, 25]) }
  VILLAGE.forEach(([x, z, s, t], i) => build([x, ground(x, z), z], s, t, i + 1)); yield "houses"; { const [x, z, s, t] = CHAPEL; build([x, ground(x, z), z], s, t, 7, true) }
  yield "houses"; STREET.forEach(([x, z, s, t], i) => build(slope(x, z), s, t, i + 8)); { const [x, z, s, t] = CHURCH; build(slope(x, z), s, t, 14, true) }
  // the stair, and a lamp beside it every little way
  for (let i = 0, z = 30.6; z > 4.6; i++) { const x = stairX(z); yield "the stair"; F = slope(x, z); let d = .6; const y = lie(F)[1]; while (d > .16 && Math.hypot(d, lie(slope(stairX(z - d), z - d))[1] - y) > .66) d -= .04 // as many steps as it is steep
    const up = (a, b) => lie(slope(a, b))[1], turn = .8 * Math.atan2(up(x - .4, z) - up(x + .4, z), up(x, z - .4) - up(x, z + .4)), {box} = frame(F, 1, turn) /* each lies across the slope */; box(0, -1.25, -d / 2, 1.33+.17*Math.sin(i*5.1), .78+.08*Math.sin(i*2.1), d+.72, 2, 50 + i)
    if (i % 8 === 3) { const e = i % 16 === 3 ? 1 : -1; F = slope(x + e * .95, z); lamp(...F, 1.15, 60 + i) } z -= d }
  yield "houses" // what stands on the ring, which is there only while it sleeps: F out of the world says so to the shader
  F = [0, 999, 0]; const on = (deg, out = 0) => { let best = 0, d = 9; for (let i = 150; i <= 300; i++) { const a = Math.atan2(coil[i].at[1] - RING.y, coil[i].at[0] - RING.x) * 180 / Math.PI, e = Math.abs((a - deg + 540) % 360 - 180); if (e < d) { d = e; best = i } } const c = coil[best], a = deg * Math.PI / 180, r = thick(best / 300) + out; return [c.at[0] + Math.cos(a) * r, c.at[1] + Math.sin(a) * r, c.at[2]] }
  for (const deg of [172, 142, 62, 34]) { const [x, y, z] = on(deg, -.2); lamp(x, y, z + .6, 1.1, 70 + deg) }
  { const [x, y, z] = on(103, -.35), {at, box, roof} = frame([x, y, z], .95, .3); box(0, 0, 0, 1.5, 1.2, 1.25, 0, 15); roof(0, 1.16, 0, 2, 1.85, 1.3, 15); box(0, -1.2, 0, 1.6, 1.3, 1.2, 2, 15); glow.push([...at(0, .7, .75), ...F, 1.7, 1, 15]) } // the watchman's hut on its top
  { const [x, y, z] = on(86, 0), top = y - 2 * thick(.72) + .5; const {box} = frame([x, 0, z], 1, .5); box(0, top - 2.6, 0, .06, .06, 2.8, 2, 3); box(0, top - 3.6, 0, .6, .6, .9, 3, 3); box(0, top - 2.72, 0, .8, .8, .12, 2, 3); box(0, top - 3.7, 0, .76, .76, .12, 2, 3); glow.push([x, top - 3.15, z, ...F, 1.6, 2.1, 6]) } // and the lantern in it
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aWall", new THREE.BufferAttribute(new Float32Array(wall), 4)); g.setAttribute("aFoot", new THREE.BufferAttribute(new Float32Array(foot), 3))
  return {geometry: g, glow, smoke}
}

// Where trees stand: in groups with air between, never on the houses or the path; the far ones first, for they are laid over each other.
export function* woods(random, count) {
  const out = []; for (let t = 0; t < count * 14 && out.length < count; t++) { if (t % 40 === 39) yield "woods"
    const x = t % 7 === 0 ? -42 + 13 * random() : -30 + 104 * random() ** 1.1, w = widthAt(x), z = (random() * 1.62 - .86) * w, group = noise(x * .19 + 7, z * .17, 1.3), big = random(), k1 = random(), k2 = random()
    if (group < (x < -29 ? .30 : .47) + .12 * k1) continue
    if (x > 44) continue; if (Math.abs(x) < 8 && z > 0 && (Math.abs(x) < 3.7 + k2 || STREET.some(h => Math.hypot(h[0] - x, (h[1] - lie([x, ground(x, z), z])[2]) * .7) < 2.3)) || x > -1 && x < 3 && z > -2) continue
    if (x > -28 && x < -6 && z > 1.4 || z > 0 && Math.abs(z - pathZ(x)) < 1.5) { if (!(z < 9 && k2 > .72 && Math.abs(z - pathZ(x)) > 1. && VILLAGE.every(h => Math.hypot(h[0] - x, h[1] - z) > 2.1 && !(z > h[1] && Math.abs(x - h[0]) < 2.2)) && Math.abs(x + 22.2) > 2.6)) continue }
    const near = clamp((group - .47) * 5), h = (2.7 + 4.6 * big * near + 1.3 * k2) * (x > 30 ? 1 - (x - 30) / 85 : 1); out.push([x, ground(x, z) - .25, z, h, k2 > .8 ? 5 + Math.floor(k1 * 3) : Math.floor(k1 * 5), big])
  }
  // and on the ring, which carries them only while it sleeps: 16 and more in the kind says so
  for (let i = 0; i < 34; i++) { const n = 205 + Math.floor(70 * random()), c = coil[n], a = .5 + 1.5 * random(), r = thick(n / 300) * .96, up = c.at[1] > RING.y ? -1 : 1, at = c.at.map((v, k) => v - c.up[k] * r * Math.sin(a) + c.side[k] * r * Math.cos(a)); if (at[1] < RING.y + 2 || Math.hypot(at[0] - RING.x, at[1] - RING.y) < RING.r + .8) continue; out.push([...at, 1.3 + 2.2 * random(), 16 + Math.floor(random() * 8), random()]) }
  for (let i = 0; i < 46; i++) { const n = 20 + Math.floor(125 * random()), c = coil[n], a = .7 + 1.7 * random(), r = thick(n / 300) * .95; out.push([...c.at.map((v, k) => v + c.up[k] * r * Math.sin(a) + c.side[k] * r * Math.cos(a)), 1.8 + 2.6 * random(), 16 + Math.floor(random() * 8), random()]) }
  return out.sort((a, b) => lie(a)[2] - lie(b)[2])
}
// Eight trees drawn once out of many small strokes (five pines, three round ones), as a picture the woods are made of.
export function* treePicture(THREE, renderer, random, kept, ink) {
  const pos = [], col = [], tri = (...v) => { for (const [x, y, l] of v) { pos.push(x, y, 0); col.push(l, l, l) } }
  const stroke = (x0, y0, x1, y1, w0, w1, l0, l1) => { const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, a = -dy / m, b = dx / m; tri([x0 - a * w0, y0 - b * w0, l0], [x0 + a * w0, y0 + b * w0, l0], [x1 + a * w1, y1 + b * w1, l1]); tri([x0 - a * w0, y0 - b * w0, l0], [x1 + a * w1, y1 + b * w1, l1], [x1 - a * w1, y1 - b * w1, l1]) }
  for (let n = 0; n < 8; n++) { yield "a tree"; const cx = n % 4 + .5, by = 1 - Math.floor(n / 4) + .015, H = .96
    if (n < 5) { const thin = .25 + .13 * random(), lean = (random() - .5) * .04; stroke(cx, by, cx + lean, by + H, .016, .002, .25, .4)
      for (let i = 0; i < 300; i++) { const v = (i / 300) ** .86, tier = .62 + .38 * (1 - (v * 13 + n * .3) % 1), up = 1 - v * .88, side = random() * 2 - 1, r = thin * (.06 + v ** .9) * tier * (.62 + .38 * random()) * side, y = by + H * up - .01, x = cx + lean * up, l = clamp(.34 - side * .34 + .3 * random())
        stroke(x + r * .1, y, x + r, y - Math.abs(r) * (.38 + .3 * random()) - .008, .012, .0025, l * .45, l); if(i%100===99)yield "pine strokes" } }
    else { const k = [], R = .27 + .05 * random(); stroke(cx, by, cx, by + .5, .022, .012, .2, .3); for (let i = 0; i < 9; i++) { const a = random() * 6.283, r = Math.sqrt(random()) * R; k.push([cx + Math.cos(a) * r, by + .61 + Math.sin(a) * r * .92, .07 + .08 * random()]); stroke(cx, by + .28, k[i][0], k[i][1], .008, .003, .2, .3) }
      for (let i = 0; i < 620; i++) { const c = k[i % 9], a = random() * 6.283, r = Math.sqrt(random()) * c[2] * 1.15, x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r, l = clamp(.42 + (y - by - .62) * .9 - (x - cx) * 1.0 + (random() - .5) * .35), t = random() * 6.283, s = .011 + .010 * random(); stroke(x, y, x + Math.cos(t) * s, y + Math.sin(t) * s, s * .6, s * .3, l, l);if(i%100===99)yield "leaf strokes" } } }
  yield "a tree"; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3))
  ink.uniforms.uKind.value = 3; return yield* bake(THREE, renderer, g, ink, 1024, 1024, false, kept)
}
/** The material stays: whoever uses it again must not wait for its shader again. */
export function* bake(THREE, renderer, geometry, material, w, h, repeat, kept) {
  const target = new THREE.WebGLRenderTarget(w, h, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, samples: repeat ? 0 : 4, wrapS: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: repeat ? 4 : 1})
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; scene.add(mesh); kept.push(target, geometry, material); yield* built(renderer, scene, new THREE.Camera(), target)
  const before = renderer.getRenderTarget(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear
  renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(before); renderer.setClearColor(colour, alpha); renderer.autoClear = auto; geometry.dispose(); yield "a picture"; return target
}
