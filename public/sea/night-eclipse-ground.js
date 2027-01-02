// The ground under the eclipse: an endless plain of dark silk that folds slowly and mirrors
// the crown, and a far file of small lights that cross it toward the sun. They give the size.
// Everything is worked out from the same fold, so lights, camera and cloth rise together.
import {HER} from "./night-her.js"
export const FOLD = `
uniform float uF,uSwell,uFront,uLift,uFloorDrop;
float fold(vec2 p){
 float w=1.5*sin(p.y*.017+p.x*.026+uF*.21)+.8*sin(p.x*.047-p.y*.029-uF*.17);
 float a=sin(p.y*.118+p.x*.041+w*1.25-uF*.33), b=sin(p.y*.205-p.x*.094+w*2.1+uF*.27), c=sin(p.x*.171+p.y*.083-w*1.7+uF*.19);
 float crease=1.-sqrt(a*a+.05);
 float h=(.46*a+.62*crease+.25*b+.17*c)*(.62+.38*uSwell);
 float d=(p.y+6.*sin(p.x*.021)-uFront)/21.;
 return h+uLift*exp(-d*d)-uFloorDrop;
}`
export function foldAt(x,z,f,swell,front,lift){
 const s=Math.sin,w=1.5*s(z*.017+x*.026+f*.21)+.8*s(x*.047-z*.029-f*.17)
 const a=s(z*.118+x*.041+w*1.25-f*.33),b=s(z*.205-x*.094+w*2.1+f*.27),c=s(x*.171+z*.083-w*1.7+f*.19)
 const d=(z+6*s(x*.021)-front)/21
 return (.46*a+.62*(1-Math.sqrt(a*a+.05))+.25*b+.17*c)*(.62+.38*swell)+lift*Math.exp(-d*d)
}
// R and SUN come from the sky's own text, which stands before this one.
const SILK = `
varying vec3 vWorld;
uniform float uInside,uEdge;
${HER}
void main(){
 if(uInside<.002)discard;
 vec2 p=vWorld.xz; vec3 to=cameraPosition-vWorld; float dist=length(to); vec3 V=to/dist;
 float e=.10+dist*.004, h=fold(p);
 vec2 g=vec2(fold(p+vec2(e,0.))-h,fold(p+vec2(0.,e))-h)/e;
 // a weave too fine to see, felt only as a slow change of the sheen near us
 float near=exp(-dist*.035);
 g+=near*.018*vec2(sin(p.x*2.1+p.y*.7+h*5.),sin(p.y*1.7-p.x*.9+h*4.));
 g*=1./(1.+dist*.0052);
 vec3 N=normalize(vec3(-g.x,1.,-g.y)), r=reflect(-V,N); r.y=abs(r.y);
 float graze=pow(max(1.-clamp(dot(N,V),0.,1.),0.),4.), drain=smoothstep(.02,.88,uCover), rise=max(0.,r.y);
 // the broad sky in the cloth
 vec3 day=mix(vec3(.050,.082,.150),vec3(.25,.165,.150),exp(-rise*6.5));
 vec3 night=mix(vec3(.0035,.007,.022),vec3(.120,.050,.062),exp(-rise*13.));
 vec3 air=mix(day,night,drain);
 vec3 col=mix(vec3(.0035,.0045,.012),air*vec3(.80,.74,.92),.10+.72*graze);
 // the light itself: the closing sun, then the crown with its dark heart
 float rad=R*mix(.61,1.17,uApproach);
 vec3 side=normalize(cross(SUN,vec3(0.,1.,0.))); vec2 q=vec2(dot(r,side),dot(r,cross(side,SUN))); q.y*=.62;
 float l=length(q)/rad, a=atan(q.y,q.x+1e-6), o=max(0.,l-1.);
 float open=1.-smoothstep(.0,1.,uCover);
 float sun=exp(-l*l*.80)*(.05+.95*open)*(1.-uTotal);
 // the crown's wings, blurred by the cloth: broad and uneven, never single hairs
 float hair=.74+.17*cos(a*2.-.38)+.09*cos(a*5.+1.1+o*.5);
 float crown=exp(-o*1.55)*hair*mix(.30,1.,smoothstep(.25,1.35,l))*uTotal;
 float veil=exp(-l*.40);
 float gain=.34+.66*graze;
 col+=vec3(2.5,1.72,1.06)*sun*gain;
 col+=vec3(.86,.80,.74)*crown*gain;
 col+=(vec3(.17,.11,.085)*(1.-uTotal)*(.25+.75*open)+vec3(.060,.056,.080)*uTotal)*veil*gain;
 // the run of the threads: long fine streaks along the folds, only where the cloth is near
 float run=p.y*.62+p.x*.20+h*2.2, thread=.5+.5*sin(run*9.+2.*sin(run*2.3)); thread*=.5+.5*sin(run*23.+p.x*.3);
 col*=1.+near*(thread-.25)*.55;
 // light from the crown on every shoulder that leans toward it
 float lean=clamp(dot(N,normalize(vec3(0.,.30,-1.)))-.18,0.,1.);
 col+=mix(vec3(.16,.105,.085)*open,vec3(.150,.150,.185),uTotal)*lean*lean*1.5;
 // silver on the crests near us, so that the front of the plain is never empty in the dark
 col+=mix(vec3(.012,.012,.030)*drain,vec3(.040,.040,.062),uTotal)*near*smoothstep(.25,.95,h*.9+.35);
 // the shadow comes over the plain from the far side, and the haze takes the edge off the world
 col*=mix(.74,1.,smoothstep(-30.,60.,p.y-mix(-900.,90.,uShadow))*(1.-uTotal)+uTotal);
 vec3 haze=mix(vec3(.245,.190,.172),vec3(.135,.060,.062),drain);
 col=mix(col,haze,1.-exp(-pow(max(dist*.00165,0.),1.5)));
 col+=her(vWorld,N)*vec3(.11,.09,.14);
 // from behind, as she leaves, the cloth would end in a straight line: before that it sinks into the dark that lies under the sky there (night-eclipse.js, under())
 float q0=max(0.,V.y-.012),s0=V.x/max(.2,V.z);
 col=mix(col,vec3(.010,.011,.027)+vec3(.081,.042,.069)*exp(-q0*4.6-s0*s0*2.2)+vec3(.008,.007,.017)*exp(-q0*2.),smoothstep(-8.,26.,p.y)*uEdge);
 gl_FragColor=vec4(col*uInside,uInside);
}`
// The lights: her kind, very small and far. Each is a bell with a few threads, and its dim double in the silk.
const KIN_V = `
attribute vec4 aHome; attribute vec2 aKind;
uniform float uT,uKin,uGlow;
varying vec2 vAt; varying vec3 vTone; varying float vSway;
void main(){
 float id=aHome.w, go=uT*.55+uKin*9.;
 vec3 c=vec3(aHome.x+.9*sin(uT*.13+id*2.1),0.,aHome.z-go);
 c.y=fold(c.xz)*(1.-.0)+aHome.y+.35*sin(uT*.31+id*1.7)+uKin*(2.2+5.5*fract(id*.381))*(1.+aHome.z*-.006);
 float ground=fold(c.xz), size=aKind.y*(1.+.07*sin(uT*1.1+id*2.7));
 if(aKind.x<0.) c.y=ground-(c.y-ground)*.82;
 vec2 at=position.xy; vAt=at; vSway=uT*.7+id*1.9;
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 w=c+right*at.x*size+vec3(0.,1.,0.)*at.y*size*aKind.x;
 float far=length(w-cameraPosition);
 vTone=mix(vec3(1.25,.50,.34),vec3(1.50,.92,.62),uGlow)*(.55+1.0*uGlow)*exp(-far*.0016)*(aKind.x<0.?.20:1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 if(aKind.x<0.) gl_Position.z-=.0006*gl_Position.w;
}`
const KIN_F = `
varying vec2 vAt; varying vec3 vTone; varying float vSway;
uniform float uInside;
void main(){
 if(uInside<.002)discard;vec2 p=vAt; float r=length(vec2(p.x,(p.y-.34)*1.12));
 float bell=(1.-smoothstep(.30,.36,r))*smoothstep(.24,.33,p.y+.05*cos(p.x*22.));
 float rim=exp(-pow(abs((r-.31)/.035),2.))*smoothstep(.24,.34,p.y);
 float heart=exp(-dot(p-vec2(0.,.42),p-vec2(0.,.42))*55.);
 float drop=clamp((.30-p.y)/1.1,0.,1.), threads=0.;
 for(int i=0;i<4;i++){float k=float(i)-1.5,x=k*.13*(1.-.35*drop)+.10*drop*sin(vSway+drop*4.+k);threads+=exp(-pow(abs((p.x-x)/(.018+.012*drop)),2.));}
 threads*=step(p.y,.30)*pow(max(1.-drop,0.),1.6);
 float halo=exp(-dot(p-vec2(0.,.35),p-vec2(0.,.35))*9.)*.16*(1.-smoothstep(.5,1.,length(p)));
 gl_FragColor=vec4(vTone*(bell*.42+rim*.55+heart*1.1+threads*.34+halo)*uInside,0.);
}`
export function* createGround({THREE,scene,u,sky,detail=.7,random}){
 const made=[]
 Object.assign(u,{uF:{value:0},uSwell:{value:0},uFront:{value:-700},uLift:{value:0},uFloorDrop:{value:0},uKin:{value:0},uGlow:{value:0},uEdge:{value:0}})
 const nx=Math.round(84*detail),nz=Math.round(120*detail),apron=8,v=[],ix=[]
 for(let j=0;j<=nz+apron;j++){const q=Math.max(0,(j-apron)/nz),z=j<apron?14+20*(1-j/apron):14-1500*Math.pow(q,2.3),span=20+Math.max(0,14-z)*.62
  for(let i=0;i<=nx;i++)v.push((i/nx*2-1)*span,0,z);if(j%8===7)yield "silk"}
 for(let j=0;j<nz+apron;j++){for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;ix.push(a,a+1,b,a+1,b+1,b)}if(j%8===7)yield "silk"}
 const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(v,3));yield "silk";geo.setIndex(ix);yield "silk"
 const silk=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,toneMapped:false,transparent:true,forceSinglePass:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  vertexShader:FOLD+`varying vec3 vWorld;void main(){vec3 p=position;p.y=fold(p.xz);vWorld=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:sky+FOLD+SILK})
 const cloth=new THREE.Mesh(geo,silk);cloth.frustumCulled=false;cloth.renderOrder=1;scene.add(cloth);made.push(geo,silk)
 // a loose line that begins at the right, bends, and ends under the sun
 const N=11,pos=[],home=[],kind=[],kx=[]
 const quad=[[-1,-1],[1,-1],[1,1],[-1,1]]
 for(let i=0;i<N;i++){const s=i/(N-1),z=-34-Math.pow(s,1.7)*330,x=12.5*Math.pow(1-s,1.1)+Math.sin(s*7)*3.2*(1+s*2)-s*24+(random()-.5)*(3+s*4),y=1.7+random()*(2.5+s*1.8),size=1.35+random()*.75+s*1.1
  for(const sign of [-1,1]){const b=pos.length/3;for(const q of quad){pos.push(q[0],q[1],0);home.push(x,y,z,i+random()*.01);kind.push(sign,size)}kx.push(b,b+1,b+2,b,b+2,b+3)}}
 const kg=new THREE.BufferGeometry();kg.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));kg.setAttribute("aHome",new THREE.Float32BufferAttribute(home,4));kg.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,2));kg.setIndex(kx)
 const km=new THREE.ShaderMaterial({uniforms:u,vertexShader:FOLD+KIN_V,fragmentShader:KIN_F,transparent:true,forceSinglePass:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,toneMapped:false})
 const kin=new THREE.Mesh(kg,km);kin.frustumCulled=false;kin.renderOrder=2;scene.add(kin);made.push(kg,km);yield "small lights"
 return {cloth,kin,
  // full: 0 to 1 once the crown stands; low: the depth of the music
  step(dt,low,total,full){
   u.uF.value+=dt*(.75+.5*low+.5*total)
   u.uSwell.value+=(Math.max(low*.5,total)-u.uSwell.value)*(1-Math.exp(-dt*.5))
   if(full>.12||u.uFront.value>-699)u.uFront.value+=dt*(u.uFront.value<-120?95:20)
   if(u.uFront.value>130&&full<.05)u.uFront.value=-700
   const at=u.uFront.value;u.uLift.value=at>130?0:3.1*Math.min(1,Math.max(0,(at+690)/260))*Math.min(1,Math.max(0,(130-at)/60))
   u.uKin.value+=(full-u.uKin.value)*(1-Math.exp(-dt*.22));u.uGlow.value+=(total-u.uGlow.value)*(1-Math.exp(-dt*.6))
  },
  height:(x,z)=>foldAt(x,z,u.uF.value,u.uSwell.value,u.uFront.value,u.uLift.value),
  dispose(){for(const m of made)m.dispose()}
 }
}
