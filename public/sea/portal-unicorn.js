// One unicorn, a long way off, galloping on nothing. It is modelled as a solid (soft joined volumes), skinned once into a mesh
// when the playroom is made, and run by the vertex shader. Mane and tail are bundles of long locks that trail in the current.
//
// It runs with the drums: gathered in the air it waits for the next kick, strikes down on it and is thrown forward; the snare goes through mane and tail.
// The song's great moments are known before they come (water.cues). Some seconds before one, while nobody sees it, it moves to the edge of the picture and
// gallops in, sinks on its haunches, and on the moment itself it leaps, far stretched, with mane and tail streaming behind. It never leaps otherwise.
const TAU = Math.PI * 2, READY = 4.95 /* the phase at which all four legs are gathered under it */, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const WATCHED = [[-1.3, -.15, 0, 1], [.3, -.05, .06, 2], [1.1, .03, .11, 2], [2.1, .13, .02, 1]] // seconds from the moment, where it is then (radians aside and up), and how much it counts that one sees it
export const LEAP = 2.3, COMES = 4.4, CROUCH = .9 // seconds: how long it is in the air, how long before the moment it comes, and when it sinks down for it
const PLACES = [.17, -.20, .05, -.30, .27].flatMap(high => [19, 27, 38].map(far => ({high, far}))) // where in the picture it may cross: radians above the middle, metres from the lens. It is as large as its distance asks for, so that it always looks the same size; near, less stands before it

/** How it runs, and when it comes to be seen. Numbers only: no card, no clock, no chance. */
export function createRider({THREE, water, camera, reduced = false}) {
  const V = () => new THREE.Vector3(), B = V(), U = V(), R = V(), to = V(), ray = V(), eye = V(), flow = V(), stood = V(), q = new THREE.Quaternion(), marks = PLACES.map(() => 0), view = {}, pose = {run: READY, leap: 0, whip: 0, size: 0, get visit() { return visit }, get leapt() { return leapt }}
  let last = null, kick = 0, snares = 0, lastKick = -99, goes = false, weight = 0, rate = 5, push = 0, lunge = 0, sink = 0, whipTo = 0, visit = null, unseen = 0, leapt = -99, dueAt = null, ask = 0, n = 0
  // Where a place stands in the picture: radians to the right and up, and metres deep
  const inView = p => { ray.copy(p).sub(camera.position).applyQuaternion(q.copy(camera.quaternion).invert()); view.z = -ray.z; view.x = Math.atan2(ray.x, -ray.z); view.y = Math.atan2(ray.y, -ray.z); return view }
  const top = () => camera.fov * Math.PI / 360, edge = () => Math.atan(Math.tan(top()) * camera.aspect)
  const shown = (p, size) => { const v = inView(p), r = size * 1.6 / Math.max(1, v.z); return v.z > 1 && Math.abs(v.x) < edge() + r && Math.abs(v.y) < top() + r }
  const sees = (p, clear, when, due, e = camera.position) => { const x = p.x - e.x, y = p.y - e.y, z = p.z - e.z, all = Math.hypot(x, y, z); let d = 2; for (let k = 0; k < 24 && d < all - 3; k++) { const c = clear(e.x + x * d / all, e.y + y * d / all, e.z + z * d / all, when, due); if (c < .4) return false; d += Math.max(1, c * .9) } return true }
  const well = (p, clear, when, due) => { const v = inView(p); return v.z > 1 && Math.abs(v.x) < edge() * .8 && Math.abs(v.y) < top() * .85 && sees(p, clear, when, due) }
  const seat = (out, x, y, far, from = camera.position) => out.copy(B).addScaledVector(R, Math.tan(x)).addScaledVector(U, Math.tan(y)).multiplyScalar(far).add(from)
  // One of the places is looked at with every second step: is the way there free, and does one see it, above all where it leaps?
  // The lens goes on meanwhile, and the song blows the heaps apart on the moment itself: both are reckoned with.
  const judge = (lead, clear, side, T, t, due) => { if (n & 1) return; const i = ask++ % PLACES.length, {high, far} = PLACES[i]; let good = -Math.abs(high) * .6 - Math.abs(far - 24) * .01 - 2.4 * smooth(.17, .04, Math.abs(high + .05 - inView(lead).y)) // not behind the jellyfish
    for (const [after, x, up, worth] of WATCHED) { const when = T + after; if (when < t) { good += worth; continue } eye.copy(camera.position).addScaledVector(flow, Math.min(5, when - t)); seat(to, x * side, high + up, far, eye); if (clear(to.x, to.y, to.z, when, due) > far * .07 && sees(to, clear, when, due, eye)) good += worth }
    marks[i] = good }
  const best = () => { let b = 0; for (let i = 1; i < marks.length; i++) if (marks[i] > marks[b]) b = i; return b }
  return {pose,
    /** One step. at and way are where the ring of portal-toys.js has it, and are changed here. clear(x, y, z, when, due): metres to what stands there at that time, due being the next great moment. inside: the lens is in the room too. Returns true when a visit is just over: the ring goes on from there. */
    step({t, at, way, size, lead, clear, inside}) {
      const dt = last === null ? 0 : clamp(t - last, 0, .05), fresh = last === null || t - last > .5; last = t; n++; let over = false; if (fresh) { visit = dueAt = null; leapt = -99; unseen = 0; B.set(0, 0, 0); flow.set(0, 0, 0); stood.copy(camera.position); marks.fill(0) }
      if (dt > 0) { ray.copy(camera.position).sub(stood).divideScalar(dt); if (ray.length() < 30) flow.lerp(ray, Math.min(1, dt * 1.5)); stood.copy(camera.position) }
      const k = water.uniforms?.uKick?.value ?? 0, hit = k > kick + .2; kick = k; const s = water.pulse?.count ?? 0, snare = s !== snares; snares = s; if (hit) lastKick = t
      const loud = water.loud ?? .5, next = water.cues?.find(c => c.t > t + .001)?.t ?? Infinity, left = next - t

      // The gait. Nobody guesses the next beat: it hangs gathered until the drum comes. Without drums, or in a quiet song, it lopes along by itself, slower.
      weight = (reduced ? 0 : smooth(.18, .36, loud) * (1 - clamp((t - lastKick - 1.2) / 1.5))) || 0
      const u = (((pose.run - READY) / TAU) % 1 + 1) % 1, ready = u < .10 || u > .97, held = dueAt !== null || t - leapt < LEAP * .8
      if (hit && (u > .70 || u < .12) && !held && weight > .05) { goes = true; push = weight * 7 } if (held || u > .3 && u < .7) goes = false
      const own = reduced ? 8.2 : 5.2 + 3 * smooth(.2, .6, loud), beaten = goes ? 30 : ready ? .5 : 15 * (1 - .7 * smooth(.85, .97, u)), want = held ? ready ? .15 : 9 : own + (beaten - own) * weight
      rate += (want - rate) * Math.min(1, dt * (goes ? 30 : ready ? 20 : 12)); pose.run += rate * dt
      push *= Math.exp(-dt * 4.5); lunge += (push - lunge * 1.9) * dt // thrown forward, and the current takes it back
      whipTo = Math.max(whipTo * Math.exp(-dt * 4.2), snare && !reduced ? .45 + .55 * clamp(loud * 1.3) : 0); pose.whip += (whipTo - pose.whip) * Math.min(1, dt * 22)

      // The lens, followed softly: what gallops through the picture does not shake with it
      to.set(0, 0, -1).applyQuaternion(camera.quaternion); if (!(B.lengthSq() > 0)) B.copy(to); else B.lerp(to, 1 - Math.exp(-dt * (1.6 + 14 * B.distanceTo(to)))).normalize(); U.set(0, 1, 0).applyQuaternion(camera.quaternion); R.crossVectors(B, U).normalize(); U.crossVectors(R, B)
      const seen = shown(at, size); if (!visit) unseen = seen ? 0 : unseen + dt
      if (!visit && !reduced && inside) { // does it have to come? For the next great moment, and now and then also without one
        const due = left < COMES + 1.4 && left > 2.6, idle = unseen > 12 && left > COMES + LEAP + 7, side = way.dot(R) < 0 ? -1 : 1; if (due || idle) judge(lead, clear, side, due ? next : t + COMES, t, next)
        if (!seen && (due && left <= COMES || idle && unseen > 14)) { const i = best(), {high, far} = PLACES[i]; if (marks[i] > (due ? 1.4 : 2)) visit = {T: due ? next : t + COMES, from: t, x0: -edge() - .17, side, i, h: high, d: far, size: far * .1, dodge: 0, deep: 1, up: 0, in: 0} }
      }
      if (visit) { const v = visit, x = t < v.T ? v.x0 + (-.07 - v.x0) * clamp((t - v.from) / Math.max(.5, v.T - v.from)) : -.07 + (-.07 - v.x0) / COMES * (t - v.T), ease = 1 - Math.exp(-dt * .9)
        judge(lead, clear, v.side, v.T, t, next); if (n % 30 === 0 && dueAt === null && t - leapt > LEAP) { const i = best(); if (marks[i] > marks[v.i] + .9) v.i = i }
        if (!v.dodge && v.deep === 1) { v.h += (PLACES[v.i].high - v.h) * ease; v.d += (PLACES[v.i].far - v.d) * ease } 
        if (n & 1) { // what stands a second ahead it passes above, below, before or behind, wherever there is most room
          const soars = t < v.T ? left < 1.6 ? .09 : 0 : t - leapt < LEAP * .6 ? .09 : 0 /* also where it will be at the top of its leap */, room = (h, d) => { seat(to, Math.min(x + .10, .34) * v.side, v.h + h + soars, v.d * d); let c = clear(to.x, to.y, to.z, t + 1, next); seat(to, (x + .03) * v.side, v.h + h + soars * .7, v.d * d); return Math.min(c, clear(to.x, to.y, to.z, t + .4, next)) }, free = v.size * .6, here = room(0, 1)
          if (here < free) { let most = here + .1, h = 0, d = 1; for (const [a, b] of [[.10, 1], [-.10, 1], [0, .80], [0, 1.2]]) { const c = Math.min(free, room(a, b)) - Math.abs(v.h + a) * 1.5 - (b > 1 ? .8 : 0) /* farther off more stands before it */; if (c > most) { most = c; h = a; d = b } } v.dodge = h; v.deep = d } else { v.dodge = 0; v.deep = 1 } }
        v.up += (v.dodge * 1.3 - v.up) * Math.min(1, dt * 4); v.in += ((v.deep - 1) * .9 - v.in) * Math.min(1, dt * 4); v.h = clamp(v.h + v.up * dt, -.34, .31); v.d = clamp(v.d * (1 + v.in * dt), v.size * 8, 44)
        seat(at, x * v.side, v.h, v.d); way.copy(R).multiplyScalar(v.side).addScaledVector(B, -.30); way.y *= .5; way.normalize(); size = v.size
        if (x > edge() + .17 && !shown(at, size)) { visit = null; unseen = 0; over = true } }

      // The leap. When the song is moved, its moment moves too, and it gets up again
      if (dueAt !== null) { if (t >= dueAt - .001) { leapt = t; dueAt = null } else if (Math.abs(next - dueAt) > .05) dueAt = null } else if (left < CROUCH && !reduced && (visit || well(at, clear, t, next))) dueAt = next
      sink += ((dueAt === null ? 0 : 1) - sink) * Math.min(1, dt * (dueAt === null ? 16 : 5)); const a = (t - leapt) / LEAP, flies = a >= 0 && a < 1, high = flies ? 1 - Math.pow(Math.abs(2 * Math.pow(a, .8) - 1), 2.2) : 0
      pose.leap += ((flies && a < .8 ? 1 : -.35 * sink) - pose.leap) * Math.min(1, dt * (flies && a < .5 ? 16 : 7))
      if (!reduced) { at.addScaledVector(way, lunge * size / 4.6); at.y += size * (1.15 * high - .22 * sink + (1 - sink) * (flies ? 0 : .05 + .09 * weight) * Math.cos(TAU * u)) }
      if (flies) { way.y += .55 * (1 - 2 * a) * smooth(0, .08, a) * smooth(1, .85, a); way.normalize() }
      pose.size = size; return over
    }}
}
export function createUnicorn(ctx, uniforms, head) {
  const {THREE, quality, make} = ctx, g = new THREE.BufferGeometry()
  const wear = ({pos, nor, leg, part, lock, index}) => { for (const [name, a, n] of [["position", pos, 3], ["normal", nor, 3], ["iLeg", leg, 2], ["iPart", part, 1], ["iLock", lock, 3]]) g.setAttribute(name, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)) }
  wear({pos: new Float32Array(3), nor: new Float32Array(3), leg: new Float32Array(2), part: new Float32Array(1), lock: new Float32Array(3), index: new Uint32Array(3)}) // nothing to see until the shape is there
  make("unicorn", [quality.name === "phone"], shape => { g.dispose(); wear(shape) })
  const at3 = {value: new THREE.Vector3()}, way = {value: new THREE.Vector3(1, 0, 0)}, size = {value: 0}, run = {value: 0}, pose = {value: new THREE.Vector2()} /* the leap, from -.35 sunk down to 1 far stretched, and the snare in the hair */, rider = createRider(ctx)
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...uniforms, uAt: at3, uWay: way, uSize: size, uRun: run, uPose: pose}, vertexShader: /* glsl */`
uniform vec3 uAt,uWay; uniform vec2 uPose; uniform float uSize,uRun,uTime; attribute vec2 iLeg; attribute float iPart; attribute vec3 iLock; varying vec3 vP,vN,vQ,vK; varying float vPart;
vec2 spin(vec2 p,vec2 o,float a){p-=o; float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y)+o;}
void body(inout vec3 p,inout vec3 n){
  float r=uRun; if(iLeg.x>-.5){ // each leg swings from the hip, folds at the knee as it comes forward, and flicks at the ankle
    bool back=iLeg.x>1.5; float ph=r+(back?2.6:0.)+mod(iLeg.x+.1,2.)*.55; vec2 hip=back?vec2(-.44,-.02):vec2(.42,-.04),knee=hip+(back?vec2(-.02,-.32):vec2(.04,-.32)),ank=knee+(back?vec2(-.13,-.25):vec2(-.03,-.27));
    float J=max(uPose.x,0.),sw=mix((back?-.10:.12)+.80*sin(ph),(back?-1.05:1.22)+(mod(iLeg.x+.1,2.)-.6)*.16,J),fold=mix(.95*max(cos(ph),0.)+.12-min(uPose.x,0.),back?.04:.16,J),low=smoothstep(hip.y+.10,hip.y-.16,p.y)*max(smoothstep(.34,.13,abs(p.x-hip.x)),smoothstep(-.27,-.36,p.y)) /* the belly between the legs stays where it is */,k=smoothstep(knee.y+.06,knee.y-.06,p.y),a=smoothstep(ank.y+.03,ank.y-.04,p.y);
    float f=(back?1.15:-1.45)*fold; p.xy=spin(p.xy,ank,a*f*.55); n.xy=spin(n.xy,vec2(0.),a*f*.55); p.xy=spin(p.xy,knee,k*f*(back?1.:1.)); n.xy=spin(n.xy,vec2(0.),k*f); p.xy=spin(p.xy,hip,low*sw); n.xy=spin(n.xy,vec2(0.),low*sw); }
  float nod=(.10*sin(r+.6)+.16*uPose.x-.14*uPose.y)*smoothstep(.35,.7,p.x+p.y*.5); p.xy=spin(p.xy,vec2(.46,.16),nod); n.xy=spin(n.xy,vec2(0.),nod); float bend=.07*sin(r+1.2)*p.x; p.y+=.05*sin(r*1.)-abs(p.x)*.05*cos(r+.4); p.xy=spin(p.xy,vec2(0.),.10*sin(r-.5)); n.xy=spin(n.xy,vec2(0.),.10*sin(r-.5));
}
void main(){
  vec3 p=position,n=normal; vPart=iPart; vK=iLock; vQ=position;
  if(iPart>1.5){ float t=iLock.x,h=iLock.z,tail=step(2.5,iPart),J=max(uPose.x,0.),l=mix(.55,1.05,tail)*(.75+.5*h)*(1.+1.15*J); body(p,n); float w=uRun*.9-t*4.+h*2.5;
    vec3 d=mix(vec3(-.86,.10+.22*h,0.),vec3(-.95,.30*(1.-1.6*t),0.),tail); p+=d*l*t+vec3(0.,.10*sin(w)+.05*sin(w*2.3+h*9.),(h-.5)*.34*t+.07*sin(w*1.3+h*5.))*t*l*1.3; p.y-=(.22*t*t*(1.-tail*.2)*(1.-J)-.10*sin(t*3.1)-uPose.y*t*(.42+.30*sin(h*17.)))*l;
    float wide=(mix(.040,.055,tail))*sin(pow(min(t+.06,1.),.6)*3.0)*(1.1-.4*t)*(1.+.5*J); vec3 u=normalize(vec3(.25*sin(w),1.,.8*cos(w*.8+h*6.))); p+=u*wide*iLock.y; n=normalize(cross(u,d)+u*iLock.y*.6); }
  else body(p,n);
  vec3 F=normalize(uWay),S=normalize(cross(F,vec3(0.,1.,0.))),U=cross(S,F); mat3 M=mat3(F,U,S); vP=uAt+M*p*uSize; vN=M*n; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`, fragmentShader: head + /* glsl */`
uniform vec2 uPose; varying vec3 vP,vN,vQ,vK; varying float vPart;
void main(){
  if(worldOf(vP)<.5)discard; vec3 d=vP-cameraPosition; float D=length(d); vec3 rd=d/D,N=normalize(vN); if(dot(N,rd)>0.)N=-N; float nv=clamp(-dot(N,rd),0.,1.); vec3 c=vec3(1.08,1.10,1.20),L=vQ;
  c=mix(c,vec3(.62,.42,.62),smoothstep(-.60,-.86,L.y)*step(vPart,.5)*.8); c=mix(c,vec3(.95,.56,.60),smoothstep(1.02,1.14,L.x)*step(vPart,.5)*.6); c*=.95+.10*vn(L*9.); if(uWhite>.5&&vPart<.5)c*=mix(vec3(.70,.55,.86),vec3(.96,.80,.90),smoothstep(-.4,.5,L.y));
  if(vPart<.5){float eye=length(vec3(L.x-.905,L.y-.705,abs(L.z)-.088)); c=mix(c,vec3(.03,.02,.06),smoothstep(.034,.024,eye));}
  else if(vPart<1.5)c=mix(vec3(1.,.72,.26),vec3(1.,.94,.80),.5+.5*sin(vK.y*12.566-vK.x*46.));
  else{float k=fract(vK.z*1.0+vK.x*.25); c=.55+.45*cos(6.2832*(k+vec3(.0,.36,.66))); c=mix(c*c,vec3(1.,.93,.88),.18+.25*vK.x); c*=.82+.30*sin(vK.y*7.+vK.z*30.);}
  vec3 lit=roomLit(c,N,rd,1.,.35+.65*clamp(N.y+.6,0.,1.),.25)*1.06; lit+=roomFar(reflect(rd,N))*.10*pow(1.-nv,3.)+vec3(1.,.75,.5)*pow(1.-nv,3.)*max(dot(N,sunDir())+.3,0.)*.5; lit+=c*(uRoomPulse*.12*step(1.5,vPart)+.55*max(uPose.x,0.)*(vPart<1.5?2.2:1.-.6*vK.x)*step(.5,vPart));
  vec3 col=roomSeen(lit,rd,D*.62); if(uWorld<.5)col=toRoom(col,rd,gateHit(rd)); gl_FragColor=vec4(col,1.);
}`})); mesh.frustumCulled = false; mesh.renderOrder = -59; mesh.userData.shadow = false; mesh.visible = false
  return {mesh, at: at3.value, way: way.value, size, run, rider, visits: false,
    /** Its own step, after the ring has said where it would be. True when the ring is to go on from where it is now. */
    gallop(t, lead, clear, inside) { const over = rider.step({t, at: at3.value, way: way.value, size: size.value, lead, clear, inside}), p = rider.pose; this.visits = !!p.visit; if (p.visit) size.value = p.size; run.value = p.run % (TAU * 1000); pose.value.set(p.leap, p.whip); return over }, get triangles() { return g.index.count / 3 }, dispose() { g.dispose(); mesh.material.dispose() }}
}
