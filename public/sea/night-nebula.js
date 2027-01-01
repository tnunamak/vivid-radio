// A mountain of cloud, hundreds of metres high, alone in still black water under the stars. In the breath before the great moment it is almost only an outline
// with one thin lit edge. Then it comes apart from inside: beams fan out over the sky, a gold path lies on the water, and the lens drifts towards it.
// It is not in WORLDS (night-stage.js). Judged blind against the eclipse three times, in three designs, it never won on wonder (0 of 34 answers), only on light (7 of 12, 7 of 10).
//
// The body itself is worked out a little with each picture, long before it is wanted (night-nebula-rock.js): five states of the opening. Here they are
// laid together: each place of the picture asks how deep the body is there, so that near ridges pass before far ones when the lens moves, and the song sets the lights.
import {NOISE, NEAREST, FARTHEST, HEART, FROM, RISE, bake} from "./night-nebula-rock.js"
export const about = {name: "nebula", says: "a mountain of cloud tears open, and it is burning inside"}
export const OPENS = [0, .3, .6, .9, 1.2], SHAPES = [3, 5, 10] // the states that are worked out, and the forms that were looked at and found good
const SUN = HEART.map((x, i) => (x - FROM[i]).toFixed(3)).join(","), UP = `vec2(0.,${RISE.toFixed(3)})` // the heart as the lens has it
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
uniform sampler2D uA0,uA1,uB0,uB1,uRays; uniform float uMix,uOpen,uFire,uEmber,uBreath,uT; uniform vec2 uTan,uSize; uniform vec3 uAt;
const float NEAREST=${NEAREST.toFixed(2)},DEEP=${(FARTHEST - NEAREST).toFixed(2)},BAKED=${(TAN * WIDER).toFixed(5)}; uniform float uBakedAspect;
vec3 h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx);}
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i).x,h(i+vec2(1.,0.)).x,f.x),mix(h(i+vec2(0.,1.)).x,h(i+vec2(1.,1.)).x,f.x),f.y); }
vec3 stars(vec2 x){ vec3 c=vec3(0.); float crowd=n(x/150.+3.)*.75+n(x/52.)*.45;
 for(int k=0;k<4;k++){ float z=k==0?6.:k==1?14.:k==2?46.:170.; vec2 g=x/z+float(k)*17.3,id=floor(g); vec3 r=h(id),r2=h(id+91.7); vec2 f=(fract(g)-.15-.7*r.xy)*z; float d=dot(f,f),m=k==0?.02+.16*r.z*r.z:k==1?.06+.5*pow(r.z,6.):k==2?.35+1.6*pow(r.z,4.):4.5,w=k==3?1.25:k==2?.95:.68;
  float on=step(k==3?.52:k==2?.6:1.35-crowd-(k==0?.25:.15),r2.y); vec2 a=abs(f); float ray=k<2?0.:exp(-min(a.x,a.y)*1.8)*exp(-max(a.x,a.y)*(k==3?.28:.9))*.22;
  c+=on*mix(vec3(1.,.66,.40),vec3(.55,.78,1.),r2.x)*m*(exp(-d/(w*w))+ray+(k==3?.04/(1.+d*.10):0.)); } return c; }
vec2 place(vec3 p){ return (p.xy/(-p.z)-${UP})/vec2(BAKED*uBakedAspect,BAKED)*.5+.5; }
const float LEVEL=-.34;
vec3 beam(float k){ float hot=1.-.72*uEmber; return mix(vec3(1.,.60,.22),vec3(1.12,.92,.58),smoothstep(.05,.38,k)*hot)*k*1.7; }
// What is seen at one place of the worked-out pictures, in the lights of this moment; x.b says how much of it is open sky
void take(vec2 at,out vec4 x,out vec4 y){ x=mix(texture2D(uA0,at),texture2D(uB0,at),uMix); y=mix(texture2D(uA1,at),texture2D(uB1,at),uMix); x*=x; y.gb*=y.gb; }
vec3 look(vec4 x,vec4 y,vec2 dir){
 vec2 g=(dir*vec2(.5*uTan.y/uTan.x,.5)+.5-vec2(.80,.74))*vec2(.6,1.); float glow=exp(-dot(g,g)*6.);
 vec3 c=mix(vec3(.0026,.0055,.017),vec3(.008,.028,.060),glow*(1.-.45*uBreath))*x.b;
 float I=x.g*12.5*(uFire*2.5),hot=1.-.72*uEmber; vec3 fire=mix(vec3(.55,.070,.020),vec3(1.,.44,.11),smoothstep(.04,.30,I)); fire=mix(fire,vec3(1.10,.86,.48),smoothstep(.25,.70,I)*hot); fire=mix(fire,vec3(1.22,1.20,1.10),smoothstep(.6,1.6,I)*hot);
 // In the breath only what the lamp strikes hardest still shows: one thin edge
 float rim=mix(x.r,x.r*x.r*x.r*1.5,.92*uBreath);
 c+=rim*vec3(.46,.68,.84)*mix(1.05,.34,min(1.,uOpen))+x.a*vec3(.015,.034,.066)*(1.-.86*uBreath)*(1.-.45*min(1.,uOpen))+y.b*vec3(1.,.50,.19)*.45*uFire*smoothstep(0.,.5,uOpen)+fire*(.45*I*smoothstep(.04,.30,I)+1.5*I*I/(1.+.28*I));
 c+=mix(vec3(1.,.50,.19),vec3(1.15,1.02,.80),smoothstep(.06,.55,y.g)*hot)*y.g*(.04+.8*uFire*min(1.,uOpen));
 float far=NEAREST+DEEP*y.r; return mix(c,vec3(.010,.030,.060)*(1.-.75*uBreath),(1.-exp(-max(far-7.5,0.)*.13))*(1.-x.b)*.8); }
void main(){ vec2 e=v*2.-1.; vec3 d=vec3(e*uTan+${UP},-1.); float L=length(d);
 // It is alive: what one sees of it sways, slowly and by less than a metre, each part in its own time
 vec2 sway=vec2(sin(e.y*3.1+uT*.11)+.6*sin(e.x*4.7-e.y*2.+uT*.17),sin(e.x*2.7-uT*.09+1.)+.6*sin(e.y*5.3+e.x*3.+uT*.15))*.0016;
 // Along the line of sight to the first place where the body stands, then a little more exactly: so an outline stays one outline when the lens has moved
 float z=5.,was=z,over=0.; vec2 at=vec2(0.); for(int i=0;i<9;i++){ vec3 p=uAt+d*(z+uAt.z); at=place(p)+sway; float gap=(NEAREST+DEEP*texture2D(uB1,at).r)/L-z; if(gap<.0){ z=mix(was,z,over/max(over-gap,1e-3)); break; } was=z; over=gap; z+=min(max(gap*.75,.08),1.5); }
 at=place(uAt+d*(z+uAt.z))+sway;
 vec4 x,y; take(at,x,y); vec3 c=look(x,y,e*vec2(uTan.x/uTan.y,1.)); if(x.b>.02) c+=stars(d.xy/uTan.y*446.)*x.b;
 float shaft=texture2D(uRays,v).r; shaft*=shaft*uFire; c+=beam(shaft*1.25)*mix(1.,.45,1.-x.b);
 // The heart itself: a small sun in the cloud
 vec3 S=vec3(${SUN})-uAt; vec2 a=d.xy-S.xy/(-S.z); float open_=uFire*smoothstep(.2,1.,uOpen),r2=dot(a,a); c+=vec3(1.15,.92,.60)*open_*(1.-.6*uEmber)*(.9*exp(-r2*2600.)*smoothstep(.02,.25,x.g)+.22*exp(-r2*240.)*smoothstep(.0,.12,x.g)+.05*exp(-r2*26.));
 // It stands in still black water, and the water holds it a second time: small slow swells draw the lights out towards whoever looks
 float down=(LEVEL-uAt.y)/min(d.y,-1e-4),shore=d.y<0.?smoothstep(-.10,.06,mix(z,90.,smoothstep(.3,.8,x.b))-down):0.; if(shore>0.){
  vec3 H=uAt+d*down; float far_=-H.z; vec2 w=vec2(H.x*1.1,H.z*3.2); float near_=1./(1.+far_*.35);
  float s1=sin(w.y*5.+2.2*sin(w.x*1.7+uT*.13)+uT*.31)*.5+sin(w.y*11.7-w.x*2.3+1.7*sin(w.x*3.1-uT*.17)-uT*.43)*.3+sin(w.y*27.+w.x*5.+uT*.9+2.*sin(w.x*6.3))*.2;
  vec3 r=vec3(d.x+s1*.016*near_,-d.y+s1*.05*near_,-1.); vec4 x2=vec4(0.),y2=vec4(0.); float long_=.020+.05*near_; // and each light is drawn long
  for(int i=0;i<5;i++){ vec4 xx,yy; take(place(H+vec3(r.x,abs(r.y+(float(i)-2.)*.5*long_),-1.)*(8.1+H.z)),xx,yy); x2+=xx*.2; y2+=yy*.2; } vec3 c2=look(x2,y2,e*vec2(uTan.x/uTan.y,-1.));
  vec2 b_=vec2(r.x,r.y-(S.y+2.*(uAt.y-LEVEL))/(-S.z))-vec2(S.x/(-S.z),0.); c2+=vec3(1.15,.74,.34)*open_*(1.-.5*uEmber)*(.55*exp(-b_.x*b_.x*900.)*exp(-b_.y*b_.y*22.)+.10*exp(-b_.x*b_.x*90.)*exp(-b_.y*b_.y*12.))*(1.+.7*s1);
  float up=-d.y/L,F=.05+.90*pow(1.-up,2.6); c2=max(vec3(0.),mix(vec3(dot(c2,vec3(.3,.59,.11))),c2,1.4)); c=mix(c,c2*F+vec3(.0015,.004,.010),shore); }
 gl_FragColor=vec4(c+(h(gl_FragCoord.xy).x-.5)*.0012,1.); }`

// Small jellyfish on their way past the mountain. Each is two metres and more: that is how large the mountain is.
const SMALL = {vertex: `attribute vec4 a; uniform sampler2D uB1; uniform vec3 uAt; uniform vec2 uTan,uSize; uniform float uT,uBakedAspect,uFire,uBreath; varying vec4 c; varying float beat;
vec3 path(float s){ vec3 A=vec3(1.3,-.18,-2.6),B=vec3(-1.9,-.16,-4.6),C=vec3(1.9,-.10,-6.8),D=vec3(-.1,1.1,-7.6); float r=1.-s; return A*r*r*r+3.*B*r*r*s+3.*C*r*s*s+D*s*s*s; }
void main(){ float s=fract(a.x+uT*.0062*(.8+.4*a.w)); vec3 p=path(s)+(a.yzw-.5)*vec3(.34,.26,.5)*(.35+.65*s)+.02*vec3(sin(uT*.5+a.y*40.),sin(uT*.8+a.z*40.),0.); p.y=max(p.y,-.27); vec3 real=p; if(position.x>.5) p.y=-.68-p.y; vec3 q=p-uAt; float z=-q.z; gl_Position=vec4((q.xy/z-${UP})/uTan,0.,1.);
 vec2 at=(real.xy/(-real.z)-${UP})/vec2(${(TAN * WIDER).toFixed(5)}*uBakedAspect,${(TAN * WIDER).toFixed(5)})*.5+.5; float wall=${NEAREST.toFixed(2)}+${(FARTHEST - NEAREST).toFixed(2)}*texture2D(uB1,at).r;
 float shown=smoothstep(-.05,.12,wall-length(real))*smoothstep(0.,.07,s)*(1.-smoothstep(.86,1.,s)); beat=.5+.5*sin(uT*2.1+a.y*50.); gl_PointSize=max(3.2,(.030+.028*a.w*a.w)/z*uSize.y/(2.*uTan.y)*2.); c=vec4(mix(vec3(.50,.62,1.),vec3(1.,.50,.62),step(.5,a.z))*(.55+.35*beat)*(1.-.5*uBreath),shown*(1.-.72*position.x)); }`,
  fragment: `varying vec4 c; varying float beat; void main(){ vec2 p=gl_PointCoord*2.-1.; p.y=-p.y; float w=.62+.16*beat; vec2 q=vec2(p.x/w,(p.y-.05)/.62); float bell=(1.-smoothstep(.72,1.,length(q)))*smoothstep(-.22,-.02,q.y),arms=(1.-smoothstep(.0,.34,abs(abs(p.x)-.22)))*smoothstep(-1.,-.1,p.y)*(1.-step(.0,p.y))*.55,a=max(bell,arms)*c.a; if(a<.01)discard; gl_FragColor=vec4(c.rgb*(.35+.9*bell*(.4+.6*length(q)))*a,a*.9); }`}

// The light that the lanes let out, drawn outward from the heart through the mist: in a small picture of its own
const RAYS = `precision highp float; out vec4 o; uniform sampler2D uA0,uB0; uniform float uMix,uOpen,uBakedAspect,uT; uniform vec2 uPx,uTan; uniform vec3 uAt; const float BAKED=${(TAN * WIDER).toFixed(5)};
vec2 flat_(vec2 v){ vec3 p=uAt+vec3((v*2.-1.)*uTan+${UP},-1.)*(8.1+uAt.z); return (p.xy/(-p.z)-${UP})/vec2(BAKED*uBakedAspect,BAKED)*.5+.5; }
void main(){ vec2 v=gl_FragCoord.xy*uPx; vec3 k=vec3(${SUN})-uAt; vec2 heart=(k.xy/(-k.z)-${UP})/uTan*.5+.5;  // what the lanes let out in this direction is counted near the heart alone: so a beam stays smooth, however far it goes
 vec2 a=(v-heart)*uTan/uTan.y; float len=length(a),far=min(len,.46); vec2 way=(v-heart)*(far/max(len,1e-4)); float sum=0.;
 for(int i=0;i<36;i++){ float k=(float(i)+.5)/36.; float I=mix(texture(uA0,flat_(heart+way*k)).g,texture(uB0,flat_(heart+way*k)).g,uMix); sum+=smoothstep(.10,.42,I)*(.5+k); } sum*=far/36./.46;
 float turn=atan(a.y,a.x),beam=.5+.5*sin(turn*7.+1.3+.9*sin(turn*3.+uT*.05)+uT*.03); beam=mix(beam,.5+.5*sin(turn*23.+2.*sin(turn*5.-uT*.04)),.45); beam=mix(1.,smoothstep(.20,.95,beam)*1.7,smoothstep(.12,.45,length(a))); o=vec4(sqrt(clamp(sum*2.6*beam*exp(-len*1.55)*min(1.,uOpen*1.4)*2.1,0.,1.)),0.,0.,1.); }`

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / height, .1, 50), made = [], keep = x => (made.push(x), x), phone = quality?.name === "phone", V = (...a) => new THREE.Vector3(...a)
  // ---- the body, worked out little by little
  const shape = SHAPES[Math.abs(Math.floor(seed ?? 0)) % SHAPES.length], volume = keep(new THREE.WebGL3DRenderTarget(64, 64, 64, {depthBuffer: false})), noise = volume.texture
  noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping
  const flat = (fragmentShader, uniforms) => keep(new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader, uniforms, depthTest: false, depthWrite: false}))
  const grain = flat(NOISE, {uZ: {value: 0}, uSeed: {value: shape}}), work = flat(bake(phone ? 150 : 190), {uNoise: {value: noise}, uOpen: {value: 0}, uCoarse: {value: 1}, uWas0: {value: null}, uWas1: {value: null}, uKey: {value: V(.66, .50, -.56).normalize()}, uPx: {value: new THREE.Vector2()}, uTan: {value: new THREE.Vector2()}})
  const quad = keep(new THREE.PlaneGeometry(2, 2)), sheet = new THREE.Mesh(quad, work), none = new THREE.Camera(); sheet.frustumCulled = false
  for (const m of [grain, work]) { const o = new THREE.Mesh(quad, m); o.visible = false; scene.add(o) } // only so that the stage builds these shaders in good time
  let lit = false, states = [], todo = [], aspect = 0, grown = false, steps = 99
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
  const u = {uA0: {value: null}, uA1: {value: null}, uB0: {value: null}, uB1: {value: null}, uRays: {value: null}, uMix: {value: 0}, uOpen: {value: 0}, uFire: {value: 0}, uEmber: {value: 0}, uBreath: {value: 0}, uT: {value: 0}, uTan: {value: new THREE.Vector2(TAN * width / height, TAN)}, uSize: {value: new THREE.Vector2(width, height)}, uAt: {value: V(0, -.05, .30)}, uBakedAspect: {value: 1}}
  const rays = keep(new THREE.WebGLRenderTarget(Math.max(8, Math.round(width / 4)), Math.max(8, Math.round(height / 4)), {depthBuffer: false})), shine = flat(RAYS, {uA0: {value: null}, uB0: {value: null}, uMix: u.uMix, uOpen: u.uOpen, uBakedAspect: u.uBakedAspect, uT: u.uT, uTan: u.uTan, uAt: u.uAt, uPx: {value: new THREE.Vector2(1 / rays.width, 1 / rays.height)}}); u.uRays.value = rays.texture; { const o = new THREE.Mesh(quad, shine); o.visible = false; scene.add(o) }
  const back = new THREE.Mesh(quad, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: "varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,.9999,1.);}", fragmentShader: SHOW, depthTest: false, depthWrite: false}))); back.frustumCulled = false; back.renderOrder = 1; scene.add(back)
  const many = 88, a = new Float32Array(many * 4), twin = new Float32Array(many * 3); for (let i = 0; i < many * 2; i++) a[i] = a[i + many * 2] = random(); for (let i = many / 2; i < many; i++) twin[i * 3] = 1 // each once in the air and once in the water
  const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(twin, 3)); g.setAttribute("a", new THREE.BufferAttribute(a, 4))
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
      if (fire.open > 0 || !lit) { lit = true; sheet.material = shine; shine.uniforms.uA0.value = A.small.texture[0]; shine.uniforms.uB0.value = B.small.texture[0]; renderer.setRenderTarget(rays); renderer.render(sheet, none) }
    },
    resize(w, h) { const now = w / Math.max(1, h); eye.aspect = now; eye.updateProjectionMatrix(); u.uTan.value.set(TAN * now, TAN); u.uSize.value.set(w, h); if (Math.abs(now / aspect - 1) > .06) plan(w, h) }, // the stage also draws it small: that is the same picture
    dispose() { for (const s of states) { s.small.dispose(); s.fine.dispose() } for (const x of made) x.dispose() },
  }
}
