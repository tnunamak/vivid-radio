/* A colossal luminous humpback swimming through open space, with a
   constellation held inside its translucent indigo body.
   window.makeCetacean(THREE, parent, seed) -> update(t, music, cameraLocal)

   The whale is 19 units from snout to peduncle, seen broadside from +Z with
   the head at +X. Six draws in total: body, appendages (pectoral and dorsal
   fins), flukes, constellation lines, constellation stars and stardust.
   Motion lives in the vertex shaders. A tail wave runs toward the flukes and
   banks the whole rig, the fins swing and flex, and the flukes beat behind
   the wave. Stars and rim light stay above 1.0 so the parent's bloom pass
   picks them up. */
window.makeCetacean = function (THREE, parent, seed = 1) {
  const TAU = Math.PI * 2;
  const unit = v => Math.min(1, Math.max(0, Number(v) || 0));
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  // Seeded PRNG (mulberry32), so the same seed always makes the same whale.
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

  // Shared uniforms: every material reads the same values.
  const U = {
    uT: { value: 0 },
    uStroke: { value: 0 },
    uFin: { value: 0 },
    uBass: { value: 0 },
    uMid: { value: 0 },
    uAir: { value: 0 },
    uEnergy: { value: 0 },
    uSurfacing: { value: 0 },
    uRingStrength: { value: 0 },
    uRingHead: { value: 9.5 },
    uOldRingHead: { value: 9.5 },
    uOldRingStrength: { value: 0 },
  };

  /* ---------- Anatomy: every part is a parametric sheet ---------- */

  const X0 = -9.5, X1 = 9.5, LEN = X1 - X0;
  const RING_TRAVEL_MS = 1400; // 19 body units in roughly three beats at 120 BPM.
  const RING_WIDTH = 1.1;      // Soft radius in body units, about 6% of the length.
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const xOf = u => X0 + LEN * u;

  // Half-girth at u (0 = peduncle, 1 = snout): a narrow tail stock, a deep
  // chest and a blunt, rounded head.
  function girth(u) {
    const base = 0.42 + 2.1 * smooth(0.03, 0.42, u);
    const taper = 1 - 0.25 * smooth(0.6, 0.95, u);
    const nose = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.9) / 0.1), 2)));
    const cap = Math.sqrt(smooth(0, 0.03, u));
    return base * taper * nose * cap;
  }

  // Body surface. th = 0 is the +Z flank, PI/2 the back, -PI/2 the belly.
  function bodyPoint(u, th) {
    const s = Math.sin(th), c = Math.cos(th);
    const back = 1 + 0.22 * Math.exp(-Math.pow((u - 0.52) / 0.12, 2)); // dorsal hump
    const top = s >= 0 ? back : 0.8; // the belly is flatter than the back
    // Throat grooves run along the ventral surface from under the chin.
    const ventral = smooth(0.42, 0.52, u) * (1 - smooth(0.84, 0.94, u)) * smooth(-0.15, -0.7, s);
    const throat = 1 + 0.045 * ventral * Math.cos(14 * th);
    // Knobs (tubercles) on the leading edge of the head.
    const knob = smooth(0.74, 0.86, u) * (1 - smooth(0.95, 1, u)) * 0.05 *
      Math.pow(Math.max(0, Math.sin(th * 11 + u * 37) * Math.sin(th * 5 - u * 21)), 2);
    const k = girth(u) * (1 + knob) * throat;
    return [xOf(u), k * top * s, k * 0.98 * c];
  }

  // Pectoral fins: long, swept, hung low on each flank. The rest direction
  // runs down and back; the chord is the direction perpendicular to the span.
  const FIN_ROOT_X = 4.2, FIN_ROOT_Y = -1.1, FIN_ROOT_Z = 1.7;
  const FIN_LEN = 6.2;
  const FIN_DIR = (() => {
    const v = [-0.62, -0.72, 0.32];
    const l = Math.hypot(...v);
    return v.map(x => x / l);
  })();
  const FIN_CH = (() => {
    const d = FIN_DIR[0]; // dot of +X with the span direction
    const v = [1 - d * FIN_DIR[0], -d * FIN_DIR[1], -d * FIN_DIR[2]];
    const l = Math.hypot(...v);
    return v.map(x => x / l);
  })();
  function finPoint(side, a, c) {
    const cw = 1.25 * (1 - 0.7 * a) + 0.25; // broad at the wrist, narrow at the tip
    const along = FIN_LEN * a;
    const off = (0.5 - c) * cw; // leading edge (c = 0) faces forward
    return [
      FIN_ROOT_X + FIN_DIR[0] * along + FIN_CH[0] * off,
      FIN_ROOT_Y + FIN_DIR[1] * along + FIN_CH[1] * off,
      side * (FIN_ROOT_Z + FIN_DIR[2] * along + FIN_CH[2] * off),
    ];
  }

  // Dorsal fin: a small triangle standing on the back, lying in the XY plane.
  const topY = u => bodyPoint(u, Math.PI / 2)[1];
  function dorsalPoint(a, c) {
    const xb = -5.7 + 1.9 * c;
    const yb = topY((xb - X0) / LEN);
    const apexX = -4.9;
    const apexY = topY((apexX - X0) / LEN) + 1.3;
    return [xb + (apexX - xb) * a, yb + (apexY - yb) * a, 0];
  }

  // Flukes: two lobes, each swept back to a notched trailing edge.
  function flukePoint(side, a, c) {
    const span = 0.15 + 4.6 * a;
    const cw = 0.6 + 1.9 * Math.pow(a, 0.8) * (1 - 0.12 * a);
    const xLE = X0 - 0.3 - 2.2 * Math.pow(a, 1.4);
    const notch = 0.2 * Math.pow(Math.sin(3 * Math.PI * a), 2);
    const xTE = xLE - cw * (1 - notch);
    return [xLE + c * (xTE - xLE), 0, side * span];
  }

  // Normal from central differences of the sheet function f(a, b).
  function normalAt(f, a, b) {
    const e = 1e-3;
    const A = f(a + e, b), A0 = f(a - e, b);
    const B = f(a, b + e), B0 = f(a, b - e);
    const du = [A[0] - A0[0], A[1] - A0[1], A[2] - A0[2]];
    const dv = [B[0] - B0[0], B[1] - B0[1], B[2] - B0[2]];
    const n = [
      du[1] * dv[2] - du[2] * dv[1],
      du[2] * dv[0] - du[0] * dv[2],
      du[0] * dv[1] - du[1] * dv[0],
    ];
    const l = Math.hypot(n[0], n[1], n[2]);
    return l > 1e-12 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0];
  }

  // One NA x NB grid. uv carries (a, b) for the shaders.
  function sheet(NA, NB, f) {
    const out = { pos: [], nrm: [], uv: [], idx: [] };
    for (let i = 0; i <= NA; i++) {
      for (let j = 0; j <= NB; j++) {
        const a = i / NA, b = j / NB;
        out.pos.push(...f(a, b));
        out.nrm.push(...normalAt(f, a, b));
        out.uv.push(a, b);
      }
    }
    const w = NB + 1;
    for (let i = 0; i < NA; i++) {
      for (let j = 0; j < NB; j++) {
        const p = i * w + j, q = (i + 1) * w + j;
        out.idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    return out;
  }

  // Concatenate sheets, offsetting indices, and attach per-part constants
  // (fin root, side, kind) to every vertex.
  function join(parts) {
    const out = { pos: [], nrm: [], uv: [], idx: [], fr: [], fs: [], fk: [] };
    for (const p of parts) {
      const base = out.pos.length / 3;
      const n = p.pos.length / 3;
      out.pos.push(...p.pos);
      out.nrm.push(...p.nrm);
      out.uv.push(...p.uv);
      for (const i of p.idx) out.idx.push(i + base);
      for (let k = 0; k < n; k++) {
        out.fr.push(...(p.fr || [0, 0, 0]));
        out.fs.push(p.fs || 0);
        out.fk.push(p.fk || 0);
      }
    }
    return out;
  }

  function geometry(data) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(data.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
    if (data.fr) {
      g.setAttribute('fr', new THREE.Float32BufferAttribute(data.fr, 3));
      g.setAttribute('fs', new THREE.Float32BufferAttribute(data.fs, 1));
      g.setAttribute('fk', new THREE.Float32BufferAttribute(data.fk, 1));
    }
    g.setIndex(data.idx);
    return g;
  }

  // Body: 1 draw.
  const bodyGeo = geometry(sheet(120, 64, (u, v) => bodyPoint(u, v * TAU)));

  // Appendages: pectoral fins (both sides) and the dorsal fin. 1 draw.
  const finSheet = side => {
    const s = sheet(18, 8, (a, c) => finPoint(side, a, c));
    s.fr = [FIN_ROOT_X, FIN_ROOT_Y, side * FIN_ROOT_Z];
    s.fs = side;
    s.fk = 0;
    return s;
  };
  const dorsal = sheet(6, 6, dorsalPoint);
  dorsal.fs = 1;
  dorsal.fk = 1;
  const appendageGeo = geometry(join([finSheet(-1), finSheet(1), dorsal]));

  // Flukes: both lobes in one mesh. 1 draw.
  const flukeGeo = geometry(join([
    sheet(22, 10, (a, c) => flukePoint(-1, a, c)),
    sheet(22, 10, (a, c) => flukePoint(1, a, c)),
  ]));

  /* ---------- Constellation and stardust ---------- */

  // Stars sit inside the body volume, so their light reaches the skin from within.
  const STARS = 64;
  const starPos = [], starPhase = [], starSize = [], starTone = [];
  for (let i = 0; i < STARS; i++) {
    const u = 0.14 + 0.76 * rand();
    const th = TAU * rand();
    const rho = Math.sqrt(rand()) * 0.66;
    const q = bodyPoint(u, th);
    starPos.push(q[0], q[1] * rho, q[2] * rho);
    starPhase.push(rand());
    starSize.push(0.7 + 0.9 * rand());
    starTone.push(rand() * rand());
  }

  // Each star joins its two nearest neighbours, so the figure reads as a constellation.
  const linePos = [];
  const seen = new Set();
  const dist = (i, j) => Math.hypot(
    starPos[3 * i] - starPos[3 * j],
    starPos[3 * i + 1] - starPos[3 * j + 1],
    starPos[3 * i + 2] - starPos[3 * j + 2],
  );
  for (let i = 0; i < STARS; i++) {
    const near = [];
    for (let j = 0; j < STARS; j++) if (j !== i) near.push([dist(i, j), j]);
    near.sort((p, q) => p[0] - q[0]);
    for (const [d, j] of near.slice(0, 2)) {
      if (d > 3.6) continue;
      const key = Math.min(i, j) * STARS + Math.max(i, j);
      if (seen.has(key)) continue;
      seen.add(key);
      linePos.push(
        starPos[3 * i], starPos[3 * i + 1], starPos[3 * i + 2],
        starPos[3 * j], starPos[3 * j + 1], starPos[3 * j + 2],
      );
    }
  }

  // Stardust: a loose, long cloud around the whale.
  const DUST = 900;
  const dustPos = [], dustPhase = [], dustSize = [], dustTone = [];
  for (let i = 0; i < DUST; i++) {
    const z = 2 * rand() - 1;
    const phi = TAU * rand();
    const r = Math.sqrt(1 - z * z);
    const R = 11 + 9 * Math.pow(rand(), 0.7);
    dustPos.push(R * 1.35 * r * Math.cos(phi), R * 0.8 * z, R * r * Math.sin(phi));
    dustPhase.push(rand());
    dustSize.push(0.4 + 0.6 * rand());
    dustTone.push(rand());
  }

  /* ---------- Shaders ---------- */

  // Tail wave: a travelling bend that grows toward the flukes. It also
  // drives the fluke beat and the banking of the body.
  const GLSL_WAVE = `
    vec3 tailWave(vec3 p){
      float tl = clamp((-p.x - 3.0) / 6.5, 0.0, 1.0);
      tl *= tl;
      float amp = tl * (0.3 + 0.6 * uBass);
      return vec3(0.0, amp * sin(uStroke + 0.45 * p.x), 0.08 * amp * sin(0.5 * uStroke + 0.9 + 0.3 * p.x));
    }
  `;

  // Shared lighting for translucent skin: lapis body, a nacre-tinted rim.
  const GLSL_SKIN_LIGHT = `
    vec3 viewNormal(vec3 n, vec3 v){
      n = normalize(n);
      return dot(n, v) < 0.0 ? -n : n;
    }
  `;

  const bodyMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uStroke, uBass;
      varying vec3 vN, vV;
      varying vec2 vUv;
      ${GLSL_WAVE}
      void main() {
        vec3 p = position + tailWave(position);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalMatrix * normal;
        vV = -mv.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uEnergy, uSurfacing;
      varying vec3 vN, vV;
      varying vec2 vUv;
      ${GLSL_SKIN_LIGHT}
      void main() {
        vec3 V = normalize(vV);
        vec3 N = viewNormal(vN, V);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.0);
        float lam = 0.5 + 0.5 * dot(N, normalize(vec3(-0.4, 0.6, 0.7)));
        vec3 lapis = vec3(0.03, 0.06, 0.20);
        vec3 indigo = vec3(0.09, 0.14, 0.44);
        vec3 col = mix(lapis, indigo, lam * 0.8);

        // Nacre sheen on the silhouette.
        vec3 sheen = 0.5 + 0.5 * cos(6.2831 * (ndv * 0.8 + vec3(0.0, 0.33, 0.67)));
        col += rim * (vec3(0.35, 0.60, 1.0) + 0.25 * sheen) * (0.9 + 0.6 * uEnergy);

        // Throat grooves darken the belly; pale blue-white patches mark it.
        float th = vUv.y * 6.2831;
        float ventral = 1.0 - smoothstep(-0.7, -0.2, sin(th));
        float groove = 0.5 + 0.5 * cos(14.0 * th);
        col *= mix(1.0, 0.78 + 0.22 * groove, ventral);
        float mark = smoothstep(0.62, 0.92, 0.5 + 0.5 * sin(vUv.x * 38.0 + sin(vUv.y * 19.0) * 2.4));
        mark *= ventral * smoothstep(0.35, 0.5, vUv.x) * (1.0 - smoothstep(0.85, 0.95, vUv.x));
        col = mix(col, vec3(0.78, 0.90, 1.0), mark * 0.5);

        // A faint ambient amber haze from the constellation.
        col += vec3(1.0, 0.62, 0.30) * 0.02 * (1.0 - rim);

        col += uSurfacing * (vec3(.04,.18,.30) + rim * vec3(.56,.35,.12));
        // At the crest the water and the light inside the animal flare
        // together. Preserve the lapis underneath the nacre before bloom.
        col /= 1. + smoothstep(.25,1.,uSurfacing) * col * vec3(2.4,1.65,.72);
        gl_FragColor = vec4(col, 0.28 + .5*uSurfacing + 0.6 * rim + 0.08 * uEnergy);
      }
    `,
  });

  // Fins and flukes share one tissue shader: dark lapis with blue-white bands.
  const tissueFrag = `
    uniform float uEnergy;
    varying vec3 vN, vV;
    varying vec2 vUv;
    ${GLSL_SKIN_LIGHT}
    void main() {
      vec3 V = normalize(vV);
      vec3 N = viewNormal(vN, V);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float rim = pow(1.0 - ndv, 2.0);
      float lam = 0.5 + 0.5 * dot(N, normalize(vec3(-0.4, 0.6, 0.7)));
      vec3 col = mix(vec3(0.03, 0.06, 0.20), vec3(0.10, 0.16, 0.45), lam * 0.7);
      float band = smoothstep(0.55, 0.85, 0.5 + 0.5 * sin(vUv.y * 9.0 + vUv.x * 4.0 + sin(vUv.x * 13.0) * 1.3));
      col = mix(col, vec3(0.80, 0.92, 1.0), band * 0.25);
      // Edge-on tissue is nearly all rim, so keep that term modest.
      col += rim * vec3(0.30, 0.50, 0.85) * (0.12 + 0.2 * uEnergy);
      gl_FragColor = vec4(col, 0.6 + 0.3 * rim);
    }
  `;

  const appendageMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uFin, uMid, uEnergy;
      attribute vec3 fr;   // root on the body; the swing pivots here
      attribute float fs;  // +1 right flank, -1 left flank
      attribute float fk;  // 0 pectoral fin, 1 dorsal fin
      varying vec3 vN, vV;
      varying vec2 vUv;
      vec3 rotX(vec3 v, float a){
        float c = cos(a), s = sin(a);
        return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
      }
      void main() {
        vec3 p = position;
        vec3 n = normal;
        float a = uv.x;   // span: 0 at the root, 1 at the tip
        float c = uv.y;   // chord: 0 leading edge, 1 trailing edge
        if (fk < 0.5) {
          // The fin swings from its root, mirrored between the two flanks,
          // and the outer span flexes on a wave that runs out to the tip.
          float swing = fs * (-0.25 + 0.35 * uEnergy + 0.22 * sin(uFin * 0.6));
          vec3 rel = rotX(p - fr, swing);
          n = rotX(n, swing);
          p = fr + rel;
          float flex = sin(uFin - a * 5.0 + c * 1.2) * (0.25 + 0.55 * uMid) * a * a;
          p += normalize(n) * flex;
        } else {
          // The dorsal fin's base stays put; only its tip flutters.
          p += normalize(n) * 0.25 * a * sin(uFin * 0.9 + a * 4.0) * (0.3 + 0.7 * uMid);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalMatrix * normalize(n);
        vV = -mv.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: tissueFrag,
  });

  const flukeMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uStroke, uBass;
      varying vec3 vN, vV;
      varying vec2 vUv;
      ${GLSL_WAVE}
      void main() {
        float a = uv.x;
        vec3 p = position + tailWave(position);
        // The flukes lift and beat a quarter-cycle behind the tail wave.
        // Their tips do the most work, since the root stays on the stock.
        float beat = sin(uStroke - 0.8);
        p.y += a * a * (1.1 + 1.3 * beat) * (0.7 + 0.5 * uBass);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalMatrix * normal;
        vV = -mv.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: tissueFrag,
  });

  // Drift is a smooth field of position, so stars and their lines move together.
  const GLSL_DRIFT = `
    uniform float uT, uMid, uRingHead, uRingStrength, uOldRingHead, uOldRingStrength;
    vec3 drift(vec3 p){
      return 0.12 * uMid * vec3(
        sin(uT * 0.45 + p.x * 0.35),
        sin(uT * 0.37 + p.y * 0.9 + 1.3),
        sin(uT * 0.31 + p.z * 1.1));
    }
    // A ring of light travels head to tail on each music pulse.
    float ringAt(vec3 p){
      float d = (p.x - uRingHead) / ${RING_WIDTH};
      float old = (p.x - uOldRingHead) / ${RING_WIDTH};
      return max(exp(-d * d) * uRingStrength, exp(-old * old) * uOldRingStrength);
    }
  `;

  const starMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uEnergy, uSurfacing;
      attribute float aPhase, aSize, aTone;
      varying float vB;
      varying float vTone;
      ${GLSL_DRIFT}
      void main() {
        vec3 p = position + drift(position);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float tw = 0.65 + 0.35 * sin(uT * 2.1 + aPhase * 18.85);
        vB = (0.35 + 0.9 * uEnergy) * tw + 1.6 * ringAt(p);
        vTone = aTone;
        // As the constellation comes close, keep the stars separate.
        // Their travelling pulse keeps its intensity and timing.
        gl_PointSize = aSize * mix(180.,94.,smoothstep(.25,1.,uSurfacing)) / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vB;
      varying float vTone;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d2 = dot(q, q);
        float core = exp(-d2 * 60.0);
        float halo = exp(-d2 * 9.0) * 0.35;
        vec3 amber = vec3(1.0, 0.62, 0.26);
        vec3 nacre = vec3(1.0, 0.92, 0.78);
        vec3 col = mix(amber, nacre, vTone) * (core * 2.2 + halo) * vB;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const lineMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uEnergy;
      varying float vL;
      ${GLSL_DRIFT}
      void main() {
        vec3 p = position + drift(position);
        vL = 0.25 + 0.6 * uEnergy + 1.4 * ringAt(p);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying float vL;
      void main() {
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.30) * vL * 0.6, 1.0);
      }
    `,
  });

  const dustMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uT, uAir, uEnergy;
      attribute float aPhase, aSize, aTone;
      varying float vB;
      varying float vTone;
      void main() {
        vec3 p = position + 0.4 * (0.2 + uAir) * vec3(
          sin(uT * 0.23 + aPhase * 6.28),
          sin(uT * 0.19 + aPhase * 4.0),
          sin(uT * 0.17 + aPhase * 9.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // Air makes the dust sparkle; each grain has its own rate.
        float sparkle = pow(0.5 + 0.5 * sin(uT * (2.0 + 3.0 * aTone) + aPhase * 40.0), 6.0);
        vB = 0.25 + 0.9 * uAir * sparkle + 0.2 * uEnergy;
        vTone = aTone;
        gl_PointSize = aSize * 110.0 / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vB;
      varying float vTone;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float a = exp(-dot(q, q) * 40.0);
        vec3 cool = vec3(0.72, 0.86, 1.0);
        vec3 warm = vec3(1.0, 0.90, 0.70);
        gl_FragColor = vec4(mix(cool, warm, vTone) * a * vB, 1.0);
      }
    `,
  });

  /* ---------- Meshes: six draws ---------- */

  const body = new THREE.Mesh(bodyGeo, bodyMat);
  const appendages = new THREE.Mesh(appendageGeo, appendageMat);
  const flukes = new THREE.Mesh(flukeGeo, flukeMat);

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  const lines = new THREE.LineSegments(lineGeo, lineMat);

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(starSize, 1));
  starGeo.setAttribute('aTone', new THREE.Float32BufferAttribute(starTone, 1));
  const stars = new THREE.Points(starGeo, starMat);

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(dustPhase, 1));
  dustGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aTone', new THREE.Float32BufferAttribute(dustTone, 1));
  const dust = new THREE.Points(dustGeo, dustMat);

  // Draw order: skin, appendages and flukes, then the light inside them.
  body.renderOrder = 0;
  appendages.renderOrder = 1;
  flukes.renderOrder = 2;
  lines.renderOrder = 3;
  stars.renderOrder = 4;
  dust.renderOrder = 5;
  for (const obj of [body, appendages, flukes, lines, stars, dust]) {
    obj.frustumCulled = false;
    rig.add(obj);
  }

  /* ---------- Update ---------- */

  const DEFAULT_CAM = new THREE.Vector3(0, 0, 24);
  let last = -1;
  let stroke = 0; // tail-beat phase, integrated so music changes never make the tail jump
  let fin = 0;    // fin-flex phase, integrated the same way

  const travellingLight = window.createTravellingLight(RING_TRAVEL_MS);
  return function update(t, music, cameraLocal, surfacing=0) {
    U.uSurfacing.value = surfacing;
    rig.renderOrder = surfacing > 0 ? 10 : 0;
    const drives = music?.drives;
    const bass = unit(drives?.["cetacean.turbulence"]?.value), mid = unit(drives?.["cetacean.color"]?.value), air = unit(drives?.["cetacean.sparkle"]?.value);
    const energy = unit(drives?.["cetacean.brightness"]?.value);
    const dt = last < 0 ? 0 : clamp(t - last, 0, 0.1);
    last = t;

    stroke += dt * (1.9 + 0.8 * bass);
    fin += dt * (1.0 + 1.2 * mid);

    U.uT.value = t;
    U.uStroke.value = stroke;
    U.uFin.value = fin;
    U.uBass.value = bass;
    U.uMid.value = mid;
    U.uAir.value = air;
    U.uEnergy.value = energy;
    const { front, behind } = travellingLight(drives?.cetacean, music, t);
    U.uRingStrength.value = front.strength;
    U.uRingHead.value = X1 - LEN * front.position;
    U.uOldRingStrength.value = behind.strength;
    U.uOldRingHead.value = X1 - LEN * behind.position;

    // Propulsion banks the whole body into each stroke. The head yaws a
    // little toward the viewer, and the nose dips as the tail rises.
    const cam = cameraLocal || DEFAULT_CAM;
    const beat = Math.sin(stroke);
    rig.rotation.set(
      0.10 * beat * (0.5 + bass),
      clamp(Math.atan2(cam.x, cam.z) * 0.25, -0.3, 0.3) + 0.12 * Math.sin(t * 0.11),
      -0.04 * Math.cos(stroke) * (0.3 + bass) + 0.03 * Math.sin(t * 0.17),
    );
  };
};
