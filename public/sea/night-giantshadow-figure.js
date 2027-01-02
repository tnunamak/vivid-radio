// The shadows of the things on the ledge, and the great figure they become. Every shadow is one band between two rails; it knows where it lies on the wall and which part of the figure it will be,
// so a jug can be followed until it is a head. All bands together are one drawing.
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
// the head is designed upright, looking right, chin at 0 and crown at 1; then it is bowed, made smaller, set on its neck, and mirrored
export const HEAD = {x: -.01, y: 1.25, turn: -.62, size: .74}
const bow = ([x, y]) => { const [a, b] = rot(x, y - .45, HEAD.turn); return [HEAD.x + a * HEAD.size, HEAD.y + b * HEAD.size] }
// a smooth line through the points, n + 1 places evenly along it
const line = (pts, n) => { const out = [], m = pts.length - 1, at = i => pts[Math.max(0, Math.min(m, i))]
  for (let k = 0; k <= n; k++) { const q = k / n * m, i = Math.min(m - 1, Math.floor(q)), f = q - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))) }
  return out }
// shadow shapes in their own square: rows of [height, left, right]
const upright = rows => [rows.map(r => [r[1], r[0]]), rows.map(r => [r[2], r[0]])]
const JUG = upright([[-1.3, -.40, .40], [-.92, -.42, .42], [-.66, -.58, .58], [-.30, -.63, .63], [.05, -.48, .48], [.32, -.31, .31], [.62, -.27, .27], [.84, -.31, .33], [1, -.37, .44]])
const PEAR = upright([[-1.5, -.34, .34], [-.95, -.40, .40], [-.62, -.60, .60], [-.28, -.58, .58], [.08, -.40, .40], [.40, -.29, .29], [.62, -.14, .16], [.76, -.06, .10], [.9, .0, .12], [1, .05, .13]])
const CUP = upright([[-1.6, -.36, .36], [-.9, -.42, .42], [-.5, -.48, .48], [0, -.56, .56], [.56, -.66, .66]])
const EGG = upright([[-1, -.9, .9], [-.3, -1, 1], [.15, -.96, .96], [.5, -.80, .80], [.78, -.56, .56], [.96, -.30, .30]])
const MAN = upright([[-1, -.30, .30], [-.55, -.48, .48], [-.1, -.42, .44], [.28, -.32, .34], [.44, -.20, .20], [.60, -.34, .28], [.74, -.38, .32], [.88, -.32, .29], [.98, -.20, .18]])
const CLOTH = [[[-.98, .0], [-.7, .22], [-.2, .32], [.3, .22], [.7, .05], [.98, -.1]], [[-.98, -2.2], [-.7, -2.2], [-.2, -2.2], [.3, -2.2], [.7, -2.2], [.98, -2.2]]]
const loop = (cx, cy, r, w, a, b) => [0, 1].map(k => Array.from({length: 9}, (_, i) => { const q = a + (b - a) * i / 8, R = r + (k ? -w : w); return [cx + Math.cos(q) * R, cy + Math.sin(q) * R] }))
const bar = (ax, ay, bx, by, w) => { const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * w, ny = (bx - ax) / l * w; return [[[ax + nx, ay + ny], [(ax + bx) / 2 + nx, (ay + by) / 2 + ny], [bx + nx, by + ny]], [[ax - nx, ay - ny], [(ax + bx) / 2 - nx, (ay + by) / 2 - ny], [bx - nx, by - ny]]] }
// where a shadow lies on the wall: centre, half sizes, turn
const lay = (rails, [cx, cy, rx, ry, turn]) => rails.map(r => r.map(([x, y]) => { const [a, b] = rot(x * rx, y * ry, turn); return [cx + a, cy + b] }))
const finger = (ax, ay, bx, by, cx, cy, w) => { const p = line([[ax, ay], [bx, by], [cx, cy]], 6), L = [], R = []
  p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(6, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = w * (i === 6 ? .45 : 1 - .05 * i); L.push([q[0] - (b[1] - a[1]) / l * k, q[1] + (b[0] - a[0]) / l * k]); R.push([q[0] + (b[1] - a[1]) / l * k, q[1] - (b[0] - a[0]) / l * k]) }); return [L, R] }
const jugAt = [-1.95, 2.55, .92, 2.75, -.07], cupAt = [1.28, 1.05, .56, .95, .04]
// [what it is in the figure, the shadow on the wall, the part of the figure], from the back to the front
export const PARTS = [
  ["back", lay(bar(-.4, -1.2, .42, 1.1, .11), [1.85, 3.6, .62, 2.7, .30]),
    [[[-1.56, -2.4], [-1.50, -1.3], [-1.42, -.5], [-1.28, .08], [-1.06, .55], [-.80, .88], [-.55, 1.06], [-.36, 1.16]], [[-.9, -2.4], [-.9, -1.3], [-.88, -.5], [-.80, .05], [-.65, .45], [-.5, .70], [-.38, .86], [-.26, 1.0]]]],
  ["breast", lay(PEAR, [-.98, 1.45, .74, 1.75, -.05]),
    [[[-1.2, -2.3], [-1.18, -1.2], [-1.15, -.5], [-1.0, .2], [-.80, .62], [-.58, .90], [-.45, 1.03], [-.38, 1.14], [-.20, 1.22]], [[-.05, -2.3], [-.05, -1.2], [-.02, -.5], [.02, .05], [.04, .38], [-.02, .66], [-.10, .84], [-.10, .96], [-.04, 1.08]]]],
  ["pin", lay(loop(.56, .18, .36, .085, 2.75, -2.3), jugAt), [[[-.42, 1.935], [-.24, 1.88], [-.06, 1.825], [.12, 1.765], [.24, 1.72]], [[-.42, 1.905], [-.24, 1.855], [-.06, 1.80], [.12, 1.745], [.24, 1.71]]]],
  ["head", lay(JUG, jugAt), [
    [[-.24, -.10], [-.25, .06], [-.30, .2], [-.43, .36], [-.49, .55], [-.45, .76], [-.34, .90], [-.37, .98], [-.46, 1.08], [-.44, 1.24], [-.30, 1.33]].map(bow),
    [[.04, -.06], [.16, -.01], [.30, -.015], [.385, .03], [.395, .095], [.365, .145], [.405, .185], [.380, .213], [.420, .250], [.395, .295], [.505, .335], [.470, .405], [.405, .515], [.415, .60], [.405, .72], [.33, .87], [.15, .97], [-.08, .985], [-.13, 1.04], [-.08, 1.16], [-.14, 1.29], [-.28, 1.335]].map(bow)]],
  ["lap", lay(CLOTH, [.45, .55, 1.15, 1.1, 0]), [[[-1.50, -1.5], [-1.38, -.72], [-1.0, -.44], [-.3, -.40], [.25, -.40], [.66, -.46], [.94, -.62], [1.08, -.92]], [[-1.62, -3], [-1.3, -3], [-1.0, -3], [-.3, -3], [.25, -3], [.72, -2.4], [.98, -1.75], [1.09, -1.2]]]],
  ["knee", lay(CUP, cupAt), [[[-.9, -2.9], [-.62, -2.2], [-.35, -1.6], [.0, -1.12], [.42, -.80]], [[1.75, -2.9], [1.42, -2.2], [1.16, -1.65], [.98, -1.2], [.80, -.84]]]],
  ["finger", lay(EGG, [-.42, .78, .34, .52, 0]), finger(.76, .00, .91, .34, .73, .62, .064)],
  ["finger", lay(EGG, [.02, .86, .36, .58, 0]), finger(.74, -.02, .875, .27, .73, .52, .064)],
  ["finger", lay(EGG, [.48, .76, .34, .50, 0]), finger(.72, -.04, .835, .19, .71, .41, .062)],
  ["arm", lay(MAN, [-.30, 1.25, .62, 1.75, .03]),
    [[[.81, .06], [.72, -.03], [.57, -.12], [.38, -.13], [.10, -.05], [-.10, .18], [-.20, .48], [-.34, .78], [-.52, .94]], [[.79, -.12], [.68, -.24], [.53, -.29], [.44, -.78], [.20, -1.02], [-.40, -.80], [-.80, -.24], [-.90, .30], [-.78, .72]]]],
  ["thumb", lay(loop(.72, .05, .34, .09, 2.3, -2.3), cupAt), finger(.63, -.15, .635, .03, .56, .20, .047)]]
const KIND = {back: 0, breast: 1, pin: 2, head: 3, lap: 4, knee: 5, finger: 6, arm: 7, thumb: 8}
export const COUNT = PARTS.length
export function* bands(THREE) {
  const N = 84, COLS = [[0, 1, 0], [0, -1, 1], [.5, 0, 1], [1, -1, 1], [1, 1, 0]]
  const a = [], an = [], b = [], bn = [], m = [], ends = [], kind = [], index = []
  const side = (rails, r, k, dir) => { const L = rails[r], p = L[Math.max(0, k - 1)], q = L[Math.min(N, k + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l
    const o = rails[1 - r][k], c = L[k], s = nx * (c[0] - o[0]) + ny * (c[1] - o[1]) < 0 ? -1 : 1; return [nx * s * dir, ny * s * dir] }
  const across = (rails, r, k, dir) => { const c = rails[r][k], o = rails[1 - r][k], l = Math.hypot(c[0] - o[0], c[1] - o[1]) || 1; return [(c[0] - o[0]) / l * dir, (c[1] - o[1]) / l * dir] }
  const width = (rails, k) => Math.hypot(rails[0][k][0] - rails[1][k][0], rails[0][k][1] - rails[1][k][1])
  // how far a row is from the nearer end of its band, as softness: half at the very end, whole a little way in
  const near = ([l, r], k, soft) => { const go = (i, step) => { let d = 0; for (; i + step >= 0 && i + step <= N && d < soft; i += step) d += Math.hypot(l[i + step][0] + r[i + step][0] - l[i][0] - r[i][0], l[i + step][1] + r[i + step][1] - l[i][1] - r[i][1]) / 2; return d }
    return Math.min(1, .5 + .5 * Math.min(go(k, 1), go(k, -1)) / soft) }
  for (const [part, [name, from, to]] of PARTS.entries()) { yield "bands"
    const B = to.map(r => line(r, N)).map(r => r.map(([x, y]) => [-x, y])), base = a.length / 2
    const hand = ([l, r]) => { let q = 0; for (let k = 1; k <= N; k++) q += (r[k][0] - l[k][0]) * (l[k][1] - l[k - 1][1]) - (r[k][1] - l[k][1]) * (l[k][0] - l[k - 1][0]); return q }
    let A = from.map(r => line(r, N)); if (name === "lap") A = A.map(r => r.slice().reverse()); if (hand(A) * hand(B) < 0) A.reverse() // a shadow never turns inside out on its way
    for (let row = -1; row <= N + 1; row++) { if (row % 6 === 5) yield "bands"; const k = Math.max(0, Math.min(N, row)), end = row < 0 || row > N
      for (const [s, dir, e] of COLS) { const r = s < .5 ? 0 : 1
        for (const [R, pos, nor] of [[A, a, an], [B, b, bn]]) {
          pos.push(R[0][k][0] + (R[1][k][0] - R[0][k][0]) * s, R[0][k][1] + (R[1][k][1] - R[0][k][1]) * s)
          let [nx, ny] = dir ? (R === A ? across : side)(R, r, k, dir) : [0, 0]; const w = Math.min(1, width(R, k) * .45 / (R === A ? .26 : .03)); nx *= w; ny *= w
          if (end) { const q = k ? N - 1 : 1, tx = (R[0][k][0] + R[1][k][0] - R[0][q][0] - R[1][q][0]) / 2, ty = (R[0][k][1] + R[1][k][1] - R[0][q][1] - R[1][q][1]) / 2, l = Math.hypot(tx, ty) || 1; nx += tx / l * w; ny += ty / l * w }
          nor.push(nx, ny) }
        m.push(s, k / N, e, 0); ends.push(end ? 0 : near(A, k, .22), end ? 0 : near(B, k, .022)); kind.push(part, KIND[name]) } }
    for (let row = 0; row < N + 2; row++) for (let c = 0; c < COLS.length - 1; c++) { const o = base + row * COLS.length + c, w = COLS.length; index.push(o, o + 1, o + w, o + 1, o + w + 1, o + w) } }
  yield "bands"
  const g = new THREE.BufferGeometry(), put = (n, list, size) => g.setAttribute(n, new THREE.Float32BufferAttribute(list, size))
  const positions=new Float32Array(a.length/2*3);for(let i=0;i<a.length/2;i++){positions[i*3]=a[i*2];positions[i*3+1]=a[i*2+1];if(i%600===599)yield "band positions"}
  put("position",positions,3);yield "band positions";put("aNa",an,2);put("aB",b,2);yield "band rails";put("aNb",bn,2);put("aM",m,4);yield "band rails";put("aEnd",ends,2);put("aKind",kind,2);yield "band ends";g.setIndex(index);return g
}
// the wall in lamplight and the evening it gives way to; the shadows need the same wall
export const ROOM = /* glsl */`
uniform float uTime,uJoin,uLampGlow,uS; uniform vec2 uLampWall,uOrg;
vec3 wallAt(vec2 p){
  float pool=exp(-sq(length(p-uLampWall)/5.2)), plaster=.82+.18*vn(p*1.7)+.10*vn(p*6.5);
  vec3 c=mix(vec3(.030,.016,.008),vec3(.30,.165,.065),pool)*plaster*uLampGlow;
  c+=vec3(.10,.045,.012)*exp(-sq((p.y-1.1)/2.6))*uLampGlow;
  c*=.45+.55*ss(-1.6,.4,p.y); c*=1.-.35*exp(-sq(abs(p.x)/7.5));
  return c+vec3(1.,.60,.24)*pool*.05*uLampGlow;
}
float evening(vec2 p){ float far=length((p-uLampWall)/uS); return ss(0.,.45,uJoin*1.75-1.30+min(far*.36,.85)); }`
export const WALL_FRAG = /* glsl */`varying vec2 vW;
void main(){
  vec2 p=vW, f=(p-uOrg)/uS;
  float dusk=evening(p); vec3 sky=vec3(0.),lime=vec3(0.); // before the release there is no sky yet, and after it no wall: only what is there is reckoned
  if(dusk>0.){
  sky=mix(vec3(.046,.088,.170),vec3(.006,.014,.050),ss(-.1,2.2,f.y));
  sky*=.92+.16*vn(vec2(f.x*1.3,f.y*5.-uTime*.01));
  vec2 g=f*7.; vec2 cell=floor(g); float has=step(.90,hash(cell)); vec2 at=vec2(hash(cell+7.3),hash(cell+3.1))*.6+.2;
  float star=has*exp(-sq(length(g-cell-at)/.055))*(.6+.4*sin(uTime*.7+hash(cell+1.7)*40.));
  sky+=vec3(.50,.58,.80)*star*.6*ss(.4,1.4,f.y);
  sky*=mix(.22,1.,ss(-1.3,-.1,f.y));
  float far=length((p-uLampWall)/uS);
  sky+=vec3(1.,.50,.17)*.085*exp(-far*2.6)*uLampGlow; }
  if(dusk<1.){ // lime plaster: soft patches, and brush marks that run another way from place to place
  vec2 q=p*2.4; float a=vn(q*.27),w=ss(.34,.66,vn(q*.31+9.1)); vec2 s1=vec2(.91*q.x+.42*q.y,.91*q.y-.42*q.x)*vec2(.62,2.9),s2=vec2(.62*q.x-.78*q.y,.78*q.x+.62*q.y)*vec2(.66,3.2);
  float keep=1.-ss(.22,.50,max(length(dFdx(s2)),length(dFdy(s2))));
  lime=wallAt(p)*(1.+.34*(a-.5)+.30*(mix(vn(s1),vn(s2),w)-.5)*keep)*mix(vec3(1.12,1.10,1.04),vec3(.69,.73,.81),ss(1.,10.,p.y)); }
  gl_FragColor=vec4(mix(lime,sky,dusk),1.);
}`
export const BAND_VERT = /* glsl */`
attribute vec2 aNa,aB,aNb,aEnd; attribute vec4 aM; attribute vec2 aKind;
uniform float uK[${COUNT}]; uniform float uExtBand; uniform float uManX,uS,uGlide,uGrow,uBreath,uHand,uJoin; uniform vec2 uOrg; varying vec4 vM; varying vec2 vT,vP; varying float vKind,vJ;
void main(){
  float k=uK[int(aKind.x+.5)]; vec2 a=position.xy; vJ=k; vM=aM; vM.w=mix(aEnd.x,aEnd.y,k); vKind=aKind.y; vT=vec2(-aB.x,aB.y);
  a.y=a.y*(1.+uGrow); a.x+=step(8.5,aKind.x)*(1.-step(9.5,aKind.x))*uManX; a.x+=uGlide*(.25+.16*max(a.y,0.)); a+=aNa*mix(.10+.022*clamp(a.y,0.,6.),.05,k);
  vec2 b=aB, n=aNb;
  float up=smoothstep(-.3,1.,b.y); b+=uBreath*up*vec2(.010+.016*smoothstep(.8,1.3,b.y),.016);               // it breathes, and the head goes with it
  float w=smoothstep(.50,.72,vT.x)*step(4.5,aKind.y)*(1.-step(aKind.y,5.5)); vec2 r=b-vec2(-.60,-.20); float q=-(1.-uHand)*.85*w, c=cos(q), s=sin(q);
  b=mix(b,vec2(-.60,-.20)+mat2(c,-s,s,c)*r,step(.001,w));                                                     // the hand comes round the light
  b+=n*(.008+.006*smoothstep(0.,1.8,b.y));
  vec2 p=mix(a,uOrg+b*uS,k); p.y+=sin(k*3.14159)*.5;
  vP=p; vec3 world=vec3(p*4.,-28.); if(uExtBand>.5)world=vec3((b+n*.045)*13.2+vec2(0.,40.5),-.80); gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const H = HEAD, cs = Math.cos(H.turn).toFixed(5), sn = Math.sin(H.turn).toFixed(5)
export const BAND_FRAG = /* glsl */`
varying vec4 vM; varying vec2 vT,vP; varying float vKind,vJ; uniform vec2 uLampF; uniform float uAlive,uRing,uLook,uExtBand,uExtFade,uOut,uRoom;
const vec3 AMBER=vec3(1.,.47,.15), SKIN=vec3(.020,.014,.022);
float fold(float d,float w){return 1.-ss(0.,w,abs(d));}
void main(){
  float a=ss(0.,1.,vM.z)*ss(0.,1.,vM.w); if(a<.003) discard;
  vec2 t=vT; float s=vM.x, d=length(t-uLampF), fall=1./(1.+sq(d/.46));
  vec3 robe=vec3(.0055,.0095,.0300), c=robe; float lit=0., cloth=1.;
  if(vKind<.5){ c=robe*mix(1.5,.95,ss(0.,.5,s)); }
  else if(vKind<1.5){ lit=ss(.62,1.,s)*ss(-.35,.1,t.y)*.8;
    float neck=ss(.80,.84,t.y+.35*(t.x+.10)); c=mix(c,SKIN,neck); lit=mix(lit,ss(.25,1.,s)*1.35*ss(.72,1.02,t.y+.5),neck); cloth=1.-neck;
    float col=t.x+.13+.42*(t.y-.80)*(t.y-.80)-.02; lit+=fold(col,.030)*ss(.2,.4,t.y)*(1.-neck)*1.5; }
  else if(vKind<2.5){ c=vec3(.055,.026,.010); lit=.8; cloth=0.; }
  else if(vKind<3.5){ cloth=0.;
    vec2 q=(t-vec2(HX,HY))/HS; q=vec2(q.x*CS+q.y*SN,-q.x*SN+q.y*CS)+vec2(0.,.45);
    float line=q.y>.42?mix(.13,.36,ss(.48,.92,q.y)):mix(-.22,.13,ss(.10,.42,q.y));
    float ear=length((q-vec2(.005,.445))/vec2(.058,.092)); float skin=max(ss(-.014,.014,q.x-line),1.-ss(.90,1.04,ear));
    float f=.16+.84*ss(-.02,.46,q.x+.10*(.4-q.y));
    f+=.55*exp(-sq((q.y-.02)/.07))*ss(.1,.3,q.x)+.40*exp(-sq(length(q-vec2(.46,.330))/.05))+.28*exp(-sq(length(q-vec2(.35,.545))/.055));
    f*=1.-.42*exp(-sq(length((q-vec2(.345,.60))/vec2(.09,.03))))-.35*exp(-sq(length((q-vec2(.37,.415))/vec2(.05,.05))));
    float eye=ss(.235,.27,q.x)*(1.-ss(.372,.395,q.x)), under=q.y-(.448+1.7*sq(q.x-.325)), lid=under-(.030+.012*ss(.30,.36,q.x))*uLook*eye;       // late, the eye opens and looks at the light
    float in1=ss(0.,.010,under)*(1.-ss(-.008,0.,lid))*eye*uLook, iris=1.-ss(.022,.030,length((q-vec2(.350,.466))*vec2(1.,.8)));
    f=mix(f,mix(.62,.03,iris)+1.1*exp(-sq(length(q-vec2(.358,.468))/.007)),in1);
    f*=1.-.9*fold(lid,.014)*eye;
    f*=1.-.30*fold(lid-.075,.012)*ss(.25,.28,q.x)*(1.-ss(.37,.39,q.x));
    float brow=q.y-(.645-1.5*sq(q.x-.32)); f*=1.-.55*fold(brow,.018)*ss(.20,.27,q.x)*(1.-ss(.37,.41,q.x));
    f*=1.-.55*fold(q.y-.214,.008)*ss(.315,.34,q.x);
    f*=1.-.5*exp(-sq((ear-.62)/.16))*ss(.38,.48,q.y+q.x); f+=.25*(1.-ss(.8,1.,ear));
    float lips=exp(-sq((q.y-.216)/.034))*ss(.315,.36,q.x);
    float hair=.5+.5*sin(70.*(q.x*.55-q.y*.35+.55*q.x*q.y));
    c=mix(vec3(.0030,.0042,.0125)*(1.+.5*hair),SKIN,skin); lit=skin*f*2.5+(1.-skin)*(.07+.10*hair)*ss(-.25,.35,q.x);
    c+=vec3(.34,.012,.012)*lips*skin*fall; }
  else if(vKind<4.5){ c=robe*mix(1.,.55,(1.-ss(-1.8,-.5,t.y))); lit=(1.-ss(0.,.12,s))*.34; }
  else if(vKind<5.5){ c=robe*mix(1.45,.5,(1.-ss(-2.1,-.7,t.y))); lit=0.; }
  else if(vKind<6.5||vKind>7.5){ c=SKIN; cloth=0.; lit=.30+1.25*(vKind>7.5?s:s*s); }
  else { float hand=ss(.535,.545,t.x+.15*(t.y+.2)); c=mix(robe*1.35,SKIN,hand);
    float sl=(1.-ss(0.,.34,s))*.62; sl+=(fold(t.x+.30-.25*(t.y+.5)+.5*sq(t.y+.15),.018)+.7*fold(t.x+.12+.10*(t.y+.5)+.4*sq(t.y+.2),.016))*.30*ss(-.85,-.5,t.y)*(1.-ss(-.45,-.10,t.y));
    lit=mix(sl,.30+1.1*(1.-ss(.0,.9,s)),hand); cloth=1.-hand;
    lit+=fold(t.x+.15*(t.y+.2)-.515,.022)*1.2; }
  // the robe is strewn with small lights that answer the lamp
  vec2 g=mat2(.8,.6,-.6,.8)*t*17.; vec2 ce=floor(g); g=fract(g)-.5; float h=hash(ce);
  float dot1=1.-ss(.05,.13,length(g)*(1.+.6*h)); float wave=exp(-sq((d-uRing)/.20));
  c+=mix(vec3(.10,.15,.30),AMBER,sat(fall*1.6))*dot1*cloth*(.16+.10*sin(uTime*.6+h*30.)+1.1*wave*uAlive)*(.25+.75*uAlive)*mix(1.,.35,(1.-ss(-1.6,-.6,t.y)));
  c+=AMBER*lit*fall*.66*uLampGlow;
  vec3 shade=wallAt(vP)*vec3(.32,.27,.24)+vec3(.0015,.002,.006);
  vec3 colour=mix(shade,c,max(ss(.45,1.,vJ),evening(vP)*ss(.1,.6,vJ))); if(uExtBand>.5){ colour=mix(vec3(.0065,.007,.014),c,.17);a*=uExtFade*uOut; }else a*=uRoom; if(a<.003) discard; gl_FragColor=vec4(colour*a,a);
}`.replace("HX", H.x.toFixed(3)).replace("HY", H.y.toFixed(3)).replace("HS", H.size.toFixed(3)).replace(/\bCS\b/g, cs).replace(/\bSN\b/g, sn)
