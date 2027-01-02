// What the moths cover: a slender lantern of many storeys, the stair that winds round it, and the one who climbs with a lamp.
import {COMMON, LIGHT, S} from "./night-moths-shaders.js"
import {HER} from "./night-her.js"
export const STOREY = 1.9, FOOT = -11, STOREYS = 19, TOP = FOOT + STOREY * STOREYS
export const towerRadius = y => 1.62 - 1.0 * Math.min(1, Math.max(0, (y - FOOT) / (TOP - FOOT)))
// each storey from its gallery to its eave: radius, height, and what it is (0 gallery, 1 paper wall, 2 under the eave, 3 roof)
const PROFILE = [[1.0, .0, 1.36, .04, 0], [1.36, .04, 1.36, .16, 0], [1.36, .16, 1.0, .18, 0], [1.0, .18, 1.09, .70, 1, 0, .35], [1.09, .70, 1.09, 1.20, 1, .35, .68], [1.09, 1.20, 1.0, 1.72, 1, .68, 1], [1.0, 1.72, 1.62, 1.86, 2], [1.62, 1.86, 1.64, 1.93, 3, 0, .1], [1.64, 1.93, 1.18, 2.14, 3, .1, .5], [1.18, 2.14, .96, 2.5, 3, .5, 1]]
export function* towerGeometry(THREE, around = 24) { const p = [], n = [], w = [], f = []
  const strip = (r0, y0, r1, y1, what, v0, v1) => { const from = p.length / 3, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l
    for (let i = 0; i <= around; i++) { const a = i / around * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (const [r, y, v] of [[r0, y0, v0], [r1, y1, v1]]) { p.push(s * r, y, c * r); n.push(s * nr, ny, c * nr); w.push(what, v, a) } }
    for (let i = 0; i < around; i++) { const a = from + i * 2; f.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) } }
  for (let s = 0; s < STOREYS; s++) { if (s % 6 === 5) yield "the tower"; const y = FOOT + s * STOREY, r = towerRadius(y + 1); for (const [a, b, c, d, what, v0 = 0, v1 = 1] of PROFILE) strip(a * r, y + b * .76, c * r, y + d * .76, what, v0, v1) }
  const r = towerRadius(TOP); strip(r, TOP, r * 1.5, TOP + .1, 2, 0, 1); strip(r * 1.5, TOP + .1, .34, TOP + 1.3, 3, 0, 1); strip(.34, TOP + 1.3, .05, TOP + 4, 3, .6, 1)
  yield "the tower"; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("aWhat", new THREE.Float32BufferAttribute(w, 3)); g.setIndex(f); return g }
export const TOWER_V = COMMON + LIGHT + `attribute vec3 aWhat; varying vec3 vP, vN, vW, vL; void main(){ vP=position; vN=normal; float l=length(position.xz), eave=smoothstep(1.2,1.5,l/(1.62-1.*clamp((position.y+11.)/36.1,0.,1.)))*step(1.5,aWhat.x), corner=pow(abs(cos(aWhat.z*4.)),6.); vP.xz*=1.+.14*corner*eave; vP.y+=.17*corner*eave; vW=aWhat; float st=floor((vP.y+11.)/1.9); vL=vec3(uBare*ease(0.,1.,(uFly-.35)*1.5-abs(vP.y-uLampAt.y)*.055)*(.80+.34*pow(max(.5+.5*sin(uTime*1.5-st*.55),0.),3.))*(1.+.10*uKick+.12*uLow),max(0.,dot(normal,normalize(uEyeAt-vP))),max(0.,dot(normal,uMoon)));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP*${S.toFixed(2)},1.); }`
export const TOWER_F = COMMON + LIGHT + HER + `varying vec3 vP, vN, vW, vL;
void main(){ vec3 N=normalize(vN); float st=floor((vP.y+11.)/1.9), lit=vL.x, v=vW.y, a=vW.z; vec3 c;
  float moon=vL.z, face=vL.y;
  if(vW.x<.5){ c=vec3(.05,.03,.05)+vec3(.30,.38,.6)*.10*moon; float rail=step(.5,fract(a*24./PI)); c+=lit*vec3(1.,.42,.10)*(.14+.25*rail)*step(abs(N.y),.5); }
  else if(vW.x<1.5){ float n=10., q=a*n/(2.*PI)+st*.5, i=floor(q), x=fract(q)-.5, px=fwidth(q), ph=h1(i+st*13.); float rib=1.-smoothstep(.03,.03+px*1.5+.02,.5-abs(x));
    float arch=v<.58?abs(x)-.27:length(vec2(x,(v-.58)*.85))-.27; arch=max(arch,.12-v); float win=1.-smoothstep(-.02,.02+px,arch), bar=(1.-smoothstep(.0,.02+px,abs(x)))+(1.-smoothstep(.0,.03,abs(v-.45)));
    vec3 paper=mix(vec3(.80,.10,.020),vec3(1.,.34,.065),ease(.0,.5,v)*(1.-.7*ease(.5,1.,v))); c=paper*(.10+.42*face*face)*lit; c=mix(c,mix(vec3(1.,.36,.06),vec3(1.,.58,.17),ph)*(.50+1.5*ph*ph)*(.25+.75*face)*lit,win); c*=1.-.72*max(rib,win*min(1.,bar)*.8); c+=vec3(.02,.014,.03); }
  else if(vW.x<2.5){ float ray=.6+.4*cos(a*20.); c=vec3(1.,.27,.045)*lit*(.62-.52*v)*ray+vec3(.016,.012,.028); }
  else { float tile=.75+.25*cos(a*40.); c=(vec3(.022,.014,.030)+vec3(.45,.62,.75)*.20*moon)*tile; float bead=v<.1?1.:0.; float q=abs(fract(a*16./(2.*PI))-.5); c+=bead*lit*vec3(1.,.55,.16)*(.35+2.6*(1.-smoothstep(.06,.20,q))); }
  c+=her(vP*S,N)*(vW.x>2.5?.10:.22); gl_FragColor=vec4(c,1.); }`

// one tread with its post, many times along the winding; and its piece of the two beams below and of the rail (1 wide here: each goes on to where the next begins)
export function stairGeometry(THREE, count) { const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g }, p = [], n = [], f = []
  for (const g of [box(.24, .05, .62, 0, 0, 0), box(.022, .52, .022, 0, .27, .29), box(1, .024, .024, 0, .53, .29), box(1, .09, .05, 0, -.06, .25), box(1, .09, .05, 0, -.06, -.25)]) { const from = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) f.push(i + from); g.dispose() }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(f); g.setAttribute("aStep", new THREE.InstancedBufferAttribute(Float32Array.from({length: count}, (_, i) => i), 1)); g.instanceCount = count; return g }
export const STAIR_V = COMMON + `attribute float aStep; uniform float uStair, uSteps, uTurn; varying vec3 vP, vN; varying float vIn;
void main(){ float gap=HH/uSteps, beam=step(.3,abs(position.x)), y=(aStep+beam*position.x)*gap+Y0, th=K*y+uTurn, tr=(1.62-1.*clamp((y+11.)/36.1,0.,1.))*1.36+.34, r=mix(4.62*(1.+.26*(1.-ease(-11.,7.,y))),tr,uStair);
  vec3 er=vec3(sin(th),0.,cos(th)), et=vec3(cos(th),0.,-sin(th));
  vec3 C=er*r+vec3(0.,y,0.); vec2 d=C.xz-uEyeAt.xz; float t=-dot(uEyeAt.xz,d)/max(dot(d,d),.001); // behind the lantern, or behind the lens: not drawn
  if(uStair>.99&&t>0.&&t<1.&&length(uEyeAt.xz+d*t)<(1.62-1.*clamp((y+11.)/36.1,0.,1.))-.25||dot(C-uEyeAt,-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))<-.5){ gl_Position=vec4(2.,2.,2.,1.); vP=C; vN=er; vIn=0.; return; }
  vec3 q=position; q.x*=1.-beam; q.x*=mix(1.,.62,uStair); q*=1.-mix(ease(12.,16.,y),ease(22.5,24.,y),uStair); q.y+=q.x*mix(.52,1.15,uStair)*step(.1,position.y); vP=er*(r+q.z)+et*q.x+vec3(0.,y+q.y,0.); vN=er*normal.z+et*normal.x+vec3(0.,normal.y,0.); vIn=q.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.); }`
export const STAIR_F = COMMON + LIGHT + `varying vec3 vP, vN; varying float vIn;
void main(){ vec3 N=normalize(vN); vec3 c=barkLit(vec3(.26,.20,.16),N,vP,.8); float in1=max(0.,dot(N,normalize(vec3(-vP.x,-.3,-vP.z)))); c+=uBare*vec3(1.,.44,.12)*(.10+.5*in1); gl_FragColor=vec4(c,1.); }`

export const WHO_V = `uniform vec3 uAt; uniform float uSize; varying vec2 v; void main(){ v=position.xy; vec4 p=viewMatrix*vec4(uAt*${S.toFixed(2)},1.); p.xy+=position.xy*uSize*${S.toFixed(2)}; gl_Position=projectionMatrix*p; }`
// a hooded one from behind, a stick over the shoulder, the lamp held out to the bark
export const WHO_F = `uniform float uTime, uWalk, uRaise; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
void main(){ vec2 p=v; p.y-=.02*abs(sin(uWalk)); float k=clamp((p.y+.62)/.95,0.,1.), cloak=max(abs(p.x+.04*sin(uWalk)*(1.-k))-mix(.30,.10,k),max(-p.y-.62,p.y-.34)), head=length((p-vec2(.02,.42))*vec2(1.,.82))-.135;
  float leg=min(seg(p,vec2(-.08,-.55),vec2(-.10+.10*sin(uWalk),-.88)),seg(p,vec2(.08,-.55),vec2(.10-.10*sin(uWalk),-.88)))-.045; vec2 hand=mix(vec2(.50,.16),vec2(.38,.64),uRaise); float arm=seg(p,vec2(.05,.20),hand)-.040, d=min(min(cloak,head),min(leg,arm)), e=fwidth(d);
  float al=1.-smoothstep(-e,e,d); if(al<.05) discard; vec3 c=vec3(.010,.010,.018)+vec3(1.,.44,.13)*2.2*exp(-length(p-hand)*3.4)*smoothstep(-.085,.0,d)*smoothstep(-.06,.14,p.x); gl_FragColor=vec4(c,al); }`
