// The old observatory: one turns the brass wheel, and the sky comes down to look at the books.
import {createHer, HER, ALONE} from "./night-her.js"
import {createFolk, folkBones, BONES} from "./night-folk.js"
export const about={name:"dome",says:"an old observatory opens like a flower and the stars look in"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const TAU=2*Math.PI, SHUT=[-18,-4,-17,18,40,20], WIDE=[-24,-6,-24,24,44,24], R=13.7, FLOOR=1.45, CORNICE=12.45
const VERT=`attribute float aKind; varying vec3 vP,vN,vC;varying float vK;varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vC=color;vK=aKind;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`
const STONE=HER+`uniform vec3 uLamp,uStairLamp,uPlanet;uniform float uBloom,uPulse,uOpen;varying vec3 vP,vN,vC;varying float vK;varying vec2 vUv;
void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP),d=uLamp-vP,l=normalize(d+vec3(.0001));float r=dot(d,d),warm=1./(1.+r*.12),rim=pow(max(1.-max(dot(n,e),0.),0.),2.);
 vec3 cool=normalize(uPlanet-vP+vec3(.001));float lit=.18+.82*max(dot(n,l),0.), blue=.25+.75*max(dot(n,cool),0.);vec3 c=vC;vec3 L=normalize(vec3(-.68,.73,.30));float key=max(dot(n,L),0.);
 if(vK>6.5&&vK<7.5){vec2 q=vUv*vec2(12.,19.),f=fract(q)-.5;float star=step(.80,fract(sin(dot(floor(q),vec2(127.1,311.7)))*43758.5))*(1.-smoothstep(.055,.105,length(f)));c=vec3(.012,.021,.061)*(.60+.40*key)+vec3(.61,.34,.10)*star;gl_FragColor=vec4(c,1.);return;}
 if(vK>15.5){float spec=pow(max(dot(n,normalize(L+e)),0.),36.),s=pow(max(dot(n,normalize(l+e)),0.),44.);c=vC*(.10+.51*key+.55*warm*lit)+vec3(.92,.62,.24)*(spec*.87+s*warm*.95)+vec3(.08,.05,.032)*rim;gl_FragColor=vec4(c,1.);return;}
 if(vK>11.5){float rib=1.-smoothstep(.035,.16,min(vUv.x,1.-vUv.x)),wet=.78+.22*sin(vUv.y*22.+sin(vUv.x*10.)*1.5);c=vC*wet*(.19+.63*key)+vec3(.18,.36,.31)*rim*max(.12,key)+vec3(.16,.23,.19)*rib*(.3+.7*key);gl_FragColor=vec4(c,1.);return;}
 if(vK>10.5){float y=vP.y*.57,x=atan(vP.z,vP.x)*13.+.5*floor(y),grout=smoothstep(.43,.49,max(abs(fract(x)-.5),abs(fract(y)-.5)));c*=(.13+.64*key+.20*rim*key)*(1.-.38*grout);gl_FragColor=vec4(c,1.);return;}
 if(vK<.5){float y=vP.y*.57,x=atan(vP.z,vP.x)*13.+.5*floor(y);float grout=smoothstep(.43,.49,max(abs(fract(x)-.5),abs(fract(y)-.5)));float wear=.87+.13*sin(x*2.6+sin(y*7.));c*=wear*(1.-.42*grout);}
 else if(vK<1.5||vK>11.5){float seam=smoothstep(.44,.5,abs(vUv.x-.5)),wet=.80+.20*sin(vUv.y*19.+sin(vUv.x*7.)*2.);
 float riv=1.-smoothstep(.20,.40,length(vec2((min(vUv.x,1.-vUv.x)-.065)*24.,fract(vUv.y*18.)-.5)));c*=wet*(1.-.34*seam)+riv*.65;}
 else if(vK<2.5){float stripe=.90+.10*sin(vUv.y*27.+2.*sin(vUv.x*6.));c*=stripe;}
 else if(vK<3.5){c*=.86+.14*sin(vP.y*11.+sin(vP.x*4.));}else if(vK<4.5){float line=(1.-smoothstep(.025,.05,abs(vUv.y-.17)))+(1.-smoothstep(.025,.05,abs(vUv.y-.79)));c=c*.8+vec3(.45,.23,.046)*line;}
 if(vK>4.5&&vK<5.5){float shade=1.-.65*(1.-uBloom)*uOpen*step(11.,length(vP.xz));gl_FragColor=vec4(c*(.85+.08*uPulse)*shade,1.);return;}
 vec3 stair=uStairLamp-vP;float stairLight=max(.05,dot(n,normalize(stair+vec3(.001))))/(1.+.28*dot(stair,stair));vec3 h=normalize(l+e+vec3(.0001));float glint=vK>1.5&&vK<2.5?pow(max(dot(h,n),0.),32.)*.72:pow(max(dot(h,n),0.),15.)*.12;
 c=c*(mix(vec3(.038,.026,.024),vec3(.035,.054,.12),uBloom)+vec3(1.,.62,.25)*(lit*warm*2.5+stairLight*.95)*(1.-.76*uBloom)+vec3(1.25,.62,.52)*max(dot(n,cool),0.)*uBloom*1.18+her(vP,n))+vec3(.8,.65,.38)*glint*warm*(1.-.7*uBloom)+c*rim*.07;
 gl_FragColor=vec4(c,1.);}`
const PLANET=`uniform float uT,uWorld,uRadius;uniform vec3 uPlanet;varying vec3 vP,vN,vC;varying float vK;varying vec2 vUv;
void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP),L=normalize(vec3(-.72,.67,.36));float day=dot(n,L),edge=1.-max(dot(n,e),0.);
 if(vK>9.5){vec3 p=vP-uPlanet;float along=dot(p,L),shadow=along<0.?smoothstep(uRadius*.94,uRadius*1.04,length(p-L*along)):1.;float r=length(p)/max(.01,uRadius);float streak=.62+.25*sin(r*94.)+.10*sin(r*221.);vec3 c=vC*streak*(.14+.62*abs(dot(n,L)))*mix(.10,1.,shadow);gl_FragColor=vec4(c*uWorld,1.);return;}
 float a=atan(n.z,n.x),y=n.y;float drift=uT*.009;vec2 p=vec2((a-1.72+.06*sin(drift))*.95,(y+.20)*2.7);float r=length(p);float swirl=.74*exp(-r*r*4.);float cs=cos(swirl),sn=sin(swirl);vec2 q=mat2(cs,-sn,sn,cs)*p;
 float curl=.060*sin(a*3.+y*13.+drift)+.034*sin(a*8.-y*11.+drift*.6)+.018*sin(a*19.+y*15.);float lat=y+curl+.10*q.y*exp(-r*r*3.);
 float w=sin(lat*19.+2.3*sin(lat*5.1)+.28*sin(a*4.+lat*8.));float thin=sin(lat*48.+1.4*sin(a*5.+lat*12.));float rose=smoothstep(-.5,.62,w+.34*thin),blue=smoothstep(.15,.86,sin(lat*9.2+2.3+.3*sin(a*3.)));
 vec3 c=mix(vec3(.97,.86,.68),vec3(.67,.33,.36),rose*.87);c=mix(c,vec3(.35,.45,.60),blue*.57);float storm=1.-smoothstep(.47,.72,r),eye=1.-smoothstep(.08,.20,length(q*vec2(1.,1.3)));
 c=mix(c,mix(vec3(.90,.66,.51),vec3(.46,.25,.31),.46+.44*sin(r*23.+q.x*2.)),storm*.88);c=mix(c,vec3(.94,.80,.65),eye*.7);c*=.90+.10*sin(lat*105.+sin(a*19.)*.6);
 if(vK>8.5)c=vec3(.61,.66,.73)*(.80+.20*sin(n.x*32.+n.z*21.));c=mix(c*vec3(.035,.07,.22),c*.70,smoothstep(-.12,.48,day));c+=vec3(.45,.68,.95)*edge*edge*edge*edge*(.12+.88*max(day,0.))*.32;gl_FragColor=vec4(c*uWorld,1.);}`
const SKY=`uniform float uOpen,uBloom;varying vec3 vP,vN,vC;varying float vK;varying vec2 vUv;void main(){if(uOpen<.002)discard;vec3 r=normalize(vP-cameraPosition);float a=uOpen,h=max(r.y,0.);float stars=step(.9991,fract(sin(dot(floor(r*130.),vec3(123.1,72.7,47.3)))*43758.54));vec3 c=mix(vec3(.013,.021,.036),vec3(.006,.011,.025),h)+vec3(.08,.12,.22)*uBloom*exp(-abs(r.y-.28)*3.)+stars*vec3(.34,.45,.62)*uBloom;gl_FragColor=vec4(c*a,a);}`
const EARTH=HER+`uniform float uOpen,uBloom;uniform vec3 uPlanet;varying vec3 vP,vN,vC;varying float vK;varying vec2 vUv;void main(){float a=uOpen*(1.-smoothstep(78.,110.,length(vP.xz)));if(a<.002)discard;vec2 x=vP.xz;float m=.85+.15*sin(x.x*1.4+sin(x.y*2.5));float k=1./(1.+dot(uPlanet-vP,uPlanet-vP)*.001);vec3 c=mix(vec3(.045,.058,.075),vec3(.095,.117,.15),uBloom)*m*(.55+.45*k);c+=c*her(vP,vec3(0,1,0));gl_FragColor=vec4(c*a,a);}`
export function* create({THREE,random,seed=1,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.2,600),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),v=value=>({value}),owned=[];
 const her=createHer(THREE,{tall:1.35,reach:6}),u={...her.u,uLamp:v(V(-1.05,4.9,-2.5)),uStairLamp:v(V(8.1,4.4,-6.8)),uRadius:v(8.6),uPlanet:v(V(0,35,-44)),uBloom:v(0),uT:v(0),uPulse:v(0),uWorld:v(1),uOpen:v(1)};
 const stone=[.62,.62,.55],limestone=[.77,.74,.64],copper=[.20,.46,.40],seam=[.13,.29,.25],brass=[.72,.45,.14],wood=[.25,.135,.073],rock=[.11,.13,.16],light=[1.3,.76,.25],lunar=[.80,.80,.76];
 const mat=(fs=STONE,uniforms=u,opts={})=>{const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:fs,uniforms,vertexColors:true,toneMapped:false,side:THREE.FrontSide,...opts});owned.push(m);return m;};
 const solid=mat(),worldMat=mat(PLANET),farMat=mat(PLANET,{...u,uWorld:v(.73)}),over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},skyMat=mat(SKY,u,{...over,side:THREE.BackSide}),landMat=mat(EARTH,u,{...over,depthWrite:true});
 const color=(g,c,k)=>{const n=g.attributes.position.count,cs=new Float32Array(n*3),ks=new Float32Array(n);for(let i=0;i<n;i++){cs.set(c,i*3);ks[i]=k;}g.setAttribute("color",new THREE.BufferAttribute(cs,3));g.setAttribute("aKind",new THREE.BufferAttribute(ks,1));return g;};
 const mesh=(g,c,k=0,m=solid,parent=scene)=>{if(!g.attributes.color)color(g,c,k);const a=new THREE.Mesh(g,m);a.frustumCulled=false;parent.add(a);owned.push(g);return a;};
 const lathe=(rows,c,k=0,parent=scene,n=rows.some(([r])=>r>5)?96:36)=>mesh(new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),n),c,k,solid,parent);
 const sphere=(r,x,y,z,c,k=0,m=solid,parent=scene,n=24)=>{const a=mesh(new THREE.SphereGeometry(r,n,n>=96?48:16),c,k,m,parent);a.position.set(x,y,z);return a;};
 const box=(w,h,d,x,y,z,c,k=0,parent=scene)=>{const a=mesh(new THREE.BoxGeometry(w,h,d),c,k,solid,parent);a.position.set(x,y,z);return a;};
 const tor=(r,t,y,c,k=2,parent=scene)=>{const a=mesh(new THREE.TorusGeometry(r,t,6,r>4?96:56),c,k,solid,parent);a.position.y=y;return a;};
 const beam=(a,b,r1,r2,c,k=2,parent=scene,n=12)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),o=mesh(new THREE.CylinderGeometry(r2,r1,d.length(),n,1),c,k,solid,parent);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;};
 // Bake rigid parts in their parent frame. No instances of different shader programs.
 function* merge(group,name="fittings",material=solid){const p=[],n=[],cs=[],ks=[],uv=[],ix=[],P=V(),N=V(),nm=new THREE.Matrix3();let count=0;
  for(const o of [...group.children]){if(!o.isMesh)continue;o.updateMatrix();nm.getNormalMatrix(o.matrix);const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,c=g.attributes.color,k=g.attributes.aKind,t=g.attributes.uv,at=p.length/3;
   for(let i=0;i<a.count;i++){P.fromBufferAttribute(a,i).applyMatrix4(o.matrix);N.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();p.push(P.x,P.y,P.z);n.push(N.x,N.y,N.z);cs.push(c.getX(i),c.getY(i),c.getZ(i));ks.push(k.getX(i));uv.push(t?.getX(i)??0,t?.getY(i)??0);}
   for(let i=0;i<g.index.count;i++)ix.push(at+g.index.getX(i));group.remove(o);if(++count%2===0)yield name;}
  if(!ix.length)return;const g=new THREE.BufferGeometry();for(const [a,b,d] of [["position",p,3],["normal",n,3],["color",cs,3],["aKind",ks,1],["uv",uv,2]]){g.setAttribute(a,new THREE.Float32BufferAttribute(b,d));yield name;}g.setIndex(ix);mesh(g,stone,0,material,group);yield name;}
 const polar=(r,y,a)=>V(r*Math.sin(a),y,r*Math.cos(a));
 // Closed curved masonry blocks. A real arched door and individual recessed tall window apertures.
 function* wall(){const g=new THREE.Group();scene.add(g);g.name="stone";
 const p=[],n=[],uv=[],cs=[],ks=[],ix=[];const add=(a,b,c,d,col,kind)=>{const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),at=p.length/3;for(const [i,t] of [a,b,c,d].entries()){p.push(t.x,t.y,t.z);n.push(normal.x,normal.y,normal.z);cs.push(...col);ks.push(kind);uv.push(i===1||i===2?1:0,i>=2?1:0);}ix.push(at,at+1,at+2,at,at+2,at+3);};
 const A=112;for(let i=0;i<A;i++){const a=(i/A-.5)*TAU,b=((i+1)/A-.5)*TAU,mid=(a+b)/2,x=R*Math.sin(mid),front=Math.abs(mid)<.275;
 const arch=front?7.7+3.7*Math.sqrt(Math.max(0,1-x*x/(3.55*3.55))):0,win=!front&&Math.abs(Math.sin((mid+.08)*5))<.46;
 const ranges=front?[[arch,CORNICE]]:win?[[FLOOR,4.9],[10.5,CORNICE]]:[[FLOOR,CORNICE]];
 for(const [l,h] of ranges){const o0=polar(R,l,a),o1=polar(R,l,b),o2=polar(R,h,b),o3=polar(R,h,a),i0=polar(R-.85,l,a),i1=polar(R-.85,l,b),i2=polar(R-.85,h,b),i3=polar(R-.85,h,a),col=i%7===0?limestone:stone;
 add(o0,o1,o2,o3,col,11);add(i1,i0,i3,i2,col,0);add(i0,o0,o3,i3,col,0);add(o1,i1,i2,o2,col,0);add(i0,i1,o1,o0,col,0);add(o3,o2,i2,i3,col,0);}
 if(win){const t0=polar(R-.88,4.9,a),t1=polar(R-.88,4.9,b),t2=polar(R-.88,10.5,b),t3=polar(R-.88,10.5,a);add(t0,t1,t2,t3,[.75,.43,.16],5);add(t1,t0,t3,t2,[.37,.24,.11],5);}
 if(i%6===5)yield "stone blocks";}
 const geo=new THREE.BufferGeometry();for(const [a,b,d] of [["position",p,3],["normal",n,3],["color",cs,3],["aKind",ks,1],["uv",uv,2]])geo.setAttribute(a,new THREE.Float32BufferAttribute(b,d));geo.setIndex(ix);mesh(geo,stone,0,solid,g);return g;}
 yield "materials";
 const island=lathe([[.03,-3.7],[6.5,-3.65],[11,-3],[16.8,-1.4],[16.3,-.3],[14.6,.5],[.02,.5]],rock,6);island.name="rock";yield "rock";
 const floor=lathe([[.02,.48],[13.8,.48],[14.7,.8],[14.25,1.25],[13.7,FLOOR],[.01,FLOOR]],stone);floor.name="floor";yield "floor";
 const building=yield* wall();yield "wall";
 const ledges=new THREE.Group();scene.add(ledges);for(const [r,y,t] of [[14,1.5,.25],[14,4.5,.18],[14,11.6,.27],[14.1,12.35,.37]]){const o=tor(r,t,y,limestone,0,ledges);o.rotation.x=Math.PI/2;}yield* merge(ledges,"mouldings");
 const entry=new THREE.Group();scene.add(entry);entry.name="portal";
 for(let i=0;i<6;i++)box(7.8-.12*i,.23*(i+1),.7,0,.115*(i+1),18.4-.72*i,limestone,0,entry);
 // The tall bronze portal's arch follows the actual gap in the masonry.
 for(const side of [-1,1]){box(.46,6.25,1,side*3.55,4.575,13.2,brass,2,entry);for(let j=0;j<48;j++){const a=j*Math.PI/48,b=(j+1)*Math.PI/48;const p=[3.55*Math.cos(a),7.7+3.7*Math.sin(a),13.2],q=[3.55*Math.cos(b),7.7+3.7*Math.sin(b),13.2];if(side===1)beam(p,q,.24,.24,brass,2,entry,8);}
 const door=new THREE.Group();door.position.set(side*3.55,1.45,13.6);door.rotation.y=side*.92;entry.add(door);box(3.35,6.9,.21,side*1.67,3.45,.0,seam,1,door);for(const y of [1,3.2,5.2])box(3.2,.15,.32,side*1.67,y,0,brass,2,door);yield* merge(door,"bronze door");}
 yield* merge(entry,"steps and portal");
 // The dome has a real slit along +z and -z; each cast copper plate has an inside and outside.
 const plates=[];for(let i=0;i<12;i++){const a=i*TAU/12+.025,b=(i+1)*TAU/12-.025;let lo=a,hi=b;if(i===0||i===6)lo+=.15;if(i===5||i===11)hi-=.15;const mid=(lo+hi)*.5,pivot=new THREE.Group();pivot.position.copy(polar(R,CORNICE,mid));scene.add(pivot);pivot.name="copper";
 const P=[],N=[],U=[],C=[],K=[],I=[],nu=10,nv=12;const f=(s,t,inset=0)=>polar((R-inset)*Math.cos(t*Math.PI/2),CORNICE+(25.8-inset)*Math.sin(t*Math.PI/2),mix(lo,hi,s)).sub(pivot.position);
 const quad=(a,b,c,d,uv,col,kind=1)=>{const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),at=P.length/3;for(let j=0;j<4;j++){const q=[a,b,c,d][j];P.push(...q.toArray());let n=normal;if(kind===12||kind===7){const z=q.clone().add(pivot.position),inset=kind===7?.28:0;z.y-=CORNICE;n=V(z.x/(R-inset)**2,z.y/(25.8-inset)**2,z.z/(R-inset)**2).normalize().multiplyScalar(kind===7?-1:1)}N.push(...n.toArray());U.push(uv[j][0]+(kind===7?i:0),uv[j][1]);C.push(...col);K.push(kind);}I.push(at,at+1,at+2,at,at+2,at+3);};
 for(let y=0;y<nv;y++)for(let x=0;x<nu;x++){const a=x/nu,b=(x+1)/nu,c=y/nv,d=(y+1)/nv,uv=[[a,c],[b,c],[b,d],[a,d]];quad(f(a,c),f(b,c),f(b,d),f(a,d),uv,copper,12);quad(f(a,d,.28),f(b,d,.28),f(b,c,.28),f(a,c,.28),[[a,d],[b,d],[b,c],[a,c]],seam,7);
 if(x===0)quad(f(a,d),f(a,c),f(a,c,.28),f(a,d,.28),uv,brass);if(x===nu-1)quad(f(b,c),f(b,d),f(b,d,.28),f(b,c,.28),uv,brass);if(y===0)quad(f(a,c),f(b,c),f(b,c,.28),f(a,c,.28),uv,brass);if(x===nu-1&&y%3===2)yield "plate rows";}
 const g=new THREE.BufferGeometry();for(const [a,b,c] of [["position",P,3],["normal",N,3],["uv",U,2],["color",C,3],["aKind",K,1]])g.setAttribute(a,new THREE.Float32BufferAttribute(b,c));g.setIndex(I);mesh(g,copper,1,solid,pivot);plates.push({pivot,axis:V(Math.cos(mid),0,-Math.sin(mid)),mid});yield "copper plate";}
 // Lit telescope socket and moving tube: thick rings, brass and dark blue glass.
 const socket=new THREE.Group();scene.add(socket);socket.name="telescope foot";socket.position.set(.8,0,-4.7);
 lathe([[.02,FLOOR],[2.0,FLOOR],[2.05,1.85],[1.52,2.2],[1.0,4.2],[.77,5.1],[.01,5.1]],brass,2,socket);for(const x of [-1,1])beam([x*1.8,1.48,0],[x*.48,4.8,0],.18,.15,seam,1,socket);const footlight=tor(.96,.14,3.8,light,5,socket);footlight.rotation.x=Math.PI/2;yield* merge(socket,"telescope socket");
 const scope=new THREE.Group();scope.position.set(.8,4.8,-4.7);scene.add(scope);scope.name="telescope";
 beam([0,0,0],[0,33.0,0],1.15,.85,brass,16,scope,96);beam([0,7,0],[0,16,0],1.32,1.22,[.34,.23,.095],16,scope,96);for(const y of [0.6,5,7.2,12,16.3,23,28.9]){const o=mesh(new THREE.TorusGeometry(y<16?1.26:1.01,.15,4,96),[.42,.245,.085],17,solid,scope);o.position.y=y;o.rotation.x=Math.PI/2;yield "brass collar";}
 const glass=mesh(new THREE.CylinderGeometry(.82,.82,.15,32),[.28,.53,.64],5,solid,scope);glass.position.y=33.03;const tip=mesh(new THREE.TorusGeometry(.90,.12,4,96),[1.28,.75,.27],16,solid,scope);tip.position.y=32.8;tip.rotation.x=Math.PI/2;yield* merge(scope,"scope");
 const wheel=new THREE.Group();wheel.name="wheel";wheel.position.set(-.80,4.29,-2.5);wheel.rotation.y=.77;scene.add(wheel);tor(.48,.055,0,brass,2,wheel);for(let i=0;i<6;i++){const a=i*TAU/6;beam([0,0,0],[Math.cos(a)*.44,Math.sin(a)*.44,0],.045,.045,brass,2,wheel,7);}sphere(.19,0,0,0,seam,1,solid,wheel,12);yield* merge(wheel,"wheel");
 const wheelStand=new THREE.Group();scene.add(wheelStand);beam([-.80,1.45,-2.5],[-.80,4.29,-2.5],.22,.17,wood,3,wheelStand);beam([-.80,4.29,-2.55],[.8,4.8,-4.7],.12,.12,brass,2,wheelStand);const iron=[.09,.115,.14];box(3.8,.18,4.9,-1.7,2.81,-2.55,iron,2,wheelStand);for(const x of [-3.45,.05])for(const z of [-.35,-4.85])beam([x,FLOOR,z],[x,2.8,z],.07,.07,iron,2,wheelStand,6);
 for(let i=0;i<17;i++){const x=-3.45+i*.215;box(.105,.06,4.72,x,2.94,-2.55,[.18,.19,.18],2,wheelStand);if(i%6===5)yield "iron deck";}
 for(const z of [-4.85])for(let i=0;i<7;i++){const x=-3.45+i*.58;beam([x,2.9,z],[x,3.88,z],.042,.042,iron,2,wheelStand,6);}for(const y of [3.17,3.87])beam([-3.45,y,-4.85],[.04,y,-4.85],.055,.055,iron,2,wheelStand,8);
 for(let i=0;i<12;i++){const a=.25+i*.24,cx=-3.65,cz=-.10,x=cx+Math.sin(a)*1.05,z=cz+Math.cos(a)*1.05,y=1.52+i*.115;const st=box(1.1,.10,.43,x,y,z,iron,2,wheelStand);st.rotation.y=a;beam([x,y,z],[x,y+.86,z],.04,.04,iron,2,wheelStand,6);if(i%4===3)yield "iron stair";}
 sphere(.16,-1.05,4.9,-2.5,light,5,solid,wheelStand,10);wheelStand.name="iron gallery";yield* merge(wheelStand,"wheel gallery");
 // A band of actual books, rail and steps in the high gallery. Near shelves frame the telephone picture.
 const gallery=new THREE.Group();gallery.name="books";scene.add(gallery);
 for(let j=0;j<15;j++){const a=(j+.5)*TAU/15;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.32)continue;const g=new THREE.Group();g.position.copy(polar(11.7,0,a));g.rotation.y=a;gallery.add(g);
 for(const y of [5.6,7.5,9.4,11])box(4.2,.16,.78,0,y,0,wood,3,g);
 for(const x of [-2.05,2.05])box(.18,5.6,.84,x,8.35,0,wood,3,g);
 for(let row=0;row<3;row++)for(let i=0;i<9;i++){const hh=.85+.45*random();box(.32+.06*random(),hh,.47,-1.7+.42*i,5.7+1.88*row+hh/2,-.07,[.22+.23*random(),.15+.18*random(),.11+.18*random()],4,g);}
 yield* merge(g,"gallery shelf");g.updateMatrix();for(const o of [...g.children]){o.applyMatrix4(g.matrix);gallery.add(o);}gallery.remove(g);}
 yield* merge(gallery,"gallery assembly");
 const nearShelf=new THREE.Group();nearShelf.name="near shelf";nearShelf.position.set(2.0,1.45,-.5);nearShelf.rotation.y=-.24;scene.add(nearShelf);for(const y of [.1,1.4,2.7,4])box(1.85,.13,.7,0,y,0,wood,3,nearShelf);for(const x of [-.9,.9])box(.16,4.05,.76,x,2,0,wood,3,nearShelf);
 for(let row=0;row<3;row++)for(let j=0;j<5;j++){const h=.40+.55*random(),o=box(.18+.05*(j%3),h,.41,-.66+.33*j,.22+1.3*row+h*.5,0,[.25+.22*random(),.12+.18*random(),.09+.14*random()],4,nearShelf);o.rotation.z=(j%3-1)*.16;}yield* merge(nearShelf,"near books");
 const stairs=new THREE.Group();stairs.name="stair";scene.add(stairs);for(let i=0;i<22;i++){const a=2.03+i*.085,o=box(1.8,.16,.72,0,0,0,limestone,0,stairs);o.position.copy(polar(10.75,1.55+i*.25,a));o.rotation.y=a; if(i%6===5)yield "stair";}sphere(.18,8.1,4.4,-6.8,light,5,solid,stairs,10);yield* merge(stairs,"stair");
 // One small group for the immense planet, edge-on rings and its three moons. All fade before a compact version is lit.
 const planet=sphere(8.6,0,35,-44,lunar,8,worldMat,scene,96);planet.name="planet";yield "planet";
 const rings=new THREE.Group();rings.name="ring";scene.add(rings);for(const [lo,hi,c] of [[10.1,10.8,[.72,.56,.48]],[11.05,12.1,[.85,.76,.65]],[12.35,13.3,[.56,.63,.75]],[13.45,14.25,[.76,.65,.61]]]){mesh(new THREE.RingGeometry(lo,hi,96,1),c,10,worldMat,rings);yield "ring lane";}yield* merge(rings,"planet ring bands",worldMat);rings.rotation.set(-.72,0,.20944);
 const moons=[];for(let i=0;i<3;i++){const m=sphere(.8+i*.14,0,0,0,lunar,9,worldMat,scene,16);m.name="moon "+(i+1);moons.push(m);yield "small moon";}
 const sky=mesh(new THREE.SphereGeometry(210,28,18),rock,0,skyMat);sky.name="sky";sky.renderOrder=12;const land=mesh(new THREE.CircleGeometry(110,64),rock,6,landMat);land.rotation.x=-Math.PI/2;land.position.y=-1.8;land.renderOrder=3;land.name="land";yield "surrounding night";
 const far=new THREE.Group();far.name="far observatories";scene.add(far);const farAt=[],farRanges=[];
 // Eight separate rocky observatories. Their four copper segments part in sequence, but all are one batched draw.
 const upperEye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.2,600);upperEye.position.set(0,3.15,11.9);const upperAngle=Math.atan2(35-3.15,11.9+44)-Math.atan(.48*Math.tan(25*Math.PI/180));upperEye.lookAt(0,3.15+Math.tan(upperAngle)*48,-36.1);upperEye.updateMatrixWorld();
 for(let i=0;i<8;i++){const xx=[.10,.90,.15,.85,.205,.795,.36,.64][i],yy=[.175,.175,.385,.43,.095,.095,.085,.085][i],dep=[82,87,91,99,105,120,136,146][i],p=V((xx*2-1)*dep/upperEye.projectionMatrix.elements[0],(1-yy*2)*dep/upperEye.projectionMatrix.elements[5],-dep).applyQuaternion(upperEye.quaternion).add(upperEye.position),x=p.x,z=p.z-3.8,y=p.y-.72;farAt.push([x,z,y]);const g=new THREE.Group();g.name="far "+(i+1);g.position.set(x,y,z);far.add(g);
 lathe([[.01,-.9],[2.5,-.8],[4.8,0],[4.45,.65],[.01,.68]],rock,6,g,10);lathe([[.01,.7],[3.15,.7],[3.15,3.1],[.01,3.1]],stone,0,g,10);for(let j=0;j<4;j++){const m=mesh(new THREE.SphereGeometry(3.06,6,2,j*TAU/4+.026,TAU/4-.052,0,Math.PI/2),copper,12+j,solid,g);m.position.y=3.07;yield "little dome segment";}
 sphere(.36,0,4.4,0,light,5,solid,g,10);box(1.5,1.55,.16,0,1.85,3.10,light,5,g);yield* merge(g,"little observatory");g.updateMatrix();const o=g.children[0];o.applyMatrix4(g.matrix);far.add(o);far.remove(g);farRanges.push(o.geometry.attributes.position.count);}
 yield* merge(far,"far observatory row");const farMesh=far.children[0],farPos=farMesh.geometry.attributes.position,farKind=farMesh.geometry.attributes.aKind,farOriginal=farPos.array.slice();
 const farOpen=new Float32Array(8).fill(-1);const distantOpen=()=>{let at=0,changed=false;for(let i=0;i<8;i++){const k=ease(.45+i*.48,1.70+i*.48,release);if(Math.abs(k-farOpen[i])<1e-5){at+=farRanges[i];continue;}farOpen[i]=k;changed=true;for(let j=at;j<at+farRanges[i];j++){const kind=farKind.getX(j);if(kind<11.5)continue;const a=(kind-12+.5)*TAU/4,dx=Math.cos(a),dz=Math.sin(a),off=3*k;farPos.setXYZ(j,farOriginal[j*3]-dx*off,farOriginal[j*3+1]-1.2*k,farOriginal[j*3+2]+dz*off);}at+=farRanges[i];}if(changed)farPos.needsUpdate=true;};
 // One shared short-coat folk group for the wheel operator and the waving people far away.
 const folk=yield* createFolk(THREE,{count:9,seed,kinds:[4],glow:false});scene.add(folk.group);folk.group.name="folk";folk.group.traverse(o=>{if(o.isMesh)o.renderOrder=4});folk.uniforms.uHerAt.value=her.u.uHerAt.value;folk.uniforms.uHerLight.value=her.u.uHerLight.value;folk.uniforms.uSide.value.set(.4,.8,-.7);folk.uniforms.uColour.value.set(.82,.63,.38);folk.uniforms.uSky.value.set(.08,.08,.14);folk.uniforms.uRim.value.set(.35,.21,.13);
 const pose0=new Float32Array(folk.people[0].pose.length),bon={bones:new Float32Array(BONES*12),lamp:new Float32Array(3)},root={x:0,y:0,z:0,turn:0,tall:1.75,lamp:0,props:null,away:null,whirl:0,time:0};const personAt=[-1.33,2.90,-1.95];
 folk.set(0,{at:personAt,turn:2.37,tall:1.75,act:"stand",coat:[.64,.60,.48],pixels:130,show:1});for(let i=0;i<8;i++)folk.set(i+1,{at:[farAt[i][0],farAt[i][2]+.72,farAt[i][1]+3.8],turn:0,tall:1.75,act:"wave",pixels:20,show:0});folk.step(0);yield "observer";
 const exteriorParts=[];for(const o of [island,floor,building,ledges,entry,socket,scope,wheel,wheelStand,...plates.map(p=>p.pivot),planet,rings,...moons])o.traverse(m=>{if(m.isMesh){m.geometry.computeBoundingBox();exteriorParts.push(m)}});let T=0,release=-1,gone=-1,seenOwn=0,bloom=0,close=0,pulse=0,frameHer=ALONE,wheelTurn=0;const target=V(0,17,0),before=V(),oq=new THREE.Quaternion(),inv=new THREE.Quaternion(),corner=V(),saved=new THREE.Quaternion();
 const site={gate:[0,5.0,13.7],box:SHUT.slice(),stay:false,glow:.26,see(e,own,open,she){
  if(release>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own;
  const clockClose=soft(14.65,18,release),inside=open*(1-Math.max(ease(.2,3.0,gone),clockClose));u.uOpen.value=inside;sky.visible=land.visible=inside>.002;gallery.visible=nearShelf.visible=stairs.visible=inside>.002;far.visible=inside>.01&&bloom>.05&&gone<1.05;if(far.visible)distantOpen();folk.group.visible=own>.3&&gone<3&&inside>.002;compose(inside,own);
  if(own<1&&gone>=0){before.copy(e.position);oq.copy(e.quaternion);const fly=soft(0,5.3,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone));e.position.z+=116*fly;e.position.y+=7*fly;e.position.x*=1-hold;saved.copy(e.quaternion);e.lookAt(target);e.quaternion.slerp(saved,1-ease(0,3,gone)*(1-ease(9.2,10.8,gone)));e.updateMatrixWorld();inv.copy(e.quaternion).invert();const box=site.box;for(let k=0;k<3;k++){box[k]=Infinity;box[k+3]=-Infinity;}
   scene.updateMatrixWorld(true);for(const m of exteriorParts){if(!m.visible||m.parent?.visible===false)continue;const b=m.geometry.boundingBox;for(let i=0;i<8;i++){corner.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(m.matrixWorld).sub(e.position).applyQuaternion(inv).applyQuaternion(oq).add(before);for(let k=0;k<3;k++){const x=corner.getComponent(k);box[k]=Math.min(box[k],x-4);box[k+3]=Math.max(box[k+3],x+4);}}}}
  else if(gone<0){if(clockClose>.999){scene.updateMatrixWorld(true);const box=site.box;for(let k=0;k<3;k++){box[k]=Infinity;box[k+3]=-Infinity;}for(const m of exteriorParts){if(!m.visible||m.parent?.visible===false)continue;const b=m.geometry.boundingBox;for(let i=0;i<8;i++){corner.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(m.matrixWorld);for(let k=0;k<3;k++){const x=corner.getComponent(k);box[k]=Math.min(box[k],x-4);box[k+3]=Math.max(box[k+3],x+4);}}}}else for(let i=0;i<6;i++)site.box[i]=mix(SHUT[i],WIDE[i],bloom);}
  her.step(frameHer,e,0);
 }};
 function compose(inside,own){
  const big=bloom*(1-close),down=Math.max(ease(.15,1.15,gone),soft(14.65,16.3,release)),small=Math.max(ease(1.20,2.65,gone),soft(16.3,18,release));
  const compact=gone>1.15||release>=16.3,scale=compact?.35*small:big*(1-down),r=Math.max(.001,scale);planet.position.set(0,compact?27:35,compact?-2:-44);planet.scale.setScalar(r);u.uWorld.value=compact?small:1-down;u.uPlanet.value.copy(planet.position);u.uRadius.value=8.6*r;planet.visible=r>.004&&(inside>.002||compact);rings.visible=planet.visible;rings.position.copy(planet.position);rings.scale.setScalar(r);
  for(let i=0;i<3;i++){const a=planet.position;moons[i].position.set(a.x+[-9.5,9.6,12.2][i]*r,a.y+[8.7,-4,5.2][i]*r,a.z+[-6,-7,-10][i]*r);moons[i].scale.setScalar(r);moons[i].visible=planet.visible;}
 }
 function pose(){bloom=ease(.15,5.2,release);close=Math.max(ease(.2,2.75,gone),soft(14.65,18,release));u.uBloom.value=bloom;u.uT.value=T;u.uPulse.value=pulse;
  for(let i=0;i<plates.length;i++){const o=plates[i],k=ease(.15+i*.12,3.5+i*.12,release),a=k*mix(1.40,.62,close)+.018*pulse*(1-k)*Math.sin(T*.6+i*.7);o.pivot.quaternion.setFromAxisAngle(o.axis,a);}
  scope.quaternion.setFromUnitVectors(V(0,1,0),V(-mix(1.05,.58,close)*bloom,1,.54*(1-.6*bloom)-.40*bloom*(1-close)).normalize());wheel.rotation.z=wheelTurn;
  const look=bloom*(1-close);eye.position.set(mix(-.55,0,look),mix(2.6,3.15,look),mix(8.4,11.9,look));const angle=Math.atan2(35-eye.position.y,eye.position.z+44)-Math.atan(.48*Math.tan(25*Math.PI/180));const clockClose=soft(14.65,18,release),aim=V(mix(-.1,0,look),eye.position.y+Math.tan(mix(.045,angle,look))*48,eye.position.z-48);eye.position.lerp(V(0,17,112),clockClose);eye.lookAt(aim.lerp(target,clockClose));eye.updateMatrixWorld();
 }
 function hands(){const f=folk.people[0],a=f.now,p=pose0,k=1-ease(.3,2.4,release);p.set(f.pose);
 // Roll the two hands around the actual wheel. The common engine supplies shoulders, IK, body and coat.
 for(let i=0;i<2;i++){const ph=wheelTurn+i*Math.PI;const x=.22*Math.cos(ph),y=.79+.22*Math.sin(ph),z=.35;p[12+3*i]=mix(p[12+3*i],x,k);p[13+3*i]=mix(p[13+3*i],y,k);p[14+3*i]=mix(p[14+3*i],z,k);p[18+3*i]=mix(p[18+3*i],i?.7:-.7,k);p[19+3*i]=mix(p[19+3*i],-.45,k);p[20+3*i]=mix(p[20+3*i],-.7,k);}
 Object.assign(root,{x:a.x,y:a.y,z:a.z,turn:f.turn,tall:a.tall,lamp:0,props:f.props,away:f.away,whirl:f.whirl,time:T});folkBones(p,f.kind,root,bon);folk.data.set(bon.bones,0);}
 pose();site.see(eye,1,1);hands();yield "ready";
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*4);if(release<0&&(m.release>.15||m.after>.5))release=0;if(release>=0)release+=dt;if(gone>=0)gone+=dt;wheelTurn+=dt*.32*(1-ease(.1,2,release));frameHer=h??ALONE;pose();site.see(eye,1,1);her.step(h,eye,dt);
 const walk=ease(.75,2.5,release),rail=ease(1.8,3.5,release);folk.set(0,{at:[mix(personAt[0],-1.85,walk),2.9,mix(personAt[2],-4.25,walk)],turn:mix(2.37,Math.PI,walk),act:release>.75&&release<2.6?"walk":release>=2.6?"look up":"stand",pace:release>.75&&release<2.6?.68:0,coat:[.64-.53*rail,.60-.50*rail,.48-.36*rail],tall:mix(1.75,1.66,rail),pixels:100,show:1});for(let i=0;i<8;i++)folk.set(i+1,{show:ease(1.05+i*.48,1.9+i*.48,release)*(1-ease(.15,1.05,gone))});folk.uniforms.uColour.value.set(mix(.82,.75,bloom),mix(.63,.32,bloom),mix(.38,.35,bloom));folk.uniforms.uSky.value.set(.055,.07,.15);folk.uniforms.uRim.value.set(.40,.23,.32);folk.step(T);hands();},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h*.5;},dispose(){folk.dispose();for(const o of owned)o.dispose();}};
}
