// An ancient travelling body. Its own small lights establish its scale.
export const about = {name:"leviathan", says:"The dark mountain above the dawn opens an ancient eye and lifts its vast sails into the light."}
const COUNT=40
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,k)=>a+(b-a)*k
const SPINE=`
uniform vec4 uSpine[40]; uniform float uBreath,uOpen,uGather,uT,uApproach,uGaze;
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
 float relief=-.38*exp(-pow(e*1.03,2.))+.05*exp(-pow(abs(e-1.15)*3.4,2.));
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
 vec3 L=normalize(vec3(-.94,.27,-.24));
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
 vec2 barn=vec2(s*83.,a*12.);vec2 bid=floor(barn),bv=fract(barn)-.5;
 float bseed=hash(bid);
 float stone=exp(-dot(bv*vec2(1.5,1.),bv*vec2(1.5,1.))*32.)*step(.88,bseed)*nearSkin*(1.-smoothstep(11.,25.,distance1));
 float H=(.105*groove+.065*mottles+.026*fine-.033*pores-.062*scar+.049*stone)*nearSkin;
 vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx);
 float det=dot(dx,r1);
 if(abs(det)>1e-7)N=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2));
 lit=max(0.,dot(N,L));
 float grain=(.67+.23*groove+.10*fine)*(.67+.56*mottles)-.25*pores-.15*scar;
 vec3 pigment=mix(vec3(.029,.075,.098),vec3(.28,.26,.18),belly);
 pigment=mix(pigment,pigment*vec3(.76,.88,1.12),.32*mottles);
 float sky=clamp(.5+.5*dot(N,normalize(vec3(.18,1.,-.2))),0.,1.);
 vec3 c=vec3(.005,.014,.022)+pigment*(.16+.78*lit*lit+.23*sky)*max(.15,grain);
 c+=vec3(.046,.043,.039)*stone*(.35+.42*sky);
 c+=vec3(.07,.16,.16)*rim*(.19+.35*lit);
 float dawnRim=rim*(.28+.72*max(0.,dot(N,L)))*smoothstep(-.22,.82,sin(a));
 c+=vec3(.25,.12,.055)*dawnRim*(.48+.57*uOpen);
 c+=vec3(.20,.095,.041)*rim*(.14+.86*max(0.,dot(N,L)))*uOpen*.28;
 c+=vec3(.32,.40,.37)*pow(max(dot(reflect(-L,N),V),0.),19.)*(.10+.038*mottles*nearSkin);
 c+=pigment*scar*.14*lit;
 // Small, soft subdermal sources: only the small local core reacts to a kick.
 float flank=abs(sin(a)),lane=min(min(abs(flank-.32),abs(flank-.57)),abs(flank-.76));
 float row=floor(flank*4.);
 float lantern=fract(s*46.+row*.5+.20*sin(s*19.+row*1.7))-.5;
 float d=length(vec2(lantern*3.1,lane*19.));
 float gate=smoothstep(.14,.22,s)*(1.-smoothstep(.79,.96,s))*smoothstep(3.,8.,distance1)*(1.-smoothstep(.35,1.1,length(fwidth(vec2(s*46.,a*10.)))));
 gate*=.32+.68*smoothstep(.22,.67,.5+.5*sin(s*51.+row*2.9));
 float core=exp(-d*d*40.)*gate,halo=exp(-d*d*13.)*.16*gate;
 c+=vec3(.40,.79,.68)*(core*(.42+.86*beat)+halo*(.31+.24*beat));
 // A recessed orbit, eyelid rolls, and folds. The cornea is a separate
 // curved surface whose depth is visible at oblique angles.
 float aa=min(abs(a),abs(abs(a)-3.14159265));
 float e=length(vec2((s-.103)*116.,aa*10.2));
 float orbit=1.-smoothstep(.48,1.30,e),lid=exp(-pow(abs(e-1.12)*3.5,2.));
 c=mix(c,vec3(.008,.018,.026),orbit*.58);
 c+=pigment*lid*(.05+.11*lit);
 c*=mix(.22,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance1*(.009-.0027*uOpen))),1.);
}`
const EYE_VERT=SPINE+`
uniform float uSide;
varying vec3 vT,vY;
void main(){
 // The final outer vertices lie on the same analytic skin as the body.
 // The curved cornea and its organic lid are a continuous patch, not a ring.
 float r=position.x,az=position.y*6.2831853;
 vec2 uv=vec2(cos(az),sin(az))*r*1.23;
 uv.y*=.84-.12*sin(az);
 uv.y-=.035*(1.-r*r)*smoothstep(0.,.45,uv.y);
 uv.x+=.065*uv.y*uv.y;
 float s=.103+uv.x*.82/96.;
 vec3 P,X,Y;basis(s,P,X,Y);vec3 Z=normalize(cross(X,Y));
 float a=asin(clamp(uv.y*.58/max(.01,heightOf(s)),-.92,.92));
 if(uSide<0.)a=3.14159265-a;
 float dr=r/.79,dome=sqrt(max(0.,1.-dr*dr));
 float ridge=.055*exp(-pow(abs(r-.80+.05*sin(az)+.013*sin(az*3.))*7.,2.));
 ridge+=.076*exp(-pow(abs(uv.y-.36-.045*sin(uv.x*3.))*8.,2.))*(1.-smoothstep(.60,1.02,abs(uv.x)));
 vec3 pt=skin(s,a)+X*uSide*(.024+.55*dome+ridge);
 vec3 N=normalize(X*uSide*(dome+.24)+Y*uv.y*.56-Z*uv.x*.49);
 vec4 world=modelMatrix*vec4(pt,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vT=normalize(mat3(modelMatrix)*(-Z));vY=normalize(mat3(modelMatrix)*Y);
 vS=vec4(uv,r,az);gl_Position=projectionMatrix*viewMatrix*world;
}`
const EYE_FRAG=`
varying vec3 vP,vN,vT,vY;varying vec4 vS;uniform float uOpen,uApproach,uGaze;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),L=normalize(vec3(-.94,.27,-.24));
 vec2 p=vS.xy/.92-.13*uGaze*vec2(dot(V,vT),dot(V,vY));
 float r=length(p*vec2(1.04,.94)),ang=atan(p.y,p.x+.00001);
 float fibre=.74+.17*sin(ang*23.+sin(ang*7.)*2.+r*12.)+.09*sin(ang*39.-r*13.+1.3*sin(ang*11.));
 float iris=smoothstep(.46,.52,r)*(1.-smoothstep(.73,.82,r)),pupil=1.-smoothstep(.47,.52,r);
 vec3 colour=mix(vec3(.098,.066,.038),vec3(.020,.039,.046),smoothstep(.52,.81,r));
 colour*=.85+.15*sin(r*19.+ang*2.);
 vec3 c=vec3(.004,.011,.018)+colour*iris*fibre;c=mix(c,vec3(.0018,.0035,.006),pupil);
 float cornea=pow(max(dot(reflect(-L,N),V),0.),24.);
 c+=vec3(.76,.90,.82)*cornea*.34;
 vec3 mirror=reflect(-V,N);float dawn=exp(-pow(abs(mirror.y-.075)*5.,2.))*(.23+.77*max(0.,dot(mirror,L)));
 vec2 d=p-vec2(-.18,.13),d2=p-vec2(.16,.19);
 float crescent=exp(-pow(abs(length(d)-.25)*16.,2.))*smoothstep(.04,.23,p.y)*exp(-pow(abs(p.x+.26)*6.,2.));
 float smallArc=exp(-pow(abs(length(d2)-.14)*22.,2.))*smoothstep(.12,.29,p.y)*exp(-pow(abs(p.x-.16)*9.,2.));
 float gleam=exp(-dot((p-vec2(-.24,.24))*vec2(1.1,1.7),(p-vec2(-.24,.24))*vec2(1.1,1.7))*90.);
 c+=vec3(.49,.29,.14)*dawn*crescent*.36+vec3(.47,.54,.54)*smallArc*.12+vec3(.54,.58,.55)*gleam*.17;
 float sunsetPin=exp(-dot((p-vec2(-.26,.12))*vec2(1.,2.5),(p-vec2(-.26,.12))*vec2(1.,2.5))*130.);
 c+=vec3(.21,.10,.035)*sunsetPin*(.45+.55*dawn);
 float key=max(0.,dot(N,L)),lid=smoothstep(.68,.98,vS.z);
 float upper=smoothstep(.25,.47,vS.y+.045*sin(vS.x*4.))*(1.-smoothstep(.83,1.1,abs(vS.x)));
 lid=max(lid,upper*.94);
 float organic=.87+.13*sin(vS.w*6.+vS.z*14.);
 vec3 skin=vec3(.010,.027,.035)+vec3(.022,.060,.060)*(.25+.75*key)*organic;
 float fold=exp(-pow(abs(vS.z-.80+.05*sin(vS.w)+.013*sin(vS.w*3.))*10.,2.));
 float brow=exp(-pow(abs(vS.y-.40+.045*sin(vS.x*4.))*10.,2.))*(1.-smoothstep(.62,1.04,abs(vS.x)));
 skin*=1.-.23*fold*(.7+.3*sin(vS.w))-.23*brow;c=mix(c,skin,lid);
 c*=mix(.25,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-distance(vP,cameraPosition)*.009)),1.);
}`
const FIN_VERT=SPINE+`
uniform float uSide,uWhich;
vec3 wing(float a,float v){
 float s=mix(.12+.46*uWhich,.69+.24*uWhich,a);vec3 P,X,Y;basis(s,P,X,Y);
 float broad=pow(max(.0001,sin(a*3.14159265)),.58)*(1.+.05*sin(a*17.+uWhich)*v*v*v);
 float reach=(10.5-4.3*uWhich)*(.09+3.11*uOpen)*(1.-.2*uGather);
 float sweep=v*reach*broad,down=(1.1+2.3*(1.-uOpen))*v*v*broad;
 float ripple=(sin(a*8.+uT*.55-v*3.)*.8+sin(a*16.+v*5.+uWhich)*.32)*v*v*(.2+.8*uOpen);
 ripple+=uOpen*sin(a*3.14159)*v*1.9;
 P+=X*uSide*(widthOf(s)*.79+sweep);P+=Y*(heightOf(s)*.12-down+ripple);
 P.z-=v*v*(9.+5.*uWhich)*broad*(.23+.77*uOpen);return P;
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
 vec3 L=normalize(vec3(-.94,.27,-.24));
 float back=abs(dot(N,L));if(dot(N,V)<0.)N=-N;
 float d=distance(cameraPosition,vP),rim=pow(1.-min(1.,abs(dot(V,N))),2.);
 float v=vS.y,a=vS.x;
 // Veins curve and branch toward the edge; no bright barcode-like stripes.
 float warp=a+.034*sin(a*13.+v*7.)*v+.018*sin(v*14.+a*8.);
 float mainRay=pow(.5+.5*cos(warp*38.+v*v*5.),5.);
 float fork=pow(.5+.5*cos(warp*73.+9.*v+sin(a*13.)*2.),7.)*smoothstep(.44,.72,v);
 float rays=(mainRay*.45+fork*.13)*(1.-smoothstep(.69,1.,v))*(.76+.24*sin(a*8.+v*3.));
 float root=1.-smoothstep(.02,.9,v),edge=smoothstep(.64,1.,v);
 float key=max(0.,dot(N,L));
 float warm=(.22+.78*back)*smoothstep(.20,.92,v)*(.34+.66*uOpen);
 vec3 c=vec3(.007,.024,.035)+vec3(.065,.15,.17)*(key*.67+.34*rim)*(.45+.55*root);
 c+=vec3(.30,.22,.13)*warm*1.06+vec3(.13,.10,.063)*warm*uOpen;
 c+=vec3(.24,.145,.075)*rays*(.12+.39*uOpen)*(.5+.5*back);
 c+=vec3(.38,.205,.088)*edge*(.18+.82*rim)*uOpen*.33;
 c+=vec3(.13,.14,.086)*back*edge*.13;
 c+=vec3(.075,.17,.17)*rays*(.29+.16*vS.z);
 c*=mix(.22,1.,uApproach);
 gl_FragColor=vec4(mix(vec3(.0035,.008,.014),c,exp(-d*(.009-.0035*uOpen))),1.);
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
 const scene=new THREE.Scene();scene.background=new THREE.Color(.009,.010,.024)
 const eye=new THREE.PerspectiveCamera(48,width/height,.08,1300),subject=new THREE.Group();scene.add(subject)
 const detail=Math.min(1,Math.max(.35,quality?.detail??1))
 const spine=Array.from({length:COUNT},()=>new THREE.Vector4())
 const uniforms={uSpine:{value:spine},uBreath:{value:0},uOpen:{value:0},uGather:{value:0},uT:{value:0},uApproach:{value:0},uGaze:{value:0},uBody:{value:new THREE.Vector3()},uTurn:{value:0},uDawn:{value:0}}
 const owned=[]
 function mesh(geometry,vertexShader,fragmentShader,extra={}){
   const material=new THREE.ShaderMaterial({uniforms:{...uniforms,...extra},vertexShader,fragmentShader,side:THREE.DoubleSide,toneMapped:false})
   const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;subject.add(object);owned.push(object);return object
 }
 mesh(grid(THREE,Math.round(176*detail),Math.round(84*detail)),BODY_VERT,BODY_FRAG)
 for(const side of [-1,1]){
   mesh(grid(THREE,32,64),EYE_VERT,EYE_FRAG,{uSide:{value:side}})
 }
 // A single low dawn. Its broad apricot belt survives the quiet, with no
 // stars or extra sources competing against the living ridge.
 const skyGeo=new THREE.SphereGeometry(650,48,24)
 const skyMat=new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,toneMapped:false,
   vertexShader:"varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
   fragmentShader:`varying vec3 v;uniform float uDawn;void main(){
     vec3 q=normalize(v),D=normalize(vec3(-.96,.065,-.23));
     float low=exp(-abs(q.y-.04)*5.2),facing=pow(max(0.,dot(q,D)),3.);
     vec3 high=mix(vec3(.033,.033,.073),vec3(.012,.017,.040),smoothstep(.0,.75,q.y));
     vec3 apricot=mix(vec3(.17,.075,.049),vec3(.28,.135,.076),uDawn*.56);
     vec3 c=high+apricot*low*(.30+.70*facing);
     c+=vec3(.17,.059,.043)*exp(-pow(abs(q.y-.10)*10.,2.))*facing*.24;
     gl_FragColor=vec4(c,1.);
   }`})
 const sky=new THREE.Mesh(skyGeo,skyMat);sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky)
 // A quiet dream-land far below, with one fine winding river. A soft
 // shadow follows the enormous animal instead of pulsing with the drums.
 const landGeo=new THREE.PlaneGeometry(2200,2200,1,1)
 const landMat=new THREE.ShaderMaterial({uniforms,toneMapped:false,
   vertexShader:"varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
   fragmentShader:`varying vec3 vP;uniform vec3 uBody;uniform float uTurn,uDawn;
     void main(){
       float dist=distance(cameraPosition,vP);vec2 p=vP.xz;
       float wave=.5+.5*sin(p.x*.028+p.y*.019+1.3*sin(p.y*.023));
       vec3 c=mix(vec3(.008,.012,.025),vec3(.019,.021,.039),wave*.53);
       float river=38.*sin(p.y*.007)+16.*sin(p.y*.018+.8);
       float w=1.15+.65*sin(p.y*.013)*sin(p.y*.013),r=abs(p.x-river);
       float line=1.-smoothstep(w,w+max(.8,fwidth(r)),r);
       vec3 water=mix(vec3(.021,.026,.046),vec3(.12,.071,.048),.32+.38*uDawn);
       c=mix(c,water,line*.82);
       vec2 a=p-uBody.xz;float sn=sin(uTurn),cs=cos(uTurn);
       a=mat2(cs,-sn,sn,cs)*a;
       float height=max(1.,uBody.y+35.),shade=exp(-pow(abs(a.x)/(18.+height*.18),2.)-pow(abs(a.y+19.)/(48.+height*.22),2.));
       c*=1.-shade*.27;
       float haze=1.-exp(-dist*.0027);
       c=mix(c,vec3(.033,.029,.050),haze*.85);
       gl_FragColor=vec4(c,1.);
     }`})
 const land=new THREE.Mesh(landGeo,landMat);land.rotation.x=-Math.PI/2;land.position.y=-35;scene.add(land)
 for(let i=0;i<2;i++)for(const side of [-1,1]){
   mesh(grid(THREE,Math.round(40*detail),Math.round(22*detail)),FIN_VERT,FIN_FRAG,{uSide:{value:side},uWhich:{value:i}})
 }
 const small=new THREE.IcosahedronGeometry(1,1),shoal=new THREE.InstancedBufferGeometry()
 shoal.setAttribute("position",small.getAttribute("position").clone());if(small.index)shoal.setIndex(small.index.clone());small.dispose()
 const amount=Math.max(20,Math.round(34*detail)),seeds=new Float32Array(amount*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=random()
 shoal.setAttribute("aSeed",new THREE.InstancedBufferAttribute(seeds,4));shoal.instanceCount=amount;mesh(shoal,SHOAL_VERT,SHOAL_FRAG)
 let wave=0,breath=0,open=0,gather=0,journey=0,turn=0,oldKick=0,oldRelease=false,releaseAge=-1,sink=0
 const phase=(seed%997)*.027,target=new THREE.Vector3(),cameraTo=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0)
 for(let i=0;i<COUNT;i++){const s=i/(COUNT-1);spine[i].set(Math.sin(phase-s*5)*s*s*5,Math.sin(phase*.75-s*3)*s*1.3,26-96*s,0)}
 eye.position.set(265,-4,380);target.set(0,-9,-18);eye.lookAt(target);sky.position.copy(eye.position)
 return {scene,eye,
   step({dt,music}){
     dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0))
     const level=clamp(music?.level),kick=clamp(music?.hitKick),release=clamp(music?.release),inhale=clamp(music?.gather),after=clamp(music?.after),quiet=clamp(music?.hush),again=release>.15
     if(again&&!oldRelease&&releaseAge<0)releaseAge=0;oldRelease=again
     if(releaseAge>=0)releaseAge+=dt
     gather+=(inhale-gather)*(1-Math.exp(-dt*2.6));breath+=(level-breath)*(1-Math.exp(-dt*1.5))
     const finWant=releaseAge<0?0:ease(3.5,6.4,releaseAge)*(1-ease(11.,15.,releaseAge))
     open+=(finWant-open)*(1-Math.exp(-dt*.95))
     // It is already small and distant at the first picture; never substitute a cut.
     journey=Math.min(1.7,journey+dt*(.053+.052*level+.028*gather))
     sink+=(Math.max(0,quiet-.35)-sink)*(1-Math.exp(-dt*.23))
     turn+=(open-turn)*(1-Math.exp(-dt*.50));wave+=dt*(.22+.10*breath)
     const focus=releaseAge<0?gather*.25:ease(0,.65,releaseAge)*(1-ease(3.5,5.0,releaseAge))
     const flight=releaseAge<0?0:ease(3.5,11.,releaseAge)
     const away=Math.pow(flight,2.6)+(releaseAge<0?0:Math.min(.34,Math.max(0,releaseAge-11)*.036))
     uniforms.uT.value=wave;uniforms.uBreath.value=breath;uniforms.uOpen.value=open;uniforms.uGather.value=gather;uniforms.uGaze.value=focus
     uniforms.uDawn.value=.32*breath+.68*flight
     // Each joint reads its predecessor's previous state. A kick travels down the flank.
     for(let i=COUNT-1;i>=0;i--){
       const p=spine[i],s=i/(COUNT-1)
       const desire=i===0?(kick>.16&&kick>oldKick+.025?kick:0):spine[i-1].w*.988
       p.w=Math.max(0,p.w+(desire-p.w)*(1-Math.exp(-dt*(i===0?18:11))))
       const bend=s*s*(4.8+3.6*open),x=Math.sin(phase+wave-s*5.3)*bend+Math.sin(s*Math.PI)*turn*7
       const y=Math.sin(phase*.75+wave*.68-s*3.1)*s*1.8-sink*(3+4*s)+open*s*Math.sin(s*4)*2
       const k=1-Math.exp(-dt*(5.8-3.2*s));p.x+=(x-p.x)*k;p.y+=(y-p.y)*k
     }
     oldKick=kick
     subject.rotation.y=turn*1.04+focus*.055
     subject.position.set(-94*away,35*flight+6*Math.max(0,away-1),-31*away)
     uniforms.uBody.value.copy(subject.position);uniforms.uTurn.value=subject.rotation.y
     // A long, low ridge turns into a cliff. At the release the eye stays
     // in the upper picture for three seconds before the fins carry it away.
     const near=ease(.045,.94,journey),portrait=clamp(1-eye.aspect),wing=releaseAge<0?0:ease(3.5,6.7,releaseAge)
     uniforms.uApproach.value=ease(.035,.65,near)
     const wallZ=-35+46*ease(.77,1.65,journey)
     let side=mix(265,15.0-2.8*gather,near),along=mix(380,wallZ,near),high=mix(-4,-2.2,near)
     const centreX=spine[4].x+6.25,centreY=spine[4].y
     side=mix(side,centreX+4.75,focus);along=mix(along,16.12,focus);high=mix(high,centreY-.92,focus)
     side=mix(side,48+14*portrait,wing);along=mix(along,96+26*portrait,wing);high=mix(high,-28,wing)
     cameraTo.set(side,high,along).applyAxisAngle(Y,subject.rotation.y*(.65-.50*wing)).addScaledVector(subject.position,.13)
     eye.position.lerp(cameraTo,1-Math.exp(-dt*(focus>.3?2.1:.68+.55*wing)))
     let tx=mix(0,centreX,focus),ty=mix(-9,-1.25,near),tz=mix(-18,wallZ+9,near)
     ty=mix(ty,centreY-.34,focus);tz=mix(tz,16.12,focus);tx=mix(tx,-2.5,wing);ty=mix(ty,-8,wing);tz=mix(tz,-17,wing)
     target.set(tx,ty,tz).applyAxisAngle(Y,subject.rotation.y).add(subject.position);eye.lookAt(target)
     sky.position.copy(eye.position)
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix()},
   dispose(){for(const o of owned){o.geometry.dispose();o.material.dispose();subject.remove(o)}scene.remove(subject);scene.remove(sky);scene.remove(land);skyGeo.dispose();skyMat.dispose();landGeo.dispose();landMat.dispose();owned.length=0}
 }
}
