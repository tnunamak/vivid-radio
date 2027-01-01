// The kit for night-procession: curved parts, one cloth-and-wood material,
// sky and wet ground. Everything procedural, linear light, no textures.
const VERT = `
#ifdef INST
attribute vec3 aTint; attribute vec3 aLamp; attribute float aSeed;
#endif
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vTint; varying vec3 vLamp; varying float vSeed;
void main(){
  vUv = uv;
  #ifdef INST
    vTint = aTint; vLamp = aLamp; vSeed = aSeed;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  #else
    vTint = vec3(1.0); vLamp = vec3(0.0, -100.0, 0.0); vSeed = 0.0;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
  #endif
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
const FRAG = `
uniform vec3 uAlbedo; uniform float uT, uRise, uGlow, uRough;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vTint; varying vec3 vLamp; varying float vSeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  vec3 albedo = uAlbedo * vTint;
  #ifdef FOLDS
    float fold = sin(vUv.x * 56.55 + vSeed * 17.0) * 0.5 + sin(vUv.x * 25.13 - vSeed * 9.0) * 0.5;
    albedo *= 0.82 + 0.18 * fold;
    N = normalize(N + vec3(fold * 0.12, 0.0, fold * 0.05));
  #endif
  #ifdef WOOD
    float grain = sin(vUv.y * 90.0 + sin(vUv.x * 12.57) * 2.0 + vSeed * 31.0);
    albedo *= 0.88 + 0.12 * grain;
  #endif
  // One cold moon, high and to the left; wrap so curved forms never go dead.
  vec3 moonDir = normalize(vec3(-0.45, 0.75, -0.35));
  float moon = pow(clamp(dot(N, moonDir) * 0.5 + 0.5, 0.0, 1.0), 1.6);
  vec3 col = albedo * (vec3(0.10, 0.14, 0.24) * moon + vec3(0.012, 0.018, 0.035));
  // The figure's own lamp: warm light that falls off with distance.
  vec3 toLamp = vLamp - vW;
  float dl = length(toLamp);
  float att = uGlow / (1.0 + dl * dl * 0.055);
  col += albedo * vec3(1.0, 0.52, 0.20) * att * clamp(dot(N, toLamp / max(dl, 0.001)) * 0.6 + 0.4, 0.0, 1.0) * 2.4;
  // Cold rim from the sky, so silhouettes read against the dark.
  float rim = pow(1.0 - abs(dot(N, V)), 3.0);
  col += vec3(0.10, 0.16, 0.30) * rim * (0.35 + 0.65 * moon) * uRough;
  #ifdef STARS
    // The giant is made of night: deep indigo with fixed stars in it.
    vec2 sp = vec2(atan(vW.x, -vW.z) * 40.0, vW.y * 0.55);
    vec2 cell = floor(sp); vec2 f = fract(sp);
    vec2 starAt = vec2(hash(cell), hash(cell + 19.7));
    float star = 1.0 - smoothstep(0.0, 0.10, length(f - starAt));
    col = col * 0.55 + vec3(0.55, 0.65, 0.85) * star * step(0.82, hash(cell + 7.3)) * (0.25 + 0.75 * uRise);
    col += vec3(0.05, 0.07, 0.14) * rim * uRise;
  #endif
  #ifdef WINDOWS
    // Lit windows: a small grid, some dark, warm as the lamp.
    vec2 g = vec2(vUv.x * 10.0, vUv.y * 3.0);
    vec2 cell = floor(g); vec2 f = fract(g);
    float win = step(0.25, f.x) * step(f.x, 0.72) * step(0.30, f.y) * step(f.y, 0.78);
    float lit = step(0.35, hash(cell + vSeed * 13.0));
    col += vec3(1.0, 0.50, 0.16) * win * lit * uGlow * 1.6 * step(0.15, vUv.y) * step(vUv.y, 0.85);
  #endif
  // Haze: far things melt into the horizon colour, never into black.
  float haze = 1.0 - exp(-dist * 0.0038);
  vec3 hazeCol = mix(vec3(0.020, 0.032, 0.062), vec3(0.045, 0.055, 0.095), uRise);
  col = mix(col, hazeCol, clamp(haze, 0.0, 0.92));
  gl_FragColor = vec4(col, 1.0);
}`
export function clothMaterial(THREE, u, albedo, opts = {}) {
  const defines = {}
  if (opts.inst) defines.INST = 1
  if (opts.folds) defines.FOLDS = 1
  if (opts.wood) defines.WOOD = 1
  if (opts.stars) defines.STARS = 1
  if (opts.windows) defines.WINDOWS = 1
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uAlbedo: { value: new THREE.Color(...albedo) }, uRough: { value: opts.rim ?? 0.5 } },
    defines, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
  })
}
const LAMP_VERT = `
attribute vec3 aTint; attribute vec3 aLamp; attribute float aSeed;
varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDist;
void main(){
  vUv = uv; vTint = aTint; vSeed = aSeed;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vDist = length(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export function lampMaterial(THREE, u, halo) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u }, toneMapped: false, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: halo ? `
      attribute vec3 aTint; attribute vec3 aLamp; attribute float aSeed;
      varying vec2 vP; varying vec3 vTint; varying float vSeed; varying float vDist;
      void main(){
        vP = position.xy; vTint = aTint; vSeed = aSeed;
        vec4 centre = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vDist = length(cameraPosition - centre.xyz);
        vec4 mv = viewMatrix * centre;
        mv.xy += position.xy * (1.0 + vDist * 0.012);
        gl_Position = projectionMatrix * mv;
      }` : LAMP_VERT,
    fragmentShader: halo ? `
      uniform float uGlow, uT, uRise;
      varying vec2 vP; varying vec3 vTint; varying float vSeed; varying float vDist;
      void main(){
        float r = length(vP);
        float flicker = 0.92 + 0.08 * sin(uT * 7.0 + vSeed * 40.0) * sin(uT * 3.1 + vSeed * 13.0);
        float a = exp(-r * r * 3.2) * 0.55 + exp(-r * r * 14.0) * 0.8;
        // Far lamps stay points of light in the haze; near ones do not blow out.
        float nearFade = clamp(vDist / 26.0, 0.35, 1.0);
        gl_FragColor = vec4(vTint * a * uGlow * flicker * nearFade * 1.7, 1.0);
      }` : `
      uniform float uGlow, uT;
      varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDist;
      void main(){
        float flicker = 0.94 + 0.06 * sin(uT * 9.0 + vSeed * 47.0);
        gl_FragColor = vec4(vTint * (2.6 + 1.4 * uGlow) * flicker, 1.0);
      }`,
  })
}
export function skyMaterial(THREE, u) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u }, toneMapped: false, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uT, uRise, uSeed;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        // Indigo above, teal at the horizon, a last rose breath where the line goes.
        vec3 col = mix(vec3(0.030, 0.052, 0.088), vec3(0.004, 0.008, 0.028), pow(max(h, 0.0), 0.55));
        float az = atan(d.x, -d.z);
        float rose = exp(-pow(az * 2.6, 2.0)) * exp(-max(h, 0.0) * 9.0);
        col += vec3(0.16, 0.045, 0.030) * rose * (0.5 + 0.7 * uRise);
        col += vec3(0.020, 0.034, 0.058) * exp(-max(h, 0.0) * 6.0);
        // Sparse fixed stars, stronger once we have risen.
        vec2 g = vec2(az, asin(clamp(d.y, -1.0, 1.0))) * 90.0;
        vec2 cell = floor(g); vec2 f = fract(g);
        vec2 at = vec2(hash(cell), hash(cell + 11.17));
        float star = 1.0 - smoothstep(0.0, 0.07, length(f - mix(vec2(0.2), vec2(0.8), at)));
        col += vec3(0.30, 0.38, 0.52) * star * step(0.965, hash(cell + 3.7)) * smoothstep(0.08, 0.35, d.y) * (0.35 + 0.65 * uRise);
        // Slow high cloud, barely there, catching the rose.
        float cloud = sin(az * 3.0 + uT * 0.008 + sin(d.y * 14.0) * 1.6) * 0.5 + 0.5;
        col += vec3(0.012, 0.016, 0.030) * cloud * exp(-abs(d.y - 0.34) * 5.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
}
export function groundMaterial(THREE, u) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u }, toneMapped: false,
    vertexShader: `
      varying vec3 vW;
      float hill(vec2 p){
        return sin(p.x * 0.016 + 1.3) * 2.6 + sin(p.y * 0.011) * 3.4 + sin((p.x + p.y) * 0.006) * 4.5;
      }
      void main(){
        vec3 pos = position;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        // The path is worn flat; hills rise away from it.
        float pathX = 14.0 * sin(wp.z * 0.011 + 1.7) + 7.0 * sin(wp.z * 0.0043);
        float away = smoothstep(6.0, 60.0, abs(wp.x - pathX));
        wp.y += hill(wp.xz) * away - 0.4;
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uT, uRise, uGlow, uWalk;
      varying vec3 vW;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float dist = length(cameraPosition - vW);
        float pathX = 14.0 * sin(vW.z * 0.011 + 1.7) + 7.0 * sin(vW.z * 0.0043);
        float dPath = vW.x - pathX;
        // Wet dark earth: deep teal-black, paler where the path is worn.
        vec3 col = vec3(0.006, 0.012, 0.020);
        col += vec3(0.010, 0.014, 0.018) * exp(-dPath * dPath * 0.012);
        float grain = hash(floor(vW.xz * 2.0));
        col *= 0.85 + 0.3 * grain;
        // The thread of lights, reflected: long amber streaks under the line,
        // travelling with the walkers, smeared toward the viewer.
        float along = pow(0.5 + 0.5 * cos(6.28318 * (-vW.z + uWalk) / 7.0), 3.0);
        float streak = exp(-dPath * dPath * 0.10) * (0.25 + 0.75 * along);
        float wet = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
        col += vec3(1.0, 0.48, 0.17) * streak * wet * uGlow * 0.16 * exp(-dist * 0.004);
        // A cold sheen from the sky on the wet ground, strongest far off.
        col += vec3(0.020, 0.034, 0.058) * wet * 0.55;
        float haze = 1.0 - exp(-dist * 0.0038);
        col = mix(col, mix(vec3(0.020, 0.032, 0.062), vec3(0.045, 0.055, 0.095), uRise), clamp(haze, 0.0, 0.92));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
}
// Merge transformed geometries into one (position/normal/uv), no index.
export function merge(THREE, parts) {
  let total = 0
  const cooked = parts.map(({ geo, m }) => {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(m)
    total += g.attributes.position.count
    return g
  })
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2)
  let o = 0
  for (const g of cooked) {
    pos.set(g.attributes.position.array, o * 3)
    nor.set(g.attributes.normal.array, o * 3)
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2)
    o += g.attributes.position.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return out
}
export const M4 = (THREE, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz))
export const lathe = (THREE, pts, seg = 28) =>
  new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg)
