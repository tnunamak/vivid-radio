// A mobile as tall as a tower, hung from nothing, with moons for weights. Each moon is a note. The one that is played fills to a full moon and
// pulls its arm down, then it wanes to a crescent, passes through dark and waits to be played again. Low sounds take the large moons, high ones the
// small. Before the song's great moment all of them grow thin and the arms stand still, and with it every moon is full at once.
// How the arms hang from each other is drawn anew for each place (hang), so no two of them have the same outline.
import {pile, mix, clamp, unit, LIGHT} from "./dream-kit.js"
const {sin, cos, min, max, floor, abs, exp, hypot, sqrt, PI} = Math, TAU = PI * 2, REACH = 17, MOST = 16
const lots = x => { let s = floor(x * 4294967295) ^ 0x5bd1e995; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const SETS = [ // two colours for the moons, one for the arms and threads
  [[1.10, .98, .78], [1.15, .60, .36], [.86, .10, .12]], [[.80, .95, 1.15], [1.10, 1.00, .84], [1.0, .62, .20]], [[1.15, .70, .74], [.90, .86, 1.15], [.14, .15, .34]], [[1.12, .90, .50], [.60, .96, .92], [.95, .93, .98]],
]
/** The arms and moons of one place, the highest first. An arm hangs by a thread from an end of the arm before it, and is held where it balances. */
export function hang(x) {
  const r = lots(x), arms = [], moons = [], style = floor(r() * 3) /* 0 a stair of arms, 1 a tree, 2 something of both */, want = style ? 6 + floor(r() * 5) : 5 + floor(r() * 3) // a stair is the taller the more hang on it
  const moon = size => { moons.push({r: size, kind: floor(r() * 5), hue: r(), thread: .3 + r() * r() * 2.2}); return {moon: moons.length - 1, w: size * size, deep: 0} }
  const arm = (depth, left, span) => { const a = {span, bow: span * mix(.05, .16, r()), drop: 0, side: r() < .5 ? 0 : 1, yaw: r() * TAU, turn: (r() < .5 ? -1 : 1) * mix(.05, .16, r()), ends: [], hold: .5, up: null}, i = arms.push(a) - 1
    const fork = left >= 5 && (style === 1 || style === 2 && depth === 1), most = depth === 0 ? 5 : 4.2, size = () => mix(1.7, most, r() ** 1.2), rest = left - 1
    const one = fork ? arm(depth + 1, floor(left / 2), span * mix(.52, .68, r())) : moon(size()), two = left > 2 ? arm(depth + 1, fork ? left - floor(left / 2) : rest, span * mix(fork ? .5 : .74, fork ? .7 : .92, r())) : moon(size())
    a.ends = a.side ? [two, one] : [one, two]; a.hold = clamp(a.ends[1].w / (a.ends[0].w + a.ends[1].w), .26, .74); for (const e of a.ends) if (e.arm !== undefined) { arms[e.arm].up = [i, a.ends.indexOf(e)]; arms[e.arm].drop = 2.6 + 1.6 * r() + (e === two && !fork ? moons[one.moon].r * 1.1 + moons[one.moon].thread * .6 : 0) }
    if (one.moon !== undefined && two.moon !== undefined) a.span = max(a.span, moons[one.moon].r + moons[two.moon].r + .8) // side by side
    return {arm: i, w: one.w + two.w} }
  arm(0, want, style === 1 ? 19 : 15); const it = {arms, moons, style, set: SETS[floor(r() * SETS.length)]}, yaws = arms.map(a => a.yaw)
  // turn the arms every which way: where two moons would meet, the lower arm is let down a little more
  for (let n = 0, free = 0; n < 80 && free < 26; n++) { for (const a of arms) { a.yaw = r() * TAU; a.tilt = (r() - .5) * .8 } settle(it); free++
    for (let i = 0; i < moons.length; i++) for (let k = 0; k < i; k++) { const a = moons[i], b = moons[k], near = hypot(a.m[0] - b.m[0], a.m[1] - b.m[1], a.m[2] - b.m[2]) - (a.r + b.r) * 1.05 - .2; if (near >= 0) continue; free = 0
      const low = a.m[1] < b.m[1] ? a : b, own = low.of[0]; if (own === (low === a ? b : a).of[0]) own.span -= near; else (own.up ? own : (low === a ? b : a).of[0]).drop += .9 } }
  arms.forEach((a, i) => { a.yaw = yaws[i]; a.tilt = 0 }); return it
}
/** Where everything is now: c = the middle of each arm, e = its two ends, m = the middle of each moon. */
export function settle({arms, moons}, scale = 1, top = 0) {
  for (const a of arms) { const from = a.up ? arms[a.up[0]].e[a.up[1]] : [0, top, 0], t = a.tilt ?? 0; a.from = from; a.c = [from[0], from[1] - a.drop * scale, from[2]]; const u = [cos(a.yaw) * cos(t), sin(t), sin(a.yaw) * cos(t)]
    a.e = [-a.hold, 1 - a.hold].map(k => { const l = k * a.span * scale; return [a.c[0] + u[0] * l, a.c[1] + u[1] * l - a.bow * scale * min(1, abs(k) * 1.4), a.c[2] + u[2] * l] })
    a.ends.forEach((n, k) => { if (n.moon !== undefined) { const m = moons[n.moon], q = a.e[k]; m.m = [q[0], q[1] - (m.thread + m.r) * scale, q[2]]; m.of = [a, k] } }) }
}
export function createMoons({THREE, water, quality, random, reduced}, share) {
  const object = new THREE.Group(), phone = quality.detail < 1, own = {uInk: {value: [0, 1, 2].map(() => new THREE.Vector3())}}, uniforms = {...water.uniforms, ...share, ...own}
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; object.add(mesh); return mesh }, list = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a }
  const ball = pile(); ball.sheet((u, v) => { const a = u * TAU, b = v * PI; return [cos(a) * sin(b), cos(b), sin(a) * sin(b)] }, phone ? 30 : 48, phone ? 18 : 30, [0, 0, 0, 0], true)
  const at = list(MOST), how = list(MOST), balls = ball.done(THREE, {}, 1); balls.setAttribute("at", at); balls.setAttribute("how", how)
  // how: its phase (0 full, pi dark), what kind of moon, its own number, how brightly it rings
  const skin_ = new THREE.ShaderMaterial({uniforms, vertexShader: water.glsl + /* glsl */`attribute vec4 at,how; varying vec3 p,n; varying mediump vec3 l,s; varying mediump vec4 g;
void main(){ vec4 w=modelMatrix*vec4(at.xyz+position*at.w,1.),c=modelMatrix*vec4(at.xyz,1.); p=w.xyz; n=mat3(modelMatrix)*position; float a=how.z*40.,C=cos(a),S=sin(a); l=vec3(C*position.x-S*position.z,position.y,S*position.x+C*position.z); l.xy=mat2(.92,.39,-.39,.92)*l.xy; g=vec4(how.yzw,at.w);
  vec3 to=normalize(cameraPosition-c.xyz),side=normalize(cross(vec3(0.,1.,0.),to)+vec3(1e-4,0.,0.)); s=normalize(to*cos(how.x)+(side*.94+cross(to,side)*.34)*sin(how.x)); /* the light that makes the phase comes from where we would see it */ gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform mediump vec3 uInk[3]; varying vec3 p,n; varying mediump vec3 l,s; varying mediump vec4 g;
void main(){ vec3 V=normalize(cameraPosition-p); mediump vec3 N=normalize(n),e=normalize(l); mediump float k=floor(g.x+.5),face=clamp(dot(N,V),0.,1.),on=dot(N,normalize(s)),lit=smoothstep(-.05,.09,on); mediump vec4 A=skin(e*.40+g.y*7.,e); mediump vec3 c=mix(uInk[0],uInk[1],step(.55,fract(g.y*13.))),night=vec3(0.);
  if(k<1.5){ c*=mix(.62,1.,smoothstep(.40,.56,A.b*.6+A.r*.4)); for(int i=0;i<6;i++){ float h=float(i)*2.399+g.y*50.; mediump vec3 q=normalize(vec3(cos(h),1.5*sin(h*1.7),sin(h))); mediump float r=.17+.05*float(i),d=distance(e,q)/r; c*=1.-.34*(1.-smoothstep(.75,1.,d))+.30*(1.-smoothstep(0.,.16,abs(d-1.))); } } // seas and craters
  else if(k<2.5){ mediump float b=e.y*7.+A.b*2.2+g.y*9.; c=mix(c,c.brg*.8,smoothstep(-.2,.5,sin(b)))*(.84+.16*sin(b*3.1)); } // bands
  else if(k<3.5){ mediump float land=smoothstep(.50,.54,A.b*.7+A.r*.3),cloud=smoothstep(.55,.72,skin(e*.7+3.,e).b); c=mix(mix(vec3(.05,.36,.95),vec3(.30,.78,.30),land),vec3(1.15),cloud); night=vec3(1.5,.85,.25)*land*step(.62,A.r)*(1.-lit); } // a small world, with towns that light up in its night
  else { mediump float crack=(1.-smoothstep(.03,.22,A.a)); c*=mix(1.,.45,crack); night=uInk[1]*crack*(.5+g.z)*(1.-lit); }
  mediump float edge=(1.-face); mediump vec3 L=c*(lit*(.62+.50*max(on,0.))*(1.+.75*g.z)+.035)+night+seaScatter(-V)*edge*edge*.30+c*uSunColor*.05*max(dot(N,uSun),0.); gl_FragColor=finish(L,p); }`})
  const wire = pile(); wire.sheet((u, v) => [u, v, 0], phone ? 9 : 16, phone ? 6 : 10, [0, 0, 0, 0])
  const RODS = MOST * 3, from = list(RODS), to = list(RODS), wires = wire.done(THREE, {}, 1); wires.setAttribute("from", from); wires.setAttribute("to", to)
  // An arm is two pieces from where it is held to its ends; a thread is one. from.w how thick, to.w how much it bends
  const lacquer = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + /* glsl */`attribute vec4 from,to; varying vec3 p,n; varying mediump vec2 g;
void main(){ float u=position.x,a=position.y*6.2831853; vec3 d=to.xyz-from.xyz,c=from.xyz+d*u; c.y+=to.w*u*(1.-u); d.y+=to.w*(1.-2.*u); vec3 T=normalize(d+vec3(0.,1e-5,0.)),X=normalize(cross(T,abs(T.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))),Y=cross(X,T),o=X*cos(a)+Y*sin(a);
  float thick=step(.08,from.w),r=from.w*mix(1.,mix(1.25,.7,u),thick); r=max(r,distance(cameraPosition,(modelMatrix*vec4(c,1.)).xyz)*.0011); vec4 w=modelMatrix*vec4(c+o*r,1.); p=w.xyz; n=mat3(modelMatrix)*o; g=vec2(thick,u); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform mediump vec3 uInk[3]; varying vec3 p,n; varying mediump vec2 g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; mediump vec3 c=mix(uInk[0]*.7,uInk[2],g.x); mediump float f=1.-clamp(dot(N,V),0.,1.); mediump vec3 L=c*(seaScatter(N)*.55+uSunColor*.45*max(dot(N,uSun),0.)+.34)+mirror(N,V,60.)*(.06+.5*f*f*f); gl_FragColor=finish(L,p); }`})
  add(balls, skin_); add(wires, lacquer)
  let it = hang(.5), scale = 1, top = 0, order = [], walk = 0, soft = {pres: 0, air: 0}, wait = {kick: 0, snare: 0, pres: 0, air: 0}, loud = {kick: 0, snare: 0}, was = 0, full = 0, still = 0
  const strike = (m, v) => { m.goal = m.u > PI ? TAU : 0; m.hot = max(m.hot, v); m.ring = .22; const [a, k] = m.of; a.push += (k ? -1 : 1) * v * (reduced ? .25 : 1) * m.r * .34; a.spin += (k ? 1 : -1) * v * (reduced ? .1 : .35) }
  const write = () => {
    settle(it, scale, top); it.moons.forEach((m, i) => { at.setXYZW(i, ...m.m, m.r * scale * (1 + .05 * m.hot)); how.setXYZW(i, m.u, m.kind, m.hue, m.hot) }); let n = 0; const put = (a, b, thick, bend) => { from.setXYZW(n, a[0], a[1], a[2], thick); to.setXYZW(n++, b[0], b[1], b[2], bend) }
    for (const a of it.arms) { put(a.from, a.c, .05, 0); a.e.forEach((q, k) => { put(a.c, q, .24 * sqrt(scale), a.bow * scale * 1.5); const m = it.moons[a.ends[k].moon]; if (m) put(q, m.m, .05, 0) }) }
    balls.instanceCount = it.moons.length; wires.instanceCount = n; at.needsUpdate = how.needsUpdate = from.needsUpdate = to.needsUpdate = true }
  return {
    object, size: REACH, name: "moons", get it() { return it },
    enter(x) {
      it = hang(x); it.set.forEach((c, i) => own.uInk.value[i].fromArray(c)); for (const a of it.arms) Object.assign(a, {tilt: 0, push: 0, spin: 0}); for (const m of it.moons) Object.assign(m, {u: TAU - 2.4, goal: null, hot: 0, ring: 0})
      // as large as fits: its height, and its breadth whichever way the arms turn
      settle(it); let low = 0, wide = 0; for (const a of it.arms) { a.wide = max(a.hold, 1 - a.hold) * a.span; a.out = a.up ? it.arms[a.up[0]].out + (a.up[1] ? 1 - it.arms[a.up[0]].hold : it.arms[a.up[0]].hold) * it.arms[a.up[0]].span : 0; wide = max(wide, a.out + a.wide) } for (const m of it.moons) low = min(low, m.m[1] - m.r)
      scale = min(1.5, (REACH * 2 + 1) / -low, 13.5 / (wide * .72)); top = -low * scale / 2; order = it.moons.map((m, i) => i).sort((a, b) => it.moons[b].r - it.moons[a].r); walk = order.length / 2; full = still = 0; write()
    },
    step({music: M, dt}) {
      const level = M.level ?? .5, release = M.release ?? 0, n = order.length, low = max(1, floor(n * .3)); for (const k in wait) wait[k] -= dt; still += ((M.gather ?? 0) - still) * min(1, dt * 3)
      const by = i => it.moons[order[clamp(floor(i), 0, n - 1)]]
      for (const [k, name] of [["kick", "hitKick"], ["snare", "hitSnare"]]) { const x = M[name] ?? 0; if (x > .3 && x > loud[k] + .08 && wait[k] <= 0) { wait[k] = .2; strike(k === "kick" ? by(random() * low) : by(low + random() * low), .5 + .5 * x) } loud[k] = x }
      for (const [k, gate] of [["pres", .08], ["air", .09]]) { const x = (M[k] ?? 0) - soft[k]; soft[k] += x * (x > 0 ? .1 : .2); if (x > gate && wait[k] <= 0) { wait[k] = .14; if (k === "pres") { walk += [-2, -1, 1, 2][floor(random() * 4)]; if (walk < low) walk += 3; if (walk > n - 1) walk -= 4; strike(by(walk), clamp(.35 + x * 1.5)) } else strike(by(n - 1 - random() * low), clamp(.3 + x)) } }
      if (release > .25 && was <= .25) { full = 3.2; for (const m of it.moons) strike(m, 1) } was = release; full -= dt
      for (const m of it.moons) { // on its way to full it hurries; then it stays a moment, wanes, goes dark and rests as a thin new crescent on the other side
        if (m.goal !== null) { m.u += (m.goal - m.u) * (1 - exp(-dt * 13)); if (abs(m.goal - m.u) < .03) { m.u = 0; m.goal = null } } else if (full > 0) m.ring = .3; else if (m.ring > 0) m.ring -= dt; else { const end = TAU - 2.4; if (m.u < end) m.u = min(end, m.u + dt * (2 + 1.2 * level) * (m.u > 2.3 && m.u < 3.9 ? 1.8 : 1)); }
        m.hot *= 1 - dt * (full > 0 ? .5 : 1.7) }
      for (const a of it.arms) { a.push += (-a.tilt * 9 - a.push * 1.1) * dt; a.tilt = clamp(a.tilt + a.push * dt, -.42, .42); a.spin *= 1 - dt * .7; a.yaw += dt * (a.turn * (.6 + 1.6 * level + 3 * max(0, full) / 3.2) * (1 - .9 * still) + a.spin * (1 - still)) * (reduced ? .4 : 1) }
      write()
    },
    draw() {},
    clear(x, y, z) { let d = 60; for (const m of it.moons) d = min(d, hypot(x - m.m[0], y - m.m[1], z - m.m[2]) - m.r * scale - .7)
      for (const a of it.arms) for (const q of a.e) { const c = a.c, X = q[0] - c[0], Y = q[1] - c[1], Z = q[2] - c[2], k = clamp(((x - c[0]) * X + (y - c[1]) * Y + (z - c[2]) * Z) / (X * X + Y * Y + Z * Z)); d = min(d, hypot(x - c[0] - X * k, y - c[1] - Y * k, z - c[2] - Z * k) - .9) } return d },
    dispose() { balls.dispose(); wires.dispose(); skin_.dispose(); lacquer.dispose() },
  }
}
