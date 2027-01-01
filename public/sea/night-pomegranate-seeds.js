// The seeds of the pomegranate, and the shared shader ground: one warm
// crown light, the walker's lamp, the curved crack and how the halves part.
export const COMMON = `
uniform float uT, uOpen, uGather, uBuild, uKick, uLevel, uCrownAmt, uLampAmt, uFlood, uFly, uSeed;
uniform vec3 uCrownPos, uLampPos, uCenter;
float hash1(float n) { return fract(sin(n * 127.1 + uSeed) * 43758.5453); }
float crackAt(float y) { return 2.2 * sin((y - 6.) * .055) + 1.; }
vec3 rotAxis(vec3 p, vec3 ax, float a) {
  float c = cos(a), s = sin(a);
  return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1. - c);
}
vec3 quatRot(vec4 q, vec3 p) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
// The two halves part on the curved crack: they hinge low, so the crown
// opens widest, and settle back and up as they go.
vec3 parted(vec3 p, float side) {
  float top = smoothstep(-20., 38., p.y);
  float ang = -side * uOpen * .135;
  vec2 rel = p.xy - vec2(0., -30.);
  float c = cos(ang), s = sin(ang);
  p.xy = vec2(0., -30.) + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
  p.x += side * uOpen * (4.5 + 2.5 * top);
  p.z -= uOpen * 3.5;
  p.y += uOpen * 1.8 * top;
  return p;
}
`
export const partedJS = (p, side, open, sstep) => {
  const top = sstep(-20, 38, p.y), ang = -side * open * .135
  const rx = p.x, ry = p.y + 30, c = Math.cos(ang), s = Math.sin(ang)
  p.x = rx * c - ry * s + side * open * (4.5 + 2.5 * top)
  p.y = -30 + rx * s + ry * c + open * 1.8 * top
  p.z -= open * 3.5
  return p
}


export function addSeeds(THREE, o) {
  const {mat, add, resources, C, R, AXIS, U, V, detail, rnd, crackX, sstep, clamp, lerp} = o
  // ---- the seeds: pressed many-sided drops in honeycomb rows ----
  const drop = new THREE.SphereGeometry(1, 12, 7)
  {
    const p = drop.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const az = Math.atan2(z, x)
      const hex = Math.cos(Math.PI / 6) / Math.cos(((az % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6)
      const press = lerp(1, hex, .52)                       // soft many-sided cross-section
      const taper = (1 - .40 * sstep(-.1, 1, y)) * (.86 + .14 * Math.cos(y * 1.9))
      x *= press * taper; z *= press * taper
      p.setXYZ(i, x + .10 * y * y, y * 1.45, z)             // long drop, tip toward the middle
    }
    drop.computeVertexNormals()
  }
  resources.push(drop)
  const homeA = [], quatA = [], infoA = []
  {
    const dir = new THREE.Vector3(), pos = new THREE.Vector3(), inward = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion()
    const camHome = new THREE.Vector3(0, -1, 6)
    let ring = 0
    for (let theta = .05; theta < 1.98; ring++) {
      const dia = (3.1 + 2.9 * sstep(.15, 1.95, theta)) / Math.sqrt(detail)
      const circ = 2 * Math.PI * R * Math.sin(theta)
      const n = Math.max(1, Math.round(circ / dia))
      const offset = (ring % 2) * .5 + rnd() * .2           // staggered rows, honeycomb-fashion
      for (let i = 0; i < n; i++) {
        const phi = (i + offset + (rnd() - .5) * .30) / n * Math.PI * 2
        const th = theta + (rnd() - .5) * .16 * dia / R
        dir.copy(AXIS).multiplyScalar(Math.cos(th))
          .addScaledVector(U, Math.cos(phi) * Math.sin(th))
          .addScaledVector(V, Math.sin(phi) * Math.sin(th))
        pos.copy(C).addScaledVector(dir, R + (rnd() - .5) * 2.8)
        if (pos.z > 3 || pos.distanceTo(camHome) < 12) continue
        const scale = dia * .60 * (.92 + rnd() * .16)
        inward.copy(dir).multiplyScalar(-1)
        q.setFromUnitVectors(up, inward)
        q2.setFromAxisAngle(up, rnd() * Math.PI * 2); q.multiply(q2)
        const hash = rnd()
        const dNorm = clamp(Math.abs(pos.x - crackX(pos.y)) / 34 + (th / 1.98) * .12 + hash * .04, 0, 1.05)
        homeA.push(pos.x, pos.y, pos.z, scale)
        quatA.push(q.x, q.y, q.z, q.w)
        infoA.push(hash, dNorm, rnd() < .42 ? dNorm * 1.7 + rnd() * .9 : -1, th / 1.98)
      }
      theta += dia * .88 / R
    }
  }
  const seedGeo = new THREE.InstancedBufferGeometry()
  seedGeo.index = drop.index
  seedGeo.setAttribute("position", drop.attributes.position)
  seedGeo.setAttribute("normal", drop.attributes.normal)
  seedGeo.setAttribute("aHome", new THREE.InstancedBufferAttribute(new Float32Array(homeA), 4))
  seedGeo.setAttribute("aQuat", new THREE.InstancedBufferAttribute(new Float32Array(quatA), 4))
  seedGeo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(new Float32Array(infoA), 4))
  seedGeo.instanceCount = homeA.length / 4
  add(seedGeo, mat(COMMON + `
    attribute vec4 aHome; attribute vec4 aQuat; attribute vec4 aInfo;
    varying vec3 vNorm; varying vec3 vWorld; varying vec3 vAxis; varying vec3 vCenter;
    varying vec4 vInfo; varying float vFly; varying float vScale;
    void main() {
      vInfo = aInfo; vScale = aHome.w;
      float side = aHome.x >= crackAt(aHome.y) ? 1. : -1.;
      float swell = 1. + .045 * uGather + .02 * uBuild
                  + .05 * uKick * exp(-length(aHome.xyz - uLampPos) * .15);
      vec3 local = quatRot(aQuat, position) * aHome.w * swell;
      vec3 nrm = quatRot(aQuat, normal);
      vec3 axis = quatRot(aQuat, vec3(0., 1., 0.));
      vec3 center = parted(aHome.xyz, side);
      float k = aInfo.z >= 0. ? clamp((uFly - aInfo.z) / (5. + aInfo.x * 4.5), 0., 1.) : 0.;
      vFly = k;
      if (k > .001) {
        float ke = pow(k, 1.3);
        vec3 p1 = center + axis * 9. + vec3(0., 3.5, 6.);
        vec3 p2 = vec3(side * (6. + aInfo.x * 9.), 4. + fract(aInfo.x * 7.31) * 26., 27.);
        float w0 = (1. - ke) * (1. - ke), w1 = 2. * (1. - ke) * ke, w2 = ke * ke;
        center = center * w0 + p1 * w1 + p2 * w2;
        center.y += sin(uT * .5 + aInfo.x * 40.) * .6 * k;
        center.x += sin(uT * .37 + aInfo.x * 63.) * .5 * k;
        vec3 spin = normalize(vec3(sin(aInfo.x * 91.), .6, cos(aInfo.x * 57.)));
        float ang = k * (3. + aInfo.x * 4.) + uT * .25 * k;
        local = rotAxis(local, spin, ang); nrm = rotAxis(nrm, spin, ang); axis = rotAxis(axis, spin, ang);
      }
      vCenter = center; vAxis = axis; vNorm = nrm;
      vWorld = center + local;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`, COMMON + `
    varying vec3 vNorm; varying vec3 vWorld; varying vec3 vAxis; varying vec3 vCenter;
    varying vec4 vInfo; varying float vFly; varying float vScale;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 v = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(n, v), 0., 1.);
      vec3 albedo = mix(vec3(.15, .011, .019), vec3(.34, .030, .046), vInfo.x);
      albedo = mix(albedo, vec3(.50, .13, .14), step(.93, vInfo.x) * .8);
      vec3 lc = uCrownPos - vWorld; float crownD = length(lc); lc /= max(crownD, .001);
      vec3 ll = uLampPos - vWorld; float lampD = length(ll); ll /= max(lampD, .001);
      float crownAtt = exp(-crownD * .055) * uCrownAmt;
      float lampAtt = exp(-lampD * .15) * uLampAmt;
      float transC = pow(max(dot(v, -lc), 0.), 2.5);
      float diffC = pow(.5 + .5 * dot(n, lc), 2.);
      float diffL = pow(.5 + .5 * dot(n, ll), 2.);
      float transL = pow(max(dot(v, -ll), 0.), 3.);
      float front = exp(-pow((uFlood - vInfo.y) * 7., 2.)) * step(.001, uFlood);
      float settled = smoothstep(vInfo.y, vInfo.y + .14, uFlood);
      vec3 col = albedo * (.055 + .10 * uLevel);
      col += albedo * vec3(1.15, .32, .30) * crownAtt * (transC * 1.5 + diffC * .35);
      col += albedo * vec3(1.20, .55, .25) * lampAtt * (diffL * 1.15 + transL * .5);
      col += albedo * vec3(1.25, .60, .22) * settled * .40 * (pow(1. - ndv, 1.5) + .30);
      col *= mix(.30, 1., pow(ndv, 1.35));                       // dark rim, light held in the middle
      col += vec3(1.10, .55, .14) * front * .50 * (.35 + .65 * ndv);
      // The pale long kernel, seen through the flesh: how near the view ray
      // passes to the seed's own axis.
      vec3 a0 = vCenter - vAxis * vScale * .20;
      vec3 seg = vAxis * vScale * 1.20;
      vec3 rd = normalize(vWorld - cameraPosition);
      vec3 w0 = cameraPosition - a0;
      float bb = dot(rd, seg), cc = dot(seg, seg), dd = dot(rd, w0), ee = dot(seg, w0);
      float denom = cc - bb * bb;
      float tSeg = denom > .00001 ? clamp((ee - bb * dd) / denom, 0., 1.) : .5;
      float sRay = max(bb * tSeg - dd, 0.);
      float rayDist = length(cameraPosition + rd * sRay - (a0 + seg * tSeg));
      float kernelR = vScale * (.34 - .16 * tSeg);
      float kernel = (1. - smoothstep(kernelR * .55, kernelR, rayDist))
                   * smoothstep(0., .18, tSeg) * (1. - smoothstep(.82, 1., tSeg));
      col += vec3(.62, .44, .28) * kernel * ndv
           * (.08 + .80 * crownAtt * transC + .85 * lampAtt + .60 * front + .38 * settled + .20 * vFly);
      float glintL = pow(max(dot(n, normalize(ll + v)), 0.), 90.);
      float glintC = pow(max(dot(n, normalize(lc + v)), 0.), 70.);
      col += vec3(1.7, 1.05, .50) * glintL * lampAtt * (2.0 + 1.2 * uKick);
      col += vec3(1.5, .80, .35) * glintC * crownAtt * 1.1;
      col += vec3(1.6, .85, .30) * glintC * (front * 1.6 + vFly * .9);
      col *= (1. - .28 * uGather) * mix(.26, 1., clamp(smoothstep(-7., 15., vWorld.y) + vFly * .74, 0., 1.));
      gl_FragColor = vec4(col, 1.);
    }`), 3)
}
