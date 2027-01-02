// Upside: a cathedral ballroom and three crowns of candlelight. First the glass and forgotten things rise; then the whole hall rolls, not the jellyfish.
// One couple leaves the wheel in the new ceiling, descends in the wake of the candlelight, and dances on its highest ring until the sea takes her away.
import {createLeave} from "./night-leave.js"
import {arms, candlePins, candles, card, crystals, dancers, exterior, flames, frame, halos as rings, keepsakes, lowestFirst, threads} from "./night-upside-geo.js"
import {ARM_V, CANDLE_V, CRYSTAL_V, DANCER_F, DANCER_V, FLAME_F, FLAME_V, FRAME_V, GOLD, HALL_F, HALL_V, PLAIN_F, THREAD_F, THREAD_V, OUT_V, OUT_F} from "./night-upside-shaders.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
export const about = {name: "upside", says: "a closed chandelier as large as a house hangs in a dark hall; the hall turns over, and it stands as a tree of light under a sky of dancers"}
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }, smooth = x => { const k = clamp(x); return k * k * k * (k * (6 * k - 15) + 10) }, mix = (a, b, t) => a + (b - a) * t
const S = 1.5, GATE = [0,-41.7,16.4], SHUT = [-20,-47,-20,20,11,20], WIDE = [-20,-46,-20,20,11,20], AWAY = 104

export function* create({THREE, random, width, height, plan}) {
  const told = plan?.findIndex(r => r.release > .1) ?? -1, due = told > 0 ? told / 60 : 20, scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, 1, .5, 400), owned = []
  const her = createHer(THREE, {tall: 1.2}), u = {...her.u, uShell: {value: 1}, uCover: {value: 0}, uTime: {value: 0}, uOpen: {value: 0}, uLean: {value: 0}, uOut: {value: 0}, uSpin: {value: 0}, uUp: {value: new THREE.Vector2(1, 0)}, uGlow: {value: .2}, uChime: {value: 0}, uLit: {value: 0}, uSlant: {value: 0}, uPx: {value: 800},
    uRound: {value: 0}, uWaltz: {value: 0}, uBig: {value: 1}, uWide: {value: new THREE.Vector2(1, 0)}, uWarm: {value: .1}, uSeats: {value: Array.from({length: 9}, () => new THREE.Vector4())}, uGather:{value:0},uFlight:{value:0},uLanding:{value:new THREE.Vector3()},uExterior:{value:0},uNearGate:{value:0}}
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const add = (kind, geo, vertexShader, fragmentShader, order, how = {}, own = {}) => { const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...how}), o = new THREE[kind](geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); owned.push(m, geo); return o }
  const pins = candlePins(), two = {side: THREE.DoubleSide}
  const seats = Array.from({length: 9}, (_, i) => [i / 9 * 6.2832, 10.6, [0, 1, 2, 0, 3, 1, 0, 2, 4][i], random()]); for(let i=0;i<4;i++) random() // preserve the exterior seed
  const hall = add("Mesh", card(THREE), HALL_V, HALL_F, -1, {...over, transparent: false, depthTest: false}); yield "hall"
  const danceCover={value:1}, dance = add("Mesh", yield* dancers(THREE, seats), DANCER_V, DANCER_F, 1, {...over,...two,transparent:false,depthWrite:true}, {uDanceCover:danceCover}); yield "dancers"
  const body = add("Mesh", yield* frame(THREE), FRAME_V, GOLD, 1, two); yield "frame"
  const ribs = add("Mesh", yield* arms(THREE), ARM_V, GOLD, 1, two); yield "arms"
  const lights = add("Mesh", yield* candles(THREE, pins), CANDLE_V, GOLD, 1, two); yield "candles"
  // Keep the original inner crystal/dust random stream: old outer shell used 980 draws. New exterior gets its own seeded stream.
  let shellSeed=Math.floor(random()*4294967296)>>>0; for(let i=1;i<980;i++){random();if(i%256===255)yield "the outer seed"} const shellRandom=()=>((shellSeed=(Math.imul(1664525,shellSeed)+1013904223)>>>0)/4294967296)
  const shells = (yield* exterior(THREE, shellRandom)).map(g => add("Mesh", g, OUT_V, OUT_F, 0, {...over, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: true})); const low = []; for (const o of shells) low.push({...yield* lowestFirst(THREE, o.geometry), plain: o.geometry.index}); const shine = add("Mesh", yield* rings(THREE), OUT_V, OUT_F, 4, {...over, side: THREE.DoubleSide, forceSinglePass: true}); yield "the three tiers and curtains"
  const drops = add("Mesh", yield* crystals(THREE, random), CRYSTAL_V, PLAIN_F, 2, two); yield "crystals"
  const props=add("Mesh",yield* keepsakes(THREE),DANCER_V,DANCER_F,1,{...over,...two,transparent:false,depthWrite:true},{uDanceCover:{value:1}});yield "forgotten things"
  const pairCover={value:0},pair=add("Mesh",yield* dancers(THREE,[[0,0,4,.7]]),DANCER_V,DANCER_F,5,{...over,...two,transparent:true,depthWrite:true},{uDanceCover:pairCover,uExterior:{value:1}});yield "the pair on the chain"
  const strings = add("LineSegments", yield* threads(THREE), THREAD_V, THREAD_F, 3, over); yield "threads"
  const flame = add("Points", flames(THREE, pins), FLAME_V, FLAME_F, 5, over); yield "flames"
  // Only seven joined programs. No fog cards or glitter dust over the scene; the flames and the single floor reflection carry the light.
  yield* sharing([body.material, ribs.material, lights.material]); const way = createLeave(THREE, scene, {outside: [...shells, shine], solid: shells, cleared: false, order: .5}); yield* sharing([strings.material, way.veil.material]); yield* way.prepare(); yield* sharing([dance.material,props.material,pair.material]); yield "the shared shaders"
  let tall = height, broad = width; const fit = (w, h) => { tall = h; broad = w; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uPx.value = S*h * .5 * eye.projectionMatrix.elements[5] }; fit(width, height)
  let time = 0, since = -1, back = 0, open = 0, glowNow = .2, rest = 0, spin = 0, round = 0, waltz = 0, lean = 0, out = 0, lull = 0, chime = 0, grav = {x: 0, v: 0}, lastOutside = -1, entry = 0, gone = -1, seenOwn = 0, entered = false

  // Outer shell's established far silhouette and low-first clipping stay intact. The interior has only nine couples and 246 crystals.
  const upTo = (from, y) => { let a = 0, b = from.length; while (a < b) { const m = a + b >> 1; if (from[m] <= y) a = m + 1; else b = m } return a }
  const sides=new THREE.Frustum(),both=new THREE.Matrix4();let whole=false
  scene.onBeforeRender = (_, __, lens) => {
    sides.setFromProjectionMatrix(both.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));const {normal:n,constant}=sides.planes[3],out=Math.hypot(n.x,n.z),high=whole&&n.y<-.1?(constant+out*20*S)/-n.y/S:Infinity
    for(let i=0;i<shells.length;i++){const g=shells[i].geometry,{index,from,plain}=low[i],to=whole?index:plain;if(g.index!==to)g.setIndex(to);g.setDrawRange(0,whole?upTo(from,high)*3:Infinity)}
  }
  // Faster level return behind the dark hall, then reveal the familiar upright shell.
  const gateAt=new THREE.Vector3(...GATE),going={room:1,out:0,light:1},leaving=gone=>{going.room=gone<0?1:1-ease((gone-1.65)/1.2);going.out=gone<0?0:ease((gone-1.05)/.88);going.light=gone<0?1:1-.75*ease((gone-.45)/1.2);return going}
  const show = (e, own, sky, she) => {
    const mine = own < 1, left = mine && gone >= 0, go = leaving(left ? gone : -1), part = left ? go.room : 1 - (1 - clamp(sky)) ** 2, veiled = left ? part > .002 : mine && part > .002 && part < .998, cover = part > .002 ? 1 : 0; u.uCover.value = cover; hall.visible = cover > .001; u.uShell.value = left ? go.out : ease(1-own); u.uNearGate.value=left?0:ease(Math.max(own,sky,clamp((42-e.position.distanceTo(gateAt))/18))*1.4); shine.visible = u.uShell.value > .001; for (const o of shells) { o.visible = shine.visible; o.material.depthWrite = u.uShell.value > .995 && u.uNearGate.value < .001 }
    // As long as the outer house is whole it hides what is behind it: it goes first, and the hall after everything solid, only where nothing stands. While it fades the hall must lie under it
    whole = !veiled && shine.visible && u.uShell.value > .995 && u.uNearGate.value < .001; for (const o of shells) { o.material.transparent = !whole; o.renderOrder = whole ? -1 : 0 } hall.renderOrder = whole ? 3 : -1; hall.material.depthTest = whole; dance.renderOrder = whole ? 4 : veiled ? 0 : 1; if (veiled) way.on(part, go.light, u.uShell.value); else way.off()
    const inside=part>.04; dance.visible=inside;danceCover.value=cover;props.visible=inside&&u.uGather.value>.025
    body.visible=ribs.visible=lights.visible=drops.visible=strings.visible=flame.visible=inside
    pairCover.value=left&&u.uFlight.value>.94?ease((go.out-.35)/.40):0;pair.visible=pairCover.value>.002
    u.uPx.value = S*tall*.5*e.projectionMatrix.elements[5]
    if(she){ const c=her.u.uHerAt.value; c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(.85,her.radius,own)); her.u.uHerLight.value.w=1/(Math.max(.01,c.w)*her.reach)**2 }
    else {her.u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);her.u.uHerLight.value.w=1/(Math.max(.01,her.radius)*her.reach)**2}
  }
  // The way out: the sea's lens turns aside after her, so for a while it is carried back with the whole chandelier before it, and then lets it go on the side on which she leaves it. The box goes the other way by as much.
  const CENTRE = new THREE.Vector3(0, -26, 0), localUp=new THREE.Vector3(), worldUp=new THREE.Vector3(0,1,0), off = new THREE.Vector3(), corner = new THREE.Vector3(), inverse = new THREE.Quaternion(), fitMax = (a,b) => {const d=Math.max(0,4-Math.abs(a-b));return Math.max(a,b)+d*d/16}
  const place = {gate: GATE.slice(), box: SHUT.slice(), stay: false, glow: 0, see(e, own, sky, she) {
    const mine = own < 1
    if (mine && gone < 0) { lastOutside = time; if (since >= 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
    if (mine && gone >= 0) { inverse.copy(e.quaternion).invert();localUp.copy(worldUp).applyQuaternion(inverse);e.rotateZ(-Math.atan2(localUp.x,localUp.y)*smooth(gone/1.65));e.updateMatrixWorld(); const hold = ease(gone / 2.8) * (1 - ease((gone - 9.2) / 2.8)); e.getWorldDirection(off); inverse.copy(e.quaternion).invert(); let distance=AWAY;for(let j=0;j<8;j++){corner.set(WIDE[j&1?3:0],WIDE[j&2?4:1],WIDE[j&4?5:2]).sub(CENTRE).applyQuaternion(inverse);distance=fitMax(fitMax(distance,corner.z+Math.abs(corner.x)*e.projectionMatrix.elements[0]/Math.max(.35,.84-Math.abs(e.projectionMatrix.elements[8]))),corner.z+Math.abs(corner.y)*e.projectionMatrix.elements[5]/Math.max(.35,.84-Math.abs(e.projectionMatrix.elements[9])))}
      off.multiplyScalar(-distance).add(CENTRE).sub(e.position).multiplyScalar(hold); e.position.add(off); e.updateMatrixWorld(); for (let i = 0; i < 6; i++) place.box[i] = WIDE[i] - off.getComponent(i % 3) + (i < 3 ? -2.5 : 2.5)
      if (she) { she.x += off.x; she.y += off.y; she.z += off.z } }
    show(e, own, sky, she)
  }}
  eye.position.set(GATE[0], GATE[1], GATE[2]-5); eye.lookAt(0,GATE[1],0); eye.updateMatrixWorld(); show(eye,1,1)
  body.name="upside-crowns";dance.name="upside-dancers";props.name="upside-keepsakes";pair.name="upside-pair";drops.name="upside-glass";shells.forEach(o=>o.name="upside-exterior");flame.name="upside-candles";
  return {scene, eye, place, step({dt, music: m, her: h}) {
    dt = Math.min(.05, Math.max(0, dt || 0)); time += dt; if(entered || time-lastOutside>.11) entry=Math.min(6,entry+dt); else entry=0; if(entry>.24) entered=true; const after = clamp(m.after), gather = clamp(m.gather)
    if (since < 0 && (clamp(m.release) > .1 || after > .4)) since = 0
    else if (since >= 0) since += dt
    const turned = Math.max(0, since), left = Math.max(0, due - time)
    if (gone >= 0) { gone += dt; back = gone } // Only the sea taking her back may end the picture, never the elapsed time or a quiet second.
    const there=smooth(turned/3.5),home=smooth(back/1.75),q=there*(1-home),roll=Math.PI*(there+home)
    // No anticipatory roll, overshoot or slant of the chandelier. The weight change runs through its glass, flames and the rising objects instead.
    const anticipation=since<0?Math.max(ease((6-left)/5.5),ease(gather)):1-ease((turned-3.5)/2.4)
    lull=anticipation; rest=home; lean=0; out=anticipation; open=there*(1-home)
    grav.x=roll; grav.v=0; spin+=dt*(.018+.012*q);round+=dt*.065;waltz+=dt*.68
    chime=Math.max(chime*Math.exp(-dt*3),clamp(m.hitKick)*.35,clamp(m.hitSnare)*.35)
    glowNow+=(.68+.12*clamp(m.build)+.17*there-glowNow)*(1-Math.exp(-dt*2))
    // From slightly below the chandelier to a shallow side view of the ceiling's dancers. Never bring the eye nearer just to make the objects fill the frame.
    const peek=ease((turned-3.5)/2.3)*(1-home),far=42+2.3*left*left/(left+8),z=mix(far,47-1.4*ease((turned-6)/10),peek),y=mix(-18,-14.5,peek),heart0=mix(-14.6,-15.8,peek),pitch=Math.atan2(y-heart0,z),at=mix(.38,.48,peek)
    const arrive = smooth(entry / 6)
    eye.position.set(mix(0,Math.sin((time-Math.min(turned,3.5))*.14)*.9*S,arrive), mix(GATE[1],y*S,arrive), mix(GATE[2]-5,z*S,arrive))
    eye.rotation.set(mix(0,-pitch,arrive),0,0); eye.rotateZ(roll); eye.fov=mix(58,60,peek); eye.setViewOffset(broad,tall,0,(.5-mix(.5,at,arrive))*tall,broad,tall); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uPx.value=S*tall*.5*eye.projectionMatrix.elements[5]
    u.uTime.value=time;u.uOpen.value=open;u.uLean.value=lean;u.uOut.value=out;u.uSpin.value=spin;u.uUp.value.set(Math.cos(roll),Math.sin(roll));u.uSlant.value=.20*anticipation+.13*Math.sin(roll);u.uGlow.value=glowNow;u.uChime.value=chime;u.uLit.value=since<0?0:ease(turned/1.6)
    u.uRound.value=round;u.uWaltz.value=waltz;u.uBig.value=mix(1.7,2.15,q);u.uWide.value.x=mix(.90,1.,q);u.uWarm.value=.65+.22*there;u.uGather.value=anticipation
    const flight=ease((turned-8)/4);u.uFlight.value=flight;const a=.68+spin;u.uLanding.value.set(Math.cos(a)*(4.8+.5*open),-17.8,Math.sin(a)*(4.8+.5*open))
    for(let i=0;i<seats.length;i++){const seat=seats[i],angle=seat[0]+round,r=seat[1]*u.uWide.value.x;u.uSeats.value[i].set(Math.cos(angle)*r,Math.sin(angle)*r,i===8?1-flight:1,0)}
    her.step(h,eye,dt);show(eye,1,1)
  }, resize: fit, dispose() { way.dispose(); for (const o of owned) o.dispose(); scene.clear() }}
}
