// The sun can be approached from every side. Its skin is slit at the lower front;
// the folds sink back from their edges, and evening lies behind them.
import {HER} from "./night-her.js"
// The two hanging folds and the cut in the globe use exactly the same outline.
const CUT=`
uniform float uT;
float rise(float y){return clamp((y+3.)/11.8,0.,1.);}
float opening(float k){return 3.85*pow(max(0.,1.-k),.20)*mix(.86,1.,smoothstep(0.,.10,k));}
float spread(float k){return 5.9*pow(max(0.,1.-k),.63)*mix(.92,1.,smoothstep(0.,.10,k));}
float sway(float k){return .19*sin(uT*.51+k*4.)*pow(max(0.,1.-k),.7);}
`
const V=`
${CUT}
uniform float uKind;varying vec3 vP,vLocal,vN;varying vec2 vFold;
void main(){
 vec3 p=position;vFold=vec2(0.);
 if(uKind>1.5&&uKind<2.5){
   float side=position.x,k=position.y,t=position.z;
   float x=sway(k)+side*(opening(k)+spread(k)*t),y=-3.+11.8*k;
   float z=sqrt(max(0.,324.-x*x-(y-11.5)*(y-11.5)));
   float fold=(.58*sin(t*17.+k*2.+.27*sin(uT*.38+k*4.))+ .23*sin(t*31.-k*6.+side))*sin(3.14159*t)*pow(max(0.,1.-k),.5);
   p=vec3(x,y,z-1.5*(1.-t)*(1.-t)+fold);vFold=vec2(t,k);
 }
 vLocal=p;vP=(modelMatrix*vec4(p,1.)).xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const F=`
precision highp float;
uniform float uOutside,uFinish,uKind,uDepthOnly;
varying vec3 vP,vLocal,vN;varying vec2 vFold;
${CUT}
${HER}
void main(){
 if(uOutside<.002)discard;
 vec3 p=vLocal;
 float k=rise(p.y),x=abs(p.x-sway(k)),w=opening(k),fan=spread(k);
 if(uKind<.5&&p.z>0.&&p.y> -3.&&p.y<8.8&&x<w+fan*.965)discard;
 if(uDepthOnly>.5){gl_FragColor=vec4(0.);return;}
 vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),view=normalize(cameraPosition-vP),c;
 if(uKind<.5){
   // Folded black silk over a full globe, silver running over the shoulders.
   float angle=atan(p.x,p.z),u=angle*16.+p.y*.27+1.1*sin(p.y*.2+angle*3.);
   float grain=u*12.+p.y*2.4,detail=1.-smoothstep(1.5,3.14159,fwidth(grain));
   float crest=.62+.20*sin(u)+.08*sin(u*2.3+p.y*.5)+.055*sin(grain)*detail;
   float rim=pow(max(1.-abs(dot(n,view)),0.),3.2),lit=.28+.72*max(dot(n,normalize(vec3(-.6,.45,.47))),0.);
   float earth=pow(max(dot(n,normalize(vec3(-.55,.30,.76))),0.),.75);
   c=vec3(.014,.020,.040)*crest*lit+vec3(.100,.076,.120)*rim+vec3(.027,.032,.065)*earth;
   // Evening behind the slit is light on the inner skin, not a second floor floating in the sea.
   if(!gl_FrontFacing)c+=vec3(.075,.034,.060)*exp(-abs(p.y-1.)*.20)+vec3(.045,.060,.090)*pow(max(.5+.5*sin(p.x*.35+p.y*.64),0.),2.)*exp(-abs(p.y)*.10);
 }else{
   float t=vFold.x,k=vFold.y,fold=t*17.+k*2.+.27*sin(uT*.38+k*4.),grain=fold*10.+k*38.;
   vec3 normal=cross(dFdx(vP),dFdy(vP));n=normal/max(length(normal),.0001)*(gl_FrontFacing?1.:-1.);
   float lit=.20+.8*max(dot(n,normalize(vec3(-.60,.42,.51))),0.);
   float sheen=.55+.26*sin(fold)+.14*sin(t*31.-k*6.)+.045*sin(grain)*(1.-smoothstep(1.5,3.14159,fwidth(grain)));
   float edge=exp(-t*15.)*(.42+.33*sin(k*13.+uT*.24)+.18*sin(k*27.+2.));
   float back=pow(max(.5+.5*sin(k*7.+t*10.),0.),2.)*exp(-t*4.);
   c=vec3(.020,.026,.056)*lit*sheen+vec3(.20,.085,.040)*sheen*back;
   c+=vec3(.20,.09,.15)*edge+vec3(.24,.27,.37)*edge*edge;
   // close to the lens the folds show: a soft light along each crest, lost upward and outward
   float crest=.5+.5*sin(t*17.+k*2.+.27*sin(uT*.38+k*4.)),pleat=.5+.5*sin(t*52.+2.4*sin(k*3.+t*5.)+.5*sin(uT*.3+k*5.));crest*=crest;pleat*=pleat*pleat;
   c+=(vec3(.030,.020,.045)*crest*crest+vec3(.074,.046,.105)*pleat*(.35+.65*crest))*(1.-.55*t)*(1.-.6*k)*smoothstep(36.,18.,length(cameraPosition-vP));
 }
 c+=her(vP,n)*vec3(.24,.20,.29);
 gl_FragColor=vec4(c*uOutside,uOutside);
}`
const C=`
precision highp float;
uniform float uT,uOutside,uFinish,uScale;
varying vec3 vP,vLocal,vN;
void main(){
 if(uOutside<.002)discard;
 vec3 centre=vec3(0.,11.5,0.)*uScale, ray=normalize(vP-cameraPosition), d=centre-cameraPosition;
 vec3 off=ray*dot(d,ray)-d; float r=length(off)/(18.*uScale), o=max(0.,r-1.);
 if(r<.99||r>1.49)discard;
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 float a=atan(dot(off,up),dot(off,right)+1e-7);
 float hair=.26+.74*pow(max(.5+.5*cos(a*13.+o*6.*sin(a*3.)+.2*sin(uT*.22+a)),0.),8.);
 float thin=pow(max(.5+.5*cos(a*39.+o*10.*sin(a*4.)),0.),11.);
 float petals=.45+.55*pow(max(.5+.5*cos(a*2.-.3),0.),1.4);
 float reach=.23+.26*pow(max(.5+.5*cos(a*5.+.5*sin(a*3.)),0.),1.6);
 float farHair=(hair+.22*thin)*petals*exp(-o*(4.+2.2*sin(a*4.)*sin(a*4.)))*(1.-smoothstep(reach-.09,reach,o));
 float strand=mix(farHair,exp(-o*6.5)*(hair+.32*thin)*petals,uFinish);
 float rim=exp(-abs(r-1.)*90.)*.95;
 float edge=(1.-smoothstep(1.34,1.49,r))*smoothstep(.99,1.012,r);
 float rose=pow(max(.5+.5*cos(a*7.+.4),0.),9.)*exp(-o*22.);
 float turn=a-2.72;turn-=6.2831853*floor(turn/6.2831853+.5);
 float bead=length(vec2((r-1.024)*4.,turn));
 float diamond=exp(-bead*bead*920.)+.13*exp(-abs(r-1.05)*76.-abs(turn)*10.);
 vec3 c=vec3(.69,.79,.97)*(strand*mix(.93,1.45,uFinish)+rim*.85)+vec3(.97,.19,.30)*rose*.55;
 c+=vec3(.24,.07,.17)*farHair*(1.-uFinish);
 c+=vec3(3.8,2.9,2.2)*diamond*mix(.58,1.1,uFinish);
 gl_FragColor=vec4(c*edge*uOutside,0.);
}`

export function* createExterior({THREE,scene,u,resources}){
 const body=new THREE.Group();scene.add(body);
 const faces=[],masks=[],alpha={value:0};
 const add=(g,frag,kind,more={},shared=false)=>{const m=new THREE.ShaderMaterial({uniforms:{...u,uKind:{value:kind},uDepthOnly:{value:shared?1:0}},vertexShader:V,fragmentShader:frag,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,toneMapped:false,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...more}),x=new THREE.Mesh(g,m);x.frustumCulled=false;x.renderOrder=3;body.add(x);if(!shared)resources.push(g);resources.push(m);return x};
 // The nearest skin and folds are one depth picture, even while their colour fades over the room. The mask uses the same cut and folds, but no lighting.
 function* frame(g,kind){const face=add(g,F,kind);face.material.uniforms.uOutside=alpha;faces.push(face);yield "the dark frame";
   const mask=add(g,F,kind,{colorWrite:false},true);mask.material.uniforms.uOutside=alpha;mask.renderOrder=2.5;masks.push(mask);yield "the frame depth";}
 body.userData.frame=a=>{alpha.value=a;const on=a>.002,solid=a>=1;
   for(let i=0;i<faces.length;i++){const face=faces[i];face.visible=on;masks[i].visible=on&&!solid;face.material.depthWrite=solid;face.material.depthFunc=solid?THREE.LessEqualDepth:THREE.EqualDepth}};
 const skin=new THREE.SphereGeometry(18,48,32);skin.translate(0,11.5,0);yield* frame(skin,0);
 // Two panels in a single mesh, gathered at the point above. Their outer edges
 // meet the cut sphere, their inner edges sway apart and sink back into the light.
 const pos=[],ix=[],nx=16,ny=28;
 for(const side of [-1,1]){
   const start=pos.length/3;
   for(let j=0;j<=ny;j++){for(let i=0;i<=nx;i++)pos.push(side,j/ny,i/nx);if(j%6===5)yield "hanging silk"}
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=start+j*(nx+1)+i,b=a+nx+1;ix.push(a,a+1,b,a+1,b+1,b)}
   yield "hanging silk";
 }
 const curtains=new THREE.BufferGeometry();curtains.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));curtains.setIndex(ix);
 curtains.setAttribute("normal",new THREE.Float32BufferAttribute(Float32Array.from(pos,(_,i)=>i%3===2?1:0),3));yield* frame(curtains,2);
 const corona=new THREE.SphereGeometry(27,48,24);corona.translate(0,11.5,0);const outer=add(corona,C,3,{side:THREE.FrontSide,depthWrite:false});outer.renderOrder=5;
 // The crown hangs on a ball that is seen from outside only. It is gone before the lens comes through that ball, or it would go out in one picture.
 const glow=outer.material.uniforms.uOutside={value:0};body.userData.crown=(eye,scale,over)=>{const k=Math.max(0,Math.min(1,(Math.hypot(eye.x,eye.y-11.5*scale,eye.z)/scale-27.5)/over));glow.value=u.uOutside.value*k*k*(3-2*k)};yield "the crown";
 body.visible=false;return body;
}
