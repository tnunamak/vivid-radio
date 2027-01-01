// A closed plum curtain lit from our side opens to seven rose halls.
export const about = {name: "gauze", says: "a lamp-lit violet cloth opens onto rose halls and a warm distant sun"}

const FOLD = /* glsl */`
uniform float uPhase, uKick, uSeed, uFoldAmp;
float foldZ(float x, float v){
  float sway = sin(uPhase * .31 + uSeed) * .18;
  float warped=x+.37*sin(x*.18+uSeed)+.19*sin(v*4.+x*.08+uPhase*.13);
  float f = .62 * sin(warped * .55 + uSeed + sway + .40 * sin(v * 2.2 + uSeed))
          + .30 * sin(warped * 1.18 + uSeed * 1.7 - sway * .6) + .085 * sin(x * 3.8 + uSeed * .6 + .28*sin(v*3.+uPhase*.19));
  return uFoldAmp * f * (.68 + .32 * (1. - v)) + uKick * .045 * sin(x * .9 + uSeed);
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
uniform float uSide, uLamp, uSunAmt, uWalkX, uStride, uSnare;
uniform float uW, uH, uZ, uPale, uArchW, uArchH, uFirst, uWing, uGather;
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
  face+=vec3(.22,.093,.15)*exp(-pow(length((vW.xy-vec2(0.,14.))/vec2(6.9,8.8)),2.))*uGather*uFirst*.69;
  face = mix(face, vec3(.045, .038, .085) * (.5 + .6 * vUv.y), uPale * .82);
  // The sun behind: transmitted rose, paler with each farther cloth,
  // brighter in the fold valleys and toward the sun, grazing edges lit.
  float sunProx = exp(-pow(length((vW.xy - vec2(0., 30.)) / vec2(35., 33.)), 2.));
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
  // The arch cut in this cloth, in one line with all the others.
  float archD = segDist(vW.xy, vec2(0., 0.), vec2(0., uArchH - uArchW * .5)) - uArchW * .5;
  float aperture=mix(1.,smoothstep(-.12,.30,archD),mix(1.,smoothstep(.18,.72,uSide),uFirst));
  float broad=1.-smoothstep(2.,max(2.01,20.*uSide),length((vW.xy-vec2(0.,18.))*vec2(1.,.7)));
  alpha *= aperture*(1.-uFirst*uSide*uSide*broad*.63);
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
uniform float uSide, uLamp, uSunAmt, uWalkX, uWing, uPhase;
void main(){
  float dist = length(vW.xz - cameraPosition.xz);
  vec3 col = mix(vec3(.030, .026, .052), vec3(.012, .010, .028), 1. - exp(-dist * .010));
  // The tiny lamp's warm pool at the foot of the first cloth.
  col += vec3(.95, .50, .22) * exp(-pow(length(vW.xz - vec2(-2.2, -17.2)) / 5.5, 2.)) * .30 * uLamp;
  // The sun's broad road toward us, once the light is beyond.
  col += vec3(.60, .27, .23) * exp(-pow(vW.x / (1.8 + max(-vW.z, 0.) * .025), 2.))
       * .16 * uSide * uSunAmt;
  // The walker's long soft shadow on the floor, widening toward us.
  float centre = uWalkX * (300. + vW.z) / 212.;
  float width = .9 + max(-88. - vW.z, 0.) * .05 + max(vW.z + 88., 0.) * .10;
  float shade = exp(-pow((vW.x - centre) / width, 2.))
              * smoothstep(-150., -95., vW.z) * (1. - smoothstep(-30., 6., vW.z));
  col *= 1. - shade * .40 * uSide * uSunAmt * uWing;
  float folds=.55+.45*cos(vW.x*.83+sin(vW.z*.09+uPhase*.1));
  // Mirror the architecture, smoothly blurring each reflected arch in the floor.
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
  col+=vec3(.32,.165,.23)*folds*mirror*uSide*uSunAmt*.17*lower;
  vec3 haze = mix(vec3(.055, .045, .095), vec3(.108, .049, .082), uSide);
  col = mix(col, haze, (1. - exp(-dist * .0062)) * .53);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
}`

const BACK_FRAG = /* glsl */`
varying vec3 vW;
uniform float uSide, uSunAmt, uSunR, uSwell;
void main(){
  vec3 col = mix(vec3(.15, .065, .125), vec3(.014, .019, .052), smoothstep(-6., 175., vW.y));
  col = mix(vec3(.009, .007, .020), col, smoothstep(-40., -2., vW.y));
  float d = length(vW.xy - vec2(0., 30.));
  float disc = 1. - smoothstep(uSunR - .7, uSunR + .7, d);
  col += vec3(.84, .31, .27) * exp(-d / (uSunR * 2.0)) * (.55 + .35 * uSwell) * uSunAmt;
  col += mix(vec3(1.27,.43,.30),vec3(2.3,.97,.69),(1.-smoothstep(0.,uSunR*.95,d)))*disc*uSunAmt;
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
  gl_FragColor = vec4(col, 1.);
}`

const GLOW_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uLamp, uKick;
void main(){
  float d = length(vUv - .5) * 2.;
  float a = exp(-d * d * 4.8) * .26 * uLamp * (1. + .10 * uKick);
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
    uSwell: {value: 0}, uWalkX: {value: -24}, uWing:{value:0}, uGather:{value:0}, uStride: {value: 0},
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

  // Small distant pale birds, actual silhouette geometry for scale.
  const birdGeo=new THREE.BufferGeometry()
  birdGeo.setAttribute("position",new THREE.Float32BufferAttribute([
    0,0,0, -.8,.17,-.12, -.27,-.08,.12, 0,0,0, .8,.17,-.12, .27,-.08,.12,
    -.07,.02,.22,.07,.02,.22,0,-.05,-.26
  ],3))
  const birdMat=new THREE.ShaderMaterial({uniforms:shared,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`uniform float uPhase;void main(){vec3 p=position;p.y+=abs(p.x)*.28*sin(uPhase*3.+instanceMatrix[3].x*.7);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float uSide,uSunAmt;void main(){gl_FragColor=vec4(vec3(.82,.63,.66)*uSunAmt,.82*uSide);}`})
  const birds=new THREE.InstancedMesh(birdGeo,birdMat,22),birdObj=new THREE.Object3D(),birdData=[]
  made.push(birdGeo,birdMat);scene.add(birds);birds.frustumCulled=false
  for(let i=0;i<22;i++)birdData.push([random()*34-17,10+random()*17,-94-random()*77,.48+random()*.42,random()*6.28])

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

  let phase = 0, side = 0, lampAmt = 1, sunAmt = .025, released = false
  let approach = 0, glideT = 0, restT = 0, walkT = 0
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
      const walkX = -36 + 72 * smoother(walkT)
      for(let i=0;i<birdData.length;i++){const b=birdData[i];birdObj.position.set(b[0]+6*Math.sin(phase*.11+b[4]),b[1]+.7*Math.sin(phase*.37+b[4]),b[2]+3*Math.cos(phase*.1+b[4]));birdObj.rotation.set(.10*Math.sin(phase*.5+b[4]),.30*Math.sin(b[4]),.12*Math.sin(phase*.35+b[4]));birdObj.scale.setScalar(b[3]);birdObj.updateMatrix();birds.setMatrixAt(i,birdObj.matrix)}birds.instanceMatrix.needsUpdate=true;birds.visible=side>.03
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
      shared.uSunR.value=sunR(eye.aspect)*(1.+.66*glide)
      shadeMat.color.setRGB(.30 * lampAmt + .012, .13 * lampAmt + .008, .06 * lampAmt + .02)
      bulbMat.color.setRGB(2.6 * lampAmt, 1.25 * lampAmt, .55 * lampAmt)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); shared.uSunR.value = sunR(w / h) },
    dispose() { for (const thing of made) thing.dispose() }}
}
