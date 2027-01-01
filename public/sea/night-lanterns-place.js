// The place the lanterns rise from: sky, hills, lake, village.
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
const sstep = (a, b, x) => ease((x - a) / (b - a))

export function buildPlace({THREE, scene, mat, keep, rnd, additive, worldVert, haze}) {
  // ---- the place: sky, hills, lake, village --------------------------------
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(760, 40, 24)), mat(
    `varying vec3 vDir; void main(){ vDir = position;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec3 vDir; uniform float uTime, uRose;
     void main(){ vec3 d = normalize(vDir);
       float up = clamp(d.y, 0., 1.);
       vec3 c = mix(vec3(.009, .018, .040), vec3(.0012, .0032, .0105), pow(up, .55));
       // Faint blue afterglow held along the horizon all night.
       c += vec3(.016, .042, .095) * exp(-abs(d.y - .012) * 15.);
       c += vec3(.010, .020, .038) * exp(-max(d.y, 0.) * 4.5);
       // Thin cloud, its underside warmed rose when the lanterns are up.
       float band = smoothstep(.05, .20, d.y) * (1. - smoothstep(.32, .62, d.y));
       float n = .5 + .5 * sin(d.x * 13. + 3. * sin(d.z * 8. + uTime * .008))
                        * sin(d.z * 10. - 2. * sin(d.x * 6.5));
       float cloud = band * smoothstep(.42, .88, n);
       vec3 cloudCol = vec3(.014, .019, .038) + vec3(.175, .058, .048) * uRose * (1. - up);
       c = mix(c, cloudCol, cloud * .8);
       c += vec3(.10, .035, .028) * uRose * exp(-abs(d.y - .10) * 5.) * .55;
       if (d.y < 0.) c = vec3(.0015, .0035, .0085);
       gl_FragColor = vec4(c, 1.); }`, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky)

  // Stars, fixed and faint, for the last lights to rise among.
  const starN = 340, starP = new Float32Array(starN * 3)
  for (let i = 0; i < starN; i++) {
    const a = (rnd() - .5) * 2.4, e = .10 + rnd() * 1.15, r = 720
    starP[i * 3] = Math.sin(a) * Math.cos(e) * r
    starP[i * 3 + 1] = Math.sin(e) * r
    starP[i * 3 + 2] = -Math.cos(a) * Math.cos(e) * r
  }
  const starGeo = keep(new THREE.BufferGeometry())
  starGeo.setAttribute("position", new THREE.BufferAttribute(starP, 3))
  const stars = new THREE.Points(starGeo, mat(
    `uniform float uPixels; void main(){
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
       gl_PointSize = max(1., uPixels * .0016); }`,
    `uniform float uRose; void main(){ vec2 q = gl_PointCoord - .5;
       float s = exp(-dot(q, q) * 14.);
       gl_FragColor = vec4(vec3(.13, .17, .23) * s * (1. - .45 * uRose), 1.); }`, additive))
  stars.frustumCulled = false; scene.add(stars)

  // Hill height, one law for the far ridge, the lantern origins on its slopes.
  const hillH = (x, z) => {
    const t = clamp((-z - 163) / 150)
    const ridge = 20 + 15 * Math.sin(x * .011 + 1.7) + 9 * Math.sin(x * .027 + .4)
                + 5 * Math.sin(x * .061 + 2.9) + Math.pow(Math.abs(x) / 300, 2) * 34
    return Math.max(0, ridge) * sstep(0, .55, t) * (1 - .22 * t) + 1.2 * t
  }
  const hillMat = mat(worldVert, `varying vec3 vP; varying vec3 vN;
    uniform float uBreath; ` + haze + `
    void main(){ float alt = smoothstep(0., 44., vP.y);
      vec3 c = mix(vec3(.0022, .0042, .0095), vec3(.011, .019, .038), alt);
      // The gathered light of the lanterns finds the slopes first.
      float facing = clamp(abs(vN.y) * .65 + .35, 0., 1.);
      c += vec3(.205, .072, .046) * uRose * facing * (.30 + .70 * alt);
      c += vec3(.030, .014, .004) * uBreath * (1. - alt) * .45;
      gl_FragColor = vec4(haze(c, vP), 1.); }`, {side: THREE.DoubleSide})
  function grid(nx, nz, place) {
    const P = [], I = []
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const p = place(i / nx, j / nz); P.push(p[0], p[1], p[2])
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
    g.computeVertexNormals(); return g
  }
  const farRidge = new THREE.Mesh(grid(130, 30, (u, v) => {
    const x = -370 + u * 740, z = -160 - v * 210
    return [x, hillH(x, z) - .4, z]
  }), hillMat)
  farRidge.frustumCulled = false; scene.add(farRidge)
  for (const side of [-1, 1]) {
    const shoreX = z => 60 + .30 * Math.max(0, -z)
    const sideHill = new THREE.Mesh(grid(26, 70, (u, v) => {
      const z = 78 - v * 318, x = side * (shoreX(z) - 14 + u * 165)
      const h = sstep(0, 95, u * 165 - 6) *
        (15 + 8 * Math.sin(z * .021 + side * 2.1) + 5 * Math.sin(z * .047)) + u * 12
      return [x, h - .5, z]
    }), hillMat)
    sideHill.frustumCulled = false; scene.add(sideHill)
  }

  // The lake: near black, holding the afterglow and, later, a rose sheen.
  const water = new THREE.Mesh(keep(new THREE.PlaneGeometry(980, 760)), mat(worldVert,
    `varying vec3 vP; varying vec3 vN; uniform float uTime, uRose, uBreath;
     void main(){ vec3 V = normalize(cameraPosition - vP);
       float fres = pow(1. - clamp(V.y, 0., 1.), 3.);
       float ripple = .5 + .5 * sin(vP.x * 1.6 + 1.4 * sin(vP.z * 2.2) + uTime * .32)
                            * sin(vP.z * 1.25 - uTime * .24);
       float fine = .5 + .5 * sin(vP.x * 6.3 + vP.z * 4.6 + uTime * .55);
       vec3 c = vec3(.0016, .0036, .0088);
       c += vec3(.011, .027, .054) * fres * (.72 + .28 * ripple);
       float far = 1. - smoothstep(-172., -118., vP.z);
       c += vec3(.013, .031, .062) * far * (.55 + .45 * fine);
       c += vec3(.055, .021, .015) * uRose * fres * .85;
       c += vec3(.020, .011, .0035) * uBreath * far;
       gl_FragColor = vec4(c, 1.); }`))
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -150); scene.add(water)

  // A breath of mist lying on the far water.
  const mist = new THREE.Mesh(keep(new THREE.PlaneGeometry(460, 190)), mat(worldVert,
    `varying vec3 vP; varying vec3 vN; uniform float uRose;
     void main(){ float fall = exp(-pow((vP.z + 148.) / 78., 2.)) * exp(-pow(vP.x / 210., 2.));
       vec3 c = vec3(.012, .022, .042) + vec3(.075, .028, .020) * uRose;
       gl_FragColor = vec4(c, fall * .16); }`,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
  mist.rotation.x = -Math.PI / 2; mist.position.set(0, 2.6, -148)
  mist.renderOrder = 1; mist.frustumCulled = false; scene.add(mist)

  // A tiny village on the far shore, and a smaller cluster to the right.
  const houseP = [], houseN = [], winP = [], winA = []
  function quad(a, b, c, d) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
    for (const p of [a, b, c, a, c, d]) { houseP.push(p[0], p[1], p[2]); houseN.push(nx, ny, nz) }
  }
  function house(x, z, w, h, d) {
    const y = .4, r = h + w * .34, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2
    quad([x0, y, z1], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z1])       // front
    quad([x1, y, z0], [x0, y, z0], [x0, y + h, z0], [x1, y + h, z0])       // back
    quad([x0, y, z0], [x0, y, z1], [x0, y + h, z1], [x0, y + h, z0])       // sides
    quad([x1, y, z1], [x1, y, z0], [x1, y + h, z0], [x1, y + h, z1])
    quad([x0 - .3, y + h, z1 + .3], [x1 + .3, y + h, z1 + .3], [x1 + .3, y + r, z], [x0 - .3, y + r, z])
    quad([x1 + .3, y + h, z0 - .3], [x0 - .3, y + h, z0 - .3], [x0 - .3, y + r, z], [x1 + .3, y + r, z])
    const wins = 1 + Math.floor(rnd() * 3)
    for (let i = 0; i < wins; i++) {
      winP.push(x + (rnd() - .5) * w * .62, y + h * (.35 + rnd() * .4), z1 + .06)
      winA.push(clamp((x + 80) / 160 + (rnd() - .5) * .15), rnd())
    }
  }
  for (let i = 0; i < 17; i++) house(-72 + i * 3.1 + rnd() * 2.2, -167 - rnd() * 7,
    3.4 + rnd() * 2.6, 2.6 + rnd() * 1.9, 3.4 + rnd() * 1.6)
  for (let i = 0; i < 7; i++) house(36 + i * 3.4 + rnd() * 2, -168 - rnd() * 6,
    3.2 + rnd() * 2.2, 2.4 + rnd() * 1.6, 3.2 + rnd() * 1.4)
  const houseGeo = keep(new THREE.BufferGeometry())
  houseGeo.setAttribute("position", new THREE.Float32BufferAttribute(houseP, 3))
  houseGeo.setAttribute("normal", new THREE.Float32BufferAttribute(houseN, 3))
  const village = new THREE.Mesh(houseGeo, mat(worldVert,
    `varying vec3 vP; varying vec3 vN; uniform float uBreath; ` + haze + `
     void main(){ vec3 c = vec3(.0045, .0075, .0155);
       c += vec3(.16, .055, .038) * uRose * clamp(vN.y * .6 + .4, 0., 1.);
       c += vec3(.012, .006, .002) * uBreath;
       gl_FragColor = vec4(haze(c, vP), 1.); }`, {side: THREE.DoubleSide}))
  village.frustumCulled = false; scene.add(village)
  const winGeo = keep(new THREE.InstancedBufferGeometry())
  winGeo.setAttribute("position", new THREE.Float32BufferAttribute(
    [-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3))
  winGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
  winGeo.setIndex([0, 1, 2, 1, 3, 2])
  winGeo.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(winP), 3))
  winGeo.setAttribute("aWin", new THREE.InstancedBufferAttribute(new Float32Array(winA), 2))
  winGeo.instanceCount = winA.length / 2
  const windows = new THREE.Mesh(winGeo, mat(
    `attribute vec3 aPos; attribute vec2 aWin; varying vec2 vUV; varying float vLit;
     uniform float uTime, uBreath;
     void main(){ vUV = uv;
       float early = step(.70, aWin.y) * .85;
       vLit = max(early, smoothstep(aWin.x - .05, aWin.x + .05, uBreath))
            * (.92 + .08 * sin(uTime * 1.3 + aWin.y * 40.));
       vec3 p = aPos + position * vec3(.52, .68, 1.);
       gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying vec2 vUV; varying float vLit;
     void main(){ vec2 q = vUV * 2. - 1.;
       float s = exp(-dot(q, q) * 2.6);
       gl_FragColor = vec4(vec3(2.5, 1.25, .42) * s * vLit * .85, 1.); }`, additive))
  windows.frustumCulled = false; windows.renderOrder = 3; scene.add(windows)

  return {hillH}
}
