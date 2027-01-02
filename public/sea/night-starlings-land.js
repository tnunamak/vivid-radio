// Where it happens: the evening sky with its low sun and far ranges, the soft hill, the bare tree, the grass on the crest, somebody small in a long coat, and the first bird.
import {KIT} from "./night-starlings-flock.js"
/** Where the sun stands, as a slope sideways and upwards from the eye. */
export const SUN = [.030, .040]
const LIGHT = /* glsl */`const vec2 SUN=vec2(${SUN[0].toFixed(3)},${SUN[1].toFixed(3)}); const vec3 WARM=vec3(1.,.44,.15);\n`

export const SKY_VERT = /* glsl */`uniform vec4 uRay; varying vec2 v,vQ; void main(){ v=position.xy; vQ=(position.xy+uRay.zw)/uRay.xy; gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = KIT + LIGHT + /* glsl */`
uniform float uTime,uBloom,uAspect,uPixel,uHold,uLate; uniform vec2 uAt; varying vec2 v,vQ;
void main(){
  float y=vQ.y,up=max(y,0.); vec2 s=vQ-SUN; float d=length(s),sunny=exp(-sq(s.x)*18.);
  // amber over the hills, rose above it, and the night that waits at the top
  vec3 c=mix(vec3(.50,.175,.062),vec3(.36,.135,.135),ss(0.,.11,up)); c=mix(c,vec3(.185,.095,.205),ss(.06,.22,up)); c=mix(c,vec3(.050,.048,.150),ss(.17,.38,up)); c=mix(c,vec3(.016,.022,.075),ss(.34,.56,up));
  // high thin clouds, combed by the wind and lit from below
  float veil=ss(.05,.13,y)*(1.-ss(.30,.60,y)); if(veil>0.){ vec2 w=vec2(vQ.x*3.4+y*2.6+uTime*.0035,y*15.-vQ.x*3.2); float m=0.,f=.52; for(int i=0;i<4;i++){ m+=f*vn(w); w=w*vec2(2.1,1.9)+vec2(3.7,8.1); f*=.5; }
  float lit=ss(.47,.74,m); c*=1.-.28*(1.-ss(.26,.50,m))*veil; c+=mix(vec3(.50,.17,.085),vec3(.25,.085,.15),ss(.10,.34,y))*lit*veil*(.55+.55*uBloom)*(.55+.45*sunny); }
  // the one light, soft and hot
  float low=1.-.22*uHold-.45*uLate; c+=WARM*(1.5*exp(-d*24.)+.50*exp(-d*7.)+.10*exp(-d*2.5))*low;
  // and what of it comes through the great bird: long rays, and a warmth behind its wings
  if(s.y>-.02&&uBloom>0.){ float q=atan(s.x,max(s.y,.001)),ray=vn(vec2(q*7.+uTime*.05,1.))*.6+vn(vec2(q*17.-uTime*.07,7.))*.4; c+=WARM*vec3(.9,.8,1.)*.55*ss(.42,.85,ray)*exp(-d*5.2)*ss(.02,.10,d)*ss(-.02,.05,s.y)*uBloom; }
  vec2 e=(v-uAt)*vec2(uAspect,1.); c*=1.-.30*uBloom*ss(.20,.46,y); c+=vec3(.30,.105,.060)*exp(-dot(e-vec2(.0,-.10),e-vec2(.0,-.10))*5.)*uBloom*(1.+.35*uLate);
  c=mix(c,vec3(4.4,2.5,1.05)*(1.-.45*ss(.0,.028,d)),1.-ss(.0235,.0295+uPixel,d));
  // the valley: five ranges in the mist, the nearer the darker, and far down in it a river that holds the light
  float pw=uPixel*1.2+.0006;
  for(int i=0;i<5;i++){ float k=float(i),n=k/4.,base=.010-.012*k-.0085*k*k; // a range is reckoned only where it can be seen: not over its highest top, nor where the next one hides it all; the river lies a little above its range
    if(y>max(base+.55*(.030+.018*k),i==2?-.006:-1.)+pw||(i<4&&y<base-.0205-.017*k-.45*(.048+.018*k)-pw)) continue;
    float fr=10.-1.5*k,h=vn(vec2(vQ.x*fr+k*7.3+2.,k*3.1))*.65+vn(vec2(vQ.x*fr*3.1+k*5.,k+9.))*.25+vn(vec2(vQ.x*fr*9.,k+4.))*.10;
    float r=base+(h-.45)*(.030+.018*k),below=max(r-y,0.); vec3 top=mix(vec3(.33,.125,.115),vec3(.028,.020,.060),sqrt(n)),mist=mix(vec3(.50,.19,.095),vec3(.090,.052,.130),sqrt(n)); mist=mix(mist,mist*vec3(1.5,1.2,.95),sunny);
    vec3 land=mix(mist,top,exp(-below*(70.-9.*k))); land+=WARM*.16*(1.-n)*sunny*exp(-below*160.);
    c=mix(c,land,1.-ss(r-pw,r+pw,y));
    if(i==2){ float deep=max(.008-y,.002),bend=.215+.085*sin(deep*62.+1.6)+.030*sin(deep*131.+2.); float wide=.0022+.16*deep*deep*5.,shore=1.-ss(wide*.6,wide+pw*2.,abs(vQ.x-bend)); c=mix(c,vec3(1.75,.80,.29)*(.55+.45*vn(vec2(vQ.x*60.,y*900.+uTime*.6))),shore*ss(.014,.030,deep)*.9*(1.-.3*uLate)); } }
  // it is darker where our jellyfish swims
  c*=1.-.72*ss(.10,.34,-y); vec2 j=vec2(v.x*uAspect/.22,(v.y+.24)/.24); c*=1.-(.18+.30*uBloom)*exp(-dot(j,j));
  gl_FragColor=vec4(max(c*(1.-.10*uHold)+(hash(gl_FragCoord.xy)-.5)*.003,vec3(0.)),1.);
}`

/** The height of the hill; its crest is the place of the person, 0. */
export function hill(x, z) { const r = x * x * .64 + z * z, far = r / (r + 30), e = Math.max(0, x - .9 + .05 * z); return -9 * r / (r + 484) - 8.5 * e * e / (e * e + 60) - .5 * Math.max(0, e - 5) - .25 * Math.max(0, -z - 5) + .16 * Math.sin(x * .35 + 1) * Math.sin(z * .30 + .4) * far + .10 * Math.sin(x * 1.1 + 2) * far }
export function* ground(THREE, nx = 72, nz = 64) {
  const at = [], normal = [], index = [], way = (i, n, size) => { const k = i / n * 2 - 1; return size * (.11 * k + .89 * k * k * k) }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = way(i, nx, 130), z = way(j, nz, 90), e = .05, a = hill(x - e, z) - hill(x + e, z), b = hill(x, z - e) - hill(x, z + e), l = Math.hypot(a, 2 * e, b); at.push(x, hill(x, z), z); normal.push(a / l, 2 * e / l, b / l); if (i === nx && j % 2 === 1) yield "the hill" }
  for (let j = 0; j < nz; j++){ for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; index.push(p, q, p + 1, p + 1, q, q + 1) } if(j%8===7)yield "hill indices" }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g
}
export const HILL_VERT = /* glsl */`varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
export const HILL_FRAG = KIT + LIGHT + /* glsl */`uniform vec3 uEye; uniform float uBloom,uTime; varying vec3 vP,vN;
void main(){
  vec3 V=uEye-vP; float far=length(V); V/=max(far,.001); float fine=1.-ss(14.,50.,far);
  float comb=vn(vec2(vP.x*9.+vP.z*.8,vP.z*2.4))*.55+vn(vec2(vP.x*21.-vP.z*2.,vP.z*5.5))*.45; comb=mix(.5,comb,fine); float wide=vn(vP.xz*.16+5.),wind=vn(vP.xz*vec2(.22,.35)+vec2(-uTime*.16,0.));
  vec3 N=normalize(vN+vec3(comb-.5,0.,wide-.5)*.3); float graze=1.-sat(dot(N,V)),crest=exp(-sq(vP.x)*.010-sq(vP.z)*.020);
  // the side that looks at us has only the light of the sky above; over the crest comes the evening
  vec3 c=vec3(.060,.045,.110)*(.35+.95*comb)*(.45+.9*wide)+vec3(.050,.022,.040)*wind*(.4+comb)*(.3+.7*crest);
  c+=WARM*.42*sq(sq(graze))*(.2+.8*comb)*crest; c*=1.-.35*uBloom; c*=.34+.50*exp(-max(vP.z-2.,0.)*.16);
  gl_FragColor=vec4(c,1.);
}`

/** The grass: close on the crest, where it stands against the light, and in tufts down the side that looks at us. root: its foot and a number of its own; position: side, height, 0. */
export function* grass(THREE, random, count = 6400) {
  const g = new THREE.InstancedBufferGeometry(), root = new Float32Array(count * 4)
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.60, .5, 0, .60, .5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  const tufts = Array.from({length: 260}, () => [random(), random()])
  for (let i = 0; i < count; i++) { let x, z; const k = random() * 2 - 1, edge = i > count * .55; if (edge) { x = (k * .30 + k * k * k * .70) * 26; z = -2.2 + 3.2 * random() } else { const t = tufts[i % 260], a = random() * 6.2832, r = .55 * Math.sqrt(random()); z = .6 + 13.5 * t[1] ** 1.4 + Math.sin(a) * r; x = (t[0] * 2 - 1) * (9 - .30 * z) + Math.cos(a) * r }
    root.set([x, hill(x, z) - .03, z, random()], i * 4); if (i % 180 === 179) yield "the grass" }
  g.setAttribute("root", new THREE.InstancedBufferAttribute(root, 4)); g.instanceCount = count; return g
}
export const GRASS_VERT = KIT + /* glsl */`attribute vec4 root; uniform float uTime,uPixel,uWind,uBloom; uniform vec3 uEye; varying vec3 vC;
void main(){ float s=root.w,y=position.y,far=length(uEye-root.xyz),h=(.10+.34*s*s*s+.12*fract(s*17.))*(.75+.6*vn(root.xz*.9)),thick=max(.012,uPixel*far*.45),front=ss(.8,4.,root.z);
  float gust=vn(root.xz*vec2(.22,.35)+vec2(-uTime*.16,0.)),bend=-.25+(s-.5)*.9-(.9*gust+.15*sin(uTime*1.3+root.x*.9+s*4.))*(.5+uWind); vec3 p=root.xyz+vec3(position.x*thick*(1.+.6*front)+bend*h*y*y,h*y*(1.-.18*bend*bend),0.);
  float sunny=exp(-abs(root.x-.9)*.20); vC=mix(vec3(.018,.012,.030)+vec3(.95,.40,.13)*.62*y*y*sunny*(.35+.65*s),vec3(.016,.012,.030)+vec3(.085,.045,.085)*y*(.25+gust)*exp(-root.z*.10),front)*(1.-.3*uBloom*front); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GRASS_FRAG = /* glsl */`varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`

/** Numbers by chance that are the same in every song: the tree was chosen by eye among many. */
const chosen = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
/** The bare tree: one trunk that divides five times. position is the middle of the branch there, thick its radius. */
export function* tree(THREE, foot) {
  const random = chosen(17)
  const at = [], normal = [], thick = [], index = [], unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const tube = (line, radii, sides) => {
    const first = at.length / 3
    for (let i = 0; i < line.length; i++) { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = unit(cross(d, Math.abs(d[2]) < .95 ? [0, 0, 1] : [1, 0, 0])), t = cross(d, s)
      for (let j = 0; j < sides; j++) { const q = j / sides * Math.PI * 2, c = Math.cos(q), e = Math.sin(q); at.push(...line[i]); normal.push(s[0] * c + t[0] * e, s[1] * c + t[1] * e, s[2] * c + t[2] * e); thick.push(radii[i] * (sides > 6 ? .84 + .32 * Math.abs(Math.sin(j * 2.1 + i * .9)) : 1)) } }
    for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides) }
  }
  const STEPS = [9, 7, 5, 4, 3, 2], SIDES = [9, 7, 5, 4, 3, 3], MANY = [4, 4, 3, 3, 3, 0], LONG = [2.0, 2.2, 1.15, .74, .46, .28]
  const limb = function* (p, d, r, level) {
    const n = STEPS[level], long = LONG[level] * (.82 + .36 * random()), line = [p], radii = [r * (level ? 1 : 1.35)], ways = [d], w = level ? .42 : .22; let q = p, e = d
    for (let i = 0; i < n; i++) { e = unit([e[0] + (level ? .05 : .13) + (random() - .5) * w, e[1] + (random() - .5) * w + .05, e[2] + (random() - .5) * w * .7]); q = [q[0] + e[0] * long / n, q[1] + e[1] * long / n, q[2] + e[2] * long / n]; line.push(q); ways.push(e); radii.push(r * (1 - .52 * (i + 1) / n)) }
    tube(line, radii, SIDES[level])
    for (let c = 0; c < MANY[level]; c++) {
      const k = level ? .30 + .70 * (c + .8) / MANY[level] : .66 + .34 * (c + .6) / MANY[level], i = Math.min(n, Math.round(k * n)), turn = c * 2.4 + random() * 1.1 + level * .7, o = ways[i]
      const to = !level && !c ? unit([.95, .42, .12]) /* the long bough over the person */ : unit([o[0] + Math.cos(turn) * .95, o[1] * .75 + .18 + .28 * random(), o[2] + Math.sin(turn) * .60]); yield* limb(line[i], to, radii[i] * .68, level + 1) }; if (level === 3) yield "the tree"
  }
  yield* limb(foot, unit([-.30, 1, 0]), .36, 0)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); yield "tree positions"; g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute("thick", new THREE.Float32BufferAttribute(thick, 1)); yield "tree normals"; g.setIndex(index); return g
}
export const TREE_VERT = KIT + /* glsl */`attribute float thick; uniform vec3 uEye; uniform float uTime,uPixel,uWind; varying vec3 vP,vN;
void main(){ vec3 p=position; float up=max(p.y-1.5,0.); p.x+=up*up*.0022*(.5+uWind)*sin(uTime*.7+p.x*.3)+.012*sin(uTime*1.7+p.x*3.+p.y*2.)*ss(3.,6.,p.y); p+=normal*max(thick,uPixel*length(uEye-p)*.36); vP=p; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const TREE_FRAG = KIT + LIGHT + /* glsl */`uniform vec3 uEye; varying vec3 vP,vN;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); float edge=sq(1.-sat(abs(dot(N,V)))),bark=vn(vec2(vP.x*14.+vP.z*9.,vP.y*2.5));
  vec3 c=vec3(.016,.011,.026)*(.6+.8*bark)+vec3(.030,.026,.055)*sat(N.y)*.5; c+=WARM*.42*edge*sat(N.x*.7+.3)*(.5+.5*bark)*exp(-max(vP.y-1.,0.)*.22); gl_FragColor=vec4(c,1.); }`

const SEG = /* glsl */`float seg(vec2 p,vec2 a,vec2 b,float r,float R){ vec2 d=b-a; float h=sat(dot(p-a,d)/max(dot(d,d),1e-5)); return length(p-a-d*h)-mix(r,R,h); }\n`
// Somebody small in a long coat, drawn in metres from the feet up. uHand: where the open hand is
export const MAN_VERT = /* glsl */`varying vec2 v; void main(){ v=position.xy*1.3+vec2(0.,1.2); vec4 q=viewMatrix*vec4(0.,0.,0.,1.); q.xy+=v; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = KIT + LIGHT + SEG + /* glsl */`uniform vec2 uHand; uniform float uTime,uWind; varying vec2 v;
void main(){ vec2 p=v; float w=.6+uWind,blow=w*(.09+.030*sin(uTime*1.1)+.020*sin(uTime*1.9+p.y*5.));
  // the coat: narrow shoulders, a belt, and a wide hem that the wind carries to the left
  float q=sat((1.34-p.y)/1.16),mid=-blow*q*q*1.5,half1=mix(.115,.115,ss(0.,.3,q))+.05*ss(.0,.10,q)*(1.-ss(.10,.38,q))+.17*q*q+.02*sin(p.x*16.+p.y*3.+uTime*1.5)*q; float hem=.19+.05*sin(p.x*7.+uTime*1.5)-.35*blow*sat(-p.x*2.);
  float d=max(abs(p.x-mid)-half1,max(p.y-1.35,hem-p.y));
  d=min(d,seg(p,vec2(-.07,.30),vec2(-.08,.04),.050,.042)); d=min(d,seg(p,vec2(.08,.30),vec2(.10,.04),.050,.042)); d=min(d,seg(p,vec2(-.08,.03),vec2(-.01,.02),.036,.028)); d=min(d,seg(p,vec2(.10,.03),vec2(.18,.02),.036,.028));
  // the head leans back and looks at the hand; loose hair
  d=min(d,length((p-vec2(.015,1.535))*vec2(1.08,.94))-.098); d=min(d,seg(p,vec2(.0,1.55),vec2(-.10-.5*blow,1.47),.100,.060)); d=min(d,seg(p,vec2(-.08,1.50),vec2(-.20-1.2*blow,1.36+.03*sin(uTime*1.7)),.060,.010)); d=min(d,seg(p,vec2(0.,1.30),vec2(.005,1.46),.060,.045)); d=min(d,seg(p,vec2(.10,1.535),vec2(.122,1.545),.018,.010));
  vec2 elbow=mix(vec2(.10,1.28),uHand,.50)+vec2(.07,-.09); d=min(d,seg(p,vec2(.06,1.26),elbow,.080,.060)); d=min(d,seg(p,elbow,uHand,.056,.030)); d=min(d,seg(p,uHand,uHand+vec2(.08,.015),.026,.014));
  d=min(d,seg(p,vec2(-.10,1.24),vec2(-.19-.4*blow,.80),.068,.045));
  float tail=seg(p,vec2(-.04,1.37),vec2(-.46-blow,1.27+.05*sin(p.x*9.+uTime*2.2)*w),.046,.030); d=min(d,tail);
  float e=max(fwidth(p.y),.002),body=1.-ss(-e,e,d),rim=ss(-.075,0.,d)*ss(-.06,.16,p.x-mid*.6);
  vec3 c=vec3(.016,.011,.026)+vec3(.020,.012,.030)*vn(p*vec2(26.,4.))+WARM*1.15*rim*ss(.1,1.3,p.y)+vec3(.34,.040,.025)*(1.-ss(-.02,.01,tail)); gl_FragColor=vec4(c*body,body); }`

// The first bird. uFly 0: it sits, 1: it flies; uBeat: its wings; uFace: to which side it looks
export const BIRD_VERT = /* glsl */`uniform vec3 uFirst; uniform float uFirstSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uFirst,1.); q.xy+=position.xy*uFirstSize; gl_Position=projectionMatrix*q; }`
export const BIRD_FRAG = KIT + LIGHT + SEG + /* glsl */`uniform float uFly,uBeat,uFace; varying vec2 v;
void main(){ vec2 p=v; p.x*=(uFace<0.?-1.:1.)/max(abs(uFace),.30);
  float d=seg(p,vec2(-.18,-.05),vec2(.14,.08),.120,.145); d=min(d,length(p-vec2(.28,.22))-.108); d=min(d,seg(p,vec2(.34,.22),vec2(.50,.19),.034,.006)); d=min(d,seg(p,vec2(-.20,-.08),vec2(-.58,-.20),.075,.045)); d=min(d,seg(p,vec2(.02,-.08),vec2(.03,-.27),.018,.016)+.20*uFly);
  vec2 a=vec2(.02,.06),b=a+vec2(-.04,.40*uBeat),c2=b+vec2(-.34,.34*uBeat-.06); float wing=min(seg(p,a,b,.12,.085),seg(p,b,c2,.085,.012)); vec2 f=vec2(.13,.02); wing=min(wing,min(seg(p,a+f,b+f,.10,.07),seg(p,b+f,c2+f,.07,.012))); d=min(d,wing+.6*(1.-uFly));
  float e=max(fwidth(v.y),.004),body=(1.-ss(-e,e,d))*(1.-ss(.94,1.,max(abs(v.x),abs(v.y)))); vec3 c=vec3(.014,.010,.026)+WARM*.75*ss(-.055,0.,d); gl_FragColor=vec4(c*body,body); }`
