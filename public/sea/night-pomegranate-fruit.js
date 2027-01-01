// The rind in five torn segments with cream flesh and cut edges, the cracks that
// run through the vault, and the dusk outside with other fruits hanging like moons.
import {COMMON, SEGMENTS} from "./night-pomegranate-seeds.js"

const UNTURN = `vec3 unturn(vec3 p) { return vec3(p.x, .943 * p.y - .334 * p.z, .334 * p.y + .943 * p.z); }
`
export function* addRind(THREE, {mat, add, at, edge, R}) {
  const pos = [], nor = [], info = [], idx = [], ROWS = 26, COLS = 9, T0 = .012, T1 = 2.02
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  const inner = R + 2.4, outer = R + 6.6
  const face = function* (seg, kind, rows, cols, place) {
    const base = pos.length / 3
    for (let i = 0; i <= rows; i++) { for (let j = 0; j <= cols; j++) {
      place(i / rows, j / cols); pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); info.push(seg, kind, i / rows, j / cols)
    } if (i % 8 === 7) yield "rind" }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = base + i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const O = at(0, 0, 0, new THREE.Vector3()).clone(), t = new THREE.Vector3()
  const end = (k, w) => T1 - .16 * (.5 + .5 * Math.sin(w * 9 + k * 2.1)) - .1 * Math.sin(w * 23 + k)
  for (let k = 0; k < SEGMENTS; k++) { yield "rind"
    const phi = (th, w) => { const a = edge(k, th), b = edge(k + 1, th); return a + (b - a) * w }
    for (const [kind, rad, sign] of [[0, inner, -1], [1, outer, 1]])
      yield* face(k, kind, ROWS, COLS, (s, w) => { const th = T0 + (end(k, w) - T0) * s; at(th, phi(th, w), rad, p); q.copy(p).sub(O).normalize().multiplyScalar(sign) })
    for (const w of [0, 1]) yield* face(k, 2, ROWS, 2, (s, h) => {
      const th = T0 + (end(k, w) - T0) * s; at(th, phi(th, w), inner + (outer - inner) * h, p)
      at(th, phi(th, w) + .01, R, t); at(th, phi(th, w) - .01, R, q); q.sub(t).normalize(); if (w) q.multiplyScalar(-1)
    })
    yield* face(k, 2, 2, COLS, (h, w) => { const th = end(k, w); at(th, phi(th, w), inner + (outer - inner) * h, p); at(th + .01, phi(th, w), R, q); at(th - .01, phi(th, w), R, t); q.sub(t).normalize() })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 4)); g.setIndex(idx)
  add(g, mat(COMMON + `
    attribute vec4 aInfo; varying vec4 vInfo; varying vec3 vWorld, vNorm, vRest;
    void main() { vInfo = aInfo; vRest = position; vWorld = carry(position, aInfo.x); vNorm = carryDir(normal, aInfo.x);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.); }`, COMMON + `
    uniform float uOwn; uniform vec3 uEye;
    varying vec4 vInfo; varying vec3 vWorld, vNorm, vRest;
    void main() {
      vec3 n = normalize(vNorm), v = normalize(uEye - vWorld); if (dot(n, v) < 0.) n = -n;
      vec3 lg = uHeart - vWorld; float gd = length(lg); lg /= max(gd, .001);
      float reach = exp(-max(gd - 30., 0.) * .032) * smoothstep(0., .12, uOpen), wrap = .5 + .5 * dot(n, lg);
      float grain = .86 + .14 * sin(vRest.x * 1.9 + 2. * sin(vRest.y * 1.3)) * sin(vRest.z * 1.7 + vRest.y);
      vec3 col;
      if (vInfo.y < .5) {
        // behind the honeycomb: closed it is the gold that comes through the gaps, opened it is pale flesh
        float crown = pow(max(dot(normalize(vRest - uEye), uAxis), 0.), 7.);
        vec3 shut = vec3(.030, .006, .009) + vec3(.34, .125, .026) * crown * uCrownAmt * (1. - .3 * uGather);
        vec3 wide = vec3(.34, .135, .085) * grain * (.04 + .6 * reach * wrap);
        col = mix(shut, wide, smoothstep(.0, .5, uOpen));
      } else if (vInfo.y < 1.5) {
        float rim = pow(abs(1. - abs(dot(n, v))), 2.5);
        col = vec3(.060, .012, .016) * (.25 + reach * wrap) * grain + dusk(reflect(-v, n)) * (.10 + .5 * rim);
      } else {
        // the torn edge: cream, and the light comes through it
        float skin = smoothstep(.72, .98, vInfo.w);
        col = mix(vec3(.74, .44, .25), vec3(.36, .06, .05), skin * .7) * grain * (.05 + 1.15 * reach * (.35 + .65 * wrap));
        col += vec3(.55, .20, .06) * reach * pow(abs(1. - abs(dot(n, v))), 2.);
      }
      col = mix(col * 2.3 + vec3(.035, .005, .007), col, uOwn);   // from outside: dark red skin, not lost in a dark sea
      gl_FragColor = vec4(col, 1.);
    }`, {side: THREE.DoubleSide}), 1)
}

// Thin lines of gold: they lie between the seeds, which move apart to show them.
export function* addCracks(THREE, {mat, add, lines, O}) {
  const pos = [], side = [], along = [], idx = [], t = new THREE.Vector3(), r = new THREE.Vector3(), w = new THREE.Vector3()
  for (const line of lines) { yield "cracks"
    for (let i = 0; i < line.length; i++) {
      const a = line[Math.max(0, i - 1)].p, b = line[Math.min(line.length - 1, i + 1)].p, c = line[i], base = pos.length / 3
      t.copy(b).sub(a).normalize(); r.copy(c.p).sub(O).normalize(); w.crossVectors(t, r).normalize()
      const half = (.62 + .25 * Math.sin(i * 2.3)) * (1 - .75 * c.s)
      for (const e of [-1, 1]) { pos.push(c.p.x + w.x * e * half, c.p.y + w.y * e * half, c.p.z + w.z * e * half); side.push(e); along.push(c.along) }
      if (i) idx.push(base - 2, base, base - 1, base, base + 1, base - 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1))
  g.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1)); g.setIndex(idx)
  add(g, mat(COMMON + `attribute float aSide, aAlong; varying float vSide, vLit;
    void main() { vSide = aSide; vLit = smoothstep(aAlong, aAlong + .1, uReveal * 1.12) * (1. - smoothstep(.02, .14, uOpen));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `varying float vSide, vLit;
    void main() { float a = vLit * (1. - smoothstep(.2, 1., abs(vSide)));
      gl_FragColor = vec4((vec3(2.6, 1.15, .28) * a + vec3(1.4, 1.1, .6) * a * a * a) * a, a); }`,
  {side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 3)
}

export function* addEvening(THREE, {mat, add, scene, resources, fruits, drop}) {
  const sky = add(new THREE.SphereGeometry(1400, 32, 20), mat(`uniform vec3 uEye; varying vec3 vDir; void main() { vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + uEye, 1.); }`, COMMON + `
    uniform float uRoom; varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir), col = dusk(d);
      float g = max(dot(d, uAxis), 0.);
      col += vec3(1.1, .42, .10) * pow(max(g,0.), 14.) * uReveal * (1. - smoothstep(.06, .50, uOpen));   // the first light through the cracks
      vec3 c = floor(d * 130.), f = fract(d * 130.) - .5;
      float star = step(.9965, hash1(c.x * 1.7 + c.y * 57.3 + c.z * 113.1)) * (1. - smoothstep(.05, .22, length(f)));
      col += vec3(.40, .46, .48) * star * smoothstep(.05, .35, dot(d, uUp)) * uOpen;
      gl_FragColor = vec4(col * uRoom, uRoom);   // its sky: only as the place opens round her, premultiplied
    }`, {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), 0)

  // another fruit: five lobes of rind with a crown of points, a ball of seeds inside
  const pos = [], nor = [], seg = [], idx = [], ROWS = 22, COLS = 8
  for (let k = 0; k < 5; k++) { yield "evening"
    const base = pos.length / 3
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) {
      const s = i / ROWS, w = j / COLS, phi = (k + w) / 5 * Math.PI * 2, tip = 1 - Math.abs(w * 2 - 1)
      let rad, y
      if (s < .76) { const a = s / .76 * 2.86; rad = Math.sin(a) * (1 + .035 * Math.cos(5 * phi)); y = -Math.cos(a) * .94 }
      else { const c = (s - .76) / .24; rad = .275 - .07 * Math.sin(c * 2.6) + .20 * c * c; y = .90 + c * (.16 + .34 * tip) }
      pos.push(Math.cos(phi) * rad, y, Math.sin(phi) * rad); const l = Math.hypot(rad, y * 1.05)
      nor.push(Math.cos(phi) * rad / l, y / l, Math.sin(phi) * rad / l); seg.push((k + .5) / 5 * Math.PI * 2)
    }
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const a = base + i * (COLS + 1) + j, b = a + COLS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  const shell = new THREE.BufferGeometry(); resources.push(shell)
  shell.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); shell.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  shell.setAttribute("aSeg", new THREE.Float32BufferAttribute(seg, 1)); shell.setIndex(idx)
  yield "evening"; const ball = new THREE.IcosahedronGeometry(.80, 2), N = 210; resources.push(ball)
  const grains = new THREE.InstancedBufferGeometry(), spot = new Float32Array(N * 4); resources.push(grains)
  for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y); spot.set([Math.cos(a) * r, y, Math.sin(a) * r, (i * .61803) % 1], i * 4) }
  grains.index = drop.index; grains.setAttribute("position", drop.attributes.position); grains.setAttribute("normal", drop.attributes.normal)
  grains.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4)); grains.instanceCount = N
  const made = []
  for (const f of fruits) { yield "evening"
    const extra = {uWide: {value: 0}, uHaze: {value: f.haze}}
    const rind = new THREE.Mesh(shell, mat(COMMON + `attribute float aSeg; uniform float uWide; varying vec3 vNorm, vWorld, vRest;
      void main() { vec3 p = position, n = normal, ax = vec3(-sin(aSeg), 0., cos(aSeg));
        p = rotAxis(p + vec3(0., .94, 0.), -ax, uWide * .62) - vec3(0., .94, 0.); n = rotAxis(n, -ax, uWide * .62);
        vRest = position; vec4 w = modelMatrix * vec4(p, 1.); vWorld = w.xyz; vNorm = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + UNTURN + `
      uniform float uWide, uHaze, uRoom; varying vec3 vNorm, vWorld, vRest;
      void main() {
        vec3 n = unturn(normalize(vNorm)), v = unturn(normalize(cameraPosition - vWorld)); bool inside = dot(n, v) < 0.;
        vec3 air = dusk(-v), side = normalize(uGlow * -.25 - uUp * .55 + cross(uGlow, uUp) * .8);
        float lit = pow(max(.5 + .5 * dot(n, side),0.), 2.2), rim = pow(abs(1. - abs(dot(n, v))), 3.);
        vec3 col = vec3(.018, .016, .028) + vec3(.62, .185, .135) * lit + vec3(.30, .16, .12) * rim;
        col *= .94 + .06 * sin(vRest.x * 7. + 2. * sin(vRest.y * 5.)) * sin(vRest.z * 6. + vRest.y * 4.);
        if (inside) col = vec3(.72, .27, .14) * (.3 + .5 * uWide);
        gl_FragColor = vec4(mix(col, air, uHaze) * uRoom, uRoom);
      }`, {side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, extra))
    const core = new THREE.Mesh(ball, mat(`varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + UNTURN + `
      uniform float uWide, uHaze, uRoom; varying vec3 vWorld; void main() { gl_FragColor = vec4(mix(vec3(.30, .05, .03) * (.3 + uWide), dusk(unturn(normalize(vWorld - cameraPosition))), uHaze) * uRoom, uRoom); }`, {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, extra))
    const many = new THREE.Mesh(grains, mat(COMMON + `attribute vec4 aSpot; uniform float uWide; varying vec3 vNorm, vWorld; varying float vHash;
      void main() {                                                // its own seeds: some of them come loose too
        vec3 d = aSpot.xyz, a = normalize(cross(d, vec3(.3, .2, .9))), b = cross(d, a); float loose = step(.84, aSpot.w) * step(-.25, d.y);
        vec3 p = (a * position.x + b * position.z - d * position.y) * .088, out1 = normalize(d + vec3(0., .55, 0.));
        float far = loose * uWide * (.15 + .9 * fract(aSpot.w * 37.)) * (1. + uDrift * 2.);
        vHash = aSpot.w; vec4 w = modelMatrix * vec4(d * .82 + out1 * far + p * (1. + .5 * loose * uWide), 1.); vWorld = w.xyz;
        vNorm = mat3(modelMatrix) * (a * normal.x + b * normal.z - d * normal.y); gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + UNTURN + `
      uniform float uWide, uHaze, uRoom; varying vec3 vNorm, vWorld; varying float vHash;
      void main() { vec3 n = unturn(normalize(vNorm)), v = unturn(normalize(cameraPosition - vWorld)); float f = clamp(dot(n, v), 0., 1.);
        vec3 col = mix(vec3(.10, .004, .010), vec3(.95, .12, .07), f * f) * (.25 + .75 * vHash) + vec3(.9, .30, .14) * pow(max(f,0.), 18.) * (.35 + .6 * uLow);
        gl_FragColor = vec4(mix(col * (.25 + .85 * uWide), dusk(-v), uHaze * .7) * uRoom, uRoom); }`, {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, extra)); many.visible = !!f.wide
    for (const m of [rind, core, many]) { m.position.copy(f.at); m.scale.setScalar(f.size); m.quaternion.copy(f.turn); m.frustumCulled = false; m.renderOrder = 1; scene.add(m) }
    made.push({...f, extra, parts: [rind, core, many], rest: f.turn.clone()})
  }
  made.sky = sky; return made
}
