// The drifting matter of the medium, in three depths: seeds with filaments by night, paper squares in the
// white room, scales of light in the gold haze, grains that are tiny lit towns in the violet. It morphs from
// one to the next as the medium turns. Placed in the vertex shader from a seed and the time, so nothing is
// simulated. The lead's stroke only pushes it; nothing here flashes.
import {BEAM} from "./motes-light.js"
import {createTowns} from "./motes-towns.js"

// the director's heartbeat travels out from the lead; until it is published, a stand-in from the kicks
export const heartGLSL = water => water.heartGLSL ?? "uniform float uBeatAge,uBeat; float heart(float late){float a=uBeatAge-late; return a<0.?0.:uBeat*smoothstep(0.,.08,a)*exp(-a*3.5);}\n"
export const HEAD = /* glsl */`
attribute vec4 aSeed,bSeed;
uniform vec3 uFlow; uniform float uRise; uniform vec2 uView;
uniform vec4 uRing[4],uRingAxis[4],uMedW,uStage,uHall; uniform float uCrowd;
varying vec2 vUv; varying vec3 vCol,vGlow; varying float vA,vShape,vForm,vPx;
${BEAM}
vec3 hsv(float h,float s){return mix(vec3(1.),clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.),s);}
// waking colours: aqua, violet, rose, gold, lime
vec3 reef(float k){
  k*=5.;
  return k<1.6?vec3(.08,.85,1.):k<2.7?vec3(.5,.22,1.):k<3.6?vec3(1.,.14,.5):k<4.5?vec3(1.,.55,.06):vec3(.35,1.,.22);
}
// Slow eddies. Bounded offset, so wrapping stays hidden.
vec3 swirl(vec3 p,float t){
  return vec3(sin(p.y*.55+t*.21)+sin(p.z*.37-t*.13), sin(p.z*.43+t*.17)*.6+sin(p.x*.31+t*.11)*.4, sin(p.x*.49-t*.19)+sin(p.y*.29+t*.23))*.32
    +vec3(sin(p.z*1.7+t*.5),sin(p.x*1.9-t*.4),sin(p.y*1.6+t*.45))*.07;
}
// A box of side L that follows the camera and wraps. edge is 0 where a mote jumps across.
vec3 wrapBox(vec3 seed,float L,out float edge){
  vec3 rel=mod(seed*L+uFlow-cameraPosition,L)-L*.5;
  vec3 e=1.-smoothstep(L*.34,L*.49,abs(rel)); edge=e.x*e.y*e.z;
  return cameraPosition+rel;
}
// A vortex ring: where it is now, how wide, and how strong.
float ringState(int i,out vec3 c,out vec3 a,out float R){
  float age=uTime-uRing[i].w; a=uRingAxis[i].xyz; R=.8+1.05*(1.-exp(-age*.6));
  c=uRing[i].xyz-a*(.95*(1.-exp(-age*.75)));
  return age<0.?0.:uRingAxis[i].w*smoothstep(0.,.18,age)*exp(-age*.62);
}
// Rings carry motes round their core and light them.
float ringPush(inout vec3 p){
  float glow=0.;
  for(int i=0;i<4;i++){
    vec3 c,a; float R; float s=ringState(i,c,a,R); if(s<.01) continue;
    vec3 rel=p-c; float h=dot(rel,a); vec3 radial=rel-a*h; float rl=max(length(radial),1e-3); vec3 er=radial/rl;
    vec2 q=vec2(rl-R,h); float d2=dot(q,q); float w=exp(-d2*5.)*s;
    float th=w*2.6, cs=cos(th), sn=sin(th); q=mat2(cs,sn,-sn,cs)*q;
    p=c+er*(R+q.x+w*.12)+a*q.y; glow+=exp(-d2*9.)*s;
  }
  return glow;
}
// Light on a small body at p: beams, open water and the lead.
vec3 moteLight(vec3 p,float inBeam){
  vec3 down=exp(-vec3(.022,.012,.010)*16.); // no surface and no height: depth is one constant
  vec3 h=uHeroPos-p; float r2=dot(h,h);
  return uSunColor*down*(.07+inBeam*(.35+.8*uLife))+uShallow*(.35+.5*uLife)+vec3(1.,.5,.2)*(.25+.4*uLife)/(1.+r2*.8);
}
// 0 on the line from the lens to whatever is being looked at, so nothing small stands in front of it.
float clearView(vec3 p){
  vec3 to=uStage.xyz-cameraPosition, d=p-cameraPosition; float L=max(length(to),.1), l=max(length(d),.1);
  float a=acos(clamp(dot(d,to)/(l*L),-1.,1.)), half_=atan(uStage.w*1.4/L);
  return mix(1.,mix(.08,1.,smoothstep(half_*.7,half_*1.7,a)),1.-smoothstep(L,L+uStage.w+1.,l));
}
// Which of the four kinds of matter this mote is now: 0 seed, 1 paper, 2 scale, 3 town. Each mote turns at
// its own moment as the medium's weights move, and between two kinds its outline is part of both.
float kindOf(float u){
  u=.07+.86*u;
  return smoothstep(-.05,.05,u-uMedW.x)+smoothstep(-.05,.05,u-uMedW.x-uMedW.y)+smoothstep(-.05,.05,u-uMedW.x-uMedW.y-uMedW.z);
}
// Two related hues and an accent for each medium.
vec3 mediumHue(float k){
  vec3 a=vec3(.10,.85,.95)*uMedW.x+vec3(.95,.20,.38)*uMedW.y+vec3(1.,.56,.08)*uMedW.z+vec3(.85,.12,1.)*uMedW.w;
  vec3 b=vec3(.45,.55,1.)*uMedW.x+vec3(.05,.48,.62)*uMedW.y+vec3(1.,.24,.28)*uMedW.z+vec3(.15,.45,1.)*uMedW.w;
  vec3 c=vec3(1.,.66,.20)*uMedW.x+vec3(.45,.20,.85)*uMedW.y+vec3(1.,.85,.50)*uMedW.z+vec3(.20,1.,.75)*uMedW.w;
  return k<.55?a:k<.86?b:c;
}
// Put a camera-facing quad at p, radius in metres; squash and turn shape it. Too near the lens or too
// small to draw cleanly, it fades: never a blur, never a twinkling pixel.
void place(vec3 p,float radius,float alpha,float squash,float turn){
  vec4 mv=viewMatrix*vec4(p,1.); float dist=-mv.z;
  if(dist<.6||alpha<.004){gl_Position=vec4(2.,2.,2.,1.); vA=0.; return;}
  float scale=uView.y*.5*projectionMatrix[1][1];
  float r=radius*scale/dist;
  float R=max(r,1.9);
  if(uHall.w>0.)alpha*=1.-.88*uHall.w*(1.-smoothstep(.07,.2,abs(dot(normalize(p-cameraPosition),uHall.xyz)))); // an aisle opens where a temple has its middle
  alpha*=mix(.08,1.,clamp(r*r/3.,0.,1.))*smoothstep(1.1,2.4,dist)*(1.-smoothstep(.035,.07,r/uView.y));
  vPx=r;
  vec4 clip=projectionMatrix*mv;
  float cs=cos(turn), sn=sin(turn);
  vec2 off=mat2(cs,sn,-sn,cs)*(position.xy*vec2(1.,mix(1.,squash,smoothstep(1.5,4.,r))));
  clip.xy+=off*R*2./uView*clip.w;
  gl_Position=clip; vUv=position.xy; vA=min(alpha,1.);
}
`

export const FRAG = /* glsl */`
uniform mediump float uPale;
varying vec2 vUv; varying vec3 vCol,vGlow; varying float vA,vShape,vForm,vPx;
// distance to a segment
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
// Each kind returns cover in x and light in y. w is the thinnest line that will not shimmer.
vec2 kind(int k,vec2 p,float w){
  if(k==0){                               // a seed trailing a filament with a crown of hairs
    vec2 q=p+vec2(.55,0.); float body=smoothstep(w,-w,length(q*vec2(1.,1.5))-.24);
    vec2 s=p; s.y-=.13*sin(p.x*3.+1.)*(p.x+.55);
    float stem=smoothstep(w,0.,seg(s,vec2(-.4,0.),vec2(.38,0.))-.015);
    float hair=1e3; for(int i=-2;i<=2;i++){float a=float(i)*.52; vec2 e=vec2(.38,0.)+vec2(cos(a),sin(a))*.55; hair=min(hair,seg(s,vec2(.38,0.),e)); hair=min(hair,length(s-e)-.035);}
    float crown=smoothstep(w,0.,hair-.008)*.8;
    return vec2(max(body,max(stem*.7,crown)), body*1.4+crown*.5+exp(-dot(q,q)*9.)*.35);
  }
  if(k==1){                               // a square of thin paper with one fold
    vec2 q=p; q.y+=.17*sin(p.x*2.3+.7); q.x+=.16*(p.y*p.y-.2);      // curled, never a true square
    float d=mix(max(abs(q.x),abs(q.y)*1.2)-.64, length(q*vec2(1.,1.15))-.74, .3); float sq=smoothstep(w,-w,d);
    float bow=.5+.5*sin(q.x*2.6+q.y*1.7), rim=sq*smoothstep(-.09-w,-.01,d);   // light runs round its bend
    return vec2(sq*(.2+.42*bow)+rim*.3, sq*bow*bow*.3+rim*.55);
  }
  if(k==2){                               // a scale of light: round, ridged, bright along its free edge
    float d=max(length(p)-.82, -(length(p+vec2(.85,0.))-.62)); float m=smoothstep(w,-w,d);
    float ridge=.5+.5*sin(length(p+vec2(.75,0.))*19.); ridge=mix(.5,ridge,smoothstep(6.,14.,vPx));
    float lip=smoothstep(.55,.82,length(p));
    return vec2(m*(.3+.3*ridge+.4*lip), m*(.15+.45*ridge*lip+lip*lip*.9));
  }
  // a grain of rock carrying a tiny lit town
  vec2 q=p-vec2(0.,-.18); float an=atan(q.y,q.x);
  float rock=smoothstep(w,-w,length(q*vec2(1.,1.35))-.55-.07*sin(an*5.)-.05*sin(an*9.+2.));
  float cx=floor((p.x+.6)/.2), hh=fract(sin(cx*91.7)*43758.5), top=.12+.55*hh*(1.-abs(cx-2.5)/4.);
  float tower=step(0.,cx)*step(cx,5.)*smoothstep(w,-w,abs(p.x-(cx*.2-.5))-.065)*smoothstep(w,-w,p.y-top)*step(-.2,p.y);
  vec2 g=vec2(p.x+.6,p.y+1.)/vec2(.2,.17); vec2 id=floor(g), f=fract(g)-.5;
  float lit=step(.55,fract(sin(dot(id,vec2(12.9,78.2)))*43758.5))*smoothstep(.34,.14,max(abs(f.x),abs(f.y)));
  float m=max(rock,tower); lit=mix(.22,lit,smoothstep(5.,11.,vPx));
  return vec2(m*.92, m*lit*1.8);
}
void main(){
  float d=length(vUv); if(d>1.&&vShape<3.5) discard;
  float w=max(.05,1.4/max(vPx,1.)), m, core;
  float dot_=smoothstep(1.,0.,d);                                       // what any of them is from afar
  if(vShape>3.5&&vShape<4.5){ m=smoothstep(1.,.62,max(abs(vUv.x),abs(vUv.y))); core=m; } // a window
  else if(vShape<.5){ m=dot_; core=m*.7; }                              // fine dust
  else if(vShape<1.5){                                                  // a petal
    float bend=vUv.y-(vUv.x*vUv.x-.3)*.55, e=length(vec2(vUv.x,bend*1.6));
    m=smoothstep(1.,1.-w*2.,e); core=m*(smoothstep(.9,0.,length(vUv-vec2(.35,0.)))+smoothstep(w,0.,abs(bend)-.02)*.5); }
  else if(vShape<6.){                                                   // the matter of the medium
    float near=smoothstep(2.,5.,vPx); int k=int(floor(vForm)); float f=vForm-float(k);
    vec2 a=kind(k,vUv,w); if(f>.001) a=mix(a,kind(min(k+1,3),vUv,w),f);
    vec2 c=mix(vec2(dot_,dot_*.6),a,near); m=c.x; core=c.y; }
  else {                                                                // a small living thing, heading +x
    float near=smoothstep(2.,4.5,vPx); vec2 p=vUv; float flap=vForm; float body, light;
    if(vShape<6.5){                       // winged
      float ay=abs(p.y)/max(flap,.2); float sweep=p.x-.25+ay*ay*.85;
      float wing=smoothstep(w,-w,abs(sweep)-.3*(1.-ay))*step(ay,1.);
      float trunk=smoothstep(w,-w,length(p*vec2(1.,4.5))-.62);
      body=max(wing*.85,trunk); light=trunk+wing*smoothstep(.45,1.,ay)*.9; }
    else {                                // a tiny swimmer: a bell and three trailing threads
      vec2 q=(p-vec2(.35,0.))/vec2(.5*(2.-flap),.62*flap);
      float bell=smoothstep(w*2.,-w*2.,max(length(q)-1.,-q.x-.15));
      float t=clamp((.3-p.x)/1.25,0.,1.), th=0.;
      for(int i=-1;i<=1;i++){ float y=float(i)*.26*flap+.11*sin(p.x*7.+flap*9.+float(i)*2.)*t; th=max(th,smoothstep(w,0.,abs(p.y-y)-.02)); }
      th*=step(p.x,.3)*(1.-t);
      body=max(bell*.75,th*.8); light=bell*smoothstep(.3,1.,length(q))*1.2+th*.6+exp(-dot(p-vec2(.45,0.),p-vec2(.45,0.))*14.)*.7; }
    m=mix(dot_,body,near); core=mix(dot_*.6,light,near); }
  float a=m*vA;
  // in a pale medium light cannot be added, so each one turns into its own deep colour, as if inked
  gl_FragColor=vec4(vCol*a*(1.-.65*uPale)+vGlow*core*vA*(1.-.45*uPale), min(1.,a*mix(.9,1.6,uPale)));
}
`

const DRIFT = /* glsl */`
uniform float uBox,uDepthBand,uSize; uniform vec2 uFrom,uTo;
void main(){
  float edge; vec3 p=wrapBox(aSeed.xyz,uBox,edge);
  p+=swirl(p,uTime*(.8+.4*bSeed.w));
  ringPush(p);                                   // the stroke pushes, it does not light
  float wake=wakeAt(p), inBeam=beam(p), dist=distance(p,cameraPosition);
  float band=smoothstep(uFrom.x,uFrom.y,dist)*(1.-smoothstep(uTo.x,uTo.y,dist));
  // thinned when something else is being looked at
  float thin=mix(.45,1.05,smoothstep(.1,.7,uCrowd)), here=1.-smoothstep(thin-.08,thin,aSeed.w);
  float alpha=edge*band*here*clearView(p);
  if(alpha<.004){gl_Position=vec4(2.,2.,2.,1.); return;}
  vec3 hue=mediumHue(fract(bSeed.x*3.7));
  hue=mix(hue,reef(bSeed.x),smoothstep(.55,.95,wake)*step(.7,bSeed.w)*(1.-uMedW.y));
  vForm=kindOf(aSeed.w/1.05); vShape=uDepthBand>1.5?0.:5.;
  float radius=uSize*(.7+.6*bSeed.z);
  // paper and scales turn over slowly, showing their thin edge; seeds and towns only lean
  float flat_=clamp(1.-abs(vForm-1.5),0.,1.);
  float squash=mix(1.,.14+.86*abs(sin(uTime*(.18+.3*bSeed.w)+bSeed.y*31.)),flat_);
  float turn=bSeed.y*6.283+uTime*(bSeed.z-.5)*.24;
  if(vForm>2.5) turn=sin(uTime*.2+bSeed.y*9.)*.35;                      // a town keeps roughly upright, its own up
  vec3 lit=hue*moteLight(p,inBeam)*.55;
  float breathe=.85+.15*sin(uTime*(.4+bSeed.z*.5)+bSeed.w*40.);
  vCol=seaFog(mix(lit,vec3(.75,.8,.85)*moteLight(p,inBeam),uDepthBand>1.5?.6:.1),p);
  vGlow=seaFade(hue*(.55+.9*wake+.7*inBeam)*breathe*(uDepthBand>1.5?.35:1.),p);
  place(p,radius,alpha*(uDepthBand>1.5?.55:.95),squash,turn);
}
`

const SPAWN = /* glsl */`
uniform vec4 uPlace[6]; uniform float uPlaces; uniform vec4 uMeet;
vec3 ball(float u,float v){float z=u*2.-1., a=v*6.283; return vec3(cos(a)*sqrt(1.-z*z),z,sin(a)*sqrt(1.-z*z));}
void main(){
  float vent=floor(aSeed.x*48.);
  vec4 k=fract(sin(vec4(vent*12.9898+4.1,vent*78.233+1.7,vent*39.425+2.9,vent*3.17+.5))*43758.5453);
  vec3 base, out_; float reach=1., wide=1.;
  vec3 wander=ball(k.x,k.y);
  if(uPlaces>.5){                      // a patch of one world's skin
    int i=int(mod(vent,uPlaces)); vec4 w=uPlace[i];
    out_=wander; base=w.xyz+out_*w.w*.97; wide=1.+w.w*.07; reach=1.+w.w*.06;
  } else {                             // open space: seeds of light loosed from nothing, any way
    const float L=30.;
    vec3 rel=mod(k.xyz*L-cameraPosition,L)-L*.5; vec3 e=1.-smoothstep(vec3(L*.36),vec3(L*.49),abs(rel));
    base=cameraPosition+rel; out_=ball(k.z,k.w); reach=e.x*e.y*e.z;
  }
  float fadeEdge=uPlaces>.5?1.:reach; if(uPlaces>.5) wide*=1.; else reach=1.;
  if(uMeet.w>.05&&mod(vent,3.)<.5){ base=uMeet.xyz; out_=wander; wide=2.5; reach=1.6; }   // where two worlds touch
  float wake=wakeAt(base);
  float on=smoothstep(.46+.3*k.w,.66+.3*k.w,wake);
  if(on<.01){gl_Position=vec4(2.,2.,2.,1.); return;}
  float petals=step(fract(k.z*7.3),.4);
  float ph=fract(uRise*(petals>.5?.05:.075)*(.8+.4*aSeed.y)+aSeed.z);
  vec3 t1=normalize(cross(out_,vec3(.31,.11,.94))), t2=cross(out_,t1);
  float a=aSeed.w*6.283+ph*(petals>.5?5.:2.)+k.w*6.;
  float spread=(.12+ph*ph*1.3)*wide*sqrt(bSeed.x);
  vec3 p=base+(t1*cos(a)+t2*sin(a))*spread+out_*ph*(petals>.5?9.:6.5)*reach;
  p+=swirl(p,uTime)*ph*1.6;
  ringPush(p); float inBeam=beam(p);
  float fade=smoothstep(0.,.07,ph)*(1.-smoothstep(.65,1.,ph))*fadeEdge*on*clearView(p)*mix(.6,1.,uCrowd);
  float radius, alpha, squash=1.;
  vec3 col=k.w<.34?vec3(1.,.2,.42):k.w<.67?vec3(1.,.45,.08):vec3(.75,.25,1.);
  if(k.z>.7) col=vec3(.1,.85,.9);
  col=mix(col,vec3(1.,.75,.4),bSeed.w*.35);
  if(petals>.5){ vShape=1.; radius=.03+.04*bSeed.y*bSeed.y; squash=.35+.65*abs(sin(uTime*(.3+.4*bSeed.z)+bSeed.w*30.)); alpha=.95; }
  else { vShape=5.; vForm=kindOf(fract(bSeed.x*7.3)); radius=.025+.035*bSeed.y*bSeed.y; alpha=.9; }
  vec3 far=exp(uAbsorb*min(distance(p,cameraPosition),20.)*.8); // rose and gold must survive the blue
  vCol=seaFog(col*moteLight(p,inBeam)*.6,p); vGlow=seaFade(col*(.9+1.1*inBeam)*(petals>.5?.45:1.),p)*far;
  place(p,radius,alpha*fade,squash,bSeed.w*6.283+ph*3.*(bSeed.z-.5));
}
`

export function createDust(ctx) {
  const {THREE, water, post, quality, random} = ctx
  const shared = {...water.uniforms, uFlow: {value: new THREE.Vector3()}, uRise: {value: 0}, uView: {value: new THREE.Vector2()},
    uRing: {value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1e9))}, uRingAxis: {value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 0))},
    uMedW: {value: new THREE.Vector4(1, 0, 0, 0)}, uStage: {value: new THREE.Vector4(0, 0, 0, 1)}, uHall: {value: new THREE.Vector4()}, uCrowd: {value: .5}}
  post.fit((w, h) => shared.uView.value.set(w, h))
  const object = new THREE.Group(), owned = []
  const plane = new THREE.PlaneGeometry(2, 2)
  const layer = (body, count, own = {}, group) => {
    const geo = new THREE.InstancedBufferGeometry(), a = new Float32Array(count * 4), b = new Float32Array(count * 4)
    geo.index = plane.index; geo.setAttribute("position", plane.attributes.position)
    for (let i = 0; i < count; i++) for (let j = 0; j < 4; j++) { a[i * 4 + j] = random(); b[i * 4 + j] = random() }
    if (group) for (let i = 0; i < count; i++) a[i * 4 + 3] = group(i)
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute("bSeed", new THREE.InstancedBufferAttribute(b, 4))
    geo.instanceCount = count
    const mat = new THREE.ShaderMaterial({uniforms: {...shared, ...own}, vertexShader: water.glsl + heartGLSL(water) + HEAD + body, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor})
    geo.userData.whole = count; const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 20
    object.add(mesh); owned.push(geo, mat); return mesh
  }
  const n = x => Math.round(x * quality.amount)
  // Three clear depths: things to look at close, shapes behind them, a fine far dust.
  const drift = (band, box, count, size, from, to) => layer(DRIFT, count, {uDepthBand: {value: band}, uBox: {value: box}, uSize: {value: size}, uFrom: {value: new THREE.Vector2(...from)}, uTo: {value: new THREE.Vector2(...to)}})
  drift(0, 15, n(520), .09, [1.2, 2.4], [6, 8])
  drift(1, 30, n(1500), .062, [6, 8], [13, 16])
  drift(2, 46, n(3600), .03, [13, 17], [19, 23])
  const worlds = {uPlace: {value: Array.from({length: 6}, () => new THREE.Vector4())}, uPlaces: {value: 0}, uMeet: {value: new THREE.Vector4()}}
  const spawn = layer(SPAWN, n(3000), worlds), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  const places = []
  const towns = createTowns(ctx, shared, plane); object.add(towns.object)
  const current = new THREE.Vector3(), axis = new THREE.Vector3(), tilt = new THREE.Vector3(), surge = new THREE.Vector3()
  let slot = 0, last = 0, rang = -9, drummed = -99, big = -99, rose = 0, push = 0
  const num = x => Number.isFinite(x) ? x : 0 // what is no number is no hit
  const shed = (lead, t, strength, a = lead.forward) => { const at = shared.uRing.value[slot]; axis.copy(a)
    at.set(lead.position.x - axis.x * .45, lead.position.y - axis.y * .45, lead.position.z - axis.z * .45, t)
    shared.uRingAxis.value[slot].set(axis.x, axis.y, axis.z, strength); slot = (slot + 1) % 4 }
  return {
    object,
    // What the worlds shed rises from their skins. Where nothing is awake, or none of these worlds is before the lens, no seed of it is drawn.
    draw({camera, life}) {
      const many = Math.min(1, (water.arc?.many ?? 1) * .85 + .15); for (const m of object.children) if (m.geometry?.userData.whole) m.geometry.instanceCount = Math.round(m.geometry.userData.whole * many) // the song's arc thins them out; the seeds have no order, so they go everywhere alike
      const u = water.uniforms, wave = u.uWave.value.w < 0 ? 0 : u.uWaveFade.value, m = worlds.uMeet.value, k = worlds.uPlaces.value
      lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      const near = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return lens.intersectsSphere(ball) }
      let some = Math.max(u.uLife.value, wave) > .46
      if (some && k > 0) { some = m.w > .05 && near(m.x, m.y, m.z, 26); for (let i = 0; !some && i < k; i++) { const w = worlds.uPlace.value[i]; some = near(w.x, w.y, w.z, w.w * 1.7 + 16) } }
      spawn.visible = some || !spawn.layers.mask
    },
    step(frame) {
      const {t, dt, life, lead} = frame, music = frame.music ?? {}
      const m = water.medium, st = water.stage
      if (m) shared.uMedW.value.set(m.night, m.white, m.gold, m.violet)
      if (st && st.focus !== "lead") { shared.uStage.value.set(st.x, st.y, st.z, st.radius); shared.uCrowd.value = st.crowd }
      else { shared.uStage.value.set(lead.position.x, lead.position.y, lead.position.z, 1.6); shared.uCrowd.value = st?.crowd ?? .6 }
      const hall = water.temple; if (hall?.on) shared.uHall.value.set(hall.normal.x, 0, hall.normal.z, Math.min(1, hall.k * 1.5)); else shared.uHall.value.w = 0
      towns.step(frame)
      if (water.places && frame.n % 30 === 1) { // the worlds around the viewer shed life
        const at = frame.camera.position, n = water.places(at.x, at.y, at.z, 40, places) // nearest first; the array is reused, the count says how much is current
        worlds.uPlaces.value = Math.min(6, typeof n === "number" ? n : places.length)
        for (let i = 0; i < worlds.uPlaces.value; i++) worlds.uPlace.value[i].set(places[i].x, places[i].y, places[i].z, places[i].radius)
      }
      const meet = water.meet
      if (meet && typeof meet === "object") worlds.uMeet.value.set(meet.x, meet.y, meet.z, meet.k)
      current.set(.11 + .07 * Math.sin(t * .09), .025 * Math.sin(t * .13) - .018, .09 * Math.cos(t * .07))
      // The snare gives the whole near water one shove along its current, at once, that runs out in a third of a second. It never waits for a clock.
      const snare = !ctx.reduced && num(music.hitSnare) > .45 ? num(music.hitSnare) : 0
      if (snare && t - drummed > .12) push = Math.max(push, 1.6 * Math.min(1, snare)); surge.copy(current).normalize().multiplyScalar(push); push *= Math.exp(-dt * 7)
      shared.uFlow.value.addScaledVector(current, dt * (.6 + 1.1 * life)).addScaledVector(surge, dt)
      shared.uRise.value += dt * (.6 + .8 * life)
      // The ring in the water waits for the kick: once the last one has had its time, the next real kick sheds it from the bell. Drums come
      // unevenly, so no clock is guessed. Without drums, or with less motion, the stroke of the bell sheds it, as it always did.
      const kick = !ctx.reduced && music.beat && num(music.hitKick) > .45, drums = !ctx.reduced && t - drummed < 2.5
      if (kick && t - rang > 1.1) { rang = drummed = t; shed(lead, t, .75 + .55 * life) }
      else if (kick) drummed = t
      else if (!drums && last < .22 && lead.pulse >= .22 && t - rang > 2.2) { rang = t; shed(lead, t, .6 + .55 * life) } // four at most are in the water, and quick strokes must not hide the bell behind them
      last = lead.pulse
      // The song's big moment, and only then: four rings at once, leaning out from the bell like the petals of a crown.
      const release = num(music.release)
      if (!ctx.reduced && release > .5 && rose <= .5 && t - big > 8) { big = rang = t
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; tilt.set(Math.cos(a), Math.sin(a), 0); tilt.crossVectors(lead.forward, tilt); if (tilt.lengthSq() < 1e-4) tilt.set(1, 0, 0); tilt.normalize().multiplyScalar(.7).add(lead.forward).normalize(); shed(lead, t, 1.1, tilt) } }
      rose = release
    },
    dispose() { towns.dispose(); for (const o of owned) o.dispose(); plane.dispose() },
  }
}
