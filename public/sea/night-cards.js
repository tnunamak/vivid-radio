// A seven-storey house of cards: the house lifts, and each card becomes a stair under the moon.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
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
float rad=length(r), angle=atan(r.y,r.x); float petal=ink(abs(rad-.42-.17*cos(angle*10.))-.018);
float innerRose=ink(abs(rad-.21-.075*cos(angle*6.))-.014), ring=ink(abs(rad-.65)-.022);
vec2 tile=fract(r*3.4+.5)-.5;float diamonds=ink(abs(abs(tile.x)+abs(tile.y)-.19)-.022);
base=mix(base,ivory,inner*max(max(petal,innerRose),max(ring,diamonds*.32*step(.68,rad))));base=mix(base,gilt,inner*ink(rad-.075));}
else{
float corner=ink(suit((vec2(a.x,a.y)-vec2(.72,.76))*vec2(6.2,5.5),vCard.x));base=mix(base,dye,corner);
float mid=ink(suit(q*vec2(1.5,1.3),vCard.x));float pair=ink(suit(vec2(q.x,(a.y-.44)*2.8)*vec2(2.2,1.3),vCard.x));
if(court<.5){base=mix(base,dye,max(mid*.92,pair*.72));}
else if(court>1.5){float r=length(q*vec2(1.,1.17)),moon=ink(r-.53);base=mix(base,indigo,(1.-smoothstep(.70,.75,edge))*.92);base=mix(base,vec3(1.0,.79,.36),moon*(.66+.34*uReveal));base=mix(base,gilt,ink(abs(r-.65)-.014));}
else{
vec2 b=q; if(b.y<0.)b=-b; b.y-=.27; b*=1.42;
float tilt=.073*sin(uT*.38+seed*6.3)+.045*uReveal;vec2 h=b-vec2(tilt,.35);
float head=ink(oval(h,vec2(.22,.24)));float hair=ink(oval(h-vec2(0.,.045),vec2(.26,.27)));
float neck=ink(max(abs(b.x-tilt)-.095,max(.06-b.y,b.y-.23)));
float coat=ink(max(abs(b.x)-(.15+.40*clamp(.20-b.y,0.,.6)),max(b.y-.20,-b.y-.32)));
float shoulders=ink(oval(b-vec2(0.,.11),vec2(.38,.14)));float collar=ink(abs(b.x)*.68+abs(b.y-.14)-.16);
float crown=ink(max(abs(h.x)-.24,max(.22-h.y,h.y-.33-.05*cos(h.x*40.))));
float eyes=ink(oval(vec2(abs(h.x-.02*sin(uT*.45))-.077,h.y-.025),vec2(.037,.026)));
float nose=ink(max(abs(h.x-.026)-.013,max(-h.y-.08,h.y-.035)));
float robe=ink(abs(abs(fract(b.x*3.5+.5)-.5)+abs(fract(b.y*3.5)-.5)-.33)-.045);
base=mix(base,dye,max(coat,shoulders));base=mix(base,gilt,coat*robe*.42);base=mix(base,ivory,collar);
base=mix(base,gilt,hair);base=mix(base,vec3(.72,.43,.24),neck);base=mix(base,vec3(.94,.65,.42),head);base=mix(base,indigo,max(eyes,nose)*head);base=mix(base,gilt,crown);
float flame=ink(oval(b-vec2(.45,.17+.013*sin(uT*2.)),vec2(.063,.115)));float stick=ink(max(abs(b.x-.45)-.024,max(-.20-b.y,b.y-.075)));
base=mix(base,gilt,stick);base=mix(base,vec3(1.6,.98,.18),flame*uCandle*step(.45,seed));
}}
}
float warm=1./(1.+.035*dot(vec3(p.x,p.y-5.8,p.z-4.5),vec3(p.x,p.y-5.,p.z-2.7))); float room=exp(-.045*abs(p.x))*(.55+.45*cos(p.z*.66));
float side=.35+.65*max(dot(n,normalize(vec3(-.42,.76,.46))),0.);float thin=abs(vFace.z)<.5?1.:0.;
float grain=.98+.018*sin(vL.x*147.+sin(vL.y*281.))*sin(vL.y*161.);
float moon=.3+.7*max(n.y,0.);vec3 c=base*grain*(.28+.40*side+.48*warm+.20*room+uReveal*moon*.44)+vec3(.86,.39,.10)*(warm*.34+thin*.30+room*.10+uBeat*.025)+her(p,n)*.23;
gl_FragColor=vec4(c,1.);
}`
const SOLID_V = `
attribute vec4 aTint; varying vec3 vP,vN,vL; varying vec4 vTint;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);mat3 a=mat3(instanceMatrix);vec3 d=vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));vN=normalize(mat3(modelMatrix)*a*(normal/max(d,vec3(.00001))));vP=w.xyz;vL=position;vTint=aTint;gl_Position=projectionMatrix*viewMatrix*w;}
`
const SOLID_F = `
precision highp float; varying vec3 vP,vN,vL;varying vec4 vTint; uniform float uT; ${HER}
void main(){vec3 n=normalize(vN);float sun=.31+.69*max(dot(n,normalize(vec3(-.52,.79,.32))),0.);
float wood=.73+.15*sin(vL.z*128.+2.3*sin(vL.x*8.))+ .12*sin(vL.z*31.+sin(vL.x*12.)*2.);float rim=1.-smoothstep(.04,.24,abs(vL.y+.41));
float lamp=1./(1.+.025*dot(vP-vec3(-.45,5.8,4.5),vP-vec3(0.,4.,2.7))); float polish=pow(max(dot(n,normalize(normalize(cameraPosition-vP)+vec3(-.25,.95,.18))),0.),12.);vec3 c=vTint.rgb*(sun*wood+.10+vTint.a)+vec3(.25,.10,.027)*(rim*.35+lamp*.42+polish*lamp*.25)+her(vP,n)*.24;
gl_FragColor=vec4(c,1.);}
`
const SKY_V = `varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F = `precision highp float;varying vec3 vDir;uniform float uSky,uReveal;void main(){if(uSky<=.001)discard;vec3 d=normalize(vDir);float h=clamp(d.y*.8+.35,0.,1.);vec3 c=mix(vec3(.024,.028,.075),vec3(.012,.045,.15),h);c+=vec3(.055,.019,.018)*(1.-uReveal)*exp(-abs(d.y)*4.);gl_FragColor=vec4(c*uSky,uSky);}`
const STAR_V = `attribute vec4 aStar;varying vec2 vQ;varying vec2 vStar;uniform float uT;void main(){vec4 w=viewMatrix*vec4(aStar.xyz,1.);float s=.45+2.35*fract(aStar.w*2.31);w.xy+=position.xy*s*(1.+.1*sin(uT*.5+aStar.w));vQ=position.xy*2.;vStar=vec2(floor(aStar.w),fract(aStar.w));gl_Position=projectionMatrix*w;}`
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
  const stars=new Float32Array(72*4);for(let i=0;i<72;i++){const x=(i%8-3.5)*9+(random()-.5)*6,y=8+Math.floor(i/8)*10+random()*7,z=-70-random()*14;stars.set([x,y,z,(i%4)+random()],i*4);if(i%24===23)yield "gold suits";}
  const sg=keep(new THREE.InstancedBufferGeometry()),plane=keep(new THREE.PlaneGeometry(1,1));sg.index=plane.index;sg.setAttribute("position",plane.attributes.position);sg.setAttribute("aStar",new THREE.InstancedBufferAttribute(stars,4));sg.instanceCount=72;
  const star=new THREE.Mesh(sg,paint(STAR_V,STAR_F,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));star.frustumCulled=false;star.renderOrder=10;star.visible=false;scene.add(star);
  yield "night";
  // Quiet hall: a second, recessed run of pointed pairs, entirely behind the real gate.
  const hall=[],ha=[];for(let i=0;i<6;i++){const z=7.7-i*4.65,H=9.8-i*.56,feet=3.95-i*.17;
    for(const sign of [-1,1]){const x=sign*(feet+.18)*.5, y=V(-sign*(feet-.18),H,0).normalize(),axis=V(0,0,sign);
      const n=V().crossVectors(axis,y).normalize();mBasis.makeBasis(axis,y,n);const q=Q().setFromRotationMatrix(mBasis);
      q.premultiply(Q().setFromAxisAngle(yAxis,sign*.34));hall.push({p:V(x,H*.5,z),q,s:V(4.5,H/Math.max(.5,y.y),.2)});ha.push(sign===-1?0:1,1,.38+i*.078,0);
    }}
  hall.push({p:V(0,4.4,-18),q:Q(),s:V(7.8,8.8,.2)});ha.push(2,1,.6,0);
  hall.push({p:V(-.45,4.55,4.5),q:Q().setFromAxisAngle(V(1,0,0),-Math.PI/2),s:V(2.1,2.4,.2)});ha.push(0,0,.4,0);
  const inner=make(cardGeometry(THREE),cardsMat,hall.length,"aCard",ha);yield "inner hall";
  // Court figures are shared posed, skinned Folk, with their own lanterns.
  const people=[];for(let arm=0;arm<2;arm++){const court=list[arm].filter(c=>c.kind===1);for(let i=0;i<6;i++){const orig=court[i%court.length];people.push({arm,slot:i*(list[arm].length-2)/6,orig,queen:i%2===0});}}
  const N=people.length,folk=yield* createFolk(THREE,{count:N+1,seed:Math.floor(random()*1e8),kinds:[0,1]});scene.add(folk.group);keep(folk);
  folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;folk.uniforms.uSide.value.set(-.3,.85,.45);folk.uniforms.uColour.value.set(1.2,.86,.48);folk.uniforms.uSky.value.set(.25,.37,.65);
  let hallOpen=0;
  let T=0,clock=-1,gone=-1,seenOwn=0,beat=0,frameBox=WIDE.slice(),show=0;
  const positionAt=(arm,slot,wide,out)=>{const length=list[arm].length,angle=(slot/(length-1))*Math.PI*2+.20+arm*Math.PI,rad=mix(14.3,15.8,wide),rise=mix(41.9,44.0,wide);
    return out.set(rad*Math.sin(angle),.7+rise*slot/(length-1),rad*Math.cos(angle));};
  const wind=(c,wide,out,qu)=>{if(c.moon){out.set(0,mix(42.0,46.5,wide),-3);qu.identity();return;}positionAt(c.arm,c.slot,wide,out);const angle=c.slot/(list[c.arm].length-1)*Math.PI*2+.20+c.arm*Math.PI;
    A.set(Math.sin(angle),0,Math.cos(angle));B.set(Math.cos(angle),0,-Math.sin(angle));C.crossVectors(A,B).normalize();if(C.y<0){B.negate();C.negate()}mBasis.makeBasis(A,B,C);qu.setFromRotationMatrix(mBasis);};
  const setBox=b=>{for(let i=0;i<6;i++)site.box[i]=b[i];};
  const boxCorner=(b,i,out)=>out.set(b[i&1?3:0],b[i&2?4:1],b[i&4?5:2]);
  const oldP=V(),oldQ=Q(),newInv=Q(),offset=V(),bound=V(),extAim=V(0,23,0),frameQ=Q();
  const configure=(e,open,she,own)=>{u.uSky.value=sat(open)*(gone<0?1:1-ease(0,3.8,gone));sky.visible=u.uSky.value>.001;star.visible=sky.visible&&show>.08;sky.position.copy(e.position);inner.mesh.visible=own>.45&&clock<4.8;folk.group.visible=(own>.45&&clock<5)||clock>=1.2;
    if(she){const d=u.uHerAt.value;d.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.1,her.radius,own));u.uHerLight.value.w=1/Math.max(.01,d.w*her.reach)**2;}
    else {u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2;}
  };
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.19,
    see(e,own,open,she){
      if(own<1&&gone<0&&clock>=0&&seenOwn>.5&&own<seenOwn-1e-5){gone=0;}
      if(she||own<1)seenOwn=own;
      if(own<1&&gone>=0){
        oldP.copy(e.position);oldQ.copy(e.quaternion);const f=soft(0,5.6,gone),hold=ease(0,3.4,gone)*(1-ease(9.2,12.1,gone)),widthFit=23*e.projectionMatrix.elements[0]/.68+23;
        e.position.z+=80*f;e.position.y+=5*f;e.position.x*=1-hold;e.position.y=mix(e.position.y,23.0,hold);e.position.z=mix(e.position.z,Math.max(83,widthFit*.78),hold);
        e.lookAt(extAim);frameQ.copy(e.quaternion);e.quaternion.copy(oldQ).slerp(frameQ,hold);e.updateMatrixWorld();offset.copy(e.position).sub(oldP);newInv.copy(e.quaternion).invert();
        const b=gone<3.8?OPEN:WIDE;frameBox=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
        for(let i=0;i<8;i++){boxCorner(b,i,bound).sub(e.position).applyQuaternion(newInv).applyQuaternion(oldQ).add(oldP);
          for(let k=0;k<3;k++){frameBox[k]=Math.min(frameBox[k],bound.getComponent(k),b[k]-offset.getComponent(k));frameBox[k+3]=Math.max(frameBox[k+3],bound.getComponent(k),b[k+3]-offset.getComponent(k));}}
        setBox(frameBox);
      } else if(gone<0) setBox(clock<0?SHUT:OPEN);
      configure(e,open,she,own);
    }};
  const foot=V(),next=V(),origin=V();
  const updatePeople=wide=>{
    const emerge=ease(1.2,4.4,clock),climb=Math.max(0,clock-4)*.24;
    for(let i=0;i<N;i++){const d=people[i],slot=Math.min(list[d.arm].length-2,d.slot+climb),f=slot%1;
      positionAt(d.arm,Math.floor(slot),wide,foot);positionAt(d.arm,Math.floor(slot)+1,wide,next);const turn=Math.atan2(next.x-foot.x,next.z-foot.z);
      foot.lerp(next,f);foot.y+=.18;origin.set(0,-.6,.6).applyQuaternion(d.orig.turn).add(d.orig.now);foot.lerp(origin,1-emerge);
      const tall=3.8+2.2*(i===0||i===6),depth=Math.max(1,eye.position.distanceTo(foot)),pixels=tall*height*eye.projectionMatrix.elements[5]/(2*depth);
      folk.set(i,{at:foot.toArray(),kind:d.queen?1:0,turn,tall,act:"walk",pace:1.1,lamp:emerge,show:emerge,pixels,coat:d.queen?[.56,.10,.13]:[.08,.19,.40]});
    }
    folk.set(N,{at:[-.45,4.67,4.5],kind:1,turn:.15,tall:1.95,act:"lantern",lamp:ease(.3,3,T),show:1-ease(.4,2,clock),pixels:125,coat:[.55,.12,.15]});
    folk.high.value=height*.5;folk.step(T);
  };
  const updateHall=()=>{const k=ease(.1,4.8,clock);for(let i=0;i<hall.length;i++){const c=hall[i];tmp.copy(c.p);tmp.x+=Math.sign(c.p.x||1)*k*23;tmp.y+=k*6;sc.copy(c.s);put(inner,i,tmp,c.q,sc);}inner.mesh.instanceMatrix.needsUpdate=true;};
  const updateCards=()=>{const k=clock<0?0:soft(.15,5.2,clock),contract=gone<0?0:ease(.3,3.8,gone),wide=k*(1-contract);for(const c of cards){
      wind(c,wide,pos,goalQ);const start=c.moon?3.1:.5+2.5*c.slot/(list[c.arm].length-1),v=clock<0?0:soft(start,start+2.8,clock);
      const loft=clock<0?0:ease(0,.65,clock)*(1-ease(1.0,3.4,clock));const f=c.moon?mix(0,.95,v):v;
      tmp.copy(c.p).lerp(pos,f);tmp.y+=loft*(1.0+1.2*c.seed);
      tmpQ.copy(c.q).slerp(goalQ,v);sc.copy(c.s).lerp(c.moon?A.set(8.6,mix(9,10.2,wide),.2):A.set(mix(5.7,8.2,wide),mix(3.45,5.4,wide),.2),v);
      c.now.copy(tmp);c.turn.copy(tmpQ);put(card,c.n,tmp,tmpQ,sc);}
    card.mesh.instanceMatrix.needsUpdate=true;updateHall();return k;};
  const resize=(w,h)=>{height=h;width=w;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();};
  return {scene,eye,place:site,resize,step({dt,music:m,her:h}){
      dt=Math.max(0,Math.min(.05,dt||0));m??={};T+=dt;beat+=(sat(m.hitKick)-beat)*Math.min(1,dt*6);
      if(clock<0&&((m.release??0)>.15||(m.after??0)>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;
      show=updateCards();u.uT.value=T;u.uReveal.value=show;u.uBeat.value=beat;u.uCandle.value=ease(.3,3,T);
      const k=clock<0?0:soft(.05,5.6,clock),drift=clock<0?0:.65*Math.sin(clock*.14)*k;
      eye.position.set(mix(.22*Math.sin(T*.16),drift,k),mix(4.1,12,k),mix(11.5,82,k));pLook.set(0,mix(4.9,23,k),mix(-4,0,k));eye.lookAt(pLook);eye.updateMatrixWorld();
      by.set(0,mix(4,17,k),mix(6,61,k));her.step(h,eye,dt);updatePeople(show*(1-(gone<0?0:ease(.3,3.8,gone))));configure(eye,1,null,1);
      if(gone<0)setBox(clock<0?SHUT:OPEN);
    },dispose(){for(const o of things)o.dispose?.();}};
}
