// A paper scroll with actual depth, a hollow opening and wet ink. Sea metres; no imported texture.
import {HER} from "./night-her.js"
export const GATE=[0,4.5,29], BOX=[-24,-6,15,24,38,33]
export const OUT_V=`attribute float aKind; varying vec3 vP,vN; varying vec4 vClip; varying float vKind;
void main(){vP=position;vN=normal;vKind=aKind;vClip=gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const OUT_F=HER.replace(/float herShade[^\n]*\n/,"")+`uniform sampler2D tGrain,tDrawn,tI;uniform vec2 uLow,uSize;uniform vec4 uDisc,uView;uniform float uOut,uReturn,uSim,uGreat,uIris;varying vec3 vP,vN;varying vec4 vClip;varying float vKind;
void main(){vec3 p=vP,n=normalize(vN),to=vec3(0.,4.5,20.)-p,V=normalize(cameraPosition-p);float light=max(.0,dot(n,normalize(to+.001)))/(1.+dot(to,to)*.008),rim=max(0.,dot(n,normalize(vec3(-.5,.5,.7))));vec4 tex=texture2D(tGrain,vec2(p.x*.035,p.y*.035)),fine=texture2D(tGrain,vec2(p.x*.24,p.y*.28));float nd=dot(n,V);if(uReturn>0.&&uOut<.995&&nd<=0.)discard;float edge=1.-clamp(nd,0.,1.);edge*=edge;
 vec3 c=vec3(.27,.18,.10)*(.28+.56*rim+1.0*light); if(vKind<.5){vec2 q=(p.xy-vec2(0.,4.5))/vec2(4.25,5.25);float r=length(q),a=atan(q.y,q.x),stroke=(1.-smoothstep(.18,.25,abs(r-(1.22+.035*sin(a*5.)+.025*(tex.g-.5)))))*smoothstep(.08,.28,abs(a-.42));
   c=vec3(.74,.53,.29)*(.36+.54*rim+1.22*light)*(.86+.16*tex.g+.09*tex.r+.04*fine.b);c+=vec3(.45,.19,.035)*exp(-max(0.,r-1.)*6.)*light;
   float gleam=pow(max(0.,dot(n,normalize(V+normalize(to+.001)))),14.);vec3 wet=vec3(.012,.010,.019)+vec3(.26,.16,.11)*gleam*(.35+.65*tex.g)+vec3(.06,.04,.025)*edge;
   // Leave the lower part of the page clear for the opening. The small sun
   // and distant slopes give way to the horse when the scroll comes back.
   float sun=length(p.xy-vec2(5.,25.))+.16*(tex.g-.5);
   c=mix(c,vec3(.68,.073,.022)*(.74+.4*tex.g),(1.-smoothstep(4.3,4.53,sun))*(1.-uGreat));
   for(int i=0;i<3;i++){
     float j=float(i),x=p.x*.032+.3*j;
     float cliff=texture2D(tGrain,vec2(x,.13+.27*j)).g;
     float tooth=texture2D(tGrain,vec2(4.1*x,.42)).g;
     float h=18.-3.6*j+4.8*(cliff-.32)+1.3*(tooth-.5)+.16*abs(p.x)+.09*fine.b;
     float d=h-p.y,wash=smoothstep(-.09,.15,d)*exp(-max(0.,d)*(.19+.11*j));
     c=mix(c,vec3(.041,.037,.054),wash*(.51+.17*j)*(1.-.79*uReturn));
   }
   c=mix(c,wet,stroke*(1.-.45*uReturn));
   vec2 w=vec2(p.x/13.7+.02,(p.y-22.)/10.6+1.07);if(uReturn>0.&&uIris<1.)w=mix(w,uView.xy+vClip.xy/vClip.w*uView.zw,1.-uIris);vec2 t=(w-uLow)/uSize;vec2 in2=step(0.,t)*step(t,vec2(1.));float inside=in2.x*in2.y,art=uReturn*smoothstep(10.,13.,p.y)*(1.-smoothstep(33.1,34.5,p.y))*(1.-smoothstep(17.,19.,abs(p.x)));
   vec4 D=texture2D(tDrawn,clamp(t,0.,1.))*inside,I=texture2D(tI,clamp(t,0.,1.))*inside*uSim;
   float red=1.-smoothstep(-.018,.018,length(w-uDisc.xy)-max(0.,uDisc.z)*(1.+.02*(tex.g-.5)));c=mix(c,vec3(.52,.040,.023)*(.7+.45*tex.g),red*art);
   float black=max(D.b*(1.-D.g),smoothstep(.36,.64,I.r+.10*(tex.g-.5))*(1.-D.g));c=mix(c,wet,black*art);
   // A broad worn vermilion seal pressed in one corner of the paper.
   vec2 seal=abs(p.xy-vec2(13.,1.4))+.09*(fine.gb-.5);
   float square=max(seal.x,seal.y),petal=length(seal-vec2(.58));
   float stamp=(1.-smoothstep(1.76,1.87,square))*smoothstep(.16,.34,fine.b+.15);
   stamp*=smoothstep(.05,.13,abs(square-1.45))*smoothstep(.09,.17,abs(petal-.48));
   c=mix(c,vec3(.59,.055,.026),stamp*.89);}
 else if(vKind<1.5)c=vec3(.25,.13,.056)*(.35+.5*rim+light)*(.63+.37*tex.r);
 else{
   float ferrule=1.-smoothstep(.18,.25,abs(abs(p.x)-19.86));
   c=mix(vec3(.18,.081,.032),vec3(.98,.61,.21),ferrule)*(.24+.66*rim+1.3*light)*(.65+.25*tex.r+.1*fine.g);
 }
 c+=her(p,n)*vec3(.49,.33,.15);gl_FragColor=vec4(c*uOut,uOut);}`
// World coordinates of the painted front, in the same measure as the ink texture.
const bend=(x,y)=>26.5+Math.min(1,(y+4)/4,(36-y)/4)*(2.1-.011*x*x+.27*Math.sin(y*.14+x*.11))
export function artPoint(x,y,out){x=(x-.02)*13.7;y=(y-1.07)*10.6+22;return out.set(x,y,bend(x,y)+.22)}
export function* body(THREE){
 const at=[],norm=[],uv=[],kind=[],ix=[],N=100,R=14,low=-4,high=36,V=(x,y,z)=>new THREE.Vector3(x,y,z)
 const vertex=(p,n,k)=>{at.push(...p);norm.push(...n);uv.push((p[0]+20)/40,(p[1]+4)/40);kind.push(k)}
 // The free middle bows forward. Both ends tuck into the wooden rollers.
 const point=(i,j,side)=>{let a=i/N*Math.PI*2,c=Math.cos(a),s=Math.sin(a),x0=4.25*c,y0=4.5+5.25*s,dist=Math.min(c>0?19/Math.max(c,.001):-19/Math.min(c,-.001),s>0?(high-4.5)/Math.max(s,.001):(low-4.5)/Math.min(s,-.001)),k=j/R,x=x0+(dist*c-x0)*k,y=y0+(4.5+dist*s-y0)*k;return [x,y,bend(x,y)+side*.22]}
 const put=function*(g,k,x=0,y=0,z=0){let o=at.length/3,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){vertex([p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z],[n.getX(i),n.getY(i),n.getZ(i)],k);if(i%160===159)yield "wood grain"}for(const q of g.index.array)ix.push(o+q);g.dispose()}
 // Rounded ends of old dark rods, along the upper and lower paper edges. They stand before the paper, so they come first: while the scroll fades nothing shows through them.
 for(let y of [low,high]){const rod=new THREE.CylinderGeometry(1.15,1.15,41,24,2);rod.rotateZ(Math.PI*.5);yield* put(rod,2,0,y,26.5);yield "wooden rod";for(const x of [-21.1,21.1]){const cap=new THREE.SphereGeometry(1.28,16,10);cap.scale(.94,1,1);yield* put(cap,2,x,y,26.5);yield "rod end"}}
 // Front and back, both true surfaces. The ellipse goes right through; curved edges close between.
 for(const side of [1,-1]){const o=at.length/3;for(let j=0;j<=R;j++){for(let i=0;i<=N;i++){let p=point(i,j,side),x=p[0],y=p[1],n=V((bend(x-.01,y)-bend(x+.01,y))*50,(bend(x,y-.01)-bend(x,y+.01))*50,1).normalize().multiplyScalar(side);vertex(p,n.toArray(),0)}yield "paper folds"}for(let j=0;j<R;j++){for(let i=0;i<N;i++){let p=o+j*(N+1)+i,q=p+N+1;if(side>0)ix.push(p,p+1,q,p+1,q+1,q);else ix.push(p,q,p+1,p+1,q,q+1)}if(j%3===2)yield "paper seams"}}
 for(const j of [0,R]){const o=at.length/3;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,n=[Math.cos(a)*(j?1:-1),Math.sin(a)*(j?1:-1),0];vertex(point(i,j,1),n,1);vertex(point(i,j,-1),n,1)}for(let i=0;i<N;i++){const p=o+i*2;ix.push(p,p+1,p+2,p+1,p+3,p+2)}yield "paper edge"}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "scroll positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));yield "scroll normals";g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield "scroll surface";g.setIndex(ix);return g
}
