// The body of a cello as measured things: its outline, its two curved plates, its ribs with linings and blocks, and the exact f.
// z runs along the body, near the neck at NEAR, at the tail at NEAR-LONG; the back plate lies at y 0, the belly rests at y HIGH.
import {normals} from "./night-pieces.js"
export const NEAR = 14, LONG = 112, HIGH = 40, TAIL = NEAR - LONG, F_MID = -45, F_LONG = 38, F_SIDE = 10, SLIM = .87, TILT = .2
const CURVES = [ // half of the outline, neck to tail: half width, place along the body
  [[0, 0], [.13, 0], [.226, .07], [.226, .185]], [[.226, .185], [.226, .25], [.176, .27], [.196, .325]],
  [[.196, .325], [.148, .335], [.146, .39], [.148, .44]], [[.148, .44], [.150, .52], [.180, .590], [.252, .610]],
  [[.252, .610], [.232, .645], [.292, .690], [.292, .775]], [[.292, .775], [.292, .92], [.16, 1], [0, 1]]]
const bez = (p, t, k) => { const q = 1 - t; return q * q * q * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t * t * t * p[3][k] }
export function halfOutline(each) { const out = []; for (const c of CURVES) for (let i = c === CURVES[0] ? 0 : 1; i <= each; i++) out.push([bez(c, i / each, 0) * SLIM, bez(c, i / each, 1)]); return out }
const FINE = halfOutline(40)
export function widthAt(s) { for (let i = 1; i < FINE.length; i++) if (FINE[i][1] >= s) { const [a, b] = [FINE[i - 1], FINE[i]], d = b[1] - a[1]; return d < 1e-6 ? b[0] : a[0] + (b[0] - a[0]) * (s - a[1]) / d } return 0 }
export function edgeAt(x, s) { let best = 9; x = Math.abs(x); for (let i = 1; i < FINE.length; i++) { const [ax, as] = FINE[i - 1], bx = FINE[i][0] - ax, bs = FINE[i][1] - as, h = Math.max(0, Math.min(1, ((x - ax) * bx + (s - as) * bs) / (bx * bx + bs * bs + 1e-12))), dx = x - ax - bx * h, ds = s - as - bs * h; best = Math.min(best, dx * dx + ds * ds) } return Math.sqrt(best) }
export const arch = e => { const k = Math.min(1, e / .075); return k * k * (3 - 2 * k) }
export function* geometryOf(THREE, parts) { const g = new THREE.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["aUv", 3]]) if (parts[name]) g.setAttribute(name, new THREE.Float32BufferAttribute(parts[name], size)); if (parts.index) g.setIndex(parts.index); if (!parts.normal) { yield "a geometry"; yield* normals(THREE, g) } return g }
// One plate. aUv: how far across (-1 to 1), place along the body, distance from the edge.
export function* plate(THREE, nx, ny, y, rise, over) {
  const position = [], aUv = [], index = []
  for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .96 + .02)), ss = (s - .00099) / .99802, w = widthAt(Math.min(.9999, Math.max(.0001, ss))) + over / LONG
    for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1, x = k * w, e = edgeAt(Math.min(1, Math.abs(k)) * (w - over / LONG), ss); position.push(x * LONG, y + rise * arch(e), NEAR - (ss * (1 + 2 * over / LONG) - over / LONG) * LONG); aUv.push(k, ss, e * LONG) } if (j % 4 === 3) yield "a plate" }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  return yield* geometryOf(THREE, {position, aUv, index})
}
// The bass bar: one long spruce beam glued under the belly, thin at both ends. It moves and is painted as the belly is.
export function* bassBar(THREE, x, y) {
  const position = [], aUv = [], index = [], nx = 6, ny = 40
  for (let j = 0; j <= ny; j++) { const l = j / ny * 2 - 1, z = -43 + l * 36; for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1; position.push(x + k * 1.15, y + .4 - 2.1 * (1 - l * l) * (1 - Math.pow(Math.abs(k), 5)), z); aUv.push(0, .5, 12) } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  return yield* geometryOf(THREE, {position, aUv, index})
}
// A profile [inward, height] led once round the whole outline. aUv: way along the rib, height 0 to 1, 1 for a lining.
export function* sweep(THREE, each, profiles) {
  const half = halfOutline(each), ring = [...half.map(p => [p[0], p[1]]), ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], n = ring.length, position = [], aUv = [], index = []
  const inner = ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], dx = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dx, ds); return [-ds / l, dx / l] })
  for (const {profile, kind} of profiles) { const base = position.length / 3, m = profile.length; let way = 0
    for (let i = 0; i <= n; i++) { const p = ring[i % n], q = inner[i % n]; if (i) way += Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) * LONG; for (const [deep, y] of profile) { position.push(p[0] * LONG + q[0] * deep, y, NEAR - p[1] * LONG - q[1] * deep); aUv.push(way, y / HIGH, kind) } if (i % 40 === 39) yield "ribs" }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j; index.push(a, a + 1, a + m, a + m, a + 1, a + m + 1) } }
  return yield* geometryOf(THREE, {position, aUv, index})
}
export function* join(THREE, parts) { // [geometry, matrix, kind]; kind goes into the third number of aUv
  const position = [], normal = [], aUv = []
  for (const [raw, matrix, kind = 0] of parts) { const g = raw.index ? raw.toNonIndexed() : raw; if (matrix) g.applyMatrix4(matrix); const p = g.attributes.position, q = g.attributes.normal, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(q.getX(i), q.getY(i), q.getZ(i)); aUv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0, kind) } if (g !== raw) g.dispose(); raw.dispose(); yield "a join" }
  return yield* geometryOf(THREE, {position, normal, aUv})
}
// The f, drawn as a maker draws it: two eyes, and one line that swells in the middle and thins where it curls round to them. In lengths of the f; x points to the middle of the belly.
const LINE = [[.092, .352, .013], [.090, .425, .011], [.048, .476, .013], [.000, .452, .020], [-.022, .360, .028], [-.022, .190, .034], [0, 0, .037], [.022, -.190, .035], [.025, -.350, .029], [-.004, -.452, .021], [-.060, -.486, .014], [-.112, -.428, .012], [-.118, -.340, .014]]
export const F_BOX = [20, 48], F_FAR = 3
export function* fTexture(THREE) {
  const W = 144, D = 320, data = new Uint8Array(W * D), line = [], cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
  for (let i = 0; i < LINE.length - 1; i++) for (let k = 0; k < 7; k++) line.push([0, 1, 2].map(j => cat(LINE[Math.max(0, i - 1)][j], LINE[i][j], LINE[i + 1][j], LINE[Math.min(LINE.length - 1, i + 2)][j], k / 7) * F_LONG))
  line.push(LINE.at(-1).map(v => v * F_LONG))
  const eyes = [[.088, .340, .046], [-.114, -.326, .060]].map(e => e.map(v => v * F_LONG))
  for (let j = 0; j < D; j++) { if (j) yield "the f"; for (let i = 0; i < W; i++) { const x = ((i + .5) / W - .5) * F_BOX[0], y = ((j + .5) / D - .5) * F_BOX[1]; let best = 99
    for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], bx = b[0] - a[0], by = b[1] - a[1], h = Math.max(0, Math.min(1, ((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by))), d = Math.hypot(x - a[0] - bx * h, y - a[1] - by * h) - a[2] - (b[2] - a[2]) * h; if (d < best) best = d }
    for (const e of eyes) best = Math.min(best, Math.hypot(x - e[0], y - e[1]) - e[2])
    best = Math.min(best, Math.max((Math.abs(x) * .5 + Math.abs(y) * 1.6 - .95) / 1.68, Math.abs(x) - 1.95)) // the two small nicks that show where the bridge stands
    data[j * W + i] = Math.round(Math.max(0, Math.min(1, best / F_FAR * .5 + .5)) * 255) } }
  const t = new THREE.DataTexture(data, W, D, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t
}
// A whole instrument, one long with its body, neck up: for the ones that drift outside like clouds. aUv: across, along (0 to 1 on the body), kind: 0 wood, 1 front, 2 black wood.
export function* instrument(THREE) {
  const V = THREE.Matrix4, at = (x, y, z, rx = 0, ry = 0, rz = 0) => new V().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), parts = []
  const face = function* (side) { const position = [], aUv = [], index = [], nx = 10, ny = 34; for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .98 + .01)), w = widthAt(s) + .008; for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1; position.push(k * w, -s, side * (.075 + .035 * arch(edgeAt(Math.abs(k) * (w - .008), s)))); aUv.push(k * w, s, side > 0 ? 1 : 0) } } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; side > 0 ? index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) : index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) } return yield* geometryOf(THREE, {position, aUv, index}) }
  const half = halfOutline(6), ring = [...half, ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], position = [], aUv = [], index = []
  for (let i = 0; i <= ring.length; i++) { const p = ring[i % ring.length]; for (const z of [-.075, .075]) { position.push(p[0], -p[1], z); aUv.push(i * .1, p[1], 0) } } for (let i = 0; i < ring.length; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  const keep = [yield* face(1), yield* face(-1), yield* geometryOf(THREE, {position, aUv, index})]
  const board = new THREE.BoxGeometry(.07, .78, .022), neck = new THREE.CylinderGeometry(.024, .034, .40, 8), peg = new THREE.BoxGeometry(.045, .17, .05); parts.push([board, at(0, .03, .150, -.055), 2], [neck, at(0, .19, .100), 0], [peg, at(0, .445, .085, -.18), 0])
  for (const [x, y] of [[-.06, .40], [.06, .43], [-.06, .46], [.06, .49]]) parts.push([new THREE.CylinderGeometry(.007, .012, .10, 6), at(x, y, .08, 0, 0, Math.PI / 2), 2])
  class Snail extends THREE.Curve { getPoint(t, to = new THREE.Vector3()) { const a = t * Math.PI * 4.2 - 1.5, r = .062 * (1 - t * .86); return to.set(0, .565 + Math.sin(a) * r, .088 + Math.cos(a) * r) } }
  const snail = new THREE.TubeGeometry(new Snail(), 46, .017, 7); snail.scale(1.9, 1, 1); parts.push([snail, null, 0], [new THREE.BoxGeometry(.055, .30, .016), at(0, -.83, .150, .06), 2], [new THREE.BoxGeometry(.125, .085, .012), at(0, -.545, .150), 0])
  for (const x of [-.021, -.007, .007, .021]) parts.push([new THREE.BoxGeometry(.0028, 1.14, .0028), at(x, -.12, .182, -.02), 2])
  yield "far instruments"; const rest = yield* join(THREE, parts), all = {position: [], normal: [], aUv: []}
  for (const g of [...keep, rest]) { const f = g.index ? g.toNonIndexed() : g; for (const k in all) { const a = f.attributes[k].array; for (let i = 0; i < a.length; i++) all[k].push(a[i]) } if (f !== g) f.dispose(); g.dispose(); yield "far instruments" }
  return yield* geometryOf(THREE, all)
}

// The cello standing in the sea. Right f-hole in the same fixed gate plane as the stage, with open geometry a metre deep.
// The body stands a little higher around the hole (the lower corner, not the narrowest part of the waist).
// aUv: outer edge distance/height on the plates; part UVs on the fittings; kind 10 belly,11 back,12 maple,13 ebony,
// 14 ribs/neck,16 strings,17 beam,18 the inner hall,19 light on the cut walls,20 the open lid seam.
export const SHELL_X=-4.2, SHELL_TOP=28.8, SHELL_LONG=34
const SHELL_W=1.12
const merge=function* (THREE,geos){const position=[],normal=[],aUv=[]
  for(const raw of geos){const g=raw.index?raw.toNonIndexed():raw,p=g.attributes.position,q=g.attributes.normal,t=g.attributes.aUv;for(let i=0;i<p.count;i++){position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(q.getX(i),q.getY(i),q.getZ(i));aUv.push(t.getX(i),t.getY(i),t.getZ(i));if(i%1500===1499)yield "the shell"}
    if(g!==raw)g.dispose();raw.dispose();yield "the shell"}return yield* geometryOf(THREE,{position,normal,aUv})}
const swell=s=>1.25*Math.exp(-Math.pow((SHELL_TOP-s*SHELL_LONG-10.3)/4.9,2))*Math.sin(Math.PI*s)**2
function shellOutline(THREE){const half=halfOutline(18), side=s=>s[0]*SHELL_LONG*SHELL_W+swell(s[1]);return [...half.map(p=>new THREE.Vector2(SHELL_X+side(p),SHELL_TOP-p[1]*SHELL_LONG)),...half.slice(1,-1).reverse().map(p=>new THREE.Vector2(SHELL_X-side(p),SHELL_TOP-p[1]*SHELL_LONG))]}
function fContour(THREE,sign){const p=new THREE.Path();p.moveTo(-.9,6.05)
  p.bezierCurveTo(-2.1,6.25,-2.5,4.95,-1.6,4.05);p.bezierCurveTo(-.9,3.4,-2.25,2.5,-2.55,1.2);p.bezierCurveTo(-3.02,0,-2.9,-1.4,-2.2,-2.3)
  p.bezierCurveTo(-1.5,-3.1,-.6,-3.7,-1,-4.4);p.bezierCurveTo(-1.6,-5.3,-1.1,-6.1,.05,-6.05);p.bezierCurveTo(1.8,-6.1,2.4,-4.8,1.4,-3.9)
  p.bezierCurveTo(.9,-3.1,2.25,-2.0,2.65,-.8);p.bezierCurveTo(2.95,.4,2.5,1.8,1.65,2.5);p.bezierCurveTo(.8,3.4,.2,4.1,.6,4.8);p.bezierCurveTo(1.05,5.6,.15,6.3,-.9,6.05)
  const points=p.getPoints(5);points.pop();return points.map(q=>new THREE.Vector2(sign>0?1.06*q.x:2*SHELL_X-1.06*q.x,9+q.y))}
const edgeOf=(q,ring)=>{let best=1e9;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy+1e-12)));best=Math.min(best,(q.x-a.x-dx*t)**2+(q.y-a.y-dy*t)**2)}return Math.sqrt(best)}
const zOf=(edge,front)=>front?16+1.7*arch(edge/SHELL_LONG):13.4-1.1*arch(edge/SHELL_LONG)
function* shellPlate(THREE,ring,holes,front){const position=[],aUv=[],index=[],points=[...ring,...holes.flat()],tri=THREE.ShapeUtils.triangulateShape(ring,holes),cache=new Map()
  // Four divisions on every triangulated edge preserve the exact hole contour and the arch smoothly, without T-junctions.
  let faces=tri;for(let pass=0;pass<2;pass++){cache.clear();const next=[],mid=(a,b)=>{const key=Math.min(a,b)+":"+Math.max(a,b);if(!cache.has(key)){cache.set(key,points.length);points.push(points[a].clone().add(points[b]).multiplyScalar(.5))}return cache.get(key)}
    for(let i=0;i<faces.length;i++){const [a,b,c]=faces[i],d=mid(a,b),e=mid(b,c),f=mid(c,a);next.push([a,d,f],[d,b,e],[f,e,c],[d,e,f]);if(i%200===199)yield "plate facets"}faces=next}
  for(let i=0;i<points.length;i++){const p=points[i],edge=edgeOf(p,ring);position.push(p.x,p.y,zOf(edge,front));aUv.push(edge,p.y,front?10:11);if(i%80===79)yield "curved varnish"}
  for(const f of faces)index.push(...(front?f:[f[0],f[2],f[1]]));return yield* geometryOf(THREE,{position,aUv,index})}
function* walls(THREE,ring,holes){const position=[],aUv=[],index=[]
  for(const hole of holes){const points=[];for(let i=0;i<hole.length;i++)for(let j=0;j<4;j++)points.push(hole[i].clone().lerp(hole[(i+1)%hole.length],j/4));const base=position.length/3
    for(let i=0;i<=points.length;i++){const p=points[i%points.length],z=zOf(edgeOf(p,ring),true);position.push(p.x,p.y,z,p.x,p.y,z-1);aUv.push(i/points.length,0,19,i/points.length,1,19);if(i%80===79)yield "cut wood"}
    for(let i=0;i<points.length;i++){const a=base+i*2,b=a+2;index.push(a,b,a+1,a+1,b,b+1)}}return yield* geometryOf(THREE,{position,aUv,index})}
export function* outer(THREE){
  const at=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z)
  const ring=shellOutline(THREE),holes=[fContour(THREE,1),fContour(THREE,-1)],n=ring.length
  const skin=function*(layers,kind){const position=[],aUv=[],index=[];for(const [wide,z] of layers){for(let i=0;i<=n;i++){const p=ring[i%n],x=SHELL_X+(p.x-SHELL_X)*wide;position.push(x,p.y,z);aUv.push(i/n,p.y,kind);if(i%90===89)yield "shell rib"}}
    for(let l=0;l<layers.length-1;l++)for(let i=0;i<n;i++){const a=l*(n+1)+i,b=a+n+1;index.push(a,b,a+1,a+1,b,b+1)}return yield* geometryOf(THREE,{position,aUv,index})}
  // Pale carved bridge, two feet and the heart cut through it. The two narrow ends of the bridge keep clear of both f-holes.
  const b=new THREE.Shape();b.moveTo(-1.32,-1.02);b.lineTo(-.81,-1.02);b.bezierCurveTo(-.72,-.45,-.28,-.53,0,-.28);b.bezierCurveTo(.28,-.53,.72,-.45,.81,-1.02);b.lineTo(1.32,-1.02);b.lineTo(1.14,-.46);b.bezierCurveTo(.83,-.20,1.06,.38,1.28,.72);b.bezierCurveTo(.66,1.10,-.66,1.1,-1.28,.72);b.bezierCurveTo(-1.06,.38,-.83,-.20,-1.14,-.46);b.closePath()
  const heart=new THREE.Path();heart.moveTo(0,.04);heart.bezierCurveTo(-.14,.22,-.51,.40,-.34,.56);heart.bezierCurveTo(-.20,.71,-.06,.60,0,.45);heart.bezierCurveTo(.06,.60,.20,.71,.34,.56);heart.bezierCurveTo(.51,.40,.14,.22,0,.04);heart.closePath();b.holes.push(heart)
  const bridge=new THREE.ExtrudeGeometry(b,{depth:.27,bevelEnabled:true,bevelThickness:.065,bevelSize:.065,bevelSegments:2,curveSegments:6})
  const ebony=new THREE.Shape();ebony.moveTo(0,-3.0);ebony.bezierCurveTo(-.42,-2.85,-.66,-.7,-1.1,1.4);ebony.bezierCurveTo(-1.25,2.7,-.64,3.0,0,3.1);ebony.bezierCurveTo(.64,3.0,1.25,2.7,1.10,1.4);ebony.bezierCurveTo(.66,-.7,.42,-2.85,0,-3.0)
  const tail=new THREE.ExtrudeGeometry(ebony,{depth:.32,bevelEnabled:true,bevelSize:.11,bevelThickness:.09,bevelSegments:2,curveSegments:6})
  const board=new THREE.Shape();board.moveTo(-1.37,-7.6);board.lineTo(1.37,-7.6);board.lineTo(.72,7.6);board.lineTo(-.72,7.6);board.closePath()
  const finger=new THREE.ExtrudeGeometry(board,{depth:.35,bevelEnabled:true,bevelSize:.15,bevelThickness:.11,bevelSegments:2})
  const fittings=[[bridge,at(SHELL_X,9,17.9,.14),12],[tail,at(SHELL_X,-.8,17.7,-.08),13]]
  for(let i=0;i<4;i++){const x=SHELL_X+(-1.5+i)*.46,curve=new THREE.CatmullRomCurve3([[x,2.2,17.7],[x,9.5,18.60],[x,22,18.23],[SHELL_X+(-1.5+i)*.31,35.6,17.95],[SHELL_X+(-1.5+i)*.22,38,16.8]].map(p=>new THREE.Vector3(...p)));fittings.push([new THREE.TubeGeometry(curve,28,.055-i*.008,6,false),null,16])}
  const belly=yield* merge(THREE,[yield* shellPlate(THREE,ring,holes,true),yield* walls(THREE,ring,holes),yield* join(THREE,fittings)])
  class Snail extends THREE.Curve{getPoint(t,o=new THREE.Vector3()){const a=t*Math.PI*4.0-1.05,r=1.58*(1-t*.87);return o.set(SHELL_X+Math.cos(a)*r,40.0+Math.sin(a)*r,15.85+.25*t)}}
  const scroll=new THREE.TubeGeometry(new Snail(),42,.28,6,false)
  const restParts=[[new THREE.CylinderGeometry(.86,1.43,10.5,12,4),at(SHELL_X,32.0,15.7,.12),14],[finger,at(SHELL_X,31.4,17.9,.055),13],[new THREE.BoxGeometry(2.5,4.4,1.6),at(SHELL_X,37.1,15.3,.16),14],[scroll,null,14],...[-1,1].flatMap(s=>[0,1].map(i=>[new THREE.CylinderGeometry(.20,.28,3.2,8),at(SHELL_X+s*.58,36.8+i*1.25,15.45,0,0,Math.PI/2),13])),
    [new THREE.CylinderGeometry(.14,.09,3.4,7),at(SHELL_X,-6.6,14.9),13]]
  // Warm vaulted chamber behind the two real holes. The ribs and long beam lie against the back, not in front of the gate.
  for(const x of [0,2*SHELL_X]){for(const s of [-1,1]){restParts.push([new THREE.CylinderGeometry(.21,.24,11.5,8),at(x+s*2.3,9,13.8,0,0,s*.10),18]);const rib=new THREE.CatmullRomCurve3([[x+s*2.3,12.8,13.9],[x+s*1.75,14.5,14],[x,15.25,14]].map(p=>new THREE.Vector3(...p)));restParts.push([new THREE.TubeGeometry(rib,12,.18,6,false),null,18])}
    for(let i=0;i<8;i++){const a=i*2.39996,r=.3+.13*i;restParts.push([new THREE.SphereGeometry(.035+.012*(i%3),6,4),at(x+r*Math.sin(a),9+(i-3.5)*1.1,14.5+.23*Math.cos(a)),18])}}
  const rest=yield* merge(THREE,[yield* shellPlate(THREE,ring,[],false),yield* skin([[1,16],[1.01,14.7],[1,13.4],[.94,13.8],[.94,15.8]],14),yield* skin([[.97,15.95],[.97,16.10]],20),yield* join(THREE,restParts)])
  const beam=yield* join(THREE,[[new THREE.CylinderGeometry(1.45,.65,8.1,16,1,true),at(0,9,21.35,Math.PI/2),17]])
  return [belly,rest,beam]
}
