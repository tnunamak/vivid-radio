/* A giant lunar silk moth swimming slowly through the sky.
   window.makePollinator(THREE, parent, seed) -> update(t, music, cameraLocal)

   Everything is procedural. Each wing is one parametric sheet (angle x radius)
   that the vertex shader folds and flaps; the fragment shader paints lapis,
   opal, iris and rose glass, botanical veins, eyespots and bioluminescent
   margins. Six draws in total: body, wings, tails, antennae, motes, halo.
   Music drives the wingbeat (bass), travelling ripples (mid), shimmer (air),
   overall light (energy) and one travelling margin light (onset). */
window.makePollinator = function (THREE, parent, seed = 1) {
  // Seeded PRNG (mulberry32) so the same seed always makes the same moth.
  let state = (Math.floor(seed) || 1) >>> 0;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const rig = new THREE.Group();
  parent.add(rig);

  // Shared uniforms: every material points at the same objects.
  const U = {
    uT: { value: 0 },
    uBass: { value: 0 },
    uMid: { value: 0 },
    uAir: { value: 0 },
    uEnergy: { value: 0 },
    uWingSweep: { value: 0 },
    uMarginStrength: { value: 0 },
    uSeed: { value: rand() * 100 },
    uCam: { value: new THREE.Vector3(0, 0, 24) },
    // Eyespot centres (x, y, radius) in canonical wing coordinates.
    uSpotF: { value: [new THREE.Vector3(4.8, 1.2, 0.95), new THREE.Vector3(2.9, 2.9, 0.55)] },
    uSpotH: { value: [new THREE.Vector3(3.3, -0.7, 0.8), new THREE.Vector3(4.4, -1.6, 0.42)] },
  };

  const GLSL_HASH = `
    float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.7) * 43758.5453); }
    vec2 h2(vec2 p){ return vec2(h1(p), h1(p + vec2(17.3, 9.1))); }
    vec3 hue(float x){ return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67))); }
  `;

  /* ---------- Wings: one mesh, both sides, both wing pairs ---------- */

  // Each wing is a fan around its root. Angle runs t0..t1, radius runs 0..1.
  const MARGIN_TRAVEL_MS = 650; // Around one beat at a common tempo.
  const MARGIN_LAND_FRACTION = .15; // Settle over the final part of the crossing.
  const MARGIN_WIDTH = .13;    // Fraction of one wing pair’s lateral span.
  const WINGS = [
    { root: [0.3, 1.7], A: 7.0, asp: 0.5, bias: 0.32, t0: -1.2, t1: 1.3, kind: 0 },
    { root: [0.3, 0.1], A: 5.9, asp: 0.62, bias: -0.42, t0: -1.75, t1: 1.25, kind: 1 },
  ];
  function wingPoint(w, s, r) {
    const th = w.t0 + s * (w.t1 - w.t0);
    const rad = w.A * (0.72 + 0.28 * Math.cos(th - w.bias)) * (1 + 0.035 * Math.cos(9 * th));
    return [w.root[0] + r * rad * Math.cos(th), w.root[1] + r * rad * w.asp * Math.sin(th)];
  }

  const NS = 56, NR = 30;
  // Measure the authored scalloped edge once, using the same samples as the mesh.
  const limits = WINGS.map(w => {
    const edge = Array.from({length:NS + 1}, (_, i) => wingPoint(w, i / NS, 1)[0]);
    return new THREE.Vector2(Math.min(...edge), Math.max(...edge));
  });
  U.uMarginSpan = { value: limits };
  const wingPos = [], wingSR = [], wingPlane = [], wingSide = [], wingKind = [], wingIdx = [];
  for (const w of WINGS) {
    for (const side of [1, -1]) {
      const off = wingPos.length / 3;
      for (let j = 0; j <= NR; j++) {
        for (let i = 0; i <= NS; i++) {
          const s = i / NS, r = j / NR;
          const [px, py] = wingPoint(w, s, r);
          wingSR.push(s, r);
          wingPlane.push(px, py);
          wingSide.push(side);
          wingKind.push(w.kind);
          wingPos.push(side * px, py, 0);
        }
      }
      for (let j = 0; j < NR; j++) {
        for (let i = 0; i < NS; i++) {
          const a = off + j * (NS + 1) + i, b = a + 1, c = a + NS + 1, d = c + 1;
          wingIdx.push(a, c, b, b, c, d);
        }
      }
    }
  }
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.Float32BufferAttribute(wingPos, 3));
  wingGeo.setAttribute("aSR", new THREE.Float32BufferAttribute(wingSR, 2));
  wingGeo.setAttribute("aPlane", new THREE.Float32BufferAttribute(wingPlane, 2));
  wingGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(wingSide, 1));
  wingGeo.setAttribute("aKind", new THREE.Float32BufferAttribute(wingKind, 1));
  wingGeo.setIndex(wingIdx);

  const wingMat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uT, uBass, uMid, uAir, uEnergy;
      attribute vec2 aSR;
      attribute vec2 aPlane;
      attribute float aSide;
      attribute float aKind;
      varying vec3 vW;
      varying vec2 vSR;
      varying vec2 vPlane;
      varying float vKind;
      void main() {
        float s = aSR.x, r = aSR.y;
        vec3 rest = vec3(aSide * aPlane.x, aPlane.y, 0.0);
        // Each wing pivots about its own hinge on the thorax.
        vec3 piv = vec3(0.28 * aSide, mix(1.5, 0.45, aKind), 0.0);
        // Slow stroke: bass deepens it. The root moves less than the margin.
        float beat = uT * 1.5 + 0.45 * sin(uT * 0.31) + 0.3 * aKind;
        float amp = 0.25 + 0.5 * uBass + 0.08 * uEnergy;
        float flex = mix(0.35, 1.0, r) * (1.0 - 0.15 * aKind);
        float a = -amp * sin(beat) * flex * aSide;
        float c = cos(a), sn = sin(a);
        vec3 q = rest - piv;
        vec3 p = piv + vec3(c * q.x + sn * q.z, q.y, -sn * q.x + c * q.z);
        // Travelling ripple from the mid band, strongest at the margin.
        p.z += sin(r * 7.0 - uT * 2.6 + s * 2.2 + aKind * 1.3) * (0.1 + 0.5 * uMid) * r * r;
        // Air-band shiver on the outer edge.
        p.z += sin(s * 42.0 + uT * 5.0 + r * 3.0) * 0.035 * uAir * smoothstep(0.6, 1.0, r);
        // Energy lifts the middle of the sheet into a soft dome.
        p.z += 0.12 * sin(3.14159 * r) * (0.5 + 0.5 * uEnergy) * (1.0 - aKind * 0.5);
        vW = p;
        vSR = aSR;
        vPlane = aPlane;
        vKind = aKind;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT, uMid, uAir, uEnergy, uWingSweep, uMarginStrength, uSeed;
      uniform vec3 uCam;
      uniform vec2 uMarginSpan[2];
      uniform vec3 uSpotF[2];
      uniform vec3 uSpotH[2];
      varying vec3 vW;
      varying vec2 vSR;
      varying vec2 vPlane;
      varying float vKind;
      ${GLSL_HASH}

      // Peacock eyespot: black outer ring, lapis, iris, gold, pupil, glint.
      vec4 eyespot(vec2 p, vec3 c) {
        vec2 d = p - c.xy;
        float rr = length(d) / c.z;
        float mask = 1.0 - smoothstep(0.96, 1.0, rr);
        vec3 k = vec3(0.04, 0.03, 0.08);
        k = mix(k, vec3(0.10, 0.26, 0.72), 1.0 - smoothstep(0.88, 0.92, rr));
        k = mix(k, vec3(0.55, 0.28, 0.72), 1.0 - smoothstep(0.64, 0.68, rr));
        k = mix(k, vec3(0.98, 0.76, 0.32), 1.0 - smoothstep(0.40, 0.44, rr));
        k = mix(k, vec3(0.05, 0.04, 0.10), 1.0 - smoothstep(0.18, 0.22, rr));
        float glint = 1.0 - smoothstep(0.0, 0.08, length(d - vec2(c.z * 0.08, c.z * 0.08)));
        k += vec3(0.8, 0.9, 1.0) * glint * 0.8;
        return vec4(k, mask);
      }

      // Stained-glass cells: returns the id of the nearest cell and the
      // distance between the two nearest cell centres (the lead line).
      vec2 glass(vec2 p, out float edge) {
        vec2 g = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        vec2 cell = g;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 b = vec2(float(i), float(j));
            vec2 rv = b + h2(g + b) - f;
            float d = dot(rv, rv);
            if (d < d1) { d2 = d1; d1 = d; cell = g + b; }
            else if (d < d2) { d2 = d; }
          }
        }
        edge = sqrt(d2) - sqrt(d1);
        return cell;
      }

      void main() {
        float s = vSR.x, r = vSR.y;
        vec3 cr = cross(dFdx(vW), dFdy(vW));
        vec3 N = dot(cr, cr) > 1e-12 ? normalize(cr) : vec3(0.0, 0.0, 1.0);
        vec3 V = normalize(uCam - vW);
        float ndv = abs(dot(N, V));

        vec3 lapis = vec3(0.07, 0.17, 0.46);
        vec3 iris = vec3(0.32, 0.14, 0.50);
        vec3 rose = vec3(0.90, 0.42, 0.56);
        vec3 gold = vec3(1.00, 0.76, 0.32);
        vec3 opal = vec3(0.80, 0.86, 0.95);

        // Ground: lapis at the root, iris toward the margin.
        vec3 col = mix(lapis, iris, smoothstep(0.15, 0.9, r + 0.18 * sin(s * 9.0)));

        // Stained glass panes with dark lead lines.
        float edge;
        vec2 cell = glass(vPlane * vec2(2.5,3.8) + vec2(vKind * 5.3, 0.0), edge);
        float id = h1(cell);
        vec3 g = mix(lapis, rose, step(0.36, id));
        g = mix(g, gold, step(0.83, id));
        g = mix(g, opal, step(0.86, id));
        // Light passing through the pane: brighter toward the centre of each.
        g *= 0.8 + 0.5 * hue(id + 0.5 * ndv + r * 0.3);
        float lead = 1.0 - smoothstep(0.03, 0.09, edge);
        col = mix(col, g, 0.32);
        col = mix(col, vec3(0.05, 0.03, 0.02), lead * 0.34);

        // Botanical veins: radial ribs plus fine transverse nerves.
        float veinR = pow(abs(sin(s * 3.14159 * 14.0 + 0.7 * sin(r * 8.0))), 26.0);
        float veinC = pow(abs(sin(r * 3.14159 * 9.0 + 0.9 * sin(s * 20.0))), 50.0);
        float vein = clamp(veinR * (1.0 - r * 0.5) + 0.7 * veinC, 0.0, 1.0);
        col = mix(col, gold, vein * 0.48);

        // Opal sheen: thin-film colour that shifts with view angle and air.
        vec3 sheen = hue(ndv * 0.9 + r * 0.6 + s * 0.25 + uT * 0.02 + uAir * 0.35);
        col = mix(col, col * 0.55 + sheen * 0.55, 0.35 + 0.25 * uAir);

        // Eyespots on the forewing or hindwing.
        for (int k = 0; k < 2; k++) {
          vec3 c = vKind < 0.5 ? uSpotF[k] : uSpotH[k];
          vec4 e = eyespot(vPlane, c);
          col = mix(col, e.rgb * (0.9 + 0.25 * uEnergy), e.a);
        }

        // Gold edging along the margin.
        float edgeG = smoothstep(0.979, 0.988, r) * (1.0 - smoothstep(0.992, 1.0, r));
        col = mix(col, gold, edgeG);

        // One front sweeps both sides of the margin from hinge to tip.
        vec2 edgeSpan = mix(uMarginSpan[0], uMarginSpan[1], vKind);
        float span = clamp((vPlane.x - edgeSpan.x) / (edgeSpan.y - edgeSpan.x), 0.0, 1.0);
        float gap = (span - uWingSweep) / ${MARGIN_WIDTH};
        float mark = exp(-gap*gap) * uMarginStrength;
        float dots = pow(max(0.0, cos(s * 3.14159 * 2.0 * 34.0)), 12.0);
        float bio = smoothstep(0.9, 1.0, r) * (0.2 + 0.9 * mark + 0.5 * uEnergy) * (0.4 + 0.6 * dots);
        col += vec3(0.3, 1.0, 0.82) * bio * 0.9;

        // Opal glints that twinkle with the air band.
        float tw = step(0.994 - 0.02 * uAir, h1(floor(vec2(s * 240.0, r * 80.0)) + floor(uT * 3.0)));
        col += vec3(1.0, 0.95, 0.8) * tw * 0.35 * uAir;

        // Light and a rim of warm gold at grazing angles.
        float lam = 0.62 + 0.38 * abs(dot(N, normalize(vec3(-0.3, 0.5, 0.8))));
        col *= lam;
        col += gold * pow(1.0 - ndv, 3.0) * 0.25;

        float scales=pow(.5+.5*cos(s*690.+r*13.+sin(r*41.+s*13.)),4.);
        float stream=pow(.5+.5*sin(r*23.-uT*1.3+s*9.),4.);
        col=col*(.53+.31*scales+.31*stream)+vec3(.16,.66,.73)*vein*(.46+.51*stream);
        col+=vec3(.56,.55,.85)*pow(1.-abs(ndv),1.6);
        float alpha = mix(0.72, 0.94, smoothstep(0.9, 1.0, r));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const wings = new THREE.Mesh(wingGeo, wingMat);
  wings.frustumCulled = false;
  wings.renderOrder = 2;
  rig.add(wings);

  /* ---------- Body: lathe of head, thorax and banded abdomen ---------- */

  const bodyProfile = [
    [0.0, 2.85], [0.22, 2.78], [0.34, 2.55], [0.42, 2.3], [0.62, 1.8], [0.7, 1.3],
    [0.62, 0.7], [0.5, 0.2], [0.42, -0.3], [0.34, -1.0], [0.26, -1.8], [0.2, -2.6],
    [0.12, -3.2], [0.0, -3.5],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 20);
  const bodyMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      varying vec3 vW;
      varying vec3 vL;
      void main() {
        vL = position;
        vW = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uEnergy;
      varying vec3 vW;
      varying vec3 vL;
      void main() {
        vec3 cr = cross(dFdx(vW), dFdy(vW));
        vec3 N = dot(cr, cr) > 1e-12 ? normalize(cr) : vec3(0.0, 0.0, 1.0);
        float abd = smoothstep(0.2, -0.4, vL.y);
        float band = step(0.55, fract(vL.y * 2.4)) * abd;
        vec3 col = mix(vec3(0.06, 0.12, 0.30), vec3(0.95, 0.70, 0.30), band * 0.9);
        col = mix(col, vec3(0.30, 0.15, 0.50), smoothstep(0.3, 1.2, vL.y) * (1.0 - abd) * 0.5);
        float lam = 0.5 + 0.5 * abs(dot(N, normalize(vec3(-0.3, 0.5, 0.8))));
        col = col * lam + vec3(0.6, 0.9, 1.0) * pow(1.0 - abs(N.z), 3.0) * 0.1 * (0.5 + uEnergy);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.frustumCulled = false;
  body.renderOrder = 1;
  rig.add(body);

  /* ---------- Streamer tails: one ribbon per hindwing corner ---------- */

  const tailPos = [], tailSR = [], tailSide = [], tailIdx = [];
  const TAIL_NS = 20;
  for (const sd of [1, -1]) {
    const base = [4.7 * sd, -1.7];
    const dir = [0.305 * sd, -0.952];
    const across = [0.952 * sd, 0.305];
    const len = 3.7;
    const off = tailPos.length / 3;
    for (let i = 0; i <= TAIL_NS; i++) {
      const s = i / TAIL_NS;
      const hw = 0.16 * (1 - 0.45 * s);
      for (const t of [-1, 1]) {
        const x = base[0] + dir[0] * len * s + across[0] * t * hw;
        const y = base[1] + dir[1] * len * s + across[1] * t * hw;
        tailPos.push(x, y, 0.35 * s * s);
        tailSR.push(s, t * 0.5 + 0.5);
        tailSide.push(sd);
      }
    }
    for (let i = 0; i < TAIL_NS; i++) {
      const a = off + 2 * i, b = a + 1, c = a + 2, d = a + 3;
      tailIdx.push(a, c, b, b, c, d);
    }
  }
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute("position", new THREE.Float32BufferAttribute(tailPos, 3));
  tailGeo.setAttribute("aSR", new THREE.Float32BufferAttribute(tailSR, 2));
  tailGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(tailSide, 1));
  tailGeo.setIndex(tailIdx);
  const tailMat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uT, uBass, uMid;
      attribute vec2 aSR;
      attribute float aSide;
      varying vec2 vSR;
      varying vec3 vW;
      void main() {
        vec3 p = position;
        float s = aSR.x;
        // Tails sway from the tip end; the root stays put.
        float sw = sin(uT * 1.7 - s * 5.0 + aSide * 1.3) * (0.2 + 0.8 * uMid) * s * s;
        p.x += sw;
        p.z += cos(uT * 1.1 - s * 3.0 + aSide) * (0.1 + 0.5 * uBass) * s * s;
        vSR = aSR;
        vW = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT, uAir, uEnergy;
      varying vec2 vSR;
      varying vec3 vW;
      void main() {
        float s = vSR.x, t = vSR.y;
        vec3 col = mix(vec3(0.07, 0.17, 0.46), vec3(0.85, 0.40, 0.56), smoothstep(0.0, 1.0, s));
        // Fine silk striations along the length.
        float silk = 0.5 + 0.5 * sin(t * 3.0 + s * 40.0);
        col *= 0.85 + 0.2 * silk;
        // Gold tip and a faint bioluminescent glow at the end.
        col = mix(col, vec3(1.0, 0.76, 0.32), smoothstep(0.85, 1.0, s) * 0.9);
        col += vec3(0.6, 0.9, 1.0) * pow(abs(t * 2.0 - 1.0), 6.0) * 0.25 * (0.5 + uAir);
        col += vec3(0.3, 1.0, 0.8) * uEnergy * 0.15 * smoothstep(0.7, 1.0, s);
        float a = (0.8 - 0.3 * s) * (1.0 - smoothstep(0.9, 1.0, s));
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const tails = new THREE.Mesh(tailGeo, tailMat);
  tails.frustumCulled = false;
  tails.renderOrder = 2;
  rig.add(tails);

  /* ---------- Antennae: feathered shafts as line segments ---------- */

  const antPos = [], antAlong = [], antBarb = [];
  const AN = 28;
  for (const sd of [1, -1]) {
    const jitter = 1 + 0.06 * (rand() - 0.5);
    const pts = [];
    for (let i = 0; i <= AN; i++) {
      const t = i / AN;
      pts.push([sd * (0.12 + 1.1 * Math.pow(t, 1.4)) * jitter, 2.55 + 2.0 * t, 0.35 * t]);
    }
    for (let i = 0; i < AN; i++) {
      const a = pts[i], b = pts[i + 1];
      antPos.push(...a, ...b);
      antAlong.push(i / AN, (i + 1) / AN);
      antBarb.push(0, 0);
    }
    // Barbs: both sides of the shaft, shortening toward the tip.
    for (let i = 0; i < AN; i++) {
      const a = pts[i], b = pts[i + 1];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const t = i / AN;
      const L = 0.24 * (1 - 0.7 * t);
      for (const sign of [1, -1]) {
        const ex = a[0] + sign * -ty * L - tx * 0.05;
        const ey = a[1] + sign * tx * L - ty * 0.05;
        antPos.push(a[0], a[1], a[2], ex, ey, a[2]);
        antAlong.push(t, t);
        antBarb.push(1, 1);
      }
    }
  }
  const antGeo = new THREE.BufferGeometry();
  antGeo.setAttribute("position", new THREE.Float32BufferAttribute(antPos, 3));
  antGeo.setAttribute("aAlong", new THREE.Float32BufferAttribute(antAlong, 1));
  antGeo.setAttribute("aBarb", new THREE.Float32BufferAttribute(antBarb, 1));
  const antMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uT, uAir;
      attribute float aAlong;
      attribute float aBarb;
      varying float vA;
      varying float vB;
      void main() {
        vec3 p = position;
        // Quiver: the tip moves most, and more when the air band is busy.
        float w = sin(uT * 2.1 + aAlong * 4.0 + p.x * 3.0) * (0.04 + 0.12 * uAir) * aAlong;
        p.x += w * 0.7;
        p.y += abs(w) * 0.4;
        vA = aAlong;
        vB = aBarb;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uAir;
      varying float vA;
      varying float vB;
      void main() {
        vec3 c = mix(vec3(0.85, 0.62, 0.30), vec3(0.42, 0.60, 1.0), vA);
        gl_FragColor = vec4(c * (0.7 + 0.3 * uAir), 0.55 + 0.35 * vB);
      }
    `,
  });
  const antennae = new THREE.LineSegments(antGeo, antMat);
  antennae.frustumCulled = false;
  antennae.renderOrder = 2;
  rig.add(antennae);

  /* ---------- Motes: pollen and sparks circling the moth ---------- */

  const MOTES = 150;
  const moteRand = new Float32Array(MOTES * 4);
  for (let i = 0; i < moteRand.length; i++) moteRand[i] = rand();
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MOTES * 3), 3));
  moteGeo.setAttribute("aRand", new THREE.BufferAttribute(moteRand, 4));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uT, uAir, uEnergy;
      attribute vec4 aRand;
      varying float vTone;
      varying float vA;
      void main() {
        float a = uT * (0.025 + 0.05 * aRand.x) + aRand.y * 6.2831;
        float R = 3.2 + 6.2 * aRand.z;
        vec3 p = vec3(cos(a) * R * 1.3, sin(a * 0.8 + aRand.w * 6.0) * R * 0.7 + 0.6, sin(a * 1.3 + aRand.y * 4.0) * 4.5 - 0.5);
        p.y += sin(uT * 0.4 + aRand.x * 9.0) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.4 + 3.2 * aRand.w) * (0.7 + uAir * 1.2 + uEnergy * 0.12) * (30.0 / -mv.z);
        vTone = aRand.x;
        vA = (0.25 + 0.6 * uEnergy) * (0.5 + 0.5 * sin(uT * (1.0 + aRand.z * 2.0) + aRand.y * 9.0));
      }
    `,
    fragmentShader: `
      varying float vTone;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.0, 0.5, d)) * vA;
        vec3 col = mix(vec3(1.0, 0.78, 0.35), vec3(0.35, 1.0, 0.85), vTone);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 3;
  rig.add(motes);

  /* ---------- Halo: a soft glow behind the moth, the cheap bloom ---------- */

  const haloMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT, uEnergy;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * vec2(2.1, 2.1);
        float d = length(p);
        float core = exp(-d * d * 4.5);
        float ring = exp(-pow(d - 0.52, 2.0) * 38.0) * 0.35;
        // Fade to zero before the plane edge so no rectangle shows.
        float fade = 1.0 - smoothstep(0.45, 1.0, d);
        vec3 c = (mix(vec3(0.85, 0.40, 0.60), vec3(0.30, 0.65, 1.0), smoothstep(0.1, 0.8, d)) * core
          + vec3(1.0, 0.74, 0.30) * ring) * fade;
        c *= (0.12 + 0.35 * uEnergy) * (0.92 + 0.08 * sin(uT * 1.3));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), haloMat);
  halo.position.z = -3;
  halo.frustumCulled = false;
  halo.renderOrder = -1;
  rig.add(halo);

  /* ---------- Update ---------- */

  const camLocal = new THREE.Vector3();
  const rigInverse = new THREE.Matrix4();
  const defaultCam = new THREE.Vector3(0, 0, 24);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  return function update(t, music, cameraLocal) {
    const drives = music?.drives;
    const bass = drives?.["pollinator.turbulence"]?.value || 0, mid = drives?.["pollinator.color"]?.value || 0, air = drives?.["pollinator.sparkle"]?.value || 0;
    const energy = drives?.["pollinator.brightness"]?.value || 0;
    U.uT.value = t;
    U.uBass.value = bass;
    U.uMid.value = mid;
    U.uAir.value = air;
    U.uEnergy.value = energy;
    const event = drives?.pollinator;
    const hit = event?.eventCount == null ? (event?.sample?.(t) ?? event) : event;
    const age = hit?.eventAge ?? hit?.since;
    const count = hit?.eventCount ?? hit?.count;
    const travelling = count > 0 && age >= 0 && age <= MARGIN_TRAVEL_MS;
    const travel = travelling ? age / MARGIN_TRAVEL_MS : 1;
    U.uMarginStrength.value = travelling ? clamp(hit.eventStrength ?? hit.strength ?? 0, 0, 1) * Math.min(1, (1 - travel) / MARGIN_LAND_FRACTION) : 0;
    U.uWingSweep.value = travel;

    // Swim: a slow drift around the origin, with a gentle roll and a head
    // that turns toward the viewer, clamped so the silhouette stays framed.
    const cam = cameraLocal || defaultCam;
    rig.position.set(
      0.45 * Math.sin(t * 0.11) + 0.2 * Math.sin(t * 0.23 + 1.3),
      0.5 * Math.sin(t * 0.07 + 0.6) + 0.25 * Math.sin(t * 0.19),
      0.6 * Math.sin(t * 0.09),
    );
    rig.rotation.set(
      0.04 * Math.sin(t * 0.21) + 0.05 * bass,
      0.12 * Math.sin(t * 0.13) + clamp(Math.atan2(cam.x - rig.position.x, cam.z) * 0.3, -0.3, 0.3),
      0.05 * Math.sin(t * 0.17 + 0.4),
    );
    rig.updateMatrix();

    // The shaders work in rig-local space, so bring the camera into it.
    rigInverse.copy(rig.matrix).invert();
    camLocal.copy(cam).applyMatrix4(rigInverse);
    U.uCam.value.copy(camLocal);
  };
};
