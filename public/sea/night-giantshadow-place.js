// A single still life of clay, fruit and old wood in the sea. All in sea metres.
import {HER} from "./night-her.js"
export const GATE=[0,4,29], BOX=[-29,-3,2,29,37,43], WIDE=[-30,-3,-4,30,71,43]
export const OUT_V=/* glsl */`attribute float aMat,aMotion; uniform float uTime,uJoin; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
void main(){vec3 p=position;p.x+=aMotion*.90*sin(uTime*.38)*(1.-uJoin);vOuter=p;vN=normal;vGrain=uv;vMat=aMat;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const OUT_F=HER+/* glsl */`uniform float uOut,uTime,uJoin,uExtFade; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
float grHash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float grNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(grHash(i),grHash(i+vec2(1.,0.)),f.x),mix(grHash(i+vec2(0.,1.)),grHash(i+1.),f.x),f.y);}
float grDetail(vec2 q){float w=max(length(dFdx(q)),length(dFdy(q)));return (grNoise(q)-.5)*(1.-smoothstep(.24,.55,w));}
void main(){vec3 p=vOuter,n=normalize(vN),light=vec3(-8.+.90*sin(uTime*.38)*(1.-uJoin),11.,21.)-p,V=normalize(cameraPosition-p);float r=dot(light,light),warm=max(.0,dot(n,normalize(light+.001)))/(1.+r*.009),side=max(0.,dot(n,normalize(vec3(-.8,.55,.48))));
 // Behind the giant the light is a soft pool, not a standing wall. It appears only when she leaves.
 if(vMat>6.5){vec2 q=(p.xy-vec2(0.,31.))/vec2(29.,37.);float a=(1.-smoothstep(.45,1.,length(q)))*uExtFade*uOut;
   vec2 f=p.xy-vec2(-4.,41.4);float halo=exp(-dot(f,f)*.013),core=exp(-dot(f,f)*.5);vec3 c=mix(vec3(.055,.039,.060),vec3(.20,.115,.065),halo)+vec3(.16,.065,.018)*core;
   if(vMat>7.5){float flame=1.-smoothstep(.48,1.,length(vGrain*2.-1.));a=flame*uExtFade; c=vec3(2.7,1.22,.31)*flame;}
   if(a<.002)discard;gl_FragColor=vec4(c*a,a);return;}
 float mid=.5+.5*side,edge=pow(1.-max(0.,dot(n,V)),2.0);vec3 base=vec3(.07,.032,.015),spec=vec3(0.);
 if(vMat<.5){vec2 k=(p.xz-vec2(-8.,23.))/vec2(10.,2.5);float knot=exp(-dot(k,k));float line=p.z*2.9+sin(p.x*.17)*.8+1.9*knot*sin(2.8*length(k)-p.z*.24);
   float fibre=.52+.48*sin(line+.5*sin(line*.53+p.x*.06));base=vec3(.19,.080,.027)*(.76+.24*fibre+.14*grDetail(vec2(p.x*1.3,p.z*13.)));
   base*=1.-.30*knot;spec=vec3(.17,.070,.018)*exp(-abs(p.y)*2.8)*max(n.z,0.)*warm;}
 else if(vMat<1.5){float a=vGrain.x*6.283185,drip=21.+2.0*sin(3.*a+.7*sin(5.*a))+1.1*sin(7.*a+1.1)-2.2*pow(max(0.,sin(4.*a+.6)),5.);float d=p.y-drip,glaze=smoothstep(-.18,.28,d),rim=exp(-d*d*2.6);
   float clay=grDetail(vec2(vGrain.x*142.,p.y*6.));vec3 raw=vec3(.245,.090,.038)*(1.+.25*clay),coat=vec3(.34,.19,.079)*(.88+.13*sin(a*3.+p.y*.15));
   base=mix(raw,coat,glaze)*(1.+.32*rim);float shine=pow(max(0.,dot(n,normalize(V+normalize(light+.001)))),mix(3.,19.,glaze));
   spec=vec3(.62,.31,.10)*(glaze*.63+rim*.38)*shine*warm+vec3(.10,.04,.015)*rim*warm;}
 else if(vMat<2.5){vec2 q=(p.xy-vec2(8.,5.5))/vec2(3.8,4.7);float cheek=exp(-dot(q,q));vec3 fruit=mix(vec3(.30,.37,.055),vec3(.65,.55,.12),smoothstep(2.,15.,p.y));base=mix(fruit,vec3(.31,.12,.035),cheek*.72);base*=1.+.07*grDetail(vec2(p.x*16.,p.y*14.));spec=vec3(.25,.19,.08)*pow(max(0.,dot(n,normalize(V+normalize(light+.001)))),9.)*warm;}
 else if(vMat<3.5){base=vMat<3.1?vec3(.71,.64,.53):vMat<3.3?vec3(.52,.28,.12):vec3(.68,.55,.36);base*=1.+.06*grDetail(vec2(p.x*20.,p.y*17.));spec=vec3(.09,.061,.034)*warm*edge;}
 else if(vMat<4.5){base=vec3(.15,.092,.049)*(1.+.10*grDetail(p.xy*5.));}
 else if(vMat<5.5){base=vec3(.25,.105,.018);spec=vec3(2.4,.88,.18);}
 else base=vec3(.040,.023,.032);
 vec3 c=base*(.12+.34*mid+2.5*warm)+spec+base*edge*.18+vec3(.009,.010,.018)*side;
 c+=her(p,n)*vec3(.62,.40,.19);gl_FragColor=vec4(c*uOut,uOut);}`
export function* exterior(THREE){
 const at=[],nor=[],uv=[],kind=[],motion=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z);
 let moves=0;const put=function*(g,k,x=0,y=0,z=0){const o=at.length/3,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){at.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);nor.push(N.getX(i),N.getY(i),N.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0);kind.push(k);motion.push(moves);if(i%128===127)yield "still life corners"}if(g.index){let j=0;for(const i of g.index.array){ix.push(o+i);if(++j%1000===0)yield "still life indices"}}else for(let i=0;i<P.count;i++){ix.push(o+i);if(i%1000===999)yield "still life indices"}g.dispose()};
 const lathe=(rows,k,x,z,sides=36)=>{const g=new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),sides);if(k===1){const P=g.attributes.position;for(let i=0;i<P.count;i++){let X=P.getX(i),Y=P.getY(i),Z=P.getZ(i),a=Math.atan2(X,Z),r=1.+.012*Math.sin(a*3.+Y*.17)+.009*Math.sin(a*5.-Y*.11),chip=Y>31.3?.55*Math.exp(-Math.pow(Math.atan2(Math.sin(a-.45),Math.cos(a-.45))/.16,2))*Math.min(1,(Y-31.3)/2):0;P.setXYZ(i,X*r,Y-chip,Z*r)}g.computeVertexNormals()}return put(g,k,x,0,z)}
 const tube=(rows,r,k)=>put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rows.map(p=>V(...p))),40,r,10,false),k)
 const strap=rows=>{const curve=new THREE.CatmullRomCurve3(rows.map(p=>V(...p))),g=new THREE.TubeGeometry(curve,40,1,12,false),P=g.attributes.position;for(let i=0;i<=40;i++){const t=i/40,c=curve.getPointAt(t),end=Math.pow(Math.abs(2*t-1),3),w=1.08+.58*end,d=.52+.40*end;for(let j=0;j<=12;j++){const k=i*13+j;P.setXYZ(k,c.x+(P.getX(k)-c.x)*w,c.y+(P.getY(k)-c.y)*w,c.z+(P.getZ(k)-c.z)*d)}}g.computeVertexNormals();return put(g,1)}
 yield* put(new THREE.BoxGeometry(51,2.5,34),0,-.5,-1.25,23);yield "old shelf"
 yield* put(new THREE.BoxGeometry(49,.40,.8),0,-.5,-.34,40.1);yield "the worn lip"
 // An open mouth and the neck's inner wall; a wide-bellied turned jar, not a flat silhouette.
 yield* lathe([[0,0],[5.6,0],[6.8,.7],[8.9,3],[10.0,7],[10.7,12],[10.2,17],[8.3,22],[5.6,25.2],[3.8,26.3],[3.6,30.4],[5.0,31.4],[5.2,33.1],[4.6,34],[3.3,34],[3.2,31.8],[2.7,30.4],[2.8,27],[2.1,25],[0,25]],1,-15,24,44);yield "the clay jug"
 // A tall, sweeping handle which is the entrance itself: clear of the passing eye at x=0.
 yield* strap([[-10,25,24],[-4.5,24.2,27.5],[4,21.5,29],[8.1,14.7,29.2],[7.6,8.1,29.2],[4,1.10,28.7],[-7,.25,25]]);yield "the arch of the handle"
 yield* lathe([[0,0],[3,.4],[5,1.7],[5.9,4],[5.7,7.3],[4.8,9.7],[3.5,11.1],[2.3,14.4],[1.0,16.4],[0,17]],2,10.6,19.6,32);yield "pear"
 yield* tube([[10.6,16,19.6],[11.0,18.3,20.1],[11.9,19.4,20.0]],.37,0);yield "the pear stem"
 for(const [x,z,s,c] of [[8.6,33,1,3],[13.1,35,.84,3.2],[17.8,32,.94,3.4]]){const rows=[[0,0],[1.5,.35],[2.45,1.65],[2.8,3.1],[2.6,4.7],[1.8,6.1],[.8,6.7],[0,6.9]].map(([r,y])=>[r*s,y*s]);yield* lathe(rows,c,x,z,24);yield "eggs"}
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

// A soft projection behind the shelf only on departure, a single sheet and a tiny flame. Unlike the entry plaster it never hides the gate.
export function* backdrop(THREE){
 const g=new THREE.PlaneGeometry(60,74);g.translate(0,34,-2);const flame=new THREE.PlaneGeometry(3.2,3.8);flame.translate(-3.96,41.45,-.55)
 const at=[],nn=[],uv=[],m=[],motion=[],ix=[];for(const [q,k] of [[g,7],[flame,8]]){const o=at.length/3,p=q.attributes.position,n=q.attributes.normal,t=q.attributes.uv;for(let i=0;i<p.count;i++){at.push(p.getX(i),p.getY(i),p.getZ(i));nn.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(t.getX(i),t.getY(i));m.push(k);motion.push(0)}for(const i of q.index.array)ix.push(i+o);q.dispose();yield "shadow light"}
 const out=new THREE.BufferGeometry();out.setAttribute("position",new THREE.Float32BufferAttribute(at,3));out.setAttribute("normal",new THREE.Float32BufferAttribute(nn,3));out.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));out.setAttribute("aMat",new THREE.Float32BufferAttribute(m,1));out.setAttribute("aMotion",new THREE.Float32BufferAttribute(motion,1));out.setIndex(ix);return out
}
