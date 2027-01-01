// Small things on a shelf, and their shadows become a great crane. Night first: a deep blue-black
// plaster wall, one rose-gold light (the companion, lower middle) falling off quickly so most of the
// wall lies dark, a faint cold moon tone at the top edge. A shell, a cup, a bent twig, a folded cloth
// and pebbles rest on a stone ledge; their shadows are far larger than they are. As the song builds she
// wanders and the shadows slide; while it draws its breath they find their places — shell and cup open
// into two feathered wings, the twig becomes neck and trailing legs, the cloth the breast — one crane,
// side-on, high on the wall. On the release it beats its wings once, slow and heavy, leaves the wall,
// and behind it the wall's dark opens into night sky over moonlit land; the shelf is a cliff edge, small
// feathers of shade fall past us, and for ten seconds the bird flies away, beat after beat, until small.
// At rest the shelf is a shelf again, and one real feather lies in the cup. Lower middle stays calm.
import {NOISE, WALL_FRAG} from "./night-giantshadow-wall.js"
export const about = {name: "giantshadow", says: "shadows on a night wall join into a crane, and it flies into the sky behind the wall"}
const sat = x => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0))
const sm = x => { x = sat(x); return x * x * (3 - 2 * x) }
const damp = (x, to, dt, rate) => x + (to - x) * (1 - Math.exp(-dt * rate))
const mix = (a, b, k) => a + (b - a) * k

export function create({THREE, quality = {}, random, seed = 17, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / height, .05, 300)
  const detail = Number.isFinite(quality.detail) ? sat(quality.detail) : .5
  const rnd = random || (() => .5), phase = (seed % 977) / 977 * 6.2832
  const resources = new Set(), remember = x => { resources.add(x); return x }
  const common = {uT: {value: 0}, uLamp: {value: new THREE.Vector3(0, -.3, 2.6)}, uGlow: {value: 1},
    uJoin: {value: 0}, uBuild: {value: 0}, uGather: {value: 0}, uSky: {value: 0}, uAway: {value: 0},
    uWing: {value: -.35}, uRest: {value: 0}, uFeatherFall: {value: 0},
    uBird: {value: new THREE.Vector4(.2, 8.4, 1, 1)}, uSeed: {value: phase}}
  const VERT = `varying vec3 vP,vN,vL; varying vec2 vUv;
    void main(){ vL = position; vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz;
      vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`
  const mat = (frag, extra = {}, opts = {}) => remember(new THREE.ShaderMaterial({
    uniforms: {...common, ...extra}, vertexShader: VERT, fragmentShader: frag, ...opts}))

  // ---- the wall: blue-black plaster, one pool of rose-gold, the shadows, and the sky behind it ----
  const wallMat = mat(WALL_FRAG)
  const wall = new THREE.Mesh(remember(new THREE.PlaneGeometry(84, 100)), wallMat)
  wall.position.set(0, 17, -16); scene.add(wall)

  // ---- solid things, lit by the one lamp, with a breath of cold moon fill from above ----
  const solidFrag = `varying vec3 vP,vN,vL; varying vec2 vUv;
    uniform float uT,uGlow,uSeed,uKind,uSky,uRest; uniform vec3 uLamp,uAlbedo;
    ${NOISE}
    void main(){
      vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
      vec3 toL = uLamp - vP; float dist = length(toL); vec3 L = toL/max(dist,.001);
      vec3 V = normalize(cameraPosition - vP);
      float wrap = clamp((dot(N,L)+.55)/1.55, 0., 1.);
      float att = uGlow * 2.9 / (1. + dist*dist*.24);                          // falls off quickly
      float grain = fbm(vL.xy*9. + vL.z*7. + uSeed*9.), fine = vnoise(vL.xy*46. + vL.z*30.);
      vec3 alb = uAlbedo * (.78+.42*grain) * (.92+.16*fine);
      if(uKind > 1.5 && uKind < 2.5){
        alb *= .88 + .20*pow(.5+.5*sin(vUv.x*76.+uSeed), 2.) * vUv.y;
        alb = mix(alb, vec3(.46,.32,.34), .35*pow(1.-abs(dot(N,V)),2.)); }
      if(uKind > 2.5 && uKind < 3.5) alb *= .92 + .12*sin(vUv.x*44.+uSeed)*sin(vUv.y*30.);
      if(uKind > 3.5) alb *= (.7 + .55*fbm(vL.xy*22.+uSeed*4.)) * (.88+.12*sin(vP.y*7.+fbm(vP.xz)*3.));
      vec3 lampCol = mix(vec3(1.,.36,.40), vec3(1.,.60,.27), .55);
      vec3 col = alb * lampCol * wrap*wrap * att;
      col += alb * vec3(.10,.16,.27) * max(N.y,0.) * (.10 + .55*uSky);         // moon from above, stronger once open
      col += alb * vec3(.012,.018,.032);                                       // cold bounce, barely
      float rim = pow(1.-abs(dot(N,V)), 3.) * clamp(dot(N,L)*.5+.5, 0., 1.);
      col += lampCol * rim * att * .30;
      gl_FragColor = vec4(col, 1.); }`
  const solid = (albedo, kind, opts = {}) => mat(solidFrag,
    {uAlbedo: {value: new THREE.Vector3(...albedo)}, uKind: {value: kind}}, opts)
  const add = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
    const m = new THREE.Mesh(remember(geo), material)
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz)
    if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s)
    scene.add(m); return m }

  // the stone ledge — a shelf in the quiet, a cliff edge once the sky opens — and dark ground below
  const ledgeGeo = new THREE.BoxGeometry(17, 1.15, 7.6, 48, 4, 16)
  { const p = ledgeGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const n = (rnd() - .5) * .05
      if (y < .55) p.setXYZ(i, x + n, y + (rnd() - .5) * .06, z + n) }
    ledgeGeo.computeVertexNormals() }
  add(ledgeGeo, solid([.30,.27,.30], 4), 0, -2.42, -2.2)
  add(new THREE.PlaneGeometry(90, 60), solid([.07,.08,.11], 4), 0, -3.02, 6, -Math.PI/2)

  // the cup, with a rolled lip and handle
  const cupPts = []
  for (let i = 0; i <= 20; i++) { const k = i / 20
    cupPts.push(new THREE.Vector2(.30 + .26 * Math.pow(k, .8) + .05 * Math.sin(k * 9), k * .92)) }
  const cupMat = solid([.50,.36,.34], 1, {side: THREE.DoubleSide})
  add(new THREE.LatheGeometry(cupPts, 40), cupMat, 1.02, -1.85, -.35)
  add(new THREE.TorusGeometry(.30, .055, 10, 28, Math.PI * 1.25), cupMat, 1.56, -1.42, -.35, 0, 0, -2.25)
  add(new THREE.CylinderGeometry(.34, .38, .07, 32), cupMat, 1.02, -1.82, -.35)

  // the shell: a cupped fan with a scalloped rim
  const shellGeo = (() => { const P = [], U = [], I = [], R = 26, A = 44
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
      const a = -1.15 + 2.3 * i / A, r = .68 * j / R * (1 + .05 * Math.sin(a * 11 + phase))
      P.push(Math.sin(a) * r, Math.cos(a) * r * .92, -.16 * (j / R) ** 2 + .03 * Math.sin(a * 11) * j / R)
      U.push(i / A, j / R) }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; I.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1) }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g })()
  add(shellGeo, solid([.48,.35,.34], 2, {side: THREE.DoubleSide}), -1.18, -1.86, -.15, -.5, .25, .35, 1.25)

  // the bent twig, lying across the ledge toward the cup
  const twigMat = solid([.27,.19,.15], 1)
  const tube = (pts, r) => new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 36, r, 7)
  add(tube([[-1.05,-1.80,.55],[-.45,-1.74,.30],[.15,-1.80,.42],[.72,-1.66,.18],[1.18,-1.52,-.05]], .042), twigMat, 0, 0, 0)
  add(tube([[.15,-1.80,.42],[.38,-1.62,.62],[.66,-1.55,.78]], .026), twigMat, 0, 0, 0)
  add(tube([[-.45,-1.74,.30],[-.62,-1.58,.55],[-.88,-1.52,.72]], .024), twigMat, 0, 0, 0)

  // the folded cloth, draped over the front edge
  const clothGeo = new THREE.PlaneGeometry(1.55, 1.5, 30, 26)
  { const p = clothGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = (y + .75) / 1.5
      const fold = Math.sin(x * 9 + phase) * .07 + Math.sin(x * 23) * .025
      p.setZ(i, fold * (1 - k * .4) - Math.pow(1 - k, 2) * .55) }
    clothGeo.computeVertexNormals() }
  add(clothGeo, solid([.33,.24,.26], 3, {side: THREE.DoubleSide}), -.30, -1.94, .92, -1.18, .12, .05, .72)

  // pebbles, each worn smooth and unlike the others
  const pebMat = solid([.28,.26,.28], 4)
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(.16 + rnd() * .13, 2), p = g.attributes.position, v = new THREE.Vector3()
    for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j)
      v.multiplyScalar(1 + (Math.sin(v.x * 21 + i * 7) + Math.sin(v.y * 17)) * .06); p.setXYZ(j, v.x, v.y * .72, v.z) }
    g.computeVertexNormals()
    add(g, pebMat, -1.55 + i * .52 + rnd() * .3, -1.80, .75 - (i % 3) * .5, rnd() * 3, rnd() * 3, 0) }

  // one real feather, lying in the cup at rest: a bent vane with a pale shaft, grown by uRest
  const featherGeo = new THREE.PlaneGeometry(.34, 1.5, 8, 24)
  { const p = featherGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = y / 1.5 + .5
      p.setXYZ(i, x * Math.sin(Math.PI * Math.min(1, k * 1.15)), y, -.22 * k * k + Math.abs(x) * .35) }
    featherGeo.computeVertexNormals() }
  const featherMat = mat(`varying vec3 vP,vN,vL; varying vec2 vUv;
    uniform float uGlow,uRest,uSeed; uniform vec3 uLamp;
    void main(){
      float shaft = 1.-smoothstep(.012,.03,abs(vUv.x-.5));
      float barbs = .75 + .25*sin((vUv.y*90. + abs(vUv.x-.5)*26.) + uSeed);
      float edge = smoothstep(0.,.10,vUv.x)*(1.-smoothstep(.90,1.,vUv.x))*smoothstep(0.,.06,vUv.y)*(1.-smoothstep(.94,1.,vUv.y));
      vec3 alb = mix(vec3(.30,.34,.44), vec3(.62,.58,.52), shaft) * barbs;
      float dist = length(uLamp - vP);
      vec3 col = alb * mix(vec3(1.,.36,.40), vec3(1.,.60,.27), .55) * uGlow * 2.2/(1.+dist*dist*.24);
      col += alb * vec3(.10,.16,.27) * .35;
      gl_FragColor = vec4(col, edge * uRest); }`,
    {}, {transparent: true, depthWrite: false, side: THREE.DoubleSide})
  const feather = add(featherGeo, featherMat, 1.10, -1.28, -.30, -.55, .2, .5, .001)
  feather.renderOrder = 4

  // the lamp's own glow — she stands in front of it; this is only the air around her lit
  const glowMat = mat(`varying vec3 vP,vN,vL; varying vec2 vUv; uniform float uGlow,uT,uSeed;
    void main(){ vec2 q = vUv*2.-1.; float r = length(q);
      float flick = .94 + .06*sin(uT*7.3+uSeed) * sin(uT*3.1);
      float halo = exp(-r*r*3.4)*.07 + exp(-r*r*14.)*.16;
      gl_FragColor = vec4(mix(vec3(1.,.36,.40), vec3(1.,.60,.27), .5) * halo * uGlow * flick * (1.-smoothstep(.55,1.,r)), 1.); }`,
    {}, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  const glow = add(new THREE.PlaneGeometry(2.7, 2.7), glowMat, 0, -.3, 2.55)

  // dust turning slowly in the lamplight
  const DUST = Math.round(110 + detail * 200), dustPos = new Float32Array(DUST * 3), dustSeed = new Float32Array(DUST)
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
      gl_FragColor = vec4(mix(vec3(1.,.36,.40), vec3(1.,.60,.27), .5) * vA * .15 * max(0.,1.-dot(q,q)), 1.); }`}))
  scene.add(new THREE.Points(dustGeo, dustMat))

  // small feathers of shade falling past us while the bird leaves: soft vanes with a moonlit edge
  const FALL = Math.round(26 + detail * 30), fallPos = new Float32Array(FALL * 3), fallSeed = new Float32Array(FALL)
  for (let i = 0; i < FALL; i++) { fallPos.set([0, 0, 0], i * 3); fallSeed[i] = rnd() }
  const fallGeo = remember(new THREE.BufferGeometry())
  fallGeo.setAttribute("position", new THREE.BufferAttribute(fallPos, 3))
  fallGeo.setAttribute("aSeed", new THREE.BufferAttribute(fallSeed, 1))
  const fallMat = remember(new THREE.ShaderMaterial({uniforms: common, transparent: true, depthWrite: false,
    vertexShader: `attribute float aSeed; varying float vA; varying float vRot;
      uniform float uT,uFeatherFall,uSeed;
      void main(){
        float cyc = fract(uT*.045 + aSeed*9.31);              // each feather falls on its own slow cycle
        vec3 p;
        p.x = sin(aSeed*80.+uSeed)*5.5 + sin(uT*.5+aSeed*40.)*.8 + cyc*2.0;
        p.y = mix(10.5, -2.6, cyc) + sin(uT*.8+aSeed*60.)*.35;
        p.z = mix(-9., 4.5, cyc*cyc);
        vRot = uT*(.4+aSeed*.7) + aSeed*40.;
        vA = uFeatherFall * smoothstep(0.,.12,cyc) * (1.-smoothstep(.82,1.,cyc));
        vec4 mv = viewMatrix * vec4(p,1.);
        gl_PointSize = clamp(300. / -mv.z, 4., 90.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying float vRot;
      void main(){ vec2 q = gl_PointCoord*2.-1.;
        float c = cos(vRot), s = sin(vRot); q = mat2(c,-s,s,c)*q;
        float w = max(.002, .30*sin(3.1416*clamp(q.y*.5+.5,0.,1.)));
        float vane = (1.-smoothstep(w*.55, w, abs(q.x))) * (1.-smoothstep(.86,1.,abs(q.y)));
        float shaft = 1.-smoothstep(.015,.05,abs(q.x));
        float barbs = .8 + .2*sin(q.y*46. + abs(q.x)*30.);
        vec3 col = mix(vec3(.015,.022,.040), vec3(.30,.38,.52), shaft*.7);
        col += vec3(.12,.18,.30) * smoothstep(w*.55,w,abs(q.x)) * vane;   // moonlit edge
        gl_FragColor = vec4(col*barbs, vane * vA * .92); }`}))
  const falling = new THREE.Points(fallGeo, fallMat); falling.renderOrder = 5; falling.frustumCulled = false
  scene.add(falling)

  // ---- the song drives the lamp and the joining; the release starts the flight ----
  let build = 0, gather = 0, join = 0, hush = .6, level = .15, kick = 0
  let lampX = 0, lampY = -.3, clock = 0, flyT = -1, prevRel = 0, rest = 0
  const look = new THREE.Vector3()
  function step({dt, music}) {
    dt = Math.max(0, Math.min(.1, dt || 0)); clock += dt
    const m = music || {}
    build = damp(build, sat(m.build), dt, .8)
    gather = damp(gather, sat(m.gather), dt, 1.4)
    hush = damp(hush, m.hush === undefined ? .5 : sat(m.hush), dt, .7)
    level = damp(level, m.level === undefined ? .2 : sat(m.level), dt, 1.2)
    kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick) * .5)
    const after = sat(m.after), rel = sat(m.release)
    // shadows slide together while the song draws its breath; the build only begins the alignment
    if (flyT < 0) join = damp(join, sat(build * .22 + gather * 1.05), dt, .8)
    else join = damp(join, 1, dt, 1.2)
    if (rel > .1 && prevRel <= .1 && (flyT < 0 || flyT > 14)) flyT = 0      // the release
    if (flyT < 0 && after > .55 && join > .75) flyT = 0                      // a release we somehow missed
    prevRel = rel
    if (flyT >= 0 && (after > .02 || flyT < 12)) flyT += dt
    if (gather > .5 && flyT > 14) { flyT = -1; rest = 0 }                    // a new song's breath resets
    const ft = Math.max(0, flyT)
    const sky = flyT < 0 ? 0 : sm((ft - .35) / 4.2)                          // wall opens over ~4 seconds
    const away = flyT < 0 ? 0 : sm((ft - .8) / 9.2)                          // ten seconds of flight
    // one slow heavy beat first, then beat after beat, easing as it shrinks
    let wing
    if (flyT < 0) wing = -.35 + Math.sin(clock * .55 + phase) * .08 * join   // held, breathing
    else if (ft < .7) wing = mix(-.35, -.85, sm(ft / .7))                    // wings rise first
    else if (ft < 2.6) wing = mix(-.85, 1, sm((ft - .7) / 1.9))              // then one slow heavy beat down
    else wing = Math.cos((ft - 2.6) * 2.65) * .82 * Math.exp(-away * .8)
    const restWant = (flyT > 10.5 || (flyT > 5 && after < .28)) && gather < .3 ? 1 : 0
    rest = damp(rest, restWant, dt, .45)
    const featherFall = flyT < 0 ? 0 : sm(ft / .8) * (1 - sm((ft - 6) / 3.5))
    // the bird: assembled high on the wall, then away over the land, shrinking to a speck
    const bx = mix(.2, 7.6, away), by = 8.4 + Math.sin(away * Math.PI) * 2.0 + away * 3.6
    const bs = mix(.92, .14, Math.pow(away, .8))
    common.uBird.value.set(bx, by, bs, 1)
    // she wanders wider with the build, sinks in the breath, settles where the shadows join
    const wander = (.35 + build * 1.5 + level * .5) * (1 - join * .92)
    const wantX = Math.sin(clock * .23 + phase) * wander + Math.sin(clock * .071 + phase * 2) * wander * .6
    const wantY = -.25 + Math.sin(clock * .17 + phase) * .22 - gather * .8 - join * .35 + build * .3
    lampX = damp(lampX, wantX, dt, 1.1)
    lampY = damp(lampY, wantY + kick * .05, dt, 1.3)
    const flick = .93 + .07 * Math.sin(clock * 6.7 + phase) * Math.sin(clock * 2.9) + kick * .10
    const glowAmt = (.74 + level * .55 + join * .3 + after * .25) * flick * (1 - gather * .15)
    common.uT.value = clock; common.uGlow.value = glowAmt
    common.uLamp.value.set(lampX, lampY, 2.6)
    common.uJoin.value = sm(join); common.uBuild.value = build; common.uGather.value = gather
    common.uSky.value = sky * (1 - rest * .88); common.uAway.value = away
    common.uWing.value = wing; common.uRest.value = sm(rest); common.uFeatherFall.value = featherFall
    feather.scale.setScalar(Math.max(.001, sm(rest)))
    feather.rotation.z = .5 + Math.sin(clock * .4 + phase) * .03 * rest
    glow.position.set(lampX, lampY, 2.55); glow.quaternion.copy(eye.quaternion)
    const gs = 1 + join * .3 + kick * .06; glow.scale.set(gs, gs, 1)
    // camera: near the shelf in the quiet, tilting up as the crane forms, following it away,
    // then settling back down to the cup and the feather. Lower middle stays calm throughout.
    const wide = sat((eye.aspect - .62) / .9)
    const flyW = flyT < 0 ? 0 : sm(ft / 2.5) * (1 - sm(rest))
    const dist = mix(mix(8.7, 10.6, sm(join)), 11.4, flyW) * mix(1.12, .86, wide) + gather * .6 - rest * 2.6
    eye.position.set(Math.sin(clock * .05 + phase) * .7 * (1 - join * .6) + bx * .06 * flyW,
      mix(mix(.15, 2.3, sm(join)), 3.1, flyW) + Math.sin(clock * .043) * .16 - rest * 1.7, dist)
    look.set(mix(mix(lampX * .25, .1, join), bx * .55, flyW) * (1 - rest) + rest * .95,
      mix(mix(1.0, 6.4, sm(join)), by * .72, flyW) * (1 - rest) + rest * -.9, -6)
    eye.lookAt(look)
  }
  function resize(w, h) { eye.aspect = Math.max(.2, w / h); eye.updateProjectionMatrix() }
  resize(width, height); step({dt: 0, music: {}})
  return {scene, eye, step, resize, dispose() { for (const r of resources) r.dispose() }}
}
