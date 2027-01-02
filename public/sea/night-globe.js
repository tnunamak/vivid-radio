// Globe: a small steep street in the snow at night, and somebody who sweeps it under the lamp. On the release the eye goes back, out through a wall of glass that nobody saw:
// the street is inside a ball, and the ball hangs in a huge bare tree among hundreds, each with a place of its own in it. They light up outwards, one after the other. At rest we go home into the same street.
// The places are built in night-globe-street.js, the tree in -tree.js, skies and glass in -glass.js. As a place in the sea it is scaled by G.SCALE: the ball is 40 m across, its gate
// in the glass at the front, and from outside only the ball stands there, its windows lit; the tree and the many are its sky, and close round her as she goes in.
import * as G from "./night-globe-glass.js"
import {FIGURE, LAMP, SCENE_FRAG, SCENE_VERT, SPECK_FRAG, SPECK_VERT, ground, scenery} from "./night-globe-street.js"
import {TREE_FRAG, TREE_VERT, bark, grow} from "./night-globe-tree.js"
import {createHer} from "./night-her.js"

export const about = {name: "globe", says: "a quiet street in the snow; then we go back through its glass sky, and it hangs in a dark tree among hundreds of small worlds"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, mix = (a, b, k) => a + (b - a) * k
const HALF = Math.tan(22.5 * Math.PI / 180), OUT = {x: 0, y: .30, z: 6.45, pitch: -.205}, IN = {x: .17, y: .035, z: .74, pitch: -.15, yaw: .145}, CLOSE = {x: .13, y: .005, z: .52, pitch: -.125, yaw: .12}
// where each near ball hangs in the great picture: x, y, how far, how large; its own colour; when it goes on
const NEAR = [null, [-.47, -.60, 10.5, .66], [.385, -.11, 11, .84], [-.41, -.135, 9.0, .78], [-.375, .87, 10.4, .74], [.36, .885, 12.5, .80], [.455, -.64, 9.2, .78]], TURN = [0, .2, -.1, .25, -.2, .1, 0]
const HUE = [[.34, .26, .52], [.55, .62, .26], [.16, .42, .48], [.85, .40, .16], [1.0, .30, .07], [.85, .42, .52], [.20, .62, .66]], ON = [0, .45, .75, 1.05, .6, .95, 1.3]
const LIGHT = [ // from where the far light comes, its colour, the sky's light, the air, the lamp and its light
  [[-.5, .7, .3], [.040, .054, .125], [.050, .054, .135], [.16, .085, .155], LAMP, [3.0, 1.35, .40]], [[.42, .45, -.5], [1.6, .85, .32], [.17, .20, .24], [.55, .33, .18], [0, 0, 0], [0, 0, 0]], [[-.5, .6, .5], [.08, .16, .19], [.07, .14, .17], [.06, .15, .17], [.02, .66, .10], [1.6, .8, .3]],
  [[-.85, .28, .10], [.85, .58, .40], [.10, .075, .15], [.34, .14, .09], [.10, -.05, .15], [1.7, .7, .2]], [[.5, .5, .3], [1.1, .62, .28], [.34, .15, .09], [.70, .24, .06], [0, 0, 0], [0, 0, 0]], [[-.4, .6, .4], [.85, .55, .52], [.30, .19, .29], [.62, .32, .38], [-.2, .0, .3], [.5, .2, .1]], [[-.3, .8, .2], [.10, .62, .42], [.05, .085, .20], [.03, .12, .15], [.03, -.10, .30], [1.5, .6, .2]]]

export function* create({THREE, random, width, height}) {
  const S = G.SCALE, V3 = a => new THREE.Vector3(...a), v = value => ({value}), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(45, width / Math.max(1, height), .03 * S, 420 * S), made = [], by_ = new THREE.Vector3(), her = createHer(THREE, {by: by_, reach: 4.5})
  const c = Math.cos(OUT.pitch), s = Math.sin(OUT.pitch), place = (x, y, far) => [OUT.x + x * HALF * far, OUT.y + far * (s + y * HALF * c), OUT.z + far * (-c + y * HALF * s)]
  const near = NEAR.map(n => n ? [...place(n[0], n[1], n[2]), n[3], n[0], n[1], n[3] / (n[2] * HALF)] : [0, 0, 0, 1, 0, .36, .38])
  const u = {uT: v(0), uOwn: v(1), uOpen: v(1), uShe: v(new THREE.Vector3(0, .035, 1)), uRipple: v(new THREE.Vector2(0, 0)), uBall: v(near.map(n => new THREE.Vector4(n[0] * S, n[1] * S, n[2] * S, n[3] * S))), uStamp: v(0), uTurn: v(near.map(() => new THREE.Vector2(1, 0))), uLit: v(new Float32Array(G.NEAR)), uHue: v(HUE.map(V3)), uSky: v(G.skyHue(0).map(V3)), uSlide: v(0), uRing: v(0), uWave: v(0), uWake: v(0), uFall: v(0), uAway: v(0), uSpark: v(new Float32Array(G.NEAR)), uSwirl: v(0), uPuff: v(0), uGrow: v(1), uPulse: v(9), uH: v(height / 2), uPx: v(2 / height),
    uFoot: v(V3(FIGURE)), uBase: v(V3(FIGURE)), uFig: v(new THREE.Vector3()), uSunD: v(LIGHT.map(l => V3(l[0]).normalize())), uSunC: v(LIGHT.map(l => V3(l[1]))), uAmb: v(LIGHT.map(l => V3(l[2]))), uAir: v(LIGHT.map(l => V3(l[3]))), uPt: v(LIGHT.map(l => V3(l[4]))), uPtC: v(LIGHT.map(l => V3(l[5]))), uFog: v(V3([.050, .085, .130])), uCore: v(V3(place(.05, .30, 1)).sub(V3([OUT.x, OUT.y, OUT.z])).normalize())}; Object.assign(u, her.u)
  const add = (kind, geometry, vertexShader, fragmentShader, order, extra = {}) => { const m = new THREE[kind](geometry, new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...extra})); m.frustumCulled = false; m.renderOrder = order; scene.add(m); made.push(m); return m }
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const plain = parts => { const g = new THREE.BufferGeometry(); for (const [n, [a, k]] of Object.entries(parts)) g.setAttribute(n, new THREE.BufferAttribute(a, k)); return g }
  const cards = (n, parts, oct) => { const g = new THREE.InstancedBufferGeometry() // a ball's card eight-sided, not square: the corners of the square were shaded and thrown away
    if (oct) { const rim = Array.from({length: 8}, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4, r = 1 / Math.cos(Math.PI / 8); return [Math.cos(a) * r, Math.sin(a) * r, 0] }); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, ...rim.flat()]), 3)); g.setIndex(Array.from({length: 8}, (_, i) => [0, 1 + i, 1 + (i + 1) % 8]).flat()) }
    else { g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]) }
    for (const [name, [a, k]] of Object.entries(parts)) g.setAttribute(name, new THREE.InstancedBufferAttribute(a, k)); g.instanceCount = n; return g }

  // The guest warms a mesh at a time. Keep each upload below 1200 KiB, including its
  // local index, without changing a corner's floats or the order of triangles.
  const chunks = function* (g) {
    const attrs=Object.entries(g.attributes), index=g.index.array, P=g.attributes.position, limit=1140*1024, stride=attrs.reduce((n,[,a])=>n+a.itemSize*a.array.BYTES_PER_ELEMENT,0)
    if(attrs.reduce((n,[,a])=>n+a.array.byteLength,g.index.array.byteLength)<=limit)return [g]
    // All parts have the original sort centre: transparent Three draws then break ties
    // by object id, and the parts are created consecutively in triangle order.
    const lo=new THREE.Vector3(Infinity,Infinity,Infinity),hi=new THREE.Vector3(-Infinity,-Infinity,-Infinity),p=new THREE.Vector3()
    for(let i=0;i<P.count;i++){p.fromBufferAttribute(P,i);lo.min(p);hi.max(p);if(i%1024===1023)yield "sort centre"}
    const centre=lo.add(hi).multiplyScalar(.5);let radius=0
    for(let i=0;i<P.count;i++){radius=Math.max(radius,centre.distanceToSquared(p.fromBufferAttribute(P,i)));if(i%1024===1023)yield "sort radius"}
    const sphere=new THREE.Sphere(centre,Math.sqrt(radius)),map=new Int32Array(P.count).fill(-1),out=[]
    let vertices=[], indices=[]
    const flush=function*(){if(!indices.length)return;const h=new THREE.BufferGeometry()
      for(const [name,a] of attrs){const f=new a.array.constructor(vertices.length*a.itemSize),k=a.itemSize
        for(let i=0;i<vertices.length;i++){for(let j=0;j<k;j++)f[i*k+j]=a.array[vertices[i]*k+j];if(i%512===511)yield "buffer part"}h.setAttribute(name,new THREE.BufferAttribute(f,k,a.normalized));yield "buffer part"}
      h.setIndex(new THREE.BufferAttribute(new Uint16Array(indices),1));h.boundingSphere=sphere.clone();out.push(h)
      for(let i=0;i<vertices.length;i++)map[vertices[i]]=-1;vertices=[];indices=[];yield "buffer part"}
    for(let i=0;i<index.length;i+=3){let add=0;for(let j=0;j<3;j++)if(map[index[i+j]]<0)add++
      if(indices.length&&((vertices.length+add)*stride+(indices.length+3)*2>limit||vertices.length+add>65535))yield* flush()
      for(let j=0;j<3;j++){const old=index[i+j];if(map[old]<0){map[old]=vertices.length;vertices.push(old)}indices.push(map[old])}if(i%1536===1533)yield "triangle part"}
    yield* flush();g.dispose();return out
  }
  const addParts=function* (geometry,vertexShader,fragmentShader,order,extra){const pieces=yield* chunks(geometry),first=add("Mesh",pieces[0],vertexShader,fragmentShader,order,extra),out=[first]
    for(const g of pieces.slice(1)){const m=new THREE.Mesh(g,first.material);m.frustumCulled=false;m.renderOrder=order;scene.add(m);made.push(m);out.push(m);yield "mesh part"}return out}

  // the dark, the tree and the many
  yield "before"; const tree = yield* grow(random, place, near), E = [OUT.x, OUT.y, OUT.z], far = p => Math.hypot(p[0] - E[0], p[1] - E[1], p[2] - E[2])
  const away = new Map(tree.balls.map(p => [p, far(p)])), many = tree.balls.sort((a, b) => away.get(b) - away.get(a)); yield "the order"; const when = p => .35 + 1.75 * Math.sqrt(sat(far(p) / 190)) + .25 * random(), look = many.map(p => { const r = random(), k = r < .17 ? 0 : r < .31 ? 1 : r < .44 ? 2 : r < .60 ? 3 : r < .76 ? 4 : r < .90 ? 5 : 6; return [k, random(), when(p), 0] })
  const dark = add("Mesh", new THREE.PlaneGeometry(2, 2, 28, 56), G.DARK_VERT, G.DARK_FRAG, 0, {transparent: true, blending: THREE.NoBlending, depthWrite: false}) /* marked as the others are, or it would always be drawn before them */
  const lit = yield* bark(tree, [...near.map((n, i) => [...n.slice(0, 4), HUE[i].map(x => x * 1.1), ON[i]]), ...many.map((p, i) => [...p, HUE[look[i][0]], look[i][2]])])
  yield "scale"; for (let i = 0; i < tree.position.length; i++){tree.position[i] *= S;if(i%8192===8191)yield "scale"} // the one scale round the whole of it: tree, balls, eye and lights
  const sink = new Float32Array(tree.position.length / 3), treeAway=v(0); for (let i = 0; i < tree.metal; i++) sink[i] = 1+sat(tree.tone[i]/2.6); sink.fill(-1,tree.metal,tree.metal+56) // same attribute: wood width, other threads 0, the one cap is handed over to its own mesh
  const wood = plain({position: [tree.position, 3], normal: [tree.normal, 3], aLight: [lit, 4], aSink: [sink, 1]}); wood.setIndex(new THREE.BufferAttribute(tree.index, 1)); const trunks = yield* addParts(wood, TREE_VERT, TREE_FRAG, 1, {...over, depthWrite: true, uniforms: {...u, uAway:treeAway, uCap: v(0)}}), trunk=trunks[0]
  yield "cap"; const capAt = [], capLight = new Float32Array(56 * 4); for (let i = 0; i < tree.index.length; i += 3) if (tree.index[i] >= tree.metal && tree.index[i] < tree.metal + 56) capAt.push(tree.index[i] - tree.metal, tree.index[i + 1] - tree.metal, tree.index[i + 2] - tree.metal)
  for (let i = 0; i < 56; i++) capLight.set([1.6, .95, .45, -1], i * 4) // lit by the village windows, always
  const capGeo = plain({position: [tree.position.subarray(tree.metal * 3, (tree.metal + 56) * 3), 3], normal: [tree.normal.subarray(tree.metal * 3, (tree.metal + 56) * 3), 3], aLight: [capLight, 4], aSink: [new Float32Array(56), 1]}); capGeo.setIndex(capAt)
  const cap = add("Mesh", capGeo, TREE_VERT, TREE_FRAG, 1, {...over, depthWrite: true, uniforms: {...u, uCap: v(1)}})
  const crowd = add("Mesh", cards(many.length, {aBall: [new Float32Array(many.flatMap(p => p.map(x => x * S))), 4], aLook: [new Float32Array(look.flat()), 4]}), G.MANY_VERT, G.MANY_FRAG, 2, over)
  yield "the many"
  // the seven near ones: sky behind, what stands in them, what falls in them, glass in front
  const ids = own => ({aBall: [Float32Array.from(own ? [0] : [6, 5, 4, 3, 2, 1]), 1]}), all = yield* scenery(random), others = []; let pane, wall, houses
  const part = (from, to) => plain({position: [all.position.subarray(from * 3, to * 3), 3], normal: [all.normal.subarray(from * 3, to * 3), 3], color: [all.color.subarray(from * 3, to * 3), 3], aux: [all.aux.subarray(from * 4, to * 4), 4]})
  // Our own village, the nearest first: from the street and from outside the eye looks at it from the front, and what a house or a hill hides is then not painted before it
  const front = function* (from, to, first) { const I = all.index, list = new THREE.BufferAttribute(new Uint32Array(to - from), 1), rows = Array.from({length: 100}, () => []), P = all.position; yield "the rows"
    for (let t = from; t < to; t += 3) { rows[Math.max(0, Math.min(99, Math.floor((1 - (P[I[t] * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3) * 50)))].push(t); if ((t - from) % 24576 === 24573) yield "the rows" }
    let k = 0; for (const row of rows) {for (const t of row) for (let j = 0; j < 3; j++) list.array[k++] = I[t + j] - first;yield "the indices"} return list }
  const nearest = yield* front(0, all.cut, 0), nearestThere = yield* front(all.cut, all.index.length, all.split)
  const FALL = [[1500, .0062, [.30, .32, .46]], [0], [420, .010, [.16, .24, .28]], [0], [150, .024, [1.0, .32, .04]], [170, .017, [1.0, .52, .60]], [130, .008, [.3, .4, .45]]]
  for (const own of [false, true]) { yield "what falls" // the others first, and then our own over everything: from inside nothing of what lies beyond its sky may show
    const at = [], col = [], kind = [], n = own ? 1 : G.NEAR - 1
    for (const h of all.halos) if (!h[0] === own) { at.push(h[1], h[2], h[3]); col.push(h[5] * h[8], h[6] * h[8], h[7] * h[8]); kind.push(h[0], h[4], 0, h[9]) }
    for (const [i, [count, size, colour]] of FALL.entries()) if (!i === own) for (let j = 0; j < count; j++) { const a = random() * 6.2832, r = Math.sqrt(random()) * .97, m = .6 + .8 * random(); at.push(Math.cos(a) * r, 2 * random() - 1, Math.sin(a) * r); col.push(...colour.map(x => x * m)); kind.push(i, size * (.6 + .8 * random()), 1, random()) }
    const o=own?7:3, back=add("Mesh",cards(n,ids(own),!own),G.WALL_VERT,G.WALL_FRAG,o,{...over,depthTest:!own}), town=own?part(0,all.split):part(all.split,all.position.length/3)
    town.setIndex(own?nearest:nearestThere)
    const parts=yield* addParts(town,SCENE_VERT,SCENE_FRAG,o+1,{side:THREE.DoubleSide,transparent:true,blending:THREE.NoBlending})
    const specks=add("Points",plain({position:[new Float32Array(at),3],color:[new Float32Array(col),3],aKind:[new Float32Array(kind),4]}),SPECK_VERT,SPECK_FRAG,o+2,over), glass=add("Mesh",cards(n,ids(own),!own),G.GLASS_VERT,G.GLASS_FRAG,o+3,over)
    if(own){wall=back;houses=parts;pane=glass}else others.push(back,...parts,specks,glass)
  }

  // The seven near balls are solid: where they stand, the dark, the tree and the many are not reckoned. This puts down their backs, and no colour
  const stamp = add("Mesh", cards(G.NEAR, {aBall: [Float32Array.from([0, 6, 5, 4, 3, 2, 1]), 1]}, true), G.WALL_VERT, G.WALL_FRAG, -1, {...over, depthWrite: true, colorWrite: false, uniforms: {...u, uStamp: v(1)}})

  let age = 0, out = 0, going = 0, since = 0, lean = 0, swirl = .1, puff = 0, sweep = 0, turn = 0, wake = 0, stroll = 1, path = 0, home = 0, still = 0, went = 0, mine = null, rippleAt = -9, stroke = 0, sheWas = 1e9
  const herRGB = new THREE.Vector4()
  // As a place in the sea: the gate is in the glass at the front of the ball, a little over the street; the box is the ball, its cap and its thread
  const site = {gate: [0, .7, S], box: [-S, -S, -S, S, 1.72 * S, S], stay: false, glow: 0, // its gate has the lamp and the lit windows
    see(e, own, open, she) {
      if (!mine) return; u.uOwn.value = own; u.uOpen.value = open
      pane.visible = own < .99 || e.position.length() > .98 * S // the glass is drawn for the sea's lens too, not only once our own eye is out
      dark.visible = open > .01; crowd.visible = mine.beyond && open > .01; for (const o of others) o.visible = crowd.visible
      // on the way back, while it stays: the others go out one after another, far to near, shrinking to a spark; this one stays whole
      const away = site.stay && mine.out > .5 ? sat(Math.max(1 - open, (1 - own) * .85)) : 0; u.uAway.value = away;
      const fade=site.stay&&mine.out>.5?Math.max(ease(15.5,19,since),away>0?1-open:0):0;treeAway.value=fade;for(const o of trunks)o.visible=crowd.visible&&fade<1;cap.visible=!trunk.visible||fade>0||away>.3
      // With nothing of the tree about, the houses and the snow go first and the sky inside the ball only where it shows between them. It lies at the end of sight (WALL_VERT), or it would cover the houses in the back
      const alone = own < 1 && !trunk.visible && open <= .01; wall.renderOrder = alone ? 8 : 7; for(const o of houses)o.renderOrder=alone?7:8; wall.material.depthTest = alone
      // The tree hides the dark behind it: as long as it is quite solid it goes first, and the dark only where no branch stands
      const solid = crowd.visible && Math.max(open, ease(0, .05, away)) > .9999; dark.renderOrder = solid ? 1.5 : 0; stamp.visible = crowd.visible; stamp.geometry.instanceCount = solid ? G.NEAR : 1 /* the others let the dark through while their sky closes */
      for (let i = 1; i < G.NEAR; i++) { const sh = ease(.74 - .16 * sat((NEAR[i][2] - 9) / 3.5), .94 - .16 * sat((NEAR[i][2] - 9) / 3.5), away); u.uBall.value[i].w = near[i][3] * S * mix(1, .02, sh); u.uSpark.value[i] = 3 * sh * sh * (1 - sh) }
      const dim = mix(1, .25, mine.out); u.uHerLight.value.set(herRGB.x * dim, herRGB.y * dim, herRGB.z * dim, 1) // a quarter of her strength in the great picture
      if (she) { const c = u.uHerAt.value, r = mix(1.15, her.radius, own) / S; c.set(mix(she.x, her.at.x, own) / S, mix(she.y, her.at.y, own) / S, mix(she.z, her.at.z, own) / S, r); u.uHerLight.value.w = 1 / (r * her.reach) ** 2; if (Math.hypot(she.x, she.y, she.z) > .2) u.uShe.value.set(she.x / S, she.y / S, she.z / S)
        if (sheWas > S && she.z <= S && Math.hypot(she.x, she.y - IN.y * S) < 9) rippleAt = age; sheWas = she.z
        const nearGate = Math.max(0, 1 - Math.hypot(she.x, she.y - IN.y * S, she.z - S) / 30), t = age - rippleAt, run = ease(0, .4, t) * Math.exp(-Math.max(t, 0) * 1.1) * (t < 3 ? 1 : 0) * (1 - ease(0, .25, nearGate)) * (1 - ease(0, .2, own)) // her stroke lights its ring softly, and only far off: near by the glass already has the ring that grows with her, and it cannot show two; no ring while the eye itself goes through the glass: it would be all over the picture at once
        if (run > .85 * nearGate * nearGate) u.uRipple.value.set(.20 + Math.max(t, 0) * .45, run); else u.uRipple.value.set(.14 + .5 * nearGate, .85 * nearGate * nearGate) }
      else { const r = her.radius * her.here / S; u.uHerAt.value.set(her.at.x / S, her.at.y / S, her.at.z / S, r); u.uHerLight.value.w = 1 / (Math.max(r, .01) * her.reach) ** 2; const t = age - rippleAt; u.uRipple.value.set(.20 + Math.max(t, 0) * .45, t < 3 ? ease(0, .4, t) * Math.exp(-Math.max(t, 0) * 1.1) * mix(1, .2, mine.out) : 0) } // before the great picture only a breath of a ring
    }}
  const resize = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uH.value = h / 2; u.uPx.value = 2 / Math.max(1, h) }; resize(width, height); eye.rotation.order = "YXZ"
  return {
    scene, eye, resize, place: site,
    step({dt, music: m, her: h}) {
      age += dt; u.uT.value = age; G.skyHue(age).forEach((c, i) => u.uSky.value[i].set(c[0], c[1], c[2])); const go = m.release > .05 || m.after > .5
      if (go && !going) { going = 1; if (!out) went = 0; for (since = 0; since < 2.9 && ease(0, 2.9, since + .12) < out;) since += .005 /* a second release finds us on the way home: on from there */ } if (!go && m.after < .35 && !site.stay) going = 0; home = going ? 0 : Math.min(1, home + dt / 2.5) // while stay holds, the great picture does not go back to the street
      // out: 0 in the street, 1 before the tree. Away at once and then softly; home slowly
      since += dt; const want = going ? ease(0, 2.9, since + .12) : 0; out += (want - out) * (going ? Math.min(1, dt * 9) : 0); if (!going) out = Math.max(0, out - dt * (.045 + .85 * Math.min(out, .32)) * ease(0, 1, home))
      lean += ((going ? 0 : .35 * sat(m.build) + .65 * sat(m.gather)) - lean) * Math.min(1, dt * 1.6)
      const k = out, far = ease(1.6, 5, since), slow = 1 - Math.exp(-Math.max(0, since - 1.6) / 7), drift = (went = Math.max(far * slow, went - dt * .15)) > far * slow ? k * went : k * far * slow, way = Math.pow(k, 1.9), z0 = mix(IN.z, CLOSE.z, lean), breathe = 1 - ease(0, .5, k)
      eye.position.set((mix(mix(IN.x, CLOSE.x, lean), OUT.x, ease(0, 1, k)) + .010 * Math.sin(age * .21) * breathe + .95 * drift) * S, (mix(mix(IN.y, CLOSE.y, lean), OUT.y, ease(.1, 1, k)) + .006 * Math.sin(age * .17) * breathe + .05 * drift) * S, (mix(z0, OUT.z, way) + 1.9 * drift) * S)
      eye.rotation.set(mix(mix(IN.pitch, CLOSE.pitch, lean), OUT.pitch, ease(.05, 1, k)), mix(mix(IN.yaw, CLOSE.yaw, lean), 0, ease(.05, 1, k)) + .018 * Math.sin(age * .13) * breathe + .10 * drift, 0)
      wake = going ? Math.max(Math.min(since, wake + dt * 3), Math.min(wake, 4.3) - dt * 2.2) : Math.max(0, Math.min(wake, 4.3) - dt * .55); u.uWave.value = wake; u.uWake.value = wake
      for (let i = 0; i < G.NEAR; i++) u.uLit.value[i] = i ? mix(.030, NEAR[i][1] < -.3 ? .42 : .55, ease(0, .7, wake - ON[i])) * (1 + .10 * sat(m.hitSwell)) : 1 + .10 * sat(m.level) + .18 * her.pulse * (1 - k) // her stroke wakes the windows
      // the ball turns; its street looks at us again when we come home
      turn += ((going ? -.24 * Math.sin(Math.max(0, since - 1.2) * .30) : 0) - turn) * Math.min(1, dt * (going ? 1.2 : .8))
      for (let i = 0; i < G.NEAR; i++) { const a = i ? TURN[i] + .35 * Math.sin(age * .07 + i * 2) : turn; u.uTurn.value[i].set(Math.cos(a), Math.sin(a)) }
      u.uPulse.value += dt; if (m.beat && u.uPulse.value > 3.2) u.uPulse.value = -.5 // now and then a beat runs outwards through the tree
      u.uGrow.value = 1 + .30 * ease(.15, .95, k); u.uRing.value = ease(.25, .5, k) * (1 - ease(.5, 1, k))
      // the snow: slow; now and then, and when the song swells, it turns all at once
      const gust = Math.pow(.5 + .5 * Math.sin(age * .42 - 1.2), 14); swirl += (.05 + .30 * gust + .55 * sat(m.hitSwell) + .22 * sat(m.gather) + .05 * sat(m.level) - swirl) * Math.min(1, dt * 1.5); puff += ((going ? 1 - ease(3, 11, since) : .25 * gust) - puff) * Math.min(1, dt * 1.1)
      u.uSwirl.value += swirl * dt; u.uPuff.value = puff; u.uFall.value += dt * (.020 + .012 * sat(m.level)) * (1 - .75 * sat(m.gather)); u.uSlide.value = .55 * Math.sin(age * .11 + .4)
      // the sweeper: a stroke with every second beat of a calm heart; at the great moment they stop and look out
      still += ((going ? 1 : .8 * ease(.3, 1, sat(m.gather))) - still) * Math.min(1, dt * 1.8); sweep += dt * 2.5 * (1 - still); stroll += (1 - ease(0, .8, sat(m.gather)) - stroll) * Math.min(1, dt * .8); if (going) stroll *= 1 - Math.min(1, dt * .8); path += dt * (1 - still); { const x = FIGURE[0] - (.030 - .030 * Math.cos(path * .23)) * stroll, z = FIGURE[2] + .050 * Math.sin(path * .17) * stroll; u.uFoot.value.set(x, ground(0, x, z), z) } // they work their way about, and stand under the lamp when the great moment comes
      u.uFig.value.set(mix(.18 * Math.sin(sweep * .5), .75, still), .42 * Math.sin(sweep) * (1 - still), .10 * Math.sin(sweep - .6) * (1 - still))
      const beyond = k > .02; pane.visible = eye.position.z > .98 * S; dark.visible = crowd.visible = beyond; for(const o of trunks)o.visible=beyond; cap.visible = !beyond; for (const o of others) o.visible = beyond
      // she swims low over the snowy street, and out in the great picture before the ball, still over its ground; each stroke sends a ring over the glass
      by_.set(mix(1.8, 10, k), mix(-3.6, -24, k), mix(0, 30, k)); her.step(h, eye, dt); if (her.pulse > .6 && stroke <= .6) rippleAt = age; stroke = her.pulse
      herRGB.copy(u.uHerLight.value); mine = {beyond, out: k}; site.see(eye, 1, 1) // while she is inside nobody else calls it: without it her light on the snow goes out in one picture, and the last ring stands still on the glass
    },
    dispose() { for (const m of made)m.geometry.dispose();for(const m of new Set(made.map(o=>o.material)))m.dispose() },
  }
}
