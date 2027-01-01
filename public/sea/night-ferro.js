// The dark liquid keeps one sky, reflecting it in a regular magnetic bloom.
export const about={name:"ferro",says:"a still black mirror pulls itself into a perfectly ordered forest of needles"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const sm=x=>{x=sat(x);return x*x*(3-2*x)}
const ENV=`
uniform float uWarm,uCool;
vec3 envLight(vec3 d){
 d=normalize(d);float y=d.y,toward=.18+.82*pow(max(0.,-d.z),2.);
 vec3 c=mix(vec3(.0014,.0020,.0048),vec3(.006,.012,.029),smoothstep(-.18,.75,y));
 float warmQ=(y-.019)/.011;
 c+=vec3(.87,.33,.115)*exp(-warmQ*warmQ)*toward*uWarm;
 c+=vec3(.95,.52,.26)*exp(-abs(y-.008)*94.)*toward*uWarm*.30;
 c+=vec3(.17,.34,.60)*exp(-pow((y-.32)/.17,2.))*uCool*.28;
 c+=vec3(.05,.10,.20)*exp(-abs(y-.14)*13.)*uCool*.21;
 return c;
}`
const FIELD=`
uniform float uT,uDome,uBloom,uField,uLow,uReleaseAge,uGather,uRest;
const vec2 C=vec2(0.,-80.);
float dome(vec2 p){float r=length(p-C);return (0.65+11.*uDome+7.*uBloom)*exp(-dot(p-C,p-C)/3800.);}
float groundHeight(vec2 p){float r=length(p-C);float ring=exp(-pow((r-(uReleaseAge+2.)*13.)/8.,2.));return dome(p)+.115*uRest*ring*sin(r*.45-uT*.9)+.034*uGather*sin(r*.51+uT*.45)*exp(-r/80.);}
`
const REFLECT=`
${ENV}
varying vec3 vW,vN;
uniform float uBloom,uLow;
void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
 if(dot(N,V)<0.)N=-N;
 vec3 R=reflect(-V,N);float fres=pow(1.-max(dot(N,V),0.),4.);
 float shapeHigh=smoothstep(2.,12.,vW.y);float warmSmooth=exp(-pow((R.y-.021)/.078,2.))*(.24+.76*pow(max(0.,-R.z),2.));float coolSmooth=exp(-pow((R.y-.31)/.22,2.));vec3 widened=vec3(.004,.008,.018)+vec3(.36,.12,.032)*warmSmooth+vec3(.05,.10,.20)*coolSmooth;vec3 c=vec3(.0012,.0016,.0035)+mix(envLight(R),widened,shapeHigh*.92)*(.29+.78*fres);
 float rim=pow(max(0.,1.-abs(dot(N,V))),3.)*(.20+.80*max(0.,dot(N,normalize(vec3(-.14,.04,-1.)))));
 float line=pow(1.-abs(dot(N,V)),6.)*uBloom;
 c+=vec3(.52,.19,.05)*rim*uBloom*.42+vec3(.14,.052,.017)*line;
 float high=smoothstep(1.8,13.,vW.y);float film=pow(1.-abs(dot(N,V)),3.8);float stripe=pow(max(0.,dot(N,normalize(vec3(-.82,.025,-.58)))),9.);c+=high*uBloom*(film*(vec3(.18,.063,.017)+vec3(.040,.064,.102)*(1.-max(0.,dot(N,vec3(0.,0.,-1.)))))+stripe*vec3(.18,.061,.017));
 float far=length(cameraPosition-vW);float path=exp(-pow(vW.x/(3.2+.016*far),2.))*exp(-pow((R.y-.010)/.025,2.))*smoothstep(.05,.8,N.y);c+=vec3(.16,.052,.013)*path*uWarm*.15;
 float dist=far;float haze=1.-exp(-dist/700.);
 vec3 air=vec3(.010,.016,.031)+vec3(.035,.018,.009)*exp(-abs(R.y-.02)*11.);
 c=mix(c,air,haze*.54);gl_FragColor=vec4(c,1.);
}`
export function create({THREE,quality,seed,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(51,width/Math.max(1,height),.1,2400),res=[];
 const detail=Math.max(.45,Math.min(1,quality?.detail??.7))
 const u={uT:{value:0},uDome:{value:0},uBloom:{value:0},uField:{value:0},uLow:{value:0},uReleaseAge:{value:0},uGather:{value:0},uRest:{value:0},uWarm:{value:.60},uCool:{value:.45}}
 const add=(g,vs,fs,opts={})=>{const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...opts}),x=new THREE.Mesh(g,m);scene.add(x);x.frustumCulled=false;res.push(g,m);return x}
 const sky=add(new THREE.SphereGeometry(1700,40,24),`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,ENV+`varying vec3 vDir;void main(){gl_FragColor=vec4(envLight(vDir),1.);}`,{side:THREE.BackSide,depthWrite:false});sky.renderOrder=-2
 const n=Math.round(88+40*detail),g=new THREE.PlaneGeometry(2,2,n,n)
 add(g,FIELD+`varying vec3 vW,vN;void main(){vec2 uv=position.xy,p=C+sign(uv)*pow(abs(uv),vec2(2.0))*770.;float h=groundHeight(p);float e=.28;float dx=(groundHeight(p+vec2(e,0.))-groundHeight(p-vec2(e,0.)))/(2.*e),dz=(groundHeight(p+vec2(0.,e))-groundHeight(p-vec2(0.,e)))/(2.*e);vW=vec3(p.x,h,p.y);vN=normalize(vec3(-dx,1.,-dz));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,REFLECT,{side:THREE.DoubleSide})
 // Regular hexagonal centres, never arbitrary lattice samples. Each smooth needle
 // belongs to the same dome, with its foot beneath the liquid surface.
 const rings=detail>.65?8:7,places=[],factors=[];
 for(let q=-rings;q<=rings;q++)for(let r=-rings;r<=rings;r++){
  const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));if(ring>rings)continue
  const x=(q+r*.5)*10.7,z=r*.8660254*10.7-80,rad=Math.hypot(x,z+80)
  places.push(x,z);factors.push(rad/(rings*10.7),((q-r)%3+3)%3*.12)
 }
 const around=detail>.75?24:20,vertical=detail>.75?20:17,vertices=[],indices=[];
 for(let j=0;j<=vertical;j++)for(let i=0;i<=around;i++){const y=j/vertical,a=i/around*2*Math.PI;vertices.push(Math.cos(a),y,Math.sin(a))}
 for(let j=0;j<vertical;j++)for(let i=0;i<around;i++){const a=j*(around+1)+i,b=a+around+1;indices.push(a,b,a+1,a+1,b,b+1)}
 const sg=new THREE.InstancedBufferGeometry();sg.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));sg.setIndex(indices);sg.setAttribute("aPlace",new THREE.InstancedBufferAttribute(new Float32Array(places),2));sg.setAttribute("aFactor",new THREE.InstancedBufferAttribute(new Float32Array(factors),2));sg.instanceCount=places.length/2
 add(sg,FIELD+`
 attribute vec2 aPlace,aFactor;varying vec3 vW,vN;
 float shape(float y){return pow(max(.0004,1.-y),.86)*(.55+.45*exp(-y*6.));}
 void main(){
  float y=position.y,rad=aFactor.x;
  float first=smoothstep(.24,.84,uField)*exp(-rad*rad*2.)*(2.+5.*uDome)*(1.-uRest);
  float front=smoothstep(rad*.20,rad*.20+.28,uBloom);
  float theta=atan(aPlace.x,aPlace.y+80.);float petals=.91+.09*cos(theta*6.);float swell=(1.-smoothstep(.10,1.04,rad))*petals;
  float modWave=1.+.12*uLow*sin(rad*14.-uT*2.7+aFactor.y);
  float close=1.-smoothstep(.04+.36*(1.-rad),.55+.43*(1.-rad),uRest);float amp=(first+front*uBloom*(12.+88.*pow(swell,.78))*modWave)*close;
  float width=4.78*(.86+.14*swell),rr=width*shape(y);
  vec2 inward=normalize(C-aPlace+vec2(.0004));vec2 lean=inward*(amp*.12+y*0.);
  float dr=(shape(min(.9998,y+.001))-shape(max(0.,y-.001)))*width/.002;
  vec3 da=vec3(-position.z*rr,0.,position.x*rr);
  vec3 dy=vec3(position.x*dr+lean.x*2.*y,amp+.01,position.z*dr+lean.y*2.*y);
  vec3 p=vec3(aPlace.x+position.x*rr+lean.x*y*y,groundHeight(aPlace)-.78+amp*y,aPlace.y+position.z*rr+lean.y*y*y);
  p.y-=max(0.,.30-amp)*1.8;
  vW=p;vN=normalize(cross(dy,da));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,REFLECT,{side:THREE.DoubleSide})
 // Tiny far shoreline marker with a single still amber lamp.
 const basic=new THREE.MeshBasicMaterial({color:new THREE.Color(.013,.016,.025)}),lampMat=new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,.63,.19),toneMapped:false})
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.24,.30,6.4,10),basic);post.position.set(-46,3.1,-116);scene.add(post);res.push(post.geometry,basic)
 const lamp=new THREE.Mesh(new THREE.SphereGeometry(.85,12,8),lampMat);lamp.position.set(-46,6.35,-116);scene.add(lamp);res.push(lamp.geometry,lampMat)
 let elapsed=0,domeVal=0,field=0,bloom=0,low=0,releaseAge=-1,rest=0,gather=0,warm=.60,cool=.45
 const lerp=(a,b,r,dt)=>a+(b-a)*(1-Math.exp(-r*dt))
 eye.position.set(0,9,285);eye.lookAt(0,26,-80)
 return {scene,eye,step({dt,music}){
  dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));elapsed+=dt;const m=music||{},after=sat(m.after),b=sat(m.build),g=sat(m.gather),l=sat(m.low),h=sat(m.hush)
  if(releaseAge<0&&(sat(m.release)>.12||after>.55))releaseAge=0;if(releaseAge>=0)releaseAge+=dt
  gather=lerp(gather,g,1.2,dt);low=lerp(low,l,1.5,dt);domeVal=lerp(domeVal,sm(l*.5+b*.8)*(1-.65*h),.45,dt)
  field=lerp(field,Math.max(b*.8,g*.92,after*.66),.6,dt)
  const open=releaseAge>=0?sm(releaseAge/3.2):0;rest=lerp(rest,releaseAge>9.8&&after<.40?1:0,.94,dt)
  bloom=lerp(bloom,open*(1.-rest),1.45,dt);warm=lerp(warm,.58+.48*after,.7,dt);cool=lerp(cool,.34+.13*sat(m.air),.62,dt)
  const approach=releaseAge>=0?sm((releaseAge-5.)/7.):0;const pre=releaseAge<0?sm(b*.72)*25:25
  const z=285-pre-226*approach,x=.65*Math.sin(elapsed*.07)+8*approach,y=10+24*bloom+7*approach
  eye.position.set(x,y,z);eye.lookAt(x*.15,27+23*bloom+21*approach,-80);sky.position.copy(eye.position)
  u.uT.value=elapsed;u.uDome.value=domeVal;u.uBloom.value=bloom;u.uField.value=field;u.uLow.value=low;u.uReleaseAge.value=Math.max(0,releaseAge);u.uGather.value=gather;u.uRest.value=rest;u.uWarm.value=warm;u.uCool.value=cool
 },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){for(const x of res)x.dispose()}}
}
