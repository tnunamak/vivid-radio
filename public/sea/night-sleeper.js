// A country whose sleeping hills are one living body. All coordinates are world space.
export const about = {name: "sleeper", says: "the horizon opened an eye and looked at me kindly"}
const LAND = `
uniform float uOpen,uLift,uBreath,uWorld,uSeed;
const vec3 SUN=vec3(-.805,.366,.467);
const vec3 NIGHT=vec3(.006,.014,.028);
const vec3 HAZE=vec3(.046,.068,.092);
float sq(float x){return x*x;}
float cell(vec2 p){vec3 k=fract(p.xyx*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+vec2(1.,1.)),f.x),f.y);}
vec2 eyeQ(vec2 xz){return (xz-vec2(-2.,13.))/vec2(12.,8.);}
float aperture(vec2 q){return abs(q.y)/max(.025,(.035+.90*uOpen)*sqrt(max(1.-q.x*q.x,0.))*(q.y>0. ? .88 : 1.05));}
float wet(vec2 q){return (1.-smoothstep(.88,1.,abs(q.x)))*(1.-smoothstep(.85,1.,aperture(q)))*smoothstep(.035,.17,uOpen);}
float hill(vec2 p){
 float longHill=exp(-sq(p.x/52.)-sq((p.y+7.)/41.));
 float back=exp(-sq(p.x/92.)-sq((p.y+66.)/49.));
 float nearHill=exp(-sq((p.x+39.)/25.)-sq((p.y-48.)/24.));
 float roll=2.1*sin(p.x*.032+p.y*.026+uSeed+.6*field(p*.043))+1.5*cos(p.y*.049-p.x*.034+.8*field(p*.035+2.))+2.3*(field(p*.075)-.5);
 // Beyond the sleeper, overlapping ridges rise in different places, visible against dusk.
 float ridge1=40.*exp(-sq((p.y+137.+9.*sin(p.x*.026))/23.))*exp(-sq((p.x-26.)/114.));
 float ridge2=57.*exp(-sq((p.y+219.+15.*cos(p.x*.021))/34.))*exp(-sq((p.x+37.)/152.));
 float body=-7.+roll+longHill*(18.+uBreath*.9)+back*(26.+uLift*15.+uBreath*1.5)+nearHill*8.+ridge1+ridge2;
 vec2 q=eyeQ(p);float seam=exp(-sq(q.y*18.))*max(0.,1.-sq(q.x));float lens=sqrt(max(0.,1.-sq(q.x)-sq(q.y)));
 // The eyelids are sculpted into the same elevation field, with a curved cornea between them.
 float open=wet(q),rim=exp(-sq((aperture(q)-1.)*3.5))*max(0.,1.-sq(q.x))*uOpen;
 return body-seam*.95*(1.-uOpen)+rim*(1.0+.80*smoothstep(-.10,.22,q.y))+open*(3.55*lens-1.65-q.y*1.1);
}
float mist(vec3 p){float lane=.72+.28*sin(p.x*.045+p.z*.039+sin(p.z*.06)*1.2-uWorld*.14);
 float sheet=exp(-sq((p.y-4.5-2.4*sin(p.x*.042+p.z*.031-uWorld*.09))/5.8));
 sheet=max(sheet,.68*exp(-sq((p.y-22.-3.*sin(p.x*.028-p.z*.013-uWorld*.06))/3.2))*(1.-smoothstep(-130.,-85.,p.z)));
 return clamp(sheet*lane,0.,1.);}
vec3 air(vec3 c,vec3 p,float d){float f=1.-exp(-d*.0095);float m=mist(p)*(1.-exp(-d*.035))*.62;return mix(mix(c,HAZE,f*.67),HAZE*1.05,m);}
vec3 sky(vec3 d){float h=max(0.,d.y);vec3 c=mix(HAZE*.75,vec3(.009,.022,.049),smoothstep(0.,.55,h));
 float g=max(0.,dot(d,SUN));return c+vec3(.25,.12,.035)*pow(g,8.)+vec3(2.8,1.6,.65)*pow(g,900.);}
`
const SKYV=`varying vec2 vUV;void main(){vUV=position.xy;gl_Position=vec4(position.xy,1.,1.);}`
const SKYF=LAND+`varying vec2 vUV;uniform vec3 uForward,uRight,uUp;uniform float uAspect;
void main(){vec3 d=normalize(uForward+.4663*(vUV.x*uAspect*uRight+vUV.y*uUp));gl_FragColor=vec4(sky(d),1.);}`
const GROUNDV=LAND+`varying vec3 vP;void main(){vec2 p=vec2(position.x,-position.y);vP=vec3(p.x,hill(p),p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const GROUNDF=LAND+`varying vec3 vP;uniform vec2 uGaze;
void main(){
 vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.y<0.)n=-n;vec3 view=normalize(cameraPosition-vP);
 float d=length(cameraPosition-vP),sun=max(dot(n,SUN),0.);
 vec2 p=vP.xz;float broad=field(p*.055+uSeed);float grain=field(p*.19+vec2(broad*3.,-broad*2.));
 float fine=field(p*.88+grain*2.3);float finer=1.-smoothstep(.7,2.4,length(fwidth(p)));
 float mosaic=smoothstep(.24,.76,broad*.65+grain*.35);
 // Moss and exposed dry skin occur in irregular patches, not parallel stripes.
 vec3 soil=mix(vec3(.037,.071,.062),vec3(.145,.105,.063),mosaic);
 soil*=.86+.23*grain+.10*finer*(fine-.5);
 float rake=pow(sun,.75);float crest=smoothstep(9.,25.,vP.y)*rake;
 float fore=smoothstep(30.,91.,d);vec3 c=soil*(vec3(.20)+rake*vec3(1.78,1.10,.52))*(.65+.35*fore)+vec3(.045,.024,.008)*crest;
 vec2 q=eyeQ(vP.xz);float w=wet(q),a=aperture(q);
 float seam=exp(-sq(q.y*25.))*max(0.,1.-sq(q.x))*(1.-uOpen);
 c*=1.-.68*seam;
 float lip=exp(-sq((a-1.06)*6.))*max(0.,1.-sq(q.x))*uOpen;
 float lower=smoothstep(-.08,.16,q.y);
 c=mix(c,vec3(.085,.046,.028)+vec3(.13,.064,.021)*lower*rake,lip*.72);
 if(w>0.){
   vec2 e=q-uGaze;float r=length(e*vec2(1.18,1.03));float theta=atan(e.y,e.x+1e-6);
   float threads=field(vec2(theta*16.+.8*sin(r*17.),r*5.2));
   float stain=field(e*8.2+uSeed);
   float iris=smoothstep(.17,.29,r)*(1.-smoothstep(.58,.92,r));
   vec3 amber=mix(vec3(.060,.032,.015),vec3(.29,.125,.036),threads*.16+stain*.84);
   amber*=.56+.44*smoothstep(.23,.58,r);
   vec3 pigment=mix(vec3(.026,.036,.039),amber,iris);
   pigment=mix(pigment,vec3(.004,.006,.009),1.-smoothstep(.14,.25,r));
   // The clear curved front reflects the very same sky and only the one low light.
   vec3 cn=normalize(n+vec3(q.x*.50,0.,q.y*.53));float nv=clamp(dot(cn,view),0.,1.);
   vec3 reflected=reflect(-view,cn);float f=.13+.57*pow(1.-nv,3.);
   float sunRay=max(0.,dot(reflected,SUN));float sparkle=pow(sunRay,96.);
   // The sky darkens against silhouettes of the distant ridges in the convex surface.
   float ridge=.075+.045*sin(reflected.x*8.)+.024*sin(reflected.x*19.);
   vec3 mirror=sky(reflected)*mix(.30,1.,smoothstep(ridge-.018,ridge+.018,reflected.y));
   vec3 lake=pigment*(.31+.55*sun)+mirror*f+vec3(1.6,.93,.38)*sparkle+vec3(.33,.17,.07)*pow(sunRay,12.);
   // The bright low sky lies in a narrow curved patch of the cornea. A small glint, not a second lamp.
   float glint=exp(-sq((q.x+.29)/.13)-sq((q.y+.23+.13*sq(q.x+.29))/.070));
   float wash=exp(-sq((q.x+.23)/.34)-sq((q.y+.22)/.14));
   lake+=vec3(.72,.57,.34)*glint+vec3(.075,.11,.15)*wash;
   float wetLip=smoothstep(.69,.94,a)*(1.-smoothstep(.94,1.,a));
   lake=mix(lake,vec3(.11,.069,.044)+vec3(.70,.42,.21)*pow(sunRay,18.),wetLip*.83);
   c=mix(c,lake,w);
 }
 c=air(c,vP,d);gl_FragColor=vec4(c,1.);
}`
const TREEV=LAND+`attribute vec4 aRoot; varying vec3 vP; varying float vShade;
void main(){vec2 p=aRoot.xy;float s=aRoot.z;float bend=(.12*sin(aRoot.w+uWorld*.24)+.08*uBreath)*position.y*position.y;
 vP=vec3(p.x+(position.x+bend)*s,hill(p)+position.y*s,p.y+position.z*s);vShade=position.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const TREEF=LAND+`varying vec3 vP;varying float vShade;
void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float lit=abs(dot(n,SUN));vec3 col=mix(vec3(.015,.025,.022),vec3(.085,.095,.063),clamp(vShade*.45,0.,1.))*(.49+.85*lit);gl_FragColor=vec4(air(col,vP,length(cameraPosition-vP)),1.);}`
const BIRDV=LAND+`attribute vec4 aRoot;varying vec3 vP;
void main(){float f=aRoot.w;float away=uLift*(4.+5.*fract(f*.37));
 vec2 p=aRoot.xy+vec2(sin(f)*away+2.4*sin(uWorld*.13+f),-away+1.2*cos(uWorld*.11+f));
 float wing=sin(uWorld*1.9+f)*abs(position.x)*.27;float s=aRoot.z;
 vP=vec3(p.x+position.x*s, hill(aRoot.xy)+8.2+uLift*6.+sin(f*2.)*3.8+(position.y+wing)*s,p.y+position.z*s);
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
 for(let k=0;k<Math.round(55*detail);k++){const side=k%2?-1:1,x=side*(11+rnd()*39),z=-87+rnd()*145;for(let j=0;j<6;j++){const px=x+(rnd()-.5)*7,pz=z+(rnd()-.5)*6;if(Math.abs(px+2)<17&&Math.abs(pz-13)<12)continue;trees.push(px,pz,1.35+rnd()*1.25,rnd()*6.283)}}
 const woods=make(instances(THREE,tv,trees),TREEV,TREEF,{side:THREE.DoubleSide});
 const birds=[],bv=[0,0,0,-.95,0,.24,-.4,.10,-.26,0,0,0,-.4,.10,-.26,0,0,-.32,0,0,0,.4,.10,-.26,.95,0,.24,0,0,0,0,0,-.32,.4,.10,-.26];
 for(let k=0;k<22;k++)birds.push((rnd()-.5)*37,-28-rnd()*42,.48+rnd()*.30,rnd()*6.283);
 const flock=make(instances(THREE,bv,birds),BIRDV,BIRDF,{side:THREE.DoubleSide});
 const EMPTY={},UP=new THREE.Vector3(0,1,0);let open=0,lift=0,hold=0,breath=0,travel=0,world=0,cam=0;
 const val=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0, ease=(a,b,h,k)=>a+(b-a)*(1-Math.exp(-h*k));
 function camera(){eye.position.set(-4.3+2.8*Math.sin(cam*.028),29-7*travel/64,146-travel);eye.lookAt(-1.2,14,-10);eye.updateMatrixWorld();eye.getWorldDirection(u.uForward.value);u.uRight.value.crossVectors(u.uForward.value,UP).normalize();u.uUp.value.crossVectors(u.uRight.value,u.uForward.value).normalize()}
 camera();
 return {scene,eye,
  step({dt,music}){const h=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0,m=music||EMPTY;cam+=h;
   hold=ease(hold,val(m.gather),h,2.1);const flow=1-Math.min(1,hold*1.4);world+=h*flow;open=ease(open,Math.max(val(m.after),val(m.release)),h,.66);lift=ease(lift,val(m.after),h,.38);
   breath=ease(breath,.45+.42*Math.sin(world*.52)+.07*val(m.hitKick),h,.9*flow);travel=Math.min(64,travel+h*(.65+3.0*val(m.build)+2.0*open));
   u.uOpen.value=open;u.uLift.value=lift;u.uWorld.value=world;u.uBreath.value=breath;u.uGaze.value.set(open*.13*Math.sin(world*.21),-.06*open);
   camera();
  },
  resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect},
  dispose(){for(const m of [skyMesh,land,woods,flock]){m.geometry.dispose();m.material.dispose()}}
 }
}
