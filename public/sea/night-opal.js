// A mountain with one light inside it. A quarter-pixel absorption volume is laid beneath its sharp milk-opal skin.
export const about={name:'opal',says:'a sleeping mountain reveals an immense heart of milk opal and slow folded colour'}
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),damp=(x,y,dt,k)=>x+(y-x)*(1-Math.exp(-dt*k))
const shape=`
float crownLift(float x){float a=(x+.31)/.36,b=(x-.49)/.27,c=(x-.06)/.22;return .16*exp(-a*a)+.095*exp(-b*b)-.09*exp(-c*c)+.015*sin(x*6.5)*exp(-x*x*1.4);}
vec3 stoneQ(vec3 p){vec3 s=(p-vec3(0.,10.9,0.))/vec3(24.7,16.7,14.4);float sy=s.y-crownLift(s.x);
 float y=(1.-sqrt(max(.01,1.-.52*sy)))/.26;
 float width=1.10-.22*y+.10*(1.-y*y),x=(s.x-.10*sin(2.3*y)+.07*y)/width;
 float depth=1.10-.16*y;float z=(s.z-.10*sin(x*3.2+.35)*(.65+.35*y)-.022*sin(x*7.+y*3.)-.009*sin(x*13.-y*5.))/depth;
 return vec3(x,y,z);}
float stoneShape(vec3 q){return pow(pow(abs(q.x),2.35)+pow(abs(q.y),2.55)+pow(abs(q.z),2.35),.42);}
float stoneField(vec3 p){return stoneShape(stoneQ(p))-1.;}
`
const rays=`uniform mat4 uInvProjection,uCameraWorld;uniform vec3 uCam;
vec3 rayAt(vec2 uv){vec4 h=uInvProjection*vec4(uv*2.-1.,1.,1.);return normalize((uCameraWorld*vec4(h.xyz/h.w,0.)).xyz);}
`
export function create({THREE,renderer,quality={},seed,width,height}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(48,width/height,.12,1200),made=new Set()
  const detail=Number.isFinite(quality.detail)?clamp(quality.detail):.65
  const keep=x=>{made.add(x);return x}
  const u={uInvProjection:{value:new THREE.Matrix4()},uCameraWorld:{value:new THREE.Matrix4()},uCam:{value:new THREE.Vector3()},uLight:{value:new THREE.Vector3(-14,5,2)},
    uPower:{value:.025},uFull:{value:0},uPulse:{value:0},uSeed:{value:((seed>>>0)%1009)*.013},uT:{value:0},uVolume:{value:null}}
  const mat=(vertexShader,fragmentShader,opts={})=>keep(new THREE.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,toneMapped:false,...opts}))
  const add=(g,m)=>{const obj=new THREE.Mesh(keep(g),m);scene.add(obj);obj.frustumCulled=false;return obj}
  const quadV=`varying vec2 vUV;void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position.xy,.99999,1.);}`
  const sky=add(new THREE.PlaneGeometry(2,2),mat(quadV,`varying vec2 vUV;`+rays+`
    uniform float uFull;void main(){vec3 d=rayAt(vUV);float h=max(0.,d.y);float line=exp(-abs(d.y)*32.);
      vec3 ink=mix(vec3(.006,.013,.027),vec3(.0024,.005,.014),smoothstep(0.,.66,h));
      vec3 air=vec3(.012,.023,.049)*exp(-h*5.)+vec3(.039,.064,.10)*line;
      vec3 warm=vec3(.043,.013,.006)*line*uFull*.35;
      gl_FragColor=vec4(ink+air+warm,1.);}
    `,{depthTest:false,depthWrite:false}))
  sky.renderOrder=-10
  // Half width and half height = at most a quarter of the final screen pixels; lower detail reduces cost further.
  const scale=.37+.13*detail
  const volume=keep(new THREE.WebGLRenderTarget(Math.max(1,Math.ceil(width*scale)),Math.max(1,Math.ceil(height*scale)),{
    type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false
  }))
  volume.texture.generateMipmaps=false;u.uVolume.value=volume.texture
  const volumeScene=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,2)
  const volumeQuad=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),mat(quadV,`varying vec2 vUV;`+rays+shape+`
    uniform vec3 uLight;uniform float uPower,uFull,uPulse,uSeed;
    void main(){
      vec3 dir=rayAt(vUV),radii=vec3(36.,28.,25.),o=(uCam-vec3(0.,10.9,0.))/radii,d=dir/radii;
      float A=dot(d,d),B=dot(o,d),C=dot(o,o)-1.,disc=B*B-A*C;
      if(disc<0.){gl_FragColor=vec4(0.);return;}
      float nearT=max(.0,(-B-sqrt(max(0.,disc)))/A),farT=(-B+sqrt(max(0.,disc)))/A;
      if(farT<=nearT){gl_FragColor=vec4(0.);return;}
      float delta=(farT-nearT)/20.;vec3 trans=vec3(1.),acc=vec3(0.);float thickness=0.;
      for(int i=0;i<20;i++){
        vec3 p=uCam+dir*(nearT+(float(i)+.5)*delta),q=stoneQ(p);
        float field=stoneShape(q)-1.,inside=(1.-smoothstep(-.10,.015,field))*smoothstep(-.6,1.2,p.y);
        float band=q.y+.51*q.x+.19*q.z+.17*sin(q.x*2.6+q.z*3.2+uSeed);float veil=.24+.76*smoothstep(-.36,.25,band);
        float plane=q.x*.75-q.y*.56+q.z*.33+.18*sin(q.y*3.1+uSeed);float broad=smoothstep(-.43,.33,plane);
        float frozen=exp(-abs(band+.12)*15.)*smoothstep(.22,.72,broad);float intersection=frozen*exp(-abs(plane-.08)*13.);
        float cloud=.5+.5*sin(q.x*7.1+1.4*sin(q.y*4.2))*sin(q.z*5.3+q.y*5.4+uSeed);float density=inside*(.37+.26*veil+.12*broad+.25*cloud);
        vec3 dist=p-uLight;vec3 wide=dist*vec3(.66,1.15,.82);float walk=uPower*(.68*exp(-dot(dist,dist)/(28.+115.*uFull))+.32*uFull*exp(-dot(wide,wide)/160.));
        vec3 blue=vec3(.09,.26,.57)*(.035+.12*uFull),honey=vec3(1.02,.45,.092),rose=vec3(.81,.23,.135);
        float scatter=(.31+.34*veil+.21*cloud+.10*frozen+.12*intersection);
        vec3 radiant=blue*(.66+.34*cloud)+mix(honey,rose,broad*.27)*walk*scatter*(1.+.08*uPulse)+vec3(.21,.08,.021)*walk*intersection;
        // Blue travels a shorter path than red. Near thin skin retains blue, deep paths become honey and rose.
        vec3 absorb=vec3(.037,.080,.119)*density;vec3 loss=1.-exp(-absorb*delta);
        acc+=trans*radiant*loss*1.20;trans*=exp(-absorb*delta);thickness+=density*delta;
      }
      gl_FragColor=vec4(acc,clamp(thickness/29.,0.,1.));
    }`,{depthTest:false,depthWrite:false}))
  volumeQuad.frustumCulled=false;volumeScene.add(volumeQuad)
  // Exact inverse of stoneQ: a closed continuous warped ellipsoid, no polygons or detached sprite edges.
  const mountain=new THREE.SphereGeometry(1,Math.round(88+32*detail),Math.round(56+20*detail)),pa=mountain.attributes.position,qp=new Float32Array(pa.count*3)
  for(let i=0;i<pa.count;i++){
    const unit=(a,p)=>Math.sign(a)*Math.pow(Math.abs(a),2/p),x=unit(pa.getX(i),2.35),y=unit(pa.getY(i),2.55),z=unit(pa.getZ(i),2.35),j=i*3;qp[j]=x;qp[j+1]=y;qp[j+2]=z
    const wide=1.10-.22*y+.10*(1-y*y),deep=1.10-.16*y,sx=x*wide+.10*Math.sin(2.3*y)-.07*y
    const a=(sx+.31)/.36,b=(sx-.49)/.27,c=(sx-.06)/.22,crest=.16*Math.exp(-a*a)+.095*Math.exp(-b*b)-.09*Math.exp(-c*c)+.015*Math.sin(sx*6.5)*Math.exp(-sx*sx*1.4)
    pa.setXYZ(i,24.7*sx,10.9+16.7*(y-.13*y*y+crest),14.4*(z*deep+.10*Math.sin(x*3.2+.35)*(.65+.35*y)+.022*Math.sin(x*7+y*3)+.009*Math.sin(x*13-y*5)))
  }
  mountain.setAttribute('aQ',new THREE.Float32BufferAttribute(qp,3));mountain.computeVertexNormals()
  const skinV=`attribute vec3 aQ;varying vec3 vP,vN,vQ;varying vec4 vClip;
    void main(){vQ=aQ;vP=position;vN=normal;vClip=projectionMatrix*viewMatrix*vec4(position,1.);gl_Position=vClip;}`
  const skin=add(mountain,mat(skinV,`varying vec3 vP,vN,vQ;varying vec4 vClip;uniform sampler2D uVolume;uniform vec3 uLight;
    uniform float uPower,uFull,uPulse,uSeed;void main(){
      vec2 uv=vClip.xy/vClip.w*.5+.5;vec4 inner=texture2D(uVolume,uv);
      vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float nv=max(0.,dot(N,V)),edge=pow(max(0.,1.-nv),2.0);
      vec3 q=vQ;float soft=.5+.5*sin(q.x*4.8+q.y*3.6+q.z*2.6+1.45*sin(q.z*3.9+q.y*2.+uSeed));
      float phase=q.y+.51*q.x+.19*q.z+.17*sin(q.x*2.6+q.z*3.2+uSeed)+.065*sin(q.z*6.2-q.x*3.3);float striation=smoothstep(-.36,-.13,phase)*.55+.45*smoothstep(.16,.38,phase);float strat=mix(.72,1.19,striation);
      float face=.12+.88*max(0.,dot(N,normalize(vec3(-.64,.61,.42))));float slope=1.-.25*smoothstep(.04,.77,q.x)*(1.-face);vec3 base=(mix(vec3(.008,.015,.030),vec3(.037,.061,.092),soft*.66+.20*striation)+vec3(.017,.018,.012)*face*soft)*strat*(.34+.66*face)*slope;
      float signedSeam=phase+.13,signedFork=q.x*.87-q.y*.62+.21*sin(q.z*4.+q.y*2.3)-.18;float seam=abs(signedSeam),branchLine=abs(signedFork);float broken=.18+.82*smoothstep(.25,.73,.5+.5*sin(q.x*7.2+q.z*4.6+1.1*sin(q.y*6.)));float cleft=exp(-seam*23.)*smoothstep(-.66,-.10,q.x)*broken;float fork=exp(-branchLine*24.)*smoothstep(-.30,.25,q.y)*(.25+.45*soft);float junction=cleft*fork;float lip=exp(-abs(signedSeam-.025)*35.)*broken*smoothstep(-.66,-.10,q.x)+exp(-abs(signedFork+.024)*39.)*.37*soft;cleft=max(cleft,fork);float microAA=1.-smoothstep(.025,.090,length(fwidth(q)));float micro=sin(q.x*43.+q.y*27.+q.z*13.+.5*sin(q.z*19.))*sin(q.y*41.-q.x*19.+q.z*24.);base*=1.+micro*.055*microAA;base+=vec3(.035,.078,.16)*edge*(.24+.34*soft)*(.35+.65*face)+vec3(.014,.021,.030)*pow(striation,4.)*face+vec3(.012,.018,.026)*lip*(.28+.72*face);base*= (.69+.31*nv)*(1.-.20*cleft);
      // Three broad play-of-colour sheets, tied to normal and viewing angle rather than random sparkle.
      float angleA=V.x-.06*N.x;float ag=(angleA-.34)*7.,ar=(angleA-.51)*7.,av=(angleA-.68)*7.;
      float green=exp(-ag*ag),red=exp(-ar*ar),violet=exp(-av*av);
      float sheetA=(1.-smoothstep(.14,.22,abs(q.y*.86+q.x*.66+.13*sin(q.z*2.7+uSeed)-.18)))*smoothstep(.16,.57,abs(q.x));
      float sheetB=(1.-smoothstep(.16,.23,abs(q.x*.80-q.y*.56+.16*sin(q.z*2.8)+.22)))*smoothstep(-.50,.16,q.y);
      float sheetC=(1.-smoothstep(.12,.20,abs(q.y*.61+q.z*.38-q.x*.67+.26)))*smoothstep(-.26,.34,q.x);
      float flare=.38+.62*(1.-inner.a);vec3 play=vec3(.020,.19,.185)*green*sheetA+vec3(.32,.073,.105)*red*sheetB+vec3(.14,.065,.28)*violet*sheetC;
      float fissure=exp(-abs(phase-.19)*32.)*smoothstep(.30,.72,soft)*smoothstep(-.72,.12,q.x);
      float local=exp(-dot(vP-uLight,vP-uLight)/(45.+190.*uFull));
      vec3 vein=vec3(.28,.15,.057)*(fissure*.55+.30*fork)*local*uPower*.24+vec3(.72,.29,.086)*junction*local*uPower*.56;
      vec3 opal=base*(1.-.29*uFull)+inner.rgb*(.83+.17*nv)*(.87+.13*strat)*(1.-.08*cleft)+play*uFull*flare*(.52+.48*soft)+vein;
      // Milkiness and a cold thin edge remain visible even without the heart.
      opal+=vec3(.055,.15,.32)*edge*uFull*(.22+.44*(1.-inner.a))*(.50+.50*face);
      gl_FragColor=vec4(opal,1.);
    }`))
  const worldV=`varying vec3 vP,vN;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const plane=new THREE.PlaneGeometry(1800,1800);plane.rotateX(-Math.PI/2)
  add(plane,mat(worldV,`varying vec3 vP,vN;uniform vec3 uLight;uniform float uPower,uFull;void main(){
      float d=length(vP.xz),farD=length(vP-cameraPosition),local=length(vP.xz-uLight.xz);
      float fall=exp(-local*.041),blue=exp(-d*.038),contact=1.-.68*exp(-dot(vP.xz,vP.xz)*.008);
      float grain=.87+.13*sin(vP.x*.29+.7*sin(vP.z*.18))*sin(vP.z*.31);
      vec3 ink=vec3(.006,.011,.021)*grain+vec3(.009,.018,.033)*(1.-exp(-farD*.006));
      float lampPool=exp(-length(vP.xz-vec2(-14.0,20.5))*1.3)+exp(-length(vP.xz-vec2(-11.4,20.5))*1.3);vec3 spill=(vec3(.12,.052,.017)*fall*uPower+vec3(.035,.067,.119)*blue*uFull)*contact+vec3(.075,.033,.007)*lampPool;
      gl_FragColor=vec4(ink+spill,1.);}
    `))
  // A stair the size of a human. Its two tiny foot lamps are scale witnesses, not competing celestial lights.
  const stepV=`varying vec3 vP,vN;void main(){vP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const stepGeo=keep(new THREE.BoxGeometry(1,1,1)),stepMat=mat(stepV,`varying vec3 vP,vN;uniform float uFull,uPower;uniform vec3 uLight;
    void main(){float r=length(vP-uLight),n=max(0.,vN.y);float lampDist=min(length(vP.xz-vec2(-14.,20.5)),length(vP.xz-vec2(-11.4,20.5)));vec3 c=vec3(.015,.020,.029)*(.55+.45*n)+vec3(.10,.032,.009)*uPower*exp(-r*.08)+vec3(.11,.047,.012)*exp(-lampDist*.95);gl_FragColor=vec4(c,1.);}`)
  const stair=new THREE.InstancedMesh(stepGeo,stepMat,14),obj=new THREE.Object3D()
  for(let i=0;i<14;i++){const y=.155*(i+1);obj.position.set(-12.7,y*.5,20-i*.55);obj.scale.set(2.55,y,.62);obj.updateMatrix();stair.setMatrixAt(i,obj.matrix)}stair.frustumCulled=false;scene.add(stair)
  const postMat=mat(worldV,`varying vec3 vP,vN;void main(){gl_FragColor=vec4(vec3(.018,.024,.031)*( .7+.3*max(0.,vN.y)),1.);}`)
  const lampMat=mat(worldV,`void main(){gl_FragColor=vec4(1.7,.78,.17,1.);}`)
  for(let i=0;i<2;i++){
    const x=-14.0+i*2.6,z=20.5,iLamp=add(new THREE.CylinderGeometry(.052,.075,.87,9),postMat);iLamp.position.set(x,.435,z)
    const lamp=add(new THREE.CylinderGeometry(.135,.11,.23,10),lampMat);lamp.position.set(x,.91,z)
  }
  let approach=0,orbit=0,verse=0,full=0,walk=0,power=.025,pulseAge=100,latch=false,elapsed=0
  function resize(w,h){eye.aspect=Math.max(.1,w/Math.max(1,h));eye.updateProjectionMatrix();volume.setSize(Math.max(1,Math.ceil(w*scale)),Math.max(1,Math.ceil(h*scale)))}
  function step(frame){
    const dt=Math.max(0,Math.min(.2,frame.dt||0)),m=frame.music||{},after=clamp(m.after),b=clamp(Math.max(m.build||0,m.gather||0)),level=clamp(((m.level||0)-.10)/.42)
    elapsed+=dt;approach=damp(approach,1,dt,.16);verse=damp(verse,level,dt,.85);full=damp(full,after,dt,after>full?.75:.29)
    const on=after>.1||clamp(m.release)>.16;if(on&&!latch)pulseAge=0;latch=on;pulseAge=Math.min(100,pulseAge+dt)
    walk=damp(walk,Math.max(.43*verse+.37*b,after),dt,.52)
    power=damp(power, .025+.55*verse+.68*full,dt,.98)
    const envelope=clamp(pulseAge/.8)*(1.-clamp((pulseAge-8.6)/1.4)),pulse=(.5+.5*Math.sin(pulseAge*6.2831853/4.2))*envelope*full
    u.uFull.value=full;u.uPower.value=power*(1.+.075*pulse);u.uPulse.value=pulse;u.uT.value=elapsed
    u.uLight.value.set(-15+15*walk,5+9.3*walk,2-4.4*walk+1.1*Math.sin(walk*3.14159))
    orbit=damp(orbit,.18+.45*full,dt,.17)
    const portrait=Math.max(1,.47/eye.aspect),dist=(158-22*approach+10*full)*portrait,ang=orbit+.035*Math.sin(elapsed*.09)
    eye.position.set(Math.sin(ang)*dist,5.8+2.2*approach+2.6*full,Math.cos(ang)*dist)
    eye.lookAt(0,8.1+2.0*full,0);eye.updateMatrixWorld()
    u.uInvProjection.value.copy(eye.projectionMatrixInverse);u.uCameraWorld.value.copy(eye.matrixWorld);u.uCam.value.copy(eye.position)
  }
  function draw(){
    if(!renderer)return
    // Own pass only; the host post scene target and viewport are restored by setRenderTarget.
    const old=renderer.getRenderTarget()
    renderer.setRenderTarget(volume);renderer.render(volumeScene,ortho);renderer.setRenderTarget(old)
  }
  resize(width,height);step({dt:0,music:{}})
  return {scene,eye,step,draw,resize,dispose(){for(const x of made)x.dispose()}}
}
