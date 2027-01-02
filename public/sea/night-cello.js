// A cello 45 m long leans in the dark, warm varnish, a long soft light along its belly, golden dust in the light of its f-holes.
// She goes in by the right f-hole, and inside it is as large as a cathedral: evening comes through the two f-holes, dust lies on
// the wood in the figures of the sound. On the release the body breathes, the dust stands up as a star of standing waves, and the
// belly opens like a lid to an evening sky without other instruments. On the way back the belly stands a hand open, light
// falling out all round, and the whole cello is left standing in the sea.
import {HIGH, LONG, NEAR, TAIL, TILT, F_MID, F_SIDE, SHELL_X, widthAt, plate, sweep, join, fTexture, bassBar, outer} from "./night-cello-body.js"
import * as S from "./night-cello-shaders.js"
import {createClock} from "./night-clock.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
export const about = {name: "cello", says: "inside a cello as large as a cathedral, the dust stands up as sound and the lid opens to the evening"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const LOW = HIGH + TILT * (TAIL - F_MID) // how high the belly lies over the tail: it leans, so that the f-holes look at us
const angle = (w, h) => 78 - 7 * ramp(.7, 1.4, w / h) // a wide window comes closer
const lots = (THREE, random) => { const t = new THREE.DataTexture(Uint8Array.from({length: 4096}, () => random() * 256), 64, 64, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
const MODES = [[2, 5], [3, 4], [1, 6], [4, 5], [3, 7], [2, 3]]

// Seven narrow, tall vaults frame the chamber instead of filling its middle.
// Use indexed halves, not duplicated tubes; build in small chunks.
function* vaultRibs(THREE) {
  const p=[],n=[],q=[],qn=[],uv=[],ix=[],A=56,B=12
  for (const z of [-14,-24,-35,-57,-68,-80,-91]) {
    const depth=ramp(-14,-91,z), w=widthAt((NEAR-z)/LONG)*LONG*.97+3.5, h=66+30*depth, radius=1.20-.48*depth
    for(const side of [-1,1]){
      const base=p.length/3
      for(let j=0;j<=A;j++){
        const a=j/A*Math.PI/2,c=Math.cos(a),s=Math.sin(a),nx=c/w,ny=s/h,d=Math.hypot(nx,ny)
        for(let k=0;k<=B;k++){
          const b=k/B*2*Math.PI,u=Math.cos(b),v=Math.sin(b),X=side*nx/d,Y=ny/d
          // Feet extend into floor/side wall, upper seam is round and meets its twin.
          const r=radius*(.83+.17*s)
          p.push(side*w*c+X*r*u,1.2+h*s+Y*r*u,z+(.68-.22*depth)*v)
          const axial=.68-.22*depth, L=Math.hypot(u/r,v/axial)
          n.push(X*u/r/L,Y*u/r/L,v/axial/L)
          uv.push(j/A,k/B,3)
          // Low side timber, extending in depth as the two halves part.
          q.push(side*(w+1.7+3.6*s)+side*.95*u,1.4+5.2*s+.78*v,z+7.0*s+1.1*v)
          qn.push(side*u,0.68*v,0.73*v)
        }
        if(j%14===13)yield "carving the vault"
      }
      for(let j=0;j<A;j++)for(let k=0;k<B;k++){const a=base+j*(B+1)+k,b=a+B+1;side>0?ix.push(a,b,a+1,b,b+1,a+1):ix.push(a,a+1,b,b,a+1,b+1)}
      yield "a vault rib"
    }
  }
  const g=new THREE.BufferGeometry()
  for(const [key,array] of [["position",p],["normal",n],["aUv",uv],["aOpen",q],["aOpenN",qn]]){g.setAttribute(key,new THREE.Float32BufferAttribute(array,3));yield "a vault attribute"}
  g.setIndex(ix);yield "a vault index";return g
}
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(angle(width, height), width / height, .5, 1500), detail = Math.max(.4, Math.min(1, quality?.detail ?? .8)), owned = []
  const keep = x => (owned.push(x), x), v3 = (...a) => new THREE.Vector3(...a), val = value => ({value})
  const u = {uT: val(0), uLow: val(0), uKick: val(0), uEve: val(.6), uLift: val(0), uOpen: val(0), uFlood: val(0), uBow: val(0), uSeed: val(seed % 97), uDust: val(.8), uShape: val(0), uCam: val(v3()), uStar: val(v3(0, 22, -42)), uMode: val(new THREE.Vector4()), uLid: val(new THREE.Matrix4()), uLidInv: val(new THREE.Matrix4()), uF: val(keep(yield* fTexture(THREE))), uN: val(keep(lots(THREE, random))),
    uOwnSea: val(1), uSeaOpen: val(1), uOut: val(0), uWave: val(0), uWaveT: val(0), uBreathe: val(0), uSwing: val(0), uReach: val(42), uCamL: val(v3()), uUnproject: val(new THREE.Matrix4()), uPixel: val(height), uTurn: val(0), uStarK: val(0), uSize: val(16), uForm: val(new THREE.Vector2()), uRibOpen: val(0), uLand: val(0), uGatherDust: val(0)}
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
  blocks.push([new THREE.CylinderGeometry(5, 5, HIGH, 16, 6, true), at(0, HIGH / 2, TAIL - .6), 1]); const blockMesh = add(yield* join(THREE, blocks), rib)
  const bassMesh = add(yield* bassBar(THREE, -1.7, HIGH + 4.5), belly, 0, lid)

  // The f-holes are the single evening source; the arches measure the body.
  // Each carved rib is one joined vault when shut. Its two rounded half ribs
  // open with the lid into low curved gunwales; the feet remain in the wood.
  const vault = add(yield* vaultRibs(THREE), rib), quad = new THREE.PlaneGeometry(2,2)
  vault.name="carved vault ribs"
  const sky = add(quad, paint(S.SKY_VS, S.SKY_FS, {depthWrite:false,...solid}), 2)

  // Light in the dusty air, and the dust itself
  const boxes = [-1, 1].map(s => [new THREE.BoxGeometry(16, 1, 40), at(s * F_SIDE, .5, F_MID)]), shafts = add(yield* join(THREE, boxes), paint(S.SHAFT_VS, S.SHAFT_FS, {...air, depthTest: false, side: THREE.BackSide}, {uOwnSea: val(1)}), 4)
  const COUNT = Math.round(32000 * detail), pos = new Float32Array(COUNT * 3), seeds = new Uint16Array(COUNT * 4)
  for (let i = 0; i < COUNT; i++) {
    if (i % 800 === 0) yield "dust"
    const s = .08 + .86 * random(), w = widthAt(s) * .9
    pos.set([(random() * 2 - 1) * w * LONG, -3.2, NEAR - s * LONG], i * 3)
    for (let k = 0; k < 4; k++) seeds[i * 4 + k] = random() * 65535
  }
  const grains = keep(new THREE.BufferGeometry()); grains.setAttribute("position", new THREE.BufferAttribute(pos, 3)); grains.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4, true))
  const dust = new THREE.Points(grains, paint(S.DUST_VS, S.DUST_FS, {...air, depthTest: false}, {uOwnSea: val(1)})); dust.name = "fold of gold dust"; dust.frustumCulled = false; dust.renderOrder = 7; scene.add(dust)


  // The cello in the sea, leaning a little, drawn first so what it hides costs nothing; through its f-hole the lit chamber is seen
  const shell = new THREE.Group(); shell.name = "whole cello exterior"; shell.position.set(0, 9, 17.6); shell.rotation.set(-.05, 0, .035); scene.add(shell)
  const [bellyGeo, restGeo, beamGeo, windowGeo, rimGeo] = yield* outer(THREE), apart = (x = 1) => ({uOwnSea: val(x)}) // the cello, its windows, the light and the air each have their own measure of how much of them is there
  const wood = paint(S.RIB_VS, S.RIB_FS, solid, apart(0))
  const shellBelly = add(bellyGeo, wood, -2, shell), shellRest = add(restGeo, wood, -2, shell)
  shellBelly.position.set(0, -9, -17.6); shellRest.position.set(0, -9, -17.6)
  const clear = add(rimGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, blendDst: THREE.ZeroFactor}, apart(0)), -1.8, shell), dusk = add(quad, paint(S.SKY_VS, S.SKY_FS, {depthWrite: false, ...solid}, {uSeaOpen: val(0), uCam: val(v3())}), -1.9); clear.position.set(0, -9, -17.6)
  const gateGlow = add(quad, paint(S.GLOW_VS, S.GLOW_FS, air, {uWide: val(3.2), uAt: val(v3(0, 9, 15.6)), uColor: val(new THREE.Color())}), 9)
  const beam = add(beamGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, depthWrite: false}, apart()), 9) // dust in the light that falls out of the gate hole
  const windows = add(windowGeo, paint(S.RIB_VS, S.RIB_FS, {...solid, depthWrite: false}, apart()), 8, shellBelly) // it goes with the belly as that opens, and lies over the room behind it
  yield* sharing([gateGlow.material, dust.material]) // the glow and dust are one program; no far-instrument program

  let t = 0, low = .2, build = 0, gather = 0, full = 0, kick = 0, since = -1, shut = 0, way = 0, shape = 0, lift = 0, wave = 0, near = 0, left = false, out = 0, ready = false, swingVal = 0, alone = 0 /* seconds since the sea last looked in */, turned = 0, beside = 0, gone = -1 /* seconds since she left */, seenOwn = 0
  const song = createClock()
  const look = v3(), p3 = v3(), pivot = v3()
  const camera = (e = eye) => { e.updateMatrixWorld(); u.uCam.value.copy(e.position); u.uUnproject.value.multiplyMatrices(e.matrixWorld, e.projectionMatrixInverse); u.uCamL.value.copy(e.position).applyMatrix4(u.uLidInv.value) }
  // As a place in the sea: the right f-hole is the gate, the eye begins just behind it; the great picture is not touched by the
  // clock, only by her leaving, and then the belly stands a hand open with the light falling out
  const SHUT_BOX = [-16, -10, 9, 8, 44, 27], WIDE = [-16, -10, 9, 8, 44, 28] // metres back; what is seen of it, shut and on the way out
  const exitStart=v3(), exitGate=v3(0,10,23), exitEnd=v3(), exitStartRot=new THREE.Quaternion(), gateRot=new THREE.Quaternion(), oldEye=v3(), oldRot=new THREE.Quaternion(), lookRot=new THREE.Quaternion(), undoRot=new THREE.Quaternion(), correction=new THREE.Quaternion(), exitAim=v3(), exitMatrix=new THREE.Matrix4(), corner=v3()
  const site = {gate: [0, 9, 17.6], box: SHUT_BOX.slice(), stay: false, glow: .35,
    see(e, own, openSea, she) {
      if (!ready) return
      if (own < 1) alone = 0
      if (own < 1 && gone < 0 && since >= 0) { if (own < seenOwn - 1e-5 && seenOwn > .5) { gone = 0; exitStart.copy(e.position); exitStartRot.copy(e.quaternion) } seenOwn = own } // she is leaving, after the release: only now may it draw itself together
      if (own < .99 && since >= 0) left = true
      if (own < 1 && gone >= 0) { // She leaves as she came, by the f-hole: back and down to it, out through the middle of it, and then the lens lets the whole cello come into the picture. Later it goes sideways with her: for a while the cello stays before it, then it lets it go
        oldEye.copy(e.position); oldRot.copy(e.quaternion)
        // Fit the whole instrument in the borrowed stage projection (not our
        // interior FOV). Retain this framing through the eight-second farewell.
        const fx=Math.abs(e.projectionMatrix.elements[0]),fy=Math.abs(e.projectionMatrix.elements[5])
        const fitZ=WIDE[5]+Math.max(29*fy/.78,14*fx/.60), centerY=17
        exitEnd.set(0,centerY+1,fitZ)
        exitAim.set(SHELL_X+.24*(fitZ-17.6)/Math.max(.05,fx),centerY,17.6)
        exitMatrix.lookAt(exitEnd,exitAim,e.up);lookRot.setFromRotationMatrix(exitMatrix)
        // The first half second passes through the f-hole, then a logarithmic
        // pullback makes the scale change gentle instead of jumping.
        const first=soft(0,.51,gone), fly=soft(.38,1.98,gone), keep=1-soft(9,13,gone)
        exitMatrix.lookAt(exitGate,look.set(0,10,-55),e.up);gateRot.setFromRotationMatrix(exitMatrix)
        p3.copy(exitStart).lerp(exitGate,first)
        p3.x=mix(p3.x,exitEnd.x,fly);p3.y=mix(p3.y,exitEnd.y,fly)
        p3.z=mix(p3.z,exitGate.z+(fitZ-exitGate.z)*(Math.exp(1.45*fly)-1)/(Math.exp(1.45)-1),fly)
        e.position.lerpVectors(oldEye,p3,keep)
        undoRot.copy(exitStartRot).slerp(gateRot,first).slerp(lookRot,fly)
        e.quaternion.copy(oldRot).slerp(undoRot,keep);e.updateMatrixWorld()
        // The stage clips by its unshifted lens. Transform the eight bounds into that lens (ordinary subtraction if not turned).
        correction.copy(oldRot).multiply(undoRot.copy(e.quaternion).invert());for(let i=0;i<3;i++){site.box[i]=Infinity;site.box[i+3]=-Infinity}
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(correction).add(oldEye);for(let k=0;k<3;k++){const v=corner.getComponent(k);site.box[k]=Math.min(site.box[k],v-3);site.box[k+3]=Math.max(site.box[k+3],v+3)}}
        if (she) she.sub(oldEye).applyQuaternion(correction.copy(oldRot).invert()).applyQuaternion(e.quaternion).add(e.position) }
      else if (own < 1) for (let i = 0; i < 6; i++) site.box[i] = SHUT_BOX[i]
      camera(e)
      // Nothing here is ever half there. The cello is solid. The hall painted in its holes lies over the true room, and where it covers that wholly the room is not drawn; beside the cello the room is never seen.
      const z = e.position.z, painted = own >= 1 ? 0 : gone >= 0 ? (ramp(24, 50, z)) : own > 0 ? ramp(19.5, 27.5, z) : 1, room = painted < 1, outside = own < 1 && z > 12.5
      const light = own >= 1 ? 1 : gone >= 0 ? 1 - ramp(0, 1.4, gone) : own > 0 ? ramp(17, 13.1, z) : 0 // glows lie over everything, so they come when she is past the wood, and go before
      u.uOwnSea.value = 1; u.uSeaOpen.value = 1; u.uOut.value = ramp(0, 1, out)
      shell.visible = gateGlow.visible = outside; beam.visible = outside && gone < 0; clear.visible = outside && room; clear.material.colorWrite = gone >= 0; windows.visible = painted > 0
      windows.material.uniforms.uOwnSea.value = mix(.86, .45, painted); beam.material.uniforms.uOwnSea.value = mix(.92, .35, ramp(18.5, 29, z))
      dusk.visible = outside && gone < 0 && openSea > 0; dusk.material.uniforms.uSeaOpen.value = openSea; dusk.material.uniforms.uCam.value.copy(e.position).y -= 950 // the evening rises round the cello before she is in it, for the sea is not drawn then; the high blue of it, with the glow only far below
      shellBelly.position.z = -17.6 + .95 * ramp(0, 1, out); shellBelly.rotation.x = -.035 * ramp(0, 1, out)
      gateGlow.material.uniforms.uColor.value.setRGB(1, .55, .22).multiplyScalar((.02 + .03 * low + .12 * ramp(0, 1, out)) * (1 - own * .75))
      shafts.material.uniforms.uOwnSea.value = .05 + .5 * light; dust.material.uniforms.uOwnSea.value = gone >= 0 ? 1-ramp(15,23,z) : .05 + .5 * light
      lid.visible = backPlate.visible = ribMesh.visible = blockMesh.visible = sky.visible = room; vault.visible = room && u.uRibOpen.value < .999; shafts.visible = room && light > 0; dust.visible = room && (light > 0 || gone >= 0)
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
      if (gone >= 0) { gone += dt; out = ramp(.6, 2.4, gone) } // the belly stands a hand open as the lens flies back, whole by four seconds
      else if (left) out = Math.min(1, out + dt / 6)
      if ((left || !site.stay) && (!song.back || since <= 0)) shut += ((since > 4 && sat(music.after) < .8 ? 1 : 0) - shut) * k(.75); const on = since < 0 ? 0 : 1 - ramp(.02, .98, shut) // the way back to rest
      swingVal = on * (ramp(.55, 3.1, since) * .90 + .10 * ramp(2.5, 12, since)); const swing = swingVal, turn = swing * 1.32, away = on * (ramp(1.2, 3.4, since) * 14 + ramp(2.5, 16, since) * 22)
      lift = since < 0 ? .04*ramp(.75,1,sat(music.gather)) : on * ramp(-.18, 1.5, since); wave += ((since < 0 ? 0 : on * (Math.exp(-Math.max(0, since - .9) * .55) * .85 + .15)) - wave) * k(5)
      shape += dt * (.040 + .20 * low + .10 * build); way += dt * (.012 + .02 * build)

      u.uGatherDust.value = Math.max(ramp(.57,.96,sat(music.build)),sat(music.gather)); u.uT.value = t; u.uLow.value = low; u.uKick.value = kick; u.uLift.value = lift; u.uRibOpen.value = soft(.35,2.5,since); u.uOpen.value = ramp(0, .8, swing); u.uFlood.value = ramp(.05, .9, swing)
      u.uEve.value = (.70 + .12 * low + .16 * build) * (1 - .22 * gather) + .30 * lift; u.uBow.value = since < 0 ? gather * .30 : mix(.30, 1, ramp(0, 1.1, since)); u.uDust.value = .75 + .25 * low
      u.uWave.value = wave + .035 * low; u.uWaveT.value += dt * (.35 + .65 * wave); u.uBreathe.value = .16 * Math.sin(t * .55) + .30 * (low - .3) - .55 * gather + .9 * on * Math.sin(ramp(0, 1.6, since) * 3.14); u.uSwing.value = .25 * (low - .3) - .5 * gather + on * ramp(0, .9, since)
      const mi = Math.floor(shape) % 6, a = MODES[mi], b = MODES[(mi + 1) % 6]; u.uMode.value.set(a[0], a[1], b[0], b[1]); u.uShape.value = ramp(.45, 1, shape % 1)
      // One soft volumetric fold, then six lobes, then a wide ring.
      // The last ring remains lifted until it settles onto the back plate at 16s.
      const phase = Math.max(0,since), fi = phase < 5 ? 0 : phase < 10 ? 1 : 2
      u.uForm.value.set(fi,Math.min(2,fi+1))
      u.uStarK.value = fi===0?soft(3.2,5,phase):fi===1?soft(8,10,phase):0
      const land=soft(10.8,16,phase); u.uLand.value=land
      u.uTurn.value = .12*Math.sin(t*.47)+.045*Math.sin(t*.19)
      u.uStar.value.set(0,mix(28+on*(5*ramp(1,3,since)+3*ramp(4,9,since)),.6,land)-2.7*soft(15.5,16,phase),-44)
      u.uSize.value = (22+5*ramp(.5,3,since)+4*ramp(10,16,since))*(.70+.30*ramp(.46,.95,eye.aspect))
      u.uLift.value = lift // the ring descends as a single body instead of dispersing into empty air



      // The belly turns on its far edge until it stands against the evening
      pivot.set(0, LOW, TAIL); lid.matrix.makeRotationX(-Math.atan(TILT) - turn); p3.set(0, -HIGH, -TAIL).applyMatrix4(lid.matrix); lid.matrix.setPosition(p3.x, p3.y + pivot.y + away * .62, p3.z + pivot.z - away); lid.matrixWorldNeedsUpdate = true
      u.uLid.value.copy(lid.matrix); u.uLidInv.value.copy(lid.matrix).invert(); u.uReach.value = 42 + 34 * u.uOpen.value
      near += ((since < 0 ? ramp(0, 1, build * .75 + .25 * gather) : on) - near) * k(2); const w = on * ramp(.3, 3.4, since)
      turned += ((alone > .2 ? 1 : 0) - turned) * k(.6); beside += (turned - beside) * k(.6); alone += dt; const aside = beside * (1 - w); // once she is inside the lens goes a little to the left and looks across to the lit side
      eye.position.set(Math.sin(t * .13) * .9 - 4.2 * aside, 9 + .6 * Math.sin(t * .17) + 2 * w + 12 * on * ramp(3, 15, since), mix(13, 8 + 4.5 - 10 * near - Math.min(4, way * 8) + 9 * w, w)); look.set(Math.sin(t * .11) * .8 + 2.5 * aside, eye.position.y + mix(42, 47, w) - 61*land, eye.position.z - 90); eye.lookAt(look); camera()
      by.set(0, 12 + 10 * lift, -18); her.step(h, eye, dt); ready = true; site.see(eye, 1, 1) // see() is not called while she is inside, so step leaves everything as the inside picture needs it
    },
    resize(w, h) { eye.fov = angle(w, h); eye.aspect = w / h; eye.updateProjectionMatrix(); u.uPixel.value = h; camera() },
    dispose() { for (const x of owned) x.dispose() }}
}
