// A single still life of clay, fruit and old wood in the sea. All in sea metres.
import {HER} from "./night-her.js"
export const GATE=[0,4,29], BOX=[-29,-3,2,29,37,43], WIDE=[-30,-3,-4,30,71,43]
export const OUT_V=/* glsl */`attribute float aMat,aMotion; uniform float uTime,uJoin; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
void main(){vec3 p=position;p.x+=aMotion*.90*sin(uTime*.38)*(1.-uJoin);vOuter=p;vN=normal;vGrain=uv;vMat=aMat;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const OUT_F=HER+/* glsl */`uniform float uOut,uTime,uJoin,uExtFade; varying vec3 vOuter,vN; varying vec2 vGrain; varying float vMat;
float grHash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float grNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(grHash(i),grHash(i+vec2(1.,0.)),f.x),mix(grHash(i+vec2(0.,1.)),grHash(i+1.),f.x),f.y);}
float grKeep(vec2 q){return 1.-smoothstep(.22,.50,max(length(dFdx(q)),length(dFdy(q))));}
float grDetail(vec2 q){return (grNoise(q)-.5)*grKeep(q);}
// one hair crack from the corner of q along d, so long; it wanders, and is finest at its end
float grCrack(vec2 q,vec2 d,float far){float t=dot(q,d),s=dot(q,vec2(-d.y,d.x))+.30*sin(t*1.1)+.15*sin(t*2.7+1.)+.07*sin(t*6.9+2.);
 float w=mix(.055,.014,clamp(t/far,0.,1.)),e=fwidth(s);return (1.-smoothstep(w,w+max(e,.02)*1.3,abs(s)))*smoothstep(0.,.5,t)*(1.-smoothstep(far*.7,far,t))*min(1.,.05/max(e,1e-4));}
// lime plaster: soft patches, brush marks that run another way from place to place, and two hair cracks
float grLime(vec2 q,out float crack){
 float a=grNoise(q*.23),b=grNoise(q*.61+3.7),w=smoothstep(.34,.66,grNoise(q*.31+9.1)),v=smoothstep(.42,.70,a);
 float m=mix(grDetail(vec2(.91*q.x+.42*q.y,.91*q.y-.42*q.x)*vec2(.62,2.9)),grDetail(vec2(.62*q.x-.78*q.y,.78*q.x+.62*q.y)*vec2(.66,3.2)),w);
 m=mix(m,grDetail(vec2(.17*q.x+.985*q.y,.17*q.y-.985*q.x)*vec2(.58,2.6)),v);
 crack=max(grCrack(q-vec2(-7.,20.5),vec2(.83,-.558),11.),grCrack(q-vec2(-1.1,16.3),vec2(.30,-.954),6.));
 return 1.+.60*(a-.5)+.44*(b-.5)+.34*m;}
float grOval(vec2 q,vec2 c,vec2 r){vec2 v=(q-c)/r;return exp(-dot(v,v)*2.);}
void main(){if(uOut<0.){gl_FragColor=vec4(0.);return;} // only how far off things are
 vec3 p=vOuter,n=normalize(vN),light=vec3(-8.+.90*sin(uTime*.38)*(1.-uJoin),11.,21.)-p,V=normalize(cameraPosition-p);float r=dot(light,light),warm=max(.0,dot(n,normalize(light+.001)))/(1.+r*.009),side=max(0.,dot(n,normalize(vec3(-.8,.55,.48))));
 // Behind the giant the light is a soft pool, not a standing wall. It appears only when she leaves.
 if(vMat>6.5){vec2 q=(p.xy-vec2(0.,31.))/vec2(29.,37.);float a=(1.-smoothstep(.45,1.,length(q)))*uExtFade*uOut;
   vec2 f=p.xy-vec2(-4.,41.4);float halo=exp(-dot(f,f)*.013),core=exp(-dot(f,f)*.5);vec3 c=mix(vec3(.055,.039,.060),vec3(.20,.115,.065),halo)+vec3(.16,.065,.018)*core;
   if(vMat>7.5){float flame=1.-smoothstep(.48,1.,length(vGrain*2.-1.));a=flame*uExtFade; c=vec3(2.7,1.22,.31)*flame;}
   if(a<.002)discard;gl_FragColor=vec4(c*a,a);return;}
 float mid=.5+.5*side,edge=1.-max(0.,dot(n,V));edge*=edge;vec3 base=vec3(.07,.032,.015),spec=vec3(0.);
 vec3 hers=vec3(.62,.40,.19);
 if(vMat<.5){ // old oak: long grain that bends round a knot, with rings inside it
   vec2 q=vec2(p.x,mix(p.y,p.z,abs(n.y)));vec2 d=(q-vec2(-2.1,34.6))*vec2(.34,1.);
   float l=dot(d,d),y=q.y-d.y*.72/max(.72,l)*exp(-l*.03),ring=max(0.,.85-sqrt(l)),heart=smoothstep(0.,.7,ring);
   float line=y*3.3+7.*ring+.9*sin(q.x*.13+y*.31),fibre=.5+.5*sin(line+1.3*sin(line*.53+q.x*.05));fibre*=fibre;
   vec2 fine=vec2(q.x*.55,y*13.);float streak=grNoise(vec2(q.x*.10,y*2.3+4.*ring)),grit=grDetail(fine);
   base=mix(vec3(.062,.030,.013),vec3(.215,.112,.045),clamp(.18+.50*streak+.36*fibre+.34*grit,0.,1.))*(1.-.50*heart);
   float lip=exp(-abs(p.y)*2.7)*max(n.z,0.),worn=0.;hers=base*1.5;
   if(n.y>.5&&p.z>7.){
      // what stands there, and the soft shadow it throws away from the light at the left
      float ao=grOval(p.xz,vec2(-13.,24.6),vec2(12.,8.5))+grOval(p.xz,vec2(11.8,20.2),vec2(7.,5.4))+grOval(p.xz,vec2(9.6,33.6),vec2(4.6,3.2))+grOval(p.xz,vec2(14.1,35.5),vec2(4.2,2.9))+grOval(p.xz,vec2(18.8,32.6),vec2(4.4,3.1))+grOval(p.xz,vec2(-1.,28.6),vec2(8.5,2.1))+.8*grOval(p.xz,vec2(.1,16.3),vec2(2.6,1.3));
      base*=1.-.66*clamp(ao,0.,1.);worn=exp(-(40.-p.z)*1.25)*(.55+.45*streak);warm*=mix(.66,.42,smoothstep(26.,38.,p.z));}
   base+=vec3(.10,.060,.027)*max(lip,worn);spec=vec3(.17,.10,.045)*max(lip,worn*.8)*warm;}
 else if(vMat<1.5){float a=vGrain.x*6.283185;float drip=5.6+1.7*sin(3.*a+.7*sin(5.*a))+1.1*sin(7.*a+1.1)-3.2*pow(max(0.,sin(4.*a+.6)),7.);
   float d=p.y-drip,glaze=smoothstep(-.24,.30,d),rim=exp(-d*d*2.8);vec2 q=vec2(vGrain.x*142.,p.y*6.);float clay=grDetail(q);
   vec2 c=vec2(vGrain.x*48.,p.y*1.8);c+=vec2(sin(c.y*1.21),sin(c.x*.79))*.23;
   float crack=1.-smoothstep(.025,.075,min(abs(fract(c.x)+fract(c.y)-1.),abs(fract(c.y+c.x*.20)-.5)));crack*=grKeep(c)*step(.37,grHash(floor(c)));
   vec3 raw=vec3(.265,.104,.048)*(1.+.45*clay),coat=vec3(.19,.073,.024)*(1.+.29*sin(3.*a+p.y*.13)+.21*clay)*(1.-.28*crack);
   base=mix(raw,coat,glaze)*(1.+.26*rim);float shine=pow(max(0.,dot(n,normalize(V+normalize(light+.001)))),mix(4.,22.,glaze));
   vec3 lamp=vec3(.5+.90*sin(uTime*.38)*(1.-uJoin),1.65,16.)-p;float lantern=pow(max(0.,dot(n,normalize(V+normalize(lamp+.001)))),25.)/(1.+dot(lamp,lamp)*.025);
   spec=vec3(.71,.37,.15)*(glaze*.95+rim*.45)*shine*warm+vec3(.12,.056,.020)*rim*warm+vec3(.27,.115,.036)*edge*warm*glaze+vec3(.52,.24,.066)*lantern*glaze;}
 else if(vMat<2.5){vec2 q=(p.xy-vec2(8.5,6.8))/vec2(4.3,5.2);float cheek=exp(-dot(q,q))*(.6+.4*max(0.,n.z));
   vec3 fruit=mix(vec3(.30,.38,.060),vec3(.68,.55,.14),smoothstep(2.,15.,p.y));base=mix(fruit,vec3(.31,.105,.029),cheek*.78);
   vec2 s=vec2(vGrain.x*130.,p.y*5.2),cell=floor(s),f=fract(s)-.5;float h=grHash(cell);f-=vec2(h-.5,grHash(cell+1.)-.5)*.5;
   float spot=(1.-smoothstep(.06,.20,length(f)))*smoothstep(.25,.5,h)*grKeep(s);base*=1.-spot*.36;
   float window=pow(max(0.,dot(n,normalize(V+normalize(vec3(-.65,.8,.63))))),12.);spec=vec3(.33,.29,.16)*window*.37+vec3(.13,.10,.045)*warm*edge;}
 else if(vMat<3.5){base=vMat<3.1?vec3(.71,.64,.53):vMat<3.3?vec3(.52,.28,.12):vec3(.68,.55,.36);base*=1.+.06*grDetail(vec2(p.x*20.,p.y*17.));spec=vec3(.09,.061,.034)*warm*edge;}
 else if(vMat<4.5){if(vMat>4.25){float vein=1.-smoothstep(.025,.075,abs(vGrain.y-.5));base=mix(vec3(.16,.063,.022),vec3(.32,.18,.061),vein*.55);base*=.8+.20*sin(vGrain.x*15.+vGrain.y*6.);}
   else if(vMat>4.1){base=vec3(.14,.064,.024)*(1.+.09*grDetail(p.xy*7.));}
   else {float crack,lime=grLime(p.xy,crack);vec2 f=p.xy-vec2(.5,2.4);float pool=exp(-dot(f,f)*.0085);
     base=mix(vec3(.190,.165,.150),vec3(.385,.235,.108),pool)*lime*(1.-.42*crack)*mix(1.,.30,smoothstep(6.,32.,p.y));base+=vec3(.10,.045,.012)*warm*pool;hers=base;}}
 else if(vMat<5.5){base=vec3(.25,.105,.018);spec=vec3(2.4,.88,.18);}
 else base=vec3(.040,.023,.032);
 vec3 c=base*(.12+.34*mid+2.5*warm)+spec+base*edge*.18+vec3(.009,.010,.018)*side;
 c+=her(p,n)*hers;float there=vMat>4.5&&vMat<5.5?uOut*uOut*uOut*uOut:uOut;gl_FragColor=vec4(c*there,there);}` // the flame does not outlast its lantern
export function* exterior(THREE){
 const at=[],nor=[],uv=[],kind=[],motion=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z);
 let moves=0;const put=function*(g,k,x=0,y=0,z=0){const o=at.length/3,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){at.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);nor.push(N.getX(i),N.getY(i),N.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0);kind.push(k);motion.push(moves);if(i%128===127)yield "still life corners"}if(g.index){let j=0;for(const i of g.index.array){ix.push(o+i);if(++j%1000===0)yield "still life indices"}}else for(let i=0;i<P.count;i++){ix.push(o+i);if(i%1000===999)yield "still life indices"}g.dispose()};
 // Interpolate the radial meridian with monotone Hermite tangents, then LatheGeometry derives normals from that actual profile.
 const roundRows=rows=>{const d=rows.slice(1).map((p,i)=>(p[0]-rows[i][0])/(p[1]-rows[i][1])),m=rows.map((p,i)=>i===0?d[0]:i===rows.length-1?d.at(-1):d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));const out=[];for(let i=0;i<rows.length-1;i++){const [r,y]=rows[i],[s,z]=rows[i+1],h=z-y;for(let j=0;j<3;j++){const u=j/3,q=u*u,v=q*u;out.push([(2*v-3*q+1)*r+(v-2*q+u)*h*m[i]+(-2*v+3*q)*s+(v-q)*h*m[i+1],y+u*h])}}out.push(rows.at(-1));return out}
 const lathe=function*(rows,k,x,z,sides=36){const g=new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),sides);if(k===1){const P=g.attributes.position;for(let i=0;i<P.count;i++){let X=P.getX(i),Y=P.getY(i),Z=P.getZ(i),a=Math.atan2(X,Z),r=1.+.012*Math.sin(a*3.+Y*.17)+.009*Math.sin(a*5.-Y*.11),chip=Y>31.3?.55*Math.exp(-Math.pow(Math.atan2(Math.sin(a-.45),Math.cos(a-.45))/.16,2))*Math.min(1,(Y-31.3)/2):0;P.setXYZ(i,X*r,Y-chip,Z*r)}g.computeVertexNormals()}if(k===2){const N=g.attributes.normal;for(let i=0;i<N.count;i++){const j=i%rows.length,a=2*Math.PI*Math.floor(i/rows.length)/sides,A=rows[Math.max(0,j-1)],B=rows[Math.min(rows.length-1,j+1)],dy=B[1]-A[1],dr=B[0]-A[0],l=Math.hypot(dy,dr);if(j===0||j===rows.length-1)N.setXYZ(i,0,j===0?-1:1,0);else N.setXYZ(i,dy*Math.sin(a)/l,-dr/l,dy*Math.cos(a)/l);if(i%256===255)yield "pear normals"}}yield* put(g,k,x,0,z)}
 const tube=(rows,r,k)=>put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rows.map(p=>V(...p))),40,r,10,false),k)
 const strap=rows=>{const curve=new THREE.CatmullRomCurve3(rows.map(p=>V(...p))),g=new THREE.TubeGeometry(curve,40,1,12,false),P=g.attributes.position;for(let i=0;i<=40;i++){const t=i/40,c=curve.getPointAt(t),end=Math.pow(Math.abs(2*t-1),3),w=1.08+.58*end,d=.52+.40*end;for(let j=0;j<=12;j++){const k=i*13+j;P.setXYZ(k,c.x+(P.getX(k)-c.x)*w,c.y+(P.getY(k)-c.y)*w,c.z+(P.getZ(k)-c.z)*d)}}g.computeVertexNormals();return put(g,1)}
 yield* put(new THREE.BoxGeometry(51,2.5,34),0,-.5,-1.25,23);yield "old shelf"
 yield* put(new THREE.BoxGeometry(49,.40,.8),0,-.5,-.34,40.1);yield "the worn lip"
 // An open mouth and the neck's inner wall; a wide-bellied turned jar, not a flat silhouette.
 yield* lathe([[0,0],[5.6,0],[6.8,.7],[8.9,3],[10.0,7],[10.7,12],[10.2,17],[8.3,22],[5.6,25.2],[3.8,26.3],[3.6,30.4],[5.0,31.4],[5.2,33.1],[4.6,34],[3.3,34],[3.2,31.8],[2.7,30.4],[2.8,27],[2.1,25],[0,25]],1,-15,24,44);yield "the clay jug"
 // A tall, sweeping handle which is the entrance itself: clear of the passing eye at x=0.
 yield* strap([[-10,25,24],[-4.5,24.2,27.5],[4,21.5,29],[8.1,14.7,29.2],[7.6,8.1,29.2],[4,1.10,28.7],[-7,.25,25]]);yield "the arch of the handle"
 yield* lathe(roundRows([[0,0],[3,.4],[5,1.7],[5.9,4],[5.7,7.3],[4.8,9.7],[3.5,11.1],[2.3,14.4],[1.0,16.4],[0,17]]),2,10.6,19.6,64);yield "pear"
 yield* tube([[10.6,16,19.6],[11.0,18.3,20.1],[11.9,19.4,20.0]],.37,4.2);yield "the pear stem"
 {const p=[],uv=[],ix=[];for(let i=0;i<=10;i++){const t=i/10,w=.91*Math.sin(Math.PI*t)*(.9-.28*t);for(const s of [-1,0,1]){p.push(11.34+3.2*t,18.62-.65*t+.38*Math.sin(Math.PI*t)-.33*Math.abs(s)*w,20.02+s*w+.45*t);uv.push(t,(s+1)*.5)}if(i)for(let j=0;j<2;j++){const a=(i-1)*3+j;ix.push(a,a+1,a+3,a+1,a+4,a+3)}}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();yield* put(g,4.4);yield "dry pear leaf"}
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
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "still life positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("aMat",new THREE.Float32BufferAttribute(kind,1));g.setAttribute("aMotion",new THREE.Float32BufferAttribute(motion,1));yield "still life surfaces"
 // Each corner goes round so that the side its light is reckoned for is the front: these are whole bodies, and their far sides are not painted. Only the dry leaf is seen from both sides
 const two=[];for(let i=0;i<ix.length;i+=3){if(i%3000===2997)yield "still life faces";const [a,b,c]=[ix[i]*3,ix[i+1]*3,ix[i+2]*3],x=at[b]-at[a],y=at[b+1]-at[a+1],z=at[b+2]-at[a+2],X=at[c]-at[a],Y=at[c+1]-at[a+1],Z=at[c+2]-at[a+2],n=q=>nor[a+q]+nor[b+q]+nor[c+q]
  if((y*Z-z*Y)*n(0)+(z*X-x*Z)*n(1)+(x*Y-y*X)*n(2)<0)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];if(kind[a/3]===4.4)two.push(ix[i],ix[i+2],ix[i+1])}
 ix.push(...two);g.setIndex(ix);return g
}

// A soft projection behind the shelf only on departure, a single sheet and a tiny flame. Unlike the entry plaster it never hides the gate.
export function* backdrop(THREE){
 const g=new THREE.PlaneGeometry(60,74);g.translate(0,34,-2);const flame=new THREE.PlaneGeometry(3.2,3.8);flame.translate(-3.96,41.45,-.55)
 const at=[],nn=[],uv=[],m=[],motion=[],ix=[];for(const [q,k] of [[g,7],[flame,8]]){const o=at.length/3,p=q.attributes.position,n=q.attributes.normal,t=q.attributes.uv;for(let i=0;i<p.count;i++){at.push(p.getX(i),p.getY(i),p.getZ(i));nn.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(t.getX(i),t.getY(i));m.push(k);motion.push(0)}for(const i of q.index.array)ix.push(i+o);q.dispose();yield "shadow light"}
 const out=new THREE.BufferGeometry();out.setAttribute("position",new THREE.Float32BufferAttribute(at,3));out.setAttribute("normal",new THREE.Float32BufferAttribute(nn,3));out.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));out.setAttribute("aMat",new THREE.Float32BufferAttribute(m,1));out.setAttribute("aMotion",new THREE.Float32BufferAttribute(motion,1));out.setIndex(ix);return out
}
