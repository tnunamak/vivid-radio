// A school: thousands of fish that turn like one animal.
// One unseen leader swims on the processor and leaves a trail. Each fish keeps its own place beside the leader but copies the
// leader's heading a moment late, later the farther it is from the front. So a turn runs through the body as a wave, every
// fish turns where it is, and the flash of silver follows from the turn. The whole state is worked out afresh in one small
// drawing per picture (one column per fish), so a school costs almost nothing and replays exactly.
import {curve, fishGeometry, fishMaterial} from "./life-fish.js"
import {distance, level, look, pixels, sees} from "./life-sight.js"

const TAU = Math.PI * 2, TRAIL = 48, EVERY = 8, SLICES = 8 // trail points, steps between them, and slices from nose to tail that choose their own detail
const PLACE = /* glsl */`precision highp float;
uniform sampler2D uSeat,uSeat2,uSeat3; uniform vec3 uPath[${TRAIL}],uDims,uLead,uLeadV,uCam,uF,uFv; uniform float uAgo,uNow,uTight,uBurst,uClear,uGreat,uMill,uSpin; uniform vec4 uWave,uForm,uCourse,uRock[ROCKS]; uniform float uShy;
vec3 trail(float ago){ float x=(ago+uAgo)/${(EVERY / 60).toFixed(6)}; float i=floor(x),f=x-i; int k=int(clamp(i,0.,${TRAIL - 4}.));
  float a=1.-f; return (uPath[k]*a*a*a+uPath[k+1]*(3.*f*f*f-6.*f*f+4.)+uPath[k+2]*(3.*a*a*a-6.*a*a+4.)+uPath[k+3]*f*f*f)/6.; }
vec3 place(vec4 seat,vec4 r,vec4 great,float ago){
  float t=uNow-ago,late=(.05+.62*(1.-seat.x)+.28*r.x)*(1.-.8*uForm.z);
  vec3 c=trail(ago+late),F=normalize(uF-uFv*(ago+late*.5)),R=normalize(cross(F,vec3(0.,1.,0.))),U=cross(R,F);
  float squeeze=mix(1.,.6,uTight)*(1.+.42*uBurst);
  // 1 a loose body that swells and narrows along its length, slowly, like one muscle
  float swell=1.+.32*sin(seat.x*2.6-t*.62)+.18*sin(seat.x*4.7+t*.41+1.7); vec3 o=seat.xyz*uDims; o.yz*=swell;
  o.y+=.5*sin(seat.x*2.2-t*.5+2.)*uDims.y*.6; o.z+=.55*sin(seat.x*1.9+t*.37)*uDims.z*.5; vec3 p=(F*o.x+U*o.y+R*o.z)*uForm.x*squeeze;
  // 2 a turning wheel, each fish on its own ring
  float ring=uMill*(.5+.5*sqrt(r.z))*(1.+.12*sin(r.y*9.+t*.3))*squeeze,g=r.w*6.2832+t*uSpin/ring; float hi=(r.y*2.-1.)*uMill*.55; ring*=1.+.35*hi/uMill; vec3 W=normalize(vec3(.35*sin(t*.09),1.,.35*cos(t*.07))),W1=normalize(cross(W,vec3(0.,0.,1.))),W2=cross(W,W1); p+=(W1*cos(g)*ring+W2*sin(g)*ring+W*hi)*uForm.y;
  // 3 all of them together make one great fish, and it swims
  vec3 q=great.xyz*uGreat; q.z+=(.05+.13*pow(.5-great.x,2.))*uGreat*sin(t*1.7+great.x*4.6); p+=(F*q.x+U*q.y+R*q.z)*uForm.z*(1.+.8*uBurst);
  // 4 three plaited ropes
  float ph=floor(r.x*3.)*2.0944+seat.x*5.+t*.7; vec2 e=vec2(cos(ph),sin(ph))*uDims.y*.95+seat.yz*uDims.y*.42; p+=(F*seat.x*uDims.x*1.9+U*e.x+R*e.y)*uForm.w*squeeze;
  vec3 w=sin(t*(vec3(.7,.9,.8)+r.yzw*.9)+r.wyz*40.)*.6+sin(t*(vec3(1.9,1.6,2.1)+r.zwy)+r.yzw*70.)*.28; p+=c+w*vec3(1.,.8,.9)*(1.-.5*uTight); // each on its own flutter, like leaves in a wind: no two head the same way
  // a startle crosses the school from one end to the other
  float x=t-uWave.x-(1.-seat.x)*.55-r.x*.12; if(x>0.) p+=(R*uWave.y+U*uWave.z)*smoothstep(0.,.55,x)*exp(-max(x-.4,0.)*.75);
  // stream round the floating worlds, close to their skin
  for(int k=0;k<ROCKS;k++){ vec4 K=uRock[k]; if(K.w<=0.) continue; vec3 q=p-K.xyz; float d=length(q),n=d-K.w-.5*r.y; p=K.xyz+q/max(d,1e-2)*(K.w+.5*r.y+.5*(n+sqrt(n*n+1.2))); }
  // keep the water open between the eye and the lead: part round that line and close again behind it
  // the lead swims through: they open ahead of it, sooner when it is fast, and close again behind its last threads
  vec3 L=uLead-uLeadV*ago,go=uCourse.xyz,v0=p-L; float a0=dot(v0,go); vec3 b0=v0-go*a0+(R*(r.z-.5)+U*(r.w-.5))*.2; float d0=length(b0),open_=uShy*(.8+.45*r.y)*smoothstep(3.+1.3*uCourse.w+2.*r.x,.6,a0)*smoothstep(-9.-3.*r.z,-3.5,a0);
  p=L+go*a0+b0/max(d0,1e-3)*sqrt(d0*d0+open_*open_);
  vec3 a=uCam-uLead; float len=length(a); a/=len; vec3 v=p-L; float al=dot(v,a); vec3 b=v-a*al; float d=length(b);
  vec3 bn=b/max(d,1e-3); float ragged=1.+.2*sin(bn.y*3.+bn.x*2.+t*.5)+.13*sin(bn.x*7.-bn.y*5.+r.x*2.5)+.22*r.y;
  float k=clamp(al/len,0.,1.),need=ragged*mix(uClear,1.15,k)*smoothstep(-uClear*2.4,-uClear*.2,al)*smoothstep(len+5.,len+1.,al);
  return L+a*al+bn*sqrt(d*d+need*need);
}
void main(){
  int i=int(gl_FragCoord.x); vec4 seat=texelFetch(uSeat,ivec2(i,0),0),r=texelFetch(uSeat2,ivec2(i,0),0),g=texelFetch(uSeat3,ivec2(i,0),0);
  const float h=.07; vec3 p0=place(seat,r,g,0.),p1=place(seat,r,g,h),v=(p0-p1)/h;
  if(gl_FragCoord.y<1.){ gl_FragColor=vec4(p0,length(v)); return; }
  vec3 p2=place(seat,r,g,h*2.),acc=(p0-2.*p1+p2)/(h*h); v=mix(v,(F0)*max(length(v),1.),.45*uForm.z); vec3 f=normalize(v*vec3(1.,.6,1.)+uF*1.5+vec3(1e-4,0.,0.)); vec3 right=normalize(cross(f,vec3(0.,1.,0.)));
  // one that flutters nearly on the spot still heads the school's way, and leans into a turn softly: else it rolls over from one picture to the next
  float side=dot(acc,right),sp=max(length(v),.5);
  gl_FragColor=vec4(atan(f.z,f.x),asin(clamp(f.y,-.9,.9)),side*.8/(12.+abs(side)),side*1.1/(4.+sp*2.+abs(side)));
}`.replace("(F0)", "normalize(uF)")
const ROCKS = 9, WORLDS = 5 // the last four are the great animals: a school streams round those as well
// Places inside the outline of a great fish, thicker toward its skin.
const outline = [[0, .01, .02, .01], [.06, .06, .07, .04], [.2, .13, .14, .075], [.4, .16, .17, .085], [.62, .115, .12, .055], [.8, .042, .045, .025], [.92, .03, .03, .014], [1, .02, .02, .01]]

export function createSchool(ctx, {count, dims, clear, size, spec, skin, gait, scales, silver, fold, plain, segments, loop, pace, phase, at, home, forms = [1], shy = 2.6, stage = {free: 0, who: null, always: true}, mill = 2.6, great = 9}) {
  const {THREE, random, water, renderer} = ctx, n = count
  // seats: spaced like fish that dislike touching (best of a few tries), denser toward the middle and front
  const seat = new Float32Array(n * 4), seat2 = new Float32Array(n * 4), seat3 = new Float32Array(n * 4), cell = new Map(), key = (x, y, z) => `${Math.floor(x * 7)},${Math.floor(y * 7)},${Math.floor(z * 7)}`
  for (let i = 0; i < n; i++) {
    let best, far = -1
    for (let k = 0; k < 7; k++) {
      const u = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.cbrt(random()) * (.72 + .28 * random()), ring = Math.sqrt(1 - u * u), x = u * r, taper = x > 0 ? 1 - .25 * x : 1 + .55 * x * Math.abs(x)
      const p = [x, ring * Math.sin(a) * r * taper, ring * Math.cos(a) * r * taper]; let d = 9
      for (let X = -1; X < 2; X++) for (let Y = -1; Y < 2; Y++) for (let Z = -1; Z < 2; Z++) for (const o of cell.get(key(p[0] + X / 7, p[1] + Y / 7, p[2] + Z / 7)) ?? []) d = Math.min(d, (p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 + (p[2] - o[2]) ** 2)
      if (d > far) { far = d; best = p }
    }
    const c = key(...best); cell.has(c) ? cell.get(c).push(best) : cell.set(c, [best])
    // one great fish: a full body, a narrow stalk, a deep forked tail, a back fin and two side fins, so the outline says fish at once
    const part = random(), a = random() * TAU; let s, y, z
    if (part < .15) { const w = Math.sqrt(random()), lobe = random() < .54 ? 1 : -1; s = .86 + .2 * w - .05 * w * w - random() * .07 * (1 - .4 * w); y = lobe * w * .235; z = (random() - .5) * .014 }
    else if (part < .22) { const w = random(); s = .3 + .26 * random() * (1 - w * .75) + .13 * w; y = .15 + .13 * w; z = (random() - .5) * .014 }
    else if (part < .28) { const w = random(), l = random() < .5 ? 1 : -1; s = .3 + .1 * random() * (1 - .6 * w) + .14 * w; y = -.06 - .1 * w; z = l * (.07 + .15 * w) }
    else { let q; do { s = random() * .92; q = curve(outline, s) } while (random() > (q[0] + q[1]) * (q[2] + .03) * 26); const k = random() ** .6; y = Math.sin(a) * k * (Math.sin(a) > 0 ? q[0] : q[1]); z = Math.cos(a) * k * q[2] }
    seat3.set([.5 - s, y, z, 0], i * 4)
    seat.set([...best, 0], i * 4); seat2.set([random(), random(), random(), random()], i * 4)
  }
  // number the fish from tail to nose, in the loose body and in the great fish alike, so that a run of numbers is a slice of any shape
  const sorted = d => { const rows = Array.from({length: n}, (_, i) => d.subarray(i * 4, i * 4 + 4).slice()).sort((a, b) => a[0] - b[0]); rows.forEach((r, i) => d.set(r, i * 4)) }; sorted(seat); sorted(seat3)
  const tex = d => { const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
  const state = new THREE.WebGLRenderTarget(n, 2, {type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false})
  const V3 = () => new THREE.Vector3(), path = Array.from({length: TRAIL}, V3)
  const u = {uCourse: {value: new THREE.Vector4(1, 0, 0, 0)}, uShy: {value: shy}, uSeat3: {value: tex(seat3)}, uForm: {value: new THREE.Vector4(1, 0, 0, 0)}, uF: {value: new THREE.Vector3(1, 0, 0)}, uFv: {value: V3()}, uGreat: {value: great}, uMill: {value: mill}, uSpin: {value: 1.9}, uRock: {value: Array.from({length: ROCKS}, () => new THREE.Vector4())}, uSeat: {value: tex(seat)}, uSeat2: {value: tex(seat2)}, uPath: {value: path}, uDims: {value: new THREE.Vector3(...dims)}, uLead: {value: V3()}, uLeadV: {value: V3()}, uCam: {value: V3()},
    uAgo: {value: 0}, uNow: {value: 0}, uTight: {value: 0}, uBurst: {value: 0}, uClear: {value: clear}, uWave: {value: new THREE.Vector4(-99, 0, 0, 0)}}
  const still = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: PLACE.replaceAll("ROCKS", ROCKS), depthTest: false, depthWrite: false}))
  quad.frustumCulled = false; ctx.early?.push([quad, still, state]) // built before the first picture
  const base = V3()
  const material = fishMaterial(water, {skin, gait, scales, silver, fold, plain, school: true, own: {uState: {value: state.texture}, uBase: {value: base}, uSize: {value: size}}}), object = new THREE.Group()
  const sets = [segments, [6, 6], [5, 4]].map(s => { const geo = fishGeometry(spec, ...s), ids = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); ids.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("iId", ids); const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; object.add(mesh); return {geo, ids, mesh} })
  const slices = Array.from({length: SLICES}, (_, k) => { const from = Math.round(n * k / SLICES), to = Math.round(n * (k + 1) / SLICES), m = (from + to) >> 1; return {from, to, x: seat[m * 4], gx: seat3[m * 4], form: undefined, now: -1} }), spot = V3()
  // which slices are seen, and how fine
  const share = () => { let changed = false; const [loose, wheel, whole, rope] = u.uForm.value.toArray(), bend = Math.max(dims[1], dims[2])
    for (const s of slices) { const late = (.19 + .62 * (1 - (s.x + 1) / 2)) * (1 - .8 * whole) * 60 / EVERY, i = Math.min(TRAIL - 2, Math.floor(late)); spot.lerpVectors(trail[i], trail[i + 1], late - i).addScaledVector(F, s.x * dims[0] * (loose + 1.9 * rope) + s.gx * great * whole)
      const thick = bend * (loose + rope) + u.uMill.value * wheel + great * .17 * whole, d = distance(spot.x, spot.y, spot.z); s.form = level(s.form, pixels(size, Math.max(.6, d - thick)), [40, 12])
      const now = sees(spot.x, spot.y, spot.z, thick * 1.7 + 4) ? s.form : 9; if (now !== s.now) { s.now = now; changed = true } }
    if (!changed) return
    sets.forEach((set, k) => { let c = 0; const a = set.ids.array; for (const s of slices) if (s.now === k) for (let i = s.from; i < s.to; i++) a[c++] = i; set.geo.instanceCount = c; set.mesh.visible = c > 0; set.ids.needsUpdate = true }) }

  const track = new THREE.CatmullRomCurve3(loop.map(p => new THREE.Vector3(...p)), true, "centripetal"), long = track.getLength()
  const trail = [], now = V3(), mid = V3(), mid2 = V3(), vel = V3(), want = V3(), old = V3(), p = V3()
  const F = u.uF.value, Fv = u.uFv.value, weight = [0, 0, 0, 0], rocks = []
  let run = phase, here = null, past = null, tight = 0, burst = 0, waveS = 1, calm = 0, inside = false, form = stage.always ? forms[0] : 0, turn = 0, on = false, top = 0, since = 0, haven = null, hold = 0, found = 0, mode = 0, met = 0, pause = 5 + 8 * phase, aim = 0, age = 0 // age: where its own clock begins. The card counts in 32 bits, and after some hours of listening its small differences would be all noise
  const course = u.uCourse.value, way = V3(), off = V3(), beasts = [] // mode: 0 in company, 1 going ahead of the lead, 2 standing in the world while it comes
  weight[form] = 1
  // The lens of this step: its place, its turn and back, half its width and height at one metre. Where a point stands before it: right, up, and minus the depth.
  const eye = V3(), lens = new THREE.Quaternion(), back = new THREE.Quaternion(), before = (q, to) => to.copy(q).sub(eye).applyQuaternion(back); let ty = .47, tx = .22
  const stood = V3(), race = V3(), flow = V3(), goal = V3(); let called = false, lost = 0, carry = 0 // where the lead stood, how the lens travels, how their place in the picture travels, and where it was
  const bear = by => { now.add(by); for (const q of trail) q.add(by) }
  // is any of them in the picture, or within three metres of its edge? The nose goes some metres before the trail
  const seen = () => { if (trail.length < 14) return false; for (let i = 0; i < 14; i += 2) { before(trail[i], mid2); if (!i) mid2.addScaledVector(off.copy(F).applyQuaternion(back), 4); if (mid2.z < -1 && mid2.z > -62 && Math.abs(mid2.x) < 3 - mid2.z * tx && Math.abs(mid2.y) < 3 - mid2.z * ty) return true } return false }
  // Called, they are in the picture. Out of sight they are set down just past its edge, on the side the lead goes to, and pour in; then their place
  // is held to the middle of the picture, 11 to 17 m off, and they keep up with it however the lens turns and travels.
  const keepIn = ({lead}, want, dt, leave) => {
    lost = seen() ? 0 : lost + dt
    if (lost && (!called || lost > .7)) {
      const side = off.copy(lead.velocity).applyQuaternion(back).x < 0 ? -1 : 1, z = 14; lost = 0; here = 1; mode = 0; met = 0
      now.set(side * (z * tx + 8), (phase - .5) * z * ty * .8, -z).applyQuaternion(lens).add(eye); F.set(-side, 0, 0).applyQuaternion(lens); Fv.set(0, 0, 0); vel.copy(F).multiplyScalar(9).addScaledVector(race, 1 - carry); flow.copy(race)
      trail.forEach((q, i) => q.copy(now).addScaledVector(F, -i * EVERY / 10)) }
    if (!called) goal.copy(want); called = true
    if (mode === 2) { before(now, p); if (p.z < -5 && p.z > -30 && Math.abs(p.x) < -p.z * tx && Math.abs(p.y) < -p.z * ty) return; leave(); goal.copy(want) } // it stands and is swum through, for as long as one sees it
    before(want, p); p.z = Math.max(-17, Math.min(-11, p.z)); const w = -p.z * tx * .3, h = -p.z * ty * .4; p.x = Math.max(-w, Math.min(w, p.x)); p.y = Math.max(-h, Math.min(h, p.y)); want.copy(p).applyQuaternion(lens).add(eye)
    off.copy(want).sub(goal).divideScalar(dt); goal.copy(want); if (off.length() < 60) flow.lerp(off, dt * 5) }
  // The drums. A hit moves the line they swim on, first at the nose and last at the tail, .6 s later. Between hits nothing moves it.
  // A kick is a push that comes back. A snare turns them over to the other side, and there they wait for the next.
  const hits = [], lean = V3(), leant = V3(); let kicked = 0, snared = 0, wasKick = 0, wasSnare = 0 // where the line lies, and where it will when all hits have run through
  const hit = (t, by, lasts, back) => hits.push({t, by: by.clone(), lasts, back}), ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)
  const drums = (t, m, dt) => {
    const K = m.hitKick ?? 0, S = m.hitSnare ?? 0, kick = K > .3 && K > wasKick + .1, snare = S > .45 && S > wasSnare + .1; wasKick = K; wasSnare = S; kicked += dt; snared += dt
    while (hits.length && t - hits[0].t > hits[0].lasts + 1.2) { const h = hits.shift(); if (!h.back) lean.add(h.by) }
    if (on && !ctx.reduced && (kick || snare)) {
      off.copy(F).applyQuaternion(back); const l = Math.hypot(off.x, off.y); if (l > .3) off.set(-off.y / l, off.x / l, 0); else off.set(0, 1, 0); off.applyQuaternion(lens); if (off.dot(leant) > 0) off.negate() // across them, as the viewer sees it
      if (snare && S >= K && snared > .7) { snared = 0; hit(t, off.sub(leant), .26); leant.add(off) }
      else if (kick && kicked > .25) { kicked = 0; hit(t, off.multiplyScalar(-1.5 * (.6 + .4 * K)), .5, true) } }
    else if (snared > 3 && leant.lengthSq() > .01) { snared = 0; hit(t, off.copy(leant).negate(), 2); leant.set(0, 0, 0) } }
  // how far the line is moved for those who follow the leader by `late` seconds
  const moved = (t, late, to) => { to.add(lean); for (const h of hits) { const x = t - h.t - .4 * late; if (x > 0) to.addScaledVector(h.by, h.back ? x / .1 * Math.exp(1 - x / .1) : ease(x / h.lasts)) } return to }
  return {
    object, at: now, hurry: false, set on(v) { on = v }, get on() { return on }, get here() { return here }, get form() { return form }, get mode() { return mode },
    step(frame, view) {
      const {dt, t, lead, music: m, life, n: tick} = frame, L = lead.position
      inside = on || !!stage.always
      if (trail.length && old.copy(L).sub(stood).lengthSq() > 400) { bear(old); haven = null; hold = 0 } stood.copy(L) // the lead fell to another place: they fall along
      // where the lens races, as after a fall, a called school is borne along with it whole; else it would be flown past in half a second
      off.copy(frame.camera.position).sub(eye).divideScalar(dt); eye.copy(frame.camera.position); if (off.lengthSq() < 160000) race.lerp(off, tick < 3 ? 0 : dt * 9)
      carry += ((on ? Math.min(1, Math.max(0, race.length() / 5 - 1)) : 0) - carry) * dt * 9; if (carry > .001) bear(off.copy(race).multiplyScalar(carry * dt))
      lens.copy(frame.camera.quaternion); back.copy(lens).invert(); ty = Math.tan(frame.camera.fov * Math.PI / 360); tx = ty * frame.camera.aspect
      here = here === null ? (inside ? 1 : 0) : Math.min(1, Math.max(0, here + (inside ? dt / 3 : -dt / (this.hurry ? 5 : 11))))
      // the music gives the cue: it gathers into a figure before a phrase and is let go on the downbeat
      // once in a while one school, and only one, draws together into a single great shape for a breath, then is a school again
      if ((here === 0 && t - age > 512 || t - age > 3600) && !seen()) { age = Math.floor(t / 512) * 512; u.uWave.value.x = -99 }
      since += dt
      if (!stage.always) { if (form === 0) { if (here > .95 && t > stage.free && !stage.who && (m.gather > .3 || (t > stage.free + 25 && m.hush < .5))) { stage.who = object; form = forms[turn++ % forms.length]; since = 0 } }
        else if (since > 11 || (since > 5 && m.release > .3) || !inside) { form = 0; since = 0; stage.who = null; stage.free = t + 30 + 25 * random() } }
      let sum = 0; for (let i = 0; i < 4; i++) { weight[i] += ((i === form ? 1 : 0) - weight[i]) * dt * .9; sum += weight[i] } u.uForm.value.set(weight[0] / sum * .15, weight[1] / sum, weight[2] / sum, weight[3] / sum + weight[0] / sum * .85) // at rest a long line written in the air, not a shoal
      // a nearby world gives shelter when the music hushes, or to a wheel looking for something to turn round
      if (tick % 12 === 1 && water.places) { found = water.places(now.x, now.y, now.z, 26, rocks); found = typeof found === "number" ? Math.min(found, WORLDS) : Math.min(WORLDS, rocks.length)
        const best = found > 0 && (m.hush > .35 || !inside || form === 1) && rocks[0].radius > .8 && rocks[0].radius < 7 && Math.hypot(rocks[0].x - now.x, rocks[0].y - now.y, rocks[0].z - now.z) < 16 ? rocks[0] : null
        haven = best && Math.hypot(best.x - L.x, best.y - L.y, best.z - L.z) > best.radius + 4 ? {x: best.x, y: best.y, z: best.z, radius: best.radius} : null }
      hold += ((haven && m.release < .2 ? 1 : 0) - hold) * dt * .5
      run = (run + dt * (pace * (1 + .35 * m.release - .3 * m.hush) * (1 - .55 * weight[1]) * (1 - .3 * weight[2]) + (here < 1 ? .4 : 0)) / long) % 1
      track.getPointAt(run, p); past = past === null ? (inside ? 0 : 1) : Math.min(1, Math.max(0, past + (inside ? -dt / 6 : here < .5 ? dt / 6 : 0))) // gone means out of sight, also where the haze is thin
      const gone = (1 - here * here * (3 - 2 * here)) * (1 + 1.4 * past * past * (3 - 2 * past)); p.x += home[0] * gone; p.y += home[1] * gone; p.z += home[2] * gone
      want.copy(L).addScaledVector(view.R, p.x * view.wide).addScaledVector(view.U, p.y).addScaledVector(view.B, p.z)
      // the great fish swims beside the line of sight, never through it, so it is never torn open
      if (weight[2] > .02) { old.copy(frame.camera.position).sub(L); const far = old.length(); old.divideScalar(Math.max(far, .1)); mid2.copy(want).sub(L); mid2.addScaledVector(old, -mid2.dot(old)); let off = mid2.length(); if (off < .5) { mid2.copy(view.R); off = 1 } const room = great * .36 + clear; if (off < room) want.addScaledVector(mid2, (room - off) / off * weight[2]) }
      if (haven) { want.x += (haven.x - want.x) * hold; want.y += (haven.y - want.y) * hold; want.z += (haven.z - want.z) * hold }
      u.uMill.value += ((haven ? Math.max(mill, haven.radius * 1.2) : mill) - u.uMill.value) * dt * .4
      // Meeting. A school does not only keep company: it goes ahead and waits, or is swum at, and then it stands where it is and is passed through
      const sp = lead.velocity.length(); if (sp > .05) way.lerp(off.copy(lead.velocity).divideScalar(sp), tick < 3 ? 1 : dt * 2).normalize(); course.set(way.x, way.y, way.z, course.w + (Math.min(6, sp) - course.w) * dt * 2)
      off.copy(now).sub(L); const dist = off.length(), ahead = off.dot(way); off.addScaledVector(way, -ahead); met += dt; aim = sp > .4 && ahead > 2 && dist < 24 && ahead > dist * .84 ? aim + dt : 0
      const free = here > .9 && form === 0 && inside && !stage.always, leave = () => { mode = 0; met = 0; pause = 13 + 12 * random(); if (stage.meet === object) stage.meet = null }
      if (mode === 0) { if (free && aim > .6 && dist < 17) { mode = 2; met = 0 } else if (free && met > pause && sp > .5 && !stage.meet) { mode = 1; met = 0; stage.meet = object } }
      else if (!free) leave()
      else if (mode === 1) { want.copy(L).addScaledVector(way, 13 + sp * 2.2).addScaledVector(view.U, .5); if (ahead > 9 + sp * 1.6 && off.length() < 4.5) { mode = 2; met = 0 } else if (met > 14) leave() }
      else { want.copy(now).addScaledVector(off, -.55).addScaledVector(way, .35); if (ahead < -7 || met > 17 || dist > 30) leave() }
      if (!trail.length) { now.copy(want); mid.copy(want); for (let i = 0; i < TRAIL; i++) trail.push(want.clone().addScaledVector(lead.velocity, -i * EVERY / 60)) }
      if (here < .02 && now.distanceTo(want) > 12 && !seen()) { now.copy(want); vel.copy(lead.velocity); trail.forEach((q, i) => q.copy(want).addScaledVector(lead.velocity, -i * EVERY / 60)) } // unseen, it keeps up with a lead that dived elsewhere
      if (on) keepIn(frame, want, dt, leave); else called = false
      drums(t, m, dt)
      old.copy(now); if (tick < 3) vel.copy(lead.velocity)
      // the unseen leader is a swimmer too: it has a top speed and cannot turn on the spot
      top = mode === 2 ? 1.6 : sp + pace * (inside ? 2.4 : 3.2) + (mode === 1 ? 3.5 : on ? 6 + .5 * Math.max(0, now.distanceTo(want) - 8) : 1); mid.copy(want).sub(now).multiplyScalar(on ? 1.5 : .9); if (mode !== 2) { if (on) mid.add(flow).addScaledVector(race, -carry); else mid.add(lead.velocity) } mid.clampLength(0, top); vel.lerp(mid, dt * (on ? 2.6 : mode === 1 ? .9 : 1.4)); now.addScaledVector(vel, dt)
      if (tick % EVERY === 0) { const last = trail.pop(); trail.unshift(last.copy(now)) }
      want.copy(now).sub(old); const speed = want.length(); if (speed > 1e-4) { want.divideScalar(speed); want.y = Math.max(-.8, Math.min(.8, want.y)); want.normalize(); old.copy(F); if (tick < 3) F.copy(want); else F.lerp(want, dt * .9 * Math.min(1, speed / dt)).normalize(); Fv.copy(F).sub(old).divideScalar(dt); if (tick < 4) Fv.set(0, 0, 0) }
      tight += (Math.max(m.gather, m.hush * .5) - tight) * dt * 1.3; burst += (m.release - burst) * dt * (m.release > burst ? 2.6 : .5)
      calm -= dt; if (calm <= 0 && (m.release > .3 || m.hitSwell > .45)) { waveS = -waveS; calm = 6.5 + 3 * random(); u.uWave.value.set(t - age, waveS * (.9 + .5 * m.release), .35 * waveS, 0) }
    },
    draw(frame) {
      base.set(Math.round(now.x), Math.round(now.y), Math.round(now.z)); object.visible = trail.length > 0 && now.distanceTo(frame.camera.position) < 62; if (!object.visible) return
      look(ctx, frame.camera); share(); object.visible = slices.some(s => s.now < 9); if (!object.visible) return
      u.uAgo.value = (EVERY - frame.n % EVERY) / 60 // the newest point grows older with every step, so the way to it gets shorter. Counted the other way, all of them slid back for seven steps and hopped on at the eighth
      trail.forEach((q, i) => moved(frame.t, (i - 1) * EVERY / 60 - u.uAgo.value, path[i].copy(q).sub(base)))
      rocks.slice(0, WORLDS).forEach((k, i) => u.uRock.value[i].set(k.x - base.x, k.y - base.y, k.z - base.z, i < found ? k.radius : 0))
      const B = stage.beasts ?? beasts; for (let i = 0; i < ROCKS - WORLDS; i++) { const b = B[i]; u.uRock.value[WORLDS + i].set(b ? b.x - base.x : 0, b ? b.y - base.y : 0, b ? b.z - base.z : 0, b ? b.r : 0) }
      u.uLead.value.copy(frame.lead.position).sub(base); u.uLeadV.value.copy(frame.lead.velocity); u.uCam.value.copy(frame.camera.position).sub(base)
      u.uNow.value = frame.t - age; u.uTight.value = tight; u.uBurst.value = burst
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(state); renderer.render(quad, still); renderer.setRenderTarget(was)
    },
    dispose() { state.dispose(); quad.geometry.dispose(); quad.material.dispose(); for (const s of sets) s.geo.dispose(); material.dispose(); u.uSeat.value.dispose(); u.uSeat2.value.dispose(); u.uSeat3.value.dispose() },
  }
}
