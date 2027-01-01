// The great burning body: crust, molten veins, a blazing edge, a corona and threads of fire that stream and fall back.
//
// Four builds, so no two songs burn alike: 0 an open corkscrew, 1 a hoop, 2 a knot, 3 two rings linked through each other.
// Never a ball: a burning ball is a planet, and everybody has seen one.
// Everything is drawn from the same few numbers: water.sun for place and power, the fire colours of light-place.js, and water.burst,
// which widens the molten lakes from their middles outward, lengthens the threads and lets the corona reach further.
const DIST = /* glsl */`uniform int uKind; uniform mat3 uTurn;
float body(vec3 q){ // distance to the build, in radii. q is turned with it
  if(uKind==1) return length(vec2(length(q.xy)-.86,q.z))-.17;
  if(uKind==2){ float h=.5*atan(q.y,q.x),d=9.; vec2 s=vec2(length(q.xy)-.66,q.z); for(int k=0;k<2;k++){ float w=3.*(h+3.14159*float(k)); d=min(d,length(s-vec2(.27*cos(w),.30*sin(w)))-.155); } return d*.85; } // the two strands that pass this side
  if(uKind==3){ vec3 a=q-vec3(-.30,0.,0.),b=q-vec3(.38,0.,0.); return min(length(vec2(length(a.xy)-.62,a.z))-.15,length(vec2(length(b.xz)-.48,b.y))-.12); }
  float t=atan(q.y,q.x),r=length(q.xy),d=9.; if(t<0.) t+=6.2832; // the shell: each turn of it that passes this side
  for(int k=0;k<3;k++){ float u=(t+6.2832*float(k))/15.708; if(u<=1.) d=min(d,length(vec2(r-(.16+.62*u),q.z-(.70-1.25*u)))-(.045+.10*u-.05*smoothstep(.93,1.,u))); }
  return min(d,min(length(q-vec3(-.78,0.,-.55))-.095,length(q-vec3(.16,0.,.70))-.045));
}`
const NOISE = /* glsl */`uniform highp sampler3D uNoise;
vec4 n4(vec3 p){vec3 f=fract(p),i=p-f; f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/32.,0.);}`
export function createSunBody(ctx, scene, place) {
  const {THREE, water, camera, quality, seed} = ctx
  const strong = quality.name === "strong", sun = place.sun, group = new THREE.Group(), clock = {t: 0}; group.userData.shadow = false
  let s = seed * 7919 + 3 | 0; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const grid = new Uint8Array(32 ** 3 * 4); for (let i = 0; i < grid.length; i++) grid[i] = rnd() * 256
  const noise = new THREE.Data3DTexture(grid, 32, 32, 32); noise.format = THREE.RGBAFormat; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.needsUpdate = true
  const own = {uNoise: {value: noise}, uKind: {value: 0}, uTurn: {value: new THREE.Matrix3()}, uAt: {value: new THREE.Vector3()}, uR: {value: 1}, uPower: {value: 0}, uOpen: {value: 0}, uClock: {value: 0}, uThreads: {value: 0}, uRays: {value: 0}, uCore: {value: place.fire.core}, uFlame: {value: place.fire.flame}, uCrust: {value: place.fire.crust}}
  const uniforms = {...water.uniforms, ...own}, FIRE = NOISE + /* glsl */`uniform vec3 uAt,uCore,uFlame,uCrust; uniform float uR,uPower,uOpen,uClock;\n` + DIST
  // The builds as one kind of mesh: a surface walked by two numbers
  const surface = (at, nu, nv) => { const P = [], N = [], I = [], p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), e = 1e-3
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = Math.min(1 - 2e-3, Math.max(2e-3, j / nv)); at(u, v, p); at(u + e, v, a).sub(p); at(u, v + e, b).sub(p); a.cross(b).normalize(); P.push(p.x, p.y, p.z); N.push(a.x, a.y, a.z) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1) } return {P, N, I} }
  const T = Math.PI * 2, still = new THREE.Vector3()
  const tube = (curve, r, home = still) => { const c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(); return (u, v, o) => { curve(u, c); curve(u + 1e-3, d).sub(c).normalize(); n.copy(c).sub(home); n.addScaledVector(d, -n.dot(d)).normalize(); m.crossVectors(d, n); const w = v * T, R = r(u); return o.copy(c).addScaledVector(n, Math.cos(w) * R).addScaledVector(m, -Math.sin(w) * R) } }
  const AROUND = [320, 220, 360, 180], builds = [
    [tube((u, o) => { const w = u * T * 2.5, r = .16 + .62 * u; return o.set(Math.cos(w) * r, Math.sin(w) * r, .70 - 1.25 * u) }, u => .004 + (.045 + .10 * u + .012 * Math.sin(u * 60)) * Math.sqrt(Math.min(1, Math.max(0, 1 - u) * 22, Math.max(0, u) * 40)))],
    [tube((u, o) => o.set(Math.cos(u * T) * .86, Math.sin(u * T) * .86, .05 * Math.sin(u * T * 3)), u => .17 + .06 * Math.sin(u * T + 1) + .02 * Math.sin(u * T * 5))],
    [tube((u, o) => { const w = u * T; return o.set((.66 + .27 * Math.cos(3 * w)) * Math.cos(2 * w), (.66 + .27 * Math.cos(3 * w)) * Math.sin(2 * w), .30 * Math.sin(3 * w)) }, u => .155 + .03 * Math.sin(u * T * 2))],
    [tube((u, o) => o.set(Math.cos(u * T) * .62 - .30, Math.sin(u * T) * .62, 0), u => .15 + .025 * Math.sin(u * T * 3), new THREE.Vector3(-.30, 0, 0)),
      tube((u, o) => o.set(Math.cos(u * T) * .48 + .38, 0, Math.sin(u * T) * .48), u => .12 + .02 * Math.sin(u * T * 2 + 1), new THREE.Vector3(.38, 0, 0))],
  ].map((list, kind) => { const P = [], N = [], I = []; for (const at of list) { const g = surface(at, AROUND[kind], 28), base = P.length / 3; for (const x of g.P) P.push(x); for (const x of g.N) N.push(x); for (const i of g.I) I.push(i + base) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.userData.row = AROUND[kind] + 1; return g })
  const skin = new THREE.Mesh(builds[0], new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: FIRE + /* glsl */`varying vec3 vQ,vP,vN; void main(){ vQ=position; vN=uTurn*normal; vec3 q=position; q+=normal*(n4(q*3.+vec3(0.,uClock*.05,0.)).x-.5)*.05; vP=uAt+uTurn*q*uR; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: water.glsl + FIRE + /* glsl */`varying vec3 vQ,vP,vN;
void main(){
  vec3 V=cameraPosition-vP; float L=length(V); V/=L; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float px=L/(uR*900.),t=uClock; vec3 q=vQ;
  vec3 w=n4(q*1.6+vec3(t*.021,-t*.016,3.)).xyz-.5, w2=n4(q*4.1+w*2.4+vec3(0.,t*.05,7.)).xyz-.5; vec3 k=q+w*.24+w2*.10; // slow folds carry quick ones
  vec4 a=n4(k*6.2+5.),b=n4(k*10.3+w2*1.1+vec3(t*.06)),c=n4(k*25.+b.xyz*1.4-vec3(0.,t*.15,0.)),d=n4(k*61.+c.xyz);
  float fine=smoothstep(.030,.006,px),plate=a.x*.58+b.x*.28+c.x*.14*fine; // height of the crust
  float lakes=smoothstep(.02,-.05,plate-mix(.47,.60,uOpen)),shore=smoothstep(.075,.0,abs(plate-mix(.47,.60,uOpen)-.01));
  float r1=max(1.-abs(b.y*2.-1.),0.),r2=max(1.-abs(c.y*2.-1.),0.); float vein=pow(r1,26.)*.22*smoothstep(.45,.75,a.z)+pow(r2,12.)*.5*fine*smoothstep(.45,.7,b.z); // cracks, wide and hair-thin
  float grain=(c.z*.6+d.x*.4*fine),nv=clamp(dot(N,V),0.,1.),edge=pow(1.-nv,2.6);
  // The crust has height: light from its own lakes rakes over it
  vec3 g=vec3(n4(k*10.3+w2*1.1+vec3(.12,0.,0.)+t*.06).x,n4(k*10.3+w2*1.1+vec3(0.,.12,0.)+t*.06).x,n4(k*10.3+w2*1.1+vec3(0.,0.,.12)+t*.06).x)-b.x; vec3 M=normalize(N-uTurn*g*2.2); float relief=clamp(.55+dot(M-N,normalize(vec3(.4,.8,.3)))*1.5,0.,1.6);
  vec3 iron=uCrust*(.5+1.5*grain)*relief*(1.+uFlame*.25)+uCrust.zxy*.35*smoothstep(.5,.75,a.y);
  float lane=smoothstep(.02,.22,abs(c.x*.7+d.x*.3-.5)); // grains of boiling fire with dark lanes between
  vec3 melt=mix(uFlame*(.30+.85*mix(1.,lane,fine)),uCore,smoothstep(.55,.95,c.w*.5+b.w*.5+.25*uOpen*a.w+.12*lane)*.55)*mix(.50,1.12,smoothstep(.30,.68,a.y*.6+b.w*.4)); // cooler and hotter seas
  float live=.35+.65*uPower;
  vec3 col=iron*(.6+.6*uPower)+melt*lakes*live+uFlame*shore*(1.-lakes)*.55*live+mix(uFlame,uCore,vein*.5)*vein*(.55+.9*uOpen)*live;
  float lick=n4(q*5.+vec3(0.,-t*.22,t*.1)).x; col+=mix(uFlame,uCore,edge*.4)*edge*(.55+1.1*lick)*(1.+.7*uOpen)*live*1.35;
  col=mix(col,mix(uFlame*1.05,uCore*.62,smoothstep(.1,.95,nv))*live,smoothstep(38.,72.,L)); // far off it is one even glow, a lamp and no thing to look at. Its crust is for whoever comes close
  gl_FragColor=vec4(mix(col,seaFog(col,vP),.30),1.);
}`}))
  skin.renderOrder = 1
  // Light in the medium round it. The ray is walked past the build, so a hoop glows as a hoop.
  const glowing = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, STEPS = strong ? 9 : 6
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({...glowing, uniforms: {...uniforms, uClock: own.uRays},
    vertexShader: FIRE + /* glsl */`varying vec3 vP; void main(){ vec3 f=normalize(uAt-cameraPosition),r=normalize(cross(f,vec3(0.,1.,.001))),u=cross(r,f); vP=uAt+(r*position.x+u*position.y)*uR*3.6; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: water.glsl + FIRE + /* glsl */`varying vec3 vP;
void main(){
  vec3 d=normalize(vP-cameraPosition),q0=(vP-uAt)/uR; float r=length(q0); if(r>3.6) discard;
  vec3 dq=transpose(uTurn)*d,q=transpose(uTurn)*q0; float near=9.; vec3 at=q;
  for(int i=0;i<${STEPS};i++){ float s=(float(i)+.5)/${STEPS}.*2.-1.; vec3 p=q+dq*s*1.15; float b=body(p); if(b<near){near=b; at=p;} }
  for(float h=1.15/${STEPS}.;h>.002;h*=.5){ vec3 p=at+dq*h,o=at-dq*h; float b=body(p),c=body(o); if(b<near){near=b; at=p;} if(c<near){near=c; at=o;} } // home in, so the glow has no steps
  float over=smoothstep(-.10,.0,near); near=max(near,0.); vec3 o=normalize(mix(at,q*(length(at)/max(r,.1)),smoothstep(.06,.55,near))+1e-4); // far out the rays belong to the whole, so no crease where the nearest strand changes
 
  float slow=n4(o*3.2+vec3(uClock*.03)).x,ray=n4(o*9.+vec3(0.,0.,near*.5-uClock*.13)+slow).y,hair=n4(o*26.+vec3(near*.9-uClock*.3)).z; // tongues, and hair-thin rays in them
  float reach=mix(.20,.62,slow*slow*1.4)*(.70+1.0*uOpen)*(.55+.9*ray);
  float skin_=exp(-near/.055),flame=exp(-near/reach)*(.35+.85*ray*ray+.35*hair*ray),halo=exp(-near*1.35)*.13+exp(-near*.7)*.035;
  float fade=smoothstep(3.6,2.2,r);
  vec3 col=(mix(uFlame,uCore,.35)*skin_*.8+mix(uFlame,uCore,exp(-near/.10)*.35)*flame*.75+uFlame*halo*1.3*(1.+uOpen))*uPower*fade*mix(.10,1.,over);
  float haze=exp(-uHaze*distance(uAt,cameraPosition)*.35); gl_FragColor=seaGlow(.7*col*haze);
}`}))
  corona.renderOrder = 2
  // Threads: some arch back to the crust, some let go and stream away
  const COUNT = strong ? 170 : 70, SEG = strong ? 30 : 18, ribbons = new THREE.InstancedBufferGeometry(), strip = [], index = []
  for (let i = 0; i <= SEG; i++) strip.push(-1, i / SEG, 0, 1, i / SEG, 0); for (let i = 0; i < SEG; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  ribbons.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3)); ribbons.setIndex(index); ribbons.instanceCount = COUNT
  const roots = builds.map(g => { const p = g.attributes.position, n = g.attributes.normal, A = [], B = [], row = g.userData.row; let home = 0, share = 0; for (let i = 0; i < COUNT; i++) { if (i % 9 === 0) { home = rnd() * p.count; share = rnd() } // they stand in groups, like reeds and arcades
    const k = ((Math.floor(home + (rnd() - .5) * row * .07) + row * Math.floor((rnd() - .5) * 7)) % p.count + p.count) % p.count; A.push(p.getX(k), p.getY(k), p.getZ(k), share); B.push(n.getX(k), n.getY(k), n.getZ(k), rnd()) } return [new THREE.InstancedBufferAttribute(new Float32Array(A), 4), new THREE.InstancedBufferAttribute(new Float32Array(B), 4)] })
  const threads = new THREE.Mesh(ribbons, new THREE.ShaderMaterial({...glowing, side: THREE.DoubleSide, uniforms: {...uniforms, uClock: own.uThreads},
    vertexShader: FIRE + /* glsl */`attribute vec4 root,out_; varying vec3 vP; varying vec4 vF;
vec3 path(float s){
  vec3 n=normalize(out_.xyz),side=normalize(cross(n,vec3(root.w-.5,.7,root.w*2.-.5))); float t=uClock*.07,grow=.6+.75*uOpen;
  if(root.w<.45){ float h=(.16+.62*out_.w)*grow,span=.18+.7*root.w; return root.xyz+n*(sin(s*3.1416)*h-.03)+side*(s-.5)*span+(n4(vec3(root.xy*3.,s*1.4+t)).xyz-.5)*.22*sin(s*3.1416); }
  float len=(.7+1.9*out_.w*out_.w)*grow; vec3 p=root.xyz+n*s*len; vec3 b=n4(p*.9+vec3(0.,-t*2.,root.w)).xyz-.5,c=n4(p*2.7+vec3(t*3.)).xyz-.5; return p+(b*1.15+c*.32)*s*s*len*.9+cross(vec3(0.,0.,1.),p)*s*s*.28;
}
void main(){ float s=position.y; vec3 a=path(s),b=path(s+.02),w=uAt+uTurn*a*uR,d=uTurn*(b-a),V=cameraPosition-w; float L=length(V);
  float arch=step(root.w,.45),thin=arch>.5?mix(.55,1.,sin(s*3.1416)):pow(1.-s,.7),wide=max(uR*(.004+.010*out_.w*out_.w)*thin,L*.0011);
  w+=normalize(cross(d,V)+1e-5)*position.x*wide; vP=w; vF=vec4(position.x,s,root.w,out_.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: water.glsl + FIRE + /* glsl */`varying vec3 vP; varying vec4 vF;
void main(){ float arch=step(vF.z,.45),run=fract(vF.y*1.6-uClock*(.10+.12*vF.w)+vF.w*7.),bead=smoothstep(.75,1.,run)*smoothstep(1.,.97,run); float along=arch>.5?1.:pow(max(1.-vF.y,0.),1.3)*smoothstep(0.,.04,vF.y);
  float body_=max(1.-vF.x*vF.x,0.),life=smoothstep(.15,.6,n4(vec3(vF.w*31.,vF.z*17.,uClock*.11)).x+.25*uOpen);
  vec3 col=mix(uFlame,uCore,.10+.40*body_*body_+.7*bead)*body_*along*life*(.9+2.2*bead+.7*arch)*uPower; gl_FragColor=seaGlow(.15*col*exp(-uHaze*distance(uAt,cameraPosition)*.35)); }`}))
  threads.renderOrder = 3
  // The shader puts the solid body at uAt in world space. All four
  // builds fit in 1.25 radii including the .025 of moving crust. The fire
  // reaches much further and can stay in sight after the body has set.
  skin.boundingSphere = new THREE.Sphere(own.uAt.value, 0)
  corona.boundingSphere = new THREE.Sphere(own.uAt.value, 0); threads.boundingSphere = new THREE.Sphere(own.uAt.value, 0)
  for (const m of [skin, corona, threads]) { m.userData.shadow = false; group.add(m) }
  scene.add(group)
  const euler = new THREE.Euler(), turn = new THREE.Matrix4(), face = new THREE.Matrix4(), from = new THREE.Vector3(), X = new THREE.Vector3(0, 1, 0); let kind = -1, born = null, shown = true
  const fires = [["core", own.uCore], ["flame", own.uFlame], ["crust", own.uCrust]], dimmed = []
  // The threads of fire and the corona keep their own time. Between the drums it runs slower than before; on each kick the threads whip
  // and the fire runs along them, on each snare the rays of the corona run outward, each in a tenth of a second, and then they wait again.
  // Drums come unevenly, so none is guessed. The light the body throws does not change with them. With less motion only the slow time runs.
  const num = x => Number.isFinite(x) ? x : 0, hits = {t: null, base: 0, kick: {last: -9, at: -9, from: 0, to: 0, add: 0}, snare: {last: -9, at: -9, from: 0, to: 0, add: 0}}
  const hit = (h, on, t, by) => { if (on && t - h.last > .2) { h.last = h.at = t; h.from = h.add; h.to = Math.max(h.to, h.add) + by } const k = Math.min(1, Math.max(0, (t - h.at) / .1)); h.add = h.from + (h.to - h.from) * k * (2 - k) }
  const keep = frame => { const t = num(frame.t), m = frame.music ?? {}, go = !ctx.reduced; hits.base += hits.t === null ? 0 : Math.min(.1, Math.max(0, t - hits.t)) * .6; hits.t = t
    hit(hits.kick, go && m.beat && num(m.hitKick) > .45, t, 2.2); hit(hits.snare, go && num(m.hitSnare) > .45, t, 1.6)
    own.uThreads.value = hits.base + hits.kick.add; own.uRays.value = hits.base + hits.snare.add }
  const step = frame => { keep(frame); fires.forEach(([name, u], i) => { u.value = water.deep ? (dimmed[i] ??= place.fire[name].clone()).copy(place.fire[name]).multiplyScalar(1 - .58 * water.deep) : place.fire[name] }) // deeper in the water while a game plays before it (calm.js)
    own.uClock.value = frame.t; own.uOpen.value = water.burst ?? 0; own.uPower.value = sun.power; own.uR.value = sun.radius * (.10 + .90 * sun.grown) * Math.max(.001, sun.body ?? 1); own.uAt.value.set(sun.x, sun.y, sun.z)
    skin.boundingSphere.radius = own.uR.value * 1.25 + .02
    // The corona is drawn out to 3.6 radii. A thread: where it stands, how long it is, and what the two noises and the turn add at most (path).
    const long = 2.6 * (.6 + .75 * own.uOpen.value); corona.boundingSphere.radius = own.uR.value * 3.6 + .02; threads.boundingSphere.radius = own.uR.value * (1.5 + 2.45 * long) + .5
    if (kind !== sun.kind) { kind = sun.kind; own.uKind.value = kind; skin.geometry = builds[kind]; ribbons.setAttribute("root", roots[kind][0]); ribbons.setAttribute("out_", roots[kind][1]) }
    if (born !== sun.born) { born = sun.born; from.copy(camera.position); face.lookAt(from, own.uAt.value, X) } // its good side toward whoever first sees it, then it turns by itself
    const a = frame.t - Math.max(born, 0); if (kind === 0) euler.set(1.0 + .12 * Math.sin(a * .05), .5 * Math.sin(a * .037 + .8), a * .05); else euler.set(.42 + .10 * Math.sin(a * .05), .38 * Math.sin(a * .043 + .6), a * .03)
    group.visible = shown && sun.power > .002 && !place.state.out
    turn.makeRotationFromEuler(euler).premultiply(face); own.uTurn.value.setFromMatrix4(turn) }
  return {
    own, group, step, show(on) { shown = on; group.visible = on && sun.power > .002 },
    dispose() { for (const g of builds) g.dispose(); ribbons.dispose(); corona.geometry.dispose(); for (const m of [skin, corona, threads]) m.material.dispose(); noise.dispose() },
  }
}
