// A pale desert at early morning. Low over the horizon trembles a dark streak, as a mirage does. On the release the hot air comes to rest and the streak
// opens: a whole city hangs out of the sky, head down. It comes over us, its shadow runs across the sand, and at the end of its lowest tower stands somebody.
import {createLeave, leaving, createLookBack} from "./night-leave.js"
import {types, walker, LEVELS, SIDES, TOP, wobble, outside} from "./night-mirage-city.js"
import {SKY, SAND, STONE, BIRDS, FALLS, SIZE as S} from "./night-mirage-shaders.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import {built} from "./night-pieces.js"
export const about = {name: "mirage", says: "the trembling streak over the desert is a whole city that hangs head down from the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const TIP = 36, FAR = 455, NEAR = 172, TAU = Math.PI * 2, E=.17, LIFT=12, SHIFT=-24, GATE=[0,4.8,6.45+SHIFT], BOX=[-21,-6,-45,21,43,-3], WIDE=[-21,-6,-45,21,43,-3], AWAY=98 // how high the lowest tower ends over the plain; how far away the city opens, and how near it comes
const lots = THREE => { let a = 7; const t = new THREE.DataTexture(Uint8Array.from({length: 4096}, () => (a = a * 48271 % 2147483647) / 2147483647 * 256), 64, 64, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
export function* create({THREE, renderer, random, seed, width, height, kept = []}) {
  const owned = [], own = x => (owned.push(x), kept.push(x), x), v3 = (x, y, z) => new THREE.Vector3(x, y, z)
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .3, 6000), town = new THREE.Scene(), spy = new THREE.PerspectiveCamera(50, width / height, 8, 2600)
  const her=createHer(THREE,{tall:1.2}),u = {...her.u,uCover:{value:1},uGround:{value:1},uPeek:{value:0},uRayOff:{value:new THREE.Vector2()},uHome:{value:new THREE.Vector3(.2,.466,0)},uLots:{value:own(lots(THREE))},uScale:{value:1},uOutside:{value:0},uShell:{value:0},uLit:{value:0},uGateFloor:{value:0},uPeekLeft:{value:0},uWide:{value:0},uOutsideBird:{value:0},uT: {value: 0}, uOpen: {value: 0}, uGlow: {value: 0}, uView: {value: new THREE.Vector2()}, uTurn: {value: new THREE.Matrix3()}, uCity: {value: null}, uBand: {value: v3(0, .05, .5)}, uFocus: {value: 0}, uTip: {value: 0}, uSeen: {value: 1}, uPixel: {value: 2 / height},
    uWalker: {value: v3(-7, -78, 0)}, uFront: {value: -6000}, uSeed: {value: seed % 97 * .37}, uSunMap: {value: null}, uSunView: {value: new THREE.Matrix4()}, uL: {value: v3(-.90, .13, .40).normalize()}, uWing: {value: 0}, uRise: {value: 0}, uReach: {value: FAR}, uWind: {value: .5}}
  const stuff = (from, more = {}, extra = {}) => own(new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: from.vertex, fragmentShader: from.fragment, toneMapped: false, ...more}))
  const put = (to, g, m) => { const o = new THREE.Mesh(own(g), m); o.frustumCulled = false; to.add(o); return o }
  const coverBlend={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}, scaled={uScale:{value:S},uCover:u.uGround}, gated={defines:{GATE:1},side:THREE.DoubleSide}, sky = put(scene, new THREE.PlaneGeometry(2, 2), stuff(SKY, {...coverBlend,depthTest: false, depthWrite: false})); sky.renderOrder = -2; yield "sky"
  const ground = new THREE.PlaneGeometry(12000, 7200, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -2360); ground.setIndex([0, 10, 1, 10, 11, 1, 10, 12, 11, 12, 13, 11]) // two sheets: the plain, and the sand before it, for on the way in the lens may still stand far out. It ended in a straight edge there, with bare haze below
  const sand = put(scene, ground, stuff(SAND,coverBlend,scaled)); sand.scale.setScalar(S); sand.renderOrder = -1; yield "sand"
  const floor = put(scene, sand.geometry, stuff(SAND,{...coverBlend,depthWrite:false},{...scaled,uCover:u.uCover,uGateFloor:{value:1}})); floor.scale.setScalar(S); floor.renderOrder = -1.5 // the same sand in the gate
  const dunes = put(scene, new THREE.PlaneGeometry(560, 320, 112, 40).rotateX(-Math.PI / 2).translate(0, 0, -270), sand.material); dunes.scale.setScalar(S); dunes.renderOrder = -1; yield "dunes"
  // ---- the city: its own scene, its own place. The lowest tower ends at the origin; everything else is above.
  const made = yield* types(THREE), plain = stuff(STONE, {}, {uAlone: {value: 0},uCover:{value:1}}), distant = stuff(STONE, {}, {uAlone: {value: 1},uCover:{value:1}}); yield "stone"
  const near = {}, farOff = {}, head = new THREE.Matrix4().makeTranslation(0, TOP, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = v3(0, 1, 0)
  const set = (list, name, mount, x, y, z, turn, s = 1, tall = s) => (list[name] ??= []).push(new THREE.Matrix4().compose(v3(x, y, z), Q.setFromAxisAngle(UP, turn), v3(s, tall, s)).premultiply(mount).premultiply(head))
  const pick = names => names[Math.floor(random() * names.length)]
  function* mountain(list, x, y, z, turn, s, full) {
    const mount = new THREE.Matrix4().compose(v3(-x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), v3(s, s, s))
    set(list, "terraces", mount, 0, 0, 0, 0); set(list, "summit", mount, 0, 0, 0, 0)
    for (let l = full ? 0 : 1; l < LEVELS.length; l++) { const [r, , top] = LEVELS[l], inner = LEVELS[l + 1]?.[0] ?? 14, n = Math.round((full ? [15, 13, 12, 9, 5] : [0, 7, 7, 5, 4])[l])
      for (let i = 0; i < n; i++) { const a = (i + .3 + .4 * random()) / n * TAU + l, wob = wobble(l, Math.round(a / TAU * SIDES[l]) % SIDES[l]), at = mix(inner, r, .56 + .12 * random()) * wob, room = r - inner
        const name = l === 4 ? "minaret" : pick(room < 16 ? ["minaret", "campanile", "minaret", "hall"] : ["minaret", "campanile", "hall", "palace", "garden", "minaret", "campanile"]), size = (l === 4 ? .5 : room < 16 ? .62 : name === "palace" ? .66 : .9) * (.85 + .35 * random())
        set(list, name, mount, Math.cos(a) * at, top, -Math.sin(a) * at, a + Math.PI / 2, size, size * (.9 + .35 * random()))
        if (full && random() < .42) set(list, pick(["minaret", "campanile", "hall"]), mount, Math.cos(a + TAU / n * .5) * mix(inner, r, .8) * wob, top, -Math.sin(a + TAU / n * .5) * mix(inner, r, .8) * wob, a, size * .62, size * (.55 + .5 * random())) }
      yield "city"; if (full) for (let i = 0; i < SIDES[l] * 3; i++) { const a = random() * TAU, e = .93 * r * wobble(l, Math.round(a / TAU * SIDES[l]) % SIDES[l]); set(list, "cypress", mount, Math.cos(a) * e, top, -Math.sin(a) * e, 0, .55 + .5 * random(), .6 + .7 * random()); if (i % 32 === 31) yield "cypress" } yield "city" }
  }
  yield* mountain(near, 0, 0, 0, .35, 1, true)
  // The exact same mountain forms the city in the sea, before distant hills and satellite bridges are added. No new lid.
  const outerLists=Object.fromEntries(Object.entries(near).map(([n,l])=>[n,l.slice()]))
  yield* mountain(farOff, -150, -34, -230, 1.9, .92, false); yield* mountain(farOff, 176, -18, -390, 3.1, 1, false); yield* mountain(farOff, -60, -40, -640, 4.4, 1.1, false); yield* mountain(farOff, 330, -50, -620, 5.2, 1.1, false); yield* mountain(farOff, -390, -46, -520, .9, 1.1, false)
  const one = new THREE.Matrix4()
  // long bridges from hill to hill, and tall single towers between them
  set(near, "bridge", one, 92, 16, -22, .42, 1.15); set(near, "bridge", one, -88, 30, -30, -.5, 1.1); yield "bridges"
  for (const [x, y, z, s] of [[-62, -4, 64, .86], [70, -14, 48, .8], [104, 0, -60, 1], [-112, 6, -70, 1.05], [-88, 0, 120, .9], [96, 2, 130, .95]]) set(near, "spire", one, -x, y, z, random() * 3, s)
  yield "spires"; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 200 + 330 * random(); set(farOff, "spire", one, Math.cos(a) * r * 1.3, -8 + 14 * random(), -260 + Math.sin(a) * r * .9, random() * 3, .85 + .4 * random()) }
  yield "spires"; for (const [list, m] of [[near, plain], [farOff, distant]]) for (const [name, all] of Object.entries(list)) { const o = new THREE.InstancedMesh(made[name], m, all.length); for (let i = 0; i < all.length; i++) { o.setMatrixAt(i, all[i]); if (i % 64 === 63) yield "city" } o.frustumCulled = false; town.add(own(o)); o.userData.far = m === distant; yield "city" }
  for (const g of Object.values(made)) own(g); yield "city"
  // ---- birds round the lowest tower
  const wing = new THREE.InstancedBufferGeometry(), COUNT = 46; wing.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, .5, 0, 0, -.45, -1, 0, -.1, 0, 0, .5, 1, 0, -.1, 0, 0, -.45]), 3)); wing.instanceCount = COUNT
  const way = new Float32Array(COUNT * 4), how = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) { const flock = i % 3; way.set([random() * 1.5 + flock * 2.2, 16 + 34 * random() + flock * 8, 8 + 50 * random() + flock * 8, (flock === 1 ? -1 : 1) * (.16 + .08 * random())], i * 4); how.set([2 + 4 * random(), 7 + 4 * random(), 1.1 + .7 * random()], i * 3) }
  wing.setAttribute("aWay", new THREE.InstancedBufferAttribute(way, 4)); wing.setAttribute("aHow", new THREE.InstancedBufferAttribute(how, 3))
  const over = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, birds = put(town, wing, stuff(BIRDS, over)); birds.renderOrder = 5; yield "birds"
  // ---- threads of water that fall up, from the plain to the fountains
  const thread = new THREE.InstancedBufferGeometry(), long = [], falls = [[-33, .5, 30, 146], [-17, .42, 24, 128], [20, .45, 22, 130], [37, .55, 34, 148], [-54, .6, 10, 162], [61, .6, 4, 164]]
  for (let i = 0; i <= 24; i++) long.push(-1, i / 24, 0, 1, i / 24, 0); const order = []; for (let i = 0; i < 24; i++) { const k = i * 2; order.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  thread.setAttribute("position", new THREE.BufferAttribute(new Float32Array(long), 3)); thread.setIndex(order); thread.instanceCount = falls.length; thread.setAttribute("aFall", new THREE.InstancedBufferAttribute(new Float32Array(falls.flat()), 4))
  const water = put(scene, thread, stuff(FALLS, over,scaled)); water.scale.setScalar(S); water.renderOrder = 4; yield "falls"
  // ---- somebody on the sand
  const man = put(scene, walker(THREE), stuff(STONE, {...coverBlend,...gated}, {...scaled,uAlone: {value: 1}, uReach: {value: 900}})); man.scale.setScalar(1.3*S);
  const afar = put(scene, man.geometry, stuff(STONE, {...coverBlend,...gated}, {uScale:{value:S},uCover:u.uPeekLeft,uAlone:{value:1},uReach:{value:900}})); afar.scale.setScalar(1.75*S); afar.position.set(-1.1,0,-42); afar.renderOrder = -1; yield "walker" // and as one sees him through the gate
  // The stone hides what is behind it while it thins out, too: else its front wall is gone in one picture, and the inner sides stand there instead.
  const form=yield* outside(THREE), outsideUniform={uOutside:{value:1},uAlone:{value:1},uCover:{value:1}}, exteriorMat=stuff(STONE,{...over,depthWrite:true,forceSinglePass:true,defines:{GATE:1}},{...outsideUniform}), towerMat=stuff(STONE,{...over,depthWrite:true,side:THREE.FrontSide},{...outsideUniform,uScale:{value:E}}), outsideCity=put(scene,form.city,exteriorMat), goldIn={value:0}, goldMat=exteriorMat.clone(), gold=put(scene,form.gold,goldMat), outer=[outsideCity];outsideCity.position.z=gold.position.z=SHIFT;outsideCity.renderOrder=2;gold.renderOrder=3;goldMat.depthWrite=false;goldMat.uniforms={...exteriorMat.uniforms,uShell:goldIn} /* the gold begins to run when the plain is gone: in front of it, it would hang in the air */
  for(const [name,all] of Object.entries(outerLists)){const o=new THREE.InstancedMesh(made[name],towerMat,all.length);for(let i=0;i<all.length;i++){o.setMatrixAt(i,all[i]);if(i%48===47)yield "outside masonry"}o.scale.setScalar(E);o.position.set(0,LIFT,SHIFT);o.renderOrder=2;o.frustumCulled=false;scene.add(own(o));outer.push(o);yield "the same city"}
  const outsideWing=wing.clone();outsideWing.instanceCount=12;const outsideBirds=put(scene,outsideWing,stuff(BIRDS,over,{uOutsideBird:{value:1},uWing:{value:.62}}));outsideBirds.renderOrder=5;yield "far birds"
  const leave=createLeave(THREE,scene,{outside:[...outer,outsideBirds],solid:outer,like:birds.material});yield* sharing([birds.material,water.material,outsideBirds.material,leave.veil.material]);yield* leave.prepare();yield "shared wings and falls"
  // ---- the light falls once on the finished city; neither moves against the other
  const SIZE = 2048, lit = own(new THREE.WebGLRenderTarget(SIZE, SIZE, {depthBuffer: true})); lit.depthTexture = own(new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType)); u.uSunMap.value = lit.depthTexture
  const lamp = new THREE.OrthographicCamera(-125, 125, 95, -95, 10, 420), blind = own(new THREE.MeshBasicMaterial()); lamp.position.copy(u.uL.value).multiplyScalar(215).add(v3(0, 82, 0)); lamp.lookAt(0, 82, 0); lamp.updateMatrixWorld()
  let shone = false, drawn = 0, promised = false
  function shine() { shone = true; const was = town.overrideMaterial; town.overrideMaterial = blind; birds.visible = false; for (const o of town.children) if (o.userData.far) o.visible = false
    renderer.setRenderTarget(lit); renderer.clear(); renderer.render(town, lamp); town.overrideMaterial = was; birds.visible = true; for (const o of town.children) o.visible = true
    u.uSunView.value.makeTranslation(.5, .5, .5).multiply(M.makeScale(.5, .5, .5)).multiply(lamp.projectionMatrix).multiply(lamp.matrixWorldInverse) }
  const view = own(new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, samples: 4, generateMipmaps: false})); u.uCity.value = view.texture
  const clear = new THREE.Color()
  let time = 0, focus = 0, go = 0, speed = 0, heat = 0, glow = 0, open = false, walked = 0, pace = 1, stood = 0, released=-1,gone=-1,seenOwn=0,lastOutside=-1,entry=0,entered=false
  const townAt = v3(0, TIP, -FAR), center=v3(0,20,SHIFT), before=v3(0,0,0), p=v3(0,0,0), oldQ=new THREE.Quaternion(), aimQ=new THREE.Quaternion(), turnQ=new THREE.Quaternion(), qBack=new THREE.Quaternion(), corners=Array.from({length:8},(_,i)=>v3(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]))
  const smooth=x=>{const t=sat(x);return t*t*t*(10+t*(-15+6*t))}
  const sync=e=>{spy.position.copy(e.position).divideScalar(S).sub(townAt);spy.quaternion.copy(e.quaternion);spy.fov=e.fov;spy.aspect=e.aspect;spy.updateProjectionMatrix();for(const i of [0,5,8,9])spy.projectionMatrix.elements[i]=e.projectionMatrix.elements[i];spy.updateMatrixWorld();u.uView.value.set(1/e.projectionMatrix.elements[0],1/e.projectionMatrix.elements[5]);u.uRayOff.value.set(e.projectionMatrix.elements[8],e.projectionMatrix.elements[9]);u.uTurn.value.setFromMatrix4(e.matrixWorld)}
  const show=(e,own,seaOpen,she)=>{const mine=own<1,left=mine&&gone>=0,go_=leaving(left?gone:-1),k=go_.out,cover=left?(go_.room>0?1:0):sat(seaOpen)*(mine?Math.max(ramp(GATE[2]+1,GATE[2]-3,e.position.z),ramp(.55,.97,own)):1);u.uCover.value=cover;u.uGround.value=cover;const sure=mine&&gone<0?cover:1;u.uSeen.value=mix(.40,1,sure);u.uWide.value=mine&&gone<0?Math.max(ramp(.30,1,seaOpen),ramp(0,.3,own)):0;u.uHome.value.z=(1-sure)*(GATE[0]-e.position.x)/Math.max(9,e.position.z-GATE[2]+12)/u.uHome.value.x; /* in the gate the shimmer is only a promise, and hangs in the middle of it */u.uPeek.value=mine&&gone<0&&e.position.z>-29.7?ramp(155,25,e.position.z-GATE[2]):0;u.uShell.value=left?k:ramp(1,0,own);for(const o of outer)o.visible=u.uShell.value>.001;goldIn.value=left?ramp(3,4.6,gone):0;gold.visible=goldIn.value>.001;ground.setDrawRange(0,left?6:12);outsideBirds.visible=outsideCity.visible;floor.visible=afar.visible=u.uPeek.value>.001&&cover<.999;u.uPeekLeft.value=sat(u.uPeek.value*(1-ramp(0,.3,cover)));if(afar.visible){afar.position.y=.02*Math.abs(Math.sin(time*2));afar.rotation.set(0,.5+.06*Math.sin(time*2),.03*Math.sin(time*2))}sky.visible=cover>.001||u.uPeek.value>.001;sand.visible=dunes.visible=man.visible=u.uGround.value>.001;water.visible=u.uGround.value>.001&&u.uRise.value>.01;if(left&&go_.room>0)leave.on(go_.room,go_.light,k);else leave.off();if(sky.visible)sync(e);const c=her.u.uHerAt.value;if(she)c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(.85,her.radius,own));else c.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);her.u.uHerLight.value.w=1/(Math.max(.01,c.w)*her.reach)**2}
  const lookBack=createLookBack(THREE);
  const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.18,see(e,own,seaOpen,she){const mine=own<1;if(mine&&gone<0){lastOutside=time;if(released>=0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    if(mine&&gone>=0){const t=gone,fly=smooth(t/5.6),hold=ramp(0,3,t),frame=hold;lookBack.from(e,gone);before.copy(e.position);oldQ.copy(e.quaternion);e.position.x-=e.position.x*hold;e.position.y+=5*fly;e.position.z+=AWAY*fly
      const aim=()=>{e.lookAt(center);aimQ.copy(e.quaternion);e.quaternion.copy(oldQ).slerp(aimQ,frame);e.updateMatrixWorld()};aim()
      const z=e.position.z;if(t>2.5)for(let n=0;n<3;n++){let edge=0;for(const c of corners){p.copy(c).project(e);edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))}const more=Math.max(0,edge-.86)*Math.max(25,e.position.distanceTo(center))*.9*frame;if(more<.02)break;e.position.z+=more;aim()}
      if(t>2.5&&t<6){e.position.z=mix(z,e.position.z,ramp(2.5,6,t));aim()} // the whole city comes into the picture little by little: all at once it would leap away from her
      // Translation compensation, and the equivalent AABB for the brief re-aim. Preserve it on the own=1 undo.
      lookBack.to(e,before,oldQ);turnQ.copy(e.quaternion).invert().premultiply(oldQ);qBack.copy(turnQ).invert();for(let i=0;i<3;i++){site.box[i]=Infinity;site.box[i+3]=-Infinity}for(const c of corners){p.copy(c).sub(e.position).applyQuaternion(turnQ).add(before);site.box[0]=Math.min(site.box[0],p.x);site.box[1]=Math.min(site.box[1],p.y);site.box[2]=Math.min(site.box[2],p.z);site.box[3]=Math.max(site.box[3],p.x);site.box[4]=Math.max(site.box[4],p.y);site.box[5]=Math.max(site.box[5],p.z)}if(she)she.sub(before).applyQuaternion(qBack).add(e.position)
    }show(e,own,seaOpen,she)}}
  function aim() {
    const k = go, D = mix(FAR, NEAR, k), x = 2.4 * Math.sin(time * .05) + 4 * Math.sin(k * 2.2)
    const arrive=smooth(entry/6), y=5+.25*Math.sin(time*.4)+20.5*k*k*(3-2*k), z=-6*k
    eye.position.set(mix(GATE[0],x*S,arrive),mix(GATE[1],y*S,arrive),mix(GATE[2]-5,z*S,arrive)); eye.rotation.set((-.006+.012*k)*arrive,.016*Math.sin(k*2.2)*arrive,0,"YXZ");eye.updateMatrixWorld()
    townAt.set(1.5,TIP,z-D);u.uReach.value=D;sync(eye)
    const half = Math.tan(eye.fov * Math.PI / 360); u.uView.value.set(half * eye.aspect, half); u.uHome.value.x=u.uView.value.x;u.uHome.value.y=u.uView.value.y; u.uTurn.value.setFromMatrix4(eye.matrixWorld)
    u.uTip.value = (TIP - 3 - eye.position.y/S) / (D * half) - eye.rotation.x / half; const line = -eye.rotation.x / half, f = ramp(0, 1, focus), grown = .028 + .078 * heat
    u.uBand.value.set(mix(line + grown * 1.25, 1, f), mix(grown, 1 - u.uTip.value, Math.pow(f, 1.35)), mix(.42 + .30 * heat, 1, f)); u.uFocus.value = ramp(.0, 1, focus)
    water.position.set(townAt.x*S,0,townAt.z*S); water.visible = u.uRise.value > .01
  }
  aim(); { const one = new THREE.Scene(); const like = town.children.find(o => o.isInstancedMesh && !o.userData.far).clone(); like.material = blind; one.add(like); yield* built(renderer, one, lamp, lit) } // three.js compiles no overrideMaterial
  yield* built(renderer, town, spy, view)
  show(eye,1,1);return {scene,eye,place:site,
    step({dt,music,her:h}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music, after = sat(m.after), rel = sat(m.release)
      if(entered||time-lastOutside>.11)entry=Math.min(6,entry+dt);else entry=0;if(entry>.24)entered=true;if(rel>.1||after>.6){if(released<0)released=time;open=true}if(gone>=0)gone+=dt;u.uLit.value=released<0?0:ramp(0,3,time-released) // the great picture stays as long as she is in
      focus = sat(focus + dt * (open ? 1 / 2.9 : -1 / 4.2)); const want = open ? .088 * (.55 + .45 * after) : -.30 * go; speed += (want - speed) * (1 - Math.exp(-dt * 1.1)); go = Math.max(0, Math.min(1.12, go + speed * dt))
      heat += (Math.max(sat(m.build), sat(m.gather)) - heat) * (1 - Math.exp(-dt * .9)); glow += (sat(m.level) - glow) * (1 - Math.exp(-dt * 1.2))
      const f = ramp(.25, 1, focus); u.uT.value = time; u.uOpen.value = f; u.uGlow.value = glow; u.uWind.value = .45 + .55 * Math.max(heat, glow); u.uWing.value = ramp(.7, 1, focus); u.uRise.value = open ? Math.min(1, u.uRise.value + dt * (focus > .8 ? .22 : 0)) : Math.max(0, u.uRise.value - dt * .4)
      pace += ((open ? 0 : 1) - pace) * (1 - Math.exp(-dt * 1.5)); walked += dt * pace * .55
      const wx = -8.2 + walked * .10, wz = -78 - walked; u.uWalker.value.set(wx, wz, 0); man.position.set(wx*S,.04*S*Math.abs(Math.sin(walked*4)),wz*S); man.rotation.set(0, .5 + .06 * Math.sin(walked * 4), .03 * Math.sin(walked * 4))
      u.uFront.value = mix(-6000, mix(-900, -40, Math.pow(sat(go / .72), .55)), ramp(0,.25,focus));aim();her.step(h,eye,dt);show(eye,1,1)
    },
    draw() {
      if(u.uCover.value<=.001&&(promised||u.uPeek.value<=.001))return;const was = renderer.getRenderTarget(), hue = renderer.getClearColor(clear).getHex(), a = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(0, 0)
      if (!shone) shine()
      if(u.uCover.value<=.001){promised=true;spy.position.set(0,5,0).sub(townAt);spy.quaternion.identity();spy.fov=50;spy.aspect=eye.aspect;spy.updateProjectionMatrix();spy.updateMatrixWorld();drawn=0} // for the shimmer in the gate one picture, as somebody on the plain sees it
      // as long as the air trembles, one picture of the city serves several of ours
      if (focus > 0 || drawn++ % 6 === 0) { renderer.setRenderTarget(view); renderer.clear(); renderer.render(town, spy) }
      renderer.setRenderTarget(was); renderer.setClearColor(hue, a); renderer.autoClear = auto
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); view.setSize(Math.max(1, w), Math.max(1, h)); u.uPixel.value = 2 / Math.max(1, h); drawn = 0; promised = false; aim() },
    dispose() { leave.dispose(); for (const o of owned) o.dispose?.() }}
}
