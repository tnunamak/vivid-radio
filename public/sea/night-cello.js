// A cello 45 m long leans in the dark, warm varnish, a long soft light along its belly, golden dust in the light of its f-holes.
// She goes in by the right f-hole, and inside it is as large as a cathedral: evening comes through the two f-holes, dust lies on
// the wood in the figures of the sound. On the release the body breathes, the dust stands up as a star of standing waves, and the
// belly opens like a lid to an evening sky where other instruments drift. On the way back the belly stands a hand open, light
// falling out all round, and the whole cello is left standing in the sea.
import {HIGH, LONG, NEAR, TAIL, TILT, F_MID, F_SIDE, widthAt, plate, sweep, join, fTexture, instrument, bassBar, outer} from "./night-cello-body.js"
import * as S from "./night-cello-shaders.js"
import {createClock} from "./night-clock.js"
import {createHer} from "./night-her.js"
import {share} from "./night-join.js"
export const about = {name: "cello", says: "inside a cello as large as a cathedral, the dust stands up as sound and the lid opens to the evening"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const LOW = HIGH + TILT * (TAIL - F_MID) // how high the belly lies over the tail: it leans, so that the f-holes look at us
const angle = (w, h) => 78 - 7 * ramp(.7, 1.4, w / h) // a wide window comes closer
const lots = (THREE, random) => { const t = new THREE.DataTexture(Uint8Array.from({length: 4096}, () => random() * 256), 64, 64, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
const MODES = [[2, 5], [3, 4], [1, 6], [4, 5], [3, 7], [2, 3]]

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(angle(width, height), width / height, .5, 1500), detail = Math.max(.4, Math.min(1, quality?.detail ?? .8)), owned = []
  const keep = x => (owned.push(x), x), v3 = (...a) => new THREE.Vector3(...a), val = value => ({value})
  const u = {uT: val(0), uLow: val(0), uKick: val(0), uEve: val(.6), uLift: val(0), uOpen: val(0), uFlood: val(0), uBow: val(0), uSeed: val(seed % 97), uDust: val(.8), uShape: val(0), uCam: val(v3()), uLamp: val(v3()), uMan: val(v3(16.2, -.8, -60)), uStar: val(v3(0, 22, -42)), uMode: val(new THREE.Vector4()), uLid: val(new THREE.Matrix4()), uLidInv: val(new THREE.Matrix4()), uF: val(keep(yield* fTexture(THREE))), uN: val(keep(lots(THREE, random))),
    uOwnSea: val(1), uSeaOpen: val(1), uOut: val(0), uWave: val(0), uWaveT: val(0), uBreathe: val(0), uSwing: val(0), uReach: val(42), uCamL: val(v3()), uUnproject: val(new THREE.Matrix4()), uPixel: val(height), uTurn: val(0), uStarK: val(0), uSize: val(16), uForm: val(new THREE.Vector2())}
  const by = v3(0, 14, -18), her = createHer(THREE, {by, reach: 6}); Object.assign(u, her.u)
  const paint = (vertexShader, fragmentShader, more = {}, own = {}) => keep(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...own}, side: THREE.DoubleSide, ...more}))
  const add = (g, m, order = 0, to = scene) => { const o = new THREE.Mesh(keep(g), m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o }, air = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}, solid = {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)

  const lid = new THREE.Group(); lid.matrixAutoUpdate = false; scene.add(lid)
  const belly = paint(S.PLATE_VS, S.BELLY_FS, solid, {uTop: val(1)}); add(yield* plate(THREE, 44, 96, HIGH, 4.5, 1.1), belly, 0, lid)
  const backPlate = add(yield* plate(THREE, 32, 72, 0, -4, 0), paint(S.PLATE_VS, S.BACK_FS, solid, {uTop: val(0)}))
  const ribs = Array.from({length: 11}, (_, i) => [0, HIGH * i / 10]), rib = paint(S.RIB_VS, S.RIB_FS, solid)
  const ribMesh = add(yield* sweep(THREE, 16, [{profile: ribs, kind: 0}, {profile: [[0, 2.6], [1, 2.3], [1, -.3]], kind: 1}, {profile: [[0, HIGH - 2.6], [1, HIGH - 2.3], [1, HIGH]], kind: 1}]), rib)
  const blocks = []; for (const side of [-1, 1]) for (const [w, s, r] of [[.184, .322, 2.5], [.236, .612, 2.9]]) blocks.push([new THREE.CylinderGeometry(r, r, HIGH, 7, 6, true), at(side * w * .87 * LONG, HIGH / 2, NEAR - s * LONG, 0, .4), 1])
  blocks.push([new THREE.CylinderGeometry(5, 5, HIGH, 16, 6, true), at(0, HIGH / 2, TAIL - .6), 1], [new THREE.CylinderGeometry(1.1, 1.1, HIGH + 3, 16, 8, true), at(13, HIGH / 2 + .5, -66), 2]); const blockMesh = add(yield* join(THREE, blocks), rib)
  const bassMesh = add(yield* bassBar(THREE, -1.7, HIGH + 4.5), belly, 0, lid)

  // Somebody tiny, with a lamp
  const man = add(yield* join(THREE, [[new THREE.SphereGeometry(.26, 10, 8), at(0, 2.02, 0), 15], [new THREE.CylinderGeometry(.09, .11, .3, 6), at(0, 1.78, 0), 15],
    [new THREE.SphereGeometry(.42, 10, 8), at(0, 1.58, 0), 15], [new THREE.CylinderGeometry(.07, .09, .95, 6), at(-.48, 1.28, .18, .5, 0, .55), 15], [new THREE.CylinderGeometry(.07, .09, .9, 6), at(.46, 1.22, -.05, -.2, 0, -.35), 15],
    [new THREE.CylinderGeometry(.11, .13, 1.05, 6), at(-.20, .52, .06, .12, 0, .10), 15], [new THREE.CylinderGeometry(.11, .13, 1.05, 6), at(.22, .52, -.08, -.18, 0, -.12), 15]]), rib)
  man.position.copy(u.uMan.value); man.scale.set(1.7, 1.7, 1.1)
  const coat = add(yield* join(THREE, [[new THREE.CylinderGeometry(.40, .68, 1.25, 12, 3, true), at(0, -.62, 0), 15]]), rib)
  coat.position.copy(u.uMan.value).y += 1.62 * 1.7; coat.scale.set(1.7, 1.7, 1.1)
  const flame = add(new THREE.PlaneGeometry(2, 2), paint(S.GLOW_VS, S.GLOW_FS, {...air, depthTest: false}, {uWide: val(.85), uAt: u.uLamp, uColor: val(new THREE.Color(4.5, 2.3, .8))}), 6)
  const quad = new THREE.PlaneGeometry(2, 2), halo = add(quad, paint(S.GLOW_VS, S.GLOW_FS, {...air, depthTest: false}, {uWide: val(3.6), uAt: u.uLamp, uColor: val(new THREE.Color(.75, .34, .10))}), 6)

  // Evening outside, and the others
  const sky = add(quad, paint(S.SKY_VS, S.SKY_FS, {depthWrite: false, ...solid}), 2), others = new THREE.InstancedMesh(keep(yield* instrument(THREE)), paint(S.FAR_VS, S.FAR_FS, solid), 7); others.frustumCulled = false; others.renderOrder = 1; scene.add(others)
  const PLACES = [[-82, 236, -215, 150, .55, -.34], [96, 300, -250, 170, -.60, .46], [-70, 560, -330, 175, .40, 1.00], [122, 150, -330, 150, -.4, -.25], [-176, 190, -520, 190, .6, .30], [130, 640, -430, 190, -.45, -.70], [-190, 560, -640, 190, .4, .35]].map(p => [...p, random() * 6])

  // Light in the dusty air, and the dust itself
  const boxes = [-1, 1].map(s => [new THREE.BoxGeometry(16, 1, 40), at(s * F_SIDE, .5, F_MID)]), shafts = add(yield* join(THREE, boxes), paint(S.SHAFT_VS, S.SHAFT_FS, {...air, depthTest: false, side: THREE.BackSide}, {uOwnSea: val(1)}), 4)
  const COUNT = Math.round(46000 * detail), pos = new Float32Array(COUNT * 3), dir = new Float32Array(COUNT * 3), seeds = new Uint16Array(COUNT * 4) /* lots from 0 to 1 */, d = v3(), side = v3(), PLANES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1]].map(p => v3(...p).normalize())
  for (let i = 0; i < COUNT; i++) { if (i % 1200 === 0) yield "dust"; const s = .08 + .86 * random(), w = widthAt(s) * .9; pos.set([(random() * 2 - 1) * w * LONG, -3.2, NEAR - s * LONG], i * 3)
    do d.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1); while (d.lengthSq() > 1 || d.lengthSq() < .01); const a = i * 2.399963 + random() * .01, pl = PLANES[i % 9]; if (i % 10 < 8) { d.set(pl.y - pl.z + .3, pl.z - pl.x, pl.x - pl.y + .1).cross(pl).normalize(); side.crossVectors(pl, d); d.multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)) } d.normalize(); dir.set([d.x, d.y, d.z], i * 3); for (let k = 0; k < 4; k++) seeds[i * 4 + k] = random() * 65535 }
  const grains = keep(new THREE.BufferGeometry()); grains.setAttribute("position", new THREE.BufferAttribute(pos, 3)); grains.setAttribute("aDir", new THREE.BufferAttribute(dir, 3)); grains.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4, true))
  const dust = new THREE.Points(grains, paint(S.DUST_VS, S.DUST_FS, {...air, depthTest: false}, {uOwnSea: val(1)})); dust.frustumCulled = false; dust.renderOrder = 7; scene.add(dust)
  const heart = add(quad, paint(S.GLOW_VS, S.GLOW_FS, {...air, depthTest: false}, {uWide: val(14), uAt: u.uStar, uColor: val(new THREE.Color())}), 5)

  // The cello in the sea, leaning a little, drawn first so what it hides costs nothing; through its f-hole the lit chamber is seen
  const shell = new THREE.Group(); shell.position.set(0, 9, 17.6); shell.rotation.set(-.05, 0, .035); scene.add(shell)
  const [bellyGeo, restGeo, beamGeo, windowGeo, rimGeo] = yield* outer(THREE), apart = (x = 1) => ({uOwnSea: val(x)}) // the cello, its windows, the light and the air each have their own measure of how much of them is there
  const wood = paint(S.RIB_VS, S.RIB_FS, solid, apart(0))
  const shellBelly = add(bellyGeo, wood, -2, shell), shellRest = add(restGeo, wood, -2, shell)
  shellBelly.position.set(0, -9, -17.6); shellRest.position.set(0, -9, -17.6)
  const clear = add(rimGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, blendDst: THREE.ZeroFactor}, apart(0)), -1.8, shell), dusk = add(quad, paint(S.SKY_VS, S.SKY_FS, {depthWrite: false, ...solid}, {uSeaOpen: val(0), uCam: val(v3())}), -1.9); clear.position.set(0, -9, -17.6)
  const gateGlow = add(quad, paint(S.GLOW_VS, S.GLOW_FS, air, {uWide: val(3.2), uAt: val(v3(0, 9, 15.6)), uColor: val(new THREE.Color())}), 9)
  const beam = add(beamGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, depthWrite: false}, apart()), 9) // dust in the light that falls out of the gate hole
  const windows = add(windowGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, depthWrite: false}, apart()), 8, shellBelly) // it goes with the belly as that opens, and lies over the room behind it
  share([flame.material, halo.material, heart.material, gateGlow.material, dust.material]) // the glows and the dust are one program: eight for the whole place

  let t = 0, low = .2, build = 0, gather = 0, full = 0, kick = 0, since = -1, shut = 0, way = 0, shape = 0, form = 0, lift = 0, wave = 0, near = 0, left = false, out = 0, ready = false, swingVal = 0, alone = 0 /* seconds since the sea last looked in */, turned = 0, beside = 0, gone = -1 /* seconds since she left */, seenOwn = 0
  const song = createClock()
  const look = v3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = v3(), s3 = v3(), pivot = v3()
  const camera = (e = eye) => { e.updateMatrixWorld(); u.uCam.value.copy(e.position); u.uUnproject.value.multiplyMatrices(e.matrixWorld, e.projectionMatrixInverse); u.uCamL.value.copy(e.position).applyMatrix4(u.uLidInv.value) }
  // As a place in the sea: the right f-hole is the gate, the eye begins just behind it; the great picture is not touched by the
  // clock, only by her leaving, and then the belly stands a hand open with the light falling out
  const AWAY = 76, SHUT_BOX = [-16, -10, 9, 8, 44, 27], WIDE = [-16, -10, 9, 8, 44, 28] // metres back; what is seen of it, shut and on the way out
  const oldEye=v3(), oldRot=new THREE.Quaternion(), lookRot=new THREE.Quaternion(), undoRot=new THREE.Quaternion(), correction=new THREE.Quaternion(), exitAim=v3(), exitMatrix=new THREE.Matrix4(), corner=v3()
  const site = {gate: [0, 9, 17.6], box: SHUT_BOX.slice(), stay: false, glow: .35,
    see(e, own, openSea, she) {
      if (!ready) return
      if (own < 1) alone = 0
      if (own < 1 && gone < 0 && since >= 0) { if (own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own } // she is leaving, after the release: only now may it draw itself together
      if (own < .99 && since >= 0) left = true
      if (own < 1 && gone >= 0) { // She leaves as she came, by the f-hole: back and down to it, out through the middle of it, and then the lens lets the whole cello come into the picture. Later it goes sideways with her: for a while the cello stays before it, then it lets it go
        const fly = soft(.2, 6.4, gone), hold = ramp(0, 3, gone) * (1 - ramp(7.2, 10.4, gone)), through = ramp(0, 1.3, gone) * (1 - ramp(2.2, 4.6, gone))
        oldEye.copy(e.position); oldRot.copy(e.quaternion); e.position.set(mix(e.position.x * (1 - hold), 0, through), mix(e.position.y + 4 * fly, 9, through), e.position.z + AWAY * fly)
        // It looks straight in while it passes the wood, and turns to the middle of the cello only when that is far enough; then back to the sea.
        const far = ramp(22, 62, e.position.z); exitAim.set(-4 * far, mix(9, 17, far), mix(-70, 16, far))
        exitMatrix.lookAt(e.position,exitAim,e.up);lookRot.setFromRotationMatrix(exitMatrix);e.quaternion.slerp(lookRot,ramp(0,3,gone)*(1-ramp(9,10.4,gone)));e.updateMatrixWorld()
        // The stage clips by its unshifted lens. Transform the eight bounds into that lens (ordinary subtraction if not turned).
        correction.copy(oldRot).multiply(undoRot.copy(e.quaternion).invert());for(let i=0;i<3;i++){site.box[i]=Infinity;site.box[i+3]=-Infinity}
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(correction).add(oldEye);for(let k=0;k<3;k++){const v=corner.getComponent(k);site.box[k]=Math.min(site.box[k],v);site.box[k+3]=Math.max(site.box[k+3],v)}}
        if (she) { she.x += e.position.x - oldEye.x; she.y += e.position.y - oldEye.y; she.z += e.position.z - oldEye.z } }
      else if (own < 1) for (let i = 0; i < 6; i++) site.box[i] = SHUT_BOX[i]
      camera(e)
      // Nothing here is ever half there. The cello is solid. The hall painted in its holes lies over the true room, and where it covers that wholly the room is not drawn; beside the cello the room is never seen.
      const z = e.position.z, painted = own >= 1 ? 0 : gone >= 0 ? (gone > 5.6 ? 1 : ramp(24, 50, z)) : own > 0 ? ramp(19.5, 27.5, z) : 1, room = painted < 1, outside = own < 1 && z > 12.5
      const light = own >= 1 ? 1 : gone >= 0 ? 1 - ramp(0, 1.4, gone) : own > 0 ? ramp(17, 13.1, z) : 0 // glows lie over everything, so they come when she is past the wood, and go before
      u.uOwnSea.value = 1; u.uSeaOpen.value = 1; u.uOut.value = ramp(0, 1, out)
      shell.visible = gateGlow.visible = beam.visible = outside; clear.visible = outside && room; clear.material.colorWrite = gone >= 0; windows.visible = painted > 0
      windows.material.uniforms.uOwnSea.value = mix(.86, .45, painted); beam.material.uniforms.uOwnSea.value = mix(.92, .35, ramp(18.5, 29, z))
      dusk.visible = outside && gone < 0 && openSea > 0; dusk.material.uniforms.uSeaOpen.value = openSea; dusk.material.uniforms.uCam.value.copy(e.position).y -= 950 // the evening rises round the cello before she is in it, for the sea is not drawn then; the high blue of it, with the glow only far below
      shellBelly.position.z = -17.6 + .95 * ramp(0, 1, out); shellBelly.rotation.x = -.035 * ramp(0, 1, out)
      gateGlow.material.uniforms.uColor.value.setRGB(1, .55, .22).multiplyScalar((.02 + .03 * low + .12 * ramp(0, 1, out)) * (1 - own * .75))
      halo.material.uniforms.uColor.value.setRGB(.75, .34, .10).multiplyScalar(light); flame.material.uniforms.uColor.value.setRGB(4.5, 2.3, .8).multiplyScalar(light)
      heart.material.uniforms.uColor.value.setRGB(.62, .27, .08).multiplyScalar(light * lift * (.14 + .3 * low + .25 * kick))
      shafts.material.uniforms.uOwnSea.value = .05 + .5 * light; dust.material.uniforms.uOwnSea.value = gone >= 0 ? 1 : .05 + .5 * light; dust.material.depthTest = own < 1 && gone >= 0
      lid.visible = backPlate.visible = ribMesh.visible = blockMesh.visible = man.visible = coat.visible = sky.visible = room; flame.visible = halo.visible = shafts.visible = room && light > 0; dust.visible = room && (light > 0 || gone >= 0); heart.visible = room && light > 0 && lift > .01
      others.visible = room && swingVal > .01
      const c = u.uHerAt.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      u.uHerLight.value.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
    }}
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); t += dt; const k = r => 1 - Math.exp(-dt * r)
      low += (sat(music.low) - low) * k(3); build += (sat(music.build) - build) * k(1.5); gather += (sat(music.gather) - gather) * k(2); full += (sat(music.after) - full) * k(1.5); kick = Math.max(kick * Math.exp(-dt * 5), sat(music.hitKick))
      if (since < 0 && sat(music.release) > .1) since = 0; if (since >= 0) since = song.step(since, dt, music) // the song was taken back: this clock runs back too, and waits at 0 for the next release
      if (gone >= 0) { gone += dt; out = ramp(.3, 3.8, gone) } // the belly stands a hand open as the lens flies back, whole by four seconds
      else if (left) out = Math.min(1, out + dt / 6)
      if ((left || !site.stay) && (!song.back || since <= 0)) shut += ((since > 4 && sat(music.after) < .8 ? 1 : 0) - shut) * k(.75); const on = since < 0 ? 0 : 1 - ramp(.02, .98, shut) // the way back to rest
      swingVal = on * (ramp(.55, 3.1, since) * .90 + .10 * ramp(2.5, 12, since)); const swing = swingVal, turn = swing * 1.32, away = on * (ramp(1.2, 3.4, since) * 14 + ramp(2.5, 16, since) * 22)
      lift = on * ramp(.05, 1.5, since); wave += ((since < 0 ? 0 : on * (Math.exp(-Math.max(0, since - .9) * .55) * .85 + .15)) - wave) * k(5)
      shape += dt * (.040 + .20 * low + .10 * build); form += dt * (.08 + .17 * low) * lift; way += dt * (.012 + .02 * build)

      u.uT.value = t; u.uLow.value = low; u.uKick.value = kick; u.uLift.value = lift; u.uOpen.value = ramp(0, .8, swing); u.uFlood.value = ramp(.05, .9, swing)
      u.uEve.value = (.62 + .20 * low + .22 * build) * (1 - .45 * gather) + .45 * lift; u.uBow.value = since < 0 ? gather * .30 : mix(.30, 1, ramp(0, 1.1, since)); u.uDust.value = .75 + .25 * low
      u.uWave.value = wave + .035 * low; u.uWaveT.value += dt * (.35 + .65 * wave); u.uBreathe.value = .16 * Math.sin(t * .55) + .30 * (low - .3) - .55 * gather + .9 * on * Math.sin(ramp(0, 1.6, since) * 3.14); u.uSwing.value = .25 * (low - .3) - .5 * gather + on * ramp(0, .9, since)
      const mi = Math.floor(shape) % 6, a = MODES[mi], b = MODES[(mi + 1) % 6]; u.uMode.value.set(a[0], a[1], b[0], b[1]); u.uShape.value = ramp(.45, 1, shape % 1)
      const fi = Math.floor(form) % 4; u.uForm.value.set(fi, (fi + 1) % 4); u.uStarK.value = ramp(.5, 1, form % 1); u.uTurn.value += dt * (.13 + .18 * low); u.uStar.value.set(0, 21 + on * (17 * ramp(1, 3, since) + 13 * ramp(3, 15, since)), -44); u.uSize.value = 11 + 6 * ramp(.8, 3, since)

      // The belly turns on its far edge until it stands against the evening
      pivot.set(0, LOW, TAIL); lid.matrix.makeRotationX(-Math.atan(TILT) - turn); p3.set(0, -HIGH, -TAIL).applyMatrix4(lid.matrix); lid.matrix.setPosition(p3.x, p3.y + pivot.y + away * .62, p3.z + pivot.z - away); lid.matrixWorldNeedsUpdate = true
      u.uLid.value.copy(lid.matrix); u.uLidInv.value.copy(lid.matrix).invert(); u.uReach.value = 42 + 34 * u.uOpen.value
      others.visible = swing > .01; if (swing > .01) { for (let i = 0; i < 7; i++) { const [x, y, z, size, ry, rz, o] = PLACES[i]; e.set(.10 * Math.sin(t * .11 + o), ry + .10 * Math.sin(t * .09 + o), rz + .07 * Math.sin(t * .13 + o)); q.setFromEuler(e); p3.set(x + 5 * Math.sin(t * .1 + o), y + 30 * (1 - ramp(.5, 5, since)) + 4 * Math.sin(t * .17 + o), z); s3.setScalar(size); others.setMatrixAt(i, m.compose(p3, q, s3)) } others.instanceMatrix.needsUpdate = true }

      const sway = Math.sin(t * .9) * .25; u.uLamp.value.set(14.7 + sway, 2.3 + .12 * Math.sin(t * 1.8), -56.8 + .3 * Math.sin(t * .6)); man.rotation.z = .025 * Math.sin(t * .9); coat.rotation.set(.05 * Math.sin(t * 1.13), 0, .07 * Math.sin(t * .9 + .6)) // his coat moves in the draught of the f-holes
      near += ((since < 0 ? ramp(0, 1, build * .75 + .25 * gather) : on) - near) * k(2); const w = on * ramp(.3, 3.4, since)
      turned += ((alone > .2 ? 1 : 0) - turned) * k(.6); beside += (turned - beside) * k(.6); alone += dt; const aside = beside * (1 - w); // once she is inside the lens goes a little to the left and looks across to the lit side
      eye.position.set(Math.sin(t * .13) * .9 - 4.2 * aside, 9 + .6 * Math.sin(t * .17) + 2 * w + 12 * on * ramp(3, 15, since), mix(13, 8 + 4.5 - 10 * near - Math.min(4, way * 8) + 9 * w, w)); look.set(Math.sin(t * .11) * .8 + 2.5 * aside, eye.position.y + mix(42, 47, w), eye.position.z - 90); eye.lookAt(look); camera()
      by.set(0, 12 + 10 * lift, -18); her.step(h, eye, dt); ready = true; site.see(eye, 1, 1) // see() is not called while she is inside, so step leaves everything as the inside picture needs it
    },
    resize(w, h) { eye.fov = angle(w, h); eye.aspect = w / h; eye.updateProjectionMatrix(); u.uPixel.value = h; camera() },
    dispose() { for (const x of owned) x.dispose(); others.dispose() }}
}
