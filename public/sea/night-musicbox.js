// Inside a music box: an old brass drum turns like a hill under the closed lid, somebody tiny walks on it with a lamp, always in the same place. On the release the lid opens, light falls in as a wedge,
// and what the box was made for rises: a dancer of porcelain and gold, as tall as a tower, and the mirrors around her show her again and again, without end.
import {dancer} from "./night-musicbox-dancer.js"
import {TALL, EYE_Y, EYE_Z, hallGeometry, HALL_V, HALL_F, COVER_V, COVER_F, BEAM_F} from "./night-musicbox-hall.js"
import {R, AXIS_Z, TEETH, GAP, DRUM_V, DRUM_F, PIN_V, PIN_F, TOOTH_V, TOOTH_F, WHEEL_V, WHEEL_F, WALK_V, WALK_F, GLOW_V, GLOW_F, DUST_V, DUST_F, SHADE_V, SHADE_F} from "./night-musicbox-brass.js"
export const about = {name: "musicbox", says: "the lid of a music box opens over an old brass drum, and a dancer as tall as a tower rises into a ballroom of mirrors without end"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const YAW = .40, SHE_W = 256, SHE_H = 352

export function create({THREE, renderer, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), 1, 9000), things = [], v = x => ({value: x})
  const u = {uTime: v(0), uRoll: v(0), uDown: v(0), uSky: v(1), uDay: v(0), uLamp: v(.8), uLampAt: v(new THREE.Vector3()), uFeet: v(new THREE.Vector3()), uBig: v(1.75), uStep: v(0), uLook: v(0), uShow: v(.3), uPix: v(.001),
    uScroll: v(0), uWake: v(0), uLow: v(0), uPulse: v(0), uShe: v(null), uOpen: v(0), uLine: v(.84), uAspect: v(1), uGlow: v(1), uFall: v(0)}
  const add = (g, vs, fs, order, more = {}, to = scene) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, transparent: true, blending: THREE.NoBlending, ...more}), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; to.add(mesh); things.push(g, m); return mesh }
  const light = {blending: THREE.AdditiveBlending, depthWrite: false}, over = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false}, flat = {depthTest: false, depthWrite: false}
  const many = (base, sets, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) if (k !== "uv") g.setAttribute(k, base.attributes[k]); for (const k in sets) g.setAttribute(k, sets[k]); g.instanceCount = count; things.push(base); return g }
  const inst = (a, n) => new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)

  const hall = add(hallGeometry(THREE), HALL_V, HALL_F, 0, {side: THREE.DoubleSide, depthWrite: false, depthTest: false}), page = new THREE.PlaneGeometry(2, 2); add(page, COVER_V, COVER_F, 1, {...flat, blending: THREE.NormalBlending})
  const beam = add(page, COVER_V, BEAM_F, 9, {...light, depthTest: false})

  // ---- she, and the four pictures of her that hang in all the mirrors
  const she = dancer(THREE, 1), tower = new THREE.Group(); she.u.uLit.value = 1.16; she.group.children.forEach((m, i) => { m.renderOrder = 2 + i }); tower.add(she.group); tower.scale.setScalar(TALL); scene.add(tower)
  const stemRows = [[0, .10], [.02, .30], [.5, .62], [.9, .66], [1.1, .50], [1.5, .9], [2.0, 4.2], [2.5, 4.9], [2.9, 4.9], [3.2, 4.5], [3.6, 1.6], [5, 1.15], [30, 1.15]].map(([y, r]) => new THREE.Vector2(r, -y)), stem = new THREE.LatheGeometry(stemRows, 40); stem.scale(1 / TALL, 1 / TALL, 1 / TALL)
  const stemMesh = add(stem, `varying vec3 vN,vE,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normal; vE=cameraPosition-w.xyz; vP=position*30.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    `precision highp float; varying vec3 vN,vE,vP; uniform float uScroll; void main(){ vec3 n=normalize(vN), e=normalize(vE); if(dot(n,e)<0.) n=-n; float a=atan(vP.x,vP.z), r=length(vP.xz), tw=sin(a*3.+vP.y*2.2-uScroll*9.), cut=r>4.3?smoothstep(-.2,.2,sin(a*36.-uScroll*7.)):1.; n=normalize(n+vec3(cos(a),0.,-sin(a))*tw*.25*step(r,1.3)); float k=clamp(dot(n,normalize(vec3(-.55,.62,-.18)))*.6+.4,0.,1.), rim=pow(1.-clamp(dot(n,e),0.,1.),2.5); vec3 h=normalize(normalize(vec3(-.55,.62,.30))+e); gl_FragColor=vec4(vec3(.62,.27,.085)*(k*k*.30+.06+rim*.5+pow(clamp(dot(n,h),0.,1.),30.)*1.5)*(.45+.55*cut),1.); }`, 2, {side: THREE.DoubleSide}, tower)
  const small = dancer(THREE, .5), shots = new THREE.Scene(), shot = new THREE.OrthographicCamera(-.38, .38, .52, -.52, .1, 10); shots.add(small.group); shot.position.set(0, .5 - .30, 3); shot.lookAt(0, .5, 0)
  const target = new THREE.WebGLRenderTarget(SHE_W * 4, SHE_H, {type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true}); u.uShe.value = target.texture; let turn = .2, seen = false, round = 0

  // ---- the land of brass
  const land = new THREE.Group(); land.position.set(0, 0, AXIS_Z); land.rotation.y = YAW; scene.add(land); const far = new THREE.Group(); scene.add(far)
  const barrel = new THREE.CylinderGeometry(R, R, 110, 120, 1, true); barrel.rotateZ(Math.PI / 2); add(barrel, DRUM_V, DRUM_F, 5.2, {}, land)
  const pins = []; for (let x = -54; x <= 54; x++) { let a = random() * .3; while (a < 6.283) { pins.push(x * GAP, a, .50 + .55 * random() * random()); a += .075 + .24 * random() * random() + (random() < .15 ? .22 : 0) } }
  const post = new THREE.CylinderGeometry(.095, .135, 1, 6, 1); post.setIndex([...post.index.array].slice(0, 54)); post.translate(0, .5, 0); const aPin = inst(pins, 3); add(many(page, {aPin}, pins.length / 3), SHADE_V, SHADE_F, 5.5, {blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}, land); add(many(post, {aPin}, pins.length / 3), PIN_V, PIN_F, 6, {}, land)
  const play = new Float32Array(TEETH), shine = new Float32Array(TEETH), age = new Float32Array(TEETH).fill(99), teeth = []; for (let i = 0; i < TEETH; i++) { const x = (i - TEETH / 2 + .5) * GAP; teeth.push(x, mix(20, 9, sat(i / TEETH)) + 3.2 * Math.sin(i * .21), random()) }
  const blade = new THREE.BoxGeometry(1, 1, 1, 1, 1, 8); blade.translate(0, 0, .5); const aPlay = inst(play, 1), aShine = inst(shine, 1); aPlay.setUsage(THREE.DynamicDrawUsage); aShine.setUsage(THREE.DynamicDrawUsage); const comb = add(many(blade, {aTooth: inst(teeth, 3), aPlay, aShine}, TEETH), TOOTH_V, TOOTH_F, 5, {}, land)
  const wheels = [[-9, 9, -6, 11, 44, 1], [11.5, 13, -14, 9.5, 34, -1.3], [2, 3, -20, 15, 60, .7], [-25, 8, -18, 12, 48, -.9], [29, 7, -10, 13, 50, .8]]; const wheel = add(many(page, {aWheel: inst(wheels.flatMap(w => w.slice(0, 4)), 4), aTeeth: inst(wheels.flatMap(w => w.slice(4)), 2)}, wheels.length), WHEEL_V, WHEEL_F, 1.5, over, far)
  add(page, WALK_V, WALK_F, 7, over); add(page, GLOW_V, GLOW_F, 6.5, light); add(many(page, {aDust: inst(Float32Array.from({length: 260 * 4}, () => random()), 4)}, 260), DUST_V, DUST_F, 10, light)

  let T = 0, clock = -1, rest = 0, hush = 0, build = 0, low = 0, pulse = 0, wasKick = 0, wasSnare = 0, wasAir = 0, note = 7, aspect = width / Math.max(1, height), tall = height, sway = 0, open = 0
  const at = new THREE.Vector3(), feet = new THREE.Vector3(), lean = new THREE.Matrix4()
  const pluck = far => { note = (note * 7 + 11) % 23; const i = Math.round(TEETH / 2 - .5 + (note - 11) * (aspect > 1 ? 1.9 : .8) + far); if (i >= 0 && i < TEETH && age[i] > .35) age[i] = 0 }
  const place = () => { const k = Math.max(0, clock), back = 1 - ease(0, 1, rest); open = ease(.05, 2.5, k) * back; const go = ease(.25, 2.7, k) * ease(0, 1, 1 - rest * .9), up = (1 - Math.pow(1 - sat((k - .45) / 2.35), 3)) * back
    const drift = Math.max(0, k - 2.5); at.set(Math.sin(T * .11) * mix(.5, 1.6, go), mix(15.6 - .5 * build, EYE_Y, go), mix(51.5 - 2.5 * build, EYE_Z - .22 * Math.min(14, drift), go)); const pitch = mix(-.30, .068, go), turnBy = at.x * mix(.02, .016, go)
    eye.position.copy(at); eye.rotation.set(pitch, turnBy, 0, "YXZ"); eye.updateMatrixWorld(); u.uOpen.value = open * open * .35 + open * .65; u.uLine.value = mix(.84, .62, go)
    tower.position.y = mix(-34, EYE_Y - .4, up); tower.visible = stemMesh.visible = up > .002; hall.visible = k > 0 && open > 0; u.uWake.value = ease(0, .22, open); u.uDown.value = 11 * ease(.2, 2, k) * back
    u.uDay.value = ease(.1, 1, open) * .8; u.uSky.value = (.85 + .25 * build + .1 * low) * (1 - .72 * open); u.uGlow.value = 1 + .25 * low + .5 * build; u.uFall.value = .55 * ease(0, .5, open) * (1 - .62 * ease(1.8, 5, k)) * back; beam.visible = u.uFall.value > .002; u.uShow.value = mix(.30, 1.3, ease(0, .6, open))
    // he keeps his place in the picture, on the crest of the drum
    const side = mix(-.30, -.60, go), reach = Math.tan(25 * Math.PI / 180) * Math.min(aspect, .8), xAt = z => at.x + side * reach * (at.z - z) - turnBy * (at.z - z), onto = x => AXIS_Z + (1.5 - x * Math.sin(YAW)) / Math.cos(YAW); let z = onto(xAt(AXIS_Z)); z = onto(xAt(z)); z = onto(xAt(z)); const x = xAt(z); feet.set(x, 0, z); const lz = (z - AXIS_Z) * Math.cos(YAW) + x * Math.sin(YAW); u.uFeet.value.set(x, Math.sqrt(Math.max(1, R * R - lz * lz)) - .02, z); u.uLampAt.value.set(x + .29 * u.uBig.value, u.uFeet.value.y + .52 * u.uBig.value, z + .12) }
  return {scene, eye,
    step({dt, music: m}) { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after); low += (sat(m.low) - low) * Math.min(1, dt * 2); hush += (sat(m.gather) - hush) * Math.min(1, dt * 2.5); build += (sat(m.build) * (clock < 0 ? 1 : 0) - build) * Math.min(1, dt * .9); pulse += (sat(m.hitKick) - pulse) * Math.min(1, dt * 9)
      if (clock < 0 && (m.release > .15 || full > .5)) { clock = 0; for (let i = 0; i < TEETH; i++) age[i] = -.012 * Math.abs(i - TEETH / 2) } if (clock >= 0) { clock += dt; if (clock > 4) rest += (sat(1.02 - full * 1.1) - rest) * Math.min(1, dt * .9) }
      if (m.hitKick > .35 && wasKick <= .35) pluck(0); if (m.hitSnare > .3 && wasSnare <= .3) pluck(3); const air = Math.floor(T * (1.1 + 2.2 * sat(m.level))); if (air !== wasAir && hush < .5) pluck(-2); wasKick = m.hitKick; wasSnare = m.hitSnare; wasAir = air
      for (let i = 0; i < TEETH; i++) { age[i] += dt; const a = age[i]; play[i] = a < 0 || a > 4 ? 0 : a < .14 ? ease(0, .14, a) * .55 : Math.cos((a - .14) * 42) * Math.exp(-(a - .14) * 3.2) * .30; shine[i] = a < 0 || a > 4 ? 0 : ease(0, .12, a) * Math.exp(-Math.max(0, a - .14) * 1.9) } aPlay.needsUpdate = aShine.needsUpdate = true
      const roll = dt * (.050 + .035 * low) * (1 - .85 * hush) * (clock > 0 ? .6 : 1); u.uRoll.value += roll; u.uStep.value += roll * 44; u.uTime.value = T; u.uLow.value = low; u.uPulse.value = pulse * .6; const look = clock > 0 ? ease(1.2, 2.4, clock) * (1 - rest) : 0; u.uLook.value = look
      if (clock > 0) { turn += dt * (.42 + .25 * low) * (1 - .7 * rest); u.uScroll.value += dt * (.055 + .05 * low) * (1 - .7 * rest) } const fly = clock > 0 ? .55 + .35 * low : 0
      for (const d of [she, small]) { d.u.uTime.value = T; d.u.uFly.value += (fly - d.u.uFly.value) * Math.min(1, dt * 2) } lean.makeRotationZ(.022 * Math.sin(T * .8)); she.u.uTurn.value.makeRotationY(turn).premultiply(lean); place() },
    draw() { if (!hall.visible && seen) return; seen = true; const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; const a = renderer.getClearAlpha(); renderer.setClearAlpha(0); 
      round++; for (let i = round < 2 ? 0 : round % 2; i < 4; i += round < 2 ? 1 : 2) { target.viewport.set(i * SHE_W, 0, SHE_W, SHE_H); target.scissor.copy(target.viewport); target.scissorTest = true; renderer.setRenderTarget(target); renderer.clear(); small.u.uTurn.value.makeRotationY(turn + i * 1.5708); renderer.render(shots, shot) } target.scissorTest = false; target.viewport.set(0, 0, SHE_W * 4, SHE_H); renderer.setClearAlpha(a); renderer.autoClear = auto; renderer.setRenderTarget(was) },
    resize(w, h) { tall = h; eye.aspect = aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = aspect; u.uPix.value = 2 * Math.tan(25 * Math.PI / 180) / h },
    dispose() { for (const t of things) t.dispose(); she.dispose(); small.dispose(); target.dispose() }}
}
