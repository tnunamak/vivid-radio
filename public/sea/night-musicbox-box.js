// The music box as it stands in the sea, as large as a house: turned brass with mouldings that are really round, in its wall sixteen niches, and in each the dancer in relief, a little further turned than in the one before;
// in front the worn plate of the keyhole, as thick as an arm, with a lit passage behind it; one round lid, hinged at the back. Its inside keeps the ballroom: twelve mirrors in a ring.
// kind: 0 wall, 1 its inside, 2 lid, 3 the lid's inside, 4 plate and passage, 5 feet and key.
import {HER} from "./night-her.js"
export const BOX_RX = 22, BOX_RZ = 24, BOX_Z = 31, BOX_RIM = 23.2, HINGE_Z = BOX_Z - BOX_RZ, TOP = 9
const TAU = Math.PI * 2, N = 128
const bag = () => { const at = [], no = [], kind = [], ix = []
  // Each corner goes round so that the side its light is reckoned for is the front: then the far side of the box, which is never seen, is not painted
  const face = (a, b, c) => { a *= 3; b *= 3; c *= 3; const x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], X = at[c] - at[a], Y = at[c + 1] - at[a + 1], Z = at[c + 2] - at[a + 2], m = i => no[a + i] + no[b + i] + no[c + i]
    if ((y * Z - z * Y) * m(0) + (z * X - x * Z) * m(1) + (x * Y - y * X) * m(2) < 0) ix.push(a / 3, c / 3, b / 3); else ix.push(a / 3, b / 3, c / 3) }
  return {at, no, kind, ix, /* a net of (n+1) by rows corners; its normals follow from its neighbours */
    net(rows, n, k, flip = 1) { const o = at.length / 3, w = n + 1; for (const r of rows) for (let i = 0; i <= n; i++) { at.push(...r[i]); kind.push(k) }
      for (let j = 0; j < rows.length; j++) for (let i = 0; i <= n; i++) { const a = rows[j][(i + n - 1) % n], b = rows[j][(i + 1) % n], c = rows[Math.max(0, j - 1)][i], d = rows[Math.min(rows.length - 1, j + 1)][i], u = [0, 1, 2].map(q => b[q] - a[q]), v = [0, 1, 2].map(q => d[q] - c[q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = flip * (Math.hypot(...m) || 1); no.push(m[0] / l, m[1] / l, m[2] / l) }
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const p = o + j * w + i; face(p, p + 1, p + w + 1); face(p, p + w + 1, p + w) } },
    done(THREE) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(no), 3)); g.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(kind), 1)); g.setIndex(ix); return g } } }
// A moulding: from one height to the next along a half round that swells by `by`
const swell = (y0, y1, f, by, n = 7) => Array.from({length: n + 1}, (_, i) => { const t = i / n * Math.PI; return [y0 + (y1 - y0) * (1 - Math.cos(t)) / 2, f + by * Math.sin(t)] })
const ring = (y, f, cz = BOX_Z) => Array.from({length: N + 1}, (_, i) => { const a = i / N * TAU; return [BOX_RX * f * Math.sin(a), y, cz + BOX_RZ * f * Math.cos(a)] })
function* turned(b, rows, kind, cz, flip) { const all = []; for (const [j, r] of rows.entries()) { all.push(ring(r[0], r[1], cz)); if (j % 12 === 11) yield "box" } yield "box"; for (let j = 0; j < all.length - 1; j += 5) { b.net(all.slice(j, j + 6), N, kind, flip); yield "box" } }
const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h) }
export const hole = (x, y) => smin(Math.hypot(x, y - 16.6) - 3.1, Math.max(Math.abs(x) - (2.15 - .7 * Math.max(0, Math.min(1, (y - 9.8) / 6.8))), Math.max(9.8 - y, y - 16.6)), .25)
export const WALL = .955
export function* boxGeometry(THREE) {
  const b = bag()
  yield* turned(b, [[-13.4, 0], [-13.4, .8], ...swell(-13.3, -11.5, .84, .042), [-11.3, .845], [-10.9, .875], ...swell(-10.7, -5.3, .885, .10, 12), [-5.1, .915], [-4.9, .945], ...swell(-4.8, -3.9, .945, .022), [-3.8, .955], [-3.4, WALL], [0, WALL + .004], [8, WALL + .006], [16, WALL + .002], [19.6, WALL], [19.9, .965], ...swell(20, 20.9, .965, .022), [21, .97], ...swell(21.1, 23.2, .972, .045, 10), [23.2, .93]], 0, BOX_Z, 1)
  yield* turned(b, [[23.2, .93], [18, .91], [8, .91], [-4, .90], [-11, .80], [-11, 0]], 1, BOX_Z, 1)
  // The plate: rings round the keyhole, each at its distance from the edge of it, and the passage through the wall
  const M = 144, rows = [[.0, 52.6, 0], [.0, 54.2, 0], [.02, 55.35, 0], [.10, 55.62, 0], [.26, 55.74, 0], [.42, 55.66, 0], [.52, 55.5, 0], [.62, 55.46, .2], [1.15, 55.44, .6], [1.5, 55.5, 1], [1.66, 55.62, 1], [1.84, 55.62, 1], [2.02, 55.46, 1], [2.08, 54.9, 1], [2.08, 53.4, 1]], out = []
  for (const [d, z, free] of rows) { const r = []; for (let i = 0; i <= M; i++) { const t = i % M / M * TAU, s = Math.sin(t), c = Math.cos(t), down = Math.atan2(s, -c), want = d + free * (.22 * Math.abs(Math.cos(t * 5)) - .1 + 2.6 * Math.exp(-((down / .13) ** 2))) /* scalloped, and drawn out to a drop below */; let lo = 0, hi = 14; for (let q = 0; q < 20; q++) { const m = (lo + hi) / 2; if (hole(s * m, 14.6 + c * m) > want) hi = m; else lo = m } const x = s * lo, bend = z > 53 ? 24 * WALL * (Math.sqrt(1 - Math.min(1, (x / (22 * WALL)) ** 2)) - 1) : 0; r.push([x, 14.6 + c * lo, z + bend]) } out.push(r); yield "plate" }
  for (let j = 0; j < out.length - 1; j += 5) { b.net(out.slice(j, j + 6), M, 4, 1); yield "plate" }
  for (const a0 of [-.75, .75, -2.4, 2.4]) { const cx = BOX_RX * .74 * Math.sin(a0), cz = BOX_Z + BOX_RZ * .74 * Math.cos(a0), net = []; for (let j = 0; j <= 8; j++) { const p = j / 8 * Math.PI, r = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * TAU; r.push([cx + 2.9 * Math.sin(p) * Math.sin(t), -14.2 + 1.9 * Math.cos(p), cz + 2.9 * Math.sin(p) * Math.cos(t)]) } net.push(r) } b.net(net, 18, 5, -1); yield "foot" }
  return b.done(THREE)
}
/** The lid, its hinge in the origin, its middle BOX_RZ before it. */
export function* lidGeometry(THREE) {
  const b = bag()
  yield* turned(b, [[.1, .955], ...swell(.1, 2.1, .975, .045, 10), [2.15, .955], [2.3, .925], ...swell(2.3, 3, .90, .02, 5), [3.1, .885], [3.2, .86], [3.6, .80], [4.3, .70], [5.1, .58], [5.8, .44], [6.25, .32], [6.45, .24], ...swell(6.45, 7, .2, .02, 4), [7.05, .15], [7.3, .08], [7.7, .055], ...swell(7.8, TOP, .03, .045, 8), [TOP, 0]], 2, BOX_RZ, 1)
  yield* turned(b, [[1.5, 0], [1.4, .42], [1.1, .7], [.5, .90], [.1, .955]], 3, BOX_RZ, 1)
  return b.done(THREE)
}
/** The winding key on its right side, local to its root, turning about x. */
export function* keyGeometry(THREE) {
  const b = bag(), row = (x, r) => Array.from({length: 15}, (_, i) => { const a = i / 14 * TAU; return [x, r * Math.cos(a), r * Math.sin(a)] })
  b.net([[-1.5, 2.1], [-.5, 2.1], [-.2, 1.7], [0, .95], [.6, .78], [3.6, .7], [4.1, .85], [4.4, 1.25], [5.1, 1.25], [5.4, .8], [5.6, 0]].map(r => row(...r)), 14, 5, 1); yield "key"
  for (const s of [-1, 1]) { const net = []; for (let j = 0; j <= 8; j++) { const p = j / 8 * TAU, r = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * TAU, q = 2 + .56 * Math.cos(p); r.push([5 + .5 * Math.sin(p), s * 2.75 + q * Math.cos(t), 1.15 * q * Math.sin(t)]) } net.push(r) } b.net(net, 24, 5, -1); yield "key" }
  return b.done(THREE)
}
export const SHELL_V = `attribute float aKind; uniform float uSink; varying vec3 vP,vN,vL; varying float vKind;
void main(){ vec3 p=position; if(aKind<1.5) p.y-=38.*uSink*max(step(.5,aKind),smoothstep(46.,34.,position.z)); /* once she is in, the far wall sinks away and the wheels stand there */ vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vL=position; vN=mat3(modelMatrix)*normal; vKind=aKind; gl_Position=projectionMatrix*viewMatrix*w; }`
export const SHELL_F = `precision highp float; varying vec3 vP,vN,vL; varying float vKind; uniform float uTime,uGlow,uSink,uArt,uLow; uniform sampler2D uShe;${HER}
float warm(vec3 at,vec3 n,float far){ vec3 L=at-vP; float d=dot(L,L); return max(dot(n,L)*inversesqrt(d)+.06,0.)/(1.+d*far); }
void main(){ float k=floor(vKind+.5); vec3 n=normalize(vN), e=normalize(cameraPosition-vP), T=normalize(vec3(n.z,0.,-n.x)+1e-5), U=vec3(0.,1.,0.);
  if(k<1.5&&vL.z>46.&&min(length(vL.xy-vec2(0.,16.6))-3.2,max(abs(vL.x)-2.2,max(9.7-vL.y,vL.y-16.6)))<0.) discard;
  bool lid=k>1.5&&k<3.5; vec2 m=vec2(vL.x/22.,(vL.z-(lid?24.:31.))/24.); float a=atan(m.x,m.y), q=length(m), y=vL.y, low=0., wear=0., lit=0.; vec3 add=vec3(0.);
  vec2 w=vec2(a*(lid?5.:13.),lid?q*13.:y*.6); w+=.9*sin(w.yx*1.7+vec2(1.,4.)); w+=.45*sin(w.yx*3.3+vec2(2.,0.)); float rust=.5+.25*sin(w.x*2.3)*sin(w.y*2.1)+.25*sin(w.x*6.1+w.y*1.7)*sin(w.y*7.3-w.x*2.9), grain=sin(a*(k>3.5?0.:900.)+rust*9.)*.5+sin(y*31.+rust*5.)*.5;
  // the niches of the wall, and the same as mirrors in the lid: p from the foot of one, d from its edge
  bool inside=k>2.5&&k<3.5; float many=inside?12.:16., cell=a*many/6.28318+.5, id=floor(cell), wide=inside?q*23.*.5236:9., s=inside?.72:1.; vec2 p=vec2((fract(cell)-.5)*wide,inside?q*23.-9.6:y+2.6)/s; float W=inside?wide*.40/s:3.75, up=p.y-(inside?9.6:13.2);
  float d=up<0.?max(abs(p.x)-W,-p.y):length(vec2(p.x,up))-W; vec2 g=up<0.?vec2(sign(p.x)*step(-p.y,abs(p.x)-W),-step(abs(p.x)-W,-p.y)):vec2(p.x,up)/max(d+W,.01);
  vec4 she=vec4(0.); float view=mod(id+4.,4.); if(inside||k<.5){ float H=inside?11.4:13.; vec2 c=vec2(p.x/H,(p.y-.5)/H); she=texture2D(uShe,vec2((view+.5+clamp(c.x,-.37,.37)/.76)*.25,clamp((c.y+.02)/1.04,0.,1.)))*step(abs(c.x),.37)*step(abs(c.y-.5),.515)*step(d,0.); }
  if(k<.5){ float on=step(-3.6,y)*step(y,19.8)*step(.5,abs(id)), x=(d-.42)/.30, b=exp(-x*x), x2=(d+.12)/.10, b2=exp(-x2*x2); n=normalize(n-(T*g.x+U*g.y)*-(x*b*1.5+x2*b2*.8)*on); wear=(b+b2)*.6*on; low=smoothstep(.05,-.25,d)*on;
    float f=(fract(a*9.5493)-.5)*2., bulge=smoothstep(-10.7,-9.8,y)*smoothstep(-5.3,-6.2,y); n=normalize(n+T*f*.85*bulge*(1.-.5*f*f)); wear-=bulge*smoothstep(.72,1.,abs(f))*.9; // a swelling foot of sixty lobes
    float Y=y<5.?-4.35:20.45; vec2 r=vec2((fract(a*19.0986)-.5)*1.2,y-Y)/.40; float R=dot(r,r), bead=step(R,1.); n=normalize(mix(n,n*.5+(T*r.x+U*r.y)*1.05,bead)); wear+=bead*.45-.75*(1.-bead)*step(abs(y-Y),.45);
    // spandrels: a small boss between two niches
    vec2 o=vec2(wide*.5-abs(p.x),p.y-17.6); float O=length(o), ob=exp(-pow(abs(O-.55)/.16,2.))*on*step(0.,d-.9); wear+=ob*.7; n=normalize(n+(T*-sign(p.x)*o.x+U*o.y)*-ob*.6*sign(O-.55)); }
  if(k>1.5&&k<2.5){ float f=(fract(a*7.6394)-.5)*2., ray=smoothstep(.85,.80,q)*smoothstep(.22,.3,q); n=normalize(n+mat3(1.,0.,0.,0.,1.,0.,0.,0.,1.)*vec3(cos(a),0.,-sin(a))*f*.55*ray*(1.-.5*f*f)); wear-=ray*smoothstep(.75,1.,abs(f))*.8; }
  if(k>3.5&&k<4.5){ n=normalize(n+vec3(sin(vL.y*23.+rust*8.),sin(vL.x*19.+rust*11.),0.)*.035); wear=.35; }
  n=normalize(n+(T+U)*grain*.012); wear=clamp(wear+(rust-.5)*.34,-1.,1.);
  vec3 tone=mix(mix(vec3(.27,.125,.032),vec3(.045,.095,.075),smoothstep(-.15,-.75,wear)),vec3(.95,.52,.15),smoothstep(-.3,.9,wear));
  // one light from the left, and the dark water gives a little back
  vec3 L=normalize(vec3(-.78,.42,.46)), r=reflect(-e,n); float S=dot(r,L), fr=pow(max(1.-clamp(dot(n,e),0.,1.),0.),4.), D=clamp(dot(n,L),0.,1.);
  vec3 c=tone*(vec3(.035,.045,.06)+vec3(1.,.84,.62)*(D*.20+pow(max(S,0.),4.)*.62+pow(max(S,0.),40.)*3.+.16*smoothstep(-.06,.10,r.y)*smoothstep(.5,.12,r.y))+vec3(.05,.16,.20)*(fr*1.4+.35*clamp(-r.y,0.,1.)));
  if(k<.5){ vec3 foot=vec3(1.,.41,.09)*exp(-p.y*.17)*exp(-p.x*p.x*.07), nich=vec3(.008,.030,.040)+foot*(.85+.35*uLow)*uGlow; float l=dot(she.rgb,vec3(.34,.5,.16)); nich=mix(nich,vec3(1.,.60,.24)*(l*l*1.5+l*.16),she.a); nich*=.55+.45*smoothstep(-.1,-1.1,d); c=mix(c,nich,low); }
  c+=tone*her(vP,n)*1.5;
  if(k>.5&&k<1.5) c=tone*.10+vec3(1.,.40,.085)*(.10+.5*pow(abs(cos(a*48.)),.7))*(.16*exp(-pow(abs((y-12.)/8.),2.))+.55*pow(smoothstep(13.,23.5,y),2.))*uGlow;
  c+=tone*vec3(1.,.60,.24)*uGlow*(warm(vec3(0.,14.,46.),n,.03)*3.2*step(3.5,k)*step(k,4.5)+warm(vec3(0.,21.,40.),n,.02)*1.2*step(k,1.5));
  if(inside){ // shut, all gold from below; open, the ballroom in a ring
    float R=q*23., rim=exp(-pow(abs((d-.42)/.26),2.)), lamp=fract(a*19.0986)-.5; vec3 art=mix(vec3(.17,.030,.055),vec3(.30,.075,.07),.5+.5*sin(a*96.))*(.55+.6*smoothstep(0.,9.,R)); art=mix(art,mix(vec3(.004,.085,.11),vec3(.34,.10,.12),exp(-p.y*p.y*.03)),step(d,0.)); art=art*(1.-she.a)+she.rgb*.95; art+=vec3(1.,.55,.18)*rim*.55;
    art+=vec3(1.,.56,.20)*(exp(-pow(abs((R-9.)/.22),2.))+exp(-pow(abs((R-21.1)/.3),2.)))*.6+vec3(1.9,1.05,.45)*exp(-(lamp*lamp*7.+(R-20.4)*(R-20.4)*1.6))*(.7+.4*uLow); art*=mix(1.,.22,smoothstep(8.6,7.6,R)); art+=vec3(1.,.55,.18)*.5*exp(-pow(abs((R-4.6-.9*cos(a*12.))/.16),2.));
    float fold=.45+.55*abs(cos(a*24.)); c=mix(vec3(1.,.43,.10)*fold*(.16+1.5*pow(smoothstep(.45,1.,q),3.))*uGlow,art,uArt); }
  if(k<1.5||inside) c*=mix(1.,.10,uSink*max(step(.5,k),step(vL.z,46.)));
  gl_FragColor=vec4(c,1.); }`
