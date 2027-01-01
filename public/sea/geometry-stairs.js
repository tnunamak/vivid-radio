// The stair that climbs for ever and arrives where it began: one path wound three times round, over and under itself.
//
// Slide a thing along the line from your eye and the picture does not change. That is the whole secret. The path is drawn closed, and
// each step rises while the path beneath it sinks as much. For one eye point every length also has a true place, far
// nearer or farther. While we come near, that eye point is the camera itself, so the loop is perfect. Then it stops following, and as we
// go by the lengths are seen where they really are. Going away, it heals. All lengths are one piece whose two ends interlock, so the joins close exactly.
import {grain} from "./geometry-rooms.js"
import {SLOPE} from "./geometry-walls.js"
import {createCarving} from "./helper.js"
import {carvingLength, L, length, tear} from "./stairs-form.js"
import {FIRM, outline} from "./outline.js"
const {sin, cos, abs, max, min, sqrt, hypot, floor, atan2, PI} = Math, TAU = PI * 2
const COUNT = 24, GROUP = 3, R0 = 14.5, R1 = 5, UP = 6.5, STEPS = 25, TREAD = L / STEPS, RISE = .25, LAMPS = 48

// The path. u 0..1 goes three times round and closes. Out: place, and the level direction of travel.
function path(u, o) { const a = u * TAU * 2, f = u * TAU * 3 - .41 * sin(a), r = R0 + R1 * cos(a), df = 3 - .82 * cos(a), dr = -2 * R1 * sin(a), c = cos(f), s = sin(f)
  o[0] = r * c; o[1] = UP * sin(a); o[2] = r * s; const x = dr * c - r * s * df, z = dr * s + r * c * df, l = hypot(x, z); o[3] = x / l; o[4] = z / l; o[5] = 2 * UP * cos(a) / l; return o }
export function createStairs({THREE, water, quality, random, make, patient, camera: lensNow, expect, arrival}) {
  const phone = quality.detail < 1, object = new THREE.Group(), own = {uEye: {value: new THREE.Vector3()}, uTrue: {value: new THREE.Vector2()}, uAsk: {value: new THREE.Matrix4()}, uWake: {value: .5}, uPulse: {value: 0}, uClimb: {value: 0}, uBeam: {value: new THREE.Vector4(0, 1, 0, 1)}, uGrain: {value: grain(THREE, random, make)}, uBroke: {value: Array.from({length: COUNT / GROUP}, (_, i) => (i % 2 ? 1 : -1) * (.05 + .10 * random()))}}
  const uniforms = {...water.uniforms, ...own}
  const BEND = /* glsl */`uniform vec3 uEye; uniform vec2 uTrue; uniform float uBroke[${COUNT / GROUP}]; uniform mat4 uAsk; uniform float uWake,uPulse,uClimb;
float hash1(float a){return fract(sin(a*91.7+3.1)*4375.85);}
void path(float u,out vec3 c,out vec3 t,out float slope){ float a=u*12.5663706,f=u*18.8495559-.41*sin(a),r=${R0.toFixed(2)}+${R1.toFixed(2)}*cos(a),df=3.-.82*cos(a),dr=${(-2 * R1).toFixed(2)}*sin(a),C=cos(f),S=sin(f);
  c=vec3(r*C,${UP.toFixed(2)}*sin(a),r*S); t=vec3(dr*C-r*S*df,0.,dr*S+r*C*df); float l=length(t); t/=l; slope=${(2 * UP).toFixed(2)}*cos(a)/l; }
vec3 bend(vec3 l,float turn,out vec3 T,out float slope){ float u=(turn+.5+l.x/${L.toFixed(3)})/${COUNT}.; vec3 c; path(u,c,T,slope);
  vec3 w=(uAsk*vec4(c+vec3(-T.z,0.,T.x)*l.z+vec3(0.,l.y,0.),1.)).xyz; float g=(turn+.5)/${COUNT}.,k=(floor(turn/${GROUP}.)+.5)*${GROUP}./${COUNT}.;
  float K=1.-uTrue.x*(mix(k,u,.6)-.5)+uTrue.y*uBroke[int(turn/${GROUP}.)]; return uEye+(w-uEye)*K; }
vec3 aim(vec3 n,vec3 T,float slope){ return normalize(mat3(uAsk)*(T*(n.x-slope*n.y)+vec3(0.,n.y,0.)+vec3(-T.z,0.,T.x)*n.z)); }
`
  const LIT = /* glsl */`uniform sampler2D uGrain; uniform vec4 uBeam; uniform float uWake,uPulse,uClimb;
vec4 skin(vec3 x,vec3 w){return texture2D(uGrain,x.yz)*w.x+texture2D(uGrain,x.zx)*w.y+texture2D(uGrain,x.xy)*w.z;}
vec4 skin(vec3 x,vec3 w,float k,inout vec3 rise){ vec4 a=texture2D(uGrain,x.yz),b=texture2D(uGrain,x.zx),c=texture2D(uGrain,x.xy); // and the slope of the height, which lies beside it
  rise+=k*${(SLOPE * 2).toFixed(1)}*(vec3(0.,a.gb-.5)*w.x+vec3(b.b-.5,0.,b.g-.5)*w.y+vec3(c.gb-.5,0.)*w.z); return a*w.x+b*w.y+c*w.z; }
vec3 carry(vec3 c,vec3 q){float d=min(distance(q,cameraPosition),75.); return c*exp((uAbsorb-uAbsorb.z*.6)*d*.86);}
// One light: the lamp that hangs in the picture (uBeam: the way to it, and how much it rules). Steps and hull that face it are lit, the nearer end more than
// the far one, and the rest sinks into violet dark. The whole form shades itself, not only each surface.
// Near, the dark may be deep. From 20 m on it lifts, so that the whole stair stays a shape that one sees from afar and can swim to.
float beamOn(vec3 N,vec3 q){ return smoothstep(-.15,.75,dot(N,uBeam.xyz))*smoothstep(-.90,.45,dot(q,uBeam.xyz)); }
vec3 vast(vec3 L,vec3 N,vec3 q,vec3 p){ vec3 dark=mix(mix(vec3(.10,.07,.18),vec3(.42,.32,.62),smoothstep(20.,58.,distance(p,cameraPosition))),vec3(.42,.40,.62),uPale); return L*mix(vec3(1.),mix(dark,mix(vec3(2.7,2.05,1.40),vec3(1.6,1.3,1.0),uPale),beamOn(N,q)),uBeam.w); }
// the climbing lights are evenly spaced along the path, so the nearest are found without looking
vec3 lampLight(vec3 l,vec3 n,float turn){ vec3 s=vec3(0.); float gap=${(L * COUNT / LAMPS).toFixed(4)},at=(turn+.5)*${L.toFixed(3)}+l.x,c=floor((at-uClimb)/gap+.5)*gap+uClimb; for(int i=-1;i<2;i++){ vec3 d=vec3(c+float(i)*gap-at,.75-l.y,-l.z); float r=dot(d,d); s+=vec3(2.7,1.15,.32)*max(dot(n,d)/sqrt(r+.02)*.7+.3,0.)/(.35+r*.6)*max(1.-r/60.,0.); } return s*(.3+.8*uWake+.5*uPulse); }
`
  const stone = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + BEND + /* glsl */`attribute vec2 kind; attribute float turn; varying vec3 p,n,l,m,e; varying vec3 I;
void main(){ float t=turn,slope; vec3 T; l=position; m=normal; p=bend(position,t,T,slope); n=aim(normal,T,slope); I=vec3(kind,t);
  vec3 v=transpose(mat3(uAsk))*(cameraPosition-p); e=vec3(dot(v,T),v.y,dot(v,vec3(-T.z,0.,T.x))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: water.glsl + LIT + /* glsl */`uniform vec2 uTrue; uniform mat4 uAsk; varying vec3 p,n,l,m,e; varying vec3 I;
float hash2(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*4375.85);}
vec4 comb(vec2 q){ const vec2 s=vec2(1.,1.7320508); vec4 c=floor(vec4(q,q-vec2(.5,.866))/s.xyxy)+.5; vec4 h=vec4(q-c.xy*s,q-(c.zw+.5)*s-vec2(0.,0.)); vec2 r=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw, id=dot(h.xy,h.xy)<dot(h.zw,h.zw)?c.xy:c.zw+.5; r=abs(r); return vec4(.5-max(dot(r,vec2(.5,.8660254)),r.x),id,0.); }
void main(){
  vec3 V=normalize(cameraPosition-p),N=normalize(n),M=normalize(m),w=abs(M); w=pow(w,vec3(4.)); w/=w.x+w.y+w.z; float t=floor(I.z+.5),step1=step(.5,I.y)*step(I.y,1.5),cap=step(1.5,I.y); if(uTrue.y<.002||mod(t+(l.x>0.?1.:0.),${GROUP}.)>.5) cap=0.; // a break shows only where there is one
  float ao=clamp(I.x,0.,1.);
  vec3 lp=l+vec3(t*3.7,0.,0.),rise=vec3(0.); vec4 A=skin(lp*.15,w,.15*.55,rise),B=skin(lp*.55+.3,w,.55*.45,rise); float h=A.r*.55+B.r*.45;
  vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); N=normalize(abs(det)*N-sign(det)*(dot(rise,dFdx(l))*r1+dot(rise,dFdy(l))*r2)*.07*clamp(1.5-length(fwidth(l))*7.,0.,1.));
  // worn marble above, bone at the edges, violet shell going down to the keel
  float down=clamp(-l.y/5.,0.,1.),moss=smoothstep(.5,.85,A.a*.8+.25*max(M.y,0.)+.3*(1.-ao))*(1.-step1);
  vec3 alb=mix(vec3(.92,.89,.82),vec3(.80,.62,.66),smoothstep(.4,.75,A.a)); float vein=smoothstep(.035,.0,abs(A.a+.22*B.r-.60))+.5*smoothstep(.02,.0,abs(B.a+.2*A.r-.55)); alb=mix(alb,vec3(.24,.10,.34),clamp(vein,0.,1.)*.75); alb=mix(alb,vec3(.62,.24,.66),smoothstep(.12,.75,down+A.a*.25-.1)); alb*=mix(.62,1.08,clamp(h,0.,1.)); alb=mix(alb,vec3(.95,.38,.16),moss*.55);
  if(step1>.5) alb=mix(alb*vec3(.30,.16,.36),mix(vec3(1.,.90,.78),alb,.45)*mix(.72,1.05,h),smoothstep(.3,.8,M.y))*mix(.6,1.,ao);
  float u=(t+.5+l.x/${L.toFixed(2)})/${COUNT}.; vec3 hue=.5+.5*cos(6.2831853*(u*2.+vec3(.02,.36,.70))); alb*=mix(vec3(1.),vec3(.62)+hue*.56,mix(.40,.35,down)); alb*=mix(.45,1.,ao);
  vec3 L=seaLight(alb,N,V,p,.25,mix(.3,1.,ao)); L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.5);
  float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.); L+=mix(vec3(.9,.25,.5),vec3(.3,.5,1.),A.a)*rim*.16*ao*dot(L,vec3(.4)); // a breath of mother of pearl
  L=vast(L,N,(p-uAsk[3].xyz)/25.,p);
  L+=(alb+.03)*lampLight(l,M,t)*.52;
  // tiny windows in the hull, some asleep
  float side=1.-step1-cap,px=fwidth(l.x)+fwidth(l.y); vec2 g=vec2(l.x/${(L / 32).toFixed(5)}+.35*sin(l.y*2.1+t),l.y/.47+.35*sin(l.x*1.7+t*2.)),id=floor(g); g=fract(g)-.5; float on=hash2(id+t*7.),big=mix(.45,1.15,hash2(id+t*3.+9.)); g=(g-.22*vec2(hash2(id+4.)-.5,hash2(id+8.)-.5))*vec2(.36,.47)/big; float body=smoothstep(.012+px*.6,-.008,length(vec2(abs(g.x)+.11,g.y))-.165)*step(l.y,-.28)*side*smoothstep(.6,.9,w.z),pane=body*step(.76,on); L*=1.-.65*body;
  vec3 lamp=mix(vec3(3.2,1.25,.32),vec3(2.6,.55,.75),step(.92,on)); L=mix(L,lamp*(.12+1.0*uWake*(.5+.5*on)+.35*uPulse),pane*.9);
  // the hollow under the stair holds light
  L+=alb*vec3(1.9,.55,.42)*smoothstep(.75,.15,ao)*side*(.04+.16*uWake+.20*uPulse)*smoothstep(-5.,-1.,l.y);
  if(cap>.5){ // broken open: a honeycomb with a night in it
    vec3 r=-normalize(e); r.x=sign(r.x)*max(abs(r.x),.16); float far=1.; vec3 got=vec3(0.); float hit=0.; for(int i=0;i<10;i++){ float d=float(i)*.17; vec2 q=(l.zy+r.zy/abs(r.x)*d)*2.1; vec4 c=comb(q); float wall=.055+.02*sin(q.x+q.y)+.012*float(i); if(c.x<wall){ hit=1.; far=d/1.7; got=mix(vec3(1.,.72,.50),vec3(.70,.12,.55),far); break; } }
    vec2 q=(l.zy+r.zy/abs(r.x)*1.9)*2.1; vec4 c=comb(q); float star=hash2(c.yz+t); vec3 deep=mix(vec3(.10,.03,.35),vec3(3.4,1.1,.30),smoothstep(.55,1.,star))*(.35+.9*uWake+.6*uPulse)*smoothstep(0.,.35,c.x);
    L=hit>.5?got*1.5*(L*.0+dot(L,vec3(.33))*.9*(1.-far)+vec3(1.3,.42,.30)*far*(.25+.7*uWake)):deep; }
  gl_FragColor=vec4(seaFog(carry(L,p),mix(cameraPosition,p,.3)),1.);
}`})
  // The stair stands whole from the first step, carved coarsely, so its shaders are built with all the others and it never arrives in
  // the middle of a picture. The fine carving of the near lengths takes some 340 steps and is put on when no near length is in sight.
  const COARSE = phone ? [.32, 3] : [.25, 4], FULL = phone ? [.21, 6] : [.14, 10], toEnd = job => { let r; do r = job.next(); while (!r.done); return r.value }
  let body = null, farBody = null, work = null, fine = null, done = false, ticks = 0, drawn = -99, beside = null, asked = false
  const solidLength = ({P, N, A, I}, nz) => { const K = []; for (let i = 0; i < P.length; i += 3) { const c = L / 2 + .1 + tear(P[i + 1], P[i + 2]), b = -L / 2 - .1 + tear(P[i + 1], P[i + 2]); K.push(A[i / 3], P[i] > c - .05 || P[i] < b + .05 ? 2 : 0) }
    const put = (x, y, z, a, b, c, ao) => { P.push(x, y, z); const l = hypot(a, b, c); N.push(a / l, b / l, c / l); K.push(ao, 1) } // the steps: thin crescents like shelves of shell
    for (let i = 0; i < STEPS; i++) for (let face = 0; face < 2; face++) { const s = P.length / 3; for (let j = 0; j <= nz; j++) { const c = j / nz * 2 - 1, z = c * 1.72, x = -L / 2 + i * TREAD - .20 * (1 - c * c), dish = .13 * c * c; if (face) { put(x, dish + RISE, z, -RISE, TREAD, -.15 * c, 1); put(x + TREAD + .03, dish, z, -RISE, TREAD, -.15 * c, .15) } else { put(x + .05, dish - .06, z, -1, 0, -.23 * c, .1); put(x, dish + RISE, z, -1, .1, -.23 * c, .9) } }
      for (let j = 0; j < nz; j++) { const e = s + j * 2; I.push(e, e + 1, e + 2, e + 2, e + 1, e + 3) } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("kind", new THREE.Float32BufferAttribute(K, 2)); g.setAttribute("turn", turns(COUNT)); g.setIndex(I); g.instanceCount = 0
    const mesh = new THREE.Mesh(g, stone); mesh.frustumCulled = false; mesh.userData.shadow = false; return mesh }
  // A sphere round a whole turn leaves a lot of stone beyond the edge. Bound the curved
  // path in short slices. A triangle can bridge slices, so one plane has to exclude them
  // ALL. The flowers have their own reach and keep the original test.
  const slices = 16, bounds = new WeakMap(), world = new THREE.Frustum(), full = new THREE.Matrix4(), view = new THREE.Frustum(), sight = new THREE.Matrix4(), localEye = new THREE.Vector3()
  const measure = g => {
    const v = g.attributes.position.array, part = g.userData.part, corners = part ? g.index.array : null, many = part ? 5 : slices, n = part ? corners.length : v.length / 3
    const lo = {x: Infinity}, hi = {x: -Infinity}; for (let k = 0; k < n; k++) { const x = v[(part ? corners[k] : k) * 3]; lo.x = min(lo.x, x); hi.x = max(hi.x, x) }
    const dx = (hi.x - lo.x) / many, du = dx / (L * COUNT)
    const bands = Array.from({length: many}, (_, i) => ({start: (.5 + (lo.x + dx * (i + .5)) / L) / COUNT, bottom: Infinity, top: -Infinity, width: 0}))
    for (let k = 0; k < n; k++) {
      const i = (part ? corners[k] : k) * 3, b = bands[min(many - 1, floor((v[i] - lo.x) / dx))]
      b.bottom = min(b.bottom, v[i + 1]); b.top = max(b.top, v[i + 1]); b.width = max(b.width, abs(v[i + 2]))
    }
    // Over half a slice the radius of the path changes by at most 2π R1 du and
    // the angle by π(3 + .82)du. The offset across the path is purely horizontal.
    const p = [], turns = Array.from({length: COUNT}, (_, t) => {
      const span = []
      for (const b of bands) if (b.top >= b.bottom) {
        const u = t / COUNT + b.start; path(u, p)
        const across = b.width + PI * hypot(2 * R1, (R0 + R1) * 3.82) * du, up = (b.top - b.bottom) / 2 + TAU * UP * du
        span.push({u, along: [p[3], p[4]], c: new THREE.Vector3(p[0], p[1] + (b.bottom + b.top) / 2, p[2]), across, up})
      }
      return span
    })
    const shape = {turns, du}; bounds.set(g, shape); return shape
  }
  const look = camera => {
    view.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(ask))
    localEye.copy(eye).applyMatrix4(inverse); world.setFromProjectionMatrix(full.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  }
  // The low notes lift and rock the drawn stone after bend() (pulse.js). They leave the light's own view alone.
  // Asked in three ways, the cheap ones first: as it stands, with the most the song can do anywhere near, and with what it does right there.
  const points = [], scratch = []
  const inside = (g, t, light = false) => {
    const {turns, du} = bounds.get(g) ?? measure(g), group = floor(t / GROUP), k = (group + .5) * GROUP / COUNT
    const base = 1 - own.uTrue.value.x * (k - .5) + own.uTrue.value.y * own.uBroke.value[group], slope = own.uTrue.value.x * .6
    // The caster clamps to the near plane (last in Three), even from behind the light.
    const meets = song => { planes: for (let i = 0; i < (light ? 5 : 6); i++) {
      const plane = view.planes[i], d = plane.distanceToPoint(localEye), y = abs(plane.normal.y), horizontal = sqrt(max(0, 1 - y * y)), motion = typeof song === "number" ? song : song(world.planes[i].normal)
      for (const b of turns[t]) {
        // bend() slides away from the eye by a positive affine factor K. Test the
        // more visible endpoint of its range, including the torn ends of this turn.
        const reach = plane.distanceToPoint(b.c) + horizontal * b.across + y * b.up - d
        const K = base - slope * (b.u - k)
        if (d + K * reach + slope * du * .5 * abs(reach) >= -.02 - motion) continue planes
      }
      return false
    } return true }
    if (meets(0)) return true
    if (light || !water.pulse) return false
    const {center, radius} = seat(t), r = center.distanceTo(water.uniforms.uHeroPos.value), song = water.pulse.reach(max(0, r - radius), r + radius)
    if (!song || !meets(song)) return false
    if (!water.pulse.around) return true
    let n = 0; turns[t].forEach((b, i, all) => { if (i % 3 && i < all.length - 1) return; const K = base - slope * (b.u - k); for (let h = -1; h <= 1; h += 2) for (let w = -1; w <= 1; w += 2) { const p = scratch[n] ??= new THREE.Vector3(); points[n++] = p.set(b.c.x - b.along[1] * b.across * w, b.c.y + b.up * h, b.c.z + b.along[0] * b.across * w).applyMatrix4(ask).sub(eye).multiplyScalar(K).add(eye) } }); points.length = n
    return meets(water.pulse.around(points))
  }
  // only the lengths the lens can see, and only the near ones in full
  // Only the near ones, whose folds fill the picture, are worth drawing twice (outline.js). The far ones are drawn once, the nearest first, so most of what lies behind is still never coloured.
  const FINE = 26, ball = new THREE.Sphere(new THREE.Vector3(), 12), order = [], away = new Float32Array(COUNT), nearer = (a, b) => away[a] - away[b]
  const seat = t => { const e = (t * 4 + 2) * 5, K = slide((t + .5) / COUNT); ball.center.set(spot[e], spot[e + 1], spot[e + 2]).applyMatrix4(ask).sub(eye).multiplyScalar(K).add(eye); ball.radius = 11 * max(1, K); return ball }
  // A near length is long, and mostly only a part of it is in the picture. On a phone it is therefore drawn in four parts, each with its own
  // list of lengths. There they are drawn once, the nearest first: to lay down their distance first costs a phone more than what it saves.
  const PARTS = 4, parts = []
  const divide = g => { // the same points, under four indices
    const all = g.index.array, v = g.attributes.position.array, lists = Array.from({length: PARTS}, () => [])
    for (let i = 0; i < all.length; i += 3) { const x = (v[all[i] * 3] + v[all[i + 1] * 3] + v[all[i + 2] * 3]) / 3; lists[max(0, min(PARTS - 1, floor((x / L + .5) * PARTS)))].push(all[i], all[i + 1], all[i + 2]) }
    parts.forEach((m, i) => { const h = new THREE.InstancedBufferGeometry(); for (const name of ["position", "normal", "kind"]) h.setAttribute(name, g.attributes[name]); h.setAttribute("turn", turns(COUNT)); h.setIndex(lists[i]); h.instanceCount = 0; h.userData.part = true; m.geometry = h })
  }
  const refine = () => { body.geometry.dispose(); for (const m of parts) m.geometry.dispose(); body.geometry = fine; fine = null; if (parts.length) divide(body.geometry) }
  const choose = (lens, frustum) => { if (fine && ticks - drawn > 30) refine(); drawn = ticks; order.length = 0
    for (let t = 0; t < COUNT; t++) { seat(t); const seen = throwing[t] = frustum.intersectsSphere(ball); if (!seen) throwing[t] = !!water.throwsInto?.(ball.center, ball.radius); else { away[t] = ball.center.distanceTo(lens.position); order.push(t) } }
    order.sort(nearer); look(lens)
    const put = (m, i, t) => { const {turn} = m.geometry.attributes; if (turn.array[i] !== t) { turn.array[i] = t; turn.needsUpdate = true } } // sent only when it is another turn
    for (const [m, f, close] of [[body, flowers, true], [farBody, farFlowers, false]]) {
      let stone = 0, buds = 0; const split = close && parts.length > 0 && parts.every(p => p.layers.mask)
      if (close) for (const p of parts) { let n = 0; if (split) for (const t of order) if (away[t] < FINE && inside(p.geometry, t)) put(p, n++, t); p.visible = n > 0 || !split /* it stands by, so that its turn to be made ready comes */; p.geometry.instanceCount = n }
      for (const t of order) if ((away[t] < FINE) === close) {
        if (!split && inside(m.geometry, t)) put(m, stone++, t)
        for (let k = 0; k < HEADS; k++) put(f, buds++, t * HEADS + k)
      }
      m.visible = stone > 0; f.visible = buds > 0
      m.geometry.instanceCount = stone; f.geometry.instanceCount = buds
    }
    if (fine && !flowers.visible) refine()
  }
  // Flowering seed heads: rings of petals round a glowing heart, on stalks from the lip. They open as the world wakes.
  const HEADS = 5, PETALS = 17, flower = new THREE.InstancedBufferGeometry(), turns = n => new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)
  const weave = (flower, na, nt) => { const F = [], FI = []
  for (let i = 0; i < PETALS + 2; i++) { const from = F.length / 3; for (let a = 0; a <= na; a++) for (let b = -nt; b <= nt; b++) F.push(a / na, b / nt, i); const row = nt * 2 + 1; for (let a = 0; a < na; a++) for (let b = 0; b < row - 1; b++) { const e = from + a * row + b; FI.push(e, e + row, e + 1, e + 1, e + row, e + row + 1) } }
  flower.setAttribute("position", new THREE.Float32BufferAttribute(F, 3)); flower.setIndex(FI); flower.setAttribute("turn", turns(COUNT * HEADS)); flower.instanceCount = 0; return flower }
  const farFlower = weave(new THREE.InstancedBufferGeometry(), 3, 1); weave(flower, phone ? 4 : 6, phone ? 1 : 2)
  const petal = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + BEND + /* glsl */`attribute float turn; varying vec3 p,n; varying vec4 q0;
vec3 root(float id,float k,out float size,out vec3 lean){ float a=hash1(id+.3),b=hash1(id+.7),s=mod(id,2.)<1.?1.:-1.; size=mix(.26,.80,b*b)*(k<.5?1.5:1.); lean=normalize(vec3(a-.5,1.1,s*(.35+.5*b))); return vec3((k-2.)*2.2+a*1.6,.25,s*2.1); }
vec3 form(vec2 s,float i,float id,float k){ float size; vec3 lean; vec3 o=root(id,k,size,lean); float tall=.35+size*1.5; vec3 X=normalize(cross(lean,vec3(.3,.2,1.))),Z=cross(X,lean);
  float sway=.06*sin(uTime*.6+id)*s.x; vec3 top=o+lean*tall+vec3(0.,.25*size,0.);
  if(i>${PETALS + .5}){ float a=s.y*3.14159,r=.09*size*(1.4-s.x*.7); return mix(mix(o,o+vec3(0.,tall*.4,0.)+lean*tall*.2,s.x),mix(o+vec3(0.,tall*.4,0.)+lean*tall*.2,top,s.x),s.x)+X*cos(a)*r+Z*sin(a)*r; }
  if(i>${PETALS - .5}){ float a=s.y*3.14159,b=s.x*2.6; return top+(X*cos(a)*sin(b)+Z*sin(a)*sin(b)-lean*cos(b)*1.1+lean*.6)*.30*size; }
  float ring=i<10.?0.:1.,a=i*2.39996+id,open=mix(.25,1.25,uWake)*(1.-.42*ring)+.10*uPulse+.12*sin(uTime*.4+id*2.); float w=(.40-.10*ring)*size*pow(sin(3.14159*min(1.,s.x*.86+.05)),.75)*(1.-.35*s.x),R=size*(1.15-.35*ring)*(.9+.2*hash1(i+id));
  float bendy=open*(.25+.9*s.x)+sway,out1=.16*size+R*s.x*sin(bendy),up=R*s.x*cos(bendy)+.14*size*s.y*s.y*(1.-s.x*.6); vec3 rad=X*cos(a)+Z*sin(a),tan1=lean*0.+cross(lean,rad); return top+rad*out1+lean*up+tan1*s.y*w; }
void main(){ float g=turn,t=floor(g/${HEADS}.),k=mod(g,${HEADS}.),slope; vec3 T; vec2 s=position.xy; float i=position.z; vec3 a=form(s,i,g,k),b=form(s+vec2(.02,0.),i,g,k),c=form(s+vec2(0.,.03),i,g,k); vec3 m=cross(b-a,c-a); m=length(m)>1e-9?normalize(m):vec3(0.,1.,0.);
  p=bend(a,t,T,slope); n=aim(m,T,slope); q0=vec4(s,i,hash1(g+.9)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: water.glsl + LIT + /* glsl */`uniform mat4 uAsk; varying vec3 p,n; varying vec4 q0; void main(){ vec4 q=vec4(clamp(q0.x,0.,1.),q0.yzw); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float heart=step(${PETALS - .5},q.z)*step(q.z,${PETALS + .5}),stalk=step(${PETALS + .5},q.z);
  vec3 A=q.w<.45?vec3(1.,.16,.30):q.w<.8?vec3(1.,.46,.14):vec3(.62,.20,.95),B=q.w<.45?vec3(1.,.62,.36):q.w<.8?vec3(1.,.82,.50):vec3(1.,.42,.66); float vein=.5+.5*cos(q.y*(14.-6.*q.x)); vec3 alb=mix(A,B,smoothstep(.15,1.,q.x)*.8+.2*q.y*q.y)*(.82+.18*vein); alb=mix(alb,vec3(.55,.26,.42),stalk);
  vec3 L=seaLight(alb,N,V,p,.8*(1.-stalk),1.); L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.5); L=vast(L,N,(p-uAsk[3].xyz)/25.,p); L+=.6*alb*A*(1.-stalk)*(1.-heart)*pow(1.-q.x,1.5)*(.25+1.3*uWake+.9*uPulse); float dots=smoothstep(.25,.8,sin(q.x*60.)*sin(q.y*44.)); L=mix(L,mix(vec3(1.2,.30,.08),vec3(4.,2.1,.6),dots)*(.18+.9*uWake+.6*uPulse),heart);
  gl_FragColor=vec4(seaFog(carry(L,p),mix(cameraPosition,p,.3)),1.); }`})
  const flowers = new THREE.Mesh(flower, petal), farFlowers = new THREE.Mesh(farFlower, petal); flowers.frustumCulled = farFlowers.frustumCulled = false; flowers.userData.shadow = farFlowers.userData.shadow = false; outline(flowers)
  // The climbers: soft lights that take steps on each beat, for ever upward, never arriving.
  const spark = new THREE.InstancedBufferGeometry(); spark.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); spark.setIndex([0, 1, 2, 2, 1, 3]); spark.instanceCount = LAMPS
  const lamp = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: water.glsl + BEND + /* glsl */`varying vec2 s; varying vec3 p; void main(){ float at=(float(gl_InstanceID)*${(L * COUNT / LAMPS).toFixed(4)}+uClimb)/${L.toFixed(3)}; at=mod(at,${COUNT}.); float t=floor(at),x=(at-t-.5)*${L.toFixed(3)},slope; vec3 T; p=bend(vec3(x,.75+.12*abs(sin(uClimb*${(PI / TREAD).toFixed(4)})),0.),t,T,slope); s=position.xy;
  vec4 v=viewMatrix*vec4(p,1.); v.xyz*=1.-.5/max(length(v.xyz),1.); v.xy+=s*(.95+.35*uPulse); gl_Position=projectionMatrix*v; }`,
    fragmentShader: water.glsl + /* glsl */`uniform float uWake,uPulse; varying vec2 s; varying vec3 p; void main(){ float r=length(s),c=smoothstep(.17,.10,r*(1.+.25*s.y)),h=pow(max(1.-r,0.),3.); gl_FragColor=seaGlow(seaFade((vec3(5.,3.2,1.5)*c+vec3(1.5,.48,.12)*h)*(.35+.75*uWake+.4*uPulse),p)*exp(uAbsorb*min(distance(p,cameraPosition),70.)*.6)); }`})
  const lamps = new THREE.Mesh(spark, lamp); lamps.frustumCulled = false; lamps.renderOrder = 5
  { const rough = toEnd(carvingLength(COARSE[0])), copy = {P: [...rough.P], N: [...rough.N], A: rough.A, I: [...rough.I]}; farBody = solidLength(rough, COARSE[1]); body = solidLength(copy, COARSE[1]); object.add(outline(body), farBody, flowers, farFlowers, lamps) }

  // What the light sees of it: its own shapes, never in the picture itself. The fine shadow picture takes the coarse carving and the flowers of the few lengths that stand in it.
  // In the wide one a dot is a quarter of a metre, so there a plainer carving does.
  const throwing = new Array(COUNT).fill(false), castNear = new THREE.Mesh(farBody.geometry.clone(), stone), castFlowers = new THREE.Mesh(farFlower.clone(), petal), castWide = solidLength(toEnd(carvingLength(.5)), 1)
  for (const [m, wide, copies] of [[castNear, false, 1], [castWide, true, 1], [castFlowers, false, HEADS]]) { m.visible = m.frustumCulled = false; m.userData.shadow = true; m.userData.casting = true; object.add(m)
    m.userData.sift = (sees, far, camera) => {
      if (far !== wide) return 0
      if (copies === 1) look(camera)
      let n = 0; const {turn} = m.geometry.attributes
      for (let t = 0; t < COUNT; t++) if (throwing[t] && sees(seat(t).center, ball.radius) && (copies > 1 || inside(m.geometry, t, true))) {
        for (let k = 0; k < copies; k++) turn.array[n++] = t * copies + k
      }
      turn.needsUpdate = n > 0; return n
    }
  }

  if (phone && patient !== undefined) { for (let i = 0; i < PARTS; i++) { const m = new THREE.Mesh(body.geometry, stone); m.frustumCulled = false; m.userData.shadow = false; parts.push(m); object.add(m) } divide(body.geometry) }

  const centre = new THREE.Vector3(), spin = new THREE.Quaternion(), ask = own.uAsk.value, inverse = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), eye = own.uEye.value, from = new THREE.Vector3()
  let climb = 0, wanted = 0, count = 0, free = 0, out = false, share = 1
  const stands = () => { ask.compose(centre, spin, one); inverse.copy(ask).invert(); if (share < 1) ask.compose(centre, spin, v.copy(one).multiplyScalar(max(.01, share))) } // what is solid keeps its size
  const SPOTS = COUNT * 4, spot = Float32Array.from({length: SPOTS * 5}), o = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < SPOTS; i++) { path((i + .5) / SPOTS, o); spot.set(o.slice(0, 5), i * 5) }
  const slide = u => { const turn = min(COUNT - 1, floor(u * COUNT)), g = floor(turn / GROUP), k = (g + .5) * GROUP / COUNT; return 1 - own.uTrue.value.x * (k + (u - k) * .6 - .5) + own.uTrue.value.y * own.uBroke.value[g] }
  for (const o of [flowers, body, ...parts]) expect?.(o, () => arrival(centre, 60)) // the near forms
  return {
    object, own, size: 25, centre, get ready() { return done },
    // The fine carving: beside the page where there is a worker, or else a slice each step. All of it at once when the song
    // opens beside the stair, or on it (atOnce): then it is wanted in the first picture.
    build(atOnce) {
      if (done) return true
      const near = centre.distanceTo(lensNow.position) < 60, opens = atOnce || !asked && near
      if (opens) beside?.stop()
      else if (!asked) beside = createCarving(patient, [["stairs", [FULL[0]]]], (_, parts) => { fine = solidLength(Object.fromEntries(Object.entries(parts).map(([name, a]) => [name, Array.from(a)])), FULL[1]).geometry; done = true })
      asked = true
      if (beside?.wait(near ? 150 : 480)) return false
      if (done) return true
      work ??= carvingLength(FULL[0]); const r = opens ? {done: true, value: toEnd(work)} : work.next(); if (!r.done) return false
      fine = solidLength(r.value, FULL[1]).geometry; return done = true },
    place(x, y, z, q) { centre.set(x, y, z); spin.copy(q) },
    // Its shape depends on where one stands. Whoever plans a flight round it says so first: from then on clear() measures the stair that will be seen from there.
    stand(at) { stands(); eye.copy(at) },
    // 0..1: how far it is unfolded (geometry.js). Its lamps are lit one after another.
    show(k) { share = k; spark.instanceCount = Math.round(LAMPS * k); lamps.visible = spark.instanceCount > 0 },
    // camera = where the picture is taken. Near, the eye point stops following and the secret comes out.
    step({camera, dt, beat, life, pulse}) { ticks++
      stands(); const far = v.subVectors(camera, centre).length()
      out = far < (out ? 60 : 44); if (!out && free === 0) eye.copy(camera); free = out ? min(1, free + dt / 9) : max(0, free - dt / 12)
      const k = free * free * (3 - 2 * free); own.uTrue.value.set(k * .62, k); own.uWake.value = life; own.uPulse.value = pulse
      if (beat) { wanted += TREAD; count = 0 } count += dt; if (count > 1.9) { wanted += TREAD; count = 0 } climb += (wanted - climb) * (1 - Math.exp(-dt * 7)); own.uClimb.value = climb % (L * COUNT) }, choose,
    clear(x, y, z) { v.set(x, y, z).applyMatrix4(inverse); const l = v.length(); if (l > 38) return l - 30; from.copy(eye).applyMatrix4(inverse); let a = -1, b = -1, da = 1e9, db = 1e9
      for (let i = 0; i < SPOTS; i++) { const e = i * 5, K = slide((i + .5) / SPOTS), X = from.x + (spot[e] - from.x) * K - v.x, Y = from.y + (spot[e + 1] - from.y) * K - v.y, Z = from.z + (spot[e + 2] - from.z) * K - v.z, d = X * X + Y * Y + Z * Z; if (d < da) { if (abs(i - a) > 2) { b = a; db = da } a = i; da = d } else if (d < db && abs(i - a) > 2) { b = i; db = d } }
      let best = sqrt(da) - 5.5; if (best > 1.5) return best; best = 99
      for (const i of [a, b]) { if (i < 0) continue; const e = i * 5, K = slide((i + .5) / SPOTS), X = from.x + (v.x - from.x) / K - spot[e], Y = from.y + (v.y - from.y) / K - spot[e + 1], Z = from.z + (v.z - from.z) / K - spot[e + 2], c = spot[e + 3], s = spot[e + 4], along = X * c + Z * s, x0 = ((i % 4) + .5) / 4 * L - L / 2; best = min(best, max(length(max(-L / 2, min(L / 2, x0 + along)), Y, -X * s + Z * c), abs(along) - 4) * K) }
      return best * .8 },
    dispose() { beside?.stop(); fine?.dispose(); body.geometry.dispose(); for (const m of parts) m.geometry.dispose(); farBody.geometry.dispose(); farFlower.dispose(); for (const m of [castNear, castFlowers, castWide]) m.geometry.dispose(); stone.dispose(); flower.dispose(); petal.dispose(); spark.dispose(); lamp.dispose(); own.uGrain.value.dispose() },
  }
}
