// One street curls into a lantern town; at the clock stroke its roof seam opens,
// and the street unrolls in a single sweep into the evening.
// As a place in the sea it is half size, a great barrel lying in the water: in by its open, lit end, which faces +z, and after the unrolling the eye
// comes back out of the gate while the ribbon stays standing in the sea behind her.
import {OUT} from "./night-place.js"
import {BACK, BODY, CAP, FRONT, GROUND, LAMPS, LOOSE, SC, SEGS, SKY, STEP, TOWN} from "./night-rollcity-shaders.js"
import {createHer} from "./night-her.js"
import {GIRTH, LANES, PITCH, R, ROWS, TYPES, houses, layout, mason, person, plain, umbrella} from "./night-rollcity-kit.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "rollcity", says: "a town inside a tube tips over, lets go of its weight, and unrolls into the air"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
const CLOSER = 4, LEAN = .025, QUAY = 47.5 // rows of houses drawn with all their parts; how far off the bridge is at the release; how far the town leans then, and afterwards; where it stands while she comes, with no house near the gate's cut
export function* create({THREE, random, seed, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .2, 3000), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches), TIP = .10 * (less ? .25 : 1)
  const way = new Float32Array(SEGS * 3 * 4), tWay = keep(new THREE.DataTexture(way, SEGS, 3, THREE.RGBAFormat, THREE.FloatType))
  const u = Object.fromEntries(Object.entries({uT: 0, uS: 0, uOpen: 0, uGlow: 0, uLit: .5, uLow: 0, uFloat: 0, uFlow: 0, uTurn: 0, uLoose: 0, uPx: 800, uNear: 0, uOwn: 1, uPlace: 1, uFade: 1, uCanopy: 1, uChase:0}).map(([k, value]) => [k, {value}]))
  const by = new THREE.Vector3(2, -7, -28), her = createHer(THREE, {by, reach: 4})
  Object.assign(u, {tWay: {value: tWay}, uFar: {value: new THREE.Vector3(0, 0, -1)}, uDown: {value: new THREE.Vector3(0, -1, 0)}, uCut: {value: new THREE.Vector2(FRONT, 900)}}, her.u)
  const shade = ([vertexShader, fragmentShader], more, own) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, ...more})), FADE = {transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const put = (g, m, order = 0, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }, slots = (g, name, size, list, live) => { const a = new THREE.InstancedBufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size); if (live) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
  const sown = (g, lists) => { for (const [name, [size, list]] of Object.entries(lists)) { slots(g, name, size, list); g.instanceCount = list.length / size } return g }

  const sky = put(new THREE.SphereGeometry(4000, 24, 16), shade(SKY, {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, {uPlace: {value: 1}, uGlow: {value: 0}}), 5); yield "sky"
  // the town itself
  const rows = yield* layout(rnd), town = shade(TOWN, FADE, {uPlain: {value: 0}, uAfar: {value: 0}}), most = Math.max(...rows.map(r => r.length)), close = (yield* houses(THREE)).map(g => { const room = most * (CLOSER + 4), a = slots(g, "iA", 4, new Float32Array(room * 4), true), b = slots(g, "iB", 4, new Float32Array(room * 4), true); put(g, town, 0); return {g, a, b, n: 0} })
  const distant = plain(THREE), far = {g: distant, a: slots(distant, "iA", 4, new Float32Array(most * 54 * 4), true), b: slots(distant, "iB", 4, new Float32Array(most * 54 * 4), true), c: slots(distant, "iC", 3, new Float32Array(most * 54 * 3), true), n: 0}; yield "houses"; put(distant, shade(TOWN, FADE, {uPlain: {value: 1}, uAfar: {value: 0}}), 0); yield "houses"
  let first = null, lastLim = null, lastBase = 0, seeOpen = 1, shrinks = 0, lastCut = 0 // shrinks: while the town rolls up, within how many metres of the two cuts its houses are small, so that none is left as a cut passes
  const settle = (s, lim = 1e4) => { const from = Math.floor((s - 22) / PITCH), limQ = Math.ceil(lim / PITCH) * PITCH; lastBase = s; const cut = u.uCut.value.x + u.uS.value, end = u.uCut.value.y + u.uS.value, edge = shrinks > 0 ? cut : 0; if (from === first && limQ === lastLim && edge === lastCut) return; lastCut = edge; first = from; lastLim = limQ; far.n = 0; for (const c of close) c.n = 0
    for (let i = 0; i < 29 && i * PITCH - 22 <= lim + PITCH; i++) { const r = from + i, list = rows[((r % ROWS) + ROWS) % ROWS]; for (let j = 0; j < list.length; j++) { const h = list[j], t = TYPES[h[0]], near = i < CLOSER + 2, to = near ? close[h[0]] : far, n = to.n++, A = to.a.array, B = to.b.array, size = shrinks > 0 ? Math.max(.01, soft(Math.min(r * PITCH + h[2] - cut, end - r * PITCH - h[2]) / shrinks)) : 1
      A[n * 4] = h[1]; A[n * 4 + 1] = r * PITCH + h[2]; A[n * 4 + 2] = (near ? h[3] : h[3] * t.w) * size; A[n * 4 + 3] = (near ? h[4] : h[4] * t.wall) * size; B[n * 4] = (near ? h[5] : h[5] * t.d) * size; B[n * 4 + 1] = h[6]; B[n * 4 + 2] = h[7]; B[n * 4 + 3] = t.stiff
      if (!near) { const C = far.c.array; C[n * 3] = h[4] * t.top * size; C[n * 3 + 1] = t.turn; C[n * 3 + 2] = t.ridge } } }
    for (const c of close) { c.g.instanceCount = c.n; c.a.needsUpdate = c.b.needsUpdate = true } far.g.instanceCount = far.n; far.a.needsUpdate = far.b.needsUpdate = far.c.needsUpdate = true }
  const groundRows = []; for (let s = BACK; s < BACK + STEP * (SEGS - 1); s += STEP) groundRows.push(s); groundRows.push(FRONT); groundRows.sort((a, b) => a - b)
  const groundMesh = put(yield* (function* () { const p = new Numbers(), ix = new Numbers(); for (let j = 0; j < groundRows.length; j++) { for (let i = 0; i <= 24; i++) { p.push(mix(-GIRTH / 2, GIRTH / 2, i / 24), groundRows[j], 0); if (i < 24 && j < groundRows.length - 1) { const n = j * 25 + i; ix.push(n, n + 1, n + 26, n, n + 26, n + 25) } } if (j % 16 === 15) yield "ground" } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "ground"; g.setIndex(new THREE.BufferAttribute(yield* ix.array(Uint16Array), 1)); return g })(), shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {uAfar: {value: 0}}), 1); yield "ground"
  const groundRange = () => { const cut = u.uCut.value; let j0 = 0, j1 = groundRows.length - 2; while (j0 < j1 && groundRows[j0 + 1] <= cut.x) j0++; while (j1 > j0 && groundRows[j1] >= cut.y) j1--; groundMesh.geometry.setDrawRange(j0 * 144, (j1 - j0 + 1) * 144) }
  // the barrel's gate collar and its shut end, with the ground's own shader: position is across, along, and in from the wall. The collar stands proud of the
  // cut end; the cap is a disc at CAP, and it gives way as the place opens, so the town is seen to go on past it once she is near
  const skin = (parts) => { const p = [], ix = []; for (const [at, nx, ny, flip] of parts) { const base = p.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(...at(i / nx, j / ny)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = base + j * (nx + 1) + i; if (flip) ix.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); else ix.push(n, n + 1, n + nx + 1, n + 1, n + nx + 2, n + nx + 1) } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
  const noCut = () => ({uCut: {value: new THREE.Vector2(-1e4, 1e4)}})
  const rimMat = shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {...noCut(), uFade: {value: 1}, uAfar: {value: 0}})
  const rimMesh = put(skin([[(x, y) => [-GIRTH / 2 + x * GIRTH, FRONT - 6 + y * 6, -1.6], 128, 1, false], [(x, y) => [-GIRTH / 2 + x * GIRTH, FRONT, -1.6 + y * 1.6], 128, 1, true]]), rimMat, 4); yield "gate"
  const capMat = shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {...noCut(), uFade: {value: 0}, uAfar: {value: 0}})
  const cap = put(skin([[(x, y) => [-GIRTH / 2 + x * GIRTH, CAP, y * R], 64, 3, false]]), capMat, 4); cap.visible = false; yield "gate"
  { const at = []; for (let l = 0; l < LANES; l++) for (let j = -1; j < 24; j++) at.push(-GIRTH / 2 + l * GIRTH / LANES, j, 0); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at.length), 3)); g.setAttribute("iA", new THREE.BufferAttribute(new Float32Array(at), 3)); put(g, shade(LAMPS, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}), 6, THREE.Points) }
  // A single person at street level. Her canopy shares the clock/body program.
  yield "lamps"; const START=62, who=put(person(THREE),shade(BODY,{side:THREE.DoubleSide},{uCanopy:u.uCanopy}),1); yield "the person"
  // a clock hangs in the hub where the spokes run together, so the gate has a thing in it and not only violet light; as the town unrolls it is hauled up into the sky, and lowered back as it rolls up again
  const clockMat = shade(BODY, {side: THREE.DoubleSide}), clock = (() => { const m = mason(THREE), N = 28, at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z]
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2
      m.quad(at(5.9, a, .4), at(5.9, b, .4), at(5.05, b, .4), at(5.05, a, .4), 2).quad(at(5.9, b, -.4), at(5.9, a, -.4), at(5.9, a, .4), at(5.9, b, .4), 1).quad([0, 0, .32], at(5.05, a, .32), at(5.05, b, .32), at(5.05, b, .32), 6) }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = i % 3 ? 4.35 : 3.95; m.quad(at(r0, a - .035, .42), at(r0, a + .035, .42), at(4.85, a + .035, .42), at(4.85, a - .035, .42), 7) }
    m.box(0,-39,-1.7,5.8,39,4,2).box(0,-6,-1.7,7.1,1,4.8,2); return put(m.done(false), clockMat, 1) })()
  const hand = (len, w, z) => { const m = mason(THREE); m.quad([-w, -len * .22, z], [w, -len * .22, z], [w * .45, len, z], [-w * .45, len, z], 7); return put(m.done(false), clockMat, 1) }
  const hourHand = hand(2.9, .30, .5), minuteHand = hand(4.3, .20, .58)
  yield "clock"
  // A hundred small canopies, one geometry and one program; no other towns,
  // paper, birds, smoke, washing or stacked ribbons.
  const adrift = []; { const m=mason(THREE);umbrella(m,0,0,0,1.4);m.stick([0,-2.3,0],[0,0,0],.08).stick([0,-2.1,0],[.2,-3.1,0],.32,7);const g=m.done(),o=[],d=[];
    for(let i=0;i<100;i++){const q=i/99;o.push((i%2?1:-1)*(3+8*rnd()),30+q*560,.8+.5*rnd(),q);d.push(rnd(),rnd()*2-1,0)}
    adrift.push(put(sown(g,{iO:[4,o],iD:[3,d]}),shade(LOOSE,{side:THREE.DoubleSide}),1));yield "the umbrellas" }
  const walkers=(()=>{const m=mason(THREE);m.lathe(0,0,0,5,[[.17,0,7],[.34,.8,7],[.2,1.45,7],[.08,1.7,7]]).lathe(0,1.65,0,5,[[.1,0,9],[.22,.2,9],[.1,.38,9]]).stick([-.14,0,0],[-.17,-.6,0],.14,7).stick([.14,0,0],[.17,-.6,0],.14,7);const o=[],d=[];for(let i=0;i<18;i++){const lane=i%3===0?GIRTH/2-3:(i%2?1:-1)*(2+rnd()*2);o.push(lane,18+i*13,1,rnd());d.push(rnd(),i%2?1:-1,1)}return put(sown(m.done(),{iO:[4,o],iD:[3,d]}),shade(LOOSE,{side:THREE.DoubleSide}),1)})();yield "street walkers"
  // the way through the air: bends along it, added up from where we are, forwards and back
  const HERE=-BACK/STEP
  // The depth coordinate never doubles back. A single long S rises to the evening;
  // only the cross section unrolls. Farther roofs occupy less of the frame.
  const lay=(turn,open,wind)=>{const bent=soft(open/6.2);
    for(let i=0;i<SEGS;i++){const s=BACK+i*STEP,o=i*4,a=o+SEGS*4,b=a+SEGS*4,t=Math.max(0,s),p=t/145-.6,amp=.19*t;
      const x=amp*Math.sin(p),y=.30*t+13*Math.sin(t/120),dx=s>0?.19*Math.sin(p)+amp/145*Math.cos(p):0,dy=s>0?.30+13/120*Math.cos(t/120):0;
      const tx=dx*bent,ty=dy*bent,l=Math.hypot(tx,ty,1),nx=tx/l,ny=ty/l,nz=-1/l,ux=-Math.sin(turn),uy=Math.cos(turn),dot=ux*nx+uy*ny,xx=ux-nx*dot,yy=uy-ny*dot,zz=-nz*dot,ul=Math.hypot(xx,yy,zz);
      const peel=ease((open-sat(t/740)*2.4)/4);way[o]=x*bent;way[o+1]=y*bent;way[o+2]=-s;way[o+3]=mix(1/R,.13/R,peel);
      way[a]=nx;way[a+1]=ny;way[a+2]=nz;way[a+3]=mix(1,mix(.27,.14,soft(t/560)),bent);way[b]=xx/ul;way[b+1]=yy/ul;way[b+2]=zz/ul}
    tWay.needsUpdate=true;return bent}

  let T = 0, roll = 0, turned = LEAN, was = false, since = -1, tipFrom = 0, s = QUAY, v = 0, open = 0, low = 0, lit = .5, glow = 0, entered = false, out1 = false, gone = 0, seenOwn=0, insideAge=0 // out1: the sea is coming back round her; gone: for how long
  const spot = new THREE.Vector3(), goal = new THREE.Vector3(), gaze = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), saveEye=new THREE.Vector3(), keepQ=new THREE.Quaternion(), fitQ=new THREE.Quaternion(), fitM=new THREE.Matrix4(), corner=new THREE.Vector3(), lo=new THREE.Vector3(), hi=new THREE.Vector3(), invQ=new THREE.Quaternion()
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1 ? 52 : 60; eye.updateProjectionMatrix(); u.uPx.value = h / 2 / Math.tan(eye.fov * Math.PI / 360) }
  let mine = null
  const step = ({dt, music: m, her: h}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after), on = m.release > .15
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); glow += (full - glow) * Math.min(1, dt * .8); lit += (.20 + .08 * sat(m.level) + .10 * full - lit) * Math.min(1, dt * .9)
    if (on && !was && since < 0) { since = 0; tipFrom = turned } was = on
    if (since < 0) { turned = LEAN + .025*Math.sin(T*.17) } else { since += dt; turned = tipFrom + TIP * (ease(since / 3) + 2 * soft(since / 3)) / 3 }
    // A house whose middle passes the gate's cut is gone at once. So the town glides only while she is inside: seen from without it stands, before and after.
    // The quiet glide runs out by itself before the release
    const want = since < 0 ? (START - s) * .035 * (entered || !site.stay) : mix(2, 14, soft((since - 1.2) / 3)) * mix(.45, 1, full); v += ((out1 ? 0 : want) - v) * Math.min(1, dt * 1.6); if (roll >= 1) v = 0; s += v * dt; u.uS.value = s
    if(since>.7)open=Math.min(6.6,open+dt*2.7)
    if (out1) { if(gone>=OUT-1e-6)gone+=dt; roll=soft((gone-.6)/1.8) } // as long as she is inside the town stays unrolled, in some songs for half a minute. When the sea comes back round her it rolls itself up, and the whole wheel stands behind her
    const back = out1?soft((gone-.6)/1.8):0 // by then the eye has gone back before the gate, so that the wheel closes in front of her and not round her
    const shut = ease(roll), openNow = open * (1 - shut), bent = lay(turned, openNow, .25 * Math.sin(T * .07)), wide = soft((openNow - .2) / 4.2); lastBase = s - 50 * back * (1 - shut); if (!out1) settle(lastBase, wide < .5 ? mix(CAP, 350, seeOpen * seeOpen) + PITCH : 690)
    if(entered&&since<0)insideAge+=dt;u.uChase.value=since>=0?1:soft(insideAge/6);u.uFloat.value=Math.max(0,since); u.uOpen.value = wide; u.uT.value = T; u.uLow.value = low; u.uLit.value = lit; u.uGlow.value = glow * .5
    for (const x of adrift) x.visible = since>=7.95&&wide>.006;walkers.visible=!out1||gone<2.4;
    if(!out1){site.box[2]=-58;site.box[4]=28} // stable approach bounds before the departure fit

    // the eye: a little under the middle, just behind the gate, and it rises through it as we fall upward. While it stays, at the end it comes back
    // out of the gate and up, so the unrolled ribbon is left standing in the sea before it
    const rise=since<0?0:soft((since-2)/3.2), y=mix(-32,-12,rise)+3*soft((since-3)/13)
    eye.position.set(.6 * Math.sin(T * .11) * SC * (1 - shut), mix((y + .5 * Math.sin(T * .17)) * SC, 7 + 1.2 * Math.sin(T * .13), shut), mix(0, 145, shut)) // as it rolls up the whole wheel comes to stand before her, with dark sea round it
    const dip=mix(-.035,.065,rise); gaze.set(.02 * Math.sin(T * .09) * SC, dip * SC, -SC).add(eye.position); gaze.lerp(goal.set(7, .8, -16), shut); eye.up.copy(UP); eye.lookAt(gaze)
    {const lift=wide;clock.position.set(mix(0,-22,lift),mix(-1,18,lift),mix(-43,-82,lift));const cs=mix(.56,.36,lift);clock.scale.setScalar(cs);clock.rotation.set(0,.22*lift,0);hourHand.position.copy(clock.position);hourHand.scale.setScalar(cs);hourHand.rotation.set(0,.22*lift,-T*Math.PI/360-2.1);minuteHand.position.copy(clock.position);minuteHand.scale.setScalar(cs);minuteHand.rotation.set(0,.22*lift,-T*Math.PI/60)}
    by.set(0,mix(-18,-8,wide),mix(-15,-20,wide)); her.step(h, eye, dt); const quarter = mix(1, .25, wide); u.uHerLight.value.x *= quarter; u.uHerLight.value.y *= quarter; u.uHerLight.value.z *= quarter
    mine=1-wide;u.uCut.value.set(wide<.5?FRONT:BACK,wide<.5?350:690);groundRange();u.uOwn.value=u.uPlace.value=1;sky.visible=true;cap.visible=false;rimMat.uniforms.uFade.value=1-wide;rimMat.depthWrite=wide<.996;rimMesh.visible=wide<.996
    { const i = HERE + Math.round(mix(330, 400, wide) / STEP); goal.set(way[i * 4] * SC, way[i * 4 + 1] * SC, way[i * 4 + 2] * SC).sub(eye.position).normalize(); spot.set(.10, .10, -1).normalize(); u.uFar.value.copy(goal).lerp(spot, wide).normalize() }
    {const lift=soft((since-2)/3.2),drift=soft((since-5)/11);u.uCanopy.value=soft((since-.3)/1.7);who.position.set(mix(-2.0,-3.3,lift)+.55*Math.sin(T*.24)*lift,mix(-22.2,y*SC+2.2+drift*2.1,lift),mix(-17,-21-5*drift,lift));who.scale.setScalar(mix(.65,.82,lift));who.rotation.set(.08*lift*Math.sin(T*.27),.22*lift*Math.sin(T*.19),.08*lift*Math.sin(T*.33));if(shut>0){who.position.lerp(goal.set(5,28,-8),shut);who.scale.setScalar(mix(.82,.45,shut))}}
    if (out1) leaveRoom(seeOpen, mine); else { sky.material.uniforms.uPlace.value = 1; sky.material.uniforms.uGlow.value = u.uGlow.value }; eye.updateMatrixWorld() }
  // as a place in the sea: the barrel's open end is the gate, its walls are the ground strip cut to the barrel, and its sky and the far towns
  // grow only as the place opens. Her light is hers outside and the world's inside, as in the organ
  // The room is still solid while the wheel curls. Only after its cap and rim are solid does its dark sky go.
  // Do not use the stage's fading open for the exit cut or cap: that is only the approach reveal.
  const leaveRoom = (open, barrel) => {
    const shut = ease(roll), from = out1 ? mix(BACK, FRONT, shut) : barrel > .5 ? FRONT : -1e4,
      to = out1 ? mix(690, CAP, shut) : barrel > .5 ? mix(CAP, 350, open * open) : 690
    u.uCut.value.set(from, to); groundRange(); shrinks = out1 ? 40 * (1 - roll) : 0; settle(lastBase, !out1 && barrel <= .5 ? 690 : to + PITCH)
    const a = out1 ? soft((gone - 1.8) / .6) : (1 - open) * barrel
    capMat.uniforms.uCut.value.set(out1 ? to : -1e4, 1e4) // the closing end disc follows the very same cut, not a separate plane
    capMat.uniforms.uFade.value = a; cap.visible = a > .01; capMat.depthWrite = a > .004
    const room = out1 ? 1 - soft((gone - 1.8) / 1.2) : open
    sky.material.uniforms.uPlace.value = room; sky.material.uniforms.uGlow.value = u.uGlow.value
    sky.visible = room > 0; sky.renderOrder = out1 ? -1 : 5
  }
  const site = {gate: [0, 0, 6], box: [-24.5, -24.5, -58, 24.5, 28, 6], glow: 0, stay: true, // the clock in the hub is the gate's own light
    see(e, own, open, she) {
      if (mine===null)return;if(she){if(!out1&&since>5&&own<seenOwn-1e-5&&seenOwn>.5)out1=true;seenOwn=own;if(own>.9)entered=true}
      if(out1&&own<1){gone=Math.max(gone,OUT*(.5-Math.sin(Math.asin(2*own-1)/3)));const k=soft((gone-.6)/1.8),M=e.projectionMatrix.elements;saveEye.copy(e.position);keepQ.copy(e.quaternion);const fit=Math.max(24.5*Math.abs(M[0])/.72,29*Math.abs(M[5])/.43);e.position.z+=Math.max(0,fit-e.position.z)*k;goal.set(7,1,-16);fitQ.setFromRotationMatrix(fitM.lookAt(e.position,goal,UP));e.quaternion.slerp(fitQ,k);e.updateMatrixWorld();invQ.copy(e.quaternion).invert();keepQ.multiply(invQ);lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity);for(let i=0;i<8;i++){corner.set(i&1?25:-25,i&2?30:-25,i&4?6:-50).sub(e.position).applyQuaternion(keepQ).add(saveEye);lo.min(corner);hi.max(corner)}site.box[0]=lo.x;site.box[1]=lo.y;site.box[2]=lo.z;site.box[3]=hi.x;site.box[4]=hi.y;site.box[5]=hi.z}
      seeOpen=open;u.uOwn.value=own;u.uPlace.value=open;leaveRoom(open,mine) // solid while they roll away: no see-through towns
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  yield "ready"; frame(width, height); step({dt: 0, music: {}}); yield "ready"
  return {scene, eye, step, resize: frame, place: site, dispose() { for (const x of kept) x.dispose() }}
}
