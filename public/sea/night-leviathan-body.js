// The shape of the being, once, on the processor: a long hill with a sleeping head, and everything that stands on it or hangs from it.
// Head at -x, tail at +x, the side we see at +z. The shaders (night-leviathan-skin.js) only bend it.
import {built, normals} from "./night-pieces.js"
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const X = [-44, -40, -36, -30, -23, -17, -10, 0, 12, 26, 42, 60, 78, 98]
const TOP = [6.4, 7.0, 8.0, 9.4, 9.0, 7.0, 6.5, 9.0, 12.4, 11.6, 8.2, 4.8, 2.3, .15], UNDER = [6, 6.3, 7, 8, 8.4, 8.0, 8.2, 9.8, 11.2, 10.2, 7.4, 4.2, 1.8, .1], WIDE = [9.6, 10, 10.4, 10.8, 10.6, 10.0, 10.4, 12.6, 15, 14.2, 10.8, 6.4, 2.9, .2]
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
  const back = smooth(-18, 4, x), low = smooth(.1, -.8, s), crag = noise(x * .21, a * 2.2, 3.7) - .5, fine = noise(x * .63, a * 5.1, 9.1) - .5, k = 1 + (crag * .22 + fine * .07) * (.35 + .65 * back) * (1 - .5 * smooth(.3, 1, s)) * smooth(98, 60, x) + low * .30 * (noise(x * .34, z * .25, 5.) - .35) * back
  y *= k; z *= k
  if (s < 0) y -= low * (1.5 + 7.5 * smooth(-20, 2, x) * smooth(74, 44, x)) * Math.max(0, noise(x * .31 + 3, z * .22, 8.) - .42) * 2.2 // rags of rock below
  if (c > 0) { const d = Math.hypot((x - EYE_X) / 5.2, (y - EYE_Y) / 3.9), brow = Math.exp(-(((y - EYE_Y - 4.3 + .05 * (x - EYE_X) ** 2) / 1.3) ** 2) - ((x - EYE_X) / 7) ** 2); z += 1.15 * Math.exp(-d * d * 1.3) + .75 * brow }
  return [x, y, z]
}
// The ground under something that stands at (x, z) on the back, found by halving.
export function ground(x, z) { let a = .001, b = Math.PI - .001; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (skin(x, m)[2] > z) a = m; else b = m } return skin(x, (a + b) / 2)[1] }
export const widthAt = x => along(WIDE, x) * nose(x)
export const underAt = x => along(UNDER, x) * nose(x)
export const pathZ = x => 4.6 + 1.5 * Math.sin(x * .21 + .6) + smooth(4, 30, x) * 1.6 // the way from the chapel over the shoulder

export function* bodyGeometry(THREE, detail) {
  const nx = Math.round(150 + 70 * detail), na = Math.round(64 + 30 * detail), p = new Float32Array((nx + 1) * (na + 1) * 3), ix = []
  for (let i = 0, k = 0; i <= nx; i++) { const s = i / nx, x = -44 + 142 * (.42 * s * s + .58 * s ** 1.35); for (let j = 0; j <= na; j++) { const q = skin(x, -Math.PI / 2 + j / na * Math.PI * 2); p[k++] = q[0]; p[k++] = q[1]; p[k++] = q[2] } if (i % 4 === 3) yield "skin" }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); yield "skin"; g.setIndex(ix); yield "skin"; yield* normals(THREE, g); return g
}
export function grid(THREE, a, b) { const p = [], ix = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) p.push(i / a, j / b, 0); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = i * (b + 1) + j; ix.push(k, k + b + 1, k + 1, k + b + 1, k + b + 2, k + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
// Many of one small shape: rows is a list of arrays, parts names the instanced attributes and their sizes.
export function many(THREE, base, rows, parts) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", base.getAttribute("position")); g.setIndex(base.getIndex()); let at = 0
  for (const [name, size] of Object.entries(parts)) { const d = new Float32Array(rows.length * size); rows.forEach((r, i) => { for (let k = 0; k < size; k++) d[i * size + k] = r[at + k] }); g.setAttribute(name, new THREE.InstancedBufferAttribute(d, size)); at += size }
  g.instanceCount = rows.length; return g
}
export const VILLAGE = [[-17.6, 6.6, 1.05, .5], [-14.2, 3.0, 1.1, -.35], [-11.6, 6.9, .95, .15], [-6.2, 3.1, 1.15, .6], [-2.8, 6.9, 1.0, -.45]], CHAPEL = [-22.2, 3.4, 1.2, .3]
// Five houses and a chapel: walls, steep roofs, chimneys. aWall: metres along and up the wall, what it is (0 wall, 1 roof, 2 stone), and a number of its own.
export function houses(THREE) {
  const pos = [], nor = [], wall = [], glow = [], smoke = []
  const quad = (a, b, c, d, n, uv, kind, id) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...[a, b, c, d][i]); nor.push(...n); wall.push(uv[i][0], uv[i][1], kind, id) } }
  const build = ([x, z, s, turn], id, chapel) => {
    const y = ground(x, z) - .5, c = Math.cos(turn), q = Math.sin(turn), at = (u, v, w) => [x + (u * c + w * q) * s, y + v * s, z + (-u * q + w * c) * s], n = (u, v, w) => [u * c + w * q, v, -u * q + w * c]
    const box = (u0, v0, w0, L, W, H, kind, k) => { const f = (a, b, c2, d, m, l) => quad(at(...a), at(...b), at(...c2), at(...d), n(...m), [[0, 0], [l, 0], [l, H], [0, H]], kind, k); const a = u0 - L / 2, b = u0 + L / 2, e = w0 - W / 2, h = w0 + W / 2, t = v0 + H
      f([a, v0, h], [b, v0, h], [b, t, h], [a, t, h], [0, 0, 1], L); f([b, v0, e], [a, v0, e], [a, t, e], [b, t, e], [0, 0, -1], L); f([a, v0, e], [a, v0, h], [a, t, h], [a, t, e], [-1, 0, 0], W); f([b, v0, h], [b, v0, e], [b, t, e], [b, t, h], [1, 0, 0], W); f([a, t, h], [b, t, h], [b, t, e], [a, t, e], [0, 1, 0], L) }
    const roof = (u0, v0, w0, L, W, R, k) => { const a = u0 - L / 2, b = u0 + L / 2, e = w0 - W / 2, h = w0 + W / 2, t = v0 + R, m = Math.hypot(R, W / 2), uv = [[0, 0], [L, 0], [L, 1], [0, 1]]
      quad(at(a, v0, h), at(b, v0, h), at(b, t, w0), at(a, t, w0), n(0, W / 2 / m, R / m), uv, 1, k); quad(at(b, v0, e), at(a, v0, e), at(a, t, w0), at(b, t, w0), n(0, W / 2 / m, -R / m), uv, 1, k)
      for (const [o, d] of [[a + .12, -1], [b - .12, 1]]) quad(at(o, v0, h - .1), at(o, v0, e + .1), at(o, t, w0), at(o, t, w0), n(d, 0, 0), [[0, 3], [1, 3], [1, 4], [0, 4]], 0, k) }
    if (chapel) { box(0, 0, 0, 2.1, 1.1, 1.5, 0, id); roof(0, 1.5, 0, 2.3, 1.4, 1.1, id); box(-1.25, 0, 0, .8, .8, 2.9, 0, id + .5)
      const t = 5.3, b = 2.9, o = -1.25, r = .5; for (const [a, c2, m] of [[[o - r, b, r], [o + r, b, r], [0, .2, 1]], [[o + r, b, r], [o + r, b, -r], [1, .2, 0]], [[o + r, b, -r], [o - r, b, -r], [0, .2, -1]], [[o - r, b, -r], [o - r, b, r], [-1, .2, 0]]]) quad(at(...a), at(...c2), at(o, t, 0), at(o, t, 0), n(...m), [[0, 0], [1, 0], [1, 1], [0, 1]], 1, id)
      glow.push([...at(.2, .8, .7), 1.5, .8, id]); glow.push([...at(-1.25, 2.4, .5), .9, .7, id + .3]) }
    else { box(0, 0, 0, 2, 1.3, 1.25, 0, id); roof(0, 1.25, 0, 2.3, 1.65, 1.15, id); box(.55, 1.5, -.2, .3, .3, 1.15, 2, id); glow.push([...at(0, .75, .75), 1.7, 1, id]); smoke.push([...at(.55, 2.6, -.2), s, id]) }
  }
  VILLAGE.forEach((v, i) => build(v, i + 1)); build(CHAPEL, 7, true)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aWall", new THREE.BufferAttribute(new Float32Array(wall), 4))
  return {geometry: g, glow, smoke}
}
// Where trees stand: in groups with air between, never on the houses or the path; the far ones first, for they are laid over each other.
export function* woods(random, count) {
  const out = []; for (let t = 0; t < count * 14 && out.length < count; t++) { if (t % 40 === 39) yield "woods"
    const x = t % 7 === 0 ? -42 + 13 * random() : -30 + 104 * random() ** 1.1, w = widthAt(x), z = (random() * 1.62 - .86) * w, group = noise(x * .19 + 7, z * .17, 1.3), big = random(), k1 = random(), k2 = random()
    if (group < (x < -29 ? .30 : .47) + .12 * k1) continue
    if (x > -28 && x < 1 && z > 1.4 || z > 0 && Math.abs(z - pathZ(x)) < 1.5) { if (!(z < 9 && k2 > .72 && Math.abs(z - pathZ(x)) > 1. && VILLAGE.every(h => Math.hypot(h[0] - x, h[1] - z) > 2.1 && !(z > h[1] && Math.abs(x - h[0]) < 2.2)) && Math.abs(x + 22.2) > 2.6)) continue }
    const near = clamp((group - .47) * 5), h = (2.7 + 4.6 * big * near + 1.3 * k2) * (x > 30 ? 1 - (x - 30) / 85 : 1); out.push([x, ground(x, z) - .25, z, h, k2 > .8 ? 5 + Math.floor(k1 * 3) : Math.floor(k1 * 5), big])
  }
  return out.sort((a, b) => a[2] - b[2])
}
// Eight trees drawn once out of many small strokes (five pines, three round ones), as a picture the woods are made of.
export function* treePicture(THREE, renderer, random, kept) {
  const pos = [], col = [], tri = (...v) => { for (const [x, y, l] of v) { pos.push(x, y, 0); col.push(l, l, l) } }
  const stroke = (x0, y0, x1, y1, w0, w1, l0, l1) => { const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, a = -dy / m, b = dx / m; tri([x0 - a * w0, y0 - b * w0, l0], [x0 + a * w0, y0 + b * w0, l0], [x1 + a * w1, y1 + b * w1, l1]); tri([x0 - a * w0, y0 - b * w0, l0], [x1 + a * w1, y1 + b * w1, l1], [x1 - a * w1, y1 - b * w1, l1]) }
  for (let n = 0; n < 8; n++) { yield "a tree"; const cx = n % 4 + .5, by = 1 - Math.floor(n / 4) + .015, H = .96
    if (n < 5) { const thin = .25 + .13 * random(), lean = (random() - .5) * .04; stroke(cx, by, cx + lean, by + H, .016, .002, .25, .4)
      for (let i = 0; i < 300; i++) { const v = (i / 300) ** .86, tier = .62 + .38 * (1 - (v * 13 + n * .3) % 1), up = 1 - v * .88, side = random() * 2 - 1, r = thin * (.06 + v ** .9) * tier * (.62 + .38 * random()) * side, y = by + H * up - .01, x = cx + lean * up, l = clamp(.34 - side * .34 + .3 * random())
        stroke(x + r * .1, y, x + r, y - Math.abs(r) * (.38 + .3 * random()) - .008, .012, .0025, l * .45, l); } }
    else { const k = [], R = .27 + .05 * random(); stroke(cx, by, cx, by + .5, .022, .012, .2, .3); for (let i = 0; i < 9; i++) { const a = random() * 6.283, r = Math.sqrt(random()) * R; k.push([cx + Math.cos(a) * r, by + .61 + Math.sin(a) * r * .92, .07 + .08 * random()]); stroke(cx, by + .28, k[i][0], k[i][1], .008, .003, .2, .3) }
      for (let i = 0; i < 620; i++) { const c = k[i % 9], a = random() * 6.283, r = Math.sqrt(random()) * c[2] * 1.15, x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r, l = clamp(.42 + (y - by - .62) * .9 - (x - cx) * 1.0 + (random() - .5) * .35), t = random() * 6.283, s = .011 + .010 * random(); stroke(x, y, x + Math.cos(t) * s, y + Math.sin(t) * s, s * .6, s * .3, l, l) } } }
  yield "a tree"; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3))
  const ink = new THREE.ShaderMaterial({vertexShader: "attribute vec3 color; varying float l; void main(){l=color.r; gl_Position=vec4(position.x*.5-1.,position.y-1.,0.,1.);}", fragmentShader: "varying float l; void main(){gl_FragColor=vec4(vec3(l),1.);}", side: THREE.DoubleSide, depthTest: false}), picture = yield* bake(THREE, renderer, g, ink, 1024, 1024, false, kept); ink.dispose(); return picture
}
/** The material stays: whoever uses it again must not wait for its shader again. */
export function* bake(THREE, renderer, geometry, material, w, h, repeat, kept) {
  const target = new THREE.WebGLRenderTarget(w, h, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, samples: repeat ? 0 : 4, wrapS: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: repeat ? 4 : 1})
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; scene.add(mesh); kept.push(target, geometry, material); yield* built(renderer, scene, new THREE.Camera(), target)
  const before = renderer.getRenderTarget(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear
  renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(before); renderer.setClearColor(colour, alpha); renderer.autoClear = auto; geometry.dispose(); yield "a picture"; return target
}
