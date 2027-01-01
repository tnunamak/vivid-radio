// A globe that wears one sky and has another inside, with a zip wound round it from top to bottom. A ball of night that opens on noon, or a
// ball of clouds that opens on stars. The drums pull the slider, tooth by tooth, and it waits on the spot between two strokes; what is above it
// springs apart like the peel of an orange. The tune runs along the open teeth as beads of light. On the song's great moment it flies open
// from pole to pole. Then it draws itself shut again, and the next time there is another sky inside.
import {pile, mix, clamp, unit, LIGHT} from "./dream-kit.js"
const {sin, cos, min, max, floor, abs, exp, hypot, sqrt, PI} = Math, TAU = PI * 2, R = 11.8
// high, low, cloud (or star), then how much cloud and how many stars. The first four are light, the others dark: a globe wears one kind and holds the other
export const SKIES = [
  [[.10, .42, 1.05], [.62, .90, 1.10], [1.25, 1.18, 1.10], 1, 0],     // noon
  [[.40, .16, .62], [1.35, .50, .20], [1.35, .74, .46], .9, 0],       // the sun goes down
  [[.20, .70, .72], [1.10, .98, .62], [1.20, .86, .92], .8, 0],       // early
  [[1.00, .38, .60], [1.15, .82, .72], [1.25, 1.05, .98], 1, 0],      // rose
  [[.012, .016, .085], [.05, .05, .24], [1.5, 1.15, .62], .12, 1],    // night
  [[.05, .008, .09], [.20, .025, .20], [1.3, .80, 1.05], .15, 1],     // plum night
  [[.004, .045, .070], [.01, .15, .17], [.95, 1.4, 1.2], .15, 1],     // green night
]
const LININGS = [[.86, .10, .16], [.92, .50, .10], [.16, .46, .50], [.62, .16, .60], [.90, .74, .52]], METALS = [[1.0, .66, .26], [.95, .93, .98], [1.0, .50, .34]]
const part = (x, k) => { const s = sin(x * 91.7 + k * 47.13 + 1.3) * 43758.5453; return s - floor(s) }
/** All that one chance x in 0..1 decides about a globe. */
export function wear(x) {
  const strands = [1, 1, 2, 1, 3][floor(part(x, 1) * 5)], light = part(x, 3) < .4, of = (k, bright) => bright ? floor(part(x, k) * 4) : 4 + floor(part(x, k) * 3)
  return {strands, turns: (strands > 1 ? 1.1 : 2.1) + part(x, 2) * (strands > 1 ? 1.5 : 2.2), hand: part(x, 4) < .5 ? -1 : 1, tall: mix(-.16, .30, part(x, 5)), pear: mix(-.20, .20, part(x, 6)), tooth: mix(.85, 1.45, part(x, 7)),
    skin: of(8, light), inside: n => of(20 + n, !light), lining: LININGS[floor(part(x, 9) * 5)], metal: METALS[floor(part(x, 10) * 3)], tilt: (part(x, 11) - .5) * 1.5, turn: part(x, 12) * TAU}
}

export function createZip({THREE, water, quality, reduced}, share) {
  const object = new THREE.Group(), body = new THREE.Group(), phone = quality.detail < 1, V3 = () => ({value: new THREE.Vector3()}); object.add(body)
  const own = {uForm: {value: new THREE.Vector4(3, 1, 1, 1)}, uShape: {value: new THREE.Vector2()}, uNow: {value: new THREE.Vector4(.5, .3, 0, .74)}, uTick: {value: 0}, uSwing: {value: 0}, uRun: {value: Array.from({length: 6}, () => new THREE.Vector4(0, 0, 0, 0))},
    uHi: {value: [new THREE.Vector3(), new THREE.Vector3()]}, uLo: {value: [new THREE.Vector3(), new THREE.Vector3()]}, uPuff: {value: [new THREE.Vector3(), new THREE.Vector3()]}, uKind: {value: new THREE.Vector4()}, uLining: V3(), uMetal: V3(), uShine: {value: 0}}, uniforms = {...water.uniforms, ...share, ...own}
  const PLACE = /* glsl */`uniform vec4 uForm,uNow; uniform vec2 uShape; uniform float uTick; uniform vec4 uRun[6];
// uForm: turns, strands, hand, tooth. uNow: how far down the slider is (0..pi), how far it gapes, how it flutters, how large the inner globe is
vec3 globe(float th,float a){ float c=cos(th),r=sin(th)*(1.-.35*uShape.x)*(1.+uShape.y*c); return vec3(cos(a)*r,c*(1.+uShape.x),sin(a)*r)*${R.toFixed(1)}; }
float soft(float x){ x=max(x,0.); return x*x/(x+.7); }
// A point of strand k of the peel: f is the angle it has wound, v 0..1 across it. Its lower edge meets the upper edge of the next one, and there the zip runs
vec3 place(float f,float v,float k){ float rate=.5/uForm.x,W=rate*6.2831853/uForm.y,c=rate*f-.5*W,a=(f+6.2831853*k/uForm.y)*uForm.z; vec3 p=globe(clamp(c+(v-.5)*W,0.,3.1415927),a),o=normalize(p+vec3(0.,1e-4,0.));
  float lift=soft((uNow.x-c)/W)-.5*soft(uNow.x/W),low=smoothstep(0.,.9,(uNow.x-rate*f)/W)*v*v*v,high=smoothstep(0.,.9,(uNow.x-rate*f)/W+1.)*step(W*.5,rate*f)*(1.-v)*(1.-v)*(1.-v),loose=smoothstep(.2,1.6,(uNow.x-c)/W);
  p+=o*(uNow.y*(4.6*low+2.6*high)+loose*(uNow.y*1.6+uNow.z*sin(f*3.+uTick*2.1)*(.5+v))); p.y+=lift*uNow.y*W*${R.toFixed(1)}; return p; }
float run(float f){ float s=0.; for(int i=0;i<6;i++){ float d=(f-uRun[i].x)*sin(clamp(f*.5/uForm.x,.1,3.04))*${(R / 2.6).toFixed(2)}; s+=uRun[i].y*exp(-d*d); } return s; }
`
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; body.add(mesh); return mesh }
  // ---- both skies: the peel and the globe inside it. position.x 0..1 along, position.y 0..1 across; tag.x 1 = the globe inside
  const cloth = pile(); cloth.sheet((u, v) => [u, v, 0], phone ? 230 : 420, [0, .06, .18, .34, .5, .66, .82, .94, 1], [0, 0, 0, 0])
  const inner = pile(); inner.sheet((u, v) => [u, v, 0], phone ? 40 : 64, phone ? 24 : 40, [1, 0, 0, 0])
  const sky = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + PLACE + /* glsl */`attribute vec4 tag; attribute float strand; varying vec3 p,n; varying mediump vec3 d; varying mediump vec4 g;
void main(){ vec3 a,b,c; float glow=0.;
  if(tag.x>.5){ float A=position.x*6.2831853,th=mix(.001,3.1406,position.y); a=globe(th,A)*uNow.w; d=normalize(a); float s=1.+uNow.y*soft(uNow.x*uForm.x*uForm.y/3.1415927)/max(uForm.x*uForm.y,1.)*.8; a.y*=s; b=normalize(vec3(d.x,d.y/s,d.z)); g=vec4(.5,1.,0.,0.); }
  else { float all=6.2831853*(uForm.x+1./uForm.y),f=position.x*all,v=position.y; a=place(f,v,strand); vec3 t=place(f+.03,v,strand)-place(f-.03,v,strand),s=place(f,min(v+.03,1.),strand)-place(f,max(v-.03,0.),strand); b=cross(t,s)*uForm.z; b=dot(b,b)<1e-9?vec3(0.,sign(a.y),0.):normalize(b);
    float th=clamp(.5/uForm.x*(f+(v-1.)*6.2831853/uForm.y),0.,3.1415927),A=(f+6.2831853*strand/uForm.y)*uForm.z; d=vec3(cos(A)*sin(th),cos(th),sin(A)*sin(th)); if(v<.01) glow=run(f-6.2831853/uForm.y); else if(v>.99) glow=run(f);
    g=vec4(v,0.,f*sin(th)*${R.toFixed(1)},glow); }
  vec4 w=modelMatrix*vec4(a,1.); p=w.xyz; n=mat3(modelMatrix)*b; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform vec4 uForm; uniform mediump vec3 uHi[2],uLo[2],uPuff[2],uLining,uMetal; uniform mediump vec4 uKind; uniform mediump float uShine; uniform float uTick; varying vec3 p,n; varying mediump vec3 d; varying mediump vec4 g;
mediump vec3 heaven(vec3 e,mediump float w){ // the sky that is worn (0) or held (1)
  mediump vec3 c=mix(mix(uLo[0],uHi[0],smoothstep(-.7,.8,e.y)),mix(uLo[1],uHi[1],smoothstep(-.7,.8,e.y)),w),puff=mix(uPuff[0],uPuff[1],w); mediump vec2 kind=mix(uKind.xy,uKind.zw,w);
  mediump vec4 A=skin(e*.46+vec3(uTick*.004,0.,0.),e); mediump float k=A.b*.62+A.r*.42; c=mix(c,puff*mix(.66,1.,smoothstep(.50,.68,k)),smoothstep(.49,.55,k)*kind.x);
  if(kind.y>.5){ vec3 q=e*7.7,i=floor(q),f=q-i-.5; float h=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*4375.85); f-=(vec3(h,fract(h*17.),fract(h*71.))-.5)*.5; mediump float r=length(f),big=.055+.12*h*h; c+=puff*((1.-smoothstep(big*.45,big,r))*2.2+(1.-smoothstep(0.,.36,r))*.30*h)*(.75+.25*sin(uTick*1.7+h*40.)); }
  return c; }
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); mediump float face=dot(N,V),day=max(dot(N,uSun),0.),wide=${(R * PI).toFixed(2)}/(uForm.x*uForm.y),e=min(g.x,1.-g.x)*wide; mediump vec3 L;
  if(g.y>.5) L=heaven(normalize(d),1.)*(1.05+.45*uShine)*(.82+.18*abs(face));
  else if(face>0.){ L=heaven(normalize(d),0.)*(.70+.50*day); L=mix(L,whole(L,N,p),.6); mediump float rim=1.-face; L+=(uHi[0]*.5+uLining*.25+seaScatter(N)*.35)*rim*rim*rim; }
  else { mediump float fold=.5+.5*sin(g.z*.7+g.x*3.); L=uLining*(.34+.07*fold+(uLo[1]+uHi[1])*(.32+.40*uShine)*(.45+.55*g.x)); }
  if(g.y<.5){ mediump float px=wide*fwidth(g.x),tape=(1.-smoothstep(.95-px,.95+px,e)),weave=.82+.18*step(.5,fract(g.z*2.2)),thread=(1.-smoothstep(.04,.13+px,abs(e-1.35)))*step(.38,fract(g.z*.8)); // the band that holds the teeth, and the seam beside it
    L=mix(L,uLining*uLining*(.22+.55*day)*weave+uLining*.10,tape*.92); L=mix(L,uMetal*(.5+.5*day),thread*.85); L+=mix(uMetal,uPuff[1],.35)*g.w*1.6; }
  gl_FragColor=finish(L,p); }`})
  const peel = add(cloth.done(THREE, {strand: [[0, 1, 2], 1]}, 1), sky), heart = add(inner.done(THREE, {strand: [[0], 1]}, 1), sky); heart.userData.shadow = false

  // ---- the metal. tag.x: 0 a tooth, 1 the slider, 2 its tab. x across the seam, y outwards, z along it
  // A tooth is seen by the hundred, so it has 26 triangles: a neck, a thicker head, and normals that lean out over its edges
  const tooth = pile(), cuts = [[-.46, .24, .17], [.12, .25, .18], [.34, .36, .27], [.80, .30, .22]], quad = (a, b, c, d, n) => { const s = tooth.P.length / 3; for (const q of [a, b, c, d]) { tooth.P.push(...q); tooth.N.push(...unit([n[0] + .25 * Math.sign(q[0]) * (abs(n[0]) + .4), n[1] + .5 * Math.sign(q[1]), n[2] + .5 * Math.sign(q[2])])); tooth.T.push(0, 0, 0, 0) } tooth.I.push(s, s + 1, s + 2, s, s + 2, s + 3) }
  const corner = ([x, y, z], k) => [x, k === 0 || k === 3 ? y : -y, k < 2 ? z : -z]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const e = (k + 1) % 4; quad(corner(cuts[i], k), corner(cuts[i + 1], k), corner(cuts[i + 1], e), corner(cuts[i], e), [[0, 0, 1], [0, -1, 0], [0, 0, -1], [0, 1, 0]][k]) } quad(...[0, 1, 2, 3].map(k => corner(cuts[3], k)), [1, 0, 0])
  const pull = pile(); pull.box(1.75, .34, 1.7, .26, 1, 1, 2, [1, 0, 0, 0], [0, .62, 0]); pull.box(1.75, .28, 1.7, .24, 1, 1, 2, [1, 0, 0, 0], [0, -.62, 0]); pull.box(.34, .55, 1.0, .2, 1, 1, 1, [1, 0, 0, 0], [0, 1.35, -.1])
  pull.sheet((u, v) => { const a = u * TAU, b = v * TAU, r = .62 + .17 * cos(b); return [cos(a) * r, .17 * sin(b), .5 + sin(a) * r] }, 12, 6, [2, 0, 0, 0]) // the ring
  pull.sheet((u, v) => { const a = u * TAU, b = v * TAU, wide = 1.05 - .3 * cos(a), r = .22; return [sin(a) * wide + sin(a) * r * cos(b), r * .8 * sin(b), 3.35 - cos(a) * 2.25 - cos(a) * r * cos(b)] }, 20, 6, [2, 0, 0, 0]) // the tab, a long eye
  const N = 520, whos = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), pulls = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 2, 1]), 4), teeth = tooth.done(THREE, {}, 1), sliders = pull.done(THREE, {}, 1); teeth.setAttribute("who", whos); sliders.setAttribute("who", pulls)
  const brass = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + PLACE + /* glsl */`uniform float uSwing; attribute vec4 tag,who; varying vec3 p,n; varying mediump vec2 g;
void main(){ float t=6.2831853/uForm.y,f=tag.x<.5?who.x:uNow.x*2.*uForm.x,s=who.y,k=who.z,F=f+s*t,K=k-s,v=1.-s; vec3 a=place(F,v,K),T=normalize(place(F+.03,v,K)-place(F-.03,v,K)),I=normalize(place(F,mix(v,.5,.12),K)-a),O=normalize(cross(T,I)); O*=dot(O,a)<0.?-1.:1.; I=cross(O,T)*sign(dot(cross(O,T),I));
  vec3 q=position,b=normal; g=vec2(tag.x,0.);
  if(tag.x<.5){ q*=who.w; g.y=run(f); q*=1.+.35*min(g.y,1.); } else { vec3 c=place(f+t,0.,k-1.); a=mix(a,c,.5); if(tag.x>1.5){ float C=cos(uSwing),S=sin(uSwing); q.z-=.2; q.yz=vec2(C*q.y+S*q.z,C*q.z-S*q.y); b.yz=vec2(C*b.y+S*b.z,C*b.z-S*b.y); q.y+=1.75; } q*=who.w*uForm.w; }
  vec4 w=modelMatrix*vec4(a-I*q.x+O*q.y+T*q.z,1.); p=w.xyz; n=mat3(modelMatrix)*(-I*b.x+O*b.y+T*b.z); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform mediump vec3 uMetal,uPuff[2]; uniform mediump float uShine; varying vec3 p,n; varying mediump vec2 g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; mediump vec3 L=uMetal*(mirror(N,V,26.)*.85+uSunColor*(.12+.42*max(dot(N,uSun),0.))+.16); L=mix(L,whole(L,N,p),.55); L+=mix(uMetal,uPuff[1],.35)*(g.y*2.4+uShine*.12); gl_FragColor=finish(L,p); }`})
  const row = add(teeth, brass), sliding = add(sliders, brass)

  let it = wear(.5), tick = 0, at = .1, goal = .1, gape = .3, speed = 0, shine = 0, held = 0, wait = 0, soft = {pres: 0, air: 0}, calm = 0, next = 0, turn = 1, rounds = 0, swing = 1.2, spin = 0, was = 0, quiet = 0, reach = 0, thump = 0, loud = 0
  const paint = (k, i) => { const s = SKIES[i]; own.uHi.value[k].fromArray(s[0]); own.uLo.value[k].fromArray(s[1]); own.uPuff.value[k].fromArray(s[2]); const K = own.uKind.value; if (k) { K.z = s[3]; K.w = s[4] } else { K.x = s[3]; K.y = s[4] } }
  const strike = v => { const r = own.uRun.value[next++ % 6]; r.set(at * PI * 2 * it.turns, v, 1, 0) }
  const TOP = .97, LOW = .10, PULL = reduced ? .5 : 1
  return {
    object, size: 17, name: "zip", get open() { return at }, get rounds() { return rounds },
    enter(x) {
      it = wear(x); rounds = 0; turn = 1; at = goal = LOW + .30 * part(x, 14); gape = .3; speed = 0; held = 0; own.uForm.value.set(it.turns, it.strands, it.hand, it.tooth); own.uShape.value.set(it.tall, it.pear); own.uLining.value.fromArray(it.lining); own.uMetal.value.fromArray(it.metal)
      paint(0, it.skin); paint(1, it.inside(0)); body.rotation.set(0, it.turn, it.tilt); peel.geometry.instanceCount = sliders.instanceCount = it.strands; for (const r of own.uRun.value) r.set(0, 0, 0, 0)
      // teeth at even steps along the seam, by its true length
      let n = 0; const step = .50 * it.tooth; for (let k = 0; k < it.strands; k++) { let f = TAU * it.turns * .055, side = 0; const end = TAU * it.turns * .95; const wide = (N - 4) / it.strands, along = R * (it.turns * 4 * (1 - .35 * it.tall) + 2), s = max(step, along / wide); while (f < end && n < N) { whos.array.set([f, side, k, it.tooth], n++ * 4); side = 1 - side; const th = f / 2 / it.turns; f += s / (R * max(.2, sin(th) * (1 - .35 * it.tall))) } }
      teeth.instanceCount = n; whos.needsUpdate = true
      for (const [i, s] of pulls.array.entries()) if (i % 4 === 3) pulls.array[i] = it.strands > 1 ? .8 : 1.05; pulls.needsUpdate = true
    },
    step({music: M, dt, t}) {
      tick += dt; wait -= dt; const level = M.level ?? .5, hush = M.hush ?? 0, kick = M.hitKick ?? 0, snare = M.hitSnare ?? 0, release = M.release ?? 0, cue = water.cues?.find(c => c.t > t - .2), near = cue && cue.t - t < 14
      // the slider: it stands still until the drum, and then it goes at once. Without drums it goes with whatever begins
      const hit = max(kick, .7 * snare), struck = hit > .3 && hit > loud + .08; loud = hit; let pull = 0; if (struck && wait <= 0) { wait = .2; pull = .4 + .6 * hit; quiet = 0 } else quiet += dt
      let tune = 0; for (const [k, gate] of [["pres", .08], ["air", .10]]) { const x = (M[k] ?? 0) - soft[k]; soft[k] += x * (x > 0 ? .1 : .2); if (x > gate && calm <= 0) tune = max(tune, clamp(.4 + 1.6 * x)) } calm -= dt
      if (tune) { calm = .16; strike(tune); if (quiet > 1.5) pull = .5 }
      if (pull) { goal += turn * pull * (turn > 0 ? .040 : .055); spin += 5.5 * pull * PULL; thump = 1; if (pull > .8) strike(.7) }
      if (turn > 0) { if (release > .25 && was <= .25) { goal = TOP; speed += 2.6 * PULL; shine = 1; for (let i = 0; i < 3; i++) strike(1.2 - i * .2); held = 0 } else goal = min(goal, near && at < .82 ? .80 : TOP); if (at > .955) { held += dt; if (held > 9 && release < .05) { turn = -1; held = 0 } } }
      else { goal = max(goal, .03); if (at < .05) { held += dt; if (held > 1.2) { held = 0; turn = 1; paint(1, it.inside(++rounds)) } } if (release > .25 && was <= .25) { turn = 1; goal = TOP; speed += 2.6 * PULL; shine = 1 } }
      was = release; reach += (goal - at) * dt * 60 * .35 - reach * .35; at = clamp(at + reach * .45, 0, 1); thump *= 1 - dt * 5
      // the peel is a spring: it gives with every pull, holds its breath before the great moment, and leaps on it
      const want = .32 + .22 * level + .05 * thump * PULL - .10 * (M.gather ?? 0) - .07 * hush + .10 * min(1, release * 1.4); speed += ((want - gape) * 38 - speed * 4.2) * dt; gape += speed * dt * (abs(speed) > 2 ? .5 : 1); if (gape < .08) { gape = .08; speed = max(0, speed) } if (gape > .72) { gape = .72; speed = min(0, speed) }
      spin += (-(swing - .5) * 26 - spin * 2.6) * dt; swing = clamp(swing + spin * dt, -.25, 1.6); shine += (max(release, .35 * level) - shine) * dt * (release > shine ? 5 : .7)
      for (const r of own.uRun.value) if (r.y > .01) { r.x -= dt * 24 / (R * max(.25, sin(clamp(r.x / 2 / it.turns, .05, 3.1)))); r.y *= 1 - dt * .85; if (r.x < 0) r.y = 0 }
      own.uTick.value = tick; own.uSwing.value = swing; own.uShine.value = shine; own.uNow.value.set(at * PI, gape, reduced ? 0 : .10 + .30 * (M.harmonic ?? .4) * level, .72 + .13 * shine)
    },
    draw() {},
    clear: (x, y, z) => { const far = R + 1 + 3 * gape, up = 1 + max(0, it.tall) + at * gape * .8, l = hypot(x, z); return sqrt(l * l + (y / up) ** 2) - far },
    dispose() { for (const m of [peel, heart, row, sliding]) m.geometry.dispose(); sky.dispose(); brass.dispose() },
  }
}
