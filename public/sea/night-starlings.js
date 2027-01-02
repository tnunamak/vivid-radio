// Early evening, a bare tree on a soft hill over a valley of mist, and somebody small who holds up a hand on which one bird sits. Far off hangs a smoke, comes nearer, and is a flock that folds and turns.
// Then the hand goes up, the bird flies, and the ten thousand pour together behind it into one bird as large as the sky. On leaving, the flock gathers on the crown of the great tree in the sea.
// The birds are in night-starlings-flock.js; the sky, the hill, the tree, the person and the first bird in night-starlings-land.js.
import {createLeave, leaving, createLookBack} from "./night-leave.js"
import {FLOCK_FRAG, FLOCK_VERT, flock} from "./night-starlings-flock.js"
import * as L from "./night-starlings-land.js"
import * as P from "./night-starlings-place.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
export const about = {name: "starlings", says: "somebody small under a bare tree holds up a hand with one bird on it; it flies, and the whole flock pours together behind it into a single bird as large as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, TAN = Math.tan(FOV * Math.PI / 360), NEAR = 23, FAR = 62, LOW = -2.0, WHOLE = 2.95, BIRD = .36, AWAY = 118
const YAW = .30, PITCH = .74, ROLL = .17 // how the great bird lies in the air: it comes over us with its head to the upper right, and its right wing is the far one

export function* create({THREE, quality, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .5, 700), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uOpen: 1, uOut: 0, uReturn: 0, uSettle: 1, uFold: 0, uTurn: 0, uSheet: 13, uLoose: .62, uSpan: 24, uWave: 0, uBack: 0, uSize: .34, uPixel: .001, uBloom: 0, uLate: 0, uHold: 0, uPulse: 0, uPulseGlow: 0, uWind: 0, uAspect: 1, uFly: 1, uBeat: 0, uFace: -1, uFirstSize: 0,
    uRay: new THREE.Vector4(1, 1, 0, 0), uWing: new THREE.Vector4(0, 0, 0, 1), uLift: new THREE.Vector2(.52, -.08), uAt: new THREE.Vector2(0, .46), uHand: new THREE.Vector2(.5, 1.6), uEye: V3(), uFlock: V3(), uBirdAt: V3(), uWingWay: V3(1, 0, 0), uHeadWay: V3(0, 1, 0), uBackWay: V3(0, 0, -1), uFirst: V3(), uRiver: [V3(), V3(), V3(), V3()]}).map(([k, value]) => [k, {value}]))
  const her = createHer(THREE, {tall: 2.3}); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, light = false, write = !light) => {
    const fade = typeof fragmentShader === "string" ? fragmentShader.replace('void main(){', 'uniform float uOpen; void main(){').replace(/gl_FragColor\s*=\s*([^;]+);/g, 'gl_FragColor=($1)*uOpen; if(gl_FragColor.a<.001)discard;') : null
    const material = typeof vertexShader === "string" ? new THREE.ShaderMaterial({vertexShader, fragmentShader: fade, uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: write, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}) : vertexShader
    const mesh = new THREE.Mesh(geometry, material); mesh.userData.insideWrite=write; mesh.userData.insideLight=light; mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  const count = Math.round(5700 + 2800 * sat(quality?.detail ?? .6)); u.uSize.value = .34 * Math.sqrt(12000 / count) // fewer birds are larger ones: the cloth stays as close
  const quad = new THREE.PlaneGeometry(2, 2)
  add(quad, L.SKY_VERT, L.SKY_FRAG, 0, false, false); yield "the sky"
  add(yield* L.ground(THREE), L.HILL_VERT, L.HILL_FRAG, 1)
  add(yield* L.tree(THREE, [-2.5, L.hill(-2.5, -.6) - .08, -.6]), L.TREE_VERT, L.TREE_FRAG, 2)
  add(yield* L.grass(THREE, random, 3600), L.GRASS_VERT, L.GRASS_FRAG, 3)
  const smoke = add(yield* flock(THREE, 1500, random, true), FLOCK_VERT, FLOCK_FRAG, 4, true)
  add(yield* flock(THREE, count, random), smoke.material, null, 4.1, true)
  const person=add(quad, L.MAN_VERT, L.MAN_FRAG, 5, true)
  const first = add(quad, L.BIRD_VERT, L.BIRD_FRAG, 6, true); // one program, the same two silhouettes

  const inside = scene.children.slice(), onTree={value:0}, solid = new THREE.ShaderMaterial({uniforms:{...u,uOpen:onTree}, vertexShader:P.TREE_V, fragmentShader:P.TREE_F, side:THREE.DoubleSide, transparent:true, depthWrite:true, toneMapped:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor}), outside = new THREE.Mesh(yield* P.exterior(THREE, random), [solid]); outside.frustumCulled=false; outside.visible=false; outside.renderOrder=4.8; scene.add(outside); owned.push(outside.geometry,solid); yield "the tree in the sea"
  const leave = createLeave(THREE, scene, {outside:[outside], like:person.material}); yield* sharing([person.material, first.material, leave.veil.material]); outside.geometry.userData.ordered = true; yield* leave.prepare(); yield "the way out"
  // The eye always looks level, and the picture is moved on its plate as in a view camera: the place where the person stands is pinned to a point of the picture, and all the rest follows from where the eye is.
  const farSmoke = V3(), overTree = V3(), last = V3(-L.SUN[0] * FAR, LOW, FAR) /* there the eye, the person and the sun are in one line */
  let P0 = 1, P5 = 1, aside = 1, aspect = 1, sheet = 13, lastX = 0, lastY = 0
  const put = (out, x, y, far, from, sx, sy) => out.set(from.x + (x + sx) / P0 * far, from.y + (y + sy) / P5 * far, from.z - far)
  const lay = () => {
    aspect = width / Math.max(1, height); P5 = 1 / TAN; P0 = P5 / aspect; aside = Math.min(1, .69 / aspect)
    const from = V3(0, .8, NEAR), sx = -.25 * aside, sy = -P5 * .8 / NEAR
    put(farSmoke, .44 * aside, .60, 215, from, sx, sy); put(overTree, .34 * aside, .70, 90, from, sx, sy)
    sheet = Math.min(.66 * TAN * 90 * aspect, .46 * TAN * 90); u.uLoose.value = .62 * sheet / 13
    u.uSpan.value = Math.min(1.02 * TAN * AWAY * aspect, .90 * TAN * AWAY)
    lastX = -P0 * last.x / FAR + .58 * aside; lastY = -P5 * last.y / FAR + .16
    const r = u.uRiver.value; put(r[1], .29 * aside, -.04, 74, last, lastX, lastY); put(r[2], -1.05 * aside, .26, 100, last, lastX, lastY)
  }
  lay()

  const from = V3(), hand = V3(), head = V3(), seat = V3(), way = V3()
  let since = -1, home = 0, was = 0, wasKick = 0, near = 0, fold = 0, level = 0, low = 0, hold = 0, build = 0, pulse = 9, stroke = 0, push = 0, flutter = 0, restless = 0
  let gone=-1,seenOwn=0,ready=false; const lit=V3(),seen=V3(),before=V3(),corner=V3(),aim=V3(0,4,24),min=V3(),max=V3(),turn0=new THREE.Quaternion(),turn1=new THREE.Quaternion(),UP=V3(0,1,0),frame=new THREE.Matrix4()
  const BACK=92,WIDE=P.BOX
  const lookBack=createLookBack(THREE);
  const pullBack=e=>{
    // The lens in the sea turns away from the tree. Fly back before it.
    lookBack.from(e,gone);const fly=soft(0,5.6,gone),hold=ease(0,3,gone),face=hold
    before.copy(e.position);turn0.copy(e.quaternion);const M=e.projectionMatrix.elements
    const fit=30+20*Math.max(Math.abs(M[0])/.90,Math.abs(M[5])*1.15) // the crown fills the picture's width, or in a wide one the tree its height
    let dx=-before.x*hold,dy=5*fly,dz=Math.max(BACK*fly,(fit-before.z)*ease(0,4,gone)*face)
    e.position.set(before.x+dx,before.y+dy,before.z+dz)
    turn1.setFromRotationMatrix(frame.lookAt(e.position,aim,UP)); e.quaternion.slerp(turn1,face)
    M[8]*=1-face;M[9]*=1-face;e.projectionMatrixInverse.copy(e.projectionMatrix).invert();({x:dx,y:dy,z:dz}=lookBack.to(e,before,turn0))
    // Same cut as the moved lens. With rotation unchanged this is exactly WIDE - [dx,dy,dz].
    // Transform the eight corners back through the original lens rotation if it has turned.
    turn1.copy(e.quaternion).invert();turn0.multiply(turn1);min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity)
    for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(turn0).add(before);min.min(corner);max.max(corner)}
    site.box[0]=min.x;site.box[1]=min.y;site.box[2]=min.z;site.box[3]=max.x;site.box[4]=max.y;site.box[5]=max.z
    return [dx,dy,dz]
  }
  const site={gate:P.GATE.slice(), box:P.BOX.slice(), stay:false, glow:.2,
    see(e,own,open,she){
      if(!ready)return
      const mine=own<1;if(mine&&gone<0){if(since>=0&&own<seenOwn-1e-5&&seenOwn>.5){gone=0;u.uSettle.value=0}seenOwn=own}
      // On the actual way back the bird stays whole until the sea is there, then the paper flock is on the tree.
      let dx=0,dy=0,dz=0;if(mine&&gone>=0)[dx,dy,dz]=pullBack(e)
      const left=mine&&gone>=0,go=leaving(left?gone:-1),k=left?go.out:mine?1-ease(.10,.99,own):0,part=left?go.room:1-(1-ease(0,1,open))**2,veiled=mine&&part>.002&&(left||part<.995||k>.002) /* the tree comes over the finished room until it is gone: with the room's depth the hill would cut its roots off in one picture */,room=part>.002?1:0 // the room is always whole: what fades it, fades it as one picture
      u.uOut.value=k; outside.visible=k>.002; outside.geometry.groups=outside.geometry.userData.solid
      u.uOpen.value=room; onTree.value=left?1-k:ease(0,.7,part) /* the painted evening in the split is gone before the real one is clear: two suns otherwise */; outside.geometry.setDrawRange(onTree.value<1?0:12,Infinity) /* and then its two sheets are left out: nobody sees them, and they are large */; if(veiled)leave.on(part,go.light,k);else leave.off()
      for(const o of inside){o.visible=room>.002&&(o!==first||u.uFirstSize.value>.002);o.material.depthWrite=o.userData.insideWrite&&room>.995;o.material.transparent=o.userData.insideLight||room<.995}
      u.uEye.value.copy(e.position); const M=e.projectionMatrix.elements
      u.uRay.value.set(M[0],M[5],M[8],M[9]); u.uPixel.value=2/M[5]/Math.max(1,height)
      const a=u.uHerAt.value,l=u.uHerLight.value;if(she){seen.copy(she);seen.x+=dx;seen.y+=dy;seen.z+=dz;seen.lerp(her.at,own)}else seen.copy(her.at);a.set(seen.x,seen.y,seen.z,mix(1.15,her.radius,own));l.set(lit.x,lit.y,lit.z,1/(Math.max(.05,a.w)*her.reach)**2)
    }}
  return {scene, eye, place:site,
    step({dt, age, music: m, her:h}) {
      if (since < 0 && m.release > .05 && was <= .05) { since = 0; home = 0; stroke = .55 } was = sat(m.release)
      if (since >= 0) since += dt; if(gone>=0)gone+=dt; u.uSettle.value=gone>=0?sat((gone-.8)/8.5):1; u.uReturn.value=ease(0,3,since); // the bird holds, then the flock settles on the crown in the sea
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), k = soft(0, 2.85, since) * stay, bloom = ease(.2, 2.7, since) * stay, late = ease(3, 15, since) * stay
      level += (sat(m.level) - level) * Math.min(1, dt * .9); low += (sat(m.low) - low) * Math.min(1, dt * 2.5); build += ((since < 0 ? sat(m.build) : 0) - build) * Math.min(1, dt * 1.2); hold += ((since < 0 ? soft(0, 1, m.gather) : 0) - hold) * Math.min(1, dt * 2.2)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = sat(m.hitKick); push = Math.max(0, push - dt * .8); if (kick) push = Math.min(1, push + .25)

      // the cloth: it comes out of the haze while the song goes on, hangs over the tree when the breath is drawn, and goes back at rest
      const gather = sat(m.gather), want = since >= 0 && home < .05 ? 1 : sat(.64 * (1 - sat(m.hush)) + .15 * sat(m.build) + .40 * gather), rate = (.05 + .09 * gather) * dt
      near += Math.max(-rate * .8, Math.min(rate, (want - near) * dt * .6)); fold += dt * (.42 + .45 * level + .25 * hold)
      const n = ease(0, 1, near); u.uFlock.value.lerpVectors(farSmoke, overTree, n); u.uFlock.value.x += sheet * .12 * Math.sin(fold * .31) * n; u.uFlock.value.y += sheet * .06 * Math.sin(fold * .43 + 1)
      u.uSheet.value = sheet * (1 - .20 * hold) * (1 + .05 * low); u.uFold.value = fold; u.uTurn.value = .45 * Math.sin(fold * .21)
      pulse += dt; if (kick && pulse > 2) pulse = 0
      u.uPulse.value = .05 + pulse * .55; u.uPulseGlow.value = ease(0, .25, pulse) * (1 - ease(1.2, 2, pulse))

      // the great bird: where it is, how it leans, and its slow strokes
      u.uWave.value = Math.min(Math.max(since, 0), WHOLE); u.uBack.value = since < 0 ? 0 : home; if (since < 0) u.uWave.value = 0
      const turn = YAW + .05 * Math.sin(age * .19), bank = ROLL + .10 * Math.sin(age * .27 + .5), c = Math.cos(turn), s = Math.sin(turn), ch = Math.cos(PITCH), sh = Math.sin(PITCH), cb = Math.cos(bank), sb = Math.sin(bank)
      const bx = s * sh, by = c * sh, bz = -ch; u.uHeadWay.value.set(s * ch, c * ch, sh); u.uWingWay.value.set(c * cb + bx * sb, -s * cb + by * sb, bz * sb); u.uBackWay.value.set(bx * cb - c * sb, by * cb + s * sb, bz * cb)
      if (since > 0) stroke += dt * (1.25 + .25 * level + .20 * push) * (1 - .46 * Math.cos(stroke - .6)) // up slowly, down with weight
      const strong = .39 * ease(1.6, 3.4, since) * (1 - .25 * ease(6, 9, since) * (.5 + .5 * Math.sin(age * .5)))
      u.uWing.value.set(stroke % (Math.PI * 2), strong, ease(.9, 2.4, since), 1 + .16 * Math.sin(age * .7) + .25 * Math.max(0, -Math.sin(stroke)))
      put(u.uBirdAt.value, .02 * aside, .44 + .02 * late - .030 * Math.sin(stroke) * strong / .39, AWAY - 12 * late, last, lastX, lastY)
      u.uBloom.value = bloom * (.88 + .12 * level); u.uLate.value = late; u.uHold.value = hold; u.uWind.value = .4 * level + .6 * bloom

      // the hand, and the first bird: it sits, it flies before all the others, and when they loosen it comes back
      const lift = since < 0 ? 0 : ease(0, .65, since) * (1 - ease(.5, .9, home)); hand.set(mix(.52, .42, lift), mix(1.60, 2.02, lift) + .012 * Math.sin(age * 1.3) + .03 * hold, 0); u.uHand.value.set(hand.x, hand.y)
      seat.copy(hand); seat.x += .03; seat.y += .28 * BIRD; u.uRiver.value[0].set(hand.x + .2, hand.y + .3, -5); u.uRiver.value[3].copy(u.uBirdAt.value)
      head.copy(u.uHeadWay.value).multiplyScalar(.24 * u.uSpan.value).add(u.uBirdAt.value); u.uBeat.value = Math.sin(flutter) * .85 + .15
      if (since < 0) { restless += dt * (.5 + gather); flutter += dt * 15; u.uFirst.value.copy(seat); u.uFly.value = Math.max(0, u.uFly.value - dt * 2.5); u.uFace.value = Math.max(-1, u.uFace.value - dt * 3); u.uFirstSize.value = BIRD; from.copy(seat)
      } else if (home <= 0) {
        const q = Math.min(1, since * since / (since + .25) / 1.827), g = q * (1.6 - .6 * q), v = 1 - g, r = u.uRiver.value; flutter += dt * mix(17, 8, ease(.3, 2, since))
        way.copy(seat).multiplyScalar(v * v * v).addScaledVector(r[1], 3 * v * v * g).addScaledVector(r[2], 3 * v * g * g).addScaledVector(head, g * g * g); u.uFirst.value.copy(way)
        u.uFly.value = ease(0, .22, since); u.uFace.value = mix(-1, 1, ease(0, .40, since)); u.uFirstSize.value = mix(BIRD, 1.8, g) * (1 - ease(1.7, 2.2, since))
      } else { // out of the loosened sky, down to the hand
        const g = ease(.40, .97, home), v = 1 - g; flutter += dt * mix(9, 16, g); way.copy(u.uBirdAt.value).multiplyScalar(v * v * v); way.x += 3 * v * v * g * 5 * aside + 3 * v * g * g * 3.2; way.y += 3 * v * v * g * 12 + 3 * v * g * g * 4.5; way.z += 3 * v * v * g * -22; u.uFirst.value.copy(way).addScaledVector(seat, g * g * g)
        u.uFly.value = 1 - ease(.95, 1, home); u.uFace.value = -1; u.uFirstSize.value = mix(1.1, BIRD, g) * ease(.40, .52, home) }
      first.visible = u.uFirstSize.value > .002

      // the eye: back and down, until the person stands small before the sun and the sky has room
      const far = NEAR * (FAR / NEAR) ** k - .9 * build * (1 - k) + .5 * hold * (1 - k) + 3 * late, x = mix(.22 * Math.sin(age * .13), last.x, k) + .5 * late * Math.sin(age * .09), y = mix(.8, LOW, k)
      const ax = mix(.25, -.58, k) * aside, ay = mix(0, -.16, k), sx = -P0 * x / far - ax, sy = -P5 * y / far - ay
      eye.position.set(x, y, far); eye.rotation.set(0, 0, 0); eye.fov = FOV; eye.aspect = aspect; eye.updateProjectionMatrix(); shift(sx, sy)
      u.uEye.value.copy(eye.position); u.uRay.value.set(P0, P5, sx, sy); u.uPixel.value = 2 * TAN / Math.max(1, height); u.uAspect.value = aspect; u.uTime.value = age
      const d = Math.max(1, far - u.uBirdAt.value.z); u.uAt.value.set(P0 * (u.uBirdAt.value.x - x) / d - sx, P5 * (u.uBirdAt.value.y - y) / d - sy)
      her.step(h,eye,dt); lit.set(u.uHerLight.value.x,u.uHerLight.value.y,u.uHerLight.value.z); ready=true; site.see(eye,1,1)
    },
    resize(w, h) { width = w; height = h; lay(); eye.aspect = aspect; eye.updateProjectionMatrix(); shift(u.uRay.value.z, u.uRay.value.w) },
    dispose() { leave.dispose(); for (const o of new Set(owned)) o.dispose() }}
  function shift(sx, sy) { eye.projectionMatrix.elements[8] = sx; eye.projectionMatrix.elements[9] = sy; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld() }
}
