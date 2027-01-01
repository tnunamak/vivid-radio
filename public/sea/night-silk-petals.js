// One petal, some ninety times. It is a strip of cloth that is bent by one number: 0 it stands in the wall of the closed flower, which is a hall, 1 it lies open.
// Silk lives from the light behind it. So each petal knows which two lie before it, toward the heart, and which two behind it, toward the night: where they cover it the light that comes through is darker
// and deeper in colour, where they part it is bright. Nothing is drawn through anything else for this: it is all reckoned in the one dot that is seen.
import {HER} from "./night-her.js"
export const M = 4.4 // one of the flower's own measures in metres. All in here is in its own; only what goes to the lens, and her light, is in metres
export const WALL = 9.5, TURNIN = 1.17 // how long the wall is from the floor to the top, and how far it leans in
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
/** How wide a petal is along its length (0..1): narrow where it grows, widest past the middle, and a fine point. */
const WIDTH = /* glsl */`float wide(float s){float e=clamp((s-.42)/.58,0.,1.);return (.26+.74*smoothstep(0.,.58,s))*pow(max(1.-pow(max(e,0.),2.1),0.),.72);}`

// where: angle, length, half width, 0 white .. 1 outer blade.  bend: how far it opens at the root and at the tip, its turn in the opening 0..1, a number of its own.
// root: radius, height, angles to the two petals that lie before it.  lie: radius of its wall while it is shut, angles to the two that lie behind it
export const PETAL_VERT = NOISE + WIDTH + /* glsl */`
attribute vec4 where,bend,root; attribute vec3 lie;
uniform float uLate,uOpen,uTime,uBreath,uGap,uSway;
varying vec3 vP,vN,vT; varying vec2 vUV; varying vec4 vLie; varying vec3 vKind,vOut; varying float vHigh;
float foot(){ return mix(root.x*.22,.285,where.w); } // the radius at which it begins while the flower is shut
float wall(float u){ return (u*where.y-lie.x+foot())/${WALL.toFixed(1)}; } // below 0 it is still the floor, 1 is the top
float turn(float u,float k){ float outer=where.w,b=wall(u);
  float closed=mix(1.28,.25-${TURNIN.toFixed(2)}*b+.5*outer*smoothstep(.86,1.04,b),smoothstep(-.10,.12,b))+uBreath*.02*sin(b*6.);
  float far=u*u,open=mix(bend.x,bend.y,smoothstep(0.,1.,u))+(.25+.75*outer)*.55*far*far;
  float kk=smoothstep(0.,1.,clamp(k*1.55-.55*u,0.,1.));
  open+=uLate*(.07*u+.04)+uSway*(.055*sin(uTime*.55+bend.w*6.28-u*2.6)+.035*sin(uTime*.91+bend.w*17.-u*4.))*u;
  return mix(closed,open,kk)-.45*far*kk*(1.-kk);
}
void main(){
  float s=position.y,w=position.x,outer=where.w,k=clamp(uOpen*1.75-bend.z*.75,0.,1.),L=where.y,in1=smoothstep(0.,1.,k),r=mix(foot(),root.x,in1),y=mix(mix(root.y*.25,-.10,outer),root.y,in1) /* shut, the white ones begin under the sheaf */,th,du=s/14.;
  for(int i=0;i<14;i++){th=turn((float(i)+.5)*du,k);r+=sin(th)*du*L;y+=cos(th)*du*L;}
  th=turn(s,k);
  float kk=smoothstep(0.,1.,k),shut=1.-kk,W=max(where.z*mix(mix(wide(s),.95*pow(max(1.-pow(max(s,0.),4.),0.),.7),outer),wide(s),kk),.004),x=w*W;
  // across: a shallow channel, a lazy wave along the edge, and while it is closed one edge lies over the neighbour
  float wave=sin(s*9.+bend.w*40.+uTime*.525)*.5+sin(s*17.-bend.w*23.-uTime*.405)*.28,edge=w*w*w,rise=smoothstep(.1,.5,s);
  float cup=mix(mix(.02,0.,outer),.34,kk)*mix(1.,.6,outer),lean=mix(.018,.13,outer)*(1.-kk*kk),plea=.007*shut+.022*kk /* lower than the gap to the next, or one would cut the other */,curl=mix(.012,.24,kk)*rise;
  float h=cup*w*w*W+curl*W*edge*wave+lean*x+plea*W*sin(w*7.5+bend.w*30.)-.05*W*kk*exp(-w*w*60.);
  float slope=2.*(cup-.16*shut*outer)*w+3.*(curl+.09*shut*outer*rise)*w*w*wave+lean+(plea+.043*shut*outer)*7.5*cos(w*7.5+bend.w*30.)+6.*w*kk*.05*exp(-w*w*60.);
  vec2 n2=vec2(-cos(th),sin(th));
  // the way in: before us the folds are drawn aside like a curtain, from the floor up to a point
  float b=wall(s),g=uGap*(1.-smoothstep(.55,1.,k))*mix(1.,smoothstep(-.22,.10,b),outer)*(1.-smoothstep(.10,.66,b)),a=where.x; a=(a<0.?-1.:1.)*sqrt(a*a+g*g)+shut*.16*(s-.45);
  float ph=a+shut*x/max(r,.7);
  vec3 A=vec3(sin(ph),0.,cos(ph)),S=vec3(cos(ph),0.,-sin(ph)),Y=vec3(0.,1.,0.);
  // Shut, the outer ones lie like tiles, each over the next, once round the flower; and where many are drawn aside to one place each has its own depth there. Over the way in the left side lies over the right one
  float q=abs(where.x),e=1.-smoothstep(0.,1.2,q); h-=shut*outer*.30*(where.x<0.?e:(1.-e)*(1.-smoothstep(1.2,3.14,q)))*smoothstep(.2,1.2,r);
  vec3 P=A*(r+h*n2.x)+Y*(y+h*n2.y)+S*x*kk;
  vN=A*n2.x+Y*n2.y-S*slope; vT=A*sin(th)+Y*cos(th);
  vP=P; vUV=vec2(w,s); vLie=vec4(x-r*root.z,x-r*root.w,W,kk); vKind=vec3(outer,bend.w,b); vOut=vec3(x-r*lie.y,x-r*lie.z,r);
  gl_Position=projectionMatrix*viewMatrix*vec4(P*${M.toFixed(1)},1.); vHigh=gl_Position.y/gl_Position.w*.5+.5;
}`

export const PETAL_FRAG = NOISE + HER + /* glsl */`
uniform sampler2D uSilk; uniform vec3 uEye,uLampAt; uniform float uHeart,uSeam,uNight,uLamp,uMoon,uPulse,uPulseGlow,uBloom,uHeartY,uOwn,uArch;
varying vec3 vP,vN,vT; varying vec2 vUV; varying vec4 vLie; varying vec3 vKind,vOut; varying float vHigh;
void main(){
  float w=vUV.x,s=vUV.y,aw=abs(w),outer=vKind.x,own=vKind.y,b=vKind.z,kk=vLie.w,shut=1.-kk;
  vec3 N=normalize(vN),T=normalize(vT),V=normalize(uEye-vP); float face=dot(N,V),inner=gl_FrontFacing?0.:1.; // asked of the cloth itself: seen along its edge, the folds in the normal would give now one side, now the other. The inner side looks to the heart, and lies above when it is open
  inner=max(inner,(1.-outer)*shut*(1.-ss(.12,.34,abs(face)))); // the floor of the hall, from hardly below it, is no darker than from above
  // threads of the cloth: long fine lines, from a small picture that was made once; far off it is only smooth
  vec2 f=texture2D(uSilk,vec2(w*.53+own*7.,s*.33+own*3.)).rg*.42-.21; float l1=f.x,l2=f.y,ribs=cos(w*18.85)*.5+.5; ribs*=ribs;
  vec3 n=normalize(N+cross(N,T)*(cos(w*(7.+5.*own)+own*30.)*.16*(1.-outer*.4)+l1*.5+l2*.35+outer*.30*sin(w*18.85)*(1.-ss(.05,.10,fwidth(w))))),no=inner>.5?n:-n;
  float rib=exp(-sq(w*22.))*(1.-ss(.75,1.,s)),thin=ss(.30,1.,aw),hem=ss(.80,1.,aw+.10*l1)*(.5+.3*sin(s*19.+own*30.+w*2.));

  // who covers it: the two toward the heart, the two toward the night. Where an edge runs behind the cloth a little light slips by it
  float soft=.06+.42*s*vLie.z*kk; vec2 sh=smoothstep(-soft,soft*.6,vLie.z*.95-abs(vLie.xy)),oc=smoothstep(-.10,.07,vLie.z*.95-abs(vOut.xy)),slip=oc*(1.-oc);
  float shade=1.-(1.-(1.-.76*sh.x)*(1.-.76*sh.y))*(1.-ss(.70,1.02,s))*mix(.55,1.,kk)*mix(1.,.8,outer),two=oc.x*oc.y,one=max(oc.x,oc.y),line=(slip.x+slip.y)*2.;

  vec3 pearl=mix(vec3(.72,.80,.54),vec3(.92,.90,.86),ss(.05,.50,s)); pearl=mix(pearl,vec3(.98,.50,.66),ss(.45,1.,s)*(.30+.6*own));
  vec3 rose=mix(vec3(.46,.13,.20),vec3(.60,.20,.36),ss(.2,.8,s)),skin=mix(pearl,rose,outer);
  // the light in the heart: on the side that looks at it, and through the cloth on the other
  vec3 to=vec3(0.,uHeartY,0.)-vP; float d=length(to); to/=d; float fall=1./(1.+sq(d/2.9)*(.6+.4*d/2.9)),ndl=dot(n,to);
  vec3 glow=mix(mix(vec3(1.,.80,.50),vec3(1.,.90,.84),ss(1.,4.,d)),vec3(.30,.40,1.),ss(3.6,9.,d)*.85*kk); glow=mix(mix(vec3(1.,.58,.26),vec3(.74,.17,.52),ss(1.1,3.3,d)),glow,uBloom*uBloom); glow=mix(glow,vec3(1.,.50,.46),outer*.70*(1.-ss(5.,11.,d)*.5));
  float through=(.30+.70*thin)*(1.-.55*rib)*(1.+.9*l1+.6*l2),lines=(1.+.80*l1+.75*l2)*(1.-.22*rib+.18*exp(-sq((aw-.09)*20.)));
  vec3 warm=glow*uHeart*fall,c=skin*mix(vec3(1.),vec3(1.35,.62,.50),outer)*warm*mix(through*mix(.95,.55,outer),(.10+.90*sat(ndl*.75+.25))*lines,inner)*shade*ss(0.,.16,s);
  c+=mix(vec3(.045,.05,.26),vec3(.10,.012,.07),outer)*uBloom*(1.-shade*.6)*(.5+.5*(1.-ss(3.,12.,d)))*lines*.50;
  c+=mix(vec3(1.,.90,.80),vec3(1.,.40,.34),outer)*warm*(.05+.22*hem)*thin*(.3+.7*shade); // the thin edge drinks the light
  c+=warm*pow(sat(1.-sq(dot(T+n*l1*.25,normalize(to+V)))),22.)*.20*inner*shade*(1.-.5*outer); // silk: a long soft gleam across the threads

  // the night outside. On the outer side it is a cool light from above; inside the closed hall it comes through the petals, through one of them pale, through two rose, through three wine
  float moon=sat(dot(no,vec3(-.53,.72,.43))*.7+.3); c+=skin*vec3(.20,.34,.95)*uMoon*(moon*moon*(.6+.8*ribs*outer)*lines+.05)*mix(1.,kk,inner)+vec3(.25,.40,1.)*uMoon*.22*pow(sat(1.-abs(face)),3.);
  vec3 glass=mix(mix(vec3(.60,.46,1.),vec3(.95,.15,.38),one),vec3(.20,.018,.20),two)+vec3(1.,.55,.40)*line*.8; float side=.52+.48*dot(N,vec3(.78,-.1,-.62));
  c+=glass*uNight*shut*inner*(.05+.95*ss(.02,.62,b))*side*side*(.55+.45*thin)*(1.-.5*rib)*(1.+1.1*l1+.7*l2);
  // the small lamp, and her own light; a little of hers goes through
  vec3 la=uLampAt-vP; float ld=dot(la,la); c+=skin*vec3(1.,.56,.24)*uLamp*sat(dot(no,la/sqrt(ld))*.6+.4)/(1.+ld*8.); c+=(skin+.12)*her(vP*${M.toFixed(1)},no)*(.7+.6*ribs*outer)*lines;
  // from outside: what shines out of the way in lies on the folds beside it; and each blade sinks away under the next
  float front=ss(.4,2.2,vP.z)*(1.-inner)*(1.-ss(.0,.2,V.y)*(1.-ss(-.15,-.03,b))); c+=vec3(1.,.50,.26)*(.25+skin)*uSeam*shut*front*exp(-max(abs(vP.x)-uArch*(1.-ss(.1,.66,b)),0.)*2.6)*(1.-ss(.45,.95,b))*(.6+.4*ribs)*lines;
  c*=mix(1.,.30,shut*(1.-outer)*(1.-inner)); c*=mix(1.,mix(.22,1.,ss(-.98,-.1,w))*mix(.5,1.,1.-ss(.75,1.,w)),shut*outer*(1.-inner));
  // a low note, or her stroke, runs outward through the cloth
  c+=skin*warm*uPulseGlow*exp(-sq((d-uPulse)/1.1))*(.32+sat(l1+.2))*shade;
  c*=mix(1.,mix(.30,1.,ss(.10,.62,vHigh)),uBloom*uOwn); // it is darker where our jellyfish swims
  gl_FragColor=vec4(c,1.);
}`

/** Strips of cloth as one drawing: those from `from` up to `to` of the list: {a, L, W, kind, from, to, turn, own, r, y, R}. */
export function petals(THREE, list, from, to, along, across = 8) {
  const g = new THREE.InstancedBufferGeometry(), at = [], index = [], n = across + 1
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) at.push(i / across * 2 - 1, 1 - Math.pow(1 - j / along, 1.35), 0) // closer together toward the point, which is round
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const p = j * n + i; index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index)
  const round = x => Math.atan2(Math.sin(x), Math.cos(x)), where = [], bend = [], root = [], lie = []
  /** The nearest on either side among those from a up to b of the list */
  const beside = (p, a, b) => { let left = -9, right = 9; for (let j = Math.max(0, a); j < Math.min(list.length, b); j++) { const d = round(list[j].a - p.a); if (d < 0 && d > left) left = d; if (d >= 0 && d < right) right = d } return [left, right] }
  const order = list.map((p, i) => i).slice(from, to); if (list[from].kind) order.sort((i, j) => Math.abs(round(list[i].a)) - Math.abs(round(list[j].a))) // the blades that stand before us first: they hide the others
  order.forEach(i => { const p = list[i]
    where.push(round(p.a), p.L, p.W, p.kind); bend.push(p.from, p.to, p.turn, p.own); root.push(p.r, p.y, ...beside(p, i - 14, i)); lie.push(p.R, ...beside(p, i + 1, i + 15)) })
  for (const [name, a, n] of [["where", where, 4], ["bend", bend, 4], ["root", root, 4], ["lie", lie, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(a), n))
  g.instanceCount = to - from; return g
}

/** The threads of the silk, once for all petals: in red long lines along it, in green finer ones. It goes on without a seam at all four edges. In pieces. */
export function* silk(THREE, random, size = 256) {
  const data = new Uint8Array(size * size * 4), even = (n, m) => { const a = Float32Array.from({length: n * m}, random); return (x, y) => { const X = x * n, Y = y * m, i = Math.floor(X), j = Math.floor(Y), s = t => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j), at = (i, j) => a[j % m * n + i % n]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v } }, long = even(64, 16), fine = even(128, 28)
  for (let y = 0; y < size; y++) { for (let x = 0; x < size; x++) { const k = (y * size + x) * 4; data[k] = long(x / size, y / size) * 255; data[k + 1] = fine(x / size, y / size) * 255; data[k + 3] = 255 } if (y % 24 === 23) yield "threads of silk" }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}
