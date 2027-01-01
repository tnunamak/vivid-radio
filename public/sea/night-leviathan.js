// An ancient travelling body. Its own small lights establish its scale.
export const about = {name:"leviathan", says:"A wall of living pearl passes us, then turns and unfolds into an animal as long as a street."}
const COUNT=40
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,k)=>a+(b-a)*k
const SPINE=`
uniform vec4 uSpine[40]; uniform float uBreath,uOpen,uGather,uT,uApproach;
varying vec3 vP,vN; varying vec4 vS;
vec4 bone(float s){
 float q=clamp(s,0.,1.)*39.; int i=min(38,int(floor(q)));
 int a=max(0,i-1),b=min(39,i+2); float t=q-float(i),t2=t*t,t3=t2*t;
 vec4 p=uSpine[i],n=uSpine[i+1],d=.5*(n-uSpine[a]),e=.5*(uSpine[b]-p);
 return (2.*t3-3.*t2+1.)*p+(t3-2.*t2+t)*d+(-2.*t3+3.*t2)*n+(t3-t2)*e;
}
void basis(float s,out vec3 P,out vec3 X,out vec3 Y){
 P=bone(s).xyz;
 vec3 Z=normalize(bone(max(0.,s-.012)).xyz-bone(min(1.,s+.012)).xyz);
 X=normalize(cross(vec3(0.,1.,0.),Z));Y=normalize(cross(Z,X));
}
float widthOf(float s){
 float fore=pow(smoothstep(0.,.075,s),.48),rear=pow(max(0.,1.-s),1.32);
 return .055+7.8*fore*rear*(.88+.14*exp(-pow(abs((s-.15)*6.),2.)));
}
float heightOf(float s){return widthOf(s)*(.62+.24*exp(-pow(abs((s-.18)*5.),2.)));}
float eyeD(float s,float a){return length(vec2((s-.103)*116.,min(abs(a),abs(abs(a)-3.14159265))*10.2));}
vec3 skin(float s,float a){
 vec3 P,X,Y;basis(s,P,X,Y);
 float breathe=1.+uBreath*.075*sin(3.14159265*s);
 float fold=.045*sin(a*7.+2.*sin(s*8.))*sin(a*2.+.4)+.017*sin(a*13.-s*19.)*sin(s*7.);
 float e=eyeD(s,a);
 float relief=-.57*exp(-pow(e*1.03,2.))+.11*exp(-pow(abs(e-1.15)*4.,2.));
 return P+X*cos(a)*(widthOf(s)*breathe*(1.+fold)+relief)+Y*sin(a)*(heightOf(s)*breathe+relief*.3);
}
`
const BODY_VERT=SPINE+`
void main(){
 float s=position.x,a=position.y*6.2831853-3.14159265;vec3 P=skin(s,a);
 vec3 A=skin(min(1.,s+.001),a)-skin(max(0.,s-.001),a),B=skin(s,a+.003)-skin(s,a-.003);
 vec3 N=normalize(cross(A,B)+vec3(0.,.0001,0.));
 vec4 world=modelMatrix*vec4(P,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vS=vec4(s,a,max(0.,bone(s).w),0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
const BODY_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen,uApproach;
float hash(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mottled(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 float s=vS.x,a=vS.y,beat=vS.z;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);
 if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(.39,.84,-.43));
 float distance1=distance(vP,cameraPosition),facing=abs(dot(N,V)),rim=pow(1.-min(1.,facing),2.5),lit=max(0.,dot(N,L));
 float mottles=.67*mottled(vec2(s*28.,a*4.3))+.33*mottled(vec2(s*79.,a*11.4));
 float belly=smoothstep(-.32,.90,-sin(a)+.16*(mottles-.5));
 float groove=.5+.5*cos(a*8.+1.3*sin(s*17.)+.35*sin(s*61.));
 float fine=.5+.5*sin(a*22.+6.*sin(s*9.)+s*39.);
 float w=length(fwidth(vec2(s*125.,a*13.)));
 vec2 tile=floor(vec2(s*390.,a*38.));
 float pores=hash(tile)*exp(-dot(fract(vec2(s*390.,a*38.))-.5,fract(vec2(s*390.,a*38.))-.5)*19.)*(1.-smoothstep(.25,.85,w))*(1.-smoothstep(9.,25.,distance1));
 float scar=exp(-pow(abs(s-.32-.014*sin(a*6.))*65.,2.))*smoothstep(.1,.8,sin(a*2.+.3));
 scar+=.7*exp(-pow(abs(s-.48+.036*sin(a*2.3))*75.,2.))*smoothstep(.1,.8,sin(a*3.-1.));
 float nearSkin=1.-smoothstep(13.,33.,distance1);
 float H=(.105*groove+.065*mottles+.026*fine-.033*pores-.062*scar)*nearSkin;
 vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx);
 float det=dot(dx,r1);
 if(abs(det)>1e-7)N=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2));
 lit=max(0.,dot(N,L));
 float grain=(.72+.18*groove+.10*fine)*(.57+.70*mottles)-.17*pores-.19*scar;
 vec3 pigment=mix(vec3(.029,.075,.098),vec3(.28,.26,.18),belly);
 pigment=mix(pigment,pigment*vec3(.76,.88,1.12),.32*mottles);
 float sky=clamp(.5+.5*dot(N,normalize(vec3(.38,.92,-.15))),0.,1.);
 vec3 c=vec3(.004,.011,.017)+pigment*(.14+.79*lit*lit+.17*sky)*max(.15,grain);
 c+=vec3(.07,.16,.16)*rim*(.20+.43*lit);
 c+=vec3(.32,.40,.37)*pow(max(dot(reflect(-L,N),V),0.),17.)*.11;
 c+=pigment*scar*.14*lit;
 // Small, soft subdermal sources: only the small local core reacts to a kick.
 float flank=abs(sin(a)),lane=min(abs(flank-.36),abs(flank-.67));
 float lantern=fract(s*36.+floor(flank*3.)*.5)-.5;
 float d=length(vec2(lantern*3.1,lane*17.));
 float gate=smoothstep(.14,.22,s)*(1.-smoothstep(.79,.96,s))*smoothstep(8.,15.,distance1);
 float core=exp(-d*d*38.)*gate,halo=exp(-d*d*12.)*.19*gate;
 c+=vec3(.42,.92,.76)*(core*(.55+.40*beat)+halo*(.32+.3*beat));
 // A recessed orbit, eyelid rolls, and folds. The cornea is a separate
 // curved surface whose depth is visible at oblique angles.
 float aa=min(abs(a),abs(abs(a)-3.14159265));
 float e=length(vec2((s-.103)*116.,aa*10.2));
 float orbit=1.-smoothstep(.75,1.21,e),lid=exp(-pow(abs(e-1.04)*7.,2.));
 c=mix(c,vec3(.003,.009,.014),orbit*.92);
 c+=pigment*lid*(.13+.30*lit);
 c*=mix(.22,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance1*.009)),1.);
}`
const EYE_VERT=SPINE+`
uniform float uSide;
varying vec3 vT,vY;
void main(){
 float r=position.x,az=position.y*6.2831853;
 vec2 uv=vec2(cos(az),sin(az))*r;
 float s=.103+uv.x*.82/96.;
 vec3 P,X,Y;basis(s,P,X,Y);vec3 Z=normalize(cross(X,Y));
 float dome=sqrt(max(0.,1.-r*r)),breathe=1.+uBreath*.075*sin(s*3.14159265);
 float x=widthOf(s)*breathe-.39+.57*dome;
 vec3 pt=P+X*(x*uSide)+Y*(uv.y*.58);
 vec3 N=normalize(X*uSide*(dome+.12)+Y*uv.y*.94-Z*uv.x*.72);
 vec4 world=modelMatrix*vec4(pt,1.);
 vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vT=normalize(mat3(modelMatrix)*(-Z));vY=normalize(mat3(modelMatrix)*Y);
 vS=vec4(uv,r,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
const EYE_FRAG=`
varying vec3 vP,vN,vT,vY;varying vec4 vS;uniform float uOpen,uApproach;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),L=normalize(vec3(-.40,.83,-.62));
 vec2 p=vS.xy-.17*uOpen*vec2(dot(V,vT),dot(V,vY));
 float r=length(p),ang=atan(p.y,p.x+.00001);
 float fibre=.62+.25*sin(ang*49.+sin(ang*17.)*2.+r*23.)+.13*sin(ang*91.-r*18.);
 float iris=smoothstep(.62,.67,r)*(1.-smoothstep(.75,.81,r));
 float pupil=1.-smoothstep(.64,.68,r);
 vec3 c=vec3(.007,.014,.020)+vec3(.095,.074,.046)*iris*fibre;
 c=mix(c,vec3(.0015,.0025,.004),pupil);
 float cornea=pow(max(dot(reflect(-L,N),V),0.),14.);
 c+=vec3(.76,.90,.82)*cornea*.84;
 c+=vec3(.035,.065,.069)*pow(1.-min(1.,abs(dot(N,V))),3.);
 c*=mix(.20,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance(vP,cameraPosition)*.009)),1.);
}`
const LID_VERT=SPINE+`
uniform float uSide;
void main(){
 float t=position.x,a=position.y*6.2831853;
 float r=mix(.80+.09*abs(cos(a)),1.30,t);
 vec2 uv=vec2(cos(a),sin(a))*r;float s=.103+uv.x*.82/96.;
 vec3 P,X,Y;basis(s,P,X,Y);
 float breathe=1.+uBreath*.075*sin(s*3.14159265);
 float ridge=.09*sin(t*3.14159)*(.7+.45*sin(a));
 float x=widthOf(s)*breathe-.15+ridge+.09*(1.-t);
 vec3 pt=P+X*(uSide*x)+Y*(uv.y*(.58+.035*sin(a)));
 vec4 world=modelMatrix*vec4(pt,1.);
 vP=world.xyz;vN=normalize(mat3(modelMatrix)*normalize(X*uSide+Y*.20*sin(a)));
 vS=vec4(t,a,0.,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
const LID_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uApproach;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),L=normalize(vec3(.39,.84,-.43));
 float t=vS.x,a=vS.y,key=max(0.,dot(N,L));
 float fold=.74+.26*sin(t*8.+sin(a*9.)*.8);
 vec3 C=mix(vec3(.006,.014,.019),vec3(.045,.11,.12),smoothstep(0.,.74,t));
 C*=fold*(.38+.62*key);
 C+=vec3(.13,.19,.17)*pow(max(dot(reflect(-L,N),V),0.),19.)*.17;
 C*=mix(.22,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),C,exp(-distance(vP,cameraPosition)*.009)),1.);
}`
const FIN_VERT=SPINE+`
uniform float uSide,uWhich;
vec3 wing(float a,float v){
 float s=mix(.12+.46*uWhich,.69+.24*uWhich,a);vec3 P,X,Y;basis(s,P,X,Y);
 float broad=pow(max(.0001,sin(a*3.14159265)),.58)*(1.+.05*sin(a*17.+uWhich)*v*v*v);
 float reach=(10.5-4.3*uWhich)*(1.+2.2*uOpen)*(1.-.2*uGather);
 float sweep=v*reach*broad,down=(1.8+2.8*(1.-uOpen))*v*v*broad;
 float ripple=(sin(a*8.+uT*.55-v*3.)*.8+sin(a*16.+v*5.+uWhich)*.32)*v*v;
 ripple+=uOpen*sin(a*3.14159)*v*1.9;
 P+=X*uSide*(widthOf(s)*.79+sweep);P+=Y*(heightOf(s)*.12-down+ripple);
 P.z-=v*v*(9.+5.*uWhich)*broad;return P;
}
void main(){
 float a=position.x,v=position.y;vec3 P=wing(a,v);
 vec3 A=wing(min(1.,a+.002),v)-wing(max(0.,a-.002),v);
 vec3 B=wing(a,min(1.,v+.002))-wing(a,max(0.,v-.002));
 vec3 N=normalize(cross(A,B)+vec3(0.,.0001,0.));vec4 world=modelMatrix*vec4(P,1.);
 vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vS=vec4(a,v,max(0.,bone(.15+.22*uWhich).w),uWhich);
 gl_Position=projectionMatrix*viewMatrix*world;
}`
const FIN_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen,uApproach;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN);
 vec3 L=normalize(vec3(-.40,.83,-.62));
 float back=abs(dot(N,L));if(dot(N,V)<0.)N=-N;
 float d=distance(cameraPosition,vP),rim=pow(1.-min(1.,abs(dot(V,N))),2.);
 float v=vS.y,a=vS.x;
 // Veins curve and branch toward the edge; no bright barcode-like stripes.
 float warp=a+.034*sin(a*13.+v*7.)*v+.018*sin(v*14.+a*8.);
 float mainRay=pow(.5+.5*cos(warp*38.+v*v*5.),5.);
 float fork=pow(.5+.5*cos(warp*73.+9.*v+sin(a*13.)*2.),7.)*smoothstep(.44,.72,v);
 float rays=(mainRay*.37+fork*.19)*(1.-smoothstep(.76,1.,v));
 float root=1.-smoothstep(.02,.9,v),edge=smoothstep(.64,1.,v);
 float key=max(0.,dot(N,L));
 float warm=back*smoothstep(.25,.92,v)*(.38+.42*uOpen);
 vec3 c=vec3(.007,.024,.035)+vec3(.048,.125,.15)*(key*.72+.30*rim)*(.45+.55*root);
 c+=vec3(.23,.32,.27)*warm*.69;
 c+=vec3(.13,.14,.086)*back*edge*.18;
 c+=vec3(.075,.17,.17)*rays*(.37+.20*vS.z);
 c*=mix(.22,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-d*.009)),1.);
}`
const SHOAL_VERT=SPINE+`
attribute vec4 aSeed;
void main(){
 float s=fract(aSeed.x);vec3 P,X,Y;basis(s,P,X,Y);
 float az=aSeed.y*6.2831853+uT*.13,dist=8.5+9.*aSeed.z+5.*uOpen;
 P+=X*cos(az)*dist+Y*sin(az)*dist*.65;P.z+=sin(uT*.4+aSeed.w*6.2831853)*1.2;
 vec3 o=position*(.025+.047*aSeed.w)*vec3(.83,.73,1.2);
 vec4 world=modelMatrix*vec4(P+o,1.);vP=world.xyz;vN=normalize(position);
 vS=vec4(aSeed.w,0.,0.,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
const SHOAL_FRAG=`
varying vec3 vP,vN;varying vec4 vS;
void main(){
 float d=distance(vP,cameraPosition);
 if(d<8.)discard;
 vec3 V=normalize(cameraPosition-vP);float k=.58+.42*abs(dot(normalize(vN),V));
 vec3 c=mix(vec3(.30,.85,.78),vec3(1.05,.73,.38),vS.x*vS.x)*1.6*k;
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-d*.009)*smoothstep(8.,16.,d)),1.);
}`
function grid(THREE,along,across){
 const p=new Float32Array((along+1)*(across+1)*3),ix=new Uint16Array(along*across*6);let k=0
 for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){p[k++]=i/along;p[k++]=j/across;p[k++]=0}
 k=0
 for(let i=0;i<along;i++)for(let j=0;j<across;j++){
   const a=i*(across+1)+j,b=a+across+1
   ix[k++]=a;ix[k++]=b;ix[k++]=a+1;ix[k++]=b;ix[k++]=b+1;ix[k++]=a+1
 }
 const g=new THREE.BufferGeometry()
 g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setIndex(new THREE.BufferAttribute(ix,1));return g
}
export function create({THREE,quality,random,seed,width,height}){
 const scene=new THREE.Scene();scene.background=new THREE.Color(.0035,.008,.014)
 const eye=new THREE.PerspectiveCamera(48,width/height,.08,350),subject=new THREE.Group();scene.add(subject)
 const detail=Math.min(1,Math.max(.35,quality?.detail??1))
 const spine=Array.from({length:COUNT},()=>new THREE.Vector4())
 const uniforms={uSpine:{value:spine},uBreath:{value:0},uOpen:{value:0},uGather:{value:0},uT:{value:0},uApproach:{value:0}}
 const owned=[]
 function mesh(geometry,vertexShader,fragmentShader,extra={}){
   const material=new THREE.ShaderMaterial({uniforms:{...uniforms,...extra},vertexShader,fragmentShader,side:THREE.DoubleSide,toneMapped:false})
   const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;subject.add(object);owned.push(object);return object
 }
 mesh(grid(THREE,Math.round(176*detail),Math.round(84*detail)),BODY_VERT,BODY_FRAG)
 for(const side of [-1,1]){
   mesh(grid(THREE,20,48),EYE_VERT,EYE_FRAG,{uSide:{value:side}})
   mesh(grid(THREE,12,48),LID_VERT,LID_FRAG,{uSide:{value:side}})
 }
 // Faint large dark-field glow behind the first silhouette.
 const skyGeo=new THREE.SphereGeometry(185,36,20)
 const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,
   vertexShader:"varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
   fragmentShader:"varying vec3 v;void main(){vec3 q=normalize(v);float f=pow(max(0.,dot(q,normalize(vec3(-.65,.03,-.75)))),5.);gl_FragColor=vec4(vec3(.003,.006,.012)+vec3(.012,.026,.029)*f,1.);}"})
 const sky=new THREE.Mesh(skyGeo,skyMat);sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky)
 for(let i=0;i<2;i++)for(const side of [-1,1]){
   mesh(grid(THREE,Math.round(40*detail),Math.round(22*detail)),FIN_VERT,FIN_FRAG,{uSide:{value:side},uWhich:{value:i}})
 }
 const small=new THREE.IcosahedronGeometry(1,1),shoal=new THREE.InstancedBufferGeometry()
 shoal.setAttribute("position",small.getAttribute("position").clone());if(small.index)shoal.setIndex(small.index.clone());small.dispose()
 const amount=Math.round(128*detail),seeds=new Float32Array(amount*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=random()
 shoal.setAttribute("aSeed",new THREE.InstancedBufferAttribute(seeds,4));shoal.instanceCount=amount;mesh(shoal,SHOAL_VERT,SHOAL_FRAG)
 let wave=0,breath=0,open=0,gather=0,journey=0,turn=0,oldKick=0,oldRelease=false,releaseHold=0,sink=0
 const phase=(seed%997)*.027,target=new THREE.Vector3(),cameraTo=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0)
 for(let i=0;i<COUNT;i++){const s=i/(COUNT-1);spine[i].set(Math.sin(phase-s*5)*s*s*5,Math.sin(phase*.75-s*3)*s*1.3,26-96*s,0)}
 eye.position.set(110,18,100);target.set(0,0,-13);eye.lookAt(target)
 return {scene,eye,
   step({dt,music}){
     dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0))
     const level=clamp(music?.level),kick=clamp(music?.hitKick),release=clamp(music?.release),inhale=clamp(music?.gather),after=clamp(music?.after),quiet=clamp(music?.hush),again=release>.15
     if(again&&!oldRelease)releaseHold=1;oldRelease=again;releaseHold*=Math.exp(-dt*.20)
     gather+=(inhale-gather)*(1-Math.exp(-dt*2.6));breath+=(level-breath)*(1-Math.exp(-dt*1.5))
     open+=(Math.max(after*.9,releaseHold)-open)*(1-Math.exp(-dt*.72))
     // It is already small and distant at the first picture; never substitute a cut.
     journey=Math.min(1.7,journey+dt*(.065+.045*level+.023*gather))
     sink+=(Math.max(0,quiet-.35)*(1-releaseHold)-sink)*(1-Math.exp(-dt*.23))
     turn+=(open-turn)*(1-Math.exp(-dt*.50));wave+=dt*(.24+.11*breath)
     uniforms.uT.value=wave;uniforms.uBreath.value=breath;uniforms.uOpen.value=open;uniforms.uGather.value=gather
     // Each joint reads its predecessor's previous state. A kick travels down the flank.
     for(let i=COUNT-1;i>=0;i--){
       const p=spine[i],s=i/(COUNT-1)
       const desire=i===0?(kick>.16&&kick>oldKick+.025?kick:0):spine[i-1].w*.988
       p.w=Math.max(0,p.w+(desire-p.w)*(1-Math.exp(-dt*(i===0?18:11))))
       const bend=s*s*(4.8+3.6*open),x=Math.sin(phase+wave-s*5.3)*bend+Math.sin(s*Math.PI)*turn*7
       const y=Math.sin(phase*.75+wave*.68-s*3.1)*s*1.8-sink*(3+4*s)+open*s*Math.sin(s*4)*2
       const k=1-Math.exp(-dt*(5.8-3.2*s));p.x+=(x-p.x)*k;p.y+=(y-p.y)*k
     }
     oldKick=kick;subject.rotation.y=turn*.55
     // Approach, a passage beside the skin, and a wider view for the opened fins.
     const near=ease(.05,.79,journey),reveal=ease(.10,.84,open),portrait=clamp(1-eye.aspect)
     uniforms.uApproach.value=ease(.05,.62,near)
     const wallZ=-28+32*ease(.75,1.65,journey)
     const side=mix(mix(110,19.4,near),52+10*portrait,reveal)+sink*7
     const along=mix(mix(100,wallZ,near),58+13*portrait,reveal)
     const high=mix(mix(18,-3.5,near),-30,reveal)
     cameraTo.set(side,high,along).applyAxisAngle(Y,subject.rotation.y*.55)
     eye.position.lerp(cameraTo,1-Math.exp(-dt*.69))
     target.set(0,mix(-sink*3,1.6,reveal),mix(mix(-13,wallZ+15,near),-10,reveal)).applyAxisAngle(Y,subject.rotation.y)
     eye.lookAt(target)
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix()},
   dispose(){for(const o of owned){o.geometry.dispose();o.material.dispose();subject.remove(o)}scene.remove(subject);scene.remove(sky);skyGeo.dispose();skyMat.dispose();owned.length=0}
 }
}
