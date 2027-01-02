// The end of a storm over a wide steppe. A child on a low rise holds a line that goes up into a cloud with a light in it.
// On the release a dragon kite of a hundred lit silk discs comes out of the cloud, lies over the whole sky, looks down, and goes home.
import {NOISE, LAND, SKY_V, SKY_F, GROUND_V, GROUND_F, GRASS_V, GRASS_F, LINE_V, LINE_F, CHILD_V, CHILD_F, landAt} from "./night-kite-shaders.js"
import {createDragon} from "./night-kite-dragon.js"
import {createHer} from "./night-her.js"
import {createLeave, leaving, createLookBack} from "./night-leave.js"
import {sharing} from "./night-join.js"
import {makeLantern, GATE, BOX} from "./night-kite-place.js"
export const about = {name: "kite", says: "a child holds a line into a glowing cloud, and a dragon of a hundred silk lanterns comes down it"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }, EMPTY = {}
export function* create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7)), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 2400), made = [], keep = x => (made.push(x), x)
  const grain = new Uint8Array(128 * 128 * 4); for (let i = 0; i < grain.length; i++) { grain[i] = random() * 256; if (i % 4096 === 4095) yield "grain" }
  const noise = keep(new THREE.DataTexture(grain, 128, 128, THREE.RGBAFormat)); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true
  const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), u = {uN: {value: noise}, uSeed: {value: seed % 37}, uT: {value: 0}, uPix: {value: 0}, uAspect: {value: 1}, uRise: {value: V2(-2.6, -19)}, uWave: {value: 0}, uWind: {value: .3}, uHeart: {value: V2(.06, .345)}, uKiteAt: {value: V2(0, .3)}, uGlow: {value: .4}, uCoil: {value: 0}, uKite: {value: 0}, uDrift: {value: 0},
    uLampAt: {value: V3(18, 54, -150)}, uLamp: {value: 0}, uLit: {value: 0}, uGone: {value: 1}, uPull: {value: 0}, uGreet: {value: 0}, uFlap: {value: 0}}
  const add = (g, vs, fs, order, more) => { const m = new THREE.Mesh(keep(g), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...more}))); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  const dome = add(new THREE.SphereGeometry(2000, 32, 20), SKY_V, SKY_F, -2, {side: THREE.BackSide, depthWrite: false})
  // the ground: fine near us, wide far away
  yield; const nx = 70, nz = 120, gp = [], gi = []; for (let j = 0; j <= nz; j++) { if(j%10===9)yield "ground rows"; const q = j / nz, z = 22 - 900 * Math.pow(q, 2.4), span = 26 + Math.max(0, 22 - z) * 1.15; for (let i = 0; i <= nx; i++) { const s = i / nx * 2 - 1; gp.push((.45 * s + .55 * s * s * s) * span, 0, z) } }
  yield "ground"; for (let j = 0; j < nz; j++) { if(j%10===9)yield "ground indices"; for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; gi.push(a, a + 1, b, a + 1, b + 1, b) }}
  // and before the gate, where the sea's lens stands as she goes in: a wider cloth of few stitches, which ends under the other's first row
  const fx = 24, fz = 12, f0 = gp.length / 3; for (let j = 0; j <= fz; j++) for (let i = 0; i <= fx; i++) gp.push((i / fx * 2 - 1) * 70, 0, 72 - 50 * j / fz); for (let j = 0; j < fz; j++) for (let i = 0; i < fx; i++) { const a = f0 + j * (fx + 1) + i, b = a + fx + 1; gi.push(a, a + 1, b, a + 1, b + 1, b) }
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); const ground=add(gg, GROUND_V, GROUND_F, 0, {side: THREE.DoubleSide})
  // long grass, blade by blade, as far as a blade can be seen
  yield "ground"; const wide = Math.max(.5, Math.min(2.1, width / Math.max(1, height))), FRONT = 1100, count = FRONT + Math.min(10400, Math.round(15500 * detail * Math.min(1.35, .62 + wide * .6))), home = new Float32Array(count * 4), kind = new Float32Array(count * 2)
  for (let i = 0; i < count - FRONT; i++) { const back = 9 * random() * random(), far = 2.5 + 92 * Math.pow(random(), 1.5) + 13 * Math.pow(random(), 3), x = (random() * 2 - 1) * (far * .5206 * wide * 1.12 + 2.2); home.set([x, 1 + back - far, .42 + .42 * random(), random()], i * 4); kind.set([random() * 2 - 1, .006 + .006 * random()], i * 2); if (i % 500 === 499) yield "grass" }
  // and round the gate; numbers of their own, so that the rest stays as it grew
  const own_ = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x) }; for (let i = count - FRONT; i < count; i++) { home.set([(own_(i, 1) * 2 - 1) * (9 + 13 * own_(i, 7)) * Math.min(1.6, wide), 5 + 29 * own_(i, 2), .42 + .42 * own_(i, 3), own_(i, 4)], i * 4); kind.set([own_(i, 5) * 2 - 1, .006 + .006 * own_(i, 6)], i * 2) }
  yield "grass"; const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, .36, 0, 1, .36, 0, -1, .70, 0, 1, .70, 0, 0, 1, 0], 3)); bg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]); bg.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 4)); bg.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 2)); bg.instanceCount = count
  const grass=add(bg, GRASS_V, GRASS_F, 1, {side: THREE.DoubleSide})
  const child = add(new THREE.PlaneGeometry(2.6, 2), CHILD_V, CHILD_F, 4, {transparent: true, depthWrite: false}); child.geometry.translate(.15, .9, 0)
  // the line
  const M = 120, lp = new Float32Array((M + 1) * 6), ln = new Float32Array((M + 1) * 6), la = [], li = []; for (let i = 0; i <= M; i++) { la.push(i / M, -1, i / M, 1); if (i < M) li.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
  const lg = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(lp, 3).setUsage(THREE.DynamicDrawUsage), aN = new THREE.BufferAttribute(ln, 3).setUsage(THREE.DynamicDrawUsage); lg.setAttribute("position", aP); lg.setAttribute("aOn", aN); lg.setAttribute("aAt", new THREE.Float32BufferAttribute(la, 2)); lg.setIndex(li); const string=add(lg, LINE_V, LINE_F, 5, {transparent: true, side: THREE.DoubleSide, depthWrite: false})
  const eye0 = V3(0, 2.75, 0), dragon = yield* createDragon({THREE, scene, u, random, eye0}), heart = V3(0, 0, 0), childAt = V3(0, 0, 0), hand = V3(0, 0, 0), end = V3(0, 0, 0), a = V3(0, 0, 0), look = V3(0, 0, 0); const say = {t: 0, low: 0, level: 0, rest: 0, kick: 0, hold: false}; let spread = 1
  // All of the old picture lives only inside; preserve its original materials at full opening.
  // Two programs are shared by passes that already use the same drawing language: blades/ground and the three cords/line.
  const share=(a,b,vs,fs)=>{for(const [i,m] of [a.material,b.material].entries()){m.uniforms={...m.uniforms,uWhich:{value:i}};m.vertexShader=vs;m.fragmentShader=fs}}
  const branch=(s,t)=>s.replace("void main()","void firstMain()")+"\n"+t.replace("void main()","void secondMain()")+"\nuniform float uWhich;void main(){if(uWhich<.5)firstMain();else secondMain();}"
  const strip=(s,p)=>s.startsWith(p)?s.slice(p.length):s
  // Shared ground/grass declarations, exactly the same shading functions in both branches.
  const landV=strip(GRASS_V,NOISE+LAND).replace("varying vec3 vW;","")
  const landF=GRASS_F.slice(GRASS_F.indexOf("varying")).replace("varying vec3 vW;","").replace("uniform float uWind;","")
  share(ground,grass,branch(GROUND_V,landV),branch(GROUND_F,landF))
  const cords=scene.children.find(o=>o.material?.vertexShader?.includes("vec3 on(float i"))
  if(cords){const v=cords.material.vertexShader.replace("uniform float uPix;","").replace("uniform float uAspect;","");share(string,cords,branch(LINE_V,v),branch(LINE_F,cords.material.fragmentShader))}
  // Head and its mane are the same double-sided silk pass; keep both original fragment/vertex functions.
  const faces=[];for(const root of scene.children)root.traverse(o=>{if(o.material?.vertexShader?.includes("attribute float aHide,aPart")||o.material?.vertexShader?.includes("attribute vec4 aGo,aBe"))faces.push(o)})
  const face=faces.find(o=>o.material.vertexShader.includes("attribute float aHide,aPart")), mane=faces.find(o=>o.material.vertexShader.includes("attribute vec4 aGo,aBe"))
  if(face&&mane)share(face,mane,branch(face.material.vertexShader,mane.material.vertexShader),branch(face.material.fragmentShader,mane.material.fragmentShader.replace("uniform float uSeen;","")))
  const inside = scene.children.slice(), native = inside.map(x => x.visible), materials = new Map(), openU = {value: 1}; u.uPlaceOpen = openU
  for(const root of inside)root.traverse(o=>{ if(o.material && !materials.has(o.material)){const m=o.material; materials.set(m,m.depthWrite); m.uniforms.uPlaceOpen=openU; m.fragmentShader=m.fragmentShader.replace("void main()", "void oldMain()")+"\nuniform float uPlaceOpen; void main(){oldMain();gl_FragColor.a*=uPlaceOpen;if(gl_FragColor.a<.003)discard;gl_FragColor.rgb*=gl_FragColor.a;}";m.transparent=true;m.premultipliedAlpha=true} })
  const her=createHer(THREE,{tall:1.2}), lantern=yield* makeLantern({THREE,scene,keep,her}); let gone=-1,seenOwn=0,ready=false
  // The solid exterior dissolves as one depth-writing silhouette; no duplicate depth pass is needed.
  const leave=createLeave(THREE,scene,{outside:[lantern.mesh],like:child.material});leave.veil.material.premultipliedAlpha=child.material.premultipliedAlpha;yield* sharing([child.material,leave.veil.material]);// Keep the extra shared dispatch small; these two shaders have no preprocessor directives.
  const compact=s=>s.replace(/\/\/[^\n]*/g,"").replace(/\s*([{}(),;=])\s*/g,"$1").replace(/\s+/g," ").trim();for(const m of [child.material,leave.veil.material,lantern.mesh.material]){m.vertexShader=compact(m.vertexShader);m.fragmentShader=compact(m.fragmentShader)}leave.ready();yield "leave"
  const mix=(a,b,k)=>a+(b-a)*k, soft=(a,b,t)=>smooth(a,b,t), AWAY=124, aim=new THREE.Vector3(), orient=new THREE.Quaternion(), baseRot=new THREE.Quaternion(), fromPos=new THREE.Vector3(), point=new THREE.Vector3(), correction=new THREE.Quaternion(), angles=new THREE.Matrix4(), delta=new THREE.Vector3()
  const HEAD_LIGHT=1.5; let lit=0; const litAt=u.uLampAt.value.clone()
  const lookBack=createLookBack(THREE);
  const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.18,see(e,own,open,she){
    if(!ready)return; const mine=own<1; if(mine&&gone<0){if(shown&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    const k=gone<0?0:smooth(.3,3.8,gone), leaves=mine&&gone>=0, exit=leaving(leaves?gone:-1), stays=exit.room>.002, visibleInside=leaves?(stays?1:0):Math.max(0,Math.min(1,open)) /* whole when she goes in: from there on the sea is gone, and what is not here is black */
    if(mine&&gone>=0){lookBack.from(e,gone);const fly=soft(0,5.6,gone),hold=smooth(0,3,gone);fromPos.copy(e.position);baseRot.copy(e.quaternion);delta.set(-e.position.x*hold,9*fly,AWAY*fly);e.position.add(delta)
      // A fixed look for the brief backward flight. Compensate bounds in the unshifted lens too.
      aim.set(0,14,-5);angles.lookAt(e.position,aim,e.up);orient.setFromRotationMatrix(angles);e.quaternion.slerp(orient,hold);delta.copy(lookBack.to(e,fromPos,baseRot)); correction.copy(baseRot).multiply(e.quaternion.clone().invert())
      site.box.fill(0);for(let i=0;i<3;i++){site.box[i]=Infinity;site.box[i+3]=-Infinity}for(let i=0;i<8;i++){point.set(BOX[i&1?3:0],BOX[i&2?4:1],BOX[i&4?5:2]).sub(e.position).applyQuaternion(correction).add(fromPos);for(let j=0;j<3;j++){const v=point.getComponent(j);site.box[j]=Math.min(site.box[j],v);site.box[j+3]=Math.max(site.box[j+3],v)}}if(she)she.add(delta)
    }
    openU.value=visibleInside; for(let i=0;i<inside.length;i++)inside[i].visible=native[i]&&visibleInside>.002; for(const [m,write] of materials)m.depthWrite=write
    const outside=leaves?exit.out:mine?1-smooth(.45,.995,own):0;lantern.mesh.visible=outside>.002;lantern.u.uAlpha.value=outside;lantern.u.uThrough.value=leaves?0:smooth(.35,1,visibleInside);// Coming in, too, the silk goes as one picture over the whole steppe: it always hides its own back, and the ground never cuts into it.
    if(!leaves&&outside>.002){u.uLamp.value=outside*HEAD_LIGHT;u.uLampAt.value.set(GATE[0],GATE[1]-1,24)} // the lit head throws its light on the grass it hangs over
    if(leaves&&stays)leave.on(exit.room,exit.light);else if(!leaves&&outside>.002&&visibleInside>.002)leave.on(1);else leave.off();lantern.u.uAwake.value=shown?Math.max(.1,k):0;lantern.u.uTime.value=T
    const c=her.u.uHerAt.value,l=her.u.uHerLight.value; if(she){c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own))}else c.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);l.w=1/(Math.max(.01,c.w)*her.reach)**2
  }}
  function fit(w, h, first=false) {
    eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = eye.aspect; u.uPix.value = 2 * .5206 / Math.max(300, h)
    spread = Math.max(.85, Math.min(2.5, eye.aspect / .4619)); if(!first)dragon.lay(spread); const x = -2.45 * spread; u.uRise.value.set(x, -19); childAt.set(x, landAt(x, -19, x, -19) - .05, -19); child.position.copy(childAt); u.uHeart.value.set(.060 * spread, .345); heart.set(eye0.x + .060 * spread * 152, eye0.y + .345 * 152, -152)
  }
  yield; fit(width,height,true); yield* dragon.layPieces(spread); yield "ready"
  let T = 0, wind = .3, glow = .35, low = 0, level = 0, build = 0, after = 0, gather = 0, near = 0, rest = 0, greet = 0, held = 0, loose = 0, last = false, shown = false
  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-dt * rate))
  function step({dt, music, her: h}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); T += dt; const m = music || EMPTY, on = sat(m.release) > .15
    if (!shown && (on && !last || sat(m.after)>.5)) { dragon.go(); shown = true } last = on; if(gone>=0)gone+=dt; for(let i=0;i<inside.length;i++)inside[i].visible=native[i]
    low = ease(low, sat(m.low), 1.4, dt); level = ease(level, sat(m.level), 1.2, dt); build = ease(build, sat(m.build), .8, dt); after = ease(after, sat(m.after), 1, dt); gather = ease(gather, sat(m.gather), 1.6, dt)
    rest = ease(rest, shown && (!site.stay || gone>=0) && sat(m.after) < .6 ? 1 : 0, .8, dt); greet = ease(greet, shown && rest > .5 ? 1 : 0, 1.5, dt)
    wind = ease(wind, (.30 + .40 * build + .55 * after) * (1 - .75 * gather), .9, dt); loose = ease(loose, gather * .8 + .2 * (1 - wind), 1.1, dt)
    glow = ease(glow, (.46 + .26 * build + .50 * low + .20 * gather) * (1 - .62 * sat(dragon.out * 1.3)), .9, dt); if(seenOwn>.95||shown)near = Math.min(1, near + dt * (.022 + .05 * Math.max(build, after)))
    const go = smooth(0, 1, near), up = smooth(0, 1, dragon.out * 1.6); held = ease(held, up, .5, dt)
    eye.position.set(.5 * Math.sin(T * .09) + .35 * Math.sin(T * .053), eye0.y + .12 * Math.sin(T * .17), 13 * (1 - go) - .8 * held)
    look.set(eye.position.x * .6 + .35 * Math.sin(T * .07), eye.position.y + 100 * (.030 + .052 * held), eye.position.z - 100); eye.lookAt(look); dome.position.copy(eye.position)
    say.t = T; say.low = low; say.level = level; say.rest = rest; say.kick = sat(m.hitKick); say.hold = site.stay && gone<0; dragon.step(dt, say, eye.position, childAt)
    // from the hand up to the cloud, or to the kite that holds the line now
    hand.set(childAt.x + .365, childAt.y + 1.38, childAt.z); const own = u.uSeen.value; end.copy(heart); a.copy(dragon.headAt); a.y -= 1.1; end.lerp(a, smooth(0, 1, own)); const far = end.distanceTo(hand), sag = far * (.042 + .030 * loose) * (1 - .35 * own), shake = (.02 + .16 * low) * (1 - .6 * loose) * Math.min(1, far / 120)
    for (let i = 0; i <= M; i++) { const s = i / M, bow = 4 * s * (1 - s), o = i * 6, w = bow * shake * s * 1.4, x = hand.x + (end.x - hand.x) * s + w * Math.sin(T * 7.3 - s * 19) + bow * far * .012 * Math.sin(T * .31), y = hand.y + (end.y - hand.y) * s - sag * bow * (1.25 - .5 * s) + w * .6 * Math.sin(T * 6.1 - s * 15 + 1), z = hand.z + (end.z - hand.z) * s
      lp[o] = lp[o + 3] = x; lp[o + 1] = lp[o + 4] = y; lp[o + 2] = lp[o + 5] = z; if (i) { ln[o - 6] = ln[o - 3] = x; ln[o - 5] = ln[o - 2] = y; ln[o - 4] = ln[o - 1] = z } }
    const o = M * 6; for (let k = 0; k < 3; k++) ln[o + k] = ln[o + 3 + k] = 2 * lp[o + k] - lp[o - 6 + k]; aP.needsUpdate = aN.needsUpdate = true
    u.uT.value = T; u.uWave.value += dt * (3.2 + 11 * wind); u.uDrift.value += dt * (.055 + .09 * wind); u.uWind.value = wind; u.uFlap.value += dt * (.5 + 1.1 * wind); u.uGlow.value = glow; u.uCoil.value = smooth(.35, .9, build) * (1 - sat(dragon.out * 3)); u.uPull.value = .35 + .5 * wind; u.uGreet.value = greet; u.uLit.value = up; u.uGone.value = 1.02 + .14 * own
    u.uLamp.value = lit = ease(lit, dragon.lit * (.8 + .5 * level), 1.5, dt); u.uLampAt.value.copy(litAt); if (dragon.lit > .001) { u.uLampAt.value.copy(litAt.lerp(dragon.lampAt, 1 - Math.exp(-dt * 2))); a.copy(u.uLampAt.value).sub(eye.position); u.uKiteAt.value.set(a.x / -a.z, a.y / -a.z) } u.uKite.value = u.uLamp.value
    eye.updateMatrixWorld(); her.step(h,eye,dt); for(let i=0;i<inside.length;i++)native[i]=inside[i].visible; ready=true; site.see(eye,1,1)
  }
  step({dt: 0, music: EMPTY})
  return {scene, eye, place:site, step, resize: fit, dispose() { leave.dispose(); dragon.dispose(); for (const x of made) x.dispose() }}
}
