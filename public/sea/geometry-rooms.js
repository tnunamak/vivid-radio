// Eight rooms that are one room: a true four-dimensional cube, built as worn, living stone.
//
// The building lives on the skin of a ball in four dimensions, where a cube's eight cells are eight equal rooms. solid(q) is
// metres-like distance to its walls there. A turn through the fourth dimension is one 4x4 matrix, and the picture is the
// projection of the solid itself: columns, vaults and windows, not lines. So a room can swallow the others and pass
// through its own window, and every thickness stays true.
//
// The turn always carries the eye's far point from the middle of one room to the next through the middle of a window, so no
// column ever comes near that point and nothing grows without end.
import {FIRM, outline} from "./outline.js"
import {follow, publish, under} from "./figure-parts.js"
import {SLOPE, WINDOWS, solid} from "./geometry-walls.js"
import {meshUpload} from "./gpu-upload.js"
const {sin, cos, abs, max, min, sqrt, hypot, atan2, acos, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const EYE = 1.12, BULGE = .72, SIZE = 18
const R3 = 1 / sqrt(3), R2 = 1 / sqrt(2), R6 = 1 / sqrt(6)
const S4 = new Float64Array(4)
// The projection, and the way back from a point in space to the ball.
const swell = (x, y, z, w) => { const X = x * x, Y = y * y, Z = z * z, W = w * w; return 1 - BULGE + BULGE * .5 / sqrt(sqrt(sqrt(X ** 4 + Y ** 4 + Z ** 4 + W ** 4))) }

const PLACE = /* glsl */`uniform mat4 uTurn4,uBase; 
vec3 fold4(vec4 q){vec4 s=q*q; s*=s; s*=s; vec4 y=uTurn4*(q*(${(1 - BULGE).toFixed(3)}+${(BULGE * .5).toFixed(3)}/pow(dot(s,vec4(1.)),.125))); return (uBase*vec4(y.xyz/(${EYE}-y.w),1.)).xyz;}
vec4 cross4(vec4 a,vec4 b,vec4 c){vec3 k=cross(b.xyz,c.xyz); return vec4(a.w*k+b.w*cross(c.xyz,a.xyz)+c.w*cross(a.xyz,b.xyz),-dot(a.xyz,k));}
`
const LIGHT = /* glsl */`
// What stands behind the lead, seen from here, steps into deep shade, or an orange bell is lost in an orange house. Close by it stands out by its size, and the house keeps its gold.
vec3 yields(vec3 c,vec3 q){ vec3 h=uHeroPos-cameraPosition,d=q-cameraPosition; float D=max(length(h),.1),z=dot(d,h)/D,off=length(d-h*(z/D))*D/max(z,.1),R=.7+.11*D,k=exp(-off*off/(R*R))*smoothstep(-.6,1.6,z-D)*mix(.30,.90,smoothstep(9.,20.,D));
  return mix(c,(dot(c,vec3(.3,.5,.2))*.42+.012)*vec3(.50,.42,1.55),k); }
uniform vec3 uRoom[8],uLamp[8]; uniform float uGlow[8]; uniform float uWake,uPulse;
// Distance takes red first. Something this large keeps part of its colour, or every far wall would be blue.
vec3 carry(vec3 c,vec3 p){float l=min(distance(p,cameraPosition),75.); return c*exp((uAbsorb-uAbsorb.z*.6)*l*.86);}`

// Rooms, by which way their middle lies: +x -x +y -y +z -z +w -w. Stone, then the light that lives inside.
const ROOMS = [[[1., .42, .16], [2.8, .85, .16]], [[.62, .22, .80], [1.5, .34, 2.6]], [[1., .66, .20], [2.9, 1.5, .24]], [[.95, .20, .40], [2.7, .30, .85]],
  [[.34, .58, .44], [.55, 1.35, .62]], [[1., .46, .40], [2.8, .8, .55]], [[1., .72, .46], [2.7, 1.5, .55]], [[.34, .30, .90], [.6, .45, 2.8]]]

export function createRooms(ctx) {
  const {THREE, water, quality, random, make} = ctx
  const detail = quality.detail, ROUND = 8 * Math.round(18 * (detail < 1 ? .6 : 1)), DEEP = Math.round(28 * (detail < 1 ? .6 : 1))
  const ph = Array.from({length: 12}, () => random() * TAU)

  const turn = new THREE.Matrix4(), base = new THREE.Matrix4()
  const own = {uTurn4: {value: turn}, uBase: {value: base}, uRoom: {value: ROOMS.map(r => new THREE.Vector3(...r[0]))}, uLamp: {value: ROOMS.map(r => new THREE.Vector3(...r[1]))}, uGlow: {value: new Array(8).fill(1)}, uWake: {value: .5}, uPulse: {value: 0}, uGrain: {value: grain(THREE, random, make)}}
  const uniforms = {...water.uniforms, ...own}
  const stone = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + PLACE + /* glsl */`attribute vec4 q4,n4,info; varying vec3 p,n; varying vec4 I; varying vec2 st; varying vec3 at3; flat varying int room;
void main(){
  vec4 q=q4; p=fold4(q);
  vec4 m=abs(q)+abs(n4),a=m.x<=min(m.y,min(m.z,m.w))?vec4(1.,0.,0.,0.):m.y<=min(m.z,m.w)?vec4(0.,1.,0.,0.):m.z<=m.w?vec4(0.,0.,1.,0.):vec4(0.,0.,0.,1.);
  a=normalize(a-q*dot(a,q)-n4*dot(a,n4)); vec4 b=cross4(q,n4,a); const float e=.004;
  n=cross(fold4(q+a*e)-p,fold4(q+b*e)-p); if(dot(n,fold4(q+n4*e)-p)<0.)n=-n; n=normalize(n);
  I=info; st=uv; room=int(info.z+.5); at3=room<2?q.yzw:room<4?q.xzw:room<6?q.xyw:q.xyz; at3/=room<2?abs(q.x):room<4?abs(q.y):room<6?abs(q.z):abs(q.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform sampler2D uGrain; uniform mat4 uBase; varying vec3 p,n; varying vec4 I; varying vec2 st; varying vec3 at3; flat varying int room;
// Vast things need one lit edge and one deep shadow: the whole form shades itself, not only each surface.
vec3 vast(vec3 L,vec3 alb,vec3 N,vec3 V,vec3 q){ float side=dot(N,uSun),over=smoothstep(-.85,.55,dot(q,uSun)+.25*side),lit=smoothstep(-.35,.75,side); vec3 dark=mix(vec3(.20,.13,.36),vec3(.42,.40,.62),uPale);
  L*=mix(mix(dark,vec3(1.),.14),vec3(1.),over*mix(.35,1.,lit)); return L+(alb*.5+.25)*uSunColor*pow(clamp(1.-abs(dot(N,V)),0.,1.),2.5)*smoothstep(.05,.7,side)*over*.55; }
vec4 skin(vec3 x,vec3 w){return texture2D(uGrain,x.yz)*w.x+texture2D(uGrain,x.zx)*w.y+texture2D(uGrain,x.xy)*w.z;}
vec4 skin(vec3 x,vec3 w,float k,inout vec3 rise){ vec4 a=texture2D(uGrain,x.yz),b=texture2D(uGrain,x.zx),c=texture2D(uGrain,x.xy);
  rise+=k*${(SLOPE * 2).toFixed(1)}*(vec3(0.,a.gb-.5)*w.x+vec3(b.b-.5,0.,b.g-.5)*w.y+vec3(c.gb-.5,0.)*w.z); return a*w.x+b*w.y+c*w.z; }
// The cuts in the stone. None is drawn thinner than the picture can hold, or it comes out as a string of beads.
float carved(float t,float f,vec2 foot,out float carve,out float leaf){
  float w=1.6*foot.x,cut=abs(fract(t*9.)-.5),block=abs(fract(f*56.)-.5),joint=1.-.5/(1.+foot.y*foot.y*9.)*(1.-smoothstep(.0,max(.05,2.5*foot.y),.5-block)),roll=smoothstep(.0,max(.22,22.*foot.x),.5-cut);
  leaf=smoothstep(.0235+max(.0115,w),.0235-max(.0115,w),abs(t-abs(sin(f*6.2831853*28.))*.05-.36))+smoothstep(.014+max(.006,w),.014-max(.006,w),length(vec2((fract(f*56.+.5)-.5)*.11,t-.385)));
  carve=mix(roll,1.,smoothstep(.285-max(.015,w),.285+max(.015,w),t)*smoothstep(.60+max(.02,w),.60-max(.02,w),t))*mix(joint,1.,smoothstep(.315-max(.015,w),.315+max(.015,w),t)); return (carve-1.)*.22+min(leaf,1.)*.22; }
void main(){
  vec3 V=normalize(cameraPosition-p),N=normalize(n),rise=vec3(0.);
  vec3 dx=dFdx(p),dy=dFdy(p),G=cross(dx,dy); G*=dot(G,V)<0.?-1.:1.; if(dot(N,G)<0.)N=-N; // solid all through, so what is seen always faces us
  vec3 w=abs(normalize(cross(dFdx(at3),dFdy(at3))+1e-9)); w=pow(w,vec3(4.)); w/=w.x+w.y+w.z;
  vec4 A=skin(at3*1.9,w,1.9*.65,rise),B=skin(at3*6.7+.3,w,6.7*.35,rise); float h=A.r*.65+B.r*.35;
  // carving: rolls that follow the arch, the joints of its stones, and a running leaf cut into the flat of the wall
  float t=st.y,f=st.x,ft=fwidth(t),leaf=0.,carve=1.,sharp=clamp(1.5-ft*22.,0.,1.); vec2 foot=vec2(ft,min(fwidth(f),fwidth(fract(f+.5)))*56.);
  float cuts=carved(t,f,foot,carve,leaf)*sharp; h=mix(.5,h,.62)+cuts; rise*=.62;
  // relief from the height itself, by how it changes across the picture: asked of the formula one pixel on, never of the neighbours
  float c1,l1,cx=carved(t+dFdx(t),f+dFdx(f),foot,c1,l1)*sharp-cuts,cy=carved(t+dFdy(t),f+dFdy(f),foot,c1,l1)*sharp-cuts;
  vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*((dot(rise,dFdx(at3))+cx)*r1+(dot(rise,dFdy(at3))+cy)*r2); N=normalize(abs(det)*N-g*.30*clamp(1.6-length(fwidth(at3))*60.,0.,1.));
  float crack=smoothstep(.34,.16,h)*.2+(1.-carve)*.20*sharp,ao=clamp(I.x,0.,1.)*(1.-.55*crack);
  vec3 stone1=uRoom[room],lamp=uLamp[room];
  float lichen=smoothstep(.30,.95,A.a*.8+B.a*.35+.2*I.x-.12*I.w);
  vec3 alb=mix(vec3(1.,.78,.60),vec3(1.,.54,.50),smoothstep(.35,.7,A.a)); alb=mix(alb,stone1*1.15,.30+.38*lichen)*mix(.66,1.08,clamp(h,0.,1.)); alb*=mix(.5,1.,ao);
  vec3 L=seaLight(alb,N,V,p,.0,ao);
  L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.55); // the stone keeps its own colour in blue light
  L=vast(L,alb,N,V,(p-uBase[3].xyz)/25.);
  // it is lived in: leaf shaped windows by the hundred in the columns, some asleep
  { vec2 u=(w.x>.5?at3.yz:w.y>.5?at3.zx:at3.xy)*vec2(26.,17.); u+=.35*sin(u.yx*1.3+float(room)); float px=fwidth(u.x)+fwidth(u.y); vec2 id=floor(u); u=fract(u)-.5; vec3 e=fract(sin(vec3(dot(id,vec2(41.3,289.1)),dot(id,vec2(113.5,71.9)),dot(id,vec2(17.7,157.3)))+float(room)*2.1)*4375.85);
    float big=mix(.5,1.15,e.y); u=(u-.25*(e.yz-.5))*vec2(.36,.52)/big; float body=smoothstep(.012+px*.35,-.008,length(vec2(abs(u.x)+.11,u.y))-.165)*smoothstep(.60,.68,t)*smoothstep(1.6,.5,px); L*=1.-.35*body;
    L+=body*step(.62,e.x)*mix(vec3(3.2,1.25,.32),vec3(2.6,.55,.75),step(.9,e.x))*(.14+1.0*uWake*(.5+.5*e.z)+.35*uPulse); }
  float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.); L+=mix(vec3(.9,.25,.5),vec3(.3,.5,1.),A.a)*rim*.16*ao*dot(L,vec3(.4));
  L+=min(leaf,1.)*sharp*lamp*(.05+.30*uWake+.4*uPulse)*uGlow[room];
  L+=(alb+.06)*lamp*uGlow[room]*(.12+.24*uWake+.30*uPulse)*(.03+I.y*I.y*I.y)*ao; // the lamp lights the depth of its room and leaves the walls their shade
  gl_FragColor=vec4(yields(seaFog(carry(L,p),mix(cameraPosition,p,.22)),p),1.);
}`})
  const shape = new THREE.BufferGeometry(), farShape = new THREE.BufferGeometry(), dot = new THREE.BufferAttribute(new Float32Array(3), 3) // empty until the walls are worked out
  for (const g of [shape, farShape]) { g.setAttribute("position", dot); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6) }
  // Let the opening find and warm the flower shader while the stone is being
  // sent to the card. Keep the meshes discoverable while their draw counts wait.
  const petalShape = new THREE.InstancedBufferGeometry()
  petalShape.setDrawRange(0, 0)
  let source = null, upload = null
  const walls = ([q4, n4, info, uv, index, thin]) => {
    for (const [g, list] of [[shape, index], [farShape, thin]]) {
      g.setAttribute("q4", q4); g.setAttribute("n4", n4); g.setAttribute("info", info); g.setAttribute("uv", uv)
      g.setIndex(list)
    }
  }
  make("walls", [ROUND, DEEP, ph], ({pos, nor, info, uv, index, thin}) => {
    const attributes = [pos, nor, info, uv, index, thin].map((array, i) => new THREE.BufferAttribute(array, i < 3 ? 4 : i === 3 ? 2 : 1))
    if (ctx.patient && ctx.pace) source = attributes
    else walls(attributes)
  })
  // ---- a flower lives in every window. Its petals shut the room at night, and fold back when it wakes or when the lead comes near
  const PETALS = detail < 1 ? 26 : 38, pp = [], pi = [], LONG = detail < 1 ? 6 : 8, WIDE = detail < 1 ? 2 : 4
  for (let i = 0; i <= LONG; i++) for (let j = 0; j <= WIDE; j++) pp.push(i / LONG, j / WIDE * 2 - 1, 0)
  for (let i = 0; i < LONG; i++) for (let j = 0; j < WIDE; j++) { const a = i * (WIDE + 1) + j, b = a + WIDE + 1; pi.push(a, b, a + 1, a + 1, b, b + 1) }
  petalShape.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3)); petalShape.setIndex(pi)
  const root = [], inward = [], across = [], mark = []; let window = 0
  for (let A = 0; A < 4; A++) for (let B = A + 1; B < 4; B++) for (const sa of [1, -1]) for (const sb of [1, -1]) {
    const [C, D] = [0, 1, 2, 3].filter(i => i !== A && i !== B), kind = (A * 5 + B * 3 + sa * 2 + sb + 9) % 3, side = random() < .5 ? -1 : 1, off = random(), hue = [0, 1, 0, 2, 0, 3][(A + B * 2 + (sa > 0 ? 1 : 0) + (sb > 0 ? 2 : 0)) % 6]
    for (let i = 0; i < PETALS; i++) { const f = (i + off) / PETALS * TAU, W = WINDOWS[kind](f) + .012, q = [0, 0, 0, 0], n = [0, 0, 0, 0], e = [0, 0, 0, 0]
      q[A] = sa; q[B] = sb; q[C] = W * cos(f); q[D] = W * sin(f); const l = hypot(...q); for (let k = 0; k < 4; k++) q[k] /= l
      n[A] = sa * side * R2; n[B] = -sb * side * R2; e[A] = sa * R2; e[B] = sb * R2; const d = e[A] * q[A] + e[B] * q[B]; let m = 0; for (let k = 0; k < 4; k++) { e[k] -= d * q[k]; m += e[k] * e[k] } for (let k = 0; k < 4; k++) e[k] /= sqrt(m)
      root.push(...q); inward.push(...e); across.push(...n); mark.push(random(), i / PETALS, hue, window) }
    window++ }
  for (const [name, list] of Object.entries({root, inward, across, mark})) petalShape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4))
  petalShape.instanceCount = root.length / 4
  const petal = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + LIGHT + PLACE + /* glsl */`attribute vec4 root,inward,across,mark; varying vec3 p,n; varying vec4 I; varying vec2 st;
vec4 leaf(vec2 u,vec4 side,float open){
  float L=.30*(.42+.62*mark.x*mark.x),s=u.x,a0=open*1.15-.12,k=mix(-.35,1.25+.5*mark.x,open)+1e-3;
  float X=L*(sin(a0+k*s)-sin(a0))/k,Z=L*(cos(a0)-cos(a0+k*s))/k,wide=.066*(.75+.5*mark.x)*pow(max(sin(3.14159*(.16+.80*pow(s,1.15))),0.),.75)*(1.+.035*sin(s*17.+mark.x*30.));
  Z+=(wide*u.y*u.y*.42+.012*sin(s*13.+u.y*4.+mark.x*40.+uTime*.35)*s*abs(u.y)+.006*mark.y)*1.;
  return normalize(root+inward*X+side*(u.y*wide)+across*Z);
}
void main(){
  vec4 side=cross4(root,inward,across); vec3 at=fold4(root); float near=max(smoothstep(15.,5.,distance(at,uHeroPos)),smoothstep(17.,7.,distance(at,cameraPosition)));
  float w=smoothstep(mark.x*.35,.45+mark.x*.4,uWake),open=clamp(max(w*.86,near)+.05*sin(uTime*.4+mark.w*2.+mark.y*6.)+.07*uPulse*w,0.,1.05);
  vec2 u=position.xy; vec4 q=leaf(u,side,open); p=fold4(q); float e=.02;
  n=cross(fold4(leaf(u+vec2(e,0.),side,open))-p,fold4(leaf(u+vec2(0.,e),side,open))-p); n/=max(length(n),1e-9);
  I=vec4(open,mark.xz,w); st=u; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`, fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n; varying vec4 I; varying vec2 st; uniform sampler2D uGrain; uniform mat4 uBase;
float fanOf(float s,float v){return abs(v)*(3.2+1.4*s)-s*5.5;} float forkOf(float s,float v){return abs(v)*13.-s*19.+sin(s*23.+v*14.)*.3;}
float veined(float s,float v,float fw,float w2){ float vd=abs(fract(fanOf(s,v)+.12*sin(s*31.+v*9.))-.5);
  return smoothstep(.10+fw,.02,vd)*min(1.,.35/fw)*(.35+.65*abs(v))+.45*smoothstep(.16+w2,.02,abs(fract(forkOf(s,v))-.5))*min(1.,.3/w2); }
float puffed(float s,float v,float fw,float w2){return (1.-veined(s,v,fw,w2)*.8)*.12+.15*sin(s*8.+v*v*3.+I.y*6.);}
void main(){
  vec3 V=normalize(cameraPosition-p),N=normalize(n); N*=dot(N,V)<0.?-1.:1.; float s=clamp(st.x,0.,1.),v=st.y;
  vec3 a=I.z<.5?vec3(.92,.05,.24):I.z<1.5?vec3(1.,.24,.08):I.z<2.5?vec3(.50,.08,.72):vec3(1.,.50,.08),b=I.z<.5?vec3(1.,.50,.42):I.z<1.5?vec3(1.,.66,.30):I.z<2.5?vec3(1.,.36,.62):vec3(1.,.80,.42);
  // veins leave the midrib and fork toward the edge
  float fw=fwidth(fanOf(s,v))+1e-4,w2=fwidth(forkOf(s,v))+1e-4,vein=veined(s,v,fw,w2),mid=exp(-v*v*60.)*(1.-s),spot=smoothstep(.60,.72,texture2D(uGrain,vec2(v*.7+I.y*5.,s*1.7)).a);
  a*=mix(vec3(1.),vec3(.8,.55,1.25),I.y); vec3 alb=mix(a,b,smoothstep(.35,1.1,s+.12*v*v)); alb*=1.-.15*vein*smoothstep(1.,.3,s)-.18*mid; alb*=.80+.42*texture2D(uGrain,vec2(v*.5,s*1.2)+I.y).r; alb=mix(alb,a*a*.7,spot*smoothstep(.6,.1,s)*.7);
  vec2 steep=(texture2D(uGrain,vec2(v*.35+I.y,s*.9)).gb-.5)*${(SLOPE * 2).toFixed(1)}*.35*vec2(.35,.9); float puff=puffed(s,v,fw,w2),px=puffed(s+dFdx(s),v+dFdx(v),fw,w2)-puff+dot(steep,vec2(dFdx(v),dFdx(s))),py=puffed(s+dFdy(s),v+dFdy(v),fw,w2)-puff+dot(steep,vec2(dFdy(v),dFdy(s))); vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1);
  N=normalize(abs(det)*N-sign(det)*(px*r1+py*r2)*.20);
  float rim=smoothstep(.90,.99,max(abs(v),s)),thick=exp(-v*v*7.)*(1.-s*.7); alb=mix(alb,b,rim*.6);
  vec3 L=seaLight(alb,N,V,p,mix(1.,.35,thick),mix(.30,1.,smoothstep(0.,.5,s))*mix(1.,.72,thick)); L*=1.-.10*vein; L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.45); L+=b*pow(1.-min(abs(dot(N,V)),1.),3.)*(.08+.25*uWake); L*=mix(.34,1.,smoothstep(0.,.75,s))*mix(.72,1.08,I.y)*mix(.30,1.05,smoothstep(-.85,.55,dot((p-uBase[3].xyz)/25.,uSun)+.25*dot(N,uSun))); L+=alb*alb*(.08+.42*uWake+.35*uPulse)*(.08+.55*pow(s,3.))*(.4+.6*I.w)*2.;
  gl_FragColor=vec4(yields(seaFog(carry(L,p),mix(cameraPosition,p,.22)),p),1.);
}`})
  const object = new THREE.Group(), body = new THREE.Mesh(shape, stone); body.frustumCulled = false; const twice = quality.name === "phone" ? mesh => mesh : outline // a phone lays its walls down once, the near ones first: to do it twice costs it more shapes than it saves shade
  object.add(twice(body))
  const flowers = new THREE.Mesh(petalShape, petal); flowers.frustumCulled = false; object.add(outline(flowers))
  const farBody = new THREE.Mesh(farShape, stone); farBody.frustumCulled = false; farBody.visible = false; object.add(twice(farBody))
  const released = mesh => mesh.layers.mask && (!mesh.children.length || mesh.children[0].layers.mask)
  // A dot of the light's near picture is six centimetres wide. The plainer walls lie closer than that to the fine ones.
  if (quality.name === "phone") body.userData.shadowForm = form => farShape.index ? farShape : form; farBody.userData.shadowForm = () => farShape

  const centre = new THREE.Vector3(), spin = new THREE.Quaternion(), one = new THREE.Vector3(SIZE, SIZE, SIZE), rest = new THREE.Matrix4(), step4 = new THREE.Matrix4(), inverse = new THREE.Matrix4(), v = new THREE.Vector4(), p3 = new THREE.Vector3()
  // Stone and petals both start on the unit sphere. The eighth norm of q is
  // least at four equal magnitudes, so swell cannot exceed r. After any turn,
  // sqrt(r²-w²)/(EYE-w) is greatest at w=r²/EYE. Leave room for rounding.
  const r = 1 - BULGE + BULGE * .5 * 4 ** (3 / 8)
  const radius = SIZE * r / sqrt(EYE * EYE - r * r) + .2, bounds = new THREE.Sphere(centre, radius)
  // A sphere wastes most of its width beside a flat wall. Pull each side
  // plane back through fold4. EYE - y.w is positive, so a point can reach
  // the plane only if dot(v, y) >= d * EYE. Before the turn, y is a sum of
  // a unit vector and an eighth-norm unit vector, with the weights in swell.
  // Their greatest dot products are the dual norms 2 and 8/7 respectively.
  const back = new THREE.Matrix4(), lightLens = new THREE.Frustum(), sight = new THREE.Matrix4()
  const reaches = (lens, motion) => {
    if (quality.name !== "phone") return true
    for (let i = 0; i < 4; i++) { // shared sides even when the portal or the light moves the near plane
      const plane = lens.planes[i], d = -plane.distanceToPoint(centre) - (typeof motion === "number" ? motion : motion(plane.normal)) - .2
      if (d <= 0) continue
      p3.copy(plane.normal).transformDirection(inverse).multiplyScalar(SIZE)
      v.set(p3.x, p3.y, p3.z, d).applyMatrix4(back)
      const dual = (abs(v.x) ** (8/7) + abs(v.y) ** (8/7) + abs(v.z) ** (8/7) + abs(v.w) ** (8/7)) ** (7/8)
      if (d * EYE > (1 - BULGE) * v.length() + BULGE * .5 * dual) return false
    }
    return true
  }
  // Only the lens moves with the music. Ask how far the room can sway
  // only if that could bring it back into the picture.
  const inView = lens => {
    bounds.radius = radius
    if (lens.intersectsSphere(bounds) && reaches(lens, 0)) return true
    if (!water.pulse) return false
    const d = centre.distanceTo(water.uniforms.uHeroPos.value)
    const motion = water.pulse.reach(max(0, d - radius), d + radius)
    bounds.radius += motion
    if (!(motion > 0 && lens.intersectsSphere(bounds) && reaches(lens, motion))) return false
    if (!water.pulse.around || quality.name !== "phone") return true
    // That was the most it can sway anywhere, in every direction. Ask what the song does here, on the building's outside and half-way in.
    sway ??= Array.from({length: 52}, () => new THREE.Vector3())
    let k = 0; for (const half of [1, .5]) for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) sway[k++].set(x, y, z).setLength(radius * half).add(centre)
    const push = water.pulse.around(sway); return reaches(lens, n => Math.min(motion, push(n) * 1.2 + .3))
  }
  let sway = null
  // The walls stand in 192 patches. The card gets those that can be in the picture, the near ones first. The answer holds until the lens or the building has moved a little.
  const patches = new Map(), PATCH = 4, looks = new THREE.Frustum(), at4 = new THREE.Vector4(), LEAN = .012, MOVE = .8, SWING = .04, SLIP = SIZE * .25 // SLIP: metres by which a farther patch may be drawn before a nearer one
  const cutUp = source => {
    const thin = source === farShape, q = source.attributes.q4, all = source.index.array, across = thin ? ROUND / 2 : ROUND, down = thin ? Math.ceil(DEEP / 2) : DEEP, list = []
    for (let f = 0; f < 48; f++) for (let k = 0; k < PATCH; k++) {
      const wide = across / PATCH, take = new Uint32Array(wide * down * 6), lo = [9, 9, 9, 9], hi = [-9, -9, -9, -9], points = []
      for (let i = 0; i < down; i++) take.set(all.subarray((f * down * across + i * across + k * wide) * 6, (f * down * across + i * across + (k + 1) * wide) * 6), i * wide * 6)
      for (const v of new Set(take)) { const p = [0, 1, 2, 3].map(c => q.array[v * 4 + c]), w = swell(...p); p.forEach((x, c) => { p[c] = x * w; lo[c] = min(lo[c], p[c]); hi[c] = max(hi[c], p[c]) }); points.push(p) }
      const mid = lo.map((x, c) => (x + hi[c]) / 2); let r = 0; for (const p of points) r = max(r, hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2], p[3] - mid[3])); list.push({take, mid, r: r + LEAN, far: 0})
    }
    return list
  }
  let grown = 1, came = false, first = true // came: it has been drawn in view. first: it stands in the song's first picture and arrives with the sunrise
  let share = 1 // how much of it geometry.js lets stand
  const unfold = () => base.compose(centre, spin, p3.copy(one).multiplyScalar(max(.01, share * grown * grown * (3 - 2 * grown))))
  const trim = camera => {
    if (quality.name !== "phone" || grown < 1 || share < 1) return // while it unfolds, what is in the picture changes all the time: all of it is drawn
    for (const [mesh, source] of [[body, shape], [farBody, farShape]]) {
      if (!mesh.visible || !source.index || !source.drawRange.count) continue
      let p = patches.get(mesh); if (!p) patches.set(mesh, p = {list: cutUp(source), view: under(THREE, source), turn: new THREE.Matrix4().multiplyScalar(9), base: new THREE.Matrix4(), eye: new THREE.Vector3(1e9, 0, 0), planes: Array.from({length: 4}, () => new THREE.Vector3()), motion: 0})
      follow(p.view); mesh.geometry = p.view
      looks.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      const d = centre.distanceTo(water.uniforms.uHeroPos.value), motion = water.pulse?.reach(max(0, d - radius), d + radius) ?? 0, T = turn.elements, eye = camera.position; let leant = 0; for (let i = 0; i < 16; i++) leant += (T[i] - p.turn.elements[i]) ** 2
      if (leant < LEAN * LEAN && motion <= p.motion && motion > p.motion - 3 && p.base.equals(base) && p.eye.distanceTo(eye) < MOVE && p.planes.every((n, i) => n.distanceTo(looks.planes[i].normal) < SWING)) continue
      p.turn.copy(turn); p.base.copy(base); p.eye.copy(eye); p.motion = motion + .5; p.planes.forEach((n, i) => n.copy(looks.planes[i].normal))
      const seen = []
      for (const one of p.list) {
        at4.fromArray(one.mid).applyMatrix4(turn); const e = EYE - at4.w, least = max(EYE - 1.001, e - one.r), long = hypot(at4.x, at4.y, at4.z), reach = SIZE * (one.r / least + long * one.r / (least * max(e, least))) + p.motion + MOVE
        p3.set(at4.x, at4.y, at4.z).divideScalar(max(e, least)).applyMatrix4(base); const far = p3.distanceTo(eye); one.far = far - reach
        let out = false; for (let i = 0; i < 4 && !out; i++) out = looks.planes[i].distanceToPoint(p3) < -reach - SWING * far
        if (!out) seen.push(one)
      }
      // Mostly the card has these very patches already, in an order that still serves. They are half a megabyte, so they are not sent again.
      let slip = 0, top = -Infinity; for (const {far} of p.sent ?? []) { slip = max(slip, top - far); top = max(top, far) }
      if (p.sent?.length === seen.length && slip < SLIP && seen.every(one => p.sent.includes(one))) continue
      p.sent = seen; seen.sort((a, b) => a.far - b.far); const to = p.view.index.array; let end = 0; for (const {take} of seen) { to.set(take, end); end += take.length }
      publish(p.view, end); p.view.boundingSphere = source.boundingSphere
    }
  }
  const casts = (sees, wide, camera) => {
    if (!sees(centre, radius)) return false
    if (!camera || wide || quality.name !== "phone") return true
    lightLens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    return reaches(lightLens, 0)
  }
  for (const mesh of [body, farBody, flowers]) mesh.userData.sift = casts
  // One quarter turn after another, each in a plane that holds the fourth direction. Then the pose is the same building again.
  let part = 0, axis = 0, along = 1
  const plane = (m, i, a) => { m.identity(); const e = m.elements, c = cos(a), s = sin(a); e[i * 5] = c; e[15] = c; e[12 + i] = s; e[i * 4 + 3] = -s; return m }
  return {
    object, own, size: SIZE * 1.42,
    place(x, y, z, q) { centre.set(x, y, z); spin.copy(q); base.compose(centre, spin, one); inverse.copy(base).invert(); if (grown < 1 || share < 1) unfold() },
    show(k) { if (k !== share) { share = k; unfold() } },
    grow(dt) { if (grown < 1 && came) { grown = min(1, grown + dt / 2.8); unfold() } },
    turnBy(d) { part += d; while (part >= 1) { part -= 1; plane(step4, axis, along * PI / 2); rest.premultiply(step4); axis = (axis + 1) % 3 }
      const s = part * part * (3 - 2 * part); plane(step4, axis, along * mix(part, s, .7) * PI / 2); turn.multiplyMatrices(step4, rest); back.copy(turn).transpose()
      for (let i = 0; i < 8; i++) { const w = turn.elements[(i >> 1) * 4 + 3] * (i & 1 ? -1 : 1); own.uGlow.value[i] = .22 + .78 * ss(.92, -.1, w) } },
    far(yes, seen = true, lens) {
      // The opening releases one wall detail before the other. Until the wanted one may draw, the other stands in.
      if (seen && !released(yes ? farBody : body) && released(yes ? body : farBody)) yes = !yes
      // The opening may release the two materials on different pictures. Wait
      // for both their colour and depth passes before showing a room in view.
      const joined = !seen || released(yes ? farBody : body) && released(flowers)
      // In view before it may be drawn: it must not stand there from one picture to the next, so it unfolds from its middle. Out of view it just stands.
      if (!came) { if (!seen) { if (grown < 1) { grown = 1; unfold() } } else if (joined) came = true; else if (!first && grown) { grown = 0; unfold() } }
      // Visibility also decides which shader warms next. Until both passes
      // join, leave that order alone. Afterwards keep the same wall detail
      // for the light even when the lens can skip both passes.
      const visible = !joined || !lens || inView(lens)
      body.visible = visible && seen && !yes; farBody.visible = visible && seen && yes; flowers.visible = visible
      body.userData.casting = !visible && seen && !yes
      farBody.userData.casting = !seen || !visible && yes
      flowers.userData.casting = !flowers.visible
      shape.setDrawRange(0, joined ? shape.index?.count ?? 0 : 0)
      farShape.setDrawRange(0, joined ? farShape.index?.count ?? 0 : 0)
      petalShape.setDrawRange(0, joined && shape.index ? Infinity : 0)
    },
    trim,
    draw(opening) {
      first = opening
      if (source) {
        // A room already in the first view should arrive with the sunrise.
        // Three sends just the wall detail that is drawn or warmed first.
        if (opening) walls(source)
        else upload = meshUpload(ctx, source)
        source = null
      }
      if (!upload || upload.ready) return
      upload.draw()
      if (upload.ready) walls(upload.attributes)
    },
    // metres from a point in space to the nearest wall
    clear(x, y, z) {
      p3.set(x, y, z).applyMatrix4(inverse); const l = p3.lengthSq(); if (l > 9) return (sqrt(l) - 1.44) * SIZE
      let best = 99; const e = turn.elements, end = 2 * EYE / (l + 1) // on the line from the eye through this point, 0 and end are both outside the form
      const beyond = s => { const X = p3.x * s, Y = p3.y * s, Z = p3.z * s, W = EYE - s, r = hypot(X, Y, Z, W), n = 1 / r
        S4[0] = (e[0] * X + e[1] * Y + e[2] * Z + e[3] * W) * n; S4[1] = (e[4] * X + e[5] * Y + e[6] * Z + e[7] * W) * n; S4[2] = (e[8] * X + e[9] * Y + e[10] * Z + e[11] * W) * n; S4[3] = (e[12] * X + e[13] * Y + e[14] * Z + e[15] * W) * n
        return r - swell(S4[0], S4[1], S4[2], S4[3]) }
      let mid = 0, low = 9; for (let i = 1; i < 8; i++) { const g = beyond(end * i / 8); if (g < low) { low = g; mid = end * i / 8 } }
      for (let w = end / 16; low > 0 && w > end / 200; w *= .5) for (const m of [mid - w, mid + w]) { const g = beyond(m); if (g < low) { low = g; mid = m } }
      const miss = max(0, low)
      for (let side = 0; side < 2; side++) { // it goes in and comes out: two layers of the form lie over every point
        let a = mid, b = side * end; if (!miss) for (let i = 0; i < 9; i++) { const m = (a + b) * .5; if (beyond(m) < 0) a = m; else b = m }
        beyond(a); best = min(best, (solid(S4[0], S4[1], S4[2], S4[3], 0) * .75 + miss) * SIZE / max(a, .15)); if (miss) break }
      // from outside, the projection makes the way look longer than it is: no wall reaches past the ball, so never promise more than the way to the ball
      return l > 2.1 ? min(best, max(.3, (sqrt(l) - 1.44) * SIZE)) : best
    },
    dispose() { shape.dispose(); farShape.dispose(); upload?.dispose(); stone.dispose(); petalShape.dispose(); petal.dispose(); own.uGrain.value.dispose() },
  }
}

export function grain(THREE, random, make) {
  const S = 256, t = new THREE.DataTexture(new Uint8Array(S * S * 4).fill(127), S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4
  make("grain", [Array.from({length: 4096}, random)], data => { t.image.data = data; t.needsUpdate = true }); return t
}
