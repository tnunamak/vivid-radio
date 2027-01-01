// Four machines that nobody built and that do nothing, beautifully. Each is as large as a cathedral and is worked by the song:
//              a strong kick               a strong snare                  before the big moment      on the big moment, and only then
//   slabs      topples the road further    stands the oldest up again      all of them stand          the whole globe falls shut
//   fold       pulls the sheet open        beats it like a pair of wings   it closes to a brick       it snaps out to one flat field
//   pendulums  swings every second lamp    swings the lamps between        the ring draws in          all sixty fly out to one wide crown
//   loom       turns the rings a notch     throws the shuttles across      the waist winds tight      it springs straight and wears a belt of lamps
// Between the hits they hold still and wait, for real drums are uneven. Without drums, or for who wants less motion, they only breathe.
// What they are made of is not theirs: glass with light caught in it, skin with veins, bone, or light itself (MATTER), chosen where they stand.
// All are the same few hundred rounded blocks. A rule in the vertex shader says where each stands, and one number for each block (go) how far
// its own weight has carried it; there is one shader for all of them, and changing from one to another costs nothing.
import {pile, mix, clamp, ss, LIGHT, ONE} from "./dream-kit.js"
const {abs, max, min, hypot, sqrt, cos, sin, floor, PI} = Math, TAU = PI * 2
const WIDE = 50 // of the slabs: after so many the next wave follows on the same road. Three waves, a third of the way round from each other, so one is always on this side
const SWING = .64, CORD = 16.6, LAMP = 1 // of the pendulums: the widest angle, how far down the middle of a lamp hangs, and how far the lamp reaches from there
const glsl = x => x.toFixed(8)
const box = (x, y, z, a, b, c) => { const u = abs(x) - a, v = abs(y) - b, w = abs(z) - c; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(0, max(u, v, w)) }
export const MACHINES = [ // n: blocks. drops: which of them are round. size: metres from the middle to the edge
  {name: "slabs", n: 150, size: 22, clear: (x, y, z) => abs(hypot(x, y, z) - 19.4) - 2.9},
  {name: "fold", n: 196, size: 24, clear: (x, y, z, s) => box(x, y, z, 7 * s.a, s.h, 7 * s.b + 1)},
  {name: "pendulums", n: 180, drops: [60, 120], size: 19, clear: (x, y, z) => { const r = abs(hypot(x, z) - 12), h = 11 - y; return max(r * cos(SWING) - h * sin(SWING), hypot(r, h) - CORD, -h) - LAMP }},
  {name: "loom", n: 180, drops: [72, 120], size: 20, clear: (x, y, z, s) => { const r = hypot(x, z), h = y / 15, c = 12 * cos(s.twist / 2), d = 12 * sin(s.twist / 2) * h; return max(abs(r - hypot(c, d)) - .8, abs(y) - 15.6) }},
]
// glass 0, skin 1, bone 2, light 3: for the body of a machine, for what holds it, for the drops on it. Bone is only for what holds it: the shader knows no other bone, for that would be the light of the sea a second time. The first machines of each kind of matter stand furthest apart
const MATTER = {slabs: [[0, 2, 3], [1, 2, 3]], fold: [[1, 2, 3], [0, 2, 3]], pendulums: [[0, 2, 3], [0, 3, 0]], loom: [[0, 2, 3], [0, 3, 0]]}
const RULES = /* glsl */`
uniform float uWhat,uOpen,uTwist,uBow,uGlow; // uGlow: how freshly the last stroke was given
attribute vec4 who; attribute float go; // who: x its number, y z w its own chance. go: how far this block has moved, each machine in its own measure
// O the middle of the block, X Y Z its half edges. look: x what it is made of (0 the body, 1 what holds it, 2 a drop), y its colour 0..1, z how much it glows
void block(float i,out vec3 O,out vec3 X,out vec3 Y,out vec3 Z,out vec3 look){
  if(uWhat<.5){
    float u=(i+.5)/150.,y=1.-2.*u,r=sqrt(1.-y*y),a=u*44.; vec3 up=vec3(cos(a)*r,y,sin(a)*r),along=normalize(vec3(-sin(a)*r*44.,-2.,cos(a)*r*44.)+vec3(cos(a),0.,sin(a))*(2.*y/max(r,.2))); along=normalize(along-up*dot(along,up)); vec3 side=cross(up,along);
    float g=1.02*go; vec3 lean=up*cos(g)+along*sin(g),flat_=along*cos(g)-up*sin(g);
    O=up*17.+lean*2.4; X=side*1.45; Y=lean*2.4; Z=flat_*.26; look=vec3(0.,fract(u*3.),3.2*clamp(go*(1.-go),0.,.25)+.12); return;
  }
  if(uWhat<1.5){ // a crease pattern that needs no stretching: every face keeps its true shape at every angle
    float c=mod(i,14.),r=floor(i/14.),t=mix(1.36,.22,uOpen),A=2.55,B=2.75,tg=1.75,sg=.868,ct=cos(t),st=sin(t),q=sqrt(1.+ct*ct*tg*tg),S=B*ct*tg/q,V=B/q,L=A*sqrt(1.-st*st*sg*sg),H=A*st*sg;
    float o=mod(c,2.),e=mod(r,2.); vec3 a=vec3(S,0.,o<.5?V:-V),b=vec3(0.,e<.5?H:-H,L); O=vec3((c-6.5)*S,0.,(r-6.5)*L); float w=uBow*O.x,C=cos(w),D=sin(w); O.xy=vec2(O.x*(1.-w*w/6.),O.x*w*(.5-w*w/24.)); a.xy=mat2(C,D,-D,C)*a.xy; b.xy=mat2(C,D,-D,C)*b.xy; X=a*.5; Z=b*.5; // the sheet bends along its width: each block goes along whole
    Y=normalize(cross(Z,X))*.11;
    look=vec3(0.,clamp((c+r)/26.+.12*(who.y-.5),0.,1.),.10+.4*uGlow*who.z); return;
  }
  if(uWhat<2.5){
    float k=mod(i,60.),part=floor(i/60.),a=k/60.*6.2831853,sw=go; vec3 out_=vec3(cos(a),0.,sin(a)),side=vec3(-sin(a),0.,cos(a)),top=out_*12.+vec3(0.,11.,0.),down=vec3(0.,-cos(sw),0.)+out_*sin(sw),over=cross(down,side);
    if(part<.5){ O=top+down*8.; X=side*.055; Y=down*8.; Z=over*.055; look=vec3(1.,.5,0.); }
    else if(part<1.5){ O=top+down*${glsl(CORD)}; X=side*.60; Y=down*.98; Z=over*.60; look=vec3(2.,k/60.,.55+.45*abs(sin(sw)/${glsl(SWING)})); }
    else { O=top+vec3(0.,.25,0.); X=side*.68; Y=vec3(0.,.22,0.); Z=out_*.5; look=vec3(1.,.2,0.); } return;
  }
  {
    float part=i<71.5?0.:i<119.5?1.:2.,k=part<.5?i:part<1.5?i-72.:i-120.; if(part>1.5){ float s=k<30.?1.:-1.,a=mod(k,30.)/30.*6.2831853+.5*uTwist*s; vec3 o=vec3(cos(a),0.,sin(a)); O=o*12.+vec3(0.,15.*s,0.); X=vec3(-o.z,0.,o.x)*1.29; Y=vec3(0.,.34,0.); Z=o*.42; look=vec3(1.,.15,0.); return; }
    float w=mod(k,2.)*2.-1.,a=floor(floor(k/2.)*(part>.5?1.5:1.))/36.*6.2831853,A=a-.5*uTwist*w,B=a+.5*uTwist*w; vec3 p=vec3(cos(A)*12.,-15.,sin(A)*12.),q=vec3(cos(B)*12.,15.,sin(B)*12.),d=normalize(q-p),s=normalize(cross(d,vec3(d.z,0.,-d.x)+.001)),n=cross(s,d); // half the rods lean one way, half the other
    if(part<.5){ O=(p+q)*.5; X=s*.085; Y=(q-p)*.5; Z=n*.085; look=vec3(1.,w*.3+.5,0.); }
    else { float at=go; O=mix(p,q,at); X=s*.46; Y=d*.74; Z=n*.46; look=vec3(2.,fract(at+w*.25),.45+1.6*at*(1.-at)); } return;
  }
}
`
export function createMachines({THREE, water, quality, reduced}, share) {
  const object = new THREE.Group(), own = {uWhat: {value: 0}, uOpen: {value: .3}, uTwist: {value: 1}, uBow: {value: 0}, uGlow: {value: 0}, uVein: {value: 0}, uMatter: {value: new THREE.Vector3(0, 2, 3)}, uInk: {value: [0, 1, 2].map(() => new THREE.Vector3())}}, uniforms = {...water.uniforms, ...share, ...own}
  // one block: a cube with a few lines on each face. The shader sets those lines at its edges, or rounds all of it to a drop
  const block = L => { const block = pile(), w = L.length; for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) { const b = (ax + 1) % 3, c = (ax + 2) % 3, s = block.P.length / 3
    for (const y of L) for (const z of L) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = side; p[b] = y; p[c] = z; n[ax] = side; block.P.push(...p); block.N.push(...n); block.T.push(0, 0, 0, 0) }
    for (let i = 0; i < w - 1; i++) for (let j = 0; j < w - 1; j++) { const a = s + i * w + j; side > 0 ? block.I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : block.I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) } } return block.done(THREE, {who: [[0, 0, 0, 0], 4]}, 1) }
  const chance = (i, k) => { const x = sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - floor(x) }, hard = block([-1, -.7, .7, 1]), round = block(quality?.detail < 1 ? [-1, -.55, 0, .55, 1] : [-1, -.7, -.25, .25, .7, 1]) // on a phone a lamp is some thirty dots wide
  // which blocks are flat and which are round, for each machine: written over the same two lists when another one comes
  const lists = MACHINES.map(({n, drops: [a, b] = [0, 0]}) => { const all = Array.from({length: n}, (_, i) => i), is = i => i >= a && i < b; return [all.filter(i => !is(i)), all.filter(is)] })
  const whos = [hard, round].map((g, k) => { const who = new THREE.InstancedBufferAttribute(new Float32Array(4 * max(...lists.map(l => l[k].length))), 4); g.setAttribute("who", who); return who })
  const moves = [hard, round].map((g, k) => { const go = new THREE.InstancedBufferAttribute(new Float32Array(max(...lists.map(l => l[k].length))), 1); go.setUsage(THREE.DynamicDrawUsage); g.setAttribute("go", go); return go })
  const material = new THREE.ShaderMaterial({uniforms, vertexShader: water.glsl + RULES + /* glsl */`varying vec3 p,n,l,m,len,g; varying vec2 at;
vec3 edge(vec3 q,vec3 s,float r){ vec3 a=abs(q); return sign(q)*mix(mix(a*s*1.2,s-r,step(.5,a)),s,step(.9,a)); }
void main(){ vec3 O,X,Y,Z,look; block(who.x,O,X,Y,Z,look); len=vec3(length(X),length(Y),length(Z)); vec3 s=max(len,vec3(1e-4)); mat3 B=mat3(X/s.x,Y/s.y,Z/s.z); if(dot(cross(B[0],B[1]),B[2])<0.) B[2]=-B[2]; // never inside out. The sheet has slanting blocks, so a normal comes from the other two edges
  if(look.x>1.5){ m=normalize(position*vec3(1.,1.,1.)); l=m*s; float thin=1.-.42*smoothstep(-.2,1.,-m.y); l.xz*=thin; m=normalize(m/s*min(s.x,s.y)+vec3(0.,-.25*smoothstep(-.2,1.,-m.y),0.)); } // a drop, drawn out to where it hangs
  else { float r=min(.12,min(s.x,min(s.y,s.z))*.8); vec3 c=edge(position,s,r),q=clamp(c,-(s-r),s-r); m=c-q; m=dot(m,m)<1e-9?normal:normalize(m); l=q+m*r; if(abs(position.x)<.99&&abs(position.y)<.99||abs(position.y)<.99&&abs(position.z)<.99||abs(position.x)<.99&&abs(position.z)<.99) m=normal; }
  vec3 a=O+B*l,b=normalize(m.x*cross(B[1],B[2])+m.y*cross(B[2],B[0])+m.z*cross(B[0],B[1])); vec4 w=modelMatrix*vec4(a,1.); p=w.xyz; n=mat3(modelMatrix)*b; g=look; at=vec2(who.y,uWhat); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + ONE + /* glsl */`uniform vec3 uInk[3],uMatter; uniform float uVein; varying vec3 p,n,l,m,len,g; varying vec2 at;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n),M=abs(m); if(dot(N,V)<0.)N=-N; bool sheet=at.y>.5&&at.y<1.5,drop=g.x>1.5; vec3 x=l+at.x*17.*(sheet?0.:1.); if(sheet) x=p*.5;
  vec4 A=vec4(.5),B=A; if(g.x<.5||g.x>1.5){ A=skin(x*.10,normalize(m)); B=skin(x*.45,normalize(m)); } vec3 k=len-abs(l); float e=drop?9.:M.x>M.y&&M.x>M.z?min(k.y,k.z):M.y>M.z?min(k.x,k.z):min(k.x,k.y),f=fwidth(e)+.004,fine=1.-smoothstep(.03,.25,length(fwidth(l))),face=min(abs(dot(N,V)),1.); vec3 L; // a little more than 1 by rounding would give pow a negative number, and a dead speck
  vec3 ink=g.y<.5?mix(uInk[0],uInk[1],g.y*2.):mix(uInk[1],uInk[2],g.y*2.-1.),lit=ink*ink*(.45+.75*uWake); float what=floor((g.x<.5?uMatter.x:g.x<1.5?uMatter.y:uMatter.z)+.5);
  if(g.x>.5&&g.x<1.5){ // what holds it is thin: a warm stick with a light side, no more than an eye can see of it
    vec3 alb=what>2.5?ink:mix(vec3(.96,.86,.72),vec3(.80,.52,.42),.3+.3*at.x); L=whole(alb*(seaScatter(N)*.8+uSunColor*(.06+.56*max(dot(N,uSun),0.))),N,p)+lit*(what>2.5?.9:.35)*(1.-face*face); }
  else if(what<.5){ // glass: we see the open distance through it, bent and dyed; what light it has caught runs out at its edges
    N=rough(N,p,A.b*.8+B.r*.12,.35*fine); vec3 R=refract(-V,N,.72); float wave=.5+.5*sin(A.b*21.+at.x*6.),rim=exp(-max(e,0.)*5.)+pow(1.-face,3.)*.8,back=.5+.5*dot(R,uSun);
    L=seaScatter(R)*mix(vec3(1.),ink*1.7,.72)*(.75+.35*wave)+uSunColor*ink*pow(max(dot(R,uSun),0.),7.)*.9; L+=mirror(N,V,90.)*fresnel(N,V,.06)*1.2; L+=ink*(.30+.75*back*back)*(.55+.45*wave)*(.55+.45*uWake); L+=(lit+ink*.35)*(rim*(1.7+1.8*g.z)+1.1*g.z*(.4+.6*wave)); L=mix(L,whole(L,N,p),.8); }
  else if(what<1.5){ // skin: a leaf lit from behind, with veins that carry the song outwards
    float vein=(1.-smoothstep(.04,.34,B.a))*.5+(1.-smoothstep(.03,.22,A.a)),pulse=.55+.45*sin(dot(x,vec3(.9,.7,.8))*.5-uVein); N=rough(N,p,vein*.5+B.r*.4,.10*fine); float fold_=1.-smoothstep(0.,sheet?.34:.5,e);
    vec3 alb=mix(ink,ink.gbr*.5+ink*.5,A.b*.55); L=seaLight(alb*mix(1.05,.55,fold_*.6),N,V,p,1.,1.-.25*fold_)+alb*pow(1.-face,2.5)*.6*seaScatter(-V); L+=lit*(vein*(.35+1.3*g.z)*pulse+fold_*.35*g.z+.10); }
  else { // light, thickest in the middle
    float core=drop?face*face:.7; L=mix(ink*1.5,vec3(1.,.86,.66)*2.1,core*core*.42)*(.42+.55*uWake+.75*g.z)*(.82+.3*A.r); }
  gl_FragColor=finishOne(L,ink*.8,N,V,p,.8,1.); }`})
  const [blocks, drops] = [hard, round].map(g => { const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; object.add(mesh); return mesh })
  const INKS = [[[1.0, .16, .10], [1.0, .56, .08], [.95, .22, .52]], [[.06, .52, .60], [.20, .22, .86], [.62, .20, .90]], [[.98, .30, .42], [.98, .80, .62], [.42, .24, .86]], [[.12, .58, .30], [.94, .74, .14], [.06, .46, .66]], [[.90, .12, .44], [.34, .12, .78], [.98, .52, .16]]]
  // ---- what the song does to them. A hit only says where a block should be: each has weight and comes to rest there by itself, so a new hit never makes one jump, however early it comes
  const now = new Float32Array(200), speed = new Float32Array(200), goal = new Float32Array(200), pace = new Float32Array(200).fill(4)
  const state = {a: 2, b: 2, h: 3, twist: 1, bow: 0}, was = {kick: 0, snare: 0, release: 0}
  let what = 0, calm = 1, since = 9, kicks = 0, great = 9, armed = true, held = 0, tick = 0, glow = 0, shownGlow = 0, veinGoal = 0, shownVein = 0, loud = .5
  let front = 0, tail = 0, push = 0, lift = 0, sideA = 1, sideB = 1, petals = 3, notch = 1, way = 1, thrown = 1, stretch = 0, flap = 1
  const open = {x: .3, v: 0}, twist = {x: 1, v: 0}, bow = {x: 0, v: 0}
  const to = (o, aim, w, dt) => { o.v += (w * w * (aim - o.x) - 2 * w * o.v) * dt; o.x += o.v * dt } // a weight on a spring that never swings past
  const mod = (a, n) => ((a % n) + n) % n
  const LAWS = [
    dt => { // slabs. x: how far behind the front of its wave. Those next in line already lean and wait
      for (let i = 0; i < 150; i++) { const x = mod(front - i, WIDE), down = x < tail
        const fate = abs(i - 74.5) / 75 * .24 // in the great fall the widest turns go first, the poles last
        if (great < 2.6) { goal[i] = great > fate ? 1.42 : 0; pace[i] = 17 }
        else if (held > .25 && since > .1) { goal[i] = 0; pace[i] = 7 }
        else { goal[i] = down ? 1 : x > WIDE - 4 ? .22 * (x - WIDE + 4) / 4 : 0; pace[i] = mix(down ? 15 : great < 6 ? 3.5 : 7, 2.2, calm) } } },
    dt => { const wave = .5 + .5 * sin(tick * .52) // fold
      const aim = great < 2.6 ? 1 : mix(.06 + .62 * stretch, .22 + .30 * wave, calm) * (1 - .95 * held); to(open, aim, great < .8 ? 15 : mix(aim > open.x ? 17 : 5.5, 1.3, calm), dt)
      to(bow, (great < 2.6 ? 0 : mix(.046 * flap * (1 - .8 * held), .014 * sin(tick * .37), calm)), great < .8 ? 12 : mix(11, 1.3, calm), dt) },
    dt => { // pendulums. Every second one belongs to the kick and swings outside the ring, those between belong to the snare and swing inside it: so no two lamps ever meet
      for (let k = 0; k < 60; k++) { const a = k / 60 * TAU, form = .58 + .42 * cos(a * petals), breath = .5 + .5 * sin(tick * .6 + a * petals), outer = k % 2 === 0
        goal[k] = great < 2.6 ? SWING - .05 - .05 * form : held > .25 ? outer ? .02 : -.34 : outer ? mix(sideA > 0 ? .10 + .48 * form * loud : .02, .04 + .22 * breath, calm) : mix(sideB > 0 ? -.02 : -.36 * form, -.03 - .17 * breath, calm)
        pace[k] = great < .9 ? 10 : mix(10.5 - 2.5 * form, 1.2, calm) } },
    dt => { to(twist, great < 2.6 ? 0 : mix(notch, 1.1 * sin(tick * .16), calm) + (2.62 * way - notch) * held * (1 - calm), great < .8 ? 14 : mix(13, .9, calm), dt) // loom
      for (let k = 0; k < 48; k++) { const w = k % 2 * 2 - 1, pair = floor(k / 2); goal[k] = great < 2.6 ? .5 : mix(.5 + .45 * w * thrown, .5 + .40 * sin(tick * .22 + pair * .39 * w), calm); pace[k] = mix(great < .9 ? 12 : 11 + sin(pair * 2.4), 1.1, calm) } },
  ], COUNTS = [150, 0, 60, 48]
  const top = {kick: .4, snare: .4}, last = {kick: 9, snare: 9} // a busy drummer's small strokes are left out: only what comes near the hardest of the last seconds counts
  const hit = (name, x, dt) => { const hard = x > .3 && x > was[name] + .12 && x > .6 * top[name] && last[name] > .2; was[name] = x; top[name] = max(x, top[name] - dt * .06); last[name] = hard ? 0 : last[name] + dt; return hard && !reduced ? .55 + .45 * min(1, x) : 0 }
  const settle = () => { LAWS[what](1 / 60); for (let i = 0; i < COUNTS[what]; i++) { now[i] = goal[i]; speed[i] = 0 } }
  const step = ({music, dt}) => {
    const number = (x, fallback = 0) => Number.isFinite(x) ? x : fallback, level = number(music.level, .5), release = number(music.release), kick = hit("kick", number(music.hitKick), dt), snare = hit("snare", number(music.hitSnare), dt)
    since += dt; great += dt; tick += dt * (.7 + .5 * level); loud += (clamp(.45 + .75 * level) - loud) * min(1, dt * 2)
    if (kick || snare) since = 0; const quiet = since > 1.6 || reduced ? 1 : 0; calm += (quiet - calm) * min(1, dt * (quiet ? .9 : 14))
    const gather = reduced ? 0 : ss(.06, .34, number(music.gather)); held += (gather - held) * min(1, dt * (gather > held ? 5 : 12)) // it winds up, and lets go at once
    if (release < .08) armed = true; if (armed && !reduced && release > .15 && release > was.release) { armed = false; great = 0; glow = 1; tail = 26 } was.release = release
    if (kick) { kicks++; glow = max(glow, .7 * kick); veinGoal += .9 * kick; push += 14 * kick; sideA = -sideA; if (kicks % 8 === 0) petals = [3, 5, 2, 6, 4][kicks / 8 % 5]; stretch = kick; notch += .62 * way * kick; if (abs(notch) > 1.75) { notch = 1.75 * way; way = -way } }
    if (snare) { sideB = -sideB; flap = -flap; thrown = -thrown; lift += max(0, (tail + push - lift) * .55) }
    stretch *= 1 - dt * 2.1; glow *= 1 - dt * 3.2; veinGoal += dt * .25; const step = dt * 60; shownGlow += clamp((glow - shownGlow) * min(1, dt * 14), -.149 * step, .149 * step); shownVein += clamp((veinGoal - shownVein) * min(1, dt * 14), 0, .249 * step); own.uVein.value = mod(shownVein, TAU)
    // the front of the slabs runs on after the kick and stops; the end of the fallen ones moves up by the snare, and slowly by itself so that the road never lies down for good
    const run = min(push, push * dt * 11 + (push > .01 ? dt * 6 : 0)) + dt * 2.2 * calm, rise = min(tail + run, min(lift, lift * dt * 9 + dt * 4) + dt * (2.2 * calm + max(0, tail - 24) * .9)); push = max(0, push - run + dt * 2.2 * calm); front = mod(front + run, WIDE); tail = clamp(tail + run - rise, 0, WIDE - 8); lift = max(0, lift - rise)
    LAWS[what](dt); for (let i = 0; i < COUNTS[what]; i++) { const w = pace[i]; speed[i] += (w * w * (goal[i] - now[i]) - 2 * w * speed[i]) * dt; now[i] += speed[i] * dt }
    place()
  }
  const place = () => { own.uOpen.value = clamp(open.x); own.uTwist.value = state.twist = twist.x; own.uBow.value = state.bow = bow.x; own.uGlow.value = shownGlow
    const t = 1.36 + (.22 - 1.36) * own.uOpen.value, ct = cos(t), q = sqrt(1 + ct * ct * 3.0625); state.a = 2.75 * ct * 1.75 / q; state.b = 2.55 * sqrt(1 - sin(t) ** 2 * .7534); state.h = 2.55 * sin(t) * .434 + .5 + abs(bow.x) * (7 * state.a) ** 2 / 2 }
  // One machine for each name; they share the blocks, so entering one lets go of the last.
  return MACHINES.map((m, k) => ({name: m.name, object, size: m.size, step, moves: now,
    enter(x) { own.uWhat.value = what = k; [blocks, drops].forEach((mesh, j) => { const list = lists[k][j]; list.forEach((i, at) => whos[j].array.set([i, chance(i, 1), chance(i, 2), chance(i, 3)], at * 4)); whos[j].needsUpdate = true; mesh.visible = list.length > 0; mesh.geometry.instanceCount = list.length }); front = x * WIDE; tail = 22; push = lift = held = 0; great = since = 9; calm = 1; tick = x * 60; settle(); open.x = .4; twist.x = 1.1 * sin(tick * .16); bow.x = open.v = twist.v = bow.v = 0; place(); own.uMatter.value.fromArray(MATTER[m.name][x * 31 % 1 < .6 ? 0 : 1]); INKS[floor(x * 97) % INKS.length].forEach((c, i) => own.uInk.value[i].fromArray(c)) },
    draw() { if (COUNTS[k]) [0, 1].forEach(j => { const list = lists[k][j], off = k === 3 ? 72 : 0, {array} = moves[j]; if (k === 3 && !j) return; for (let n = 0; n < list.length; n++) array[n] = now[k === 2 ? list[n] % 60 : list[n] - off]; moves[j].needsUpdate = true }) }, clear: (x, y, z) => m.clear(x, y, z, state), dispose() { if (k) return; hard.dispose(); round.dispose(); material.dispose() }}))
}
