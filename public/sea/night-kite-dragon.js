// The dragon that the evening sky was: one long body of silk and paper, lit from within, that swims out of the glowing cloud and lies over the whole sky in an S.
// All places are measured as seen from the eye: across and above the horizon at one metre, and how far away. So the picture is composed, not hoped for.
import {drawFace, FACE} from "./night-kite-head.js"
import {BODY_V, BODY_F, SILK_V, SILK_F, FACE_V, FACE_F, PUFF_V, PUFF_F} from "./night-kite-silk.js"
const RINGS = 170, FINE = 360, ROUND = 22, SIDE = .2405 // half the width of an upright phone
// from the tip of the tail, far away, to the back of the head: across (1 is the edge of a phone), height, distance
const WAY = [[.66, .548, 900], [.56, .520, 890], [.42, .545, 870], [.20, .592, 830], [-.22, .612, 750], [-.66, .578, 670], [-.84, .508, 610], [-.62, .440, 560], [-.16, .425, 500], [.30, .440, 440], [.70, .400, 395], [.84, .310, 355], [.66, .228, 330], [.42, .218, 315], [.22, .262, 305], [.06, .300, 300]]
const sat = x => Math.max(0, Math.min(1, x)), ramp = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }, soft = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
export const CHEST = .80 // where the lantern hangs, as a part of the length
export function* createDragon({THREE, scene, u, random, eye0}) {
  const made = [], keep = x => (made.push(x), x), way = new Float32Array((FINE + 1) * 3), thick = new Float32Array(RINGS + 1), long = new Float32Array(RINGS + 1), here = [0, 0, 0]; let pre = .2
  // the way begins in the glowing cloud, goes to where the tail will lie, and then along the whole S
  const at = s => { const k = sat(s) * FINE, i = Math.min(FINE - 1, Math.floor(k)), f = k - i, o = i * 3; for (let j = 0; j < 3; j++) here[j] = way[o + j] + (way[o + 3 + j] - way[o + j]) * f }
  function lay(spread) {
    const wide = 1 + (spread - 1) * .8, fat = 1 + (spread - 1) * .18, V = (x, y, d) => new THREE.Vector3(x, y, Math.log(d) * .12), all = [V(.060 * spread, .345, 1100), V(.085 * wide, .420, 1000), V(.145 * wide, .500, 940), ...WAY.map(([x, y, d]) => V(x * SIDE * wide, y, d))]
    const curve = new THREE.CatmullRomCurve3(all, false, "centripetal"), p = new THREE.Vector3(); curve.arcLengthDivisions = 600; const lengths = curve.getLengths(); pre = lengths[Math.round(600 * 3 / (all.length - 1))] / lengths[600]
    for (let i = 0; i <= FINE; i++) { curve.getPointAt(i / FINE, p); way[i * 3] = p.x; way[i * 3 + 1] = p.y; way[i * 3 + 2] = Math.exp(p.z / .12) }
    let sum = 0, x = 0, y = 0; for (let i = 0; i <= RINGS; i++) { const s = i / RINGS; at(pre + s * (1 - pre)); const r = fat * (.0035 + .019 * ramp(0, .22, s) + .014 * ramp(.25, .60, s) + .016 * ramp(.55, .82, s) - .018 * ramp(.84, 1, s)); if (i) sum += Math.hypot(here[0] - x, here[1] - y) / r; x = here[0]; y = here[1]; thick[i] = r * Math.pow(here[2] / 300, .75); long[i] = sum }
  }
  lay(1); yield "the way"
  const data = new Float32Array((RINGS + 1) * 8), tex = keep(new THREE.DataTexture(data, RINGS + 1, 2, THREE.RGBAFormat, THREE.FloatType)); tex.needsUpdate = true
  Object.assign(u, {uBody: {value: tex}, uHeadAt: {value: new THREE.Vector3(0, 0, -300)}, uHeadTurn: {value: new THREE.Vector3(1, 0, 1)}, uTailAt: {value: new THREE.Vector3(0, 0, -900)}, uTailTurn: {value: new THREE.Vector3(1, 0, 1)}, uShow: {value: 0}, uPuff: {value: 0}, uSway: {value: 0}, uFlow: {value: 0}, uFace: {value: null}, uBlink: {value: 0}, uBeat: {value: 0}, uEye0: {value: eye0.clone()}, uChest: {value: new THREE.Vector2()}, uSpread: {value: 1}})
  const add = (g, vs, fs, order, more) => { const m = new THREE.Mesh(g, more?.material || keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...more}))); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  // the body: rings round the way, and a fin of silk flames along the back; the far end is drawn first
  const P = [], I = []; for (let i = 0; i <= RINGS; i++) { for (let j = 0; j <= ROUND; j++) P.push(i, j / ROUND * 2 - 1, 0); for (let j = 0; j <= 2; j++) P.push(i, j / 2, 1) }
  const row = ROUND + 4; for (let i = 0; i < RINGS; i++) for (let j = 0; j < row - 1; j++) { if (j === ROUND) continue; const a = i * row + j, b = a + row; I.push(a, b, a + 1, a + 1, b, b + 1) }
  const bg = keep(new THREE.BufferGeometry()); bg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); bg.setIndex(I); yield "the body"
  const body = add(bg, BODY_V(RINGS + 1), BODY_F, 3)
  // ribbons of silk: mane, beard, whiskers
  const strip = [], si = []; for (let j = 0; j <= 14; j++) { strip.push(-1, j / 14, 0, 1, j / 14, 0); if (j < 14) si.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) }
  const ribbons = rows => { const g = keep(new THREE.InstancedBufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3)); g.setIndex(si); for (const [n, o] of [["a", 0], ["b", 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(o, o + 4))), 4)); g.instanceCount = rows.length; return g }
  const mane = []; for (let i = 0; i < 30; i++) { const k = i / 29, back = (i * 7 % 30) / 29; mane.push([.26 + .34 * Math.sin(back * 2.6) * .9, .36 - .74 * back, .62 - 1.25 * back + (random() - .5) * .3, .62 + .62 * random(), .075 + .05 * random(), -.10 - .35 * random(), random() * 6.3, random()]) }
  const front = [[-1.08, .02, 2.55, 1.75, .030, -.62, 0, 2], [-1.0, -.06, -2.3, 1.15, .028, .75, 2, 2]]; for (let i = 0; i < 9; i++) front.push([-.74 + .10 * i, -.38 - .012 * i, -1.9 + .09 * i, .34 + .26 * random(), .045, .25, random() * 6, .3 + .7 * random()])
  for (let i = 0; i < 9; i++) front.push([0, 0, .2 + (i - 4) * .20, 1.0 + .7 * random() - .1 * Math.abs(i - 4), .13, .25 * (i - 4) / 4, random() * 6, 3 + random() * .9])
  const hair = add(ribbons(mane), SILK_V, SILK_F, 3.2); yield "the mane"; const beard = add(ribbons(front), 0, 0, 3.4, {material: hair.material})
  u.uFace.value = keep(yield* drawFace(THREE)); const card = keep(new THREE.PlaneGeometry(FACE.w, FACE.h)); card.translate(FACE.x + FACE.w / 2, FACE.y + FACE.h / 2, 0); const face = add(card, FACE_V, FACE_F, 3.3)
  // what is left of the cloud: some of it behind the body, some before it
  const puffs = list => { const g = keep(new THREE.InstancedBufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [n, o] of [["a", 0], ["b", 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(r => r.slice(o, o + 4))), 4)); g.instanceCount = list.length; return g }
  const back = add(puffs([[.2, .60, .30, .10, .2, 1, .30, -1], [-.5, .50, .30, .13, .5, 1, .35, 0], [.62, .36, .34, .17, .8, 1, .75, 0], [0, .44, .34, .10, 1.4, 1, .30, 0]]), PUFF_V, PUFF_F, 2.5)
  const fore = add(puffs([[-.90, .520, .20, .075, 2.2, 0, .55, 1], [.42, .575, .19, .060, 3.1, 0, .40, 1], [1.06, .415, .17, .065, 4.3, 0, .6, 1], [-.20, .392, .20, .040, 5.2, 0, .7, 1], [1.0, .170, .19, .045, 6.6, 0, .35, 1]]), 0, 0, 3.1, {material: back.material}); yield "the clouds"
  let wave = 0, bow = 0, blink = 3, tone = 0
  const headAt = new THREE.Vector3(), chestAt = new THREE.Vector3()
  return {
    headAt, chestAt, lay(spread) { lay(spread); u.uSpread.value = 1 + (spread - 1) * .8 },
    /** open: how much of it has come out of the cloud; gone: how much of it is cloud again, from the tail on; look: how far it bows to the child */
    step(dt, {t: T, low, level, open, gone, look, kick}) {
      const shown = open > .002 && gone < .999; body.visible = hair.visible = beard.visible = face.visible = back.visible = fore.visible = shown
      wave += dt * (.55 + .55 * level); tone += (kick - tone) * Math.min(1, dt * (kick > tone ? 6 : 1.4)); bow += (look - bow) * Math.min(1, dt * .9); blink -= dt; if (blink < 0) blink = 4.5
      for (let i = 0; i <= RINGS; i++) {
        const s = i / RINGS, o = i * 4, q = o + RINGS * 4 + 4, far = Math.abs(s - CHEST), on = pre + s * (1 - pre) - (1 - open) * 1.02, free = .35 + .65 * Math.sin(Math.min(1, s * 1.15) * Math.PI), a = (.012 + .022 * low) * free + .012 * (1 - open)
        at(on); const d = here[2], X = here[0] + a * .7 * Math.sin(s * 11 - wave * 1.3 + 1) - (bow * .022 + .012 * Math.sin(wave * .6)) * ramp(.80, 1, s), Y = here[1] + a * Math.sin(s * 13 - wave * 1.7) + .012 * Math.sin(wave * .5) - (bow * .078 + .014 * Math.sin(wave * .8 + 2)) * ramp(.80, 1, s), stay = 1 - ramp(s * .22, s * .22 + .46, gone)
        data[o] = eye0.x + X * d; data[o + 1] = eye0.y + Y * d; data[o + 2] = eye0.z - d; data[o + 3] = thick[i] * d * Math.pow(300 / d, .75)
        data[q] = long[i]; data[q + 1] = (.46 + .26 * level + 1.0 * Math.exp(-far * far * 110) + .24 * Math.sin(s * 26 - wave * 2.2) * (.5 + low) + .35 * tone) * (.3 + .7 * stay); data[q + 2] = ramp(0, .10, on) * ramp(0, .03, s) * stay; data[q + 3] = .74 * ramp(330, 760, d) + (1 - stay) * .25
      }
      tex.needsUpdate = true
      const e = RINGS * 4, h = (Math.round(RINGS * .975)) * 4, D = -(data[e + 2] - eye0.z), reach = data[e + 3]; headAt.set(data[e], data[e + 1], data[e + 2]); u.uHeadAt.value.copy(headAt)
      const tx = data[0] - data[8], ty = data[1] - data[9], tl = Math.hypot(tx, ty) + 1e-4, ts = 32 * ramp(.3, .9, data[RINGS * 4 + 4 + 6 * 4 + 2]); u.uTailAt.value.set(data[4], data[5], data[6]); u.uTailTurn.value.set(tx / tl * ts, ty / tl * ts, ts)
      const c = Math.round(RINGS * CHEST) * 4; chestAt.set(data[c], data[c + 1] - .8 * data[c + 3], data[c + 2]); { const d = eye0.z - chestAt.z; u.uChest.value.set((chestAt.x - eye0.x) / d, (chestAt.y - eye0.y) / d) }
      const angle = .08 + .30 * bow + .060 * Math.sin(wave * .9), size = reach * 2.9; u.uHeadTurn.value.set(Math.cos(angle) * size, Math.sin(angle) * size, size)
      u.uShow.value = ramp(.03, .22, open) * (1 - ramp(.22, .66, gone)); u.uPuff.value = ramp(.3, .9, open) * (1 - ramp(.5, 1, gone)); u.uSway.value = wave; u.uFlow.value = T; u.uBeat.value = tone; u.uBlink.value = Math.max(0, 1 - Math.abs(blink - .2) * 7)
    },
    dispose() { for (const m of made) m.dispose() }
  }
}
