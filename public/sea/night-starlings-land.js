// Where it happens: the evening sky with its low sun and far ranges, the soft hill, the bare tree, the grass on the crest, somebody small in a long coat, and the first bird.
import {KIT} from "./night-starlings-flock.js"
/** Where the sun stands, as a slope sideways and upwards from the eye. */
export const SUN = [.045, .050]
const LIGHT = /* glsl */`const vec2 SUN=vec2(${SUN[0].toFixed(3)},${SUN[1].toFixed(3)}); const vec3 WARM=vec3(1.,.46,.17);\n`

export const SKY_VERT = /* glsl */`uniform vec4 uRay; varying vec2 v,vQ; void main(){ v=position.xy; vQ=(position.xy+uRay.zw)/uRay.xy; gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = KIT + LIGHT + /* glsl */`
uniform float uTime,uBloom,uAspect,uPixel,uHold; uniform vec2 uAt; varying vec2 v,vQ;
float range(float x,float base,float amp,float f,float o){ return base+amp*(1.5*vn(vec2(x*f+o,o))+.5*vn(vec2(x*f*3.7+o,o+5.))-1.); }
void main(){
  float y=vQ.y;
  vec3 c=mix(vec3(.80,.40,.20),vec3(.56,.31,.30),ss(0.,.11,y)); c=mix(c,vec3(.30,.215,.37),ss(.07,.27,y)); c=mix(c,vec3(.115,.115,.27),ss(.22,.56,y));
  // long thin clouds, lit from below
  vec2 w=vec2(vQ.x*2.2+uTime*.0015,y*13.); float m=.60*vn(w+3.1)+.28*vn(w*2.3+7.7)+.12*vn(w*4.7+1.3);
  float high=ss(.05,.15,y)*(1.-ss(.36,.56,y)); c*=1.-.16*(1.-ss(.22,.52,m))*high; c+=vec3(.34,.15,.10)*ss(.50,.82,m)*high*(.40+.60*uBloom);
  // the one light
  float d=length(vQ-SUN); c+=WARM*(.55*exp(-d*9.)+.22*exp(-d*3.2))*(1.-.25*uHold); c+=vec3(3.2,1.75,.75)*(1.-ss(.016,.023,d));
  // and what of it the great bird carries: a soft warmth behind its breast
  vec2 e=(v-uAt)*vec2(uAspect,1.); c=mix(c,c*.80,uBloom*ss(.5,1.3,length(e))); c+=vec3(.50,.25,.14)*exp(-dot(e,e)*3.2)*uBloom;
  // three ranges in the mist, the nearer the darker
  float pw=uPixel*1.2+.0008,sunny=exp(-abs(vQ.x-SUN.x)*5.);
  float r1=range(vQ.x,.026,.012,7.,2.3),r2=range(vQ.x,.010,.011,10.,8.1),r3=range(vQ.x,-.012,.013,5.,14.7);
  vec3 mist=mix(vec3(.36,.24,.33),vec3(.72,.37,.24),sunny);
  c=mix(c,mix(mist,vec3(.34,.225,.33),.60*exp(-max(r1-y,0.)*45.)),1.-ss(r1-pw,r1+pw,y));
  c=mix(c,mix(mist*.72,vec3(.19,.130,.225),.80*exp(-max(r2-y,0.)*38.)),1.-ss(r2-pw,r2+pw,y));
  c=mix(c,mix(vec3(.17,.118,.20),vec3(.085,.062,.125),exp(-max(r3-y,0.)*24.)),1.-ss(r3-pw,r3+pw,y));
  c*=1.-.55*ss(.03,.30,-y);
  // it is darker where our jellyfish swims
  vec2 j=vec2(v.x*uAspect/.22,(v.y+.24)/.24); c*=1.-(.18+.40*uBloom)*exp(-dot(j,j));
  gl_FragColor=vec4(max(c*(1.-.10*uHold)+(hash(gl_FragCoord.xy)-.5)*.003,vec3(0.)),1.);
}`

/** The height of the hill; its crest is the place of the person, 0. */
export function hill(x, z) { const r = x * x * .64 + z * z, far = r / (r + 30); return -9 * r / (r + 484) + .16 * Math.sin(x * .35 + 1) * Math.sin(z * .30 + .4) * far }
export function* ground(THREE, nx = 72, nz = 64) {
  const at = [], normal = [], index = [], way = (i, n, size) => { const k = i / n * 2 - 1; return size * (.11 * k + .89 * k * k * k) }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = way(i, nx, 130), z = way(j, nz, 90), e = .05, a = hill(x - e, z) - hill(x + e, z), b = hill(x, z - e) - hill(x, z + e), l = Math.hypot(a, 2 * e, b); at.push(x, hill(x, z), z); normal.push(a / l, 2 * e / l, b / l); if (i === nx && j % 8 === 7) yield "the hill" }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; index.push(p, q, p + 1, p + 1, q, q + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g
}
export const HILL_VERT = /* glsl */`varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
export const HILL_FRAG = KIT + LIGHT + /* glsl */`uniform vec3 uEye; uniform float uBloom; varying vec3 vP,vN;
void main(){
  vec3 V=uEye-vP; float far=length(V); V/=max(far,.001); float fine=1.-ss(18.,60.,far);
  float tuft=vn(vP.xz*vec2(1.6,.55)+3.)*.6+vn(vP.xz*vec2(5.,1.5)+9.)*.4*fine+.2*(1.-fine),wide=vn(vP.xz*.16+5.);
  vec3 N=normalize(vN+vec3(tuft-.5,0.,wide-.5)*.35); float graze=1.-sat(dot(N,V)),crest=exp(-dot(vP.xz,vP.xz)*.006);
  // the side that looks at us has only the light of the sky above; over the crest comes the evening
  vec3 c=vec3(.145,.115,.225)*(.10+.22*sat(N.y)*tuft)*(.55+.9*wide); c+=vec3(.060,.034,.060)*crest;
  c+=WARM*.34*pow(graze,5.)*(.25+.75*tuft)*(.25+.75*crest);
  c=mix(c,vec3(.20,.135,.20),.55*ss(45.,150.,far)); c*=1.-.30*uBloom;
  gl_FragColor=vec4(c,1.);
}`

/** The grass on the crest. root: its foot and a number of its own; position: side, height, 0. */
export function* grass(THREE, random, count = 1100) {
  const g = new THREE.InstancedBufferGeometry(), root = new Float32Array(count * 4)
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.55, .55, 0, .55, .55, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  for (let i = 0; i < count; i++) { const k = random() * 2 - 1, x = (k * .35 + k * k * k * .65) * 26, z = -1.6 + 4.4 * random(); root.set([x, hill(x, z) - .02, z, random()], i * 4) }
  g.setAttribute("root", new THREE.InstancedBufferAttribute(root, 4)); g.instanceCount = count; return g
}
export const GRASS_VERT = KIT + /* glsl */`attribute vec4 root; uniform float uTime,uPixel,uWind; uniform vec3 uEye; varying float vUp,vSun;
void main(){ float s=root.w,h=.07+.26*s*s+.10*fract(s*17.),y=position.y,far=length(uEye-root.xyz),thick=max(.011,uPixel*far*.42);
  float bend=(s-.5)*.7+.22*sin(uTime*.9+root.x*.7+s*3.)*(.5+uWind); vec3 p=root.xyz+vec3(position.x*thick+bend*h*y*y,h*y*(1.-.15*bend*bend),0.);
  vUp=y; vSun=exp(-abs(root.x-.8)*.22); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const GRASS_FRAG = LIGHT + /* glsl */`varying float vUp,vSun; void main(){ gl_FragColor=vec4(vec3(.020,.015,.032)+WARM*.17*vUp*vUp*vSun,1.); }`

/** The bare tree: one trunk that divides five times. position is the middle of the branch there, thick its radius. */
export function* tree(THREE, random, foot) {
  const at = [], normal = [], thick = [], index = [], unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const tube = (line, radii, sides) => {
    const first = at.length / 3
    for (let i = 0; i < line.length; i++) { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = unit(cross(d, Math.abs(d[2]) < .95 ? [0, 0, 1] : [1, 0, 0])), t = cross(d, s)
      for (let j = 0; j < sides; j++) { const q = j / sides * Math.PI * 2, c = Math.cos(q), e = Math.sin(q); at.push(...line[i]); normal.push(s[0] * c + t[0] * e, s[1] * c + t[1] * e, s[2] * c + t[2] * e); thick.push(radii[i]) } }
    for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides) }
  }
  const STEPS = [9, 7, 5, 4, 3, 2], SIDES = [9, 7, 5, 4, 3, 3], MANY = [5, 4, 3, 4, 2, 0], LONG = [2.0, 2.25, 1.35, .82, .50, .32]
  const limb = function* (p, d, r, level) {
    const n = STEPS[level], long = LONG[level] * (.82 + .36 * random()), line = [p], radii = [r * (level ? 1 : 1.35)], ways = [d], w = level ? .42 : .22; let q = p, e = d
    for (let i = 0; i < n; i++) { e = unit([e[0] + (random() - .5) * w, e[1] + (random() - .5) * w + .05, e[2] + (random() - .5) * w * .7]); q = [q[0] + e[0] * long / n, q[1] + e[1] * long / n, q[2] + e[2] * long / n]; line.push(q); ways.push(e); radii.push(r * (1 - .52 * (i + 1) / n)) }
    tube(line, radii, SIDES[level])
    for (let c = 0; c < MANY[level]; c++) {
      const k = level ? .30 + .70 * (c + .8) / MANY[level] : .66 + .34 * (c + .6) / MANY[level], i = Math.min(n, Math.round(k * n)), turn = c * 2.4 + random() * 1.1 + level * .7, o = ways[i]
      const to = !level && !c ? unit([.95, .42, .12]) /* the long bough over the person */ : unit([o[0] + Math.cos(turn) * .95, o[1] * .75 + .18 + .28 * random(), o[2] + Math.sin(turn) * .60]); yield* limb(line[i], to, radii[i] * .68, level + 1) }; if (level === 2) yield "the tree"
  }
  yield* limb(foot, unit([.10, 1, 0]), .27, 0)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute("thick", new THREE.Float32BufferAttribute(thick, 1)); g.setIndex(index); return g
}
export const TREE_VERT = KIT + /* glsl */`attribute float thick; uniform vec3 uEye; uniform float uTime,uPixel,uWind; varying vec3 vP,vN;
void main(){ vec3 p=position; float up=max(p.y-1.5,0.); p.x+=up*up*.0022*(.5+uWind)*sin(uTime*.7+p.x*.3)+.012*sin(uTime*1.7+p.x*3.+p.y*2.)*ss(3.,6.,p.y); p+=normal*max(thick,uPixel*length(uEye-p)*.36); vP=p; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const TREE_FRAG = KIT + LIGHT + /* glsl */`uniform vec3 uEye; varying vec3 vP,vN;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); float edge=pow(1.-sat(abs(dot(N,V))),3.),bark=vn(vec2(vP.x*14.+vP.z*9.,vP.y*2.5));
  vec3 c=vec3(.016,.011,.026)*(.6+.8*bark)+vec3(.030,.026,.055)*sat(N.y)*.5; c+=WARM*.42*edge*sat(N.x*.7+.3)*(.5+.5*bark)*exp(-max(vP.y-1.,0.)*.22); gl_FragColor=vec4(c,1.); }`

const SEG = /* glsl */`float seg(vec2 p,vec2 a,vec2 b,float r,float R){ vec2 d=b-a; float h=sat(dot(p-a,d)/max(dot(d,d),1e-5)); return length(p-a-d*h)-mix(r,R,h); }\n`
// Somebody small in a long coat, drawn in metres from the feet up. uHand: where the open hand is
export const MAN_VERT = /* glsl */`varying vec2 v; void main(){ v=position.xy*1.3+vec2(0.,1.2); vec4 q=viewMatrix*vec4(0.,0.,0.,1.); q.xy+=v; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = KIT + LIGHT + SEG + /* glsl */`uniform vec2 uHand; uniform float uTime,uWind; varying vec2 v;
void main(){ vec2 p=v; float blow=.035*sin(uTime*1.1)*(.6+uWind);
  float d=seg(p,vec2(0.,1.24),vec2(-.03-blow,.34),.135,.27); d=max(d,.20+.03*sin(p.x*9.+uTime*.8)-p.y);
  d=min(d,seg(p,vec2(-.09,.30),vec2(-.10,.03),.055,.050)); d=min(d,seg(p,vec2(.08,.30),vec2(.10,.03),.055,.050)); d=min(d,seg(p,vec2(.10,.02),vec2(.18,.01),.040,.030));
  d=min(d,length((p-vec2(.02,1.53))*vec2(1.06,.95))-.110); d=min(d,seg(p,vec2(-.02,1.58),vec2(-.09,1.50),.105,.080)); d=min(d,seg(p,vec2(0.,1.30),vec2(.01,1.46),.085,.060));
  vec2 elbow=mix(vec2(.10,1.28),uHand,.52)+vec2(.07,-.09); d=min(d,seg(p,vec2(.08,1.26),elbow,.085,.065)); d=min(d,seg(p,elbow,uHand,.062,.034)); d=min(d,seg(p,uHand,uHand+vec2(.07,.012),.030,.020));
  d=min(d,seg(p,vec2(-.10,1.22),vec2(-.20,.78),.075,.055));
  float tail=seg(p,vec2(-.05,1.37),vec2(-.42,1.24+2.*blow+.03*sin(p.x*12.+uTime*2.)),.050,.032); d=min(d,tail);
  float e=max(fwidth(p.y),.002),body=1.-ss(-e,e,d),rim=ss(-.060,0.,d)*ss(-.10,.28,p.x);
  vec3 c=vec3(.012,.009,.022)+WARM*.55*rim*ss(.3,1.6,p.y)+vec3(.20,.035,.03)*(1.-ss(-.02,.01,tail)); gl_FragColor=vec4(c*body,body); }`

// The first bird. uFly 0: it sits, 1: it flies; uBeat: its wings; uFace: to which side it looks
export const BIRD_VERT = /* glsl */`uniform vec3 uFirst; uniform float uFirstSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uFirst,1.); q.xy+=position.xy*uFirstSize; gl_Position=projectionMatrix*q; }`
export const BIRD_FRAG = KIT + LIGHT + SEG + /* glsl */`uniform float uFly,uBeat,uFace; varying vec2 v;
void main(){ vec2 p=v; p.x*=(uFace<0.?-1.:1.)/max(abs(uFace),.30);
  float d=seg(p,vec2(-.18,-.05),vec2(.14,.08),.120,.145); d=min(d,length(p-vec2(.28,.22))-.108); d=min(d,seg(p,vec2(.34,.22),vec2(.50,.19),.034,.006)); d=min(d,seg(p,vec2(-.20,-.08),vec2(-.58,-.20),.075,.045)); d=min(d,seg(p,vec2(.02,-.08),vec2(.03,-.27),.018,.016)+.20*uFly);
  vec2 a=vec2(.02,.06),b=a+vec2(-.04,.40*uBeat),c2=b+vec2(-.34,.34*uBeat-.06); float wing=min(seg(p,a,b,.12,.085),seg(p,b,c2,.085,.012)); vec2 f=vec2(.13,.02); wing=min(wing,min(seg(p,a+f,b+f,.10,.07),seg(p,b+f,c2+f,.07,.012))); d=min(d,wing+.6*(1.-uFly));
  float e=max(fwidth(v.y),.004),body=(1.-ss(-e,e,d))*(1.-ss(.94,1.,max(abs(v.x),abs(v.y)))); vec3 c=vec3(.014,.010,.026)+WARM*.75*ss(-.055,0.,d); gl_FragColor=vec4(c*body,body); }`
