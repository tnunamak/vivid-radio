// Many small bodies, one moving shape. A flock in a fixed, dusk-lit world.
// The home manifold folds slowly; individual positions and velocities
// follow it through damped GPU integration, rather than teleporting.
export const about = {name: "murmur", says: "a black ribbon gathers, opens into a wing of gold and passes overhead"}

const QUAD = `
varying vec2 v;
void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}
`
const HOME = `
uniform float now,seed,unfold,gather,after,low,turning,flyby;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed*19.7)*43758.5453123);}
vec3 home(vec2 id){
  // Uncorrelated, stable material coordinates: no rows of bodies in 3-D.
  float r0=hash(id+vec2(.31,.17)),r1=hash(id+vec2(7.41,2.89)),r2=hash(id+vec2(4.7,1.3));
  float u=2.*r0-1.;
  float theta=6.2831853*r1+u*.9+seed;
  float r3=hash(id+vec2(2.18,9.33));
  float radius=sqrt(r2);
  float taper=.12+.88*sqrt(max(0.,1.-u*u));
  float phase=now*.17+seed;
  float wave=sin(6.2831853*((u*.5+.5)-now)*.95);
  float crossY=cos(theta)*radius*taper;
  float crossZ=sin(theta)*radius*taper;
  // A narrow sparse seam curls through each lobe, with denser shoulders around it.
  float slitU=(u-.30)*6.;float seam=exp(-slitU*slitU)*.34+exp(-((u+.49)*7.)*((u+.49)*7.))*.18;
  crossY+=(crossY<0.?-1.:1.)*seam*(1.-abs(crossY));
  float straggle=smoothstep(.91,.995,r3);
  // In the distance the edge thins into loose filaments, with two soft folds.
  float fold=sin(5.3*u+phase);
  vec3 scarf=vec3(23.*u+crossZ*1.6,32.+5.2*fold+crossY*(3.3+1.7*sin(4.*u)),
                   -163.+15.*u+crossZ*8.1+3.5*cos(5.*u+phase));
  scarf+=straggle*vec3(u*3.,5.8*cos(theta),7.0*sin(theta));
  vec3 drop=vec3(9.5*u+crossZ*1.2,26.+4.2*(1.-u*u)+crossY*5.7,
                  -139.+crossZ*10.+u*6.);
  // One asymmetrical flying wing, first shown whole well back in the dusk.
  // Both lobes curve upward from the keel; one sweeps forward and curls.
  float arch=1.-u*u;
  float asym=.5+.5*u;
  float fringe=(.7+.3*sin(11.*u+phase))*taper;
  float lobe=.5+.5*sin(5.1*u+phase+crossZ*1.1);
  float shoulderWidth=3.7+3.4*fringe+1.8*lobe;
  vec3 wing=vec3(15.7*u+1.7*sin(u*2.8+phase)*arch+crossZ*.85,
                 16.+8.5*(1.-arch)+4.*u+2.0*sin(u*4.+phase)*arch+crossY*shoulderWidth+crossZ*1.6*sin(3.*u+phase),
                 -105.+7.*u+7.*(1.-arch)+crossZ*(5.0+5.0*asym)-4.*sin(u*4.2+phase)*arch+2.8*lobe*taper);
  wing+=straggle*vec3(u*2.1,6.2*cos(theta),8.9*sin(theta));
  // The silhouette has already opened and held before the flyby draws it near.
  wing+=vec3(6.0*flyby,19.*flyby,64.*flyby);
  wing.x*=1.+.14*flyby;
  vec3 center=mix(mix(scarf,drop,gather),wing,unfold);
  center.y+=wave*(.24+turning*1.15)*(.45+.55*taper);
  float shoulder=sin(theta+u*5.+phase)*radius*taper;
  center.z+=shoulder*(.8+1.6*unfold);
  center.x+=sin(theta-u*3.-phase)*radius*taper*(.6+1.4*gather+unfold*.6);
  center.y+=low*.45*sin(u*5.+phase);
  return center;
}
`
const INIT = HOME + `
varying vec2 v;
void main(){gl_FragColor=vec4(home(v),1.);}
`
const ZERO = `void main(){gl_FragColor=vec4(0.);}`
const VELOCITY = HOME + `
varying vec2 v;
uniform sampler2D posTex,velTex;
uniform float dt;
void main(){
  vec3 p=texture2D(posTex,v).xyz;
  vec3 speed=texture2D(velTex,v).xyz;
  vec3 ideal=home(v);
  vec3 delta=ideal-p;
  // A critically damped pursuit field keeps the neighbours coherent,
  // while preserving inertia and permitting deformation lag.
  vec3 acceleration=delta*4.8-speed*3.9;
  float power=length(acceleration);
  acceleration*=min(1.,105./max(power,.001));
  speed+=acceleration*dt;
  speed*=min(1.,56./max(length(speed),.001));
  gl_FragColor=vec4(speed,1.);
}`
const POSITION = `
varying vec2 v;
uniform sampler2D posTex,velTex;
uniform float dt;
void main(){
  vec3 p=texture2D(posTex,v).xyz;
  vec3 speed=texture2D(velTex,v).xyz;
  gl_FragColor=vec4(p+speed*dt,1.);
}`
const SKY = `
varying vec2 v;
uniform float aspect,now;
float texel(vec2 p){vec3 k=fract(p.xyx*.1031);k+=vec3(dot(k,k.yzx+33.33));return fract((k.x+k.y)*k.z);}
float skyNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(texel(i),texel(i+vec2(1.,0.)),f.x),mix(texel(i+vec2(0.,1.)),texel(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  float horizon=.34;
  float above=v.y-horizon;
  vec3 top=vec3(.024,.026,.060);
  vec3 wine=vec3(.089,.052,.073);
  vec3 amber=vec3(.31,.145,.068);
  float field=exp(-max(above,0.)*3.2);
  float bands=exp(-abs(above)*17.);
  vec3 sky=mix(top,wine,field);
  float x=(v.x-.5)*aspect;
  float warmX=(x+.18)*2.4;float warm=exp(-warmX*warmX);
  sky=mix(sky,amber,bands*(.14+.41*warm));
  float lightX=(x+.12)*1.8;
  float light=exp(-lightX*lightX-abs(above)*23.);
  sky+=vec3(.17,.073,.028)*light;
  // Fine, slowly moving cloud-like bands, broad and low contrast.
  float veil=skyNoise(vec2(x*8.+now*.012,v.y*21.+.8*sin(x*4.)));
  sky*=.94+.12*veil*exp(-abs(above-.17)*6.);
  float below=max(-above,0.);
  float reflected=exp(-below*11.);
  float ripple=.48+.52*sin(88.*sqrt(below+.002)+4.*sin(x*19.+below*51.+now*.14)+2.*sin(x*33.-below*30.));
  float broken=skyNoise(vec2(x*31.+now*.035,sqrt(below+.002)*58.+1.7*sin(x*9.)));
  float gleam=reflected*warm*(.18+.29*ripple*broken);
  vec3 reflection=mix(vec3(.009,.012,.021),vec3(.21,.10,.05),gleam);
  reflection+=vec3(.009,.014,.023)*broken*(1.-reflected*.55);
  reflection+=vec3(.12,.055,.021)*light*reflected*.35;
  vec3 col=mix(reflection,sky,smoothstep(-.005,.005,above));
  gl_FragColor=vec4(col,1.);
}`
const BIRD_VERT = `
attribute vec2 agent;
uniform sampler2D posTex,velTex;
uniform float now,seed,unfold,after,turning;
uniform vec2 viewSize;
varying vec3 color;
varying vec2 shape;
void main(){
  vec3 p=texture2D(posTex,agent).xyz;
  vec3 u=texture2D(velTex,agent).xyz;
  vec4 q=modelViewMatrix*vec4(p,1.);
  vec3 speed=(modelViewMatrix*vec4(u,0.)).xyz;
  float k=fract(sin(dot(agent,vec2(87.3,193.1))+seed*31.3)*43758.5);
  // A tangent along the flock keeps motion-readable headings when
  // velocity is largely depth-wise. The transition is continuous.
  float angle=.45*sin(agent.x*15.+now*.40+seed)+1.4*(k-.5);
  vec2 tangent=vec2(cos(angle),sin(angle));
  vec2 direction=.85*speed.xy+(1.2+.6*k)*tangent+vec2(.001,0.);
  vec2 heading=direction/max(length(direction),.001);
  vec2 side=vec2(-heading.y,heading.x);
  float phase=k*6.2831853+agent.y*17.;
  float wingbeat=sin(now*(2.8+1.7*k)+phase);
  float bank=sin(6.2831853*(agent.x-now)*.95);
  float spread=.65+.32*wingbeat+.08*turning*bank;
  spread*=position.y>0.?1.+.12*bank:1.-.12*bank;
  float depth=max(1.,-q.z);
  float pixelWorld=2.*depth/(max(viewSize.y,1.)*projectionMatrix[1][1]);
  float size=max(.10+.095*k,pixelWorld*(.24+.10*unfold))*(.84+.44*k);
  // A tapered body with two folded wings: four triangles, all instanced.
  vec2 off=heading*(position.x-.30*abs(position.y)*(.5+.5*wingbeat))*size*1.25+side*position.y*size*spread;
  q.xy+=off;
  q.z+=abs(position.y)*size*.40*wingbeat;
  gl_Position=projectionMatrix*q;
  float under=clamp(.5+.5*bank,0.,1.);
  float gild=unfold*after*pow(under,3.)*(.12+.88*max(0.,wingbeat));
  float nearGlow=1.-smoothstep(23.,84.,depth);
  vec3 ink=vec3(.012,.009,.018);
  vec3 gold=vec3(.94,.43,.115);
  color=mix(ink,gold,gild*nearGlow*.46);
  color=mix(color,vec3(.048,.039,.061),(1.-exp(-depth*.0028))*.66);
  shape=position.xy;
}`
const BIRD_FRAG = `
varying vec3 color;
varying vec2 shape;
void main(){
  float fold=1.-.34*abs(shape.y);
  gl_FragColor=vec4(color*fold,1.);
}`

export function create({THREE, renderer, quality, seed, width, height}) {
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(48,width/height,.1,500)
  const passScene=new THREE.Scene(),passEye=new THREE.Camera()
  const quad=new THREE.PlaneGeometry(2,2)
  // 224 squared = 50,176 bodies at full detail. Lower-power devices
  // retain the same coherent shape with less sampling density.
  const detail=Math.max(.55,Math.min(1,quality?.detail??1))
  const side=Math.max(144,8*Math.round(28*detail)),count=side*side
  const scalarSeed=((seed%997+997)%997)/997*6.2831853
  const targets=[],materials=[]
  const rt=()=>{
    const target=new THREE.WebGLRenderTarget(side,side,{
      type:THREE.FloatType,format:THREE.RGBAFormat,
      minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
      depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
      wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping
    })
    targets.push(target)
    return target
  }
  let posRead=rt(),posWrite=rt(),velRead=rt(),velWrite=rt()
  const u={
    posTex:{value:posRead.texture},velTex:{value:velRead.texture},
    dt:{value:1/60},now:{value:0},seed:{value:scalarSeed},
    unfold:{value:0},gather:{value:0},after:{value:0},low:{value:0},
    turning:{value:0},flyby:{value:0},viewSize:{value:new THREE.Vector2(width,height)},
    aspect:{value:width/height}
  }
  const mat=(vertexShader,fragmentShader,uniforms,more={})=>{
    const m=new THREE.ShaderMaterial({
      vertexShader,fragmentShader,uniforms,
      depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,...more
    })
    materials.push(m)
    return m
  }
  const initial=mat(QUAD,INIT,u),zero=mat(QUAD,ZERO,u)
  const integrateVelocity=mat(QUAD,VELOCITY,u),integratePosition=mat(QUAD,POSITION,u)
  const pass=new THREE.Mesh(quad,zero)
  pass.frustumCulled=false
  passScene.add(pass)
  const drawPass=(m,target)=>{
    pass.material=m
    renderer.setRenderTarget(target)
    renderer.render(passScene,passEye)
  }

  const sky=new THREE.Mesh(quad,mat(QUAD,SKY,u))
  sky.frustumCulled=false
  sky.renderOrder=-100
  scene.add(sky)

  const geo=new THREE.InstancedBufferGeometry()
  // Four triangles, pointed front and back, two folded lateral wings.
  geo.setAttribute("position",new THREE.Float32BufferAttribute([
    .85,0,0, .05,1,0, -.95,.10,0, -.95,-.10,0, .05,-1,0, -.10,0,0
  ],3))
  geo.setIndex([0,1,5,1,2,5,0,5,4,4,5,3])
  const coords=new Float32Array(count*2)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const k=(y*side+x)*2
    coords[k]=(x+.5)/side
    coords[k+1]=(y+.5)/side
  }
  geo.setAttribute("agent",new THREE.InstancedBufferAttribute(coords,2))
  geo.instanceCount=count
  const birds=new THREE.Mesh(geo,mat(BIRD_VERT,BIRD_FRAG,u,{
    depthTest:true,depthWrite:true,side:THREE.DoubleSide
  }))
  birds.frustumCulled=false
  scene.add(birds)

  const initialize=()=>{
    const old=renderer.getRenderTarget()
    try{
      drawPass(initial,posRead)
      drawPass(initial,posWrite)
      drawPass(zero,velRead)
      drawPass(zero,velWrite)
      u.posTex.value=posRead.texture
      u.velTex.value=velRead.texture
    }finally{renderer.setRenderTarget(old)}
  }
  initialize()
  renderer.domElement?.addEventListener("webglcontextrestored",initialize)
  const val=x=>Number.isFinite(x)?Math.min(1,Math.max(0,x)):0
  const ease=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-dt*rate))
  let simTime=0,viewAdvance=0,kick=0,wingHold=0
  const updateEye=()=>{
    eye.position.set(.40*Math.sin(simTime*.09+scalarSeed),2.6,-viewAdvance)
    eye.lookAt(eye.position.x*.4,13.,-75.-viewAdvance)
    eye.updateMatrixWorld()
  }
  updateEye()
  function step({dt,music:m}){
    dt=Number.isFinite(dt)?Math.min(.05,Math.max(0,dt)):0
    simTime+=dt
    u.now.value=simTime
    u.dt.value=dt
    u.low.value=ease(u.low.value,val(m.low),dt,1.7)
    u.after.value=ease(u.after.value,val(m.after),dt,.85)
    u.gather.value=ease(u.gather.value,val(m.gather),dt,1.4)
    const opening=Math.max(val(m.release),val(m.after)*.94)
    u.unfold.value=ease(u.unfold.value,opening,dt,opening>u.unfold.value ? .72 : .29)
    if(u.unfold.value>.82 && u.after.value>.58)wingHold+=dt
    else if(u.after.value<.35)wingHold=0
    u.flyby.value=ease(u.flyby.value,wingHold>2.5?1:0,dt,wingHold>2.5 ? .50 : .36)
    if(m.beat&&val(m.hitKick)>.3)kick=Math.max(kick,val(m.hitKick))
    kick*=Math.exp(-dt*2.4)
    u.turning.value=ease(u.turning.value,kick,dt,5.5)
    viewAdvance=ease(viewAdvance,(val(m.build)*1.6+u.flyby.value*4.),dt,.35)
    updateEye()
    const old=renderer.getRenderTarget()
    try{
      // Each pass reads only the prior buffer, never the active target.
      u.posTex.value=posRead.texture
      u.velTex.value=velRead.texture
      drawPass(integrateVelocity,velWrite)
      const oldV=velRead;velRead=velWrite;velWrite=oldV
      u.velTex.value=velRead.texture
      drawPass(integratePosition,posWrite)
      const oldP=posRead;posRead=posWrite;posWrite=oldP
      u.posTex.value=posRead.texture
    }finally{renderer.setRenderTarget(old)}
  }
  return {
    scene,eye,step,
    resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix();u.aspect.value=w/h;u.viewSize.value.set(w,h)},
    dispose(){
      renderer.domElement?.removeEventListener("webglcontextrestored",initialize)
      for(const target of targets)target.dispose()
      for(const m of materials)m.dispose()
      geo.dispose();quad.dispose()
    }
  }
}
