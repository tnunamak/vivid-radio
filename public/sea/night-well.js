// Well: colour that turns out to be depth. Five soft ovals of coloured air lie flat
// above us like a painting, rose, peach and violet, the innermost the lightest, each
// breathing at its own slow rate. As the song builds the colours pass from ring to
// ring inward. In the breath they become one colour and the picture is a blank field.
// On the release the ovals slide apart in parallax and the painting is a shaft of
// enormous depth: soft lit walls, balconies thin as hairs, dust and birds small as
// motes giving the size, and at the top an open sky with real clouds, and we rise.
// Nothing pops in: the shaft, the sky and the dust were always there, only unlit and
// seen end-on, as flat colour. No banding: every gradient carries fine dither.
export const about = {name: "well", says: "flat colour that turns out to be a shaft of depth"}

const VERT = /* glsl */`
varying vec2 vP; varying vec3 vW;
void main(){
  vP = position.xy;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

// One oval of coloured air. The edge is feathered over most of the radius, so no
// boundary can be named; the colour deepens toward the rim and lifts toward the
// middle, the way light through deep water or coloured glass does.
const OVAL_FRAG = /* glsl */`
varying vec2 vP; varying vec3 vW;
uniform vec3 uCol; uniform vec3 uColDeep;
uniform float uAlpha, uFeather, uGlow, uSeed, uT, uBreath;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  float r = length(vP);
  float edge = 1. - smoothstep(1. - uFeather, 1., r);
  // a slow unevenness inside the colour, far below anything that reads as texture:
  // the colour seen in one's own eye, each oval with a different slow mind
  float mind = .5 + .5 * sin(vP.x * 1.7 + uT * uBreath * 6. + uSeed) * sin(vP.y * 2.3 - uT * uBreath * 3.8 + uSeed * 1.7);
  vec3 col = mix(uColDeep, uCol, 1. - smoothstep(.12, 1., r));
  col *= .92 + .13 * mind;
  col += uCol * uGlow * pow(max(0., 1. - r), 2.4);
  float a = edge * uAlpha;
  // fine dither, scaled with the light, so the long gradients never band
  col += (hash(gl_FragCoord.xy) - .5) * (.0016 + .006 * col);
  gl_FragColor = vec4(col, a);
}`

// The wall of the shaft: one soft frustum seen from inside. Lit from the sky at the
// far end, falling to violet shadow near us, with slow mist lying in strata and a
// faint warmth where each ring of colour hangs. It is only ever as visible as the
// depth that has opened; end-on and unlit, it is the flat painting.
const WALL_FRAG = /* glsl */`
varying vec2 vP; varying vec3 vW;
uniform float uApart, uT, uWarm, uMist, uSeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(269.5, 183.3)) + uSeed) * 28001.8384); }
void main(){
  float along = clamp((-vW.z - 22.) / 50., 0., 1.); // 0 near us, 1 at the sky
  float ang = atan(vW.y - 4.9, vW.x);
  vec3 shadow = vec3(.030, .014, .055);
  vec3 lit = vec3(.30, .13, .20);
  vec3 skyward = vec3(.48, .30, .24);
  vec3 col = mix(shadow, lit, smoothstep(.05, .75, along));
  col = mix(col, skyward, smoothstep(.72, 1., along) * .8);
  // strata of mist, drifting very slowly round the shaft
  float strata = .5 + .5 * sin(along * 34. + sin(ang * 3. + uT * .021) * 1.6 + uT * .05);
  float mist = pow(strata, 3.) * uMist * smoothstep(0., .35, along);
  col += vec3(.20, .11, .16) * mist;
  // a soft fall of light down one side, from the open sky
  float side = .5 + .5 * cos(ang - .8);
  col *= .72 + .55 * side * along;
  col *= .85 + .30 * uWarm;
  float a = uApart * (.34 + .40 * along) * smoothstep(.02, .22, along);
  col += (hash(gl_FragCoord.xy) - .5) * (.0016 + .006 * col);
  gl_FragColor = vec4(col, a);
}`

// The sky at the top of the shaft: pale air with slow clouds, made by rule. Before
// the release this is simply the lightest oval; the clouds gather as depth opens.
const SKY_FRAG = /* glsl */`
varying vec2 vP; varying vec3 vW;
uniform float uApart, uT, uBright, uSeed, uCloud;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
void main(){
  float r = length(vP);
  float edge = 1. - smoothstep(.45, 1., r);
  vec2 p = vP * vec2(2.6, 3.4) + vec2(uT * .016, uT * .004);
  float cl = 0.;
  cl += noise(p) * .52;
  cl += noise(p * 2.13 + 7.3) * .28;
  cl += noise(p * 4.41 + 13.7) * .13;
  cl += noise(p * 8.93 + 29.1) * .07;
  float cover = smoothstep(.38, .78, cl) * uCloud;
  vec3 air = mix(vec3(.55, .34, .30), vec3(.78, .58, .44), 1. - smoothstep(0., 1., r));
  vec3 cloudLit = vec3(1.05, .82, .66);
  vec3 cloudShade = vec3(.34, .20, .26);
  vec3 cloud = mix(cloudShade, cloudLit, smoothstep(.30, .95, cl));
  vec3 col = mix(air, cloud, cover);
  col *= uBright;
  float a = edge * (.05 + .95 * uApart);
  col += (hash(gl_FragCoord.xy + 41.) - .5) * (.0016 + .006 * col);
  gl_FragColor = vec4(col, a);
}`

// Dust and birds, small as motes, hanging in the shaft. They are what tells the eye
// how large the place is, so they stay tiny, slow and few in any one glance.
const DUST_VERT = /* glsl */`
attribute vec3 aPos; attribute vec3 aSeed; // place / phase, size, kind (0 dust, 1 bird)
varying float vKind; varying float vTw; varying float vFade;
uniform float uT, uApart, uKick, uPx;
void main(){
  vec3 p = aPos;
  float ph = aSeed.x * 6.2831853;
  p.x += sin(uT * .05 + ph) * .55 + sin(uT * .013 + ph * 2.) * .8;
  p.y += sin(uT * .037 + ph * 1.7) * .45 + uApart * sin(uT * .02 + ph) * .6;
  // the kick stirs the air a little; nothing is lit by it
  p.xy += normalize(p.xy - vec2(0., 4.9) + vec2(.001)) * uKick * .35 * (0.4 + aSeed.y);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float dist = max(1., -mv.z);
  gl_PointSize = clamp(uPx * aSeed.y * 26. / dist, 1., 5.);
  vKind = aSeed.z;
  vTw = .55 + .45 * sin(uT * (.3 + aSeed.y * .5) + ph * 3.);
  vFade = uApart * smoothstep(14., 26., dist) * (1. - smoothstep(58., 74., dist) * .55);
}`
const DUST_FRAG = /* glsl */`
varying float vKind; varying float vTw; varying float vFade;
uniform float uGlow;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d = length(q);
  float soft = 1. - smoothstep(.08, .5, d);
  // dust catches the sky's light; a bird is a dark speck against it
  vec3 col = mix(vec3(.85, .58, .40) * uGlow, vec3(.012, .008, .020), vKind);
  float a = soft * vFade * mix(.30 * vTw, .55, vKind);
  gl_FragColor = vec4(col, a);
}`

// The dark the ovals hang in: deep plum above, near black below, calm behind her.
const BACK_FRAG = /* glsl */`
varying vec2 vP; varying vec3 vW;
uniform float uSeed, uLift;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  float up = clamp(normalize(vW).y * .5 + .5, 0., 1.);
  vec3 col = mix(vec3(.002, .001, .006), vec3(.020, .010, .038), pow(up, 1.6));
  col += vec3(.030, .012, .030) * uLift * pow(up, 3.);
  col += (hash(gl_FragCoord.xy) - .5) * .0012;
  gl_FragColor = vec4(col, 1.);
}`

// Painter's colours, outer to inner, in linear light. The list runs past both ends
// so a colour can travel inward through the rings and a new deep one enter outside.
const PALETTE = [
  [.045, .020, .105], // the deep beyond the outer ring
  [.085, .032, .185], // violet
  [.175, .052, .275], // violet turning rose
  [.330, .085, .240], // rose
  [.480, .175, .150], // peach
  [.590, .330, .215], // pale peach, the lightest
  [.660, .470, .330], // the light inside the innermost
]
const FLAT_R = [5.3, 4.25, 3.25, 2.3, 1.45]      // oval radii, outer to inner
const SHAFT_Z = [-23, -33, -43, -53, -63]        // where each ring hangs once opened
const SHAFT_Y = [3.55, 4.25, 4.85, 5.35, 5.80]   // the shaft rises away from us
const BREATH = [.021, .016, .027, .013, .019]    // each oval's own slow mind

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / height, .05, 400)
  const detail = quality && typeof quality.detail === "number" ? Math.min(1.5, Math.max(.35, quality.detail)) : 1
  const disposables = []
  const keep = o => { disposables.push(o); return o }
  const blend = {transparent: true, depthWrite: false}

  // backdrop
  const backU = {uSeed: {value: seed % 97}, uLift: {value: 0}}
  const back = new THREE.Mesh(keep(new THREE.SphereGeometry(180, 32, 16)),
    keep(new THREE.ShaderMaterial({uniforms: backU, vertexShader: VERT, fragmentShader: BACK_FRAG,
      side: THREE.BackSide, depthWrite: false})))
  back.frustumCulled = false; back.renderOrder = 0; scene.add(back)

  // the sky at the top, far and small until the shaft opens round it
  const skyU = {uApart: {value: 0}, uT: {value: 0}, uBright: {value: .8},
    uSeed: {value: (seed % 89) + 3}, uCloud: {value: 0}}
  const sky = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 72)),
    keep(new THREE.ShaderMaterial({uniforms: skyU, vertexShader: VERT, fragmentShader: SKY_FRAG, ...blend})))
  sky.position.set(0, 6.15, -72); sky.scale.set(5.4, 3.1, 1)
  sky.frustumCulled = false; sky.renderOrder = 1; scene.add(sky)

  // the shaft wall, seen from inside
  const wallU = {uApart: {value: 0}, uT: {value: 0}, uWarm: {value: 0},
    uMist: {value: .5}, uSeed: {value: (seed % 83) + 7}}
  const wall = new THREE.Mesh(keep(new THREE.CylinderGeometry(5.9, 5.7, 52, 96, 1, true)),
    keep(new THREE.ShaderMaterial({uniforms: wallU, vertexShader: VERT, fragmentShader: WALL_FRAG,
      side: THREE.BackSide, ...blend})))
  wall.rotation.x = Math.PI / 2
  wall.position.set(0, 4.9, -47); wall.scale.set(1, 1, .62)
  wall.frustumCulled = false; wall.renderOrder = 2; scene.add(wall)

  // balconies thin as hairs, one at each ring's level, dark against the lit wall
  const balconies = []
  for (let i = 0; i < 5; i++) {
    const m = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.010, .006, .018),
      transparent: true, opacity: 0, depthWrite: false}))
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(1, .0035, 5, 128)), m)
    ring.frustumCulled = false; ring.renderOrder = 3; scene.add(ring)
    balconies.push(ring)
  }

  // the five ovals, drawn far to near so the lightest lies over the rest
  const ovals = []
  for (let i = 4; i >= 0; i--) {
    const u = {uCol: {value: new THREE.Color(0, 0, 0)}, uColDeep: {value: new THREE.Color(0, 0, 0)},
      uAlpha: {value: .9}, uFeather: {value: .55}, uGlow: {value: 0},
      uSeed: {value: (seed % 79) + i * 13.7}, uT: {value: 0}, uBreath: {value: BREATH[i]}}
    const mesh = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 96)),
      keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: OVAL_FRAG, ...blend})))
    mesh.frustumCulled = false; mesh.renderOrder = 4 + i; scene.add(mesh) // outer first, lightest last
    ovals[i] = {mesh, u, phase: random() * 6.283, drift: .5 + random()}
  }

  // dust and a few birds through the whole depth of the shaft
  const MAXDUST = 900
  const dustPos = new Float32Array(MAXDUST * 3), dustSeed = new Float32Array(MAXDUST * 3)
  for (let i = 0; i < MAXDUST; i++) {
    const z = -20 - random() * 48, grow = (-z) / 26
    const a = random() * 6.283, rr = Math.sqrt(random()) * .92
    dustPos[i * 3] = Math.cos(a) * rr * 5.1 * Math.min(1.15, grow)
    dustPos[i * 3 + 1] = 4.9 + Math.sin(a) * rr * 3.1
    dustPos[i * 3 + 2] = z
    dustSeed[i * 3] = random(); dustSeed[i * 3 + 1] = .5 + random(); dustSeed[i * 3 + 2] = random() < .08 ? 1 : 0
  }
  const dustGeo = keep(new THREE.BufferGeometry())
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aPos", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 3))
  dustGeo.setDrawRange(0, Math.round(MAXDUST * Math.min(1, detail)))
  const dustU = {uT: {value: 0}, uApart: {value: 0}, uKick: {value: 0},
    uPx: {value: height / 892}, uGlow: {value: .8}}
  const dust = new THREE.Points(dustGeo,
    keep(new THREE.ShaderMaterial({uniforms: dustU, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
      transparent: true, depthWrite: false})))
  dust.frustumCulled = false; dust.renderOrder = 9; scene.add(dust)

  const clamp01 = x => Math.min(1, Math.max(0, x))
  const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x) }
  const paletteAt = (x, out) => {
    x = Math.min(PALETTE.length - 1.001, Math.max(0, x))
    const i = Math.floor(x), f = x - i, a = PALETTE[i], b = PALETTE[i + 1]
    out.setRGB(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f)
    return out
  }
  const tmpA = new THREE.Color(), tmpB = new THREE.Color(), oneCol = new THREE.Color(.40, .15, .20)

  let clock = 0, flow = 0, gatherAmt = 0, apart = 0, apartVel = 0, apartLatched = 0
  let kick = 0, glint = 0, exposure = .6

  return {scene, eye,
    step({dt, music}) {
      clock += dt
      const level = music.level || 0, build = music.build || 0, gather = music.gather || 0
      const after = music.after || 0, hush = music.hush || 0, low = music.low || 0

      // colours pass inward, slowly in the verse, faster as the song builds;
      // the travel is held, never rewound
      flow = Math.min(1.45, flow + dt * (.006 + .085 * build + .018 * level))
      gatherAmt += (gather - gatherAmt) * Math.min(1, dt * 1.1)

      // the one large change: depth opens on the release over a few seconds,
      // with weight, and afterwards the world stays opened, coming to rest
      apartLatched = Math.max(apartLatched, after)
      const stiff = 1.15, damp = 1.9
      apartVel += ((apartLatched - apart) * stiff - apartVel * damp) * dt
      apart = clamp01(apart + apartVel * dt)

      kick = Math.max(kick * Math.exp(-dt * 3.2), (music.hitKick || 0) * (1 - gatherAmt * .8))
      glint = Math.max(glint * Math.exp(-dt * 2.4), (music.hitSnare || 0) * apart)
      const swell = music.hitSwell || 0
      exposure += ((.42 + .62 * level + .18 * swell) * (1 - .38 * hush) - exposure) * Math.min(1, dt * 1.4)

      // in the breath every ring is drawn to one colour: a blank field
      const one = smooth(gatherAmt)
      for (let i = 0; i < 5; i++) {
        const o = ovals[i]
        // each ring lets go in turn, the outer first, the innermost last
        const open = smooth((apart - i * .10) / .58)
        const breathe = 1 + Math.sin(clock * BREATH[i] * 6.283 + o.phase) * .014
        const flatZ = -26 - i * .18
        const z = flatZ + (SHAFT_Z[i] - flatZ) * open
        const grow = (-z) / 26
        const rx = FLAT_R[i] * grow * (1 + .16 * open) * breathe * (1 + kick * .012 * (5 - i) / 5)
        const ry = rx * (.60 - .08 * open)
        const cx = Math.sin(clock * .05 * o.drift + o.phase) * .10 * (1 - one) * grow
        const cy = 4.5 + (SHAFT_Y[i] - 4.5) * open +
          Math.cos(clock * .041 * o.drift + o.phase * 1.3) * .07 * (1 - one) * grow
        o.mesh.position.set(cx * (1 - open * .6), cy, z)
        o.mesh.scale.set(rx, ry, 1)

        // this ring's colour, travelling inward; its deep rim is the colour behind it
        paletteAt(i + 1 + flow, tmpA); paletteAt(i + flow, tmpB)
        tmpA.lerp(oneCol, one); tmpB.lerp(oneCol, one)
        const lift = exposure * (1 + .55 * open * (i / 4)) * (1 - .25 * one)
        o.u.uCol.value.copy(tmpA).multiplyScalar(lift)
        o.u.uColDeep.value.copy(tmpB).multiplyScalar(lift * .82)
        o.u.uAlpha.value = (.88 - open * (.25 + .35 * i / 4)) * (1 - .18 * one) + .10 * one
        o.u.uFeather.value = .52 + .38 * one + .10 * open
        o.u.uGlow.value = (i === 4 ? .55 : .10) * (0.35 + apart) + swell * .5
        o.u.uT.value = clock

        // its balcony, at the ring's own level and width, once depth has opened
        const b = balconies[i]
        b.position.set(o.mesh.position.x, cy, z - .4)
        b.scale.set(rx * 1.04, ry * 1.04, 1)
        b.material.opacity = open * (.62 + .30 * glint)
        b.material.color.setRGB(.010 + .05 * glint, .006 + .02 * glint, .018 + .03 * glint)
      }

      skyU.uApart.value = apart; skyU.uT.value = clock
      skyU.uCloud.value = smooth((apart - .25) / .6)
      skyU.uBright.value = exposure * (0.75 + .85 * apart) + swell * .6
      wallU.uApart.value = apart; wallU.uT.value = clock
      wallU.uWarm.value = low * .7 + after * .3
      wallU.uMist.value = .35 + .45 * (music.air || 0) + .25 * apart
      dustU.uT.value = clock; dustU.uApart.value = apart
      dustU.uKick.value = kick; dustU.uGlow.value = .45 + exposure
      backU.uLift.value = apart * .8 + level * .2

      // we lie on our back; the camera is calm while the world quickens, then
      // rises slowly into the shaft, swaying enough for parallax to be felt
      const rise = smooth(apart)
      eye.position.set(
        Math.sin(clock * .07) * (.18 + .38 * rise),
        Math.sin(clock * .11) * .10 + rise * 2.1 + kick * .035,
        -rise * 4.5)
      eye.lookAt(Math.sin(clock * .045) * .3, 3.55 + rise * .10, -30)
      const fov = 55 + rise * 3
      if (Math.abs(eye.fov - fov) > .01) { eye.fov = fov; eye.updateProjectionMatrix() }
    },
    resize(w, h) {
      eye.aspect = w / h; eye.updateProjectionMatrix()
      dustU.uPx.value = h / 892
    },
    dispose() { for (const o of disposables) o.dispose() }}
}
