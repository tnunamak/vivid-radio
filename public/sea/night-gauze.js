// A closed plum curtain lit by a paper lamp opens to seven rose halls.
import {makeProps} from './night-gauze-props.js'
export const about = {name: "gauze", says: "a paper lamp and stool before a violet cloth that opens onto rose halls and a warm distant sun"}
const FOLD = /* glsl */`
uniform float uPhase, uKick, uSeed, uFoldAmp, uGather;
float foldZ(float x, float v){
  float sway = sin(uPhase * .31 + uSeed) * .18;
  float warped=x+.37*sin(x*.18+uSeed)+.19*sin(v*4.+x*.08+uPhase*.13);
  float f = .62 * sin(warped * .55 + uSeed + sway + .40 * sin(v * 2.2 + uSeed))
          + .30 * sin(warped * 1.18 + uSeed * 1.7 - sway * .6) + .085 * sin(x * 3.8 + uSeed * .6 + .28*sin(v*3.+uPhase*.19));
  // The folds breathe: deeper and slower as the song gathers itself.
  float breathe = 1. + .42 * uGather * (.72 + .28 * sin(uPhase * .85 + uSeed));
  return uFoldAmp * breathe * f * (.68 + .32 * (1. - v)) + uKick * .045 * sin(x * .9 + uSeed);
}`
const FIGURE = /* glsl */`
float segDist(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.);
  return length(pa - ba * h);
}
// Soft projected silhouette of one great wing sweep, never a figure.
float wingDist(vec2 p){
  p.x *= .72;
  float a=abs(p.x);
  float crest=3.2-0.036*a*a+.46*sin(a*.32);
  float width=1.5+.83*exp(-pow(a*.14,2.));
  return max(abs(p.y-crest)-width,a-17.0);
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
uniform float uSide, uLamp, uSunAmt, uWalkX, uStride, uSnare, uRest;
uniform float uW, uH, uZ, uPale, uArchW, uArchH, uFirst, uWing;
${FOLD}
${FIGURE}
void main(){
  float deriv = (foldZ(vW.x + .18, vUv.y) - foldZ(vW.x - .18, vUv.y)) / .36;
  vec3 n = normalize(vec3(-deriv * 1.9, .05, 1.));
  vec3 viewDir = normalize(cameraPosition - vW);
  float mu = abs(dot(viewDir, n));
  // Our lamp, high on the left of our side: broad folds with real shade,
  // warm and pale above, the lower third dark and calm.
  vec3 lampPos = vec3(-2.2, 1.45, -17.2);
  vec3 toLamp = lampPos - vW;
  float lampDist = length(toLamp);
  float diff = max(dot(n, toLamp / lampDist), 0.);
  float fall = 9. / (9. + lampDist * .40);
  vec3 albedo = mix(vec3(.24, .15, .32), vec3(.41, .28, .40), uPale);
  vec3 face = albedo * (vec3(.10, .095, .16) * (.55 + .45 * vUv.y)
              + vec3(.66, .42, .39) * diff * fall * .84 * uLamp);
  face *= .58 + .48 * exp(-pow(length((vW.xy - vec2(-4., 9.)) / vec2(16., 24.)), 2.));
  face *= mix(.53, 1., smoothstep(0., .48, vUv.y));
  // A little more light on the crests of the folds near the lamp, falling
  // off upward into violet night.
  float crest = smoothstep(.04, .42, foldZ(vW.x, vUv.y));
  face += vec3(.58, .31, .20) * crest * crest * exp(-vUv.y * 2.4) * fall * uLamp * .50 * uFirst;
  face += vec3(.20, .11, .20) * crest * vUv.y * vUv.y * uFirst * .35;
  // Fine weave, only on the cloth nearest us and only while we are near it.
  float camDist = length(cameraPosition - vW);
  float weave = sin(vW.x * 115.) * sin(vW.y * 115.);
  face *= 1. + weave * .045 * exp(-camDist * .09) * uFirst * (1. - uSide * .7);
  face+=vec3(.22,.093,.15)*exp(-pow(length((vW.xy-vec2(0.,14.))/vec2(6.9,8.8)),2.))*uGather*uFirst*.69;
  face = mix(face, vec3(.045, .038, .085) * (.5 + .6 * vUv.y), uPale * .82);
  // The sun behind: transmitted rose, paler with each farther cloth,
  // brighter in the fold valleys and toward the sun, grazing edges lit.
  float sunProx = exp(-pow(length((vW.xy - vec2(0., 30. - 4.5 * uRest)) / vec2(35., 33.)), 2.));
  vec3 trans = mix(vec3(.11, .048, .135), vec3(.72, .36, .31), uPale);
  trans *= (.20 + .72 * sunProx) * uSunAmt * (.68 + .29 * clamp(-deriv, -1., 1.)) * mix(.48,1.,smoothstep(.16,.82,mu));
  trans += vec3(.45, .16, .20) * pow(1. - mu, 2.) * uSunAmt * .55;
  trans *= mix(.17, 1., smoothstep(0., .42, vUv.y));
  float overlap=.62+.38*smoothstep(-.44,.44,deriv);trans*=overlap*(.89+.11*sin(vW.x*.21+vUv.y*.5+uSeed));
  vec3 col = mix(face, trans, uSide);
  float alpha = mix(.995, clamp(.12 + .33 * pow(1. - mu, 1.6) + .11 * sunProx, 0., .66), uSide);
  // The walker's shadow, cast toward us and larger on each nearer cloth.
  float mag = (300. + uZ) / 152.;
  vec2 shadowP = vec2((vW.x - uWalkX * mag) / mag, (vW.y - 18.*mag) / mag);
  float shadow = (1. - smoothstep(-.32, 1.7, wingDist(shadowP)))
               * uSide * uSunAmt * .72 * step(-140., uZ)*uWing;
  col *= 1. - shadow;
  alpha = mix(alpha, max(alpha, .58), shadow);
  // The arch cut in this cloth, in one line with all the others. Its edge
  // is a thin double layer with a hem, stirring by a hand's breadth; at
  // rest the nearest curtain begins to fall closed again.
  float sway = sin(uPhase * .45 + uSeed * 2.) * (.10 + uArchW * .006)
             * smoothstep(0., uArchH, vW.y);
  float archD = segDist(vW.xy - vec2(sway, 0.), vec2(0., 0.), vec2(0., uArchH - uArchW * .5)) - uArchW * .5;
  float closeAmt = uRest * pow(1. - uPale, 2.);
  archD += closeAmt * uArchW * .16;
  float hemBand = smoothstep(.02, .16, archD) * (1. - smoothstep(.30, .52, archD));
  col *= 1. - .20 * hemBand;
  float dash = .5 + .5 * sin(vW.y * 15. + abs(vW.x) * 9.);
  col += vec3(.55, .33, .30) * exp(-abs(archD - .20) / .035) * dash * .035 * (.3 + .7 * uSide);
  col += vec3(.73, .31, .27) * exp(-abs(archD - .36) / .06) * (.008 + .12 * uSide * uSunAmt);
  float aperture=mix(1.,smoothstep(-.12,.30,archD),mix(1.,smoothstep(.18,.72,uSide),uFirst));
  float broad=1.-smoothstep(2.,max(2.01,20.*uSide),length((vW.xy-vec2(0.,18.))*vec2(1.,.7)));
  alpha *= aperture*(1.-uFirst*uSide*uSide*broad*.63*(1. - .78 * closeAmt));
  col += vec3(.73, .31, .27) * exp(-abs(archD) / .38) * (.006 + .15 * uSide * uSunAmt)*mix(1.,uSide,uFirst);
  // Soft top and side edges, catching the rose light.
  float edgeD = min(uW * .5 - abs(vW.x), uH - vW.y);
  alpha *= mix(.22, 1., smoothstep(0., 3.2, edgeD));
  col += vec3(.72, .30, .25) * exp(-max(edgeD, 0.) / 1.3) * (.02 + .26 * uSide * uSunAmt);
  // Passing through: the cloth opens softly round the lens and lets go.
  float prox = 1. - smoothstep(0., 7., abs(cameraPosition.z - uZ));
  float openR = 10. * prox * prox * uSide;
  float camD = length(vW.xy - cameraPosition.xy);
  alpha *= mix(1., smoothstep(openR * .35, openR + .001, camD), prox);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
}`
const FLOOR_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uLamp, uSunAmt, uWalkX, uWing, uPhase, uRest;
float hash1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float dist = length(vW.xz - cameraPosition.xz);
  float detail = exp(-dist * .045);
  float stage = smoothstep(-21.5, -19., vW.z);
  // Near us: a dark polished wooden stage floor, flat, planks running away
  // from us, grain and seams only while they can be read.
  float plank = floor((vW.x + 60.) / 1.35);
  float pf = fract((vW.x + 60.) / 1.35);
  float seam = (1. - smoothstep(0., .045, min(pf, 1. - pf))) * detail;
  float grain = .5 + .5 * sin(vW.x * 34. + sin(vW.z * .8 + plank * 9.) * 3. + plank * 17.);
  vec3 stageCol = vec3(.058, .040, .048) * (.78 + .42 * hash1(plank))
                * (.82 + .30 * grain * detail) * (1. - .45 * seam);
  stageCol *= .75 + .45 * exp(-dist * .03);
  // The lamp's warm pool on the boards, and its faint mirror drawn out
  // toward us, broken by the grain.
  float pool = exp(-pow(length(vW.xz - vec2(-2.2, -17.2)) / 5.5, 2.));
  stageCol += vec3(.95, .50, .22) * pool * .30 * uLamp;
  float lampMirror = exp(-pow((vW.x + 2.2) / .55, 2.))
                   * exp(-max(vW.z + 17.2, 0.) * .20) * step(-17.2, vW.z);
  stageCol += vec3(1., .55, .26) * lampMirror * (.10 + .25 * grain) * uLamp;
  // Soft shadows: the lamp's own foot dark, the stool's shadow thrown
  // away from the lamp across the boards.
  float lampShade = exp(-pow(length(vW.xz - vec2(-2.2, -17.2)) / .62, 2.));
  float stoolShade = exp(-pow(length((vW.xz - vec2(3.05, -17.30)) / vec2(.95, .52)), 2.));
  stageCol *= 1. - (lampShade * .30 + stoolShade * .42) * (.25 + .75 * uLamp);
  // The first curtain's hem lying on the stage in folds, with its shade
  // line where the cloth leaves the floor.
  float hemBand = smoothstep(-20.9, -20.25, vW.z) * (1. - smoothstep(-19.05, -18.55, vW.z));
  float hemFold = .72 + .48 * cos(vW.x * 2.05 + sin(vW.x * .35) * 1.6);
  vec3 hemCol = vec3(.105, .072, .135) * hemFold
              * (.45 + .85 * exp(-pow((vW.x + 3.) / 9., 2.)) * uLamp + .30 * uSide);
  stageCol = mix(stageCol, hemCol, hemBand * .92);
  stageCol *= 1. - .38 * exp(-pow((vW.z + 18.52) / .10, 2.));
  stageCol *= 1. - .30 * exp(-pow((vW.z + 20.55) / .45, 2.));
  // Beyond: polished stone halls. The sun's long mirror runs toward us,
  // broken softly by transverse joints and by each cloth's hem, with faint
  // mirrors of the arches standing in it.
  vec3 hallCol = mix(vec3(.032, .027, .054), vec3(.013, .011, .029), 1. - exp(-dist * .010));
  float jointD = abs(fract(vW.z / 14. + .5) - .5) * 14.;
  float joint = .55 + .45 * smoothstep(0., .40, jointD);
  float road = exp(-pow(vW.x / (1.8 + max(-vW.z, 0.) * .025), 2.));
  hallCol += vec3(.62, .28, .24) * road * joint * .20 * uSide * uSunAmt
           * (1. - .25 * uRest);
  hallCol += vec3(.40, .18, .20) * exp(-pow(vW.x / 7., 2.)) * .10 * uSide * uSunAmt;
  for (int i = 0; i < 5; i++) {
    float z = i == 0 ? -20. : i == 1 ? -44. : i == 2 ? -72. : i == 3 ? -104. : -140.;
    hallCol *= 1. - .30 * exp(-pow((vW.z - z + .8) / .9, 2.)) * uSide;
  }
  float folds=.55+.45*cos(vW.x*.83+sin(vW.z*.09+uPhase*.1));
  vec3 ray=normalize(vW-cameraPosition);ray.y=-ray.y;
  float mirror=0.;
  for(int i=0;i<5;i++){
    float z=i==0?-20.:i==1?-44.:i==2?-72.:i==3?-104.:-140.;
    float aw=i==0?6.8:i==1?10.:i==2?14.:i==3?19.:26.;
    float ah=i==0?11.:i==1?16.:i==2?22.:i==3?29.:38.;
    float t=(z-vW.z)/min(-.0001,ray.z);
    vec2 q=(vW+ray*max(0.,t)).xy;
    float a=length(q-vec2(0.,clamp(q.y,0.,ah-aw*.5)))-aw*.5;
    mirror+=exp(-abs(a)/1.4)*exp(-max(t,0.)*.018)*step(.05,t);
  }
  float lower=exp(-dist*.011)*(.52+.48*smoothstep(.2,5.,dist));
  hallCol+=vec3(.32,.165,.23)*folds*mirror*uSide*uSunAmt*.17*lower;
  // Before us it lies in the shade of the cloth we came through: the calm, dark place of our companion.
  hallCol *= mix(.24, 1., smoothstep(5., 46., dist));
  vec3 col = mix(hallCol, stageCol, stage);
  // The walker's long soft shadow on the floor, widening toward us.
  float centre = uWalkX * (300. + vW.z) / 212.;
  float width = .9 + max(-88. - vW.z, 0.) * .05 + max(vW.z + 88., 0.) * .10;
  float shade = exp(-pow((vW.x - centre) / width, 2.))
              * smoothstep(-150., -95., vW.z) * (1. - smoothstep(-30., 6., vW.z));
  col *= 1. - shade * .40 * uSide * uSunAmt * uWing;
  vec3 haze = mix(vec3(.055, .045, .095), vec3(.108, .049, .082), uSide);
  col = mix(col, haze, (1. - exp(-dist * .0062)) * .53);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
}`
const BACK_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uSunAmt, uSunR, uSwell, uRest;
void main(){
  // Pink air: rose at the horizon, violet above, dark below. At rest the
  // sun sinks a little into it.
  vec3 col = mix(vec3(.052, .036, .108), vec3(.012, .016, .050), smoothstep(20., 185., vW.y));
  col += vec3(.165, .052, .072) * exp(-pow((vW.y - 14.) / 42., 2.)) * (.30 + .70 * uSunAmt);
  col = mix(vec3(.009, .007, .020), col, smoothstep(-40., -2., vW.y));
  vec2 sunC = vec2(0., 30. - 4.5 * uRest);
  float d = length(vW.xy - sunC);
  float disc = 1. - smoothstep(uSunR - 1.6, uSunR + 1.6, d);
  // A gentle gradient across the disc: paler peach above, deeper coral
  // below, with two or three thin bands of haze across its lower third.
  float ty = clamp((vW.y - (sunC.y - uSunR)) / (2. * uSunR), 0., 1.);
  vec3 discCol = mix(vec3(1.95, .50, .29), vec3(2.35, 1.06, .67), pow(ty, .85));
  discCol *= .92 + .16 * (1. - smoothstep(0., uSunR, d));
  float bands = exp(-pow((ty - .16) / .038, 2.)) + .8 * exp(-pow((ty - .28) / .030, 2.))
              + .6 * exp(-pow((ty - .40) / .024, 2.));
  discCol = mix(discCol, vec3(.55, .22, .26), clamp(bands, 0., 1.) * .42);
  col += discCol * disc * uSunAmt;
  // A wide glow into the pink, in two falls of light.
  col += vec3(.84, .34, .29) * (exp(-d / (uSunR * 1.15)) * .55
       + exp(-d / (uSunR * 3.4)) * .38) * (.55 + .35 * uSwell) * uSunAmt;
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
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
    uSwell: {value: 0}, uWalkX: {value: -24}, uWing:{value:0}, uGather:{value:0}, uStride: {value: 0},
    uRest: {value: 0},
  }
  const made = []
  const own = (geo, mat) => { made.push(geo, mat); return new THREE.Mesh(geo, mat) }
  const shader = (frag, extra = {}) => new THREE.ShaderMaterial(
    {uniforms: {...shared, ...extra}, vertexShader: PLAIN_VERT, fragmentShader: frag})
  // The far end: dusky air and the low rose sun that was always there.
  const back = own(new THREE.PlaneGeometry(760, 460), shader(BACK_FRAG))
  back.position.set(0, 95, -300); scene.add(back)
  // The stage before the first cloth, and the polished halls beyond it.
  const floor = own(new THREE.PlaneGeometry(520, 360), shader(FLOOR_FRAG))
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -140); scene.add(floor)
  // Seven cloths: z, width, height, arch width, arch height. Each farther,
  // larger and paler, arches in one line, seen small before they are near.
  const cloths = [
    [-20, 38, 46, 6.8, 11], [-44, 50, 58, 10, 16], [-72, 65, 72, 14, 22],
    [-104, 78, 88, 19, 29], [-140, 94, 106, 26, 38], [-182, 110, 126, 34, 47],
    [-230, 138, 150, 43, 57],
  ]
  const segX = detail < .7 ? 28 : 40, segY = detail < .7 ? 20 : 28
  cloths.forEach(([z, w, h, archW, archH], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {...shared,
        uBend: {value: 1.6 + i * .8}, uW: {value: w}, uH: {value: h}, uZ: {value: z},
        uPale: {value: i / (cloths.length - 1)}, uFirst:{value:i===0?1:0}, uArchW: {value: archW}, uArchH: {value: archH},
        uSeed: {value: random() * 20 + (seed % 7)}, uFoldAmp: {value: .55 + i * .16}},
      vertexShader: WALL_VERT, fragmentShader: WALL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide})
    const cloth = own(new THREE.PlaneGeometry(w, h, segX, segY), mat)
    cloth.position.set(0, h / 2, z); scene.add(cloth)
  })
  // Pale birds: a few nearer with slow wing beats, more and smaller far
  // away; some of them settle out of the air at rest.
  const birdGeo=new THREE.BufferGeometry()
  birdGeo.setAttribute("position",new THREE.Float32BufferAttribute([
    0,0,0, -.8,.17,-.12, -.27,-.08,.12, 0,0,0, .8,.17,-.12, .27,-.08,.12,
    -.07,.02,.22,.07,.02,.22,0,-.05,-.26
  ],3))
  const birdCount = 34, birdData = [], birdAttr = []
  for (let i = 0; i < birdCount; i++) {
    const near = i < 10
    birdData.push([random() * 36 - 18, near ? 11 + random() * 13 : 14 + random() * 17,
      near ? -78 - random() * 34 : -112 - random() * 78,
      near ? .55 + random() * .28 : .30 + random() * .24, random() * 6.28,
      i % 3 === 0 ? 1 : 0, 2.5 + random() * 9])
    birdAttr.push(random() * 6.28, near ? 1.9 + random() * .5 : 3.6 + random() * 1.2, i % 3 === 0 ? 1 : 0)
  }
  birdGeo.setAttribute("aBird", new THREE.InstancedBufferAttribute(new Float32Array(birdAttr), 3))
  const birdMat=new THREE.ShaderMaterial({uniforms:shared,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 aBird;uniform float uPhase,uRest;
      void main(){vec3 p=position;
      float flap=sin(uPhase*aBird.y+aBird.x)*(1.-uRest*aBird.z);
      p.y+=abs(p.x)*.42*flap; p.z-=abs(p.x)*.10*flap;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float uSide,uSunAmt;void main(){gl_FragColor=vec4(vec3(.85,.66,.68)*(.30+.70*uSunAmt),.85*uSide);}`})
  const birds=new THREE.InstancedMesh(birdGeo,birdMat,birdCount),birdObj=new THREE.Object3D()
  made.push(birdGeo,birdMat);scene.add(birds);birds.frustumCulled=false
  // Something tiny and exact at the foot of the first cloth: a paper floor
  // lamp and a stool beside the doorway, so the cloth's size is felt.
  scene.add(makeProps(THREE, shared, made))
  let phase = 0, side = 0, lampAmt = 1, sunAmt = .025, released = false
  let approach = 0, glideT = 0, restT = 0, walkT = 0, restAmt = 0
  let buildS = 0, levelS = 0, gatherS = 0, afterS = 0, hushS = 0, kickPulse = 0, snarePulse = 0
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
      hushS = ease(hushS, music.hush || 0, 1.2, dt)
      if ((music.release || 0) > .03 || (music.after || 0) > .4) released = true
      // Our lamp dies in about a second and a half; the sun grows behind
      // the cloths over a few slow seconds, and never changes back.
      lampAmt = released ? lampAmt * Math.exp(-dt / .5)
                         : ease(lampAmt, 1 - .38 * gatherS, 2., dt)
      sunAmt = ease(sunAmt, released ? 1 : .025+.14*gatherS, released ? .62 : 2., dt)
      side = ease(side, released ? 1 : 0, .68, dt)
      phase += dt * (.45 + .8 * levelS)
      kickPulse = Math.max(music.hitKick || 0, kickPulse * Math.exp(-dt * 5))
      snarePulse = Math.max(music.hitSnare || 0, snarePulse * Math.exp(-dt * 4))
      // Approach the first cloth as the song builds, held through the breath;
      // on the release glide through two cloths over about ten seconds, rest.
      approach = ease(approach, clamp01(buildS * 1.2 + levelS * .15) * (1 - .15 * gatherS), .30, dt)
      let camZ = 16 - 24 * approach
      if (released) {
        glideT = Math.min(1, glideT + dt * (.62 + .38 * afterS) / 9.1)
        camZ += (-96 - camZ) * smoother(glideT)
        if (glideT >= 1) { restT += dt; camZ -= .8 * (1 - Math.exp(-restT / 8)) }
        walkT += dt / 8.8
      }
      // Rest: the hush after the full song, or the after-light falling once
      // the glide is done. The sun sinks, the nearest curtain falls closed,
      // some birds settle. Slow, and it does not reverse within the song.
      const restWant = released
        ? Math.max(clamp01((hushS - .22) * 1.7),
                   glideT >= 1 ? clamp01((.52 - afterS) * 1.5) : 0)
        : 0
      restAmt = ease(restAmt, Math.max(restAmt, restWant), .22, dt)
      const walkX = -36 + 72 * smoother(walkT)
      for(let i=0;i<birdData.length;i++){const b=birdData[i]
        const settle=smoother(clamp01(restAmt*1.5-(i%4)*.13))*b[5]
        const flyY=b[1]+.7*Math.sin(phase*.37+b[4])
        birdObj.position.set(b[0]+6*Math.sin(phase*.11+b[4])*(1-settle),
          flyY+(b[6]-flyY)*settle,b[2]+3*Math.cos(phase*.1+b[4])*(1-settle))
        birdObj.rotation.set(.10*Math.sin(phase*.5+b[4])*(1-settle),.30*Math.sin(b[4]),.12*Math.sin(phase*.35+b[4])*(1-settle))
        birdObj.scale.set(b[3]*(1-.45*settle),b[3],b[3]);birdObj.updateMatrix();birds.setMatrixAt(i,birdObj.matrix)}
      birds.instanceMatrix.needsUpdate=true;birds.visible=side>.03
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
      shared.uWing.value = Math.sin(Math.PI*clamp01(walkT))*Math.min(1,side*1.6)
      shared.uGather.value=gatherS
      shared.uRest.value=restAmt
      shared.uSunR.value=sunR(eye.aspect)*(1.+.66*glide)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); shared.uSunR.value = sunR(w / h) },
    dispose() { for (const thing of made) thing.dispose() }}
}
