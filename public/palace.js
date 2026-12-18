/* The Palace: a crescent of lapis stone, hollow around the Z axis, with a city of
   golden windows on its inner wall. Four draws: shell, city, waterfalls,
   motes. Colour is left above 1.0 on purpose so the parent's offscreen bloom finds
   the windows. Bass turns the whole crescent about Z (radius-preserving, so the core
   stays open), mid lights the windows, air sparkles dust and falls, energy raises
   exposure, and a pulse sends a band of light down the length of the palace from the
   camera's depth when it hit. A passage cue ({frontZ, halfWidth, power, gather}, local
   coords) sends one travelling band of gold veins, waking windows and thread echoes
   instead; while it runs the camera-depth pulse is quiet. */
window.makePalace = function (THREE, parent, seed) {
  const HALF = 22, OUTER = 14, C = 4, RHO = 9.94, SAFE = 5.8, TAU = Math.PI * 2;

  // ---- deterministic randomness ------------------------------------------------
  let st = 0;
  for (const ch of String(seed ?? 1)) st = Math.imul(st ^ ch.charCodeAt(0), 16777619) >>> 0;
  st = st || 1;
  const R = () => {
    st = st + 0x6d2b79f5 | 0;
    let t = Math.imul(st ^ st >>> 15, 1 | st);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const range = (a, b) => a + (b - a) * R();
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gauss = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(TAU * R());
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // local (a along A, u along U, b along B) -> parent space
  const lin = (q, A, U, B) => [0, 1, 2].map(k => q[0] * A[k] + q[1] * U[k] + q[2] * B[k]);

  // ---- the crescent -----------------------------------------------------------
  // Cross-section: disc(R=14) minus a disc of radius 9.94 centred at x=4. The thick
  // heavy side sits at -X, the horn thins to a hair at +X. The closest the hollow
  // comes to the Z axis is 5.94, so the core radius 5 stays open.
  const ph = [0, 1, 2, 3].map(() => R() * TAU);
  const edge = z => smooth(HALF, HALF - 6, Math.abs(z)); // 0 at the caps, 1 along the body
  const chip = (a, z) => {
    const v = Math.sin(a * 5 + z * .31 + ph[0]) * Math.sin(a * 3 - z * .47 + ph[1]) + .5 * Math.sin(a * 11 + z * .9 + ph[2]);
    return edge(z) * clamp(v * .9 + .15);
  };
  const heavy = a => smooth(-.2, .6, -Math.cos(a));
  const outerR = (a, z) => OUTER - 1.2 * chip(a, z) * heavy(a);       // chips only from outside
  const innerRho = (a, z) => RHO + .35 * chip(a, z) * heavy(a);       // chips only grow the hollow
  const innerPt = (a, z) => { const r = innerRho(a, z); return [C + r * Math.cos(a), r * Math.sin(a), z]; };

  const NA = 224, NZ = 120;
  const sP = [], sN = [], sI = [], sIdx = [];
  for (const inner of [false, true]) {
    const base = sP.length / 3;
    for (let j = 0; j <= NZ; j++) {
      const z = -HALF + 2 * HALF * j / NZ;
      for (let i = 0; i <= NA; i++) {
        const a = TAU * i / NA, ca = Math.cos(a), sa = Math.sin(a);
        if (inner) { const p = innerPt(a, z); sP.push(p[0], p[1], z); sN.push(-ca, -sa, 0); }
        else { const r = outerR(a, z); sP.push(r * ca, r * sa, z); sN.push(ca, sa, 0); }
        sI.push(inner ? 1 : 0);
      }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NA; i++) {
      const a = base + j * (NA + 1) + i, b = a + NA + 1;
      sIdx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  // Solid end caps, so the crescent silhouettes against the sky from ±Z.
  const lune = new THREE.Shape();
  lune.absarc(0, 0, OUTER, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(C, 0, RHO, 0, TAU, true);
  lune.holes.push(hole);
  const capG = new THREE.ShapeGeometry(lune, 160);
  for (const zc of [-HALF, HALF]) {
    const b0 = sP.length / 3, cp = capG.attributes.position.array, ci = capG.index.array;
    for (let k = 0; k < cp.length; k += 3) { sP.push(cp[k], cp[k + 1], zc); sN.push(0, 0, zc > 0 ? 1 : -1); sI.push(0); }
    for (let k = 0; k < ci.length; k++) sIdx.push(b0 + ci[k]);
  }
  capG.dispose();

  // ---- city geometry (merged, one draw) -----------------------------------------
  const cP = [], cN = [], cL = [], cF = [], cS = [], cK = [];
  const emit = (p, n, l, f, s, k) => {
    cP.push(p[0], p[1], p[2]); cN.push(n[0], n[1], n[2]); cL.push(l[0], l[1], l[2]);
    cF.push(f); cS.push(s); cK.push(k);
  };
  // Face codes: 0 roof, 1 faces along A, 2 faces along B, 3 spire. Kind: 0 solid, 2 bridge, 3 shard.
  function box(o, A, U, B, wa, h, wb, s, kind) {
    const ha = wa / 2, hb = wb / 2;
    const faces = [
      [[0, 1, 0], 0, [[-ha, h, -hb], [ha, h, -hb], [ha, h, hb], [-ha, h, hb]]],
      [[0, -1, 0], 0, [[-ha, 0, -hb], [-ha, 0, hb], [ha, 0, hb], [ha, 0, -hb]]],
      [[1, 0, 0], 1, [[ha, 0, -hb], [ha, h, -hb], [ha, h, hb], [ha, 0, hb]]],
      [[-1, 0, 0], 1, [[-ha, 0, -hb], [-ha, 0, hb], [-ha, h, hb], [-ha, h, -hb]]],
      [[0, 0, 1], 2, [[-ha, 0, hb], [ha, 0, hb], [ha, h, hb], [-ha, h, hb]]],
      [[0, 0, -1], 2, [[-ha, 0, -hb], [-ha, h, -hb], [ha, h, -hb], [ha, 0, -hb]]],
    ];
    for (const [n, f, c] of faces) {
      const nw = lin(n, A, U, B);
      for (const k of [0, 1, 2, 0, 2, 3]) emit(add(o, lin(c[k], A, U, B)), nw, c[k], f, s, kind);
    }
  }
  function spire(o, A, U, B, wa, h, wb, s) {
    const ha = wa / 2, hb = wb / 2;
    const base = [[-ha, 0, -hb], [ha, 0, -hb], [ha, 0, hb], [-ha, 0, hb]], apex = [0, h, 0];
    for (let i = 0; i < 4; i++) {
      const p0 = base[i], p1 = base[(i + 1) % 4];
      let n = unit(cross(sub(p1, p0), sub(apex, p0)));
      const cen = [(p0[0] + p1[0] + apex[0]) / 3, (p0[1] + p1[1] + apex[1]) / 3, (p0[2] + p1[2] + apex[2]) / 3];
      if (dot(n, sub(cen, [0, h * .4, 0])) < 0) n = n.map(v => -v);
      const nw = lin(n, A, U, B);
      for (const q of [p0, p1, apex]) emit(add(o, lin(q, A, U, B)), nw, q, 3, s, 0);
    }
  }
  // A plank across the hollow: flat, width along Z, so from the axis it reads as a thread.
  function bridge(P0, P1, sag) {
    const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2, (P0[2] + P1[2]) / 2];
    const ml = Math.hypot(mid[0], mid[1]) || 1;
    const ctrl = add(mid, [mid[0] / ml * sag * 2, mid[1] / ml * sag * 2, 0]);
    const M = 24, pts = [];
    for (let i = 0; i <= M; i++) {
      const t = i / M, s = 1 - t;
      pts.push([0, 1, 2].map(j => s * s * P0[j] + 2 * s * t * ctrl[j] + t * t * P1[j]));
    }
    if (pts.some(p => Math.hypot(p[0], p[1]) < SAFE)) return false;
    const hw = .17;
    for (let i = 0; i < M; i++) {
      const q0 = pts[i], q1 = pts[i + 1];
      let n = unit(cross(unit(sub(q1, q0)), [0, 0, 1]));
      if (dot(n, [q0[0], q0[1], 0]) < 0) n = n.map(v => -v);
      const c = [[q0, -hw], [q0, hw], [q1, hw], [q1, -hw]];
      for (const idx of [0, 1, 2, 0, 2, 3]) {
        const [q, w] = c[idx];
        emit([q[0], q[1], q[2] + w], n, [0, 0, w], 0, .5, 2);
      }
    }
    return true;
  }
  // The top of a solid must stay outside the core.
  const fits = (o, A, U, B, wa, h, wb) => {
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
      const p = add(o, lin([(i / 2 - .5) * wa, h, (j / 2 - .5) * wb], A, U, B));
      if (Math.hypot(p[0], p[1]) < SAFE) return false;
    }
    return true;
  };

  // Districts: clusters of buildings on the inner wall, denser at their centres.
  const clusters = Array.from({ length: 40 }, () => ({
    a: range(-Math.PI, Math.PI), z: range(-16, 16),
    sa: range(.12, .34), sz: range(1.5, 4.5), amp: range(.6, 1.3),
  }));
  let made = 0;
  for (let tries = 0; made < 2200 && tries < 60000; tries++) {
    const c = clusters[R() * clusters.length | 0];
    const a = c.a + gauss() * c.sa, z = c.z + gauss() * c.sz;
    if (Math.abs(z) > HALF - 2.5) continue;
    const [wx, wy] = innerPt(a, z);
    if (Math.hypot(wx, wy) < 7.2) continue;
    const U = unit([C - wx, -wy, 0]), A = [-U[1], U[0], 0], B = [0, 0, 1];
    const o = [wx - U[0] * .04, wy - U[1] * .04, z];
    const spiry = R() < .14;
    const wa = range(.16, .4), wb = range(.16, .4);
    let h = spiry ? range(1.2, 3.0) : range(.25, 1.4) * c.amp;
    while (h > .15 && !fits(o, A, U, B, wa, h, wb)) h -= .05;
    if (h <= .15) continue;
    if (spiry) spire(o, A, U, B, wa, h, wb, R());
    else box(o, A, U, B, wa, h, wb, R(), 0);
    made++;
  }
  // Broken chunks drifting inside the hollow.
  for (let k = 0, tries = 0; k < 48 && tries < 5000; tries++) {
    const a = range(0, TAU), r = range(6.9, 9.6);
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (Math.hypot(x - C, y) > RHO - 1.2) continue;
    const A = unit([gauss(), gauss(), gauss()]);
    const U = unit(cross(A, [gauss(), gauss(), gauss()]));
    const B = cross(A, U);
    box([x, y, range(-17, 17)], A, U, B, range(.18, .5), range(.18, .5), range(.18, .5), R(), 3);
    k++;
  }
  // Paper-thin bridges across the open hollow, kept outside the core.
  for (let spans = 0, tries = 0; spans < 26 && tries < 400; tries++) {
    const a1 = range(.3, 1.3), a2 = -a1 + gauss() * .08;
    const z1 = range(-15, 15), z2 = clamp(z1 + range(-3, 3), -18, 18);
    if (bridge(innerPt(a1, z1), innerPt(a2, z2), range(.4, 1.1))) spans++;
  }

  const cityGeo = new THREE.BufferGeometry();
  cityGeo.setAttribute('position', new THREE.Float32BufferAttribute(cP, 3));
  cityGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cN, 3));
  cityGeo.setAttribute('aLocal', new THREE.Float32BufferAttribute(cL, 3));
  cityGeo.setAttribute('aFace', new THREE.Float32BufferAttribute(cF, 1));
  cityGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(cS, 1));
  cityGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(cK, 1));

  // ---- waterfalls: sheets that fall inward, away from the wall, i.e. upward ---------
  const wfB = [], wfU = [], wfT = [], wfS = [];
  for (let tries = 0; wfS.length < 16 && tries < 4000; tries++) {
    const a = range(-Math.PI, Math.PI);
    if (Math.cos(a) < -.2) continue;
    const z = range(-16, 16);
    const [wx, wy] = innerPt(a, z);
    if (Math.hypot(wx, wy) < 7.4) continue;
    const U = unit([C - wx, -wy, 0]), A = [-U[1], U[0], 0];
    const hw = range(.5, .95);
    const fitsL = L => [-1, 0, 1].every(s => Math.hypot(wx + U[0] * L + A[0] * hw * s, wy + U[1] * L + A[1] * hw * s) >= SAFE);
    let L = range(2.2, 3.6);
    while (L > .9 && !fitsL(L)) L -= .1;
    if (L <= .9) continue;
    wfB.push(wx - U[0] * .03, wy - U[1] * .03, z);
    wfU.push(U[0] * L, U[1] * L, 0);
    wfT.push(A[0] * hw, A[1] * hw, 0);
    wfS.push(R());
  }
  const wfPlane = new THREE.PlaneGeometry(1, 1, 1, 28);
  const wfGeo = new THREE.InstancedBufferGeometry();
  wfGeo.index = wfPlane.index;
  wfGeo.setAttribute('position', wfPlane.attributes.position);
  wfGeo.setAttribute('uv', wfPlane.attributes.uv);
  wfGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(Float32Array.from(wfB), 3));
  wfGeo.setAttribute('aU', new THREE.InstancedBufferAttribute(Float32Array.from(wfU), 3));
  wfGeo.setAttribute('aT', new THREE.InstancedBufferAttribute(Float32Array.from(wfT), 3));
  wfGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from(wfS), 1));
  wfGeo.instanceCount = wfS.length;

  // ---- motes -----------------------------------------------------------
  const MN = 900, mP = new Float32Array(MN * 3), mSz = new Float32Array(MN), mSd = new Float32Array(MN), mW = new Float32Array(MN);
  for (let i = 0; i < MN; i++) {
    const a = range(0, TAU), r = range(SAFE + .3, 13.6);
    mP.set([r * Math.cos(a), r * Math.sin(a), range(-HALF, HALF)], i * 3);
    mSz[i] = range(.6, 1.6); mSd[i] = R(); mW[i] = R() < .3 ? 1 : 0;
  }
  const motesGeo = new THREE.BufferGeometry();
  motesGeo.setAttribute('position', new THREE.BufferAttribute(mP, 3));
  motesGeo.setAttribute('aSize', new THREE.BufferAttribute(mSz, 1));
  motesGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSd, 1));
  motesGeo.setAttribute('aWarm', new THREE.BufferAttribute(mW, 1));

  // ---- shaders ---------------------------------------------------------------------
  const UNI = {
    uTime: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uAir: { value: 0 }, uEnergy: { value: 0 },
    uPulseZ: { value: 0 }, uPulseAmp: { value: 0 }, uCam: { value: new THREE.Vector3(0, 0, 30) },
    uPresence: { value: 0 },
    uPassage: { value: new THREE.Vector4(0, 0, 0, 0) },   // x frontZ, y halfWidth, z power, w gather
  };
  // Band of the passage cue at local depth z: 0 when there is no cue, 1 at its front.
  const bandGLSL = `
    float passageBand(float z) {return uPassage.z*(1.-smoothstep(0.,max(.001,uPassage.y),abs(z-uPassage.x)));}
  `;
  const COMMON = `
    uniform float uTime, uBass, uMid, uAir, uEnergy, uPulseZ, uPulseAmp;
    uniform vec3 uCam;
    uniform vec4 uPassage;
    uniform float uPresence;
    ${bandGLSL}
    float spin(float z){ return .22*sin(z*.07+uTime*.06) + uBass*.22*sin(z*.11-uTime*.3); }
    vec3 rotZ(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(c*v.x-s*v.y, s*v.x+c*v.y, v.z); }
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vnoise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x), f.y);
    }
    vec3 haze(vec3 c, vec3 p){ float d=length(p-uCam); return mix(c, vec3(.063,.095,.24), 1.-exp(-d*d*.00019)); }
  `;
  const mat = (vs, fs, extra) => new THREE.ShaderMaterial(Object.assign({
    uniforms: UNI, vertexShader: COMMON + vs, fragmentShader: COMMON + fs,
  }, extra));

  const shellMat = mat(`
    attribute float aInner; varying vec3 vW; varying vec3 vN; varying float vIn;
    void main(){
      float a = spin(position.z);
      vec3 p = rotZ(position, a);
      vW = p; vN = rotZ(normal, a); vIn = aInner;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `, `
    varying vec3 vW; varying vec3 vN; varying float vIn;
    void main(){
      vec3 n = normalize(vN);
      vec3 Lt = normalize(vec3(-.45,.8,.4));
      vec3 V = normalize(uCam - vW);
      float dif = .5+.5*dot(n,Lt);
      float rim = pow(1.-abs(dot(n,V)), 2.5);
      float vein = smoothstep(.62,.92, vnoise(vec2(vW.x+vW.z, vW.y)*.8 + vec2(vW.z*.15)));
      vec3 stone = mix(vec3(.02,.05,.13), vec3(.04,.095,.21), vIn);
      vec3 col = stone*(.25+.85*dif);
      float pb = passageBand(vW.z);
      col *= mix(vec3(1.), vec3(.6,.82,1.18), pb*.5);             // cool shadows inside the passage band
      col += vec3(.16,.62,.52)*vein*.22;                          // verdigris veins
      float seam = 1.-smoothstep(0.,.12,abs(vein-.5));
      col += vec3(1.,.72,.32)*seam*pb*1.6;                        // narrow incandescent gold veins
      col += vec3(.62,.82,1.)*rim*.4;                              // pearlescent edge
      col += vec3(1.,.7,.36)*vIn*(.035+.05*uMid);                 // light spilling off the city face
      float pz = uPulseAmp*exp(-pow((vW.z-uPulseZ)/1.8,2.));
      col += vec3(1.,.8,.5)*pz*.5*vIn;
      if(abs(n.z)>.98){
        float arc=atan(vW.y,vW.x);
        float radius=length(vW.xy);
        float filigree=pow(.5+.5*cos(radius*17.+sin(arc*27.)*1.8),9.);
        float inlay=pow(.5+.5*sin(arc*128.+radius*2.),6.);
        col+=vec3(.93,.54,.21)*(.41*filigree+.11*inlay)+vec3(.19,.51,.69)*vein*.43;
      }
      gl_FragColor = vec4(haze(col, vW), 1.);
    }
  `, { side: THREE.DoubleSide });

  const cityMat = mat(`
    attribute vec3 aLocal; attribute float aFace; attribute float aSeed; attribute float aKind;
    varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vF; varying float vS; varying float vK;
    void main(){
      float a = spin(position.z);
      vec3 p = rotZ(position, a);
      vW = p; vN = rotZ(normal, a); vL = aLocal; vF = aFace; vS = aSeed; vK = aKind;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `, `
    varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vF; varying float vS; varying float vK;
    void main(){
      vec3 n = normalize(vN);
      vec3 Lt = normalize(vec3(-.45,.8,.4));
      float dif = .45+.55*max(dot(n,Lt),0.);
      float dist = length(vW-uCam);
      float detail = 1.-smoothstep(14.,42.,dist);
      vec3 col = vec3(.08,.135,.29)*dif;
      float pb = passageBand(vW.z);
      col *= mix(vec3(1.), vec3(.6,.82,1.18), pb*.5);             // cool shadows inside the passage band
      if (vK > 2.5) {                                              // shards: stone with verdigris flecks
        col += vec3(.16,.62,.52)*step(.86,vnoise(vW.xy*9.+vec2(vS*13.)))*.5;
      } else if (vK > 1.5) {                                       // bridges: dark plank, lit edges
        float edgeGlow = smoothstep(.1,.17,abs(vL.z));
        col = vec3(.05,.11,.22)*dif + vec3(.6,.9,1.)*edgeGlow*(1.1+.6*uAir);
      } else if (vF > .5) {                                        // buildings and spires: windows
        vec2 uvw = vF < 1.5 ? vec2(vL.z, vL.y) : (vF < 2.5 ? vec2(vL.x, vL.y) : vec2(vL.x+vL.z, vL.y));
        vec2 g = uvw/vec2(.115,.145);
        vec2 cell = floor(g), f = fract(g);
        // At a distance a window spans less than one pixel. Conserve its
        // average luminance instead of switching it on and off as we move.
        vec2 pixel=max(fwidth(g),vec2(.01));
        vec2 panes=1.-smoothstep(vec2(.28)-pixel*.5,vec2(.28)+pixel*.5,abs(f-.5));
        float frame=panes.x*panes.y;
        detail*=1.-smoothstep(.5,1.4,max(pixel.x,pixel.y));
        float h = hash(cell + vec2(vS*31.7));
        float on = mix(.37+.19*uMid,smoothstep(h-.06,h+.06,.48+.25*uMid+.14*uEnergy),detail);
        on = mix(on, mix(.9,step(h,.92),detail), pb);                  // windows wake in the passage band
        float flick = .85+.15*sin(uTime*.9+h*40.);
        float ledge = step(.94, fract(vL.y/.26));
        vec3 lamp = vec3(1.,.66,.3)*(1.6+1.4*uEnergy);
        // Let the district go quiet around the swimmers. Only windows
        // crossing the front brighten, leaving two distinct silhouettes.
        float district = 1. - .68*uPresence + 1.45*pb;
        col += lamp*district*on*flick*(frame*detail*1.1 + .34*(1.-detail));
        col += vec3(.04,.08,.14)*ledge;
      } else {
        col += vec3(.45,.7,.95)*.05;                               // roofs catch a little pearl
      }
      float pz = uPulseAmp*exp(-pow((vW.z-uPulseZ)/1.8,2.));
      col += vec3(1.,.74,.4)*pz*(vK < .5 ? .9 : .3);
      gl_FragColor = vec4(haze(col, vW), 1.);
    }
  `, { side: THREE.DoubleSide });

  const wfMat = mat(`
    attribute vec3 aBase; attribute vec3 aU; attribute vec3 aT; attribute float aSeed;
    varying vec2 vUv; varying float vSeed; varying vec3 vW;
    void main(){
      vUv = uv; vSeed = aSeed;
      vec3 p = aBase + aU*uv.y + aT*(uv.x*2.-1.);
      p += normalize(aT)*sin(uv.y*5.+uTime*2.5+aSeed*9.)*.05;
      p = rotZ(p, spin(p.z));
      vW = p;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `, `
    varying vec2 vUv; varying float vSeed; varying vec3 vW;
    void main(){
      float swirl=vnoise(vec2(vUv.x*4.+vSeed*19.,vUv.y*6.-uTime*.68));
      float strand = .5+.5*sin(vUv.x*17.+vSeed*11.+swirl*3.6);
      float flow = fract(vUv.y*2.2 - uTime*.7 + vSeed);   // streaks move toward +u: upward
      float body = (.13+.7*strand)*(.19+swirl*.85)*(.36+.4*flow);
      float edgeFade = smoothstep(0.,.18,vUv.x)*(1.-smoothstep(.82,1.,vUv.x));
      float lip = exp(-vUv.y*7.)*(.6+.4*sin(vUv.x*20.));
      float fade = smoothstep(0.,.1,vUv.y)*(1.-smoothstep(.8,1.,vUv.y));
      vec3 ice = vec3(.6,.9,1.), gold = vec3(1.,.7,.35), verd = vec3(.25,.85,.7);
      vec3 col = (mix(verd, ice, strand)*body*(.9+.9*uAir) + gold*lip*1.4) * edgeFade * fade * (1.+uEnergy);
      float pb = passageBand(vW.z);
      col *= mix(vec3(1.), vec3(.6,.82,1.18), pb*.5);             // cool shadows inside the passage band
      col *= 1. - .42*uPresence;
      col += vec3(1.,.72,.36)*pb*(.55*lip+.3*strand)*edgeFade*fade*(1.+uEnergy);   // gold echo in the threads
      col += vec3(1.,.8,.5)*uPulseAmp*exp(-pow((vW.z-uPulseZ)/1.8,2.))*.3;
      gl_FragColor = vec4(haze(col, vW), 1.);
    }
  `, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  const moteMat = mat(`
    attribute float aSize; attribute float aSeed; attribute float aWarm;
    varying float vA; varying float vWarm;
    void main(){
      vec3 p = position;
      float r = length(p.xy), an = atan(p.y,p.x) + uTime*(.012+.02*aSeed);
      p.xy = r*vec2(cos(an),sin(an));                              // swirl keeps radius, so the core stays open
      p.z = mod(p.z + uTime*(.5+.9*aSeed) + 22., 44.) - 22.;
      float shimmer = .5+.5*sin(uTime*(.4+aSeed*2.)+aSeed*60.);
      vA = (1.-smoothstep(15.,22.,abs(p.z)))*(.2+.8*shimmer)*(.6+.8*uAir);
      vWarm = aWarm;
      vec4 mv = modelViewMatrix*vec4(p,1.);
      gl_PointSize = aSize*(42./-mv.z);
      gl_Position = projectionMatrix*mv;
    }
  `, `
    varying float vA; varying float vWarm;
    void main(){
      float d = length(gl_PointCoord-.5);
      float a = smoothstep(.5,0.,d)*vA;
      vec3 col = mix(vec3(.65,.88,1.), vec3(1.,.72,.36), vWarm);
      gl_FragColor = vec4(col*a*(1.+uAir), 1.);
    }
  `, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

  // ---- meshes: six draws in total ----------------------------------------------------
  const shell = new THREE.Mesh(shellGeo(), shellMat);
  const city = new THREE.Mesh(cityGeo, cityMat);
  const waterfalls = new THREE.Mesh(wfGeo, wfMat);
  const motes = new THREE.Points(motesGeo, moteMat);
  shell.renderOrder = 0; city.renderOrder = 0;
  waterfalls.renderOrder = 1; motes.renderOrder = 2;
  for (const m of [shell, city, waterfalls, motes]) { m.frustumCulled = false; parent.add(m); }
  // Optional: a separately authored passage school. Absent, the palace is unchanged.
  const school = window.makePassageSchool?.(THREE, parent, UNI, bandGLSL, seed);

  function shellGeo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sP, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(sN, 3));
    g.setAttribute('aInner', new THREE.Float32BufferAttribute(sI, 1));
    g.setIndex(sIdx);
    return g;
  }

  // ---- per-frame --------------------------------------------------------------------
  let lastP = 0, prepared = false, pT = -1e9, pZ = 0, pAmp = 0;
  function update(t, music, cameraLocal, passage = null, tier = 2) {
    const drives = music?.drives;
    UNI.uTime.value = t;
    UNI.uBass.value = clamp(drives?.["palace.turbulence"]?.value || 0);
    UNI.uMid.value = clamp(drives?.["palace.color"]?.value || 0);
    UNI.uAir.value = clamp(drives?.["palace.sparkle"]?.value || 0);
    UNI.uEnergy.value = clamp(drives?.["palace.brightness"]?.value || 0);
    if (cameraLocal) UNI.uCam.value.copy(cameraLocal);
    // Missing fields default to 0, so no passage gives an all-zero cue and exact base colours.
    UNI.uPassage.value.set(passage?.frontZ ?? 0, passage?.halfWidth ?? 0, passage?.power ?? 0, passage?.gather ?? 0);
    // An onset is an event in space: a band of light starts at the camera's depth and travels down the palace.
    const event=drives?.palace, p=clamp(event?.strength || 0);
    if(event?.source?.startsWith("live.")){
      // A landmark can be inactive between calls. Compatibility uses
      // the last amplitude this body actually saw, not a global edge.
      if(!prepared && p>.5 && lastP<=.5 && t-pT>.35){
        pT=t; pZ=clamp(cameraLocal ? cameraLocal.z : 0,-HALF,HALF); pAmp=p;
      }
      lastP=p; prepared=false;
    }else if(event?.source){
      if(event.fresh){pT=t-event.since/1000; pZ=clamp(cameraLocal ? cameraLocal.z : 0,-HALF,HALF); pAmp=p;}
      prepared=true;
    }
    const age = Math.max(0, t - pT);
    // The passage cue takes over from the camera-depth pulse while it runs.
    UNI.uPresence.value=passage?.presence ?? 0;
    const quiet = 1 - UNI.uPresence.value;
    UNI.uPulseAmp.value = pAmp * Math.exp(-age * 1.5) * quiet;
    UNI.uPulseZ.value = pZ - age * 10;
    if (school) {
      school.mesh.visible = UNI.uPresence.value > 0;
      school.mesh.geometry.instanceCount = tier === 0 ? 48 : 128;
    }
  }
  update.dispose = () => {
    school?.dispose();
    for (const m of [shell, city, waterfalls, motes]) {
      parent.remove(m); m.geometry.dispose(); m.material.dispose();
    }
  };
  return update;
};
