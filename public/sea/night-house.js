// A house without an end, by night in the snow: behind every window somebody is alone with their evening. On the release all of them dance, and the house comes
// apart into its rooms, which float round us like lanterns; somebody steps over from the next room to the one who was alone.
// As a place in the sea it stands at about half its old size, a stone house with a roof and chimneys behind the front of rooms, a forecourt and a carriage arch before it, and a rock foot below: she swims in by the arch,
// the eye begins behind it looking at the great room and drifts to where it always stood, and her light falls on the stone and on the people. Afterwards the rooms come home one after another, far to near, and the house stands whole again, the dancing pair still turning in its window.
import {FLOOR, LIVES, cloth, court, panes, pipes, props, rails, shell, sillcat, wings} from "./night-house-kit.js"
import {CLOTH, FOLK, SHELL_IN, SHELL_OUT, SKY, SNOWLANTERN, THINGS, WIDE, WINGPANE} from "./night-house-shaders.js"
import {createHer} from "./night-her.js"
import {OUT} from "./night-place.js"
import {sharing} from "./night-join.js"
import * as P from "./night-house-place.js"
import {JOINTS, RHX, RHY, RHZ, between, body, dance, bit, figure, foot, grasp, hand, head, pair, pose, solve, sway} from "./night-house-people.js"
import {WHO, live} from "./night-house-lives.js"
export const about = {name: "house", says: "a house without an end comes apart into its lit rooms, and everybody in them dances"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k, {sin, cos, hypot, PI} = Math
const CW = 3, CH = 3.2, WEST = -10, EAST = 11, LOW = -7, HIGH = 6, GREAT = 1.25, VARIANTS = 3, AIM = -.36, RISE = .36, S = .52 // a cell; how far the rooms go; the great room's size; poses of each life; how the front stands to us; how far the lens is shifted; the whole house at about half, 34 m wide and 47 m from chimney to rock foot, whole in the picture from 130 m
export function* create({THREE, random, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .3, 900), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  // ---- the rooms
  const rooms = []; { const cats = [], last = {}
    const lives = ["piano", "wash", "stars", "cat", "sleepless", "table", "iron", "cello", "bath", "easel", "tea"]
    // near the great one each has its place; the rest is drawn by lot, never the same beside itself
    const set = {"2,0": ["easel", 4], "2,1": ["cello", 1], "0,1": ["piano", 0], "1,1": ["stars", 1], "-1,0": ["table", 1], "-1,1": ["wash", 0], "0,-1": ["iron", 2], "1,-1": ["cat", 0], "2,-1": ["bath", 3], "-1,-1": ["sleepless", 0], "0,2": ["bath", 1], "1,2": ["table", 0], "2,2": ["iron", 0], "-1,2": ["cello", 2], "3,0": ["wash", 1], "3,1": ["tea", 0]}
    for (let r = LOW; r <= HIGH; r++) { for (let c = WEST; c <= EAST; c++) { if (r === 0 && c === 1) continue; const great = r === 0 && c === 0, own = set[c + "," + r], lots = lives.filter(l => l !== last[c] && l !== last.left), life = great ? "alone" : own ? own[0] : lots[Math.floor(rnd() * lots.length)]; last[c] = last.left = life
      const seed = great ? .05 : rnd(), h = rnd(), m = {c, r, great, life, v: great ? 0 : Math.floor(rnd() * VARIANTS), seed, hue: great ? 1 : own ? own[1] : h < .42 ? 0 : h < .72 ? 1 : h < .84 ? 4 : h < .93 ? 2 : 3, home: [great ? CW : c * CW + CW / 2, r * CH, great ? .55 : 0].map(v => v * S), s: (great ? GREAT : 1) * S, hw: great ? CW / GREAT : CW / 2, hh: great ? CH / GREAT : CH, arch: great ? .0 : ((c % 3) + 3) % 3 === 1 ? 1 : 0, rail: !great && rnd() < .17, ice: great ? 0 : rnd(), cat: !great && (life === "cat" || rnd() < .08), pipe: !great && ((c % 4) + 4) % 4 === 3}
      m.ww = great ? 1.38 : .74 + .05 * (((r % 2) + 2) % 2); m.sill = great ? .36 : m.rail ? FLOOR + .03 : .50 + .06 * (((c % 2) + 2) % 2); m.top = great ? 2.22 : 2.62
      m.lamp = great ? [.45, 2.0, -1.9] : [(seed - .5) * .9, 2.32, -1.7 - .4 * rnd()]; m.lit = rnd() < .60 || !!own || great ? 1 : 0; if (r === -2 && (c === 0 || c === 1)) m.lit = 0; /* behind our companion it stays dark */ m.now = m.lit; m.wait = 0; m.a = [(rnd() - .5) * 1.15, (rnd() - .5) * .5, (rnd() - .5) * .32, rnd() * 6.28]; m.way = new Float32Array(3); m.p = new THREE.Vector3(); m.q = new THREE.Quaternion(); m.open = 0; m.i = rooms.length; rooms.push(m) } yield "rooms" } }
  const N = rooms.length, GR = rooms.find(m => m.great), NB = rooms.find(m => m.c === 2 && m.r === 0), EXTRA = 2, /* one row for who steps over, one for the court */ table = new Float32Array((N + EXTRA) * WIDE * 4), tRoom = keep(new THREE.DataTexture(table, WIDE, N + EXTRA, THREE.RGBAFormat, THREE.FloatType))
  const ROWS = LIVES.length * VARIANTS * 2 + 1, joints = new Float32Array(ROWS * JOINTS * 4), tPose = keep(new THREE.DataTexture(joints, JOINTS, ROWS, THREE.RGBAFormat, THREE.FloatType)), rowOf = (life, v, k) => (LIVES.indexOf(life) * VARIANTS + v) * 2 + k, LAST = ROWS - 1
  const write = (i, k, a, b, c, d) => { const n = (i * WIDE + k) * 4; table[n] = a; table[n + 1] = b; table[n + 2] = c; table[n + 3] = d }
  const by = new THREE.Vector3(2.4, 1.2, 5.5), her = createHer(THREE, {by, reach: 4}) // she hangs before the great window; in the great picture, before the floating rooms
  const u = Object.fromEntries(Object.entries({tRoom,tPose,uTown:0,uTownReturn:0,uTownT:0,uTownShift:new THREE.Vector3(),uT: 0, uWide: 0, uOwn: 1, uOpen: 1, uFar: 60, uPx: 800, uGlow: 0, uFall: new THREE.Vector3(), uBox: new THREE.Vector3(26, 24, 15)}).map(([k, value]) => [k, {value}])); Object.assign(u, her.u)
  const shade = ([vertexShader, fragmentShader], more, own) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more})), ADD = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  const put = (g, m, order = 0, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }
  const lists = [], many = (g, m, order, most, size, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); g.instanceCount = 0; const l = {g, a, size, n: 0, mesh: put(g, m, order)}; lists.push(l); return l }
  const add = (l, a, b, c, d) => { const o = l.a.array, n = l.n++ * l.size; if (n >= o.length) { l.n--; return } o[n] = a; if (l.size > 1) { o[n + 1] = b; o[n + 2] = c; o[n + 3] = d } }
  // ---- what is drawn
  const skyMesh = put(new THREE.PlaneGeometry(2, 2), shade(SKY, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), -10)
  { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 520; i++) { if (i % 128 === 127) yield "lanterns"; const d = 75 + 260 * Math.pow(rnd(), 1.2), x = (rnd() * 2 - 1) * .95, y = (rnd() * 2 - 1) * .68; const seed=rnd(); if(i<N-28){const yaw=-AIM,side=x*d*.27;a.push(-sin(yaw)*d+cos(yaw)*side,y*d*.68,-cos(yaw)*d-sin(yaw)*side,seed)} } g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 4)); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.length / 4 * 3), 3)); var far = put(g, shade(SNOWLANTERN, ADD, {uKind: {value: 1}}), -9, THREE.Points) }
  const shellMat=shade(SHELL_OUT,{transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}),draped = shade(CLOTH, {transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), D = {}
  D.shellIn = many(shell(THREE, true, "in"), shellMat, 0, N, 1, "iR"); yield "shell"; D.plainShellIn = many(shell(THREE, false, "in"), shellMat, 0, N, 1, "iR"); yield "shell"; D.shellOut = many(shell(THREE, true, "out"), shellMat, 0, N, 1, "iR"); yield "shell"; D.plainShellOut = many(shell(THREE, false, "out"), shellMat, 0, N, 1, "iR"); yield "shell"
  D.court = many(court(THREE), shellMat, 0, 1, 1, "iR"); yield "court"; D.wings = many(wings(THREE), shade(WINGPANE,{transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},{uPane:{value:0}}), 1, N, 1, "iR"); yield "wings"
  D.cloth = many(cloth(THREE), draped, 6, N, 1, "iR"); yield "cloth"; D.plainCloth = many(cloth(THREE, false), draped, 6, N, 1, "iR"); yield "cloth"; D.panes = many(panes(THREE), shade(WINGPANE, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, {uPane: {value: 1}}), 7, N, 1, "iR"); yield "panes"
  const things = shade(THINGS, {}, {uHang: {value: 0}}), hang = k => shade(THINGS, {}, {uHang: {value: k}}), goods = {}
  for (const k of LIVES) { yield "things"; goods[k] = many(props[k](THREE), things, 1, k === "alone" ? 1 : 60, 1, "iR") } yield "things"; D.common = many(props.common(THREE), things, 1, N, 1, "iR"); yield "things"; D.plainCommon = many(props.common(THREE, false), things, 1, N, 1, "iR"); yield "things"; D.lamp = many(props.lamp(THREE), hang(1), 1, N, 1, "iR"); yield "things"; D.plainLamp = many(props.lamp(THREE, false), hang(1), 1, N, 1, "iR"); yield "things"; D.rails = many(rails(THREE), hang(-1), 1, 70, 1, "iR"); yield "things"; D.pipes = many(pipes(THREE), hang(-2), 1, 90, 1, "iR"); yield "things"; D.cats = many(sillcat(THREE), hang(-3), 1, 70, 1, "iR")
  const folk = shade(FOLK); D.near = many(figure(THREE, true), folk, 2, 48, 4, "iF"); yield "folk"; D.far = many(figure(THREE, false), folk, 2, 420, 4, "iF"); yield "folk"; D.tiny = many(figure(THREE, false, true), folk, 2, 420, 4, "iF"); yield "folk"
  { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 900 * 4; i++) { a.push(rnd()); if (i % 512 === 511) yield "snow" } g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 4)); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(2700), 3)); var snowMesh = put(g, shade(SNOWLANTERN, ADD, {uKind: {value: 0}}), 9, THREE.Points) }

  const interior=scene.children.slice(),townMat=shade([P.TOWN_V,P.TOWN_F],{transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}),town=put(yield* P.town(THREE),townMat,-5)
  town.visible=false;yield* sharing([skyMesh.material,townMat]);const smokeMat=keep(townMat.clone());smokeMat.uniforms=townMat.uniforms;smokeMat.depthWrite=false;const smoke=put(P.smoke(THREE),smokeMat,8),hall=put(P.hall(THREE),smokeMat,5);smoke.visible=hall.visible=false;yield "the town house"
  write(N + 1, 0, 0, 0, 0, S); write(N + 1, 1, 0, 0, 0, 1); write(N + 1, 2, 1, 0, 0, .37); write(N + 1, 3, 3, 4, 15, 0); write(N + 1, 4, 0, 0, 3.125, 0); write(N + 1, 5, -1.875, 6.875, 0, 0); write(N + 1, 6, 1, 0, 0, 0) // the court: its gate is the window its stone is lit round
  // ---- where the eye hangs, and where each room goes when the house lets go
  const START = new THREE.Vector3(8.5, 2.0, 14.4).multiplyScalar(S), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, "YXZ"), view = new THREE.Matrix4(), ball = new THREE.Sphere(), sight = new THREE.Frustum(), lensSight = new THREE.Frustum(), lensView = new THREE.Matrix4()
  const AHEAD = new THREE.Vector3(), SIDEWAYS = new THREE.Vector3()
  let tv=0,th=0; const places = () => { tv = Math.tan(eye.fov * PI / 360); th = tv * eye.aspect; const yaw = -AIM; AHEAD.set(-sin(yaw), 0, -cos(yaw)); SIDEWAYS.set(cos(yaw), 0, -sin(yaw)); let k = 0
    // A loose procession around one hero, in screen coordinates. The great room is closest.
    const front = [[-.62,.70,34],[.47,.83,38],[-.72,-.08,31],[.66,-.20,32],[-.42,-.57,14],[.36,-.69,15]], taken = new Set()
    const small=[]
    for(let i=0;i<20;i++){const a=.76+i*.61,r=.64+i*.014;small.push([-.05+.87*r*cos(a),.20+.77*r*sin(a),53+i*3])}
    for(const m of rooms){m.tier=3;m.spot=null}
    const seen = rooms.map(m => { v1.set(...m.home).sub(START); v1.y += m.hh * m.s / 2; const z = Math.max(1, v1.dot(AHEAD)); return {m, x: v1.dot(SIDEWAYS) / z / th, y: v1.y / z / tv + RISE} })
    const nears=seen.filter(a=>Math.abs(a.m.r)<=4&&Math.abs(a.m.c)<=5),middles=seen.filter(a=>Math.abs(a.m.r)<=6&&Math.abs(a.m.c)<=8)
    const choose=(arr,tier)=>{for (const [x,y,z] of arr) {let best=null,d=1e9;for(const a of tier===1?nears:middles){if(a.m.great||a.m===NB||taken.has(a.m)||(tier===1&&(WHO[a.m.life].who.length!==1||a.m.v===1)))continue;const e=hypot((a.x-x)*.8,a.y-y);if(e<d){d=e;best=a.m}}if(best){taken.add(best);best.spot=[x,y,z];best.tier=tier}}}
    choose(front,1);choose(small,2)
    GR.tier=0;GR.spot=[-.20,.37,22];NB.tier=0;NB.spot=[.68,.40,34]
    for(const {m} of seen){let X,Y,Z;if(m.spot){[X,Y,Z]=m.spot}else{k++;X=((k*.7548777)%1*2-1)*.82;Y=((k*.5698403)%1*2-1)*.78;Z=135+45*m.seed}
      m.way[0]=START.x+AHEAD.x*Z*S+SIDEWAYS.x*X*Z*S*th;m.way[1]=START.y+(Y-RISE)*Z*S*tv-m.hh*m.s/2;m.way[2]=START.z+AHEAD.z*Z*S+SIDEWAYS.z*X*Z*S*th}}
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -RISE; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); // the lens is shifted up, as for a picture of a house: its lines stay upright
    u.uPx.value = h / 2 / Math.tan(eye.fov * PI / 360); places() }
  // The real town house is a separate bounded exterior. Keep all the original floating rooms and dancers as the inside.
  let ownStored=1,openStored=1,entered=false,entryK=0,mineFar=60*S,gone=-1,seenOwn=0,ready=false
  const lensPos=new THREE.Vector3(),ENTRY=new THREE.Vector3(3*S,2.5*S,5.34),ENTRY_LOOK=new THREE.Vector3(3*S,2.5*S,0)
  const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TOWN_BOX=P.BOX,BACK=96,aim=V3(P.X,17,1),before=V3(),corner=V3(),min=V3(),max=V3(),lit=V3(),seenP=V3(),townShift=u.uTownShift.value,returnShift=V3(),sideDir=V3(),upDir=V3(),turn0=new THREE.Quaternion(),turn1=new THREE.Quaternion(),up=V3(0,1,0),matrix=new THREE.Matrix4(),smooth=(a,b,x)=>soft((x-a)/(b-a)),flyEase=(a,b,x)=>ease((x-a)/(b-a))
  const site={gate:P.GATE.slice(),box:P.SNOW_BOX.slice(),stay:true,
    see(e,own,open,she){if(!ready)return;const mine=own<1
      if(she){if(mine&&gone<0&&since>=0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
      if(mine&&gone>=0){/* inverse of the stage's smooth(0,OUT,age), not the song clock */ const age=OUT*(.5-sin(Math.asin(2*own-1)/3));gone=Math.max(gone,age)}
      let dx=0,dy=0,dz=0
      if(mine&&gone>=0){const fly=flyEase(.6,2.4,gone),hold=smooth(.3,2.4,gone)*(1-smooth(7.2,10.4,gone)),face=smooth(.35,2.0,gone)*(1-smooth(9,10.4,gone)),M=e.projectionMatrix.elements
        before.copy(e.position);turn0.copy(e.quaternion);const fit=TOWN_BOX[5]+(TOWN_BOX[3]-TOWN_BOX[0])*.5*Math.abs(M[0])/.72
        dx=-(before.x-P.X)*hold;dy=5*fly;dz=Math.max(BACK*fly,(fit-before.z)*smooth(.6,2.4,gone)*face);e.position.set(before.x+dx,before.y+dy,before.z+dz)
        aim.x=P.X+6.8*face;turn1.setFromRotationMatrix(matrix.lookAt(e.position,aim,up));e.quaternion.slerp(turn1,face);M[8]*=1-face;M[9]*=1-face;e.projectionMatrixInverse.copy(e.projectionMatrix).invert();e.updateMatrixWorld()
        // One distant house fades in after departure. Bring its position home as the lens retreats.
        const depth=125; sideDir.set(1,0,0).applyQuaternion(e.quaternion);upDir.set(0,1,0).applyQuaternion(e.quaternion)
        townShift.set(0,0,-depth).applyQuaternion(e.quaternion).add(e.position).addScaledVector(sideDir,-.12*depth/Math.abs(M[0])).addScaledVector(upDir,-.08*depth/Math.abs(M[5])).sub(aim)
        townShift.x+=aim.x-P.X;townShift.multiplyScalar(1-smooth(.6,2.4,gone));returnShift.copy(townShift)
        turn1.copy(e.quaternion).invert();turn0.multiply(turn1);min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity)
        for(let i=0;i<8;i++){corner.set(P.SNOW_BOX[i&1?3:0],P.SNOW_BOX[i&2?4:1],P.SNOW_BOX[i&4?5:2]).add(townShift).sub(e.position).applyQuaternion(turn0).add(before);min.min(corner);max.max(corner)}
        site.box[0]=min.x;site.box[1]=min.y;site.box[2]=min.z;site.box[3]=max.x;site.box[4]=max.y;site.box[5]=max.z}
      const back=mine&&gone>=0,close=back?smooth(1.9,2.7,gone):0,room=back?1-close:open;if(!back)townShift.set(0,0,0)
      // The entrance stands intact; on departure the existing exterior fades in over 1.5 seconds.
      const ext=back?smooth(0,1.5,gone):mine&&e.position.z>5.6?1:0
      u.uTown.value=ext;u.uTownReturn.value=back?1:0;town.visible=hall.visible=ext>.002;smoke.visible=ext>.002&&!back
      u.uOwn.value=own;u.uOpen.value=room;u.uFar.value=mix(340,mineFar,own*room);skyMesh.visible=snowMesh.visible=room>.01;far.visible=room>.01&&wide>.02
      for(const l of lists)l.mesh.visible=room>.01&&l.n>0
      if(she){ownStored=own;openStored=open;lensPos.copy(e.position);lensSight.setFromProjectionMatrix(lensView.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse));seenP.copy(she);seenP.x+=dx;seenP.y+=dy;seenP.z+=dz;seenP.lerp(her.at,own)}else seenP.copy(her.at)
      const c=u.uHerAt.value,l=u.uHerLight.value;c.set(seenP.x,seenP.y,seenP.z,mix(1.15,her.radius,own));l.set(lit.x,lit.y,lit.z,1/(Math.max(.05,c.w)*her.reach)**2)
    }}

  // ---- bodies
  const A = pose(), B = pose(), C = pose(), E = pose(), cast = []
  for (const life of LIVES) { yield "cast"; for (let v = 0; v < VARIANTS; v++) { const w = WHO[life]; cast.push({life, v, n: w.who.length, sizes: w.who.map(x => x[1]), floor: w.floor, style: {verve: .85 + .3 * rnd(), mirror: (v & 1) === 1, child: w.who[0][1] < .8}, wait: .1 + .22 * v + .2 * rnd(), ready: .15 + .6 * rnd(), phase: rnd(), guest: w.who.length === 1 && v !== 1 && life !== "alone", comes: 1.2 + 4.5 * rnd(), here: 0, wears: [bit.skirt | bit.slim | bit.bun, 0, bit.hat, bit.skirt | bit.slim | bit.long][Math.floor(rnd() * 4)]}) } }
  let T = 0, q = 0, beat = 0, gap = .6, sinceBeat = 9, was = false, since = -1, joy = 0, wide = 0, falling = false, low = 0, build = 0, still = 0, fall = 0, drift = 0, toggle = 3, ring = 0, full = 0, company = 0, rest = 0
  const act = () => { if(since>=12&&settleBeat===null)settleBeat=beat; const castBeat=mix(beat,settleBeat??beat,soft((since-12)/3)),pulse = Math.exp(-((beat % 1 + 1) % 1) * 3.2)
    for (const c of cast) { if (c.life === "alone") continue; A[31] = E[31] = c.sizes[0]; B[31] = C[31] = c.sizes[1] ?? 1; const join = soft((build - c.ready) / .2) * (1 - still), k = since < 0 ? 0 : soft((since - 7.8 - c.phase*2.8 - c.wait) / .75) * (1 - soft((c.home ?? 0))), calm = k * joyful
      const r0 = rowOf(c.life, c.v, 0); live(c.life, c.v, q, pulse * join, A, B); A[9] -= .30 * still; const listen=soft((since-3.6)/1.2)*(1-soft((since-7)/1.4)); if(listen>.001)head(A,.13*listen,-.12*listen,.06*listen); if (c.n > 1) B[9] -= .30 * still; const [x, z, face] = c.floor
      if (calm > .001) { if (c.n > 1) { pair(E, C, castBeat, x, z, c.phase * 6) } else dance(E, castBeat, x, z, face + (c.phase - .5) * .5, c.style); between(A, A, E, calm); if (c.n > 1) between(B, B, C, calm) }
      if (c.guest && since >= 0) { // somebody comes through the snow from another room, and stays
        const start=7.2+.55*c.comes,t = (since - start) / 1.9, come = ease(t), up = sin(PI * sat(t)), by = soft((since - start - 1.7) / .9) * joyful; B[31] = C[31] = 1; const sx = c.v ? -1 : 1, gx = mix(sx * 7.5, x + sx * .62, come), gz = mix(5.5, z + .05, come)
        body(B, gx, gz, mix(-sx * 1.5, -sx * .9, come), .02 - 1.3 * up * (1 - come * .6), .25 * up, -.05, .05); foot(B, 0, .10, .42 * up, .25 * up + 1.3 * up * (1 - come * .6)); foot(B, 1, -.10, -.50 * up, .34 * up + 1.3 * up * (1 - come * .6)); head(B, .1, -.05 - .1 * up, .06 * sin(q * .6)); hand(B, 0, mix(.16, .52, up), mix(-.24, .22, up), mix(.16, .12, up), .5); hand(B, 1, mix(-.16, -.52, up), mix(-.24, .18, up), mix(.16, .10, up), .5); const size = soft(t * 3.5); c.here = size
        if (by > 0) { pair(E, C, castBeat, x, z, c.phase * 6); between(A, A, E, by); between(B, B, C, by) } B[31] = Math.max(.01, size); solve(B, joints, r0 + 1) }
      solve(A, joints, r0); if (c.n > 1) solve(B, joints, r0 + 1) } }
  let joyful = 0, settleBeat = null
  const lone = () => { // the one at the great window, and who comes to them
    A[31] = E[31] = 1; B[31] = C[31] = 1.03; live("alone", 0, q, 0, A, B); const t = since < 0 ? 0 : Math.max(0,since-3.7), meet = soft((t - 1.0) / 1.5), go = company > 0 ? 1 : ease((t - .9) / 1.9), dancing = company > 0 ? 1 : soft((t - 4.0) / 1.3)
    if (t > .2 || company) { // turns to the side where somebody comes, and holds out a hand
      body(E, mix(-.10, .0, meet), mix(-.72, -.80, meet), mix(-.6, 1.15, meet), .015, .03 * meet, -.03, .03, .1 * meet); foot(E, 0, .11, .06); foot(E, 1, -.11, -.05); head(E, .15 * meet, -.04, .10); hand(E, 1, -.12, -.16, .20, .2); grasp(E, 0, mix(.05, .46, meet), mix(1.05, 1.16, meet), mix(-.5, -.66, meet), .3); between(A, A, E, soft((t - .2) / .9) + (company ? 1 : 0) > 1 ? 1 : company ? 1 : soft((t - .2) / .9)) }
    // the other one: at the easel until the release, then over the gap in one long step
    live("easel", NB.v, q, 0, B, C); if (t > 0) { const leap = sin(PI * soft((go - .25) / .55)), walk = go * 7; body(C, mix(-.55, .86, go), -.72, -PI / 2 + .25 * (1 - leap), .03, .10 + .10 * leap, 0, .02, .1 * sin(walk)); foot(C, 0, .09, .30 * sin(walk) + .28 * leap, .04 * Math.max(0, cos(walk)) + .16 * leap); foot(C, 1, -.09, -.30 * sin(walk) - .30 * leap, .04 * Math.max(0, -cos(walk)) + .14 * leap); head(C, 0, -.03, 0); hand(C, 1, -.28, -.12 + .25 * leap, mix(.16, .30, meet), .5); const reach = soft((go - .5) / .5); hand(C, 0, mix(.30, .16, reach), mix(-.2, -.12, reach), mix(.15, .42, reach), .3)
      if (go > .75) { const r = soft((go - .75) / .25); C[RHX] = mix(C[RHX], .46, r); C[RHY] = mix(C[RHY], 1.16, r); C[RHZ] = mix(C[RHZ], -.66, r) } between(B, B, C, soft(t / .7)) }
    if (dancing > .001) { pair(C, E, beat, .15, -.95, -1.2, .29); between(A, A, E, dancing); between(B, B, C, dancing) }
    if (rest > .001 && !site.stay) { const w = sin(T * .5) * .02, lean = soft(rest / 2.6) // afterwards, if it does not stay: side by side at the window, one head on the other's shoulder; while it stays they go on dancing in their window
      body(C, -.15 + w, -.72, .22, .015, -.01, .075, .03); foot(C, 0, .09, .0); foot(C, 1, -.12, .07); head(C, -.05, .06 + w, .36); hand(C, 1, -.14, -.22, .17, .15); grasp(C, 0, .17, 1.04, -.60, .2); between(A, A, C, lean)
      body(C, .17 + w, -.80, -.16, .01, -.01, -.03, .02); foot(C, 0, .12, .05); foot(C, 1, -.09, -.01); head(C, .05, .03, -.17 - w); grasp(C, 1, -.34 + w, 1.16, -.88, .35); hand(C, 0, .20, -.34, .10, .2); between(B, B, C, lean) }
    solve(A, joints, rowOf("alone", 0, 0)); solve(B, joints, LAST); return go }

  const step = ({dt, music: m, her: h}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const on = m.release > .15; full = sat(m.after)
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); build += (sat(m.build) - build) * Math.min(1, dt * 2); still += ((since >= 0 ? 0 : sat((sat(m.gather) - .45) * 2.2)) - still) * Math.min(1, dt * 4); if ((on && !was || full > .5) && since < 0) { since = 0; beat = Math.round(beat / 8) * 8 } was = on
    // the beat as the house hears it: its own clock, drawn to the beats that come
    sinceBeat += dt; if (m.beat) { if (sinceBeat > .28 && sinceBeat < 1.3) { let g = sinceBeat; while (g < .44) g *= 2; while (g > .84) g /= 2; gap += (g - gap) * .35 } sinceBeat = 0; const off = beat - Math.round(beat); beat -= off * .3 } beat += dt / gap
    q += dt * (1 - .96 * still) * (.8 + .5 * sat(m.level)); fall += dt * (1 - .985 * still) * mix(.62, 1, full); if (since >= 0) since += dt
    if(gone>=0){if(gone>=OUT-1e-6)gone+=dt;falling=true} joyful += ((since >= 0 && (!falling || site.stay) ? 1 : 0) - joyful) * Math.min(1, dt * (falling && !site.stay ? .8 : 9)); if (since > 8.5) company = 1; if (falling) rest += dt // while it stays, everybody goes on dancing as the rooms come home
    wide = since < 0 ? 0 : falling ? Math.max(0, wide - dt / 3.5) : Math.min(1, wide + dt / 2.9); u.uT.value = T; u.uWide.value = soft(wide * 1.15); u.uGlow.value = .35 + .5 * wide; u.uFar.value = mineFar = mix(58, 105, soft(wide)) * S; u.uFall.value.set(-.32 * fall, -1.05 * fall, .10 * fall); far.visible = wide > .02 && openStored > .01; skyMesh.visible = snowMesh.visible = openStored > .01
    // the eye
    drift += dt * (since < 0 ? 0 : mix(.025, .06, soft((since - 1.5) / 3)) * (falling ? 0 : 1)); if (falling) drift *= Math.exp(-dt * .5); const near = 1.3 * soft(T / 26) * (1 - wide), less_ = less ? .3 : 1
    eye.position.copy(START).addScaledVector(AHEAD, (near + drift) * S).addScaledVector(SIDEWAYS, .35 * sin(T * .11) * less_ * S); eye.position.y += .25 * sin(T * .14) * S; eye.up.set(.02 * sin(T * .09), 1, 0); v1.copy(AHEAD).addScaledVector(SIDEWAYS, .012 * sin(T * .13)); v1.y += .004; v1.add(eye.position)
    if (ownStored > .5) entered = true; if (ownStored < .01) { entryK = 0; entered = false } else entryK = Math.min(1, entryK + dt / 8) // behind the gate at first, then the eye drifts to where it always stood
    const entry = ease(entryK); eye.position.lerpVectors(ENTRY, eye.position, entry); v1.lerpVectors(ENTRY_LOOK, v1, entry); eye.lookAt(v1); eye.updateMatrixWorld()
    by.set(mix(3 * S, START.x + AHEAD.x * 10 * S, soft(wide)), mix(1.5 * S, START.y + 2.5, soft(wide)), mix(6.875 * S, START.z + AHEAD.z * 10 * S, soft(wide))); her.reach = mix(4, 7, wide); her.step(h, eye, dt); const dim = mix(1, .25, soft(wide)); u.uHerLight.value.x *= dim; u.uHerLight.value.y *= dim; u.uHerLight.value.z *= dim;lit.set(u.uHerLight.value.x,u.uHerLight.value.y,u.uHerLight.value.z)
    let nearRoom = null; if (since < 0) { let best = 1e9; for (const m of rooms) { const d = (m.home[0] - her.at.x) ** 2 + (m.home[1] + 1.55 * m.s - her.at.y) ** 2 + (m.home[2] - her.at.z) ** 2; if (d < best) { best = d; nearRoom = m } } } // the window nearest her opens a crack on each stroke of her bell
    view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); sight.setFromProjectionMatrix(view)
    // now and then, in the quiet, somebody puts a light on or out
    toggle -= dt * (1 - still); if (toggle < 0 && since < 0) { toggle = 1.1 + 1.5 * (ring * .618 % 1); ring++; const m = rooms[Math.floor((ring * .7548777 % 1) * N)]; if (!m.great && Math.abs(m.c) + Math.abs(m.r) > 3 && !(m.r < 0 && m.c > -2 && m.c < 3)) m.lit = m.lit ? 0 : 1 }
    for (const l of lists) l.n = 0; if (gone < 0) { write(N + 1, 0, 0, since < 0 ? 0 : -16 * ease(since / 2.4), 0, S); add(D.court, N + 1) } // the snow sinks away under the rooms
    const turn=2*PI/180*Math.max(0,since-2)*(less?.3:1), tc=cos(turn),ts=sin(turn); const beatSway = sway(beat), swing = .065 * beatSway * joyful * (less ? .3 : 1), stir = since < 0 ? .075 * soft((build - .5) / .5) * (1 - still) * beatSway : 0, hopp = .16 * (.5 - .5 * Math.cos(beat * 2 * PI)) * joyful // the house feels the beat before it lets go, and its rooms dance as well
    for (const m of rooms) { const i = m.i, far2 = hypot(m.home[0] - 3 * S, m.home[1] + 1.6 * S), wave = Math.min(1.5, far2 * .085 / S); const tier=m.tier,settled=1-soft((since-12)/3),late=m.great?.85:m===NB?.65:tier===1?.35:0
      const end=2.4-(m.great?0:m===NB?.06:tier===1?.22:.42),home=gone<0?0:ease((gone-.12-late)/(end-.12-late));const dissolve=since<0?0:tier===3?ease((since-.35)/1.25):0
      m.into=(1-.999*dissolve)*(gone<0?1:1-.999*ease((gone-.8-late)/(end-.8-late)));if(tier===1&&m.spot[2]<18)m.into*=1-.35*soft((since-.3)/2)
      const delay=tier===0?.04:tier===1?.16+wave*.20:tier===2?.55+wave*.35:.45+wave*.30
      let o=since<0?0:soft((since-delay)/.75)*(1-.8*home);if(m===nearRoom)o=Math.min(1,o+her.pulse*.18)
      const go=(since<0?0:ease((since-delay)/2.25))*(1-home);m.homeK=home
      const warmth=soft((since-8-wave*1.8)/2.2),wish=since<0?m.lit*(m.dim??1):m.great?1.12:m===NB?.85:tier===1?mix(.78,1.04,cast[LIVES.indexOf(m.life)*VARIANTS+m.v].here):tier===2?mix(.26,.40,warmth):.10
      m.now+=Math.max(-dt*1.3,Math.min(dt*1.5,wish-m.now));m.open=o
      if(m!==NB){
        v2.set(m.home[0],m.home[1],m.home[2]);v1.set(m.way[0],m.way[1]+.20*S*sin(T*.31+m.a[3])*go*settled,m.way[2]);if(since>=0&&m.great){const k=1-.27*soft((since-3)/9)**1.8;v1.x=START.x+(v1.x-START.x)*k;v1.z=START.z+(v1.z-START.z)*k;v1.y=START.y+(v1.y+m.hh*m.s/2-START.y)*k-m.hh*m.s/2;v1.addScaledVector(SIDEWAYS,-.60*S*soft((since-4)/3)*(1-soft((since-9)/3)))}
        else if(since>=0&&(tier===1||tier===2)){const [x,y,z]=m.spot,xx=(x+.05)/.87,yy=(y-.20)/.77, X=-.05+(z<18?.71:.80)*(xx*tc-yy*ts), Y=.20+.71*(xx*ts+yy*tc);v1.set(START.x+AHEAD.x*z*S+SIDEWAYS.x*X*z*S*th,START.y+(Y-RISE)*z*S*tv-m.hh*m.s/2,START.z+AHEAD.z*z*S+SIDEWAYS.z*X*z*S*th)}
        const pitch=tier===1||tier===2?Math.max(-.19,Math.min(.19,Math.atan2(v1.y+m.hh*m.s/2-START.y,m.spot[2]*S))):0; e1.set(pitch+.022*sin(T*.23+m.a[3])*settled,-AIM+.035*sin(T*.17+m.a[3])*settled,.025*sin(T*.2+m.a[3]*2)*settled);q1.setFromEuler(e1);m.q.identity().slerp(q1,go);m.p.lerpVectors(v2,v1,go)
        if(home>0){const slot=m.great?4:((m.i*7)%11),col=slot%3,row=Math.floor(slot/3);v1.set(P.X+(col-1)*6.2,m.great?10.3:5.8+row*7.8,7.5).add(returnShift);m.p.lerp(v1,home)}
      }
      if (go > .01) { v2.copy(m.p).sub(eye.position); const d = hypot(v2.x, v2.z); if (d < 5) { if (d < .01) v2.set(1, 0, 0); else v2.multiplyScalar(1 / d); m.p.addScaledVector(v2, (5 - d) * go); e1.set(0, (5 - d) / 5 * .8 * go, 0); q1.setFromEuler(e1); m.q.premultiply(q1) } } // no wall through the lens: a room within 5 m of it turns and slips aside
      m.glow = m.now * (1 + .03 * sin(T * 1.7 + m.seed * 60)) * (m.great ? 1.12 : 1 - .22 * still) }
    { const g=GR,n=NB,depart=since<0?0:ease((since-.2)/2.25),meet=since<0?0:ease((since-4.0)/2.8)*(1-ease((since-9.1)/2.9)),home=n.homeK??0
      v2.set(n.home[0],n.home[1],n.home[2]);v1.set(n.way[0],n.way[1],n.way[2]);n.p.lerpVectors(v2,v1,depart)
      v1.set(CW/2+1.40+CW/2,-.12,-.15).multiplyScalar(S).applyQuaternion(g.q).add(g.p);n.p.lerp(v1,meet)
      if(home>0){v1.set(P.X+6.2,13.6,7.6).add(returnShift);n.p.lerp(v1,home)}
      e1.set(.02,-AIM+.03*sin(T*.24),.018);q1.setFromEuler(e1);n.q.identity().slerp(q1,depart*(1-home)) }
    const go = lone(); act()
    for (const m of rooms) { const i = m.i; write(i, 0, m.p.x, m.p.y, m.p.z, m.s * m.into); write(i, 1, m.q.x, m.q.y, m.q.z, m.q.w); write(i, 2, m.glow, m.open, m.hue, m.seed); write(i, 3, m.lamp[0], m.lamp[1], m.lamp[2], m.open * (.75 + .25 * sin(T * .9 + m.seed * 30)) * (1 - .35 * soft((since - 3) / 4))); write(i, 4, m.hw, m.hh, m.ww, m.arch); write(i, 5, m.sill, m.top, m.c * CW, m.r * CH); write(i, 6, ((m.r % 3) + 3) % 3 === 0 ? 1 : 0, 0, m.ice, m.open * (1.9 + .2 * sin(T * .8 + m.seed * 20)))
      if(since>=0&&m.into<.025)continue;ball.center.set(0, m.hh * m.s / 2, -1.65 * m.s).applyQuaternion(m.q).add(m.p); ball.radius = (m.great ? 4.6 : 3.1) * S; if (ownStored > .999) { if (!sight.intersectsSphere(ball)) continue }
      else if (openStored < .005 || m.into < .01) continue
      else if (gone < 0 && lensPos.z > 9.2) { const k = (8.3 - lensPos.z) / (ball.center.z - lensPos.z), x = lensPos.x + (ball.center.x - lensPos.x) * k - P.X, y = lensPos.y + (ball.center.y - lensPos.y) * k, r = ball.radius * k + .5; if (Math.abs(x) > 3 + r || y > 6 + r || y < -3 - r) continue } // from outside one sees only what the door shows
      else { ball.radius = ball.radius * 1.5 + 1; if (!lensSight.intersectsSphere(ball)) continue }
      if (m.r < -2 && since < 0) continue // it lies under the snow of the yard
      const d = ball.center.distanceTo(ownStored > .999 ? eye.position : lensPos), tall = u.uPx.value / d * S; /* how many pixels a metre has there: what is small gets fewer corners */ add(tall > 34 ? D.shellIn : D.plainShellIn, i); add(tall > 34 ? D.shellOut : D.plainShellOut, i); if (d < 46 * S) add(tall > 38 ? D.cloth : D.plainCloth, i); if (d < 40 * S && !m.great) { add(D.wings, i); if (m.open < .6) add(D.panes, i) } if(since<0||m.tier<2){if (m.pipe) add(D.pipes, i); if (m.rail) add(D.rails, i); if (m.cat) add(D.cats, i);} if (m.glow < .02) continue
      add(tall > 34 ? D.lamp : D.plainLamp, i); if (d < 46 * S && !m.great) add(tall > 34 ? D.common : D.plainCommon, i); if (tall > 20&&(since<0||m.tier<2)) add(goods[m.life], i); const w = WHO[m.life], to = m.great || tall > 52 ? D.near : tall > 34 ? D.far : D.tiny; if (m !== NB && tall > 13&&(since<0||m.tier<2)) for (let k = 0; k < w.who.length; k++) add(to, i, rowOf(m.life, m.v, k), since > .9 ? w.who[k][0] & ~(bit.cup | bit.rod | bit.iron) : w.who[k][0], m.great ? 2 : m.seed * .9 + k * .31); if (m !== NB && d < 50 * S&&(since<0||m.tier<2)) { const c = cast[LIVES.indexOf(m.life) * VARIANTS + m.v]; if (c.guest && c.here > 0) add(to, i, rowOf(m.life, m.v, 1), c.wears, (m.seed * 3.7 + .4) % 1) } }
    { const a = NB, b = GR, i = N; for (let k = 0; k < WIDE * 4; k++) table[(i * WIDE) * 4 + k] = mix(table[a.i * WIDE * 4 + k], table[b.i * WIDE * 4 + k], go); q1.copy(a.q).slerp(b.q, go); write(i, 1, q1.x, q1.y, q1.z, q1.w); write(i, 2, mix(a.glow, b.glow, go), mix(a.open, b.open, go), go < .5 ? a.hue : b.hue, a.seed); if(b.into>.025)add(D.near, i, LAST, WHO.easel.who[0][0] & (since > .5 ? ~32 : ~0), .62) }
    for (const l of lists) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.a.needsUpdate = true } tRoom.needsUpdate = tPose.needsUpdate=true;u.uTownT.value=T;ready=true;site.see(eye,1,1) }
  yield "first step"; frame(width, height); act(); yield "the dancers"; lone(); yield "the one at the window"; for (const p of [A, B, C, E]) p.set(pose()); step({dt: 0, music: {}}) // both are in the first step too: here only so that it is not long
  return {scene, eye, step, resize: frame, place: site, dispose() { for (const x of kept) x.dispose() }}
}
