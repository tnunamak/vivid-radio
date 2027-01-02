// Somebody in a long apron sweeps the worn floor of a dark nave, and pale petals of colour lie on the stone. Then the sun rises: they are the light of a rose window
// as large as the sky, and the window is no wall: its petals of thick glass come loose and open towards us.
// As a place in the sea it stands as a nave seen from outside: a stone front with a glowing rose window over its door, lancets along its sides and a slate roof, drawn in the pillars' program.
// She comes in by the door under the lit window, the eye goes up the nave and looks at the lit window as it always has, and while it stays the eye backs out of the door to the whole front.
import {BEAD, BUD, DISC, DROP, TEAR, panes, rim, shape, slabs, uneven, wheel} from "./night-rose-glass.js"
import * as G from "./night-rose-shaders.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import {createLookBack} from "./night-leave.js"
export const about = {name: "rose", says: "somebody sweeps a dark stone floor on which pale petals of colour lie: they are the light of a rose window as large as the sky, and it opens, a flower of glass"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const R = 17, MID = [0, 26, 0], FALL = [.14, -1, 1.4] /* to the right: in the first seconds the jellyfish trails her arms to the left */, HEARTS = [MID[1] * FALL[0], MID[1] * FALL[2]] /* where the light of the heart falls */, SIXTH = Math.PI / 6

export function* create({THREE, renderer, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / Math.max(1, height), .5, 400), owned = []
  const u = Object.fromEntries(Object.entries({uPanes: null, uWheel: null, uSlabs: null, uHaze: 0, uLean: new THREE.Vector2(), uUneven: null, uTime: 0, uLit: 0, uMoon: 1, uEye: V3(), uSun: V3(0, 20, -60), uOpens: new THREE.Vector4(), uTurn: 0, uR: R, uMid: V3(...MID), uFall: V3(...FALL), uWho: V3(), uPatch: 1, uRun: 0, uWide: .22, uBeam: 0, uTall: height, uDust: 0, uGlare: 0, uSweep: 0, uUp: 0, uStride: 0, uTint: V3(), uIn: 1, uOpen: 1, uBack:-1, uExt:0,uExtBeam:0,uBig:new THREE.Vector4(0,0,0,1)}).map(([k, value]) => [k, {value}]))
  // She swims low over the stone beside the sweeper, and after the great moment in the light of the heart, where her shadow lies in the gold
  const her = createHer(THREE, {by: V3(2, 1.1, 46)}); Object.assign(u, her.u)
  const keep = x => { owned.push(x); kept.push(x); return x }
  const add = (geometry, vertexShader, fragmentShader, order, blend = null) => {
    const material = keep(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: !!blend, depthTest: false, depthWrite: false, extensions: {derivatives: true}, ...(blend ? {blending: THREE.CustomBlending, blendSrc: blend === "stone" ? THREE.DstColorFactor : THREE.OneFactor, blendDst: blend === "stone" ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor} : {})}))
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh }
  const quad = keep(new THREE.PlaneGeometry(2, 2)), many = (form, rows, names) => { const g = keep(new THREE.InstancedBufferGeometry()); g.index = form.index; g.setAttribute("position", form.attributes.position); names.forEach((name, j) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(j * 4, j * 4 + 4))), 4))); g.instanceCount = rows.length; return g }
  // each drawing goes to the card in a picture of its own
  const hand = function* (name, drawing) { u[name].value = keep(yield* drawing); yield false; renderer.initTexture?.(u[name].value); yield false }
  yield* hand("uUneven", uneven(THREE, random)); yield* hand("uWheel", wheel(THREE)); yield* hand("uSlabs", slabs(THREE, random)); yield* hand("uPanes", panes(THREE))

  // turn, kind, chance, size; foot, tilt, depth, outwards. From the back to the front
  const chance = i => (i + .1 + .8 * random()) / 16, rows = {small: [], disc: [], tear: [], drop: [], heart: [[0, 0, chance(1), 1, 0, 0, .05, 0]]}
  for (let i = 0; i < 12; i++) { rows.disc.push([(i + .5) * SIXTH, 3, chance(i), 1, DISC.r - DISC.big, .45, .42 + .05 * random(), .05]); rows.small.push([i * SIXTH, 3, chance(i), BEAD.big / DISC.big, BEAD.r, 0, 0, 0], [(i + .5) * SIXTH, 3, chance(i), BUD.big / DISC.big, BUD.r, 0, 0, 0]) } // the small ones stay in the stone
  for (const odd of [0, 1]) for (let i = odd; i < 12; i += 2) rows.tear.push([i * SIXTH, 2, chance(i), 1 + .06 * odd, TEAR.foot, .55 - .1 * odd, .28 + .11 * odd + .02 * random(), .03])
  for (const odd of [0, 1]) for (let i = odd; i < 12; i += 2) rows.drop.push([i * SIXTH, 1, chance(i), 1 + .06 * odd, DROP.foot, .9, .17 + .05 * odd, .0])
  const all = [[3, rows.small, 2.9], [3, rows.disc], [2, rows.tear], [1, rows.drop], [0, rows.heart]]
  const pane = kind => { const at = [], ix = [], n = 40, edge = rim(kind, n); edge.forEach(([x, y]) => at.push(x, y, 2, x, y, 3)); for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; ix.push(p, q, p + 1, q, q + 1, p + 1) } const o = at.length / 3; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 2; x++) at.push(x - 1, y / 4 - 1, 0); for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { const p = o + y * 3 + x; ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3) } const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }
  const floor=add(quad,G.FLOOR_VERT,G.FLOOR_FRAG,0), patches=add(many(quad,all.flatMap(k=>k[1]),["a","b"]),G.PATCH_VERT,G.PATCH_FRAG,1,"stone"),wall=add(quad,G.WALL_VERT,G.WALL_FRAG,2); const tube = keep(new THREE.CylinderGeometry(1, 1, 1, 24, 6, true)); tube.translate(0, .5, 0)
  const pillars = add(many(tube, [...Array.from({length: 10}, (_, i) => [i % 2 ? 25 : -25, 5 + 11 * (i >> 1), 0, 0]), [-24, 74, 46, 0], [24, 74, 46, 0], ...[5, 16, 27, 38, 49, 60, 71].flatMap(z => [[-28, z, 34, 0], [28, z, 34, 0]])], ["a"]), G.PILLAR_VERT, G.PILLAR_FRAG, 2.5); yield "rooms"
  // A small physical chapel, not the far wall of the nave. The rose is an actual circular opening; all the masonry surrounds it or recedes behind it.
  const shellAt=[], rootsAt=[], discAt=[], naveAt=[], statuesAt=[], panel=(a,b,c,d,out=shellAt)=>out.push(...a,...b,...c,...a,...c,...d), tri=(a,b,c,out=shellAt)=>out.push(...a,...b,...c)
  const box=(x0,y0,z0,x1,y1,z1,out=shellAt)=>{panel([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],out);panel([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],out);panel([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],out);panel([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],out);panel([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],out);panel([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],out)}
  const archTop=(x,w,h,sp)=>sp+(h-sp)*Math.sqrt(Math.max(0,1-Math.abs(x)/w)), arch=(z,w,h,sp,t)=>{for(const s of [-1,1]){box(s>0?w:-w-.55,0,z-t,s>0?w+.55:-w,sp+.30,z+.06);for(let j=0;j<12;j++){const x=s*w*j/12,X=s*w*(j+1)/12,y=archTop(x,w,h,sp),Y=archTop(X,w,h,sp);panel([x,y,z],[X,Y,z],[X,Y+.54,z],[x,y+.54,z]);panel([x,y,z-t],[X,Y,z-t],[X,Y,z],[x,y,z]);panel([x,y+.54,z-t],[x,y+.54,z],[X,Y+.54,z],[X,Y+.54,z-t])}}}
  // The lower gable-front ends at the pointed opening: no shader-cut black rectangle. The three arches step back under the massive rose.
  const face=75.8, rear=74.7
  for(const z of [face,rear]){panel([-11.3,0,z],[-3.45,0,z],[-3.45,13.5,z],[-11.3,13.5,z]);panel([3.45,0,z],[11.3,0,z],[11.3,13.5,z],[3.45,13.5,z]);for(let j=0;j<24;j++){const x=-3.45+6.9*j/24,X=-3.45+6.9*(j+1)/24;panel([x,archTop(x,3.45,10.5,6.5),z],[X,archTop(X,3.45,10.5,6.5),z],[X,13.5,z],[x,13.5,z])}}
  // Three projecting orders, each with a deep soffit. Close the tunnel right back to the nave.
  arch(77.75,4.55,12.1,6.9,1.96);arch(77.08,4,11.3,6.7,1.3);arch(76.42,3.45,10.5,6.5,6.99)
  yield "portal"
  for(const s of [-1,1]){box(s>0?3.45:-4.2,0,69.4,s>0?4.2:-3.45,11.2,75.7);box(s*2.72-.19,1.65,73.5,s*2.72+.19,2.22,73.92);box(s*2.72-.15,2.22,73.62,s*2.72+.15,2.70,73.82)}
  // The stair and the piers share a single footing which overlaps the rock.
  box(-14.95,-1.42,57,14.95,.01,77.2)
  box(-6.55,-2.25,66,6.55,-1.25,79.95)
  for(let i=0;i<5;i++){
    const z=78.1+i*.59,y=.08-i*.29,w=4.85+i*.32
    box(-w,-1.60,75.5,w,y,z)
    box(-w-.04,y-.11,z-.06,w+.04,y+.01,z+.08)
    yield "tread"
  }
  panel([-3.44,.081,75.6],[3.44,.081,75.6],[3.44,.081,69.3],[-3.44,.081,69.3])
  const shaft=(x,z,r,h,y=0,out=naveAt)=>{for(let j=0;j<10;j++){const a=j*Math.PI/5,b=(j+1)*Math.PI/5,pt=(t,R,Y)=>[x+R*Math.cos(t),Y,z+R*Math.sin(t)];panel(pt(a,r,y),pt(b,r,y),pt(b,r*.86,y+h),pt(a,r*.86,y+h),out)}}
  // Bundled columns, tall tracery and a string course cast a relief across the facade.
  for(const side of [-1,1]){
    for(const x of [5.52,10.54,11.5,14.5]){
      const y=x<11?13.2:27,z=x<11?76.15:77.5,cx=x*side
      box(cx-.51,0,z-.58,cx+.51,1.25,z+.67)
      shaft(cx,z,.52,y-1.52,1.25,shellAt)
      box(cx-.58,y-.44,z-.60,cx+.58,y,z+.63)
    }
    for(let i=0;i<3;i++){
      const x=side*(6.42+i*1.47)
      shaft(x,76.04,.19,7.22,1.28,shellAt)
      for(const dir of [-1,1])for(let j=0;j<8;j++){
        const edge=(k,d)=>[x+dir*(.74+d)*Math.cos(k*Math.PI/16),8.5+(2.48+d)*Math.sin(k*Math.PI/16),76.25+d]
        panel(edge(j,0),edge(j+1,0),edge(j+1,.16),edge(j,.16))
      }
    }
    const x=side*8.1
    box(x-2.54,.55,75.7,x+2.54,1.3,76.7)
    yield "tracery"
  }
  for(const [y,w,z] of [[12.86,.38,76.66],[13.28,.26,77.2],[13.66,.22,76.6],[35.48,.4,76.38]])box(-11.4,y,75.55,11.4,y+w,z)
  yield "cornice"
  panel([-13,.02,74.6],[13,.02,74.6],[13,.02,44.2],[-13,.02,44.2],naveAt)
  for(let i=0;i<5;i++){const z=69-i*5.2;for(const a of [-1,1]){const x=a*5.25;box(x-.59,0,z-.59,x+.59,.32,z+.59,naveAt);shaft(x,z,.40,8.3,.32);box(x-.58,8.4,z-.58,x+.58,8.95,z+.58,naveAt)
    // Pointed rib, curved in eight narrow segments under the actual roof.
    for(let j=0;j<8;j++){const X=a*5.25*j/8,Q=a*5.25*(j+1)/8,Y=8.8+6.6*Math.sqrt(Math.max(0,1-Math.abs(X)/5.25)),H=8.8+6.6*Math.sqrt(Math.max(0,1-Math.abs(Q)/5.25));panel([X,Y,z-.18],[Q,H,z-.18],[Q,H+.23,z-.18],[X,Y+.23,z-.18],naveAt);panel([X,Y,z-.18],[Q,H,z-.18],[Q,H,z+.18],[X,Y,z+.18],naveAt)}
  }yield "nave bay"}
  for(const a of [-1,1]){panel([a*5.6,8.6,44.2],[a*5.6,8.6,74.4],[0,15.5,74.4],[0,15.5,44.2],naveAt);panel([a*12.9,.02,74.4],[a*12.9,.02,44.2],[a*12.9,17,44.2],[a*12.9,17,74.4],naveAt)}
  panel([-13,0,44.25],[13,0,44.25],[13,17,44.25],[-13,17,44.25],naveAt)
  // Small stone people stand in the jambs: shoes, coat, shoulders, neck and head.
  for(const a of [-1,1])for(let i=0;i<2;i++){const x=a*(4.21+i*.57),z=77.49+i*.54,y=.32;box(x-.37,0,z-.29,x+.37,y,z+.29,statuesAt);for(const q of [-1,1])shaft(x+q*.12,z,.095,.6,y,statuesAt);shaft(x,z,.29,.93,y+.42,statuesAt);shaft(x,z,.32,.28,y+1.22,statuesAt);shaft(x,z,.085,.15,y+1.50,statuesAt);shaft(x,z,.16,.30,y+1.59,statuesAt);yield "jamb figure"}
  for(const a of [-1,1])for(let i=0;i<8;i++){const x=a*(3.9-.12*i),z=77.8-i*.25,y=-.48+i*.08;const w=.24;panel([x,y,z],[x+a*w,y+.07,z+.06],[x+a*.08,y+.22,z+.10],[x-a*.12,y+.09,z+.03],rootsAt)}
  // Around the circular stone wheel: the annular reveals have actual depth and the rose itself is set within them.
  const midY=24.5,X=11.3,Y=11.0,rr=10.05,N=80
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2,b=(i+1)/N*Math.PI*2,pt=(r,t,z)=>[Math.cos(t)*r,midY+Math.sin(t)*r,z],edge=t=>Math.min(X/Math.max(1e-4,Math.abs(Math.cos(t))),Y/Math.max(1e-4,Math.abs(Math.sin(t))))
    for(const z of [face,rear])panel(pt(rr,a,z),pt(rr,b,z),pt(edge(b),b,z),pt(edge(a),a,z))
    panel(pt(rr,a,rear),pt(rr,b,rear),pt(rr,b,face),pt(rr,a,face));panel(pt(10.55,a,face+.34),pt(10.55,b,face+.34),pt(rr,b,face+.34),pt(rr,a,face+.34))
    // Bevel the deep stone reveal and step it down on both sides of the outer roll.
    const moulding=[[10.05,75.82],[10.05,76.57],[10.22,76.8],[10.44,76.8],[10.65,76.38],[10.82,76.58],[11.03,76.46],[11.03,75.79]]
    for(let j=1;j<moulding.length;j++){
      const [r,z]=moulding[j-1],[R,Z]=moulding[j]
      panel(pt(r,a,z),pt(r,b,z),pt(R,b,Z),pt(R,a,Z))
    }
    tri([0,midY,74.95],pt(rr,a,74.95),pt(rr,b,74.95),discAt);if(i%16===15)yield "rose reveal"}
  // Small chapel towers with real recessed lancets and carved roof shoulders, wings, a pointed gable and buttresses.
  for(const s of [-1,1]){const lo=s>0?11.0:-15.0,hi=s>0?15.0:-11.0,cx=s*13;box(lo,.3,70,hi,28,77.2);box(lo-.25,27.1,69.75,hi+.25,28.0,77.45);for(const x of [lo+.25,hi-.25])for(const z of [70.35,76.85]){box(x-.25,28,z-.25,x+.25,35.5,z+.25);tri([x-.42,35.5,z],[x+.42,35.5,z],[x,38.1,z]);tri([x,35.5,z-.42],[x,35.5,z+.42],[x,38.1,z])}for(const z of [70.35,76.85]){box(lo,34.65,z-.27,hi,35.4,z+.27)}for(const x of [lo+.25,hi-.25])box(x-.27,34.65,70.3,x+.27,35.4,76.9)
    for(const [h,out] of [[14,78.15],[24,77.75],[30,77.5]]){box(cx-1.05,0,76,cx+1.05,h,out);panel([cx-1.05,h,out],[cx+1.05,h,out],[cx+1.05,h+1.4,76],[cx-1.05,h+1.4,76])}
    panel([s*15,0,71],[s*15,0,44],[s*15,24.5,44],[s*15,24.5,71]);for(const z of [47,54,61,68]){box(s>0?14.75:-18,1,z-.84,s>0?18:-14.75,14.5,z+.84);box(s>0?14.8:-16.7,14.5,z-.59,s>0?16.7:-14.8,20.9,z+.59);panel([s*18,14.5,z-.84],[s*18,14.5,z+.84],[s*16.7,20.9,z+.59],[s*16.7,20.9,z-.59])}
    panel([s*15,24.5,44],[s*15,24.5,74.7],[0,35,74.7],[0,35,44]);yield "chapel side"}
  tri([-11.3,35.5,face],[11.3,35.5,face],[0,40,face]);tri([-11.3,35.5,rear],[11.3,35.5,rear],[0,40,rear]);panel([-11.3,35.5,face],[0,40,face],[0,40,rear],[-11.3,35.5,rear]);panel([11.3,35.5,rear],[0,40,rear],[0,40,face],[11.3,35.5,face])
  // The little cross is formed by paired leaves, carved clear of the gable.
  box(-.19,39.5,75.3,.19,43.4,75.8);box(-1.45,41.1,75.3,1.45,41.45,75.8)
  for(const a of [-1,1])for(let i=0;i<3;i++){const y=39.8+i*1.1;panel([0,y,76],[a*.67,y+.32,76.1],[a*.18,y+.73,76.08],[0,y+.42,76],rootsAt)}
  panel([-15,0,44],[15,0,44],[15,24.5,44],[-15,24.5,44]);tri([-15,24.5,44],[15,24.5,44],[0,35,44]);yield "roof"
  // Closed, weather-broken footing. Four uneven courses taper into darkness; no rectangular cut across the bottom.
  const ring=(j,i)=>{const a=i/28*Math.PI*2,k=j/4,r=mix(1,.08,k),w=1+.065*Math.sin(i*2.4+j*1.7)+.03*Math.sin(i*5.2);return [Math.cos(a)*15.7*r*w,mix(-.64,-9.5,k)+1.1*Math.sin(i*1.7+j)*Math.sin(Math.PI*(.18+.82*k)),60.6+Math.sin(a)*17.5*r*w]}
  for(let j=0;j<4;j++){for(let i=0;i<28;i++)panel(ring(j,i),ring(j,i+1),ring(j+1,i+1),ring(j+1,i));yield "broken stone"}for(let i=0;i<28;i++)tri(ring(4,i),ring(4,i+1),[0,-10,60.6])
  // Tapering ivy roots and a few paired leaves cling to the broken footing rather than ending at a straight line.
  for(let j=0;j<14;j++){const a=(j+.3)*Math.PI*2/14,pts=Array.from({length:11},(_,i)=>{const f=i/10;return [Math.cos(a)*15.4*(1-.38*f)+.35*Math.sin(i*.8+j),-.52-8.2*f+.45*Math.sin(i+j),60.6+Math.sin(a)*17.1*(1-.35*f)+.32*Math.sin(i*1.1+j)]});for(let i=0;i<10;i++){const A=pts[i],B=pts[i+1],w=.14*(1-i/10)+.022;panel([A[0]-w,A[1],A[2]],[A[0]+w,A[1],A[2]],[B[0]+w*.8,B[1],B[2]],[B[0]-w*.8,B[1],B[2]],rootsAt);if(i<8){const v=(i%2?1:-1)*(.36+.15*Math.sin(j+i));tri(A,[A[0]+v,A[1]-.18,A[2]+.17],[A[0]+v*.24,A[1]-.52,A[2]+.06],rootsAt)}}yield "ivy"}
  // The near triangles first: while the church comes in, each place of it is one stone and not all the walls behind it. Counted into slices, for a sort would stop the picture.
  const nearFirst=function*(at){const n=at.length/9,N=256,key=new Uint8Array(n),from=new Uint32Array(N+1),out=new Float32Array(at.length);let lo=Infinity,hi=-Infinity
    for(let i=2;i<at.length;i+=3){lo=Math.min(lo,at[i]);hi=Math.max(hi,at[i])}yield "near"
    for(let i=0;i<n;i++){const z=(at[i*9+2]+at[i*9+5]+at[i*9+8])/3;key[i]=(hi-z)/Math.max(1e-6,hi-lo)*(N-1);from[key[i]+1]++}for(let i=0;i<N;i++)from[i+1]+=from[i]
    yield "near";for(let i=0;i<n;i++){const o=from[key[i]]++*9;for(let j=0;j<9;j++)out[o+j]=at[i*9+j];if(i%4000===3999)yield "near"}return out}
  const solid=(at,k)=>{const g=keep(new THREE.BufferGeometry());g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));return many(g,[[0,0,0,k]],["a"])}
  const exteriorUniform={...u,uExt:{value:1},uEye:{value:V3()},uHerAt:{value:new THREE.Vector4()},uBig:{value:new THREE.Vector4(0,0,0,1)}}, exteriorMat=keep(new THREE.ShaderMaterial({vertexShader:G.PILLAR_VERT,fragmentShader:G.PILLAR_FRAG,uniforms:exteriorUniform,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthTest:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}))
  const outer=[];for(const [at,k] of [[statuesAt,5],[rootsAt,3],[shellAt,1],[discAt,2],[naveAt,4]]){outer.push(solid(yield* nearFirst(at),k));yield "stones"}outer.forEach((g,i)=>{const m=new THREE.Mesh(g,exteriorMat);m.renderOrder=2.6+i*.01;m.frustumCulled=false;scene.add(m);outer[i]=m});yield "front"
  const glass = []; for (const [kind, list, order = 3 + kind] of all) { const m = add(many(pane(kind), list, ["a", "b"]), G.PANE_VERT, G.PANE_FRAG, order, "over"); if (glass[0]) { m.material.dispose(); m.material = glass[0].material } glass.push(m); yield "panes" }
  const shafts = [...rows.tear.map((r, i) => [...r.slice(0, 3), 1, ...r.slice(4)]), [0, 0, rows.heart[0][2], 1.9, ...rows.heart[0].slice(4)]]
  const who=add(quad, G.WHO_VERT, G.WHO_FRAG, 8, "over"); const beams = add(many(quad, shafts, ["a", "b"]), G.BEAM_VERT, G.BEAM_FRAG, 7, "light")
  const sun = add(quad, G.SUN_VERT, G.SUN_FRAG, 3.5, "light"), bell = () => random() + random() - 1, motes = Array.from({length: 520}, (_, i) => [...shafts[i % shafts.length], random(), bell(), bell(), random()]), dust = add(many(quad, motes, ["a", "b", "c"]), G.DUST_VERT, G.DUST_FRAG, 9, "light"); yield "dust"
  // The actual rose panes are also the little window above the portal. Same glass, same opening poses, never a new flat colour image.
  const extAlpha={value:0},extLit={value:1.05},extU={...u,uIn:extAlpha,uLit:extLit,uR:{value:10},uMid:{value:V3(0,24.5,75.05)},uSun:{value:V3(0,24.8,75)},uLean:{value:new THREE.Vector2()},uFall:{value:V3(.82,-1,.46)},uBeam:{value:.18},uWide:{value:.23},uExtBeam:{value:1}}
  const extMat=(v,f,uniforms)=>keep(new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthTest:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,extensions:{derivatives:true}}))
  const extPane=extMat(G.PANE_VERT,G.PANE_FRAG,extU), extGlass=glass.map(m=>{const x=new THREE.Mesh(m.geometry,extPane);x.renderOrder=m.renderOrder;x.frustumCulled=false;scene.add(x);return x}), extWhoU={...u,uWho:{value:V3(.68,.08,67.4)},uTint:{value:V3(.75,.36,.31)},uIn:{value:0}}, extWho=new THREE.Mesh(quad,extMat(G.WHO_VERT,G.WHO_FRAG,extWhoU)),extBeam=new THREE.Mesh(beams.geometry,extMat(G.BEAM_VERT,G.BEAM_FRAG,extU));extWho.renderOrder=8;extBeam.renderOrder=7;extWho.frustumCulled=extBeam.frustumCulled=false;scene.add(extWho,extBeam)
  // The two little billboards have the same material flags and share a program; their existing branches stay as before.
  yield* sharing([sun.material,dust.material,beams.material,extBeam.material]);yield "shared air"
  for(const m of [floor,wall,pillars]){m.material.blending=THREE.CustomBlending;m.material.blendSrc=THREE.OneFactor;m.material.blendDst=THREE.OneMinusSrcAlphaFactor}

  // The light in which a place on the floor lies, as the patches have it
  const BLUE = [.02, .12, .62], RUBY = [.75, .03, .04], GOLD = [.9, .5, .16], tint = [0, 0, 0]
  const lightAt = (x, z) => { const y = z / FALL[2], px = (x - FALL[0] * y - MID[0]) / R, py = (y - MID[1]) / R, r = Math.hypot(px, py), g = Math.atan2(px, py) - u.uTurn.value, n = Math.round(g / SIXTH), f = g - n * SIXTH, X = Math.sin(f) * r, Y = Math.cos(f) * r; tint[0] = tint[1] = tint[2] = 0
    for (const [k, c] of [[0, GOLD], [1, RUBY], [2, BLUE]]) { const s = 1 - ease(-.02, .03, shape[k](X, Y)); for (let j = 0; j < 3; j++) tint[j] += c[j] * s } return tint }
  let since = -1, home = 0, was = 0, low = 0, level = 0, swell = 0, sweep = 0, walk = 0, turn = 0, run = 0, build = 0, pitch = 0, yaw = 0, fov = 46, placeMode = false, enteredAt = null, gone=-1,seenOwn=0, lastAge = 0
  const p = V3(), lens = () => { eye.fov = fov; eye.updateProjectionMatrix(); eye.updateMatrixWorld() }
  // Outside the same camera really moves, including after the sea takes over its lens. The full frame is held through gone 9 before the sea turns away.
  const GATE=[0,3.5,76.15],BOX=[-24,-11,42,24,44,94],BODY=[-18,-11,42,18,44,81],AWAY=65,mid=V3(0,16,65),before=V3(),pv=V3(),oldQ=new THREE.Quaternion(),aimQ=new THREE.Quaternion(),turnQ=new THREE.Quaternion(),qBack=new THREE.Quaternion(),corners=Array.from({length:8},(_,i)=>V3(BOX[i&1?3:0],BOX[i&2?4:1],BOX[i&4?5:2])),body=Array.from({length:8},(_,i)=>V3(BODY[i&1?3:0],BODY[i&2?4:1],BODY[i&4?5:2]))
  // The window of the hall and the window in the front are the same panes. The church, SIZE times as large and with its window where the hall's is, lies over the hall picture for picture.
  // So the window stays where it is, and by the clock the church grows round it: first the light in the air goes, then the stone comes in over the hall, then what is left of the hall goes.
  const SIZE=R/10,OUT=V3(0,24.5,75.05),SHIFT=V3(...MID).addScaledVector(OUT,-SIZE),far=V3(),from=V3(),GONE=3.1,hall=()=>gone>=0&&gone<GONE
  const show=(e,own,open,she)=>{const mine=own<1,leaving=mine&&gone>=0,both=leaving&&hall(),grown=leaving?ease(.3,2.3,gone):1;let cover=sat(open)*(mine&&gone<0?ease(GATE[2]+1,GATE[2]-3,e.position.z):1),ex=ease(1,0,own),back=-1,air=own*cover
    if(leaving){ex=ease(.45,1.95,gone);air=1-ease(.05,1.15,gone);cover=1-ease(1.95,2.75,gone);back=1-ease(1.95,2.95,gone)}
    u.uBack.value=back;u.uIn.value=air;u.uOpen.value=cover;u.uEye.value.copy(e.position);exteriorUniform.uExt.value=ex;extAlpha.value=leaving?1:ex;extLit.value=mix(u.uLit.value,2.45+.35*sat(u.uLit.value),grown)
    exteriorUniform.uEye.value.copy(leaving?far:e.position);if(both)exteriorUniform.uBig.value.set(SHIFT.x,SHIFT.y,SHIFT.z,SIZE);else exteriorUniform.uBig.value.set(0,0,0,1)
    extU.uR.value=both?R:10;if(both)extU.uMid.value.set(...MID);else extU.uMid.value.copy(OUT);if(both)extU.uSun.value.set(mix(u.uSun.value.x,0,grown),mix(u.uSun.value.y,MID[1]+.3*SIZE,grown),0);else extU.uSun.value.set(0,24.8,75);extU.uLean.value.copy(u.uLean.value).multiplyScalar(leaving?1-grown:0)
    extWhoU.uIn.value=leaving?ease(GONE,GONE+.8,gone):ex;for(const m of outer)m.visible=ex>.001;for(const m of extGlass)m.visible=extAlpha.value>.001;extWho.visible=extWhoU.uIn.value>.001;extBeam.visible=false
    for(const m of [patches,wall,pillars])m.visible=cover>.001;for(const m of glass)m.visible=!leaving&&cover>.001;for(const m of [who,beams,dust])m.visible=cover>.001&&air>.001;floor.visible=cover>.001||back>.001;sun.visible=cover>.001&&air>.001&&u.uLit.value>.003
    const c=u.uHerAt.value;if(she)c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));else c.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);u.uHerLight.value.w=1/(Math.max(.01,c.w)*her.reach)**2
    const o=exteriorUniform.uHerAt.value.copy(c);if(both)o.set((c.x-SHIFT.x)/SIZE,(c.y-SHIFT.y)/SIZE,(c.z-SHIFT.z)/SIZE,c.w)}
  const lookBack=createLookBack(THREE);
  const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.2,see(e,own,open,she){const mine=own<1;if(she!==undefined){placeMode=true;if(enteredAt===null&&mine&&own>0&&open>.99)enteredAt=lastAge}if(mine&&gone<0){if(since>=0&&own<seenOwn-1e-5&&seenOwn>.5){gone=0;from.copy(e.position).sub(SHIFT).divideScalar(SIZE)}seenOwn=own}
    if(mine&&gone>=0){const t=gone,fly=soft(0,5.6,t),hold=ease(0,3,t),frame=hold;lookBack.from(e,gone);before.copy(e.position);oldQ.copy(e.quaternion);// She leaves from beside the middle of the chapel: looked at from there it would turn the lens about. So it looks far up the nave first.
      mid.z=65-60*(1-ease(0,3,t));e.position.x-=e.position.x*hold;e.position.y+=5*fly;e.position.z+=AWAY*fly
      const aim=()=>{e.lookAt(mid);aimQ.copy(e.quaternion);e.quaternion.copy(oldQ).slerp(aimQ,frame);e.updateMatrixWorld()};aim();if(t>.75){const z=e.position.z,need=()=>{let edge=0;for(const c of body){pv.copy(c).project(e);edge=Math.max(edge,Math.abs(pv.x)/.72,Math.abs(pv.y)/.72)}for(const c of corners){pv.copy(c).project(e);edge=Math.max(edge,Math.abs(pv.x)/.96,Math.abs(pv.y)/.96)}return edge>1};if(need()){let lo=z,hi=z+150;for(let n=0;n<11;n++){e.position.z=(lo+hi)*.5;aim();if(need())lo=e.position.z;else hi=e.position.z}e.position.z=z+(hi-z)*frame*ease(.75,3.8,t);aim()}}
      // That is the way from far away. From the place in which the window has not moved she comes over to it slowly.
      {const on=e.position.z-from.z;e.position.z=from.z+(on+Math.sqrt(on*on+300))*.5;/* never nearer than it began */e.position.lerpVectors(from,e.position,soft(.3,6.2,t));aim()}far.copy(e.position);const both=hall();if(both){e.position.multiplyScalar(SIZE).add(SHIFT);e.updateMatrixWorld()}
      lookBack.to(e,before,oldQ);turnQ.copy(e.quaternion).invert().premultiply(oldQ);qBack.copy(turnQ).invert();for(let i=0;i<3;i++){site.box[i]=Infinity;site.box[i+3]=-Infinity}for(const c of corners){pv.copy(c);if(both)pv.multiplyScalar(SIZE).add(SHIFT);pv.sub(e.position).applyQuaternion(turnQ).add(before);site.box[0]=Math.min(site.box[0],pv.x);site.box[1]=Math.min(site.box[1],pv.y);site.box[2]=Math.min(site.box[2],pv.z);site.box[3]=Math.max(site.box[3],pv.x);site.box[4]=Math.max(site.box[4],pv.y);site.box[5]=Math.max(site.box[5],pv.z)}if(she)she.sub(before).applyQuaternion(qBack).add(e.position)
    }show(e,own,open,she)}}
  eye.position.set(GATE[0],GATE[1],GATE[2]-5);eye.rotation.set(0,0,0);lens();show(eye,1,1)
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) { lastAge = age
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if(since>=0)since+=dt;if(gone>=0)gone+=dt // the flower remains open; after is not a departure
      const on = since >= 0, stay = on ? 1 - soft(0, 1, home) : 0, aspect = width / Math.max(1, height), gather = on ? 1 - ease(0, 1, since) : soft(0, 1, m.gather)
      const k = on ? soft(-.1, 2.9, since) * stay : 0, tilt = on ? soft(.55, 3.0, since) * stay : 0, lit = on ? ease(.5, 2.5, since) * stay : 0, late = on ? ease(3, 16, since) * stay : 0
      build += ((on ? 0 : sat(m.build)) - build) * Math.min(1, dt * 1.5)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .5 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .6))
      turn += dt * (.004 + .03 * build * (1 - lit) + lit * (.022 + .03 * level + .05 * swell)); run += dt * (.10 + .25 * swell); u.uTurn.value = turn; u.uRun.value = run
      const calm = on ? 1 - ease(.8, 1, home) : gather; sweep += dt * 2.1 * (1 - calm); walk += dt * .17 * (1 - calm)
      const broad = ease(.7, 1.6, aspect), swing = on ? ease(5, 9.3, since) * (1 - ease(10.6, 16, since)) * stay : 0 // the look from the side
      const open = g => (on ? soft(3.7 + g * .75, 6.6 + g * .75, since) * (1 - ease(0, .7, home)) : 0) * (.86 + .22 * low + .20 * late + .05 * Math.sin(age * .8 + g)); u.uOpens.value.set(open(2.4), open(1.6), open(.7), open(0)); u.uHaze.value = sat(u.uOpens.value.z)
      u.uLean.value.set(mix(.44, .26, broad) * swing, .13 * swing)
      // sweeps among the petals; at the release three steps into the great beam, and looks up
      const go = on ? ease(.1, 2.3, since) * (1 - ease(.55, 1, home)) : 0, wx = mix(HEARTS[0] - 1.2 - 1.5 * Math.sin(walk), HEARTS[0] - .25, go), wz = mix(HEARTS[1] + 5.4 + .5 * Math.sin(walk * .7), HEARTS[1] + 2.5, go); u.uWho.value.set(wx, 0, wz); u.uSweep.value = Math.sin(sweep); u.uStride.value = Math.sin(sweep * .5) * (1 - calm) + Math.sin(go * 14) * 4 * go * (1 - go); u.uUp.value = on ? ease(.9, 2.6, since) * (1 - ease(.6, .95, home)) : 0
      const warm = .55 * build + .45 * gather, c = lightAt(wx, wz), lamp = mix(.5 + .7 * warm, 1.5, lit); u.uTint.value.set(c[0] * lamp + .75 * lit, c[1] * lamp + .52 * lit, c[2] * lamp + .36 * lit)
      u.uTime.value = age; u.uLit.value = lit * (1 + .08 * swell); u.uMoon.value = mix(1, .5, lit); u.uPatch.value = mix(5 + 5 * warm, 17, lit); u.uBeam.value = mix(.085 + .085 * warm, .36 + .10 * swell, lit); u.uDust.value = mix(.10 + .2 * warm, .8, lit); u.uSun.value.set(mix(-5, 0, lit), mix(4, 27, on ? soft(.4, 3.4, since) * stay : 0), 0)
      const a = mix(0, -.5, k) - mix(1.6, 21, broad) * swing + .8 * late * Math.sin(age * .13), camera = [HEARTS[0] + .55 * (wx - HEARTS[0]) - .9, HEARTS[1] + 5.4 + 14 - 1.2 * build]
      // As the petals come forward, widen the lens with their motion, including on long holds.
      const bloom = ease(0, 1, u.uOpens.value.w)
      const span = Math.max(1, .462 / aspect) * (1.036 + .365 * bloom)
      fov = mix(40, 360 / Math.PI * Math.atan(Math.tan(57.5 * Math.PI / 360) * span), k); p.set(mix(camera[0], a, k), mix(8.1 - .5 * build, 12 - 3.2 * swing, k) + 7 * 4 * k * (1 - k) * (home > 0 ? .3 : 1), mix(camera[1], 66 - 2 * late - 4 * broad * swing, k)); pitch = mix(-.525, -.035 + .03 * swing + .055 * bloom, tilt); yaw = mix(0, Math.atan2(a, p.z) * mix(1.25, 1.1, broad), k)
      // in by the door: the eye begins just behind the gate looking along the nave, and goes up it to where it always stood; while it stays, it backs out of the door to the whole front
      const drift = enteredAt !== null ? soft(0, 9, age - enteredAt) : placeMode ? 0 : 1, ek = Math.max(drift, k)
      p.set(mix(0,p.x,ek),mix(GATE[1],p.y,ek),mix(GATE[2]-5,p.z,ek)); pitch = mix(0, pitch, ek); yaw = mix(0, yaw, ek); fov = mix(40, fov, ek)
      eye.position.copy(p); eye.aspect = aspect; eye.rotation.order = "YXZ"; eye.rotation.set(pitch, yaw, 0); lens(); her.by.set(2, mix(1.1, 4, k), mix(46, 30, k)); her.reach = mix(3.2, 5, k); her.step(h, eye, dt)
      const quarter = mix(1, .25, k); u.uHerLight.value.x *= quarter; u.uHerLight.value.y *= quarter; u.uHerLight.value.z *= quarter; u.uIn.value = 1; u.uOpen.value = 1; u.uEye.value.copy(p); u.uTall.value = height; u.uGlare.value = (on ? ease(1.5, 3, since) * stay * lit : 0) * (.8 + .35 * swell + .2 * low); show(eye,1,1)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
