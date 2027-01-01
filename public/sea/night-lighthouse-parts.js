// Parts of lighthouse: the carved face, the mist veils, the breath from her lips, and the
// sky, lamp, beam and buoy materials.
// See night-lighthouse.js for the picture. Writing only; nothing here runs itself.

// Dark blades: the shadow each simple form casts through lit mist, away from the lamp.
// uOcc holds xyz centre and w radius for six occluders. Shared by solids, mist and backdrop.
export const SHADOW_GLSL = /* glsl */`
  uniform vec4 uOcc[6];
  float bladeShadow(vec3 lampPos, vec3 fragPos) {
    vec3 fromLamp = fragPos - lampPos;
    float shadow = 1.0;
    for (int i = 0; i < 6; i++) {
      vec3 oc = uOcc[i].xyz - lampPos;
      float along = dot(fromLamp, oc) / max(dot(oc, oc), .001);
      if (along > 1.03) {
        vec3 closest = lampPos + fromLamp / max(along, .001);
        float miss = length(closest - uOcc[i].xyz);
        float soft = uOcc[i].w * (0.55 + 0.5 * along);
        shadow *= smoothstep(soft * .62, soft * 1.35, miss) * .88 + .12;
      }
    }
    return shadow;
  }`

export function buildFace(THREE, detail, paint, smooth, lerp) {
  // THE FACE. A smooth height field of old stone, about 118 metres high, centred in the upper
  // half from the first second: a darker shape against the misty sky, taken for a cliff until
  // the beam climbs it. Brow, closed lids, long nose, calm lips, chin; seen from three quarters.
  const segX = Math.round(96 * detail), segY = Math.round(128 * detail)
  const geo = new THREE.PlaneGeometry(76, 118, segX, segY)
  const p = geo.attributes.position
  const gauss = (x, y, cx, cy, sx, sy) => {
    const dx = (x - cx) / sx, dy = (y - cy) / sy
    return Math.exp(-(dx * dx + dy * dy))
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    const nx = x / 38, ny = y / 59
    let z = 9.0 * gauss(x, y, 0, 0, 31, 50)                              // the great oval
    z += 3.0 * gauss(x, y, 0, 38, 26, 16)                               // forehead
    z += 2.3 * gauss(x, y, -14, 20.8, 11, 4.0)                          // brow, left a touch higher
    z += 2.1 * gauss(x, y, 14, 19.4, 11, 4.0)                           // brow, right
    z -= 1.7 * gauss(x, y, -14, 15.2, 10, 3.6)                          // closed-eye hollow, left
    z -= 1.7 * gauss(x, y, 14, 14.0, 10, 3.6)                           // closed-eye hollow, right
    z += .85 * gauss(x, y, -14, 13.2, 9, 1.4) + .85 * gauss(x, y, 14, 12.0, 9, 1.4) // the lids
    z -= 1.8 * gauss(x, y, -29, 27, 9, 13) - 1.8 * gauss(x, y, 29, 27, 9, 13)        // temples fall away
    z += 5.2 * gauss(x, y, 0, 4, 3.6, 17)                               // the long nose
    z += 2.8 * gauss(x, y, 0, -12, 5.4, 4.2)                            // nose tip and base
    z -= 1.2 * gauss(x, y, 0, -16.5, 6.2, 2.0)                          // shadow under the nose
    z += 2.3 * gauss(x, y, -19, -5, 12, 11) + 2.0 * gauss(x, y, 19, -6, 12, 11)      // cheeks
    z += 1.4 * gauss(x, y, 0, -25, 10, 2.8)                             // upper lip
    z -= 1.05 * gauss(x, y, 0, -27.8 + x * .03, 9.5, 1.2)               // mouth line, at rest, not quite level
    z += 1.7 * gauss(x, y, 0, -30.5, 8.8, 3.0)                          // lower lip
    z += 3.0 * gauss(x, y, 0, -44, 15, 11)                              // chin
    z += 1.6 * gauss(x, y, -24, -34, 13, 14) + 1.6 * gauss(x, y, 24, -34, 13, 14)    // jaw
    z -= 11.0 * smooth(.66, 1.02, Math.abs(nx))                          // sides fall into rock
    z -= 7.0 * smooth(.78, 1.05, Math.abs(ny))                           // crown and throat fall away
    z += Math.sin(x * .55 + y * 1.05) * .22 + Math.sin(x * 1.45 - y * .5) * .13      // weathered, low and slow
    p.setZ(i, z)
  }
  geo.computeVertexNormals()
  paint(geo, (x, y, z, c) => {
    // old stone, blue-grey and dark enough to stand against the sky; rust weeping low at the sides
    const streak = .82 + .3 * Math.sin(x * 1.35 + Math.sin(y * .16) * 2.4)
    const rust = smooth(20, 36, Math.abs(x)) * smooth(-14, -46, y) * .55
    const shade = .9 + .25 * smooth(-4, 9, z)
    c[0] = lerp(.34, .40, rust) * streak * shade
    c[1] = lerp(.38, .17, rust) * streak * shade
    c[2] = lerp(.46, .10, rust) * streak * shade
  })
  return geo
}

export function mistMaterial(THREE, u, density, seedOff) {
  // Mist that is seen everywhere: blue-grey, lighter low down, warm where the beam crosses it,
  // with the dark blades of the silhouettes cut through the lit part. Slow drift, no sparkle.
  return new THREE.ShaderMaterial({uniforms: {...u, uDensity: {value: density}, uOff: {value: seedOff}},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec2 vUv;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec2 vUv;
      uniform float uT, uDensity, uOff, uBeamPower;
      uniform vec3 uLamp, uBeam;
      ${SHADOW_GLSL}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main(){
        vec2 q = vW.xy * .013 + vec2(uOff + uT * .005, uOff * 1.7 - uT * .0016);
        float n = noise(q) * .55 + noise(q * 2.3 + 4.7) * .30 + noise(q * 5.1 + 9.2) * .15;
        float edge = smoothstep(0.0, .20, vUv.x) * (1.0 - smoothstep(.80, 1.0, vUv.x))
                   * smoothstep(0.0, .16, vUv.y) * (1.0 - smoothstep(.78, 1.0, vUv.y));
        float lowBand = 1.0 - smoothstep(-6.0, 46.0, vW.y); // mist lies thicker near the ground
        vec3 d = vW - uLamp;
        float lampD = length(d);
        float cosA = dot(d / max(lampD, .001), normalize(uBeam));
        float cone = smoothstep(.986, .9975, cosA);
        float fall = 9000.0 / (9000.0 + lampD * lampD * .9);
        float lit = cone * fall * uBeamPower * bladeShadow(uLamp, vW);
        vec3 base = mix(vec3(.030, .042, .064), vec3(.055, .072, .100), lowBand);
        vec3 col = base + vec3(1.0, .80, .54) * lit * .30;
        float a = uDensity * edge * (.42 + .8 * n) * (.55 + .75 * lowBand) * (1.0 + lit * 1.5);
        gl_FragColor = vec4(col, clamp(a, 0.0, .78));
      }`})
}

export function breathMaterial(THREE, u) {
  // After the climb she breathes out, very slowly: mist flows down from her lips and thins.
  // uBreath is the envelope, driven from the song in the main file.
  return new THREE.ShaderMaterial({uniforms: {...u},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uT, uBreath, uBeamPower;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main(){
        vec2 p = vUv - vec2(.5, .92);                       // born at the lips, near the top
        float fall = exp(-p.x * p.x * 9.0) * smoothstep(-1.0, -.12, p.y) * (1.0 - smoothstep(-.05, .10, p.y));
        float n = noise(vec2(vUv.x * 5.0, vUv.y * 4.0 + uT * .045)) * .6
                + noise(vec2(vUv.x * 11.0 + 3.1, vUv.y * 9.0 + uT * .07)) * .4;
        float a = uBreath * fall * (.25 + .75 * n) * .5;
        vec3 col = vec3(.075, .095, .125) + vec3(1.0, .80, .54) * uBeamPower * .035;
        gl_FragColor = vec4(col, clamp(a, 0.0, .62));
      }`})
}

export function backdropMaterial(THREE, u) {
  // The sky: soft gradients of mist, a slightly lighter horizon, darker above. The beam's far
  // glow and its dark blades show here too, so the sweep reads even where it points away.
  return new THREE.ShaderMaterial({uniforms: u, depthWrite: false,
    vertexShader: "varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }",
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform vec3 uLamp, uBeam; uniform float uBeamPower;
      ${SHADOW_GLSL}
      void main(){
        float h = vW.y;
        vec3 col = mix(vec3(.052, .070, .102), vec3(.030, .045, .072), smoothstep(2.0, 90.0, h));
        col = mix(col, vec3(.010, .018, .036), smoothstep(90.0, 240.0, h));
        col += vec3(.020, .026, .034) * exp(-abs(h - 4.0) * .045); // the lighter horizon band
        col = mix(col, vec3(.020, .030, .048), 1.0 - smoothstep(-60.0, 0.0, h)); // dark land below
        vec3 d = vW - uLamp;
        float cosA = dot(normalize(d), normalize(uBeam));
        float glow = pow(clamp(cosA, 0.0, 1.0), 55.0) * bladeShadow(uLamp, vW);
        col += vec3(1.0, .80, .54) * glow * .16 * uBeamPower; // where the beam is pointing, far away
        col *= 1.0 - .25 * smoothstep(120.0, 340.0, abs(vW.x)); // corners fall away
        gl_FragColor = vec4(col, 1.0);
      }`})
}

export function lampMaterial(THREE, u) {
  // The lamp: a warm source with a soft halo. When the beam points toward us the halo grows
  // wide and slow — never a flash, because uHalo is smoothed and the sweep takes seconds.
  return new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uBeamPower, uKick, uHalo;
      void main(){
        float r = length(vUv - .5) * 2.0;
        float core = 1.0 - smoothstep(.04, .34, r);
        float halo = pow(clamp(1.0 - r, 0.0, 1.0), 2.6);
        float wide = pow(clamp(1.0 - r, 0.0, 1.0), 1.4) * uHalo;
        vec3 col = vec3(1.0, .82, .56) * (core * 4.2 + halo * .5 + wide * .85) * uBeamPower * (1.0 + uKick * .15);
        gl_FragColor = vec4(col, 1.0);
      }`})
}

export function coneMaterial(THREE, u, strength) {
  // The beam: a cone 340 metres long, additive and soft. Bright at the lamp, falling off slowly,
  // slow smoke drifting along it, faded where it passes close to the camera so it never becomes
  // grey polygons across the picture.
  return new THREE.ShaderMaterial({uniforms: {...u, uStrength: {value: strength}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vLocal;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vLocal = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vLocal;
      uniform float uT, uBeamPower, uStrength;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main(){
        vec3 toCam = cameraPosition - vW;
        float camD = length(toCam);
        float through = pow(abs(dot(normalize(vN), toCam / max(camD, .001))), 1.25);
        float along = clamp(vLocal.z / 340.0, 0.0, 1.0);
        float fade = 1.0 / (1.0 + along * 1.9);                    // slow fall over hundreds of metres
        fade *= 1.0 - smoothstep(.72, 1.0, along);                 // and gone before the end
        float ang = atan(vLocal.y, vLocal.x);
        vec2 around = vec2(cos(ang), sin(ang)); // continuous round the cone, no seam
        float smoke = .68 + .55 * noise(around * 1.7 + vec2(0.0, along * 9.0 - uT * .055));
        smoke *= .85 + .3 * noise(around * 3.4 + vec2(7.3, along * 22.0 - uT * .09));
        float nearFade = smoothstep(3.0, 26.0, camD);              // never fills the lens
        float a = through * fade * smoke * nearFade * uStrength * uBeamPower;
        gl_FragColor = vec4(vec3(1.0, .81, .55) * a, 1.0);
      }`})
}

export function buoyMaterial(THREE, u) {
  // A small rust-red buoy lamp: the one small thing the kick is allowed to move.
  return new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uKick;
      void main(){
        float r = length(vUv - .5) * 2.0;
        float a = pow(clamp(1.0 - r, 0.0, 1.0), 2.4) * (.30 + uKick * 1.4);
        gl_FragColor = vec4(vec3(.85, .16, .07) * a * 1.7, 1.0);
      }`})
}
