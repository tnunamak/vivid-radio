/* Orrery: an eclipsed star inside a disassembled brass astronomical clock.
 *
 * window.makeOrrery(THREE, parent, seed) builds everything under `parent`
 * (a THREE.Group whose origin is the star) and returns
 *   update(t, music, cameraLocal, cue = null, tier = 2, variation = 0)
 *   cue {age in [-2.4,4.8), strength 0..1} drives a stateless eclipse encounter; null = rest.
 * t: seconds. music: named drives, smoothed 0..1.
 * cameraLocal: THREE.Vector3, camera position relative to parent.
 *
 * Units: photosphere radius 4. Nothing extends past reach 12.
 *
 * Draw calls (six, each a single Mesh):
 *   photosphere   sphere r=4, analytic marbled turbulence, lapis/amber/opal
 *   eclipse disc  dark sphere r=2.62–3.72 on a slow orbit that crosses the face
 *   corona        camera-facing disc with streamers and an opal halo
 *   prominences   13 instanced arches rising from the limb
 *   brass rings   10 instanced rings: 7 broken hoops, 3 toothed gears, engraved
 *   moons         6 instanced camera-facing spheres on tilted orbits
 *
 * Eclipse choreography (all tiers): before the strike the hoops settle concentric and
 * coplanar and the moons line up on one ray; on release both ease back to rest in a
 * ripple that travels outward with the glint. All of it is a function of (age, strength).
 *
 * No textures, no sky, no text. Colour is written directly by the shaders.
 * Values above 1.0 (hot amber, corona, prominences, wavefront) feed the
 * parent's bloom pass; everything else stays in range.
 *
 * Music mapping. Every input moves smoothly except the pulse, which only
 * starts a thin ring-shaped wavefront that travels outward through the brass.
 *   bass    speeds the integrated phase: turbulence, hoops and orbits bend
 *   mid     swells prominences and the corona streamers
 *   air     sparkles the fine ticks and the moon limbs
 *   energy  breathes the overall brightness
 *   orrery  a named event emits one wavefront from the core
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  // Shared GLSL helpers: rotations, value noise, fbm, billboard basis.
  const COMMON = `
    mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
    mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
    mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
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
    // Alignment choreography. B = (lock, age, strength, unused), a pure function of the cue.
    // Returns (alignment 0..1, ripple 0..1) for a body at orbit radius R: it holds locked
    // until the glint reaches its radius, then eases back to rest as a travelling ripple.
    vec2 cueAlign(float R, vec4 B){
      float d = max(0., .65*(R-5.)-.4);
      float u = clamp((B.y-d)/1.2, 0., 1.);
      return vec2(B.x*(1.-u*u*(3.-2.*u)), B.z*4.*u*(1.-u));
    }
    vec3 slerpDir(vec3 a, vec3 b, float t){
      float cs = clamp(dot(a,b), -1., 1.);
      if(cs < -.999){
        vec3 q = normalize(cross(a, abs(a.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
        return a*cos(3.1415927*t) + q*sin(3.1415927*t);
      }
      float th = acos(cs), s = sin(th);
      if(s < 1e-3) return normalize(mix(a,b,t));
      return (sin((1.-t)*th)*a + sin(t*th)*b)/s;
    }
  `;

  function seedOf(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    let h = 2166136261;
    const s = String(v == null ? 0 : v);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // mulberry32: small seeded PRNG, so one seed always lays out the same orrery.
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

  window.makeOrrery = function makeOrrery(THREE, parent, seed) {
    const rand = rng(seedOf(seed));
    const between = (a, b) => a + (b - a) * rand();
    const sign = () => (rand() < 0.5 ? -1 : 1);

    // One uniform table shared by every material. update() writes it once per frame.
    const U = {
      uTime: { value: 0 }, uBoil: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 },
      uAir: { value: 0 }, uEnergy: { value: 0 }, uOnsetT: { value: -1000 }, uOnsetS: { value: 0 },
      uView: { value: new THREE.Vector3(0, 0, 1) },
      // Disc closure, release slide, hot limb and local direction.
      uCueA: { value: new THREE.Vector4(0, 0, 0, 0) },
      // Hoop and moon alignment lock, cue age, strength.
      uCueB: { value: new THREE.Vector4(0, 0, 0, 0) },
    };

    const shader = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({
      uniforms: U,
      vertexShader: COMMON + vertexShader,
      fragmentShader: COMMON + fragmentShader,
    }, extra || {}));

    // Every mesh skips frustum culling. Their vertices are placed in the shader, so the
    // CPU-side bounds would be wrong.
    const add = (geometry, material, renderOrder) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      parent.add(mesh);
      return mesh;
    };

    // Instanced geometry: one base grid, per-instance attributes, one draw call.
    const instanced = (base, count, attrs) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(base.index);
      g.setAttribute('position', base.attributes.position);
      g.setAttribute('uv', base.attributes.uv);
      for (const a of attrs) g.setAttribute(a.name, new THREE.InstancedBufferAttribute(a.data, a.size));
      g.instanceCount = count;
      return g;
    };

    const ADDITIVE = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    // 1. Photosphere. Marbled turbulence, domain-warped twice, with lapis veins,
    //    molten amber granules, white-hot cells, and an opal thin-film sheen at the limb.
    add(new THREE.SphereGeometry(4, 96, 64), shader(`
      varying vec3 vN;
      void main(){
        vN = normal;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `, `
      uniform float uBoil, uBass, uEnergy, uAir;
      uniform vec3 uView;
      varying vec3 vN;
      void main(){
        vec3 n = normalize(vN);
        vec3 p = n*2.9;
        float t = uBoil*.23;
        vec3 w = vec3(fbm(p+vec3(0.,0.,t)), fbm(p+vec3(5.2,1.3,.7*t)), fbm(p+vec3(1.7,9.2,.5*t)));
        float m = fbm(p*1.25 + 1.7*w + vec3(0.,.35*t,0.));
        float vein = pow(.5+.5*sin(m*14.+w.y*5.), 3.);
        float wisps=fbm(n*21.+w*5.+t*.17);
        float gran=smoothstep(.32,.76,m+.17*(wisps-.45));
        vec3 lapis = vec3(.03,.09,.32), lapisHi = vec3(.12,.27,.7);
        vec3 amber = vec3(1.1,.48,.1), hot = vec3(2.,1.35,.6), opal = vec3(.8,.95,1.25);
        vec3 col = mix(lapis, amber, gran);
        col = mix(col, hot, smoothstep(.72,.95,m)*(.55+.6*uBass));
        col = mix(col, lapisHi, vein*(.55-.3*gran));
        float mu = clamp(dot(n, normalize(uView)), 0., 1.);
        vec3 film = .5+.5*cos(6.2831853*(vec3(0.,.33,.67)+1.4*m+1.1*(1.-mu)));
        col += opal*film*(.14+.3*(1.-mu)*(1.-mu))*(.4+.6*gran)*(.7+.6*uAir);
        col += amber*pow(.5+.5*cos(m*33.+wisps*15.),7.)*.31;
        col *= (.4+.8*pow(mu,.35))*(.9+.25*uEnergy);
        gl_FragColor = vec4(col,1.);
      }
    `), 0);

    // 2. Eclipse disc. Dark lapis sphere slightly smaller than the star, on an orbit that
    //    passes in front of it. Its sun-facing limb catches the light as a bright ring.
    add(new THREE.SphereGeometry(1, 96, 64), shader(`
      uniform float uBoil;
      uniform vec4 uCueA;
      varying vec3 vN, vC;
      void main(){
        float a = uBoil*.11+.4;
        // Eclipse on the approach axis. Keep the disc on its orbit even
        // when the viewer flies around to see the conjunction edge-on.
        vec3 c = vec3(7.6*sin(a), .9*sin(.5*a+.8), 7.6*cos(a));
        if(uCueA.x>0.){
          // Bend over the pole so even opposite points never cut through
          // the star or accumulate extra turns over a long session.
          vec3 arc = mix(c,vec3(-.9,-2.,7.3),uCueA.x);
          arc.y += 16.*uCueA.x*(1.-uCueA.x);
          arc.xy += vec2(cos(uCueA.w),sin(uCueA.w))*uCueA.y*1.3;
          c = normalize(arc)*length(c);
        }
        vN = normal;
        vC = c;
        vec3 p = position*2.62+c;
        if(uCueA.x>0.) p += position*(1.1*uCueA.x);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
      }
    `, `
      uniform vec3 uView;
      uniform float uTime, uEnergy, uAir;
      uniform vec4 uCueA;
      varying vec3 vN, vC;
      void main(){
        vec3 n = normalize(vN), V = normalize(uView), L = normalize(-vC);
        float limb = pow(1.-max(dot(n,V),0.), 1.6);
        float sunSide = smoothstep(-.2,.6,dot(n,L));
        float grain = fbm(n*3.+vec3(0.,.02*uTime,0.));
        vec3 lapis = vec3(.02,.05,.16)*(.6+.8*grain);
        vec3 col = lapis + limb*(vec3(1.3,.55,.16)*2.6*sunSide + vec3(.5,.75,1.2)*(.3+.5*uAir)*(.3+.7*sunSide));
        col += vec3(2.4,1.5,.6)*pow(limb,3.)*sunSide*1.5*uCueA.z; // hot limb at release
        gl_FragColor = vec4(col*(.9+.2*uEnergy), 1.);
      }
    `), 1);

    // 3. Corona. A camera-facing disc centred on the star. The star's own depth hides
    //    the inside, so only the outer halo and streamers show.
    add(new THREE.PlaneGeometry(1, 1, 1, 1), shader(`
      uniform vec3 uView;
      varying vec2 vXY;
      void main(){
        const float RC = 7.6;
        vec3 V = normalize(uView);
        vec3 R = rightOf(V), Up = cross(V, R);
        vec2 k = uv*2.-1.;
        vXY = k*RC;
        gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4((R*k.x+Up*k.y)*RC, 1.);
      }
    `, `
      uniform float uTime, uMid, uEnergy, uOnsetT, uOnsetS;
      uniform vec4 uCueA;
      varying vec2 vXY;
      void main(){
        float r = length(vXY);
        float ang = atan(vXY.y, vXY.x);
        float streak = vnoise(vec3(cos(ang)*1.6, sin(ang)*1.6, r*.35-.03*uTime));
        float streams = .3+.9*streak*streak;
        float out_ = max(r-4., 0.);
        float halo = exp(-out_*.95);
        float inner = exp(-out_*4.5);
        float fade = 1.-smoothstep(6.4, 7.6, r);
        float onset = uOnsetS*exp(-max(uTime-uOnsetT,0.)*2.2)*exp(-out_*1.6);
        vec3 gold = vec3(1.6,.85,.35), ice = vec3(.55,.85,1.35);
        vec3 col = mix(gold, ice, smoothstep(4.,6.2,r))*(halo*streams*(.7+.6*uMid) + inner*1.5 + .25*onset);
        gl_FragColor = vec4(col*fade*(.85+.3*uEnergy)*(1.-.7*uCueA.x), 1.); // corona hushes as the disc closes
      }
    `, ADDITIVE), 3);

    // 4. Prominences. Each instance is one arch that rises out of the limb along its own
    //    great circle. The strip runs along the arch (uv.x) and across it (uv.y).
    const PROM = 13;
    {
      const dir = new Float32Array(PROM * 3), tan = new Float32Array(PROM * 3);
      const hw = new Float32Array(PROM * 2), seedA = new Float32Array(PROM);
      for (let i = 0; i < PROM; i++) {
        const z = between(-1, 1), a = between(0, TAU), r = Math.sqrt(1 - z * z);
        const d = [r * Math.cos(a), r * Math.sin(a), z];
        let tg = [0, 0, 0];
        for (let tries = 0; tries < 8 && Math.hypot(...tg) < 1e-3; tries++) {
          const u = [between(-1, 1), between(-1, 1), between(-1, 1)];
          tg = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
        }
        const len = Math.hypot(...tg) || 1;
        for (let k = 0; k < 3; k++) { dir[i * 3 + k] = d[k]; tan[i * 3 + k] = tg[k] / len; }
        hw[i * 2] = between(2.0, 3.4);
        hw[i * 2 + 1] = between(0.3, 0.5);
        seedA[i] = rand();
      }
      add(instanced(new THREE.PlaneGeometry(1, 1, 40, 2), PROM, [
        { name: 'aDir', size: 3, data: dir }, { name: 'aTan', size: 3, data: tan },
        { name: 'aHW', size: 2, data: hw }, { name: 'aSeed', size: 1, data: seedA },
      ]), shader(`
        attribute vec3 aDir, aTan;
        attribute vec2 aHW;
        attribute float aSeed;
        uniform float uMid;
        varying vec2 vUv;
        varying float vSeed;
        void main(){
          float s = uv.x, w = uv.y*2.-1.;
          float H = aHW.x*(.8+.45*uMid);
          float phi = mix(-aHW.y, aHW.y, s);
          float rr = 4. + H*sin(3.1415927*s);
          vec3 c = (cos(phi)*aDir + sin(phi)*aTan)*rr;
          c += normalize(c)*w*(.05+.16*sin(3.1415927*s));
          vUv = uv;
          vSeed = aSeed;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(c, 1.);
        }
      `, `
        uniform float uTime, uMid, uBass, uEnergy;
        varying vec2 vUv;
        varying float vSeed;
        void main(){
          float s = vUv.x, w = abs(vUv.y*2.-1.);
          float mask = (1.-smoothstep(.55,1.,w))*smoothstep(0.,.08,s)*smoothstep(0.,.08,1.-s);
          float flow = .5+.5*sin(s*26. - uTime*2.2 + vSeed*6.2831853);
          float strand = pow(flow, 3.)*(.5+.5*vnoise(vec3(s*12., w*3., vSeed*7.+.3*uTime)));
          vec3 col = mix(vec3(.45,.7,1.5), vec3(1.9,.95,.32), strand)*(.6+.9*strand);
          float a = mask*(.35+.65*strand)*(.55+.55*uMid+.2*uBass);
          gl_FragColor = vec4(col*(1.1+.25*uEnergy), a);
        }
      `, ADDITIVE), 3);
    }

    // Reuse the engraved rings' wave shader. The corona keeps responding to
    // live onsets, while the rings can carry a longer wave on the score clock.
    const ringTime={value:-1000}, ringStrength={value:0};
    // 5. Brass rings. Seven hoops with gaps and three toothed gears, all one instanced
    //    draw. Each ring is a strip of angle (uv.x) by band (uv.y). Its fragments are
    //    discarded inside the gap, so a hoop reads as broken and turns as a whole.
    {
      const hoopRadii = [5.3, 6.2, 7.1, 8.0, 8.9, 9.8, 10.6];
      const gears = [[5.1, 0.2, 30], [7.6, 0.18, 40], [10.2, 0.16, 48]]; // radius, width, teeth
      const n = hoopRadii.length + gears.length;
      const off = new Float32Array(n * 3), orb = new Float32Array(n * 4);
      const arc = new Float32Array(n * 4), tilt = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const isGear = i >= hoopRadii.length;
        const g = gears[i - hoopRadii.length];
        const radius = isGear ? g[0] : hoopRadii[i];
        const width = isGear ? g[1] : between(0.07, 0.14);
        const teeth = isGear ? g[2] : 0;
        const thick = isGear ? 0.1 : 0.06;
        off.set([between(-.45, .45), between(-.45, .45), between(-.45, .45)], i * 3);
        orb.set([radius, width, teeth, thick], i * 4);
        if (isGear) {
          arc.set([0, TAU, sign() * between(0.8, 1.2), rand() * TAU], i * 4);
        } else {
          arc.set([rand() * TAU, TAU * between(0.6, 0.88), sign() * between(0.2, 0.5), rand() * TAU], i * 4);
        }
        tilt.set([between(-1.2, 1.2), between(-1.2, 1.2)], i * 2);
      }
      add(instanced(new THREE.PlaneGeometry(1, 1, 160, 4), n, [
        { name: 'aOff', size: 3, data: off }, { name: 'aOrb', size: 4, data: orb },
        { name: 'aArc', size: 4, data: arc }, { name: 'aTilt', size: 2, data: tilt },
      ]), shader(`
        attribute vec3 aOff;
        attribute vec4 aOrb;    // radius, width, teeth (0 = hoop), thickness
        attribute vec4 aArc;    // gap start, visible span, spin rate, spin phase
        attribute vec2 aTilt;   // rotation about x and y
        uniform float uBoil;
        uniform vec4 uCueA, uCueB;
        varying vec3 vP, vN;
        varying float vTh, vRad, vTeeth, vLock, vRip;
        varying vec2 vUv;
        varying vec4 vArc;
        void main(){
          // Eclipse choreography: hoops settle concentric and coplanar, facing the
          // conjunction axis, then lift and relax outward in a ripple as the glint passes.
          vec2 cb = vec2(0.);
          if (uCueB.x > 0.) cb = cueAlign(aOrb.x, uCueB);
          vLock = cb.x; vRip = cb.y;
          vec2 tl = aTilt;
          vec3 off = aOff;
          if (uCueB.x > 0.) {
            tl = mix(aTilt, vec2(.265,-.123), cb.x) + .1*cb.y*vec2(sin(aOrb.x*3.+uCueA.w), cos(aOrb.x*2.+uCueA.w));
            off = mix(aOff, vec3(0.), cb.x);
          }
          float th = uv.x*6.2831853;
          float rad = aOrb.x + (uv.y-.5)*aOrb.y;
          if (aOrb.z > 0.) rad += .11*abs(fract(th*aOrb.z/6.2831853)-.5)*2.;
          rad *= 1. + .045*cb.y;
          float z = aOrb.w*(1.-4.*(uv.y-.5)*(uv.y-.5)) + .25*cb.y;
          mat3 tilt = rotY(tl.y)*rotX(tl.x);
          vec3 p = tilt*(rotZ(aArc.z*uBoil+aArc.w)*vec3(cos(th)*rad, sin(th)*rad, z)) + off;
          vN = tilt*vec3(0.,0.,1.);
          vP = p;
          vTh = th;
          vRad = rad;
          vTeeth = aOrb.z;
          vUv = uv;
          vArc = aArc;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
        }
      `, `
        uniform vec3 uView;
        uniform float uTime, uAir, uEnergy, uOnsetT, uOnsetS;
        varying vec3 vP, vN;
        varying float vTh, vRad, vTeeth, vLock, vRip;
        varying vec2 vUv;
        varying vec4 vArc;
        void main(){
          float gap = mod(vTh - vArc.x, 6.2831853);
          if (gap > vArc.y) discard;
          vec3 n = normalize(vN);
          if (!gl_FrontFacing) n = -n;
          vec3 V = normalize(uView);
          vec3 L = normalize(-vP);
          float lit = max(dot(n, L), 0.);
          float facing = abs(dot(n, V));

          // Engraving: 60 fine ticks and 12 longer marks per turn, anti-aliased, plus a groove.
          float xf = vTh*60./6.2831853;
          float fine = smoothstep(.5-1.2*fwidth(xf), .5, abs(fract(xf)-.5));
          float xm = vTh*12./6.2831853;
          float major = smoothstep(.5-1.2*fwidth(xm), .5, abs(fract(xm)-.5));
          float groove = 1.-smoothstep(0., .07, abs(vUv.y-.5));
          float engr = clamp(fine*(.35+.5*uAir) + major*.85 + groove*.55, 0., 1.);

          vec3 brass = mix(vec3(.62,.36,.12), vec3(1.4,.9,.42), lit);
          vec3 col = brass*(.38+.85*lit);
          col = mix(col, vec3(.035,.03,.13), engr*.56);
          col += vec3(1.,.6,.25)*pow(1.-facing, 3.)*.35*(.3+lit);

          col+=vec3(.98,.65,.25)*pow(abs(vUv.y*2.-1.),7.)*.68;
          // Broken ends of a hoop catch the light.
          if (vArc.y < 6.) {
            float endA = smoothstep(vArc.y-.04, vArc.y, gap);
            float endB = 1.-smoothstep(0., .05, gap);
            col += vec3(1.5,.9,.4)*(endA+endB)*.5*lit;
          }

          // The pulse wavefront: one thin ring that travels out from the core.
          float front = (uTime-uOnsetT)*5.2;
          float wave = uOnsetS*exp(-abs(vRad-front)*2.2)*smoothstep(0.,.4,front)*(1.-smoothstep(9.,13.,front));
          col += vec3(1.7,1.1,.55)*wave*(.4+lit);
          // Locked hoops pick out their engraving; the ripple brightens each ring as it passes.
          col += vec3(1.1,.75,.35)*(vLock*.2*(.3+engr) + vRip*.45*(.4+lit));

          gl_FragColor = vec4(col*(.85+.3*uEnergy), smoothstep(1.,9.,1./gl_FragCoord.w));
        }
      `, { uniforms:{...U,uOnsetT:ringTime,uOnsetS:ringStrength},
        side: THREE.DoubleSide, transparent:true, depthWrite:false }), 1);
    }

    // 6. Moons. Camera-facing spheres on tilted orbits, shaded from the star at the origin.
    {
      const orb = new Float32Array(6 * 4), sz = new Float32Array(6 * 2);
      for (let i = 0; i < 6; i++) {
        orb.set([between(8.4, 11), between(-.9, .9), rand() * TAU, sign() * between(0.8, 2)], i * 4);
        sz.set([between(0.3, 0.55), rand()], i * 2);
      }
      add(instanced(new THREE.PlaneGeometry(1, 1, 1, 1), 6, [
        { name: 'aOrb', size: 4, data: orb }, { name: 'aSz', size: 2, data: sz },
      ]), shader(`
        attribute vec4 aOrb;    // orbit radius, inclination, phase, speed
        attribute vec2 aSz;    // sprite size, seed
        uniform float uBoil;
        uniform vec3 uView;
        uniform vec4 uCueA, uCueB;
        varying vec2 vUv;
        varying vec3 vRt, vUpv, vV, vC;
        varying float vSeed, vGl;
        void main(){
          float a = aOrb.z + aOrb.w*uBoil;
          vec3 c = rotX(aOrb.y)*vec3(cos(a), 0., sin(a))*aOrb.x;
          // Eclipse choreography: moons swing onto one ray in the hoops' plane, then
          // sweep back to their orbits in the same ripple as the hoops.
          vec2 cb = vec2(0.);
          if (uCueB.x > 0.) {
            cb = cueAlign(aOrb.x, uCueB);
            if (cb.x > 0.) {
              vec3 ax = normalize(vec3(-.118,-.262,.958));
              vec3 e1 = normalize(cross(ax, vec3(0.,1.,0.))), e2 = cross(ax, e1);
              vec3 tgt = e1*cos(uCueA.w) + e2*sin(uCueA.w);
              c = slerpDir(c/aOrb.x, tgt, cb.x)*aOrb.x;
            }
            c *= 1. + .06*cb.y;
          }
          vGl = .35*cb.x + .9*cb.y;
          vec3 V = normalize(uView);
          vec3 R = rightOf(V), Up = cross(V, R);
          vec2 k = uv*2.-1.;
          vUv = k;
          vC = c;
          vRt = R;
          vUpv = Up;
          vV = V;
          vSeed = aSz.y;
          vec3 P = c + (R*k.x + Up*k.y)*aSz.x*(1.+.35*cb.y);
          gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(P, 1.);
        }
      `, `
        uniform float uTime, uAir, uEnergy;
        varying vec2 vUv;
        varying vec3 vRt, vUpv, vV, vC;
        varying float vSeed, vGl;
        void main(){
          float r2 = dot(vUv, vUv);
          if (r2 > 1.) discard;
          float z = sqrt(1.-r2);
          vec3 n = normalize(vRt*vUv.x + vUpv*vUv.y + vV*z);
          vec3 L = normalize(-vC);
          float lit = smoothstep(-.2, .5, dot(n, L));
          float limb = pow(1.-z, 2.5);
          float band = .5+.5*sin(n.y*6.+vSeed*9.+.3*uTime);
          vec3 surf = mix(vec3(.05,.12,.4), vec3(.2,.42,.85), band*.35);
          vec3 col = surf*(.18+.25*lit) + vec3(1.,.5,.16)*lit*.8 + vec3(.6,.85,1.3)*limb*(.4+.5*uAir);
          col += vec3(1.,.7,.35)*vGl*(.2+.5*limb);
          gl_FragColor = vec4(col*(.9+.2*uEnergy), 1.);
        }
      `), 2);
    }

    // Per-frame state: the integrated phase, and the last pulse onset.
    let boil = 0, last = null, prevPulse = 0, prepared = false, onsetT = -1000, onsetS = 0;

    // Encounter cue, a pure function of (age, strength): closes the disc over the sun for
    // age -2.4..0, reveals a hot limb at 0, sends a glint out the hoops, and is exactly
    // zero outside the window or at zero strength.
    const ss = (a, b, x) => { const u = unit((x - a) / (b - a)); return u * u * (3 - 2 * u); };
    const cueA = U.uCueA.value, cueB = U.uCueB.value;
    function setCue(cue, tier, variation) {
      let k = 0, slide = 0, hot = 0, gr = 0, amp = 0, lock = 0;
      const age = cue ? +cue.age : NaN, S = cue ? unit(cue.strength) : 0;
      if (S > 0 && age >= -2.4 && age < 4.8) {
        k = age < 0 ? ss(-2.4, -0.25, age) : 1 - ss(0, 2, age);
        slide = ss(0, 0.5, age) * (1 - ss(0.5, 2, age));
        hot = ss(0, 0.2, age) * (1 - ss(0.4, 2, age));
        const g = (age - 0.25) / 3.9;
        if (tier>0 && g>0 && g<1) { gr=5+6*g; amp=4*g*(1-g); }
        lock = S * ss(-2.4, -0.3, age);
        k *= S; slide *= S; hot *= S; amp *= S;
      }
      cueA.set(k, slide, hot, unit(variation)*TAU);
      if (lock > 0) cueB.set(lock, age, S, 0); else cueB.set(0, 0, 0, 0);
      ringTime.value = amp>0 ? U.uTime.value-gr/5.2 : onsetT;
      ringStrength.value = amp>0 ? 2.4*amp : onsetS;
    }

    return function update(t, music, cameraLocal, cue = null, tier = 2, variation = 0) {
      const drives = music?.drives;
      const now = Number.isFinite(t) ? t : 0;
      const bass = unit(drives?.["orrery.turbulence"]?.value), mid = unit(drives?.["orrery.color"]?.value), air = unit(drives?.["orrery.sparkle"]?.value);
      const energy = unit(drives?.["orrery.brightness"]?.value), event = drives?.orrery, pulse = unit(event?.strength);

      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, now - last));
      last = now;
      // Bass speeds the phase, so turbulence, hoops, moons and the eclipse all bend
      // together. The phase only moves forward, so a change in bass never jumps the scene.
      boil += dt * (0.25 + 0.9 * bass);

      // A rising edge through 0.5 is one onset. The wavefront is ring-shaped, so it
      // never washes over the whole frame.
      if(event?.source?.startsWith("live.")){
        if(!prepared && pulse>=.5 && prevPulse<.5 && now-onsetT>.35){
          onsetT=now; onsetS=.5+.5*pulse;
        }
        prevPulse=pulse; prepared=false;
      }else if(event?.source){
        if(event.fresh){onsetT=now-event.since/1000; onsetS=.5+.5*pulse;}
        prepared=true;
      }

      U.uTime.value = now;
      U.uBoil.value = boil;
      U.uBass.value = bass;
      U.uMid.value = mid;
      U.uAir.value = air;
      U.uEnergy.value = energy;
      U.uOnsetT.value = onsetT;
      U.uOnsetS.value = onsetS;
      setCue(cue, tier, variation);
      if (cameraLocal && cameraLocal.lengthSq() > 1e-9) U.uView.value.copy(cameraLocal).normalize();
    };
  };
})();
