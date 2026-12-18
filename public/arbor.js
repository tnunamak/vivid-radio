/* Arbor: an immense bonsai shaped by a hurricane, growing from a floating obsidian island.
 *
 * window.makeArbor(THREE, parent, seed) builds everything under `parent`, a THREE.Group
 * whose origin is the centre of the tree. It returns
 *   update(t, music, cameraLocal)
 * t: seconds. music: named drives, smoothed 0..1.
 * cameraLocal: THREE.Vector3, camera position relative to parent.
 *
 * Units: the tree runs from y = -10 (underside of the island) to y = +10 (crown top).
 * The crown leans about 9 units downwind, toward +x.
 *
 * Draw calls (eight, each a single Mesh):
 *   aura        additive halo behind the crown, lapis vortex, always behind the tree
 *   island      obsidian lathe, glassy noise normals, bobs slowly
 *   wood        ~470 tapered branches from trunk to twig, CPU-built; sap light climbs them
 *   blossoms    ~2.5k cherry petals, instanced cut-out billboards on the twig ends
 *   wisteria    ~1k soft additive blossoms in 16 hanging strands
 *   lanterns    ~90 star-shaped lantern fruit, instanced
 *   lightning   8 ribbon paths: 3 across the island roots, 5 up to twigs
 *   streaks     ~260 wind streaks spiralling up around the tree
 *
 * One function, gust(), moves every vertex in the shader, so wood, lightning and the
 * hanging parts stay attached while the whole crown moves in one current.
 *
 * Music mapping. Every input moves smoothly except pulse:
 *   bass    speeds the current; gusts reach further up the tree
 *   mid     speeds the lightning packets and lifts the blossom light
 *   air     twinkles the lanterns and shimmers the wisteria
 *   energy  brightens the sap, the streaks and the aura
 *   arbor   a named event sends one front from roots to crown
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const ROOT_Y = -8.5; // trunk base, buried in the island so its bob never shows a gap

  // Shared GLSL: noise, the billboard basis, height, and the one current.
  const PACKET_TRAVEL_MS = 950; // Almost two beats at 120 BPM.
  const PACKET_LAND_FRACTION = .15; // Settle over the final part of the crossing.
  const PACKET_WIDTH = .085;   // Root-to-crown fraction, wider than the ambient spark.
  const PACKET_GAIN = 2.2;     // Center exceeds the unchanged ambient spark at full strength.

  const COMMON = `
    uniform float uTime, uFlow, uLight, uBass, uMid, uAir, uEnergy, uClimb, uPacketStrength, uWindTravel;
    uniform vec3 uView;
    float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    float vnoise(vec3 x){
      vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      float a=mix(mix(h31(i),h31(i+vec3(1.,0.,0.)),f.x), mix(h31(i+vec3(0.,1.,0.)),h31(i+vec3(1.,1.,0.)),f.x), f.y);
      float b=mix(mix(h31(i+vec3(0.,0.,1.)),h31(i+vec3(1.,0.,1.)),f.x), mix(h31(i+vec3(0.,1.,1.)),h31(i+vec3(1.,1.,1.)),f.x), f.y);
      return mix(a,b,f.z);
    }
    float fbm(vec3 p){
      float s=0., a=.5;
      for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; }
      return s;
    }
    vec3 rightOf(vec3 v){ return normalize(cross(abs(v.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.), v)); }
    float heightOf(float y){ return clamp((y+8.)/18., 0., 1.); }
    // The one current. A gust climbs from the roots, strongest toward the crown and
    // stronger with bass. Each vertex passes its own rest position, so neighbours agree.
    vec3 gust(vec3 p, float flex){
      float h = heightOf(p.y);
      float g = .62 + .38*sin(uFlow*.9 - h*2.6 + .6*sin(uFlow*.37 + p.z*.2));
      float amt = h*h*flex*(.55 + .9*uBass);
      vec3 off = vec3(1., .05, .28)*amt*g*1.25;
      off.z += amt*.3*sin(uFlow*1.7 + p.x*.9 + p.y*.6);
      off.y += amt*.1*sin(uFlow*1.1 + p.x*.5);
      return off;
    }
  `;

  function seedOf(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    let h = 2166136261;
    const s = String(v == null ? 0 : v);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // mulberry32: one seed always grows the same tree.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const unit = (x) => (x > 0 ? (x < 1 ? x : 1) : 0); // NaN and negatives map to 0

  window.makeArbor = function makeArbor(THREE, parent, seed) {
    const rand = rng(seedOf(seed));
    const between = (a, b) => a + (b - a) * rand();
    const V = THREE.Vector3;
    const WIND = new V(1, 0.1, 0.12).normalize();
    const UPV = new V(0, 1, 0);

    // One uniform table shared by every material. update() writes it once per frame.
    const U = {
      uTime: { value: 0 }, uFlow: { value: 0 }, uLight: { value: 0 }, uBass: { value: 0 },
      uMid: { value: 0 }, uAir: { value: 0 }, uEnergy: { value: 0 }, uClimb: { value: 0 }, uPacketStrength: { value: 0 },
      uWindTravel: { value: 0 },
      uView: { value: new V(0, 0, 1) },
    };

    const shader = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({
      uniforms: U,
      vertexShader: COMMON + vertexShader,
      fragmentShader: COMMON + fragmentShader,
    }, extra || {}));

    // Vertices are placed in the shader, so the CPU-side bounds would be wrong.
    const add = (geometry, material, renderOrder) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      parent.add(mesh);
      return mesh;
    };

    const quad = new THREE.PlaneGeometry(1, 1, 1, 1);
    const instanced = (count, attrs) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(quad.index);
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('uv', quad.attributes.uv);
      for (const a of attrs) g.setAttribute(a.name, new THREE.InstancedBufferAttribute(a.data, a.size));
      g.instanceCount = count;
      return g;
    };

    const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

    // Index winding: flip each triangle whose normal disagrees with the per-vertex outward hint.
    function orient(index, pos, hint) {
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
        const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * hint[a] + ny * hint[a + 1] + nz * hint[a + 2] < 0) {
          const s = index[t + 1]; index[t + 1] = index[t + 2]; index[t + 2] = s;
        }
      }
    }

    // ---- 1. Skeleton: one recursive pass grows every branch. ----------------------------
    // Each branch is a curving polyline. The gale turns growth toward +x, and children
    // leave their parent alternately on either side, so the limbs sweep apart.
    const branches = [];
    const LEN = [9.0, 6.0, 4.0, 2.5, 1.7, 1.1];
    const KIDS = [
      [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
      [0.35, 0.6, 0.85],
      [0.4, 0.7, 0.95],
      [0.5, 0.9],
      [0.6, 0.95],
    ];

    function grow(p0, d0, depth, r0, parentBranch) {
      const len = LEN[depth] * (depth ? between(0.8, 1.2) : 1);
      const K = depth === 0 ? 18 : depth < 3 ? 10 : 6;
      const ds = len / K;
      const b = {
        depth, parent: parentBranch, seed: rand(), pts: [], rad: [],
        axis: new V(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(),
      };
      branches.push(b);
      const d = d0.clone().normalize();
      const p = p0.clone();
      const sweep = depth === 0 ? 0.05 : 0.1;
      const curl = (depth === 0 ? 0.1 : 0.16) * (rand() < 0.5 ? -1 : 1);
      for (let k = 0; k <= K; k++) {
        const f = k / K;
        b.pts.push(p.clone());
        b.rad.push(Math.max(0.03, r0 * (1 - 0.75 * f)));
        if (k === K) break;
        const turn = WIND.clone().multiplyScalar(sweep)
          .addScaledVector(UPV, depth ? 0.12 + 0.12 * f : 0.04)
          .addScaledVector(new V().crossVectors(d, b.axis).normalize(), curl * (0.4 + f));
        d.addScaledVector(turn, ds).normalize();
        p.addScaledVector(d, ds);
      }
      if (depth < 5) {
        KIDS[depth].forEach((fr, c) => {
          const k = Math.min(K - 1, Math.round(fr * K));
          const t = b.pts[k + 1].clone().sub(b.pts[Math.max(0, k - 1)]).normalize();
          const side = new V().crossVectors(t, WIND).normalize();
          const sgn = c % 2 ? 1 : -1;
          const a = between(0.45, 0.8);
          const dir = t.clone().multiplyScalar(Math.cos(a))
            .addScaledVector(side, sgn * Math.sin(a))
            .addScaledVector(WIND, 0.2);
          grow(b.pts[k], dir, depth + 1, Math.max(0.03, b.rad[k] * 0.7), b);
        });
      }
      return b;
    }
    grow(new V(0, ROOT_Y, 0), new V(0.06, 1, 0), 0, 1.2, null);
    // Centre the skeleton horizontally on the origin, so the island sits under a balanced crown.
    {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const b of branches) for (const p of b.pts) {
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
        z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
      }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      for (const b of branches) for (const p of b.pts) { p.x -= cx; p.z -= cz; }
    }

    // ---- 2. Island: obsidian lathe, top dome over a tapering underside. -----------------
    const island = (() => {
      const AN = 64;
      const rimR = 5.3;
      const ph = [between(0, TAU), between(0, TAU)];
      const rimAt = (a) => rimR * (1 + 0.08 * Math.sin(3 * a + ph[0]) + 0.06 * Math.sin(5 * a + ph[1]) + 0.03 * Math.sin(9 * a + 1.7));
      // Each profile entry is [fraction of rim radius, height]. Top first, then underside.
      const prof = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4; prof.push([t, -8.2 + 0.6 * (1 - t * t)]); }
      for (let i = 1; i <= 8; i++) { const u = i / 8; prof.push([Math.pow(1 - u, 1.1), -8.2 - 1.8 * Math.pow(u, 0.85)]); }
      const pos = [];
      prof.forEach(([fr, y], k) => {
        for (let j = 0; j <= AN; j++) {
          const a = (j / AN) * TAU;
          const rr = fr * rimAt(a);
          const jag = k > 4 ? 0.2 * Math.sin(4 * a + 2.1 * k) : 0.05 * Math.sin(3 * a + k);
          pos.push(Math.cos(a) * rr, y + jag, Math.sin(a) * rr);
        }
      });
      const idx = [];
      for (let k = 0; k < prof.length - 1; k++) for (let j = 0; j < AN; j++) {
        const a = k * (AN + 1) + j, c = a + AN + 1;
        idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
      const hint = new Float32Array(pos.length);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1] + 9, z = pos[i + 2];
        const l = Math.hypot(x, y, z) || 1;
        hint[i] = x / l; hint[i + 1] = y / l; hint[i + 2] = z / l;
      }
      orient(idx, pos, hint);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    })();

    add(island, shader(`
      varying vec3 vN, vP;
      void main(){
        vec3 p = position;
        p.y += .12*sin(uTime*.35);
        p.x += .05*sin(uTime*.23 + 1.);
        vP = p; vN = normal;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `, `
      varying vec3 vN, vP;
      void main(){
        vec3 V = normalize(uView);
        vec3 q = vP*.8;
        vec3 wob = vec3(fbm(q), fbm(q+7.1), fbm(q+13.7)) - .5;
        vec3 n = normalize(normalize(vN) + .55*wob);   // glassy conchoidal ripples
        float fres = pow(1.-max(dot(n,V),0.), 4.);
        vec3 L = normalize(vec3(-.5,.8,.4));
        float key = max(dot(n,L),0.);
        vec3 refl = mix(vec3(.04,.1,.32), vec3(.55,.88,1.3), smoothstep(-.6,.8,n.y));
        vec3 spec = vec3(1.,.6,.26)*pow(max(dot(reflect(-L,n),V),0.),32.);
        // Luminous fracture lines: thin ice-blue veins where the noise crosses its middle.
        float vein = 1. - smoothstep(0., .014, abs(fbm(vP*1.1 + 3.1) - .5));
        vec3 col = vec3(.008,.01,.02) + vec3(.02,.03,.07)*key + refl*fres*.2 + spec*1.4
                 + vec3(.45,.8,1.5)*vein*(.05 + .12*uAir);
        gl_FragColor = vec4(col, 1.);
      }
    `), 0);

    // ---- 3. Wood: tapered tubes for every branch, one mesh. ----------------------------
    const wp = [], wn = [], wf = [], ws = [], wi = [];
    for (const b of branches) {
      const n = b.pts.length, S = b.depth === 0 ? 10 : 6, base = wp.length / 3;
      const flex = 0.35 + 0.65 * b.depth / 5;
      for (let i = 0; i < n; i++) {
        const p = b.pts[i];
        const T = b.pts[Math.min(n - 1, i + 1)].clone().sub(b.pts[Math.max(0, i - 1)]).normalize();
        const ref = Math.abs(T.y) < 0.9 ? UPV : WIND;
        const N = new V().crossVectors(T, ref).normalize();
        const Bv = new V().crossVectors(T, N).normalize();
        for (let j = 0; j <= S; j++) {
          const a = (j / S) * TAU;
          const nrm = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(Bv, Math.sin(a));
          const q = p.clone().addScaledVector(nrm, b.rad[i]);
          wp.push(q.x, q.y, q.z);
          wn.push(nrm.x, nrm.y, nrm.z);
          wf.push(flex);
          ws.push(b.seed);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) {
        const a = base + i * (S + 1) + j, c = a + S + 1;
        wi.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
    orient(wi, wp, wn);
    const woodGeo = new THREE.BufferGeometry();
    woodGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    woodGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3));
    woodGeo.setAttribute('aF', new THREE.Float32BufferAttribute(wf, 1));
    woodGeo.setAttribute('aS', new THREE.Float32BufferAttribute(ws, 1));
    woodGeo.setIndex(wi);

    add(woodGeo, shader(`
      attribute float aF, aS;
      varying float vH, vS;
      varying vec3 vN, vP;
      void main(){
        vec3 p = position + gust(position, aF);
        vH = heightOf(position.y); vS = aS; vN = normal; vP = p;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `, `
      varying float vH, vS;
      varying vec3 vN, vP;
      void main(){
        vec3 n = normalize(vN);
        vec3 V = normalize(uView);
        float fres = pow(1.-abs(dot(n,V)), 2.5);
        vec3 L = normalize(vec3(-.45,.75,.5));
        float key = max(dot(n,L),0.);
        vec3 wood = mix(vec3(.012,.018,.055), vec3(.04,.05,.13), key);
        // Sap: a band of light climbs each limb, out of phase by branch.
        float band = .5 + .5*sin(vH*20. - uFlow*2.4 + vS*6.2831853);
        float sap = pow(band, 7.)*(.25 + .9*uEnergy)*(.4 + .6*uMid);
        vec3 sapCol = mix(vec3(.45,.9,1.5), vec3(1.2,.55,.7), smoothstep(.45,1.,vH));
        vec3 warm = vec3(1.,.55,.2)*exp(-vH*7.)*.35;          // warmth from the island
        vec3 rim = vec3(.5,.85,1.45)*fres*(.3 + .4*uAir);       // silhouette light
        vec3 col = wood + sapCol*sap + rim + warm;
        gl_FragColor = vec4(col, 1.);
      }
    `), 1);

    // ---- 4. Blossoms: cherry petals on the twig ends. ----------------------------------
    const bp = [], bs = [];
    for (const b of branches) {
      if (b.depth < 3) continue;
      const n = b.pts.length;
      const M = b.depth === 3 ? 2 : b.depth === 4 ? 4 : 6;
      const reach = b.depth === 3 ? 0.9 : 0.6;
      for (let m = 0; m < M; m++) {
        const i = Math.floor(between(0.35, 1) * (n - 1));
        const o = new V(between(-1, 1), between(-0.6, 1), between(-1, 1)).normalize()
          .multiplyScalar(between(0.2, reach));
        const q = b.pts[i].clone().add(o);
        bp.push(q.x, q.y, q.z);
        bs.push(between(0.16, 0.26), rand(), rand());
      }
    }
    const blossomGeo = instanced(bp.length / 3, [
      { name: 'aPos', size: 3, data: new Float32Array(bp) },
      { name: 'aSz', size: 3, data: new Float32Array(bs) },
    ]);

    add(blossomGeo, shader(`
      attribute vec3 aPos, aSz;
      varying vec2 vK;
      varying float vSeed, vTone, vH;
      void main(){
        vec3 c = aPos + gust(aPos, .9);
        vec3 V = normalize(uView), R = rightOf(V), Up = cross(V, R);
        float rot = aSz.y*6.2831853 + .35*sin(uFlow*1.2 + aSz.y*9.);
        vec2 k = mat2(cos(rot), sin(rot), -sin(rot), cos(rot))*(uv*2.-1.);
        float s = aSz.x*(1. + .1*uEnergy);
        vK = k; vSeed = aSz.y; vTone = aSz.z; vH = heightOf(aPos.y);
        vec3 P = c + (R*k.x + Up*k.y)*s;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(P,1.);
      }
    `, `
      varying vec2 vK;
      varying float vSeed, vTone, vH;
      void main(){
        float r = length(vK);
        float lobe = .5 + .5*cos(5.*atan(vK.y, vK.x) + vSeed*6.2831853);
        float edge = .7 + .14*lobe;
        if (r > edge) discard;
        float dome = 1. - r/edge;
        vec3 cherry = vec3(1.,.48,.66), pale = vec3(1.,.84,.6), ice = vec3(.7,.9,1.3);
        float tone = clamp(vTone*.45 + vH*.7 + uMid*.1 - .15, 0., 1.);
        vec3 col = mix(cherry, pale, tone);
        col = mix(col, ice, smoothstep(.8,1.,r/edge)*.25);  // the rim catches cold light
        col *= .42 + .55*dome + .15*uMid;
        col *= .9 + .25*uEnergy;
        gl_FragColor = vec4(col, 1.);
      }
    `, { side: THREE.DoubleSide }), 2);

    // ---- 5. Wisteria: hanging strands of soft additive blossom. -----------------------
    const wisP = [], wisD = [];
    const wisAnchors = branches.filter((b) => (b.depth === 3 || b.depth === 4) && b.pts[b.pts.length - 1].y > 0.5);
    for (let i = wisAnchors.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [wisAnchors[i], wisAnchors[j]] = [wisAnchors[j], wisAnchors[i]];
    }
    for (const b of wisAnchors.slice(0, 26)) {
      const tip = b.pts[b.pts.length - 1];
      const len = between(4.0, 6.5);
      const strand = rand();
      for (let layer = 0; layer < 3; layer++) {
        const jx = between(-0.3, 0.3), jz = between(-0.3, 0.3);
        for (let i = 0; i < 30; i++) {
          const u = i / 29;
          const x = tip.x + jx + WIND.x * 0.12 * len * u * u;
          const y = tip.y - len * u;
          const z = tip.z + jz + WIND.z * 0.12 * len * u * u;
          wisP.push(x, y, z);
          wisD.push(u, len, strand + layer * 0.37);
        }
      }
    }
    const wisteriaGeo = instanced(wisP.length / 3, [
      { name: 'aPos', size: 3, data: new Float32Array(wisP) },
      { name: 'aData', size: 3, data: new Float32Array(wisD) },
    ]);

    add(wisteriaGeo, shader(`
      attribute vec3 aPos, aData;
      varying vec2 vK;
      varying float vU, vSeed;
      void main(){
        vec3 c = aPos + gust(aPos, .7 + .5*aData.x);
        // Each strand streams sideways and ripples down its length.
        c += vec3(1.,0.,.3)*aData.x*aData.x*aData.y*.12*sin(uFlow*1.3 - aData.x*5. + aData.z*6.2831853);
        vec3 V = normalize(uView), R = rightOf(V), Up = cross(V, R);
        float rot = aData.z*6.2831853 + .3*sin(uFlow*.9 + aData.z*12.);
        vec2 k = mat2(cos(rot), sin(rot), -sin(rot), cos(rot))*(uv*2.-1.);
        float s = .18 + .1*fract(aData.z*13.7);
        vK = k; vU = aData.x; vSeed = aData.z;
        vec3 P = c + (R*k.x + Up*k.y)*s;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(P,1.);
      }
    `, `
      varying vec2 vK;
      varying float vU, vSeed;
      void main(){
        float r = length(vK);
        float lobe = .5 + .5*cos(5.*atan(vK.y, vK.x) + vSeed*6.2831853);
        float edge = .5 + .42*lobe;
        float a = 1. - smoothstep(edge*.3, edge, r);
        if (a < .01) discard;
        vec3 ice = vec3(.5,.86,1.45), cherry = vec3(1.,.5,.78), amber = vec3(1.2,.8,.4);
        vec3 col = mix(ice, cherry, smoothstep(.1,.9,vU));
        col = mix(col, amber, smoothstep(.9,1.,vU)*.5*uAir);
        float bright = .7 + .3*sin(uFlow*1.1 - vU*5. + vSeed*6.2831853) + .35*uMid;
        gl_FragColor = vec4(col*bright*a*(.34 + .25*uEnergy), 1.);
      }
    `, ADD), 4);

    // ---- 6. Lanterns: star-shaped fruit hanging from the twigs. -----------------------
    const lanP = [], lanS = [];
    const twigs = branches.filter((b) => b.depth === 5);
    for (let i = 0; i < 120; i++) {
      const b = twigs[Math.floor(rand() * twigs.length)];
      const tip = b.pts[b.pts.length - 1];
      lanP.push(tip.x + between(-0.3, 0.3), tip.y - between(0.5, 1.2), tip.z + between(-0.3, 0.3));
      lanS.push(between(0.26, 0.4), rand(), rand());
    }
    const lanternGeo = instanced(lanP.length / 3, [
      { name: 'aPos', size: 3, data: new Float32Array(lanP) },
      { name: 'aSz', size: 3, data: new Float32Array(lanS) },
    ]);

    add(lanternGeo, shader(`
      attribute vec3 aPos, aSz;
      varying vec2 vK;
      varying float vSeed, vTone;
      void main(){
        vec3 c = aPos + gust(aPos, 1.2);
        vec3 V = normalize(uView), R = rightOf(V), Up = cross(V, R);
        vec2 k = uv*2.-1.;
        float s = aSz.x*(1. + .15*uEnergy);
        vK = k; vSeed = aSz.y; vTone = aSz.z;
        vec3 P = c + (R*k.x + Up*k.y)*s;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(P,1.);
      }
    `, `
      varying vec2 vK;
      varying float vSeed, vTone;
      void main(){
        float r = length(vK);
        float core = exp(-r*r*40.);
        float halo = exp(-r*r*4.);
        float spike = max(0., 1. - abs(vK.x)*6.)*max(0., 1. - abs(vK.y)*.8)
                    + max(0., 1. - abs(vK.y)*6.)*max(0., 1. - abs(vK.x)*.8);
        spike *= exp(-r*1.5)*.5;
        float tw = .7 + .3*sin(uTime*(1.4 + vSeed*2.) + vSeed*40.) + .3*uAir;
        vec3 amber = vec3(1.55,.92,.36), ice = vec3(.6,.92,1.6);
        vec3 tint = mix(ice, amber, vTone);
        vec3 col = tint*(halo*.55 + spike*1.3)*tw + vec3(1.8,1.7,1.4)*core*(.8 + .5*uEnergy);
        gl_FragColor = vec4(col, 1.);
      }
    `, ADD), 5);

    // ---- 7. Lightning: ribbons from the roots up through the trunk to the twigs. -----
    // Each path is a zigzag centreline. Ribbons are offset outward from the wood surface
    // and face the camera in the shader.
    const chainTo = (b) => { const out = []; for (let x = b; x; x = x.parent) out.unshift(x); return out; };
    const pathFrom = (chain, lead) => {
      const P = [], R = [], F = [];
      for (const q of lead) { P.push(q.p); R.push(q.r); F.push(q.f); }
      chain.forEach((b, bi) => {
        b.pts.forEach((p, i) => {
          if (bi > 0 && i === 0) return; // the junction point is already in the list
          P.push(p); R.push(b.rad[i]); F.push(0.35 + 0.65 * b.depth / 5);
        });
      });
      const Q = [], QR = [], QF = [];
      for (let i = 0; i < P.length - 1; i++) {
        Q.push(P[i]); QR.push(R[i]); QF.push(F[i]);
        for (let s = 1; s <= 2; s++) {
          const t = s / 3;
          const q = P[i].clone().lerp(P[i + 1], t)
            .add(new V(between(-1, 1), between(-1, 1), between(-1, 1)).normalize().multiplyScalar(0.06));
          Q.push(q); QR.push(R[i] + (R[i + 1] - R[i]) * t); QF.push(F[i]);
        }
      }
      Q.push(P[P.length - 1]); QR.push(R[R.length - 1]); QF.push(F[F.length - 1]);
      return { P: Q, R: QR, F: QF, seed: rand() };
    };
    const paths = [];
    for (let r = 0; r < 3; r++) {
      const phi = between(0, TAU), rr = between(3.2, 4.4);
      const base = branches[0].pts[0];
      const lead = [
        { p: new V(Math.cos(phi) * rr, -8.05, Math.sin(phi) * rr), r: 0.05, f: 0.35 },
        { p: new V(base.x, -8.1, base.z), r: 0.05, f: 0.35 },
      ];
      paths.push(pathFrom(chainTo(twigs[Math.floor(rand() * twigs.length)]), lead));
    }
    for (let r = 0; r < 5; r++) {
      paths.push(pathFrom(chainTo(twigs[Math.floor(rand() * twigs.length)]), []));
    }
    const lp = [], lSide = [], lT = [], lSeed = [], lF = [], lTan = [], lidx = [];
    for (const path of paths) {
      const base = lp.length / 3;
      const M = path.P.length;
      let theta = rand() * TAU;
      for (let j = 0; j < M; j++) {
        const P = path.P[j];
        const T = path.P[Math.min(M - 1, j + 1)].clone().sub(path.P[Math.max(0, j - 1)]).normalize();
        theta += (rand() - 0.5) * 1.3;
        const ref = Math.abs(T.y) < 0.9 ? UPV : WIND;
        const N = new V().crossVectors(T, ref).normalize();
        const Bv = new V().crossVectors(T, N).normalize();
        const off = N.clone().multiplyScalar(Math.cos(theta)).addScaledVector(Bv, Math.sin(theta))
          .multiplyScalar(path.R[j] * 1.08 + 0.03);
        const c = P.clone().add(off);
        for (const side of [-1, 1]) {
          lp.push(c.x, c.y, c.z);
          lSide.push(side);
          lT.push(j / (M - 1));
          lSeed.push(path.seed);
          lF.push(path.F[j]);
          lTan.push(T.x, T.y, T.z);
        }
      }
      for (let j = 0; j < M - 1; j++) {
        const v = base + 2 * j;
        lidx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
    const lightningGeo = new THREE.BufferGeometry();
    lightningGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lightningGeo.setAttribute('aSide', new THREE.Float32BufferAttribute(lSide, 1));
    lightningGeo.setAttribute('aT', new THREE.Float32BufferAttribute(lT, 1));
    lightningGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(lSeed, 1));
    lightningGeo.setAttribute('aF', new THREE.Float32BufferAttribute(lF, 1));
    lightningGeo.setAttribute('aTan', new THREE.Float32BufferAttribute(lTan, 3));
    lightningGeo.setIndex(lidx);

    add(lightningGeo, shader(`
      attribute float aSide, aT, aSeed, aF;
      attribute vec3 aTan;
      varying float vT, vSeed, vSide;
      void main(){
        vec3 c = position + gust(position, aF);
        vec3 V = normalize(uView);
        vec3 R = normalize(cross(aTan, V));
        float w = mix(.075, .03, aT)*(.7 + .5*uEnergy);
        vT = aT; vSeed = aSeed; vSide = aSide;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(c + R*aSide*w, 1.);
      }
    `, `
      varying float vT, vSeed, vSide;
      void main(){
        // One packet climbs each path from the roots to the twigs; mid sets its speed.
        float q = fract(vSeed + uLight*.2);
        float d = abs(vT - q); d = min(d, 1. - d);
        float packet = exp(-d*d*260.);
        float fl = .6 + .4*sin(uTime*(17. + vSeed*9.) + vT*40.);
        float gap = (vT - uClimb)/${PACKET_WIDTH};
        float swept = exp(-gap*gap)*uPacketStrength;
        float b = (.08 + .05*fl + packet*1.6)*fl + swept*${PACKET_GAIN};
        vec3 col = mix(vec3(.6,.9,1.6), vec3(1.5,1.6,2.), max(packet,swept))*b;
        gl_FragColor = vec4(col*(1. - .45*abs(vSide)), 1.);
      }
    `, ADD), 6);

    // ---- 8. Streaks: wind bands spiralling up around the tree. ------------------------
    const stP = [], stL = [];
    for (let i = 0; i < 150; i++) {
      stP.push(between(0, TAU), between(5.5, 10), between(-10, 10), rand());
      stL.push(between(1.2, 3.0), between(0.25, 0.6));
    }
    const streakGeo = instanced(stP.length / 4, [
      { name: 'aSt', size: 4, data: new Float32Array(stP) },
      { name: 'aL', size: 2, data: new Float32Array(stL) },
    ]);

    add(streakGeo, shader(`
      attribute vec4 aSt;
      attribute vec2 aL;
      varying vec2 vK;
      varying float vFade, vSeed;
      void main(){
        float th = aSt.x + (.15*uTime + .5*uFlow)*aL.y;
        float y = mod(aSt.z + uWindTravel*(.5 + aL.y), 20.) - 10.;
        float rad = aSt.y*(1. + .04*sin(uTime*.3 + aSt.w*6.));
        vec3 C = vec3(rad*cos(th), y, rad*sin(th));
        vec3 T = vec3(-sin(th), 0., cos(th));
        vec3 V = normalize(uView);
        vec3 R = normalize(cross(T, V));
        vec2 k = uv*2. - 1.;
        vK = k; vSeed = aSt.w;
        vFade = smoothstep(-10., -7., y)*(1. - smoothstep(7., 10., y));
        vec3 P = C + T*k.x*aL.x*.5 + R*k.y*.035;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(P,1.);
      }
    `, `
      varying vec2 vK;
      varying float vFade, vSeed;
      void main(){
        float a = (1. - vK.x*vK.x)*(1. - vK.y*vK.y);
        a = a*a*vFade;
        vec3 col = mix(vec3(.45,.85,1.45), vec3(1.25,.75,.45), vSeed)*a*(.55 + .6*uBass)*(.5 + .6*uEnergy);
        gl_FragColor = vec4(col*.3, 1.);
      }
    `, ADD), 7);

    // ---- 9. Aura: additive halo behind the crown, so the silhouette reads at distance. -
    const auraGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    add(auraGeo, shader(`
      varying vec2 vK;
      void main(){
        vec3 V = normalize(uView), R = rightOf(V), Up = cross(V, R);
        vec2 k = uv*2. - 1.;
        vK = k;
        vec3 P = -V*5. + (R*k.x + Up*k.y)*12.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(P,1.);
      }
    `, `
      varying vec2 vK;
      void main(){
        float r = length(vK);
        float a = atan(vK.y, vK.x);
        float swirl = .5 + .5*sin(a*2. - r*4.5 + uFlow*.5);
        float halo = exp(-r*r*2.6);
        float edgeFade = 1. - smoothstep(.75, 1., max(abs(vK.x), abs(vK.y)));
        vec3 lapis = vec3(.02,.06,.22), ice = vec3(.32,.66,1.1), cherry = vec3(.9,.38,.55);
        vec3 col = lapis*(1. - smoothstep(.9, 1., r))*(.5 + .5*swirl)*.5
                 + ice*halo*(.12 + .3*swirl)*(.4 + .6*uMid)
                 + cherry*halo*halo*.06*uEnergy;
        gl_FragColor = vec4(col*(.7 + .5*uEnergy)*edgeFade, 1.);
      }
    `, ADD), 3);

    // Integrated currents keep streaks and ambient lightning continuous.
    let flow = 0, light = 0, windTravel = 0, last = null;

    return function update(t, music, cameraLocal) {
      const drives = music?.drives;
      const now = Number.isFinite(t) ? t : 0;
      const bass = unit(drives?.["arbor.turbulence"]?.value), mid = unit(drives?.["arbor.color"]?.value), air = unit(drives?.["arbor.sparkle"]?.value);
      const energy = unit(drives?.["arbor.brightness"]?.value);

      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, now - last));
      last = now;
      // Phases only move forward, so a change in bass never makes the tree jump.
      flow += dt * (0.35 + 1.0 * bass);
      light += dt * (0.5 + 1.4 * mid);
      windTravel += dt * (.4 + .5 * energy);

      U.uTime.value = now;
      U.uFlow.value = flow;
      U.uLight.value = light;
      U.uBass.value = bass;
      U.uMid.value = mid;
      U.uAir.value = air;
      U.uEnergy.value = energy;
      U.uWindTravel.value = windTravel;
      const event = drives?.arbor;
      const hit = event?.eventCount == null ? (event?.sample?.(now) ?? event) : event;
      const age = hit?.eventAge ?? hit?.since;
      const count = hit?.eventCount ?? hit?.count;
      const travelling = count > 0 && age >= 0 && age <= PACKET_TRAVEL_MS;
      const travel = travelling ? age / PACKET_TRAVEL_MS : 1;
      U.uPacketStrength.value = travelling ? unit(hit.eventStrength ?? hit.strength) * Math.min(1, (1 - travel) / PACKET_LAND_FRACTION) : 0;
      U.uClimb.value = travel;
      if (cameraLocal && cameraLocal.lengthSq() > 1e-9) U.uView.value.copy(cameraLocal).normalize();
    };
  };
})();
