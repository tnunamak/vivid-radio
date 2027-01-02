// Somebody with a straw hat and a lantern walks through a meadow at dusk. Then the wind lifts us, and the meadow is two faces, forehead to forehead, planted in flowers.
import {PX, LOW, drawing} from "./night-meadow-faces.js"
import * as G from "./night-meadow-shaders.js"
import {sharing} from "./night-join.js"
import {createLeave, leaving} from "./night-leave.js"
import {createHer} from "./night-her.js"
import {wreath,GATE,SHUT,WIDE as OUTSIDE} from "./night-meadow-place.js"
export const about = {name: "meadow", says: "a lantern walks through a meadow at dusk; the wind lifts us, and the whole meadow is two sleeping faces, forehead to forehead, painted in flowers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, TAN = Math.tan(FOV / 2 * Math.PI / 180), W = G.WIDE, DEEP = G.DEEP, PACE = .24, STRIP = [8, 0, 40], START = 20.5 // half its width, far end, near end
const linear = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => Math.pow(v / 255, 2.2))

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 2500), owned = [], V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),her=createHer(THREE,{tall:1.2,reach:7})
  const u = Object.fromEntries(Object.entries({uInnerAlpha:1,uWreath:1,uPort:0,uDots:1,uTime: 0, uTall: height, uLit: 0, uPool: 1.5, uLampOn: 1, uWind: 0, uGust: 0, uGap: 2.2, uBreath: 0, uTop: 0, uTrail: 1, uDusk: 1, uEye: V3(), uLamp: V3(), uRight: V3(1, 0, 0), uAspect: 1, uHorizon: 0, uTan: TAN, uNear: .22, uMelt: 0, uBloom: 0, uRing: 99, uRingOn: 0, uFlow: 0, uStep: 0, uHalo: 1, uLoose: 0, uRise: 0, uPicture: null, uSides: new THREE.Vector2(), uMap: new THREE.Vector4()}).map(([k, value]) => [k, {value}]))
  Object.assign(u,her.u)
  const add = (geometry, vertexShader, fragmentShader, order, own = {}, light = true, Kind = THREE.Mesh) => { const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...own}, side: THREE.DoubleSide, transparent: light, depthTest: true /* against the wreath and its bank only: nothing of the meadow writes its depth */, depthWrite: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2)
  // the drawing, as roots of linear light
  const broad = width > height * .8, {N, M, flat, blossoms} = yield* drawing(broad), bytes = new Uint8Array(N * M * 4), HALF = 262 / 320 /* the whole sheet, half across */, root = v => 255 * Math.pow(sat(v), 1.1), GRASS = [.06, .17, .21].map(root)
  for (let i = 0; i < N * M; i++) { const o = i * 4, k = flat[o + 3]; if (k > 0) { bytes[o] = root(flat[o]); bytes[o + 1] = root(flat[o + 1]); bytes[o + 2] = root(flat[o + 2]); bytes[o + 3] = 255 * sat(k) } else { bytes[o] = GRASS[0]; bytes[o + 1] = GRASS[1]; bytes[o + 2] = GRASS[2] } if (i % 2000 === 1999) yield "the drawing" }
  const picture = new THREE.DataTexture(bytes, N, M); picture.magFilter = picture.minFilter = THREE.LinearFilter; picture.needsUpdate = true; owned.push(picture); u.uPicture.value = picture; u.uMap.value.set(-N * PX / 2 * W, -LOW * W * DEEP, 1 / (N * PX * W), -1 / (M * PX * W * DEEP)); if (broad) u.uSides.value.set(92.8, 122.1); else u.uSides.value.set(61, 69.5)
  const look = (x, z) => { const i = Math.floor(x / W / PX + N / 2), j = Math.floor((-z / W / DEEP - LOW) / PX); return i < 0 || j < 0 || i >= N || j >= M ? -1 : (j * N + i) * 4 }
  // points: rows from far to near, so that the nearer ones lie over the farther ones. at: place / 128 and four small facts in one number (night-meadow-shaders.js, DOT_VERT); b: colour and a number of its own
  const MOST = broad ? 110000 : 80000, at = new Int16Array(MOST * 4), b = new Uint8Array(MOST * 4), far = -(LOW + 420 * PX) * W * DEEP, near = -LOW * W * DEEP, reachX = broad ? 640 * PX * W / 2 : 68, LEVELS = [[.80, 1e9], [.45, 44], [.27, 20]]; let many = 0, work = 0
  const dot = (x, y, z, facts, r, g, bl, id) => { if (many >= MOST) return; const o = many++ * 4; at[o] = Math.round(x * 255.9921875); at[o + 1] = Math.round(y * 255.9921875); at[o + 2] = Math.round(z * 255.9921875); at[o + 3] = facts; b[o] = 255 * Math.min(1, r); b[o + 1] = 255 * Math.min(1, g); b[o + 2] = 255 * Math.min(1, bl); b[o + 3] = 255 * id }
  for (let z0 = far; z0 < near; z0 += .8) for (let level = 0; level < 3; level++) { const [gap, reach] = LEVELS[level]; for (let z1 = z0; z1 < z0 + .8 - .01; z1 += gap) { const half = Math.min(reachX, Math.sqrt(Math.max(0, reach * reach - (z1 - 12) ** 2))); if (half < gap) continue
    for (let x0 = -half; x0 < half; x0 += gap) { const x = x0 + (random() - .5) * gap, z = z1 + (random() - .5) * gap, id = random(), dice = random(), shade = random(), o = look(x, z), grown = o < 0 ? 0 : bytes[o + 3] / 255; if (++work % 350 === 0) yield "dots"
      if (grown < .35 ? dice > .20 || dice > .20 * (1 - ease(.52, .84, Math.max(Math.abs(x) / W * (broad ? .68 : 1), Math.abs(z / W / DEEP - .06)))) : dice > Math.min(.97, grown * 2.2 - .55)) continue
      const inside = Math.abs(x) < 3.1 && z > STRIP[1] && z < STRIP[2] ? 4 : 0; let r, g, bl
      if (grown < .35) { const k = shade > .84 ? .75 : .12, bright = .8 + shade; r = mix(.05, x < 0 ? .34 : .13, k) * bright; g = mix(.13, x < 0 ? .12 : .17, k) * bright; bl = mix(.15, x < 0 ? .13 : .36, k) * bright }
      else { const bright = (.80 + .34 * shade) * (shade > .93 ? 1.18 : 1) / 255; r = bytes[o] * bright; g = bytes[o + 1] * bright; bl = bytes[o + 2] * bright; if (grown > .6 && grown < .9 && shade > .972 && random() < .8) { const k = bright * 255; r = (x < 0 ? 1 : .72) * k; g = (x < 0 ? .66 : .76) * k; bl = (x < 0 ? .48 : 1) * k } }
      dot(x, .55 + .4 * id, z, level + inside + (grown < .35 ? 0 : 8), r, g, bl, id) } } }
  for (let i = 0; i < blossoms.length; i++) { const [x, y, across, r, g, bl] = blossoms[i]; dot(x * W, .6, -y * W * DEEP, 16 * Math.floor(across * W * 60), root(r) / 255, root(g) / 255, root(bl) / 255, random()); if (i % 150 === 149) yield "blossoms" }
  const dots = new THREE.BufferGeometry(), places = new THREE.BufferAttribute(at.slice(0, many * 4), 4, true); dots.setAttribute("position", places /* three.js counts by this name */); dots.setAttribute("at", places); dots.setAttribute("b", new THREE.BufferAttribute(b.slice(0, many * 4), 4, true)); yield "dots"
  // the flowers near us, one by one
  const WARM = [[0xd5281c, 0], [0xd5281c, 0], [0xe4574a, 0], [0xf08a5a, 0], [0xf2b9a0, 3], [0xfff0dc, 1]].map(([h, k]) => [linear(h), k]), COOL = [[0x2f4fd8, 2], [0x3c62ea, 2], [0x8a6fe0, 3], [0xb39cf0, 0], [0xf2f4ff, 1], [0xf2f4ff, 1]].map(([h, k]) => [linear(h), k]), GREEN = [.030, .105, .105]
  const rows = [], SIZE = [.066, .050, .056, .046, .085]
  const plant = (x, z, tall, size, hero) => { const warm = x + (hero ? 0 : .5 * (random() - .5)) < 0, pick = Math.floor(random() * 6), jit = .8 + .4 * random(), [col, kind] = !hero && random() > .94 ? [[.05, .06, .06], 4] : (warm ? WARM : COOL)[pick]; rows.push([x, z, tall, SIZE[kind] * size, ...col.map(v => v * jit), kind, random(), random(), random(), random()]) }
  const MANY = 6600; for (let i = 0; i < MANY; i++) { const t = random(), z = mix(STRIP[1], STRIP[2], random()), x = (random() * 2 - 1) * (t < .62 ? 2.9 : STRIP[0]), side = Math.abs(x), tall = random(), wall = ease(.28, 1.5, side)
    if (i % 5 < 2) { const jit = .7 + .6 * random(); rows.push([x, z, mix(.35, 1.0, tall) * mix(.42, 1, wall), .009 + .009 * random(), ...GREEN.map(v => v * jit), 5, random(), random(), random(), random()]) }
    else if (side < .24 && random() < .6) continue; else plant(x, z, mix(.50, .95, tall) * mix(.38, 1, wall) + (tall > .92 ? .18 : 0), mix(.75, 1.25, random()), false)
    if (i % 100 === 99) yield "flowers" }
  for (let z = STRIP[1]; z < STRIP[2]; z += .8) for (const s of [-1, 1]) plant(s * mix(.42, .92, random()) + .08, z + .5 * random(), mix(1.12, 1.48, random()), mix(1.35, 1.9, random()), true) // the few large ones
  const order = Array.from({length: 60}, () => []); for (const r of rows) order[Math.min(59, Math.floor((r[1] - STRIP[1]) / (STRIP[2] - STRIP[1]) * 60))].push(r); yield; let all = []; for(const o of order){all=all.concat(o.sort((a,b)=>a[1]-b[1]));yield "rows"}
  const bloom = new THREE.InstancedBufferGeometry(); bloom.setAttribute("position", new THREE.Float32BufferAttribute([0, 1].flatMap(p => [-1, -1, p, 1, -1, p, -1, 1, p, 1, 1, p]), 3)); bloom.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]); for (let j = 0; j < 3; j++) { const t = new Float32Array(all.length * 4); for(let i=0;i<all.length;i++){const r=all[i];for(let m=0;m<4;m++)t[i*4+m]=r[j*4+m];if(i%600===599)yield "flower list"} bloom.setAttribute("abc"[j], new THREE.InstancedBufferAttribute(t, 4)); yield } bloom.instanceCount = all.length
  const back = {value: new THREE.Vector2(-1e3, 0)}, front = {value: new THREE.Vector2(0, 1e3)}
  const sky=add(quad,G.SKY_VERT,G.SKY_FRAG,0),ground=add(quad,G.GROUND_VERT,G.GROUND_FRAG,1),dotM=add(dots,G.DOT_VERT,G.DOT_FRAG,2,{},true,THREE.Points)
  const f1 = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 3, {uSlice: back}), walker = add(quad, G.WALK_VERT, G.WALK_FRAG, 4), f2 = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 5, {uSlice: front}), halo = add(quad, G.HALO_VERT, G.HALO_FRAG, 6)
  const loose = new Float32Array(520 * 4).map(() => random()), petals = new THREE.BufferGeometry(); petals.setAttribute("position", new THREE.BufferAttribute(new Float32Array(520 * 3), 3)); petals.setAttribute("a", new THREE.BufferAttribute(loose, 4)); const blown = add(petals, G.PETAL_VERT, G.PETAL_FRAG, 7, {}, true, THREE.Points)

  const outside=yield* wreath(THREE,u,random,scene);yield "outside";
  const leave=createLeave(THREE,scene,{outside:outside.meshes,solid:outside.meshes.slice(0,2),like:sky.material});yield* sharing([sky.material,ground.material,leave.veil.material]);yield* leave.prepare();yield "shared sky, ground and veil";const inner=[sky,ground,dotM,f1,walker,f2,halo,blown],vis=new Map(inner.map(m=>[m,true]))
  let since = -1, home = 0, was = 0, build = 0, low = 0, level = 0, swell = 0, wind = 0, dist = 14, along = START, stepped = 0, gap = 2.2, rise = 0, free = 0, ring = 99, flow=0,kicked=0,gone=-1,walkAt=0,seenOwn=0,still=0/* steps since the stage last asked with another lens than ours */,entered=false,entryBlend=0,T=0,ready=false
  const from=V3(),centre=V3(0,10.5,40),beforeQ=new THREE.Quaternion(),aimQ=new THREE.Quaternion(),comp=new THREE.Quaternion(),corners=Array.from({length:8},()=>V3()),p=V3(),lo=V3(),hi=V3(),herAt=new THREE.Vector4(),herLight=new THREE.Vector4(),AWAY=98
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.18,see(e,own,room,she){if(!ready)return;const mine=own<1
    if(mine&&gone<0){if(since>=0&&seenOwn>.5&&(own<seenOwn-1e-5||still>60/* she was here, so this is the first picture of leaving */))gone=0;seenOwn=own;still=0;if(since<0&&own>.002&&room>0)entered=true}
    const left=gone>=0,k=left?ease(.3,3.8,gone):0
    if(mine&&left){for(let i=0;i<8;i++)corners[i].set(mix(SHUT[i&1?3:0],OUTSIDE[i&1?3:0],k),mix(SHUT[i&2?4:1],OUTSIDE[i&2?4:1],k),mix(SHUT[i&4?5:2],OUTSIDE[i&4?5:2],k));const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),settle=soft(.5,3.8,gone)*(1-ease(9.15,10.4,gone)),aimHold=ease(0,3,gone)*(1-ease(9.1,10.4,gone));from.copy(e.position);beforeQ.copy(e.quaternion)
      e.position.x*=1-hold;e.position.y+=5*fly;e.position.z+=AWAY*fly;const need=OUTSIDE[5]+(OUTSIDE[3]+.8)*e.projectionMatrix.elements[0]/.82;e.position.y=mix(e.position.y,15.0,settle);e.position.z=mix(e.position.z,need,settle)
      if(gone>.3&&gone<10.4){e.lookAt(centre);aimQ.copy(e.quaternion);e.quaternion.copy(beforeQ).slerp(aimQ,aimHold);e.updateMatrixWorld();if(gone>=3.8&&gone<=9.1)for(let fitRound=0;fitRound<3;fitRound++){let span=0;for(const c of corners){p.copy(c).project(e);span=Math.max(span,Math.abs(p.x),Math.abs(p.y))}if(span<.90)break;e.position.z+=Math.max(2,(span/.88-1)*e.position.distanceTo(centre));e.lookAt(centre);e.updateMatrixWorld()}}
      e.updateMatrixWorld();comp.copy(e.quaternion).invert().premultiply(beforeQ);lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity);for(const c of corners){p.copy(c).sub(e.position).applyQuaternion(comp).add(from);lo.min(p);hi.max(p)}site.box.splice(0,6,...lo.toArray(),...hi.toArray());if(she)she.sub(from).applyQuaternion(comp.clone().invert()).add(e.position)
    }
    const leavingNow=mine&&left,go=leaving(leavingNow?gone:-1),a=leavingNow&&go.room<=.002?0:1,rim=!mine?0:left?go.out:e.position.z>34?1:0,far=e.position.z-40;const port=mine&&!left&&far>-.8;/* not before the bank is out of sight below: the ground inside would cut it off in a straight line */ u.uPort.value=port?1:0;back.value.y=port?1e3:walkAt; /* from outside the one with the lantern is so small that all the flowers go in one drawing */
    u.uDots.value=u.uPort.value?ease(125,80,far):1;u.uInnerAlpha.value=a;
    // The meadow is a closed picture behind the wreath. Keep the sky under it
    // as the lens turns up; the little planted faces come in WITH the wreath.
    for(const mesh of inner)mesh.visible=(vis.get(mesh)||leavingNow&&mesh===sky)&&a>.002&&(!u.uPort.value||mesh===sky||mesh===ground||(mesh===dotM?u.uDots.value>.002:mesh===blown||mesh===f2?false:mesh===walker||mesh===halo||far<80));
    outside.set(rim,!left,left?mix(2.5,.86,soft(.2,4.2,gone)):1,leavingNow?rim:0);
    if(leavingNow&&a>0)leave.on(go.room,go.light);else leave.off();
    u.uEye.value.copy(e.position);u.uRight.value.set(1,0,0).applyQuaternion(e.quaternion);const c=u.uHerAt.value,l=u.uHerLight.value;if(she)c.set(mix(she.x,herAt.x,own),mix(she.y,herAt.y,own),mix(she.z,herAt.z,own),mix(1.15,herAt.w,own));else c.copy(herAt);l.copy(herLight);l.w=1/(Math.max(.05,c.w)*her.reach)**2
  }}
  return {scene,eye,place:site,
    step({dt,age,music:m,her:h}) {dt=Math.min(.05,Math.max(0,dt||0));T+=dt;still++;age=Number.isFinite(age)?age:T;if(gone>=0)gone+=dt;if(!site.stay||since>=0)entryBlend=1;else if(entered)entryBlend=Math.min(1,entryBlend+dt/4.5)
      if ((m.release > .05 && was <= .05||m.after>.5) && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if(since>4&&!site.stay&&gone<0){const way = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(way - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height), wide = ease(.6, 1.4, aspect)
      build = since < 0 ? sat(m.build) : build * (1 - Math.min(1, dt)); const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1.5, since)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.2); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .5 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .6))
      if (since < 0) dist += (mix(14, 11.5, .6 * sat(m.build) + .4 * sat(m.gather)) - dist) * Math.min(1, dt * .6)
      const k = since < 0 ? 0 : soft(.15, 2.95, since) * stay, late = since > 0 ? ease(3, 17, since) * stay : 0, top = ease(.06, .92, k)
      const FAR = mix(W / (2 * TAN * Math.min(1, aspect)) * 1.02, W * 1.78 / (2 * TAN), wide) * (1 - .07 * late), D = dist * Math.pow(FAR / dist, k)
      const pitch = mix(2.2, 64, top) * Math.PI / 180, place = mix(.17, mix(.36, .49, wide), top), slant = pitch - Math.atan(place * TAN)
      const pace = PACE * (1 + 1.3 * stay) / (1 + Math.max(0, 3 - along) * .5); along -= pace * dt; stepped += dt * pace * 7.5 // from above the lantern is seen in the dark between the faces, and comes to where they meet
      wind += dt * mix(.11 + .10 * build + .25 * gather, .10 + .10 * swell + .05 * level, top)
      const nearer = since < 0 ? 0 : ease(3.2, 6.2, since + low * .8) * stay; gap += (mix(2.3, 0, nearer) - gap) * Math.min(1, dt * 2)
      const x0 = .12, ax = mix(x0, 0, top), az = mix(along, 0, ease(.3, 1, k)), ay = mix(1.0, 0, top)
      const entry=soft(.3,1,entryBlend);eye.position.set(ax,mix(3.8,ay+D*Math.sin(slant),entry),mix(GATE[2]-4.6,az+D*Math.cos(slant),entry)); eye.rotation.set(-pitch, 0, 0); eye.aspect = aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld()
      u.uEye.value.copy(eye.position); u.uAspect.value = aspect; u.uTall.value = height; u.uTime.value = age; u.uTop.value = top; u.uHorizon.value = Math.tan(pitch) / TAN; vis.set(sky,u.uHorizon.value<1.1)
      u.uWind.value = wind; u.uGust.value = mix(.15 + .25 * build + .6 * gather, .5 + .5 * swell, top); u.uGap.value = gap * ease(.25, 1, top); u.uBreath.value = (Math.sin(age * .9) * .6 + low) * top
      u.uLit.value = since < 0 ? 0 : ease(.5, 2.8, since) * stay * (.86 + .14 * level);
      const kick = m.hitKick > .5 && kicked <= .5; kicked = m.hitKick ?? 0; ring += dt * 17; if (since > 4.6 && stay > .9 && (kick && ring > 62 || ring > 84)) ring = 0; u.uRing.value = ring; u.uRingOn.value = nearer * ease(0, 8, ring) * (1 - ease(45, 80, ring)); flow += dt * (.9 + .8 * swell + .5 * level) * top; u.uFlow.value = flow // light runs out over both faces from where they touch
      u.uLamp.value.set(.46, 1.02, along); u.uLampOn.value = (.9 + .05 * Math.sin(age * 3.1) + .05 * Math.sin(age * 7.3)) * (1 + .25 * gather); u.uPool.value = mix(1.25 + .5 * build + .6 * gather, 4.2, top); u.uTrail.value = mix(.5 + .5 * build, .8, top); u.uMelt.value = ease(26, 88, D); u.uBloom.value = ease(.66, .97, k); u.uHalo.value = Math.max(1.1, D * .030); u.uStep.value = stepped * Math.PI
      free += ((since < 0 ? .10 * gather : (.10 + .12 * swell + .50 * ease(0, .5, since) * (1 - ease(1.2, 2.8, since))) * stay) - free) * Math.min(1, dt * 2.5); rise += dt * (since < 0 ? .03 : .04 + .75 * ease(0, .8, since) * (1 - ease(1.8, 4, since))); u.uLoose.value = free; u.uRise.value = rise; vis.set(blown,free>.002)
      back.value.y = front.value.x = walkAt = along + .02; vis.set(f1,D<90);vis.set(f2,D<90);vis.set(walker,D<220);her.step(h,eye,dt);herAt.copy(u.uHerAt.value);herLight.copy(u.uHerLight.value);ready=true;site.see(eye,1,1)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() {leave.dispose();outside.dispose();for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
