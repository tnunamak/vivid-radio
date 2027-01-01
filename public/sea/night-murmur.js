// Many small bodies, one moving shape. A flock in a fixed, dusk-lit world.
// The home manifold folds slowly; individual positions and velocities
// follow it through damped GPU integration, rather than teleporting.
export const about = {name: "murmur", says: "a black ribbon gathers, opens into a wing of gold and passes overhead"}

const QUAD = `
varying vec2 v;
void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}
`
const HOME = `
uniform float now,seed,unfold,gather,after,low,turning,flyby,verse,joining,aspect;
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
  float wave=sin(6.2831853*((u*.5+.5)-now*.78));
  float crossY=cos(theta)*radius*taper;
  float crossZ=sin(theta)*radius*taper;
  // A narrow sparse seam curls through each lobe, with denser shoulders around it.
  float slitU=(u-.30)*6.;float seam=exp(-slitU*slitU)*.19+exp(-((u+.49)*7.)*((u+.49)*7.))*.12;
  crossY+=(crossY<0.?-1.:1.)*seam*(1.-abs(crossY));
  float straggle=smoothstep(.91,.995,r3);
  // In the distance the edge thins into loose filaments, with two soft folds.
  float fold=sin(5.3*u+phase);
  // First seen at the horizon, only a tenth of the portrait width. Three sheets find one another.
  vec3 scarf=vec3(4.5*u+crossZ*.5,10.5+1.5*fold+crossY*(.7+.4*sin(4.*u)),
                   -216.+4.5*u+crossZ*2.0+1.4*cos(5.*u+phase));
  scarf+=straggle*vec3(u*.8,1.2*cos(theta),2.*sin(theta));
  float group=floor(hash(id+vec2(12.1,4.4))*3.)-1.;
  float gap=mix(16.,7.1,joining);
  float arc=1.-u*u,lean=.68*sin(phase+group*2.2);
  vec3 ribbons=vec3(group*gap+4.5*u+1.1*group*(u*u-.4)+crossZ*.8,
                    15.4+group*4.2+arc*(2.8+lean)+u*(2.0*group+lean)+crossY*(1.3+.7*arc),
                    -177.+group*12.+arc*7.5+u*3.1+crossZ*3.4);
  ribbons+=straggle*vec3(u*1.5,cos(theta)*1.6,sin(theta)*3.);
  vec3 drop=vec3(5.3*u+crossZ*1.1,19.+4.2*(1.-u*u)+crossY*5.0,
                  -125.+crossZ*7.5+u*4.0);
  // One asymmetrical flying wing, first shown whole well back in the dusk.
  // Both lobes curve upward from the keel; one sweeps forward and curls.
  float arch=1.-u*u;
  float asym=.5+.5*u;
  float fringe=(.7+.3*sin(11.*u+phase))*taper;
  float lobe=.5+.5*sin(5.1*u+phase+crossZ*1.1);
  float rawY=cos(theta)*radius*taper;
  float mantle=rawY>0.?rawY*(2.25+1.0*arch):rawY*(4.55+2.2*arch+1.5*fringe);
  // One unbroken narrow crest over the middle, falling away into unequal loose lower folds.
  vec3 wing=vec3(18.0*u+1.05*sin(u*2.3+phase)*arch+crossZ*.52+.42*arch*sin(phase*.72),
                 28.5+12.5*arch+1.1*u+1.3*sin(u*2.8+phase)*arch+1.35*u*arch*sin(phase*.91)+mantle+crossZ*1.05*sin(3.*u+phase),
                 -108.+3.4*u+5.6*(1.-arch)+crossZ*(5.2+3.9*asym)-2.1*sin(u*3.2+phase)*arch+1.7*lobe*taper);
  float feather=smoothstep(.77,.995,r3)*smoothstep(.10,.86,abs(u));
  float ruffle=smoothstep(.66,.99,radius)*(.45+.55*taper);
  float foldEdge=.62+.38*sin(u*18.+phase+.6*sin(theta*3.));
  wing+=ruffle*vec3(.62*sin(theta+u*8.),.92*sin(u*13.+theta+phase),1.12*cos(theta+u*9.));
  wing+=feather*vec3(u*1.05,-(3.9+4.9*abs(u))*foldEdge+.9*cos(theta),-5.5+3.9*sin(theta));
  float tipBird=smoothstep(.985,.999,r3)*smoothstep(.65,.95,abs(u));
  wing+=tipBird*vec3(u*.46,-1.7-1.1*cos(theta),-1.8*sin(theta));
  wing.x*=clamp(aspect/.462,1.,1.65);
  // Only the outer birds peel away. The vast single wing stays visible through ten seconds of release.
  float peel=smoothstep(.973,.999,r3);
  vec3 nearWing=vec3((u<0.?-1.:1.)*(2.8+1.9*abs(u))+.70*cos(theta),9.0+4.2*radius+1.5*sin(theta+phase),-31.+5.2*cos(theta));
  wing=mix(wing,nearWing,flyby*peel);
  vec3 center=mix(mix(mix(scarf,ribbons,verse),drop,gather),wing,unfold);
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
uniform float aspect,now,unfold;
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
  float wavePhase=98.*sqrt(below+.002)+1.0*sin(x*9.+below*21.+now*.14)+.6*sin(x*25.-below*30.);
  float aa=1.-smoothstep(.9,2.9,fwidth(wavePhase));
  float ripple=mix(.22,pow(.5+.5*sin(wavePhase),5.),aa);
  float broken=skyNoise(vec2(x*17.+now*.035,sqrt(below+.002)*39.+1.0*sin(x*7.)));
  float gleam=reflected*warm*(.13+.49*ripple*smoothstep(.22,.77,broken));
  vec3 reflection=mix(vec3(.009,.012,.021),vec3(.21,.10,.05),gleam);
  reflection+=vec3(.009,.014,.023)*broken*(1.-reflected*.55);
  reflection+=vec3(.12,.055,.021)*light*reflected*.35;
  // A narrow broken copper track beneath the opened wing, not a luminous foreground pool.
  float pathX=x/max(aspect*.27,.02),path=exp(-pathX*pathX-abs(below-.096)*20.);
  float pathGlint=ripple*smoothstep(.26,.76,broken);
  reflection+=vec3(.22,.088,.053)*unfold*path*(.028+.52*pathGlint);
  vec3 col=mix(reflection,sky,smoothstep(-.005,.005,above));
  // A far, low shore and a few warm house lights; never a competing subject.
  float shore=.005+.004*skyNoise(vec2(x*18.,3.4));
  float land=smoothstep(-.003,.0005,above)*(1.-smoothstep(shore,shore+.0025,above));
  col=mix(col,vec3(.010,.011,.016),land*.83);
  float town=x*52.;float id=floor(town);float exists=step(.84,texel(vec2(id,6.1)));
  float dx=fract(town)-.3-.4*texel(vec2(id,9.));float dy=above-.004;
  float dotLight=exp(-dx*dx*520.-dy*dy*560000.)*exists;
  col+=vec3(.75,.35,.12)*dotLight*.42;
  gl_FragColor=vec4(col,1.);
}`
const BIRD_VERT = `
attribute vec2 agent;
uniform sampler2D posTex,velTex;
uniform float now,seed,unfold,after,turning,verse,gather;
uniform vec2 viewSize;
varying vec3 color;
varying vec2 shape;
void main(){
  vec3 p=texture2D(posTex,agent).xyz;
  vec3 u=texture2D(velTex,agent).xyz;
  #ifdef REFLECTED
    p.y=-p.y;p.x+=.6*sin(p.z*.29+now*.55)+.24*sin(p.y*.75+now*.9);u.y=-u.y;
  #endif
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
  float material=fract(sin(dot(agent+vec2(.31,.17),vec2(127.1,311.7))+seed*19.7)*43758.5453123);
  float bank=sin(6.2831853*(material-now*.47)+.18*sin(agent.y*6.283));
  float spread=.65+.32*wingbeat+.08*turning*bank;
  spread*=position.y>0.?1.+.12*bank:1.-.12*bank;
  float depth=max(1.,-q.z);
  float pixelWorld=2.*depth/(max(viewSize.y,1.)*projectionMatrix[1][1]);
  float tailID=fract(sin(dot(agent+vec2(2.18,9.33),vec2(127.1,311.7))+seed*19.7)*43758.5453123);
  float edgeWing=smoothstep(.77,.995,tailID)*smoothstep(.20,.86,abs(2.*material-1.));
  float nearWing=1.-smoothstep(22.,62.,depth);
  float tipBird=smoothstep(.985,.999,tailID)*smoothstep(.65,.95,abs(2.*material-1.));
  float size=max(.10+.095*k,pixelWorld*(.24+.10*unfold))*(.84+.44*k)*mix(.19,1.,max(verse,max(gather,unfold)))*(1.+unfold*(.62*edgeWing+.42*nearWing+.27*tipBird));
  float speedStretch=1.+.34*smoothstep(4.,30.,length(u));
  // A tapered body with two folded wings: four triangles, all instanced.
  vec2 off=heading*(position.x-.30*abs(position.y)*(.5+.5*wingbeat))*size*1.25*speedStretch+side*position.y*size*spread;
  #ifdef REFLECTED
    off.y*=.24;off.x*=2.1;
  #endif
  q.xy+=off;
  q.z+=abs(position.y)*size*.40*wingbeat;
  gl_Position=projectionMatrix*q;
  float under=clamp(.5+.5*bank,0.,1.);
  float materialAngle=6.2831853*fract(sin(dot(agent+vec2(7.41,2.89),vec2(127.1,311.7))+seed*19.7)*43758.5453123)+(2.*material-1.)*.9+seed;
  float underside=smoothstep(-.43,.48,-cos(materialAngle));
  float gild=unfold*(.58+.42*after)*(.25+.75*smoothstep(.05,.95,under))*(.16+.84*underside)*(.95+.05*max(0.,wingbeat))*(1.-.12*edgeWing-.07*nearWing-.30*tipBird);
  float lightReach=1.-.42*smoothstep(90.,230.,depth);
  vec3 ink=mix(vec3(.012,.009,.018),vec3(.032,.016,.028),unfold*.86);
  vec3 gold=mix(vec3(.40,.17,.15),vec3(.60,.29,.23),k);
  color=mix(ink,gold,gild*lightReach*(.57+.05*edgeWing));
  color=mix(color,vec3(.048,.039,.061),(1.-exp(-depth*.0028))*.66);
  #ifdef REFLECTED
    color=mix(vec3(.007,.010,.019),color*.49,gild*.44);
  #endif
  shape=position.xy;
}`
const BIRD_FRAG = `
varying vec3 color;
varying vec2 shape;
void main(){
  float fold=1.-.34*abs(shape.y);
  #ifdef REFLECTED
    gl_FragColor=vec4(color*fold,.35);
  #else
    gl_FragColor=vec4(color*fold,1.);
  #endif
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
    turning:{value:0},flyby:{value:0},verse:{value:0},joining:{value:0},viewSize:{value:new THREE.Vector2(width,height)},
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
    .90,0,0, -.16,1.06,0, -.98,.095,0, -.98,-.095,0, -.16,-1.06,0, -.08,0,0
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
  // One eighth of the actual simulated positions gives a faint broken mirror at <226k total triangles.
  const mirrorGeo=geo.clone(),mirrorCount=Math.floor(count/8),mirrorCoords=new Float32Array(mirrorCount*2)
  for(let i=0;i<mirrorCount;i++){mirrorCoords[i*2]=coords[i*16];mirrorCoords[i*2+1]=coords[i*16+1]}
  mirrorGeo.setAttribute("agent",new THREE.InstancedBufferAttribute(mirrorCoords,2));mirrorGeo.instanceCount=mirrorCount
  const mirror=new THREE.Mesh(mirrorGeo,mat(BIRD_VERT,BIRD_FRAG,u,{defines:{REFLECTED:1},transparent:true,blending:THREE.NormalBlending,depthTest:true,depthWrite:false,side:THREE.DoubleSide}))
  mirror.frustumCulled=false;scene.add(mirror)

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
  let simTime=0,viewAdvance=0,kick=0,releaseAge=-1,lastRelease=false
  const updateEye=()=>{
    eye.position.set(.35*Math.sin(simTime*.09+scalarSeed)+.52*u.unfold.value*Math.sin(simTime*.19),2.6+.25*u.unfold.value*Math.sin(simTime*.21),-viewAdvance)
    eye.lookAt(eye.position.x*.4,13.+1.2*u.unfold.value*Math.sin(simTime*.16),-75.-viewAdvance)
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
    u.verse.value=ease(u.verse.value,val((val(m.level)-.12)/.32),dt,.8)
    u.joining.value=ease(u.joining.value,val(m.build),dt,.65)
    const on=val(m.release)>.12||val(m.after)>.65
    if(on&&!lastRelease)releaseAge=0;lastRelease=on
    if(releaseAge>=0)releaseAge+=dt
    const held=releaseAge>=0&&releaseAge<10.5
    const opening=Math.max(val(m.release),val(m.after)*.96,held ? .94 : 0)
    u.unfold.value=ease(u.unfold.value,opening,dt,opening>u.unfold.value ? 1.15 : .29)
    const flying=releaseAge>3.3&&releaseAge<10.8
    u.flyby.value=ease(u.flyby.value,flying?1:0,dt,flying ? .48 : .30)
    if(m.beat&&val(m.hitKick)>.3)kick=Math.max(kick,val(m.hitKick))
    kick*=Math.exp(-dt*2.4)
    u.turning.value=ease(u.turning.value,kick,dt,5.5)
    viewAdvance=ease(viewAdvance,(val(m.build)*1.6+u.unfold.value*2.4+u.flyby.value*1.8),dt,.30)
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
      geo.dispose();mirrorGeo.dispose();quad.dispose()
    }
  }
}
