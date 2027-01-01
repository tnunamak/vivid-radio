// Parts of lighthouse: the carved face and the mist veils. See night-lighthouse.js for the picture.

export function buildFace(THREE, detail, paint, smooth, lerp) {
  // THE FACE. A heightfield of carved stone, a hundred metres high, right of frame, turned a little toward us.
  // Brow, closed eyes as carved arcs, a long nose, calm lips, chin. It is there, dark, from the first second.
  const faceW = Math.round(110 * detail), faceH = Math.round(140 * detail)
  const faceGeo = new THREE.PlaneGeometry(66, 92, faceW, faceH)
  { const p = faceGeo.attributes.position
    const gauss = (x, y, cx, cy, sx, sy) => { const dx = (x - cx) / sx, dy = (y - cy) / sy; return Math.exp(-(dx * dx + dy * dy)) }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i)
      const nx = x / 33, ny = y / 46
      let z = 7.5 * gauss(x, y, 0, 2, 27, 40)                       // the great oval of the face
      z += 2.6 * gauss(x, y, 0, 30, 24, 13)                          // forehead
      z += 1.7 * gauss(x, y, -11, 15.5, 9.5, 3.4) + 1.7 * gauss(x, y, 11, 15.5, 9.5, 3.4) // brow ridges
      z -= 1.15 * gauss(x, y, -11, 11.5, 8.6, 3.0) + 1.15 * gauss(x, y, 11, 11.5, 8.6, 3.0) // closed-eye hollows
      z += .55 * gauss(x, y, -11, 10.2, 7.6, 1.15) + .55 * gauss(x, y, 11, 10.2, 7.6, 1.15) // the lids themselves
      z += 4.4 * gauss(x, y, 0, 2, 3.1, 13)                          // the long nose
      z += 2.2 * gauss(x, y, 0, -9.5, 4.6, 3.4)                      // nose tip and base
      z += 1.9 * gauss(x, y, -15, -4, 10, 9) + 1.9 * gauss(x, y, 15, -4, 10, 9) // cheeks
      z += 1.15 * gauss(x, y, 0, -19.5, 8.5, 2.2)                    // upper lip
      z -= .8 * gauss(x, y, 0, -21.6, 8.0, 1.0)                      // the mouth line, at rest
      z += 1.35 * gauss(x, y, 0, -24.2, 7.4, 2.4)                    // lower lip
      z += 2.4 * gauss(x, y, 0, -34, 13, 9)                          // chin and jaw
      z -= 6.0 * smooth(.72, 1.05, Math.abs(nx)) * smooth(.55, 1.0, Math.abs(ny)) // falls away at the edges into rock
      z += Math.sin(x * .9 + y * 1.7) * .16 + Math.sin(x * 2.3 - y * .8) * .10 // weathered stone, low and slow
      p.setZ(i, z)
    }
    faceGeo.computeVertexNormals() }
  paint(faceGeo, (x, y, z, c) => {
    const streak = .8 + .35 * Math.sin(x * 1.9 + Math.sin(y * .22) * 2.0)
    const rust = smooth(18, 34, Math.abs(x)) * smooth(-6, -30, y) * .5 // rust weeping low at the sides
    c[0] = lerp(.46, .50, rust) * streak; c[1] = lerp(.50, .20, rust) * streak; c[2] = lerp(.60, .12, rust) * streak
  })
  return faceGeo
}

export function mistMaterial(THREE, u, density, seedOff) {
  // thick mist: three great veils. Dark where the beam is not, warm where it crosses. Slow drift, no sparkle.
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
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main(){
        vec2 q = vW.xy * .016 + vec2(uOff + uT * .006, uOff * 1.7 - uT * .002);
        float n = noise(q) * .55 + noise(q * 2.3 + 4.7) * .30 + noise(q * 5.1 + 9.2) * .15;
        float edge = smoothstep(0.0, .22, vUv.x) * (1.0 - smoothstep(.78, 1.0, vUv.x))
                   * smoothstep(0.0, .30, vUv.y) * (1.0 - smoothstep(.72, 1.0, vUv.y));
        vec3 d = vW - uLamp;
        float cosA = dot(normalize(d), normalize(uBeam));
        float cone = smoothstep(.989, .997, cosA);
        float lit = cone * 2200.0 / (2200.0 + dot(d, d) * .5) * uBeamPower;
        vec3 col = mix(vec3(.005, .009, .022), vec3(1.0, .83, .59) * .34, clamp(lit, 0.0, 1.0));
        float a = uDensity * edge * (.45 + .75 * n) * (0.75 + lit * 1.6);
        gl_FragColor = vec4(col, clamp(a, 0.0, .82));
      }`})
}
