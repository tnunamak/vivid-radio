// Small companions that hang in the water: little jellies, comb jellies with running rainbow light, and sea butterflies.
// They live in the world, so the lead drifts through them. One left behind is met again ahead, inside the haze, in every direction.
import {shell} from "./life-fish.js"
import {forms, look} from "./life-sight.js"

const TAU = Math.PI * 2
// aA = (u round it, w along it, edge, row), aPart: 0 skin, 1 trailing thread, 2 inner heart, 3 comb row, 4 wing
const bell = (fine, many = fine) => { const out = shell(), n = fine ? 40 : 18, T = many ? 16 : 8 // the coarse form keeps the number of threads
  const rim = w => [Math.sin(w * 1.75) * .5 * (1 + .1 * w * w), Math.cos(w * 1.62) * .46 - .06]
  out.sheet(n, fine ? 14 : 7, (u, w) => { const [r, y] = rim(w), a = u * TAU, s = 1 + .035 * w ** 4 * Math.cos(a * 8); return [Math.cos(a) * r * s, y, Math.sin(a) * r * s, u, w, w, 0] }, 0)
  out.sheet(n, fine ? 6 : 3, (u, w) => { const a = u * TAU, r = .1 + .15 * Math.sin(w * Math.PI) + .035 * Math.cos(a * 4), y = .24 - w * .26; return [Math.cos(a) * r * Math.sin(Math.max(.02, w) * Math.PI * .96 + .04), y, Math.sin(a) * r * Math.sin(Math.max(.02, w) * Math.PI * .96 + .04), u, w, 0, 0] }, 2)
  for (let k = 0; k < T; k++) { const a = (k + .5) / T * TAU, inner = k % 4 === 0, L = inner ? .95 : 1.35 + .5 * Math.sin(k * 5.1), R = inner ? .1 : .5, th = inner ? .05 : .009
    out.sheet(fine ? 4 : 3, fine ? 18 : 9, (u, w) => { const g = u * TAU, t = th * (1 - w * .9) * (inner ? 1 + .5 * Math.sin(w * 26) : 1); return [Math.cos(a) * R + Math.cos(g) * t, (inner ? .05 : -.12) - w * L, Math.sin(a) * R + Math.sin(g) * t, k * .37, w, inner ? 1 : 0, 0] }, 1) }
  return out.done() }
const comb = fine => { const out = shell(), n = fine ? 48 : 24
  const R = (w, a) => Math.sin(Math.min(1, w * 1.02) ** .85 * Math.PI * .93) ** .72 * (.29 + .05 * w) * (1 + .1 * Math.cos(a * 2)) * (1 + .045 * Math.cos(a * 8)), Y = w => .5 - w
  out.sheet(n, fine ? 26 : 12, (u, w) => { const a = u * TAU, r = R(w, a); return [Math.cos(a) * r, Y(w), Math.sin(a) * r, u, w, 0, 0] }, 0)
  out.sheet(12, 8, (u, w) => { const a = u * TAU, r = .075 * Math.sin(w * Math.PI) * (1 + w); return [Math.cos(a) * r * 1.6, .36 - w * .62, Math.sin(a) * r, u, w, 0, 0] }, 2)
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; out.sheet(2, fine ? 40 : 16, (u, w) => { const q = .09 + w * .76, b = a + (u - .5) * .105 * (.4 + Math.sin(w * Math.PI)), r = R(q, a) * 1.025 + .006; return [Math.cos(b) * r, Y(q), Math.sin(b) * r, u, w, 0, k] }, 3) }
  return out.done() }
const butterfly = fine => { const out = shell()
  out.sheet(fine ? 18 : 9, fine ? 14 : 7, (u, w) => { const a = u * TAU, r = .13 * Math.sin(Math.max(.01, w) ** .6 * Math.PI) ** .8 * (1 - .35 * w); return [Math.cos(a) * r, .2 - w * .62, Math.sin(a) * r * .9, u, w, 0, 0] }, 2)
  for (const z of [1, -1]) out.sheet(fine ? 14 : 6, fine ? 14 : 6, (u, w) => { const f = (u - .5) * 2, c = .1 + .42 * Math.sin(Math.min(1, w * 1.05) ** .8 * Math.PI * .72); return [f * c * (1 - .25 * w) - .1 * w * w, .13 + .06 * w + .05 * (1 - f * f) * w, z * (.05 + w * .85 * (1 - .13 * f * f)), u, w, w, 0] }, 4)
  return out.done() }

const VERT = /* glsl */`
attribute vec4 aA,iPos,iDir,iMove; attribute float aPart; varying vec3 vP,vN; varying vec4 vA; varying float vPart,vSeed,vBeat;
void main(){ vec3 q=position,n=normal; float ph=iMove.x,seed=iMove.w,w=aA.y; vBeat=0.;
#if KIND==0
  float b=fract(ph),sq=b<.28?sin(b/.28*1.5708):exp(-(b-.28)*4.6); vBeat=sq; float k=smoothstep(.1,1.,aPart<.5?w:aPart>1.5?0.:1.);
  q.xz*=1.-sq*.3*k; q.y+=sq*.05*(1.-k)-sq*.03*k; if(aPart>.5&&aPart<1.5){ float b2=fract(ph-w*.35),s2=b2<.28?sin(b2/.28*1.5708):exp(-(b2-.28)*4.6); q.xz*=1.-(s2-sq)*.25*w; q.x+=sin(w*5.+aA.x*9.-ph*4.+seed*9.)*.12*w; q.z+=cos(w*4.2+aA.x*7.-ph*3.6)*.12*w; q.xz*=1.-.35*w; }
#elif KIND==2
  if(aPart>3.5){ float side=sign(q.z),r=abs(q.z),a=sin(ph*6.2832-w*1.1)*1.05+.25; q.y+=sin(a)*r-0.; q.z=side*(.04+cos(a)*(r-.04)); n=vec3(n.x,n.y*cos(a),n.z-side*sin(a)); }
#endif
  vec3 U=iDir.xyz,R=normalize(cross(U,vec3(sin(iDir.w),.05,cos(iDir.w)))),F=cross(R,U); vP=iPos.xyz+(R*q.x+U*q.y+F*q.z)*iPos.w; vN=R*n.x+U*n.y+F*n.z; vA=aA; vPart=aPart; vSeed=seed;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
const FRAG = /* glsl */`
varying vec3 vP,vN; varying vec4 vA; varying float vPart,vSeed,vBeat; uniform float uFar;
vec3 hue(float x){return .5+.5*cos(6.2831853*(x+vec3(0.,.33,.67)));}
void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3); if(dot(N,V)<0.) N=-N; float face=clamp(dot(N,V),0.,1.),rim=pow(1.-face,2.),w=vA.y,wake=wakeAt(vP); vec3 c,e=vec3(0.); float a;
#if KIND==0
  vec3 one=vSeed<.4?vec3(.95,.18,.75):vSeed<.72?vec3(1.15,.45,.1):vec3(.15,.55,1.1),two=vSeed<.4?vec3(.35,.2,1.1):vSeed<.72?vec3(1.,.12,.4):vec3(.75,.35,1.1);
  float ribs=smoothstep(.55,.95,abs(sin(vA.x*50.265)))*smoothstep(.15,.7,w);
  c=mix(two,one,smoothstep(.1,.95,w)); a=.34+.55*rim+.2*ribs+.25*smoothstep(.88,1.,w); if(vPart>1.5){a=.95; c=one*1.1; e=one*(.12+.5*wake)*(.6+.6*vBeat);} else if(vPart>.5){a=.85-.4*w; c=mix(one,two,w); e=c*.12*wake;} else e=c*(rim*.2+smoothstep(.9,1.,w)*.35)*wake;
#elif KIND==1
  c=vec3(.55,.8,1.); a=.07+.75*rim*rim+.12*rim; e=vec3(.1,.25,.45)*rim*.5; if(vPart>1.5&&vPart<2.5){c=vec3(1.1,.3,.45); a=.55; e=c*.12*wake;}
  if(vPart>2.5){ float comb=.45+.55*smoothstep(-.2,.6,sin(w*190.)*(1.-smoothstep(.25,.6,fwidth(w)*30.))); float run=pow(.5+.5*sin(w*7.-uTime*3.2+vA.w*.8+vSeed*30.),3.); vec3 h=hue(w*1.1-uTime*.45+vA.w*.09+vSeed); h*=h; e=h*comb*(.15+run*(1.4+1.6*uAir))*(.5+1.7*wake); a=.25+.65*run; c=h; }
#else
  c=mix(vec3(.75,.8,1.05),vec3(1.1,.35,.5),smoothstep(.55,1.,vA.z)); a=.5+.4*rim+.3*smoothstep(.8,1.,vA.z); float vein=smoothstep(.7,1.,abs(sin(vA.x*16.)))*w; a+=vein*.15; if(vPart<3.){c=mix(vec3(1.2,.55,.12),vec3(.9,.15,.35),w); a=.95; e=c*(.08+.35*wake);}
#endif
  vec3 col=seaLight(c,N,V,vP,.95,1.)+e; vec3 h=normalize(V+uSun); col+=uSunColor*pow(max(dot(N,h),0.),90.)*.35*(.3+uLife); a=clamp(a+pow(max(dot(N,h),0.),90.)*.4,0.,1.);
  float L=distance(vP,cameraPosition); col=seaFog(col,vP); a*=1.-smoothstep(uFar*.6,uFar,L); if(a<.01) discard; gl_FragColor=vec4(clamp(col,0.,60.),clamp(a,0.,1.)); }`

// Aside from the lead and from the line of sight to it. Where that line sweeps over a small one, the nearest way out changes side from one
// picture to the next: so it keeps the side it is on, comes round the line by swimming, and never faster than it can.
const SWIFT = 2.4
function clearOf(f, x, y, z, L, ax, ay, az, len, dt, cut) {
  const qx = x - L.x, qy = y - L.y, qz = z - L.z, al = qx * ax + qy * ay + qz * az, k = Math.min(1, Math.max(0, al / len)), bx = qx - ax * al, by = qy - ay * al, bz = qz - az * al, d = Math.hypot(bx, by, bz) || 1e-3
  const e = al > 0 ? 1 : Math.exp(-(al * al) / 7), need = (2 - .7 * k) * e * (al > len + 1 ? Math.max(0, 1 - (al - len - 1) / 3) : 1), snap = !f.off || cut
  if (snap) { f.off = {x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0}; f.gx = bx / d; f.gy = by / d; f.gz = bz / d }
  else { const r = dt * 1.5; f.gx += bx * r; f.gy += by * r; f.gz += bz * r; const a = f.gx * ax + f.gy * ay + f.gz * az; f.gx -= ax * a; f.gy -= ay * a; f.gz -= az * a; const m = Math.hypot(f.gx, f.gy, f.gz) || 1; f.gx /= m; f.gy /= m; f.gz /= m }
  const o = f.off, on = bx * f.gx + by * f.gy + bz * f.gz, push = Math.sqrt(on * on + need * need) - on, wx = f.gx * push, wy = f.gy * push, wz = f.gz * push
  if (snap) { o.x = wx; o.y = wy; o.z = wz; f.haste = 0; return }
  let vx = (wx - o.x) * 2.2, vy = (wy - o.y) * 2.2, vz = (wz - o.z) * 2.2; const v = Math.hypot(vx, vy, vz), s = v > SWIFT ? SWIFT / v : 1, h = dt * 5
  o.vx += (vx * s - o.vx) * h; o.vy += (vy * s - o.vy) * h; o.vz += (vz * s - o.vz) * h; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; f.haste = Math.hypot(o.vx, o.vy, o.vz)
}

export function createDrifters(ctx) {
  const {THREE, random, water, quality: q} = ctx, object = new THREE.Group(), fine = q.detail > .8, between = (a, b) => a + (b - a) * random()
  const HALF = 19, sets = [[butterfly, 81, .1, .2, 2]].map(([build, count, small, big, kind]) => {
    const n = Math.max(5, Math.round(count * (.35 + .65 * q.amount))), all = []
    const cx = between(-8, 8)
    for (let i = 0; i < n; i++) { const flock = kind === 2 ? Math.floor(i / 9) : i, r = kind === 2 ? 2.4 : 0
      const seat = kind === 2 && i % 9 ? all[flock * 9] : {x: between(-HALF, HALF), y: between(-HALF, HALF), z: between(-HALF, HALF)}
      all.push({x: seat.x + between(-r, r), y: seat.y + between(-r, r) * .6, z: seat.z + between(-r, r), size: between(small, big), at: kind === 2 ? Math.min(.95, .08 + flock / Math.ceil(n / 9)) : Math.max(0, i / n - .07) * (kind ? .95 : 1), here: null, phase: random() * 9, rate: kind === 2 ? between(.85, 1.2) : between(.3, .5), a: random() * TAU, b: random() * TAU, seed: random(), ux: 0, uz: 0, haste: 0, off: null}) }
    const drawn = forms([build(fine), build(false, fine)], new THREE.ShaderMaterial({defines: {KIND: kind}, uniforms: {...water.uniforms, uFar: {value: 21}}, vertexShader: water.glsl + VERT, fragmentShader: water.glsl + FRAG, transparent: true, side: THREE.DoubleSide}), n, [70]); object.add(drawn.object)
    return {kind, all, drawn}
  })
  let eye = null
  return {
    object, rest: false, get about() { return sets.reduce((s, x) => s + x.all.filter(f => f.here > .05).length, 0) }, dry: false, // dry: only the winged ones, the jellies wait
    step({t, dt, lead, camera, life}) {
      const L = lead.position, C = camera.position, ax = C.x - L.x, ay = C.y - L.y, az = C.z - L.z, len = Math.hypot(ax, ay, az) || 1, cut = eye && Math.hypot(C.x - eye.x, C.y - eye.y, C.z - eye.z) > 4; (eye ??= C.clone()).copy(C)
      for (const {kind, all} of sets) for (const f of all) {
        const there = this.rest ? false : life >= f.at - (f.here > .5 ? .08 : 0); if (f.here === null) { f.here = there ? 1 : 0; f.x += L.x; f.y += L.y; f.z += L.z }
        else f.here = Math.min(1, Math.max(0, f.here + (there ? dt * .13 : -dt * (this.rest ? .16 + .2 * f.seed : this.dry ? .22 : .1))))
        const qx = f.x - L.x, qy = f.y - L.y, qz = f.z - L.z, d = Math.hypot(qx, qy, qz), startle = Math.max(0, 1 - d / 4.5); if (startle > 0) { const go = startle * dt * (kind === 2 ? 1.6 : .8) / Math.max(d, .3); f.x += qx * go; f.y += qy * go; f.z += qz * go } // a small jelly squeezes and is off
        f.phase += dt * f.rate * (1 + 2.2 * startle + .3 * f.haste) * (kind === 2 ? 1 + .3 * Math.sin(t * .4 + f.a) : 1)
        const b = f.phase % 1, kick = kind === 0 ? (b < .3 ? .3 : .06) : kind === 2 ? .12 + .1 * Math.sin(f.phase * TAU) : .07
        f.ux = Math.sin(t * .13 + f.a) * .55; f.uz = Math.cos(t * .11 + f.b) * .55
        f.x += f.ux * kick * dt * 1.4; f.z += (f.uz * kick - (kind === 2 ? .12 : 0)) * dt * 1.4
        for (const k of ["x", "y", "z"]) { if (f[k] > L[k] + HALF) { f[k] -= 2 * HALF; f.off = null } else if (f[k] < L[k] - HALF) { f[k] += 2 * HALF; f.off = null } }
        const g = 1 - f.here; if (g >= 1) { f.off = null; continue }
        let x = f.x, y = f.y + Math.sin(t * .23 + f.b) * .4 + (kind === 0 ? Math.sin(f.phase * TAU - 1) * .03 : 0), z = f.z; const out = 1 + g * g * 22 / Math.max(3, Math.hypot(x - L.x, y - L.y, z - L.z)); x = L.x + (x - L.x) * out; y = L.y + (y - L.y) * out; z = L.z + (z - L.z) * out
        clearOf(f, x, y, z, L, ax / len, ay / len, az / len, len, dt, cut); f.px = x + f.off.x; f.py = y + f.off.y; f.pz = z + f.off.z
      }
    },
    draw({t, camera}) {
      look(ctx, camera); const C = camera.position
      for (const {kind, all, drawn} of sets) { drawn.begin(); for (const f of all) {
        if (!f.off || Math.hypot(f.px - C.x, f.py - C.y, f.pz - C.z) > 21) continue
        const lean = kind === 0 ? .75 : kind === 1 ? .9 : .5, ux = f.ux * lean + Math.sin(t * .31 + f.a) * .12, uz = f.uz * lean, m = Math.hypot(ux, 1, uz); drawn.put(f, f.px, f.py, f.pz, f.size, f.size, f.size * 2.3, ux / m, 1 / m, uz / m, f.a + t * (kind === 1 ? .15 : .05), f.phase, 0, 0, f.seed)
      } drawn.end() }
    },
    dispose() { for (const s of sets) s.drawn.dispose() },
  }
}
