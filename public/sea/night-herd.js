// A night sky without ground. Somebody small in a long coat stands on a very long ladder and lights the stars, lamps of cut glass, one after the other.
// On the release thin lines shoot from star to star, the lines swell into bodies, and the constellations walk out of the sky: a stag with the lamplighter on his back,
// the Great Bear with her young one, a bull, a horse, and a swan over them all: dark glass with the Milky Way in it. At rest they thin out again, and the stars stay where they now are.
// The beasts' flesh is in night-herd-animals.js, their steps in -walk.js, all light in -shaders.js.
import {B, KINDS, flesh} from "./night-herd-animals.js"
import {carried, createGlide, createKeeper, createWalk} from "./night-herd-walk.js"
import * as S from "./night-herd-shaders.js"
import {built} from "./night-pieces.js"
import {createHer} from "./night-her.js"
import {GATE, SHUT, WIDE, globe} from "./night-herd-globe.js"
import {atlas} from "./night-herd-atlas.js"
import {createLeave, leaving} from "./night-leave.js"
import {sharing} from "./night-join.js"
export const about = {name: "herd", says: "a lamplighter on a long ladder lights the stars; then the constellations have bodies, and walk out of the sky past us"}
const put = (array, at, x, y, z, w) => { array[at] = x; array[at + 1] = y; array[at + 2] = z; if (w !== undefined) array[at + 3] = w }
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, mix = (a, b, k) => a + (b - a) * k
// at: where it stands three seconds after the release; to: where it goes, in degrees (0 to the right, 90 towards us); beat: seconds for a round of four steps
const soft = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*k*(k*(k*6-15)+10) }
const HERD = [
  {kind: "stag", coarse: 1, s: 1, at: [-.24, -4.95], to: 47, beat: 3.3, phase: .10, far: 0, wait: .05, tint: [1, 1, 1.05], look: -.25},
  {kind: "bear", coarse: 1.3, s: 4.3, at: [1.3, -17], to: 138, beat: 19, drag: .95, phase: .55, far: .20, wait: .3, tint: [.9, 1, 1.3], look: .2},
  {kind: "bull", coarse: 1.3, s: 1.1, at: [-1.75, -11.5], to: 52, beat: 3.9, phase: .35, far: .08, wait: .2, tint: [1.15, .9, 1], look: -.2},
  {kind: "horse", coarse: 1.3, s: 1.15, at: [1.3, -12], to: 58, beat: 3.6, phase: .80, far: .10, wait: .25, tint: [.9, 1, 1.15], look: 0},
  {kind: "bear", coarse: 1.35, s: 1.7, at: [2.9, -14], to: 155, beat: 5, drag: .8, phase: .2, far: .20, wait: .45, tint: [1, 1, 1.15], look: 0, like: 1}]
const TAU = Math.PI*2, SKY = 12, RINGS = 26, SPARKS = 15, LAMPS = [["stag", 12], ["stag", 1], ["stag", 3], ["stag", 19], ["horse", 1], ["horse", 4], ["bull", 2], ["bear", 3], ["bear", 1], ["swan", 0]]

export function* create({THREE, renderer, quality, random, seed, width, height, kept}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = value => ({value}), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(48, width / Math.max(1, height), .1, 200), made = [], detail = sat(quality?.detail ?? .7)
  // the dust, painted once
  const dust = new THREE.WebGLRenderTarget(512, 512, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false}); { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {uSeed: v(seed % 41 + .5)}, vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: S.DUST_FRAG, toneMapped: false, depthTest: false})), sc = new THREE.Scene(); m.frustumCulled = false; sc.add(m); kept.push(dust, m.geometry, m.material); yield* built(renderer, sc, eye, dust); const was = renderer.getRenderTarget(); renderer.setRenderTarget(dust); renderer.render(sc, eye); renderer.setRenderTarget(was); m.geometry.dispose(); m.material.dispose() }
  yield; const her = createHer(THREE, {tall: 2.3}), u = {...her.u, uSeaFade: v(1), uSkin:v(0),uWorld:v(0), uDust: v(dust.texture), uT: v(0), uWake: v(0), uSpan: v(1), uLamp: v(V3(0, 0, -9)), uLampOn: v(1), uPulse: v(0), uSoft: v(9), uThin: v(2), uShow: v(0), uSize: v(new THREE.Vector2(width, height)), uAir: v(new THREE.Vector3(.045, .040, .135))}
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, extra = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...u, ...more}, vertexShader, fragmentShader: S.seaFragment(fragmentShader), toneMapped:false, transparent:true,forceSinglePass:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...extra})); Object.assign(m.material.defaultAttributeValues,{aAt:[0,0,0],aStar:[0,0,0,0],aRing:[0,0,0,0],aMore:[0,0,0,0],aFrom:[0,0,0],aTo:[0,0,0],aLine:[0,0,0,0]});m.frustumCulled = false; m.renderOrder = order; scene.add(m); made.push(m); return m }
  const glow = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide}
  const grid = (a, b) => { const p = [], ix = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) p.push(i / a, j / b - .5, 0); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = i * (b + 1) + j; ix.push(k, k + b + 1, k + 1, k + b + 1, k + b + 2, k + 1) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
  const many = (base, n, parts) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", base.getAttribute("position")); g.setIndex(base.getIndex()); const all = {}; for (const [name, size] of Object.entries(parts)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); all[name] = a } g.instanceCount = n; return [g, all] }

  const sky = add(new THREE.PlaneGeometry(2, 2), S.WORLD_VERT,S.WORLD_FRAG,1,{uWorld:v(0),uSeaFade:v(1)}, {depthWrite:false,side:THREE.DoubleSide})
  // the beasts. Their flesh is grown in pieces here, long before it is wanted
  const empty = () => { const g = new THREE.BufferGeometry(); for (const [n, k] of [["position", 3], ["normal", 3], ["aBone", 4], ["aWeight", 4], ["aThick", 1]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k)); g.setIndex([0, 1, 2]); return g }
  const grow = function* (kind, coarse, meshes) { const r = yield* flesh(kind, coarse); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(r.position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(r.normal, 3)); g.setAttribute("aBone", new THREE.BufferAttribute(r.bone, 4)); g.setAttribute("aWeight", new THREE.BufferAttribute(r.weight, 4, true)); g.setAttribute("aThick", new THREE.BufferAttribute(r.thick, 1)); g.setIndex(new THREE.BufferAttribute(r.index, 1)); for (const m of meshes) { m.geometry.dispose(); m.geometry = g } yield; return g }
  const beasts = HERD.map((h, i) => { const walk = createWalk(h.kind), a = h.to / 180 * Math.PI, m = add(empty(), S.BEAST_VERT,S.SKIN_FRAG, 0, {uBone: v(walk.bones), uSwell: v(0), uShow: v(0), uFar: v(h.far), uTint: v(V3(...h.tint)), uStream: v(0)}); m.rotation.y = -a; m.scale.setScalar(h.s); m.visible = false
    return {...h, walk, m, go: [Math.cos(a), Math.sin(a)], gone: 0, phase: h.phase, feet: [0, 0, 0, 0], pick: KINDS[h.kind]} })
  const glide = createGlide(), swan = add(empty(), S.BEAST_VERT,S.SKIN_FRAG, 0, {uBone: v(glide.bones), uSwell: v(0), uShow: v(0), uFar: v(.05), uTint: v(V3(1.5, 1.5, 1.6)), uStream: v(0)}); swan.visible = false; swan.rotation.order = "YXZ"
  const quills = []; for (const side of [1, -1]) for (const [row, n] of [[0, 27], [1, 24], [2, 20], [3, 16]]) for (let i = 0; i < n; i++) quills.push([mix(.02, row ? .96 : 1, i / (n - 1)), row, random(), side])
  const [feather, f] = many(grid(9, 2), quills.length, {aFeather: 4}); f.aFeather.array.set(quills.flat()); const wings = add(feather, S.WING_VERT, S.WING_FRAG, 0, {uOpen: v(0), uFlap: v(0), uSwell: swan.material.uniforms.uSwell, uShow: swan.material.uniforms.uShow, uFar: v(.05), uTint: v(V3(1.1, 1.1, 1.15)), uStream: v(0)}, {side: THREE.DoubleSide}); wings.visible = false
  yield; const SW = {kind: "swan", m: swan, walk: glide, s: 1, pick: KINDS.swan, wait: .3}, all = [...beasts, SW]
  yield* grow("stag", 1, [beasts[0].m]); yield* grow("bear", 1.35, [beasts[1].m, beasts[4].m]); yield* grow("bull", 1.3, [beasts[2].m]); yield* grow("horse", 1.3, [beasts[3].m]); yield* grow("swan", 1.2, [swan])
  const keeperWalk = createKeeper(), keeper = add(empty(), S.BEAST_VERT,S.SKIN_FRAG,2,{uBone:v(keeperWalk.bones),uShow:v(1),uSkin:v(1),uSwell:v(1)}); yield* grow("keeper", 1.1, [keeper])

  // stars, and the lines between them
  const stars = [], lines = []; for (const b of all) { const from = stars.length; for (const [bone, x, y, z] of b.pick.stars) { const n = B[bone]; stars.push({b, bone: n >= 8 && z < 0 ? n + 8 : n, x, y, z, sky: V3(), now: V3(), lamp: -1, number: random(), big: random()}) } for (const [i, j] of b.pick.lines) lines.push({a: stars[from + i], b: stars[from + j], of: b, wait: random() * .4, chalk: 0}) }
  const lamps = LAMPS.map(([kind, i], n) => { const s = stars.filter(s => s.b.kind === kind && !s.b.like)[i]; s.lamp = n; return {s, lit: 0, turn: random() * 6} })
  const chalk = [[0, 4], [1, 6], [2, 5], [3, 7], [8, 2], [4, 2], [6, 1], [9, 0]].map(([i, j]) => ({a: lamps[i].s, b: lamps[j].s, of: null, wait: 0, chalk: 0})), threads = lamps.map(l => ({a: l.s, b: {now: V3()}, of: null, thread: l})); lines.push(...chalk, ...threads)
  const quad = new THREE.PlaneGeometry(2, 2), [starShape, st] = many(quad, stars.length + 1, {aAt: 3, aStar: 4}), [lineShape, li] = many((() => { const g = new THREE.PlaneGeometry(1, 2); g.translate(.5, 0, 0); return g })(), lines.length, {aFrom: 3, aTo: 3, aLine: 4})
  add(lineShape, S.STROKE_VERT, S.STROKE_FRAG, 5, {uStroke:v(0)}, glow); add(starShape, S.PARTICLE_VERT, S.PARTICLE_FRAG, 6, {uParticle:v(0)}, glow)
  yield; const [ringShape, ri] = many(quad, RINGS * (SPARKS + 1), {aRing: 4, aMore: 4}); for (let i = 0; i < RINGS; i++) for (let k = 0; k <= SPARKS; k++) { const o = (i * (SPARKS + 1) + k) * 4; ri.aRing.array[o + 3] = -99; ri.aMore.array.set([random() * 6.283, random() * 9, 1, k ? 0 : 1], o) }
  const rings = add(ringShape, S.PARTICLE_VERT, S.PARTICLE_FRAG, 4, {uParticle:v(1)}, glow); let ring = 0
  const strike = (x, y, z, s) => { for (let k = 0; k <= SPARKS; k++) { const o = (ring * (SPARKS + 1) + k) * 4; ri.aRing.array[o] = x; ri.aRing.array[o + 1] = y; ri.aRing.array[o + 2] = z; ri.aRing.array[o + 3] = clock; ri.aMore.array[o + 2] = s * .42 } ring = (ring + 1) % RINGS; ri.aRing.needsUpdate = ri.aMore.needsUpdate = true }
  // a star of cut glass: a pyramid on every face of a ball of twenty-six faces
  yield; const cut = (() => { const p = [], n = [], c = [], A = V3(), C = V3(), D = V3(), dirs = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) dirs.push([x, y, z])
    for (const d of dirs) { const k = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]), e = V3(...d).normalize(), a = V3(Math.abs(e.y) > .9 ? 1 : 0, Math.abs(e.y) > .9 ? 0 : 1, 0).cross(e).normalize(), b = e.clone().cross(a), tip = e.clone().multiplyScalar(k === 1 ? 1 : k === 2 ? .78 : .62), sides = k === 3 ? 3 : 4, w = k === 3 ? .20 : .235
      for (let i = 0; i < sides; i++) { const at = j => { const t = (j + .5) / sides * 6.28319; return e.clone().multiplyScalar(.34).addScaledVector(a, Math.cos(t) * w).addScaledVector(b, Math.sin(t) * w) }, q = at(i), r = at(i + 1); A.subVectors(r, q); C.subVectors(tip, q); D.crossVectors(A, C).normalize(); for (const [o, co] of [[q, [1, 0, 0]], [r, [0, 1, 0]], [tip, [0, 0, 1]]]) { p.push(o.x, o.y, o.z); n.push(D.x, D.y, D.z); c.push(...co) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("aCut", new THREE.Float32BufferAttribute(c, 3)); return g })()
  const [lampShape, la] = many(cut, lamps.length, {aLamp: 4, aOwn: 3}); lampShape.setAttribute("normal", cut.getAttribute("normal")); lampShape.setAttribute("aCut", cut.getAttribute("aCut")); add(lampShape, S.LAMP_VERT, S.LAMP_FRAG, 2, {}, {side: THREE.DoubleSide})
  yield; const strip = new THREE.PlaneGeometry(1, 1); strip.translate(0, .5, 0); const lu = {uFoot: v(V3()), uHead: v(V3()), uSide: v(V3()), uRungs: v(44), uShow: v(1)}, ladder = add(strip, S.STROKE_VERT, S.STROKE_FRAG, 1.5, {...lu,uStroke:v(1)}, {transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})

  let shell, sheet, leave, sleepers = [], retreat = []
  const natural = made.map(m=>({m,transparent:m.material.transparent,depthWrite:m.material.depthWrite,blending:m.material.blending,src:m.material.blendSrc,dst:m.material.blendDst})), inside = made.map(()=>true)
  let gone = -1, seenOwn = 0, ready = false, skyWide = 20
  const frame = new THREE.PerspectiveCamera(), AWAY = 100, center = V3(0,8,-8), before=V3(), boxPoint=V3(), lensQ=new THREE.Quaternion(), backQ=new THREE.Quaternion(), earlier=V3()
  const site = {gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.24,
    see(e,own,open,she){
      if(!ready)return
      const mine=own<1
      if(mine && age>=0 && gone<0 && own<seenOwn-1e-5 && seenOwn>.5) gone=0
      if(mine)seenOwn=own
      const t=gone, left=mine&&t>=0, go=leaving(left?t:-1), k=go.out, entry=1-ease(.12,.95,own)
      if(mine && t>=0){
        const fly=soft(0,5.6,t), hold=ease(0,3,t)*(1-ease(7.2,10.4,t)), face=ease(0,3,t)*(1-ease(9,11.5,t)), dx=-e.position.x*hold, dy=mix(4*fly,11-e.position.y,face)
        // The real sea is already retreating. Match a desired angular size in either direction, rather than adding 100m to whatever distance it has reached.
        const tx=1/Math.abs(e.projectionMatrix.elements[0]), ty=1/Math.abs(e.projectionMatrix.elements[5]), x=e.position.x+dx, y=e.position.y+dy
        const desired=-8+Math.hypot(18,18/(tx*.67)), fit=WIDE[5]+Math.max((WIDE[3]+Math.abs(x))/(tx*.94),(Math.max(33-y,y+15.5))/(ty*.94))+2
        const dz=mix(AWAY*fly, Math.max(desired,fit)-e.position.z,ease(0,4,t)*face)
        before.copy(e.position);lensQ.copy(e.quaternion);e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;frame.position.copy(e.position);frame.lookAt(center);e.quaternion.slerp(frame.quaternion,face);e.updateMatrixWorld()
        // The compositor cuts with the sea's unmodified lens, one frame before see(). Transform every physical box corner into the equivalent point in that lens, not just the translation: the yaw/pitch change was clipping the globe. The margin covers the next smooth frame.
        backQ.copy(e.quaternion).invert().premultiply(lensQ); for(let i=0;i<6;i++)site.box[i]=i<3?Infinity:-Infinity
        for(let mask=0;mask<8;mask++){boxPoint.set(WIDE[mask&1?3:0],WIDE[mask&2?4:1],WIDE[mask&4?5:2]).sub(e.position).applyQuaternion(backQ).add(before)
          for(let axis=0;axis<3;axis++){const v=boxPoint.getComponent(axis);site.box[axis]=Math.min(site.box[axis],v-3);site.box[axis+3]=Math.max(site.box[axis+3],v+3)}}
        if(she){she.x+=dx;she.y+=dy;she.z+=dz}
      }
      // Keep the entire night solid; the globe comes in over it as one depth-tested exterior, then the whole night darkens and dissolves.
      const cover=mine?(t<0?entry:k):0, insideFade=left?(go.room>.002?1:0):mine?Math.min(ease(.01,.8,open),ease(.05,.75,own)):1
      shell.show(cover,t<0?.10:mix(.10,1,k),clock,mine?(t<0?entry:k):0)
      if(left&&go.room>.002)leave.on(go.room,go.light,k);else leave.off()
      // The lens is retreating; these four distant forms need fewer of the same skinned triangles during the two-picture overlap.
      for(const r of retreat)r.m.geometry=left&&go.out>.002&&go.room>.002?r.far:r.near
      u.uSeaFade.value=insideFade
      // On the way in the sky comes first, behind the glass: where the sea has gone there are already stars, and the globe melts into them
      const first=mine&&t<0,skyFade=first?ease(.55,1,open):insideFade;sky.renderOrder=mine?-1:1;sky.material.uniforms.uSeaFade.value=skyFade;if(mine){sky.quaternion.copy(e.quaternion);sky.position.set(0,0,-60).applyQuaternion(e.quaternion).add(e.position);sky.scale.set(62/Math.abs(e.projectionMatrix.elements[0])+20,62/Math.abs(e.projectionMatrix.elements[5])+20,1)}else{sky.quaternion.identity();sky.position.set(e.position.x,e.position.y,e.position.z-60);sky.scale.set(skyWide,40,1)}sky.updateMatrixWorld()
      for(let i=0;i<natural.length;i++){
        const a=natural[i],m=a.m,fading=insideFade<.999; m.visible=inside[i]&&(m===sky?skyFade:insideFade)>.001
        // Sky, beasts, feathers and lamps are genuinely opaque now. Draw them before the veil; only the soft stars/ladder remain blended.
        m.material.transparent=left&&insideFade===1&&(a.depthWrite||m===sky)?false:a.transparent
        m.material.depthWrite=a.depthWrite&&(!fading||t>=0)
        if(fading && a.blending!==THREE.CustomBlending){m.material.blending=THREE.CustomBlending;m.material.blendSrc=THREE.OneFactor;m.material.blendDst=THREE.OneMinusSrcAlphaFactor}
        else {m.material.blending=a.blending;m.material.blendSrc=a.src;m.material.blendDst=a.dst}
      }
      // the herd asleep behind the door: dim shapes, from when one can look in until the night of its own closes round us
      const doze=mine&&t<0?(1-ease(.05,.8,own))*ease(95,45,e.position.z-GATE[2]):0;for(const m of sleepers){m.visible=doze>.004;m.material.uniforms.uSeaFade.value=doze}
      const c=u.uHerAt.value,l=u.uHerLight.value
      if(she)c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));else c.set(her.at.x,her.at.y,her.at.z,her.radius*her.here)
      l.w=1/(Math.max(.01,c.w)*her.reach)**2
    }}
  let clock = 0, pull = 0, climbing = 0, age = -1, was = false, near = 0, tour = 0, low = .3, beat = 0, calm = 0, flap = 0, ticks = 0, note = 0, had = false, side = 0, span = 1
  const at = V3(), p = V3(), q = V3(), hand = V3(), ride = V3(), seat = V3(), CAM = V3(0, .62, 0)
  // a wide picture has room: there the herd spreads out
  const look = () => { span = 1 + sat((eye.aspect - .56) / 1.2) * 1.15; u.uSpan.value = span; eye.updateProjectionMatrix() }
  const walkOf = b => b.s * b.walk.stride / b.beat
  const place = (b, t) => { const d = t < 0 ? 0 : b.gone - 5 * walkOf(b) * .95; b.m.position.set(b.at[0] * (b.kind === "stag" ? 1 : span) + b.go[0] * d + side * (b.drag || 0), 0, b.at[1] + b.go[1] * d); b.m.scale.setScalar(b.s * (b.kind === "stag" || b.coarse === 1.3 && b.kind === "bear" ? 1 : 1 + .28 * (span - 1))); b.walk.pose(b.phase, 1, .04 * Math.sin(clock * .31 + b.phase * 9), b.look + .12 * Math.sin(clock * .23 + b.phase * 5)); b.m.updateMatrixWorld() }
  const placeSwan = t => { const k = Math.max(0, t); swan.position.set(mix(1.2, -.55, ease(-1, 3.2, k)) * span - 1.5 * (span - 1) + side * .95, 3.72 + .06 * Math.sin(clock * .6), -12 + .12 * k); swan.rotation.set(.06 + .05 * Math.sin(clock * .4), -1.95, .45 + .04 * Math.sin(clock * .33)); swan.scale.setScalar(1.55); swan.updateMatrixWorld(); wings.position.copy(swan.position); wings.rotation.copy(swan.rotation); wings.scale.copy(swan.scale); wings.updateMatrixWorld(); glide.pose(clock, flap, .5) }
  const joint = (s, out) => { carried(out, s.b.walk.bones, s.bone, s.x, s.y, s.z); return out.applyMatrix4(s.b.m.matrixWorld) }
  const stagBack = out => carried(out, beasts[0].walk.bones, 2, .07, .955, 0).applyMatrix4(beasts[0].m.matrixWorld)
  // the sky before: every star stands on the line from us to where its joint will be when the beast begins, far out, and a little beside it
  const spread = () => { for (const b of beasts) place(b, -1); placeSwan(3); for (const s of stars) { joint(s, p).sub(CAM); p.multiplyScalar(SKY / -p.z); const r = s.lamp >= 0 ? .5 : .28; s.sky.set(CAM.x + p.x + (hash(s.number) - .5) * r, CAM.y + p.y + (hash(s.number + 3) - .5) * r, CAM.z - SKY) }
    // the lamps keep their distance from one another and from the place where the lamplighter ends; the last one hangs at his hand there
    stagBack(seat).sub(CAM).multiplyScalar(SKY / -seat.z).add(CAM); const away = (A, x, y, r) => { const dx = A.x - x, dy = A.y - y, d = Math.hypot(dx, dy) || .01; if (d < r) { A.x += dx / d * (r - d) * .5; A.y += dy / d * (r - d) * .5 } }
    for (let n = 0; n < 60; n++) for (const a of lamps) { const A = a.s.sky; if (a === lamps[2]) { A.x = seat.x + .58; A.y = seat.y + .84; continue } away(A, seat.x, seat.y + .45, 1.0); for (const b of lamps) if (a !== b) { const C = b.s.sky, dx = A.x - C.x, dy = A.y - C.y, d = Math.hypot(dx, dy) || .01; if (d < 1.25 * Math.sqrt(span)) { const k = (1.25 * Math.sqrt(span) - d) * .25 / d; A.x += dx * k; A.y += dy * k; C.x -= dx * k; C.y -= dy * k } } A.x = Math.max(-1.95 * span, Math.min(1.95 * span, A.x)); A.y = Math.max(CAM.y + .5, Math.min(CAM.y + 4.5, A.y)) } }
  const layout = () => { const c = clock, f = flap; clock = flap = 0; spread(); clock = c; flap = f }
  const hash = x => { const s = Math.sin(x * 127.1 + 3.3) * 43758.5453; return s - Math.floor(s) }
  eye.position.copy(CAM); look(); yield; layout()
  // A whole globe on the way in and out. Its shell fades into the same sky and the original herd. In it the herd sleeps: each in the direction in which it will stand, and as large or larger, only further off.
  const DOZE = [2.6, 1.12, 2, 1.9], LARGER = [1.5, 1.12, 1.5, 1.5], APART = [1, 1.3, 1.45, 1.6], asleep = []
  for (let i = 0; i < 4; i++) { const b = beasts[i], near = Math.sign(Math.cos(b.to / 180 * Math.PI)), walk = createWalk(b.kind), k = DOZE[i], out = a => (a.sub(CAM).multiplyScalar(k).add(CAM)), own = stars.filter(s => s.b === b && s.z * near >= 0), m = new THREE.Mesh(b.m.geometry, new THREE.ShaderMaterial({uniforms: {...b.m.material.uniforms, uSeaFade: v(0), uShow: v(1), uSwell: v(1), uSkin: v(3), uBone: v(walk.bones)}, vertexShader: b.m.material.vertexShader, fragmentShader: b.m.material.fragmentShader, toneMapped: false, transparent: true, forceSinglePass: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}))
    walk.pose(b.phase, 1, .04 * Math.sin(b.phase * 9), b.look + .12 * Math.sin(b.phase * 5)); place(b, -1); m.position.copy(out(b.m.position.clone())); m.position.x *= APART[i]; m.scale.setScalar(b.m.scale.x * k * LARGER[i]); m.position.y -= .9 * b.m.scale.x * k * (LARGER[i] - 1); m.rotation.copy(b.m.rotation); m.updateMatrixWorld(); m.visible = false; m.frustumCulled = false; m.renderOrder = -.3; scene.add(m); sleepers.push(m)
    asleep.push({at: own.map(s => carried(V3(), walk.bones, s.bone, s.x, s.y, s.z).applyMatrix4(m.matrixWorld).toArray()), links: lines.filter(l => own.includes(l.a) && own.includes(l.b)).map(l => [own.indexOf(l.a), own.indexOf(l.b)]), big: b.s * k}); yield "the herd asleep" }
  sheet = yield* atlas(THREE, renderer, {stag: beasts[0].m, bear: beasts[1].m, bull: beasts[2].m, horse: beasts[3].m, swan}, wings, stars, lines, detail > .5 ? 2040 : 1536)
  shell = yield* globe(THREE, u, random, sheet, asleep); scene.add(shell.root); shell.root.visible = false
  for(const [kind, meshes] of [["bear",[beasts[1].m,beasts[4].m]],["bull",[beasts[2].m]],["horse",[beasts[3].m]],["swan",[swan]]]){const far=yield* grow(kind,2,[]);for(const m of meshes)retreat.push({m,near:m.geometry,far})}
  leave=createLeave(THREE,scene,{outside:shell.made,solid:shell.made.filter(m=>m.material.uniforms.uWorld.value!==7),like:ladder.material});leave.veil.material.forceSinglePass=true
  yield* sharing([...made.filter(m=>m.material.vertexShader===S.STROKE_VERT).map(m=>m.material),leave.veil.material]);leave.ready();yield "the room and globe"
  // its parts go to the card one by one, drawn into a spot that nobody sees, and not all in the first picture of the globe
  { const spot = new THREE.WebGLRenderTarget(4, 4), page = new THREE.Scene(), parts = [...shell.made.map(m=>[m.geometry,m.material]),...retreat.filter((r,i)=>retreat.findIndex(x=>x.far===r.far)===i).map(r=>[r.far,r.m.material])].map(([g,m]) => { const o = new THREE.Mesh(g, m); o.frustumCulled = o.visible = false; page.add(o); return o }); yield* built(renderer, page, eye, spot)
    for (const o of parts) { o.visible = true; const was = renderer.getRenderTarget(); renderer.setRenderTarget(spot); renderer.render(page, eye); renderer.setRenderTarget(was); o.visible = false; yield false } spot.dispose() }
  const step = ({dt, music: m, her: h}) => {
    dt = Math.max(0, Math.min(.05, dt || 0)); clock += dt; for(let i=0;i<made.length;i++)made[i].visible=inside[i]
    const go = (m.release || 0) > .15; if (go && !was && age < 0) { age = 0 } was = go; if (age >= 0) age += dt; if(gone>=0)gone+=dt
    low += (sat(m.low) - low) * (1 - Math.exp(-dt * 2)); beat = Math.max(sat(m.hitKick), beat * Math.exp(-dt * 3)); calm += ((age > 9 && !site.stay && gone < 0 ? sat(1.15 - 1.3 * sat(m.after)) : 0) - calm) * (1 - Math.exp(-dt * .55))
    pull += ((age < 0 ? sat(m.gather) : 0) - pull) * (1 - Math.exp(-dt * (age < 0 ? 30 : 6))); const draw = pull, out = Math.min(13, Math.max(0, age))
    near += ((age >= 0 ? 1 : sat(.62 * sat(m.build) + .42 * sat(m.gather))) - near) * (1 - Math.exp(-dt * (age >= 0 ? 3 : 1.6)))
    u.uT.value = clock; u.uWake.value = age < 0 ? .10 * sat(m.level) : Math.max(ease(.1, 2.6, age) * (1 - .62 * calm), .10 * sat(m.level) * (1 - ease(.1, 2.6, age))); u.uPulse.value = beat * .6; u.uShow.value = 1 - calm
    // the beasts
    const walking = age < 0 ? 0 : (1 + 2.1 * Math.exp(-age / .95)) * (1-.97*ease(8,13,age))
    for (const b of beasts) { const d = walking * dt * walkOf(b) * (.86 + .30 * low) * (1 - .8 * calm); b.gone += d; b.phase += d / (b.s * b.walk.stride); place(b, out)
      const k = age < 0 ? 0 : b.kind === "stag" ? ease(.4, 2.0, age) : ease(.45, 2.2, age - b.wait), a = b.m.material.uniforms; a.uSwell.value = mix(k, .05, ease(.2, 1, calm)); a.uShow.value = age < 0 ? 0 : (b.kind === "stag" ? ease(-.2, .2, age) : ease(.15, .7, age - b.wait)) * (1 - ease(.45, 1, calm)); a.uStream.value = clock * .012 + b.at[0]; b.m.visible = a.uShow.value > .002
      if (age >= 0) b.walk.legs.forEach(([, right, when], i) => { const n = Math.floor(b.phase - when); if (n !== b.feet[i]) { if (age > .5 && calm < .5) { p.set(b.walk.tips[i], .01, (right ? -1 : 1) * .09).applyMatrix4(b.m.matrixWorld); strike(p.x, p.y, p.z, b.s) } b.feet[i] = n } }) }
    flap += dt * (1.25 + .5 * low) * (age < 0 ? .3 : 1); placeSwan(out); { const a = swan.material.uniforms; a.uSwell.value = age < 0 ? 0 : ease(.3, 1.9, age); a.uShow.value = age < 0 ? 0 : ease(.3, 1.7, age) * (1 - ease(.45, 1, calm)); wings.material.uniforms.uOpen.value = age < 0 ? 0 : ease(.5, 2.9, age); wings.material.uniforms.uFlap.value = flap; swan.visible = wings.visible = a.uShow.value > .002 }
    // we: nearer and nearer to the lamplighter; then slowly back before the herd
    const back = Math.max(0, out - 1.5); side += ((beasts[0].m.position.x - beasts[0].at[0]) * .92 * (age > 0 ? ease(1.2, 4, age) : 0) - side) * (1 - Math.exp(-dt * 2)); eye.position.set(CAM.x + side + .05 * Math.sin(clock * .21), CAM.y + .03 * Math.sin(clock * .27), CAM.z + mix(5.2, 0, near) * (age < 0 ? 1 : Math.exp(-age * 3)) + .17 * back * (1 - .5 * calm))
    at.set(eye.position.x, eye.position.y - .07, eye.position.z - 1); eye.lookAt(at); eye.updateMatrixWorld()
    // the stars: lamps in the sky, then burning joints
    const tremble = draw * draw * .035, fly = age < 0 ? 0 : 1, glowing = age < 0 ? 0 : ease(0, .5, age)
    for (let i = 0; i < stars.length; i++) { const s = stars[i], k = fly ? s.b === beasts[0] ? ease(0, .3, age) : ease(.0, 1.5, age - s.b.wait * .6) : 0; p.copy(s.sky); p.x = mix(p.x, .1, draw * .07) + Math.sin(clock * 31 + s.number * 60) * tremble; p.y = mix(p.y, CAM.y + 2.2, draw * .07) + Math.cos(clock * 27 + s.number * 50) * tremble; if (s.lamp >= 0) p.x += .03 * Math.sin(clock * .7 + s.number * 9)
      if (fly) { joint(s, q); at.copy(eye.position).sub(q).normalize(); q.addScaledVector(at, .10 * s.b.s); p.lerp(q, k) } s.now.copy(p); put(st.aAt.array, i * 3, p.x, p.y, p.z) }
    // the lamplighter goes from lamp to lamp, and at last to where the stag's back will be
    const want = age >= 0 ? 2 : m.build > .62 || m.gather > .05 ? 2 : m.build > .12 ? 1 : 0; tour += Math.max(-dt * .30, Math.min(dt * .30, want - tour)); const t0 = Math.min(1, Math.floor(tour)), f0 = ease(0, 1, tour - t0), moving = sat(4 * (tour - t0) * (1 - tour + t0))
    for (let i = 0; i < lamps.length; i++) { const l = lamps[i], mine = i === 3 && tour > -.1 ? 1 : i === 4 && tour > .96 ? 1 : i === 2 && tour > 1.96 ? 1 : 0; l.lit += ((age >= 0 ? 1 : mine) - l.lit) * (1 - Math.exp(-dt * 1.4)) }
    const size = .82, spot = (i, out) => i === 2 ? out.copy(seat) : out.copy(lamps[i === 0 ? 3 : 4].s.now).add(at.set(-.52, -.86, .1)); spot(t0, p); spot(Math.min(2, t0 + 1), q); ride.copy(p).lerp(q, t0 >= 2 ? 0 : f0)
    const lift = age < 0 ? 0 : ease(0, 1.5, age), kScale = mix(size, .25, lift); if (lift > 0) { stagBack(q); ride.lerp(q, lift) }
    keeper.position.copy(ride); keeper.scale.setScalar(kScale); keeper.rotation.set(0, mix(.45, -.62, lift), 0); keeper.updateMatrixWorld()
    const busy = (1 - moving) * (1 - draw); climbing += dt * 3 * sat((moving - .05) / .1); keeperWalk.pose({reach: mix(mix(.25, .82, busy), .95, lift), rub: busy * Math.sin(clock * 3.1) * mix(1, .15, lift), look: mix(mix(.25, 1, draw), .5, lift), wind: .5 + .5 * Math.sin(clock * .9) + .6 * moving, climb: climbing, hold: lift})
    carried(hand, keeperWalk.bones, 10, .02, .40, .092).applyMatrix4(keeper.matrixWorld); u.uLamp.value.copy(hand); u.uLampOn.value = (.82 + .08 * Math.sin(clock * 7.3) + .05 * Math.sin(clock * 11.9)) * (1 + .4 * lift); u.uThin.value = mix(1.6, 9, lift); u.uSoft.value = 14
    // the ladder falls away under him; when the beasts thin out it is there again
    const again = ease(.25, .9, calm), fell = lift * (1 - again), k2 = kScale / size; lu.uFoot.value.set(ride.x - (1.1 + fell * 2) * k2, ride.y - 9.5 * k2 - 5 * fell * fell, ride.z - .12 * k2); lu.uHead.value.set(ride.x + (.42 - fell) * k2, ride.y + 3.6 * k2 - 5 * fell * fell, ride.z - .12 * k2); lu.uSide.value.set(.095 * k2, -.011 * k2, 0); lu.uShow.value = age < 0 ? 1 : Math.max(1 - ease(0, .8, age), again); ladder.visible = lu.uShow.value > .01
    { const o = stars.length; put(st.aAt.array, o * 3, hand.x, hand.y, hand.z + .02); put(st.aStar.array, o * 4, .075, 1, 3.3, .55 + .25 * lift) }
    for (let i = 0; i < stars.length; i++) { const s = stars[i], l = s.lamp >= 0 ? lamps[s.lamp] : null, d = Math.max(1, eye.position.z - s.now.z), after = Math.min(.085, .20 * s.b.s / d * (.55 + .6 * s.big) * (l ? 1.9 : 1)); put(st.aStar.array, i * 4, mix(l ? .085 : .010 + .014 * s.big, after, glowing), l ? mix(l.lit, .55, glowing) : .2 + .3 * s.big * glowing, s.number, l ? mix(.16 + .25 * l.lit, .9, glowing) : mix(.35, .75, glowing)) }
    for (let i = 0; i < lamps.length; i++) { const l = lamps[i], n = l.s.now; l.turn += dt * (.12 + .05 * (i % 3)); put(la.aLamp.array, i * 4, n.x, n.y, n.z, mix(.33 + .05 * (i % 3), .024 * l.s.b.s, glowing)); put(la.aOwn.array, i * 3, l.turn, 1, Math.max(l.lit, draw * .3)) }
    // chalk lines before, for a breath, on single notes; afterwards the true ones
    const sound = Math.max(sat(m.hitSnare), sat(m.hitKick) * .8, m.beat ? .6 : 0) > .3; if (sound && !had && age < 0 && ++note % 2) { chalk[(note >> 1) % chalk.length].chalk = 1 } had = sound
    lines.forEach((l, i) => { let k, b; const o = i * 4, o3 = i * 3
      if (l.thread) { l.b.now.copy(l.a.now); l.b.now.y += 7; k = 1; b = .05 * (1 - glowing) } else if (!l.of) { l.chalk *= Math.exp(-dt * .75); k = Math.min(1, (1 - l.chalk) * 3.2); b = l.chalk > .02 ? l.chalk * l.chalk * .55 * (1 - glowing) : 0 }
      else { const first = l.of === beasts[0]; k = first ? ease(-.05, .28, age - l.wait * .25) : ease(0, .55, age - l.wait - l.of.wait * .5); b = age < 0 ? 0 : mix(first ? 3.0 : 1.25, .20, first ? ease(.5, 2.0, age) : ease(.9, 3, age)) * (1 - .8 * calm) * (1 - .5 * (l.of.far || 0)) }
      li.aFrom.array[o3] = l.a.now.x; li.aFrom.array[o3 + 1] = l.a.now.y; li.aFrom.array[o3 + 2] = l.a.now.z; li.aTo.array[o3] = l.b.now.x; li.aTo.array[o3 + 1] = l.b.now.y; li.aTo.array[o3 + 2] = l.b.now.z; li.aLine.array[o] = k; li.aLine.array[o + 1] = b; li.aLine.array[o + 2] = 5; li.aLine.array[o + 3] = l.of ? .35 : 0 })
    st.aAt.needsUpdate = st.aStar.needsUpdate = la.aLamp.needsUpdate = la.aOwn.needsUpdate = li.aFrom.needsUpdate = li.aTo.needsUpdate = li.aLine.needsUpdate = true
    sky.position.set(eye.position.x, eye.position.y, eye.position.z - 60); skyWide = 60 * .46 * Math.max(.5, eye.aspect) * 1.3
    for(let i=0;i<made.length;i++)inside[i]=made[i].visible;her.step(h,eye,dt);ready=true;site.see(eye,1,1)
  }
  yield; step({dt: 0, music: {}})
  return {scene, eye, place:site, step, resize(w, h) { eye.aspect = Math.max(1, w) / Math.max(1, h); u.uSize.value.set(w, h); look(); if (age < 0) layout() }, dispose() { for(const r of retreat)r.m.geometry=r.near;for(const g of new Set(retreat.map(r=>r.far)))g.dispose();for (const m of made) { m.geometry.dispose(); m.material.dispose() } for (const m of sleepers) m.material.dispose(); leave?.dispose(); sheet?.dispose(); shell?.dispose(); dust.dispose(); scene.clear() }}
}
