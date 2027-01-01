// Black ink, gold and milk: a persistent two-dimensional fluid, lit from the side.
export const about = {name: "ink", says: "a falling milk thread meets gold and night; we drift into the valley of a folded veil"}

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
vec2 highSource(){return vec2(.30+.018*sin(now*.22+seed),.91);}
vec2 lowSource(){return vec2(.70+.035*sin(now*.21+seed*1.7),.15);}
vec2 sideSource(){return vec2(.14+.022*sin(now*.19+seed*.6),.43);}
vec2 backtrace(vec2 p,vec2 d){
  vec2 midpoint=coord(p-flow(p)*dt*d*.5,d);
  return coord(p-flow(midpoint)*dt*d,d);
}
`
const ZERO = `void main(){gl_FragColor=vec4(0.);}`
const INITIAL = `
varying vec2 v;
uniform float seed;
void main(){
  float y=v.y;
  float line=.29+.045*sin(y*9.2+seed*.55)+.022*sin(y*21.+seed);
  float dx=(v.x-line)/(.009+.004*(1.-y));
  float d=exp(-dx*dx)*smoothstep(.055,.20,y)*(1.-smoothstep(.88,.97,y));
  // A very faint blue veil is already waiting, so its later scale is not a pop-in.
  float x2=(v.x-(.13+.07*sin(y*6.+seed)))/.025;
  float blue=exp(-x2*x2)*smoothstep(.12,.35,y)*(1.-smoothstep(.54,.69,y));
  gl_FragColor=vec4(d*.30,0.,blue*.025,1.);
}`
const ADVECT_V = FIELD + `
void main(){
  vec2 back=backtrace(v,cell),x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  vec2 c=texture2D(src,back).xy;
  vec2 blur=(texture2D(src,coord(back+x,cell)).xy+texture2D(src,coord(back-x,cell)).xy+
             texture2D(src,coord(back+y,cell)).xy+texture2D(src,coord(back-y,cell)).xy)*.25;
  vec2 next=mix(c,blur,.075)*exp(-dt*.83);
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
vec2 eddy(vec2 p,float r){return vec2(-p.y,p.x)*bell(p,r);}
void main(){
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  float w=omega(v);
  vec2 grad=vec2(abs(omega(v+x))-abs(omega(v-x)),abs(omega(v+y))-abs(omega(v-y)));
  vec2 n=grad*inversesqrt(dot(grad,grad)+.0001);
  // Less confinement, with broad smooth currents doing the actual folding.
  vec2 force=vec2(n.y,-n.x)*w*.30;
  vec2 a=metric(v-highSource()),b=metric(v-lowSource()),c=metric(v-sideSource());
  float thread=bell(a,.046),gold=bell(b,.051+.029*unfold),blue=bell(c,.07);
  force.y-=thread*(26.+12.*quiet)*(1.-.52*unfold);
  force.y+=gold*(18.*low+104.*unfold+13.*after);
  force.x-=gold*(11.+28.*unfold);
  force.x+=blue*(12.+32.*after);
  force.y+=blue*(3.+20.*after);
  vec3 density=texture2D(dye,v).rgb;
  force.y+=min(density.g,1.)*(6.*low+14.*after);
  force.y-=min(density.r,1.)*(3.5+3.*quiet);

  // Three offset curls in a broad cross-current, not a symmetrical plume.
  vec2 p=metric(v-vec2(.49,.48));
  force+=eddy(p+vec2(.12,-.08),.23)*(64.+110.*unfold);
  force-=eddy(p-vec2(.08,.15),.145)*(44.+110.*after);
  force+=eddy(p+vec2(-.075,.24),.083)*(32.+65.*after);
  force.x+=sin(v.y*6.4+now*.21+seed)*(3.5+8.*after);
  force.y+=sin(v.x*7.1+now*.15+seed)*(2.+5.*after);
  // A pair of divergence-free stream functions folds intermediate-sized
  // ribbons while their larger parent current still determines the scene.
  float ax=v.x*10.5+now*.42+seed,ay=v.y*12.1-now*.23;
  float bx=v.x*21.3-now*.31,by=v.y*17.6+now*.29+seed;
  force+=vec2(sin(ax)*cos(ay),-.87*cos(ax)*sin(ay))*(3.0+12.*unfold);
  force+=vec2(sin(bx)*cos(by),-1.21*cos(bx)*sin(by))*(1.3+5.*unfold);
  // Unequal smaller curls peel fine curtains off the larger folds.
  force+=eddy(p-vec2(.13,-.10),.083)*124.*unfold;
  force-=eddy(p+vec2(.04,.16),.068)*116.*after;
  force+=eddy(p-vec2(-.09,-.03),.10)*98.*after;
  float roll=sin(v.y*28.+now*.27+seed+1.8*sin(v.x*11.));
  force.x+=roll*(.8+5.8*unfold);
  vec2 mid=metric(v-(lowSource()+vec2(-.03,.11)));
  force+=hit*230.*eddy(mid,.045);
  vec2 u=flow(v)+dt*force;
  u*=min(1.,66./max(length(u),.001));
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
  vec2 mid=coord(v-flow(v)*dt*velocityCell*.5,cell);
  vec2 back=coord(v-flow(mid)*dt*velocityCell,cell);
  vec2 x=vec2(cell.x,0.),y=vec2(0.,cell.y);
  vec3 center=texture2D(src,back).rgb;
  vec3 blur=(texture2D(src,coord(back+x,cell)).rgb+texture2D(src,coord(back-x,cell)).rgb+
             texture2D(src,coord(back+y,cell)).rgb+texture2D(src,coord(back-y,cell)).rgb)*.25;
  // Three separately advected pigments share flow, not a premixed colour.
  vec3 q=mix(center,blur,.042);
  q*=exp(-dt*mix(.105,.47,quiet)*(1.-.16*after));
  vec2 a=metric(v-highSource()),b=metric(v-lowSource()),c=metric(v-sideSource());
  float thin=bell(a*vec2(1.6,.65),.008);
  // Alternate fine lobes of a curtain instead of pumping one round spot.
  // Their offsets and timing are deliberately unequal, with smooth overlap.
  float bend=.012*sin(now*.71+seed)+.009*sin(now*1.23);
  float goldA=bell((b-vec2(bend,.004))*vec2(1.5,.65),.0065+.009*unfold);
  float goldB=bell((b-vec2(-.023+bend*.7,.025))*vec2(1.25,.70),.0075+.008*unfold);
  float goldC=bell((b-vec2(.034-bend*.5,-.011))*vec2(1.75,.7),.0055+.007*unfold);
  float goldMembrane=bell((b-vec2(-.014,.037))*vec2(.53,1.9),.012+.008*unfold);
  float gold=goldA*.74+goldB*(.26+.22*sin(now*.8+seed))+goldC*(.36+.19*cos(now*.61))+goldMembrane*.30*unfold;
  float blueA=bell((c-vec2(.009*sin(now*.59),0.))*vec2(.66,1.55),.0075+.008*after);
  float blueB=bell((c-vec2(.028,-.026))*vec2(.75,1.4),.0065+.007*after);
  float blueMembrane=bell((c-vec2(.038,.011))*vec2(1.3,.53),.013+.007*after);
  float blue=blueA+blueB*(.57+.28*sin(now*.48+seed))+blueMembrane*.24*after;
  float topRate=.54+.05*quiet;
  float bottomRate=.012+.13*low*low+.92*unfold+.19*after;
  // Rest releases the reservoir; only the original milk thread remains.
  bottomRate*=1.-.90*quiet;
  float blueRate=(.010+.14*gather+.42*after+.15*unfold)*(1.-.94*quiet);
  q+=dt*vec3(thin*topRate,gold*bottomRate,blue*blueRate);
  vec2 e=min(v,vec2(1.)-v);
  float edge=smoothstep(0.,.048,e.x)*smoothstep(0.,.048,e.y);
  q*=mix(.91,1.,edge);
  gl_FragColor=vec4(clamp(q,vec3(0.),vec3(2.)),1.);
}`
const IMAGE = `
varying vec2 v;
uniform sampler2D matter;
uniform vec2 texel;
uniform float aspect,approach,now,seed;
vec3 sampleMatter(vec2 p){
  return texture2D(matter,clamp(p,texel*.5,vec2(1.)-texel*.5)).rgb;
}
float density(vec3 q){return dot(q,vec3(1.,1.,1.));}
float heightAt(vec2 p){return 1.-exp(-density(sampleMatter(p))*.9);}
float domainFade(vec2 p){
  vec2 e=min(p,vec2(1.)-p);
  return smoothstep(0.,.078,min(e.x,e.y));
}
vec3 dyeColour(vec3 q){
  // Weights remain separate until light passes through the overlap.
  vec3 w=q*q+vec3(.00001);
  return (w.r*vec3(.78,.89,1.)+w.g*vec3(1.,.53,.28)+w.b*vec3(.34,.51,.87))/(w.r+w.g+w.b);
}
void main(){
  vec2 screen=(v-vec2(.5))*vec2(aspect*2.,1.);
  // The foreground grows five times in area; the far veil drifts much less.
  // Independent sample-space motion creates sustained parallax without
  // a second simulation or simply duplicating the previous silhouette.
  float lens=mix(1.13,.91,approach);
  vec2 p=screen*lens+vec2(.49+.03*approach,.48-.01*approach);
  p.x+=.017*sin(now*.075+seed);
  p.y+=.011*sin(now*.053+seed*.4);
  vec2 farP=screen*mix(1.40,.97,approach)+vec2(.36,.54);
  farP.x+=.025*sin(now*.043+seed+1.);
  farP.y+=.023*cos(now*.031+seed);
  vec3 farInk=(sampleMatter(farP)+sampleMatter(farP+vec2(.018,.008))+
               sampleMatter(farP-vec2(.018,.008))+sampleMatter(farP+vec2(-.008,.019)))*.25;
  float farMass=density(farInk);
  float farVeil=(1.-exp(-farMass*1.9))*exp(-farMass*.62);
  vec3 black=vec3(.0021,.0024,.0051);
  vec3 distant=dyeColour(farInk)*farVeil*.58*domainFade(farP);
  distant*=vec3(.64,.78,1.);

  vec3 raw=sampleMatter(p);
  float mass=density(raw);
  float h=1.-exp(-mass*.9);
  vec2 x=vec2(texel.x*2.,0.),y=vec2(0.,texel.y*2.);
  float gx=heightAt(p+x)-heightAt(p-x),gy=heightAt(p+y)-heightAt(p-y);
  vec3 N=normalize(vec3(-gx*11.,-gy*11.,.22));
  vec3 L=normalize(vec3(-.86,.49,.13));
  float sideLight=max(dot(N,L),0.);
  float sheen=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),14.);
  vec2 ray=normalize(vec2(-1.,.34));
  float blocked=0.;
  blocked+=max(0.,heightAt(p+ray*.014)-h-.009)*2.6;
  blocked+=max(0.,heightAt(p+ray*.032)-h-.020)*1.7;
  blocked+=max(0.,heightAt(p+ray*.064)-h-.035)*.9;
  float shadow=exp(-blocked*2.35);
  vec3 pigment=dyeColour(raw);
  float opacity=1.-exp(-mass*1.2);
  float thin=(1.-exp(-mass*8.0))*exp(-mass*3.8);
  float deep=1.-exp(-mass*1.3);
  float edge=clamp(length(vec2(gx,gy))*6.4,0.,1.);
  float backLight=(.16+.93*sideLight)*shadow;
  vec3 warmRose=mix(vec3(.77,.32,.24),vec3(.35,.12,.42),raw.b/max(mass,.001));
  vec3 core=mix(vec3(.026,.008,.019),vec3(.006,.010,.031),raw.b/max(mass,.001));
  vec3 col=core*deep;
  col+=pigment*deep*backLight*.09*exp(-mass*.72);
  float striation=.83+.17*sin(24.*h+3.*sin(p.y*19.+p.x*8.)+.75*sin(52.*p.x+17.*p.y));
  col+=pigment*thin*backLight*1.7*striation;
  col+=warmRose*thin*edge*shadow*.48;
  col+=pigment*thin*sheen*shadow*.22;
  col+=pigment*edge*edge*thin*shadow*.90;
  // Real optical layering: thick foreground ink hides the far light,
  // the fine contour lets that light through.
  float coverage=domainFade(p);
  vec3 background=black+distant;
  vec3 result=background*(1.-coverage*opacity*.91)+col*coverage;
  gl_FragColor=vec4(result,1.);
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
    U.unfold.value = ease(U.unfold.value, opening, dt, opening > U.unfold.value ? .83 : .55)
    const attack = val(m.hitKick)
    if (m.beat && attack > .3 && lastAttack < .4) kick = Math.max(kick, attack)
    lastAttack = attack
    U.hit.value = kick
    kick *= Math.exp(-dt * 4.5)
    approach = ease(approach, Math.max(val(m.build) * .18, U.unfold.value), dt, U.quiet.value>.40 ? .65 : .40)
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
