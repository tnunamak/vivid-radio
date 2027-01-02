// The form of the white bird, in two shapes at once: lying down it is a land of soft hills, standing up it is a bird. Every feather, the back, the footprints and the person know both places.
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
uniform float uScale,uSeaOwn,uSeaOpen,uGoneK;
// From outside, the land inside is seen only through the gate: a widening way behind it, opening as she comes in, closing to a lit core as she leaves
float tunnel(vec3 P){ vec3 Q=P*uScale; float d=max(34.-Q.z,0.); float open_=mix(1.,9.,uSeaOwn*uSeaOwn)*(1.-.82*uGoneK);
  vec2 h=vec2(3.5+d*.20,4.5+d*.14)*open_,q=abs(Q.xy-vec2(0.,8.-d*.04))/h; return 1.-smoothstep(.92,1.02,max(q.x,q.y)); }
`
export const HILLS = 6, SPINE = 14
const LAND = /* glsl */`
uniform vec4 uHill[${HILLS}]; uniform float uHigh[${HILLS}],uOpen,uTime,uLift,uWide;
// height of the hills, and how it leans: (height, d/dx, d/dz)
vec3 hills(vec2 p){ vec3 r=vec3(.05*sin(p.x*.9+p.y*.5),.045*cos(p.x*.9+p.y*.5),.025*cos(p.x*.9+p.y*.5));
  for(int i=0;i<${HILLS};i++){ vec4 h=uHill[i]; vec2 d=(p-h.xy)/h.zw; float e=uHigh[i]*exp(-dot(d,d)); r+=vec3(e,-2.*e*d/h.zw); } return r; }
vec3 upOf(vec3 h){ return normalize(vec3(-h.y,1.,-h.z)); }
`
const BACK = /* glsl */`
uniform vec4 uSpine[${SPINE}]; uniform float uLandZ[${SPINE}];
vec4 cat(vec4 a,vec4 b,vec4 c,vec4 d,float f){ return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
void spine(float t,out vec4 c,out float z){ float k=clamp(t,0.,1.)*${SPINE - 1}.; int n=int(min(floor(k),${SPINE - 2}.)); float f=k-float(n); int a=n>0?n-1:0,d=n<${SPINE - 2}?n+2:${SPINE - 1};
  c=cat(uSpine[a],uSpine[n],uSpine[n+1],uSpine[d],f); z=mix(uLandZ[n],uLandZ[n+1],f); }
// a place on the back: g across (-1..1, all the way round), t from the tail to the beak
void back(vec2 g,out vec3 P,out vec3 N,out float o){
  vec4 c,c2; float z,z2; spine(g.y,c,z); spine(g.y+.004,c2,z2); vec3 T=c2.xyz-c.xyz; if(g.y>.995){spine(g.y-.004,c2,z2);T=c.xyz-c2.xyz;} T/=max(length(T),1e-5);
  vec3 X=normalize(cross(T,vec3(0.,.857,.515))),U=cross(X,T); float a=g.x*3.14159;
  vec3 O=X*sin(a)+U*cos(a),B=c.xyz+O*max(c.w,.004); float x=sign(g.x)*pow(abs(g.x),1.6)*20.; vec3 h=hills(vec2(x,z));
  float neck=ss(.40,.56,g.y),soon=.20*neck+.45*(1.-ss(.0,.10,g.y)),ax=mix(abs(g.x),.5,neck); o=ss(.45-.40*ax-soon*.9,1.80-.45*ax-soon,uOpen); P=mix(vec3(x,h.x-.03,z),B,o); N=normalize(mix(upOf(h),O,o)); }
`
export const BACK_VERT = NOISE + LAND + BACK + /* glsl */`
varying vec3 vP,vN; varying vec2 vG; varying float vO,vHigh;
void main(){ vG=position.xy; back(vG,vP,vN,vO); gl_Position=projectionMatrix*viewMatrix*vec4(vP*uScale,1.); vHigh=gl_Position.y/gl_Position.w*.5+.5; }`

// who: side, kind, place along the arm, a number of its own.  lie: where it lies as snow x z, half width, length.  fly: half width, length, height over the arm, when it goes
export const FEATHER_VERT = NOISE + LAND + /* glsl */`
attribute vec4 who,lie,fly;
uniform vec3 uBone[4],uChord; uniform float uFlex;
varying vec3 vP,vN,vD; varying vec2 vUV; varying vec4 vWho; varying float vO,vHigh;
void main(){
  float u=position.x,v=position.y,side=who.x,kind=who.y,s=who.z,own=who.w;
  float o=ss(fly.w,fly.w+1.35,uOpen);
  // as snow: laid down over the hill, its end towards us and a little higher than the next one
  float e=max(v-.45,0.)/.55,round=sqrt(max(1.-e*e,0.)); vec2 q=vec2(lie.x*uWide+u*lie.z*uWide*mix(.9,1.,v)*mix(1.,round,.96),lie.y+v*lie.w-.12*lie.w*u*u*v);
  vec3 h=hills(q),up=upOf(h); float rise=(.035+.08*uLift)*lie.w*v*v+.016*u*(.3+v)+.02-(kind>4.5?.5:0.); vec3 A=vec3(q.x,h.x,q.y)+up*rise,An=normalize(up+vec3(0.,0.,.05-.35*uLift)*v+vec3(-.05+u*.06,0.,0.));
  // as a wing: it grows from the arm, and the arm is one bent line
  float i=1.-s; vec3 R=i*i*i*uBone[0]+3.*i*i*s*uBone[1]+3.*i*s*s*uBone[2]+s*s*s*uBone[3],T=normalize(i*i*(uBone[1]-uBone[0])+2.*i*s*(uBone[2]-uBone[1])+s*s*(uBone[3]-uBone[2]));
  vec3 C=normalize(uChord-T*dot(uChord,T)),M=normalize(cross(C,T)); float beta=mix(1.85,.06,pow(max(s,0.),1.1))+.05*(own-.5);
  if(kind>4.5){ R=vec3(0.,.02,2.5); T=vec3(1.,0.,0.); C=normalize(vec3(0.,-.12,1.)); M=normalize(cross(C,T)); beta=1.5708-(s-.5)*1.15; }
  if(kind>5.5){ float z=mix(-1.7,2.75,s),k=z-.2,f=k<0.?.085:.057,r=1.-f*k*k,l=-1.7*f*k,a=fly.z; vec3 O=vec3(sin(a),cos(a),0.); R=vec3(0.,.16,z)+O*r; T=vec3(cos(a),-sin(a),0.); C=normalize(vec3(O.xy*l,1.)); M=normalize(cross(C,T)); beta=1.5708; }
  vec3 D=cos(beta)*T+sin(beta)*C,X=normalize(cross(M,D)); float e2=max(v-.5,0.)/.5,w=mix(.42,1.,ss(0.,.45,v))*pow(max(1.-pow(max(e2,0.),2.1),0.),.68),L=fly.y,W=fly.x;
  float bend=(-.10+uFlex*s)*v*v*L+.02*L*sin(uTime*1.7+own*6.28+s*9.)*v*v*s;
  vec3 F=R+D*(v*L)+X*(u*W*w)+M*((kind>5.5?.02+.11*v*L:fly.z)+bend+.13*u*W-.10*W*u*u),Fn=normalize(M-D*(2.*bend/L)+X*(.20*u-.13));
  if(kind>5.5)Fn=normalize(M+X*.10*u+D*.10*v);
  if(kind!=5.){F.x*=side;Fn.x*=side;D.x*=side;}
  float arc=o*(1.-o); vec3 mid=vec3(side*1.6,2.0,-1.)*arc*(.6+.8*s);
  vP=mix(A,F,o)+mid; vN=normalize(mix(An,Fn,o)); vD=D; vUV=vec2(u,v); vWho=who; vO=o;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP*uScale,1.); vHigh=gl_Position.y/gl_Position.w*.5+.5;
}`

// snow that the wings lose, and in the quiet hour a few flakes.  what: across, height, along, a number of its own
export const SNOW_VERT = NOISE + /* glsl */`
attribute vec4 what; uniform float uFlown,uTime,uOpen,uLit,uTall,uPowder; varying float vA; varying float vWarm; varying vec3 vP;
void main(){ float f=fract(what.z+uFlown*(.05+.03*what.w)),still=1.-uLit; vec3 a=vec3((what.x-.5)*9.,3.6-4.2*fract(what.y+uTime*.022*(.6+what.w)),mix(3.5,-9.,what.z)); a.x+=.25*sin(uTime*.4+what.w*40.);
  float side=what.x<.5?-1.:1.,r=fract(what.x*2.); vec3 b=vec3(side*(.9+5.6*r)+.5*sin(uTime*.5+what.w*30.)*f,-1.6+(1.+7.5*r*r)*what.y-3.2*f*f,-2.+15.*f);
  vP=mix(a,b,uLit); vec4 p=viewMatrix*vec4(vP*uScale,1.); gl_Position=projectionMatrix*p; float size=mix(.018,.030+.045*uPowder,uLit)*(.5+what.w)*uScale; gl_PointSize=clamp(size*uTall*1.18/max(-p.z,.1),1.2,9.);
  vA=mix(.50*ss(0.,.1,fract(what.y+uTime*.022*(.6+what.w)))*step(what.w,.35),ss(0.,.12,f)*(1.-ss(.55,1.,f))*(.35+.65*uPowder),uLit)*ss(1.5,4.,-p.z); vWarm=uLit*ss(0.,5.,b.y); }`
// small birds far ahead.  what: place behind the first one, a number of its own
export const FLOCK_VERT = NOISE + /* glsl */`
attribute vec3 what; uniform float uTime,uFlock; uniform vec3 uFlockAt; varying float vA; varying vec3 vP;
void main(){ float beat=sin(uTime*5.2+what.z*6.28+what.x),w=abs(position.x); vec3 P=uFlockAt+vec3(what.x*.62+.10*sin(uTime*.5+what.z*9.),-.10*what.y+.12*sin(uTime*.7+what.z*20.),.62*what.y); P+=.27*vec3(position.x*(1.-.22*abs(beat)),w*(.45*beat+.10)+position.y*.10,position.z*.5); vA=uFlock; vP=mix(uFlockAt,P,.2+.8*uFlock); gl_Position=projectionMatrix*viewMatrix*vec4(vP*uScale,1.); }`

// the way the person goes: across for every t
const PATH = /* glsl */`float way(float t){ float k=t*13.; return .15*sin(k*1.45-3.15)*(1.-smoothstep(2.6,5.4,k))*.8+.012; }`
export const PRINT_VERT = NOISE + LAND + BACK + PATH + /* glsl */`
attribute vec2 step2; uniform float uWalk; varying vec2 vUV; varying float vA,vO; varying vec3 vP;
void main(){ float t=step2.x,foot=step2.y; vec3 N,Q,M; float q; back(vec2(way(t+.004),t+.004),Q,M,q); back(vec2(way(t),t),vP,N,vO); vec3 F=normalize(Q-vP),X=normalize(cross(F,N)); vP+=N*.014+X*(foot*.042+position.x*.030)+F*position.y*.052; vUV=position.xy; vA=ss(0.,.002,uWalk-t); gl_Position=projectionMatrix*viewMatrix*vec4(vP*uScale,1.); gl_Position.z-=.002*gl_Position.w; }`
export const MAN_VERT = NOISE + LAND + BACK + PATH + /* glsl */`
uniform float uWalk,uManSize; varying vec2 vUV; varying float vO; varying vec3 vP;
void main(){ vec3 P,N; back(vec2(way(uWalk),uWalk),P,N,vO); vP=P; vec4 p=viewMatrix*vec4((P+N*.01)*uScale,1.); p.xy+=vec2(position.x*1.3,position.y*1.0+.96)*uManSize*.5; vUV=vec2(position.x*1.3,position.y+.96); gl_Position=projectionMatrix*p; gl_Position.z-=.004*gl_Position.w; }`

// The bird as she is met from the sea, in the sea's own metres: asleep, round as a snowy hill, neck laid back and head under the lifted wing,
// the gate the warm dark place between her breast and that wing's edge. On the way back she glides, wings half open. Parts are told apart for the light.
export function* bird(THREE, random) {
  const pos = [], nor = [], part = [], ix = []
  const put = (g, kind, at, size, turn = [0, 0, 0], bend = null) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size))
    const nm = new THREE.Matrix3().getNormalMatrix(m), base = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3()
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (bend) bend(v); v.applyMatrix4(m); w.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); part.push(kind) }
    const index = g.index.array; for (let i = 0; i < index.length; i++) ix.push(base + index[i]); g.dispose() }
  const ball = (kind, at, size, turn, w = 28, h = 18, bend = null) => put(new THREE.SphereGeometry(1, w, h), kind, at, size, turn, bend)
  // the body, fuller at the breast, narrower to the tail, with a hollow where the gate goes in
  ball(0, [0, 9, 8], [11, 9, 19], [0, 0, 0], 48, 32, v => { if (v.z < 0) { v.x *= 1 + .22 * v.z; v.y *= 1 + .18 * v.z } if (v.y < -.82) v.y = -.82 - (v.y + .82) * .35 })
  yield; ball(0, [0, 8, 31], [4.7, 5.7, 1.7], [0, 0, 0], 32, 20) // the breast round the gate; the middle of it is the opening, cut by the light
  // the folded wings, long soft rows over her sides; the right one lifted at its front edge, over the gate
  ball(1, [-7, 13.5, 6], [6.5, 2.6, 16], [.04, -.08, .38], 36, 20); yield
  ball(1, [7.5, 15, 12], [6.5, 2.8, 16], [-.06, .10, -.55], 36, 20)
  ball(1, [6, 14.5, 26], [5, 2.2, 7], [-.2, .15, -.5], 28, 16); yield
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 1.5; ball(1, [Math.sin(a) * 9, 10.5 - Math.abs(a) * 2.2, -13 - Math.cos(a) * 3], [1.15, .38, 4.6], [.12, a, 0], 12, 8) } // tail feathers fanned behind
  yield
  // the neck laid back over her shoulder, and the head tucked under the wing
  { const curve = [[1.5, 12, 24], [4, 16, 20], [7, 17.5, 15], [8.5, 15.5, 11]].map(p => new THREE.Vector3(...p)), cat = new THREE.CatmullRomCurve3(curve), seg = 24, rad = 14, base = pos.length / 3
    for (let i = 0; i <= seg; i++) { const t = i / seg, c = cat.getPoint(t), tan = cat.getTangent(t), side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, tan), r = 2.4 - .7 * t
      for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); pos.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); nor.push(d.x, d.y, d.z); part.push(2) } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = base + i * (rad + 1) + j, b = a + rad + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) } }
  yield; ball(3, [8.8, 14.8, 9], [2.4, 2.2, 3.2], [.5, -.4, .15], 28, 18)
  put(new THREE.ConeGeometry(.85, 3.4, 14), 9, [7.6, 13, 6.2], [1, 1, 1], [2.25, 0, .35]) // the beak, pointing down and back in her sleep
  ball(9, [10.7, 15.7, 10.6], [.30, .22, .30], [0, 0, 0], 10, 8) // a shut eye
  yield
  // large soft feathers round the opening, tips outward
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, x = Math.cos(a) * 4.3, y = 8 + Math.sin(a) * 5.3, l = 1.9 + .7 * random()
    ball(4, [x, y, 33.2 - .5 * Math.abs(Math.cos(a))], [.85, l, .45], [-.28, 0, a - Math.PI / 2], 12, 9); if (i % 9 === 8) yield }
  // the warm dark way in, narrowing behind the breast, with lit feathers deep in it
  { const rings = 5, seg = 36, base = pos.length / 3
    for (let i = 0; i <= rings; i++) { const t = i / rings, z = 34 - 13 * t, rx = 3.5 - 1.1 * t, ry = 4.5 - 1.3 * t, cy = 8 - .4 * t
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, x = Math.cos(a) * rx, y = cy + Math.sin(a) * ry; pos.push(x, y, z); nor.push(-Math.cos(a), -Math.sin(a), .25); part.push(5) } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b) } }
  yield; for (const [x, y, z] of [[-2.2, 6, 23], [2.2, 9.5, 23.5], [-1.8, 10, 24], [2.4, 5.8, 24.5], [0, 11, 25]]) ball(6, [x, y, z], [.7, 1.8, .4], [.2, 0, x * .12], 12, 9)
  // somebody in a red coat, a dot on her back; and her feet tucked under her breast
  ball(7, [-2, 18.4, 4], [.55, 1.05, .55], [0, 0, .06], 14, 10); ball(7, [-2.05, 19.85, 4], [.34, .38, .34], [0, 0, 0], 12, 9)
  ball(8, [-3.2, .7, 18], [1.6, .42, 2.7], [.15, .2, 0], 16, 10); ball(8, [3.2, .7, 18], [1.6, .42, 2.7], [.15, -.2, 0], 16, 10); yield
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(ix); return g
}
export const BIRD_VERT = NOISE + /* glsl */`
attribute float aPart; uniform float uTime,uLift;
varying vec3 vP,vN,vLocal; varying float vPart;
void main(){ vec3 P=position; vLocal=position; vPart=aPart; float k=uGoneK;
  P.y+=sin(uTime*.55)*.12*ss(0.,18.,P.y)*(aPart<1.5?1.:.4); // she breathes in her sleep
  if(aPart>0.5&&aPart<1.5){ if(P.x>0.)P.y+=uLift*.9*ss(20.,34.,P.z); float out_=max(abs(P.x)-4.,0.); P.x+=sign(P.x)*out_*.55*k; P.y+=(out_*.38+1.5)*k; P.z-=3.*k; } // the wings half open to glide
  if(aPart>1.5&&aPart<3.5||aPart>8.5){ float f=ss(26.,10.,P.z); P.x*=1.-.55*k*f; P.y+=4.5*k*f; P.z+=7.*k*f; } // the neck rises and the head comes up
  if(aPart>3.5&&aPart<4.5)P.xy=vec2(0.,8.)+(P.xy-vec2(0.,8.))*(1.+.25*k);
  P.y+=1.2*k; vP=P; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
