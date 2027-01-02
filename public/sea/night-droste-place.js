// A painting that hangs in the sea: depth in its carved gold and in the room inside it, not a hole painted on the front.
import {HER} from "./night-her.js"
export const GATE=[0,4.5,29],BOX=[-19,-5,16,19,43,34],INNER=[14,18],CENTRE=17
export const OUT_V=`attribute float aKind;varying vec3 vP,vN;varying vec2 vG;varying float vKind;void main(){vP=position;vN=normal;vG=uv;vKind=aKind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const OUT_F=HER+`uniform float uT,uOut,uReturn,uLamp;varying vec3 vP,vN;varying vec2 vG;varying float vKind;
float hashP(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float grainP(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashP(a),hashP(a+vec2(1.,0.)),f.x),mix(hashP(a+vec2(0.,1.)),hashP(a+1.),f.x),f.y);}
float boxP(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float segP(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(.0001,dot(d,d)),0.,1.));}
void main(){vec3 p=vP,n=normalize(vN),to=vec3(0.,40.7,32.)-p,V=normalize(cameraPosition-p);float fall=1./(1.+dot(to,to)*.005),lit=max(.0,dot(n,normalize(to+.001)))*fall,side=max(.0,dot(n,normalize(vec3(-.4,.65,.5))));float shine=pow(max(0.,dot(n,normalize(V+normalize(to+.001)))),18.);vec3 c=vec3(.06,.04,.025);float alpha=uOut;
 if(vKind<.5){float along=vG.x,across=vG.y,phase=along*1.18+.25*sin(along*.5),leaf=sin(phase+abs(across-.52)*5.)*.5+.5,vein=1.-smoothstep(.05,.15,abs(sin(phase+across*3.7)));float dust=grainP(p.xy*.8)+.18*grainP(p.xy*2.7);
   c=vec3(.58,.30,.065)*(.17+.43*side+2.2*lit+.15*leaf)*( .65+.23*leaf+.12*dust)+vec3(.81,.42,.13)*shine*(.35+1.3*fall);
   c*=1.-.20*vein*(1.-smoothstep(.25,.55,abs(across-.55)));}
 else if(vKind<1.5){float grain=grainP(vec2(p.x*.24+p.z*.36,p.y*.22));c=vec3(.035,.095,.060)*(.42+.45*side+.7*lit)*(.76+.25*grain);}
 else if(vKind<2.5)c=vec3(.40,.20,.055)*(.18+.50*side+1.45*lit)+vec3(.84,.42,.12)*shine*.7;
 else if(vKind<3.5){vec2 q=vec2((p.x/14.),(p.y-17.)/18.);float deep=1.-smoothstep(-.9,.85,q.y);c=mix(vec3(.018,.053,.085),vec3(.075,.13,.16),deep)*(.7+.4*grainP(q*vec2(7.,9.)));
   vec2 a=q-vec2(.08,.19);float d=abs(boxP(a,vec2(.23,.29)))-.025;c=mix(c,vec3(.67,.36,.10)*(1.+.6*exp(-abs(a.y-.25)*8.)),1.-smoothstep(.0,.02,d));
   vec2 j=q-vec2(-.10+.08*sin(uT*.35),-.34+.045*cos(uT*.30));float cap=(length((j-vec2(0.,.025))/vec2(.077,.057))-1.);float bell=(1.-smoothstep(-.09,.05,cap))*smoothstep(-.02,.045,j.y);float frill=0.;for(int i=0;i<5;i++){float s=float(i)*.023-.046;frill+=1.-smoothstep(.003,.012,segP(j,vec2(s,0.),vec2(s+.014*sin(uT*1.2+float(i)), -.11-.018*sin(float(i)*1.9))));}
   vec3 glow=vec3(.94,.53,.25);c+=glow*(.42*exp(-dot(j,j)*53.)+.85*bell+.22*frill);c+=vec3(.13,.22,.28)*exp(-abs(q.y-.05)*6.)*.30;alpha*=uReturn;}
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
 for(const [x,y] of sign){let g=new THREE.SphereGeometry(.9,16,10);g.scale(1,1,.36);yield* put(g,0,x*15.7,CENTRE+y*19.7,30.35);yield "corner rosette"}
 {let g=new THREE.CylinderGeometry(.71,.85,12,24);g.rotateZ(Math.PI*.5);yield* put(g,2,0,40.5,31.3);yield "picture lamp"}
 for(let x of [-3.8,3.8]){const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x,37.2,28),V(x,39.1,28),V(x,40.6,30),V(x,40.5,31.3)]),20,.26,8,false);yield* put(g,2);yield "brass bracket"}
 // Two actual slender birches in the deep picture, off to either side of the clear gate. Their branches give the near canvas parallax.
 const limb=(a,b,r0,r1)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r1,r0,d.length(),10);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const mid=A.add(B).multiplyScalar(.5);return put(g,4,mid.x,mid.y,mid.z)}
 for(const s of [-1,1]){const x=s*10.1,z=23+s*.8;yield* limb([x,-1,z],[x+s*.5,10.2,z-.5],.59,.38);yield "near birch"
   yield* limb([x+s*.5,10.2,z-.5],[x+s*.8,21,z-.6],.38,.13);yield "birch top"
   yield* limb([x+s*.5,10.5,z-.5],[x-s*3.1,17.2,z-1.2],.23,.04);yield "birch branch"
   yield* limb([x+s*.7,15.0,z-.6],[x-s*1.4,21.8,z+.7],.15,.03);yield "fine birch"}
 // Deep green canvas back. Interior paint lies in front of this at z18.04.
 {const g=new THREE.BoxGeometry(26,35.3,.24);yield* put(g,1,0,16.65,17.82);yield "canvas backing"}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "frame positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield "frame surfaces";g.setIndex(ix);return g
}
export function picture(THREE){const p=new THREE.PlaneGeometry(26,35.3);p.translate(0,16.65,18.08);p.setAttribute("aKind",new THREE.Float32BufferAttribute([3,3,3,3],1));return p}
