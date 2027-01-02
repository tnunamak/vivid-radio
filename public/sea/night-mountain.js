// Somebody kneels on a terrace at the foot of a dark mountain and lets one paper lantern go. Then thousands rise from the whole valley, their light climbs the rock, and the mountain is somebody:
// a seated figure as high as the sky, with the terrace in its open hands. It was there all the time. The head lifts a little as the light reaches it; at rest it bows again and is a mountain.
import {LIFTED, PIVOT, TERRACE, figure} from "./night-mountain-stone.js"
import * as S from "./night-mountain-shaders.js"
import {createHer} from "./night-her.js"
export const about = {name: "mountain", says: "a small person lets one paper lantern go before a dark mountain; then thousands rise, and in their light the mountain is a seated figure that holds the person in its hands"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const MANY = 2800, BOW = 1.12, SCALE = 4 // one of its metres is four of the sea's: the figure stands some 40 m high, its terrace 12 m up

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .2, 460), owned = [], root = new THREE.Group(); root.scale.setScalar(SCALE); scene.add(root)
  const u = Object.fromEntries(Object.entries({uBow: BOW, uBreath: 0, uPivot: V3(...PIVOT), uMoon: 1, uLit: 0, uGlowAt: new THREE.Vector2(.3, .8), uAspect: 1, uClimb: -2, uWarm: 0, uLamp: 0, uTime: 0, uPalm: 0, uNear: 0, uLift: 0, uEye: V3(), uLampAt: V3(), uPalmAt: V3(TERRACE[0], TERRACE[1] + .55, TERRACE[2] + .1), uPool: [V3(), V3(), V3()], uPoolLight: [0, 0, 0], uBroad: 1, uWay: 0, uCloud: 1, uGone: 0, uSize: .062 * SCALE, uPixel: .002, uGlow: 1, uLampSize: .1 * SCALE, uOpen: 1, uLampGlow: 0, uManAt: V3(-.10, TERRACE[1], TERRACE[2] + .16), uManSize: .27 * SCALE, uArms: 0, uManLight: 0, uOwn: 1, uPath: .75, uDraw: 0}).map(([k, value]) => [k, {value}]))
  const by_ = V3(0, 15, 15), her = createHer(THREE, {by: by_, reach: 2.7}); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => {
    const light = more.light ?? false, material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, defines: more.defines ?? {}, side: more.side ?? THREE.FrontSide, transparent: light, depthTest: more.test ?? true, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {}), extensions: {derivatives: true}})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; root.add(mesh); owned.push(geometry, material); return mesh }
  const solid = yield* figure(THREE, random); yield "pines"; add(solid.hands, S.STONE_VERT, S.STONE_FRAG, 1); add(solid.head, S.STONE_VERT, S.STONE_FRAG, 2, {defines: {HEAD: 1}}); add(solid.body, S.STONE_VERT, S.STONE_FRAG, 3); const ground = add(solid.base, S.STONE_VERT, S.STONE_FRAG, 3)
  const slopeFirs = []; for (let i = 0; i < 110; i++) { const h1 = Math.sin(i * 127.1) * 43758.5453, h2 = Math.sin(i * 311.7) * 12543.123, fx = (h1 - Math.floor(h1) - .5) * 6.2, fy = -2.3 + (h2 - Math.floor(h2)) * 2.7, r = 3.35 + (fy - .9) * .74, fz = -.45 + Math.sqrt(Math.max(.05, r * r - fx * fx)) * .92; if (Math.abs(fx) < r * .92) slopeFirs.push(fx, fy, fz, .16 + .14 * ((h1 * 7 % 1) + 1) % 1) }
  const allRoots = new Float32Array(solid.roots.length + slopeFirs.length); allRoots.set(solid.roots); allRoots.set(slopeFirs, solid.roots.length)
  const pines = new THREE.InstancedBufferGeometry(); pines.setAttribute("position", new THREE.Float32BufferAttribute(solid.pine.at, 3)); pines.setIndex(solid.pine.ix); pines.setAttribute("root", new THREE.InstancedBufferAttribute(allRoots, 4)); pines.instanceCount = allRoots.length / 4; add(pines, S.PINE_VERT, S.PINE_FRAG, 1, {side: THREE.DoubleSide})
  const quad = new THREE.PlaneGeometry(2, 2); const sky = add(quad, S.SKY_VERT, S.SKY_FRAG, 4, {light: true})
  const many = new THREE.InstancedBufferGeometry(), a = new Float32Array(MANY * 4); many.index = quad.index; many.setAttribute("position", quad.attributes.position)
  for (let i = 0; i < MANY; i++) { const river = i % 4 ? (i % 6 + .5) / 6 * 2.2 - 1.1 : 2.4 * random() - 1.2, z = 9 - 29 * Math.pow(random(), .75); a.set([river + .13 * (random() + random() + random() - 1.5), z, 19 * Math.pow(random(), 1.2), random()], i * 4) }
  many.setAttribute("a", new THREE.InstancedBufferAttribute(a, 4)); many.instanceCount = MANY; const swarm = add(many, S.MANY_VERT, S.MANY_FRAG, 5, {light: true})
  // No camera-facing cloud discs: the bowed rock silhouette and cool rim stand on their own.
  quad.setAttribute("at", new THREE.Float32BufferAttribute(new Float32Array(16), 4)); add(quad, S.MAN_VERT, S.MAN_FRAG, 6, {light: true}); add(quad, S.LAMP_VERT, S.LAMP_FRAG, 7, {light: true})
  // ten lanterns on a winding path up the flank to the terrace: from far off they say how big it is, and they stay lit on the way back
  const path = new THREE.InstancedBufferGeometry(); path.index = quad.index; path.setAttribute("position", quad.attributes.position)
  const steps = [[-1.5, -2.1, .8], [-2.3, -1.4, .9], [-1.7, -.7, 1.5], [-2.9, -.05, 3.05], [-2.2, .55, 3.45], [-3.25, 1.15, 3.1], [-2.4, 1.7, 2.35], [-3.0, 2.15, 1.65], [-2.15, 2.5, 2.5], [-1.4, 2.88, 3.35]]
  path.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(steps.flatMap(q => [...q, .07 * SCALE])), 4)); path.instanceCount = steps.length; add(path, S.LAMP_VERT, S.LAMP_FRAG, 7, {light: true})

  // Staggered dressed stones join the outer sill to the terrace. Their material is the existing stone program.
  const roadPos=[],roadNor=[],roadBake=[],roadIx=[]
  for(let i=0;i<8;i++){const z=3.75+i*.34,y=2.98-i*.10,width=1.70-.07*Math.sin(i*1.7),joint=.014,shift=.05*Math.sin(i*1.3)
    // Three independent dressed blocks per tread, slightly hollow centres and rounded worn edges. Same overall stair dimensions.
    for(let j=0;j<3;j++){const W=width/3-joint,rad=.033,g=new THREE.BoxGeometry(W,.24,.355,4,3,4),P=g.attributes.position,N=g.attributes.normal,base=roadPos.length/3,cx=shift+(j-1)*width/3,cy=y-.12+.007*Math.sin(i*2.1+j*3.4),cz=z+.006*Math.sin(i*1.7+j*2.2)
      for(let k=0;k<P.count;k++){const px=P.getX(k),py=P.getY(k),pz=P.getZ(k),rx=Math.max(-W/2+rad,Math.min(W/2-rad,px)),ry=Math.max(-.12+rad,Math.min(.12-rad,py)),rz=Math.max(-.1775+rad,Math.min(.1775-rad,pz)),dx=px-rx,dy=py-ry,dz=pz-rz,L=Math.hypot(dx,dy,dz)||1, nx=dx/L,ny=dy/L,nz=dz/L,X=rx+cx+rad*nx, Z=rz+cz+rad*nz, trough=.016*Math.exp(-X*X*8)*Math.max(0,ny);roadPos.push(X,ry+cy+rad*ny-trough,Z);roadNor.push(nx,ny,nz);roadBake.push(.70,.62,.55,.70)}
      for(let k=0;k<g.index.count;k++)roadIx.push(base+g.index.getX(k));g.dispose();yield "worn tread"}
  }
  const roadG=new THREE.BufferGeometry();roadG.setAttribute("position",new THREE.Float32BufferAttribute(roadPos,3));roadG.setAttribute("normal",new THREE.Float32BufferAttribute(roadNor,3));roadG.setAttribute("bake",new THREE.Float32BufferAttribute(roadBake,4));roadG.setIndex(roadIx);const road=add(roadG,S.STONE_VERT,S.STONE_FRAG,3);yield "stone path"
  const pathAt=[];for(const side of [-1,1])for(let i=0;i<5;i++){const z=3.8+i*.56,pathY=3.10-i*.16;pathAt.push(side*(.72+.03*Math.sin(i*1.8)),pathY,z,.053*SCALE)}
  const nearPath=new THREE.InstancedBufferGeometry();nearPath.index=quad.index;nearPath.setAttribute("position",quad.attributes.position);nearPath.setAttribute("at",new THREE.InstancedBufferAttribute(new Float32Array(pathAt),4));nearPath.instanceCount=pathAt.length/4;add(nearPath,S.LAMP_VERT,S.LAMP_FRAG,7,{light:true});yield "gate lanterns"
  const base = {bow: BOW, warm: 0, lit: 0, cloud: 1, gone: 0, moon: 1, lampGlow: 0, lamp: 0, pool: [0, 0, 0], lampAt: V3(0, TERRACE[1] + .26, TERRACE[2] + .18)}, p = V3(), aim = V3(), gateSeat = V3(0, 3.45, 5.125), gateAim = V3(0, 3.45, 4.25); let goneTime=-1, seenOwn=0; const WIDE=[-22,-16,-14,22,46,27], aimCam=new THREE.PerspectiveCamera(); let approached = false, entered = false, enteredAt = 0, lastAge = 0, mine = null, since = -1, home = 0, was = 0, low = 0, level = 0, rise = 0, way = 0, drift = 0, swell = 0, shift = .30
  const lens = () => { eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); u.uPixel.value = Math.tan(eye.fov * Math.PI / 360) * 2 / height; u.uAspect.value = eye.aspect; u.uBroad.value = Math.max(1, eye.aspect * 1.9) } // the lens is shifted up; also in resize, which comes between two steps
  // As a place in the sea: the seated figure itself, seen from far off dark with the lantern lit between its hands; she comes in over the terrace, between the open hands.
  // Its own sky and clouds and the mist at its foot grow with `open`; the stone and the pines are its walls and stand always. Her light is in the figure's own measure.
  const site = {gate: [0, 13, 25], box: WIDE.slice(), glow: 0, stay: false,
    see(e, own, open, she) {
      if (own < 1 && since < 0) approached = true
      if (own > .96 && own < 1 && approached && !entered) { entered = true; enteredAt = lastAge }
      const sea=own<1;
      if(sea&&goneTime<0){if(since>4&&seenOwn>.5&&own<seenOwn-1e-5)goneTime=0;seenOwn=own}
      if(sea&&goneTime>=0){const fly=soft(0,5.6,goneTime),hold=ease(0,3,goneTime)*(1-ease(7.2,10.4,goneTime)),before=e.position.clone(),q=e.quaternion.clone(),dx=-e.position.x*hold,dy=6*fly,dz=136*fly;
        e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;aimCam.position.copy(e.position);aimCam.lookAt(0,15,4);e.quaternion.slerp(aimCam.quaternion,ease(.5,3.5,goneTime)*(1-ease(9,12,goneTime)));e.updateMatrixWorld();
        const inv=e.quaternion.clone().invert(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<8;i++){const p=V3(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(q).add(before);for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p.getComponent(j));hi[j]=Math.max(hi[j],p.getComponent(j))}}for(let j=0;j<3;j++){site.box[j]=lo[j];site.box[j+3]=hi[j]}if(she)she.sub(before).applyQuaternion(q.clone().invert()).applyQuaternion(e.quaternion).add(e.position)}
      const k=sea&&goneTime>=0?ease(.3,3.8,goneTime):0, opened=sea?open*(1-k):1; u.uOpen.value=opened; sky.visible=opened>.002; u.uEye.value.copy(e.position).divideScalar(SCALE); u.uOwn.value=own; u.uDraw.value=k;ground.scale.set(mix(1,.78,k),mix(1,.82,k),mix(1,.78,k));swarm.visible=since>=0&&home<.98&&k<.999;
      // on the way back (own falling after the great moment) she bows again into her cloud cap, the many sail off, and the first lantern comes home to the terrace; the path lanterns stay lit
      const back = k
      u.uBow.value = mix(base.bow, BOW, back); u.uWarm.value = base.warm * mix(1, .55, back); u.uLit.value = base.lit * mix(1, .65, back); u.uMoon.value = mix(base.moon, 1, back)
      u.uCloud.value = Math.max(base.cloud, back); u.uGone.value = Math.max(base.gone, back * 1.02); u.uPath.value = .75 + .35 * back
      for (let i = 0; i < 3; i++) u.uPoolLight.value[i] = base.pool[i] * (1 - .5 * back)
      u.uLampAt.value.lerpVectors(base.lampAt, p.set(0, TERRACE[1] + .92, TERRACE[2] + .05), back); u.uLampGlow.value = mix(base.lampGlow, .92, back); u.uLamp.value = mix(base.lamp, .5, back)
      const c = u.uHerAt.value
      if (she) c.set(mix(she.x, her.at.x, own) / SCALE, mix(she.y, her.at.y, own) / SCALE, mix(she.z, her.at.z, own) / SCALE, mix(1.15, her.radius, own) / SCALE)
      else c.set(her.at.x / SCALE, her.at.y / SCALE, her.at.z / SCALE, her.radius * her.here / SCALE)
      const w = 1 / (Math.max(.02, c.w * her.reach) ** 2), strength = mine ? mix(1, 1 - .75 * mine.k, own) : 1
      if (mine) u.uHerLight.value.set(mine.rgb[0] * strength, mine.rgb[1] * strength, mine.rgb[2] * strength, w); else u.uHerLight.value.w = w } }
  return {scene, eye, place: site,
    step({dt, age, music: m, her: hh}) { dt=Math.min(.05,Math.max(0,dt||0)); lastAge = age; if(goneTime>=0)goneTime+=dt; if(since>4&&entered&&goneTime<0)seenOwn=1
      if (m.release > .05 && was <= .05 && since < 0 /* not while it is open: a jump back in the song must not throw the camera */) { since = 0; home = 0; way = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) { since = -1; rise = 0; way = 0 } } } // while stay holds, the great picture is not given back
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), lit = since < 0 ? 0 : ease(.1, 1.6, since) * stay, gather = since < 0 ? sat(m.gather) : 0
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += ((m.hitKick ?? 0) - swell) * Math.min(1, dt * 7)
      const want = since < 0 ? soft(.02, .95, m.build) * .86 + .14 * gather : rise; rise += Math.max(0, Math.min(want - rise, dt * .22)); drift += dt
      u.uDraw.value=0; ground.scale.setScalar(1) // only the borrowed exterior draw may compact the mountain
      u.uTime.value = age; u.uBreath.value = Math.sin(drift * .9) * (.7 + .6 * low); u.uMoon.value = mix(1, .62, lit)
      if (since >= 0) way += dt * (7 * (1 - ease(.9, 3.2, since)) * ease(-.2, .7, since) + .30 + .25 * level); u.uWay.value = way; u.uGone.value = ease(.05, .85, home) * 1.02; swarm.visible = since >= 0 && home < .98
      u.uLit.value = lit; u.uWarm.value = 1.2 * lit * (.9 + .12 * level + .05 * swell); u.uClimb.value = since < 0 ? -2 : mix(-1.5, 13, ease(.15, 2.7, since)); u.uCloud.value = 1 - (since < 0 ? 0 : ease(.1, 2.2, since) * stay); u.uGlow.value = .95 + .1 * level
      u.uBow.value = BOW - (BOW - .0) * (since < 0 ? 0 : soft(.9, 3.1, since) * stay) + .012 * Math.sin(drift * .45)
      // once it is all there she raises the terrace slowly towards her face, bends to it a little, and its light goes up over her face
      const lift = since < 0 ? 0 : soft(3.2, 11.5, since) * stay; u.uLift.value = .80 * lift; u.uBow.value += .10 * lift; u.uNear.value = .36 * lift; u.uManAt.value.set(-.10, TERRACE[1] + .80 * lift, TERRACE[2] + .16 * (1 - lift)); u.uPalmAt.value.set(TERRACE[0], TERRACE[1] + .55 + .80 * lift, TERRACE[2] + .1 - .16 * lift)
      for (let i = 0; i < 3; i++) { const q = drift * (.10 + .03 * i) + i * 2.1, v = u.uPool.value[i]; v.set(Math.sin(q) * 4.6, 2.5 + 2.2 * i + Math.sin(q * 1.7), 3.6 + Math.cos(q)); u.uPoolLight.value[i] = .7 * lit * ease(1.5 + i * .4, 3.5 + i * .4, since) }
      // the first lantern: out of the hands, up along the breast, to the shadow under the summit
      const gone = since < 0 ? 0 : ease(.2, 3, since), home_ = since < 0 ? 0 : ease(.45, .98, home), h = rise * (1 - home_), back = since < 0 ? ease(0, 2.5, age) : 0
      u.uLampAt.value.set(.04 - .25 * soft(.05, .6, h) + .75 * soft(.4, 1, h), mix(TERRACE[1] + .26, 5.45, h) + .03 * Math.sin(drift * 1.1) + gone * (1 - home_) * 5, mix(TERRACE[2] + .18, 2.3, soft(.1, .9, h)) + gone * (1 - home_) * 2.5)
      const shine = (.92 + .05 * Math.sin(drift * 3.1) + .04 * Math.sin(drift * 7.7)) * (since < 0 ? back : mix(1 - ease(1.5, 3, since), 1, home_)); u.uLampGlow.value = shine; u.uLamp.value = .55 * shine; u.uLampSize.value = .062 * SCALE
      u.uArms.value = ease(0, .05, h) * (1 - .55 * ease(.10, .35, h)); u.uManLight.value = .5 * shine * (1 - .6 * ease(0, .3, h)) + .5 * lit; u.uPalm.value = .8 * lit
      Object.assign(base, {bow: u.uBow.value, warm: u.uWarm.value, lit, cloud: u.uCloud.value, gone: u.uGone.value, moon: u.uMoon.value, lampGlow: shine, lamp: u.uLamp.value}); base.lampAt.copy(u.uLampAt.value); base.pool = [...u.uPoolLight.value]

      const aspect = width / Math.max(1, height), k = since < 0 ? 0 : soft(-.1, 3, since) * stay, late = since > 0 ? ease(3, 15, since) * stay : 0
      const out = 0 // while stay holds, the eye goes back and out slowly, so the whole figure is there to leave
      const D = mix(3.0, 21.5 - 3.6 * late - 2.2 * ease(.7, 1.6, aspect), k) + out * k, turn = mix(.30 + .03 * Math.sin(drift * .1), mix(-.16 + .34 * late + .04 * Math.sin(drift * .2), 0, ease(14, 30, since) * (site.stay ? 1 : 0)), k), fov = mix(86, 42, k), y = mix(3.48, 4.9 + 1.0 * late, k) + out * .3 * k, cz = mix(TERRACE[2], 0, k), pitch = mix(.16, 0, k)
      p.set(Math.sin(turn) * D, y, cz + Math.cos(turn) * D); aim.set(0, y + Math.tan(pitch) * D, cz)
      const come = approached && !entered ? 0 : ease(0, 8, age - (entered ? enteredAt : 0)), w = mix(come, 1, k) // the eye begins behind the gate, looking in, and drifts to its quiet seat; in the great picture it is already there
      p.lerpVectors(gateSeat, p, w); aim.lerpVectors(gateAim, aim, w)
      eye.position.copy(p).multiplyScalar(SCALE); eye.fov = fov; eye.aspect = aspect; eye.lookAt(aim.multiplyScalar(SCALE))
      shift = mix(.30, .26 - .03 * late, k); lens(); eye.updateMatrixWorld()
      u.uEye.value.copy(p); u.uGlowAt.value.set(mix(.22, .3, k), mix(.80, .84, k))
      by_.set(0, mix(15, 0, k), mix(15, -6, k)); her.step(hh, eye, dt) // by the terrace in the quiet picture; low before the whole figure in the great one, at a quarter of her strength
      mine = {k, rgb: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}
      const c = u.uHerAt.value; c.set(her.at.x / SCALE, her.at.y / SCALE, her.at.z / SCALE, her.radius * her.here / SCALE); u.uHerLight.value.set(mine.rgb[0] * (1 - .75 * k), mine.rgb[1] * (1 - .75 * k), mine.rgb[2] * (1 - .75 * k), 1 / (Math.max(.02, c.w * her.reach) ** 2))
      site.see(eye,1,1)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
