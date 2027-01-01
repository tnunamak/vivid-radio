// Orrery kit: analytic brass environment, swept ring geometry, planet shading.
// Analytic environment for metal: dark blue above, warm lamp-glow below.
export const ENV = `
vec3 envLight(vec3 dir, vec3 lampDir, float lampPower){
  float up = clamp(dir.y, -1., 1.);
  vec3 skyTone = mix(vec3(.030,.020,.012), vec3(.010,.022,.055), smoothstep(-.55,.75,up));
  float towardLamp = pow(max(dot(dir, lampDir), 0.), 6.);
  return skyTone + vec3(1.0,.55,.20) * towardLamp * lampPower;
}`
export const BRASS_FRAG = `
varying vec3 vP; varying vec3 vN; varying vec3 vL;
uniform vec3 uLampPos; uniform float uReveal, uRest, uTeeth, uShadowAng, uShadowAmt, uGlint;
${ENV}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  if(dot(N, V) < 0.) N = -N;
  vec3 toLamp = uLampPos - vP;
  float lampDist = length(toLamp);
  vec3 L = toLamp / max(lampDist, .001);
  float lampPower = (.25 + 2.6 * uReveal) * 9000. / (9000. + lampDist * lampDist);
  float diffuse = max(dot(N, L), 0.);
  vec3 R = reflect(-V, N);
  vec3 reflected = envLight(R, L, lampPower * 1.4);
  float fres = pow(1. - max(dot(N, V), 0.), 3.);
  float spec = pow(max(dot(R, L), 0.), 60.) * lampPower;
  // Teeth and engraving are read from the swept body's own angle and radius.
  float ang = atan(vL.y, vL.x);
  float rad = length(vL.xy);
  float tooth = .5 + .5 * sin(ang * uTeeth);
  float outerFace = smoothstep(.55, .9, abs(normalize(vL + vec3(0.,0.,.0001)).z));
  float engraved = .82 + .18 * sin(rad * 9. + sin(ang * 3.) * .7);
  float toothShade = mix(1., .55 + .45 * tooth, (1. - outerFace) * .8);
  vec3 brass = vec3(.42,.26,.10);
  vec3 col = brass * (reflected * 2.2 + vec3(1.0,.58,.24) * diffuse * lampPower * .55);
  col *= engraved * toothShade;
  col += brass * reflected * fres * 3.2;              // polished edges catch the lamp
  col += vec3(1.0,.66,.30) * spec * (1.2 + uGlint);
  // The banded planet's shadow lies along its own ring, away from the lamp.
  float dAng = atan(sin(ang - uShadowAng), cos(ang - uShadowAng));
  float shadowBand = exp(-pow((dAng - .16) * 7., 2.)) * uShadowAmt;
  col *= 1. - .72 * shadowBand;
  float seen = .06 + .94 * uReveal;                    // present from the first second, faint
  col *= seen * (1. - .82 * uRest);
  col += vec3(.004,.007,.018) * (1. - uReveal);        // cold silhouette before the reveal
  gl_FragColor = vec4(col, 1.);
}`
export const VERT = `
varying vec3 vP; varying vec3 vN; varying vec3 vL;
void main(){
  vL = position;
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
// A ring as a real swept body: rectangular cross-section, four true faces.
export function ringGeometry(THREE, radius, width, thick, segments) {
  const pos = [], nor = [], idx = []
  const hw = width / 2, ht = thick / 2
  // corners: outer-top, inner-top, inner-bottom, outer-bottom (radial, z)
  const corner = [[hw, ht], [-hw, ht], [-hw, -ht], [hw, -ht]]
  const faceN = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]] // top, inner, bottom, outer (radial part rotated below)
  for (let f = 0; f < 4; f++) {
    const c0 = corner[f], c1 = corner[(f + 1) % 4], base = pos.length / 3
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
      for (const c of [c0, c1]) pos.push((radius + c[0]) * ca, (radius + c[0]) * sa, c[1])
      const fn = faceN[f]
      const nx = fn[0] * ca, ny = fn[0] * sa, nz = fn[2]
      nor.push(nx, ny, nz, nx, ny, nz)
    }
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3))
  g.setIndex(idx)
  return g
}
export const PLANET_FRAG = `
  varying vec3 vP; varying vec3 vN; varying vec3 vL;
  uniform vec3 uLampPos; uniform float uReveal, uRest, uKind, uSeed, uGlint;
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)) + uSeed) * 24634.6); }
  void main(){
    vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
    vec3 L = normalize(uLampPos - vP);              // lit from below, by the dome
    float lit = max(dot(N, L), 0.);
    float wrap = clamp((dot(N, L) + .35) / 1.35, 0., 1.);
    vec3 local = normalize(vL);
    float lat = local.y;
    vec3 albedo;
    if(uKind < .5){                                   // banded, cream and rust
      float bands = sin(lat * 13. + 1.6 * sin(atan(local.z, local.x) * 3. + lat * 5.));
      float fine = sin(lat * 34. + 2.2 * sin(atan(local.z, local.x) * 5.));
      albedo = mix(vec3(.62,.44,.26), vec3(.85,.72,.50), smoothstep(-.8,.8,bands));
      albedo = mix(albedo, vec3(.48,.24,.13), smoothstep(.25,.95,fine) * .45);
      float spot = exp(-pow((lat + .32) * 4.5, 2.) - pow(atan(local.z, local.x) * 1.4, 2.));
      albedo = mix(albedo, vec3(.55,.22,.10), spot * .7);
    } else if(uKind < 1.5){                           // blue, with cloud
      float swirl = sin(atan(local.z, local.x) * 4. + lat * 9. + 2. * sin(lat * 17.));
      float cloud = smoothstep(.1,.85,swirl) * .6 + smoothstep(.55,.95,sin(lat * 21. + swirl)) * .3;
      albedo = mix(vec3(.05,.16,.42), vec3(.16,.34,.62), smoothstep(-1.,1.,lat));
      albedo = mix(albedo, vec3(.80,.85,.90), clamp(cloud,0.,1.) * .75);
    } else if(uKind < 2.5){                           // small moon, grey and pocked
      float grain = hash2(floor(local.xy * 14.) + floor(local.z * 14.));
      albedo = vec3(.34,.33,.31) * (.75 + .5 * grain);
    } else {                                          // ringed planet: pale gold, quiet bands
      float bands = sin(lat * 9. + 1.2 * sin(atan(local.z, local.x) * 2.));
      albedo = mix(vec3(.55,.42,.24), vec3(.78,.64,.40), smoothstep(-.8,.8,bands));
    }
    float power = .10 + 1.9 * uReveal;
    vec3 col = albedo * (vec3(.012,.018,.04) + vec3(1.0,.62,.30) * wrap * power * .85);
    col += albedo * vec3(.25,.38,.70) * max(N.y, 0.) * .05;             // cold sky from above
    col += vec3(1.0,.7,.4) * pow(1. - max(dot(N, V), 0.), 4.) * lit * (.1 + uGlint) * uReveal;
    col *= 1. - .55 * uRest;
    gl_FragColor = vec4(col, 1.);
  }`
