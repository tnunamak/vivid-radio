// The rind in five torn segments with cream flesh and cut edges, the cracks that
// run through the vault, and the dusk outside with other fruits hanging like moons.
import {COMMON, SEGMENTS} from "./night-pomegranate-seeds.js"
import {HER} from "./night-her.js"

const UNTURN = `vec3 unturn(vec3 p) { return vec3(p.x, .943 * p.y - .334 * p.z, .334 * p.y + .943 * p.z); }
`
export function* addRind(THREE, {mat, add, at, edge, R, segmentOf, C, AXIS, U, V, toScene, centreM}) {
  const pos = [], nor = [], info = [], idx = [], ROWS = 68, COLS = 12, T0 = .012, T1 = 3.1395
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  const inner = R + 2.4, outer = R + 6.6, RM = outer * .55   // the whole fruit, in metres: 53.4 across
  let segNow = 0
  const face = function* (seg, kind, rows, cols, place) {
    const base = pos.length / 3
    for (let i = 0; i <= rows; i++) { for (let j = 0; j <= cols; j++) {
      segNow = seg; place(i / rows, j / cols); pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); info.push(segNow, kind, i / rows, j / cols)
    } if (i % 8 === 7) yield "rind" }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = base + i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const O = at(0, 0, 0, new THREE.Vector3()).clone(), t = new THREE.Vector3()
  const end = (k, w) => T1 - .003 * Math.sin(Math.PI * w) * (1 + Math.sin(w * 9 + k * 2.1))   // the petals run to the far pole and meet there, their borders corner on corner: the fruit is whole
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
  // One burst down the front from the crown: the gate. Its edge is a thick pale rind band, curling out, red within.
  // (The hole itself is cut in the shader, where the same reckoning in metres stands; this band covers the cut.)
  const burstHalf = alphaDeg => 4.6 * Math.pow(Math.max(Math.sin(Math.PI * Math.min(1, Math.max(0, (alphaDeg - 9) / 101))), 0), .55)
  const segOf = () => { const d = p.clone().sub(C).normalize(), th = Math.acos(Math.max(-1, Math.min(1, d.dot(AXIS)))); segNow = segmentOf(th, Math.atan2(d.dot(V), d.dot(U))) }
  // It runs along the cut and is laid out square to it, so that it goes round the lowest point in one bow and leaves no notch there; its rows lie close together at both ends, where the cut bends.
  for (const side of [-1, 1]) yield* face(2, 4, 44, 5, (s, h) => {
    const deg = 9 + 101 * (.5 - .5 * Math.cos(Math.PI * s)), i = Math.round(h * 5), bend = (burstHalf(deg + .01) - burstHalf(deg - .01)) / (.02 * Math.PI / 180 * RM), long = Math.hypot(1, bend)
    const nx = s < .001 || s > .999 ? 0 : 1 / long, ny = s < .001 ? -1 : s > .999 ? 1 : -bend / long
    const off = [-.15, 0, .15, .45, .8, 1.05][i], rad = [RM - 2.35, RM - 1.2, RM + .1, RM + .62, RM + .2, RM - .05][i]
    const alpha = deg * Math.PI / 180 + off * ny / RM, x = side * (burstHalf(deg) + off * nx), yz = Math.sqrt(Math.max(rad * rad - x * x, 1))
    toScene(new THREE.Vector3(x, centreM.y + Math.cos(alpha) * yz, centreM.z + Math.sin(alpha) * yz), p)
    q.copy(p).sub(O).normalize(); segOf()
  })
  // The little crown on top, six-lobed, riding segment 2 with the burst
  yield* face(2, 3, 36, 6, (s, h) => {
    const phi = s * Math.PI * 2, lobe = Math.max(Math.cos(6 * phi), 0)
    const rad = [3.4, 3.0, 3.3, 3.9, 4.3, 4.5, 4.4][Math.round(h * 6)] * (1 + .10 * Math.cos(6 * phi))
    const y = 24.6 + h * (1.6 + 2.6 * Math.pow(lobe, 1.5) * h * h)
    toScene(new THREE.Vector3(Math.cos(phi) * rad, y, centreM.z + Math.sin(phi) * rad), p)
    q.set(Math.cos(phi), .45, Math.sin(phi)).normalize()
  })
  // Where two petals meet, each keeps its own corners: nothing of the gate's rim is stretched between them when they part
  for (let i = 0; i < idx.length; i += 3) { const tri = [idx[i], idx[i + 1], idx[i + 2]], seg = info[tri[0] * 4]
    for (let c = 1; c < 3; c++) { const a = tri[c]; if (info[a * 4] === seg) continue
      idx[i + c] = pos.length / 3; pos.push(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]); nor.push(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2]); info.push(seg, info[a * 4 + 1], info[a * 4 + 2], info[a * 4 + 3]) } }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 4)); g.setIndex(idx)
  add(g, mat(COMMON + `
    attribute vec4 aInfo; varying vec4 vInfo; varying vec3 vWorld, vNorm, vRest;
    void main() { vInfo = aInfo; vRest = position; vWorld = carry(position, aInfo.x); vNorm = carryDir(normal, aInfo.x);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.); }`, HER + COMMON + `
    uniform float uOwn; uniform vec3 uEye;
    varying vec4 vInfo; varying vec3 vWorld, vNorm, vRest;
    void main() {
      vec3 n = normalize(vNorm), v = normalize(uEye - vWorld); if (dot(n, v) < 0.) n = -n;
      // where this point stands in metres, and how far it is from the burst's edge
      vec3 pm = .55 * vec3(vRest.x, -1. + .943 * (vRest.y + 1.) + .334 * (vRest.z - 6.), 6. - .334 * (vRest.y + 1.) + .943 * (vRest.z - 6.));
      vec3 dm = pm - vec3(0., -1.234, -15.127); float alpha = degrees(acos(clamp(normalize(dm).y, -1., 1.)));
      float halfW = 4.6 * pow(max(sin(3.14159 * clamp((alpha - 9.) / 101., 0., 1.)), 0.), .55);
      float burstD = abs(pm.x) - halfW;
      if (vInfo.y < 2.5 && alpha > 9. && alpha < 110. && dm.z > 0. && burstD < (vInfo.y < 1.5 ? 0. : .5)) discard;   // the burst, cut through both skins and the seams between
      float spill = exp(-max(burstD, 0.) * .55) * smoothstep(4., 14., alpha) * (1. - smoothstep(100., 128., alpha)) * smoothstep(0., 4., dm.z);
      vec3 lg = uHeart - vWorld; float gd = length(lg); lg /= max(gd, .001);
      float reach = exp(-max(gd - 30., 0.) * mix(.014, .032, uOwn)) * smoothstep(0., .12, uOpen), wrap = .5 + .5 * dot(n, lg);
      float grain = .86 + .14 * sin(vRest.x * 1.9 + 2. * sin(vRest.y * 1.3)) * sin(vRest.z * 1.7 + vRest.y);
      vec3 col;
      if (vInfo.y < .5) {
        // behind the honeycomb: closed it is the gold that comes through the gaps, opened it is pale flesh
        float crown = pow(max(dot(normalize(vRest - uEye), uAxis), 0.), 7.);
        vec3 shut = vec3(.030, .006, .009) + vec3(.34, .125, .026) * crown * uCrownAmt * (1. - .3 * uGather);
        vec3 wide = vec3(.34, .135, .085) * grain * (.04 + .6 * reach * wrap);
        col = mix(shut, wide, smoothstep(.0, .5, uOpen));
      } else if (vInfo.y < 1.5) {
        // leathery dark red skin, a soft shine, the dusk on its rim, her light, and the seeds' light round the burst
        grain = .88 + .13 * sin(vRest.x * .33 + 2. * sin(vRest.y * .21 + vRest.z * .13)) * sin(vRest.z * .29 + 1.7 * sin(vRest.x * .17)) + .03 * sin(vRest.y * 2.3 + 3. * sin(vRest.x * .9)) * sin(vRest.x * 2.1 + vRest.z * 1.7);   // leather, clouded
        vec3 albedo = vec3(.21, .038, .045), key = normalize(vec3(-.35, .75, .55));
        col = albedo * (.20 + .60 * max(dot(n, key), 0.)) * grain + vec3(.30, .15, .11) * pow(max(dot(n, normalize(key + v)), 0.), 28.);
        col += dusk(reflect(-v, n)) * .14 + albedo * her(vWorld, n) + vec3(.50, .09, .04) * spill * .55;
      } else if (vInfo.y < 2.5) {
        // the torn edge between segments: a dark seam while shut, cream flesh when it opens
        float skin = smoothstep(.72, .98, vInfo.w);
        vec3 cream = mix(vec3(.74, .44, .25), vec3(.36, .06, .05), skin * .7) * grain * (.05 + 1.15 * reach * (.35 + .65 * wrap));
        cream += vec3(.55, .20, .06) * reach * pow(abs(1. - abs(dot(n, v))), 2.);
        col = mix(vec3(.045, .008, .010) * grain, cream, smoothstep(.02, .35, uOpen));
      } else if (vInfo.y < 3.5) {
        vec3 albedo = vec3(.19, .034, .040), key = normalize(vec3(-.35, .75, .55));
        col = albedo * (.22 + .62 * max(dot(n, key), 0.)) * grain + vec3(.34, .20, .13) * smoothstep(.55, 1., vInfo.w) * .5 + albedo * her(vWorld, n);
      } else {
        // the burst's edge: red inner wall, cream where it curls out, seed light on both
        vec3 red = vec3(.42, .055, .045), cream = vec3(.72, .55, .36);
        col = mix(red, cream, smoothstep(.25, .62, vInfo.w)) * grain * (.30 + .55 * max(dot(n, normalize(vec3(-.35, .75, .55))), 0.));
        col += vec3(.55, .10, .04) * (spill * .8 + .25) + cream * her(vWorld, n) * .6;
      }
      col = mix(col * 1.6 + vec3(.020, .004, .006), col, uOwn);   // from outside: dark red skin, not lost in a dark sea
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
  {side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 3)
}

export function* addEvening(THREE, {mat, add, scene, resources, fruits, drop}) {
  const sky = add(new THREE.SphereGeometry(2400, 32, 20), mat(`uniform vec3 uEye; varying vec3 vDir; void main() { vDir = position;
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
      uniform float uWide, uHaze; varying vec3 vNorm, vWorld, vRest;
      void main() {
        vec3 n = unturn(normalize(vNorm)), v = unturn(normalize(cameraPosition - vWorld)); bool inside = dot(n, v) < 0.;
        vec3 air = dusk(-v), side = normalize(uGlow * -.25 - uUp * .55 + cross(uGlow, uUp) * .8);
        float lit = pow(max(.5 + .5 * dot(n, side),0.), 2.2), rim = pow(abs(1. - abs(dot(n, v))), 3.);
        vec3 col = vec3(.030, .008, .016) + vec3(.50, .065, .060) * lit + vec3(.26, .09, .07) * rim;
        col *= .94 + .06 * sin(vRest.x * 7. + 2. * sin(vRest.y * 5.)) * sin(vRest.z * 6. + vRest.y * 4.);
        if (inside) col = vec3(.72, .27, .14) * (.3 + .5 * uWide);
        gl_FragColor = vec4(mix(col, air, uHaze), 1.);
      }`, {side: THREE.DoubleSide}, extra))
    const core = new THREE.Mesh(ball, mat(`varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + UNTURN + `
      uniform float uWide, uHaze; varying vec3 vWorld; void main() { gl_FragColor = vec4(mix(vec3(.30, .05, .03) * (.3 + uWide), dusk(unturn(normalize(vWorld - cameraPosition))), uHaze), 1.); }`, {side: THREE.DoubleSide}, extra))
    const many = new THREE.Mesh(grains, mat(COMMON + `attribute vec4 aSpot; uniform float uWide; varying vec3 vNorm, vWorld; varying float vHash;
      void main() {                                                // its own seeds: some of them come loose too
        vec3 d = aSpot.xyz, a = normalize(cross(d, vec3(.3, .2, .9))), b = cross(d, a); float loose = step(.84, aSpot.w) * step(-.25, d.y);
        vec3 p = (a * position.x + b * position.z - d * position.y) * .088, out1 = normalize(d + vec3(0., .55, 0.));
        float far = loose * uWide * (.15 + .9 * fract(aSpot.w * 37.)) * (1. + uDrift * 2.);
        vHash = aSpot.w; vec4 w = modelMatrix * vec4(d * .82 + out1 * far + p * (1. + .5 * loose * uWide), 1.); vWorld = w.xyz;
        vNorm = mat3(modelMatrix) * (a * normal.x + b * normal.z - d * normal.y); gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + UNTURN + `
      uniform float uWide, uHaze; varying vec3 vNorm, vWorld; varying float vHash;
      void main() { vec3 n = unturn(normalize(vNorm)), v = unturn(normalize(cameraPosition - vWorld)); float f = clamp(dot(n, v), 0., 1.);
        vec3 col = mix(vec3(.10, .004, .010), vec3(.95, .12, .07), f * f) * (.25 + .75 * vHash) + vec3(.9, .30, .14) * pow(max(f,0.), 18.) * (.35 + .6 * uLow);
        gl_FragColor = vec4(mix(col * (.25 + .85 * uWide), dusk(-v), uHaze * .7), 1.); }`, {side: THREE.DoubleSide}, extra)); many.visible = !!f.wide
    for (const m of [rind, core, many]) { m.position.copy(f.at); m.scale.setScalar(f.size); m.quaternion.copy(f.turn); m.frustumCulled = false; m.renderOrder = 1; scene.add(m) }
    made.push({...f, extra, parts: [rind, core, many], rest: f.turn.clone()})
  }
  made.sky = sky; return made
}
