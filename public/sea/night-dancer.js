// Somebody dances alone on a pale ground in a low sun. On the release the hem of the white skirt runs out over the whole land, its folds stand up as one turning spiral of dunes,
// and far off in the haze others let theirs go too. At the rest the land is drawn back into the skirt, and they bow.
import {createLeave, leaving} from "./night-leave.js"
import {sharing} from "./night-join.js"
import {SKY_VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, CLOTH_VERT, CLOTH_FRAG, BODY_VERT, BODY_FRAG, SAND_VERT, SAND_FRAG, FOLDS} from "./night-dancer-shaders.js"

import {exterior} from "./night-dancer-place.js"

export const about = {name: "dancer", says: "a dancer whose skirt becomes the turning land"}

const sat = x => Math.max(0, Math.min(1, x || 0)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const LAND = 80 // how far the hem runs

// Poses of an arm in the dancer's own room (x to the side, y up, z forward): two middle points and the fingertip. The shoulder is fixed to the chest.
const ARM = {
  low: [.34, 1.22, .08, .40, .98, .20, .10, .92, .32], front: [.36, 1.40, .10, .44, 1.26, .34, .07, 1.26, .44], side: [.38, 1.50, .04, .62, 1.42, .12, .86, 1.34, .16],
  high: [.36, 1.66, .02, .44, 1.96, .10, .07, 2.12, .14], reach: [.24, 1.66, -.02, .40, 1.90, -.04, .56, 2.14, .02], wing: [.36, 1.58, -.06, .62, 1.66, -.12, .88, 1.80, -.10], back: [.32, 1.34, -.14, .54, 1.20, -.30, .72, 1.18, -.48],
}
// What the two arms do in the verse, one after the other; the right one leads.
const RIGHT = [ARM.low, ARM.front, ARM.high, ARM.reach, ARM.side, ARM.front, ARM.side, ARM.wing], LEFT = [ARM.low, ARM.front, ARM.side, ARM.side, ARM.wing, ARM.front, ARM.high, ARM.side]

function* net(THREE, across, round) { // s across, j round
  const pos = new Float32Array((across + 1) * (round + 1) * 3), ix = []
  for (let i = 0, k = 0; i <= across; i++) for (let j = 0; j <= round; j++, k += 3) { pos[k] = i / across; pos[k + 1] = j / round }
  yield; for (let i = 0; i < across; i++) for (let j = 0; j < round; j++) { if (!j && i % 30 === 29) yield; const a = i * (round + 1) + j, b = a + round + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
  return {pos, ix}
}
function tubes(rows, round) {
  const pos = [], ix = []
  for (let t = 0; t < 7; t++) { const from = pos.length / 3
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= round; j++) pos.push(i / rows, j / round * Math.PI * 2, t)
    for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const a = from + i * (round + 1) + j, b = a + round + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) } }
  return {pos: new Float32Array(pos), ix}
}

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / height, .3, 2000), kept = [], v3 = n => Array.from({length: n}, () => new THREE.Vector3())
  const tube = v3(32), body = v3(4), armA = v3(4), armB = v3(4)
  const u = Object.fromEntries(Object.entries({uPhase: 0, uAfter: 0, uThere: 0, uHaze: 62, uHem: 2, uWave: 0, uSkirtR: 2, uSkirt: 2, uHemH: .2, uHemY: .2, uFly: 0, uWind: 0, uFar: 0, uGlow: 0, uStill: 0, uTall: height, uPlaceOpen: 1}).map(([k, value]) => [k, {value}]))
  Object.assign(u, {uWaist: {value: new THREE.Vector3(0, 1, 0)}, uTwist: {value: new Float32Array(5)}, uHeave: {value: new Float32Array(5)}, uTube: {value: tube}, uFront: {value: new THREE.Vector3(0, 0, 1)}, uBody: {value: body}, uArmA: {value: armA}, uArmB: {value: armB}})
  const add = (geo, vertexShader, fragmentShader, more = {}, Kind = THREE.Mesh) => { const isSand=Kind===THREE.Points; fragmentShader="uniform float uPlaceOpen;\n"+fragmentShader.replace(/gl_FragColor = vec4\(c, 1\.\);/g,"gl_FragColor=vec4(c*uPlaceOpen,uPlaceOpen);").replace("vFade * .42);","vFade * .42*uPlaceOpen);"); const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, ...(isSand?{}:{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}), ...more, forceSinglePass: more.side===THREE.DoubleSide}), it = new Kind(geo, mat); it.frustumCulled = false; scene.add(it); kept.push(geo, mat); return it }
  const shape = ({pos, ix}, Kind = THREE.BufferGeometry) => { const g = new Kind(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); return g }

  yield; const sky=add(new THREE.SphereGeometry(10, 24, 16), SKY_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}); sky.renderOrder = -1
  const ground = add(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), GROUND_VERT, GROUND_FRAG); ground.renderOrder = 5
  yield; const clothMesh=add(shape(yield* net(THREE, 132, FOLDS * 18)), CLOTH_VERT, CLOTH_FRAG, {side: THREE.DoubleSide}); clothMesh.renderOrder=2
  yield; const one = shape(tubes(18, 12), THREE.InstancedBufferGeometry); one.instanceCount = 1; one.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1, 0]), 4)) // the dancer is one of the others, at home: one shader for all
  const bodyMesh = add(one, BODY_VERT, BODY_FRAG, {side: THREE.DoubleSide, defines: {FAR: 1}, uniforms: {...u, uThere: {value: 1}}}); bodyMesh.renderOrder = 1

  // The others: place, size, how they stand turned, and how much later they let go.
  const at = [[-18, -79, 1.7, 1.1, .0], [-32, -105, 2.1, 2.3, .4], [-56, -142, 2.6, .4, .8], [-52, -196, 3.2, 3.0, 1.1], [14, -99, 1.9, 4.1, .4], [-36, -65, 1.8, 5.2, .8], [-13, -173, 2.6, 1.9, 1.1], [-80, -214, 3.0, 3.7, 1.5]]
  yield; const place = new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap(a => a.slice(0, 4))), 4), late = new THREE.InstancedBufferAttribute(new Float32Array(at.map(a => a[4])), 1)
  const far = (made, vs, fs, order) => { const g = shape(made, THREE.InstancedBufferGeometry); g.instanceCount = at.length; g.setAttribute("aPlace", place); g.setAttribute("aLate", late); const m = add(g, vs, fs, {side: THREE.DoubleSide, defines: {FAR: 1}}); m.renderOrder = order; return m }
  const others = [far(yield* net(THREE, 36, FOLDS * 8), CLOTH_VERT, CLOTH_FRAG, 4)]; yield; others.push(far(tubes(8, 6), BODY_VERT, BODY_FRAG, 3))

  yield; const grains = 2100, seeds = new Float32Array(grains * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  yield; const sandGeo = new THREE.BufferGeometry(); sandGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(grains * 3), 3)); sandGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4))
  const sand = add(sandGeo, SAND_VERT, SAND_FRAG, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}, THREE.Points); sand.renderOrder = 10

  const world=yield* exterior(THREE,scene,kept), site=world.site, outerSee=site.see, way=createLeave(THREE,scene,{outside:[world.mesh],like:sand.material}); yield* sharing([sand.material,way.veil.material]); yield* way.prepare(); yield; let entry=0, entered=false, interiorWide=false, interiorSand=false
  site.see=(e,own,open,she)=>{ if(own<1&&own>.85)entered=true; outerSee(e,own,open,she); const left=own<.9999&&world.gone>=0,go=leaving(left?world.gone:-1),alpha=left?(go.room>.002?1:0):open*soft(.05,.42,own); if(left&&alpha)way.on(go.room,go.light,go.out); else way.off(); u.uPlaceOpen.value=alpha;ground.material.depthWrite=alpha>.998&&world.u.uOutside.value<.002; sky.visible=ground.visible=clothMesh.visible=bodyMesh.visible=alpha>.002; others[0].visible=others[1].visible=alpha>.002&&interiorWide; sand.visible=alpha>.002&&interiorSand }

  // Everything that moves follows its goal as a weight on a spring does, so nothing ever starts or stops at once.
  yield; const springs = [], spring = (x, w, damp = 1) => { const s = {x, v: 0, w, damp, to: x}; springs.push(s); return s }
  const low = spring(.15, 2.5), build = spring(0, 1.6), gather = spring(0, 2.6), quiet = spring(1, .8), open = spring(.2, 1.5, .8), fly = spring(0, 1.3), lift = spring(0, 4.5, .5), near = spring(0, .30), rise = spring(0, 1.25), rest = spring(0, 1.45), gait = spring(.25, 1.1), cloth = spring(.25, 1.0), wind = spring(0, 1.1), grow = spring(0, 5), lean = spring(0, 1.5), look = spring(0, .8)
  const arm = [RIGHT, LEFT].map(list => list[0].map((x, i) => spring(x, 2.5 - .12 * i, .9))) // the shoulder first, the fingers last
  const head = [spring(0, 1.7), spring(0, 1.7), spring(0, 1.7)], twist = new Float32Array(10), heave = new Float32Array(10)
  let phase = 0, dance = 0, turn = .6, land = .6, hem = 0, others1 = 0, out = false, been = false, since = 0
  const set = (v, x, y, z) => { const c = Math.cos(turn), s = Math.sin(turn); return v.set(x * c + z * s, y, z * c - x * s) }

  function step({dt, music, her}) {
    dt = Math.min(.05, dt || 0); const m = music, after = sat(m.after), h = dt
    if ((m.release > .15 || after > .9) && !out && !been) { out = true; been = true; since = 0 } else if (out && after < .86 && !site.stay && world.gone < 0) out = false
    since += dt
    low.to = sat(m.low); build.to = sat(m.build); gather.to = sat(m.gather); quiet.to = sat(m.hush)
    const calm = been && (!out || world.gone>=0) ? 1 : 0, E = low.x
    // how the cloth is: a flower in the quiet, wide and flying as the song grows, held in the breath
    dance += dt * (.30 + .55 * E + .25 * build.x) * (1 - .85 * gather.x)
    const flower = .5 + .5 * Math.sin(phase * .62)
    fly.to = calm ? 0 : sat(.10 + .55 * build.x + .35 * E + .5 * gather.x - .2 * quiet.x)
    open.to = calm ? .25 : sat(.16 + .34 * flower * (1 - build.x) + .45 * build.x + .25 * E * build.x + .5 * gather.x)
    lift.to = .22 * sat(m.hitKick) + .10 * E * fly.x + .16 * gather.x + .45 * sat(m.hitSwell)
    // the hem runs out in even proportion, twice as far in every two thirds of a second, and comes home the same way
    const span = Math.log(LAND / 2.5); grow.to = out ? 1.32 : -1.35; hem += grow.x * dt
    if (hem < 0) { hem = 0; grow.v = 0; grow.x = Math.max(0, grow.x) } if (hem > span) { hem = span; grow.v = 0; grow.x = Math.min(0, grow.x) }
    others1 = Math.max(0, Math.min(5.2, others1 + dt * (out && since > 2.2 ? 1.0 : out ? 0 : -1.3)))
    const wide = soft(.2, 2.2, hem) // 0: a skirt, 1: the land
    wind.to = out ? 1.25 + .035 * since : .25 * wide; rest.to = calm && hem < .9 ? 1 : 0
    // the turn: arms near the body make it quicker, as with every dancer
    const reach = (Math.abs(arm[0][6].x) + Math.abs(arm[1][6].x)) / 1.7
    gait.to = calm ? .22 * (1 - rest.x) : (.34 + .75 * build.x + .25 * E) * (1.25 - .55 * reach) * (1 - .72 * gather.x) + .25 * wide
    cloth.to = mix(gait.x, .105, wide)
    turn += gait.x * dt; land += cloth.x * dt; phase += dt * (1 + .5 * E)
    twist[0] = land
    for (let i = 1; i < 5; i++) { const w = 7.5 - i * .9; twist[i + 5] += (w * w * (twist[i - 1] - twist[i]) - 1.15 * w * (twist[i + 5] - twist[i + 4] * (i > 1 ? .5 : 0)) + 1.15 * w * .5 * cloth.x) * h; twist[i] += twist[i + 5] * h }
    heave[0] = lift.x * .35
    for (let i = 1; i < 5; i++) { const w = 8 - i; heave[i + 5] += (w * w * (heave[i - 1] * 1.12 - heave[i]) - .9 * w * heave[i + 5]) * h; heave[i] += heave[i + 5] * h }

    // the arms, the back, the head
    const beat = dance * .55, pose = (list, ahead, i) => { const x = (beat + ahead) % list.length, n = Math.floor(x), f = soft(.1, .9, x - n); return mix(list[n][i], list[(n + 1) % list.length][i], f) }
    for (let a = 0; a < 2; a++) { const list = a ? LEFT : RIGHT
      for (let i = 0; i < 9; i++) { let to = pose(list, a ? 7.7 : 8, i)
        to = mix(to, ARM.high[i], soft(.1, .9, gather.x)); to = mix(to, mix(ARM.wing[i], a ? ARM.side[i] : ARM.reach[i], .5 + .5 * Math.sin(phase * .45 + a * 2)), wide); to = mix(to, ARM.back[i], rest.x)
        if (i % 3 === 1) to += .03 * Math.sin(phase * 1.1 + a + i) * (1 - rest.x); arm[a][i].to = to } }
    lean.to = rest.x * .95 - .16 * gather.x - .14 * wide * (1 - rest.x) - .07 * Math.sin(beat * 1.57)
    const up = .13 * Math.max(gather.x, fly.x * .6) * (1 - rest.x), dip = rest.x * .20, hip = .99 + up - dip, sway = .05 * (arm[0][7].x - arm[1][7].x), bow = lean.x
    const chestY = hip + .40 - .10 * Math.max(0, bow), chestZ = .30 * bow, neckY = hip + .64 - .34 * Math.max(0, bow), neckZ = .58 * bow
    set(tube[0], 0, hip - .05, 0); set(tube[1], -sway * .5, hip + .17, chestZ * .15 + .02); set(tube[2], sway, chestY, chestZ); set(tube[3], sway * 1.3, neckY, neckZ)
    head[0].to = .35 * (arm[0][6].x * soft(1, 2, arm[0][7].x) - arm[1][6].x * soft(1, 2, arm[1][7].x)); head[1].to = .22 * (arm[0][7].x + arm[1][7].x - 2.6); head[2].to = rest.x
    const hx = sway * 1.3 + head[0].x * .22, hz = neckZ + .02 + head[2].x * .10 - head[1].x * .10, hy = neckY - .05
    set(tube[4], sway * 1.3, hy, neckZ); set(tube[5], mix(sway * 1.3, hx, .33), hy + .09 - head[2].x * .05, mix(neckZ, hz, .33)); set(tube[6], mix(sway * 1.3, hx, .66), hy + .18 - head[2].x * .10, mix(neckZ, hz, .66)); set(tube[7], hx, hy + .26 - head[2].x * .15, hz)
    for (let i = 0; i < 4; i++) set(tube[8 + i], hx * .9, hy + .17 + .035 * i - head[2].x * .08, hz - .075 - .012 * i)
    for (let a = 0; a < 2; a++) { const s = a ? -1 : 1, P = arm[a], dy = chestY - 1.39, dz = chestZ, k = 12 + a * 4
      set(tube[k], s * .125 + sway, 1.47 + dy - .08 * Math.max(0, bow), dz * 1.35); for (let i = 0; i < 3; i++) set(tube[k + 1 + i], s * P[i * 3].x + sway, P[i * 3 + 1].x + dy, P[i * 3 + 2].x + dz * 1.2) }
    set(tube[20], -.06, hip - .04, 0); set(tube[21], -.05, hip * .66, .02); set(tube[22], -.01, hip * .33, .0); set(tube[23], 0, .0, .02)
    const knee = .30 * fly.x * (1 - rest.x); set(tube[24], .07, hip - .04, 0); set(tube[25], .12 + knee * .5, hip * .70, .10 + knee * .5); set(tube[26], .10 + knee * .6, hip * .42, .02 - knee * .6); set(tube[27], .05, .02 + knee * .9, -.12 - knee * .3)
    for (let i = 0; i < 4; i++) { body[i].copy(tube[i]); armA[i].copy(tube[12 + i]); armB[i].copy(tube[16 + i]) }
    set(u.uFront.value, 0, 0, 1); set(u.uWaist.value, 0, hip + .02, 0)

    for (const s of springs) { s.v += (s.w * s.w * (s.to - s.x) - 2 * s.damp * s.w * s.v) * h; s.x += s.v * h }
    const skirt = mix(1.25, 2.55, sat(open.x)), hemH = mix(.30, .63, sat(fly.x)) * mix(1, .25, wide) * (1 - .8 * rest.x)
    u.uPhase.value = phase; u.uAfter.value = wide; u.uSkirtR.value = u.uSkirt.value = skirt; u.uHem.value = skirt * Math.exp(hem); u.uHemH.value = u.uHemY.value = hemH; u.uFly.value = sat(fly.x) * (1 - .6 * wide)
    u.uWave.value = soft(0, .5, hem) * (1 - soft(span - .9, span, hem)) * (out ? 1 : .45); u.uWind.value = wind.x; u.uStill.value = soft(span - .8, span, hem); u.uFar.value = others1; u.uThere.value = Math.max(soft(.01, .9, wide), sat(others1)); u.uGlow.value = sat(lift.x * 2)
    u.uTwist.value.set(twist.subarray(0, 5)); u.uHeave.value.set(heave.subarray(0, 5)); interiorSand = wide > .01; interiorWide = wide > .01 || others1 > .01

    // the eye: from afar, nearer and nearer until the breath; the wave lifts it; home again with the cloth
    near.to = Math.max(build.x, gather.x, wide); rise.w = out ? 2.3 : 1.25 /* the running hem is as high as five metres and is under the lens two seconds after the release: by then the lens is above it */; rise.to = out ? soft(0, 1.7, since) : sat(hem / span) * .8; look.to = out ? soft(2.2, 5.2, since) : 0
    const r = rise.x, D = mix(mix(26, 17, sat(near.x)), 25, r), H = mix(mix(2.2, 1.3, sat(near.x)), 8.6 - 1.5 * look.x, r), side = mix(-.055, .030, sat(near.x)) + .08 * look.x * r + .035 * Math.sin(phase * .05)
    entry+=((entered||out||!site.stay?1:0)-entry)*Math.min(1,dt*.8); const camD=mix(26,D,entry), camSide=side*entry; eye.position.set(Math.sin(camSide)*camD,H,Math.cos(camSide)*camD)
    const down = Math.atan2(H - 1.1, D), high = mix(.125, .035 - .018 * look.x, r), pitch = -mix(down + high, Math.min(down + high,.275),soft(.25,.85,r)) // the dancer stands this angle above the middle
    eye.rotation.set(pitch, camSide, 0, "YXZ"); eye.updateMatrixWorld(); u.uHaze.value = mix(62, 120, r); world.step(dt,m,her,eye); site.see(eye,1,1)
  }
  const resize = (w, h) => { eye.aspect = w / h; eye.updateProjectionMatrix(); u.uTall.value = h }
  for (let i = 0; i < 5; i++) twist[i] = land
  eye.position.set(0,2.2,26); eye.lookAt(0,1,0); eye.updateMatrixWorld(); site.see(eye,1,1); return {scene, eye, place:site, step, resize, dispose() { way.dispose(); for (const k of kept) k.dispose() }}
}
