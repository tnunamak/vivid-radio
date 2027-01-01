// Tea. A pale morning like old paper, a long dark table, one small bowl, and a veil of steam that turns over it. On the release the steam
// opens like a fan, its folds stand still, and they are the edges of mountains: a land of ink on mist, kilometres high, with a bridge and
// one who crosses it, a lamp in a pavilion, three cranes. The eye rises through it until a cinnabar sun comes up behind the paper.
// Then the land thins to steam again, the far things first, and the bowl stands there.
// The painting hand is night-tea-ink.js: it paints the land once, one depth in each of the first pictures. night-tea-shaders.js moves it.
import {share} from "./night-join.js"
import {createInk} from "./night-tea-ink.js"
import * as S from "./night-tea-shaders.js"

export const about = {name: "tea", says: "the steam of a cup of tea opens into a land of mountains"}

const clamp = x => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }, lerp = (a, b, k) => a + (b - a) * k
const FOOT = [-.035, .022], SIZE = .112 // where the bowl stands, in half heights of the picture, and how large it is

// The land, far to near. Rocks: [x, top, half width, where its foot is lost in mist, lean, how free chance is with its top (.5 = quite), how much it widens below]. The picture is .92 wide on a phone and 2 high
const LAND = [
  {box: [-1, -.1, 1, 1.5], par: .14, zoom: .03, force: .30, haze: .5, rocks: [[-.30, 1.02, .085, .34, .05], [-.045, .66, .058, .32], [.25, 1.24, .070, .40, -.03], [.46, .98, .10, .36], [-.66, .9, .12, .3], [.74, 1.1, .1, .3], [-.92, 1.2, .08, .3]]},
  {box: [-1, -.1, 1, 1.5], par: .26, zoom: .06, force: .44, haze: .5, rocks: [[-.47, .86, .10, .30], [.33, 1.10, .105, .26, -.03], [-.16, .66, .055, .30, .05], [.66, .7, .12, .24], [-.78, 1.1, .11, .24], [.93, 1.0, .1, .2]], fall: [.292, .93, .44, .0075]},
  {box: [-1, -.3, 1, 1.3], par: .42, zoom: .10, force: .68, haze: .25, rocks: [[-.33, .50, .115, .06, .04, .1], [.055, .46, .070, .06, -.05, .1], [.322, .700, .125, .06, 0, 0], [-.70, .8, .12, .1], [.72, .55, .14, .1], [-.95, .5, .1, .1]], pines: [[-.37, .50, .085, -1], [-.44, .36, .065, -1], [.43, .58, .08, 1], [.235, .46, .055, -1], [.10, .42, .05, 1]]},
  {box: [-1, -.4, 1, 1.4], par: .80, zoom: .18, force: .86, haze: .35, rocks: [[-.52, .80, .145, .0, .03], [.53, .36, .15, -.05, -.05], [.86, .7, .16, .0], [-.90, .5, .14, .0]], pines: [[-.42, .70, .13, 1], [-.395, .46, .10, 1], [.42, .33, .12, -1], [.55, .37, .10, 1]]},
  {box: [-1, -.2, 1, 1.9], par: 1.30, zoom: .30, force: 1, haze: .25, rocks: [[.60, 1.50, .20, .25, .05], [-.66, .98, .20, .05], [.95, 1.1, .2, .1], [-.97, 1.5, .18, .1]], pines: [[.42, 1.22, .20, -1], [-.47, .86, .17, 1], [.43, .78, .15, -1]]},
  {box: [-1, -.8, 1, .5], par: .11, zoom: .12, force: 1, haze: .12, dark: 1, rocks: [[.05, .005, .19, -1.4, 0, .5, .25], [-.36, .10, .19, -1.4, .03, .5, .22], [.43, .06, .18, -1.4, -.03, .5, .2], [-.80, .15, .2, -1.4], [.84, .12, .2, -1.4]], pines: [[-.33, .09, .13, 1], [-.43, .07, .10, -1], [-.24, .03, .08, 1], [.37, .04, .11, -1], [.46, .05, .09, 1], [.30, -.03, .07, -1]]}
]

export function* create({THREE, renderer, quality, random, seed, width, height, kept = []}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / height, .1, 400), owned = [], keep = o => (owned.push(o), kept.push(o), o), flat = keep(new THREE.PlaneGeometry(2, 2)), {Vector2, Vector4} = THREE
  const rnd = random, all = {uView: {value: new Vector2(width / height, 1)}, uRise: {value: 0}, uFlow: {value: 0}, uBowl: {value: new Vector2()}, uFoot: {value: new Vector2()}, uSize: {value: SIZE}, uTilt: {value: .3}, tCloud: {value: null}, uKick: {value: 0}, uGlow: {value: 0}, uSnare: {value: 0}, uWide: {value: .1}}
  // a wide picture wants more land at its sides than the phone's
  const half = Math.min(2.1, Math.max(1, width / height + .12)), widen = L => { if (half === 1) return {}; const more = []; for (const side of [-1, 1]) for (let x = 1.16; x < half + .1 && L.rocks.length + more.length < 16; x += .26 + rnd() * .22) { const r = L.rocks[Math.floor(rnd() * L.rocks.length)]; more.push([side * x, r[1] * (.72 + .4 * rnd()), r[2] * (.8 + .5 * rnd()), r[3], 0, .5, r[6]]) } return {box: [-half, L.box[1], half, L.box[3]], rocks: [...more, ...L.rocks]} }
  const sheets = []; for (let i = 0; i < LAND.length; i++) { const L = LAND[i]; sheets.push({...L, ...widen(L), seed: (seed % 53) + i * 3}); yield "land" }
  const ink = yield* createInk(THREE, renderer, {rnd, detail: clamp(quality?.detail ?? .7), sheets, kept}); all.tCloud.value = ink.cloud; yield "ink"
  const put = (order, vertexShader, fragmentShader, uniforms = {}, geometry = flat, more) => { const material = keep(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...all, ...uniforms}, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...more})), m = new THREE.Mesh(geometry, material); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return {mesh: m, u: material.uniforms} }

  const paper = put(0, S.PAPER_V, S.PAPER_F, {uSun: {value: new Vector4(.06, 0, .078, 0)}}); yield "paper"
  const unit = keep(new THREE.PlaneGeometry(1, 1, 24, 48)); yield "layers"
  const layers = []; for (let i = 0; i < LAND.length; i++) { const L = LAND[i]; layers.push(put(i === 5 ? 75 : 10 + i * 10, S.SHEET_V, S.SHEET_F, {uBox: {value: new Vector4(...ink.sheets[i].box)}, tInk: {value: ink.sheets[i].target.texture}, uPar: {value: L.par}, uZoom: {value: L.zoom}, uForce: {value: L.force}, uHaze: {value: L.haze}, uSeed: {value: i * .37 + .1}, uOpen: {value: 0}, uShow: {value: 1}, uDark: {value: L.dark ?? 0}}, unit)); yield "layers" }
  const on = (n, x, y, w, h, f, more) => { const L = layers[n].u; return put(11 + n * 10, S.SMALL_V, f, {uPar: L.uPar, uZoom: L.uZoom, uOpen: L.uOpen, uForce: {value: .9}, uAt: {value: new Vector4(x, y, w, h)}, ...more}) }
  const pavilion = on(2, .315, .722, .088, .088, S.PAVILION_F, {uLamp: {value: 1}}); yield "pavilion"
  const bridge = on(2, -.125, .440, .125, .0625, S.BRIDGE_F, {uWalk: {value: -.6}, uFoot2: {value: 0}}); yield "bridge"
  const birds = keep(new THREE.BufferGeometry()); { const p = [], a = [], ix = []; [[0, .56, 0], [-.11, .515, 1], [-.19, .59, 2]].forEach((b, i) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, 0); a.push(...b) } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) }); birds.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); birds.setAttribute("at", new THREE.Float32BufferAttribute(a, 3)); birds.setIndex(ix) }
  const cranes = put(35, S.CRANE_V, S.CRANE_F, {uFly: {value: 0}, uBeat: {value: 0}, uShow: {value: 0}}, birds); yield "cranes"
  const mists = []; for (const [y, h, par, pace, order] of [[.20, .26, .36, 1, 28], [.02, .22, .75, 1.7, 48]]) { mists.push(put(order, S.MIST_V, S.MIST_F, {uBand: {value: new Vector4(y, h, par * .4, pace)}, uThick: {value: 0}})); yield "mist" }
  const deep = put(70, S.PAPER_V, S.DEEP_F, {uDeep: {value: 0}}); yield "deep"
  const table = put(80, S.PAPER_V, S.TABLE_F, {uDrop: {value: 0}}); yield "table"

  const turned = [[.01, .03], [.36, .03], [.40, 0], [.47, 0], [.48, .11], [.56, .15], [.78, .33], [1.00, .58], [1.12, .80], [1.16, .95], [1.17, .99], [1.145, 1.01], [1.11, .98], [1.06, .80], [.95, .62], [.70, .40]].map(p => new Vector2(...p)), solid = {depthTest: true, depthWrite: true}
  const bowl = put(90, S.BOWL_V, S.BOWL_F, {}, keep(new THREE.LatheGeometry(turned, 72)), solid); yield "bowl"; const tea = put(91, S.TEA_V, S.TEA_F, {uNeedle: {value: 0}}, keep(new THREE.CircleGeometry(1.06, 48)), solid); yield "tea"
  const cloth = keep(new THREE.PlaneGeometry(1, 1, 72, 130)); yield "cloth"; const veils = []; { let i = 0; for (const [phase, gain, tall] of [[0, 1, 1], [2.3, .7, .86], [4.4, .5, 1.12]]) { veils.push({gain, tall, ...put(100 + i, S.VEIL_V, S.VEIL_F, {uPhase: {value: phase + (seed % 7)}, uGain: {value: gain}, uTall: {value: 1}, uCurl: {value: 0}, uFan: {value: 0}, uStill: {value: 1}, uPulse: {value: 0}}, cloth)}); i++; yield "veils" } }

  const small = [S.MIST_F, S.DEEP_F, S.VEIL_F]; share(scene.children.map(m => m.material).filter(m => small.includes(m.fragmentShader))) // one shader for these, for most phones stop for every one
  let flow = seed % 29, age = -1, fold = 0, rise = -.55, before = 0, low = 0, level = 0, hold = 0, kick = 0, walk = -.62, fly = 0, beat = 0, tall = .6, glimpse = 0, needle = 0, pulse = 0, folding = false
  return {
    scene, eye,
    step({dt, music: m}) {
      dt = Math.min(.05, Math.max(0, dt || 0))
      const after = m.after || 0, gather = m.gather || 0, build = m.build || 0, near = k => Math.min(1, dt * k)
      if (age < 0 && ((m.release || 0) > 0 || after > .5 && before < .3)) { age = 0; fold = 0; folding = false; needle = 1 }
      before = after; if (age >= 0) age += dt * (.9 + .15 * (m.level || 0))
      low += ((m.low || 0) - low) * near(2); level += ((m.level || 0) - level) * near(1.5); hold += (gather - hold) * near(3); kick = Math.max(kick * Math.exp(-dt * 4), m.hitKick || 0); pulse += (kick - pulse) * near(7)
      if (age > 8 && after < .5) folding = true; if (folding) fold = Math.min(1, fold + dt * .29); if (fold >= 1) { age = -1; folding = false }
      const a = age < 0 ? 0 : age, shut = age < 0 ? 1 : fold
      // the eye: up with the steam in one pull, then on, slower and slower; and down again when the land thins
      const open = smooth(0, 3, a) * (1 - smooth(.25, 1, shut)), up = age < 0 ? -.55 : -.55 * Math.exp(-Math.pow(a / 1.5, 1.6)) + 1.0 * smooth(1, 17, a + 2)
      rise += ((age < 0 ? -.55 : lerp(up, up - .35, shut)) - rise) * (age < 0 ? 1 : near(8))
      const drop = 1.9 * smooth(.15, 3.0, a) * (1 - smooth(.30, 1, shut))
      flow += dt * (.45 + .55 * level + .25 * low) * (1 - .8 * hold) * (1 - .75 * open)
      all.uFlow.value = flow; all.uRise.value = rise; all.uKick.value = pulse; all.uGlow.value = level; all.uSnare.value = m.hitSnare || 0; all.uTilt.value = .30 + .10 * shut * needle
      all.uFoot.value.set(FOOT[0], FOOT[1] - drop); all.uBowl.value.set(FOOT[0], FOOT[1] + SIZE * .86 - drop); table.u.uDrop.value = drop; table.mesh.visible = bowl.mesh.visible = tea.mesh.visible = drop < 1.6; tea.u.uNeedle.value = needle
      // in the verse, for a moment, the steam in the paper looks like far mountains
      const peek = age < 0 ? .42 * smooth(0, .5, build) * (1 - hold) * smooth(.35, .95, Math.sin(flow * .55)) : 0; glimpse += (peek - glimpse) * near(1.2)
      layers.forEach((L, i) => { const n = Math.max(0, 4 - i), o = i === 5 ? 1 : age < 0 ? 0 : smooth(.05 + n * .28, 1.7 + n * .34, a) * (1 - smooth(.08 + i * .10, .50 + i * .11, shut)), show = age < 0 ? (i === 1 ? glimpse : 0) : 1 - .85 * smooth(.04 + i * .09, .38 + i * .10, shut); L.u.uOpen.value = age < 0 ? 1 : i === 5 ? 1 : o; L.u.uShow.value = i === 5 && age >= 0 ? smooth(.35, 1.9, a) * (1 - smooth(.7, .98, shut)) : show; L.mesh.visible = L.u.uShow.value > .004 && (age < 0 || o > .004) })
      const mid = age < 0 ? 0 : layers[2].u.uOpen.value; pavilion.mesh.visible = bridge.mesh.visible = mid > .5; if (mid > .5) { walk += dt * .052; beat += dt * (2.2 + level); fly += dt * .060 } else if (age < 0) { walk = -.62; fly = 0 }
      bridge.u.uWalk.value = Math.min(.9, walk); bridge.u.uFoot2.value = walk * 90; pavilion.u.uLamp.value = .9 + .25 * pulse
      cranes.u.uFly.value = fly + .12; cranes.u.uBeat.value = beat; cranes.u.uShow.value = smooth(2.6, 4, a) * (1 - smooth(.1, .5, shut)); cranes.mesh.visible = cranes.u.uShow.value > .01
      for (const M of mists) { M.u.uThick.value = .85 * smooth(.8, 3, a) * (1 - smooth(.6, .98, shut)); M.mesh.visible = M.u.uThick.value > .004 }
      deep.u.uDeep.value = smooth(.2, 1.4, a) * (1 - smooth(.7, .98, shut)); deep.mesh.visible = deep.u.uDeep.value > .003
      paper.u.uSun.value.set(.062, lerp(.04, .60, smooth(2.6, 11, a)) - .12 * shut, .074, smooth(3.4, 6, a) * (1 - smooth(.15, .7, shut)))
      // the steam: fuller with the build, a thin high thread in the held breath, a fan on the release
      tall += ((.56 + .30 * build + .22 * hold - .08 * (m.hush || 0)) - tall) * near(1.2); const fan = age < 0 ? 0 : smooth(0, 2.6, a) * (1 - shut), gone = age < 0 ? 1 : Math.max(1 - smooth(.8, 2.1, a), smooth(.55, 1, shut))
      for (const v of veils) { v.u.uTall.value = tall * v.tall + .9 * fan; v.u.uCurl.value = (.25 + .6 * low) * (1 - .8 * hold); v.u.uStill.value = 1 - .55 * hold; v.u.uFan.value = fan; v.u.uPulse.value = pulse; v.u.uGain.value = v.gain * (.75 + .5 * build + .3 * hold) * gone * (1 + fan); v.mesh.visible = gone > .004 }
    },
    draw() { ink.next() },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); all.uView.value.set(w / h, 1) },
    dispose() { ink.dispose(); for (const o of owned) o.dispose() }
  }
}
