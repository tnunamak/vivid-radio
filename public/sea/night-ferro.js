// Ferro: a black mirror plain that answers an unseen field. Far off, the low
// notes raise one smooth dome; past a threshold it bristles into perfect rows
// of spikes and the front travels outward. On the release the whole plain
// rises round the listener into a cathedral of leaning spires, and she sees
// she stands inside one huge flower of it; then it lets go, ring after ring,
// and flows back to a still pool holding one line of light.
//
// One displaced mesh carries everything. Its height is an analytic field:
// a flat plain, the dome, a triangular spike lattice gated by a travelling
// threshold front, and a petal-modulated ring of spires that lean inward as
// they grow. Normals come from the field itself, so every form is drawn only
// by what it reflects: an analytic environment of one long warm band low down
// and one cool band above it, shared by the sky and the mirror.
export const about = {name: "ferro", says: "a black mirror plain bristles into a cathedral of spires, then flows flat"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }

// The light of this place, as a function of direction only. One warm band
// just above the horizon, strongest toward the far dome; one cool band above
// it; near-black below and overhead. The sky is this, and the plain mirrors
// this, so the two can never disagree.
const ENV = `
uniform float uWarm, uCool;
vec3 envLight(vec3 d) {
  d = normalize(d);
  float y = d.y;
  vec3 col = mix(vec3(.0016, .0022, .0055), vec3(.008, .015, .034), smoothstep(-.30, .60, y));
  float toward = .45 + .55 * clamp(-d.z, 0., 1.);
  float warmQ = (y - .038) / .046;
  float warmBand = exp(-warmQ * warmQ);
  col += vec3(1.05, .40, .14) * warmBand * toward * uWarm;
  col += vec3(.95, .52, .26) * exp(-abs(y - .012) * 42.) * toward * uWarm * .55;
  float coolQ = (y - .36) / .14;
  float coolBand = exp(-coolQ * coolQ);
  col += vec3(.17, .34, .60) * coolBand * uCool;
  col += vec3(.05, .10, .20) * exp(-abs(y - .16) * 9.) * uCool * .6;
  return col;
}`

// The height field. p is metres on the plain; the flower's centre, where the
// dome first rises far away, is at (0, -55). Everything the song does enters
// through five numbers: how high the dome stands, how far the spike front has
// travelled, how far the cathedral has bloomed, the kick, and the breath.
const FIELD = `
uniform float uT, uDome, uField, uBloom, uKick, uGather, uPhase;
const vec2 CENTRE = vec2(0., -55.);
// Perfect rows: three waves at sixty degrees peak together on a triangular
// lattice, the way ferrofluid spikes arrange themselves.
float lattice(vec2 p, float spacing) {
  float k = 6.2831853 / spacing;
  float f = cos(p.x * k) + cos(dot(p, vec2(.5, .8660254)) * k) + cos(dot(p, vec2(-.5, .8660254)) * k);
  return clamp(f / 3., 0., 1.);
}
float bloomAt(float r) {
  float local = clamp(uBloom * 1.55 - r / 150., 0., 1.);
  return local * local * (3. - 2. * local);
}
float heightAt(vec2 p) {
  vec2 q = p - CENTRE;
  float r = length(q);
  float ang = atan(q.y, q.x);
  // The still pool: almost flat near the middle, a slow swell far out so the
  // horizon is a true line and not a ruled edge.
  float h = .4 * sin(p.x * .021 + 1.7 + uPhase) * sin(p.y * .016 - .6) * smoothstep(20., 110., r);
  // The dome the low notes raise, far off. It is there from the first second,
  // low and smooth, and only grows.
  float domeEnv = exp(-r * r / 2888.);
  h += (3.5 + uDome * 18.) * domeEnv;
  // Past the threshold the skin breaks into spikes. The front is a radius:
  // inside it the rows stand, outside it the plain is still smooth, and the
  // front travels outward as the field rises. Never in proportion: below the
  // threshold there is nothing, above it the rows are full height.
  float front = mix(4., 92., uField);
  float spikeMask = (1. - smoothstep(front - 24., front, r)) * smoothstep(.16, .52, uField);
  float rows = pow(lattice(p + vec2(uPhase * 3.1, uPhase * 1.7), 10.), 4.);
  h += spikeMask * rows * (2.5 + 10. * uDome) * exp(-r / 105.);
  // The release: a ring of spires round the listener, seven petals to the
  // flower, each spire a lattice peak grown tall. The bloom reaches the inner
  // ring first and the outer last; letting go runs the same wave backwards,
  // so it flows flat ring after ring.
  float local = bloomAt(r);
  float petals = .60 + .40 * cos(ang * 7. + uPhase);
  float ringQ = (r - 48.) / 26.;
  float ring = exp(-ringQ * ringQ);
  float spire = pow(lattice(p + vec2(13.1, 7.7), 13.), 6.);
  h += local * ring * petals * (6. + 58. * spire);
  float ringInQ = (r - 31.) / 13.;
  float ringIn = exp(-ringInQ * ringInQ);
  float spireIn = pow(lattice(p + vec2(4.3, 19.2), 9.5), 5.);
  h += local * ringIn * petals * (3. + 25. * spireIn);
  // One small lone spire far to the left, so the cathedral's size is felt
  // against something that was always there.
  vec2 lone = p - vec2(-19., -118.);
  h += (6.5 + 3. * uDome) * exp(-dot(lone, lone) / 26.);
  // The kick is a ripple running out across the pool, nothing more. In the
  // breath the whole surface stills.
  h += uKick * .20 * sin(r * 1.35 - uT * 7.) * exp(-r / 72.) * (1. - local) * (1. - .8 * uGather);
  return h;
}`

export function create({THREE, quality, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 1600)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const u = {
    uT: {value: 0}, uDome: {value: 0}, uField: {value: 0}, uBloom: {value: 0},
    uKick: {value: 0}, uGather: {value: 0}, uWarm: {value: .55}, uCool: {value: .5},
    uPhase: {value: ((seed % 97) + 97) % 97 * .37},
  }
  const resources = []
  const add = (geometry, vertexShader, fragmentShader, opts = {}) => {
    const material = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    scene.add(mesh)
    resources.push(geometry, material)
    return mesh
  }

  // The sky: the environment itself, on a dome that follows the eye. Smooth
  // bands of air, no stars, nothing to read but the two lights.
  const sky = add(new THREE.SphereGeometry(1200, 32, 20),
    `varying vec3 vDir;
     void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    ENV + `
     varying vec3 vDir;
     void main() { gl_FragColor = vec4(envLight(vDir), 1.); }`,
    {side: THREE.BackSide, depthWrite: false})
  sky.renderOrder = -1

  // The plain: a grid warped so its cells are fine where the spikes stand and
  // coarse at the horizon. At detail .7 this is about 252 by 252 cells,
  // roughly 127,000 triangles in two draws.
  const N = Math.round(360 * detail)
  const positions = new Float32Array((N + 1) * (N + 1) * 3)
  const index = new Uint32Array(N * N * 6)
  let k = 0
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    positions[k++] = i / N * 2 - 1; positions[k++] = j / N * 2 - 1; positions[k++] = 0
  }
  k = 0
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1
    index[k++] = a; index[k++] = b; index[k++] = a + 1
    index[k++] = a + 1; index[k++] = b; index[k++] = b + 1
  }
  const plainGeometry = new THREE.BufferGeometry()
  plainGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  plainGeometry.setIndex(new THREE.BufferAttribute(index, 1))

  add(plainGeometry,
    FIELD + `
     varying vec3 vW, vN;
     varying float vH;
     vec2 place(vec2 uv) {
       // Warp: dense near the flower's centre, reaching 300 m each way.
       return CENTRE + sign(uv) * pow(abs(uv), vec2(2.6)) * 300.;
     }
     void main() {
       vec2 p = place(position.xy);
       float h = heightAt(p);
       float r = length(p - CENTRE);
       float e = .30 + r * .012;
       float hx = heightAt(p + vec2(e, 0.)) - h;
       float hz = heightAt(p + vec2(0., e)) - h;
       vec3 n = normalize(vec3(-hx / e, 1., -hz / e));
       // Spires lean toward the centre as they grow, more the taller they are,
       // so the ring closes overhead like a flower rather than a fence.
       float lean = bloomAt(r) * .30;
       vec2 inward = r > .001 ? -(p - CENTRE) / r : vec2(0.);
       vec2 leaned = p + inward * h * lean;
       n = normalize(n + vec3(inward.x, 0., inward.y) * lean * .8);
       vW = vec3(leaned.x, h, leaned.y);
       vN = n;
       vH = h;
       gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
     }`,
    ENV + `
     uniform float uKick, uBloom;
     varying vec3 vW, vN;
     varying float vH;
     void main() {
       vec3 V = normalize(cameraPosition - vW);
       vec3 N = normalize(vN);
       if (dot(N, V) < 0.) N = -N;
       vec3 R = reflect(-V, N);
       float fres = pow(1. - max(dot(V, N), 0.), 5.);
       // Black liquid: almost no body of its own, everything reflected. Face
       // on it is near black; at a grazing angle it is a perfect mirror, so
       // the flat pool holds one line of warm light and the spires multiply
       // the bands between them.
       vec3 col = vec3(.0012, .0016, .0035) + envLight(R) * (.16 + .95 * fres);
       // The tallest tips catch the warm band directly and answer the kick
       // with a small glint, never the whole picture.
       float tip = pow(clamp(vH / 46., 0., 1.), 3.);
       col += vec3(1.0, .42, .16) * tip * (.05 + .30 * uKick) * uBloom;
       // Haze: distance melts into the colour of the horizon bands, so the
       // far dome is first seen small and soft, never popping in.
       float dist = length(cameraPosition - vW);
       float haze = 1. - exp(-dist / 240.);
       vec3 hazeCol = mix(vec3(.010, .016, .032), vec3(.055, .030, .020), exp(-abs(R.y - .04) * 7.));
       col = mix(col, hazeCol, haze * .82);
       gl_FragColor = vec4(col, 1.);
     }`)

  // Song state, all smoothed from the music values; nothing reads a clock.
  let elapsed = 0, dome = 0, field = 0, bloom = 0, kick = 0, gather = 0
  let travel = 0, warm = .55, cool = .5, bloomed = false
  const EMPTY = {}
  eye.position.set(0, 4.5, 78)
  eye.lookAt(0, 9, -55)

  return {
    scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const low = sat(m.low), build = sat(m.build), after = sat(m.after)
      const hush = sat(m.hush), level = sat(m.level)
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.4))
      // The dome answers the low notes: hushed it is a low swell, in the verse
      // it stands, and it never quite sinks while the song is playing.
      const domeGoal = smooth((low - .18) / .55) * (1 - .55 * hush)
      dome += (domeGoal - dome) * (1 - Math.exp(-dt * .55))
      // The field rises with the build and the breath; the spike front travels
      // outward with it and retreats only slowly when the song rests.
      const fieldGoal = Math.max(build * .85, gather, after * .9) * (1 - .7 * hush)
      field += (fieldGoal - field) * (1 - Math.exp(-dt * (fieldGoal > field ? .5 : .18)))
      // The cathedral latches on the release and holds while the song is full.
      // It lets go only when the music rests, over about six seconds, ring
      // after ring. A later release raises it again.
      if (sat(m.release) > .12 || after > .55) bloomed = true
      if (after < .25 && hush > .35) bloomed = false
      const bloomGoal = bloomed ? 1 : 0
      bloom += (bloomGoal - bloom) * (1 - Math.exp(-dt * (bloomed ? .42 : .30)))
      if (Math.abs(bloomGoal - bloom) < .002) bloom = bloomGoal
      kick += (sat(m.hitKick) - kick) * (1 - Math.exp(-dt * 9.))
      // We travel toward the dome through the verse and the build, arriving
      // inside the flower as it opens; the camera never hurries.
      const travelGoal = Math.max(build * .8, after, bloom)
      travel += (travelGoal - travel) * (1 - Math.exp(-dt * .34))
      // The two bands breathe with the song: warm grows on the release, cool
      // holds the quiet; in the breath both narrow to almost one line.
      const warmGoal = (.45 + .75 * after + .25 * level) * (1 - .45 * gather)
      const coolGoal = .42 + .30 * (1 - after) + .18 * sat(m.air)
      warm += (warmGoal - warm) * (1 - Math.exp(-dt * .8))
      cool += (coolGoal - cool) * (1 - Math.exp(-dt * .8))

      u.uT.value = elapsed
      u.uDome.value = dome
      u.uField.value = field
      u.uBloom.value = bloom
      u.uKick.value = kick
      u.uGather.value = gather
      u.uWarm.value = warm
      u.uCool.value = cool

      // Slow camera with weight: forward through the build, rising and
      // tilting up as the spires close overhead, settling as they let go.
      const sway = Math.sin(elapsed * .07) * 2.2
      eye.position.set(sway, 4.5 + 6.5 * bloom + 1.5 * travel, 78 - 90 * travel)
      eye.lookAt(sway * .4, 8 + 17 * bloom + 4 * dome, -55)
      sky.position.copy(eye.position)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
