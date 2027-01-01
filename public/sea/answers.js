// What the water answers to a finger. Where it touches, a light stands under the fingertip in that same picture and a ring runs out from it. Where it
// draws, a wake of sparks stays in the water and drifts away. Before anybody has touched anything a light wanders through the water by itself
// (hand.js, invite), the lead turns to it, and so the sea shows what it can do.
// All of it is one call of small flat pieces, placed here on the processor. It never changes the light of the picture as a whole.
import * as THREE from "/vendor/three-160.module.js"

const RINGS = 5, SPARKS = 26, ALL = 1 + RINGS + SPARKS, GLOW = 0, RING = 1, SPARK = 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => (x = clamp(x)) * x * (3 - 2 * x)
const PALE = new THREE.Color(.10, .22, .95), ROSE = new THREE.Color(1.1, .12, .42) // in a white room light is colour, not brightness

const VERTEX = /* glsl */`
attribute vec4 aAt; attribute vec3 aLook; varying vec2 q; varying vec3 look;
void main(){ q=position.xy; look=aLook; vec4 v=viewMatrix*vec4(aAt.xyz,1.); v.xy+=q*aAt.w; gl_Position=aAt.w*aLook.z>0.?projectionMatrix*v:vec4(2.,2.,2.,1.); }`
// look: kind, age, strength
const FRAGMENT = /* glsl */`
precision mediump float; uniform vec3 uTint,uWarm; uniform float uPale; varying vec2 q; varying vec3 look;
void main(){ float r=length(q),k=look.x,l; vec3 c; if(r>1.)discard; float rim=1.-r*r;
  if(k<.5){ l=(exp(-r*r*7.)*.75+exp(-r*r*90.)*1.1)*rim; c=mix(uTint,uWarm,exp(-r*r*22.)); }
  else if(k<1.5){ float w=.018*sin(atan(q.y,q.x)*5.+look.y*9.),d=r-.9+w,e=r-.66-w; l=(exp(-d*d*900.)+.45*exp(-e*e*700.)+.10*smoothstep(.2,.9,r))*min(1.,rim*6.); c=mix(uWarm,uTint,look.y); }
  else { l=exp(-r*r*26.)*1.5+exp(-r*r*5.)*.22*rim; c=mix(uTint,uWarm,look.y); }
  vec3 e=c*l*look.z; float m=max(e.r,max(e.g,e.b)); gl_FragColor=vec4(e*mix(1.,.8,uPale),uPale*m/(m+.30)); }`

export function create({camera, water, random, reduced}) {
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 3), 3)
  for (const a of [at, look]) a.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aAt", at); g.setAttribute("aLook", look); g.instanceCount = ALL
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1)
  const tint = new THREE.Color(), warm = new THREE.Color(), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    uniforms: {uTint: {value: tint}, uWarm: {value: warm}, uPale: water.uniforms.uPale}, vertexShader: VERTEX, fragmentShader: FRAGMENT}))
  mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.userData.shadow = false
  const V = () => new THREE.Vector3(), R = V(), U = V(), B = V(), ray = V(), here = V(), to = V(), drop = () => ({p: V(), v: V(), age: 9, life: 1, size: 0, power: 0})
  const rings = Array.from({length: RINGS}, drop), sparks = Array.from({length: SPARKS}, drop)
  let presses = 0, ring = 0, spark = 0, run = 0, gap = .3, glow = 0, left = 0, awake = false, nx = 0, ny = 0, last = 0, far = 9, drawn = 0
  // Where the finger is in the water: as far as the lead, or in front of what stands nearer.
  const place = frame => { const f = water.finger, t = Math.tan(camera.fov * Math.PI / 360); R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion); B.set(0, 0, -1).applyQuaternion(camera.quaternion)
    const deep = Math.max(2.5, to.copy(frame.lead.position).sub(camera.position).dot(B)); ray.copy(B).addScaledVector(R, f.x * t * camera.aspect).addScaledVector(U, f.y * t); far = deep
    if (water.clear) for (let r = 1.5; r < deep; r += .6) if (water.clear(camera.position.x + ray.x * r, camera.position.y + ray.y * r, camera.position.z + ray.z * r) < .35) { far = Math.max(1.2, r - .6); break }
    here.copy(camera.position).addScaledVector(ray, far) }
  const cast = (d, size, life, power, speed = 0) => { const a = random() * 6.28; d.age = 0; d.size = size; d.life = life; d.power = power; d.p.copy(here); d.v.copy(R).multiplyScalar(Math.cos(a) * speed).addScaledVector(U, Math.sin(a) * speed) }
  const put = (i, kind, p, size, age, power) => { at.setXYZW(i, p.x, p.y, p.z, size); look.setXYZ(i, kind, age, power) }
  return {
    object: mesh,
    step(frame) {
      const f = water.finger, {dt} = frame; if (!f) return
      const pressed = f.presses !== presses; presses = f.presses
      if (!f.on && !pressed) { if (left > 0) left -= dt; else awake = false; if (!awake) return } else left = 2.6
      if (f.on || pressed) { if (!awake || pressed) { nx = f.x; ny = f.y } awake = true; place(frame) }
      if (!reduced) {
        const unit = far / 9
        if (pressed) { run = 0; last = frame.t; cast(rings[ring++ % RINGS], 1.5 * unit, 1.15, 1); for (let k = 0; k < 7; k++) cast(sparks[spark++ % SPARKS], (.07 + .06 * random()) * unit, 1 + .5 * random(), .9, (.5 + .5 * random()) * unit) }
        if (f.on) run += Math.hypot((f.x - nx) * camera.aspect, f.y - ny) * 4.2 // metres, as if the lead were nine away
        for (let k = 0; k < 3 && run > gap; k++) { run -= gap; gap = .12 + .4 * random(); const d = sparks[spark++ % SPARKS]; cast(d, (.04 + .1 * random() ** 2) * unit, .9 + 1.1 * random(), .45 + .5 * f.on, .3 * unit); d.p.addScaledVector(d.v, .7 * random()) } // loose, as what a hand stirs up, and not a row of beads
        run = Math.min(run, gap)
        if (f.down && f.still > .6 && frame.t - last > 1.5) { last = frame.t; cast(rings[ring++ % RINGS], .8 * unit, 1.4, .45) } // it rests: the water goes on answering, softly
      }
      nx = f.x; ny = f.y
      for (const list of [rings, sparks]) for (const d of list) if (d.age < d.life) { d.age += dt; d.p.addScaledVector(frame.lead.velocity, dt * .72).addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * 1.8)) } // what lies in the water is passed, but not so fast that nobody sees it
    },
    draw(frame) {
      const f = water.finger
      mesh.visible = !mesh.layers.mask /* not ready yet: it waits its turn among what is in sight */ || !!f && (awake || f.on > 0) // untouched water has nothing to draw
      if (!f || !awake && !f.on) { if (glow) { glow = 0; look.array.fill(0); look.needsUpdate = true } return }
      if (f.on) place(frame) // the newest finger and the newest lens: the light sits under it in every picture
      glow = f.on ? f.down ? 1 : f.ghost ? f.on : f.on * 1.4 : glow * Math.exp(-Math.min(.1, Math.max(0, frame.t - drawn)) * 3.5); drawn = frame.t
      const pale = water.uniforms.uPale.value, unit = far / 9; tint.copy(water.uniforms.uShallow.value); tint.multiplyScalar(1.1 / Math.max(tint.r, tint.g, tint.b, .01)); warm.setRGB(1.35, .92, .55); if (pale > 0) { tint.lerp(PALE, pale * .8); warm.lerp(ROSE, pale * .8) }
      put(0, GLOW, here, (f.down ? 1.25 + .25 * Math.exp(-f.age * 5) : 1) * unit, 0, glow)
      rings.forEach((d, i) => { const a = clamp(d.age / d.life); put(1 + i, RING, d.p, d.size * (.12 + .88 * (1 - (1 - a) ** 2.4)), a, d.power * (1 - a) ** 1.6) })
      sparks.forEach((d, i) => { const a = clamp(d.age / d.life); put(1 + RINGS + i, SPARK, d.p, d.size * 2.2, a, d.power * smooth((1 - a) * 1.4)) })
      at.needsUpdate = look.needsUpdate = true
    },
    dispose() { g.dispose(); mesh.material.dispose() },
  }
}
