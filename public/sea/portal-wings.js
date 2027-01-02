// Butterflies. They come in clouds, not evenly, each beating and gliding in its own time, lifted by its own strokes. They part for
// the lead. A few find the opening and come out through it. Far off, three of them are as large as houses.
const VERT = /* glsl */`
attribute vec4 iSeed; attribute float iKind; varying vec3 vP,vN; varying vec4 vW; varying vec4 vC; varying float vOut; // kind 0 cloud, 1 giant, 2 through the opening
uniform float uNear,uGrow; const float TAU=6.28318530718;
vec3 path(float t){
  vec4 s=iSeed; vec3 q;
  if(iKind>1.5){ // out through the opening, round, and in again
    float a=t*(.16+.07*s.x)+s.y*TAU,r=3.+9.*s.z; q=vec3((s.x-.5)*uGateR*.9+sin(a*2.+s.w*9.)*2.2,(s.w-.5)*uGateR*.9+r*.5*(1.-cos(a))*(s.z-.4),r*sin(a)); q.xy+=max(q.z,0.)*vec2(cos(s.w*TAU),sin(s.w*TAU))*.6; return uGate*q+uGateAt; }
  float box=iKind>.5?300.:uNear>.5?46.:120.; vec3 go=vec3(.55,.12,.30)*(iKind>.5?1.6:1.5)*(.7+.6*s.w); q=cameraPosition+(fract(s.xyz+(go*t-cameraPosition)/box)-.5)*box;
  float w=iKind>.5?.10:1.; q+=vec3(sin(t*.63*w+s.x*40.),.8*sin(t*.81*w+s.y*40.),cos(t*.57*w+s.z*40.))*(iKind>.5?14.:2.1)+vec3(sin(t*1.7*w+s.y*70.),sin(t*1.9*w+s.z*70.),cos(t*1.6*w+s.x*70.))*(iKind>.5?1.:.45);
  return q;
}
void main(){
  vec4 s=iSeed; float giant=step(.5,iKind)*step(iKind,1.5),t=uTime+s.w*60.; vec3 c=path(t),to=path(t+.12); vec3 D=c-cameraPosition; float box=giant>.5?300.:uNear>.5?46.:120.,size=giant>.5?11.+7.*s.w:.34+.42*s.w*s.w+.9*step(.975,s.w);
  float cloud=iKind>.5?1.:smoothstep(.44,.60,vn(c*.055+s.www*.6)+.10*uLife); vec3 e=abs(fract(s.xyz+(vec3(.55,.12,.30)*(giant>.5?1.6:1.5)*(.7+.6*s.w)*t-cameraPosition)/box)-.5); float edge=iKind>1.5?1.:smoothstep(.5,.40,max(e.x,max(e.y,e.z)));
  if(iKind>1.5)size*=uGateOpen*smoothstep(.2,.6,uGrow); size*=cloud*edge*(giant>.5?smoothstep(45.,75.,length(D)):smoothstep(1.2,3.2,length(D)));
  vec3 off=c-uHeroPos; float near=length(off); c+=off/max(near,.1)*3.4*exp(-near*near*.09)*(1.-giant);
  float beat=giant>.5?.9+.3*s.x:9.+7.*s.y,glide=smoothstep(.25,.7,sin(t*(.7+.5*s.z)+s.x*20.)),flap=mix(sin(t*beat),.55+.12*sin(t*1.3),glide*(1.-giant)*.85); c.y+=(-.18*flap)*size;
  vec3 F=normalize(to-path(t)+vec3(0.,1e-4,0.)),Rr=normalize(cross(F,vec3(.12*sin(t),1.,.1*cos(t)))),U=cross(Rr,F);
  float side=position.z,th=position.x,rr=position.y; vec3 q,n;
  if(abs(side)>.5){
    float fore=pow(max(cos((th-.80)*1.18),0.),.62),hind=.80*pow(max(cos((th+.72)*1.35),0.),.55),R=max(fore,hind)+.04*sin(th*21.)*step(th,-.1); R*=1.+.10*smoothstep(-.9,-1.25,th)*1.6;
    float x=cos(th)*R*rr,y=sin(th)*R*rr,A=.12+flap*1.12+.10*sin(t*beat-1.2)*rr; vec2 fold=vec2(cos(A),sin(A)); q=Rr*side*x*fold.x+U*x*fold.y+F*(y*.95-.05)+U*.06*rr*rr*sin(th*3.); n=normalize(U*fold.x-Rr*side*fold.y); vW=vec4(th,rr,R,side);
  }else{ // the body, and a pair of feelers drawn out of its front
    float a=rr*TAU,l=th; float w=.055*sqrt(max(1.-l*l,0.))*(1.+.5*exp(-pow(abs((l-.35)*4.),2.))); q=F*l*.44+(Rr*cos(a)+U*sin(a))*w; n=Rr*cos(a)+U*sin(a); vW=vec4(l,rr,1.,0.);
  }
  vP=c+q*size; vN=n; vC=vec4(s.w,s.x,size,giant); vec3 g=(c-uGateAt)*uGate; vOut=iKind>1.5?step(0.,g.z):0.; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(size<.004)gl_Position=vec4(2.,2.,2.,1.);
}`
const FRAG = /* glsl */`
varying vec3 vP,vN; varying vec4 vW; varying vec4 vC; varying float vOut;
void main(){
  float world=worldOf(vP); if(vOut>.5?world>.5:world<.5)discard;
  vec3 d=vP-cameraPosition; float D=length(d); vec3 rd=d/D,N=normalize(vN); if(dot(N,rd)>0.)N=-N; vec3 c; float k=floor(vC.x*131.),h=fract(k*.381966),thin=1.;
  vec3 A=h<.2?vec3(.05,.34,.98):h<.4?vec3(1.,.42,.03):h<.6?vec3(.98,.20,.42):h<.8?vec3(1.,.78,.10):vec3(.46,.20,.92),B=h<.2?vec3(.20,.86,.95):h<.4?vec3(1.,.80,.12):h<.6?vec3(1.,.66,.58):h<.8?vec3(1.,.96,.62):vec3(.95,.46,.86),ink=h<.2?vec3(.012,.02,.10):vec3(.07,.018,.05);
  if(abs(vW.w)>.5){
    float th=vW.x,r=vW.y,px=max(fwidth(r),.004); c=mix(B,A,smoothstep(.05,.85,r+.12*sin(th*3.+h*9.)));
    float ve=abs(fract(th*3.6+.12*sin(r*7.))-.5)/3.6*r*2.,vein=smoothstep(.028+px,.006,ve)*smoothstep(.05,.3,r); float rimAt_=.80+.05*sin(th*9.+h*5.),rim=smoothstep(rimAt_-px-.03,rimAt_+.03+px,r); rim=max(rim,smoothstep(.55,1.1,th)*smoothstep(.45,.75,r)*.9);
    float dots=smoothstep(.055+px,.030,length(vec2((fract(th*3.6)-.5)/3.6,r-.905))); vec2 e=vec2(cos(th)*r,sin(th)*r)-vec2(.36,-.40); float eye=length(e); c=mix(c,ink,max(rim,vein*.8)); c=mix(c,vec3(1.,.95,.85),dots*rim);
    c=mix(c,ink,smoothstep(.135+px,.115,eye)); c=mix(c,B*1.1,smoothstep(.10+px,.08,eye)); c=mix(c,ink,smoothstep(.055+px,.04,eye)); c=mix(c,vec3(1.),smoothstep(.026+px,.012,length(e-vec2(.015,.015))));
    c*=.9+.2*vn(vec3(r*60.,th*50.,h*9.)); vec3 R=reflect(rd,N); c=mix(c,c*vec3(.7,1.15,1.35)+vec3(.0,.02,.05),pow(1.-min(abs(dot(N,rd)),1.),2.)*(h<.2?1.:.4));
  }else{c=mix(ink,A*.35,.5+.5*sin(vW.x*40.)); thin=.2;}
  if(uPlay<.5&&vOut<.5&&uDark<.5)c=mix(vec3(1.3,1.28,1.3),c,.42+.3*step(.86,h));
  float through_=max(dot(-N,sunDir()),0.); vec3 col;
  if(vOut>.5){uSide=0; col=seaLight(c,N,-rd,vP,.9,1.); col+=c*.55*exp(-max(dot(vP-uGateAt,uGate[2]),0.)*.12); col=through(0,col,rd,D*.8);}
  else{col=roomLit(c,N,rd,1.,1.,thin)+c*vec3(1.,.9,.7)*through_*.9*thin+c*mix(.45,.16,uPlay); col+=uDark*(c+vec3(.05,.10,.18))*thin*(.9+.8*uRoomPulse); col=roomSeen(col,rd,D*mix(1.,.8,vC.w)); if(uWorld<.5)col=toRoom(col,rd,gateHit(rd));}
  gl_FragColor=vec4(col,1.);
}`
export function createWings(ctx, gate, own, head) {
  const {THREE, water, quality, random} = ctx, object = new THREE.Group(), phone = quality.name === "phone", made = []
  const uniforms = {...water.uniforms, ...gate.uniforms, ...own}, sea = head.replace(/int sideOf\(vec3 p\)\{[^}]*\}/, "int uSide=0; int sideOf(vec3 p){return uSide;}")
  const build = (across, along, round, near, seeds) => {
    const p = [], ix = [], sheet = (n, m, f) => { const o = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(...f(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } }
    for (const s of [-1, 1]) sheet(across, along, (u, v) => [-1.35 + u * 2.65, v, s]); if (round) sheet(6, round, (u, v) => [u * 2 - 1, v, 0])
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute("iSeed", new THREE.InstancedBufferAttribute(new Float32Array(seeds.flatMap(s => s.slice(0, 4))), 4)); g.setAttribute("iKind", new THREE.InstancedBufferAttribute(new Float32Array(seeds.map(s => s[4])), 1)); g.instanceCount = seeds.length
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({defines: {STILL: 1} /* as the frame */, uniforms: {...uniforms, uNear: {value: near}}, vertexShader: water.glsl + gateGLSLOf(head) + VERT, fragmentShader: sea + FRAG, side: THREE.DoubleSide})); m.frustumCulled = false; m.renderOrder = -57; m.userData.shadow = false; object.add(m); made.push(m); return m
  }
  const seed = kind => [random(), random(), random(), random(), kind], many = (n, kind) => Array.from({length: n}, () => seed(kind))
  const close = build(phone ? 12 : 18, phone ? 3 : 4, phone ? 4 : 6, 1, [...many(phone ? 70 : 190, 0), ...many(3, 1), ...many(phone ? 8 : 22, 2)]), far = build(8, 1, 0, 0, many(phone ? 160 : 620, 0))
  // Only those in the picture are sent. Where each one is follows path() above; how large it can be at most, and how far the lead can push it, is added.
  const V = THREE.Vector3, at = new V(), turn = new V(), way = new V(), fract = x => x - Math.floor(x), TAU = Math.PI * 2, {sin, cos} = Math, flocks = [[close, 46], [far, 120]].map(([mesh, box]) => ({mesh, box, all: mesh.geometry.attributes.iSeed.array.slice(), kinds: mesh.geometry.attributes.iKind.array.slice()}))
  for (const {mesh} of flocks) for (const k of ["iSeed", "iKind"]) mesh.geometry.attributes[k].setUsage(THREE.DynamicDrawUsage)
  const place = (x, y, z, w, kind, t, box, eye) => {
    if (kind > 1.5) { const a = t * (.16 + .07 * x) + y * TAU, r = 3 + 9 * z, R = gate.R; way.set((x - .5) * R * .9 + sin(a * 2 + w * 9) * 2.2, (w - .5) * R * .9 + r * .5 * (1 - cos(a)) * (z - .4), r * sin(a)); const out = Math.max(way.z, 0) * .6; way.x += out * cos(w * TAU); way.y += out * sin(w * TAU)
      return at.copy(gate.at).addScaledVector(gate.X, way.x).addScaledVector(gate.Y, way.y).addScaledVector(gate.N, way.z) }
    const giant = kind > .5, pace = (giant ? 1.6 : 1.5) * (.7 + .6 * w) * t, slow = giant ? .1 : 1, A = giant ? 14 : 2.1, B = giant ? 1 : .45, one = (s, go, e) => e + (fract(s + (go * pace - e) / box) - .5) * box
    return at.set(one(x, .55, eye.x) + sin(t * .63 * slow + x * 40) * A + sin(t * 1.7 * slow + y * 70) * B, one(y, .12, eye.y) + .8 * sin(t * .81 * slow + y * 40) * A + sin(t * 1.9 * slow + z * 70) * B, one(z, .3, eye.z) + cos(t * .57 * slow + z * 40) * A + cos(t * 1.6 * slow + x * 70) * B)
  }
  return {object, align() {}, lay(eye, lens, ball) {
    if (!phone) { close.visible = far.visible = true; return }
    const now = water.uniforms.uTime.value, hero = water.uniforms.uHeroPos.value
    for (const {mesh, box, all, kinds} of flocks) { const g = mesh.geometry, seed = g.attributes.iSeed, kind = g.attributes.iKind; let n = 0
      for (let i = 0; i < kinds.length; i++) { const e = i * 4, k = kinds[i], w = all[e + 3]; place(all[e], all[e + 1], all[e + 2], w, k, now + w * 60, k > .5 && k < 1.5 ? 300 : box, eye)
        const near = turn.subVectors(at, hero).length(), size = k > .5 && k < 1.5 ? 11 + 7 * w : 1.7; ball.center.copy(at); ball.radius = size * 1.6 + .3 + (k > .5 && k < 1.5 ? 0 : 3.4 * Math.exp(-near * near * .09)); if (!lens.intersectsSphere(ball)) continue
        for (let j = 0; j < 4; j++) seed.array[n * 4 + j] = all[e + j]; kind.array[n++] = k }
      g.instanceCount = n; mesh.visible = n > 0; if (n) for (const [a, size] of [[seed, 4], [kind, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true } }
  }, dispose() { for (const m of made) { m.geometry.dispose(); m.material.dispose() } }}
}
// The vertex shader needs the opening and the noise, not the light.
const gateGLSLOf = head => head.slice(head.indexOf("uniform vec3 uGateAt"), head.indexOf("float worldOf")).replace(/float gateHit[\s\S]*$/, "").replace(/\/\/[^\n]*\n/g, "\n") + head.slice(head.indexOf("float hh(vec3 p)"), head.indexOf("// how much of a wide sun"))
