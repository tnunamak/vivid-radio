// The trick of scale. Now and then a far cloud of dust turns out, as we come to it, to be a flock folding on
// itself, a column of tiny swimmers, or an inhabited world with its lantern flyers; or it gathers on the wonder we look at (motes-meet.js). Every one of them is one
// mote at every distance: nothing is swapped, so there is no moment of switching. One at a time.
import {HEAD, FRAG, heartGLSL} from "./motes-dust.js"
import {BODIES, FORMATION, FORMS, MEETINGS, familyOf, stand} from "./motes-meet.js"

const FAR = 64 // past this a cloud is gone, so one can come and go without being seen to

// One world in unit size: solid pieces, and the lights that sit on them. In small pieces of work: one house or a few between two pauses.
// part(k) gives the chance of its k-th part. The home town's parts keep their own, so that a town with more towers still has every one it had; grown = how large it is by now.
function* build(THREE, type, part, grown = 1) {
  let random = part(0); const many = n => Math.max(3, Math.round(n * grown))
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
    for (let i = 0; i < many(240); i++) {
      const d = anyDir(), w = .016 + random() * .02, h = .025 + random() ** 2 * .06
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), at = y => d.clone().multiplyScalar(.415 + y)
      const place = (g, y) => { g.applyQuaternion(q); const c = at(y); add(g.translate(c.x, c.y, c.z), random()) }
      place(new THREE.BoxGeometry(w * 2, h, w * 1.6), h / 2); place(new THREE.ConeGeometry(w * 1.5, w * 1.6, 4), h + w * .7)
      if (i % 8 === 7) yield
      if (random() < .55) light(at(h * .5).add(V(w, 0, 0).applyQuaternion(q).multiplyScalar(1.1)), .6 + .4 * random())
    }
    random = part(1); for (let i = 0; i < many(55); i++) { const d = anyDir(); tower(d.clone().multiplyScalar(.4), d, .04 + random() ** 4 * .3, .024 + random() * .035); yield }
    for (let j = 0; j < 4; j++) { const q = turned(); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283; light(V(Math.cos(a) * .428, Math.sin(a) * .428, 0).applyQuaternion(q), .6, 0) } }
    const q = turned(); for (let i = 0; i < 90; i++) { const a = random() * 6.283, r = .9 + random() * .12; light(V(Math.cos(a) * r, Math.sin(a) * r, (random() - .5) * .03).applyQuaternion(q), .5, 0) }
  } else if (type === 1) {     // nested ring streets round a lamp
    ball(.13, 1); for (let i = 0; i < 24; i++) light(anyDir().multiplyScalar(.15), 1.3, 0)
    const q = turned(), tilt = () => q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (random() - .5) * .9))
    yield* hoop(.92, .035, q, 44, 60); yield* hoop(.62, .028, tilt(), 24, 34); yield* hoop(.36, .018, tilt(), 9, 16)
  } else if (type === 2) {     // an island with a town above and its mirror hanging below
    for (const [r, y, h] of [[.72, 0, .1], [.5, -.1, .12], [.28, -.23, .15]]) add(new THREE.CylinderGeometry(r, r * .62, h, 13, 1).translate(0, y, 0), .2 + random() * .2)
    random = part(1); for (let i = 0; i < many(46); i++) { const a = random() * 6.283, r = Math.sqrt(random()) * .66; tower(V(Math.cos(a) * r, .04, Math.sin(a) * r), V(0, 1, 0), .06 + (1 - r) * random() * .7, .025 + random() * .035); yield }
    random = part(2); for (let i = 0; i < many(16); i++) { const a = random() * 6.283, r = Math.sqrt(random()) * .45; tower(V(Math.cos(a) * r, -.08 - (.5 - r) * .25, Math.sin(a) * r), V(0, -1, 0), .08 + random() * .45, .02 + random() * .03); yield }
    for (let i = 0; i < 40; i++) { const a = random() * 6.283; light(V(Math.cos(a) * (.5 + random() * .25), -.12 - random() * .5, Math.sin(a) * (.5 + random() * .25)), .8, 0) }
  } else if (type === 3) {     // spires every way at once from one knot
    ball(.2, .6)
    random = part(1); for (let i = 0; i < many(17); i++) { const d = anyDir(); tower(d.clone().multiplyScalar(.14), d, .25 + random() * .65, .035 + random() * .05)
      if (random() < .6) { const side = anyDir().cross(d).normalize(); tower(d.clone().multiplyScalar(.3 + random() * .2), side, .08 + random() * .2, .018 + random() * .02) } yield }
  } else {                     // a long stairway of houses winding on itself
    const turns = 2.2 + random(), lean = random() * .3
    const at = t => V(Math.cos(t * turns * 6.283) * (.62 - .4 * t), t * 1.7 - .85, Math.sin(t * turns * 6.283) * (.62 - .4 * t) + lean * t)
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => at(i / 39))), 160, .032, 6), .35)
    add(new THREE.CylinderGeometry(.015, .05, 1.9, 7), .5)
    random = part(1); for (let i = 0; i < many(58); i++) { const t = (i * 37 % 59 + random() * .5) / 59, p = at(t); tower(p, V(p.x * .25, random() < .75 ? 1 : -1, p.z * .25).normalize(), .06 + random() * random() * .3, .02 + random() * .034); yield }
    light(V(0, 1.05, 0), 3, 0)
  }
  const solid = new THREE.BufferGeometry()
  solid.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); solid.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  solid.setAttribute("aTone", new THREE.Float32BufferAttribute(tone, 1))
  random = part(3) // Shuffled, so that drawing fewer on a small card still covers the whole world.
  for (let i = lights.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [lights[i], lights[j]] = [lights[j], lights[i]] }
  return {solid, lights}
}

const LIGHTS = /* glsl */`
uniform float uScale,uHue,uSeed,uIn,uHosted;
void main(){
  vec3 centre=modelMatrix[3].xyz; float far=distance(centre,cameraPosition);
  vec4 k=fract(sin(vec4(dot(aSeed.xyz,vec3(127.1,311.7,74.7)),dot(aSeed.xyz,vec3(269.5,183.3,246.1)),dot(aSeed.xyz,vec3(113.5,271.9,124.6)),dot(aSeed.xyz,vec3(419.2,371.9,91.7)))+uSeed)*43758.5453);
  float near=uHosted<0.?1.-smoothstep(17.,42.,far):uHosted;                        // 0 dust, 1 a town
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
  float fade=uIn*(uHosted<0.?1.-smoothstep(52.,62.,far):1.);       // arrives softly, and is gone before it is retired
  vShape=bSeed.z>.5&&s>.6?4.:0.;
  vec3 reach=exp(uAbsorb*min(far,18.)*.7);
  vCol=seaFog(col*.18,p);
  vGlow=seaFade(col*bright*1.5,p)*reach;
  place(p,.0105*aSeed.w*uScale*mix(.85,1.,s),fade*mix(.7,1.,s),1.,0.);
}
`

// The small living things. Far off they hang as loose dust; near, each takes its place and becomes itself.
const CLOUD = /* glsl */`
uniform vec3 uCentre,uHueA,uHueB; uniform float uR,uBody,uIn,uHosted,uGrow; uniform mat3 uBasis; // uHosted: below 0 it comes out of the dust as we near it; else how far it has gathered on its host
${FORMATION}
void main(){
  float far=distance(uCentre,cameraPosition);
  float near=uHosted<0.?1.-smoothstep(19.,44.,far):uHosted, s=smoothstep(aSeed.w*.45,aSeed.w*.45+.55,near);
  vec3 loose=(bSeed.xyz-.5)*2.7+.12*vec3(sin(uTime*.23+aSeed.x*31.),sin(uTime*.19+aSeed.y*27.),sin(uTime*.21+aSeed.z*37.));
  vec3 f=formation(aSeed,bSeed,uTime), p=uCentre+uBasis*mix(loose,f,s)*uR;
  ringPush(p);
  vec3 ahead=uBasis*(formation(aSeed,bSeed,uTime+.12)-f)*uR;
  vec4 c0=projectionMatrix*viewMatrix*vec4(p,1.), c1=projectionMatrix*viewMatrix*vec4(p+ahead,1.);
  vec2 dir=(c1.xy/c1.w-c0.xy/c0.w)*uView;
  float turn=atan(dir.y,dir.x)+(1.-s)*bSeed.w*6.283;
  bool swimmer=uBody>6.5, plain=uBody<5.9;
  float radius=(uBody>1.5&&uBody<4.5?.085:swimmer?.21:.135)*uGrow*(.65+.7*bSeed.z*bSeed.z);
  float px=radius*uView.y*.5*projectionMatrix[1][1]/max(c0.w,1.);
  float beat=swimmer?.8+.22*sin(uTime*(2.+bSeed.w)+aSeed.z*6.283):.3+.7*abs(sin(uTime*(3.5+2.*bSeed.w)+aSeed.z*6.283));
  vForm=mix(.8,beat,smoothstep(2.5,5.,px));              // no wingbeat on a speck: it would twinkle
  vShape=plain?floor(uBody):swimmer?7.:6.; if(vShape==5.) vForm=fract(uBody)*4.;
  vec3 col=aSeed.z>.95?vec3(1.,.72,.25):mix(uHueA,uHueB,smoothstep(-.55,.65,f.y+.45*f.x+.25*(bSeed.w-.5)));  // the colour follows the form: scattered colours are confetti
  float wake=wakeAt(uCentre);
  vec3 reach=exp(uAbsorb*min(far,20.)*.7);
  vCol=seaFog(col*moteLight(p,beam(p))*.5,p);
  vGlow=(uHosted<0.?1.:2.2)*seaFade(col*(.75+.9*wake)*mix(.6,1.15,s),p)*reach; // the drums move the form, not its light
  if(vShape==4.) turn=0.;
  place(p,radius*mix(.55,1.,s),uIn*(uHosted<0.?1.-smoothstep(52.,62.,far):1.)*mix(.75,1.,s),uBody<1.5?.35+.65*abs(sin(uTime*(.5+.5*bSeed.w)+aSeed.z*30.)):1.,turn);
}
`

export function createTowns({THREE, water, quality, random, expect, reduced}, shared, plane) {
  const object = new THREE.Group()
  // A town is worked out while the one before it is still far from its turn, one small piece for each step, and no two are the same.
  // Ten of them used to stand ready before the first picture, and only those ten ever came.
  const TYPES = 5, order = Math.floor(random() * TYPES), salt = Math.floor(random() * 2 ** 32); let built = 0, job = null
  const stream = (n, song = salt) => { let s = Math.imul(song ^ n, 0x9E3779B1); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const lampsOf = lights => {
    const count = Math.round(lights.length * Math.min(1, .45 + quality.amount * .55)), geo = new THREE.InstancedBufferGeometry(), a = new Float32Array(count * 4), b = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) { a.set(lights[i].slice(0, 4), i * 4); b.set(lights[i].slice(4), i * 4) }
    geo.index = plane.index; geo.setAttribute("position", plane.attributes.position)
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute("bSeed", new THREE.InstancedBufferAttribute(b, 4))
    geo.instanceCount = count; return geo
  }
  const bare = new THREE.BufferGeometry(); for (const [name, n] of [["position", 3], ["normal", 3], ["aTone", 1]]) bare.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n)) // stands in until the first is needed, so that its shader can be built
  let plan = {solid: bare, lamps: lampsOf([[0, 0, 0, 0, 0, 0, 0, 0]])}, coming = null
  const almanac = water.almanac, HOME = [0, 2, 3, 4], born0 = almanac?.born ?? 0, own_ = k => stream(Math.imul(born0 + 7, 48271) + k, 0) // the home town has the seed of the day on which its listener first came, and nothing of the song
  const work = all => { // the coming town: a piece of it, or all that is left
    if (coming) return
    if (!job && (due || next?.town === "home")) job = build(THREE, HOME[born0 % HOME.length], own_, Math.min(1.7, .3 + .11 * (almanac?.days ?? 1)))
    if (!job) { const one = stream(built); job = build(THREE, (order + built++ * 2) % TYPES, () => one) }
     let r; do r = job.next(); while (all && !r.done)
    if (r.done) { job = null; coming = {solid: r.value.solid, lamps: lampsOf(r.value.lights)} }
  }
  const letGo = p => { if (!p) return; p.solid.dispose(); p.lamps.index = null; p.lamps.deleteAttribute("position"); p.lamps.dispose() } // the plane belongs to all the dust
  const put = () => { work(true); const old = plan; plan = coming; coming = null; solid.geometry = plan.solid; lamps.geometry = plan.lamps; letGo(old) }
  const solidMat = own => new THREE.ShaderMaterial({uniforms: {...water.uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: water.glsl + `attribute float aTone; uniform float uScale; varying vec3 p,n,local; varying float tone;
void main(){local=position; tone=aTone; vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: water.glsl + `varying vec3 p,n,local; varying float tone; uniform float uSeed,uIn,uHosted; uniform vec3 uCentre;
float h(vec3 q){return fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);}
float grain(vec3 q){vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  float far=distance(uCentre,cameraPosition);
  // the walls condense out of the water, grain by grain
  if(grain(local*19.+uSeed)*.8+.1>(uHosted<0.?1.-smoothstep(17.,36.,far):uHosted)*uIn*1.02-.01 || distance(p,cameraPosition)<.7) discard;
  vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.) N=-N;
  vec3 stone=tone<.4?vec3(.11,.10,.30):tone<.68?vec3(.34,.09,.20):tone<.86?vec3(.05,.22,.30):vec3(.62,.44,.26);
  stone*=.8+.35*grain(local*47.);
  float ao=.45+.55*smoothstep(.12,.75,length(local));
  vec3 c=seaLight(stone,N,V,p,0.,ao);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  c+=mix(vec3(.04,.14,.42),vec3(.10,.55,.62),wakeAt(p))*rim*.9;
  // the streets light their own walls
  c+=mix(vec3(.20,.06,.10),vec3(.62,.24,.05),grain(local*5.+uSeed))*smoothstep(.35,.8,grain(local*9.))*wakeAt(uCentre)*.5;
  gl_FragColor=vec4(seaFog(c,p),1.);
}`})
  const own = {uScale: {value: 1}, uHue: {value: 0}, uSeed: {value: 0}, uCentre: {value: new THREE.Vector3()}, uIn: {value: 0}, uHosted: {value: -1}}
  shared.uBeatAge = {value: 9}; shared.uBeat = {value: 0}
  const solid = new THREE.Mesh(plan.solid, solidMat(own))
  const lamps = new THREE.Mesh(plan.lamps, new THREE.ShaderMaterial({uniforms: {...shared, ...own}, vertexShader: water.glsl + heartGLSL(water) + HEAD + LIGHTS, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}))
  solid.frustumCulled = lamps.frustumCulled = false; lamps.renderOrder = 19
  const group = new THREE.Group(), base = new THREE.Quaternion(); group.add(solid, lamps); group.visible = false; object.add(group)
  const up = new THREE.Vector3(), tip = new THREE.Vector3()
  let beatAge = 9, beat = 0, snare = 0, folded = 0, leant = 0, lastSnare = 0, lastKick = false
  const level01 = x => Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
  // the cloud of small living things
  const MOTES = 2400, FULL = Math.max(.7, quality.amount), N = Math.round(MOTES * FULL)
  const geo = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(N * 4), more = new Float32Array(N * 4)
  for (let i = 0; i < N * 4; i++) { seeds[i] = random(); more[i] = random() }
  geo.index = plane.index; geo.setAttribute("position", plane.attributes.position)
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4)); geo.setAttribute("bSeed", new THREE.InstancedBufferAttribute(more, 4))
  const cloud = {uCentre: own.uCentre, uIn: own.uIn, uR: {value: 6}, uKind: {value: 0}, uNext: {value: 0}, uTurned: {value: 0}, uBody: {value: 6}, uHosted: own.uHosted, uGrow: {value: 1}, uDrum: {value: new THREE.Vector2(0, 9)}, uSnare: {value: new THREE.Vector2(1, 0)}, uSing: {value: 0}, uHueA: {value: new THREE.Vector3()}, uHueB: {value: new THREE.Vector3()}, uBasis: {value: new THREE.Matrix3()}}
  const flyers = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: {...shared, ...cloud}, vertexShader: water.glsl + heartGLSL(water) + HEAD + CLOUD, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}))
  flyers.frustumCulled = false; flyers.renderOrder = 21; flyers.visible = false; object.add(flyers)
  const HUES = { // two related colours for a flock, in each medium
    night: [[.1, .9, .85], [.35, .5, 1]], white: [[.9, .16, .36], [.1, .4, .7]], gold: [[1, .5, .08], [1, .22, .3]], violet: [[.85, .15, 1], [.2, .55, 1]]}
  // One at a time. We aim it at where the middle of the picture, a little way behind the lead, will be
  // after a few seconds of travel. It flies or drifts on from there while we come to it and pass.
  const free = MEETINGS.filter(m => !m.host), guests = MEETINGS.filter(m => m.host), fair = random() // without an almanac they simply go round
  let due = null, town = null, wait = 5, born = 0, turn = 0, next = null, tried = null, since = 0, sing = 0, loud = .5, drum = 0 // the lead needs a few seconds to settle on a heading
  const suits = m => !m.mood || (m.mood === "loud" ? loud > .5 : loud < .72)
  const choose = (rows, salt) => { turn++; if (almanac) return almanac.pick(rows, salt + turn, suits); const may = rows.filter(m => !m.rare && suits(m)); return may.length ? may[Math.floor(fair * 97 + turn * 5) % may.length] : null }
  const among = list => list?.length ? list[Math.floor(random() * list.length)] : null
  const placed = {at: new THREE.Vector3(), axes: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]}, back = new THREE.Vector3()
  const spare = new THREE.Vector3(), travel = new THREE.Vector3(), last = new THREE.Vector3(), spin = new THREE.Matrix4(), euler = new THREE.Euler()
  // A point d metres down the lens at screen position x, y (-1..1): where the director will look is unknown, so
  // the cloud keeps drifting back into the picture, slowly enough to show depth.
  const fwd = new THREE.Vector3(), rightV = new THREE.Vector3(), upV = new THREE.Vector3(), goal = new THREE.Vector3()
  function aim(out, camera, d, x, y) {
    camera.getWorldDirection(fwd); rightV.setFromMatrixColumn(camera.matrixWorld, 0); upV.setFromMatrixColumn(camera.matrixWorld, 1)
    const h = d * Math.tan(camera.fov * Math.PI / 360)
    return out.copy(camera.position).addScaledVector(fwd, d).addScaledVector(rightV, x * h * camera.aspect).addScaledVector(upV, y * h)
  }
  function send(camera, lead, chosen = null) {
    const row = chosen ?? next ?? choose(free, "free"), R = row.size
    const flip = random() < .5 ? -1 : 1, where = lead.position.clone().project(camera).x
    const side = where > .08 ? -1 : where < -.08 ? 1 : flip, lift = (random() < .62 ? 1 : -1) * (.28 + .2 * random()) // over the lead or under it
    const at = aim(new THREE.Vector3(), camera, 46, side * .65, lift)
    const tint = [0, 0, 0, 0, 0, 0], m = water.medium
    for (const [name, pair] of Object.entries(HUES)) { const k = m ? m[name] : name === "night" ? 1 : 0; pair.flat().forEach((c, i) => { tint[i] += c * k }) }
    if (random() < .5) for (let i = 0; i < 3; i++) [tint[i], tint[i + 3]] = [tint[i + 3], tint[i]]
    cloud.uHueA.value.fromArray(tint, 0); cloud.uHueB.value.fromArray(tint, 3)
    cloud.uBasis.value.setFromMatrix4(spin.makeRotationFromEuler(euler.set(random() * .9 - .45, random() * 6.283, random() * .9 - .45)))
    if (!chosen) next = null
    return {row, body: among(row.bodies), turns: random() < .6 ? among(row.turns) : null, R, at, side, lift, size: 2.6 + .8 * random(), hue: random(), spin: (random() - .5) * .1, tilt: random() - .5, turn: random() * 6.283}
  }
  function show(w) {
    flyers.visible = true; cloud.uKind.value = cloud.uNext.value = FORMS[w.row.form] ?? 0; cloud.uR.value = w.R; cloud.uBody.value = BODIES[w.body] ?? 6; cloud.uTurned.value = 0; cloud.uHosted.value = -1; cloud.uGrow.value = 1
    if (w.turns) cloud.uNext.value = FORMS[w.turns]
    geo.instanceCount = Math.min(N, Math.round(MOTES * w.row.share * FULL)); group.visible = !!w.row.town; if (w.row.town) put(); note(w)
    group.position.copy(w.at); group.scale.setScalar(w.size)
    own.uScale.value = w.size; own.uHue.value = w.hue; own.uSeed.value = w.hue * 97; own.uCentre.value.copy(w.at)
    base.setFromAxisAngle(tip.set(Math.cos(w.turn), 0, Math.sin(w.turn)), w.tilt * .9)
  }
  expect?.(group, () => next?.town || due?.row.town ? 8 : Infinity)
  let here = 1; object.userData.call = (name, host) => { town = null; const row = MEETINGS.find(m => m.name === name); if (host) { if (row.town) { due = {row}; job = null; letGo(coming); coming = null; work(true); due = null } guest = [row, host] } else { if (row.town && next?.town !== row.town) { job = null; letGo(coming); coming = null } next = row; wait = 0 } } // for contact sheets
  let guest = null
  // A town waits a little drawn in and is let go by the drum that reaches it, houses and lamps together.
  const word = {}, swell = lead => 1 + .11 * (water.pulse?.at?.(water.pulse.late(group.position.distanceTo(lead.position)), word).bow ?? 0)
  const note = w => { almanac?.note(w.row.name); w.word = `${w.row.name}, ${w.body}s` + (w.host ? " on " + w.host.family : "") }
  // It gathers on the wonder we look at. Its middle and its axes follow that wonder.
  function join(camera, host, row) {
    const w = send(camera, {position: spare.set(host.x, host.y, host.z)}, row); w.host = host; w.turns = null; w.R = 1; w.at.set(host.x, host.y, host.z); show(w); cloud.uHosted.value = 0; return w
  }
  function follow(w, camera, lead) {
    rightV.setFromMatrixColumn(camera.matrixWorld, 0); rightV.y = 0; rightV.normalize(); back.crossVectors(up.set(0, 1, 0), rightV).negate() // away from us, level
    if (!w.side0) w.side0 = rightV.clone(); if (!w.back0) w.back0 = back.clone()                       // it keeps the bearings it began with: it stands there, it does not turn with our head
    if (w.host.family === "giant" && water.figure?.marks) { const m = water.figure.marks(), hand = w.row.town, at = m[hand ? 1 : 0]; w.host.x = at.at.x - at.to.x * (hand ? 0 : 8); w.host.y = at.at.y - at.to.y * (hand ? 0 : 8); w.host.z = at.at.z - at.to.z * (hand ? 0 : 8); w.host.radius = 14; const M = water.figure.middle; w.host.up = (w.host.up ?? new THREE.Vector3()).subVectors(m[0].at, M).normalize(); w.host.face = m[0].to } // on its head, and out of its hand: all of it is 200 m tall
    stand(w.row, w.host, w.side0, w.back0, placed); w.at.copy(placed.at)
    if (w.row.town) { group.position.copy(w.at); group.scale.setScalar(own.uScale.value = w.host.radius * w.row.size * .8 * swell(lead)); group.quaternion.copy(base) }
    const [X, Y, Z] = placed.axes; cloud.uBasis.value.set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z)
    cloud.uGrow.value = Math.min(5, Math.max(1.3, camera.position.distanceTo(w.at) / 17))                // far away each of them must be larger to be a body at all
  }
  return {
    object,
    step({t, dt, music, camera, lead}) {
      // where we are really going: the bell's own axis is often tilted away from it
      if (t > dt && dt > 0) travel.lerp(spare.subVectors(lead.position, last).divideScalar(dt), Math.min(1, dt * .15))
      last.copy(lead.position)
      beatAge += dt; const k = level01(music.hitKick), s = level01(music.hitSnare), sounding = !!music.beat && k > 0, kick = sounding && !lastKick, tap = s > .35 && s > lastSnare + .1; lastKick = sounding; lastSnare = s
      if (!reduced && kick) { beatAge = 0; beat = k } else if (reduced) { beatAge = 9; beat = 0 }
      shared.uBeatAge.value = beatAge; shared.uBeat.value = beat
      if (town && t - born > (town.host ? 26 : 24)) { town = null; wait = t + 7 + 9 * random(); group.visible = flyers.visible = false }
      water.towns = []; water.meetings = []
      const gain = .25 + .75 * level01(music.level); drum = reduced ? 0 : Math.max(drum * Math.exp(-dt * 6), kick ? k * gain : 0); snare = reduced ? 0 : Math.max(snare * Math.exp(-dt * 6), tap ? s * gain : 0); if (drum < .01) drum = 0; if (snare < .01) snare = 0; folded += (drum - folded) * Math.min(1, dt * 28); leant += (snare - leant) * Math.min(1, dt * 28); sing += ((level01(music.harmonic) * .5 + level01(music.airy) * .5) - sing) * Math.min(1, dt * 1.5); loud += ((Number.isFinite(music.level) ? level01(music.level) : .5) - loud) * Math.min(1, dt * .1)
      cloud.uDrum.value.set(folded, beatAge); cloud.uSing.value = sing; cloud.uSnare.value.set(Math.cos(.15 * leant), Math.sin(.15 * leant)) // a few pictures to get there, so that it is a movement and no jump
      const rest = (water.stage?.crowd ?? 1) < .2 || !!water.match?.on || water.night?.goal?.left < 60 // the ear rests after a release, and the last minute of the way to a place is that place's: nothing new arrives, and what is here withdraws
      here += ((rest ? 0 : 1) - here) * Math.min(1, dt * .8)
      const busy = rest || water.stage && (water.stage.focus === "wonder" || water.stage.focus === "meet") // one great thing at a time
      // While we look at a wonder nothing passes by. But something may come and join it: once a visit, after a moment in which it was alone.
      const stage = water.stage, family = rest || busy && stage.focus === "meet" ? null : familyOf(stage)
      if (stage && stage.id !== tried?.id) { tried = {id: stage.id, done: false}; since = t }
      if (family && !tried.done && t - since > 2.5 && stage.crowd > .2) {
        if (town && !town.host && family !== "world") town.leave ??= t                                                         // what was passing goes, the wonder has the picture
        if (!town) { tried.done = true; if ((almanac ? almanac.chance("join", t) : random()) < (family === "world" ? .3 : .45)) { const row = choose(guests.filter(m => m.host.includes(family)), "host"); if (row?.town) { due = {row, id: stage.id}; job = null; letGo(coming); coming = null } else if (row) { town = join(camera, {x: stage.x, y: stage.y, z: stage.z, radius: stage.radius, id: stage.id, family}, row); born = t } } }
      }
      if (due) { // its town is built first, in small pieces
        if (stage?.id !== due.id) { due = null; job = null; letGo(coming); coming = null } else if (!coming) work(false)
        else { town = join(camera, {x: stage.x, y: stage.y, z: stage.z, radius: stage.radius, id: stage.id, family}, due.row); born = t; due = null }
      }
      if (guest) { town = join(camera, guest[1], guest[0]); born = t; tried = {id: stage?.id, done: true}; guest = null }
      if (!town && !busy && !family && t >= wait) { town = send(camera, lead); if (town) { show(town); born = t; town.cue = (water.cues ?? []).filter(c => Number.isFinite(c.t) && Number.isFinite(c.size) && c.t - t >= 8 && c.t - t <= 20).reduce((best,c) => !best || c.size > best.size ? c : best, null) } }
      next ??= choose(free, "free")                                                                        // known early, so that a town can be built in small pieces
      if (!due && next?.town && !coming) work(false)
      if (!town) return
      // Dust far off, a flock, a city or swimmers as it closes, then it slides out past the edge and fades.
      if (town.leave !== undefined && t - town.leave > 3) { town = null; wait = t + 4; group.visible = flyers.visible = false; return }
      const parting = town.leave === undefined ? 1 : 1 - (t - town.leave) / 3; water.meetings = town.host ? [{word: town.word}] : []
      if (town.host) { // it gathers, stands for a while and scatters; when we turn to something else it goes sooner
        const age = t - born; if (!town.host.held && stage?.id !== town.host.id) town.leave ??= t
        follow(town, camera, lead); own.uCentre.value.copy(town.at); cloud.uHosted.value = Math.min(1, age / 6) * Math.min(1, Math.max(0, (26 - age) / 4))
        own.uIn.value = here * parting * Math.min(1, age / 2.5) * Math.min(1, Math.max(0, (26 - age) / 3)); water.towns = [{x: town.at.x, y: town.at.y, z: town.at.z, radius: town.host.radius, what: town.word}]; return
      }
      const turned = town.cue ? (water.cues ?? []).includes(town.cue) && town.cue.t <= t && t - town.cue.t < 1 && level01(music.level) > .03 : // in a pause the cue waits for the music
        t - born > 8 && (level01(music.release) > .5 || level01(music.hitKick) > .8 && t - born > 11)
      if (!reduced && town.turns && (cloud.uTurned.value > 0 || turned)) cloud.uTurned.value = Math.min(1, cloud.uTurned.value + dt / 2.6) // the song lets go, and it becomes something else
      const age = t - born, come = Math.min(1, age / 16), go = Math.min(1, Math.max(0, (age - 16) / 8))
      aim(goal, camera, 46 - 29 * come * come * (3 - 2 * come), town.side * (.65 + 1.05 * go * go), town.lift + (town.lift > 0 ? .5 : -.4) * go * go)
      town.at.addScaledVector(goal.sub(town.at), 1 - Math.exp(-dt * 1.4))
      group.position.copy(town.at); own.uCentre.value.copy(town.at); group.scale.setScalar(own.uScale.value = town.size * swell(lead))
      water.towns = [{x: town.at.x, y: town.at.y, z: town.at.z, radius: town.R, what: town.word + (cloud.uTurned.value > .5 ? " as " + town.turns : "")}]
      own.uIn.value = here * parting * Math.min(1, age / 3) * Math.min(1, Math.max(0, (24 - age) / 3))
      group.quaternion.setFromAxisAngle(up.set(0, 1, 0), town.turn + t * town.spin).premultiply(base)
    },
    dispose() { letGo(plan); letGo(coming); solid.material.dispose(); lamps.material.dispose(); geo.dispose(); flyers.material.dispose() },
  }
}
