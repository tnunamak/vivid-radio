// What is cut out of paper in the folded country: sixteen small shapes, drawn once at the start into one picture. Red is paper, red with blue is a roof,
// green is a window (its blue says when it lights up), black is a hole. Blurred copies of the same picture are the soft shadows of the shapes.
export const CUT = {house: 0, hall: 1, row: 2, church: 3, tower: 4, fir: 5, firs: 6, tree: 7, bare: 8, mill: 9, sails: 10, deer: 11, cloud: 12, engine: 13, wagon: 14, castle: 15}
export const FOOT = 20 / 256 // how high above the lower edge of its square a shape stands
const S = 256, G = S - 20
export function* atlas(THREE, rnd) {
  const c = Object.assign(document.createElement("canvas"), {width: S * 4, height: S * 4}), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, S * 4, S * 4)
  const BODY = "#f00", ROOF = "#f0f", HOLE = "#000"
  const poly = (k, ...p) => { g.fillStyle = k; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? "lineTo" : "moveTo"](p[i], p[i + 1]); g.closePath(); g.fill() }, box = (k, x, y, w, h) => { g.fillStyle = k; g.fillRect(x, y, w, h) }, disc = (k, x, y, r) => { g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  const line = (k, w, ...p) => { g.strokeStyle = k; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? "lineTo" : "moveTo"](p[i], p[i + 1]); g.stroke() }
  const lit = (x, y, w, h, round) => { g.fillStyle = `rgb(255,255,${20 + Math.floor(rnd() * 220)})`; g.fillRect(x, y, w, h); if (round) { g.beginPath(); g.arc(x + w / 2, y, w / 2, 0, 7); g.fill() } }
  const panes = (x, y, nx, ny, dx, dy, w = 12, h = 17) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) lit(x + i * dx, y + j * dy, w, h) }
  const at = (n, f) => { g.save(); g.beginPath(); g.rect(n % 4 * S, (n >> 2) * S, S, S); g.clip(); g.translate(n % 4 * S, (n >> 2) * S); f(); g.restore() }
  const gable = (x, w, h, rise, over = 7) => { box(BODY, x, G - h, w, h); poly(BODY, x, G - h + 1, x + w, G - h + 1, x + w / 2, G - h - rise); line(ROOF, 8, x - over, G - h + over * .8, x + w / 2, G - h - rise - 2, x + w + over, G - h + over * .8) }
  const fir = (x, h, w) => { box(BODY, x - 3, G - 16, 6, 16); for (let i = 0; i < 4; i++) { const y = G - 12 - i * h * .21, q = w * (1 - i * .2); poly(BODY, x - q / 2, y, x - q * .3, y - 5, x, y - 1, x + q * .3, y - 5, x + q / 2, y, x, y - h * .42) } }
  at(CUT.house, () => { gable(88, 80, 104, 62); box(ROOF, 140, G - 168, 13, 34); panes(103, G - 92, 2, 2, 36, 36, 14, 20); lit(121, G - 126, 14, 14, true); box(HOLE, 120, G - 24, 16, 24) })
  yield "cut paper"
  at(CUT.hall, () => { box(BODY, 44, G - 74, 168, 74); poly(ROOF, 34, G - 70, 222, G - 70, 186, G - 122, 70, G - 122); box(ROOF, 92, G - 142, 14, 30); panes(60, G - 54, 5, 1, 29, 0, 14, 21); lit(110, G - 96, 11, 11, true); lit(146, G - 96, 11, 11, true) })
  yield "cut paper"
  at(CUT.row, () => { gable(14, 62, 84, 46, 4); gable(150, 88, 74, 56, 5); gable(76, 74, 120, 60, 5); panes(26, G - 70, 2, 2, 24, 32, 11, 17); panes(90, G - 106, 2, 3, 30, 33, 13, 18); panes(166, G - 60, 3, 1, 22, 0, 12, 18); lit(106, G - 138, 13, 13, true) })
  yield "cut paper"
  at(CUT.church, () => { gable(112, 104, 66, 44, 5); box(BODY, 62, G - 118, 50, 118); poly(ROOF, 55, G - 116, 119, G - 116, 87, G - 216); line(BODY, 4, 87, G - 214, 87, G - 232); line(BODY, 4, 81, G - 226, 93, G - 226); lit(81, G - 98, 12, 20, true); lit(81, G - 48, 12, 20, true); for (const x of [132, 158, 184]) lit(x, G - 46, 12, 26, true) })
  yield "cut paper"
  at(CUT.tower, () => { poly(BODY, 102, G, 154, G, 149, G - 138, 107, G - 138); box(BODY, 98, G - 148, 60, 16); poly(ROOF, 94, G - 146, 162, G - 146, 128, G - 218); line(ROOF, 4, 128, G - 216, 128, G - 234); poly(ROOF, 128, G - 234, 150, G - 228, 128, G - 222); lit(122, G - 116, 12, 20, true); lit(122, G - 70, 12, 20, true); lit(122, G - 138, 12, 10) })
  yield "cut paper"
  at(CUT.fir, () => fir(128, 196, 92)); at(CUT.firs, () => { fir(56, 132, 66); fir(200, 148, 72); fir(104, 186, 78); fir(154, 158, 74) })
  yield "cut paper"
  at(CUT.tree, () => { line(BODY, 9, 128, G, 128, G - 90); line(BODY, 5, 128, G - 46, 104, G - 80); for (const [x, y, r] of [[128, 128, 46], [94, 110, 32], [162, 112, 34], [112, 152, 30], [150, 150, 30]]) disc(BODY, x, G - y, r); for (let i = 0; i < 14; i++) { const a = rnd() * 6.3, r = rnd() * 44; g.save(); g.translate(128 + Math.cos(a) * r * 1.2, G - 128 + Math.sin(a) * r * .8); g.rotate(a); g.fillStyle = HOLE; g.beginPath(); g.ellipse(0, 0, 8, 2.6, 0, 0, 7); g.fill(); g.restore() } })
  yield "cut paper"
  at(CUT.bare, () => { const twig = (x, y, a, l, w) => { const X = x + Math.sin(a) * l, Y = y - Math.cos(a) * l; line(BODY, w, x, y, X, Y); if (l > 13) { twig(X, Y, a - .25 - rnd() * .3, l * .72, w * .68); twig(X, Y, a + .22 + rnd() * .35, l * .68, w * .66) } }; twig(128, G + 2, 0, 58, 10) })
  yield "cut paper"
  at(CUT.mill, () => { poly(BODY, 92, G, 164, G, 150, G - 112, 106, G - 112); poly(ROOF, 98, G - 110, 158, G - 110, 128, G - 150); lit(121, G - 88, 14, 18, true); lit(121, G - 48, 14, 18, true); box(HOLE, 118, G - 22, 20, 22) })
  yield "cut paper"
  at(CUT.sails, () => { g.translate(128, 128); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); line(BODY, 6, 0, 0, 0, -112); box(BODY, 3, -110, 25, 84); for (let j = 0; j < 5; j++) box(HOLE, 8, -105 + j * 16, 15, 10) } disc(ROOF, 0, 0, 9) })
  yield "cut paper"
  at(CUT.deer, () => { poly(BODY, 74, G - 92, 158, G - 96, 168, G - 62, 150, G - 54, 92, G - 54, 74, G - 66); for (const [x, y] of [[82, 76], [96, 98], [146, 142], [156, 164]]) line(BODY, 7, x, G - 62, (x + y) / 2, G - 30, y, G); line(BODY, 17, 156, G - 84, 178, G - 130); poly(BODY, 168, G - 142, 186, G - 144, 210, G - 126, 204, G - 118, 176, G - 122); for (const s of [0, 14]) { line(BODY, 5, 176 + s * .5, G - 142, 166 + s, G - 176, 176 + s * 1.6, G - 206); line(BODY, 4, 167 + s, G - 172, 150 + s * 1.5, G - 190) } line(BODY, 7, 76, G - 88, 66, G - 78) })
  yield "cut paper"
  at(CUT.cloud, () => { for (const [x, y, r] of [[62, 92, 30], [100, 78, 42], [146, 84, 38], [190, 96, 28]]) disc(BODY, x, y + 60, r); box(BODY, 40, 150, 172, 34); disc(BODY, 44, 167, 17); disc(BODY, 208, 167, 17) })
  yield "cut paper"
  at(CUT.engine, () => { box(BODY, 30, G - 92, 128, 62); box(BODY, 142, G - 140, 84, 112); box(ROOF, 132, G - 150, 104, 14); poly(BODY, 50, G - 88, 78, G - 88, 84, G - 142, 44, G - 142); disc(ROOF, 110, G - 96, 15); box(ROOF, 18, G - 38, 212, 12); lit(160, G - 122, 44, 40); lit(26, G - 76, 14, 18); for (const [x, r] of [[56, 19], [104, 19], [190, 30]]) { disc(BODY, x, G - r, r); disc(HOLE, x, G - r, r * .42) } })
  yield "cut paper"
  at(CUT.wagon, () => { box(BODY, 16, G - 118, 224, 92); g.fillStyle = ROOF; g.beginPath(); g.roundRect(8, G - 136, 240, 26, 12); g.fill(); for (let i = 0; i < 4; i++) lit(32 + i * 51, G - 98, 38, 40); for (const x of [58, 198]) { disc(BODY, x, G - 17, 17); disc(HOLE, x, G - 17, 7) } box(BODY, 0, G - 34, 256, 6) })
  yield "cut paper"
  at(CUT.castle, () => { box(BODY, 40, G - 88, 176, 88); for (let i = 0; i < 8; i++) box(BODY, 42 + i * 23, G - 100, 13, 14); for (const [x, h, w] of [[26, 126, 40], [190, 138, 42], [106, 168, 46]]) { box(BODY, x, G - h, w, h); poly(ROOF, x - 7, G - h + 2, x + w + 7, G - h + 2, x + w / 2, G - h - 54); lit(x + w / 2 - 6, G - h + 26, 12, 18, true) } panes(74, G - 66, 2, 1, 16, 0, 9, 17); panes(160, G - 66, 2, 1, 15, 0, 9, 17); box(HOLE, 116, G - 30, 26, 30); disc(HOLE, 129, G - 30, 13) })
  yield "cut paper"
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t }
// Paper, 256 by 256, runs on at its edges: short fibres, lighter and darker, in the grain of the pulp.
export function* fibres(THREE, rnd) {
  const n = 256, c = Object.assign(document.createElement("canvas"), {width: n, height: n}), g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, n, n); g.lineCap = "round"
  for (let i = 0; i < 1500; i++) { if (i % 100 === 99) yield "paper"; const x = rnd() * n, y = rnd() * n, a = rnd() * 6.283, l = 5 + rnd() * 20, b = (rnd() - .5) * 12, v = rnd() < .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${.05 + rnd() * .13})`; g.lineWidth = .6 + rnd() * 1.1
    for (const X of [x - n, x, x + n]) for (const Y of [y - n, y, y + n]) { if (X < -30 || X > n + 30 || Y < -30 || Y > n + 30) continue; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l / 2 - Math.sin(a) * b, Y + Math.sin(a) * l / 2 + Math.cos(a) * b, X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke() } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t }
