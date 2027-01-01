// Microscopic tissue and immense stars are one continuous place.
// Each division creates the next cell from the same seeded parent position.
export const about={name:"birth",says:"An egg divides in our hands, and then its translucent skin opens onto the birth of a galaxy."}
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
const mix=(a,b,k)=>a+(b-a)*k
const CELL_VERT=`
uniform float uBreath,uGather,uTime,uId;
varying vec3 vLocal,vP,vN;
void main(){
 vec3 n=normalize(position);
 float lobe=.046*sin(n.x*5.+n.z*4.+uId)*sin(n.y*4.-n.z*3.)+.018*sin(n.z*13.+n.x*8.+uId)*sin(n.y*11.);
 float tide=.018*sin(uTime*.8+uId+n.y*2.)*(1.-uGather);
 vec3 p=n*(1.+lobe+tide+uBreath*.035);
 vec4 world=modelMatrix*vec4(p,1.);
 vLocal=p;vP=world.xyz;vN=normalize(mat3(modelMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*world;
}`
const CELL_FRAG=`
uniform float uOpen,uGather,uId,uAlpha,uTime;
uniform vec3 uSibling;
varying vec3 vLocal,vP,vN;
float hash31(vec3 q){q=fract(q*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float dust(vec3 p,float s){vec3 q=p*s,i=floor(q),f=fract(q)-.5;
 vec3 at=vec3(hash31(i+1.),hash31(i+9.),hash31(i+18.))-.5;
 return exp(-dot(f-at*.70,f-at*.70)*46.);
}
void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);
 float facing=clamp(abs(dot(N,V)),0.,1.),rim=pow(1.-facing,2.6);
 float key=.5+.5*dot(N,normalize(vec3(-.48,.74,.46)));
 // Analytic cross-section of the interior behind the gel. A lens-like depth
 // term attenuates grain and threads, so the rim reads as thick material.
 vec3 q=normalize(vLocal),inside=vec3(q.xy*.79,q.z*.48);
 float ray=length(inside.xy);
 vec3 bend=inside+vec3(sin(inside.y*8.+uId)*.095,sin(inside.x*11.-uId)*.08,sin(inside.z*7.+inside.x*6.)*.10);
 float tissue=dust(bend,7.)*.58+dust(bend+vec3(.4),11.)*.42;
 float threads=pow(.5+.5*sin(dot(bend,vec3(7.,-10.,5.))+2.6*sin(bend.x*12.+bend.y*8.+uId)),8.)
      *tissue*smoothstep(.10,.32,ray)*(1.-smoothstep(.61,.95,ray));
 float filaments=pow(.5+.5*cos(dot(bend,vec3(17.,5.,-8.))+3.*sin(bend.y*9.-bend.x*6.)),10.)
      *tissue*(1.-smoothstep(.48,.90,ray));
 float grain=dust(bend+vec3(uId*.17),27.)*.32+dust(bend+vec3(.7),13.)*.68;
 vec2 seed=inside.xy-vec2(.075*sin(uId),.05*cos(uId));
 float nucleus=exp(-dot(seed,seed)*21.)*(.68+.32*tissue);
 float hue=.5+.5*sin(uId*2.37);
 vec3 pearl=mix(vec3(.12,.32,.29),vec3(.30,.19,.37),hue*.68);
 vec3 c=vec3(.010,.023,.032)+pearl*.36*key;
 c+=pearl*rim*(.50+.4*key);
 c+=pearl*(threads*.40+filaments*.30+grain*.69)*(1.-rim)*(.8+.2*uGather);
 c+=mix(vec3(.38,.53,.35),vec3(.49,.31,.20),hue)*nucleus*(.45+.44*uGather);
 float contact=pow(max(0.,abs(dot(q,normalize(uSibling+vec3(.001,0.,0.))))),18.);
 c+=vec3(.16,.36,.32)*contact*.45*(1.-uOpen);
 c+=vec3(.58,.96,.76)*pow(max(dot(reflect(-normalize(vec3(-.48,.74,.46)),N),V),0.),38.)*.50;
 float alpha=uAlpha*(.44+.24*rim+.12*nucleus+.10*key);
 // The shell remains in place during the opening, becoming transparent as
 // the camera enters. Star geometry is behind it, not painted onto it.
 alpha*=1.-smoothstep(.18,.76,uOpen);
 gl_FragColor=vec4(c,alpha);
}`
const STAR_VERT=`
uniform vec4 uCenters[16];uniform float uOpen,uPixels,uAspect,uTime;
attribute vec4 aStar;attribute float aParent;
varying vec3 vC;varying float vAlpha;
void main(){
 int j=int(aParent+.5);vec4 cell=uCenters[j];
 float amount=smoothstep(.12,.87,uOpen);
 vec3 centre=vec3(0.,3.7,min(cell.z,-26.-24.*amount));
 vec3 origin=cell.xyz;
 // The first sixteen points are the nuclei; all other points start hidden.
 float central=aStar.w;
 vec3 end=position*vec3(.83+.17*min(1.,uAspect),1.,1.);
 float ct=cos(uTime*.055),st=sin(uTime*.055);
 end.xy=mat2(ct,-st,st,ct)*end.xy;
 vec3 p=mix(origin,centre+end,amount);
 vec4 view=modelViewMatrix*vec4(p,1.);
 float visibleCell=smoothstep(.01,.18,cell.w);
 vAlpha=mix(smoothstep(.12,.69,uOpen),max(visibleCell*smoothstep(.06,.40,uOpen),smoothstep(.12,.62,uOpen)),central);
 float gold=aStar.y;
 vC=mix(vec3(.21,.72,.66),vec3(1.15,.57,.20),gold)*mix(.75,2.7,aStar.x);
 float size=mix(.038,.145,aStar.z)*(1.+central);
 gl_PointSize=clamp(uPixels*size/max(2.,-view.z),1.3,7.);
 gl_Position=projectionMatrix*view;
}`
const STAR_FRAG=`
varying vec3 vC;varying float vAlpha;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
 if(r>1.||vAlpha<.005)discard;
 float q=exp(-r*4.)*(1.-smoothstep(.55,1.,r));
 gl_FragColor=vec4(vC,q*vAlpha);
}`
const NEBULA_VERT=`
varying vec3 vP,vLocal;void main(){vLocal=position;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}
`
const NEBULA_FRAG=`
uniform float uOpen,uTime;varying vec3 vP,vLocal;
float h(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
 vec2 p=vLocal.xy;float f=field(p*13.)*.58+field(p*31.)*.30+field(p*67.)*.12;
 vec2 q=p+vec2(field(p*7.+4.)-.5,field(p*7.-2.)-.5)*.12;
 float r=length(q),a=atan(q.y,q.x+.00001);
 float spiral=a*3.-r*12.+uTime*.18+2.8*(f-.5)+.7*sin(a+r*5.);
 float arms=pow(.5+.5*cos(spiral),4.);
 // Torn dust lanes, not solid perfect ribbons.
 float lane=.5+.5*cos(spiral+1.4+.8*sin(r*31.));
 float dust=smoothstep(.53,.87,lane)*smoothstep(.22,.43,f);
 float centre=exp(-r*r*28.),edge=1.-smoothstep(.64,1.,r);
 float fray=smoothstep(.20,.62,f+centre*.42);
 float density=edge*(.04+.36*arms+.75*centre)*(1.-.87*dust)*fray*fray;
 vec3 c=mix(vec3(.015,.10,.18),vec3(.085,.29,.34),smoothstep(.25,.8,f));
 c+=vec3(.47,.28,.10)*centre*.68;
 gl_FragColor=vec4(c,density*.37*smoothstep(.15,.65,uOpen));
}`
export function create({THREE,quality,random,seed,width,height}){
 const scene=new THREE.Scene();scene.background=new THREE.Color(.004,.008,.014)
 const eye=new THREE.PerspectiveCamera(46,width/height,.08,310)
 const detail=Math.min(1,Math.max(.35,quality?.detail??1))
 const cells=[],centres=Array.from({length:16},()=>new THREE.Vector4())
 const shared={uOpen:{value:0},uGather:{value:0},uBreath:{value:0},uTime:{value:0}}
 const geom=new THREE.SphereGeometry(1,Math.round(48*detail),Math.round(32*detail))
 const axis=[new THREE.Vector3(1,.12,-.07).normalize(),new THREE.Vector3(.24,1,.18).normalize(),new THREE.Vector3(-.24,.37,1).normalize(),new THREE.Vector3(.61,-.54,.58).normalize()]
 for(let i=0;i<16;i++){
   const u={...shared,uId:{value:i+(seed%43)*.04},uAlpha:{value:i===0?1:0},uSibling:{value:new THREE.Vector3(1,0,0)}}
   const material=new THREE.ShaderMaterial({uniforms:u,vertexShader:CELL_VERT,fragmentShader:CELL_FRAG,transparent:true,depthWrite:false,side:THREE.FrontSide,toneMapped:false})
   const o=new THREE.Mesh(geom,material);scene.add(o);o.visible=i===0;cells.push(o)
 }
 // Stars are permanent geometry. Their distribution contains a dark central
 // opening and less density between arms, so dust lanes survive tone mapping.
 const amount=Math.round(12000*detail),pos=new Float32Array(amount*3),attrs=new Float32Array(amount*4),parents=new Float32Array(amount)
 for(let i=0;i<amount;i++){
   const core=i%5<3
   const r=core?.025+.28*Math.pow(random(),.80):.12+.88*Math.sqrt(random()),arm=i%3,spread=(random()-.5)*(.78+.46*r)
   const angle=core?random()*Math.PI*2:arm*2*Math.PI/3+r*4.3+spread+.17*Math.sin(r*10.+arm)
   const rr=(18.5+1.7*Math.sin(2*angle+.3))*r
   pos[i*3]=rr*Math.cos(angle);pos[i*3+1]=rr*Math.sin(angle)*.94
   pos[i*3+2]=(random()-.5)*(2.7+6.4*r)+Math.sin(angle)*rr*.16
   attrs[i*4]=core?.28+.72*random():random();attrs[i*4+1]=core?.29+.56*random():random()**2;attrs[i*4+2]=random();attrs[i*4+3]=i<16?1:0
   parents[i]=i%16
 }
 const starsGeometry=new THREE.BufferGeometry()
 starsGeometry.setAttribute("position",new THREE.BufferAttribute(pos,3));starsGeometry.setAttribute("aStar",new THREE.BufferAttribute(attrs,4));starsGeometry.setAttribute("aParent",new THREE.BufferAttribute(parents,1))
 const su={...shared,uCenters:{value:centres},uPixels:{value:height},uAspect:{value:width/height}}
 const sm=new THREE.ShaderMaterial({uniforms:su,vertexShader:STAR_VERT,fragmentShader:STAR_FRAG,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})
 const stars=new THREE.Points(starsGeometry,sm);stars.frustumCulled=false;stars.renderOrder=1;scene.add(stars)
 const ng=new THREE.SphereGeometry(1,48,20)
 const nm=new THREE.ShaderMaterial({uniforms:shared,vertexShader:NEBULA_VERT,fragmentShader:NEBULA_FRAG,transparent:true,depthWrite:false,side:THREE.FrontSide,toneMapped:false})
 const nebula=new THREE.Mesh(ng,nm);nebula.scale.set(20,19,5.8);nebula.visible=false;nebula.renderOrder=-1;scene.add(nebula)
 let travel=0,div=0,wantDiv=0,opening=0,world=0,oldRelease=false,unfold=false,resting=false,breath=0,gather=0,drift=0
 const look=new THREE.Vector3(),to=new THREE.Vector3(),rot=new THREE.Vector3(0,0,1)
 eye.position.set(0,1,137);eye.lookAt(0,0,0)
 const separation=[5.45,4.25,3.25,2.35]
 // Highest bit indicates when an individual is born.
 function generation(i){return i===0?0:Math.floor(Math.log2(i))+1}
 return {scene,eye,
   step({dt,music}){
     dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0))
     const level=clamp(music?.level),build=clamp(music?.build),g=clamp(music?.gather)
     const rel=clamp(music?.release),after=clamp(music?.after),hush=clamp(music?.hush),edge=rel>.15
     if(edge&&!oldRelease){unfold=true;resting=false;wantDiv=4}
     oldRelease=edge
     if(resting&&level>.34&&hush<.18){resting=false}
     if(!unfold&&!resting)wantDiv=Math.max(wantDiv,Math.min(4,3.75*build+1.30*smooth(.17,.55,level)))
     if(unfold&&after<.22&&hush>.22&&!edge){unfold=false;resting=true}
     if(resting)wantDiv=0
     // Four deliberate, sub-beat-rate cleavages; no kick triggers division.
     div+=Math.max(-dt*1.48,Math.min(dt*.85,(wantDiv-div)*dt*(wantDiv<div?4.2:2.0)))
     if(wantDiv<=.001&&div<.035)div=0
     opening=Math.max(0,Math.min(1,opening+(unfold?dt*.19:-dt*.31)))
     world=Math.max(world,smooth(.45,1,opening))
     gather+=(g-gather)*(1-Math.exp(-dt*1.5));breath+=(level-breath)*(1-Math.exp(-dt*1.8))
     drift+=dt*(.35+.28*level)*(1-.85*gather)
     travel=Math.min(1,travel+dt*(.105+.04*level))
     shared.uOpen.value=opening;shared.uGather.value=gather;shared.uBreath.value=breath;shared.uTime.value=drift
     const size=8.0*Math.pow(2,-div/3),z=-50*world,tight=1-.18*gather
     for(let i=0;i<16;i++){
       const born=generation(i),fade=i===0?1:smooth(born-1,born-.2,div)
       const o=cells[i],u=o.material.uniforms
       let x=0,y=0,zz=0
       for(let j=0;j<4;j++){
         const f=smooth(j,j+1,div)
         const compact=1-.42*smooth(j+1,4.1,div)
         const distance=(i&(1<<j)?1:-1)*separation[j]*f*tight*compact
         x+=axis[j].x*distance;y+=axis[j].y*distance;zz+=axis[j].z*distance
       }
       // Positive and negative siblings are the same body until this seam opens.
       const curl=smooth(1.4,3.9,div)*size*.24
       x+=Math.sin(i*2.39996)*curl;y+=Math.sin(i*4.2+.7)*curl;zz+=Math.cos(i*3.2+.9)*curl
       o.position.set(x,y+2,z+zz).applyAxisAngle(rot,.095*Math.sin(drift*.28))
       const radius=size*fade*(1-.22*opening)
       o.scale.setScalar(Math.max(.001,radius));o.visible=fade>.005
       u.uAlpha.value=fade;u.uSibling.value.copy(axis[Math.max(0,Math.min(3,Math.ceil(div)-1))])
       centres[i].set(o.position.x,o.position.y,o.position.z,radius)
     }
     nebula.visible=opening>.15;nebula.position.set(0,3.7,Math.min(z,-26-24*opening))
     nebula.rotation.z=drift*.055
     // Approach the egg first, then pass the original membrane before the
     // new interior extends away. The final cell stays in the new world.
     const near=smooth(0,1,travel),portrait=clamp(1-eye.aspect)
     const stand=mix(137,45+portrait*33,near)
     const forward=smooth(0,.53,opening)
     const close=mix(stand-62*world,-16,forward)
     to.set(.5+2*opening,1.5+2*opening,close)
     eye.position.lerp(to,1-Math.exp(-dt*(opening>0?1.9:.9)))
     look.set(0,-.4,Math.min(z-6*opening,eye.position.z-9))
     eye.lookAt(look)
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix();su.uAspect.value=eye.aspect;su.uPixels.value=Math.max(1,h)},
   dispose(){for(const c of cells){scene.remove(c);c.material.dispose()}geom.dispose();scene.remove(stars);starsGeometry.dispose();sm.dispose();scene.remove(nebula);ng.dispose();nm.dispose()}
 }
}
