// The orchard sky: an orbital dawn held almost still behind the luminous
// forest. Nearly black indigo opens into turquoise depth; curving veils of
// gold and mauve vapor brush past a huge dark pearl moon, and a soft amber
// sun peers over its edge. Everything is a function of direction alone, so
// the dome is continuous in every direction with no seam, pole or horizon
// cut. The shared clock (time, bass, musical release, air) only breathes:
// bass swells the dawn, release loosens the vapor, air lifts the stars.
window.orchardSky = function(T, mat, clock, seed) {
  const s = Number.isFinite(seed) ? seed : 17;
  // A stable fractional offset so each seed repaints the vapor and stars
  // without ever moving the moon or the dawn.
  const seedOffset = ((Math.imul(s | 0, 2654435761) >>> 0) % 997) / 61.7;
  mat.uniforms.clock = clock;
  mat.uniforms.uSeed = { value: seedOffset };
  mat.fragmentShader = /* glsl */`
    varying vec3 vDir;
    uniform vec4 clock;
    uniform float uSeed;

    float hash(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float noise(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
            mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
            mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
        f.z);
    }
    // Four octaves at most, everywhere: lushness comes from layering fields,
    // not from piling detail into one.
    float fbm(vec3 p) {
      float v = 0.0, a = 0.55;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec3(17.3, 9.1, 13.7);
        a *= 0.5;
      }
      return v;
    }
    // Fine stars from a 3D cell field on the direction sphere. The point is
    // sized against the pixel footprint, so stars stay antialiased points
    // instead of aliasing into glitter as the camera moves.
    float stars(vec3 d, float scale, float keep, float twinkle) {
      vec3 p = d * scale + uSeed * 7.31;
      vec3 cell = floor(p);
      float h = hash(cell);
      if (h < keep) return 0.0;
      vec3 at = vec3(hash(cell + 19.19), hash(cell + 47.47), hash(cell + 83.83));
      float r = length(fract(p) - (0.2 + 0.6 * at));
      float aa = max(length(fwidth(p)), 0.001);
      float point = exp(-r * r / (0.012 + aa * aa * 2.2));
      float halo = exp(-r * r * 9.0) * 0.10;
      float pulse = 0.78 + 0.22 * sin(twinkle + h * 411.0);
      return (point + halo) * pulse * smoothstep(keep, 1.0, h);
    }

    void main() {
      vec3 d = normalize(vDir);
      float t = clock.x;
      float bass = clamp(clock.y, 0.0, 1.5);
      float release = clamp(clock.z, 0.0, 1.5);
      float air = clamp(clock.w, 0.0, 1.5);

      // The moon and its peeking sun, fixed in the dawn quarter.
      vec3 moonDir = normalize(vec3(-0.2, 0.12, -1.0));
      vec3 moonU = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
      vec3 moonV = cross(moonDir, moonU);
      vec2 local = vec2(dot(d, moonU), dot(d, moonV));
      float moonR = length(local);
      vec2 towardSun = normalize(vec2(0.52, 0.86));
      float sunSide = dot(local / max(moonR, 0.001), towardSun) * 0.5 + 0.5;
      vec2 sunAt = towardSun * 0.252;
      float sunR = length(local - sunAt);
      float dawnward = pow(max(dot(d, normalize(vec3(-0.2, 0.0, -1.0))), 0.0), 2.0);

      // Depth: black indigo overhead and below, luminous turquoise pooled
      // toward the low dawn, all of it slowly stirred so no direction is flat.
      float depth = fbm(d * 2.1 + vec3(uSeed, t * 0.004, -t * 0.003));
      float lift = 1.0 - smoothstep(-0.25, 0.85, d.y);
      vec3 col = mix(vec3(0.002, 0.003, 0.016), vec3(0.010, 0.035, 0.110),
                     lift * (0.45 + 0.55 * depth));
      col += vec3(0.0, 0.16, 0.20) * pow(lift, 2.4) * (0.35 + 0.65 * depth)
             * (0.55 + 0.45 * dawnward) * (0.85 + 0.25 * air);
      col += vec3(0.05, 0.02, 0.14) * pow(max(d.y, 0.0), 1.6) * depth;

      // Curving vapor: bands bent by a slow warp field, brushed along their
      // length by stretching the noise across the band. Gold low near the
      // dawn, mauve above it, a last turquoise veil overhead.
      vec3 axisA = normalize(vec3(0.30, 1.0, 0.20));
      vec3 axisB = normalize(vec3(1.0, -0.18, 0.42));
      vec3 axisC = cross(axisA, axisB);
      float warp = fbm(d * 1.7 + vec3(-t * 0.006, uSeed * 0.37, t * 0.004));
      float curve = dot(d, axisA) + 0.34 * sin(dot(d, axisB) * 2.6 + warp * 5.2)
                    + 0.30 * (warp - 0.5);
      float along = dot(d, axisB);
      vec3 brush = vec3(along * 1.35 - t * 0.010, curve * 6.5, dot(d, axisC) * 1.35)
                   + vec3(uSeed * 1.71, 0.0, uSeed * 0.93);
      float vapor = fbm(brush);
      float wisps = fbm(brush * 2.7 + vec3(vapor * 1.9, -t * 0.007, vapor * 1.2));
      float body = smoothstep(0.34, 0.86, vapor * 0.72 + wisps * 0.48);
      float breathe = 0.82 + 0.30 * release + 0.10 * bass;
      float goldBand = exp(-abs(curve + 0.10) * 3.1) * (0.30 + 0.70 * dawnward);
      float mauveBand = exp(-abs(curve - 0.34) * 3.8);
      float highBand = exp(-abs(curve - 0.78) * 4.6);
      col += vec3(1.0, 0.58, 0.20) * goldBand * body * 0.34 * breathe;
      col += vec3(0.62, 0.30, 0.58) * mauveBand * body * 0.30 * breathe;
      col += vec3(0.10, 0.55, 0.58) * highBand * body * 0.20 * (0.8 + 0.3 * air);
      // A brighter brushed core where the gold band folds over itself.
      float core = exp(-abs(curve + 0.10 + 0.16 * (wisps - 0.5)) * 11.0);
      col += vec3(1.0, 0.72, 0.34) * core * body * dawnward * 0.30 * breathe;
      // Vapor thins overhead so the zenith stays nearly black.
      col *= 1.0 - 0.35 * smoothstep(0.55, 1.0, d.y) * (1.0 - body);

      // Stars, dimmed where vapor or dawn light would wash them out.
      float starField = stars(d, 46.0, 0.86, t * 0.7)
                      + stars(d, 83.0, 0.90, t * 1.1) * 0.75
                      + stars(d, 137.0, 0.94, t * 1.5) * 0.5;
      float starTint = hash(floor(d * 83.0 + uSeed));
      vec3 starCol = mix(vec3(0.62, 0.80, 1.0), vec3(1.0, 0.82, 0.58), starTint);
      col += starCol * starField * (0.42 + 0.38 * air)
             * (1.0 - 0.72 * body * max(goldBand, mauveBand))
             * (1.0 - 0.55 * dawnward * lift);

      // Orthographic disc coordinates also exist on the antipodal sky.
      // Keep that hemisphere in shadow, without a second sun or moon.
      vec3 unlitSky=col;
      // The amber sun, mostly hidden: a soft disc and halo peeking past the
      // moon's edge, drawn before the moon so the moon occludes it cleanly.
      float sunAA = max(fwidth(sunR), 0.0015);
      float sunDisc = 1.0 - smoothstep(0.058 - sunAA, 0.058 + sunAA * 2.0, sunR);
      float sunGlow = exp(-sunR * 7.5) * 0.55 + exp(-sunR * 2.6) * 0.16;
      float sunBreath = 0.92 + 0.16 * bass + 0.10 * release;
      col += (vec3(1.0, 0.62, 0.24) * sunGlow
              + vec3(1.35, 0.82, 0.38) * sunDisc) * sunBreath;

      // Radial crepuscular light is confined to the bright limb. Sample
      // angular noise on a unit circle to keep the seam out of the sky.
      vec2 ray=(local-sunAt)/max(.002,sunR);
      float shafts=noise(vec3(ray*13.,uSeed+.047*t));
      shafts*=noise(vec3(ray*41.,uSeed-.028*t));
      col+=vec3(1.,.59,.27)*shafts*exp(-sunR*4.8)*(.45+.52*release)
           *smoothstep(.058,.14,sunR)*(1.-smoothstep(.01,.045,fwidth(sunR)));
      // The dark pearl moon: near-black plum, faintly mottled, its sunward
      // limb lit as a crescent and ringed by a thin pearl rim that bloom
      // can catch. The far limb keeps only a whisper of turquoise earthshine.
      float moonAA = max(fwidth(moonR), 0.0015);
      float disc = 1.0 - smoothstep(0.21 - moonAA, 0.21 + moonAA, moonR);
      float mottle = fbm(d * 9.0 + vec3(uSeed * 2.3, 0.0, -uSeed));
      vec3 pearl = mix(vec3(0.012, 0.010, 0.038), vec3(0.045, 0.032, 0.085), mottle);
      pearl += vec3(0.10, 0.05, 0.10) * pow(sunSide, 3.0)
               * smoothstep(0.05, 0.21, moonR);
      float crescent = disc * smoothstep(0.10, 0.205, dot(local, towardSun))
                       * (1.0 - smoothstep(0.165, 0.21, moonR));
      pearl += vec3(1.0, 0.66, 0.30) * crescent * (0.55 + 0.25 * bass);
      col = mix(col, pearl, disc);
      float rim = exp(-abs(moonR - 0.213) / (0.0022 + moonAA * 1.4));
      col += mix(vec3(0.10, 0.38, 0.42), vec3(1.15, 0.72, 0.34), pow(sunSide, 2.2))
             * rim * (0.16 + 0.84 * pow(sunSide, 1.6)) * sunBreath;
      // A wide, quiet halo so the moon sits in the dawn rather than on it.
      col += vec3(0.85, 0.48, 0.22) * exp(-abs(moonR - 0.21) * 4.2)
             * (0.05 + 0.13 * pow(sunSide, 2.0)) * breathe;

      col=mix(unlitSky,col,smoothstep(.0,.4,dot(d,moonDir)));

      // Below the forest line the sky falls quiet: deep teal-indigo with one
      // low mist band, so luminous trees read against darkness, not glare.
      float below = 1.0 - smoothstep(-0.55, 0.06, d.y);
      vec3 quiet = mix(vec3(0.004, 0.020, 0.045), vec3(0.001, 0.004, 0.018), below);
      quiet += vec3(0.0, 0.10, 0.12) * exp(-abs(d.y + 0.04) * 7.0)
               * (0.4 + 0.6 * depth) * (0.6 + 0.4 * dawnward);
      col = mix(col, quiet + col * 0.12, below * 0.88);

      // Gentle filmic shoulder: keep the indigo black, let only the sun,
      // crescent and rim exceed 1.0 for the bloom pass.
      col = col / (1.0 + col * 0.22);
      gl_FragColor = vec4(col, 1.0);
    }
  `;
  mat.needsUpdate = true;
  return mat;
};
