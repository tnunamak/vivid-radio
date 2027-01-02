// A painting that hangs in the sea: depth in its carved gold and in the room inside it, not a hole painted on the front.
import {HER} from "./night-her.js"
export const GATE=[0,4.5,29],BOX=[-19,-5,16,19,43,34],INNER=[14,18],CENTRE=17
export const OUT_V=`attribute float aKind;varying vec3 vP,vN;varying vec2 vG;varying float vKind;void main(){vP=position;vN=normal;vG=uv;vKind=aKind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const OUT_F=HER+`uniform float uT,uOut,uReturn,uLamp;varying vec3 vP,vN;varying vec2 vG;varying float vKind;
float hashP(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float grainP(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashP(a),hashP(a+vec2(1.,0.)),f.x),mix(hashP(a+vec2(0.,1.)),hashP(a+1.),f.x),f.y);}
void main(){vec3 p=vP,n=normalize(vN),to=vec3(0.,40.7,32.)-p,V=normalize(cameraPosition-p);float fall=1./(1.+dot(to,to)*.005),lit=max(.0,dot(n,normalize(to+.001)))*fall,side=max(.0,dot(n,normalize(vec3(-.4,.65,.5))));float shine=pow(max(0.,dot(n,normalize(V+normalize(to+.001)))),18.);vec3 c=vec3(.06,.04,.025);float alpha=uOut;
 if(vKind<.5){float w=max(length(dFdx(p.xy)),length(dFdy(p.xy))),coarse=grainP(p.xy*.53+vG*.25),fine=(grainP(p.xy*3.7)-.5)*(1.-smoothstep(.22,.50,w*3.7));float wear=smoothstep(.27,.66,coarse+.18*side+.10*fine);
   vec3 bole=vec3(.19,.046,.023),gold=vec3(.62,.34,.082);float slip=vKind<.1?smoothstep(.74,.93,vG.y):0.;
   c=mix(bole,gold,wear)*(.14+.48*side+2.2*lit)*(1.+.14*fine)+vec3(.94,.53,.21)*shine*(.22+1.2*fall)*wear;
   c=mix(c,vec3(.045,.033,.025)*(.45+.8*lit),slip*.83);c+=vec3(.25,.13,.042)*shine*wear*(1.-slip);}
 else if(vKind<1.5){float grain=grainP(vec2(p.x*.34+p.z*.46,p.y*.27)),edge=smoothstep(18.,27.,p.z),lip=exp(-abs(p.z-26.7)*2.8);
   vec3 mount=vec3(.045,.039,.025)*(.55+.65*grain)*(.36+.60*side+.8*lit);mount*=1.-.66*lip;vec2 g=vec2(p.x,p.z);float soil=grainP(g*vec2(.6,1.1));float root=abs(sin(abs(p.x)*1.3+p.z*.7+.7*sin(p.z*.8)));
   vec3 ground=vec3(.050,.077,.090)*(.55+.72*soil)*(1.-.25*exp(-root*16.))*(.45+.65*lit);c=mix(mount,ground,(1.-smoothstep(-.95,-.50,p.y))*edge);}
 else if(vKind<2.5)c=vec3(.40,.20,.055)*(.18+.50*side+1.45*lit)+vec3(.84,.42,.12)*shine*.7;
 else {float bark=smoothstep(.38,.68,grainP(vec2(p.x*1.8+p.z*.6,p.y*13.)));c=mix(vec3(.075,.08,.105),vec3(.38,.43,.52),.2+.8*side)*(.65+.8*lit)*(1.-.65*bark);alpha*=1.-uReturn;}
 c+=her(p,n)*vec3(.48,.31,.12);if(alpha<.002)discard;gl_FragColor=vec4(c*alpha,alpha);}`
export function* frame(THREE){
 const at=[],norm=[],uv=[],kind=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z)
 const add=(p,n,k,g=[0,0])=>{at.push(...p);norm.push(...n);uv.push(...g);kind.push(k)}
 // Mitered rectangular moulding: outer step, rounded shoulder, sunk channel, carved leaf band, narrow bright lip and rear rebate.
 const profile=[[17,21,27.2],[17,21,28.5],[16.8,20.8,29.6],[16.3,20.3,30.3],[15.75,19.75,30.6],[15.25,19.25,29.65],[14.80,18.80,29.8],[14.45,18.45,30.5],[14.08,18.08,30.7],[14,18,30.1],[14,18,27.0],[17,21,27.2]]
 const sign=[[-1,-1],[1,-1],[1,1],[-1,1]],corner=(r,i)=>[r[0]*sign[i][0],CENTRE+r[1]*sign[i][1],r[2]]
 for(let side=0;side<4;side++){const next=(side+1)%4;for(let j=0;j<profile.length-1;j++){let a=corner(profile[j],side),b=corner(profile[j],next),c=corner(profile[j+1],next),d=corner(profile[j+1],side),n=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(),w=V(...a).distanceTo(V(...b)),o=at.length/3;add(a,n.toArray(),0,[0,j/(profile.length-1)]);add(b,n.toArray(),0,[w,j/(profile.length-1)]);add(c,n.toArray(),0,[w,(j+1)/(profile.length-1)]);add(d,n.toArray(),0,[0,(j+1)/(profile.length-1)]);ix.push(o,o+1,o+2,o,o+2,o+3)}yield "mitered gold"}
 // Sides of the deep room just behind the lip, tapered into the painted canvas.
 const front=[[ -14,-1,27.0],[14,-1,27.0],[14,35,27.0],[-14,35,27.0]],back=[[-13,-1,18],[13,-1,18],[13,34.3,18],[-13,34.3,18]]
 for(let j=0;j<4;j++){let k=(j+1)%4,a=front[j],b=front[k],c=back[k],d=back[j],nn=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(),o=at.length/3;for(const p of [a,b,c,d])add(p,nn.toArray(),1,[p[0]*.1,p[1]*.1]);ix.push(o,o+1,o+2,o,o+2,o+3)}yield "the room behind"
 const put=function*(g,k,x=0,y=0,z=0){let o=at.length/3,p=g.attributes.position,n=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<p.count;i++){add([p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z],[n.getX(i),n.getY(i),n.getZ(i)],k,U?[U.getX(i),U.getY(i)]:[0,0]);if(i%160===159)yield "carving"}for(const q of g.index.array)ix.push(q+o);g.dispose()}
 // Shells set into the corners and leaves at the middles: real raised and fluted relief, not repeated painted squares.
 const carving=(size,angle,shell)=>{const a=[],u=[],ix=[],N=20,R=5;for(let k=0;k<=R;k++)for(let i=0;i<=N;i++){const t=k/R,q=2*Math.PI*i/N,cs=Math.cos(q),sn=Math.sin(q),flute=.5+.5*Math.cos(q*(shell?9:5)),r=size*t*(shell?(.91+.09*flute):(.59+.41*Math.abs(sn))*(.95+.05*flute)),x=r*cs*(shell?1:.72),y=r*sn*(shell?.84:1.22),z=.18+.64*Math.sin(Math.PI*t*.78)*(shell?.62+.38*flute:.65+.35*Math.cos(q*4.)**2);a.push(x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle),z);u.push(i/N,t);if(k&&i){const o=k*(N+1)+i;ix.push(o-N-2,o,o-N-1,o-N-2,o-1,o)}}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(a,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();for(let i=0;i<=N;i++)g.attributes.normal.setXYZ(i,0,0,1);return g}
 for(const [x,y] of sign){yield* put(carving(1.33,Math.atan2(y,x)-Math.PI*.5,true),.25,x*15.65,CENTRE+y*19.65,30.28);yield "fluted shell"}
 for(const [x,y,a] of [[0,-19.7,0],[0,19.7,Math.PI],[-15.65,0,-Math.PI*.5],[15.65,0,Math.PI*.5]]){yield* put(carving(1.3,a,false),.25,x,CENTRE+y,30.28);yield "raised gilded leaf"}

 {let g=new THREE.CylinderGeometry(.71,.85,12,24);g.rotateZ(Math.PI*.5);yield* put(g,2,0,40.5,31.3);yield "picture lamp"}
 for(let x of [-3.8,3.8]){const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x,37.2,28),V(x,39.1,28),V(x,40.6,30),V(x,40.5,31.3)]),20,.26,8,false);yield* put(g,2);yield "brass bracket"}
 // Two actual slender birches in the deep picture, off to either side of the clear gate. Their branches give the near canvas parallax.
 const limb=(a,b,r0,r1)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r1,r0,d.length(),10);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const mid=A.add(B).multiplyScalar(.5);return put(g,4,mid.x,mid.y,mid.z)}
 for(const s of [-1,1]){const x=s*10.1,z=23+s*.8;yield* limb([x,-1,z],[x+s*.5,10.2,z-.5],.59,.38);yield "near birch"
   yield* limb([x+s*.5,10.2,z-.5],[x+s*.8,21,z-.6],.38,.13);yield "birch top"
   yield* limb([x+s*.5,10.5,z-.5],[x-s*3.1,17.2,z-1.2],.23,.04);yield "birch branch"
   yield* limb([x+s*.7,15.0,z-.6],[x-s*1.4,21.8,z+.7],.15,.03);yield "fine birch";for(const d of [-1,1])yield* limb([x,-.75,z],[x+d*1.4,-.98,z+.55],.19,.045);yield "painted roots"}
 // Deep green canvas back. Interior paint lies in front of this at z18.04.
 {const g=new THREE.BoxGeometry(26,35.3,.24);yield* put(g,1,0,16.65,17.82);yield "canvas backing"}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "frame positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield "frame surfaces";g.setIndex(ix);return g
}
export function picture(THREE){const p=new THREE.PlaneGeometry(26,35.3);p.translate(0,16.65,18.08);p.setAttribute("aKind",new THREE.Float32BufferAttribute([3,3,3,3],1));return p}
