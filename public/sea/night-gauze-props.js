// The two small exact things at the foot of the first cloth: an old paper
// floor lamp and a wooden stool with a folded cloth. One merged draw; the
// shader lights them from the lamp itself, then from the rose sun behind.
const PROP_VERT = /* glsl */`
attribute vec3 aCol; attribute vec2 aKind;
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec2 vKind;
void main(){
  vCol = aCol; vKind = aKind;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const PROP_FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec2 vKind;
uniform float uLamp, uSide, uSunAmt, uKick;
void main(){
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
  vec3 viewDir = normalize(cameraPosition - vW);
  vec3 lampPos = vec3(-2.2, 1.48, -17.2);
  vec3 toLamp = lampPos - vW;
  float lampDist = length(toLamp);
  float diff = max(dot(n, toLamp / lampDist), 0.);
  float fall = 1. / (1. + lampDist * lampDist * .55);
  // Violet night ambient, a little stronger from above.
  vec3 col = vCol * vec3(.055, .048, .105) * (.7 + .6 * max(n.y, 0.));
  // The lamp's own warm light on wood, brass and paper.
  col += vCol * vec3(1.05, .55, .26) * diff * fall * 1.9 * uLamp;
  // Wood grain, only on the stool: fine dark streaks along the seat and legs.
  float grain = .92 + .08 * sin((vW.x * 1.7 + vW.z) * 46. + sin(vW.y * 30.) * 2.);
  col *= mix(1., grain, step(.5, vKind.x) * step(vKind.x, 1.5));
  // Brass catches one small hard glint from the lamp.
  vec3 halfDir = normalize(toLamp / lampDist + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.), 42.) * step(1.5, vKind.x) * step(vKind.x, 2.5);
  col += vec3(1., .62, .30) * spec * fall * 2.2 * uLamp;
  // Paper shade glows from inside; the bulb inside it glows most. The
  // inside of the shade, seen from below, is brighter than the outside.
  float inner = gl_FrontFacing ? 1. : 1.9;
  col += vCol * vKind.y * inner * uLamp * (1. + .08 * uKick);
  // Once the lamp dies, the rose sun behind rims them from beyond the cloth.
  float rim = pow(1. - abs(dot(viewDir, n)), 2.4);
  col += vec3(.62, .26, .24) * rim * uSide * uSunAmt * .30;
  col += vCol * vec3(.30, .13, .15) * max(dot(n, vec3(0., .25, -1.)), 0.) * uSide * uSunAmt * .35;
  gl_FragColor = vec4(col, 1.);
}`
const GLOW_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uLamp, uKick;
void main(){
  float d = length(vUv - .5) * 2.;
  float a = exp(-d * d * 4.8) * .26 * uLamp * (1. + .10 * uKick);
  gl_FragColor = vec4(vec3(1., .52, .24), a);
}`

// kind: 0 paper/cloth, 1 wood, 2 brass, 3 dark cord. glow: emissive strength.
export function makeProps(THREE, shared, made) {
  const pos = [], nor = [], col = [], kind = []
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  const add = (geo, x, y, z, rx, ry, rz, sx, sy, sz, c, k, glow) => {
    const g = geo.index ? geo.toNonIndexed() : geo
    e.set(rx, ry, rz); q.setFromEuler(e)
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))
    g.applyMatrix4(m4)
    const p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
      col.push(c[0], c[1], c[2]); kind.push(k, glow)
    }
    geo.dispose(); if (g !== geo) g.dispose()
  }
  // A lathe with an optional pleat: radius modulated round the axis, so a
  // pleated paper shade and turned stool legs come from the same builder.
  const lathe = (profile, seg, pleats, pleatAmp) => {
    const pts = [], idx = []
    for (let j = 0; j < profile.length; j++) {
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2
        const r = profile[j][0] * (1 + pleatAmp * Math.cos(a * pleats))
        pts.push(Math.cos(a) * r, profile[j][1], Math.sin(a) * r)
      }
    }
    for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  const LX = -2.2, LZ = -17.2, SX = 2.4, SZ = -17.4
  const brass = [.42, .27, .10], paper = [.98, .72, .46], wood = [.30, .17, .09]
  const woodDark = [.20, .11, .06], clothPale = [.62, .56, .52], cordC = [.05, .04, .06]
  // Lamp: slim brass foot, stem, collar, round pleated paper shade, bulb.
  add(lathe([[.001, 0], [.20, 0], [.225, .018], [.19, .045], [.07, .07], [.038, .10]], 36, 0, 0),
    LX, 0, LZ, 0, 0, 0, 1, 1, 1, brass, 2, 0)
  add(new THREE.CylinderGeometry(.021, .026, 1.24, 14), LX, .72, LZ, 0, 0, 0, 1, 1, 1, brass, 2, 0)
  add(lathe([[.045, 0], [.06, .03], [.045, .07], [.028, .10]], 24, 0, 0),
    LX, 1.30, LZ, 0, 0, 0, 1, 1, 1, brass, 2, 0)
  add(lathe([[.295, 0], [.335, .07], [.35, .17], [.335, .28], [.285, .38], [.20, .45], [.10, .485], [.035, .50]], 96, 24, .030),
    LX, 1.24, LZ, 0, 0, 0, 1, 1, 1, paper, 0, .85)
  add(new THREE.SphereGeometry(.068, 18, 12), LX, 1.40, LZ, 0, 0, 0, 1, 1.25, 1, [1., .62, .30], 0, 3.2)
  add(new THREE.CylinderGeometry(.012, .012, .10, 8), LX, 1.79, LZ, 0, 0, 0, 1, 1, 1, brass, 2, 0)
  add(new THREE.SphereGeometry(.026, 12, 8), LX, 1.855, LZ, 0, 0, 0, 1, 1, 1, brass, 2, 0)
  // Its cord, snaking away across the stage floor toward us and left.
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(LX + .16, .016, LZ + .10), new THREE.Vector3(LX - .35, .014, LZ + .55),
    new THREE.Vector3(LX - .95, .014, LZ + .95), new THREE.Vector3(LX - 1.15, .014, LZ + 1.75),
    new THREE.Vector3(LX - 1.85, .014, LZ + 2.45), new THREE.Vector3(LX - 2.9, .014, LZ + 3.1)])
  add(new THREE.TubeGeometry(cordCurve, 48, .015, 6), 0, 0, 0, 0, 0, 0, 1, 1, 1, cordC, 3, 0)
  // Stool: worn round seat, four turned legs splayed a little, stretchers.
  add(lathe([[.001, 0], [.24, 0], [.295, .018], [.305, .045], [.285, .062], [.20, .072], [.001, .074]], 40, 0, 0),
    SX, .505, SZ, 0, 0, 0, 1, 1, 1, wood, 1, 0)
  const legProfile = [[.030, 0], [.036, .03], [.024, .09], [.021, .20], [.034, .30], [.037, .35], [.024, .42], [.028, .50]]
  for (const [ox, oz] of [[-.20, -.20], [.20, -.20], [-.20, .20], [.20, .20]])
    add(lathe(legProfile, 18, 0, 0), SX + ox * 1.12, 0, SZ + oz * 1.12,
      -oz * .30, 0, ox * .30, 1, 1, 1, woodDark, 1, 0)
  for (const [ox, oz, ry] of [[0, -.225, Math.PI / 2], [0, .225, Math.PI / 2], [-.225, 0, 0], [.225, 0, 0]])
    add(new THREE.CylinderGeometry(.014, .014, .45, 8), SX + ox, .17, SZ + oz,
      Math.PI / 2, 0, ry, 1, 1, 1, woodDark, 1, 0)
  // A folded pale cloth on the seat: two soft layers and one flap hanging
  // over the near edge, its hem a little uneven.
  add(new THREE.SphereGeometry(.5, 24, 14), SX - .03, .575, SZ, 0, .4, 0, .52, .085, .40, clothPale, 0, 0)
  add(new THREE.SphereGeometry(.5, 24, 14), SX - .01, .615, SZ - .02, 0, -.25, 0, .44, .07, .34, [.70, .64, .59], 0, 0)
  const flapPts = [], flapIdx = []
  for (let j = 0; j <= 6; j++) for (let i = 0; i <= 10; i++) {
    const u = i / 10, v = j / 6
    flapPts.push(SX - .20 + u * .40, .60 - v * .30 + Math.sin(u * 9.) * .006 * v,
      SZ + .19 + Math.sin(v * 1.9) * .075 - v * v * .05 + Math.sin(u * 12.) * .008 * v)
  }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) {
    const a = j * 11 + i; flapIdx.push(a, a + 11, a + 1, a + 11, a + 12, a + 1)
  }
  const flap = new THREE.BufferGeometry()
  flap.setAttribute('position', new THREE.Float32BufferAttribute(flapPts, 3))
  flap.setIndex(flapIdx); flap.computeVertexNormals()
  add(flap, 0, 0, 0, 0, 0, 0, 1, 1, 1, clothPale, 0, 0)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3))
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2))
  const mat = new THREE.ShaderMaterial({uniforms: shared, vertexShader: PROP_VERT,
    fragmentShader: PROP_FRAG, side: THREE.DoubleSide})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false
  made.push(geo, mat)
  const glowGeo = new THREE.PlaneGeometry(3.6, 3.6)
  const glowMat = new THREE.ShaderMaterial({uniforms: shared,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending})
  const glow = new THREE.Mesh(glowGeo, glowMat)
  glow.position.set(LX, 1.48, LZ + .2); glow.renderOrder = 20
  made.push(glowGeo, glowMat)
  const group = new THREE.Group(); group.add(mesh, glow)
  return group
}
