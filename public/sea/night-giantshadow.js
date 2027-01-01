// The small lamp and the enormous shadow: a still life on a stone ledge before a great plaster wall.
// One warm light — the companion herself, near the middle — warms a shell, a bent twig, a cup, a folded
// cloth and some pebbles. Their shadows on the wall are much larger than they are, and tremble and slide
// as she wanders. As the song builds she wanders wider and the shadows turn and overlap; in the breath
// she sinks low behind them and they stretch up the wall; on the release she is at the one place where
// the shadows join, and high on the wall sits one calm bird with open wings — the shell one wing, the cup
// the other, the twig its neck and tail, the cloth its breast. It lifts its head and breathes. Then she
// moves on, and they are a cup, a twig and a shell again. Amber, umber, black; no one else in the picture.
export const about = {name: "giantshadow", says: "a small lamp, a still life, and shadows that join into a bird"}
const sat = x => Math.min(1, Math.max(0, x))
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
const damp = (x, to, dt, rate) => x + (to - x) * (1 - Math.exp(-dt * rate))
const mix = (a, b, k) => a + (b - a) * k

export function create({THREE, quality = {}, random, seed = 17, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / height, .05, 300)
  const detail = Number.isFinite(quality.detail) ? sat(quality.detail) : .5
  const rnd = random || (() => .5), phase = (seed % 977) / 977 * 6.2832
  const resources = new Set(), remember = x => { resources.add(x); return x }
  const common = {uT: {value: 0}, uLamp: {value: new THREE.Vector3(0, -.3, 2.6)}, uGlow: {value: 1},
    uFig: {value: 0}, uBuild: {value: 0}, uGather: {value: 0}, uBreath: {value: 0}, uSeed: {value: phase}}
  const mat = (frag, extra = {}, opts = {}) => remember(new THREE.ShaderMaterial({
    uniforms: {...common, ...extra}, vertexShader: VERT, fragmentShader: frag, ...opts}))
  const VERT = `varying vec3 vP,vN,vL; varying vec2 vUv;
    void main(){ vL = position; vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz;
      vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`
  const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03+11.7; a *= .5; } return s; }`

  // ---- the great wall: plaster, one pool of lamplight, and the shadows cast on it ----
  // Each shadow is a soft signed shape. In the quiet they are the objects, enlarged; as uFig rises each
  // shape travels to its place in the bird. Penumbra widens with height, as a real shadow's does.
  const wallMat = mat(`varying vec3 vP,vN,vL; varying vec2 vUv;
    uniform float uT,uGlow,uFig,uBuild,uGather,uBreath,uSeed; uniform vec3 uLamp;
    ${NOISE}
    float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
    vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c)*p; }
    // a scallop shell fan: sector with a scalloped rim; ribs returned through r for light inside the shadow
    float shellFan(vec2 p, vec2 c, float r, float a, float w, float st, out float rib){
      vec2 q = rot(p-c, a); q.y /= st; float ang = atan(q.y, q.x), rad = length(q);
      float open = smoothstep(w+.35, w, abs(ang - 1.5708));              // fan opens upward
      float rim = r * (1. + .045*sin(ang*22. + uSeed));                  // scalloped edge
      rib = .5 + .5*sin(ang*18. + uSeed);                                // ribs radiating from the hinge
      float d = max(rad - rim, (abs(ang-1.5708)-w) * rad * .55);
      return mix(9., d, open) + (1.-open)*2.; }
    float cupShape(vec2 p, vec2 c, vec2 s, float a){
      vec2 q = rot(p-c, a) / s;
      float body = max(abs(q.x) - mix(.34,.52,clamp(q.y+.5,0.,1.)), abs(q.y) - .5);   // tapered cup
      float lip = length(vec2(q.x, (q.y-.52)*3.2)) - .55;                            // rolled lip
      float handle = abs(length(q - vec2(.72,.02)) - .34) - .085;                     // handle ring
      handle = max(handle, .40 - q.x);                                               // only its outer arc
      return min(min(body, lip), handle) * min(s.x, s.y); }
    float twigShape(vec2 p, float k, float lift){
      // scattered: a bent twig leaning; joined: neck rising to a lifted head, tail fanning below
      vec2 a0 = mix(vec2(-.9,.7), vec2(-.15,5.4), k), a1 = mix(vec2(-.2,2.6), vec2(.05,7.6), k);
      vec2 a2 = mix(vec2(.55,3.9), vec2(.18,9.55), k), a3 = mix(vec2(1.15,4.9), vec2(.42,10.75+lift), k);
      float d = min(seg(p,a0,a1)-mix(.10,.46,k), seg(p,a1,a2)-mix(.085,.36,k));
      d = min(d, seg(p,a2,a3)-mix(.07,.42,k));
      d = min(d, length(p-a3)-mix(.10,.78,k));                                       // the head
      d = min(d, seg(p, a3+vec2(.3,.02), a3+mix(vec2(.55,.5),vec2(1.25,-.16),k))-mix(.045,.09,k)); // beak / tip
      float br = min(seg(p,a1, mix(vec2(-1.5,3.6),vec2(-1.7,3.5),k)), seg(p,a0, mix(vec2(.6,1.5),vec2(1.7,3.5),k)));
      br = min(br, seg(p,a0, mix(vec2(-.2,.2),vec2(0.,3.0),k)));
      float ribT; float tail = shellFan(p, mix(a0, vec2(0.,5.7), k), mix(.6,2.3,k), 3.1416, .55, 1.15, ribT);
      return min(d, min(br - mix(.05,.02,k), tail)); }
    void main(){
      vec2 p = vP.xy;
      float tremble = sin(uT*2.1+uSeed)*.5 + sin(uT*3.7+uSeed*2.)*.3;
      vec2 slide = vec2(-uLamp.x, 0.) * (1.1 + uBuild*1.6);              // shadows flee the lamp sideways
      float stretch = uGather*2.6 + uBuild*.8;                           // and climb as she sinks
      float f = uFig, rib = 0., rib2 = 0.;
      float kShell = smoothstep(.05,.75,f), kCup = smoothstep(.18,.88,f), kTwig = smoothstep(.3,1.,f), kCloth = smoothstep(.12,.8,f);
      float lift = uFig * (.16 + .30*uBreath);
      vec2 shC = mix(vec2(-2.25,2.7)+slide+vec2(0.,stretch), vec2(-.65,8.45+uBreath*.14), kShell);
      float dShell = shellFan(p, shC, mix(1.75,3.8,kShell)*(1.+.35*uBuild*(1.-kShell)), mix(.5,-1.27,kShell)+tremble*.012*(1.-kShell), mix(1.9,.66,kShell), mix(1.,1.42,kShell), rib);
      vec2 cuC = mix(vec2(1.95,3.6)+slide*.85+vec2(0.,stretch*1.1), vec2(.65,8.45+uBreath*.14), kCup);
      float dCupA = cupShape(p, cuC, mix(vec2(1.55,1.55), vec2(3.4,2.2), kCup), mix(-.35,-.52,kCup)+tremble*.01*(1.-kCup));
      float dCupB = shellFan(p, cuC, 3.8, 1.27, .66, 1.42, rib2);   // the cup's shadow opens into the other wing
      float dCup = mix(dCupA, dCupB, smoothstep(.35,.95,kCup));
      vec2 twOff = slide*.7 + vec2(0., stretch*.9);
      float dTwig = twigShape(p - twOff*(1.-kTwig), kTwig, lift);
      vec2 clC = mix(vec2(3.3,1.15)+slide*.6+vec2(0.,stretch*.5), vec2(0.,7.0), kCloth);
      vec2 clR = mix(vec2(1.15,.45), vec2(1.15,2.2), kCloth);
      vec2 cq = (p-clC)/clR; float dCloth = (length(cq)-1.)*min(clR.x,clR.y);   // folded cloth / the breast
      float dPeb = 9.;
      for(int i=0;i<3;i++){ float fi=float(i);
        vec2 pc = mix(vec2(-3.6+fi*3.6, .55+fi*.75)+slide*.5, vec2(-.85+fi*.85, 5.05), f);
        dPeb = min(dPeb, length(p-pc) - mix(.34,.26,f)); }
      float d = min(min(dShell,dCup), min(dTwig, min(dCloth,dPeb)));
      float pen = .18 + .16*f + .014*max(p.y,0.) + .10*uGather;          // penumbra widens with distance
      float shadow = smoothstep(pen, -pen, d);
      shadow *= .92 + .08*rib*smoothstep(.4,-.4,dShell);                 // shell ribs let a little light through
      shadow *= .92 + .08*rib2*smoothstep(.4,-.4,dCup)*f;              // ribs on the cup wing too
      // plaster: broad undulation, fine grain, stains running down, a few hair cracks
      float broad = fbm(p*.16+uSeed), grain = fbm(p*2.6+uSeed*3.), fine = vnoise(p*14.);
      float streak = fbm(vec2(p.x*1.4, p.y*.14)+uSeed*7.);
      float crack = smoothstep(.035,.0,abs(fbm(p*.55+uSeed*5.)-.5)) * smoothstep(.4,.75,broad);
      vec3 albedo = mix(vec3(.20,.115,.06), vec3(.30,.185,.10), broad) * (.72+.5*grain) * (.9+.2*fine);
      albedo *= .78 + .38*streak; albedo *= 1.-.55*crack;
      // the one lamp: a warm pool, low in the quiet, reaching up the wall as the figure joins
      vec2 poolC = mix(vec2(uLamp.x*1.6, 1.2), vec2(0., 6.8), f);
      float poolR = mix(7.5, 13.5, f) + uBuild*2.5;
      float pool = exp(-dot(p-poolC,p-poolC)/(poolR*poolR));
      float top = exp(-max(p.y-mix(6.,14.5,f),0.)*.26);                   // the top is lost in the dark
      float side = exp(-max(abs(p.x)-mix(6.5,11.,f),0.)*.30);
      vec3 lampCol = vec3(1.0,.52,.20);
      vec3 col = albedo * lampCol * (pool*.95 + .03) * uGlow * top * side;
      col *= 1. - .90*shadow;                                            // the shadow itself
      col += vec3(.030,.016,.007) * (1.-shadow) * pool;                  // warm air in the lit plaster
      col += vec3(.004,.0025,.0012);                                     // never quite black
      gl_FragColor = vec4(col, 1.); }`)
  const wall = new THREE.Mesh(remember(new THREE.PlaneGeometry(76, 96)), wallMat)
  wall.position.set(0, 16, -16); scene.add(wall)

  // ---- solid things, lit by the one lamp: fine surfaces, soft falloff, a warm rim ----
  const solidFrag = `varying vec3 vP,vN,vL; varying vec2 vUv;
    uniform float uT,uGlow,uSeed,uKind; uniform vec3 uLamp,uAlbedo;
    ${NOISE}
    void main(){
      vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
      vec3 toL = uLamp - vP; float dist = length(toL); vec3 L = toL/dist;
      vec3 V = normalize(cameraPosition - vP);
      float wrap = clamp((dot(N,L)+.55)/1.55, 0., 1.);                  // soft terminator, candle-like
      float att = uGlow * 2.6 / (1. + dist*dist*.21);
      float grain = fbm(vL.xy*9. + vL.z*7. + uSeed*9.), fine = vnoise(vL.xy*46. + vL.z*30.);
      vec3 alb = uAlbedo * (.78+.42*grain) * (.92+.16*fine);
      if(uKind > 1.5 && uKind < 2.5){                                    // shell: ribs and a pearly blush
        alb *= .88 + .20*pow(.5+.5*sin(vUv.x*76.+uSeed), 2.) * vUv.y;
        alb = mix(alb, vec3(.52,.34,.26), .35*pow(1.-abs(dot(N,V)),2.)); }
      if(uKind > 2.5 && uKind < 3.5) alb *= .92 + .12*sin(vUv.x*44.+uSeed)*sin(vUv.y*30.);  // woven cloth
      if(uKind > 3.5) alb *= (.7 + .55*fbm(vL.xy*22.+uSeed*4.)) * (.88+.12*sin(vP.y*7.+fbm(vP.xz)*3.));  // stone strata
      vec3 col = alb * vec3(1.,.55,.24) * wrap*wrap * att;
      col += alb * vec3(.05,.028,.014);                                  // bounce off the wall, barely
      float rim = pow(1.-abs(dot(N,V)), 3.) * clamp(dot(N,L)*.5+.5, 0., 1.);
      col += vec3(1.,.48,.16) * rim * att * .30;                         // the lamp's edge on every form
      gl_FragColor = vec4(col, 1.); }`
  const solid = (albedo, kind, opts = {}) => mat(solidFrag,
    {uAlbedo: {value: new THREE.Vector3(...albedo)}, uKind: {value: kind}}, opts)
  const add = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
    const m = new THREE.Mesh(remember(geo), material)
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz)
    if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s)
    scene.add(m); return m }

  // the stone ledge, and the dark ground it stands in
  const ledgeGeo = new THREE.BoxGeometry(17, 1.15, 7.6, 48, 4, 16)
  { const p = ledgeGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const n = (rnd() - .5) * .05
      if (y < .55) p.setXYZ(i, x + n, y + (rnd() - .5) * .06, z + n) }   // keep the top true where things rest
    ledgeGeo.computeVertexNormals() }
  add(ledgeGeo, solid([.34,.24,.16], 4), 0, -2.42, -2.2)
  add(new THREE.PlaneGeometry(90, 60), solid([.10,.065,.04], 4), 0, -3.02, 6, -Math.PI/2)

  // the cup: a lathe with a rolled lip, and its handle
  const cupPts = []
  for (let i = 0; i <= 20; i++) { const k = i / 20
    cupPts.push(new THREE.Vector2(.30 + .26 * Math.pow(k, .8) + .05 * Math.sin(k * 9), k * .92)) }
  const cupMat = solid([.55,.38,.26], 1, {side: THREE.DoubleSide})
  add(new THREE.LatheGeometry(cupPts, 40), cupMat, 1.02, -1.85, -.35)
  add(new THREE.TorusGeometry(.30, .055, 10, 28, Math.PI * 1.25), cupMat, 1.56, -1.42, -.35, 0, 0, -2.25)
  add(new THREE.CylinderGeometry(.34, .38, .07, 32), cupMat, 1.02, -1.82, -.35)   // its foot

  // the shell: a cupped fan with a scalloped rim, leaning where the light catches it
  const shellGeo = (() => { const P = [], U = [], I = [], R = 26, A = 44
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
      const a = -1.15 + 2.3 * i / A, r = .68 * j / R * (1 + .05 * Math.sin(a * 11 + phase))
      P.push(Math.sin(a) * r, Math.cos(a) * r * .92, -.16 * (j / R) ** 2 + .03 * Math.sin(a * 11) * j / R)
      U.push(i / A, j / R) }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; I.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1) }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g })()
  add(shellGeo, solid([.50,.36,.27], 2, {side: THREE.DoubleSide}), -1.18, -1.86, -.15, -.5, .25, .35, 1.25)

  // the bent twig, with two smaller branches, lying across the ledge toward the cup
  const twigMat = solid([.30,.19,.11], 1)
  const tube = (pts, r) => new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 36, r, 7)
  add(tube([[-1.05,-1.80,.55],[-.45,-1.74,.30],[.15,-1.80,.42],[.72,-1.66,.18],[1.18,-1.52,-.05]], .042), twigMat, 0, 0, 0)
  add(tube([[.15,-1.80,.42],[.38,-1.62,.62],[.66,-1.55,.78]], .026), twigMat, 0, 0, 0)
  add(tube([[-.45,-1.74,.30],[-.62,-1.58,.55],[-.88,-1.52,.72]], .024), twigMat, 0, 0, 0)

  // the folded cloth, draped over the front edge of the ledge
  const clothGeo = new THREE.PlaneGeometry(1.55, 1.5, 30, 26)
  { const p = clothGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = (y + .75) / 1.5
      const fold = Math.sin(x * 9 + phase) * .07 + Math.sin(x * 23) * .025
      p.setZ(i, fold * (1 - k * .4) - Math.pow(1 - k, 2) * .55) }      // falls over the edge
    clothGeo.computeVertexNormals() }
  add(clothGeo, solid([.36,.23,.16], 3, {side: THREE.DoubleSide}), -.30, -1.94, .92, -1.18, .12, .05, .72)

  // pebbles, each worn smooth and unlike the others
  const pebMat = solid([.31,.25,.19], 4)
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(.16 + rnd() * .13, 2), p = g.attributes.position, v = new THREE.Vector3()
    for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j)
      v.multiplyScalar(1 + (Math.sin(v.x * 21 + i * 7) + Math.sin(v.y * 17)) * .06); p.setXYZ(j, v.x, v.y * .72, v.z) }
    g.computeVertexNormals()
    add(g, pebMat, -1.55 + i * .52 + rnd() * .3, -1.80, .75 - (i % 3) * .5, rnd() * 3, rnd() * 3, 0) }

  // the lamp's own glow — she stands in front of it; this is only the air around her lit
  const glowMat = mat(`varying vec3 vP,vN,vL; varying vec2 vUv; uniform float uGlow,uT,uSeed;
    void main(){ vec2 q = vUv*2.-1.; float r = length(q);
      float flick = .94 + .06*sin(uT*7.3+uSeed) * sin(uT*3.1);
      float halo = exp(-r*r*3.4)*.08 + exp(-r*r*14.)*.18;
      gl_FragColor = vec4(vec3(1.,.50,.18) * halo * uGlow * flick * smoothstep(1.,.55,r), 1.); }`,
    {}, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  const glow = add(new THREE.PlaneGeometry(2.7, 2.7), glowMat, 0, -.3, 2.55)

  // dust turning slowly in the lamplight between the ledge and the wall
  const DUST = Math.round(120 + detail * 220), dustPos = new Float32Array(DUST * 3), dustSeed = new Float32Array(DUST)
  for (let i = 0; i < DUST; i++) { dustPos.set([(rnd() - .5) * 13, -2 + rnd() * 9, -9 + rnd() * 11], i * 3); dustSeed[i] = rnd() }
  const dustGeo = remember(new THREE.BufferGeometry())
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dustMat = remember(new THREE.ShaderMaterial({uniforms: common, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; varying float vA; uniform float uT,uGlow; uniform vec3 uLamp;
      void main(){ vec3 p = position;
        p.x += sin(uT*.11 + aSeed*40.)*.5; p.y += sin(uT*.07 + aSeed*71.)*.4 - fract(uT*.008+aSeed)*1.2; p.z += cos(uT*.09+aSeed*53.)*.4;
        float d = distance(p, uLamp); vA = uGlow * exp(-d*.30) * (.35+.65*fract(aSeed*7.));
        vec4 mv = viewMatrix * vec4(p,1.); gl_PointSize = clamp(26. / -mv.z, 1., 5.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord*2.-1.;
      gl_FragColor = vec4(vec3(1.,.55,.22) * vA * .16 * max(0.,1.-dot(q,q)), 1.); }`}))
  scene.add(new THREE.Points(dustGeo, dustMat))

  // ---- the song drives the lamp; the lamp drives everything else ----
  let build = 0, gather = 0, fig = 0, hush = .6, level = .15, kick = 0, lampX = 0, lampY = -.3, clock = 0
  const look = new THREE.Vector3()
  function step({dt, music}) {
    dt = Math.max(0, Math.min(.1, dt || 0)); clock += dt
    const m = music || {}
    build = damp(build, sat(m.build || 0), dt, .8)
    gather = damp(gather, sat(m.gather || 0), dt, 1.4)
    hush = damp(hush, sat(m.hush ?? .5), dt, .7)
    level = damp(level, sat(m.level ?? .2), dt, 1.2)
    // the figure joins over some seconds after the release, and comes apart as she moves on
    fig = damp(fig, sat(m.after || 0), dt, sat(m.after || 0) > fig ? .34 : .22)
    kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick || 0) * .5)
    const wander = .35 + build * 1.5 + level * .5
    const wantX = Math.sin(clock * .23 + phase) * wander + Math.sin(clock * .071 + phase * 2) * wander * .6
    const wantY = -.25 + Math.sin(clock * .17 + phase) * .22 - gather * .85 - fig * .55 + build * .3
    // she settles to the one place where the shadows join, and leaves it as the figure dissolves
    lampX = damp(lampX, mix(wantX, 0, smooth(fig * 1.15)), dt, 1.1)
    lampY = damp(lampY, wantY + kick * .05, dt, 1.3)
    const flick = .93 + .07 * Math.sin(clock * 6.7 + phase) * Math.sin(clock * 2.9) + kick * .10
    const glowAmt = (.72 + level * .55 + fig * .35) * flick * (1 - gather * .18)
    common.uT.value = clock; common.uGlow.value = glowAmt
    common.uLamp.value.set(lampX, lampY, 2.6)
    common.uFig.value = smooth(fig); common.uBuild.value = build; common.uGather.value = gather
    common.uBreath.value = .5 + .5 * Math.sin(clock * .55 + phase)     // the bird breathes, slowly
    glow.position.set(lampX, lampY, 2.55); glow.quaternion.copy(eye.quaternion)
    const gs = 1 + fig * .35 + kick * .06; glow.scale.set(gs, gs, 1)
    // the camera: near the ledge in the quiet, tilting up the wall as the figure joins, then settling
    const wide = sat((eye.aspect - .62) / .9)
    const dist = mix(8.7, 10.9, smooth(fig)) * mix(1.12, .86, wide) + gather * .8
    eye.position.set(Math.sin(clock * .05 + phase) * .7 * (1 - fig * .6),
      mix(.15, 2.6, smooth(fig)) + Math.sin(clock * .043) * .18, dist)
    look.set(mix(lampX * .25, 0, fig), mix(.25, 6.7, smooth(fig)) + gather * .7, -6)
    eye.lookAt(look)
  }
  function resize(w, h) { eye.aspect = Math.max(.2, w / h); eye.updateProjectionMatrix() }
  resize(width, height); step({dt: 0, music: {}})
  return {scene, eye, step, resize, dispose() { for (const r of resources) r.dispose() }}
}
