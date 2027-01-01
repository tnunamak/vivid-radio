// Hourglasses as large as houses, in which the sand falls up. It rises from the heap at the bottom through the neck and settles under the ceiling,
// and there the song is laid down in it: every sound has its colour, a drum is a thin line, a loud minute is a thick band. So the upper heap is a
// picture of the song that is playing, and the lower one is the song before. Before the great moment the grains stop in the air. With it the whole
// glass turns over, and what was just written begins to rise and be spent. There is one glass, or two crossed at the neck, or a wheel of three.
import {pile, mix, clamp, ss, LIGHT} from "./dream-kit.js"
const {sin, cos, min, max, floor, abs, hypot, pow, PI} = Math, TAU = PI * 2, REACH = 17, LONG = 160, TURN = 3.4
const part = (x, k) => { const s = sin(x * 83.1 + k * 39.47 + 2.1) * 43758.5453; return s - floor(s) }
// the sound's colours from low to high, then a kick's line and a snare's
const SANDS = [
  [[.72, .09, .10], [1.00, .42, .08], [1.05, .74, .24], [.98, .90, .72], [.16, .05, .12], [1.2, 1.14, 1.0]], // a red desert
  [[.06, .16, .52], [.05, .48, .66], [.36, .82, .74], [.96, .92, .78], [.03, .05, .20], [1.15, .50, .36]],   // a shore
  [[.38, .08, .48], [.88, .16, .50], [1.08, .50, .46], [1.08, .84, .60], [.13, .03, .22], [.62, 1.05, 1.1]], // evening
  [[.08, .30, .16], [.44, .60, .14], [.94, .84, .22], [1.05, .96, .80], [.03, .13, .10], [1.1, .36, .30]],   // moss and mustard
  [[.12, .12, .16], [.44, .43, .50], [.88, .87, .92], [1.12, 1.10, 1.06], [.04, .04, .07], [1.1, .24, .12]], // salt and ash
  [[.92, .30, .34], [.98, .66, .22], [.22, .66, .62], [.28, .32, .82], [.10, .08, .20], [1.15, 1.12, 1.06]], // all of them
], METALS = [[.98, .64, .26], [.90, .90, .98], [.34, .13, .08], [.95, .46, .32]]
/** All that one chance x in 0..1 decides about a place: how many glasses, their outline, frame and sand. */
export function blow(x) {
  const many = [1, 2, 3, 1, 3, 2][floor(part(x, 1) * 6)], long = many === 1 ? mix(13.2, 15, part(x, 2)) : 14.6, stout = [0, mix(5.6, 8.2, part(x, 3)), mix(4.6, 6.0, part(x, 3)), mix(3.7, 4.6, part(x, 3))][many], cross = mix(.50, .80, part(x, 4))
  const o = {many, long, stout, belly: mix(.78, 1.45, part(x, 5)), sharp: mix(many > 1 ? 1.2 : .85, 1.9, part(x, 6)), neck: .5, folds: [0, 0, 5, 8, 6][floor(part(x, 7) * 5)], deep: mix(.05, .10, part(x, 8)),
    axes: many === 1 ? [PI / 2] : many === 2 ? [PI / 2 - cross, PI / 2 + cross] : [PI / 6, PI / 2, PI * 5 / 6], posts: 3 + floor(part(x, 9) * 4), twist: part(x, 10) < .5 ? 0 : (part(x, 11) - .5) * 4.4, sand: SANDS[floor(part(x, 12) * SANDS.length)], metal: METALS[floor(part(x, 13) * METALS.length)], hand: part(x, 14) < .5 ? -1 : 1}
  // crossed glasses are as stout as they can be without reaching into each other
  if (many > 1) { const apart = many === 3 ? PI / 3 : min(cross, PI / 2 - cross) * 2, free = () => { for (let i = 5; i <= 20; i++) if (wide(o, i / 20) * (1 + (o.folds ? o.deep : 0)) > i / 20 * long * Math.tan(apart / 2)) return false; return true }; while (!free()) o.stout *= .97 }
  return o
}
export const wide = (o, s) => o.neck + (o.stout - o.neck) * pow(max(sin(PI * .8 * pow(clamp(s), o.belly)), 0), o.sharp)

export function createSands({THREE, water, quality, reduced}, share) {
  const object = new THREE.Group(), phone = quality.detail < 1, V4 = n => ({value: Array.from({length: n}, () => new THREE.Vector4())}), store = new Uint8Array(LONG * 6 * 4), written = new THREE.DataTexture(store, LONG, 6, THREE.RGBAFormat); written.magFilter = written.minFilter = THREE.LinearFilter
  const own = {uForm: {value: new THREE.Vector4(14, 6, 1, 1)}, uMore: {value: new THREE.Vector4(.5, 0, 0, 0)}, uBulb: V4(6), uFall: V4(3), uTint: V4(3), uSand: {value: written}, uMetal: {value: new THREE.Vector3()}, uMany: {value: 1}}, uniforms = {...water.uniforms, ...share, ...own}
  // uBulb: which way it points (cos, sin), how high the sand stands in it, how it is shaken. uFall: from where, to where, how far it has run, how scattered
  const FORM = /* glsl */`uniform vec4 uForm,uMore,uBulb[6],uFall[3],uTint[3];
float wide(float s){ return uMore.x+(uForm.y-uMore.x)*pow(max(sin(2.5132741*pow(clamp(s,.0001,1.),uForm.z)),.0001),uForm.w); }
float folds(float a,float s){ return 1.+uMore.z*cos(a*uMore.y)*smoothstep(.1,.5,s); }
vec3 turned(vec3 q,vec2 d){ return vec3(d.x*q.x-d.y*q.y,d.y*q.x+d.x*q.y,q.z); } // q.x along the glass
`
  const add = (g, m, order) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; if (order) mesh.renderOrder = order; object.add(mesh); return mesh }, grid = (us, vs) => pile().sheet((u, v) => [u, v, 0], us, vs)
  const six = () => ({bulb: [[0, 1, 2, 3, 4, 5], 1]}), heaps = grid(phone ? 48 : 64, [0, .1, .2, .3, .4, .49, .52, .55, .62, .7, .78, .86, .93, 1]).done(THREE, six(), 6), bowls = grid(phone ? 44 : 64, phone ? 16 : 30).done(THREE, six(), 6)
  const sand = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + FORM + /* glsl */`attribute float bulb; varying vec3 p,n; varying mediump vec3 l; varying mediump vec4 g;
vec3 heap(float a,float v,vec4 b){ float top=1.-b.z,s,r; if(v<.52){ s=mix(1.,top,v/.52); r=wide(s)*.955; } else { float R=wide(top)*.955,k=(v-.52)/.48; r=R*(1.-k); s=top-(R*k*.46+b.w*.7*sin(r*2.6-b.w*9.)*k)/uForm.x; } s=max(s,.03); r*=folds(a,s); return vec3(s*uForm.x,cos(a)*r,sin(a)*r); }
void main(){ vec4 b=uBulb[int(bulb+.5)]; float a=position.x*6.2831853,v=position.y; vec3 q=heap(a,v,b),t=heap(a+.03,v,b)-heap(a-.03,v,b),s=heap(a,min(v+.02,1.),b)-heap(a,max(v-.02,0.),b),N=cross(s,t); N=dot(N,N)<1e-9?vec3(-1.,0.,0.):normalize(N); if(v>.985)N=vec3(-1.,0.,0.);
  l=q; g=vec4(v<.52?1.-q.x/uForm.x:b.z,a,(bulb+.5)/6.,smoothstep(.5,.55,v)); vec4 w=modelMatrix*vec4(turned(q,b.xy),1.); p=w.xyz; n=mat3(modelMatrix)*turned(N,b.xy); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform sampler2D uSand; varying vec3 p,n; varying mediump vec3 l; varying mediump vec4 g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; mediump vec4 A=skin(l*.55,normalize(l+vec3(0.,.01,0.))); mediump float side=1.-g.w,q=g.x-side*(.011*sin(g.y*3.+g.x*17.)+.007*sin(g.y*7.-g.x*29.)+.02*(A.b-.5));
  mediump vec4 T=texture2D(uSand,vec2(clamp(q,.004,.996),g.z)); mediump vec3 c=T.rgb*1.25*(.84+.32*A.r); mediump float day=max(dot(N,uSun),0.);
  mediump vec3 L=c*(seaScatter(N)*.42+uSunColor*.52*day+.36+.55*T.a*(.35+.65*g.w)); L+=uSunColor*step(.80,A.r)*day*.18; gl_FragColor=finish(L,p); }`})
  const glass = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: water.glsl + FORM + /* glsl */`attribute float bulb; varying vec3 p,n;
vec3 bowl(float a,float s){ float r=wide(s)*folds(a,s); return vec3(s*uForm.x,cos(a)*r,sin(a)*r); }
void main(){ vec2 d=uBulb[int(bulb+.5)].xy; float a=position.x*6.2831853,s=position.y; vec3 q=bowl(a,s),N=normalize(cross(bowl(a,s+.01)-bowl(a,s-.01),bowl(a+.03,s)-bowl(a-.03,s))); vec4 w=modelMatrix*vec4(turned(q,d),1.); p=w.xyz; n=mat3(modelMatrix)*turned(N,d); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; mediump float f=1.-clamp(dot(N,V),0.,1.),rim=f*f*f,a=.05+.62*rim; mediump vec3 L=mirror(N,V,70.)*(.55+.5*rim)+vec3(.42,.50,.56)*rim; float s=pow(max(dot(reflect(-V,N),uSun),0.),90.); vec4 c=finish(L,p); gl_FragColor=vec4(c.rgb*a+uSunColor*s*.7,a); }`})
  // ---- the grains in the air: an eight-sided crumb, many times. lot: which glass, when, which way out, how far out
  const crumb = pile(), GRAINS = phone ? 320 : 480, lot = []; { const c = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const q of c) { crumb.P.push(...q); crumb.N.push(...q); crumb.T.push(0, 0, 0, 0) } for (const [x, y, z] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) crumb.I.push(x, y, z) }
  for (let i = 0; i < GRAINS; i++) lot.push(i % 6, (i * .61803) % 1, part(i / GRAINS, 1) * TAU, part(i / GRAINS, 2))
  const rising = new THREE.ShaderMaterial({uniforms, vertexShader: water.glsl + FORM + /* glsl */`uniform float uMany; attribute vec4 lot; varying vec3 p,n; varying mediump vec3 c;
void main(){ int i=int(mod(lot.x,uMany)+.5); vec4 F=uFall[i]; float t=fract(lot.y+F.z*(.8+.4*lot.w)),x=mix(F.x,F.y,t),s=abs(x)/uForm.x,r=min((.10+.055*abs(x)+F.w*2.6)*(.25+.75*lot.w),wide(s)*.80),a=lot.z+x*.22; vec2 d=uBulb[i*2].xy; vec3 q=vec3(x,cos(a)*r,sin(a)*r);
  float size=(.085+.10*fract(lot.w*7.))*(1.+.9*uTint[i].w)*smoothstep(0.,.05,t)*(1.-smoothstep(.95,1.,t)); float A=lot.z*5.+t*9.,B=lot.w*31.+t*6.; mat2 X=mat2(cos(A),sin(A),-sin(A),cos(A)),Y=mat2(cos(B),sin(B),-sin(B),cos(B)); vec3 o=position; o.xy=X*o.xy; o.yz=Y*o.yz; /* it tumbles */ vec4 w=modelMatrix*vec4(turned(q,d)+o*size,1.); p=w.xyz; n=mat3(modelMatrix)*o; c=uTint[i].rgb*(.85+.4*fract(lot.w*13.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n; varying mediump vec3 c; void main(){ gl_FragColor=finish(c*(.85+.6*max(dot(normalize(n),uSun),0.)),p); }`})
  // ---- the frame. bar: kind (0 a lid, 1 a post, 2 the rim of the wheel), which bulb, its place round the glass, its twist
  const bars = grid(phone ? 40 : 60, phone ? 18 : 26).done(THREE, {}, 1), bar = new THREE.InstancedBufferAttribute(new Float32Array(9 * 4), 4); bars.setAttribute("bar", bar)
  const metal = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + FORM + /* glsl */`uniform float uMany; attribute vec4 bar; varying vec3 p,n; varying mediump vec2 g;
vec3 beam(float u,float v){ float a=v*6.2831853,R=uMany<1.5?uForm.y*(1.+uMore.z)+1.:wide(1.)*1.12+.35;
  if(bar.x<.5){ float c=-cos(u*3.1415927),r=R*pow(max(sin(u*3.1415927),0.),.32); return vec3(uForm.x+.25+.62*sign(c)*pow(abs(c),.45)+step(0.,c)*1.5*pow(max(1.-r/R,0.),1.5),cos(a)*r,sin(a)*r); }
  if(bar.x<1.5){ float A=bar.z+bar.w*(u-.5),t=.24*(1.+.7*pow(abs(sin(u*12.566)),14.)),r=R-.65+cos(a)*t; return vec3(mix(-uForm.x,uForm.x,u),cos(A)*r-sin(A)*sin(a)*t,sin(A)*r+cos(A)*sin(a)*t); }
  float A=u*6.2831853,r=uForm.x+.3+cos(a)*.34; return vec3(cos(A)*r,sin(A)*r,sin(a)*.5); }
void main(){ vec2 d=uBulb[int(bar.y+.5)].xy; float u=position.x,v=position.y; vec3 q=beam(u,v),N=cross(beam(min(u+.006,1.),v)-beam(max(u-.006,0.),v),beam(u,v+.01)-beam(u,v-.01)); N=dot(N,N)<1e-10?vec3(u<.5?-1.:1.,0.,0.):normalize(N); g=vec2(1.-min(bar.x,1.),length(q.yz)); vec4 w=modelMatrix*vec4(turned(q,d),1.); p=w.xyz; n=mat3(modelMatrix)*turned(N,d); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform mediump vec3 uMetal; varying vec3 p,n; varying mediump vec2 g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; mediump float f=1.-clamp(dot(N,V),0.,1.); mediump vec3 L=uMetal*(seaScatter(N)*.5+uSunColor*.4*max(dot(N,uSun),0.)+.20)+mix(uMetal,vec3(1.),.3)*mirror(N,V,50.)*(.34+.5*f*f*f); mediump float ring=abs(fract(g.y*.55)-.5),px=fwidth(g.y)*.55; L*=1.-.55*g.x*(1.-smoothstep(.07,.10+px,ring)); /* rings turned into the lid */ gl_FragColor=finish(L,p); }`})
  add(heaps, sand); add(crumb.done(THREE, {lot: [lot, 4]}, GRAINS), rising); add(bars, metal); add(bowls, glass, 3).userData.shadow = false
  let it = blow(.5), spin = 0, sway = 0, turning = -1, turns = 0, rest = 0, room = [], fall = [], was = 0, held = 0; const loud = {kick: 0, snare: 0}, soft = [0, 0, 0, 0], jolt = [0, 0, 0, 0, 0, 0], line = [null, null, null]
  const level = v => { let i = 1; while (i < 64 && room[i] < v) i++; return clamp((i - 1 + clamp((v - room[i - 1]) / (room[i] - room[i - 1] || 1))) / 64, .015, .93) } // how high so much sand stands
  const paint = (b, from, to, c, glow) => { for (let i = max(0, floor(from * LONG)); i <= min(LONG - 1, floor(to * LONG)); i++) { const o = (b * LONG + i) * 4; for (let k = 0; k < 3; k++) store[o + k] = 255 * clamp(c[k] / 1.25); store[o + 3] = 255 * clamp(glow) } written.needsUpdate = true }
  const write = () => { const lean = spin + sway
    for (let b = 0; b < 6; b++) { const g = b >> 1, a = (it.axes[g] ?? 0) + (b & 1) * PI + lean; own.uBulb.value[b].set(cos(a), sin(a), g < it.many ? level(fall[g].in[b & 1]) : .015, jolt[b]) }
    for (let g = 0; g < it.many; g++) { const down = fall[g].from, at = k => { const h = own.uBulb.value[g * 2 + k].z, R = wide(it, 1 - h) * .955; return max(.03, 1 - h - R * .46 / it.long) * it.long * (k ? -1 : 1) }; own.uFall.value[g].set(at(down), at(1 - down), fall[g].run, fall[g].wild); own.uTint.value[g].set(...fall[g].tint, fall[g].hit) } }
  return {
    object, size: REACH, name: "sands", get it() { return it }, get fall() { return fall }, get turns() { return turns }, get still() { return held }, store,
    enter(x) {
      it = blow(x); own.uForm.value.set(it.long, it.stout, it.belly, it.sharp); own.uMore.value.set(it.neck, it.folds, it.folds ? it.deep : 0, 0); own.uMetal.value.fromArray(it.metal); own.uMany.value = it.many; heaps.instanceCount = bowls.instanceCount = it.many * 2
      room = [0]; for (let i = 0; i < 64; i++) room.push(room[i] + wide(it, 1 - (i + .5) / 64) ** 2); const all = room[64]; room = room.map(v => v / all)
      spin = turns = sway = 0; turning = -1; rest = was = held = 0; jolt.fill(0); let n = 0; const put = (...a) => bar.setXYZW(n++, ...a)
      for (let b = 0; b < it.many * 2; b++) put(0, b, 0, 0); if (it.many === 1) for (let i = 0; i < it.posts; i++) put(1, 0, i / it.posts * TAU + .3, it.twist); else put(2, 0, 0, 0); bars.instanceCount = n; bar.needsUpdate = true
      fall = it.axes.map((_, g) => ({from: 1, in: [.05, mix(.60, .74, part(x, 30 + g))], run: 0, wild: 0, hit: 0, tint: it.sand[1 + g % 3].slice(), hue: 1}))
      // the song before this one: nobody was here to hear it
      for (let g = 0; g < it.many; g++) for (const b of [g * 2, g * 2 + 1]) { let at = 0, k = 0; while (at < 1) { const r = part(x, 50 + b * 31 + k++), thick = r < .3 ? .012 : .02 + .10 * part(x, 300 + b * 31 + k) ** 2; paint(b, at, at + thick, it.sand[r < .15 ? 4 : r < .3 ? 5 : floor(part(x, 600 + b * 31 + k) * 4)], .1); at += thick } }
      write()
    },
    step({music: M, dt, t = 0}) {
      const loudness = M.level ?? .5, release = M.release ?? 0, calm = 1 - (M.hush ?? 0) * .6; held += ((M.gather ?? 0) - held) * min(1, dt * 4); rest += dt; const go = (1 - .97 * clamp(held * 1.25)) * calm
      const now = [M.hitKick ?? M.bass ?? 0, M.harmonic ?? 0, M.pres ?? 0, M.air ?? 0], over = now.map((x, i) => { const o = x - soft[i]; soft[i] += o * min(1, dt * .8); return o / (.08 + soft[i]) }), struck = {}
      for (const [k, name] of [["kick", "hitKick"], ["snare", "hitSnare"]]) { const x = M[name] ?? 0; struck[k] = x > .3 && x > loud[k] + .08 ? x : 0; loud[k] = x }
      let best = 0; for (let i = 1; i < 4; i++) if (over[i] > over[best]) best = i
      if (release > .25 && was <= .25 && turning < 0) turning = 0; was = release
      if (turning < 0 && rest > 8 && fall.some(f => f.in[f.from] < .07)) turning = 0 // spent: it turns over by itself
      if (turning >= 0) { turning += dt / (reduced ? TURN * 2 : TURN); spin = (turns + ss(0, 1, turning)) * PI * it.hand; if (turning >= 1) { turning = -1; turns++; rest = 0; spin = turns * PI * it.hand; for (const f of fall) f.from = 1 - f.from } }
      const flips = turning < 0 ? 1 : 0; sway = .035 * sin(t * .31) * (reduced ? .3 : 1)
      fall.forEach((f, g) => { const voice = it.many === 1 ? best : (best + g) % 4, hit = it.many === 1 ? max(struck.kick, struck.snare) : [struck.kick, struck.snare, over[2] > .6 ? .4 : 0][g] // crossed glasses share the band between them
        f.hit = max(f.hit * (1 - min(1, dt * 5)), hit); f.wild += ((turning >= 0 ? 1 : .16 * f.hit) - f.wild) * min(1, dt * (turning >= 0 ? 2.5 : 5)); f.run += dt * (.10 + .34 * loudness + .5 * f.hit) * go * (reduced ? .5 : 1) * (.15 + .85 * flips)
        if (over[voice] > .12) f.hue = voice; const drum = struck.kick && hit === struck.kick ? 4 : struck.snare && hit === struck.snare ? 5 : -1; if (drum > 0) line[g] = {c: it.sand[drum], left: .009}
        const to = 1 - f.from, high = level(f.in[to]), more = min(f.in[f.from] - .03, dt * go * flips * (.004 + .030 * loudness ** 1.4 + .035 * f.hit)); if (more > 0) { f.in[f.from] -= more; f.in[to] += more; const top = level(f.in[to]), c = line[g]?.c ?? it.sand[f.hue]; if (line[g] && (line[g].left -= top - high) <= 0) line[g] = null
          paint(g * 2 + to, high, max(top, high) + 1.5 / LONG, c, .25 + .75 * f.hit); f.tint = f.tint.map((x, i) => x + (c[i] * 1.15 - x) * min(1, dt * 9)) }
        jolt[g * 2 + to] = max(jolt[g * 2 + to] * (1 - min(1, dt * 4)), hit * .5); jolt[g * 2 + f.from] *= 1 - min(1, dt * 4) })
      write()
    },
    draw() {},
    clear(x, y, z) { let d = 60; for (let g = 0; g < it.many; g++) { const {x: C, y: S} = own.uBulb.value[g * 2], u = C * x + S * y, r = hypot(-S * x + C * y, z), over = abs(u) - it.long - 1.6
        const thick = it.many === 1 ? it.stout * 1.1 + 1.2 : wide(it, abs(u) / it.long) * 1.1 + .7; d = min(d, over > 0 ? hypot(over, max(0, r - thick)) : r - thick) }
      if (it.many > 1) d = min(d, hypot(hypot(x, y) - it.long - .3, z) - 1.1); return d },
    dispose() { for (const m of object.children) { m.geometry.dispose(); m.material.dispose() } written.dispose() },
  }
}
