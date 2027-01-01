// An unseen mass crosses a deep field of galaxies. Nothing of it is seen until
// the release, when we pass over its edge and the whole sky folds round a vast
// dark sphere ringed with warm gold. The bending is done per pixel: the sky of
// galaxies is drawn once into a target, and every picture ray samples it from
// where a point mass would have sent it, so arcs, doubling and the ring are
// the mapping itself, not drawings of them.
export const about = {name: "lens", says: "an unseen mass bends the whole sky, then stands there black inside a ring of gold"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const FIELD_W = 2.6, FIELD_H = 1.7 // the sky target, in radians of sky

const SKY_BACK = `
varying vec2 vF; uniform float uSeed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 f=vF;
  vec3 col=mix(vec3(.0025,.004,.011),vec3(.006,.010,.026),smoothstep(-.85,.85,f.y));
  // One faint band of the galaxy we live in, crossing high, for depth and air.
  float bandD=abs(f.y-.42*f.x-.34);
  float wisps=vnoise(f*vec2(2.6,4.2)+uSeed)*.6+vnoise(f*vec2(6.5,10.)-uSeed)*.4;
  col+=vec3(.020,.026,.052)*exp(-bandD*bandD*7.)*(.35+.85*wisps);
  col+=vec3(.030,.016,.040)*exp(-bandD*bandD*26.)*wisps;
  // Sparse fixed stars, small enough that the lens can draw them into arcs.
  vec2 g=f*150., id=floor(g), fr=fract(g);
  vec2 k=vec2(hash(id),hash(id+17.31));
  float star=1.-smoothstep(.02,.16,length(fr-mix(vec2(.18),vec2(.82),k)));
  col+=vec3(.55,.65,.85)*star*step(.962,k.x)*(.10+.30*k.y);
  gl_FragColor=vec4(col,1.);
}`
const GAL_VERT = `
attribute vec4 aGal;   // centre x, y in field radians; size; tilt
attribute vec4 aGal2;  // axis ratio; kind (0 spiral, 1 ellipse); brightness; depth
attribute vec3 aCol;
varying vec2 vQ; varying vec3 vCol; varying vec3 vKind; // kind, brightness, seed-ish phase
uniform vec2 uDrift;
void main(){
  vQ=position.xy; vCol=aCol; vKind=vec3(aGal2.y,aGal2.z,aGal.w);
  float c=cos(aGal.w), s=sin(aGal.w);
  vec2 local=position.xy*vec2(aGal.z,aGal.z*aGal2.x);
  vec2 turned=vec2(c*local.x-s*local.y,s*local.x+c*local.y);
  vec2 field=aGal.xy+turned+uDrift*aGal2.w;
  gl_Position=vec4(field.x/${(FIELD_W / 2).toFixed(3)},field.y/${(FIELD_H / 2).toFixed(3)},0.,1.);
}`
const GAL_FRAG = `
varying vec2 vQ; varying vec3 vCol; varying vec3 vKind;
void main(){
  float r=length(vQ);
  if(r>1.) discard;
  float core=exp(-r*r*16.);
  float light;
  if(vKind.x<.5){
    float ang=atan(vQ.y,vQ.x+1e-6);
    float arm=.5+.5*cos(2.*ang+5.2*log(r+.13)+vKind.z*3.);
    arm=pow(arm,3.);
    float disc=exp(-r*3.1);
    light=disc*(.16+.84*arm)+core*1.7+exp(-r*1.5)*.10;
    light*=.72+.28*arm; // a dust lane trailing each arm
  } else {
    light=exp(-pow(max(r,1e-4),.62)*3.3)*.95+core*1.25;
  }
  vec3 col=mix(vec3(1.,.84,.60),vCol,smoothstep(.04,.55,r));
  gl_FragColor=vec4(col*light*vKind.y,1.);
}`
const MAIN_FRAG = `
varying vec2 vUv;
uniform sampler2D uSky;
uniform vec2 uCam,uC,uCompA,uCompB;
uniform float uAspect,uViewScale,uThetaE,uRs,uDisc,uSquash,uRoll,uRing,uPhase,uKick,uSnare,uPass,uCompAmt,uSeed,uT;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y-.5)*.975;
  vec2 world=p*uViewScale+uCam;
  vec2 d=world-uC;
  float r=max(length(d),1e-5);
  // Point-mass bending: a ray seen at d left the sky from d - thetaE^2/d.
  float soft=uThetaE*.22;
  vec2 bend=d*(uThetaE*uThetaE/(r*r+soft*soft));
  float bl=length(bend);
  bend*=min(1.,.85/max(bl,1e-5));
  vec2 src=world-bend;
  vec3 col=texture2D(uSky,vec2(.5+src.x/${FIELD_W.toFixed(2)},.5+src.y/${FIELD_H.toFixed(2)})).rgb;
  // Behind her, low and central, the sky stays calm and rather dark.
  float calm=exp(-dot(p-vec2(0.,-.12),p-vec2(0.,-.12))*3.2);
  col*=1.-.48*calm*(1.-uPass*.5);
  col*=mix(.62,1.,smoothstep(-.55,.02,p.y));
  // The disc, in its own turned frame. Elliptical radius ell is the ring a
  // point of the disc sits on; the near half will pass in front of the sphere.
  float cr=cos(uRoll), sr=sin(uRoll);
  vec2 dr=vec2(cr*d.x+sr*d.y,-sr*d.x+cr*d.y);
  float ell=length(vec2(dr.x,dr.y/max(uSquash,.05)));
  float inner=uRs*1.30, outer=uRs*2.45;
  float band=smoothstep(inner*.90,inner*1.10,ell)*(1.-smoothstep(outer*.70,outer,ell));
  float ang=atan(dr.y/max(uSquash,.05),dr.x+1e-6);
  float streak=.72+.28*sin(ang*26.+ell/max(uRs,.01)*34.-uPhase*9.+3.*sin(ang*5.-uPhase));
  streak*=.80+.40*vnoise(vec2(cos(ang)*2.5+uPhase*2.,sin(ang)*2.5+ell/max(uRs,.01)*3.));
  float heat=clamp(1.-(ell-inner)/max(outer-inner,.01),0.,1.);
  float dop=1.-.48*clamp(dr.x/max(outer,.01),-1.,1.); // the coming side burns brighter
  vec3 discCol=mix(vec3(.55,.20,.05),vec3(1.9,1.25,.55),heat*heat)*dop;
  discCol=mix(discCol,vec3(2.6,2.0,1.2),pow(heat,4.)*dop*.7);
  vec3 disc=discCol*band*streak*uDisc*(1.+.05*uKick);
  disc+=vec3(.85,.45,.16)*exp(-abs(dr.y)/max(uRs*.20,.004))*band*uDisc*.35;
  // The sphere: the blackest, calmest place in the picture.
  float sphere=1.-smoothstep(uRs*.992,uRs*1.004,r);
  col=mix(col,vec3(.0006,.0008,.0016),sphere);
  // Far side of the disc, bent over the top and under the bottom of the sphere.
  float cap=smoothstep(.18,.72,abs(dr.y)/r);
  float arcD=(r-uRs*1.14)/max(uRs*.17,.004);
  float arcs=exp(-arcD*arcD)*cap*uPass;
  float arcStreak=.75+.25*sin(ang*30.-uPhase*7.+ell/max(uRs,.01)*20.);
  col+=vec3(1.55,.92,.38)*arcs*arcStreak*uDisc*(.55+.45*step(0.,dr.y));
  // The near disc crosses in front; the far disc is hidden by the sphere.
  col+=disc*(1.-sphere*step(0.,dr.y));
  // A thin ring of light hugging the edge, and in the breath the Einstein ring.
  float edgeD=(r-uRs*1.018)/max(uRs*.030,.0016);
  col+=vec3(2.2,1.55,.80)*exp(-edgeD*edgeD)*(.10+1.15*uPass)*(1.+.25*uSnare);
  float ringD=(r-uThetaE)/.0055;
  col+=vec3(1.35,1.05,.70)*exp(-ringD*ringD)*uRing;
  // Her small light, split in two behind the mass, only as a last touch.
  vec2 da=world-uCompA, db=world-uCompB;
  col+=vec3(1.,.42,.52)*(exp(-dot(da,da)*5200.)*.85+exp(-dot(db,db)*5200.)*.5)*uCompAmt;
  // A few grains of dust near us, catching the disc light, for scale.
  for(int i=0;i<14;i++){
    float fi=float(i);
    vec2 base=vec2(hash(vec2(fi,3.7))-.5,hash(vec2(fi,9.1))-.5)*vec2(1.15,1.5);
    vec2 pos=base+vec2(sin(uT*.05+fi*2.4),cos(uT*.04+fi*1.7))*.03-uCam*.55;
    vec2 q=p-pos;
    col+=vec3(.9,.62,.34)*exp(-dot(q,q)*26000.)*.10*uDisc*(.4+.6*hash(vec2(fi,5.3)));
  }
  col+=vec3(.003,.005,.013)*smoothstep(-.5,.5,p.y);
  float vig=1.-.30*dot(p,p)*1.4;
  gl_FragColor=vec4(col*max(vig,.55),1.);
}`
const QUAD_VERT = `varying vec2 vUv; void main(){vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}`
const BACK_VERT = `varying vec2 vF; void main(){vF=position.xy*vec2(${(FIELD_W / 2).toFixed(3)},${(FIELD_H / 2).toFixed(3)}); gl_Position=vec4(position.xy,0.,1.);}`

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 100)
  const detail = clamp(quality?.detail ?? .7, .45, 1)
  const u = {
    uSky: {value: null}, uCam: {value: new THREE.Vector2(.03, .02)}, uC: {value: new THREE.Vector2(.30, .34)},
    uCompA: {value: new THREE.Vector2()}, uCompB: {value: new THREE.Vector2()},
    uAspect: {value: width / Math.max(1, height)}, uViewScale: {value: 1.28}, uThetaE: {value: .03},
    uRs: {value: .009}, uDisc: {value: 0}, uSquash: {value: .10}, uRoll: {value: -.10}, uRing: {value: 0},
    uPhase: {value: 0}, uKick: {value: 0}, uSnare: {value: 0}, uPass: {value: 0}, uCompAmt: {value: 0},
    uSeed: {value: (seed % 997) * .041}, uT: {value: 0},
  }
  const skyU = {uSeed: u.uSeed, uDrift: {value: new THREE.Vector2()}}
  const resources = []
  const own = (...rs) => { resources.push(...rs); return rs[0] }

  // The sky: a few hundred galaxies in three depths, by rule. One bright
  // spiral sits where the mass will cross in the breath; one distant light
  // waits near where it starts, to be displaced while all is quiet.
  const count = Math.round(340 * detail)
  const gal = new Float32Array(count * 4), gal2 = new Float32Array(count * 4), col = new Float32Array(count * 3)
  const palette = [[.72, .82, 1], [1, .82, .58], [.95, .62, .55], [.9, .92, .95], [.65, .6, .9]]
  const put = (i, x, y, size, axis, kind, bright, depth, rgb) => {
    gal.set([x, y, size, random() * Math.PI], i * 4)
    gal2.set([axis, kind, bright, depth], i * 4)
    col.set(rgb, i * 3)
  }
  put(0, 0, .17, .058, .62, 0, 1.55, .25, [1, .85, .62])          // the one it crosses
  put(1, .255, .295, .020, .8, 1, 2.1, .15, [1, .88, .66])        // the distant light
  put(2, -.52, .52, .105, .45, 0, .5, .8, palette[0])             // a large near neighbour
  put(3, .58, -.34, .085, .7, 1, .42, .8, palette[1])
  for (let i = 4; i < count; i++) {
    const depthPick = random(), depth = depthPick < .5 ? .12 : depthPick < .82 ? .38 : .8
    const x = (random() + random() - 1) * 1.22, y = (random() + random() - 1) * .78 + .06
    const size = depth < .2 ? .011 + random() * .015 : depth < .5 ? .02 + random() * .026 : .04 + random() * .05
    const kind = random() < .58 ? 0 : 1
    put(i, x, y, size, .34 + random() * .6, kind, (.22 + random() * .85) * (depth < .2 ? .8 : 1.15), depth,
      palette[Math.floor(random() * palette.length) % palette.length])
  }
  const quad = new THREE.PlaneGeometry(2, 2)
  const galGeo = new THREE.InstancedBufferGeometry()
  galGeo.index = quad.index; galGeo.setAttribute("position", quad.getAttribute("position"))
  galGeo.setAttribute("aGal", new THREE.InstancedBufferAttribute(gal, 4))
  galGeo.setAttribute("aGal2", new THREE.InstancedBufferAttribute(gal2, 4))
  galGeo.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 3))
  galGeo.instanceCount = count
  const skyScene = new THREE.Scene(), skyEye = new THREE.PerspectiveCamera()
  const back = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)),
    own(new THREE.ShaderMaterial({uniforms: skyU, vertexShader: BACK_VERT, fragmentShader: SKY_BACK, depthTest: false, depthWrite: false, toneMapped: false})))
  back.frustumCulled = false; skyScene.add(back)
  const galaxies = new THREE.Mesh(own(galGeo),
    own(new THREE.ShaderMaterial({uniforms: skyU, vertexShader: GAL_VERT, fragmentShader: GAL_FRAG, depthTest: false, depthWrite: false,
      transparent: true, blending: THREE.AdditiveBlending, toneMapped: false})))
  galaxies.frustumCulled = false; galaxies.renderOrder = 1; skyScene.add(galaxies)
  const skyTarget = own(new THREE.WebGLRenderTarget(Math.round(1024 * detail), Math.round(640 * detail),
    {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
     wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, depthBuffer: false}))
  u.uSky.value = skyTarget.texture

  const main = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)),
    own(new THREE.ShaderMaterial({uniforms: u, vertexShader: QUAD_VERT, fragmentShader: MAIN_FRAG,
      depthTest: false, depthWrite: false, toneMapped: false})))
  main.frustumCulled = false; scene.add(main)

  const EMPTY = {}, savedClear = new THREE.Color()
  let elapsed = 0, build = 0, gather = 0, after = 0, cross = 0, kick = 0, snare = 0, phase = 0
  let latched = false, passT = 0, pass = 0
  return {
    scene, eye,
    draw() {
      if (!renderer) return
      const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha()
      renderer.getClearColor(savedClear)
      renderer.setRenderTarget(skyTarget)
      renderer.setClearColor(0x000000, 1); renderer.clear()
      renderer.render(skyScene, skyEye)
      renderer.setRenderTarget(before); renderer.setClearColor(savedClear, alpha)
    },
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05); elapsed += dt
      const m = music || EMPTY
      const ease = rate => 1 - Math.exp(-dt * rate)
      build += (sat(m.build) - build) * ease(.8)
      gather += (sat(m.gather) - gather) * ease(1.1)
      after += (sat(m.after) - after) * ease(.7)
      kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 6))
      snare = Math.max(sat(m.hitSnare), snare * Math.exp(-dt * 7))
      // The mass crosses toward the bright spiral through verse and breath.
      const crossGoal = clamp(build * .72 + gather * .5, 0, 1)
      cross += (crossGoal - cross) * ease(.55)
      if (sat(m.release) > .15 && !latched) latched = true
      if (latched) passT += dt
      const pk = clamp(passT / 5.5, 0, 1); pass = pk * pk * (3 - 2 * pk)
      phase += dt * (.015 + .05 * after + .02 * sat(m.level))
      const thetaE = (.030 + .030 * build + .028 * gather) * (1 - pass) + .205 * pass
      u.uThetaE.value = thetaE * (1 + .02 * kick)
      u.uRs.value = (.009 + .006 * build + .016 * gather) * (1 - pass) + .152 * pass
      const cx = .30 * (1 - cross) + Math.sin(elapsed * .05) * .008 * pass
      const cy = .34 - .17 * cross + .03 * pass
      u.uC.value.set(cx, cy)
      u.uCam.value.set(.03 * (1 - cross) + Math.sin(elapsed * .043) * .012,
        .02 + .03 * pass + Math.cos(elapsed * .037) * .008)
      u.uViewScale.value = 1.28 - .18 * cross - .22 * pass
      u.uDisc.value = clamp(.14 * gather + pass, 0, 1)
      u.uSquash.value = .10 + .26 * pass
      u.uRoll.value = -.10 + .04 * pass
      u.uRing.value = gather * gather * (1 - pass) * 1.15
      u.uPhase.value = phase; u.uKick.value = kick; u.uSnare.value = snare
      u.uPass.value = pass; u.uT.value = elapsed
      // Her light behind the mass: two images on the line through its centre,
      // at the point-mass places, fading in only after we have passed the edge.
      const beta = .08, dirx = -.55, diry = -.835
      const root = Math.sqrt(beta * beta + 4 * thetaE * thetaE)
      const tA = (beta + root) / 2, tB = (beta - root) / 2
      u.uCompA.value.set(cx + dirx * tA, cy + diry * tA)
      u.uCompB.value.set(cx + dirx * tB, cy + diry * tB)
      u.uCompAmt.value = clamp((pass - .55) / .45, 0, 1) * .8
      skyU.uDrift.value.set(-u.uCam.value.x * .35, -u.uCam.value.y * .35)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = w / Math.max(1, h) },
    dispose() { quad.dispose(); for (const r of resources) r.dispose() },
  }
}
