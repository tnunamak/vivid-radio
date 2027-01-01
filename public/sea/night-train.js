// A small night train over still water. One warm light (the windows), one cold
// (the last blue of dusk). It comes from far out on a single line of rails,
// passes close in the upper half, and on the release the rails leave the
// water and it climbs into a sky that turns out to be full of such lines.
export const about = {name: "train", says: "a night train crosses the water and climbs into a sky full of trains"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

import {SKY_FRAG, WATER_FRAG, COACH_FRAG, RAIL_FRAG, ISLAND_FRAG, POINT_FRAG, VERT, PLAIN_VERT} from "./night-train-shaders.js"

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality && quality.detail ? quality.detail : .7, .4, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 1400)
  const rng = random || (() => .5)
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uSeed: {value: (seed || 17) % 97},
    uWarm: {value: 1}, uLow: {value: 0}, uGlow: {value: 1}, uKick: {value: 0},
    uTrain: {value: new THREE.Vector3(5, 1, -200)}, uCam: {value: new THREE.Vector3(0, 2.3, 16)},
    uTrainS: {value: 115}, uStreak: {value: 1},
  }
  const disposables = []
  const keep = o => { disposables.push(o); return o }

  // ---- sky dome
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(900, 40, 24)),
    keep(new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: SKY_FRAG})))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky)

  // ---- water
  const water = new THREE.Mesh(keep(new THREE.PlaneGeometry(1200, 1000, 1, 1)),
    keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: PLAIN_VERT, fragmentShader: WATER_FRAG})))
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -260); scene.add(water)

  // ---- the line: from far out on the water, past us, up into the sky
  const pts = [[7, .15, -310], [5.6, .15, -185], [4.4, .15, -105], [3.7, .15, -52],
    [4.7, .35, -26], [3.6, 1.1, -13], [-1.2, 2.0, -8.6], [-8, 3.4, -9.6],
    [-17, 6.8, -16], [-27, 13.5, -34], [-30, 24, -66], [-18, 38, -115],
    [4, 48, -170], [34, 54, -245]].map(p => new THREE.Vector3(p[0], p[1], p[2]))
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", .35)
  const lineLen = curve.getLength()
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

  // rails: two ribbons following the whole curve, into the sky
  {
    const N = 260, pos = [], ss = [], idx = []
    for (let i = 0; i <= N; i++) {
      const s = lineLen * i / N
      curve.getPointAt(i / N, P); curve.getTangentAt(i / N, T)
      Q.crossVectors(UP, T).normalize()
      for (let r = 0; r < 2; r++) {
        const c = r ? .78 : -.78
        for (let e = 0; e < 2; e++) {
          const w = c + (e ? .05 : -.05)
          pos.push(P.x + Q.x * w, P.y + .1, P.z + Q.z * w); ss.push(s)
        }
      }
      if (i < N) for (let r = 0; r < 2; r++) {
        const a = i * 4 + r * 2
        idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5)
      }
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("aS", new THREE.Float32BufferAttribute(ss, 1)); g.setIndex(idx)
    const rails = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({uniforms: u, transparent: true,
      depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute float aS; varying float vS; varying vec3 vW;
        void main(){ vS = aS; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: RAIL_FRAG})))
    rails.frustumCulled = false; scene.add(rails)
  }

  const darkMat = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.008, .013, .026)}))
  const M4 = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), QT = new THREE.Quaternion(), SC = new THREE.Vector3(1, 1, 1)
  const placeOnLine = (s, side, lift) => {
    curve.getPointAt(clamp(s / lineLen, 0, 1), P); curve.getTangentAt(clamp(s / lineLen, 0, 1), T)
    Q.crossVectors(UP, T).normalize()
    V1.set(P.x + Q.x * side, P.y + lift, P.z + Q.z * side)
    V2.copy(V1).add(T); M4.lookAt(V1, V2, UP); QT.setFromRotationMatrix(M4)
    return V1
  }
  // sleepers, only where the line is on the water
  {
    const count = Math.round(175 * detail)
    const inst = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(2.3, .09, .34)), darkMat, count)
    for (let i = 0; i < count; i++) {
      const s = 26 + i * (270 / count)
      placeOnLine(s, 0, .02); M4.compose(V1, QT, SC); inst.setMatrixAt(i, M4)
    }
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; scene.add(inst)
  }
  // leaning poles, one crossarm each, one sagging wire
  const poleTops = []
  {
    const count = 15
    const poles = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(.05, .075, 5.4, 6)), darkMat, count)
    const arms = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1.15, .07, .07)), darkMat, count)
    const lean = new THREE.Quaternion(), eul = new THREE.Euler()
    for (let i = 0; i < count; i++) {
      const s = 44 + i * 16.5
      placeOnLine(s, 2.7, 2.55)
      eul.set((rng() - .5) * .05, Math.atan2(T.x, T.z), .055 + (rng() - .5) * .05); lean.setFromEuler(eul)
      M4.compose(V1, lean, SC); poles.setMatrixAt(i, M4)
      V2.set(V1.x, V1.y + 2.45, V1.z); M4.compose(V2, lean, SC); arms.setMatrixAt(i, M4)
      poleTops.push(new THREE.Vector3(V1.x - .5, V1.y + 2.52, V1.z))
    }
    poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true
    poles.frustumCulled = arms.frustumCulled = false; scene.add(poles, arms)
    const wirePts = []
    for (let i = 0; i < poleTops.length - 1; i++) {
      const a = poleTops[i], b = poleTops[i + 1]
      for (let k = 0; k < 8; k++) {
        const f = k / 8
        wirePts.push(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * .55, a.z + (b.z - a.z) * f)
      }
    }
    const wg = keep(new THREE.BufferGeometry())
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wirePts, 3))
    const wire = new THREE.Line(wg, keep(new THREE.LineBasicMaterial({
      color: new THREE.Color(.03, .045, .075), transparent: true, opacity: .85})))
    wire.frustumCulled = false; scene.add(wire)
  }
  // the tiny signal lamp beside the line where it begins to curve
  const signalMat = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, .5, .1)}))
  {
    placeOnLine(258, -2.3, 0)
    const post = new THREE.Mesh(keep(new THREE.CylinderGeometry(.045, .06, 2.6, 6)), darkMat)
    post.position.set(V1.x, 1.3, V1.z); scene.add(post)
    const lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(.14, 10, 8)), signalMat)
    lamp.position.set(V1.x, 2.75, V1.z); scene.add(lamp)
  }

  // ---- one coach, merged to a single draw; parts told apart by aPart
  function coachGeometry() {
    const chunks = []
    const add = (geo, part, x, y, z, rx, ry, rz) => {
      const g = geo.index ? geo.toNonIndexed() : geo
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0))
      m.setPosition(x, y, z); g.applyMatrix4(m)
      const n = g.attributes.position.count, ap = new Float32Array(n).fill(part)
      g.setAttribute("aPart", new THREE.BufferAttribute(ap, 1)); chunks.push(g)
    }
    const body = new THREE.BoxGeometry(2.6, 2.15, 9, 2, 3, 12)
    { const pa = body.attributes.position
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i), z = pa.getZ(i)
        const taper = 1 - .07 * Math.pow(Math.abs(z) / 4.5, 6)
        pa.setX(i, pa.getX(i) * taper * (1 + .035 * Math.cos(y / 2.15 * Math.PI)))
      }
      body.computeVertexNormals() }
    add(body, 0, 0, 2.0, 0)
    add(new THREE.BoxGeometry(2.72, .14, 9.15), 6, 0, .98, 0)              // waist trim
    add(new THREE.BoxGeometry(2.66, .1, 9.1), 6, 0, 3.02, 0)               // eaves trim
    // curved roof: a parametric arc, drooping a little at the ends
    { const segA = 14, segZ = 10, pos = [], nor = [], uv = [], idx = []
      for (let j = 0; j <= segZ; j++) for (let i = 0; i <= segA; i++) {
        const a = -1.28 + 2.56 * i / segA, z = -4.68 + 9.36 * j / segZ
        const droop = .16 * Math.pow(Math.abs(z) / 4.68, 4)
        pos.push(1.48 * Math.sin(a), 3.06 + .60 * Math.cos(a) - droop, z)
        nor.push(Math.sin(a), Math.cos(a), 0); uv.push(i / segA, j / segZ)
      }
      for (let j = 0; j < segZ; j++) for (let i = 0; i < segA; i++) {
        const a = j * (segA + 1) + i; idx.push(a, a + segA + 1, a + 1, a + 1, a + segA + 1, a + segA + 2)
      }
      const roof = new THREE.BufferGeometry()
      roof.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
      roof.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
      roof.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); roof.setIndex(idx)
      add(roof, 1, 0, 0, 0) }
    for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(.13, .17, .22, 8), 2, 0, 3.72, -2.6 + k * 2.6) // vents
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {                                        // windows + frames
        const z = -3.15 + k * 1.26
        add(new THREE.BoxGeometry(.06, 1.22, 1.02), 2, side * 1.315, 2.22, z)
        add(new THREE.BoxGeometry(.05, 1.06, .88), 3, side * 1.345, 2.22, z)
      }
      for (const dz of [-4.02, 4.02]) {                                    // end doors
        add(new THREE.BoxGeometry(.07, 2.0, .82), 5, side * 1.30, 1.95, dz)
        add(new THREE.BoxGeometry(.05, .62, .5), 3, side * 1.345, 2.45, dz)
        add(new THREE.SphereGeometry(.055, 8, 6), 2, side * 1.38, 1.85, dz + .28) // brass handle
        add(new THREE.BoxGeometry(.5, .07, .8), 4, side * 1.42, .62, dz)  // step
        add(new THREE.BoxGeometry(.42, .07, .72), 4, side * 1.36, .30, dz)
      }
      add(new THREE.CylinderGeometry(.022, .022, 8.6, 5), 2, side * 1.36, 1.28, 0, Math.PI / 2) // handrail
    }
    for (const end of [-1, 1]) {
      add(new THREE.BoxGeometry(1.7, 1.9, .08), 5, 0, 2.0, end * 4.52)     // end door
      add(new THREE.BoxGeometry(.62, .8, .05), 3, 0, 2.5, end * 4.57)
      add(new THREE.CylinderGeometry(.16, .16, .1, 10), 2, 0, 3.28, end * 4.6, Math.PI / 2) // lamp housing
      add(new THREE.CylinderGeometry(.115, .115, .05, 10), 7, 0, 3.28, end * 4.66, Math.PI / 2)
      for (const bx of [-.85, .85])
        add(new THREE.CylinderGeometry(.11, .11, .42, 8), 4, bx, 1.05, end * 4.72, Math.PI / 2) // buffers
    }
    add(new THREE.BoxGeometry(2.2, .34, 8.4), 4, 0, .72, 0)                // underframe
    for (const bz of [-3.05, 3.05]) {
      add(new THREE.BoxGeometry(1.9, .42, 2.3), 4, 0, .48, bz)             // bogie
      for (const wz of [-.78, .78]) for (const wx of [-.78, .78])
        add(new THREE.CylinderGeometry(.42, .42, .12, 18), 4, wx, .42, bz + wz, 0, 0, Math.PI / 2)
      add(new THREE.CylinderGeometry(.07, .07, 1.7, 6), 4, 0, .42, bz, 0, 0, Math.PI / 2)
    }
    let total = 0; for (const c of chunks) total += c.attributes.position.count
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3)
    const uvA = new Float32Array(total * 2), apA = new Float32Array(total)
    let o = 0
    for (const c of chunks) {
      pos.set(c.attributes.position.array, o * 3); nor.set(c.attributes.normal.array, o * 3)
      uvA.set(c.attributes.uv.array, o * 2); apA.set(c.attributes.aPart.array, o)
      o += c.attributes.position.count
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    g.setAttribute("uv", new THREE.BufferAttribute(uvA, 2))
    g.setAttribute("aPart", new THREE.BufferAttribute(apA, 1))
    return keep(g)
  }
  const coachGeo = coachGeometry()
  const coaches = [], coachPos = []
  for (let i = 0; i < 4; i++) {
    const mat = keep(new THREE.ShaderMaterial({uniforms: Object.assign({}, u, {
      uGlow: {value: 1}, uSeed: {value: u.uSeed.value + i * 3.1}}),
      vertexShader: VERT, fragmentShader: COACH_FRAG}))
    const mesh = new THREE.Mesh(coachGeo, mat)
    mesh.frustumCulled = false; scene.add(mesh); coaches.push(mesh)
    coachPos.push(new THREE.Vector3())
  }

  // ---- cloud islands with stations, and the sky full of lines
  const islands = [
    [-58, 26, -190, 34], [-24, 40, -240, 42], [22, 34, -215, 30], [58, 46, -270, 46],
    [-88, 52, -320, 55], [6, 60, -330, 60], [86, 30, -205, 28], [-40, 66, -380, 66],
    [48, 74, -400, 72], [-6, 20, -150, 22],
  ]
  {
    const chunks = []
    for (let i = 0; i < islands.length; i++) {
      const [x, y, z, w] = islands[i]
      const g = new THREE.SphereGeometry(1, 26, 16)
      const pa = g.attributes.position
      for (let k = 0; k < pa.count; k++) {
        const vx = pa.getX(k), vy = pa.getY(k), vz = pa.getZ(k)
        const lump = 1 + .16 * Math.sin(vx * 5.1 + i * 7.) * Math.sin(vz * 4.3 + i * 3.)
        pa.setXYZ(k, vx * w * .5 * lump, vy * w * .13 * lump - Math.max(0, -vy) * w * .05, vz * w * .24 * lump)
      }
      g.computeVertexNormals(); g.translate(x, y, z)
      const n = pa.count, sd = new Float32Array(n).fill(i + 1)
      g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1)); chunks.push(g.toNonIndexed())
    }
    let total = 0; for (const c of chunks) total += c.attributes.position.count
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), sdA = new Float32Array(total)
    let o = 0
    for (const c of chunks) {
      pos.set(c.attributes.position.array, o * 3); nor.set(c.attributes.normal.array, o * 3)
      sdA.set(c.attributes.aSeed.array, o); o += c.attributes.position.count
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(sdA, 1))
    const mesh = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({uniforms: u,
      vertexShader: `attribute float aSeed; varying vec3 vL, vN, vW; varying float vSeed;
        void main(){ vL = position; vSeed = aSeed;
        vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: ISLAND_FRAG})))
    mesh.frustumCulled = false; scene.add(mesh)
  }
  // arcs between islands; small trains run on them; station lamps stand still
  const arcs = []
  {
    const pairs = [[9, 0], [9, 2], [0, 1], [2, 3], [1, 5], [3, 5], [0, 4], [4, 7],
      [7, 5], [5, 8], [3, 8], [6, 3], [6, 2], [1, 7], [4, 1], [2, 5]]
    const linePts = []
    for (const [a, b] of pairs) {
      const A = islands[a], B = islands[b]
      const p0 = new THREE.Vector3(A[0], A[1] + A[3] * .10, A[2])
      const p2 = new THREE.Vector3(B[0], B[1] + B[3] * .10, B[2])
      const p1 = p0.clone().add(p2).multiplyScalar(.5)
      p1.y += 7 + rng() * 9; p1.z -= 12 + rng() * 18
      const arc = new THREE.QuadraticBezierCurve3(p0, p1, p2)
      arcs.push(arc)
      let prev = arc.getPoint(0)
      for (let k = 1; k <= 36; k++) {
        const p = arc.getPoint(k / 36)
        linePts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p
      }
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3))
    var arcMat = keep(new THREE.LineBasicMaterial({color: new THREE.Color(.55, .30, .11),
      transparent: true, opacity: 0}))
    const lines = new THREE.LineSegments(g, arcMat)
    lines.frustumCulled = false; scene.add(lines)
  }
  const SKY_TRAINS = Math.round(22 * detail), DOTS = 5
  const skyCount = SKY_TRAINS * DOTS + islands.length
  const skyPos = new Float32Array(skyCount * 3), skyCol = new Float32Array(skyCount * 3)
  const skyAlpha = new Float32Array(skyCount), skySize = new Float32Array(skyCount)
  const skySeeds = []
  for (let i = 0; i < SKY_TRAINS; i++)
    skySeeds.push({arc: (rng() * arcs.length) | 0, f: rng(), v: (.006 + rng() * .010) * (rng() < .5 ? 1 : -1)})
  for (let i = 0; i < islands.length; i++) {  // station lamps, written once
    const k = SKY_TRAINS * DOTS + i, isl = islands[i]
    skyPos.set([isl[0] + isl[3] * .18, isl[1] + isl[3] * .13 + .8, isl[2]], k * 3)
    skyCol.set([2.2, 1.05, .36], k * 3); skyAlpha[k] = .9; skySize[k] = 5.2
  }
  const pointMat = keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aAlpha; attribute float aSize;
      varying float vA; varying vec3 vC; uniform float uOpen;
      void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.);
      vA = aAlpha * uOpen;
      gl_PointSize = clamp(aSize * 130. / max(1., -mv.z), 1., 26.);
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: POINT_FRAG}))
  const skyGeo = keep(new THREE.BufferGeometry())
  skyGeo.setAttribute("position", new THREE.BufferAttribute(skyPos, 3))
  skyGeo.setAttribute("aCol", new THREE.BufferAttribute(skyCol, 3))
  skyGeo.setAttribute("aAlpha", new THREE.BufferAttribute(skyAlpha, 1))
  skyGeo.setAttribute("aSize", new THREE.BufferAttribute(skySize, 1))
  const skyPoints = new THREE.Points(skyGeo, pointMat)
  skyPoints.frustumCulled = false; scene.add(skyPoints)

  // ---- water falling from the wheels as it climbs: a veil of light
  const VEIL = Math.round(650 * detail)
  const veilPos = new Float32Array(VEIL * 3), veilCol = new Float32Array(VEIL * 3)
  const veilAlpha = new Float32Array(VEIL), veilSize = new Float32Array(VEIL)
  const veilVel = new Float32Array(VEIL * 3), veilLife = new Float32Array(VEIL)
  for (let i = 0; i < VEIL; i++) { veilCol.set([1.15, .62, .26], i * 3); veilSize[i] = 1.1; veilPos[i * 3 + 1] = -50 }
  const veilGeo = keep(new THREE.BufferGeometry())
  veilGeo.setAttribute("position", new THREE.BufferAttribute(veilPos, 3))
  veilGeo.setAttribute("aCol", new THREE.BufferAttribute(veilCol, 3))
  veilGeo.setAttribute("aAlpha", new THREE.BufferAttribute(veilAlpha, 1))
  veilGeo.setAttribute("aSize", new THREE.BufferAttribute(veilSize, 1))
  const veilMat = keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aAlpha; attribute float aSize;
      varying float vA; varying vec3 vC;
      void main(){ vC = aCol; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.);
      gl_PointSize = clamp(aSize * 130. / max(1., -mv.z), 1., 18.);
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: POINT_FRAG}))
  const veil = new THREE.Points(veilGeo, veilMat)
  veil.frustumCulled = false; scene.add(veil)
  let veilHead = 0, veilDebt = 0
  let rngState = ((seed || 17) * 2654435761) >>> 0
  const nextRand = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296 }

  // ---- the journey, driven only by the music
  let elapsed = 0, s = 112, vel = 0
  let buildS = 0, gatherS = 0, afterS = 0, hushS = 1, lowS = 0, kick = 0, open = 0, restS = 0, levelS = 0, seenFull = 0
  const camPos = new THREE.Vector3(0, 2.3, 16), look = new THREE.Vector3(1.5, 3.4, -60)
  const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3(), lead = new THREE.Vector3(5, 2, -180)
  const smooth = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))

  function step(frame) {
    const dt = clamp(frame.dt || 1 / 60, 0, .1), m = frame.music || {}
    elapsed += dt
    buildS = smooth(buildS, Math.max(sat(m.build), seenFull ? .95 : 0), .55, dt)
    gatherS = smooth(gatherS, sat(m.gather), 1.1, dt)
    afterS = smooth(afterS, sat(m.after), .8, dt)
    if (afterS > .25) seenFull = 1
    restS = smooth(restS, seenFull ? sat(m.hush) * (1 - sat(m.after)) : 0, .5, dt)
    levelS = smooth(levelS, sat(m.level), .8, dt)
    hushS = smooth(hushS, sat(m.hush), .7, dt)
    lowS = smooth(lowS, sat(m.low), 1.4, dt)
    kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 5.5))
    // the clouds part over the release, over seconds, and stay parted
    open = smooth(open, Math.max(afterS, restS * .92), open < afterS ? .34 : .12, dt)
    // where the music wants the train along its line
    const climb = Math.max(afterS, restS * .97)
    const goal = 104 + 55 * levelS + 118 * buildS + 78 * gatherS + 150 * climb + 105 * restS
    const maxV = (11 + 9 * gatherS + 17 * climb) * (1 - .55 * restS)
    const wantV = clamp((goal - s) * .5, -2, maxV)
    vel = smooth(vel, wantV, 1.15, dt); s += vel * dt
    if (s < 60) s = 60; if (s > lineLen - 44) s = lineLen - 44
    // a new song: the far star and the far point are the same warm dot
    if (hushS > .55 && buildS < .08 && afterS < .05 && s > 330) { s = 112; vel = 0; open = 0; seenFull = 0; restS = 0; buildS = 0; gatherS = 0 }

    for (let i = 0; i < 4; i++) {
      const cs = s - i * 10.3
      curve.getPointAt(clamp(cs / lineLen, 0, 1), P)
      curve.getTangentAt(clamp(cs / lineLen, 0, 1), T)
      coaches[i].position.copy(P); coachPos[i].copy(P)
      V1.copy(P).add(T); coaches[i].lookAt(V1)
      coaches[i].rotateZ(Math.sin(elapsed * 1.7 + i * 1.3) * .004 * (1 + kick * 2)) // a breath of sway
      const glow = .82 + .38 * (1 - hushS) + (i === 3 ? restS * 1.5 : 0)  // last coach, at rest, a star
      coaches[i].material.uniforms.uGlow.value = glow
    }
    lead.copy(coachPos[0])
    u.uT.value = elapsed; u.uOpen.value = open; u.uLow.value = lowS; u.uKick.value = kick
    u.uWarm.value = .72 + .5 * (1 - hushS) + .35 * afterS
    u.uGlow.value = .55 + .75 * (1 - hushS) + .5 * afterS
    u.uStreak.value = u.uGlow.value * Math.exp(-Math.max(0, lead.y - 3) * .045)
    u.uTrain.value.copy(lead); u.uTrainS.value = s
    arcMat.opacity = .035 + .5 * open
    const sig = .75 + .9 * gatherS + 1.3 * kick
    signalMat.color.setRGB(1.5 * sig, .42 * sig, .08 * sig)
    for (const c of coaches) c.material.uniforms.uKick.value = kick

    // sky trains drift on their arcs, quicker once the sky is open
    for (let i = 0; i < SKY_TRAINS; i++) {
      const sd = skySeeds[i]
      sd.f += sd.v * dt * (.35 + 1.5 * open)
      if (sd.f > 1.04) sd.f = -.04; if (sd.f < -.04) sd.f = 1.04
      for (let d = 0; d < DOTS; d++) {
        const k = i * DOTS + d, f = clamp(sd.f - d * .011 * Math.sign(sd.v), 0, 1)
        arcs[sd.arc].getPoint(f, P)
        skyPos[k * 3] = P.x; skyPos[k * 3 + 1] = P.y; skyPos[k * 3 + 2] = P.z
        const fade = Math.sin(clamp(sd.f, 0, 1) * Math.PI)
        skyAlpha[k] = .85 * fade; skySize[k] = d === 0 ? 5.0 : 3.8
        skyCol[k * 3] = 1.9; skyCol[k * 3 + 1] = .92; skyCol[k * 3 + 2] = .36
      }
    }
    skyGeo.attributes.position.needsUpdate = true
    skyGeo.attributes.aAlpha.needsUpdate = true
    skyGeo.attributes.aSize.needsUpdate = true
    skyGeo.attributes.aCol.needsUpdate = true

    // the veil: shed while climbing, falls slowly, dies in the air
    const climbing = s > 306 && s < 480 && vel > 3 ? 1 : 0
    veilDebt += climbing * dt * 340 * detail
    while (veilDebt >= 1) {
      veilDebt -= 1
      const i = veilHead; veilHead = (veilHead + 1) % VEIL
      const c = coachPos[(nextRand() * 4) | 0]
      veilPos[i * 3] = c.x + (nextRand() - .5) * 1.7
      veilPos[i * 3 + 1] = c.y + .35 + nextRand() * .5
      veilPos[i * 3 + 2] = c.z + (nextRand() - .5) * 7
      veilVel[i * 3] = (nextRand() - .5) * .8
      veilVel[i * 3 + 1] = -.4 - nextRand() * 1.1
      veilVel[i * 3 + 2] = (nextRand() - .5) * .8
      veilLife[i] = 1
    }
    for (let i = 0; i < VEIL; i++) {
      if (veilLife[i] <= 0) { veilAlpha[i] = 0; continue }
      veilLife[i] -= dt * .34
      veilVel[i * 3 + 1] -= dt * 2.6
      veilPos[i * 3] += veilVel[i * 3] * dt
      veilPos[i * 3 + 1] += veilVel[i * 3 + 1] * dt
      veilPos[i * 3 + 2] += veilVel[i * 3 + 2] * dt
      veilAlpha[i] = .5 * clamp(veilLife[i], 0, 1)
    }
    veilGeo.attributes.position.needsUpdate = true
    veilGeo.attributes.aAlpha.needsUpdate = true

    // camera: low and still, leans in on the breath, rises and follows the climb
    const rise = Math.max(afterS, restS * .9)
    wantPos.set(-6 * rise + Math.sin(elapsed * .07) * .5, 2.3 + 9 * rise + kick * .05,
      16 - 4 * rise - 2.2 * gatherS)
    camPos.x = smooth(camPos.x, wantPos.x, .5, dt)
    camPos.y = smooth(camPos.y, wantPos.y, .45, dt)
    camPos.z = smooth(camPos.z, wantPos.z, .6, dt)
    wantLook.set(1.5, 3.4 + 6 * rise, -60)
    const follow = .85 * rise
    wantLook.x += (lead.x - wantLook.x) * follow
    wantLook.y += (lead.y + 2 - wantLook.y) * follow
    wantLook.z += (lead.z - wantLook.z) * follow
    look.x = smooth(look.x, wantLook.x, .8, dt)
    look.y = smooth(look.y, wantLook.y, .8, dt)
    look.z = smooth(look.z, wantLook.z, .8, dt)
    eye.position.copy(camPos); eye.lookAt(look)
    u.uCam.value.copy(camPos)
    const fov = (eye.aspect < 1 ? 56 : 44) - kick * .7 - gatherS * 1.6
    if (Math.abs(fov - eye.fov) > .01) { eye.fov = fov; eye.updateProjectionMatrix() }
  }
  return {
    scene, eye, step,
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const d of disposables) d.dispose() },
  }
}
