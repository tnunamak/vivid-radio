// THE WHITE ROOM: walls without end, in every direction and at every height, each with an opening in it, so that one looks from room
// to room to room. No two rooms are the same size and none has a floor: a doorway with its stair may stand on any wall.
// White on white is made rich by form, by sunlight that falls through the openings in their own shapes, by coloured light in the shade
// and by edges that glow. A few vivid things live in it.
//
// The walls repeat every 16 rooms (about a kilometre, three times as far as one can see). One table says where they stand and what is
// cut in them; the pictures, the light and the lead's way round them all read that table.
export const WALL = 7, WHITE = 9
const N = 16, LONG = 1024, // the walls repeat after 16 rooms, which together are this long
   M = 96, TAU = Math.PI * 2, wrap = a => ((a % N) + N) % N
const RANGE = 5, SEE = 300

// How far an opening reaches from its middle at each of 96 angles, in half widths of its wall. Angle 0 is a corner of the wall.
function reaches(outlines) {
  const {poly} = outlines, arch = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; arch.push([.74 * Math.cos(a), .16 + .74 * Math.sin(a)]) }
  const star = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .66 : 1.04; star.push([Math.cos(a) * r, Math.sin(a) * r]) }
  const line = f => Array.from({length: 240}, (_, i) => f(i / 240)), along = f => u => f(u)
  const lines = [line(along(poly([[-.74, -.84], [.74, -.84], ...arch], .05))), line(u => [Math.cos(u * TAU) * .89, Math.sin(u * TAU) * .89]), line(along(poly([[.88, -.88], [.88, .88], [-.88, .88], [-.88, -.88]], .30))), line(along(poly(star, .22))),
    line(u => { const a = u * TAU, r = .72 + .20 * Math.pow(Math.abs(Math.cos(2 * a)), .7); return [Math.cos(a) * r, Math.sin(a) * r] }), line(u => { const a = u * TAU, s = Math.sin(a); return [s * s * s * .93, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + .08] })]
  return lines.map(l => Array.from({length: M}, (_, i) => { // cast a ray from the middle
    const a = Math.PI / 4 - i / M * TAU, x = Math.cos(a), y = Math.sin(a); let best = .5
    for (let k = 0; k < l.length; k++) { const p = l[k], q = l[(k + 1) % l.length], dx = q[0] - p[0], dy = q[1] - p[1], w = x * dy - y * dx; if (Math.abs(w) < 1e-9) continue; const t = (p[0] * dy - p[1] * dx) / w, s = (p[0] * y - p[1] * x) / w; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = t }
    return best }))
}
// The same walls as outlines for the block shader: the line is the opening, its spine is the wall's square border.
export function wallOutlines(outlines) {
  const all = reaches(outlines)
  return {all, lines: all.map(r => r.map((_, i) => { const at = n => { const m = (n + M) % M, a = Math.PI / 4 - m / M * TAU; return [Math.cos(a) * r[m], Math.sin(a) * r[m]] }, a = at(i - 1), b = at(i + 1), p = at(i), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, w = Math.PI / 4 - i / M * TAU, c = Math.cos(w), s = Math.sin(w), k = 1 / Math.max(Math.abs(c), Math.abs(s)); return [p[0], p[1], ty / l, -tx / l, c * k, s * k] }))}
}

export const whiteGLSL = /* glsl */`
const float WHITE_FAR=.14; // what of the sun lies on a far wall, all its patches together
uniform highp sampler2D uOutline,uWhiteTab; uniform float uWhiteSee; uniform mat3 uWhiteTurn; uniform vec3 uWhiteAt;
float wallPos(int a,int i){return float(i>>4)*${LONG}.+texelFetch(uWhiteTab,ivec2(i&15,48+a),0).x;}
int roomAt(int a,float x){float k=floor(x/${LONG}.); int i=int(texelFetch(uWhiteTab,ivec2(int((x-k*${LONG}.)/4.)&255,48+a),0).y+.5)+16*int(k); return x>=wallPos(a,i+1)?i+1:i;}
vec4 wallOf(int a,ivec3 c){return texelFetch(uWhiteTab,ivec2((c.y&15)+16*(c.z&15),a*16+(c.x&15)),0);} // opening, quarter turns, chance, half thickness
// Metres from the edge of an opening, along the wall. Below 0 is open.
float holeAt(vec2 q,int kind,vec2 h){
  float u=(.785398-atan(q.y,q.x))/6.2831853*${M}.; u=mod(u,${M}.); int i=int(u),row=${WALL}+kind; vec2 a=texelFetch(uOutline,ivec2(i*2,row),0).xy,b=texelFetch(uOutline,ivec2(((i+1)%${M})*2,row),0).xy;
  float r=length(q); return (r-mix(length(a),length(b),fract(u)))*length(q*h)/max(r,1e-3)*.88; }
// How much of the sun comes through the openings to this place, and in which colour: some openings hold tinted light, and every
// patch of sun has a coloured rim. Light that has passed three walls has arrived.
vec3 whiteSun(vec3 P,vec3 n){
  vec3 p=(P-uWhiteAt)*uWhiteTurn+(n*uWhiteTurn)*.35,l=uWhiteSun*uWhiteTurn,s=vec3(1.); ivec3 c=ivec3(roomAt(0,p.x),roomAt(1,p.y),roomAt(2,p.z));
  for(int step_=0;step_<3;step_++){
    int a=0,I=0; float T=1e9; for(int k=0;k<3;k++){int i=c[k]+(l[k]>0.?1:0); float t=(wallPos(k,i)-p[k])/(abs(l[k])<1e-4?1e-4:l[k]); if(t<T&&t>-.01){T=t;a=k;I=i;}}
    int u=(a+1)%3,v=(a+2)%3; ivec3 w=c; w[a]=I; vec4 W=wallOf(a,w); vec3 x=p+l*T; vec2 lo=vec2(wallPos(u,c[u]),wallPos(v,c[v])),hi=vec2(wallPos(u,c[u]+1),wallPos(v,c[v]+1)),h=(hi-lo)*.5,q=(vec2(x[u],x[v])-lo)/h-1.;
    int r=int(W.y+.5); if(r==1){q=vec2(q.y,-q.x);h=h.yx;}else if(r==2)q=-q;else if(r==3){q=vec2(-q.y,q.x);h=h.yx;}
    float soft=.40+T*.012,own_=smoothstep(.05,1.6,T*abs(l[a])),rim=.05+T*.001,dye=fract(W.z*5.3); // a wall does not shade its own rim
    vec3 in_=smoothstep(vec3(soft),vec3(-soft),vec3(holeAt(q,int(W.x+.5),h))+vec3(-.6,.35,.8)*rim),tint=dye<.035?vec3(1.12,.50,.36):dye<.07?vec3(1.12,.78,.26):dye<.10?vec3(.42,1.,.80):dye<.13?vec3(1.08,.46,.72):vec3(1.);
    s*=mix(vec3(1.),in_*mix(vec3(1.),tint,.50+.45*uRoomBurst),own_); if(s.r<.01)return vec3(0.); c[a]+=l[a]>0.?1:-1; }
  return s; }
// Shade is a cool white, and each part of the place leans a little to its own colour. The song brings the colours out.
vec3 whiteShade(vec3 P,vec3 n,float L){ // L: how far into the room. Close by it is real shade; further off the bright air lies before it, so that the openings are the windows of the room and far walls stay in sight
  vec3 s=.5+.5*sin(P.yzx*.023+P*.011+vec3(0.,2.1,4.2)+uTime*.02); float up=dot(n,uWhiteSun)*.5+.5;
  vec3 a=mix(vec3(.74,.785,.81),vec3(.85,.77,.74),.8*smoothstep(.35,.95,s.x)); a=mix(a,vec3(.86,.80,.66),.6*smoothstep(.45,.95,s.z));
  float g=dot(a,vec3(.33)); return max(mix(vec3(g),a,1.+1.6*uRoomBurst),0.)*mix(vec3(.17,.20,.32),vec3(.46,.43,.42),smoothstep(.22,.92,up))*mix(vec3(1.),vec3(1.9,1.9,1.8),smoothstep(45.,160.,L)); }
// The plaster: raised lines round the opening, and one of three hands. How far it stands out, in metres.
float plaster(vec2 p,vec2 h,float dh,float hand,float u){ // u: how large the hand works here
  vec2 e=(h-abs(p))/u; float d=dh/u,border=smoothstep(.6,2.2,min(e.x,e.y)),away=smoothstep(2.6,3.6,d); float g=.30*exp(-pow(abs((d-1.2)/.26),2.))+.16*exp(-pow(abs((d-1.95)/.15),2.))+.09*exp(-pow(abs((d-2.4)/.09),2.));
  if(hand<.36){vec2 n=max(floor(h/(1.7*u)+.5),1.),s=h/n,q=(s-abs(mod(p+h,2.*s)-s))/u; float m=min(q.x,q.y); g-=(.34*smoothstep(.24,.46,m)+.24*smoothstep(.70,.86,m))*away*border;} // sunk squares within squares
  else if(hand<.70)g+=.40*(abs(sin(atan(p.y/h.y,p.x/h.x)*40.))-.5)*away*border; // a shell that opens outward
  else{float k=max(d-2.6,0.)/1.5,f=fract(k); g+=(floor(k)+smoothstep(.70,1.,f))*.36*step(2.6,d);} // steps that climb away from it
  return g*u; }
// Beyond the walls that are built, walls go on: the eye runs from opening to opening until everything is bright air.
vec3 whiteEndless(vec3 eye,vec3 rd,float before){ // before: metres that lie outside the room
  vec3 air=whiteAir(rd),p=(eye-uWhiteAt)*uWhiteTurn,l=rd*uWhiteTurn,x=p+l*uWhiteSee,sum=vec3(0.); ivec3 c=ivec3(roomAt(0,x.x),roomAt(1,x.y),roomAt(2,x.z)); float left=1.; int many=uWhiteSee<250.?7:12;
  for(int step_=0;step_<many;step_++){
    int a=0; float T=1e9; for(int k=0;k<3;k++){float t=(wallPos(k,c[k]+(l[k]>0.?1:0))-p[k])/(abs(l[k])<1e-4?1e-4:l[k]); if(t<T){T=t;a=k;}}
    int u=(a+1)%3,v=(a+2)%3; ivec3 w=c; if(l[a]>0.)w[a]++; vec4 W=wallOf(a,w); x=p+l*T; vec2 lo=vec2(wallPos(u,c[u]),wallPos(v,c[v])),hi=vec2(wallPos(u,c[u]+1),wallPos(v,c[v]+1)),h=(hi-lo)*.5,q=(vec2(x[u],x[v])-lo)/h-1.;
    int r=int(W.y+.5); if(r==1){q=vec2(q.y,-q.x);h=h.yx;}else if(r==2)q=-q;else if(r==3){q=vec2(-q.y,q.x);h=h.yx;}
    float px=T*.0016,on=smoothstep(-px,px,holeAt(q,int(W.x+.5),h)),far=roomHaze(max(T-before,0.));
    if(on>.02){ vec3 n=vec3(0.); n[a]=l[a]>0.?-1.:1.; n=uWhiteTurn*n; vec3 at=eye+rd*T; float nl=smoothstep(-.06,.85,dot(n,uWhiteSun)); vec2 b=(1.-abs(q))*h; vec3 lit=.93*vec3(1.66,1.57,1.38)*nl*WHITE_FAR+.93*whiteShade(at,n,max(T-before,0.))*(1.-.25*exp(-min(b.x,b.y)/4.));
      if(uWorld>.5)lit*=vec3(.965,1.,1.075); sum+=left*on*mix(lit,air,far); left*=1.-on; }
    if(left<.02||far>.97)break; c[a]+=l[a]>0.?1:-1; }
  return whiteSong(sum+left*air); }
float hand_(vec2 h){return clamp(min(h.x,h.y)/34.,.30,1.5);}
`
export function createWhite(ctx, own, reach, tools) {
  const {THREE, quality} = ctx, V = THREE.Vector3, data = new Float32Array(256 * 51 * 4), table = new THREE.DataTexture(data, 256, 51, THREE.RGBAFormat, THREE.FloatType)
  Object.assign(own, {uWhiteTab: {value: table}, uWhiteTurn: {value: new THREE.Matrix3()}, uWhiteAt: {value: new V()}, uWhiteSee: {value: quality.name === "phone" ? 200 : SEE}})
  const at = own.uWhiteAt.value, ax = [new V(1, 0, 0), new V(0, 1, 0), new V(0, 0, 1)], lie = new THREE.Quaternion(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), gateQ = new THREE.Quaternion(), d = new V(), p3 = [0, 0, 0], c3 = [0, 0, 0]
  let seed = 1, made = new Map()
  const hash = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(s + seed, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
  const pos = (a, i) => Math.floor(i / N) * LONG + data[((48 + a) * 256 + wrap(i)) * 4], roomAt = (a, x) => { const k = Math.floor(x / LONG), i = data[((48 + a) * 256 + Math.min(255, Math.floor((x - k * LONG) / 4))) * 4 + 1] + k * N; return x >= pos(a, i + 1) ? i + 1 : i }
  const wall = (a, i, j, k) => ((a * 16 + wrap(i)) * 256 + wrap(j) + 16 * wrap(k)) * 4
  const local = (x, y, z) => { d.set(x, y, z).sub(at); for (let a = 0; a < 3; a++) c3[a] = roomAt(a, p3[a] = d.dot(ax[a])) }
  const world = (x, y, z) => new V().copy(at).addScaledVector(ax[0], x).addScaledVector(ax[1], y).addScaledVector(ax[2], z)
  const hole = (x, y, kind, hx, hy) => { const u = ((Math.PI / 4 - Math.atan2(y, x)) / TAU * M % M + M) % M, i = Math.floor(u), r = Math.hypot(x, y), R = reach[kind]; return (r - (R[i] + (R[(i + 1) % M] - R[i]) * (u - i))) * Math.hypot(x * hx, y * hy) / Math.max(r, 1e-3) * .88 }
  const middle = (a, i) => (pos(a, i) + pos(a, i + 1)) / 2, half = (a, i) => (pos(a, i + 1) - pos(a, i)) / 2
  const keep = (key, make) => { let o = made.get(key); if (!o) { if (made.size > 9000) made = new Map(); made.set(key, o = make()) } return o }, name = (n, i, j, k) => ((i + 2000) * 4000 + j + 2000) * 16000 + (k + 2000) * 4 + n

  // What stands in a room.
  const inside = (i, j, k) => keep(name(3, i, j, k), () => {
    let n = 10; const R = () => hash(i, j, k, n++), parts = [], pick = (...a) => a[Math.floor(R() * a.length)], add = (x, y, z, sx, sy, sz, shape, paint, turnY = 0, tilt = 0, still = paint === WHITE) => parts.push({p: new V(x, y, z), s: [sx, sy, sz], shape, paint: paint ?? pick(0, 1, 2, 3, 4, 5, 6, 8), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * (R() - .5), turnY, tilt * (R() - .5))), h: R(), pic: paint === WHITE ? -1 : Math.floor(R() * 5.99), still})
    const toys = (many, r0, r1, size) => { for (let a = 0; a < many; a++) { const u = R() * 2 - 1, w = R() * TAU, r = r0 + (r1 - r0) * R(), l = Math.sqrt(1 - u * u), z = size * (.5 + R() * R() * 1.8), shape = pick(4, 4, 5, 0, 0, 6); add(r * l * Math.cos(w), r * u, r * l * Math.sin(w), z, z, z * (shape > 3 ? .42 : 1), shape, undefined, R() * TAU, 5) } }
    const first = !i && !j && !k, free = Math.min(half(0, i), half(1, j), half(2, k)), type = first ? 2 : free < 21 ? 3 : R() // a narrow room holds a few small things only
    if (type < .26) { const r = 7 + 3.5 * R(), many = 30, up = 1.05; for (let a = 0; a < many; a++) add(Math.cos(a * .34) * r, (a - many / 2) * up, Math.sin(a * .34) * r, 3.6, .55, 1.55, 0, WHITE, -a * .34, .015); const s = 2.6 + R(); add(0, 0, 0, s, s, s * .42, pick(4, 5, 6), undefined, R() * 6); toys(4, 14, 19, .7) } // a stair round a star
    else if (type < .42) { const w = 2.8 + R() * 1.2; let y = -4.6 * w; for (let a = 0; a < 6; a++) { const s = w * (.75 + .5 * R()), tall = pick(1, .6, .8); y += s * tall; add((R() - .5) * w * .5, y, (R() - .5) * w * .5, s, s * tall, s, 0, a === 2 || R() < .12 ? undefined : WHITE, R() * TAU, .06, true); y += s * tall } add(0, y + w * .8, 0, w * .9, w * .9, w * .4, 4, undefined, R() * 6); toys(4, 12, 17, .6) } // a tower
    else if (type < .60) { const r = 13, many = 46; for (let a = 0; a < many; a++) { const w = a * .085 - 1.9; add(Math.cos(w) * r, (a - many / 2) * .52, Math.sin(w) * r, 2.6, .27, .62, 0, WHITE, -w, .01) } toys(6, 3, 10, 1.4) } // a flight of steps from nowhere to nowhere
    else if (type < .78) toys(22, 4, 18, 1.8)
    else if (type < .88) { const w = 3.2; for (let r = 0; r < 3; r++) for (let a = 0; a < 3 - r; a++) { const x = (a - (2 - r) / 2) * w * 2.1, y = (r - 1) * w * 2.1; add(x, y, 0, w, w, w * .62, 3, WHITE, 0, .02); if (R() < .6) add(x, y - w * .35, 0, w * .34, w * .34, w * .16, pick(4, 5), undefined, 0, .3) } toys(4, 13, 17, .6) }
    else if (first) { // straight behind the opening, so that it is seen from far off: a stair that winds round a bright star, and a few blocks on the way there
      toys(18, 20, 40, 1.9); const tip = q2.setFromEuler(new THREE.Euler(.34, 0, -.42)).clone(), deep = -38, many = 34, r = 5.6; let from = parts.length
      for (let a = 0; a < many; a++) add(Math.cos(a * .36) * r, (a - many / 2) * .92, Math.sin(a * .36) * r, 2.3, .42, 1.25, 0, WHITE, -a * .36, .01); add(0, 0, 0, 3.1, 3.1, 1.3, 4, pick(0, 1, 4), .25)
      for (; from < parts.length; from++) { const o = parts[from]; o.p.applyQuaternion(tip); o.p.z += deep; o.p.x += 8.4; o.p.y += 3; // beside the straight way in
        o.q.premultiply(tip) } parts[parts.length - 1].q.identity()
      for (let a = 0; a < 5; a++) { const w = a * 2.4 + 1.6, z = 15 + a * 5, r = 6.2 + a * .7, s = 1 + .8 * R(); add(Math.cos(w) * r, Math.sin(w) * r, -z, s, s, s, 0, [0, 2, 1, 4, 5, 3, 0][a], R() * TAU, 1.2) } } else toys(type > 2 ? 4 : 7, free * .2, Math.min(17, free * .85), Math.min(1.8, free * .11))
    q1.setFromAxisAngle(d.set(1, 0, 0), pick(0, 1, 2, 3) * Math.PI / 2).multiply(q2.setFromAxisAngle(d.set(0, 0, 1), pick(0, 1, 2, 3) * Math.PI / 2)).premultiply(lie); if (first) q1.copy(gateQ); for (const o of parts) { o.p.applyQuaternion(q1); o.q.premultiply(q1) }
    const r = tools.settle(parts), solid = parts.filter(o => o.still || o.ball > 2.5); const off = () => first || free < 30 ? 0 : (R() < .5 ? -1 : 1) * (7 + 5 * R()); return {at: world(middle(0, i) + off(), middle(1, j) + off(), middle(2, k) + off() * .4), parts, r, big: solid.length > 1 ? r * .55 : solid.length ? solid[0].ball : 0}
  })
  // The wall on the low side of a room, seen across the axis a, with the stair that leads up to its doorway.
  const panel = (a, i, j, k) => keep(name(a, i, j, k), () => {
    const c = [i, j, k], u = (a + 1) % 3, v = (a + 2) % 3, w = wall(a, i, j, k), kind = data[w], r = data[w + 1], chance = data[w + 2], thick = data[w + 3], z = pos(a, c[a]), m = [0, 0, 0]; m[a] = z; m[u] = middle(u, c[u]); m[v] = middle(v, c[v])
    let hx = half(u, c[u]), hy = half(v, c[v]); if (r & 1) [hx, hy] = [hy, hx]
    const q = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(ax[u], ax[v], ax[a])).multiply(q2.setFromAxisAngle(d.set(0, 0, 1), r * Math.PI / 2)), centre = world(...m), sun = own.uWhiteSun.value.dot(ax[a]) > 0
    const near = inside(i - (!sun && a === 0), j - (!sun && a === 1), k - (!sun && a === 2)), occ = near.big ? [near.at.x - centre.x, near.at.y - centre.y, near.at.z - centre.z, near.big] : [0, 0, 0, .001]
    const slab = {p: new V(), s: [hx, hy, thick], shape: WALL + kind, paint: WHITE, q, h: chance, pic: -1, still: true, wall: true, edge: Math.min(.4, thick * .6), ball: Math.hypot(hx, hy), spin: 1, occ, near: [0, 0, 0, .001]}, parts = [slab]
    if (kind === 0 && hy > 20) { const steps = [], many = 6, floor = 1.5, high = .16 * hy - floor; for (const side of chance < .45 ? [1] : chance < .8 ? [-1] : [1, -1]) for (let s = 0; s < many; s++) { const tall = high * (1 - s / many); steps.push({p: new V(0, -hy + floor + tall, side * (thick + (s + .5) * 2)).applyQuaternion(q), s: [.42 * hx, .30, .94], shape: 0, paint: WHITE, q, h: chance, pic: -1, still: true}) } tools.settle(steps); parts.push(...steps) }
    return {at: centre, parts, r: slab.ball + 2, wall: true}
  })
  const cells = []; for (let i = -RANGE; i <= RANGE; i++) for (let j = -RANGE; j <= RANGE; j++) for (let k = -RANGE; k <= RANGE; k++) cells.push([i, j, k]); cells.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
  return {
    inside, SEE,
    // Seen from outside, what hangs behind the opening turns toward whoever looks in. Once someone is inside it rests.
    face(turn) { const o = inside(0, 0, 0); for (const s of o.parts) { s.p0 ??= s.p.clone(); s.q0 ??= s.q.clone(); s.occ0 ??= s.occ.slice(); s.near0 ??= s.near.slice(); s.p.copy(s.p0).applyQuaternion(turn); s.q.copy(turn).multiply(s.q0)
      d.fromArray(s.occ0).applyQuaternion(turn); s.occ[0] = d.x; s.occ[1] = d.y; s.occ[2] = d.z; d.fromArray(s.near0).applyQuaternion(turn); s.near[0] = d.x; s.near[1] = d.y; s.near[2] = d.z } },
    align(s, O, X, Y, Z) {
      own.uWhiteSun.value.copy(Z).multiplyScalar(-.66).addScaledVector(X, .54).addScaledVector(Y, .52).normalize(); // it stands to one side and ahead of whoever comes in: one sees the openings it comes through, and where it falls
      seed = s; made = new Map(); let n = 0; const R = () => hash(5, 7, 11, n++)
      gateQ.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); lie.copy(gateQ).multiply(q2.setFromEuler(new THREE.Euler(.50 + .14 * R(), .52 + .16 * R(), -.42 - .2 * R()))); ax[0].set(1, 0, 0).applyQuaternion(lie); ax[1].set(0, 1, 0).applyQuaternion(lie); ax[2].set(0, 0, 1).applyQuaternion(lie); own.uWhiteTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(lie))
      // Halls of a hundred metres and passages of sixteen, side by side. The room one arrives in is a hall.
      for (let a = 0; a < 3; a++) { const row = (48 + a) * 256; let x = 0; for (let i = 0; i < N; i += 2) { const small = i ? 16 + 30 * R() * R() : 30, wide = i && R() < .5 ? small : 128 - small; data[(row + i) * 4] = x; data[(row + i + 1) * 4] = x + wide; x += 128 }
        for (let k = 0; k < 256; k++) { let i = 0; while (i < N - 1 && data[(row + i + 1) * 4] <= k * 4) i++; data[(row + k) * 4 + 1] = i } }
      for (let a = 0; a < 3; a++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const o = wall(a, i, j, k), h = s => hash(i + a * 40, j, k, 300 + s), x = h(0); data[o] = x < .31 ? 0 : x < .49 ? 1 : x < .76 ? 2 : x < .87 ? 3 : x < .95 ? 4 : 5; data[o + 1] = Math.floor(h(1) * 4); data[o + 2] = h(2); data[o + 3] = .5 + .6 * h(3) }
      data[wall(2, 0, 0, 0)] = 2; data[wall(1, 0, 0, 0)] = 3; data[wall(0, 0, 0, 0)] = 0; data[wall(0, 1, 0, 0)] = 1; table.needsUpdate = true // what the first look falls on
      at.copy(O); const m = [0, 1, 2].map(a => middle(a, 0)); at.addScaledVector(ax[0], -m[0]).addScaledVector(ax[1], -m[1]).addScaledVector(ax[2], -m[2])
    },
    // Metres to the nearest wall, stair or toy. In a doorway: to its edge.
    clear(x, y, z) {
      local(x, y, z); const [i, j, k] = c3, P = [p3[0], p3[1], p3[2]], C = [i, j, k]; let best = 99
      for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) { const w = C.slice(); w[a] += s; const o = wall(a, ...w), off = Math.abs(P[a] - pos(a, w[a])) - data[o + 3]; if (off >= best) continue; const u = (a + 1) % 3, v = (a + 2) % 3; let hx = half(u, C[u]), hy = half(v, C[v]), qx = (P[u] - middle(u, C[u])) / hx, qy = (P[v] - middle(v, C[v])) / hy; const r = data[o + 1]
        if (r === 1) { [qx, qy] = [qy, -qx]; [hx, hy] = [hy, hx] } else if (r === 2) { qx = -qx; qy = -qy } else if (r === 3) { [qx, qy] = [-qy, qx]; [hx, hy] = [hy, hx] }
        const e = hole(qx, qy, data[o], hx, hy); best = Math.min(best, e < 0 ? Math.hypot(Math.max(off, 0), e) : off) }
      const o = inside(i, j, k), dx = x - o.at.x, dy = y - o.at.y, dz = z - o.at.z; if (Math.hypot(dx, dy, dz) - o.r < best) for (const s of o.parts) best = Math.min(best, Math.hypot(dx - s.p.x, dy - s.p.y, dz - s.p.z) - s.ball)
      return best
    },
    near(x, y, z, reach, list) { local(x, y, z); const [a, b, c] = c3; d.set(x, y, z); for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const o = inside(a + i, b + j, c + k), D = Math.hypot(o.at.x - x, o.at.y - y, o.at.z - z); if (D < reach) list.push([D, o, 4.7e11 + (wrap(a + i) * 256 + wrap(b + j) * 16 + wrap(c + k)) * 2]) } },
    // Everything that may be in the picture, the nearest first, so that the walls hide what is behind them.
    each(eye, phone, see) { local(eye.x, eye.y, eye.z); const [a, b, c] = c3, reach = own.uWhiteSee.value, m = [a, b, c].map((o, s) => Array.from({length: RANGE * 2 + 1}, (_, n) => { const i = o + n - RANGE; return Math.max(0, pos(s, i) - p3[s], p3[s] - pos(s, i + 1)) ** 2 }))
      for (const [i, j, k] of cells) { const D = m[0][i + RANGE] + m[1][j + RANGE] + m[2][k + RANGE]; if (D > reach * reach) continue; if (D < 25000) see(inside(a + i, b + j, c + k)); see(panel(0, a + i, b + j, c + k)); see(panel(1, a + i, b + j, c + k)); see(panel(2, a + i, b + j, c + k)) } },
    dispose() { table.dispose() },
  }
}
