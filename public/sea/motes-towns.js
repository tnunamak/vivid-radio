// The trick of scale. Now and then a far cloud of dust turns out, as we come to it, to be a flock folding on
// itself, a column of tiny swimmers, or an inhabited world with its lantern flyers. Every one of them is one
// mote at every distance: nothing is swapped, so there is no moment of switching. One at a time.
import {HEAD, FRAG, heartGLSL} from "./motes-dust.js"

const FAR = 64 // past this a cloud is gone, so one can come and go without being seen to

// One world in unit size: solid pieces, and the lights that sit on them. In small pieces of work: one house or a few between two pauses.
function* build(THREE, type, random) {
  const pos = [], nor = [], tone = [], lights = []
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const anyDir = () => { const z = random() * 2 - 1, a = random() * 6.283, r = Math.sqrt(1 - z * z); return V(Math.cos(a) * r, z, Math.sin(a) * r) }
  const light = (p, size = 1, square = 1) => lights.push([p.x, p.y, p.z, size, random(), random(), square, random()])
  const add = (geo, t) => {
    const g = geo.index ? geo.toNonIndexed() : geo
    for (const x of g.attributes.position.array) pos.push(x)
    for (const x of g.attributes.normal.array) nor.push(x)
    for (let i = 0; i < g.attributes.position.count; i++) tone.push(t)
    g.dispose(); if (g !== geo) geo.dispose()
  }
  // A tower of stepped storeys from base along up: galleries between tiers, lit floors, a roof or a lantern.
  const tower = (base, up, height, wide, sides = 5 + Math.floor(random() * 4)) => {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up), t = random()
    const at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(base)
    const place = (geo, y) => { geo.applyQuaternion(q); const c = at(0, y, 0); geo.translate(c.x, c.y, c.z); return geo }
    const tiers = 1 + Math.min(3, Math.floor(height / .13)), step = height / tiers
    let y = 0, w = wide * 1.15
    for (let k = 0; k < tiers; k++) {
      const top = w * (.82 + .14 * random())
      add(place(new THREE.CylinderGeometry(top, w, step, sides, 1), y + step / 2), t)
      add(place(new THREE.CylinderGeometry(top * 1.32, top * 1.18, wide * .2, sides * 2, 1), y + step), (t + .45) % 1) // gallery
      const floors = Math.max(1, Math.floor(step / .034))
      for (let f = 0; f < floors; f++) {
        const lit = random() < .6 ? .55 : .12 // whole floors are awake or dark
        for (let j = 0; j < sides * 2; j++) {
          if (random() > lit) continue
          const a = (j + .5) / (sides * 2) * 6.283, R = (w + (top - w) * f / floors) * (j % 1 ? 1 : .97) + .003
          light(at(Math.sin(a) * R, y + (f + .5) * step / floors, Math.cos(a) * R), .45 + .35 * random())
        }
      }
      y += step; w = top * .8
    }
    const roof = random()
    if (roof < .45) { add(place(new THREE.ConeGeometry(w * 1.45, wide * (2 + random() * 3), sides), y + wide * (1.1 + .2)), (t + .2) % 1) }
    else if (roof < .75) add(place(new THREE.SphereGeometry(w * 1.3, 14, 8, 0, 6.283, 0, Math.PI / 2), y), (t + .7) % 1)
    else add(place(new THREE.TorusGeometry(w * 1.7, wide * .12, 5, 20).rotateX(Math.PI / 2), y + wide * .9), t)
    if (roof > .4) light(at(0, y + wide * (roof > .75 ? .9 : 3), 0), 1.5, 0)
  }
  const ball = (r, t) => add(new THREE.IcosahedronGeometry(r, 4), t)
  const hoop = function* (R, thick, q, towers, lamps) {
    const g = new THREE.TorusGeometry(R, thick, 6, 80); g.applyQuaternion(q); add(g, random())
    for (let i = 0; i < lamps; i++) { const a = i / lamps * 6.283; light(V(Math.cos(a) * (R + thick * 1.3), Math.sin(a) * (R + thick * 1.3), 0).applyQuaternion(q), .8, 0) }
    for (let i = 0; i < towers; i++) {
      const a = (i + random() * .7) / towers * 6.283, out = V(Math.cos(a), Math.sin(a), 0), axis = V(0, 0, random() < .5 ? 1 : -1)
      const up = (random() < .55 ? axis : out.clone().multiplyScalar(random() < .7 ? 1 : -1)).applyQuaternion(q).normalize()
      tower(out.multiplyScalar(R).applyQuaternion(q), up, .05 + random() * random() * .3, .018 + random() * .028); yield
    }
  }
  const turned = () => new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), anyDir())
  if (type === 0) {            // a little planet, built all over, with a moving necklace of lamps
    ball(.42, .3)
    for (let i = 0; i < 240; i++) {
      const d = anyDir(), w = .016 + random() * .02, h = .025 + random() ** 2 * .06
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), at = y => d.clone().multiplyScalar(.415 + y)
      const place = (g, y) => { g.applyQuaternion(q); const c = at(y); add(g.translate(c.x, c.y, c.z), random()) }
      place(new THREE.BoxGeometry(w * 2, h, w * 1.6), h / 2); place(new THREE.ConeGeometry(w * 1.5, w * 1.6, 4), h + w * .7)
      if (i % 8 === 7) yield
      if (random() < .55) light(at(h * .5).add(V(w, 0, 0).applyQuaternion(q).multiplyScalar(1.1)), .6 + .4 * random())
    }
    for (let i = 0; i < 55; i++) { const d = anyDir(); tower(d.clone().multiplyScalar(.4), d, .04 + random() ** 4 * .3, .024 + random() * .035); yield }
    for (let j = 0; j < 4; j++) { const q = turned(); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283; light(V(Math.cos(a) * .428, Math.sin(a) * .428, 0).applyQuaternion(q), .6, 0) } }
    const q = turned(); for (let i = 0; i < 90; i++) { const a = random() * 6.283, r = .9 + random() * .12; light(V(Math.cos(a) * r, Math.sin(a) * r, (random() - .5) * .03).applyQuaternion(q), .5, 0) }
  } else if (type === 1) {     // nested ring streets round a lamp
    ball(.13, 1); for (let i = 0; i < 24; i++) light(anyDir().multiplyScalar(.15), 1.3, 0)
    const q = turned(), tilt = () => q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (random() - .5) * .9))
    yield* hoop(.92, .035, q, 44, 60); yield* hoop(.62, .028, tilt(), 24, 34); yield* hoop(.36, .018, tilt(), 9, 16)
  } else if (type === 2) {     // an island with a town above and its mirror hanging below
    for (const [r, y, h] of [[.72, 0, .1], [.5, -.1, .12], [.28, -.23, .15]]) add(new THREE.CylinderGeometry(r, r * .62, h, 13, 1).translate(0, y, 0), .2 + random() * .2)
    for (let i = 0; i < 46; i++) { const a = random() * 6.283, r = Math.sqrt(random()) * .66; tower(V(Math.cos(a) * r, .04, Math.sin(a) * r), V(0, 1, 0), .06 + (1 - r) * random() * .7, .025 + random() * .035); yield }
    for (let i = 0; i < 16; i++) { const a = random() * 6.283, r = Math.sqrt(random()) * .45; tower(V(Math.cos(a) * r, -.08 - (.5 - r) * .25, Math.sin(a) * r), V(0, -1, 0), .08 + random() * .45, .02 + random() * .03); yield }
    for (let i = 0; i < 40; i++) { const a = random() * 6.283; light(V(Math.cos(a) * (.5 + random() * .25), -.12 - random() * .5, Math.sin(a) * (.5 + random() * .25)), .8, 0) }
  } else if (type === 3) {     // spires every way at once from one knot
    ball(.2, .6)
    for (let i = 0; i < 17; i++) { const d = anyDir(); tower(d.clone().multiplyScalar(.14), d, .25 + random() * .65, .035 + random() * .05)
      if (random() < .6) { const side = anyDir().cross(d).normalize(); tower(d.clone().multiplyScalar(.3 + random() * .2), side, .08 + random() * .2, .018 + random() * .02) } yield }
  } else {                     // a long stairway of houses winding on itself
    const turns = 2.2 + random(), lean = random() * .3
    const at = t => V(Math.cos(t * turns * 6.283) * (.62 - .4 * t), t * 1.7 - .85, Math.sin(t * turns * 6.283) * (.62 - .4 * t) + lean * t)
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => at(i / 39))), 160, .032, 6), .35)
    add(new THREE.CylinderGeometry(.015, .05, 1.9, 7), .5)
    for (let i = 0; i < 58; i++) { const t = (i + random() * .5) / 59, p = at(t); tower(p, V(p.x * .25, random() < .75 ? 1 : -1, p.z * .25).normalize(), .06 + random() * random() * .3, .02 + random() * .034); yield }
    light(V(0, 1.05, 0), 3, 0)
  }
  const solid = new THREE.BufferGeometry()
  solid.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); solid.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  solid.setAttribute("aTone", new THREE.Float32BufferAttribute(tone, 1))
  // Shuffled, so that drawing fewer on a small card still covers the whole world.
  for (let i = lights.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [lights[i], lights[j]] = [lights[j], lights[i]] }
  return {solid, lights}
}

const LIGHTS = /* glsl */`
uniform float uScale,uHue,uSeed,uIn;
void main(){
  vec3 centre=modelMatrix[3].xyz; float far=distance(centre,cameraPosition);
  vec4 k=fract(sin(vec4(dot(aSeed.xyz,vec3(127.1,311.7,74.7)),dot(aSeed.xyz,vec3(269.5,183.3,246.1)),dot(aSeed.xyz,vec3(113.5,271.9,124.6)),dot(aSeed.xyz,vec3(419.2,371.9,91.7)))+uSeed)*43758.5453);
  float near=smoothstep(42.,17.,far);                        // 0 dust, 1 a town
  float s=smoothstep(k.w*.45,k.w*.45+.55,near);             // each mote comes home in its own time
  vec3 home=(modelMatrix*vec4(aSeed.xyz,1.)).xyz;
  vec3 loose=centre+(k.xyz-.5)*uScale*4.2;
  vec3 p=mix(loose,home,s)+swirl(home*1.7,uTime*.7)*(1.-s)*.8;
  ringPush(p); float wake=wakeAt(centre);
  // windows light as the world wakes
  float awake=smoothstep(bSeed.w*.85-.25,bSeed.w*.85+.05,wake);
  float pick=fract(bSeed.x+uHue*.0);
  vec3 warm=mix(vec3(1.,.52,.14),vec3(1.,.82,.48),bSeed.y);
  vec3 col=pick<.62?warm:pick<.86?reef(uHue):reef(fract(uHue+.4));
  col=mix(vec3(.35,.62,1.),col,.25+.75*smoothstep(.1,.6,wake));
  col=mix(vec3(.55,.8,.9),col,s);                           // dust is pale
  float blink=.82+.18*sin(uTime*(.3+bSeed.y)+k.x*40.);
  float bright=mix(.45,(.22+1.5*awake)*blink,s)*mix(1.,1.7,bSeed.z<.5?s:0.);
  float fade=uIn*(1.-smoothstep(52.,62.,far));       // arrives softly, and is gone before it is retired
  vShape=bSeed.z>.5&&s>.6?4.:0.;
  vec3 reach=exp(uAbsorb*min(far,18.)*.7);
  vCol=seaFog(col*.18,p);
  vGlow=seaFade(col*bright*1.5,p)*reach;
  place(p,.0105*aSeed.w*uScale*mix(.85,1.,s),fade*mix(.7,1.,s),1.,0.);
}
`

// The small living things. Far off they hang as loose dust; near, each takes its place and becomes itself.
const CLOUD = /* glsl */`
uniform vec3 uCentre,uHueA,uHueB; uniform float uR,uKind,uIn; uniform mat3 uBasis;
vec3 formation(vec4 a,vec4 b,float t){
  if(uKind<.5){                       // a flock: one twisted band that folds through itself
    float th=a.x*6.283+t*.3, tw=th*1.5+t*.21, lane=a.y-.5;
    vec3 c=vec3(cos(th),.34*sin(2.*th+t*.37),.72*sin(th+.6*sin(th*3.+t*.5)));
    return c*(1.+.2*sin(th*3.-t*.7))+vec3(cos(th)*cos(tw),sin(tw),sin(th)*cos(tw))*lane*.5+(b.xyz-.5)*.12;
  }
  if(uKind<1.5){                      // swimmers climbing three spirals round a hollow egg
    float ph=fract(a.y+t*.016), y=ph*2.-1., ang=a.x*1.4+ph*15.+floor(a.x*3.)*2.094-t*.09;
    float rad=sqrt(max(1.-y*y,0.))*(.78+.22*a.z);
    return vec3(cos(ang)*rad,y*1.15,sin(ang)*rad)+(b.xyz-.5)*.09;
  }
  float ring=floor(a.x*5.), th=a.y*6.283+t*(.13+.03*ring)*(mod(ring,2.)<.5?1.:-1.);   // lantern flyers round a world
  vec3 n=normalize(vec3(sin(ring*2.4),cos(ring*1.7),sin(ring*4.1+1.))), u=normalize(cross(n,vec3(.3,.9,.2))), v=cross(n,u);
  return (u*cos(th)+v*sin(th))*(.62+.1*ring)*(1.+(b.x-.5)*.12)+n*(b.y-.5)*.1;
}
void main(){
  float far=distance(uCentre,cameraPosition);
  float near=smoothstep(44.,19.,far), s=smoothstep(aSeed.w*.45,aSeed.w*.45+.55,near);
  vec3 loose=(bSeed.xyz-.5)*2.7+.12*vec3(sin(uTime*.23+aSeed.x*31.),sin(uTime*.19+aSeed.y*27.),sin(uTime*.21+aSeed.z*37.));
  vec3 f=formation(aSeed,bSeed,uTime), p=uCentre+uBasis*mix(loose,f,s)*uR;
  ringPush(p);
  vec3 ahead=uBasis*(formation(aSeed,bSeed,uTime+.12)-f)*uR;
  vec4 c0=projectionMatrix*viewMatrix*vec4(p,1.), c1=projectionMatrix*viewMatrix*vec4(p+ahead,1.);
  vec2 dir=(c1.xy/c1.w-c0.xy/c0.w)*uView;
  float turn=atan(dir.y,dir.x)+(1.-s)*bSeed.w*6.283;
  bool swimmer=uKind>.5&&uKind<1.5;
  float radius=(uKind<.5?.17:swimmer?.27:.12)*(.65+.7*bSeed.z*bSeed.z);
  float px=radius*uView.y*.5*projectionMatrix[1][1]/max(c0.w,1.);
  float beat=swimmer?.8+.22*sin(uTime*(2.+bSeed.w)+aSeed.z*6.283):.3+.7*abs(sin(uTime*(3.5+2.*bSeed.w)+aSeed.z*6.283));
  vForm=mix(.8,beat,smoothstep(2.5,5.,px));              // no wingbeat on a speck: it would twinkle
  vShape=swimmer?7.:6.;
  vec3 col=aSeed.z<.58?uHueA:aSeed.z<.9?uHueB:vec3(1.,.72,.25);
  float wake=wakeAt(uCentre);
  vec3 reach=exp(uAbsorb*min(far,20.)*.7);
  vCol=seaFog(col*moteLight(p,beam(p))*.5,p);
  vGlow=seaFade(col*(.75+.9*wake)*mix(.6,1.1,s),p)*reach;
  place(p,radius*mix(.55,1.,s),uIn*(1.-smoothstep(52.,62.,far))*mix(.75,1.,s),1.,turn);
}
`

export function createTowns({THREE, water, quality, random}, shared, plane) {
  const object = new THREE.Group()
  // A town is worked out while the one before it is still far from its turn, one small piece for each step, and no two are the same.
  // Ten of them used to stand ready before the first picture, and only those ten ever came.
  const TYPES = 5, order = Math.floor(random() * TYPES), salt = Math.floor(random() * 2 ** 32); let built = 0, job = null
  const stream = n => { let s = Math.imul(salt ^ n, 0x9E3779B1); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const lampsOf = lights => {
    const count = Math.round(lights.length * Math.min(1, .45 + quality.amount * .55)), geo = new THREE.InstancedBufferGeometry(), a = new Float32Array(count * 4), b = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) { a.set(lights[i].slice(0, 4), i * 4); b.set(lights[i].slice(4), i * 4) }
    geo.index = plane.index; geo.setAttribute("position", plane.attributes.position)
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute("bSeed", new THREE.InstancedBufferAttribute(b, 4))
    geo.instanceCount = count; return geo
  }
  const bare = new THREE.BufferGeometry(); for (const [name, n] of [["position", 3], ["normal", 3], ["aTone", 1]]) bare.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n)) // stands in until the first is needed, so that its shader can be built
  let plan = {solid: bare, lamps: lampsOf([[0, 0, 0, 0, 0, 0, 0, 0]])}, coming = null
  const work = all => { // the coming town: a piece of it, or all that is left
    if (coming) return
    job ??= build(THREE, (order + built * 2) % TYPES, stream(built++)); let r; do r = job.next(); while (all && !r.done)
    if (r.done) { job = null; coming = {solid: r.value.solid, lamps: lampsOf(r.value.lights)} }
  }
  const letGo = p => { if (!p) return; p.solid.dispose(); p.lamps.index = null; p.lamps.deleteAttribute("position"); p.lamps.dispose() } // the plane belongs to all the dust
  const put = () => { work(true); const old = plan; plan = coming; coming = null; solid.geometry = plan.solid; lamps.geometry = plan.lamps; letGo(old) }
  const solidMat = own => new THREE.ShaderMaterial({uniforms: {...water.uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: water.glsl + `attribute float aTone; uniform float uScale; varying vec3 p,n,local; varying float tone;
void main(){local=position; tone=aTone; vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: water.glsl + `varying vec3 p,n,local; varying float tone; uniform float uSeed,uIn; uniform vec3 uCentre;
float h(vec3 q){return fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);}
float grain(vec3 q){vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  float far=distance(uCentre,cameraPosition);
  // the walls condense out of the water, grain by grain
  if(grain(local*19.+uSeed)*.8+.1>smoothstep(36.,17.,far)*uIn*1.02-.01 || distance(p,cameraPosition)<.7) discard;
  vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.) N=-N;
  vec3 stone=tone<.4?vec3(.11,.10,.30):tone<.68?vec3(.34,.09,.20):tone<.86?vec3(.05,.22,.30):vec3(.62,.44,.26);
  stone*=.8+.35*grain(local*47.);
  float ao=.45+.55*smoothstep(.12,.75,length(local));
  vec3 c=seaLight(stone,N,V,p,0.,ao);
  float rim=pow(1.-max(dot(N,V),0.),3.);
  c+=mix(vec3(.04,.14,.42),vec3(.10,.55,.62),wakeAt(p))*rim*.9;
  // the streets light their own walls
  c+=mix(vec3(.20,.06,.10),vec3(.62,.24,.05),grain(local*5.+uSeed))*smoothstep(.35,.8,grain(local*9.))*wakeAt(uCentre)*.5;
  gl_FragColor=vec4(seaFog(c,p),1.);
}`})
  const own = {uScale: {value: 1}, uHue: {value: 0}, uSeed: {value: 0}, uCentre: {value: new THREE.Vector3()}, uIn: {value: 0}}
  shared.uBeatAge = {value: 9}; shared.uBeat = {value: 0}
  const solid = new THREE.Mesh(plan.solid, solidMat(own))
  const lamps = new THREE.Mesh(plan.lamps, new THREE.ShaderMaterial({uniforms: {...shared, ...own}, vertexShader: water.glsl + heartGLSL(water) + HEAD + LIGHTS, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}))
  solid.frustumCulled = lamps.frustumCulled = false; lamps.renderOrder = 19
  const group = new THREE.Group(), base = new THREE.Quaternion(); group.add(solid, lamps); group.visible = false; object.add(group)
  const up = new THREE.Vector3(), tip = new THREE.Vector3()
  let beatAge = 9, beat = 0
  // the cloud of small living things
  const COUNTS = [2400, 800, 700], N = Math.round(2400 * quality.amount)
  const geo = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(N * 4), more = new Float32Array(N * 4)
  for (let i = 0; i < N * 4; i++) { seeds[i] = random(); more[i] = random() }
  geo.index = plane.index; geo.setAttribute("position", plane.attributes.position)
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4)); geo.setAttribute("bSeed", new THREE.InstancedBufferAttribute(more, 4))
  const cloud = {uCentre: own.uCentre, uIn: own.uIn, uR: {value: 6}, uKind: {value: 0}, uHueA: {value: new THREE.Vector3()}, uHueB: {value: new THREE.Vector3()}, uBasis: {value: new THREE.Matrix3()}}
  const flyers = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: {...shared, ...cloud}, vertexShader: water.glsl + heartGLSL(water) + HEAD + CLOUD, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}))
  flyers.frustumCulled = false; flyers.renderOrder = 21; flyers.visible = false; object.add(flyers)
  const HUES = { // two related colours for a flock, in each medium
    night: [[.1, .9, .85], [.35, .5, 1]], white: [[.9, .16, .36], [.1, .4, .7]], gold: [[1, .5, .08], [1, .22, .3]], violet: [[.85, .15, 1], [.2, .55, 1]]}
  // One at a time. We aim it at where the middle of the picture, a little way behind the lead, will be
  // after a few seconds of travel. It flies or drifts on from there while we come to it and pass.
  let town = null, wait = 5, born = 0, next = Math.floor(random() * 3) // the lead needs a few seconds to settle on a heading
  const spare = new THREE.Vector3(), travel = new THREE.Vector3(), last = new THREE.Vector3(), spin = new THREE.Matrix4(), euler = new THREE.Euler()
  // A point d metres down the lens at screen position x, y (-1..1): where the director will look is unknown, so
  // the cloud keeps drifting back into the picture, slowly enough to show depth.
  const fwd = new THREE.Vector3(), rightV = new THREE.Vector3(), upV = new THREE.Vector3(), goal = new THREE.Vector3()
  function aim(out, camera, d, x, y) {
    camera.getWorldDirection(fwd); rightV.setFromMatrixColumn(camera.matrixWorld, 0); upV.setFromMatrixColumn(camera.matrixWorld, 1)
    const h = d * Math.tan(camera.fov * Math.PI / 360)
    return out.copy(camera.position).addScaledVector(fwd, d).addScaledVector(rightV, x * h * camera.aspect).addScaledVector(upV, y * h)
  }
  function send(camera, lead) {
    const kind = next, R = [7.5, 5.5, 5.5][kind]
    const flip = random() < .5 ? -1 : 1, where = lead.position.clone().project(camera).x
    const side = where > .08 ? -1 : where < -.08 ? 1 : flip, lift = .28 + .2 * random()
    const at = aim(new THREE.Vector3(), camera, 46, side * .65, lift)
    const tint = [0, 0, 0, 0, 0, 0], m = water.medium
    for (const [name, pair] of Object.entries(HUES)) { const k = m ? m[name] : name === "night" ? 1 : 0; pair.flat().forEach((c, i) => { tint[i] += c * k }) }
    cloud.uHueA.value.fromArray(tint, 0); cloud.uHueB.value.fromArray(tint, 3)
    cloud.uBasis.value.setFromMatrix4(spin.makeRotationFromEuler(euler.set(random() * 1.4 - .7, random() * 6.283, random() * 1.4 - .7)))
    next = (next + 1) % 3
    return {kind, R, at, side, lift, size: 2.6 + .8 * random(), hue: random(), spin: (random() - .5) * .1, tilt: random() - .5, turn: random() * 6.283}
  }
  function show(w) {
    flyers.visible = true; cloud.uKind.value = w.kind; cloud.uR.value = w.R
    geo.instanceCount = Math.min(N, Math.round(COUNTS[w.kind] * quality.amount))
    group.visible = w.kind === 2
    if (w.kind === 2) put()
    group.position.copy(w.at); group.scale.setScalar(w.size)
    own.uScale.value = w.size; own.uHue.value = w.hue; own.uSeed.value = w.hue * 97; own.uCentre.value.copy(w.at)
    base.setFromAxisAngle(tip.set(Math.cos(w.turn), 0, Math.sin(w.turn)), w.tilt * .9)
  }
  let here = 1
  return {
    object,
    step({t, dt, music, camera, lead}) {
      // where we are really going: the bell's own axis is often tilted away from it
      if (t > dt && dt > 0) travel.lerp(spare.subVectors(lead.position, last).divideScalar(dt), Math.min(1, dt * .15))
      last.copy(lead.position)
      beatAge += dt
      if (music.hitKick > .45 && beatAge > .25) { beatAge = 0; beat = Math.min(1, music.hitKick) }
      shared.uBeatAge.value = beatAge; shared.uBeat.value = beat
      if (town && t - born > 24) { town = null; wait = t + 7 + 9 * random(); group.visible = flyers.visible = false }
      water.towns = []
      const rest = (water.stage?.crowd ?? 1) < .2 // the ear rests after a release: nothing new arrives, and what is here withdraws
      here += ((rest ? 0 : 1) - here) * Math.min(1, dt * .8)
      const busy = rest || water.stage && (water.stage.focus === "wonder" || water.stage.focus === "meet") // one great thing at a time
      if (!town && !busy && t >= wait) { town = send(camera, lead); if (town) { show(town); born = t } }
      if (next === 2 && !coming) work(false)
      if (!town) return
      // Dust far off, a flock, a city or swimmers as it closes, then it slides out past the edge and fades.
      const age = t - born, come = Math.min(1, age / 16), go = Math.min(1, Math.max(0, (age - 16) / 8))
      aim(goal, camera, 46 - 29 * come * come * (3 - 2 * come), town.side * (.65 + 1.05 * go * go), town.lift + .5 * go * go)
      town.at.addScaledVector(goal.sub(town.at), 1 - Math.exp(-dt * 1.4))
      group.position.copy(town.at); own.uCentre.value.copy(town.at)
      water.towns = [{x: town.at.x, y: town.at.y, z: town.at.z, radius: town.R}]
      own.uIn.value = here * Math.min(1, age / 3) * Math.min(1, Math.max(0, (24 - age) / 3))
      group.quaternion.setFromAxisAngle(up.set(0, 1, 0), town.turn + t * town.spin).premultiply(base)
    },
    dispose() { letGo(plan); letGo(coming); solid.material.dispose(); lamps.material.dispose(); geo.dispose(); flyers.material.dispose() },
  }
}
