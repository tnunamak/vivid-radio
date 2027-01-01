// The music as the lifeblood of the place. Runs right after the director, before any part is made.
//
// Everything the song does is written into a short memory (8 s), and every point of the world reads it LATE, by its distance
// from the lead. Within FREE metres it answers at once. So a sound starts at the jellyfish and travels outward through the medium at REACH metres a second: near
// things answer first, far giants a moment later and more slowly. No part has to do anything: the words are added to water.glsl,
// and the vertex part wraps each shader's own main().
//
// Each voice has its own body:
//   low notes   light the far, and give the lift its ground
//   kick        the bow. All that stands waits wound up, is let go by the drum within a tenth of a second and settles in half a one: the
//               worlds lift and lean (vertex, metres), plants bow outward (garden.js), worlds swell to their full size, great growths spring open (garden-glow.js)
//   snare       the snap: fans spring with every kick, and with a snare that stands alone they spring by themselves. One in a run of hats does not count
//   snare too   sparks edges, a different third of the place each time, never more than SNARE_GAP apart
//   singing     opens things: wakeAt rises in patches, thin things let light through
//   quiet       folds: wakeAt sinks, time slows
//   gather      the held breath: the world winds up round the lead and leans in, drift almost stops, edges
//               catch light from far to near, arriving at the lead exactly on the downbeat. Then it all springs back, outward.
//
// For other parts, in GLSL after water.glsl:
//   float lateAt(p)      seconds the music needs to reach p
//   vec4  songAt(late)   x lift, a little below 0 while it waits for the drum, 1 let go, y singing 0..1, z breath (1 fully drawn in, below 0 springing out), w fold 0..1
//   float swayAt(late,k) k 0 = the bow, below 0 wound up and waiting, 1 let go; k 1 = the slow rocking of vast things, every second beat
//   vec2  sparkAt(late)  x spark 0..1, y a number 0..1 that changes with each hit
//   #define STILL        before water.glsl: this vertex shader is not carried (full-screen quads)
// In JavaScript: water.pulse = {mass, sway, heave, sing, spark, breath, fold, rate (speed of drift, 1 = plain),
// toRelease (seconds, 9 = unknown), late(metres from the lead), at(late, out), carry}. at() also gives bow and snap, still for whoever wants less motion
const REACH = 55, FREE = 10, LONG = 512, SNARE_GAP = .37
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }

// One drum. It does not guess when the next hit will come: it waits, wound up, and answers. lively 0 = a quiet song: a slow swell instead.
export function createDrum(gap) {
  let age = 9, from = 0, power = 0, value = 0
  return (hit, lively, dt) => {
    if (hit > .45 && age > gap) { age = 0; from = value; power = hit * (.35 + .65 * lively) }
    age += dt; const rise = .4 - .3 * lively, x = (age - rise) / (1.3 - .9 * lively)
    return value = x < 0 ? from + (power - from) * smooth(0, rise, age) : power * (Math.exp(-3 * x) * Math.cos(3.6 * x) - .6 * lively * smooth(.35, 1.2, x) * (1 - smooth(1.6, 3.4, age)))
  }
}

const WORDS = /* glsl */`
uniform highp sampler2D uSong; uniform float uSongHead,uCarry,uBuoy,uShellR,uShell;
float lateBy(float r){return max(r-${FREE}.,0.)*${(1 / REACH).toFixed(5)};}
float lateAt(vec3 p){return lateBy(distance(p,uHeroPos));}
vec4 songAt(float late){return textureLod(uSong,vec2((uSongHead-clamp(late,.04,8.)*60.+.5)/${LONG}.,.25),0.);}
float swayAt(float late,float slow){vec2 a=textureLod(uSong,vec2((uSongHead-clamp(late,.04,8.)*60.+.5)/512.,.75),0.).zw; return mix(a.x,a.y,slow);}
vec2 sparkAt(float late){return texelFetch(uSong,ivec2(int(mod(uSongHead-floor(clamp(late,.04,8.)*60.),${LONG}.)),1),0).xy;}
float placeOf(vec3 p,float turn){return .5+.5*sin(dot(p,vec3(.23,.17,-.20))+2.1*sin(dot(p,vec3(-.09,.14,.11))+turn*2.)+turn*6.2831853);} // wide soft patches
`
// The music at a place is asked for once: wakeAt is the first to look, and seaLit, at the same place, takes its answer.
const WAKE = /* glsl */`
mediump vec4 songHere; mediump float placeHere; float awayHere;
mediump float wakeAt(vec3 p){
  mediump float w=wakePlain(p); float r=awayHere=distance(p,uHeroPos); if(uCarry<=0.)return w; mediump vec4 s=songHere=songAt(lateBy(r)); mediump float far=smoothstep(2.,7.,r);
  w+=(1.-w)*.34*s.y*(placeHere=smoothstep(.35,.8,placeOf(p,.3)))*far;
  return clamp(w*(1.-.28*max(s.w,max(s.z,0.)*.8)*far),0.,1.);
}
`
const LIGHT = /* glsl */`
Lit seaLit(mediump vec3 N,mediump vec3 V,vec3 p,mediump float thin,mediump float ao){
  Lit c=seaLitPlain(N,V,p,thin,ao); float r=awayHere,far=smoothstep(2.,7.,r)*uCarry; if(far<=0.)return c;
  float late=lateBy(r); mediump float graze=1.-min(abs(dot(N,V)),1.),edge=graze*graze*(.3+.7*graze); mediump vec4 s=songHere; mediump vec2 k=sparkAt(late);
  c.glow+=mix(uShallow,uSunColor,.55)*edge*k.x*smoothstep(.62,.92,placeOf(p*1.7,k.y))*.85*ao*far*(1.-.6*uPale);     // snare
  c.sung+=thin*s.y*placeHere*.30*far;                                        // singing, through petals
  mediump float x=(r-uShellR)/(4.+uShellR*.35); c.glow+=mix(uShallow,uSunColor,.3)*edge*exp(-x*x)*uShell*.55*ao*far;   // the light that gathers
  return c;
}
`
// Moves what the part has just placed. It works from the finished position, so it needs no word from the part. The light's own
// view (orthographic) is left alone: shadows are cast and looked up in the same unmoved place.
const CARRY = /* glsl */`
#if defined(attribute) && !defined(STILL)
vec3 carried(vec3 p){
  vec3 d=p-uHeroPos; float r=length(d),near=smoothstep(4.,12.,r); if(near<=0.||uCarry<=0.)return vec3(0.);
  float late=lateBy(r),slow=smoothstep(20.,90.,r); vec4 s=songAt(late); vec3 n=d/r;
  float sway=swayAt(late,slow);                                                // far and vast: a long slow heave
  vec3 q=p*.021,way=vec3(sin(q.y*1.9+q.z+.7),sin(q.z*1.7-q.x*1.3+2.4),sin(q.x*2.1+q.y*.8+4.1)); way-=n*dot(way,n)*.7;
  float lens=smoothstep(3.,16.,distance(p,cameraPosition));                    // never into the lens
  vec3 up=normalize(vec3(.35*sin(q.z*2.3+1.),1.,.35*sin(q.x*2.7))); up-=n*dot(up,n)*.8; // the low notes lift the worlds, the near ones first, so a wide one bends as they pass
  return (up*min(r*.085,7.)*s.x*uBuoy*lens + way*min(r*.017,1.7)*sway + (cross(uSun,d)*.045-d*.05)*s.z*min(1.,60./r))*near*uCarry;
}
void partMain();
void main(){
  partMain();
  vec3 v=vec3(0.,0.,-gl_Position.w); v.xy=(gl_Position.xy-vec2(projectionMatrix[2][0],projectionMatrix[2][1])*v.z)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  if(!isOrthographic) gl_Position+=projectionMatrix*vec4(mat3(viewMatrix)*carried(transpose(mat3(viewMatrix))*(v-viewMatrix[3].xyz)),0.);
}
#define main partMain
#endif
`

export function create(ctx) {
  const {THREE, water} = ctx, u = water.uniforms, half = THREE.DataUtils.toHalfFloat, none = {step() {}, dispose() {}}
  // The anchors in water.js. If one has moved, do nothing at all rather than break the scene.
  const wake = "mediump float wakeAt(vec3 p){", light = "Lit seaLit(mediump vec3 N,mediump vec3 V,vec3 p,mediump float thin,mediump float ao){", dyed = "mediump vec3 seaDyed(Lit l,mediump vec3 albedo){"
  if (!water.glsl.includes(wake) || !water.glsl.includes(light) || !water.glsl.includes(dyed) || !u.uHeart) { console.warn("pulse: water.js has changed, the pulse is off"); return none }
  const data = new Uint16Array(LONG * 2 * 4), song = new THREE.DataTexture(data, LONG, 2, THREE.RGBAFormat, THREE.HalfFloatType)
  song.minFilter = song.magFilter = THREE.LinearFilter; song.wrapS = THREE.RepeatWrapping; song.generateMipmaps = false; song.needsUpdate = true
  Object.assign(u, {uSong: {value: song}, uSongHead: {value: 0}, uCarry: {value: 1}, uBuoy: {value: ctx.reduced ? 0 : 1}, uShellR: {value: 0}, uShell: {value: 0}})
  water.glsl = water.glsl.replace(wake, WORDS + "mediump float wakePlain(vec3 p){").replace(light, WAKE + light.replace("seaLit(", "seaLitPlain(")).replace(dyed, LIGHT + dyed) + CARRY
  if (water.heartGLSL) water.heartGLSL = water.heartGLSL.replace("float heart(float late){", `float heart(float late){late=max(late*${(25 / REACH).toFixed(3)}-${(FREE / REACH).toFixed(3)},0.);`) // others give distance / 25

  const past = new Float32Array(LONG * 8), snaps = new Float32Array(LONG), weights = new Float32Array(LONG)
  let push = 0, mass = 0, sing = 0, spark = 0, sparkTo = 0, pick = 0, sinceSnare = 9, fold = 0, lo = .2, hi = .5, voice = .2, calm = .2 // the voices
  const kick = createDrum(.2), snare = createDrum(.26), still = ctx.reduced ? 0 : 1; let bow = 0, snap = 0, loud = .5, quiet = 9, tide = 0, alone = 9                // the drums
  let heave = 0, heaveTo = 0, heaveV = 0, beats = 0, turn = 1                                            // the rocking
  let breath = 0, speed = 0, held = 0, lag = 0, rate = 1                                             // the breath and the clock
  let age = -1, power = 0, mine = -1                          // the wave of waking
  const pulse = water.pulse = {mass: 0, sway: 0, heave: 0, rate: 1, lag: 0, sing: 0, spark: 0, breath: 0, fold: 0, toRelease: 9, count: 0, late: r => Math.max(0, r - FREE) / REACH,
    at(late, out = {}) { const i = ((u.uSongHead.value - Math.round(clamp(late, 0, 8) * 60)) % LONG + LONG) % LONG * 8; out.mass = weights[i / 8]; out.lift = past[i]; out.sing = past[i + 1]; out.breath = past[i + 2]; out.fold = past[i + 3]; out.spark = past[i + 4]; out.sway = past[i + 6]; out.heave = past[i + 7]; out.bow = past[i + 6] * still; out.snap = snaps[i / 8] * still; return out },
    // The most carried() can move any point between near and far metres from the lead, for whoever leaves out what no lens can see.
    reach(near, far) { if (far <= 4 || u.uCarry.value <= 0) return 0; const first = Math.floor(clamp(pulse.late(near), .04, 8) * 60) - 1, last = Math.min(LONG - 1, Math.ceil(clamp(pulse.late(far), .04, 8) * 60) + 1); let lift = 0, rock = 0, draw = 0
      for (let k = first; k <= last; k++) { const i = ((u.uSongHead.value - k) % LONG + LONG) % LONG * 8; lift = Math.max(lift, Math.abs(past[i])); rock = Math.max(rock, Math.abs(past[i + 6]), Math.abs(past[i + 7])); draw = Math.max(draw, Math.abs(past[i + 2])) }
      return (Math.min(far * .085, 7) * lift * u.uBuoy.value + Math.min(far * .017, 1.7) * Math.sqrt(3) * rock + Math.min(far, 60) * Math.hypot(.045, .05) * draw) * u.uCarry.value * 1.002 }, // half floats round
    // The same for a form of a few metres, told by points on its outside, and only in one direction: how far it can be carried along `n`.
    // reach() alone let whole lengths of the stair be drawn that no lens could see. The directions change slowly from point to point; the
    // song does not, so of that the most and the least of all that is on its way through the form are taken.
    around(points) {
      const hero = u.uHeroPos.value, sun = u.uSun.value, rs = points.map(p => p.distanceTo(hero)), near = Math.min(...rs), far = Math.max(...rs), carry = u.uCarry.value; if (carry <= 0 || far <= 4) return () => 0
      const first = Math.floor(clamp(pulse.late(near - 1), .04, 8) * 60) - 1, last = Math.min(LONG - 1, Math.ceil(clamp(pulse.late(far + 1), .04, 8) * 60) + 1); let lift = 0, sink = 0, rock = 0, drawn = 0, sprung = 0
      for (let k = first; k <= last; k++) { const i = ((u.uSongHead.value - k) % LONG + LONG) % LONG * 8; lift = Math.max(lift, past[i]); sink = Math.min(sink, past[i]); rock = Math.max(rock, Math.abs(past[i + 6]), Math.abs(past[i + 7])); drawn = Math.max(drawn, past[i + 2]); sprung = Math.min(sprung, past[i + 2]) }
      lift *= u.uBuoy.value; sink *= u.uBuoy.value
      const ways = points.map((p, k) => { // as carried() above
        const r = Math.max(rs[k], 1e-3), x = p.x - hero.x, y = p.y - hero.y, z = p.z - hero.z, qx = p.x * .021, qy = p.y * .021, qz = p.z * .021, A = Math.min(r * .085, 7), B = Math.min(r * .017, 1.7) * rock, C = Math.min(1, 60 / r)
        const w = [Math.sin(qy * 1.9 + qz + .7), Math.sin(qz * 1.7 - qx * 1.3 + 2.4), Math.sin(qx * 2.1 + qy * .8 + 4.1)], a = .35 * Math.sin(qz * 2.3 + 1), b = .35 * Math.sin(qx * 2.7), l = Math.hypot(a, 1, b), v = [a / l, 1 / l, b / l]
        const wn = (w[0] * x + w[1] * y + w[2] * z) / r / r * .7, vn = (v[0] * x + v[1] * y + v[2] * z) / r / r * .8
        return [(v[0] - x * vn) * A, (v[1] - y * vn) * A, (v[2] - z * vn) * A, (w[0] - x * wn) * B, (w[1] - y * wn) * B, (w[2] - z * wn) * B, ((sun.y * z - sun.z * y) * .045 - x * .05) * C, ((sun.z * x - sun.x * z) * .045 - y * .05) * C, ((sun.x * y - sun.y * x) * .045 - z * .05) * C]
      })
      return n => { let most = 0; for (const w of ways) { const up = w[0] * n.x + w[1] * n.y + w[2] * n.z, side = w[3] * n.x + w[4] * n.y + w[5] * n.z, rest = w[6] * n.x + w[7] * n.y + w[8] * n.z; most = Math.max(most, Math.max(0, up * lift, up * sink) + Math.abs(side) + Math.max(rest * drawn, rest * sprung, 0)) } return (most * 1.06 + (most ? .15 : 0)) * carry }
    },
    get carry() { return u.uCarry.value }, set carry(x) { u.uCarry.value = x }}
  return {
    step(frame) {
      const {music: m, dt, life, lead, n} = frame, near = (rate, x = dt) => 1 - Math.exp(-rate * x)
      // Low notes: a push on each kick, and the weight of the bass under it. Slow to start, slower to stop.
      push = Math.max(push * Math.exp(-dt * 5.5), m.hitKick * (.55 + .45 * m.low)); mass += (clamp(push * .85 + Math.max(0, m.low - .45) * .5) * (.35 + .65 * life) - mass) * near(mass < push ? 13 : 4.5)
      // Every second heartbeat throws the vast and far to the other side. A spring with no overshoot carries it, so nothing jolts.
      if (water.heart.count !== beats) { beats = water.heart.count; if (beats & 1) heaveTo = (turn = -turn) * clamp((.25 + .75 * m.low) * (.3 + .7 * life) * (.5 + .6 * water.heart.power) * (held ? .35 : 1)) }
      heaveTo *= Math.exp(-dt * .3); heaveV += ((heaveTo - heave) * 12 - heaveV * 6.9) * dt; heave += heaveV * dt
      // The drums. Where none has been heard for a while, or the song is soft, everything breathes together instead, slowly.
      loud = loud + (m.level - loud) * near(1.5) || 0; quiet = m.hitKick > .45 || m.hitSnare > .6 ? 0 : quiet + dt; tide += dt * rate
      const lively = clamp((loud - .3) / .35) * (1 - smooth(1.2, 2.7, quiet)), swell = (1 - lively) * .4 * Math.sin(tide * 1.1)
      bow = kick(m.hitKick, lively, dt) + swell; snap = snare(Math.max(m.hitKick, m.hitSnare > .6 && alone > .33 ? m.hitSnare : 0), lively, dt) + swell; alone = m.hitSnare > .6 ? 0 : alone + dt
      // The snare
      sinceSnare += dt; if (m.hitSnare > .4 && sinceSnare > SNARE_GAP) { sinceSnare = 0; sparkTo = m.hitSnare * (.5 + .5 * life); pick = (pick + .381966) % 1; pulse.count++ }
      sparkTo *= Math.exp(-dt * 6.5); spark += (sparkTo - spark) * near(28)
      // The singing, measured against its own quietest and loudest
      voice += (m.pres - voice) * near(6); lo += (voice - lo) * dt * (voice < lo ? 1.2 : .14); hi += (voice - hi) * dt * (voice > hi ? 1.2 : .05)
      calm += (voice - calm) * near(.55)
      const sung = clamp(.62 * smooth(.1, 1, (voice - lo) / Math.max(.16, hi - lo)) + clamp((voice - calm) * 7, -.45, .45)) * smooth(.12, .3, voice); // phrases show against the last two seconds, even in a loud part
      sing += (sung - sing) * near(sung > sing ? 4.5 : 1.3)
      fold += (clamp(Math.max(m.intimacy * .9, m.after * .7) - .1) - fold) * near(.9)
      // The breath: gather is a ramp of about 2.2 s, so the time since it began tells when it will end. A spring lets go of it.
      held = m.gather > .004 && m.release < .02 ? held + dt : 0
      pulse.toRelease = held ? Math.max(0, 2.22 - held) : 9
      const size = held ? clamp(m.gather / Math.max(.05, Math.pow(clamp(held / 2.22, .05), 1.6)), .3, 1) : 0
      const draw = held ? size * smooth(0, 1.9, held) : .16 * m.build * smooth(.3, 1, m.build)     // a long build already winds it a little
      speed += ((draw - breath) * (held ? 26 : 60) - speed * (held ? 9 : 7)) * dt; breath += speed * dt
      u.uShell.value = held ? size * smooth(.1, .9, held) : u.uShell.value * Math.exp(-dt * 9); u.uShellR.value = held ? 4 + 80 * Math.pow(1 - clamp(held / 2.22), 1.25) : u.uShellR.value + 60 * dt
      // The shared clock of everything that drifts: nearly stops in the held breath, rushes on afterwards, runs a little with the bass.
      const want = 1 - .82 * (held ? smooth(0, 1.4, held) * size : 0) - .18 * fold + .5 * (mass - .3) * life + (held ? 0 : lag * 1.3)
      rate += (clamp(want, .12, 2.1) - rate) * near(held ? 5 : 7); lag = clamp(lag + (1 - rate) * dt, -.35, 1.3); u.uTime.value = frame.t - lag
      // The wave of waking. The director starts one where a section opens; this carries it on to the far giants, steadily, where
      // theirs slows down at 35 m. No other wave is started: dust draws each as a ring of light, and rings pull the eye off the lead.
      const w = u.uWave.value, fade = u.uWaveFade
      const theirs = w.w !== mine && w.w >= 0 // the director wrote it this step
      if (theirs && w.w < 2.7 && (age < 0 || age > 1)) { age = 0; power = 0 }
      if (theirs) power = Math.max(power, fade.value)
      if (age >= 0) {
        age += dt; w.w = 1.5 + 18 * age
        fade.value = power * (1 - smooth(5, 9, age)) * smooth(0, .25, age)
        if (age > 9) { age = -1; w.w = -1; fade.value = 0 }
      }
      mine = w.w
      // Remember it
      const i = n % LONG; u.uSongHead.value = i
      const lift = clamp(.12 + .30 * mass + .36 * bow, -.3, 1)   // the drum itself carries the worlds: the weight of the low notes hardly changes between two of them
      const row = [lift, sing, breath, fold, spark, pick, bow, heave]; snaps[i] = snap; weights[i] = mass
      row.forEach((x, k) => { past[i * 8 + k] = x; data[(k > 3 ? LONG * 4 : 0) + i * 4 + (k & 3)] = half(x) }); song.needsUpdate = true
      pulse.mass = mass; pulse.sway = bow; pulse.heave = heave; pulse.sing = sing; pulse.spark = spark; pulse.breath = breath; pulse.fold = fold; pulse.rate = rate; pulse.lag = lag
    },
    dispose() { song.dispose() },
  }
}
