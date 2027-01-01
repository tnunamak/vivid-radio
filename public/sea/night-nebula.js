// A mountain of cloud, hundreds of metres high, in a black sky full of stars. In the breath before the great moment it is almost only an outline
// with one burning edge. Then it comes apart from inside: light pours through its lanes, runs over ridge after ridge, and the lens drifts towards it.
//
// The body itself is worked out a little with each picture, long before it is wanted (night-nebula-rock.js): five states of the opening. Here they are
// laid together: each place of the picture asks how deep the body is there, so that near ridges pass before far ones when the lens moves, and the song sets the lights.
import {NOISE, NEAREST, FARTHEST, HEART, bake} from "./night-nebula-rock.js"
export const about = {name: "nebula", says: "a mountain of cloud tears open, and it is burning inside"}
export const OPENS = [0, .3, .6, .9, 1.2], SHAPES = [3, 20, 10] // the states that are worked out, and the forms that were looked at and found good
const TAN = Math.tan(26 * Math.PI / 180), WIDER = 1.1, sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ss = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** How far it is open, and how strong its lights are, out of the music alone. open 0 to 1.2, fire 0 to 1 (strongest some seconds after the release), ember 0 to 1 (it cools), breath 0 to 1. */
export function createFire() {
  const s = {open: 0, fire: .10, ember: 0, breath: 0, low: .3, begun: false, age: 0}; let last = false
  s.step = (dt, m) => {
    const on = sat(m.release) > .15 || sat(m.after) > .5; if (on && !last) { s.begun = true; s.age = 0 } last = on
    const g = s.begun ? 0 : Math.max(sat(m.gather), sat(m.build) * .85), e = (k, to, rate) => { s[k] += (to - s[k]) * (1 - Math.exp(-dt * rate)) }
    if (s.begun) s.age += dt
    e("breath", g, s.begun ? .7 : 2); e("low", sat(m.low), 1.2)
    if (s.begun) s.open = Math.min(1.2, s.open + dt * .29 * ss(-.6, 1.2, s.age) * (1 - .6 * ss(.95, 1.2, s.open))) // five to seven seconds, and slower at the end
    const cool = s.begun ? ss(8, 15, s.age) * (1 - .55 * sat(m.after)) : 0
    e("fire", s.begun ? 1 - .62 * cool : .10 - .08 * g, s.begun ? .55 : .8); e("ember", cool, .5)
  }
  return s
}

const SHOW = `precision highp float; varying vec2 v;
uniform sampler2D uA0,uA1,uB0,uB1; uniform float uMix,uOpen,uFire,uEmber,uBreath,uT; uniform vec2 uTan,uSize; uniform vec3 uAt;
const float NEAREST=${NEAREST.toFixed(2)},DEEP=${(FARTHEST - NEAREST).toFixed(2)},BAKED=${(TAN * WIDER).toFixed(5)}; uniform float uBakedAspect;
vec3 h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx);}
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i).x,h(i+vec2(1.,0.)).x,f.x),mix(h(i+vec2(0.,1.)).x,h(i+vec2(1.,1.)).x,f.x),f.y); }
vec3 stars(vec2 x){ vec3 c=vec3(0.); float crowd=n(x/150.+3.)*.75+n(x/52.)*.45;
 for(int k=0;k<4;k++){ float z=k==0?6.:k==1?14.:k==2?46.:170.; vec2 g=x/z+float(k)*17.3,id=floor(g); vec3 r=h(id),r2=h(id+91.7); vec2 f=(fract(g)-.15-.7*r.xy)*z; float d=dot(f,f),m=k==0?.02+.16*r.z*r.z:k==1?.06+.5*pow(r.z,6.):k==2?.35+1.6*pow(r.z,4.):4.5,w=k==3?1.25:k==2?.95:.68;
  float on=step(k==3?.52:k==2?.6:1.35-crowd-(k==0?.25:.15),r2.y); vec2 a=abs(f); float ray=k<2?0.:exp(-min(a.x,a.y)*1.8)*exp(-max(a.x,a.y)*(k==3?.28:.9))*.22;
  c+=on*mix(vec3(1.,.66,.40),vec3(.55,.78,1.),r2.x)*m*(exp(-d/(w*w))+ray+(k==3?.04/(1.+d*.10):0.)); } return c; }
vec2 place(vec3 p){ return p.xy/(-p.z)/vec2(BAKED*uBakedAspect,BAKED)*.5+.5; }
void main(){ vec2 e=v*2.-1.; vec3 d=vec3(e*uTan,-1.); float L=length(d);
 // It is alive: what one sees of it sways, slowly and by less than a metre, each part in its own time
 vec2 sway=vec2(sin(e.y*3.1+uT*.11)+.6*sin(e.x*4.7-e.y*2.+uT*.17),sin(e.x*2.7-uT*.09+1.)+.6*sin(e.y*5.3+e.x*3.+uT*.15))*.0016;
 // Along the line of sight to the first place where the body stands, then a little more exactly: so an outline stays one outline when the lens has moved
 float z=3.7,was=z,over=0.; vec2 at=vec2(0.); for(int i=0;i<9;i++){ vec3 p=uAt+d*(z+uAt.z); at=place(p)+sway; float gap=(NEAREST+DEEP*texture2D(uB1,at).r)/L-z; if(gap<.0){ z=mix(was,z,over/max(over-gap,1e-3)); break; } was=z; over=gap; z+=min(max(gap*.75,.06),.9); }
 at=place(uAt+d*(z+uAt.z))+sway;
 vec4 x=mix(texture2D(uA0,at),texture2D(uB0,at),uMix),y=mix(texture2D(uA1,at),texture2D(uB1,at),uMix); x*=x; y.gb*=y.gb; x.a=max(x.a,0.);
 float low=mix(.26,1.,smoothstep(.05,.50,v.y)); x.ra*=low; y.b*=sqrt(low);
 vec2 g=(v-vec2(.80,.74))*vec2(.6,1.); float glow=exp(-dot(g,g)*6.);
 vec3 c=mix(vec3(.0035,.007,.021),vec3(.020,.068,.130),glow*(1.-.45*uBreath))*x.b; if(x.b>.02) c+=stars(d.xy/uTan.y*446.)*x.b;
 float I=x.g*12.5*(uFire*1.95);
 float hot=1.-.72*uEmber; vec3 fire=mix(vec3(.50,.045,.030),vec3(.98,.29,.085),smoothstep(.06,.50,I)); fire=mix(fire,vec3(1.08,.74,.36),smoothstep(.45,1.3,I)*hot); fire=mix(fire,vec3(1.22,1.13,.98),smoothstep(1.1,2.8,I)*hot);
 vec2 q=(d.xy/(6.2+uAt.z)*6.2-vec2(.10,.62)+uAt.xy)*vec2(1.,.9); float warm=exp(-dot(q,q)*3.6)*uFire*smoothstep(0.,.8,uOpen);
 // In the breath only what the lamp strikes hardest still shows: one thin edge
 float rim=mix(x.r,x.r*x.r*x.r*1.5,.92*uBreath);
 c+=rim*vec3(.42,.66,.80)*mix(1.,.5,min(1.,uOpen))+x.a*vec3(.030,.066,.125)*(1.-.86*uBreath)+y.b*vec3(.80,.31,.17)*1.0*uFire*smoothstep(0.,.5,uOpen)+fire*(.30*I+.42*I*I/(1.+.25*I))+vec3(.070,.021,.009)*warm+mix(vec3(1.,.42,.18),vec3(1.1,.98,.80),smoothstep(.10,.75,y.g)*hot)*y.g*(.05+.62*uFire*min(1.,uOpen));
 float far=NEAREST+DEEP*y.r; c=mix(c,vec3(.010,.030,.060)*(1.-.75*uBreath),(1.-exp(-max(far-3.6,0.)*.16))*(1.-x.b)*.8);
 gl_FragColor=vec4(c+(h(gl_FragCoord.xy).x-.5)*.0012,1.); }`

// Small jellyfish on their way past the mountain. Each is two metres and more: that is how large the mountain is.
const SMALL = {vertex: `attribute vec4 a; uniform sampler2D uB1; uniform vec3 uAt; uniform vec2 uTan,uSize; uniform float uT,uBakedAspect,uFire,uBreath; varying vec4 c; varying float beat;
vec3 path(float s){ vec3 A=vec3(-1.55,-1.05,-4.7),B=vec3(-.55,.05,-4.75),C=vec3(.45,.75,-4.9),D=vec3(1.05,2.6,-6.2); float r=1.-s; return A*r*r*r+3.*B*r*r*s+3.*C*r*s*s+D*s*s*s; }
void main(){ float s=fract(a.x+uT*.0062*(.8+.4*a.w)); vec3 p=path(s)+(a.yzw-.5)*vec3(.34,.26,.5)*(.35+.65*s)+.02*vec3(sin(uT*.5+a.y*40.),sin(uT*.8+a.z*40.),0.); vec3 q=p-uAt; float z=-q.z; gl_Position=vec4(q.xy/uTan/z,0.,1.);
 vec2 at=p.xy/(-p.z)/vec2(${(TAN * WIDER).toFixed(5)}*uBakedAspect,${(TAN * WIDER).toFixed(5)})*.5+.5; float wall=${NEAREST.toFixed(2)}+${(FARTHEST - NEAREST).toFixed(2)}*texture2D(uB1,at).r;
 float shown=smoothstep(-.05,.12,wall-length(p))*smoothstep(0.,.07,s)*(1.-smoothstep(.86,1.,s)); beat=.5+.5*sin(uT*2.1+a.y*50.); gl_PointSize=max(3.2,(.019+.020*a.w*a.w)/z*uSize.y/(2.*uTan.y)*2.); c=vec4(mix(vec3(.50,.62,1.),vec3(1.,.50,.62),step(.5,a.z))*(.55+.35*beat)*(1.-.5*uBreath),shown); }`,
  fragment: `varying vec4 c; varying float beat; void main(){ vec2 p=gl_PointCoord*2.-1.; p.y=-p.y; float w=.62+.16*beat; vec2 q=vec2(p.x/w,(p.y-.05)/.62); float bell=(1.-smoothstep(.72,1.,length(q)))*smoothstep(-.22,-.02,q.y),arms=(1.-smoothstep(.0,.34,abs(abs(p.x)-.22)))*smoothstep(-1.,-.1,p.y)*(1.-step(.0,p.y))*.55,a=max(bell,arms)*c.a; if(a<.01)discard; gl_FragColor=vec4(c.rgb*(.35+.9*bell*(.4+.6*length(q)))*a,a*.9); }`}

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / height, .1, 50), made = [], keep = x => (made.push(x), x), phone = quality?.name === "phone", V = (...a) => new THREE.Vector3(...a)
  // ---- the body, worked out little by little
  const shape = SHAPES[Math.abs(Math.floor(seed ?? 0)) % SHAPES.length], volume = keep(new THREE.WebGL3DRenderTarget(64, 64, 64, {depthBuffer: false})), noise = volume.texture
  noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping
  const flat = (fragmentShader, uniforms) => keep(new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader, uniforms, depthTest: false, depthWrite: false}))
  const grain = flat(NOISE, {uZ: {value: 0}, uSeed: {value: shape}}), work = flat(bake(phone ? 150 : 190), {uNoise: {value: noise}, uOpen: {value: 0}, uCoarse: {value: 1}, uWas0: {value: null}, uWas1: {value: null}, uKey: {value: V(.66, .50, -.56).normalize()}, uPx: {value: new THREE.Vector2()}, uTan: {value: new THREE.Vector2()}})
  const quad = keep(new THREE.PlaneGeometry(2, 2)), sheet = new THREE.Mesh(quad, work), none = new THREE.Camera(); sheet.frustumCulled = false
  for (const m of [grain, work]) { const o = new THREE.Mesh(quad, m); o.visible = false; scene.add(o) } // only so that the stage builds these shaders in good time
  let states = [], todo = [], aspect = 0, grown = false, steps = 99
  const plan = (w, h) => { // five states, first all of them small and coarse, then fine; the first and the last before those between
    for (const s of states) { s.small.dispose(); s.fine.dispose() } aspect = w / h; const most = phone ? 560e3 : 1.25e6, k = Math.min(1.16, Math.sqrt(most / (w * h))), W = Math.round(w * k), H = Math.round(h * k)
    const target = (w, h) => new THREE.WebGLMultipleRenderTargets(w, h, 2, {depthBuffer: false, generateMipmaps: false}); states = OPENS.map(open => ({open, small: target(Math.round(W / 5), Math.round(H / 5)), fine: target(W, H), done: 0}))
    todo = [0, 4, 2, 1, 3].map(i => ({s: states[i], to: states[i].small, row: 0, level: 1})); todo.splice(1, 0, {s: states[0], to: states[0].fine, row: 0, level: 2}); todo.push(...[4, 2, 1, 3].map(i => ({s: states[i], to: states[i].fine, row: 0, level: 2}))) }
  const lay = dots => { const old = renderer.autoClear; renderer.autoClear = false
    if (!grown) { grown = true; sheet.material = grain; for (let z = 0; z < 64; z++) { grain.uniforms.uZ.value = z; renderer.setRenderTarget(volume, z); renderer.render(sheet, none) } }
    sheet.material = work; while (dots > 0 && todo.length) { const j = todo[0], {width: w, height: h} = j.to, rows = Math.min(h - j.row, Math.max(1, Math.round(dots / w))), u = work.uniforms; u.uOpen.value = j.s.open; if (j.s !== states[0]) { const was = j.level === 1 ? states[0].small : states[0].fine; u.uWas0.value = was.texture[0]; u.uWas1.value = was.texture[1] } else u.uWas0.value = u.uWas1.value = null; u.uCoarse.value = j.level === 1 ? 2.6 : 1; u.uPx.value.set(1 / w, 1 / h); u.uTan.value.set(TAN * WIDER * aspect, TAN * WIDER)
      j.to.scissorTest = true; j.to.scissor.set(0, j.row, w, rows); renderer.setRenderTarget(j.to); renderer.render(sheet, none); j.to.scissorTest = false; dots -= rows * w * (j.level === 1 ? .5 : 1); j.row += rows; if (j.row >= h) { j.s.done = j.level; todo.shift() } }
    renderer.autoClear = old }
  const pick = s => s.done === 2 ? s.fine.texture : s.small.texture

  // ---- the picture
  const u = {uA0: {value: null}, uA1: {value: null}, uB0: {value: null}, uB1: {value: null}, uMix: {value: 0}, uOpen: {value: 0}, uFire: {value: 0}, uEmber: {value: 0}, uBreath: {value: 0}, uT: {value: 0}, uTan: {value: new THREE.Vector2(TAN * width / height, TAN)}, uSize: {value: new THREE.Vector2(width, height)}, uAt: {value: V(0, -.05, .30)}, uBakedAspect: {value: 1}}
  const back = new THREE.Mesh(quad, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: "varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,.9999,1.);}", fragmentShader: SHOW, depthTest: false, depthWrite: false}))); back.frustumCulled = false; back.renderOrder = 1; scene.add(back)
  const many = 44, a = new Float32Array(many * 4); for (let i = 0; i < many * 4; i++) a[i] = random(); const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(many * 3), 3)); g.setAttribute("a", new THREE.BufferAttribute(a, 4))
  const small = new THREE.Points(g, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: SMALL.vertex, fragmentShader: SMALL.fragment, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}))); small.frustumCulled = false; small.renderOrder = 2; scene.add(small)

  const fire = createFire(), light = {r: .7, g: .85, b: 1.1, power: .5, x: .35, y: .6, z: -.6}; let t = 0, near = 0, drift = 0
  plan(width, height)
  return {
    scene, eye, light, get left() { return todo.reduce((s, j) => s + (j.to.height - j.row) * j.to.width, 0) },
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); t += dt; steps++; fire.step(dt, music ?? {})
      // The lens: first hardly at all, then towards it with weight, and it does not stop when the light goes down
      const want = fire.begun ? .125 * ss(0, 3.5, fire.age) * (1 - .6 * ss(9, 16, fire.age)) : .006; drift += (want - drift) * (1 - Math.exp(-dt * .9)); near = Math.min(1.2, near + drift * dt)
      const k = ss(0, 1.2, near); u.uAt.value.set(.07 * Math.sin(t * .083) + .05 * k, -.05 + .035 * Math.sin(t * .061 + 1) + .30 * k, .30 - near)
      u.uT.value = t; u.uOpen.value = fire.open; u.uFire.value = fire.fire * (1 + .16 * (fire.low - .4)); u.uEmber.value = fire.ember; u.uBreath.value = fire.breath
      const w = ss(.1, .9, fire.open) * (1 - .6 * fire.ember); light.r = .70 + .42 * w; light.g = .85 - .07 * w; light.b = 1.1 - .25 * w; light.power = .55 - .35 * fire.breath + .35 * w
    },
    draw() {
      if (todo.length) lay(states[0].done ? steps > 3 ? 7000 : 2600 * Math.max(1, Math.min(2, steps)) : 1e5) ; steps = 0
      let i = 0; while (i < OPENS.length - 2 && fire.open >= OPENS[i + 1]) i++; let A = states[i], B = states[i + 1]; if (!A.done) A = states[0]; if (!B.done) B = A
      const a = pick(A), b = pick(B); u.uA0.value = a[0]; u.uA1.value = a[1]; u.uB0.value = b[0]; u.uB1.value = b[1]; u.uMix.value = sat((fire.open - OPENS[i]) / (OPENS[i + 1] - OPENS[i])); u.uBakedAspect.value = aspect
    },
    resize(w, h) { const now = w / Math.max(1, h); eye.aspect = now; eye.updateProjectionMatrix(); u.uTan.value.set(TAN * now, TAN); u.uSize.value.set(w, h); if (Math.abs(now / aspect - 1) > .06) plan(w, h) }, // the stage also draws it small: that is the same picture
    dispose() { for (const s of states) { s.small.dispose(); s.fine.dispose() } for (const x of made) x.dispose() },
  }
}
