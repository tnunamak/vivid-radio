// Giantshadow: a bare room in the evening, low and near. Somebody no larger than a finger walks on a ledge among a jug, a pear, a cloth, a cup, three eggs and a stick,
// and their shadows climb the wall and mean nothing. At the release the little person lifts the lamp and carries it along the ledge; the shadows glide over each other and join,
// and they are one enormous seated person in deep blue evening, bowed over the light, whose hand comes round the flame. Then it breathes, late it opens an eye, and rests.
// This part holds the room, the ledge with its things, the person, the lamp and the eye; night-giantshadow-figure.js holds the shadows and the figure. No shadow maps.
import {ROOM, WALL_FRAG, BAND_VERT, BAND_FRAG, COUNT, bands} from "./night-giantshadow-figure.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import * as P from "./night-giantshadow-place.js"
import {createLookBack} from "./night-leave.js"
export const about = {name: "giantshadow", says: "a finger-sized person carries a lamp along a ledge, and the shadows of a jug, a pear and three eggs glide together into one enormous seated figure who cups a hand round the flame"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const SCALE=4, FOV = 46, DUST = 170, FAR = {x: -.62, y: 1.5, z: 15, shift: .18}, STAND = -1.05
// when each shadow sets out after the release: back, breast, pin, head, lap, knee, three fingers, arm, thumb
const WHEN = [.05, .40, .50, .30, .75, .80, .95, 1.0, .9, .65, .85]
// the things on the ledge: kind, x, z, half width, half height. 0 jug, 1 pear, 2 cloth, 3 cup, 4 eggs, 5 stick, 6 the person 
const THINGS = [[0, -.72, -.12, .21, .36], [1, -.28, .05, .17, .23], [2, .42, -.42, .42, .15], [3, .68, .10, .17, .18], [4, .08, .16, .26, .16], [5, 1.04, -.34, .30, .52]]
const COMMON = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float h=sat(dot(p-a,d)/max(dot(d,d),1e-5));return length(p-a-d*h)-r;}
float capT(vec2 p,vec2 a,vec2 b,float r1,float r2){vec2 d=b-a;float h=sat(dot(p-a,d)/max(dot(d,d),1e-5));return length(p-a-d*h)-mix(r1,r2,h);}
float ell(vec2 p,vec2 c,vec2 r){return (length((p-c)/r)-1.)*min(r.x,r.y);}
float rbox(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
`
// the seven shapes, in their own square: x across, y up, both about -1..1
const SHAPES = /* glsl */`
float shape(float kind,vec2 p){
  if(kind<.5){ float d=ell(p,vec2(0.,-.28),vec2(.62,.68)); d=smin(d,cap(p,vec2(0.,.18),vec2(0.,.78),.29),.18);
    d=min(d,ell(p,vec2(0.,.84),vec2(.43,.17))); float h=max(abs(length(p-vec2(.60,.22))-.36)-.11,.52-p.x); return min(d,h); }
  if(kind<1.5){ float d=smin(ell(p,vec2(0.,-.36),vec2(.58,.56)),ell(p,vec2(0.,.16),vec2(.40,.50)),.30);
    return min(d,cap(p,vec2(0.,.52),vec2(.14,.92),.07)); }
  if(kind<2.5){ float d=rbox(p,vec2(0.,-.42),vec2(.96,.44),.20); d=smin(d,ell(p,vec2(-.18,.02),vec2(.72,.30)),.22);
    return max(d,-.98-p.y); }
  if(kind<3.5){ vec2 q=vec2(p.x/(.72+.30*sat(p.y+.55)),p.y); float d=rbox(q,vec2(0.,-.18),vec2(.62,.72),.16);
    float h=max(abs(length(p-vec2(.72,.02))-.34)-.10,.58-p.x); return min(max(d,p.y-.56),h); }
  if(kind<4.5){ float d=ell(p,vec2(-.52,-.42),vec2(.40,.52)); d=min(d,ell(p,vec2(.02,-.30),vec2(.42,.58)));
    return min(d,ell(p,vec2(.56,-.44),vec2(.38,.50))); }
  if(kind<5.5){ float d=cap(p,vec2(-.58,-.95),vec2(.42,.98),.105);
    return min(d,cap(p,vec2(.02,.28),vec2(.62,.66),.065)); }
  float d=capT(p,vec2(0.,.42),vec2(0.,-.80),.30,.50); d=min(d,length(p-vec2(0.,.72))-.25);
  return min(d,cap(p,vec2(.08,.34),vec2(.48,.02),.11));
}
`
// the far surface: a plaster wall in lamplight, then deep blue evening; the shadows, then the figure, drawn on it
const WALL_VERT = /* glsl */`varying vec2 vW; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xy;w.xyz*=4.;gl_Position=projectionMatrix*viewMatrix*w;}`
// the ledge: a worn top and its front, lit from the lamp and falling away into umber
const LEDGE_VERT = /* glsl */`attribute float aFace; uniform float uBoard; varying vec3 vW; varying float vFace;
void main(){ vec3 p=position; p.x*=mix(1.,.183,uBoard); vW=p; vFace=aFace; gl_Position=projectionMatrix*viewMatrix*vec4(p*4.,1.); }`
const LEDGE_FRAG = COMMON + /* glsl */`
uniform vec3 uLampAt; uniform float uLampGlow,uJoin,uBoard; varying vec3 vW; varying float vFace;
void main(){
  vec3 to=uLampAt-vW; float d2=dot(to,to);
  float fall=uLampGlow/(1.+d2*1.15);
  float grain=.85+.15*vn(vec2(vW.x*7.,vW.z*22.))+.08*vn(vec2(vW.x*30.,vW.z*60.));
  vec3 top=mix(vec3(.028,.015,.007),vec3(.34,.19,.075),sat(fall*1.25))*grain;
  top*= .72+.28*ss(.0,.06,abs(fract(vW.z*1.9)-.5));                    // boards along the ledge
  top+=vec3(.20,.09,.02)*exp(-sq((vW.z-.55)/.5))*fall;                 // light pooling at the lip
  vec3 front=mix(vec3(.010,.006,.004),vec3(.16,.085,.034),sat(fall))*(.82+.13*vn(vec2(vW.x*.9,vW.y*9.))+.10*vn(vec2(vW.x*2.3,vW.y*31.)));
  front+=vec3(.30,.14,.04)*exp(-sq(vW.y/.10))*fall;                    // the lit edge
  vec3 c=mix(top,front,vFace);
  c=mix(c,c*vec3(.55,.62,1.15)+vec3(.001,.002,.008),uJoin*.55);         // evening cools the room as the wall goes
  float edge=mix(8.,.13,pow(max(uBoard,0.),.55)), a=1.-vFace*ss(edge-.02-.6*edge*(1.-uBoard),edge,-vW.y);
  gl_FragColor=vec4(c,a);
}`
// the plain things, each a designed silhouette with a warm side toward the lamp
const THING_VERT = /* glsl */`attribute vec4 aPos; attribute vec4 aDat; varying vec2 vP; varying vec3 vW; varying float vKind;
void main(){ vP=position.xy; vKind=aDat.y; vW=vec3(aPos.x+position.x*aPos.w,aPos.y+position.y*aDat.x,aPos.z);
gl_Position=projectionMatrix*viewMatrix*vec4(vW*4.,1.); }`
const THING_FRAG = COMMON + SHAPES + /* glsl */`
uniform vec3 uLampAt; uniform float uLampGlow,uJoin; varying vec2 vP; varying vec3 vW; varying float vKind;
void main(){
  float d=shape(vKind,vP); float e=max(fwidth(vP.y),.008); float body=1.-ss(-e,e,d);
  if(body<.004) discard;
  vec3 base=vec3(.16,.075,.035);
  if(vKind<.5) base=vec3(.20,.095,.045); else if(vKind<1.5) base=vec3(.34,.22,.055);
  else if(vKind<2.5) base=vec3(.055,.075,.14); else if(vKind<3.5) base=vec3(.42,.34,.22);
  else if(vKind<4.5) base=vec3(.46,.38,.27); else base=vec3(.10,.055,.028);
  vec3 to=uLampAt-vW; float fall=uLampGlow/(1.+dot(to,to)*mix(1.5,.30,uJoin));
  vec2 g=vec2(shape(vKind,vP+vec2(.03,0.)),shape(vKind,vP+vec2(0.,.03)))-d; g/=max(length(g),1e-3);
  float round1=exp(-max(-d,0.)/.16); vec3 nn=normalize(vec3(g*round1,1.05-round1*.8));       // round, and turned toward the lamp
  float side=sat(.16+.95*dot(nn,normalize(to+vec3(0.,.25,.35)))), top=sat(.62+.38*vP.y);
  if(vKind>1.5&&vKind<2.5) side*=.72+.28*sin(vP.y*16.+sin(vP.x*3.)*1.6);                   // the folds of the cloth
  if(vKind<.5) base*=1.+.5*(1.-ss(.02,.06,abs(vP.y-.02)))+.35*(1.-ss(.02,.05,abs(vP.y-.14)));  // two painted rings round the jug
  vec3 c=base*(.10+1.15*fall*(.25+.75*side)*top);
  c+=vec3(1.,.55,.20)*fall*.20*exp(-abs(d)/.10)*side;                  // warm rim
  c+=vec3(.012,.020,.055)*(.35+.65*top)*(.4+.6*uJoin);                 // evening from above
  gl_FragColor=vec4(c,body);
}`
// somebody no larger than a finger: long coat, walking legs, an arm that lifts and carries
const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform vec2 uManSize; varying vec2 vP; varying vec3 vW;
void main(){ vP=position.xy; vW=vec3(uManAt.x+position.x*uManSize.x,uManAt.y+position.y*uManSize.y,uManAt.z);
gl_Position=projectionMatrix*viewMatrix*vec4(vW*4.,1.); }`
const MAN_FRAG = COMMON + /* glsl */`
uniform vec3 uLampAt; uniform float uLampGlow,uJoin,uWalk,uStride,uCarry,uFace,uLook;
varying vec2 vP; varying vec3 vW;
void main(){
  vec2 p=vec2(vP.x/uFace,vP.y);                                        // turning round, like paper
  float swing=sin(uWalk)*.30*uStride, bob=abs(cos(uWalk))*.035*uStride;
  vec2 hip=vec2(0.,-.18+bob), neck=vec2(.05,.46+bob);
  float d=capT(p,neck,hip,.235,.40);                                   // coat
  d=max(d,-.88-p.y+bob*.4);
  vec2 head=neck+vec2(.07,.26)-vec2(.05*uLook,0.);
  d=min(d,length((p-head)*vec2(1.,.92))-.205);
  d=min(d,cap(p,head+vec2(-.10,.10),head+vec2(-.24,-.16),.085));       // hair behind
  float legA=cap(p,hip+vec2(-.06,-.05),vec2(swing-.07,-.97),.105);
  float legB=cap(p,hip+vec2(.08,-.05),vec2(-swing+.09,-.97),.105);
  d=min(d,min(legA,legB));
  vec2 hand=mix(vec2(.34,-.34+bob+swing*.35),vec2(.58,.16+bob),uCarry);
  d=min(d,cap(p,neck+vec2(.10,-.06),mix(vec2(.30,.02),vec2(.40,.02),uCarry),.095));
  d=min(d,cap(p,mix(vec2(.30,.02),vec2(.40,.02),uCarry),hand,.082));
  d=min(d,cap(p,neck+vec2(-.10,-.06),vec2(-.34,-.30+bob-swing*.35),.09));
  float e=max(fwidth(vP.y),.008); float body=1.-ss(-e,e,d);
  if(body<.004) discard;
  vec3 to=uLampAt-vW; float fall=uLampGlow/(1.+dot(to,to)*2.2);
  float side=sat(.5+.7*sign(to.x)*vP.x);
  vec3 c=vec3(.030,.020,.030)*(.35+2.6*fall*side)*mix(1.,.5,uJoin)+vec3(.010,.016,.045)*uJoin;
  c+=vec3(1.,.55,.20)*fall*.55*exp(-abs(d)/.09)*side;
  gl_FragColor=vec4(c,body);
}`
// the small lamp: a lantern with a flame, and its halo
const LAMP_VERT = /* glsl */`uniform vec3 uLampAt; uniform vec2 uLampSize; varying vec2 vP;
void main(){ vP=position.xy; vec3 w=vec3(uLampAt.x+position.x*uLampSize.x,uLampAt.y+position.y*uLampSize.y,uLampAt.z);
gl_Position=projectionMatrix*viewMatrix*vec4(w*4.,1.); }`
const LAMP_FRAG = COMMON + /* glsl */`
uniform float uFlick,uLampGlow; varying vec2 vP;
void main(){
  vec2 p=vP;
  float frame=rbox(p,vec2(0.,-.62),vec2(.46,.13),.06);                 // base
  frame=min(frame,rbox(p,vec2(0.,.52),vec2(.50,.15),.07));             // cap
  frame=min(frame,cap(p,vec2(-.44,-.55),vec2(-.40,.48),.065));
  frame=min(frame,cap(p,vec2(.44,-.55),vec2(.40,.48),.065));
  frame=min(frame,max(abs(length(p-vec2(0.,.72))-.30)-.055,-p.y+.60)); // handle
  float glass=rbox(p,vec2(0.,-.04),vec2(.40,.56),.14);
  float e=max(fwidth(p.y),.01);
  float inGlass=1.-ss(-e,e,glass), inFrame=1.-ss(-e,e,frame);
  vec2 fl=p-vec2(.03*sin(uFlick*7.),-.10);
  float flame=exp(-sq(fl.x/.17)-sq(fl.y/.34))*(1.7+.5*uFlick);
  vec3 c=vec3(1.,.62,.24)*flame*uLampGlow;
  c+=vec3(1.,.45,.14)*exp(-sq(length(p)/.85))*.55*uLampGlow*inGlass;
  c=mix(c,vec3(.045,.026,.014)+vec3(.55,.24,.06)*uLampGlow*exp(-sq(length(p)/.9)),inFrame);
  float a=max(inGlass,inFrame);
  if(a<.004) discard;
  gl_FragColor=vec4(c,a);
}`
const HALO_VERT = /* glsl */`uniform vec3 uLampAt; uniform float uHaloSize; varying vec2 vP;
void main(){ vP=position.xy; vec4 q=viewMatrix*vec4(uLampAt*4.,1.); q.xy+=position.xy*uHaloSize*4.;
gl_Position=projectionMatrix*q; }`
const HALO_FRAG = COMMON + /* glsl */`uniform float uHalo,uWide; varying vec2 vP;
void main(){ float r=length(vP); float g=(exp(-r*r*7.)*.55+exp(-r*3.2)*.30+uWide*(exp(-r*r*420.)*7.+exp(-r*r*60.)*.8))*(1.-ss(.65,1.,r));
gl_FragColor=vec4(vec3(1.,.60,.24)*g*uHalo,0.); }`
// dust in the lamplight
const DUST_VERT = COMMON + /* glsl */`attribute vec4 aSeed; uniform float uTime,uTall,uWide; uniform vec3 uLampAt; varying float vA;
void main(){
  float l=fract(aSeed.w+uTime*(.012+.010*aSeed.z));
  vec3 p=vec3(mix(-1.7,1.7,aSeed.x)+.16*sin(uTime*.23+aSeed.w*40.),.06+1.15*aSeed.y+.35*l,mix(-.7,.7,aSeed.z));
  p=mix(p,uLampAt+(p-uLampAt)*vec3(1.5,3.,1.)+vec3(.3,.2,0.),uWide); p.x+=.10*sin(uTime*.31+aSeed.x*30.); p.y+=.05*sin(uTime*.27+aSeed.y*36.);
  float near=exp(-dot(p-uLampAt,p-uLampAt)*mix(1.6,.22,uWide));
  vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q;
  float size=4.*(.006+.010*aSeed.y)*(1.+1.2*uWide)*uTall/max(-q.z,.5);
  gl_PointSize=clamp(size,1.2,uTall*.012);
  vA=near*ss(0.,.15,l)*(1.-ss(.75,1.,l))*(.35+.65*aSeed.z);
}`
const DUST_FRAG = COMMON + /* glsl */`varying float vA;
void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*4.)*(1.-ss(.7,1.,r));
gl_FragColor=vec4(vec3(1.,.66,.30)*g*vA*.8,0.); }`
export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .2, 480), owned = []
  const u = {}
  for (const [k, v] of Object.entries({uTime:0,uRoom:1,uOut:0,uExtBand:0,uExtFade:0,uRise:1,uDusk:0,uJoin: 0, uBreath: 0, uHand: 0, uKick: 0, uLampGlow: 1, uFlick: 0, uHalo: .5, uHaloSize: .85,
    uWalk: 0, uStride: 0, uCarry: 0, uFace: 1, uLook: 0, uTall: height})) u[k] = {value: v}
  u.uLampAt = {value: V3(.92, .115, .18)}; u.uManAt = {value: V3(-.4, .19, .30)}
  u.uFrom={value:V3()};u.uFlame={value:V3()}
  u.uManSize = {value: new THREE.Vector2(.17, .19)}; u.uLampSize = {value: new THREE.Vector2(.085, .15)}
  u.uLampWall = {value: new THREE.Vector2(2, 1)};
  u.uK = {value: new Float32Array(COUNT)}; u.uOrg = {value: new THREE.Vector2()}; u.uLampF = {value: new THREE.Vector2(.30, .08)}
  for (const [k, v] of Object.entries({uS: 1, uGlide: 0, uGrow: 0, uBoard: 0, uAlive: 0, uManX: 0, uRing: 9, uWide: 0})) u[k] = {value: v}
  const her=createHer(THREE,{tall:2});Object.assign(u,her.u)
  // All the old painting is in the same measure; its positions alone are scaled, not its lighting or shapes.
  const over={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
  const fade=(f,light)=>f.replace('void main(){','uniform float uRoom; void main(){').replace(/gl_FragColor\s*=\s*([^;]+);/g,light?'gl_FragColor=($1)*uRoom;':'gl_FragColor=($1); gl_FragColor.rgb*=gl_FragColor.a; gl_FragColor*=uRoom; if(gl_FragColor.a<.001)discard;')
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const light = more.light ?? false
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader:more.outer?fragmentShader:fade(fragmentShader,light), uniforms: u, side: THREE.DoubleSide, transparent:true,
      depthTest:true,depthWrite:!light&&!(more.clear??false),extensions:{derivatives:true},...over})
    const mesh = new Kind(geometry, material);mesh.userData.insideWrite=material.depthWrite;mesh.userData.insideLight=light||!!more.clear;mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(64, 44), new THREE.ShaderMaterial({vertexShader:WALL_VERT,fragmentShader:fade(COMMON.replace(/^float (?:capT?|ell|rbox|smin)\([^\n]*\n/gm,"")+ROOM+WALL_FRAG,false),uniforms:u,transparent:true,extensions:{derivatives:true},...over}))
  wall.userData.insideWrite=true;wall.position.set(0, 5, -7); wall.frustumCulled = false; wall.renderOrder = 0; scene.add(wall); owned.push(wall.geometry, wall.material)
  const bandGeo=yield* bands(THREE), bandMat=new THREE.ShaderMaterial({vertexShader:BAND_VERT,fragmentShader:COMMON+ROOM+BAND_FRAG,uniforms:u,side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,...over}), bandMesh=new THREE.Mesh(bandGeo,bandMat)
  bandMesh.frustumCulled=false;bandMesh.renderOrder=.5;bandMesh.userData.insideLight=true;scene.add(bandMesh);owned.push(bandGeo,bandMat)
  let ledge
  { // ledge top and front as one drawing
    const at = [-12, 0, -1.7, 12, 0, -1.7, 12, 0, 1.05, -12, 0, 1.05, -12, -8, 1.05, 12, -8, 1.05, 12, 0, 1.05, -12, 0, 1.05]
    const faces = [0, 0, 0, 0, 1, 1, 1, 1], ix = [0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("aFace", new THREE.Float32BufferAttribute(faces, 1)); g.setIndex(ix)
    ledge=add(g, LEDGE_VERT, LEDGE_FRAG, 1, {clear:true})
  }
  { // the plain things, one drawing, exactly six
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position)
    const pos = [], dat = []
    for (const [kind, x, z, hw, hh] of THINGS) { pos.push(x, hh - .015, z, hw); dat.push(hh, kind, random(), 0) }
    g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(pos), 4))
    g.setAttribute("aDat", new THREE.InstancedBufferAttribute(new Float32Array(dat), 4))
    g.instanceCount = THINGS.length
    add(g, THING_VERT, THING_FRAG, 2, {clear: true})
  }
  const man=add(quad,MAN_VERT,MAN_FRAG,3,{clear:true}),lamp=add(quad,LAMP_VERT,LAMP_FRAG,4,{clear:true});yield* sharing([man.material,lamp.material,ledge.material]) // same two pictures in one program
  add(quad, HALO_VERT, HALO_FRAG, 2.5, {light: true})
  { const g = new THREE.BufferGeometry(), seed = new Float32Array(DUST * 4)
    for (let i = 0; i < seed.length; i++) seed[i] = random()
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST * 3), 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4))
    add(g, DUST_VERT, DUST_FRAG, 6, {light: true}, THREE.Points) }
  const inside=scene.children.slice(), outside=add(yield* P.exterior(THREE),P.OUT_V,P.OUT_F,1.7,{outer:true});outside.material.side=THREE.FrontSide
  outside.visible=false;yield 'the outside'
  const M=outside.material,backMat=new THREE.ShaderMaterial({vertexShader:M.vertexShader,fragmentShader:M.fragmentShader,uniforms:M.uniforms,side:M.side,transparent:true,depthTest:true,depthWrite:false,extensions:{derivatives:true},...over}) /* the same shader, but it hides nothing */, backMesh=new THREE.Mesh(yield* P.backdrop(THREE),backMat);owned.push(backMat);backMesh.visible=false;backMesh.renderOrder=.9;backMesh.frustumCulled=false;scene.add(backMesh);owned.push(backMesh.geometry);yield "the giant\'s light"
  // While the things outside fade, the nearest of them alone is seen at each place, not their far sides through them: first only their depth is laid down.
  const depthMat=new THREE.ShaderMaterial({vertexShader:M.vertexShader,fragmentShader:M.fragmentShader,uniforms:{...M.uniforms,uOut:{value:-1}},side:M.side,transparent:true,depthTest:true,depthWrite:true,colorWrite:false,extensions:{derivatives:true},...over}),depth=new THREE.Mesh(outside.geometry,depthMat)
  depth.visible=false;depth.renderOrder=6.9;depth.frustumCulled=false;scene.add(depth);owned.push(depthMat)
  const shadowMat=new THREE.ShaderMaterial({vertexShader:bandMat.vertexShader,fragmentShader:bandMat.fragmentShader,uniforms:{...u,uExtBand:{value:0}},side:THREE.DoubleSide,transparent:true,depthTest:true,depthWrite:false,...over})
  const shadow=new THREE.Mesh(bandGeo,shadowMat);shadow.visible=false;shadow.renderOrder=.95;shadow.frustumCulled=false;scene.add(shadow);owned.push(shadowMat);yield "the still life and its shadow"
  const aim = V3(), p = V3()
  let since = -1, home = 0, was = 0, wasKick = 0, px = -.4, face = 1, walk = 0, stride = 0, kick = 0, low = 0, level = 0, build = 0, glow = .9
  let shift = .20, ring = 9
  const lens = () => { eye.aspect = width / Math.max(1, height); eye.fov = FOV; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -shift
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld() }
  let gone=-1,seenOwn=0,ready=false
  const WIDE=P.WIDE,BACK=98,viewAim=V3(0,9,23),before=V3(),corner=V3(),min=V3(),max=V3(),lit=V3(),seen=V3(),FLAME=V3(-3.96,41.45,-.55),flame=V3(),glowAt=V3(),turn0=new THREE.Quaternion(),turn1=new THREE.Quaternion(),up=V3(0,1,0),matrix=new THREE.Matrix4()
  const lookBack=createLookBack(THREE);
  const site={gate:P.GATE.slice(),box:P.BOX.slice(),stay:false,glow:.20,
    see(e,own,open,she){if(!ready)return;const mine=own<1
      if(mine&&gone<0){if(since>=0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
      let dx=0,dy=0,dz=0
      if(mine&&gone>=0){lookBack.from(e,gone);const fly=soft(0,5.6,gone),hold=ease(0,3,gone),face=hold,M=e.projectionMatrix.elements
        before.copy(e.position);turn0.copy(e.quaternion);const fit=WIDE[5]+(WIDE[3]-WIDE[0])*.5*Math.abs(M[0])/.84
        dx=-before.x*hold;dy=5*fly;dz=Math.max(BACK*fly,(fit-before.z)*ease(0,4,gone)*face);e.position.set(before.x+dx,before.y+dy,before.z+dz)
        viewAim.y=mix(9,24,ease(.3,3.8,gone));turn1.setFromRotationMatrix(matrix.lookAt(e.position,viewAim,up));e.quaternion.slerp(turn1,face);M[8]*=1-face;M[9]*=1-face;e.projectionMatrixInverse.copy(e.projectionMatrix).invert();({x:dx,y:dy,z:dz}=lookBack.to(e,before,turn0))
        // The compensated box stays put on the post-draw call with own=1. Rotation reduces to translation if the two lenses agree.
        turn1.copy(e.quaternion).invert();turn0.multiply(turn1);min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity)
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(turn0).add(before);min.min(corner);max.max(corner)}
        site.box[0]=min.x;site.box[1]=min.y;site.box[2]=min.z;site.box[3]=max.x;site.box[4]=max.y;site.box[5]=max.z}
      // On the way out the giant stays lit in the blue night and goes up, flame in hand, to the place above the jug. Before the giant the still life grows out of the
      // small lamp on the board, closed and in full colour; the board is then behind it. Only when it is whole does the night, one sheet, thin into the water.
      const leaving=mine&&gone>=0,rise=leaving?ease(.1,1.75,gone):1,go=leaving?ease(.15,1.8,gone):0,dusk=leaving?ease(1.6,2.35,gone):0
      const k=leaving?1:mine?1-ease(.10,.995,own):0,room=leaving?1-dusk:ease(0,1,open),whole=k>.995
      u.uOut.value=k;u.uRoom.value=room;u.uRise.value=rise;u.uDusk.value=dusk;u.uExtFade.value=ease(.1,.6,gone);shadowMat.uniforms.uExtBand.value=go
      if(leaving){ // the lamp seen from here, a little before the board; the flame in the hand, and its glow on the sky behind it
        const t=(e.position.z-5)/(e.position.z-u.uLampAt.value.z*SCALE);u.uFrom.value.copy(u.uLampAt.value).multiplyScalar(SCALE).sub(e.position).multiplyScalar(t).add(e.position)
        flame.set(glowAt.x*SCALE,glowAt.y*SCALE,-28).lerp(FLAME,go);u.uFlame.value.copy(flame).sub(FLAME)
        flame.sub(e.position);flame.multiplyScalar((-28-e.position.z)/flame.z).add(e.position);u.uLampWall.value.set(flame.x/SCALE,flame.y/SCALE)}
      outside.visible=k>.002&&rise>.002;outside.material.depthWrite=true;outside.renderOrder=whole?-1:7;bandMat.depthTest=whole;depth.visible=outside.visible&&!whole;shadow.visible=backMesh.visible=leaving
      for(const o of inside){o.visible=room>.002&&(!leaving||rise<.97||o===wall);o.material.depthWrite=!!o.userData.insideWrite&&room>.995&&!whole}
      if(leaving)bandMesh.visible=false
      const a=u.uHerAt.value,l=u.uHerLight.value;if(she){seen.copy(she);seen.x+=dx;seen.y+=dy;seen.z+=dz;seen.lerp(her.at,own)}else seen.copy(her.at);a.set(seen.x,seen.y,seen.z,mix(1.15,her.radius,own));l.set(lit.x,lit.y,lit.z,1/(Math.max(.05,a.w)*her.reach)**2)
    }}
  return {scene, eye, place:site,
    step({dt, age, music: m, her:h}) {
      dt = Math.min(Math.max(dt, 0), .05)
      if (since < 0 && ((m.release > .15 && was <= .15) || m.after > .55)) { since = 0; home = 0 }
      was = m.release
      if(since>=0)since+=dt;if(gone>=0)gone+=dt // the giant holds until the sea comes back
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), open = since < 0 ? 0 : since
      const join = ease(.5, 2.8, open) * stay, hand = ease(1.5, 3, open) * .62 * stay + ease(3, 11, open) * .38 * stay
      const lift = since < 0 ? 0 : ease(.1, .6, since) * (home > 0 ? 1 - ease(.75, .96, home) : 1) // held all the way home, set down last
      const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1.2, since)
      build += ((since < 0 ? sat(m.build) : 0) - build) * Math.min(1, dt * 1.6)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      const hit = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; if (hit) kick = 1; kick *= Math.exp(-dt * 3.2)
      // the little person: wanders among the things, goes to the lamp as the song gathers, lifts it and carries it back along the ledge
      let target, speed
      if (since >= 0 && home < .45) { target = lift < .5 && home < .1 ? .70 : STAND; speed = .95 }
      else if (since >= 0) { target = .76; speed = .56 }
      else if (gather > .30) { target = .70; speed = .34 }
      else { target = -.12 + .52 * Math.sin(age * .16 + 1.7); speed = .30 }
      const want = Math.max(-speed * dt, Math.min(speed * dt, target - px)); px += want
      const moving = dt > 0 ? Math.abs(want) / dt : 0
      stride += (sat(moving / .30) - stride) * Math.min(1, dt * 5); walk += moving * dt * 26
      if (Math.abs(want) > 1e-5) face += (Math.sign(want) - face) * Math.min(1, dt * 4)
      const carry = lift
      u.uManAt.value.set(px, .19 + Math.abs(Math.cos(walk)) * .006 * stride, .30)
      u.uWalk.value = walk; u.uStride.value = stride; u.uCarry.value = carry; u.uFace.value = Math.abs(face) < .22 ? (face >= 0 ? .22 : -.22) : face
      u.uLook.value = ease(5, 7, open) * (1 - ease(10.2, 10.5, open) * (1 - ease(10.5, 10.9, open))) * stay
      const lampX = mix(.92, px + .155 * face, lift) + Math.sin(age * 2.1) * .006 * lift
      const lampY = mix(.115, .175, lift) + Math.sin(age * 2.7 + 1) * .005 * lift
      u.uLampAt.value.set(lampX, lampY, .18)
      u.uFlick.value = .5 + .28 * Math.sin(age * 11.3) + .22 * Math.sin(age * 23.7 + 1.3) + .35 * kick
      glow += ((.82 + .18 * gather + .10 * build + .12 * level + .10 * kick) * (1 - .25 * sat(m.hush)) - glow) * Math.min(1, dt * 5); u.uLampGlow.value = glow
      u.uHalo.value = .34 * u.uLampGlow.value; u.uHaloSize.value = mix(.80, 1.9, join); u.uWide.value = join
      // the eye: low and near in the room, then back, until the ledge is a board at the figure's knees
      const aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect), k = soft(.1, 3, open) * stay, late = ease(3, 15, open) * stay
      const eyeZ = mix(Math.max(5.50,mix(6.0,4.9,broad)-.45*gather-.25*build), FAR.z+.7*late,k)
      const eyeY = mix(.72, FAR.y, k) + .012 * Math.sin(age * .21) * (1 - k), eyeX = .05 * Math.sin(age * .13) + (FAR.x + .06 * Math.sin(age * .07)) * k
      shift = mix(.20, FAR.shift, k)
      aim.set(FAR.x * k, mix(1.02 + .10 * gather, FAR.y, k), -1); p.set(eyeX, eyeY, eyeZ)
      eye.position.copy(p).multiplyScalar(SCALE);eye.lookAt(aim.multiplyScalar(SCALE)); eye.rotation.z += .012 * Math.sin(age * .07); lens()
      // where the lamp falls on the wall, and where the figure sits: its lamp is the real lamp
      const tLamp = (eyeZ + 7) / Math.max(eyeZ - .18, .5)
      u.uLampWall.value.set(eyeX + (lampX - eyeX) * tLamp, eyeY + (lampY - eyeY) * tLamp)
      glowAt.set(u.uLampWall.value.x,u.uLampWall.value.y,0)
      const S = (FAR.z + 7) * Math.tan(FOV * Math.PI / 360) * .462, tf = (FAR.z + 7) / (FAR.z - .18)
      u.uS.value = S; u.uOrg.value.set(FAR.x + (STAND - .155 - FAR.x) * tf + .30 * S, FAR.y + (.175 - FAR.y) * tf - .08 * S)
      // every shadow sways with the lamp, and glides to its place in the figure, one after the other
      u.uManX.value = (px + .12) * 1.5; u.uGlide.value = (.92 - lampX) * .9; u.uGrow.value = .10 * gather + .25 * ease(0, 1.2, open) * stay
      for (let i = 0; i < COUNT; i++) { const d = WHEN[i]; u.uK.value[i] = (i > 0 && i < 4 ? ease(0, 1, 1 - Math.pow(1 - sat((open - d) / 3.2), 1.6)) /* breast, pin and head: nearly all of the head's turn lies in the last half of its way, so that half takes longest */ : ease(d, d + 2.0, open)) * (i ? stay : Math.pow(stay, .6)) }
      u.uBoard.value = ease(1.45, 2.95, open) * stay * stay * stay
      ring = hit && ring > 2.7 ? -.4 : Math.min(9, ring + dt * .62); u.uRing.value = ring; u.uAlive.value = ease(3, 5, open) * stay
      u.uTime.value = age; u.uJoin.value = join; u.uHand.value = hand
      u.uBreath.value = Math.sin(age * .9) * (.7 + .5 * low) * ease(2, 5, open) * stay
      u.uKick.value=kick;u.uTall.value=height;her.step(h,eye,dt);lit.set(u.uHerLight.value.x,u.uHerLight.value.y,u.uHerLight.value.z);ready=true;site.see(eye,1,1)
    },
    resize(w, h) { width = w; height = h; lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
