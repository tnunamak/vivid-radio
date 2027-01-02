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
export function* geometryOf(THREE, parts) { const g = new THREE.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["aUv", 3]]) if (parts[name]) {g.setAttribute(name, new THREE.Float32BufferAttribute(parts[name], size)); yield "a geometry attribute"} if (parts.index) {g.setIndex(parts.index); yield "a geometry index"} if (!parts.normal) { yield "a geometry"; yield* normals(THREE, g) } return g }
// One plate. aUv: how far across (-1 to 1), place along the body, distance from the edge.
export function* plate(THREE, nx, ny, y, rise, over) {
  const position = [], aUv = [], index = []
  for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .96 + .02)), ss = (s - .00099) / .99802, w = widthAt(Math.min(.9999, Math.max(.0001, ss))) + over / LONG
    for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1, x = k * w, e = edgeAt(Math.min(1, Math.abs(k)) * (w - over / LONG), ss); position.push(x * LONG, y + rise * arch(e), NEAR - (ss * (1 + 2 * over / LONG) - over / LONG) * LONG); aUv.push(k, ss, e * LONG); if(i%18===17)yield "a plate" } yield "a plate" }
  for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) } if(j%16===15) yield "plate indices" }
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
  for (const [raw, matrix, kind = 0] of parts) { const g = raw.index ? raw.toNonIndexed() : raw; if (matrix) g.applyMatrix4(matrix); const p = g.attributes.position, q = g.attributes.normal, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(q.getX(i), q.getY(i), q.getZ(i)); aUv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0, kind); if(i%600===599) yield "a join"} if (g !== raw) g.dispose(); raw.dispose(); yield "a join" }
  return yield* geometryOf(THREE, {position, normal, aUv})
}
// The f, drawn as a maker draws it: two eyes, and one line that swells in the middle and thins where it curls round to them. In lengths of the f; x points to the middle of the belly.
const LINE = [[.092, .352, .013], [.090, .425, .011], [.048, .476, .013], [.000, .452, .020], [-.022, .360, .028], [-.022, .190, .034], [0, 0, .037], [.022, -.190, .035], [.025, -.350, .029], [-.004, -.452, .021], [-.060, -.486, .014], [-.112, -.428, .012], [-.118, -.340, .014]]
export const F_BOX = [20, 48], F_FAR = 3
export function* fTexture(THREE) {
  yield "the f setup"
  const W = 144, D = 320, data = new Uint8Array(W * D), line = [], cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
  for (let i = 0; i < LINE.length - 1; i++) for (let k = 0; k < 7; k++) line.push([0, 1, 2].map(j => cat(LINE[Math.max(0, i - 1)][j], LINE[i][j], LINE[i + 1][j], LINE[Math.min(LINE.length - 1, i + 2)][j], k / 7) * F_LONG))
  line.push(LINE.at(-1).map(v => v * F_LONG))
  const eyes = [[.088, .340, .046], [-.114, -.326, .060]].map(e => e.map(v => v * F_LONG))
  for (let j = 0; j < D; j++) { if (j) yield "the f"; for (let i = 0; i < W; i++) { const x = ((i + .5) / W - .5) * F_BOX[0], y = ((j + .5) / D - .5) * F_BOX[1]; let best = 99
    for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], bx = b[0] - a[0], by = b[1] - a[1], h = Math.max(0, Math.min(1, ((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by))), d = Math.hypot(x - a[0] - bx * h, y - a[1] - by * h) - a[2] - (b[2] - a[2]) * h; if (d < best) best = d }
    for (const e of eyes) best = Math.min(best, Math.hypot(x - e[0], y - e[1]) - e[2])
    best = Math.min(best, Math.max((Math.abs(x) * .5 + Math.abs(y) * 1.6 - .95) / 1.68, Math.abs(x) - 1.95)) // the two small nicks that show where the bridge stands
    data[j * W + i] = Math.round(Math.max(0, Math.min(1, best / F_FAR * .5 + .5)) * 255); if(i%36===35)yield "the f" } }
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
// 14 ribs/neck,16 strings,17 beam,18 the inner hall,19 light on the cut walls,20 the open lid seam,21 what is not cello.
export const SHELL_X=-4.2, SHELL_TOP=28.8, SHELL_LONG=34
const SHELL_W=1.12
const merge=function* (THREE,geos){const position=[],normal=[],aUv=[],index=[] // corners that faces share stay shared
  for(const g of geos){const o=position.length/3,p=g.attributes.position,q=g.attributes.normal,t=g.attributes.aUv;for(let i=0;i<p.count;i++){position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(q.getX(i),q.getY(i),q.getZ(i));aUv.push(t.getX(i),t.getY(i),t.getZ(i));if(i%1500===1499)yield "the shell"}
    const ix=g.index?.array,n=ix?ix.length:p.count;for(let i=0;i<n;i++){index.push(o+(ix?ix[i]:i));if(i%6000===5999)yield "the shell"}
    g.dispose();yield "the shell"}return yield* geometryOf(THREE,{position,normal,aUv,index})}
const swell=s=>1.25*Math.exp(-Math.pow((SHELL_TOP-s*SHELL_LONG-10.3)/4.9,2))*Math.sin(Math.PI*s)**2
function shellOutline(THREE){const half=halfOutline(18), side=s=>s[0]*SHELL_LONG*SHELL_W+swell(s[1]);return [...half.map(p=>new THREE.Vector2(SHELL_X+side(p),SHELL_TOP-p[1]*SHELL_LONG)),...half.slice(1,-1).reverse().map(p=>new THREE.Vector2(SHELL_X-side(p),SHELL_TOP-p[1]*SHELL_LONG))]}
// The sea's f is as wide as she needs it, but it is an f: two round eyes, a line that swells between them, and the two nicks where the bridge stands. One closed outline round its middle; x from the strings outward.
const F_RING=[[1.54,1.26],[1.24,1.39],[.99,1.57],[.7,1.86],[.49,2.16],[.35,2.46],[.26,2.76],[.1,3.81],[.04,4.51],[-.15,5.01],[-.42,5.46],[-1.38,6.56],[-1.98,7.36],[-2.15,7.66],[-2.32,8.06],[-2.43,8.41],[-2.51,8.83],[-2.92,9.01],[-2.54,9.16],[-2.53,9.71],[-2.44,10.46],[-1.95,12.96],[-1.65,15.31],[-1.7,15.46],[-1.86,15.66],[-1.91,15.7],[-2.06,15.68],[-2.29,15.56],[-2.46,15.41],[-2.64,15.16],[-2.77,14.91],[-2.82,14.66],[-2.8,14.31],[-2.49,14.21],[-2.26,14.03],[-2.12,13.81],[-2.06,13.51],[-2.1,13.26],[-2.23,13.01],[-2.46,12.81],[-2.71,12.71],[-3.01,12.71],[-3.26,12.81],[-3.49,13.01],[-3.62,13.26],[-3.66,13.46],[-3.64,13.66],[-3.6,13.81],[-3.47,14.06],[-3.53,14.61],[-3.49,15.01],[-3.36,15.41],[-3.11,15.87],[-2.84,16.21],[-2.51,16.47],[-2.11,16.67],[-1.81,16.72],[-1.51,16.68],[-1.16,16.52],[-.89,16.31],[-.71,16.11],[-.54,15.86],[-.43,15.61],[-.37,15.31],[-.35,14.46],[-.27,13.96],[-.14,13.46],[.09,12.96],[.43,12.46],[.74,12.11],[1.34,11.5],[1.94,10.71],[2.14,10.36],[2.32,9.96],[2.43,9.61],[2.52,9.16],[2.92,9.01],[2.54,8.86],[2.52,8.21],[2.38,7.21],[1.82,4.61],[1.59,3.81],[1.6,3.11],[1.64,2.85],[1.7,2.66],[1.84,2.41],[1.99,2.26],[2.19,2.29],[2.44,2.41],[2.59,2.53],[2.75,2.76],[2.88,3.06],[2.91,3.41],[2.59,3.54],[2.36,3.71],[2.19,3.94],[2.09,4.21],[2.08,4.51],[2.14,4.75],[2.24,4.96],[2.44,5.16],[2.64,5.29],[2.89,5.37],[3.14,5.38],[3.39,5.32],[3.64,5.19],[3.82,5.01],[3.94,4.81],[4.02,4.56],[4.02,4.26],[3.95,4.01],[3.83,3.81],[3.63,3.61],[3.61,3.56],[3.63,3.06],[3.54,2.66],[3.38,2.26],[3.19,1.96],[2.84,1.6],[2.39,1.33],[2.19,1.26],[1.94,1.21],[1.74,1.21]]
function fContour(THREE,sign){return F_RING.map(([x,y])=>new THREE.Vector2(sign>0?x:2*SHELL_X-x,y))}
const edgeOf=(q,ring)=>{let best=1e9;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy+1e-12)));best=Math.min(best,(q.x-a.x-dx*t)**2+(q.y-a.y-dy*t)**2)}return Math.sqrt(best)}
const WALL=.55 // how thick the cut wood is
const zOf=(edge,front)=>front?16+1.7*arch(edge/SHELL_LONG):13.4-1.1*arch(edge/SHELL_LONG)
function* shellPlate(THREE,ring,holes,front){const position=[],aUv=[],index=[],points=[...ring,...holes.flat()],tri=THREE.ShapeUtils.triangulateShape(ring,holes),cache=new Map()
  // Four divisions on every triangulated edge preserve the exact hole contour and the arch smoothly, without T-junctions.
  yield "plate facets";let faces=tri;for(let pass=0;pass<2;pass++){cache.clear();const next=[],mid=(a,b)=>{const key=Math.min(a,b)+":"+Math.max(a,b);if(!cache.has(key)){cache.set(key,points.length);points.push(points[a].clone().add(points[b]).multiplyScalar(.5))}return cache.get(key)}
    for(let i=0;i<faces.length;i++){const [a,b,c]=faces[i],d=mid(a,b),e=mid(b,c),f=mid(c,a);next.push([a,d,f],[d,b,e],[f,e,c],[d,e,f]);if(i%100===99)yield "plate facets"}faces=next;yield "plate facets"}
  for(let i=0;i<points.length;i++){const p=points[i],edge=edgeOf(p,ring);position.push(p.x,p.y,zOf(edge,front));aUv.push(edge,p.y,front?10:11);if(i%80===79)yield "curved varnish"}
  for(const f of faces)index.push(...(front?f:[f[0],f[2],f[1]]));return yield* geometryOf(THREE,{position,aUv,index})}
function* walls(THREE,ring,holes){const position=[],aUv=[],index=[]
  for(const hole of holes){const points=[];for(let i=0;i<hole.length;i++)for(let j=0;j<4;j++)points.push(hole[i].clone().lerp(hole[(i+1)%hole.length],j/4));const base=position.length/3
    for(let i=0;i<=points.length;i++){const p=points[i%points.length],z=zOf(edgeOf(p,ring),true);position.push(p.x,p.y,z,p.x,p.y,z-WALL);aUv.push(i/points.length,0,19,i/points.length,1,19);if(i%80===79)yield "cut wood"}
    for(let i=0;i<points.length;i++){const a=base+i*2,b=a+2;index.push(a,b,a+1,a+1,b,b+1)}}return yield* geometryOf(THREE,{position,aUv,index})}
export function* outer(THREE){
  const at=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z)
  const ring=shellOutline(THREE),holes=[fContour(THREE,1),fContour(THREE,-1)],n=ring.length
  const skin=function*(layers,kind){const position=[],aUv=[],index=[];for(const [wide,z] of layers){for(let i=0;i<=n;i++){const p=ring[i%n],x=SHELL_X+(p.x-SHELL_X)*wide;position.push(x,p.y,z);aUv.push(i/n,p.y,kind);if(i%90===89)yield "shell rib"}}
    for(let l=0;l<layers.length-1;l++)for(let i=0;i<n;i++){const a=l*(n+1)+i,b=a+n+1;index.push(a,b,a+1,a+1,b,b+1)}return yield* geometryOf(THREE,{position,aUv,index})}
  // Pale carved bridge, two feet and the heart cut through it. The two narrow ends of the bridge keep clear of both f-holes.
  const b=new THREE.Shape();b.moveTo(-1.32,-1.02);b.lineTo(-.81,-1.02);b.bezierCurveTo(-.72,-.45,-.28,-.53,0,-.28);b.bezierCurveTo(.28,-.53,.72,-.45,.81,-1.02);b.lineTo(1.32,-1.02);b.lineTo(1.14,-.46);b.bezierCurveTo(.83,-.20,1.06,.38,1.28,.72);b.bezierCurveTo(.66,1.10,-.66,1.1,-1.28,.72);b.bezierCurveTo(-1.06,.38,-.83,-.20,-1.14,-.46);b.closePath()
  const heart=new THREE.Path();heart.moveTo(0,.04);heart.bezierCurveTo(-.14,.22,-.51,.40,-.34,.56);heart.bezierCurveTo(-.20,.71,-.06,.60,0,.45);heart.bezierCurveTo(.06,.60,.20,.71,.34,.56);heart.bezierCurveTo(.51,.40,.14,.22,0,.04);heart.closePath();b.holes.push(heart)
  yield "the bridge outline";const bridge=new THREE.ExtrudeGeometry(b,{depth:.27,bevelEnabled:true,bevelThickness:.065,bevelSize:.065,bevelSegments:1,curveSegments:4})
  yield "the bridge";const ebony=new THREE.Shape();ebony.moveTo(0,-3.0);ebony.bezierCurveTo(-.42,-2.85,-.66,-.7,-1.1,1.4);ebony.bezierCurveTo(-1.25,2.7,-.64,3.0,0,3.1);ebony.bezierCurveTo(.64,3.0,1.25,2.7,1.10,1.4);ebony.bezierCurveTo(.66,-.7,.42,-2.85,0,-3.0)
  const tail=new THREE.ExtrudeGeometry(ebony,{depth:.32,bevelEnabled:true,bevelSize:.11,bevelThickness:.09,bevelSegments:2,curveSegments:6})
  yield "the tailpiece";const board=new THREE.Shape();board.moveTo(-1.37,-7.6);board.lineTo(1.37,-7.6);board.lineTo(.72,7.6);board.lineTo(-.72,7.6);board.closePath()
  const finger=new THREE.ExtrudeGeometry(board,{depth:.35,bevelEnabled:true,bevelSize:.15,bevelThickness:.11,bevelSegments:2})
  yield "the fingerboard";const fittings=[[bridge,at(SHELL_X,9,17.9,.14),12],[tail,at(SHELL_X,-.8,17.7,-.08),13]]
  for(let i=0;i<4;i++){const x=SHELL_X+(-1.5+i)*.46,curve=new THREE.CatmullRomCurve3([[x,2.2,17.7],[x,9.5,18.60],[x,22,18.23],[SHELL_X+(-1.5+i)*.31,35.6,17.95],[SHELL_X+(-1.5+i)*.22,38,16.8]].map(p=>new THREE.Vector3(...p)));fittings.push([new THREE.TubeGeometry(curve,28,.055-i*.008,6,false),null,16]);yield "a string"}
  const belly=yield* merge(THREE,[yield* shellPlate(THREE,ring,holes,true),yield* walls(THREE,ring,holes),yield* join(THREE,fittings)])
  class Snail extends THREE.Curve{getPoint(t,o=new THREE.Vector3()){const a=t*Math.PI*4.0-1.05,r=1.58*(1-t*.87);return o.set(SHELL_X+Math.cos(a)*r,40.0+Math.sin(a)*r,15.85+.25*t)}}
  const scroll=new THREE.TubeGeometry(new Snail(),36,.28,5,false); yield "the scroll"
  const restParts=[[new THREE.CylinderGeometry(.86,1.43,10.5,12,4),at(SHELL_X,32.0,15.7,.12),14],[finger,at(SHELL_X,31.4,17.9,.055),13],[new THREE.BoxGeometry(2.5,4.4,1.6),at(SHELL_X,37.1,15.3,.16),14],[scroll,null,14],...[-1,1].flatMap(s=>[0,1].map(i=>[new THREE.CylinderGeometry(.20,.28,3.2,8),at(SHELL_X+s*.58,36.8+i*1.25,15.45,0,0,Math.PI/2),13])),
    [new THREE.CylinderGeometry(.14,.09,3.4,7),at(SHELL_X,-6.6,14.9),13], [new THREE.ShapeGeometry(new THREE.Shape(ring.filter(p=>p.y<1.9).map(p=>new THREE.Vector2(SHELL_X+(p.x-SHELL_X)*.97,p.y)))),at(0,0,14.2),13]] // dark wood before what lies under the floor of the great room
  yield "shell fittings";const rest=yield* merge(THREE,[yield* skin([[1,16],[1.01,14.7],[1,13.4],[.94,13.8],[.94,15.8]],14),yield* skin([[.97,15.95],[.97,16.10]],20),yield* join(THREE,restParts)])
  const beam=yield* join(THREE,[[new THREE.CylinderGeometry(1.45,.65,8.1,16,1,true),at(0,9,21.35,Math.PI/2),17]])
  // What closes the two holes at the back of the cut wood is a window: the hall behind it is reckoned for each dot, as deep as it is (hall in night-cello-shaders.js)
  const position=[],normal=[],aUv=[],index=[];for(const hole of holes){const o=position.length/3;for(const q of hole){position.push(q.x,q.y,zOf(edgeOf(q,ring),true)-WALL+.06);normal.push(0,0,1);aUv.push(0,0,18)}for(const t of THREE.ShapeUtils.triangulateShape(hole,[]))index.push(o+t[0],o+t[1],o+t[2]);yield "a window"}
  const windows=yield* geometryOf(THREE,{position,normal,aUv,index})
  // All that is not cello: a wide sheet round its outline, clear. With it the great room is seen through the hole alone, and beside the cello stands the sea
  const around=[],kinds=[],round=[];for(let i=0;i<=n;i++){const p=ring[i%n];for(const k of [1,90]){around.push(SHELL_X+(p.x-SHELL_X)*k,12+(p.y-12)*k,14);kinds.push(0,0,21)}if(i<n){const a=i*2;round.push(a,a+1,a+2,a+2,a+1,a+3)}}
  const rim=yield* geometryOf(THREE,{position:around,aUv:kinds,index:round})
  return [belly,rest,beam,windows,rim]
}
