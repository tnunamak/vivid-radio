// A seven-storey house of cards: the house lifts, and each card becomes a stair under the moon.
import {createHer, HER} from "./night-her.js"
export const about = {name: "cards", says: "a house of playing cards rises into a double staircase of living pictures and golden stars"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a,b,k) => a+(b-a)*k, ease = (a,b,x) => {const t=sat((x-a)/(b-a));return t*t*(3-2*t)}, soft = (a,b,x) => {const t=sat((x-a)/(b-a));return t*t*t*(t*(6*t-15)+10)}
const SHUT = [-22,-6,-22,22,45,22], OPEN = [-30,-6,-30,30,66,30], WIDE = [-23,-6,-23,23,47,23], GATE = [0,4.1,17]
const CARD_V = `
attribute vec4 aCard; varying vec3 vL,vP,vN,vFace; varying vec4 vCard;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); mat3 a=mat3(instanceMatrix); vec3 d=vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));
vN=normalize(mat3(modelMatrix)*a*(normal/max(d,vec3(.00001))));vL=position;vFace=normal;vCard=aCard;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`
const PIP = `
float oval(vec2 p,vec2 r){return length(p/r)-1.;}
float heart(vec2 p){p.y+=.12;float c=min(length(p-vec2(.30,.23))-.35,length(p-vec2(-.30,.23))-.35);float t=max(abs(p.x)*.93-p.y*.72-.42,max(-p.y-.63,p.y-.23));return min(c,t);}
float suit(vec2 p,float k){if(k<.5)return heart(p);if(k<1.5)return abs(p.x)*.87+abs(p.y)-.68;
if(k<2.5)return min(min(length(p-vec2(0.,.28))-.33,min(length(p-vec2(.31,-.02))-.33,length(p-vec2(-.31,-.02))-.33)),max(abs(p.x)-(.07+.09*max(0.,-.1-p.y)),max(p.y+.05,-p.y-.60)));
return min(heart(-p),max(abs(p.x)-(.07+.09*max(0.,-.1-p.y)),max(p.y+.16,-p.y-.62)));}
float ink(float d){return 1.-smoothstep(-.016,.016,d);}
`
const CARD_F = `
precision highp float; varying vec3 vL,vP,vN,vFace; varying vec4 vCard; uniform float uT,uReveal,uBeat,uCandle; ${HER}
${PIP}
void main(){
vec3 n=normalize(vN), p=vP; vec2 q=vL.xy*2.; vec2 a=abs(q);
float red=step(.5,mod(vCard.x,2.)), court=vCard.y, seed=vCard.z;
vec3 crimson=vec3(.46,.047,.060), indigo=vec3(.035,.095,.22), gilt=vec3(.72,.44,.13), ivory=vec3(.97,.81,.60);
vec3 dye=mix(crimson,indigo,red); float edge=max(a.x,a.y); vec3 base=ivory;
if(abs(vFace.z)<.5){base=mix(vec3(.43,.22,.085),vec3(.95,.61,.27),.5+.5*sin(vL.z*9.));}
else{
float frame=1.-smoothstep(.009,.022,abs(edge-.91)); float fine=1.-smoothstep(.004,.012,abs(edge-.865));
base=mix(base,gilt,frame); base=mix(base,dye,fine*.85);
if(vFace.z<0.){
vec2 r=q*vec2(1.,1.44);float inner=1.-smoothstep(.79,.82,edge);base=mix(base,dye,inner);
vec2 tile=fract(r*2.6+.5)-.5; float rad=length(tile);float angle=atan(tile.y,tile.x);float rose=1.-smoothstep(.025,.050,abs(rad-.25-.12*cos(angle*8.)));
float stitch=1.-smoothstep(.015,.035,abs(rad-.40));float med=1.-smoothstep(.018,.040,abs(length(r)-.39-.07*cos(atan(r.y,r.x)*12.)));
base=mix(base,ivory,inner*(.25*stitch+.52*rose+.77*med));base=mix(base,gilt,inner*ink(abs(rad-.045)-.018));}
else{
float corner=ink(suit((vec2(a.x,a.y)-vec2(.72,.76))*vec2(6.2,5.5),vCard.x));base=mix(base,dye,corner);
float mid=ink(suit(q*vec2(1.5,1.3),vCard.x));float pair=ink(suit(vec2(q.x,(a.y-.44)*2.8)*vec2(2.2,1.3),vCard.x));
if(court<.5){base=mix(base,dye,max(mid*.92,pair*.72));}
else if(court>1.5){float r=length(q*vec2(1.,1.17)),moon=ink(r-.53);base=mix(base,indigo,(1.-smoothstep(.70,.75,edge))*.92);base=mix(base,vec3(1.0,.79,.36),moon*(.66+.34*uReveal));base=mix(base,gilt,ink(abs(r-.65)-.014));}
else{
vec2 b=q; if(b.y<-.08)b=-b; b.y-=.14;
float tilt=.065*sin(uT*.38+seed*6.3)+.045*uReveal;vec2 h=b-vec2(tilt,.35);
float head=ink(oval(h,vec2(.22,.24)));float hair=ink(oval(h-vec2(0.,.045),vec2(.26,.27)));
float neck=ink(max(abs(b.x-tilt)-.095,max(.06-b.y,b.y-.23)));
float coat=ink(max(abs(b.x)-(.15+.40*clamp(.20-b.y,0.,.6)),max(b.y-.20,-b.y-.32)));
float shoulders=ink(oval(b-vec2(0.,.11),vec2(.38,.14)));float collar=ink(abs(b.x)*.68+abs(b.y-.14)-.16);
float crown=ink(max(abs(h.x)-.24,max(.22-h.y,h.y-.33-.05*cos(h.x*40.))));
float eyes=ink(oval(vec2(abs(h.x-.036)-.072,h.y-.028),vec2(.027,.017)));
float nose=ink(max(abs(h.x-.026)-.013,max(-h.y-.08,h.y-.035)));
float robe=1.-smoothstep(.020,.042,abs(fract((b.x+b.y*.28)*8.)-.5));
base=mix(base,dye,max(coat,shoulders));base=mix(base,gilt,coat*robe*.42);base=mix(base,ivory,collar);
base=mix(base,gilt,hair);base=mix(base,vec3(.72,.43,.24),neck);base=mix(base,vec3(.94,.65,.42),head);base=mix(base,indigo,max(eyes,nose)*head);base=mix(base,gilt,crown);
float flame=ink(oval(b-vec2(.45,.17+.013*sin(uT*2.)),vec2(.063,.115)));float stick=ink(max(abs(b.x-.45)-.024,max(-.20-b.y,b.y-.075)));
base=mix(base,gilt,stick);base=mix(base,vec3(1.6,.98,.18),flame*uCandle*step(.45,seed));
}}
}
float warm=1./(1.+.014*length(vec3(p.x,p.y-4.,p.z-12.))*length(vec3(p.x,p.y-4.,p.z-12.)));
float side=.35+.65*max(dot(n,normalize(vec3(-.42,.76,.46))),0.);float thin=abs(vFace.z)<.5?1.:0.;
float grain=.98+.018*sin(vL.x*147.+sin(vL.y*281.))*sin(vL.y*161.);
vec3 c=base*grain*(.37+.48*side+.48*warm)+vec3(.86,.39,.10)*(warm*.20+thin*.23+uBeat*.025)+her(p,n)*.23;
gl_FragColor=vec4(c,1.);
}`
const SOLID_V = `
attribute vec4 aTint; varying vec3 vP,vN,vL; varying vec4 vTint;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);mat3 a=mat3(instanceMatrix);vec3 d=vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));vN=normalize(mat3(modelMatrix)*a*(normal/max(d,vec3(.00001))));vP=w.xyz;vL=position;vTint=aTint;gl_Position=projectionMatrix*viewMatrix*w;}
`
const SOLID_F = `
precision highp float; varying vec3 vP,vN,vL;varying vec4 vTint; uniform float uT; ${HER}
void main(){vec3 n=normalize(vN);float sun=.31+.69*max(dot(n,normalize(vec3(-.52,.79,.32))),0.);
float wood=.90+.10*sin(vL.y*98.+3.*sin(vL.x*18.))*sin(vL.z*14.);float rim=1.-smoothstep(.04,.24,abs(vL.y+.41));
vec3 c=vTint.rgb*(sun*wood+.15+vTint.a)+vec3(.18,.07,.02)*rim*step(.04,vTint.r)*step(vTint.a,.2)+her(vP,n)*.24;
gl_FragColor=vec4(c,1.);}
`
const SKY_V = `varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F = `precision highp float;varying vec3 vDir;uniform float uSky,uReveal;void main(){if(uSky<=.001)discard;vec3 d=normalize(vDir);float h=clamp(d.y*.8+.35,0.,1.);vec3 c=mix(vec3(.024,.028,.075),vec3(.012,.045,.15),h);c+=vec3(.055,.019,.018)*(1.-uReveal)*exp(-abs(d.y)*4.);gl_FragColor=vec4(c*uSky,uSky);}`
const STAR_V = `attribute vec4 aStar;varying vec2 vQ;varying vec2 vStar;uniform float uT;void main(){vec4 w=viewMatrix*vec4(aStar.xyz,1.);float s=.13+.25*fract(aStar.w*2.31);w.xy+=position.xy*s*(1.+.1*sin(uT*.5+aStar.w));vQ=position.xy*2.;vStar=vec2(floor(aStar.w),fract(aStar.w));gl_Position=projectionMatrix*w;}`
const STAR_F = `precision highp float;varying vec2 vQ,vStar;uniform float uSky,uReveal,uT; ${PIP} void main(){float s=ink(suit(vQ*1.25,vStar.x));if(s<.02||uSky*uReveal<.005)discard;float glow=(.66+.22*sin(uT*.48+vStar.y*34.))*s*uSky*uReveal;gl_FragColor=vec4(vec3(1.22,.72,.18)*glow,0.);}`
// Rounded corners form a closed slab, with real face and edge normals. Unit dimensions; all instances have .2m thickness.
function cardGeometry(THREE) {
  const p=[], n=[], ix=[], shape=[]; for(let j=0;j<4;j++)for(let k=0;k<=3;k++){const a=(j+k/3)*Math.PI/2;shape.push([Math.sign(Math.cos((j+.5)*Math.PI/2))*.455+.045*Math.cos(a),Math.sign(Math.sin((j+.5)*Math.PI/2))*.455+.045*Math.sin(a)])}
  const push=(x,y,z,nx,ny,nz)=>{p.push(x,y,z);n.push(nx,ny,nz);return p.length/3-1};
  for(const s of [-1,1]){const c=push(0,0,s*.5,0,0,s), first=p.length/3;for(const [x,y] of shape)push(x,y,s*.5,0,0,s);
    for(let i=0;i<shape.length;i++){const a=first+i,b=first+(i+1)%shape.length;if(s>0)ix.push(c,a,b);else ix.push(c,b,a)}}
  for(let i=0;i<shape.length;i++){const a=shape[i],b=shape[(i+1)%shape.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,h=p.length/3;
    push(a[0],a[1],-.5,dy/l,-dx/l,0);push(b[0],b[1],-.5,dy/l,-dx/l,0);push(b[0],b[1],.5,dy/l,-dx/l,0);push(a[0],a[1],.5,dy/l,-dx/l,0);ix.push(h,h+1,h+2,h,h+2,h+3)}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);return g;
}
export function* create({THREE,random,width,height}) {
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(58,width/Math.max(1,height),.25,1100),things=[];
  const keep=o=>(things.push(o),o),u={uT:{value:0},uReveal:{value:0},uBeat:{value:0},uSky:{value:0},uCandle:{value:0}},by=V(),her=createHer(THREE,{by,reach:5.5});Object.assign(u,her.u);
  const paint=(vs,fs,opts={})=>keep(new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,toneMapped:false,side:THREE.FrontSide,...opts}));
  const cardsMat=paint(CARD_V,CARD_F), solid=paint(SOLID_V,SOLID_F),skyMat=paint(SKY_V,SKY_F,{side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const m4=new THREE.Matrix4(), mBasis=new THREE.Matrix4(), A=V(), B=V(), C=V(), zAxis=V(), yAxis=V(0,1,0), tQ=Q(), goalQ=Q(), tmpQ=Q(), tmp=V(), sc=V(), pos=V(), pLook=V();
  const make=(geo,m,count,kind,attrs)=>{keep(geo);const a=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4);geo.setAttribute(kind,a);if(attrs)a.array.set(attrs);const mesh=new THREE.InstancedMesh(geo,m,count);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;scene.add(mesh);keep(mesh);return {mesh,a}};
  const put=(g,i,p,q,s)=>{m4.compose(p,q,s);g.mesh.setMatrixAt(i,m4);},tint=(g,i,r,b,c,a=0)=>g.a.setXYZW(i,r,b,c,a);
  yield "paper programs"; const cards=[], heights=[11,5.7,5.4,5.4,5.4,5.4,5.4], rows=[3,3,2,2,1,1,1], depths=[2,2,2,1,1,1,1], tiers=[0];let floor=0;
  const add=(p,x,y,w,h,court)=>{const normal=V().crossVectors(x,y).normalize();mBasis.makeBasis(x,y,normal);const q=Q().setFromRotationMatrix(mBasis),n=cards.length;cards.push({p,q,now:V(),turn:Q(),s:V(w,h,.2),n,suit:n%4,kind:court,seed:random(),branch:n%2});};
  for(let j=0;j<7;j++){const H=heights[j],feet=j===0?4:1.96,spacing=j===0?11.8:j===1?10.8:j===2?10.2:j===3?9:7,dep=j===0?9.1:j===1?8.9:j===2?8.6:7.6,w=j===0?8.9:j===1?8.5:j===2?8.1:7.25;
    for(let k=0;k<depths[j];k++){const z=j===0?12.45-k*9.15:(depths[j]===2?3.7-k*8.1:0);for(let n=0;n<rows[j];n++){const x=(n-(rows[j]-1)/2)*spacing;
      for(const side of [-1,1]){const a=side*feet,b=side*.18;add(V(x+(a+b)*.5,floor+H*.5,z),V(0,0,side),V(b-a,H,0).normalize(),w,Math.hypot(H,b-a),j===0||((n+k+j)%3===0)?1:0);}
      add(V(x,floor+H+.11,z),V(1,0,0),V(0,0,-1),j===0?10.1:spacing*.92,dep,j===6?2:0);
    }}floor+=H+.18;tiers.push(floor);yield "cards "+j;}
  const last=cards.at(-1);last.moon=true;
  const list=[[],[]];for(const c of cards)if(!c.moon){c.arm=c.branch;c.slot=list[c.arm].length;list[c.arm].push(c);}
  const art=cards.flatMap(c=>[c.suit,c.kind,c.seed,c.branch]),paper=cardGeometry(THREE);yield "closed slabs";const card=make(paper,cardsMat,cards.length,"aCard",art);
  yield "painted edges";
  const table=make(new THREE.CylinderGeometry(1,1,1,48),solid,4,"aTint");tint(table,0,.095,.046,.032);tint(table,1,.28,.12,.045);tint(table,2,.12,.054,.033);tint(table,3,.14,.068,.043);
  put(table,0,V(0,-.65,0),Q(),V(21.4,1.25,21.4));put(table,1,V(0,-.12,0),Q(),V(21.6,.18,21.6));put(table,2,V(0,-2.9,0),Q(),V(3.5,4.1,3.5));put(table,3,V(0,-5.25,0),Q(),V(8.2,1.0,8.2));table.mesh.instanceMatrix.needsUpdate=true;
  yield "table";
  const sky=new THREE.Mesh(keep(new THREE.SphereGeometry(460,20,12)),skyMat);sky.renderOrder=9;sky.frustumCulled=false;sky.visible=false;scene.add(sky);
  const stars=new Float32Array(180*4);for(let i=0;i<180;i++){const a=random()*Math.PI*2,h=mix(-.18,.93,random()),r=130+random()*140,d=Math.sqrt(Math.max(0,1-h*h))*r;stars.set([Math.sin(a)*d,h*r+14,Math.cos(a)*d,(i%4)+random()],i*4);if(i%40===39)yield "gold suits";}
  const sg=keep(new THREE.InstancedBufferGeometry()),plane=keep(new THREE.PlaneGeometry(1,1));sg.index=plane.index;sg.setAttribute("position",plane.attributes.position);sg.setAttribute("aStar",new THREE.InstancedBufferAttribute(stars,4));sg.instanceCount=180;
  const star=new THREE.Mesh(sg,paint(STAR_V,STAR_F,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));star.frustumCulled=false;star.renderOrder=10;star.visible=false;scene.add(star);
  yield "night";
  // People from the court cards: the body is a head, neck, shoulders, skirt or coat,
  // two separate legs and arms, lantern in one hand. All parts use the same opaque program.
  const people=[];for(let arm=0;arm<2;arm++){const court=list[arm].filter(c=>c.kind===1);for(let i=0;i<Math.min(6,court.length);i++){const orig=court[i];people.push({arm,slot:orig.slot,orig,seed:random(),queen:i%2===0});}}
  const N=people.length,heads=make(new THREE.SphereGeometry(1,8,6),solid,N*2,"aTint");yield "heads";const coats=make(new THREE.CylinderGeometry(.6,1,1,9),solid,N,"aTint"),limbs=make(new THREE.CylinderGeometry(.72,1,1,6),solid,N*5,"aTint");yield "coats";const lamps=make(new THREE.BoxGeometry(1,1,1),solid,N,"aTint");
  for(let i=0;i<N;i++){const d=people[i],r=d.queen?.66:.12,g=d.queen?.12:.24,b=d.queen?.13:.52;tint(heads,2*i,.92,.63,.38);tint(heads,2*i+1,.70,.43,.13);tint(coats,i,r,g,b);for(let k=0;k<5;k++)tint(limbs,5*i+k,k===4?.83:r,k===4?.50:g,k===4?.31:b);tint(lamps,i,1.2,.67,.12,1.45);}
  yield "the people";
  let T=0,clock=-1,gone=-1,seenOwn=0,beat=0,frameBox=WIDE.slice(),show=0;
  const positionAt=(arm,slot,wide,out)=>{const length=list[arm].length,angle=(slot/(length-1))*Math.PI*2+.20+arm*Math.PI,rad=mix(14.3,22.0,wide),rise=mix(41.9,59.0,wide);
    return out.set(rad*Math.sin(angle),.7+rise*slot/(length-1),rad*Math.cos(angle));};
  const wind=(c,wide,out,qu)=>{if(c.moon){out.set(0,mix(42.0,60.5,wide),-3);qu.identity();return;}positionAt(c.arm,c.slot,wide,out);const angle=c.slot/(list[c.arm].length-1)*Math.PI*2+.20+c.arm*Math.PI;
    A.set(Math.sin(angle),0,Math.cos(angle));B.set(Math.cos(angle),0,-Math.sin(angle));C.crossVectors(A,B).normalize();if(C.y<0){B.negate();C.negate()}mBasis.makeBasis(A,B,C);qu.setFromRotationMatrix(mBasis);};
  const setBox=b=>{for(let i=0;i<6;i++)site.box[i]=b[i];};
  const boxCorner=(b,i,out)=>out.set(b[i&1?3:0],b[i&2?4:1],b[i&4?5:2]);
  const oldP=V(),oldQ=Q(),newInv=Q(),offset=V(),bound=V(),extAim=V(0,21,0),frameQ=Q();
  const configure=(e,open,she,own)=>{u.uSky.value=sat(open);sky.visible=open>.001;star.visible=open>.001&&show>.002;sky.position.copy(e.position);
    if(she){const d=u.uHerAt.value;d.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.1,her.radius,own));u.uHerLight.value.w=1/Math.max(.01,d.w*her.reach)**2;}
    else {u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2;}
  };
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.19,
    see(e,own,open,she){
      if(own<1&&gone<0&&clock>=0&&seenOwn>.5&&own<seenOwn-1e-5){gone=0;}
      if(she||own<1)seenOwn=own;
      if(own<1&&gone>=0){
        oldP.copy(e.position);oldQ.copy(e.quaternion);const f=soft(0,5.6,gone),hold=ease(0,3.4,gone)*(1-ease(9.2,12.1,gone)),widthFit=23*e.projectionMatrix.elements[0]/.68+23;
        e.position.z+=80*f;e.position.y+=5*f;e.position.x*=1-hold;e.position.y=mix(e.position.y,21.0,hold);e.position.z=mix(e.position.z,Math.max(105,widthFit),hold);
        e.lookAt(extAim);frameQ.copy(e.quaternion);e.quaternion.copy(oldQ).slerp(frameQ,hold);e.updateMatrixWorld();offset.copy(e.position).sub(oldP);newInv.copy(e.quaternion).invert();
        const b=gone<3.8?OPEN:WIDE;frameBox=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
        for(let i=0;i<8;i++){boxCorner(b,i,bound).sub(e.position).applyQuaternion(newInv).applyQuaternion(oldQ).add(oldP);
          for(let k=0;k<3;k++){frameBox[k]=Math.min(frameBox[k],bound.getComponent(k),b[k]-offset.getComponent(k));frameBox[k+3]=Math.max(frameBox[k+3],bound.getComponent(k),b[k+3]-offset.getComponent(k));}}
        setBox(frameBox);
      } else if(gone<0) setBox(clock<0?SHUT:OPEN);
      configure(e,open,she,own);
    }};
  const rod=(g,i,a,b,r)=>{zAxis.subVectors(b,a);const len=zAxis.length();if(len<1e-6)zAxis.set(0,1,0);else zAxis.divideScalar(len);tQ.setFromUnitVectors(yAxis,zAxis);tmp.copy(a).lerp(b,.5);sc.set(r,len,r);put(g,i,tmp,tQ,sc);};
  const foot=V(),next=V(),forward=V(),right=V(),hip=V(),shoulder=V(),end=V(),hand=V(),neck=V(),head=V(),walk=V(),origin=V();
  const updatePeople=wide=>{
    const emerge=ease(1.2,4.4,clock);for(const x of [heads,coats,limbs,lamps])x.mesh.visible=emerge>.005;if(emerge<=.005)return;
    const s=mix(.05,1,emerge),climb=Math.max(0,clock-4)*.24;
    for(let i=0;i<N;i++){const d=people[i],slot=Math.min(list[d.arm].length-2,d.slot+climb),f=slot%1;
      positionAt(d.arm,Math.floor(slot),wide,foot);positionAt(d.arm,Math.floor(slot)+1,wide,next);forward.subVectors(next,foot).setY(0).normalize();right.set(forward.z,0,-forward.x);
      foot.lerp(next,f);foot.y+=.12+Math.sin(f*Math.PI)*.14;
      origin.set(0,-.6,.6).applyQuaternion(d.orig.turn).add(d.orig.now);foot.lerp(origin,1-emerge);const pace=2*Math.PI*f;
      hip.copy(foot).addScaledVector(yAxis,.88*s);shoulder.copy(foot).addScaledVector(yAxis,1.55*s);neck.copy(shoulder).addScaledVector(yAxis,.17*s);head.copy(neck).addScaledVector(yAxis,.23*s);
      tQ.setFromUnitVectors(V(0,0,1),forward);tmp.copy(hip).lerp(shoulder,.5);sc.set((d.queen?.43:.34)*s,.90*s,.28*s);put(coats,i,tmp,tQ,sc);
      put(heads,i*2,head,Q(),sc.set(.24*s,.28*s,.22*s));tmp.copy(head).addScaledVector(yAxis,.28*s);put(heads,i*2+1,tmp,Q(),sc.set(.22*s,.09*s,.22*s));rod(limbs,i*5+4,shoulder,neck,.10*s);
      for(const sign of [-1,1]){const leg=i*5+(sign+1)/2,arm=leg+2,stride=Math.sin(pace+sign*Math.PI*.5)*.30*s;
        walk.copy(hip).addScaledVector(right,sign*.16*s);end.copy(foot).addScaledVector(right,sign*.16*s).addScaledVector(forward,stride);end.y+=Math.max(0,Math.sin(pace+sign*Math.PI*.5))*.15*s;rod(limbs,leg,walk,end,.095*s);
        walk.copy(shoulder).addScaledVector(right,sign*.31*s);end.copy(walk).addScaledVector(yAxis,-.47*s).addScaledVector(forward,sign===1?.31*s:-stride*.4);rod(limbs,arm,walk,end,.09*s);if(sign===1)hand.copy(end);}
      tmp.copy(hand).addScaledVector(yAxis,-.10*s);put(lamps,i,tmp,Q(),sc.set(.21*s,.27*s,.21*s));}
    for(const x of [heads,coats,limbs,lamps])x.mesh.instanceMatrix.needsUpdate=true;
  };
  const updateCards=()=>{const k=clock<0?0:soft(.15,5.2,clock),contract=gone<0?0:ease(.3,3.8,gone),wide=k*(1-contract);for(const c of cards){
      wind(c,wide,pos,goalQ);const start=c.moon?3.1:.5+2.5*c.slot/(list[c.arm].length-1),v=clock<0?0:soft(start,start+2.8,clock);
      const loft=clock<0?0:ease(0,.65,clock)*(1-ease(1.0,3.4,clock));const f=c.moon?mix(0,.95,v):v;
      tmp.copy(c.p).lerp(pos,f);tmp.y+=loft*(1.0+1.2*c.seed);
      tmpQ.copy(c.q).slerp(goalQ,v);sc.copy(c.s).lerp(c.moon?A.set(7,9,.2):A.set(mix(5.7,8.2,wide),mix(3.45,5.4,wide),.2),v);
      c.now.copy(tmp);c.turn.copy(tmpQ);put(card,c.n,tmp,tmpQ,sc);}
    card.mesh.instanceMatrix.needsUpdate=true;updatePeople(wide);return k;};
  const resize=(w,h)=>{height=h;width=w;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();};
  return {scene,eye,place:site,resize,step({dt,music:m,her:h}){
      dt=Math.max(0,Math.min(.05,dt||0));m??={};T+=dt;beat+=(sat(m.hitKick)-beat)*Math.min(1,dt*6);
      if(clock<0&&((m.release??0)>.15||(m.after??0)>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;
      show=updateCards();u.uT.value=T;u.uReveal.value=show;u.uBeat.value=beat;u.uCandle.value=ease(.3,3,T);
      const k=clock<0?0:soft(.05,5.6,clock),drift=clock<0?0:.65*Math.sin(clock*.14)*k;
      eye.position.set(mix(.22*Math.sin(T*.16),drift,k),mix(4.1,25,k),mix(11.5,96,k));pLook.set(0,mix(4.7,27,k),mix(-4,0,k));eye.lookAt(pLook);eye.updateMatrixWorld();
      by.set(0,mix(4,17,k),mix(6,61,k));her.step(h,eye,dt);configure(eye,1,null,1);
      if(gone<0)setBox(clock<0?SHUT:OPEN);
    },dispose(){for(const o of things)o.dispose?.();}};
}
