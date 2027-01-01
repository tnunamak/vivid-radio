// Gauze, second draft: at night, one warm lamp on our side lights the nearest
// cloth, broad folds floor to ceiling, a tiny lamp and stool at its foot and a
// doorway cut in it. On the release our lamp dies and a low rose sun grows
// behind seven arched cloths, each farther and paler; a tall walker crosses
// between the third and fourth cloth, its shadow sliding larger over the
// cloths before it, and we glide through two cloths as they open round us.
// Nothing pops in: the sun, walker, arches and farther cloths were always
// there, only hidden by the lamp's side of the light. No fins, no weave, no
// floor bands, no dust: nothing thin seen edge on, no hard step in a fade.
export const about = {name: "gauze", says: "a lamp-lit cloth at night; when the lamp dies, a sun and a tall walker stand behind seven arched cloths"}

const FOLD = /* glsl */`
uniform float uPhase, uKick, uSeed, uFoldAmp;
float foldZ(float x, float v){
  float sway = sin(uPhase * .31 + uSeed) * .18;
  float f = .62 * sin(x * .55 + uSeed + sway + .40 * sin(v * 2.2 + uSeed))
          + .30 * sin(x * 1.18 + uSeed * 1.7 - sway * .6);
  return uFoldAmp * f * (.68 + .32 * (1. - v)) + uKick * .045 * sin(x * .9 + uSeed);
}`

const FIGURE = /* glsl */`
float segDist(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.);
  return length(pa - ba * h);
}
// A clean tall silhouette, 12 metres: small head, narrow body, long thin legs.
float figureDist(vec2 p, float stride){
  float swing = sin(stride) * 1.15;
  float bob = abs(cos(stride)) * .10;
  p.y -= bob;
  float d = length(p - vec2(.28, 11.35)) - .55;
  d = min(d, segDist(p, vec2(.22, 10.85), vec2(0., 6.25)) - .42);
  d = min(d, segDist(p, vec2(.18, 10.15), vec2(-.95 * sin(stride + 3.14159), 6.85)) - .15);
  d = min(d, segDist(p, vec2(.18, 10.15), vec2(-.95 * sin(stride), 6.85)) - .15);
  d = min(d, segDist(p, vec2(0., 6.25), vec2(swing, .18)) - .17);
  d = min(d, segDist(p, vec2(0., 6.25), vec2(-swing, .18)) - .17);
  return d;
}`

const WALL_VERT = /* glsl */`
varying vec2 vUv; varying vec3 vW;
uniform float uBend, uW;
${FOLD}
void main(){
  vUv = uv;
  vec3 p = position;
  float s = position.x / (uW * .5);
  p.z += uBend * s * s + foldZ(position.x, uv.y);
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const WALL_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vW;
uniform float uSide, uLamp, uSunAmt, uWalkX, uStride, uSnare;
uniform float uW, uH, uZ, uPale, uArchW, uArchH;
${FOLD}
${FIGURE}
void main(){
  float deriv = (foldZ(vW.x + .4, vUv.y) - foldZ(vW.x - .4, vUv.y)) / .8;
  vec3 n = normalize(vec3(-deriv * 1.5, .05, 1.));
  vec3 viewDir = normalize(cameraPosition - vW);
  float mu = abs(dot(viewDir, n));
  // Our lamp, high on the left of our side: broad folds with real shade,
  // warm and pale above, the lower third dark and calm.
  vec3 lampPos = vec3(-18., 32., 10.);
  vec3 toLamp = lampPos - vW;
  float lampDist = length(toLamp);
  float diff = max(dot(n, toLamp / lampDist), 0.);
  float fall = 26. / (26. + lampDist * .55);
  vec3 albedo = mix(vec3(.52, .41, .34), vec3(.44, .35, .37), uPale);
  vec3 face = albedo * (vec3(.10, .09, .17) * (.55 + .45 * vUv.y)
              + vec3(1., .58, .30) * diff * fall * 1.5 * uLamp);
  face *= .72 + .50 * exp(-pow(length((vW.xy - vec2(-6., 26.)) / vec2(21., 25.)), 2.));
  face *= mix(.15, 1., smoothstep(0., .48, vUv.y));
  face = mix(face, vec3(.045, .038, .085) * (.5 + .6 * vUv.y), uPale * .82);
  // The sun behind: transmitted rose, paler with each farther cloth,
  // brighter in the fold valleys and toward the sun, grazing edges lit.
  float sunProx = exp(-pow(length((vW.xy - vec2(0., 30.)) / vec2(35., 33.)), 2.));
  vec3 trans = mix(vec3(.13, .06, .15), vec3(.88, .42, .34), uPale);
  trans *= (.30 + .95 * sunProx) * uSunAmt * (.85 + .30 * clamp(-deriv, -1., 1.));
  trans += vec3(.45, .16, .20) * pow(1. - mu, 2.) * uSunAmt * .55;
  trans *= mix(.35, 1., smoothstep(0., .40, vUv.y));
  vec3 col = mix(face, trans, uSide);
  float alpha = mix(.98, clamp(.26 + .34 * pow(1. - mu, 1.6) + .22 * sunProx, 0., .82), uSide);
  // The walker's shadow, cast toward us and larger on each nearer cloth.
  float mag = (300. + uZ) / 212.;
  vec2 shadowP = vec2((vW.x - uWalkX * mag) / mag, (vW.y - .5) / mag);
  float shadow = (1. - smoothstep(-.25, .55, figureDist(shadowP, uStride)))
               * uSide * uSunAmt * .52 * step(-88., uZ);
  col *= 1. - shadow;
  alpha = mix(alpha, max(alpha, .58), shadow);
  // The arch cut in this cloth, in one line with all the others.
  float archD = segDist(vW.xy, vec2(0., 0.), vec2(0., uArchH - uArchW * .5)) - uArchW * .5;
  alpha *= smoothstep(-.12, .30, archD);
  col += vec3(.90, .38, .28) * exp(-abs(archD) / .45) * (.03 + .30 * uSide * uSunAmt + .10 * uSnare);
  // Soft top and side edges, catching the rose light.
  float edgeD = min(uW * .5 - abs(vW.x), uH - vW.y);
  alpha *= mix(.22, 1., smoothstep(0., 3.2, edgeD));
  col += vec3(.85, .36, .27) * exp(-max(edgeD, 0.) / 1.3) * (.02 + .26 * uSide * uSunAmt);
  // Passing through: the cloth opens softly round the lens and lets go.
  float prox = 1. - smoothstep(0., 7., abs(cameraPosition.z - uZ));
  float openR = 9. * prox * prox;
  float camD = length(vW.xy - cameraPosition.xy);
  alpha *= mix(1., smoothstep(openR * .35, openR + .001, camD), prox);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
}`

const FLOOR_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uLamp, uSunAmt, uWalkX;
void main(){
  float dist = length(vW.xz - cameraPosition.xz);
  vec3 col = mix(vec3(.030, .026, .052), vec3(.012, .010, .028), 1. - exp(-dist * .010));
  // The tiny lamp's warm pool at the foot of the first cloth.
  col += vec3(.95, .50, .22) * exp(-pow(length(vW.xz - vec2(-2.2, -17.2)) / 5.5, 2.)) * .30 * uLamp;
  // The sun's broad road toward us, once the light is beyond.
  col += vec3(.88, .36, .26) * exp(-pow(vW.x / (2.5 + max(-vW.z, 0.) * .045), 2.))
       * .26 * uSide * uSunAmt;
  // The walker's long soft shadow on the floor, widening toward us.
  float centre = uWalkX * (300. + vW.z) / 212.;
  float width = .9 + max(-88. - vW.z, 0.) * .05 + max(vW.z + 88., 0.) * .10;
  float shade = exp(-pow((vW.x - centre) / width, 2.))
              * smoothstep(-150., -95., vW.z) * (1. - smoothstep(-30., 6., vW.z));
  col *= 1. - shade * .45 * uSide * uSunAmt;
  vec3 haze = mix(vec3(.055, .045, .095), vec3(.30, .13, .16), uSide);
  col = mix(col, haze, (1. - exp(-dist * .0062)) * .72);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
}`

const BACK_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uSunAmt, uSunR, uSwell;
void main(){
  vec3 col = mix(vec3(.15, .065, .125), vec3(.014, .019, .052), smoothstep(-6., 175., vW.y));
  col = mix(vec3(.010, .009, .024), col, smoothstep(-40., -2., vW.y));
  float d = length(vW.xy - vec2(0., 30.));
  float disc = 1. - smoothstep(uSunR - .7, uSunR + .7, d);
  col += vec3(.90, .32, .26) * exp(-d / (uSunR * 2.4)) * (.55 + .35 * uSwell) * uSunAmt;
  col += vec3(3.6, 1.45, .95) * disc * uSunAmt;
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
}`

const WALKER_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uStride, uSunAmt;
${FIGURE}
void main(){
  vec2 p = vec2((vUv.x - .5) * 16., vUv.y * 13.);
  float d = figureDist(p, uStride);
  float alpha = (1. - smoothstep(-.06, .10, d)) * .97;
  vec3 col = vec3(.008, .006, .014)
           + vec3(.85, .34, .25) * exp(-abs(d) / .20) * .28 * uSunAmt;
  gl_FragColor = vec4(col, alpha);
}`

const GLOW_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uLamp, uKick;
void main(){
  float d = length(vUv - .5) * 2.;
  float a = exp(-d * d * 3.2) * .34 * uLamp * (1. + .25 * uKick);
  gl_FragColor = vec4(vec3(1., .52, .24), a);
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
  const eye = new THREE.PerspectiveCamera(52, width / height, .05, 700)
  const detail = Math.min(2, Math.max(.4, (quality && quality.detail) || 1))
  const sunR = aspect => Math.min(20, 29.3 * aspect)
  const shared = {
    uPhase: {value: 0}, uSide: {value: 0}, uLamp: {value: 1}, uSunAmt: {value: .12},
    uSunR: {value: sunR(width / height)}, uKick: {value: 0}, uSnare: {value: 0},
    uSwell: {value: 0}, uWalkX: {value: -24}, uStride: {value: 0},
  }
  const made = []
  const own = (geo, mat) => { made.push(geo, mat); return new THREE.Mesh(geo, mat) }
  const shader = (frag, extra = {}) => new THREE.ShaderMaterial(
    {uniforms: {...shared, ...extra}, vertexShader: PLAIN_VERT, fragmentShader: frag})

  // The far end: dusky air and the low rose sun that was always there.
  const back = own(new THREE.PlaneGeometry(760, 460), shader(BACK_FRAG))
  back.position.set(0, 95, -300); scene.add(back)

  // The dark floor, calm under her.
  const floor = own(new THREE.PlaneGeometry(520, 360), shader(FLOOR_FRAG))
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -140); scene.add(floor)

  // Seven cloths: z, width, height, arch width, arch height. Each farther,
  // larger and paler, arches in one line, seen small before they are near.
  const cloths = [
    [-20, 34, 46, 3.4, 6], [-44, 44, 58, 5, 9], [-72, 56, 72, 7, 13],
    [-104, 70, 88, 9.5, 18], [-140, 86, 106, 13, 24], [-182, 104, 126, 17, 32],
    [-230, 126, 150, 22, 42],
  ]
  const segX = detail < .7 ? 28 : 40, segY = detail < .7 ? 20 : 28
  cloths.forEach(([z, w, h, archW, archH], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {...shared,
        uBend: {value: 1.6 + i * .8}, uW: {value: w}, uH: {value: h}, uZ: {value: z},
        uPale: {value: i / (cloths.length - 1)}, uArchW: {value: archW}, uArchH: {value: archH},
        uSeed: {value: random() * 20 + (seed % 7)}, uFoldAmp: {value: .55 + i * .16}},
      vertexShader: WALL_VERT, fragmentShader: WALL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide})
    const cloth = own(new THREE.PlaneGeometry(w, h, segX, segY), mat)
    cloth.position.set(0, h / 2, z); scene.add(cloth)
  })

  // The walker, 12 metres, between the third and fourth cloth.
  const walker = own(new THREE.PlaneGeometry(16, 13),
    new THREE.ShaderMaterial({uniforms: shared, vertexShader: PLAIN_VERT,
      fragmentShader: WALKER_FRAG, transparent: true, depthWrite: false}))
  walker.position.set(-24, 6.5, -88); scene.add(walker)

  // Something tiny and exact at the foot of the first cloth: a small lamp
  // and a stool beside the doorway, so the cloth's size is felt.
  const darkMat = new THREE.MeshBasicMaterial({color: new THREE.Color(.018, .014, .030)})
  const shadeMat = new THREE.MeshBasicMaterial({color: new THREE.Color(.30, .13, .06), side: THREE.DoubleSide})
  const bulbMat = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.25, .55), side: THREE.DoubleSide})
  made.push(darkMat, shadeMat, bulbMat)
  const lampGroup = new THREE.Group(); lampGroup.position.set(-2.2, 0, -17.2); scene.add(lampGroup)
  const stem = own(new THREE.CylinderGeometry(.035, .05, 1.35, 10), darkMat)
  stem.position.y = .675; lampGroup.add(stem)
  const shade = own(new THREE.ConeGeometry(.34, .42, 24, 1, true), shadeMat)
  shade.position.y = 1.52; lampGroup.add(shade)
  const bulb = own(new THREE.CircleGeometry(.20, 20), bulbMat)
  bulb.rotation.x = Math.PI / 2; bulb.position.y = 1.34; lampGroup.add(bulb)
  const glow = own(new THREE.PlaneGeometry(3.6, 3.6),
    new THREE.ShaderMaterial({uniforms: shared, vertexShader: PLAIN_VERT,
      fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending}))
  glow.position.set(-2.2, 1.45, -17.0); glow.renderOrder = 20; scene.add(glow)
  const stool = new THREE.Group(); stool.position.set(2.4, 0, -17.4); scene.add(stool)
  const seat = own(new THREE.BoxGeometry(.58, .06, .42), darkMat)
  seat.position.y = .56; stool.add(seat)
  for (const [lx, lz] of [[-.24, -.16], [.24, -.16], [-.24, .16], [.24, .16]]) {
    const leg = own(new THREE.CylinderGeometry(.026, .026, .56, 8), darkMat)
    leg.position.set(lx, .28, lz); stool.add(leg)
  }

  let phase = 0, side = 0, lampAmt = 1, sunAmt = .12, released = false
  let approach = 0, glideT = 0, restT = 0, walkT = 0, stride = 0
  let buildS = 0, levelS = 0, gatherS = 0, afterS = 0, kickPulse = 0, snarePulse = 0
  const target = new THREE.Vector3()
  const ease = (now, want, rate, dt) => now + (want - now) * Math.min(1, dt * rate)
  const clamp01 = x => Math.max(0, Math.min(1, x))
  const smoother = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10) }

  return {scene, eye,
    step({dt, music}) {
      buildS = ease(buildS, music.build || 0, 1.2, dt)
      levelS = ease(levelS, music.level || 0, 1.6, dt)
      gatherS = ease(gatherS, music.gather || 0, 2.2, dt)
      afterS = ease(afterS, music.after || 0, 1.1, dt)
      if ((music.release || 0) > .03 || (music.after || 0) > .4) released = true
      // Our lamp dies in about a second and a half; the sun grows behind
      // the cloths over a few slow seconds, and never changes back.
      lampAmt = released ? lampAmt * Math.exp(-dt / .5)
                         : ease(lampAmt, 1 - .38 * gatherS, 2., dt)
      sunAmt = ease(sunAmt, released ? 1 : .12, released ? .75 : 2., dt)
      side = ease(side, released ? 1 : 0, .5, dt)
      phase += dt * (.45 + .8 * levelS)
      kickPulse = Math.max(music.hitKick || 0, kickPulse * Math.exp(-dt * 5))
      snarePulse = Math.max(music.hitSnare || 0, snarePulse * Math.exp(-dt * 4))
      // Approach the first cloth as the song builds, held through the breath;
      // on the release glide through two cloths over about ten seconds, rest.
      approach = ease(approach, clamp01(buildS * 1.2 + levelS * .15) * (1 - .15 * gatherS), .30, dt)
      let camZ = 16 - 24 * approach
      if (released) {
        glideT = Math.min(1, glideT + dt * (.30 + .70 * afterS) / 10.5)
        camZ += (-52 - camZ) * smoother(glideT)
        if (glideT >= 1) { restT += dt; camZ -= .8 * (1 - Math.exp(-restT / 8)) }
        walkT += dt / 22
        stride += dt * 2.4 * (walkT < 1.05 ? 1 : .15)
      }
      const walkX = -24 + 54 * smoother(walkT * .92)
      walker.position.x = walkX
      const glide = smoother(glideT)
      const camX = Math.sin(phase * .07) * .7 * (1 - .5 * glide)
      const camY = 3.6 + 1.6 * glide + Math.sin(phase * .10) * .08 - kickPulse * .04
      eye.position.set(camX, camY, camZ)
      target.set(camX * .3, 5.5 + 1.5 * side, camZ - 60)
      eye.lookAt(target)
      shared.uPhase.value = phase
      shared.uSide.value = side
      shared.uLamp.value = lampAmt
      shared.uSunAmt.value = sunAmt
      shared.uKick.value = kickPulse
      shared.uSnare.value = snarePulse
      shared.uSwell.value = music.hitSwell || 0
      shared.uWalkX.value = walkX
      shared.uStride.value = stride
      shadeMat.color.setRGB(.30 * lampAmt + .012, .13 * lampAmt + .008, .06 * lampAmt + .02)
      bulbMat.color.setRGB(2.6 * lampAmt, 1.25 * lampAmt, .55 * lampAmt)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); shared.uSunR.value = sunR(w / h) },
    dispose() { for (const thing of made) thing.dispose() }}
}
