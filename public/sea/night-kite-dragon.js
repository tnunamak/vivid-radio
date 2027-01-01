// The dragon that the evening sky was: one long body of silk and paper, lit from within, that uncoils out of the glowing cloud and lies over the whole sky in an S.
// All places are measured as seen from the eye: across and above the horizon at one metre, and how far away. So the picture is composed, not hoped for.
import {drawFace, FACE} from "./night-kite-head.js"
import {BODY_V, BODY_F, SILK_V, SILK_F, FACE_V, FACE_F, PUFF_V, PUFF_F} from "./night-kite-silk.js"
const RINGS = 170, ROUND = 22, SIDE = .2405 // half the width of an upright phone
// from the tip of the tail, far away, to the back of the head: across (1 is the edge of a phone), height, distance
const WAY = [[.66, .548, 900], [.56, .520, 890], [.42, .545, 870], [.20, .592, 830], [-.22, .612, 750], [-.66, .578, 670], [-.84, .508, 610], [-.62, .440, 560], [-.16, .425, 500], [.30, .440, 440], [.70, .400, 395], [.84, .310, 355], [.66, .228, 330], [.42, .218, 315], [.22, .262, 305], [.06, .300, 300]]
const sat = x => Math.max(0, Math.min(1, x)), ramp = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }, soft = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
export const CHEST = .80 // where the lantern hangs, as a part of the length
export function* createDragon({THREE, scene, u, random, eye0}) {
  const made = [], keep = x => (made.push(x), x), base = new Float32Array((RINGS + 1) * 4), long = new Float32Array(RINGS + 1)
  function lay(spread) {
    const wide = 1 + (spread - 1) * .8, thick = 1 + (spread - 1) * .18, curve = new THREE.CatmullRomCurve3(WAY.map(([x, y, d]) => new THREE.Vector3(x * SIDE * wide, y, Math.log(d) * .12)), false, "centripetal"), p = new THREE.Vector3(); curve.arcLengthDivisions = 600
    let sum = 0; for (let i = 0; i <= RINGS; i++) { const s = i / RINGS, o = i * 4; curve.getPointAt(s, p); const r = thick * (.0035 + .019 * ramp(0, .22, s) + .014 * ramp(.25, .60, s) + .016 * ramp(.55, .82, s) - .018 * ramp(.84, 1, s))
      if (i) sum += Math.hypot(p.x - base[o - 4], p.y - base[o - 3]) / r; base[o] = p.x; base[o + 1] = p.y; base[o + 2] = Math.exp(p.z / .12); base[o + 3] = r; long[i] = sum }
  }
  lay(1); yield "the way"
  const data = new Float32Array((RINGS + 1) * 8), tex = keep(new THREE.DataTexture(data, RINGS + 1, 2, THREE.RGBAFormat, THREE.FloatType)); tex.needsUpdate = true
  Object.assign(u, {uBody: {value: tex}, uHeadAt: {value: new THREE.Vector3(0, 0, -300)}, uHeadTurn: {value: new THREE.Vector3(1, 0, 1)}, uTailAt: {value: new THREE.Vector3(0, 0, -900)}, uTailTurn: {value: new THREE.Vector3(1, 0, 1)}, uShow: {value: 0}, uSway: {value: 0}, uFlow: {value: 0}, uFace: {value: null}, uBlink: {value: 0}, uBeat: {value: 0}, uEye0: {value: eye0.clone()}, uChest: {value: new THREE.Vector2()}, uSpread: {value: 1}})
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
  const fore = add(puffs([[-.86, .520, .17, .055, 2.2, 0, .5, 1], [.34, .560, .16, .045, 3.1, 0, .35, 1], [.98, .385, .17, .055, 4.3, 0, .7, 1], [.02, .398, .15, .030, 5.2, 0, .6, 1], [.86, .215, .19, .050, 6.6, 0, .9, 1]]), 0, 0, 3.1, {material: back.material}); yield "the clouds"
  let wave = 0, bow = 0, blink = 3, tone = 0
  const headAt = new THREE.Vector3(), chestAt = new THREE.Vector3()
  return {
    headAt, chestAt, lay(spread) { lay(spread); u.uSpread.value = 1 + (spread - 1) * .8 },
    /** open: 0 a coil in the cloud, 1 the whole dragon; look: how far it bows to the child */
    step(dt, {t: T, low, level, open, look, kick, heartX, heartY}) {
      const shown = open > .002; body.visible = hair.visible = beard.visible = face.visible = back.visible = fore.visible = shown
      wave += dt * (.55 + .55 * level); tone += (kick - tone) * Math.min(1, dt * (kick > tone ? 6 : 1.4)); bow += (look - bow) * Math.min(1, dt * .9); blink -= dt; if (blink < 0) blink = 4.5
      for (let i = 0; i <= RINGS; i++) {
        const s = i / RINGS, o = i * 4, q = o + RINGS * 4 + 4, far = Math.abs(s - CHEST), k = soft(open * 1.35 - far * .44), turn = s * 12.5 - T * .22, ring = .022 + .045 * s
        const cx = heartX + Math.cos(turn) * ring, cy = heartY + Math.sin(turn) * ring * .72, free = .35 + .65 * Math.sin(Math.min(1, s * 1.15) * Math.PI), a = (.0085 + .012 * low) * free
        const x = base[o] + a * .7 * Math.sin(s * 11 - wave * 1.3 + 1), y = base[o + 1] + a * Math.sin(s * 15 - wave * 1.7) + .010 * Math.sin(wave * .5) - bow * .070 * ramp(.86, 1, s), d = base[o + 2]
        const X = cx + (x - cx) * k + Math.sin(k * Math.PI) * .05 * (s - .5), Y = cy + (y - cy) * k, rise = .16 + .84 * k * k
        data[o] = eye0.x + X * d; data[o + 1] = eye0.y + Y * d; data[o + 2] = eye0.z - d; data[o + 3] = base[o + 3] * d * rise
        data[q] = long[i]; data[q + 1] = (.46 + .26 * level + .60 * Math.exp(-far * far * 60) + .24 * Math.sin(s * 26 - wave * 2.2) * (.5 + low) + .35 * tone) * (.25 + .75 * k); data[q + 2] = ramp(.0, .35, k) * ramp(0, .03, s); data[q + 3] = .72 * (1 - ramp(.05, .62, s))
      }
      tex.needsUpdate = true
      const e = RINGS * 4, h = (Math.round(RINGS * .975)) * 4, grown = data[e + 3] / (base[e + 3] * base[e + 2]); headAt.set(data[e], data[e + 1], data[e + 2]); u.uHeadAt.value.copy(headAt)
      const tx = data[0] - data[8], ty = data[1] - data[9], tl = Math.hypot(tx, ty) + 1e-4, ts = .036 * 900 * grown; u.uTailAt.value.set(data[4], data[5], data[6]); u.uTailTurn.value.set(tx / tl * ts, ty / tl * ts, ts)
      const c = Math.round(RINGS * CHEST) * 4; chestAt.set(data[c], data[c + 1], data[c + 2]); u.uChest.value.set((chestAt.x - eye0.x) / base[c + 2], (chestAt.y - eye0.y) / base[c + 2])
      const angle = .10 + .30 * bow + .035 * Math.sin(wave * .9), size = .100 * base[e + 2] * (base[e + 3] / .0345) * grown; u.uHeadTurn.value.set(Math.cos(angle) * size, Math.sin(angle) * size, size)
      u.uShow.value = ramp(.25, .75, open); u.uSway.value = wave; u.uFlow.value = T; u.uBeat.value = tone; u.uBlink.value = Math.max(0, 1 - Math.abs(blink - .2) * 7)
    },
    dispose() { for (const m of made) m.dispose() }
  }
}
