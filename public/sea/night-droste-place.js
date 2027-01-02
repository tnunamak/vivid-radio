// A painting that hangs in the sea: depth in its carved gold and in the room inside it, not a hole painted on the front.
import {HER} from "./night-her.js"
export const GATE=[0,4.5,29],BOX=[-18.7,-5.7,16.4,18.7,45.6,34.3],INNER=[14,18],CENTRE=17
export const OUT_V=`uniform float uT;uniform highp vec4 uHerAt;attribute float aKind;varying vec3 vP,vN;varying vec2 vG;varying float vKind;void main(){vP=position;vN=normal;vG=uv;vKind=aKind;if(aKind>3.1&&aKind<3.5){vec3 centre=position;centre.xy-=uv*normal.x;float drift=fract(uT*.23+centre.z*.37);centre.z+=6.*drift;centre.x+=.65*sin(drift*6.28+centre.y);centre.y-=8.*drift;vec4 v=viewMatrix*vec4(centre,1.);float dist=max(.01,-v.z),hd=max(.01,-(viewMatrix*vec4(uHerAt.xyz,1.)).z);float size=min(normal.x,.08*max(.01,uHerAt.w)*dist/hd);vN.z=smoothstep(0.,.18,drift)*(1.-smoothstep(.65,1.,drift))*smoothstep(.35,.70,dist/hd);v.xy+=uv*size;vP=centre;gl_Position=projectionMatrix*v;return;}gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`
export const OUT_F=HER+`uniform float uT,uOut,uReturn,uLamp;varying vec3 vP,vN;varying vec2 vG;varying float vKind;
float hashP(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float grainP(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashP(a),hashP(a+vec2(1.,0.)),f.x),mix(hashP(a+vec2(0.,1.)),hashP(a+1.),f.x),f.y);}
// vKind: 0 gold, .1 its string of pearls, .2 its leaves, 1 the room behind, 2 brass, 2.5 the light itself, 3 the air round it, 4 birch. On gold vG says: how far across, and how high it stands out of the hollows
void main(){ vec3 p=vP,n=normalize(vN),to=vec3(0.,39.9,32.6)-p,V=normalize(cameraPosition-p);
 if(vKind>2.9&&vKind<3.5){float d=dot(vG,vG);float a=max(1.-d,0.)*uOut;if(vKind>3.1)a*=vN.z;gl_FragColor=vKind>3.1?vec4(vec3(.75,.88,1.)*a,a):vec4(vec3(1.,.50,.17)*(.34*exp(-d*5.)+.10*exp(-d*1.6))*a,0.);return;}
 bool tall=abs(p.x)-14.>abs(p.y-17.)-18.;float w=max(length(dFdx(p.xy)),length(dFdy(p.xy))),along=tall?p.y-17.:p.x;
 if(vKind>.05&&vKind<.15){float x=(fract(along*2.1)-.5)*2.06,r=min(x*x+vG.x*vG.x,1.);vec2 off=tall?vec2(vG.x*sign(p.x),x):vec2(x,vG.x*sign(p.y-17.));n=normalize(vec3(off*(1.-smoothstep(.16,.40,w)),sqrt(1.-r)+.12));}
 vec2 q1=(p.xy+p.z*vec2(.7,.6))*.43;if(vKind>3.5)q1=vec2(p.x*1.8+p.z*.6,p.y*13.);else if(vKind>.5){q1=vec2(p.x*.34+p.z*.46,p.y*.27);}float a=grainP(q1),b=fract(a*7.3+.19);
 float fall=1./(1.+dot(to,to)*.005);to=normalize(to);float lit=max(0.,dot(n,to))*fall,side=max(0.,dot(n,vec3(-.439,.713,.548)));float shine=pow(max(0.,dot(n,normalize(V+to))),18.);vec3 c=vec3(.06,.04,.025);float shade=uOut;
 if(vKind<.5){ // old gold on red clay: dark in the hollows, clay where hands and brushes have rubbed the ridges
   float high=vKind>.05&&vKind<.15?1.-min(pow(abs(fract(along*2.1)-.5)*2.,2.)+vG.x*vG.x,1.)*.9:vG.y,fine=(b-.5)*(1.-smoothstep(.10,.28,w));
   if(vKind>.15&&vKind<.22){float vein=sin(abs(along)*13.-abs(vG.x)*9.);high*=1.-.22*(.5+.5*vein)*(1.-smoothstep(.10,.26,w));n.xy+=(tall?vec2(0.,1.):vec2(1.,0.))*vein*.12;}
   if(vKind>.27&&vKind<.4){float x=fract(along*1.55)-.5,near=1.-smoothstep(.14,.32,w),deep=max(1.-x*x*5.5,0.)*smoothstep(1.,.80,abs(vG.x)+x*x*.7);high=mix(.34,.66-.56*deep,near);n=normalize(n-(tall?vec3(0.,1.,0.):vec3(1.,0.,0.))*x*2.6*near*step(.02,deep));} // flutes
   float rub=smoothstep(.58,.80,high*.42+a*.30+fine*.55+.10),spark=pow(max(0.,dot(n,normalize(V+vec3(-.439,.713,.548)))),26.);
   c=mix(vec3(.62,.34,.085),vec3(.34,.085,.036),rub*.62)*(.045+.07*(.5+.5*n.y)+.52*side*side+2.3*lit)*(.90+.25*a+.30*fine);
   c+=vec3(1.15,.72,.28)*(shine*(.15+1.3*fall)+.50*spark)*(1.-.75*rub);c*=.10+.90*smoothstep(.02,.72,high);
   c*=1.-.52*smoothstep(.40,.95,n.y);
   c+=vec3(.030,.060,.145)*max(0.,dot(n,normalize(vec3(0.,17.,25.)-p)))*(.3+.7*high);} // and the blue of the wood inside lies on what faces it
 else if(vKind<1.5){float edge=smoothstep(18.,27.,p.z),lip=exp(-abs(p.z-26.7)*2.8);
   vec3 mount=vec3(.045,.039,.025)*(.55+.65*a)*(.36+.60*side+.8*lit);mount*=1.-.66*lip;
   vec3 ground=vec3(.10,.17,.26)*(.55+.72*b)*(.45+.65*lit+.75*uReturn);c=mix(mount,ground,(1.-smoothstep(-.95,-.50,p.y))*edge);}
 else if(vKind<2.2)c=dot(n,V)<0.&&vG.y>1.5?vec3(1.5,.74,.25)*uLamp:vec3(.42,.22,.062)*(.08+.55*side+.5*lit)+vec3(.95,.55,.19)*shine*.5; // brass; the inside of the shade is full of light
 else if(vKind<3.)c=vec3(3.4,1.95,.80)*uLamp;
 else {float bark=smoothstep(.38,.68,a);c=mix(vec3(.075,.08,.105),vec3(.38,.43,.52),.2+.8*side)*(.65+.8*lit)*(1.-.65*bark);}
 c+=her(p,n)*vec3(.48,.31,.12);gl_FragColor=vec4(c*shade,uOut);}`
export function* frame(THREE){
 const at=[],norm=[],uv=[],kind=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z)
 const add=(p,n,k,g=[0,0])=>{at.push(...p);norm.push(...n);uv.push(...g);kind.push(k)}
 // The same area-weighted normals as the geometry does, in short pieces.
 const normals=function*(g){const p=g.attributes.position.array,ix=g.index.array,n=new Float32Array(p.length)
   for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
     n[a]+=x;n[a+1]+=y;n[a+2]+=z;n[b]+=x;n[b+1]+=y;n[b+2]+=z;n[c]+=x;n[c+1]+=y;n[c+2]+=z;if(i%720===717)yield "the carved normals"}
   for(let i=0;i<n.length;i+=3){const h=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=h;n[i+1]/=h;n[i+2]/=h;if(i%720===717)yield "the carved normals"}g.setAttribute("normal",new THREE.BufferAttribute(n,3))}
 const put=function*(g,k,x=0,y=0,z=0){let o=at.length/3,p=g.attributes.position,n=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<p.count;i++){add([p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z],[n.getX(i),n.getY(i),n.getZ(i)],k,U?[U.getX(i),U.getY(i)]:[0,0]);if(i%240===239)yield "carving"}for(let j=0;j<g.index.array.length;j++){ix.push(g.index.array[j]+o);if(j%1500===1499)yield "the edges of the carving"}g.dispose()}
 // The moulding, mitred at the corners. Across it, from the opening outwards (w, z, how high it stands out): the reveal and a bright lip, pearls, a deep hollow, a round of laurel leaves, and a stepped back.
 const SIDES=[[0,-1,14,18],[1,0,18,14],[0,1,14,18],[-1,0,18,14]] // the way outwards, half the length along, half the distance across
 const spot=(S,w,u,z)=>S[0]?[S[0]*(S[3]+w),CENTRE+u,z]:[u,CENTRE+S[1]*(S[3]+w),z]
 const strips=[[0,[-.10,27,.1],[-.10,27.25,.5],[-.04,27.34,.55],[.02,27.42,.2]],[.3,[.02,27.42,-1],[.12,28.2,0],[.05,29.02,1]],[0,[.05,29.02,.15],[-.05,29.12,.5],[-.07,29.25,.62],[0,29.38,.3],[.08,29.6,.14],[.08,29.85,.2],[.03,30.05,.7],[.12,30.24,1],[.24,30.2,.9],[.31,30,.3]],[.1,[.31,30.08,-1],[.79,30.08,1]],[0,[.79,30,.3],[.87,30.12,.9],[.95,30,.75],[1.02,29.72,.35],[1.14,29.5,.16],[1.27,29.5,.1],[1.38,29.72,.1]],
   [0,[2.42,29.72,.1],[2.50,29.95,.5],[2.60,30.03,1],[2.70,29.95,.8],[2.74,29.6,.4]],[0,[2.74,29.55,.4],[2.96,29.5,.9],[3.04,29.35,.9],[3.06,28.6,.6],[3.06,27.2,.2],[-.10,27,.1]]]
 for(const S of SIDES){for(const [k,...line] of strips){const o=at.length/3,N=line.map((_,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(a[1]-b[1])/l,(b[0]-a[0])/l]})
   line.forEach(([w,z,h],i)=>{for(const e of [-1,1])add(spot(S,w,e*(S[2]+w),z),[S[0]*N[i][0],S[1]*N[i][0],N[i][1]],k,k?[h,.5]:[0,h])});for(let i=0;i<line.length-1;i++){const a=o+2*i;ix.push(a,a+1,a+3,a,a+3,a+2)}}yield "mitred gold"}
 // Laurel, leaf over leaf, from the corners to the middle of every side. The rows of points follow the edge of the leaves, so that each has a sharp tip.
 const F=[0,.07,.20,.42,.66,.86],ACROSS=12,RISE=[0,1,.97,.80,.58,.34]
 for(const S of SIDES)for(const e of [-1,1]){const half=S[2]+1.9,n=Math.round(half/1.28),L=half/n,a=[],g=[],q=[],row=ACROSS+1
   for(let i=-1;i<=n;i++){for(let f=0;f<F.length;f++)for(let k=0;k<=ACROSS;k++){const s=2*k/ACROSS-1,r=Math.abs(s),w=1.9+.53*s,rise=RISE[f]*(1-.55*r*r)*(r<.01?.80:1),u=Math.max(0,Math.min(S[2]+w,(i+F[f]+.62*Math.pow(r,1.5))*L))
     a.push(...spot(S,w,e*u,29.72+.52*Math.sqrt(1-r*r*.998)+.34*rise));g.push(s,(.10+.90*rise)*(1-.55*r**6));const o=g.length/2-1;if(k&&o>=row){const A=o-row-1,B=o-row,C=o-1;S[0]+S[1]>0===(S[0]?e<0:e>0)?q.push(A,B,C,B,o,C):q.push(A,C,B,B,C,o)}}if(i%3===2)yield "a row of laurel"}
   const G=new THREE.BufferGeometry();G.setAttribute("position",new THREE.Float32BufferAttribute(a,3));G.setAttribute("uv",new THREE.Float32BufferAttribute(g,2));G.setIndex(q);yield "laurel";yield* normals(G);const nn=G.attributes.normal;for(let i=0;i<nn.count;i++){if(nn.getZ(i)<0)nn.setXYZ(i,-nn.getX(i),-nn.getY(i),-nn.getZ(i));if(i%240===239)yield "laurel normals"}yield "laurel";yield* put(G,.2)}
 // Sides of the deep room just behind the lip, tapered into the painted canvas.
 const front=[[ -14,-1,27.0],[14,-1,27.0],[14,35,27.0],[-14,35,27.0]],back=[[-13,-1,18],[13,-1,18],[13,34.3,18],[-13,34.3,18]]
 for(let j=0;j<4;j++){let k=(j+1)%4,a=front[j],b=front[k],c=back[k],d=back[j],nn=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(),o=at.length/3;for(const p of [a,b,c,d])add(p,nn.toArray(),1,[p[0]*.1,p[1]*.1]);ix.push(o,o+1,o+2,o,o+2,o+3)}yield "the room behind"
 // Shells set into the corners and leaves at the middles: real raised and fluted relief, not repeated painted squares.
 const carving=function*(size,angle,shell){const a=[],u=[],ix=[],N=shell?90:60,R=shell?7:11;for(let k=0;k<=R;k++){for(let i=0;i<=N;i++){const t=k/R,q=2*Math.PI*i/N,cs=Math.cos(q),sn=Math.sin(q),flute=.5+.5*Math.cos(q*(shell?9:5)),petal=Math.abs(Math.cos(q*4)),inner=Math.abs(Math.sin(q*4)),r=size*t*(shell?.91+.09*flute:t>.6?.80+.20*petal**.6:1),x=r*cs,y=r*sn*(shell?.84:1),z=shell?.18+.64*Math.sin(Math.PI*t*.78)*(.62+.38*flute):t<.2?.95:t<.35?.62:t<.64?.50+.42*inner**.7*Math.sin(Math.PI*(t-.2)/.5):.10+.52*petal**.7*Math.sin(Math.PI*Math.min(1,(t-.5)/.56));a.push(x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle),z);u.push(0,Math.min(1,shell?(.25+.75*flute)*(.35+.9*Math.sin(Math.PI*(.12+.80*t))):.08+1.05*z));if(k&&i){const o=k*(N+1)+i;ix.push(o-N-2,o,o-N-1,o-N-2,o-1,o)}}if(k%2===1)yield "a ring of the shell"}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(a,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);yield* normals(g);for(let i=0;i<=N;i++)g.attributes.normal.setXYZ(i,0,0,1);return g}
 for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){yield* put(yield* carving(1.78,Math.atan2(y,x)-Math.PI*.5,true),.26,x*15.85,CENTRE+y*19.85,30.2);yield "fluted shell"}
 for(const [x,y,a] of [[0,-19.9,0],[0,19.9,Math.PI],[-15.9,0,-Math.PI*.5],[15.9,0,Math.PI*.5]]){yield* put(yield* carving(1.30,a,false),.26,x,CENTRE+y,30.18);yield "raised gilded leaf"}

 // The lamp: half a tube of brass, open below, on one bent arm that comes up from behind the frame.
 const brass=function*(g,k,x,y,z,shade=0){const U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,0,shade);yield* put(g,k,x,y,z);yield "the lamp"}
 {const g=new THREE.CylinderGeometry(.82,.82,10.4,18,1,true,-.25,Math.PI+.5);g.rotateZ(Math.PI*.5);yield* brass(g,2,0,40.35,32.2,2)}
 for(const e of [-1,1]){const g=new THREE.SphereGeometry(.84,14,8,0,Math.PI*2,0,Math.PI*.5);g.scale(1,.28,1);g.rotateZ(-e*Math.PI*.5);yield* brass(g,2,e*5.2,40.35,32.2)}
 {const g=new THREE.CylinderGeometry(.20,.20,9.9,10);g.rotateZ(Math.PI*.5);yield* brass(g,2.5,0,39.98,32.2)}
 yield* brass(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0,37.2,29.2),V(0,39.2,28.9),V(0,41.3,29.1),V(0,42.25,30.3),V(0,41.95,31.6),V(0,41.1,32.2)]),28,.21,8,false),2)
 {const g=new THREE.SphereGeometry(.62,14,10);g.scale(1,.7,1);yield* brass(g,2,0,38.15,29.1)}
 {const g=new THREE.PlaneGeometry(26,9.6);const U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,U.getX(i)*2-1,U.getY(i)*2-1);yield* put(g,3,0,39.6,27.05);yield "its light"}
 // Two actual slender birches in the deep picture, off to either side of the clear gate. Their branches give the near canvas parallax.
 const limb=(a,b,r0,r1)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r1,r0,d.length(),10);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const mid=A.add(B).multiplyScalar(.5);return put(g,4,mid.x,mid.y,mid.z)}
 for(const s of [-1,1]){const x=s*10.1,z=23+s*.8;yield* limb([x,-1,z],[x+s*.5,10.2,z-.5],.59,.38);yield "near birch"
   yield* limb([x+s*.5,10.2,z-.5],[x+s*.8,21,z-.6],.38,.13);yield "birch top"
   yield* limb([x+s*.5,10.5,z-.5],[x-s*3.1,17.2,z-1.2],.23,.04);yield "birch branch"
   yield* limb([x+s*.7,15.0,z-.6],[x-s*1.4,21.8,z+.7],.15,.03);yield "fine birch";for(const d of [-1,1])yield* limb([x,-.75,z],[x+d*1.4,-.98,z+.55],.19,.045);yield "painted roots"}
 // Deep green canvas back. Interior paint lies in front of this at z18.04.
 {const g=new THREE.BoxGeometry(26,35.3,.24);yield* put(g,1,0,16.65,17.82);yield "canvas backing"}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "frame positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield "frame surfaces";const indices=new (at.length/3>65535?Uint32Array:Uint16Array)(ix.length);for(let i=0;i<ix.length;i+=4096){const end=Math.min(ix.length,i+4096);for(let j=i;j<end;j++)indices[j]=ix[j];yield "frame triangle indices"}g.setIndex(new THREE.BufferAttribute(indices,1));return g
}

// The flakes have a real position before the frame. They shrink into the water at the edge of each small sheet.
export function* flurry(THREE){
 const p=[],n=[],uv=[],k=[],ix=[]
 for(let i=0;i<72;i++){const a=i*2.399963,b=(i*.6180339887)%1,c=(i*.754877666)%1,x=13*(b-.5)*2,y=6+c*27,z=18.5+4.2*((i*.56984029)%1),r=.06+.08*(.5+.5*Math.sin(a)),j=p.length/3
   for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(x+r*dx,y+r*dy,z);n.push(r,0,1);uv.push(dx,dy);k.push(3.2)}ix.push(j,j+1,j+2,j,j+2,j+3);if(i%24===23)yield "snow"}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(k,1));g.setIndex(ix);return g
}
