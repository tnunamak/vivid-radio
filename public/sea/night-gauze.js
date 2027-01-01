// Gauze: a tall bare hall of scrim walls, cream and dove, daylight on our side of them.
// A dark ghost crosses behind the first wall and is gone when we stand close. On the
// release the light changes side: every wall turns to gauze in one slow second, and
// behind it is another hall, and another, nested and larger, kilometres deep, with a
// low rose sun at the far end and the long shadow of something tall walking there.
// We pass through the cloth and it brushes over us. Nothing pops in: the sun, the
// walker and every farther hall were always there, only hidden by the light's side.
export const about = {name: "gauze", says: "walls you can see through once the light changes side"}

const WALL_VERT = /* glsl */`
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
uniform float uBend, uW, uPhase, uKick, uSeed;
void main(){
  vUv = uv;
  vec3 p = position;
  float s = (uv.x - .5) * 2.;
  p.z += uBend * s * s;
  p.z += sin(uv.x * 9. + uPhase * 1.7 + uSeed) * .05 * (1. - uv.y) * (.35 + uKick);
  vN = normalize(mat3(modelMatrix) * normalize(vec3(-4. * uBend * s / uW, 0., 1.)));
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const WALL_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
uniform float uSide, uBuild, uGather, uKick, uGhostX, uGhostS, uGhostAmt, uBrush, uAspect;
uniform vec2 uWeave; uniform vec3 uTint, uGlow, uSun;
void main(){
  vec3 viewDir = normalize(cameraPosition - vW);
  float mu = abs(dot(viewDir, normalize(vN)));
  // The lit face: cream above, dove below, calm and rather dark low down behind her.
  vec3 face = uTint * mix(.42, 1.12, pow(vUv.y, 1.25));
  face *= .80 + .34 * exp(-pow((vUv.x - .5) * 2.1, 2.));
  vec2 patchAt = vec2(mix(.30, .64, uBuild), mix(.74, .54, uBuild));
  face += uTint * .30 * exp(-pow(length((vUv - patchAt) * vec2(1.5, 1.1)), 2.) * 3.2);
  face *= mix(.52, 1., smoothstep(-3., 11., vW.y));
  // The ghost crossing behind this wall, unsure, gone by the breath.
  float gd = length(vec2((vW.x - uGhostX) / 2.5, (vW.y - 7.) / 8.5));
  face *= 1. - .40 * exp(-gd * gd * 2.1) * uGhostAmt * uGhostS * (1. - uSide);
  // The weave, just to be seen when close; it fades out before it can alias.
  float weave = sin(vUv.x * uWeave.x * 6.28318) * sin(vUv.y * uWeave.y * 6.28318);
  float wfade = clamp(1.7 - (fwidth(vUv.x * uWeave.x) + fwidth(vUv.y * uWeave.y)) * 3., 0., 1.);
  float weaveAmt = wfade * (.35 + .85 * uGather + .55 * uSide);
  // Light through the cloth: brightest at a grazing angle, and where the sun bleeds.
  float bleed = exp(-pow(length(vec2((vUv.x - .5) * 1.55, (vUv.y - .40) * 1.05)), 2.) * 2.3);
  vec3 through = uGlow * (.50 + .85 * pow(1. - mu, 1.6)) + uSun * bleed * .30;
  through *= mix(.55, 1.05, smoothstep(-3., 12., vW.y));
  vec3 col = mix(face, through, uSide);
  col *= 1. + weave * .055 * weaveAmt;
  // How thin the wall is shows at its edges as the light outside moves.
  float edge = min(min(vUv.x, 1. - vUv.x) * uAspect, min(vUv.y, 1. - vUv.y));
  col += vec3(.85, .55, .34) * exp(-edge * 30.) * (.03 + .26 * uBuild + .22 * uSide);
  float alpha = mix(.965, .15 + .80 * pow(1. - mu, 2.2), uSide);
  alpha *= 1. + weave * .05 * weaveAmt;
  // Passing through: the cloth brushes over us and lets go.
  float brush = smoothstep(.12, 1.9, abs(cameraPosition.z - vW.z));
  alpha *= mix(1., mix(.18, 1., brush), uBrush);
  col += vec3(.55, .36, .24) * (1. - brush) * uBrush * uSide * .16;
  gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
}`

const FLOOR_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uBuild, uKick;
uniform vec3 uSun;
float band(float zc, float halfW, float len){
  float rel = vW.z - zc;
  float along = smoothstep(-1., 2.5, rel) * (1. - smoothstep(len * .55, len, rel));
  return along * exp(-pow(vW.x / halfW, 2.));
}
void main(){
  float dist = length(vW.xz - cameraPosition.xz);
  vec3 col = mix(vec3(.040, .045, .055), vec3(.095, .10, .105), exp(-dist * .012));
  // Wet sheen: long soft streaks, and the sun's road once the light is beyond.
  float streak = pow(.5 + .5 * sin(vW.x * 1.6 + sin(vW.z * .33) * 2.2), 6.);
  col += vec3(.30, .30, .32) * streak * .05 * (1. + uKick * 1.5);
  col += uSun * exp(-pow(vW.x / (2.2 + dist * .055), 2.)) * .16 * uSide;
  // Each wall's soft shadow, lengthening toward us as the light moves and changes side.
  float len = 9. + 30. * uBuild + 26. * uSide;
  float shade = band(-14., 11., len) + band(-26., 15., len) + band(-42., 20., len)
    + band(-64., 27., len) + band(-96., 37., len) + band(-140., 50., len) + band(-200., 67., len);
  col *= 1. - clamp(shade, 0., 1.) * (.10 + .34 * uSide);
  // The walker's long shadow, widening as it reaches toward us.
  float k = clamp((-18. - vW.z) / 132., 0., 1.);
  float shadowX = mix(-7., 4., k);
  float shadowW = mix(7.5, 1.6, k);
  float walker = exp(-pow((vW.x - shadowX) / shadowW, 2.)) * (1. - smoothstep(-26., -6., vW.z)) * smoothstep(-152., -128., vW.z);
  col *= 1. - walker * .5 * uSide;
  vec3 haze = mix(vec3(.20, .20, .21), vec3(.42, .30, .24), uSide);
  col = mix(col, haze, (1. - exp(-dist * .0075)) * .75);
  gl_FragColor = vec4(col, 1.);
}`

const BACK_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uSide;
void main(){
  vec3 col = mix(vec3(.055, .055, .065), vec3(.30, .285, .26), pow(vUv.y, 1.4));
  vec2 sunAt = vec2(.5, .405);
  float d = length((vUv - sunAt) * vec2(1.65, 1.));
  col += vec3(.95, .40, .19) * exp(-d * d * 7.) * (.25 + .75 * uSide);
  col += vec3(3.4, 1.25, .55) * (1. - smoothstep(.044, .058, d)) * (.15 + .85 * uSide);
  col *= .92 + .08 * sin(vUv.y * 90.);
  gl_FragColor = vec4(col, 1.);
}`

const FIGURE_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uWalk, uSide;
float seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  return length(pa - ba * h);
}
void main(){
  vec2 p = vec2((vUv.x - .5) * .55, vUv.y);
  float swing = sin(uWalk * 2.2) * .085;
  float bob = abs(sin(uWalk * 2.2)) * .012;
  p.y -= bob;
  float d = length(p - vec2(0., .905)) - .052;
  d = min(d, seg(p, vec2(0., .87), vec2(0., .46)) - .105);
  d = min(d, seg(p, vec2(-.02, .80), vec2(-.20, .50 + swing * .5)) - .038);
  d = min(d, seg(p, vec2(.02, .80), vec2(.20, .50 - swing * .5)) - .038);
  d = min(d, seg(p, vec2(0., .48), vec2(-.09 + swing, .015)) - .052);
  d = min(d, seg(p, vec2(0., .48), vec2(.09 - swing, .015)) - .052);
  float alpha = (1. - smoothstep(-.015, .045, d)) * .60;
  vec3 col = vec3(.014, .011, .013) + vec3(.30, .12, .06) * (1. - smoothstep(.0, .07, abs(d))) * .35 * uSide;
  gl_FragColor = vec4(col, alpha);
}`

const DUST_VERT = /* glsl */`
attribute float aSeed;
varying float vSeed;
uniform float uT, uPx;
void main(){
  vSeed = aSeed;
  vec3 p = position;
  p.x += sin(uT * .07 + aSeed * 17.) * 1.3;
  p.y += sin(uT * .05 + aSeed * 23.) * .9;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uPx * 26. / max(-mv.z, 1.), 1., 7.);
  gl_Position = projectionMatrix * mv;
}`

const DUST_FRAG = /* glsl */`
varying float vSeed;
uniform float uSide, uKick;
void main(){
  float d = length(gl_PointCoord - .5);
  float a = (1. - smoothstep(.06, .5, d)) * (.05 + .16 * uSide) * (.6 + .4 * fract(vSeed * 7.));
  vec3 col = vec3(.85, .72, .58) * (.35 + .85 * uSide + .5 * uKick);
  gl_FragColor = vec4(col, a);
}`

const PLAIN_VERT = /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / height, .05, 900)
  const detail = Math.min(2, Math.max(.4, (quality && quality.detail) || 1))
  const shared = {
    uT: {value: 0}, uPhase: {value: 0}, uSide: {value: 0}, uBuild: {value: 0},
    uGather: {value: 0}, uKick: {value: 0}, uGhostX: {value: 0}, uGhostS: {value: 0},
    uWalk: {value: 0}, uPx: {value: height / 892},
    uSun: {value: new THREE.Vector3(.95, .42, .20)},
  }
  const made = []
  const own = (geo, mat) => { made.push(geo, mat); return new THREE.Mesh(geo, mat) }

  // The far end: haze, and the low rose sun that was always there.
  const back = own(new THREE.PlaneGeometry(720, 440),
    new THREE.ShaderMaterial({uniforms: shared, vertexShader: PLAIN_VERT, fragmentShader: BACK_FRAG}))
  back.position.set(0, 72, -330); scene.add(back)

  // The pale wet floor.
  const floor = own(new THREE.PlaneGeometry(460, 560),
    new THREE.ShaderMaterial({uniforms: shared, vertexShader: PLAIN_VERT, fragmentShader: FLOOR_FRAG}))
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -6, -150); scene.add(floor)

  // The tall walker, far off, soft as a shadow against the sun.
  const figure = own(new THREE.PlaneGeometry(34, 62),
    new THREE.ShaderMaterial({uniforms: shared, vertexShader: PLAIN_VERT, fragmentShader: FIGURE_FRAG,
      transparent: true, depthWrite: false}))
  figure.position.set(4, 25, -150); scene.add(figure)

  // Scrim walls: nested halls, each larger and farther, seen small before they are near.
  const wallGeo = new THREE.PlaneGeometry(1, 1, 20, 20); made.push(wallGeo)
  const halls = [
    [-14, 26, 34, 1.], [-26, 34, 44, .45], [-42, 46, 58, 0.], [-64, 62, 78, 0.],
    [-96, 84, 104, 0.], [-140, 114, 140, 0.], [-200, 152, 186, 0.],
  ]
  halls.forEach(([z, w, h, ghost], i) => {
    const warm = i / (halls.length - 1)
    const mat = new THREE.ShaderMaterial({
      uniforms: {...shared,
        uBend: {value: w * .055}, uW: {value: w}, uSeed: {value: random() * 20},
        uGhostAmt: {value: ghost}, uBrush: {value: 1}, uAspect: {value: w / h},
        uWeave: {value: new THREE.Vector2(w * 14, h * 14)},
        uTint: {value: new THREE.Vector3(.46 - warm * .08, .43 - warm * .09, .38 - warm * .07)},
        uGlow: {value: new THREE.Vector3(.50 + warm * .22, .40 + warm * .05, .30 - warm * .04)}},
      vertexShader: WALL_VERT, fragmentShader: WALL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide})
    made.push(mat)
    const wall = new THREE.Mesh(wallGeo, mat)
    wall.scale.set(w, h, 1); wall.position.set(0, h / 2 - 6, z); scene.add(wall)
  })

  // Side fins of the first hall, luminous at a grazing angle once the light is beyond.
  for (const sideSign of [-1, 1]) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {...shared,
        uBend: {value: 2.6}, uW: {value: 64}, uSeed: {value: random() * 20},
        uGhostAmt: {value: 0}, uBrush: {value: 0}, uAspect: {value: 64 / 46},
        uWeave: {value: new THREE.Vector2(64 * 14, 46 * 14)},
        uTint: {value: new THREE.Vector3(.34, .34, .35)},
        uGlow: {value: new THREE.Vector3(.46, .38, .30)}},
      vertexShader: WALL_VERT, fragmentShader: WALL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide})
    made.push(mat)
    const fin = new THREE.Mesh(wallGeo, mat)
    fin.scale.set(64, 46, 1)
    fin.rotation.y = sideSign * (Math.PI / 2 - .10)
    fin.position.set(sideSign * 15.5, 17, -24)
    scene.add(fin)
  }

  // Dust in the light, more of it once the light is on the far side.
  const dustCount = Math.round(650 * detail)
  const dustPos = new Float32Array(dustCount * 3), dustSeed = new Float32Array(dustCount)
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (random() * 2 - 1) * 17
    dustPos[i * 3 + 1] = -4 + random() * 30
    dustPos[i * 3 + 2] = 10 - random() * 85
    dustSeed[i] = random() * 10 + (seed % 13)
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    uniforms: shared, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  dust.frustumCulled = false; made.push(dustGeo, dust.material); scene.add(dust)

  let camZ = 8, phase = 0, side = 0, released = false
  let buildS = 0, levelS = 0, gatherS = 0, afterS = 0, kickPulse = 0
  let ghostPhase = random() * 6, walkPhase = 0
  const target = new THREE.Vector3()
  const ease = (now, want, rate, dt) => now + (want - now) * Math.min(1, dt * rate)

  return {scene, eye,
    step({t, dt, music}) {
      buildS = ease(buildS, music.build || 0, 1.2, dt)
      levelS = ease(levelS, music.level || 0, 1.6, dt)
      gatherS = ease(gatherS, music.gather || 0, 2.2, dt)
      afterS = ease(afterS, music.after || 0, 1.1, dt)
      if ((music.release || 0) > .03 || (music.after || 0) > .4) released = true
      // The light changes side over a few slow seconds, and never changes back.
      side = ease(side, released ? 1 : gatherS * .05, released ? .5 : 2., dt)
      // Slowly forward, held before the first wall through the breath, then through.
      const speed = (.5 + .95 * buildS + .35 * levelS + 1.25 * afterS) * (1 - .35 * gatherS)
      camZ -= speed * dt
      if (!released) camZ = Math.max(camZ, -11.6)
      camZ = Math.max(camZ, -58)
      phase += dt * (.55 + levelS)
      ghostPhase += dt * (.10 + .25 * levelS)
      walkPhase += dt * (.35 + .8 * afterS + .25 * levelS)
      kickPulse = Math.max(music.hitKick || 0, kickPulse * Math.exp(-dt * 5))
      shared.uT.value = t
      shared.uPhase.value = phase
      shared.uSide.value = side
      shared.uBuild.value = buildS
      shared.uGather.value = gatherS
      shared.uKick.value = kickPulse
      shared.uGhostX.value = Math.sin(ghostPhase) * 9
      shared.uGhostS.value = (.25 + .75 * buildS) * (1 - gatherS * .7)
      shared.uWalk.value = walkPhase
      figure.position.x = 4 + Math.sin(walkPhase * .45) * 2
      const camX = Math.sin(phase * .07) * .8 * (1 - side * .5)
      const camY = 2.4 + 2.2 * side + Math.sin(phase * .11) * .15 - kickPulse * .05
      eye.position.set(camX, camY, camZ)
      target.set(camX * .4, camY + 4.2 - 1.5 * side, camZ - 40)
      eye.lookAt(target)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); shared.uPx.value = h / 892 },
    dispose() { for (const thing of made) thing.dispose() }}
}
