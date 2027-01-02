// The sun can be approached from every side. Its skin is slit at the lower front;
// there is thickness to both folds, and a little of the plain lies behind them.
import {HER} from "./night-her.js"
const V=`
varying vec3 vP,vLocal,vN;
void main(){ vLocal=position; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }
`
const F=`
precision highp float;
uniform float uT,uOutside,uFinish,uKind;
varying vec3 vP,vLocal,vN;
${HER}
void main(){
 if(uOutside<.002)discard;
 vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.), p=vLocal, view=normalize(cameraPosition-vP);
 float y=(p.y-2.5)/5.6,x=p.x/3.6,s=x*x+y*y*y*y;
 float slit=step(0.,p.z), light=exp(-abs(s-1.)*7.)*slit;
 if(uKind<.5&&slit>.5&&s<1.)discard;
 vec3 c;
 if(uKind<.5){
   // Folded black silk over a full globe, silver running over the shoulders.
   float angle=atan(p.x,p.z), u=angle*16.+p.y*.27+1.1*sin(p.y*.2+angle*3.);
   float crest=.52+.25*sin(u)+.12*sin(u*2.3+p.y*.5);
   float rim=pow(1.-abs(dot(n,view)),3.2), lit=.28+.72*max(dot(n,normalize(vec3(-.6,.45,.47))),0.);
   c=vec3(.014,.017,.033)*crest*lit+vec3(.047,.036,.062)*rim;
   c+=vec3(.22,.10,.19)*light*(.65+.35*sin(p.y*1.5+angle*9.));
   c+=vec3(.45,.39,.55)*light*light*.48;
   if(!gl_FrontFacing)c+=vec3(.11,.045,.063)*exp(-abs(p.y-2.5)*.17);
 }else if(uKind<1.5){
   // The real little folds behind the cleft, lit by the last sun.
   float h=.45+.25*sin(p.z*1.2+p.x*.63)+.19*sin(p.x*2.2-p.z*.4);
   float sheen=pow(.5+.5*sin(p.z*.92+p.x*.8),3.);
   float toward=exp(-max(0.,p.z+7.)*.09);
   c=vec3(.025,.018,.045)+vec3(.33,.15,.12)*toward*(.7+.3*h);
   c+=vec3(.20,.17,.32)*sheen*(.35+.65*toward);
 }else{
   float h=.48+.33*sin(p.y*1.6+.7*sin(p.z*.5)+p.x);
   float fall=exp(-max(0.,15.-p.z)*.22);
   c=vec3(.055,.031,.063)*h+vec3(.62,.25,.38)*fall*(.35+.65*h)+vec3(.26,.30,.47)*fall*fall;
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
 float hair=.26+.74*pow(.5+.5*cos(a*13.+o*6.*sin(a*3.)+.2*sin(uT*.22+a)),8.);
 float thin=pow(.5+.5*cos(a*39.+o*10.*sin(a*4.)),11.);
 float petals=.45+.55*pow(.5+.5*cos(a*2.-.3),1.4);
 float strand=exp(-o*mix(11.,6.5,uFinish))*(hair+.32*thin)*petals;
 float rim=exp(-abs(r-1.)*90.)*.95;
 float edge=(1.-smoothstep(1.34,1.49,r))*smoothstep(.99,1.012,r);
 float rose=pow(.5+.5*cos(a*7.+.4),9.)*exp(-o*22.);
 float bead=length(vec2((r-1.024)*4.,atan(sin(a-2.72),cos(a-2.72))));
 float diamond=exp(-bead*bead*920.)+.13*exp(-abs(r-1.05)*76.-abs(atan(sin(a-2.72),cos(a-2.72)))*10.);
 vec3 c=vec3(.69,.79,.97)*(strand*mix(.55,1.45,uFinish)+rim*.85)+vec3(.97,.19,.30)*rose*.55;
 c+=vec3(3.8,2.9,2.2)*diamond*mix(.58,1.1,uFinish);
 gl_FragColor=vec4(c*edge*uOutside,0.);
}`

export function* createExterior({THREE,scene,u,resources}){
 const body=new THREE.Group();scene.add(body);
 const add=(g,frag,kind,more={})=>{const m=new THREE.ShaderMaterial({uniforms:{...u,uKind:{value:kind}},vertexShader:V,fragmentShader:frag,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,toneMapped:false,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...more}),x=new THREE.Mesh(g,m);x.frustumCulled=false;x.renderOrder=3;body.add(x);resources.push(g,m);return x};
 const skin=new THREE.SphereGeometry(18,48,32);skin.translate(0,11.5,0);add(skin,F,0);yield "the dark sun";
 // The aperture has actual depth, with a broadening fold behind the plane of the skin.
 const pos=[],ix=[],N=64;
 for(let i=0;i<=N;i++){const a=i*2*Math.PI/N,x=3.6*Math.cos(a),y=5.6*Math.sign(Math.sin(a))*Math.sqrt(Math.abs(Math.sin(a)));
   for(let j=0;j<2;j++){const k=j?1.13:1.009,Y=2.5+y*k,X=x*k,Z=Math.sqrt(Math.max(0,18*18-X*X-(Y-11.5)**2))-j*3.6;pos.push(X,Y,Z)}
   if(i<N){const q=i*2;ix.push(q,q+2,q+1,q+1,q+2,q+3)}}
 const rim=new THREE.BufferGeometry();rim.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));rim.setIndex(ix);rim.computeVertexNormals();add(rim,F,2);yield "the two folds";
 const ground=new THREE.PlaneGeometry(15,26,16,20);ground.rotateX(-Math.PI/2);ground.translate(0,0,.7);
 const p=ground.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);const y=.25*Math.sin(z*.9+x*.41)+.12*Math.sin(x*1.8-z*.41)-.16,wide=Math.sqrt(Math.max(0,18*18-(y-11.5)**2-z*z));p.setXYZ(i,x*Math.min(1,.94*wide/7.5),y,z)}
 ground.computeVertexNormals();add(ground,F,1).renderOrder=2.9;yield "silk behind the cleft";
 const corona=new THREE.SphereGeometry(27,48,24);corona.translate(0,11.5,0);const outer=add(corona,C,3,{side:THREE.FrontSide,depthWrite:false});outer.renderOrder=5;yield "the crown";
 body.visible=false;return body;
}
