// An ancient travelling body. Its own small lights establish its scale.
export const about = {name:"leviathan", says:"A wall of living pearl passes us, then turns and unfolds into an animal as long as a street."}
const COUNT=40
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,k)=>a+(b-a)*k
const SPINE=`
uniform vec4 uSpine[40]; uniform float uBreath,uOpen,uGather,uT;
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
float eyeD(float s,float a){return length(vec2((s-.103)*37.,min(abs(a),abs(abs(a)-3.14159265))*1.4));}
vec3 skin(float s,float a){
 vec3 P,X,Y;basis(s,P,X,Y);
 float breathe=1.+uBreath*.075*sin(3.14159265*s);
 float fold=.028*sin(a*5.+s*9.)*sin(a*2.+.4);
 float relief=.28*exp(-pow(eyeD(s,a)*1.75,2.));
 return P+X*cos(a)*(widthOf(s)*breathe*(1.+fold)+relief)+Y*sin(a)*(heightOf(s)*breathe+relief*.6);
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
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen;
void main(){
 float s=vS.x,a=vS.y,beat=vS.z;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);
 if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.35,.88,.37));
 float facing=abs(dot(N,V)),rim=pow(1.-min(1.,facing),2.5),lit=max(0.,dot(N,L));
 float folds=.5+.5*sin(s*86.+sin(a*2.)*3.+.4*sin(s*37.));
 float fine=.5+.5*sin(a*17.+s*148.+sin(s*32.)*.8);
 float nacre=.72+.23*folds+.05*fine;
 vec3 c=mix(vec3(.009,.025,.040),vec3(.13,.29,.32),lit*lit)*nacre;
 c+=vec3(.09,.20,.22)*rim*(.45+.5*lit);
 c+=vec3(.14,.31,.29)*pow(max(dot(reflect(-L,N),V),0.),24.)*.5;
 // Subdermal lamps in two anatomical rows, not scattered sparks.
 float flank=abs(sin(a)),lane=min(abs(flank-.36),abs(flank-.67));
 float lantern=fract(s*36.+floor(flank*3.)*.5)-.5;
 float d=length(vec2(lantern*2.1,lane*9.));
 float gate=smoothstep(.14,.22,s)*(1.-smoothstep(.79,.96,s));
 float core=(1.-smoothstep(.11,.28,d))*gate,halo=exp(-d*d*9.)*.24*gate;
 vec3 fire=mix(vec3(.36,.82,.76),vec3(1.10,.53,.18),.25*uOpen);
 c+=fire*(core*(1.05+1.75*beat)+halo*(.35+.65*beat));
 // Recessed eye: socket, mineral iris, dark pupil and reflected highlight.
 float aa=min(abs(a),abs(abs(a)-3.14159265));
 vec2 e=vec2((s-.103)*37.,aa*1.4);float r=length(e);
 float socket=1.-smoothstep(.68,.96,r),pupil=1.-smoothstep(.20,.28,r);
 float ring=smoothstep(.19,.35,r)*(1.-smoothstep(.49,.68,r));
 float streak=.62+.38*sin(atan(e.y,e.x+.000001)*24.+r*20.);
 vec3 E=vec3(.004,.012,.017)+vec3(.30,.13,.053)*ring*streak;
 E+=vec3(.32,.62,.70)*exp(-dot(e-vec2(-.20,.16),e-vec2(-.20,.16))*92.);
 E=mix(E,vec3(.002,.005,.009),pupil*.95);c=mix(c,E,socket);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance(vP,cameraPosition)*.009)),1.);
}`
const FIN_VERT=SPINE+`
uniform float uSide,uWhich;
vec3 wing(float a,float v){
 float s=mix(.15+.22*uWhich,.43+.19*uWhich,a);vec3 P,X,Y;basis(s,P,X,Y);
 float broad=pow(max(.0001,sin(a*3.14159265)),.72);
 float reach=(7.5-1.4*uWhich)*(1.+1.65*uOpen)*(1.-.2*uGather);
 float sweep=v*reach*broad,down=(1.9+2.3*(1.-uOpen))*v*v*broad;
 float ripple=sin(a*10.+uT*.95-v*2.)*.9*v*v;
 P+=X*uSide*(widthOf(s)*.79+sweep);P+=Y*(heightOf(s)*.12-down+ripple);
 P.z-=v*v*(3.+4.*uWhich)*broad;return P;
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
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 float d=distance(cameraPosition,vP),rim=pow(1.-min(1.,abs(dot(V,N))),2.);
 float v=vS.y,a=vS.x,ray=pow(.5+.5*cos(a*70.+7.*v*v),11.);
 float root=1.-smoothstep(.02,.9,v),edge=smoothstep(.79,1.,v);
 float key=.45+.55*max(0.,dot(N,normalize(vec3(-.35,.88,.37))));
 vec3 c=vec3(.018,.055,.072)+vec3(.095,.23,.25)*key*(root*.35+.65*rim);
 c+=vec3(.15,.31,.28)*edge*(.25+.55*uOpen);
 c+=vec3(.30,.75,.65)*ray*root*(.27+.35*vS.z+.35*uOpen);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-d*.009)),1.);
}`
const SHOAL_VERT=SPINE+`
attribute vec4 aSeed;
void main(){
 float s=fract(aSeed.x);vec3 P,X,Y;basis(s,P,X,Y);
 float az=aSeed.y*6.2831853+uT*.13,dist=8.5+9.*aSeed.z+5.*uOpen;
 P+=X*cos(az)*dist+Y*sin(az)*dist*.65;P.z+=sin(uT*.4+aSeed.w*6.2831853)*1.2;
 vec3 o=position*(.07+.10*aSeed.w)*vec3(.7,.6,2.);
 vec4 world=modelMatrix*vec4(P+o,1.);vP=world.xyz;vN=normalize(position);
 vS=vec4(aSeed.w,0.,0.,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
const SHOAL_FRAG=`
varying vec3 vP,vN;varying vec4 vS;
void main(){
 vec3 V=normalize(cameraPosition-vP);float k=.58+.42*abs(dot(normalize(vN),V));
 vec3 c=mix(vec3(.30,.95,.93),vec3(1.6,.92,.33),vS.x*vS.x)*1.75*k;
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance(vP,cameraPosition)*.009)),1.);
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
 const uniforms={uSpine:{value:spine},uBreath:{value:0},uOpen:{value:0},uGather:{value:0},uT:{value:0}}
 const owned=[]
 function mesh(geometry,vertexShader,fragmentShader,extra={}){
   const material=new THREE.ShaderMaterial({uniforms:{...uniforms,...extra},vertexShader,fragmentShader,side:THREE.DoubleSide,toneMapped:false})
   const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;subject.add(object);owned.push(object);return object
 }
 mesh(grid(THREE,Math.round(112*detail),Math.round(56*detail)),BODY_VERT,BODY_FRAG)
 for(let i=0;i<3;i++)for(const side of [-1,1]){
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
     open+=(Math.max(after*.9,releaseHold)-open)*(1-Math.exp(-dt*1.7))
     // It is already small and distant at the first picture; never substitute a cut.
     journey=Math.min(1,journey+dt*(.027+.051*level+.031*gather))
     sink+=(Math.max(0,quiet-.35)*(1-releaseHold)-sink)*(1-Math.exp(-dt*.23))
     turn+=(open-turn)*(1-Math.exp(-dt*.65));wave+=dt*(.31+.17*breath)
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
     const near=ease(.06,.88,journey),reveal=ease(.12,.90,open),portrait=clamp(1-eye.aspect)
     const side=mix(110,10.8,near)+reveal*(21+portrait*12)+sink*7
     const along=mix(100,-16,near)+reveal*42,high=mix(18,3.4,near)+reveal*(7+portrait*4)
     cameraTo.set(side,high,along).applyAxisAngle(Y,subject.rotation.y*.72);eye.position.lerp(cameraTo,1-Math.exp(-dt*.82))
     target.set(0,-sink*3,mix(-13,-9,near)+17*reveal).applyAxisAngle(Y,subject.rotation.y);eye.lookAt(target)
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix()},
   dispose(){for(const o of owned){o.geometry.dispose();o.material.dispose();subject.remove(o)}scene.remove(subject);owned.length=0}
 }
}
