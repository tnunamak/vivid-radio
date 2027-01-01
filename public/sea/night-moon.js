// A moon too near, seen from a still plateau. All relief is synthesized locally.
export const about={name:"moon",says:"the ridge is overwhelmed by a vast, rising lunar face"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const mix=(a,b,t)=>a+(b-a)*t
function terrainTexture(THREE,seed,quality){
 const N=quality?.detail<.55?256:384, data=new Uint8Array(N*N*4)
 let s=(seed|0)||1907
 const rand=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}
 const craters=[]
 for(let i=0;i<142;i++){
   const a=rand()*Math.PI*2,r=.9*Math.sqrt(rand())
   craters.push([r*Math.cos(a),r*Math.sin(a),.012+Math.pow(rand(),3)*.23,.55+rand()*.5,rand()*6.28])
 }
 // A few broad craters with younger craters laid over the floor.
 craters.push([-.35,.18,.27,1.2,1.8],[.36,-.27,.19,.95,3.4],[.18,.32,.13,1.1,4.1],[-.40,.20,.045,1.1,.5],[.42,-.22,.036,.7,2.9])
 const noise=(x,y)=>Math.sin(x*3.12+y*2.91)+.58*Math.sin(x*9.1-y*7.31)+.24*Math.sin(x*27.8+y*21.7)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=(i+.5)/N*2-1,y=(j+.5)/N*2-1
   let h=.5+.0065*noise(x*4,y*4),al=.64+.034*noise(x*7-1,y*6)
   const sea=Math.min(Math.hypot((x+.26)*.82,(y-.29)*1.1),Math.hypot((x-.06)*1.55,(y+.16)*.87),Math.hypot((x+.64)*1.9,(y+.33)*1.17))
   const mare=1-sat((sea-.31+.020*noise(x*3,y*3))/.22);al-=.33*mare;
   let rays=0
   for(const c of craters){
     const dx=x-c[0],dy=y-c[1],rr=Math.hypot(dx,dy)/c[2];if(rr>2.6)continue
     const floor=Math.max(0,1-rr*rr);const rim=Math.exp(-Math.pow((rr-0.94)*8.1,2))
     const erosion=1-.62*mare*(c[2]>.085?1:.28);h+=c[2]*c[3]*erosion*(.15*rim-.27*floor+.015*Math.exp(-rr*rr*9))
     al+=.055*rim-.042*floor
     if(c[2]>.075&&rr>1){
       const a=Math.atan2(dy,dx)
       rays+=Math.pow(Math.max(0,Math.cos(a*11+c[4]+.2*noise(x*14,y*14))),12)* Math.exp(-(rr-1)*1.4)*.20
     }
   }
   const k=(j*N+i)*4;const h16=Math.round(sat(h)*65535);data[k]=(h16>>8);data[k+1]=Math.round(sat(al+rays)*255);data[k+2]=h16&255;data[k+3]=255
 }
 const t=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.needsUpdate=true
 return t
}
const RIDGE=`
float rid(float x){return 4.0+1.1*sin(x*.013+.8)+.5*sin(x*.036-1.4)+.17*sin(x*.133);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`
export function create({THREE,seed=1,width,height,quality}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(49,width/Math.max(1,height),.1,5000),res=[]
 const tex=terrainTexture(THREE,seed,quality)
 const u={uT:{value:0},uRise:{value:0},uBreath:{value:0},uLight:{value:0},uFront:{value:0},uSeed:{value:(seed%997)*.071},uMoon:{value:tex},uTexel:{value:1/tex.image.width},uPan:{value:0}}
 function add(g,vs,fs,opts={}){
  const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...opts}),o=new THREE.Mesh(g,m);scene.add(o);res.push(g,m);return o
 }
 const sky=add(new THREE.SphereGeometry(2000,44,26),`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `varying vec3 vDir;uniform float uT,uRise,uBreath,uLight,uFront,uSeed,uTexel,uPan;uniform sampler2D uMoon;
 `+RIDGE+`
 void main(){
  vec3 d=normalize(vDir);float h=d.y;vec3 deep=vec3(.012,.020,.039),horizon=vec3(.047,.063,.083);
  vec3 col=mix(deep,horizon,exp(-abs(h)*8.));
  float cx=-.052+.022*uRise,cy=mix(-.37,.20,uRise);
  vec2 q=(vec2(d.x,h)-vec2(cx,cy))/.335;float radius=length(q);
  float outer=max(0.,radius-1.);float reveal=.30+.70*uBreath;
  col+=vec3(.17,.13,.09)*exp(-outer*8.)*exp(-abs(h)*1.4)*(.26+.74*uLight)*reveal;
  float disc=1.-smoothstep(.997,1.003,radius);
  if(disc>.001){
    float z=sqrt(max(0.,1.-dot(q,q)));vec3 n=vec3(q,z);
    float rot=uPan*.07; vec2 uv=.5+.48*vec2(cos(rot)*q.x+sin(rot)*q.y,-sin(rot)*q.x+cos(rot)*q.y)+vec2(.017*uPan,0.);
    vec3 v=texture2D(uMoon,uv).rgb;
    vec3 xp=texture2D(uMoon,uv+vec2(uTexel,0)).rgb,xm=texture2D(uMoon,uv-vec2(uTexel,0)).rgb;float dx=(xp.r-xm.r)+(xp.b-xm.b)/255.;
    vec3 yp=texture2D(uMoon,uv+vec2(0,uTexel)).rgb,ym=texture2D(uMoon,uv-vec2(0,uTexel)).rgb;float dy=(yp.r-ym.r)+(yp.b-ym.b)/255.;
    vec3 nn=normalize(n+vec3(-dx*14.,-dy*14.,0.));
    float lit=max(0.,dot(nn,normalize(vec3(-.75,.35,.74))));
    float side=smoothstep(-.08,.55,lit);
    vec3 stone=mix(vec3(.066,.093,.15),vec3(.55,.48,.38),side);
    stone*=mix(.19,1.13,pow(v.g,1.30))*(.42+.64*lit);
    stone+=vec3(.038,.051,.074)*(.27+.55*v.g)*(1.-side);stone=mix(stone,stone*vec3(.92,.98,1.10)+vec3(.012,.015,.021),smoothstep(.64,1.,uPan)*.65);
    col=mix(col,stone*(1.+.12*uLight),disc);
  }
  vec2 p=vec2(d.x,h);float cl=noise(p*vec2(8.,42.)+vec2(uT*.041,1.2))*.7+noise(p*vec2(19.,116.)-vec2(uT*.025,0.))*.3;
  float belt=exp(-pow((h-.19-.022*sin(d.x*9.)-.014*sin(d.x*17.))*8.,2.));
  float cloud=smoothstep(.48,.76,cl)*belt*(.16+.29*uLight);
  col=mix(col,vec3(.057,.073,.10)+vec3(.115,.105,.09)*uLight,cloud);
  vec2 g=vec2(atan(d.x,-d.z),asin(clamp(h,-1.,1.)))*115.;vec2 id=floor(g),f=fract(g);float star=1.-smoothstep(.025,.09,length(f-vec2(hash(id),hash(id+3.17))));
  col+=vec3(.19,.27,.44)*star*step(.991,hash(id+9.))*smoothstep(.07,.22,h)*(1.-disc)*(1.-.87*uLight);
  gl_FragColor=vec4(col,1.);
 }`,{side:THREE.BackSide,depthWrite:false})
 sky.frustumCulled=false;sky.renderOrder=-1
 // Ground extends from the camera into a continuous low ridge, silhouetting real trees.
 const span=600,nx=180,nz=120,p=new Float32Array((nx+1)*(nz+1)*3),idx=[]
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  let x=(i/nx-.5)*span,z=35-j/nz*330
  const ridge=4+1.1*Math.sin(x*.013+.8)+.5*Math.sin(x*.036-1.4)+.17*Math.sin(x*.133)
  const y=(ridge*.97)*Math.exp(-Math.pow((z+105)/16,2))+.10*Math.sin(x*.1+z*.09)+.055*Math.sin(z*.23-x*.13)
  const k=3*(j*(nx+1)+i);p[k]=x;p[k+1]=y;p[k+2]=z
  if(i<nx&&j<nz){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+1,a+1,b,b+1)}
 }
 const land=new THREE.BufferGeometry();land.setAttribute("position",new THREE.BufferAttribute(p,3));land.setIndex(idx);land.computeVertexNormals()
 const treeX=[-28,-15,8,25], treeZ=-105
 const ground=add(land,`varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `varying vec3 vP,vN;uniform float uT,uRise,uBreath,uLight,uFront,uSeed,uPan;
 `+RIDGE+`
 float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
 void main(){
   vec2 p=vP.xz;float depth=-p.y;
   float wave=smoothstep(depth-10.,depth+13.,105.-130.*uFront);
   float lit=(1.-wave)*uLight;float fan=exp(-pow(p.x/(22.+max(0.,105.-depth)*.76),2.));lit*=.38+.62*fan;
   float small=noise(p*.11)*.61+noise(p*.57)*.30+noise(p*2.5)*.09;
   float slope=.65+.35*max(0.,dot(normalize(vN),normalize(vec3(-.22,.32,-.95))));
   vec3 col=mix(vec3(.013,.022,.037),vec3(.101,.095,.084),lit*slope)*( .77+.32*small );
   col+=vec3(.061,.043,.022)*exp(-pow((depth-(105.-130.*uFront))/7.,2.))*uLight*.24;float shadow=0.;for(int i=0;i<4;i++){float x=i==0?-28.:i==1?-15.:i==2?8.:25.;vec2 a=vec2(x,-105.);vec2 b=a+vec2(10.+float(i)*1.4,60.+30.*uFront);float d=seg(p,a,b);float trunk=(1.-smoothstep(.17,.65,d));vec2 c=mix(a,b,.54);float br=max(1.-smoothstep(.09,.40,seg(p,c,b+vec2(-9.,3.))),1.-smoothstep(.09,.40,seg(p,c,b+vec2(7.,-3.))));shadow=max(shadow,max(trunk,br*.7)*smoothstep(4.,15.,length(p-a)));}
   col*=1.-.61*shadow*lit;
   float haze=exp(-abs(depth-105.)*.027)*.36;
   col=mix(col,vec3(.029,.038,.056)*(1.+lit*.6),haze);
   float dust=noise(p*vec2(.065,.13)+vec2(uT*.019,-uT*.083));col+=vec3(.05,.037,.024)*smoothstep(.76,.92,dust)*lit*.62;
   gl_FragColor=vec4(col,1.);
 }`,{side:THREE.DoubleSide})
 // Bare tree silhouettes, individually forked and tapered, not billboard sprites.
 const vtx=[],norm=[],faces=[]
 function branch(a,b,r1,r2){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize()
  const e=new THREE.Vector3(1,.2,0).cross(d).normalize(),f=d.clone().cross(e)
  const base=vtx.length/3
  for(let j=0;j<2;j++)for(let k=0;k<6;k++){const an=k*Math.PI/3,n=e.clone().multiplyScalar(Math.cos(an)).addScaledVector(f,Math.sin(an));const q=(j?B:A).clone().addScaledVector(n,j?r2:r1);vtx.push(q.x,q.y,q.z);norm.push(n.x,n.y,n.z)}
  for(let k=0;k<6;k++){const l=(k+1)%6;faces.push(base+k,base+l,base+6+k,base+l,base+6+l,base+6+k)}
 }
 for(let i=0;i<treeX.length;i++){
  let x=treeX[i],z=treeZ,y=4+1.1*Math.sin(x*.013+.8)+.5*Math.sin(x*.036-1.4)+.17*Math.sin(x*.133)-.07,h=4.15+(i%3)*.48
  let a=[x,y,z],b=[x+.18,y+h*.58,z+.10],c=[x-.12,y+h,z+.3];branch(a,b,.14,.075);branch(b,c,.075,.016)
  for(let k=0;k<4;k++){let side=k%2?1:-1,f=.42+k*.13,q=[mix(x,x+.15,f),y+h*f,z+.1],r=[q[0]+side*(.52+k*.08),q[1]+.53,z+.23*(k-1)];branch(q,r,.045,.021);branch(r,[r[0]+side*.32,r[1]+.38,r[2]+.12],.021,.004);branch(r,[r[0]-side*.08,r[1]+.45,r[2]-.22],.016,.003)}
 }
 const xx=-7,yy=4+1.1*Math.sin(xx*.013+.8)+.5*Math.sin(xx*.036-1.4)+.17*Math.sin(xx*.133);branch([xx,yy,-105],[xx+.28,yy+1.85,-105.12],.055,.047)
 const trees=new THREE.BufferGeometry();trees.setAttribute("position",new THREE.Float32BufferAttribute(vtx,3));trees.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));trees.setIndex(faces)
 add(trees,`varying vec3 vN;void main(){vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec3 vN;uniform float uLight;void main(){gl_FragColor=vec4(vec3(.0035,.005,.009)+vec3(.025,.017,.008)*uLight*max(0.,dot(normalize(vN),vec3(-.5,.4,-.6))),1.);}`,{side:THREE.DoubleSide})
 // A restrained lift of windblown dust from the plateau, mostly at the edges.
 const dustCount=180,dustPos=new Float32Array(dustCount*3),dustPhase=new Float32Array(dustCount)
 for(let i=0;i<dustCount;i++){
   const n=Math.sin((i+1)*77.531+seed)*43758.5453,f=n-Math.floor(n),m=Math.sin((i+7)*31.193+seed)*9351.154,g=m-Math.floor(m)
   dustPos[i*3]=(i%2?1:-1)*(3+f*35);dustPos[i*3+1]=.06;dustPos[i*3+2]=-6-g*85;dustPhase[i]=f
 }
 const dg=new THREE.BufferGeometry();dg.setAttribute("position",new THREE.BufferAttribute(dustPos,3));dg.setAttribute("aPhase",new THREE.BufferAttribute(dustPhase,1))
 const dm=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,vertexShader:`attribute float aPhase;varying float vAlpha;uniform float uT,uRise,uFront,uLight;void main(){float f=fract(aPhase+uT*.056),s=smoothstep(.05,.22,f)*(1.-smoothstep(.55,.95,f));vec3 p=position;p.y+=f*f*7.0*uFront;p.x-=f*sign(p.x)*.6*uFront;p.z-=f*4.*uFront;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(32./max(1.,-mv.z),1.,2.3);vAlpha=s*uLight*uFront*.19;}`,fragmentShader:`varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.36,.28,.18,vAlpha*(1.-smoothstep(.12,.5,r)));}`})
 const dust=new THREE.Points(dg,dm);dust.frustumCulled=false;scene.add(dust);res.push(dg,dm)
 let age=0,releaseAge=-1,last=false,rise=0,breath=0,light=0,front=0
 eye.position.set(0,2.4,6);eye.lookAt(0,10,-100)
 return {scene,eye,step({dt,music}){dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));age+=dt;const m=music||{},on=sat(m.release)>.17,b=sat(m.build),g=sat(m.gather),f=sat(m.after)
  if(on&&!last&&releaseAge<0)releaseAge=0;last=on;if(releaseAge>=0)releaseAge+=dt
  breath+=(Math.max(b*.52,g*.96,f)-breath)*(1-Math.exp(-dt*.8))
  const target=releaseAge>=0?.29+.71*sat(releaseAge/8.7):.16*breath
  rise+=(target-rise)*(1-Math.exp(-dt*1.04));light+=(Math.max(.06*b,.12*g,sat((rise-.10)/.42))-light)*(1-Math.exp(-dt*.8))
  front+=(sat((rise-.19)/.45)-front)*(1-Math.exp(-dt*.72))
  u.uT.value=age;u.uRise.value=rise;u.uBreath.value=breath;u.uLight.value=light;u.uFront.value=front;u.uPan.value=releaseAge<0?0:sat(releaseAge/14)
  sky.position.copy(eye.position)
 },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){tex.dispose();for(const r of res)r.dispose()}}
}
