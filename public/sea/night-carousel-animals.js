// Carved-animal kit for night-carousel.js: a small merged-geometry builder (transformed
// primitives with part/joint/pivot attributes), five animal kinds as smooth closed forms,
// and their material, whose vertex shader bends legs at hip and knee for the gallop.
// part: 0 body, 1..4 legs, 6 tail, 7 wing/fin, 8 dark trim, 9 mane/tail hair.
const mix = (a, b, k) => a + (b - a) * k
export function animalKit(THREE, detail, NOISE, FOG) {
  // ---- geometry builder: merge transformed primitives with part/joint/pivot attributes.
  // part: 0 body, 1..4 legs, 6 tail, 7 wing/fin, 8 dark trim, 9 mane/tail hair.
  function Builder() {
    this.pos = []; this.nor = []; this.part = []; this.piv = []; this.piv2 = []; this.idx = []; this.n = 0
  }
  Builder.prototype.addGeo = function (geo, matrix, part, pivot, pivot2) {
    const g = geo.index ? geo.toNonIndexed() : geo
    const p = g.attributes.position, nm = g.attributes.normal
    const nmx = new THREE.Matrix3().getNormalMatrix(matrix)
    const v = new THREE.Vector3(), w = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix)
      w.fromBufferAttribute(nm, i).applyMatrix3(nmx).normalize()
      this.pos.push(v.x, v.y, v.z); this.nor.push(w.x, w.y, w.z); this.part.push(part)
      this.piv.push(pivot[0], pivot[1], pivot[2]); this.piv2.push(pivot2[0], pivot2[1], pivot2[2])
      this.idx.push(this.n++)
    }
    if (g !== geo) g.dispose(); geo.dispose()
  }
  Builder.prototype.build = function () {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(this.part, 1))
    g.setAttribute("aPivot", new THREE.Float32BufferAttribute(this.piv, 3))
    g.setAttribute("aPivot2", new THREE.Float32BufferAttribute(this.piv2, 3))
    g.setIndex(this.idx); return g
  }
  const M4 = () => new THREE.Matrix4()
  const qFromUp = dir => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
  function ellipsoid(b, cx, cy, cz, rx, ry, rz, rotZ, part, pivot, taper, pivot2, segs) {
    const seg = segs || Math.round(10 + 12 * detail)
    const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.72))
    if (taper) { // narrow one end of the body so it is a carved form, not a ball
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), s = 1 + taper * x; p.setY(i, p.getY(i) * s); p.setZ(i, p.getZ(i) * s) }
    }
    const m = M4().makeRotationZ(rotZ || 0).premultiply(M4().makeTranslation(cx, cy, cz))
    m.multiply(M4().makeScale(rx, ry, rz))
    b.addGeo(geo, m, part, pivot || [cx, cy, cz], pivot2 || pivot || [cx, cy, cz])
  }
  function tube(b, a, c, r0, r1, part, pivot, pivot2) {
    const A = new THREE.Vector3(a[0], a[1], a[2]), C = new THREE.Vector3(c[0], c[1], c[2])
    const dir = C.clone().sub(A), len = Math.max(dir.length(), 0.001)
    const geo = new THREE.CylinderGeometry(r1, r0, len, 9, 1)
    const m = M4().makeRotationFromQuaternion(qFromUp(dir))
      .premultiply(M4().makeTranslation((A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2))
    b.addGeo(geo, m, part, pivot || a, pivot2 || a)
  }
  function tubePath(b, pts, r0, r1, part, pivot) {
    for (let i = 0; i < pts.length - 1; i++)
      tube(b, pts[i], pts[i + 1], mix(r0, r1, i / (pts.length - 1)), mix(r0, r1, (i + 1) / (pts.length - 1)), part, pivot || pts[0], pivot || pts[0])
  }
  function leg(b, id, hip, knee, hoof, thick) {
    tube(b, hip, knee, 0.115 * thick, 0.070 * thick, id, hip, knee)
    ellipsoid(b, hip[0], hip[1] - 0.10, hip[2], 0.17 * thick, 0.30 * thick, 0.13 * thick, 0.25, id, hip)
    tube(b, knee, hoof, 0.062 * thick, 0.042 * thick, id, hip, knee)
    ellipsoid(b, hoof[0] + 0.05, hoof[1], hoof[2], 0.11 * thick, 0.055 * thick, 0.06 * thick, 0, id, hip, 0, knee)
  }

  // ---- carved animals: smooth closed forms, forward +X, seen mostly from the side.
  function horseLike(b, stag) {
    const s = stag ? 0.92 : 1
    ellipsoid(b, 0, 0, 0, 1.02 * s, 0.42, 0.33, 0, 0, null, 0.10)                       // barrel, chest fuller
    ellipsoid(b, 0.72 * s, 0.10, 0, 0.42, 0.40, 0.32, 0, 0)                            // shoulder mass
    ellipsoid(b, -0.78 * s, 0.08, 0, 0.44, 0.42, 0.34, 0, 0)                           // hindquarters
    tubePath(b, [[0.62 * s, 0.18, 0], [0.95 * s, 0.55, 0], [1.18 * s, 0.88, 0]], 0.27, 0.17, 0) // bent neck
    ellipsoid(b, 1.38 * s, 0.94, 0, 0.40, 0.175, 0.155, -0.48, 0, null, -0.25)          // head to muzzle
    tube(b, [1.16 * s, 1.06, 0.07], [1.08 * s, 1.30, 0.09], 0.045, 0.012, 8)            // ears
    tube(b, [1.16 * s, 1.06, -0.07], [1.08 * s, 1.30, -0.09], 0.045, 0.012, 8)
    if (stag) {
      for (const side of [1, -1]) {
        const base = [1.10 * s, 1.12, 0.09 * side]
        tubePath(b, [base, [0.92 * s, 1.48, 0.20 * side], [0.66 * s, 1.78, 0.30 * side]], 0.040, 0.014, 8, base)
        tube(b, [0.98 * s, 1.38, 0.16 * side], [1.14 * s, 1.62, 0.24 * side], 0.026, 0.010, 8, base, base)
        tube(b, [0.80 * s, 1.62, 0.25 * side], [0.82 * s, 1.90, 0.34 * side], 0.022, 0.009, 8, base, base)
        tube(b, [0.66 * s, 1.78, 0.30 * side], [0.44 * s, 1.94, 0.36 * side], 0.018, 0.008, 8, base, base)
      }
    } else {
      ellipsoid(b, 0.86 * s, 0.62, 0, 0.16, 0.52, 0.075, 0.62, 9)                       // mane, a carved crest
      tubePath(b, [[-1.12 * s, 0.22, 0], [-1.34 * s, -0.18, 0], [-1.38 * s, -0.62, 0]], 0.11, 0.045, 9, [-1.12 * s, 0.22, 0])
    }
    if (stag) tubePath(b, [[-1.08 * s, 0.24, 0], [-1.26 * s, 0.02, 0]], 0.09, 0.04, 9, [-1.08 * s, 0.24, 0])
    const t = stag ? 0.82 : 1, drop = stag ? -1.28 : -1.18
    leg(b, 1, [0.66 * s, -0.28, 0.20], [0.72 * s, -0.74, 0.21], [0.70 * s, drop, 0.21], t)
    leg(b, 2, [0.66 * s, -0.28, -0.20], [0.60 * s, -0.74, -0.21], [0.64 * s, drop, -0.21], t)
    leg(b, 3, [-0.72 * s, -0.26, 0.21], [-0.86 * s, -0.72, 0.22], [-0.74 * s, drop, 0.22], t * 1.08)
    leg(b, 4, [-0.72 * s, -0.26, -0.21], [-0.80 * s, -0.72, -0.22], [-0.82 * s, drop, -0.22], t * 1.08)
  }
  function heron(b) {
    ellipsoid(b, -0.05, 0, 0, 0.82, 0.35, 0.30, 0.10, 0, null, -0.18)
    ellipsoid(b, 0.48, 0.14, 0, 0.40, 0.34, 0.28, 0, 0)
    tubePath(b, [[0.55, 0.22, 0], [0.86, 0.52, 0], [0.78, 0.88, 0], [1.02, 1.10, 0]], 0.145, 0.095, 0) // S neck
    ellipsoid(b, 1.16, 1.13, 0, 0.24, 0.13, 0.12, -0.15, 0)
    tube(b, [1.32, 1.10, 0], [1.94, 0.98, 0], 0.050, 0.008, 8)                          // long beak
    tubePath(b, [[1.02, 1.22, 0], [0.72, 1.34, 0], [0.44, 1.26, 0]], 0.035, 0.012, 8)    // crest
    for (const side of [1, -1])                                                            // folded wings that open
      ellipsoid(b, -0.18, 0.16, 0.30 * side, 0.78, 0.30, 0.085, 0.22, 7, [0.30, 0.30, 0.24 * side], -0.35)
    ellipsoid(b, -0.92, 0.10, 0, 0.42, 0.10, 0.20, 0.30, 6, [-0.70, 0.08, 0], -0.4)      // tail feathers
    leg(b, 1, [0.18, -0.30, 0.13], [0.30, -0.78, 0.14], [0.22, -1.30, 0.14], 0.55)
    leg(b, 2, [0.18, -0.30, -0.13], [0.08, -0.78, -0.14], [0.16, -1.30, -0.14], 0.55)
    leg(b, 3, [-0.30, -0.30, 0.13], [-0.20, -0.80, 0.14], [-0.34, -1.30, 0.14], 0.55)
    leg(b, 4, [-0.30, -0.30, -0.13], [-0.40, -0.80, -0.14], [-0.26, -1.30, -0.14], 0.55)
  }
  function whale(b) {
    ellipsoid(b, 0.05, 0, 0, 1.28, 0.50, 0.44, 0, 0, null, -0.30)                       // great body, tail narrows
    ellipsoid(b, 0.92, 0.02, 0, 0.52, 0.46, 0.42, 0, 0)                                 // blunt head
    ellipsoid(b, 0.55, -0.30, 0, 0.72, 0.30, 0.38, 0, 0)                                // pale belly mass
    tubePath(b, [[-1.05, 0.06, 0], [-1.45, 0.16, 0], [-1.72, 0.24, 0]], 0.20, 0.10, 6, [-1.05, 0.06, 0])
    for (const side of [1, -1]) {
      ellipsoid(b, -1.88, 0.28, 0.34 * side, 0.34, 0.055, 0.40, 0, 6, [-1.66, 0.24, 0]) // fluke halves
      ellipsoid(b, 0.42, -0.34, 0.48 * side, 0.46, 0.06, 0.20, -0.35, 7, [0.55, -0.26, 0.34 * side], -0.3) // fins
    }
    ellipsoid(b, -0.55, 0.44, 0, 0.30, 0.16, 0.06, -0.4, 8)                              // small dorsal ridge
  }
  function hare(b) {
    ellipsoid(b, -0.10, 0.02, 0, 0.78, 0.42, 0.33, 0.16, 0, null, 0.16)
    ellipsoid(b, -0.52, 0.10, 0, 0.46, 0.44, 0.34, 0, 0)                                // round haunch
    ellipsoid(b, 0.72, 0.42, 0, 0.34, 0.30, 0.26, -0.2, 0, null, -0.2)                  // head
    tube(b, [0.92, 0.34, 0], [1.12, 0.28, 0], 0.11, 0.06, 0)                            // muzzle
    for (const side of [1, -1])
      tubePath(b, [[0.62, 0.66, 0.10 * side], [0.40, 1.12, 0.14 * side], [0.16, 1.42, 0.16 * side]], 0.085, 0.035, 8, [0.62, 0.66, 0.10 * side])
    ellipsoid(b, -1.02, 0.28, 0, 0.17, 0.17, 0.17, 0, 9, [-0.92, 0.24, 0])               // tail puff
    leg(b, 1, [0.48, -0.30, 0.16], [0.56, -0.68, 0.17], [0.52, -1.02, 0.17], 0.62)
    leg(b, 2, [0.48, -0.30, -0.16], [0.42, -0.68, -0.17], [0.48, -1.02, -0.17], 0.62)
    leg(b, 3, [-0.48, -0.28, 0.24], [-0.10, -0.62, 0.26], [-0.52, -1.04, 0.26], 1.05)   // great hind legs
    leg(b, 4, [-0.48, -0.28, -0.24], [-0.16, -0.62, -0.26], [-0.58, -1.04, -0.26], 1.05)
  }
  const KIND_BUILD = [b => horseLike(b, false), b => horseLike(b, true), heron, whale, hare]
  const KIND_TINT = [
    [0.30, 0.16, 0.09], [0.24, 0.15, 0.10], [0.20, 0.24, 0.30], [0.10, 0.16, 0.26], [0.28, 0.20, 0.14]
  ]
  const kindGeo = KIND_BUILD.map(fn => { const b = new Builder(); fn(b); return b.build() })

  // Animal material: dark carved body, warm light on its edges; gallop bent in the vertex shader.
  const ANIMAL_VS = `
    attribute float aPart; attribute vec3 aPivot; attribute vec3 aPivot2;
    uniform float uPhase, uGallop, uKind;
    varying vec3 vN; varying vec3 vW; varying vec3 vLocal; varying float vPart;
    vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
    vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
    vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
    void main(){
      vec3 p = position; vec3 n = normal; float g = uGallop;
      if (aPart > 0.5 && aPart < 4.5) {
        float off = aPart < 1.5 ? 0.0 : (aPart < 2.5 ? 0.38 : (aPart < 3.5 ? 3.05 : 3.43));
        float lp = uPhase + off;
        float swing = sin(lp) * 0.72 * g;
        float fold = (0.5 + 0.5 * sin(lp - 1.25)) * 0.95 * g * (aPart < 2.5 ? -1.0 : 1.0);
        p = rotZ(p - aPivot2, fold) + aPivot2; n = rotZ(n, fold);
        p = rotZ(p - aPivot, swing) + aPivot;  n = rotZ(n, swing);
      } else if (aPart > 5.5 && aPart < 6.5) {
        float sway = sin(uPhase * 0.5 + 0.6) * 0.30 * g;
        p = rotY(p - aPivot, sway) + aPivot; n = rotY(n, sway);
      } else if (aPart > 6.5 && aPart < 7.5) {
        float flap = sin(uPhase * (uKind > 1.5 && uKind < 2.5 ? 1.0 : 0.5)) * 0.55 * g * sign(aPivot.z + 0.001);
        p = rotX(p - aPivot, flap) + aPivot; n = rotX(n, flap);
      } else if (aPart > 8.5) {
        float sway = sin(uPhase * 0.5) * 0.16 * g;
        p = rotY(p - aPivot, sway) + aPivot; n = rotY(n, sway);
      }
      if (uKind > 2.5 && uKind < 3.5) p.y += sin(uPhase * 0.5 - position.x * 1.15) * 0.10 * g * clamp(0.6 - position.x * 0.45, 0.0, 1.2);
      float bob = sin(uPhase * 2.0) * 0.065 * g;
      float pitch = sin(uPhase + 0.5) * 0.055 * g;
      p = rotZ(p, pitch); p.y += bob; n = rotZ(n, pitch);
      vLocal = position; vPart = aPart;
      vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
      vN = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`
  const ANIMAL_FS = `
    uniform vec3 uTint; uniform float uRim, uKind;
    varying vec3 vN; varying vec3 vW; varying vec3 vLocal; varying float vPart;
    ${NOISE}
    void main(){
      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vW);
      vec3 toLamp = vec3(0.0, 5.0, 0.0) - vW;
      float lampDist = length(toLamp);
      vec3 L = toLamp / max(lampDist, 0.001);
      float diff = max(dot(N, L), 0.0) * 26.0 / (lampDist * lampDist + 9.0);
      float skyAmb = 0.35 + 0.65 * max(N.y, 0.0);
      vec3 base = uTint * (vPart > 7.5 ? 0.45 : 1.0);
      float paint = 0.5 + 0.5 * sin(vLocal.x * 7.0 + uKind * 2.1);
      base *= 0.88 + 0.18 * paint * (1.0 - step(0.5, vPart));
      vec3 col = base * (vec3(0.10, 0.15, 0.28) * skyAmb + vec3(1.15, 0.62, 0.28) * diff);
      float fres = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.6);
      col += vec3(1.35, 0.66, 0.26) * fres * uRim;                                     // warm light on its edges
      col += vec3(0.55, 0.26, 0.10) * pow(max(dot(reflect(-L, N), V), 0.0), 18.0) * 0.35;
      col = haze(col, length(vW - cameraPosition), ${FOG});
      gl_FragColor = vec4(col, 1.0);
    }`
  return {Builder, ellipsoid, tube, tubePath, kindGeo, KIND_TINT, ANIMAL_VS, ANIMAL_FS}
}
