// A country whose sleeping hills are one living body. All coordinates are world space.
export const about = {name: "sleeper", says: "the horizon opened an eye and looked at me kindly"}
const LAND = `
uniform float uOpen,uLift,uBreath,uWorld,uSeed;
const vec3 SUN=vec3(-.429,.102,-.8974);
const vec3 NIGHT=vec3(.006,.014,.028);
const vec3 HAZE=vec3(.068,.107,.148);
float sq(float x){return x*x;}
float cell(vec2 p){vec3 k=fract(p.xyx*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+vec2(1.,1.)),f.x),f.y);}
vec2 eyeQ(vec2 xz){return (xz-vec2(-2.,13.))/vec2(19.,15.);}
float aperture(vec2 q){return abs(q.y)/max(.025,(.035+1.04*uOpen)*sqrt(max(1.-q.x*q.x,0.))*(q.y>0. ? .88 : 1.05));}
float wet(vec2 q){return (1.-smoothstep(.88,1.,abs(q.x)))*(1.-smoothstep(.85,1.,aperture(q)))*smoothstep(.035,.17,uOpen);}
float riverAt(float z){return 40.+11.*sin(z*.058)+3.4*sin(z*.135);}
float hill(vec2 p){
 float longHill=exp(-sq(p.x/52.)-sq((p.y+7.)/41.));
 float back=exp(-sq(p.x/92.)-sq((p.y+66.)/49.));
 float nearHill=exp(-sq((p.x+39.)/25.)-sq((p.y-48.)/24.));
 float roll=2.1*sin(p.x*.032+p.y*.026+uSeed+.6*field(p*.043))+1.5*cos(p.y*.049-p.x*.034+.8*field(p*.035+2.))+2.3*(field(p*.075)-.5);
 // Beyond the sleeper, overlapping ridges rise in different places, visible against dusk.
 float ridge1=40.*exp(-sq((p.y+137.+9.*sin(p.x*.026))/23.))*exp(-sq((p.x-26.)/114.));
 float ridge2=57.*exp(-sq((p.y+219.+15.*cos(p.x*.021))/34.))*exp(-sq((p.x+37.)/152.));
 float brow=exp(-sq((p.x+6.)/43.)-sq((p.y+23.)/22.));float cheek=exp(-sq((p.x-24.)/29.)-sq((p.y+1.)/24.));float shoulder=exp(-sq((p.x-58.)/64.)-sq((p.y+74.)/35.));
 float channel=exp(-sq((p.x-riverAt(p.y))/3.4))*smoothstep(-166.,-147.,p.y)*(1.-smoothstep(-56.,-36.,p.y));
 float body=-7.+roll+longHill*(19.+uBreath*2.2)+back*(26.+uLift*12.+uBreath*2.6)+nearHill*9.+ridge1+ridge2+uLift*(brow*15.+cheek*7.+shoulder*26.)-channel*2.9;
 vec2 q=eyeQ(p);float seam=exp(-sq(q.y*18.))*max(0.,1.-sq(q.x));float lens=sqrt(max(0.,1.-sq(q.x)-sq(q.y)));
 // The eyelids are sculpted into the same elevation field, with a curved cornea between them.
 float open=wet(q),rim=exp(-sq((aperture(q)-1.)*3.5))*max(0.,1.-sq(q.x))*uOpen;
 // The globe rises from the same local slope. A separate absolute height did not
 // follow the lifting brow and made a steep step at its boundary.
 return body-seam*1.35*(1.-uOpen)+rim*(2.35+1.65*(1.-smoothstep(-.30,.20,q.y)))+open*(5.8*lens-2.45-q.y*2.5);
}
float mist(vec3 p){
 float lane=.65+.35*sin(p.x*.045+p.z*.039+sin(p.z*.06)*1.2-uWorld*.13);
 float lower=exp(-sq((p.y-3.5-2.9*sin(p.x*.042+p.z*.031-uWorld*.09))/4.1));
 float mid=exp(-sq((p.y-16.-3.6*sin(p.x*.028-p.z*.013-uWorld*.06))/4.8))*.65;
 float far=exp(-sq((p.y-31.-4.*sin(p.x*.02+p.z*.013-uWorld*.043))/8.))*.45;
 return clamp(lane*max(lower,max(mid*smoothstep(55.,155.,-p.z),far*smoothstep(130.,220.,-p.z))),0.,1.);
}
vec3 air(vec3 c,vec3 p,float d){
 float depth=1.-exp(-d*.0061);float m=mist(p)*(1.-exp(-d*.022))*.73;
 float side=smoothstep(-70.,80.,p.x);
 vec3 hue=mix(vec3(.24,.17,.12),HAZE,side*.72+.18);
 hue=mix(hue,vec3(.095,.145,.21),smoothstep(135.,335.,d)*.74);
 return mix(mix(c,hue,depth*.78),hue*1.18,m);
}
float silverCloud(vec3 d){return exp(-sq((d.y-.43-.022*sin(d.x*7.))/.046))*exp(-sq((d.x+.41)/.29));}
vec3 sky(vec3 d){
 float h=max(0.,d.y),g=clamp(dot(d,SUN),0.,1.);
 vec3 c=mix(vec3(.18,.115,.084),vec3(.020,.049,.099),smoothstep(0.,.18,h));
 c+=vec3(.21,.10,.036)*pow(g,32.);
 // Actual long layered clouds in angular world coordinates. Light catches the underside.
 float x=d.x*13.+uWorld*.012;
 float warp=field(vec2(x*.35,h*11.)+uSeed)*.035;
 float band1=exp(-sq((h-.061-warp)/.017));
 float band2=exp(-sq((h-.120+.45*warp)/.025));
 float band3=exp(-sq((h-.275-warp)/.065))+exp(-sq((h-.746-warp)/.075))*.65;
 float pattern=field(vec2(x*.75,h*63.)+uSeed);
 float cloud=clamp((band1*.85+band2*.75+band3)*smoothstep(.18,.69,pattern),0.,1.);
 vec3 shade=mix(vec3(.056,.073,.104),vec3(.30,.20,.135),pow(g,10.));
 c=mix(c,shade,cloud*.87);
 float underside=exp(-sq((h-.044-warp)/.005))+exp(-sq((h-.096+.45*warp)/.009))+exp(-sq((h-.217-warp)/.016));
 c+=vec3(.36,.225,.115)*underside*pow(g,9.)*smoothstep(.28,.72,pattern);
 float disc=smoothstep(.99975,.99991,g);
 c+=vec3(4.8,3.4,1.65)*disc+vec3(.22,.115,.038)*pow(g,90.);
 // A long illuminated cloud high above the visible skyline, reflected in the eye.
 c+=vec3(.49,.43,.35)*silverCloud(d);
 return c;
}
`
const SKYV=`varying vec2 vUV;void main(){vUV=position.xy;gl_Position=vec4(position.xy,1.,1.);}`
const SKYF=LAND+`varying vec2 vUV;uniform vec3 uForward,uRight,uUp;uniform float uAspect;
void main(){vec3 d=normalize(uForward+.4663*(vUV.x*uAspect*uRight+vUV.y*uUp));gl_FragColor=vec4(sky(d),1.);}`
const GROUNDV=LAND+`varying vec3 vP,vNormal;void main(){vec2 p=vec2(position.x,-position.y);float h=hill(p),e=.62;float dx=hill(p+vec2(e,0.))-hill(p-vec2(e,0.)),dz=hill(p+vec2(0.,e))-hill(p-vec2(0.,e));vNormal=normalize(vec3(-dx,2.*e,-dz));vP=vec3(p.x,h,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const GROUNDF=LAND+`varying vec3 vP,vNormal;uniform vec2 uGaze;
void main(){
 vec3 n=normalize(vNormal);vec3 view=normalize(cameraPosition-vP);
 float d=length(cameraPosition-vP),sun=max(dot(n,SUN),0.);
 vec2 p=vP.xz;float broad=field(p*.085+uSeed);float grain=field(p*.38+vec2(broad*1.6,-broad*1.4));
 float fine=field(p*2.3+grain*1.7);float finer=1.-smoothstep(.35,1.35,length(fwidth(p)));
 // Broad, dark green slopes rise into pale dry grass, rather than dark soil blotches.
 float grass=smoothstep(.12,.90,broad*.65+grain*.35);
 vec3 soil=mix(vec3(.027,.079,.071),vec3(.17,.205,.092),grass);
 float stone=smoothstep(.82,.96,grain)*smoothstep(.38,.85,broad);
 soil=mix(soil,vec3(.19,.19,.15),stone*.34);
 soil*=.92+.11*grain+.125*finer*(fine-.5);
 // True low-angle cast shade: terrain ahead on the sun ray can block both slopes and rim.
 float shade1=hill(p+SUN.xz*18.)-vP.y-SUN.y*18.;
 float shade2=hill(p+SUN.xz*43.)-vP.y-SUN.y*43.;
 float inLight=1.-smoothstep(-.40,2.4,max(shade1,shade2));
 float rake=smoothstep(-.035,.27,dot(n,SUN))*(.30+.70*inLight);
 float crest=smoothstep(2.,22.,vP.y)*smoothstep(.03,.22,-n.x);
 vec3 c=soil*(vec3(.28,.46,.57)+rake*vec3(2.90,1.66,.71))+vec3(.012,.024,.033)*(1.-rake)+vec3(.15,.080,.022)*crest*(.2+.8*inLight);
 // A winding water thread catches light far down the valley; it is not another eye.
 float riverX=riverAt(p.y);
 float river=(1.-smoothstep(.25,.66,abs(p.x-riverX)))*smoothstep(-162.,-145.,p.y)*(1.-smoothstep(-56.,-36.,p.y));
 c=mix(c,vec3(.041,.085,.105)+vec3(.16,.12,.075)*rake,river*.75);
 vec2 q=eyeQ(vP.xz);float w=wet(q),a=aperture(q);
 float seam=exp(-sq(q.y*25.))*max(0.,1.-sq(q.x))*(1.-uOpen);
 c*=1.-.48*seam;
 float pool=(1.-smoothstep(.64,1.,length(q*vec2(1.,3.1))))*(1.-smoothstep(.07,.36,uOpen));
 vec3 poolMirror=sky(reflect(-view,n));
 c=mix(c,vec3(.025,.060,.071)+poolMirror*.38,pool*.82);
 float lip=exp(-sq((a-1.09)*4.8))*max(0.,1.-sq(q.x))*uOpen;
 // The cliff-lid is the very same terrain and light, with a gentle warm, mineral edge.
 c=mix(c,c*vec3(1.52,.87,.65)+vec3(.036,.014,.009)*rake,lip*.74);
 if(w>0.){
   // The iris is behind the clear corneal dome: refraction moves its apparent position.
   // Keep the curvature coherent with the continuous slope. A separate analytic
   // normal over the aperture's hard edge exaggerated the upper eyelid.
   vec3 cn=normalize(n+vec3(q.x*.23,.12,q.y*.32));if(dot(cn,view)<0.)cn=-cn;
   vec3 through=refract(-view,cn,.745);
   vec2 e=q-uGaze+through.xz*.065;
   float r=length(e*vec2(1.20,1.02)),theta=atan(e.y,e.x+1e-6);
   float fibre=.53+.23*sin(theta*31.+r*8.+1.9*sin(theta*9.-r*7.))+.12*sin(theta*53.-r*19.+sin(theta*19.))+.07*sin(theta*17.+r*24.);
   float stain=field(e*7.5+uSeed);float ring=.5+.5*sin(r*17.+stain*5.+sin(theta*5.));
   float pupil=mix(.43,.245,uOpen);
   float iris=smoothstep(pupil-.025,pupil+.028,r)*(1.-smoothstep(.72,.85,r));
   vec3 amber=mix(vec3(.018,.007,.004),vec3(.34,.15,.037),pow(clamp(fibre*.77+stain*.23,0.,1.),1.7));
   amber*=.46+.54*ring;amber+=vec3(.095,.048,.008)*fibre*fibre*smoothstep(.29,.47,r);
   vec3 pigment=mix(vec3(.16,.19,.17),amber,iris);
   pigment*=1.-.60*exp(-sq((r-pupil-.012)/.041));
   pigment=mix(pigment,vec3(.0015,.003,.006),1.-smoothstep(pupil-.018,pupil+.025,r));
   pigment*=1.-.65*smoothstep(.70,.88,r)*(1.-smoothstep(.89,.99,r));
   float nv=clamp(dot(cn,view),0.,1.),f=.072+.49*pow(1.-nv,5.);
   vec3 reflected=reflect(-view,cn);
   // Reflection of the same actual sky and distant ridge silhouettes in the curved front.
   float ridge=.065+.033*sin(reflected.x*8.)+.018*sin(reflected.x*19.);
   vec3 mirror=sky(reflected)*mix(.14,1.,smoothstep(ridge-.018,ridge+.018,reflected.y));
   // A bright strip of high cloud is stretched into an arc by the curved cornea.
   float cloudReflection=silverCloud(reflected)*exp(-sq((q.x+.28)/.37)-sq((q.y+.28)/.18));
   mirror+=vec3(.16,.17,.18)*cloudReflection;mirror=min(mirror,vec3(.66,.64,.61));
   float sunRay=clamp(dot(reflected,SUN),0.,1.);
   float lidShadow=1.-.83*smoothstep(.12,.96,a)*(.39+.61*(1.-smoothstep(-.25,.30,q.y)));
   vec3 lake=pigment*(vec3(.23,.25,.26)+vec3(1.17,.76,.44)*max(0.,dot(cn,SUN)))*lidShadow*(1.-f)+mirror*f*(.72+.28*lidShadow);
   lake+=vec3(.18,.19,.20)*cloudReflection*lidShadow;
   // A small curved image of the high cloud on the convex film, blurred at its
   // edges. The reflected-direction term keeps its colour tied to the sky.
   float arcY=q.y+.29+.38*sq(q.x+.31);
   float reflectedCloud=exp(-sq((q.x+.31)/.23)-sq(arcY/.080));
   float cloudyShoulder=exp(-sq((q.x+.31)/.31)-sq(arcY/.13));
   float cloudPower=.57+.43*silverCloud(reflected);
   lake+=vec3(.39,.38,.33)*reflectedCloud*cloudPower*lidShadow+vec3(.07,.09,.11)*cloudyShoulder*lidShadow;
   // Two small reflected sky openings, restrained relative to the broad soft image.
   float point1=exp(-sq((q.x+.365)/.027)-sq((q.y+.325)/.022));
   float point2=exp(-sq((q.x+.19)/.022)-sq((q.y+.267)/.017));
   lake+=(vec3(.73,.54,.31)*point1+vec3(.28,.31,.32)*point2)*lidShadow;
   float smallGlint=exp(-sq((q.x+.28)/.33)-sq((q.y+.27)/.25));
   lake+=vec3(1.3,.74,.28)*pow(sunRay,180.)*smallGlint*lidShadow;
   float wetLip=smoothstep(.84,.96,a)*(1.-smoothstep(.97,1.,a));
   float nearLid=smoothstep(.12,.48,q.y)*(1.-smoothstep(.83,1.,q.y));
   vec3 wetLine=vec3(.085,.040,.020)+mirror*(.15+.25*nearLid)+vec3(.42,.24,.09)*pow(sunRay,20.)+vec3(.086,.104,.11)*nearLid;
   lake=mix(lake,wetLine,wetLip*.86);
   c=mix(c,lake,w);
 }
 c=air(c,vP,d);gl_FragColor=vec4(c,1.);
}`
const TREEV=LAND+`attribute vec4 aRoot; varying vec3 vP; varying float vShade;
void main(){vec2 p=aRoot.xy;float s=aRoot.z;float phase=abs(aRoot.w);
 if(aRoot.w<0.){float x=(p.x+2.)/19.;p.y=13.+p.y*15.*(.035+1.04*uOpen)*sqrt(max(1.-x*x,0.))*(p.y>0.?1.05:.88)*1.08;}
 float bend=(.19*sin(phase+uWorld*.24)+.16*uBreath)*position.y*position.y;
 vP=vec3(p.x+(position.x+bend)*s,hill(p)+position.y*s,p.y+position.z*s);vShade=position.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const TREEF=LAND+`varying vec3 vP;varying float vShade;
void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float lit=abs(dot(n,SUN));vec3 col=mix(vec3(.008,.017,.018),vec3(.065,.092,.047),clamp(vShade*.45,0.,1.))*(.33+1.25*lit);gl_FragColor=vec4(air(col,vP,length(cameraPosition-vP)),1.);}`
const BIRDV=LAND+`attribute vec4 aRoot;varying vec3 vP;
void main(){float f=aRoot.w;float away=uLift*(4.+5.*fract(f*.37));
 vec2 p=aRoot.xy+vec2(sin(f)*away+2.4*sin(uWorld*.13+f),-away+1.2*cos(uWorld*.11+f));
 float wing=sin(uWorld*1.35+f)*abs(position.x)*.27;float s=aRoot.z;
 vP=vec3(p.x+position.x*s, hill(aRoot.xy)+21.2+uLift*6.+sin(f*2.)*3.8+(position.y+wing)*s,p.y+position.z*s);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const BIRDF=LAND+`varying vec3 vP;void main(){gl_FragColor=vec4(air(vec3(.006,.012,.018),vP,length(cameraPosition-vP)),1.);}`
function instances(THREE,verts,roots){
 const g=new THREE.InstancedBufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));g.setAttribute("aRoot",new THREE.InstancedBufferAttribute(new Float32Array(roots),4));g.instanceCount=roots.length/4;return g
}
export function create({THREE,seed,quality,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/height,.05,500),detail=Math.max(.45,Math.min(1.15,Number.isFinite(quality?.detail)?quality.detail:1));
 const u={uOpen:{value:0},uLift:{value:0},uBreath:{value:0},uWorld:{value:0},uSeed:{value:((seed%997)+997)%997*.031},uGaze:{value:new THREE.Vector2()},uAspect:{value:width/height},uForward:{value:new THREE.Vector3()},uRight:{value:new THREE.Vector3()},uUp:{value:new THREE.Vector3()}};
 const make=(g,v,f,other={})=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:v,fragmentShader:f,toneMapped:false,...other}));m.frustumCulled=false;scene.add(m);return m};
 const skyMesh=make(new THREE.PlaneGeometry(2,2),SKYV,SKYF,{depthTest:false,depthWrite:false});skyMesh.renderOrder=-100;
 // Concentrate samples around the eye. The smoothly wider far grid still joins without a seam.
 const ground=new THREE.PlaneGeometry(2,2,Math.round(224*detail),Math.round(236*detail)),p=ground.attributes.position;
 for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i);p.setXYZ(i,Math.sign(a)*(30*Math.abs(a)+105*Math.pow(Math.abs(a),2.2)),Math.sign(b)*(80*Math.abs(b)+185*Math.pow(Math.abs(b),2.3))+3,0)}
 const land=make(ground,GROUNDV,GROUNDF,{side:THREE.DoubleSide});
 let s=seed|0;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296};
 const trees=[],tv=[];
 // Each small tree has a trunk and tapered branches in three planes, no individual draw calls.
 for(let k=0;k<3;k++){const a=k*Math.PI/3,c=Math.cos(a),d=Math.sin(a),add=(x,y)=>tv.push(x*c,y,x*d);
  for(const [x,y] of [[-.035,0],[.035,0],[.02,1.7],[-.035,0],[.02,1.7],[-.02,1.7],[-.25,.62],[.25,.62],[0,1.68],[-.18,1.03],[.18,1.03],[0,2.05]])add(x,y)
 }
 for(let k=0;k<Math.round(92*detail);k++){const side=k%2?-1:1,x=side*(14+rnd()*74),z=-174+rnd()*245;for(let j=0;j<18;j++){const px=x+(rnd()-.5)*9,pz=z+(rnd()-.5)*8;if(Math.abs(px+2)<23&&Math.abs(pz-13)<20)continue;trees.push(px,pz,.12+rnd()*.18,rnd()*6.283)}}
 // A few distinct trees catch light on the near ridges, with actual parallax.
 for(let i=0;i<65;i++){const x= i%2 ? -22-rnd()*17:37+rnd()*16,z=36+rnd()*47;trees.push(x,z,.28+rnd()*.32,rnd()*6.283);}
 for(let i=0;i<36;i++){const x=-63+rnd()*100,z=-124+rnd()*7;trees.push(x,z,.28+rnd()*.24,rnd()*6.283);}
 trees.push(23.4,40.1,.61,2.1,26.5,39.6,.48,4.1);
 // Isolated high trees read distinctly against sky; each is a pinprick in a huge range.
 for(let i=0;i<12;i++){const x=-56+i*8.3+(rnd()-.5)*3.;const z=-219.-15.*Math.cos(x*.021)+(rnd()-.5)*2.;trees.push(x,z,.58+rnd()*.20,rnd()*6.283);}
 // The rows of trees spread with the lids. Nothing is created or popped in on release.
 for(let j=0;j<92;j++){const x=-18.5+j/91*33;for(const side of [-1,1]) trees.push(x,side,.18+rnd()*.13,-.01-rnd()*6.28)}
 const woods=make(instances(THREE,tv,trees),TREEV,TREEF,{side:THREE.DoubleSide});
 const birds=[],bv=[0,0,0,-.95,0,.24,-.4,.10,-.26,0,0,0,-.4,.10,-.26,0,0,-.32,0,0,0,.4,.10,-.26,.95,0,.24,0,0,0,0,0,-.32,.4,.10,-.26];
 for(let k=0;k<28;k++)birds.push((rnd()-.5)*43,-39-rnd()*42,.24+rnd()*.12,rnd()*6.283);
 birds.push(-27,-205,.30,2.4,-21,-200,.27,3.0);
 const flock=make(instances(THREE,bv,birds),BIRDV,BIRDF,{side:THREE.DoubleSide});
 // Tiny roofed house beside the river, a familiar scale with one warm window.
 const houseP=[-.58,0,.45,.58,0,.45,.58,.52,.45,-.58,0,.45,.58,.52,.45,-.58,.52,.45,-.58,.52,.45,.58,.52,.45,0,.86,.45,-.58,0,-.45,-.58,.52,-.45,.58,.52,-.45,-.58,0,-.45,.58,.52,-.45,.58,0,-.45,-.58,.52,-.45,0,.86,-.45,.58,.52,-.45,-.58,0,-.45,-.58,0,.45,-.58,.52,.45,-.58,0,-.45,-.58,.52,.45,-.58,.52,-.45,.58,0,-.45,.58,.52,.45,.58,0,.45,.58,0,-.45,.58,.52,-.45,.58,.52,.45,-.58,.52,-.45,-.58,.52,.45,0,.86,.45,-.58,.52,-.45,0,.86,.45,0,.86,-.45,.58,.52,-.45,0,.86,.45,.58,.52,.45,.58,.52,-.45,0,.86,-.45,0,.86,.45];
 const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(houseP,3));
 const cottage=make(hg,LAND+`varying vec3 vP,vLocal;void main(){vec2 home=vec2(25.,40.);vLocal=position;vP=vec3(home.x+position.x,hill(home)+position.y,home.y+position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,LAND+`varying vec3 vP,vLocal;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float lit=abs(dot(n,SUN));float roof=smoothstep(.50,.55,vLocal.y);vec3 c=mix(vec3(.12,.16,.15),vec3(.032,.04,.04),roof)*(.4+1.2*lit);float window=(1.-smoothstep(.10,.16,abs(vLocal.x+.08)))*smoothstep(.18,.24,vLocal.y)*(1.-smoothstep(.42,.49,vLocal.y))*step(.43,vLocal.z);c+=vec3(2.9,1.38,.38)*window;gl_FragColor=vec4(air(c,vP,length(cameraPosition-vP)),1.);}`,{side:THREE.DoubleSide});
 const EMPTY={},UP=new THREE.Vector3(0,1,0);let open=0,lift=0,hold=0,breath=0,travel=0,world=0,cam=0;
 const val=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0, ease=(a,b,h,k)=>a+(b-a)*(1-Math.exp(-h*k));
 function camera(){eye.position.set(36-15*travel/78+2.0*Math.sin(cam*.028),58-12*travel/78,174-travel);eye.lookAt(-1.2,8.5,-3);eye.updateMatrixWorld();eye.getWorldDirection(u.uForward.value);u.uRight.value.crossVectors(u.uForward.value,UP).normalize();u.uUp.value.crossVectors(u.uRight.value,u.uForward.value).normalize()}
 camera();
 return {scene,eye,
  step({dt,music}){const h=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0,m=music||EMPTY;cam+=h;
   hold=ease(hold,val(m.gather),h,2.1);const flow=1-Math.min(1,hold*1.4);world+=h*flow;open=ease(open,Math.max(val(m.after),val(m.release)),h,.66);lift=ease(lift,val(m.after),h,.38);
   breath=ease(breath,.45+.42*Math.sin(world*.52)+.07*val(m.hitKick),h,.9*flow);travel=Math.min(78,travel+h*(.9+3.25*val(m.build)+2.65*open));
   u.uOpen.value=open;u.uLift.value=lift;u.uWorld.value=world;u.uBreath.value=breath;u.uGaze.value.set(open*.14*Math.sin(world*.17),-.025*open);
   camera();
  },
  resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect},
  dispose(){for(const m of [skyMesh,land,woods,flock,cottage]){m.geometry.dispose();m.material.dispose()}}
 }
}
