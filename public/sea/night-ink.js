// Black ink, gold and milk: a persistent two-dimensional fluid, lit from the side.
export const about = {name: "ink", says: "a little thread of gold becomes a mountain of folded ink"}

const VERT = `
varying vec2 v;
void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}
`
const FIELD = `
varying vec2 v;
uniform vec2 cell;
uniform sampler2D src,vel,dye,curl,div;
uniform float dt,now,seed,low,after,unfold,hit,quiet,gather;
vec2 coord(vec2 p,vec2 c){return clamp(p,c*.5,vec2(1.)-c*.5);}
vec2 flow(vec2 p){return texture2D(vel,clamp(p,vec2(.001),vec2(.999))).xy;}
vec2 metric(vec2 p){return p*vec2(.5,1.);}
float bell(vec2 p,float r){return exp(-dot(p,p)/(r*r));}
float walls(vec2 p){vec2 e=min(p,vec2(1.)-p);return smoothstep(0.,.055,e.x)*smoothstep(0.,.055,e.y);}
vec2 highSource(){return vec2(.47+.023*sin(now*.27+seed),.78);}
vec2 lowSource(){return vec2(.48+.045*sin(now*.21+seed*1.7),.18);}
`
const ZERO = `void main(){gl_FragColor=vec4(0.);}`
const INITIAL = `
varying vec2 v;
uniform float seed;
void main(){
  float y=v.y;
  float line=.47+.014*sin(y*25.+seed)+.008*sin(y*43.);
  float dx=(v.x-line)/.009;
  float d=exp(-dx*dx)*smoothstep(.47,.57,y)*(1.-smoothstep(.76,.82,y));
  gl_FragColor=vec4(d*.48,d*.15,0.,1.);
}`
const ADVECT_V = FIELD + `
void main(){
  vec2 u=flow(v);
  vec2 back=coord(v-u*dt*cell,cell);
  vec2 next=texture2D(src,back).xy*exp(-dt*1.05);
  gl_FragColor=vec4(next*walls(v),0.,1.);
}`
const CURL = FIELD + `
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  float w=.5*(flow(v+x).y-flow(v-x).y-flow(v+y).x+flow(v-y).x);
  gl_FragColor=vec4(w,0.,0.,1.);
}`
const FORCE = FIELD + `
float omega(vec2 p){return texture2D(curl,clamp(p,vec2(0.),vec2(1.))).x;}
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  float w=omega(v);
  vec2 grad=vec2(abs(omega(v+x))-abs(omega(v-x)),abs(omega(v+y))-abs(omega(v-y)));
  vec2 n=grad*inversesqrt(dot(grad,grad)+.0001);
  vec2 force=vec2(n.y,-n.x)*w*.90;
  vec2 a=metric(v-highSource()),b=metric(v-lowSource());
  float thread=bell(a,.027);
  float plume=bell(b,.045+.047*unfold);
  force.y-=thread*(23.+9.*quiet)*(1.-.78*unfold);
  force.y+=plume*(22.*low+145.*unfold+18.*after);
  float thickness=texture2D(dye,v).r;
  force.y+=min(thickness,2.)*(1.5+13.*low+18.*after);
  force.x+=plume*sin(now*.35+seed)*(9.+13.*unfold);
  // A kick rolls a pair of local vortices. It does not change luminosity.
  vec2 mid=metric(v-(lowSource()+vec2(0.,.16)));
  vec2 left=mid+vec2(.036,0.),right=mid-vec2(.036,0.);
  force+=hit*850.*(vec2(-left.y,left.x)*bell(left,.040)-vec2(-right.y,right.x)*bell(right,.040));
  float shoulder=bell(mid-vec2(0.,.06),.14);
  force.x+=shoulder*sin(v.y*14.+now*.36+seed)*(3.+10.*after);
  vec2 u=flow(v)+dt*force;
  u*=min(1.,78./max(length(u),.001));
  gl_FragColor=vec4(u*walls(v),0.,1.);
}`
const DIVERGENCE = FIELD + `
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  float d=.5*(flow(v+x).x-flow(v-x).x+flow(v+y).y-flow(v-y).y);
  gl_FragColor=vec4(d,0.,0.,1.);
}`
const PRESSURE = FIELD + `
float p(vec2 at){return texture2D(src,coord(at,cell)).x;}
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  float d=texture2D(div,v).x;
  float q=(p(v+x)+p(v-x)+p(v+y)+p(v-y)-d)*.25;
  gl_FragColor=vec4(clamp(q,-80.,80.),0.,0.,1.);
}`
const PROJECT = FIELD + `
float p(vec2 at){return texture2D(src,coord(at,cell)).x;}
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  vec2 grad=.5*vec2(p(v+x)-p(v-x),p(v+y)-p(v-y));
  vec2 u=(flow(v)-grad)*walls(v);
  u*=min(1.,78./max(length(u),.001));
  gl_FragColor=vec4(u,0.,1.);
}`
const ADVECT_DYE = FIELD + `
uniform vec2 velocityCell;
void main(){
  vec2 back=coord(v-flow(v)*dt*velocityCell,cell);
  vec2 q=texture2D(src,back).rg;
  q*=exp(-dt*mix(.14,.48,quiet)*(1.-.35*after));
  vec2 a=metric(v-highSource()),b=metric(v-lowSource());
  float thin=bell(a*vec2(1.65,.7),.008);
  float wide=.010+.024*low+.034*unfold;
  float plume=bell(b*vec2(1.,1.3),wide);
  float topRate=(.52+.22*quiet)*(1.-.85*unfold);
  float bottomRate=.035+.21*low*low+3.1*unfold+.51*after;
  q+=dt*(vec2(1.,.25)*thin*topRate+vec2(1.,.65+.23*unfold)*plume*bottomRate);
  vec2 e=min(v,vec2(1.)-v);
  float edge=smoothstep(0.,.055,e.x)*smoothstep(0.,.055,e.y);
  q*=mix(.85,1.,edge);
  gl_FragColor=vec4(clamp(q,vec2(0.),vec2(3.)),0.,1.);
}`
const IMAGE = `
varying vec2 v;
uniform sampler2D matter;
uniform vec2 texel;
uniform float aspect,approach,now,seed;
vec2 sampleMatter(vec2 p){
  return texture2D(matter,clamp(p,texel*.5,vec2(1.)-texel*.5)).rg;
}
float heightAt(vec2 p){return 1.-exp(-sampleMatter(p).r*.80);}
void main(){
  // Preserve the portrait vessel's proportions on wider screens.
  float lens=mix(1.12,.91,approach);
  vec2 p=(v-vec2(.5))*vec2(aspect*2.,1.)*lens+vec2(.5);
  p.x+=.012*sin(now*.075+seed);
  p.y+=.018*(1.-approach);
  vec2 e=min(p,vec2(1.)-p);
  float rim=smoothstep(0.,.075,min(e.x,e.y));
  vec2 raw=sampleMatter(p);
  float mass=max(raw.r,0.);
  float h=1.-exp(-mass*.80);
  vec2 x=vec2(texel.x*2.,0.),y=vec2(0.,texel.y*2.);
  float gx=heightAt(p+x)-heightAt(p-x);
  float gy=heightAt(p+y)-heightAt(p-y);
  vec3 N=normalize(vec3(-gx*5.4,-gy*5.4,.34));
  vec3 L=normalize(vec3(-.85,.55,.44));
  float diffuse=max(dot(N,L),0.);
  float sheen=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),19.);
  // Short soft shadow from the fixed side light.
  vec2 ray=normalize(vec2(-1.,.32));
  float blocked=0.;
  blocked+=max(0.,heightAt(p+ray*.012)-h-.018)*2.9;
  blocked+=max(0.,heightAt(p+ray*.026)-h-.032)*1.8;
  blocked+=max(0.,heightAt(p+ray*.050)-h-.060);
  float shadow=exp(-blocked*1.55);
  float milk=clamp(raw.g/max(mass,.001),0.,1.);
  vec3 gold=vec3(.92,.39,.105),ivory=vec3(.69,.59,.41);
  vec3 pigment=mix(gold,ivory,smoothstep(.22,.86,milk));
  float body=smoothstep(.009,.36,mass);
  float ledge=clamp(length(vec2(gx,gy))*6.5,0.,1.);
  float transmission=exp(-mass*1.2);
  vec3 col=pigment*body*(.025+.52*diffuse*shadow);
  col+=pigment*ledge*body*transmission*.23;
  col+=mix(pigment,vec3(1.,.88,.62),.60)*sheen*shadow*body*.44;
  col+=pigment*ledge*ledge*diffuse*shadow*body*.66;
  vec2 screen=(v-vec2(.5))*vec2(1.1,.78);
  float dim=exp(-dot(screen,screen)*2.);
  vec3 black=vec3(.0024,.0021,.0019)*(.75+.25*dim);
  gl_FragColor=vec4(black+col*rim,1.);
}`

export function create({THREE, renderer, quality, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .05, 400)
  const passScene = new THREE.Scene(), passEye = new THREE.Camera()
  const quad = new THREE.PlaneGeometry(2, 2)
  const precision = Math.max(.45, Math.min(1, quality?.detail ?? 1))
  const vw = Math.max(48, 2 * Math.round(64 * precision)), vh = vw * 2
  const dw = Math.max(192, 4 * Math.round(128 * precision)), dh = dw * 2
  const vv = new THREE.Vector2(1 / vw, 1 / vh), dd = new THREE.Vector2(1 / dw, 1 / dh)
  const scalarSeed = ((seed % 997 + 997) % 997) / 997 * 6.2831853
  const targets = [], materials = []
  const target = (w, h) => {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false
    })
    targets.push(rt)
    return rt
  }
  const makeMaterial = (fragmentShader, uniforms = {}) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader, uniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false
    })
    materials.push(mat)
    return mat
  }
  let vRead = target(vw, vh), vWrite = target(vw, vh)
  let dRead = target(dw, dh), dWrite = target(dw, dh)
  let pRead = target(vw, vh), pWrite = target(vw, vh)
  const curls = target(vw, vh), divergence = target(vw, vh)
  const U = {
    src: {value: null}, vel: {value: null}, dye: {value: null},
    curl: {value: curls.texture}, div: {value: divergence.texture},
    cell: {value: vv}, velocityCell: {value: vv},
    dt: {value: 1 / 30}, now: {value: 0}, seed: {value: scalarSeed},
    low: {value: 0}, after: {value: 0}, unfold: {value: 0},
    hit: {value: 0}, quiet: {value: 1}, gather: {value: 0}
  }
  const zero = makeMaterial(ZERO)
  const initial = makeMaterial(INITIAL, {seed: U.seed})
  const advection = makeMaterial(ADVECT_V, U), curlPass = makeMaterial(CURL, U)
  const forces = makeMaterial(FORCE, U), divergencePass = makeMaterial(DIVERGENCE, U)
  const pressure = makeMaterial(PRESSURE, U), projection = makeMaterial(PROJECT, U)
  const transport = makeMaterial(ADVECT_DYE, U)
  const pass = new THREE.Mesh(quad, zero)
  pass.frustumCulled = false
  passScene.add(pass)
  const drawPass = (mat, to) => {
    pass.material = mat
    renderer.setRenderTarget(to)
    renderer.render(passScene, passEye)
  }
  const imageU = {
    matter: {value: dRead.texture}, texel: {value: dd},
    aspect: {value: width / height}, approach: {value: 0},
    now: U.now, seed: U.seed
  }
  const image = new THREE.Mesh(quad, makeMaterial(IMAGE, imageU))
  image.frustumCulled = false
  scene.add(image)
  const initialize = () => {
    const old = renderer.getRenderTarget()
    try {
      for (const rt of targets) drawPass(zero, rt)
      drawPass(initial, dRead)
      imageU.matter.value = dRead.texture
    } finally { renderer.setRenderTarget(old) }
  }
  initialize()
  renderer.domElement?.addEventListener("webglcontextrestored", initialize)
  const val = x => Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
  const ease = (from, to, dt_, rate) => from + (to - from) * (1 - Math.exp(-dt_ * rate))
  let accumulated = 0, simTime = 0, kick = 0, approach = 0, lastAttack = 0
  const SIM_DT = 1 / 30, ITERATIONS = 16
  const simulate = () => {
    const old = renderer.getRenderTarget()
    let tmp
    try {
      U.dt.value = SIM_DT
      U.cell.value = vv
      U.vel.value = U.src.value = vRead.texture
      drawPass(advection, vWrite)
      tmp = vRead; vRead = vWrite; vWrite = tmp
      U.vel.value = vRead.texture
      drawPass(curlPass, curls)
      U.dye.value = dRead.texture
      drawPass(forces, vWrite)
      tmp = vRead; vRead = vWrite; vWrite = tmp
      U.vel.value = vRead.texture
      drawPass(divergencePass, divergence)
      // Warm-start Jacobi pressure from the previous projected frame.
      for (let i = 0; i < ITERATIONS; i++) {
        U.src.value = pRead.texture
        drawPass(pressure, pWrite)
        tmp = pRead; pRead = pWrite; pWrite = tmp
      }
      U.src.value = pRead.texture
      drawPass(projection, vWrite)
      tmp = vRead; vRead = vWrite; vWrite = tmp
      U.vel.value = vRead.texture
      U.cell.value = dd
      U.src.value = dRead.texture
      drawPass(transport, dWrite)
      tmp = dRead; dRead = dWrite; dWrite = tmp
      imageU.matter.value = dRead.texture
    } finally { renderer.setRenderTarget(old) }
  }
  function step({dt, music: m}) {
    dt = Number.isFinite(dt) ? Math.min(.05, Math.max(0, dt)) : 0
    simTime += dt
    U.now.value = simTime
    U.low.value = ease(U.low.value, val(m.low), dt, 1.7)
    U.after.value = ease(U.after.value, val(m.after), dt, .8)
    U.quiet.value = ease(U.quiet.value, val(m.hush), dt, .9)
    U.gather.value = ease(U.gather.value, val(m.gather), dt, 1.2)
    const opening = Math.max(val(m.release), val(m.after) * .77)
    U.unfold.value = ease(U.unfold.value, opening, dt, opening > U.unfold.value ? 2.1 : .56)
    const attack = val(m.hitKick)
    if (m.beat && attack > .3 && lastAttack < .4) kick = Math.max(kick, attack)
    lastAttack = attack
    U.hit.value = kick
    kick *= Math.exp(-dt * 4.5)
    approach = ease(approach, Math.max(val(m.build) * .40, U.after.value), dt, .32)
    imageU.approach.value = approach
    accumulated += dt
    while (accumulated + 1e-8 >= SIM_DT) {
      simulate()
      accumulated = Math.max(0, accumulated - SIM_DT)
    }
  }
  return {
    scene, eye, step,
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); imageU.aspect.value = w / h },
    dispose() {
      renderer.domElement?.removeEventListener("webglcontextrestored", initialize)
      for (const rt of targets) rt.dispose()
      for (const mat of materials) mat.dispose()
      quad.dispose()
    }
  }
}
