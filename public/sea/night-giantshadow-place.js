// A single still life of clay, fruit and old wood in the sea. All in sea metres.
import {HER} from "./night-her.js"
export const GATE=[0,4,29], BOX=[-29,-3,2,29,37,43]
export const OUT_V=/* glsl */`attribute float aMat,aMotion; uniform float uTime,uJoin; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
void main(){vec3 p=position;p.x+=aMotion*.90*sin(uTime*.38)*(1.-uJoin);vOuter=p;vN=normal;vGrain=uv;vMat=aMat;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const OUT_F=HER+/* glsl */`uniform float uOut,uTime,uJoin; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
void main(){vec3 p=vOuter,n=normalize(vN),light=vec3(.5+.90*sin(uTime*.38)*(1.-uJoin),3.7,16.)-p,V=normalize(cameraPosition-p);float r=dot(light,light),warm=max(.10,dot(n,normalize(light+.001)))/(1.+r*.026),side=max(0.,dot(n,normalize(vec3(-.6,.6,.5))));
 vec3 c=vec3(.095,.045,.022),base=c;
 if(vMat<.5){float b=.65+.35*sin(p.z*4.+.25*sin(p.x*1.1))+.12*sin(p.z*13.+p.x*.2);base=vec3(.20,.083,.029)*b;}
 else if(vMat<1.5){float q=.6+.4*sin(p.y*3.1+.12*sin(vGrain.x*40.));float bands=1.-.45*smoothstep(.45,.9,sin(p.y*.74));float shine=pow(max(0.,dot(n,normalize(V+normalize(light+.001)))),12.);base=vec3(.28,.095,.040)*(.73+.27*q)*bands; c+=vec3(.47,.20,.075)*shine*warm;}
 else if(vMat<2.5){float q=.77+.23*sin(vGrain.x*95.)*sin(p.y*1.4);base=mix(vec3(.28,.18,.038),vec3(.51,.34,.07),smoothstep(6.,14.,p.y))*q;}
 else if(vMat<3.5){base=vec3(.60,.46,.29)*(.87+.13*sin(p.x*2.7+p.y*4.));}
 else if(vMat<4.5){base=vec3(.135,.075,.037)*(.8+.2*sin(p.x*.7+p.y*.36));}
 else if(vMat<5.5){base=vec3(.25,.105,.018);c+=vec3(1.8,.65,.13);}else base=vec3(.040,.023,.032);
 c=base*(.24+.52*side+2.4*warm)+c*.18+vec3(.012,.018,.038)*side; if(vMat>4.5&&vMat<5.5)c+=vec3(2.0,.72,.16);
 c+=her(p,n)*vec3(.55,.33,.17);gl_FragColor=vec4(c*uOut,uOut);}`
export function* exterior(THREE){
 const at=[],nor=[],uv=[],kind=[],motion=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z);
 let moves=0;const put=function*(g,k,x=0,y=0,z=0){const o=at.length/3,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){at.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);nor.push(N.getX(i),N.getY(i),N.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0);kind.push(k);motion.push(moves);if(i%128===127)yield "still life corners"}if(g.index){let j=0;for(const i of g.index.array){ix.push(o+i);if(++j%1000===0)yield "still life indices"}}else for(let i=0;i<P.count;i++){ix.push(o+i);if(i%1000===999)yield "still life indices"}g.dispose()};
 const lathe=(rows,k,x,z,sides=36)=>put(new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),sides),k,x,0,z)
 const tube=(rows,r,k)=>put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rows.map(p=>V(...p))),40,r,10,false),k)
 yield* put(new THREE.BoxGeometry(54,2.5,34),0,0,-1.25,23);yield "old shelf"
 yield* put(new THREE.BoxGeometry(52,.40,.8),0,0,-.34,40.1);yield "the worn lip"
 // An open mouth and the neck's inner wall; a wide-bellied turned jar, not a flat silhouette.
 yield* lathe([[0,0],[5.6,0],[6.8,.7],[8.9,3],[10.0,7],[10.7,12],[10.2,17],[8.3,22],[5.6,25.2],[3.8,26.3],[3.6,30.4],[5.0,31.4],[5.2,33.1],[4.6,34],[3.3,34],[3.2,31.8],[2.7,30.4],[2.8,27],[2.1,25],[0,25]],1,-15,24,44);yield "the clay jug"
 // A tall, sweeping handle which is the entrance itself: clear of the passing eye at x=0.
 yield* tube([[-10,25,24],[-4.5,24.2,27.5],[4,21.5,29],[8.1,14.7,29.2],[7.6,8.1,29.2],[4,1.10,28.7],[-7,.25,25]],1.45,1);yield "the arch of the handle"
 yield* lathe([[0,0],[3,.4],[5,1.7],[5.9,4],[5.7,7.3],[4.8,9.7],[3.5,11.1],[2.3,14.4],[1.0,16.4],[0,17]],2,16,23,32);yield "pear"
 yield* tube([[16,16,23],[16.4,18.3,23.5],[17.3,19.4,23.4]],.37,0);yield "the pear stem"
 for(const [x,z,s] of [[10,33,1],[17.2,35,.84],[24,32,.94]]){const rows=[[0,0],[1.5,.35],[2.45,1.65],[2.8,3.1],[2.6,4.7],[1.8,6.1],[.8,6.7],[0,6.9]].map(([r,y])=>[r*s,y*s]);yield* lathe(rows,3,x,z,24);yield "eggs"}
 // A small shaped fragment of plaster is the receiving surface, with rounded shoulders and a solid back.
 {const q=new THREE.Shape();q.moveTo(-20,0);q.bezierCurveTo(-24,8,-20,21,-14,28);q.bezierCurveTo(-7,36,7,35,15,28);q.bezierCurveTo(21,21,23,6,19,0);q.closePath();const g=new THREE.ExtrudeGeometry(q,{depth:1.3,bevelEnabled:true,bevelSize:.65,bevelThickness:.5,bevelSegments:2,curveSegments:18});yield* put(g,4,0,0,7);yield "old plaster"}
 // A real tiny lamp at the foot of the plaster, visible beyond the handle.
 moves=1;yield* lathe([[0,0],[1.10,0],[1.05,.35],[.65,.5],[0,.54]],0,.5,16,16);yield "lamp base"
 {const g=new THREE.SphereGeometry(.48,12,8);g.scale(.68,2.1,.68);yield* put(g,5,.5,1.65,16);yield "flame"}
 for(let i=0;i<4;i++){let a=(i+.5)*Math.PI*.5;yield* put(new THREE.BoxGeometry(.14,2.5,.14),0,.5+.7*Math.cos(a),1.65,16+.7*Math.sin(a))}yield "lantern bars"
 {const g=new THREE.CylinderGeometry(.75,1,.36,16);yield* put(g,0,.5,3,16)}yield "lantern cap"
 // The tiny carrier beside the lantern is clothed, with neck, shoulders, arms and separate legs.
 {const g=new THREE.SphereGeometry(.39,12,8);g.scale(.78,1.13,.8);yield* put(g,6,-.85,3,16.05)}yield "carrier head"
 {const g=new THREE.CylinderGeometry(.27,.34,.35,12);yield* put(g,6,-.85,2.56,16.05)}yield "carrier neck"
 yield* lathe([[0,.82],[.72,.82],[.60,1.30],[.43,2.00],[.42,2.32],[.50,2.43],[.0,2.53]],6,-.85,16.05,16);yield "carrier coat"
 yield* tube([[-.99,.95,16.05],[-1.08,.46,16.03],[-1.15,.12,16.19]],.13,6);yield "carrier leg"
 yield* tube([[-.67,.95,16.05],[-.55,.46,16.05],[-.43,.12,15.99]],.13,6);yield "carrier leg"
 yield* tube([[-.40,2.35,16.05],[.02,2.03,16.18],[.26,2.55,16.05]],.12,6);yield "carrier arm"
 yield* tube([[-1.25,2.35,16.05],[-1.42,1.78,16.17],[-1.33,1.56,16.24]],.12,6);yield "carrier arm"
 moves=0
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "still life positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aMat",new THREE.Float32BufferAttribute(kind,1));g.setAttribute("aMotion",new THREE.Float32BufferAttribute(motion,1));yield "still life surfaces";g.setIndex(ix);return g
}
