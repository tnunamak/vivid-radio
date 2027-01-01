// A great comet over a mirror: a salt plain under a hand's breadth of still
// water, one tiny hut on thin legs far off for scale, and a small not-quite-
// round star in the upper third that unfolds, on the release, into a broad
// curved gold fan and a straight blue tail. Everything stands a second time
// in the water, so she hangs between two skies. Two colours: gold and blue.
//
// The sky is one GLSL function. The dome evaluates it along the view ray;
// the water plane evaluates the same function along the reflected ray, with
// every edge widened and every fine band softened, so the reflection is a
// true mirror image and calm behind the jellyfish. There is no heavy pass:
// two large smooth surfaces, one small hut, twelve draws in all.
export const about = {name: "comet", says: "a great comet unfolds over a mirror of still water, gold and blue, twice"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const SKY = `
uniform float uPhase,uUnfold,uShort,uGather,uAfter,uRest,uStar,uLow,uKick,uKnot,uGoldHorizon,uSeed,uDetail;
uniform vec3 uHead; uniform vec2 uGoldDir,uBlueDir;
uniform vec2 uMeteorA,uMeteorB; uniform float uMeteorP,uMeteorAmp;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
vec3 sky(vec3 d){
 d=normalize(d);
 float soft=float(MIRROR);
 float h=d.y;
 // Deep blue night, a faint green-blue line on the horizon, gold there at rest.
 vec3 col=mix(vec3(.016,.038,.070),vec3(.004,.010,.028),smoothstep(-.02,.55,h));
 col+=vec3(.018,.058,.076)*exp(-abs(h)*7.5);
 col+=vec3(.020,.150,.115)*exp(-abs(h-.004)*95.)*(.65+.55*uLow);
 vec2 flatD=normalize(vec2(d.x,d.z)+vec2(1e-5,0.));
 vec2 flatH=normalize(vec2(uHead.x,uHead.z)+vec2(1e-5,0.));
 float toward=pow(max(dot(flatD,flatH),0.),3.);
 col+=vec3(.55,.30,.10)*exp(-abs(h)*26.)*toward*uGoldHorizon*.55;
 col+=vec3(.10,.16,.24)*exp(-abs(h)*16.)*uAfter*.30;
 // Tangent coordinates around the comet's head: x right, y up, in radians.
 vec3 right=normalize(cross(vec3(0.,1.,0.),uHead));
 vec3 up=cross(uHead,right);
 vec2 p=vec2(dot(d,right),dot(d,up));
 float facing=dot(d,uHead);
 // Sparse fixed stars; while the song draws its breath they fade round her.
 if(h>.012){
  float az=atan(d.x,-d.z),el=asin(clamp(h,-1.,1.));
  float nearComet=exp(-dot(p,p)*5.5);
  float dim=(1.-.88*uGather*nearComet)*(1.-.38*uGather)*(1.-.45*uUnfold*nearComet);
  for(int layer=0;layer<2;layer++){
   float scale=layer==0?92.:51.;
   vec2 g=vec2(az,el)*scale+float(layer)*17.31;
   vec2 id=floor(g),f=fract(g);
   vec2 k=vec2(hash(id),hash(id+11.17));
   float dist=length(f-mix(vec2(.22),vec2(.78),k));
   float radius=mix(.045,.17,soft)*(layer==0?1.:1.5);
   float star=(1.-smoothstep(0.,radius,dist))*step(layer==0?.978:.991,k.x);
   float twinkle=.86+.14*sin(uPhase*2.1+k.y*43.);
   col+=vec3(.55,.68,.88)*star*(.10+.34*k.y)*uStar*dim*twinkle*(layer==0?1.:.55)*(1.-.45*soft);
  }
  // One shooting star at a time, slow and never bright.
  if(uMeteorP>=0.){
   vec2 pa=vec2(az,el)-uMeteorA,ba=uMeteorB-uMeteorA;
   float along=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);
   float dist=length(pa-ba*along);
   float trail=pow(clamp(1.-(uMeteorP-along)/.42,0.,1.),1.6)*step(along,uMeteorP);
   float line=exp(-pow(dist/mix(.0055,.016,soft),2.));
   col+=vec3(.60,.74,1.)*line*trail*sin(3.14159*clamp(uMeteorP,0.,1.))*.38*uMeteorAmp*(1.-.5*soft);
  }
 }
 if(facing>.30){
  // The gold dust fan: broad, curved, fine bands across it. In the verse it
  // is only a short tail; on the release it unfolds over the upper half.
  float lenG=mix(.09,.88,uUnfold)*(1.-.12*uGather)*mix(1.,1.22,uRest);
  float ampG=(.10+.90*uUnfold)*(.25+.75*max(uShort,uUnfold));
  float s=dot(p,uGoldDir),q=dot(p,vec2(-uGoldDir.y,uGoldDir.x));
  float bend=mix(.10,.46,uUnfold);
  float w=q-bend*s*s*.55;
  float breathe=1.+.10*sin(uPhase*.85)*(.35+.65*uAfter);
  float width=(.010+.34*max(s,0.))*mix(.32,1.,uUnfold)*breathe+soft*.055;
  float coreG=exp(-pow(w/max(width,1e-4),2.)*2.2);
  float haloG=exp(-pow(w/max(width*2.3,1e-4),2.));
  float alongG=exp(-max(s,0.)/max(lenG,1e-3)*1.55)*smoothstep(-.015,.035,s);
  alongG*=1.-smoothstep(lenG*.78,lenG*1.30,s);
  float bands=.76+.24*sin(s*74.-uPhase*1.35+w*6.);
  bands*=.93+.07*sin(s*175.-uPhase*2.1);
  float bandMix=smoothstep(.05,.30,s)*(1.-.72*soft)*uUnfold;
  float n1=vnoise(vec2(s*4.5-uPhase*.045,w*4.5));
  float n2=vnoise(vec2(s*11.+3.7,w*11.-uPhase*.03));
  float grain=mix(1.,.70+.40*n1+.20*n2,mix(.45,1.,uDetail)*(1.-.55*soft));
  float densG=(coreG*.78+haloG*.34)*alongG*mix(1.,bands,bandMix)*grain;
  vec3 goldCol=mix(vec3(1.,.78,.48),vec3(.94,.48,.16),clamp(s/max(lenG,1e-3),0.,1.));
  col+=goldCol*densG*ampG*.62;
  // The straight blue tail, thin, with slow knots travelling along it.
  float lenB=mix(.05,.80,uUnfold)*(1.-.10*uGather)*mix(1.,1.10,uRest);
  float sB=dot(p,uBlueDir),wB=dot(p,vec2(-uBlueDir.y,uBlueDir.x));
  float widthB=.006+.017*max(sB,0.)+soft*.020;
  float densB=exp(-pow(wB/max(widthB,1e-4),2.))*exp(-max(sB,0.)/max(lenB,1e-3)*1.25);
  densB*=smoothstep(-.010,.025,sB)*(1.-smoothstep(lenB*.80,lenB*1.25,sB));
  float knots=0.;
  for(int i=0;i<4;i++){
   float kp=fract(uKnot+float(i)*.25);
   knots+=exp(-pow((sB-kp*lenB)/.035,2.))*sin(3.14159*kp);
  }
  densB*=.55+.80*knots*(1.-.60*soft);
  col+=vec3(.22,.46,1.)*densB*(.06+.94*uUnfold)*.55;
  // The head: a small intense drop, not quite round, inside a soft veil.
  float ca=cos(-.55),sa=sin(-.55);
  vec2 e=mat2(ca,-sa,sa,ca)*vec2(p.x*.82,p.y*1.25);
  float r2=dot(e,e),r=sqrt(r2);
  float headScale=mix(.72,1.,uUnfold)*(1.+soft*2.4);
  float core=exp(-r2/(.00022*headScale));
  float veil=exp(-r*26./(1.+soft*1.6));
  float coma=exp(-r2/(.0045*(1.+soft*2.)));
  float bright=mix(1.5,3.2,uUnfold)*(1.+.35*uGather+.18*uKick)*(1.-.35*soft);
  col+=vec3(1.,.82,.55)*core*bright;
  col+=vec3(.85,.72,.50)*veil*.36*(.40+.60*uUnfold+.30*uShort);
  col+=vec3(.45,.62,.95)*coma*.20*uUnfold;
 }
 return col;
}`
const WATER = `
varying vec3 vW;
uniform float uWave,uWaveAmp,uLamp;
uniform vec2 uHut;
void main(){
 vec3 view=normalize(vW-cameraPosition);
 vec3 refl=reflect(view,vec3(0.,1.,0.));
 // One low wave runs over the mirror and bends the picture once.
 float band=exp(-pow((vW.z-uWave)/7.,2.));
 refl.y+=band*uWaveAmp*.040*sin((vW.z-uWave)*.35);
 refl.x+=band*uWaveAmp*.014*sin(vW.x*.08+uPhase);
 float dist=length(vW.xz-cameraPosition.xz);
 float micro=(.0012+.0045*uKick)*exp(-dist*.03);
 refl.xz+=vec2(sin(vW.x*1.7+uPhase*1.3),cos(vW.z*1.3-uPhase))*micro;
 refl.y=max(refl.y,.002);
 vec3 col=sky(normalize(refl))*vec3(.90,.96,1.04)*.86;
 // The salt plain shows through the hand's breadth of water near the eye.
 float crack=1.-smoothstep(0.,.09,abs(vnoise(vW.xz*.22)-.5));
 vec3 salt=vec3(.030,.045,.065)*(.65+.65*crack);
 float mu=clamp(-view.y,0.,1.);
 float keep=mix(.60,1.,pow(1.-mu,1.5));
 col=mix(salt,col,keep);
 // The hut's lit window draws one warm streak toward the eye; its dark
 // body smudges the mirror beneath it.
 vec2 toCam=normalize(cameraPosition.xz-uHut+vec2(1e-5,0.));
 vec2 rel=vW.xz-uHut;
 float along=dot(rel,toCam);
 float lat=abs(rel.x*toCam.y-rel.y*toCam.x);
 float streak=exp(-pow(lat/(.35+max(along,0.)*.030),2.))*exp(-max(along,0.)*.045)*step(0.,along);
 col+=vec3(1.,.55,.20)*streak*.10*uLamp*(.82+.18*sin(uPhase*3.+vW.z*2.));
 float smudge=exp(-pow(lat/1.3,2.))*exp(-max(along,0.)*.08)*step(0.,along);
 col*=1.-.22*smudge;
 gl_FragColor=vec4(col,1.);
}`
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.4, Math.min(1, quality?.detail ?? .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56 - 8 * sat((width / Math.max(1, height) - .46) / 1.2),
    width / Math.max(1, height), .1, 3000)
  const rand = typeof random === "function" ? random : () => .5
  const hutX = 8.5 + rand() * 1.5, hutZ = -76 - rand() * 8
  const u = {
    uPhase: {value: 0}, uUnfold: {value: 0}, uShort: {value: 0}, uGather: {value: 0},
    uAfter: {value: 0}, uRest: {value: 0}, uStar: {value: .6}, uLow: {value: .2},
    uKick: {value: 0}, uKnot: {value: rand()}, uGoldHorizon: {value: 0},
    uSeed: {value: ((Number.isFinite(seed) ? seed : 17) % 997) * .037 + rand() * 10}, uDetail: {value: detail},
    uHead: {value: new THREE.Vector3(-.13, .27, -1).normalize()},
    uGoldDir: {value: new THREE.Vector2(.38, .93)}, uBlueDir: {value: new THREE.Vector2(-.15, .99)},
    uMeteorA: {value: new THREE.Vector2(0, .5)}, uMeteorB: {value: new THREE.Vector2(.3, .3)},
    uMeteorP: {value: -1}, uMeteorAmp: {value: 0},
    uWave: {value: -200}, uWaveAmp: {value: 0}, uLamp: {value: 1},
    uHut: {value: new THREE.Vector2(hutX, hutZ)}
  }
  const resources = []
  const keep = (...rs) => { resources.push(...rs); return rs[0] }
  // Sky dome and mirror water share the uniforms and the sky function.
  const domeGeo = keep(new THREE.SphereGeometry(1400, Math.round(28 + 20 * detail), Math.round(16 + 12 * detail)))
  const domeMat = keep(new THREE.ShaderMaterial({uniforms: u, defines: {MIRROR: 0}, side: THREE.BackSide,
    depthWrite: false, toneMapped: false,
    vertexShader: "varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: SKY + "\nvarying vec3 vDir;void main(){gl_FragColor=vec4(sky(vDir),1.);}"}))
  const dome = new THREE.Mesh(domeGeo, domeMat)
  dome.frustumCulled = false; dome.renderOrder = 0; scene.add(dome)
  const waterGeo = keep(new THREE.CircleGeometry(900, Math.round(36 + 28 * detail)))
  const waterMat = keep(new THREE.ShaderMaterial({uniforms: u, defines: {MIRROR: 1}, toneMapped: false,
    vertexShader: "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: SKY + WATER}))
  const water = new THREE.Mesh(waterGeo, waterMat)
  water.rotation.x = -Math.PI / 2; water.frustumCulled = false; water.renderOrder = 1; scene.add(water)
  // One tiny hut on thin legs, far off on the water: the size of everything.
  const hut = new THREE.Group(); hut.position.set(hutX, 0, hutZ); scene.add(hut)
  const dark = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.008, .014, .028), toneMapped: false}))
  const addPart = (geo, x, y, z, mat = dark) => {
    keep(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hut.add(m); return m
  }
  addPart(new THREE.BoxGeometry(2.4, 1.5, 1.8), 0, 1.95, 0)
  const roof = addPart(new THREE.ConeGeometry(1.95, .85, 4), 0, 3.12, 0)
  roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .78)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = addPart(new THREE.CylinderGeometry(.045, .055, 1.35, 5), sx * .95, .62, sz * .68)
    leg.rotation.z = -sx * .06; leg.rotation.x = sz * .06
  }
  const winBase = new THREE.Color(2.6, 1.35, .45)
  const winMat = keep(new THREE.MeshBasicMaterial({color: winBase.clone(), toneMapped: false}))
  addPart(new THREE.PlaneGeometry(.44, .52), -.42, 2.0, .915, winMat)
  addPart(new THREE.BoxGeometry(.05, .52, .02), -.42, 2.0, .93)
  addPart(new THREE.BoxGeometry(.44, .05, .02), -.42, 2.0, .93)
  // A soft lamp glow, made by rule into a small data texture.
  const glowData = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const dx = (x - 31.5) / 31.5, dy = (y - 31.5) / 31.5, r = Math.sqrt(dx * dx + dy * dy)
    const a = Math.max(0, 1 - r), i = (y * 64 + x) * 4
    glowData[i] = 255; glowData[i + 1] = 185; glowData[i + 2] = 105
    glowData[i + 3] = Math.round(255 * a * a * (3 - 2 * a))
  }
  const glowTex = keep(new THREE.DataTexture(glowData, 64, 64))
  glowTex.minFilter = THREE.LinearFilter; glowTex.generateMipmaps = false; glowTex.needsUpdate = true
  const glowMat = keep(new THREE.SpriteMaterial({map: glowTex, transparent: true, opacity: .34,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}))
  const glow = new THREE.Sprite(glowMat); glow.scale.set(3.4, 3.4, 1)
  glow.position.set(-.42, 2.0, 1.0); hut.add(glow)
  // Shooting stars, scheduled once from the seed: one at a time, with gaps,
  // timed by seconds spent in the full song after the release.
  const meteors = []
  for (let i = 0; i < 12; i++) {
    const az0 = -.38 + rand() * .76, el0 = .38 + rand() * .30, dir = rand() < .5 ? -1 : 1
    meteors.push({at: 1.4 + i * 2.9 + rand() * 1.3, dur: 1.9 + rand() * .8,
      aAz: az0, aEl: el0, bAz: az0 + dir * (.26 + rand() * .14), bEl: el0 - .16 - rand() * .10,
      amp: .7 + rand() * .5})
  }
  const EMPTY = {}
  let phase = 0, short = 0, shortLatch = 0, gather = 0, after = 0, rest = 0, low = .2, star = .6
  let released = false, unfoldRaw = 0, unfold = 0, azDrift = 0, afterTime = 0, waveTimer = -1
  let kick = 0, travel = 0, goldHorizon = 0, lamp = 1
  eye.position.set(0, 1.75, 9); eye.lookAt(0, 3, -51)
  const smooth = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY
      const build = sat(m.build), gath = sat(m.gather), rel = sat(m.release), aft = sat(m.after)
      const hush = sat(m.hush), level = sat(m.level), pres = sat(m.pres), air = sat(m.air)
      // The release is latched: at rest the comet stays unfolded, lower and
      // longer. Only a new verse building after rest folds her back.
      if (!released && (rel > .15 || aft > .62)) { released = true; waveTimer = 0; afterTime = 0 }
      if (released && aft < .08 && build > .30 && rest > .5) { released = false; waveTimer = -1 }
      unfoldRaw = Math.max(0, Math.min(1, unfoldRaw + dt * (released ? .25 : -.16)))
      const x = unfoldRaw; unfold = x * x * x * (x * (x * 6 - 15) + 10)
      phase += dt * (.25 + .75 * level + .55 * after)
      shortLatch = Math.max(shortLatch, sat(build * 1.2))
      if (!released && build < .05 && aft < .05) shortLatch *= Math.exp(-dt * .1)
      short = smooth(short, released ? 1 : shortLatch, .45, dt)
      gather = smooth(gather, released ? 0 : gath, 2.0, dt)
      after = smooth(after, aft, 1.2, dt)
      rest = smooth(rest, released ? sat(hush * 1.25) * sat(1 - aft * 1.6) : 0, .35, dt)
      low = smooth(low, sat(m.low), 1.3, dt)
      star = smooth(star, (.35 + .65 * air) * (1 - .45 * gather), 1.5, dt)
      kick = Math.max(kick * Math.exp(-dt * 6), sat(m.hitKick))
      goldHorizon = smooth(goldHorizon, rest * .95 + unfold * after * .28, .8, dt)
      lamp = .92 + .08 * Math.sin(phase * 7.3) + .22 * kick
      if (released) { afterTime += dt * after; waveTimer += dt }
      azDrift = Math.min(.09, azDrift + dt * .006 * after * unfold)
      if (!released) azDrift *= Math.exp(-dt * .15)
      u.uKnot.value = (u.uKnot.value + dt * (.010 + .020 * pres + .012 * after) * unfold) % 1
      // The head: upper third from the first second, drifting visibly while
      // the song is full, standing lower at rest.
      const az = -.13 + .09 * unfold + azDrift - .02 * rest
      const el = .26 + .03 * unfold - .05 * after * unfold - .11 * rest + .004 * Math.sin(phase * .11) * (.3 + after)
      u.uHead.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
      const goldA = 1.18 - .26 * unfold - .38 * rest + .05 * Math.sin(phase * .07) * after
      const blueA = 1.72 + .06 * unfold - .04 * rest + .03 * Math.sin(phase * .09 + 1.7) * after
      u.uGoldDir.value.set(Math.cos(goldA), Math.sin(goldA))
      u.uBlueDir.value.set(Math.cos(blueA), Math.sin(blueA))
      u.uPhase.value = phase; u.uUnfold.value = unfold; u.uShort.value = short
      u.uGather.value = gather; u.uAfter.value = after; u.uRest.value = rest
      u.uStar.value = star; u.uLow.value = low; u.uKick.value = kick
      u.uGoldHorizon.value = goldHorizon; u.uLamp.value = lamp
      // The one low wave, a few seconds after the release, running to the eye.
      const wp = waveTimer < 0 ? -1 : (waveTimer - 2.4) / 7
      if (wp >= 0 && wp <= 1) {
        u.uWave.value = -150 + 164 * wp
        u.uWaveAmp.value = Math.sin(Math.PI * wp) * (.7 + .3 * low)
      } else u.uWaveAmp.value = 0
      // At most one shooting star, from the seeded schedule.
      u.uMeteorP.value = -1
      if (released) for (let i = 0; i < meteors.length; i++) {
        const mt = meteors[i], p = (afterTime - mt.at) / mt.dur
        if (p >= 0 && p <= 1) {
          u.uMeteorA.value.set(mt.aAz, mt.aEl); u.uMeteorB.value.set(mt.bAz, mt.bEl)
          u.uMeteorP.value = p; u.uMeteorAmp.value = mt.amp; break
        }
      }
      winMat.color.copy(winBase).multiplyScalar(lamp)
      glowMat.opacity = .30 + .10 * kick
      // A slow camera with weight: it travels toward the hut through the
      // verse and the full song, rises as the fan unfolds, settles at rest.
      travel += dt * (.12 + .50 * build + .85 * after) * (released ? 1 : .6)
      const cz = 9 - Math.min(travel, 7), cx = .7 * Math.sin(phase * .05)
      const cy = 1.75 + .55 * unfold - .35 * rest + .08 * Math.sin(phase * .09)
      eye.position.set(cx, cy, cz)
      eye.lookAt(cx * .4, cy + 1.2 + 2.2 * unfold - 1.6 * rest, cz - 60)
      dome.position.copy(eye.position)
    },
    resize(w, h) {
      const aspect = w / Math.max(1, h)
      eye.aspect = aspect
      eye.fov = 56 - 8 * sat((aspect - .46) / 1.2)
      eye.updateProjectionMatrix()
    },
    dispose() { for (const r of resources) r.dispose() }
  }
}
