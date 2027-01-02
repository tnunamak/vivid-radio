// A lantern in the sea, and the many lanterns in its light. One metre here is one metre there.
import {createHer, HER} from "./night-her.js"
export const about = {name:"lantern", says:"a lamplighter walks through silk; the light changes sides, and behind the gauze are hundreds of halls under a sky of lanterns"}
const PI = Math.PI, TAU = 2 * PI, sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*(3-2*k) }, soft = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*k*(k*(k*6-15)+10) }, mix = (a,b,k) => a+(b-a)*k
const FLOOR = -2, GATE = [0,3,17.9], OUTSIDE = [-19.2,-20,-19.2,19.2,27,19.2], WIDE = [-24,-24,-24,24,30,24], HALLS = 210
const rAt = y => 2.65 + 15.15 * Math.pow(Math.max(0, Math.sin(PI*sat((y+12)/34))), .76)
const mouth = y => .215 * ease(-4,-2,y) * (1-ease(8,10,y))
const rad = (y,a) => rAt(y) * (1+.018*Math.cos(a*24))
const along = (y,a) => [Math.sin(a)*rad(y,a),y,Math.cos(a)*rad(y,a)]
const VERT = `varying vec3 vP,vN; varying vec2 vUv;
void main(){vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
vP=(modelMatrix*p).xyz; vN=normalize(mat3(modelMatrix)*n); vUv=uv;
gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const CLOTH = HER+`
uniform float uT,uGauze,uReveal,uLayer,uPulse; uniform vec3 uLamp;
varying vec3 vP,vN; varying vec2 vUv;
void main(){
vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;
float stripe=.5+.5*sin(vUv.x*128.+sin(vUv.y*17.)*.9);
float thread=.5+.5*sin(vUv.y*360.+sin(vUv.x*73.)*.4);
float gauze=clamp(uGauze-uLayer*.12,0.,1.);
float pore=fract(vUv.x*128.)*.65+fract(vUv.y*180.)*.35;
if(gauze>.001 && pore<gauze*.79 && stripe<.86 && thread<.92)discard;
float seam=smoothstep(.85,1.,cos(vUv.x*150.8));
float a=(vUv.x-.5)*6.283+uT*.038;
float y=vUv.y;
float bird=(1.-smoothstep(.025,.10,abs(y-.58-.042*sin(a*4.0)-.020*cos(a*19.))))*(1.-smoothstep(.07,.36,abs(sin(a*2.0))));
float twig=(1.-smoothstep(.006,.034,abs(y-.42-.15*sin(a*1.13)-.048*cos(a*7.))))*(1.-smoothstep(.33,.91,abs(sin(a*1.4))));
float walkX=sin(uT*.17)*.22+.48; float figure=(1.-smoothstep(.038,.075,abs(vUv.x-walkX)))*(1.-smoothstep(.16,.23,abs(y-.49)));\nfloat head=(1.-smoothstep(.055,.090,length(vec2((vUv.x-walkX)*2.,y-.72))));\nfloat shadow=1.-(.22*bird+.17*twig+uLayer*.30*max(figure,head))*(1.-.65*gauze);
float lit=1./(1.+.027*dot(vP-uLamp,vP-uLamp));
float silk=.72+.13*stripe+.07*thread-.16*seam;
float side=.42+.58*abs(dot(n,normalize(vec3(-.7,.42,.65))));
vec3 rose=mix(vec3(.91,.49,.34),vec3(1.,.84,.61),smoothstep(.12,.84,y));
vec3 cream=mix(rose,vec3(1.,.87,.68),uLayer*.48);
vec3 c=cream*silk*shadow*(.25+.50*side+.64*lit*(1.-.64*uReveal)+uReveal*(.43+.32*side))+her(vP,n)*cream;
c+=vec3(1.,.46,.12)*lit*(.10+.15*uPulse);
gl_FragColor=vec4(c,1.);
}`
const WOOD = HER+`
uniform vec3 uTint,uLamp; uniform float uKind,uReveal,uPulse;
varying vec3 vP,vN; varying vec2 vUv;
void main(){
vec3 n=normalize(vN); float light=1./(1.+.06*dot(vP-uLamp,vP-uLamp));
float grain=.70+.26*sin(vP.y*12.+sin(vP.z*2.)*2.+vP.x*3.);
if(uKind>.5 && uKind<1.5){float slat=fract(vP.x*.55+.5);grain=(.73+.18*sin(vP.z*3.+vP.x*17.))*(.55+.45*smoothstep(0.,.035,min(slat,1.-slat)));}
float rim=.32+.68*max(0.,dot(n,normalize(vec3(-.6,.8,.3))));
vec3 c=uTint*grain*(.28+.6*rim+1.2*light+.42*uReveal)+uTint*her(vP,n);
gl_FragColor=vec4(c,1.);
}`
const SKY_V = `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F = `uniform float uSky; varying vec3 vP; void main(){float y=normalize(vP).y; vec3 c=mix(vec3(.014,.013,.030),vec3(.16,.072,.12),smoothstep(-.25,.65,y)); gl_FragColor=vec4(c*uSky,uSky);}`
export function* create({THREE, random, seed, width, height}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(54,width/Math.max(1,height),.15,3600), owned=new Set(), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), U=x=>({value:x})
  let qseed=(seed|0)||11; const rnd=typeof random==="function"?random:()=>{qseed=(Math.imul(qseed,1664525)+1013904223)|0;return (qseed>>>0)/4294967296}
  const by=V(), her=createHer(THREE,{by,reach:5.5}), lampAt=V(1.3,.5,-7), u={...her.u,uT:U(0),uReveal:U(0),uPulse:U(0),uLamp:U(lampAt)}, base={uniforms:u,vertexShader:VERT,toneMapped:false}
  const mat=(opts)=>{const m=new THREE.ShaderMaterial({...base,...opts});owned.add(m);return m}
  const wood=(color,kind=0)=>mat({fragmentShader:WOOD,uniforms:{...u,uTint:U(new THREE.Color(color)),uKind:U(kind)}})
  const dark=wood(0x59402d), carved=wood(0xa06a32,2), floorMat=wood(0x92694b,1), coatMat=wood(0x322331), faceMat=wood(0x9d745b)
  const emissive=new THREE.MeshBasicMaterial({color:new THREE.Color(2.8,1.25,.33),toneMapped:false});owned.add(emissive)
  const cloth=(layer)=>{const g=U(0);return mat({fragmentShader:CLOTH,side:THREE.DoubleSide,uniforms:{...u,uGauze:g,uLayer:U(layer)}})}
  const outerCloth=cloth(0), nearCloth=[cloth(.7),cloth(.85)]
  const outer=new THREE.Group(), inside=new THREE.Group(), far=new THREE.Group();scene.add(outer,inside,far)
  const mesh=(parent,g,m,order=0)=>{owned.add(g);const o=new THREE.Mesh(g,m);o.renderOrder=order;parent.add(o);return o}
  const inst=(parent,g,m,n)=>{owned.add(g);const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;parent.add(o);return o}
  const dummy=new THREE.Object3D(), up=V(0,1,0), a=V(), b=V(), d=V(), hands=V(), put=(o,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const rod=(o,i,p,q,r)=>{a.set(...p); b.set(...q); d.subVectors(b,a);dummy.position.copy(a).addScaledVector(d,.5);const len=d.length();dummy.quaternion.setFromUnitVectors(up,d.normalize());dummy.scale.set(r,len,r);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const tube=new THREE.CylinderGeometry(1,1,1,6,1,false);owned.add(tube);yield "wood"
  function* sheet(rows,n,point,parent,m) {const p=[],uv=[],ix=[],normal=[];for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){p.push(...point(j/rows,i/n));uv.push(i/n,j/rows)}yield "silk rows"}
    const A=V(),B=V(),N=V(),sample=(j,i,k)=>p[3*(j*(n+1)+i)+k]
    for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){const l=Math.max(0,i-1),r=Math.min(n,i+1),b=Math.max(0,j-1),t=Math.min(rows,j+1);A.set(sample(j,r,0)-sample(j,l,0),sample(j,r,1)-sample(j,l,1),sample(j,r,2)-sample(j,l,2));B.set(sample(t,i,0)-sample(b,i,0),sample(t,i,1)-sample(b,i,1),sample(t,i,2)-sample(b,i,2));N.crossVectors(A,B).normalize();normal.push(N.x,N.y,N.z);if(j<rows&&i<n){const k=j*(n+1)+i;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}}if(j%2===1)yield "silk normals"}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);yield "silk mesh";return mesh(parent,g,m)}
  const hull=yield* sheet(34,72,(t,s)=>{const y=mix(-12,22,t),g=mouth(y);return along(y,mix(g,TAU-g,s))},outer,outerCloth)
  // The door is a seam in the onion itself. Both sides have a doubled, turned-back silk edge, anchored above and below.
  const folds=[];for(const side of [-1,1]){const p=new THREE.Group();outer.add(p);p.position.set(side*3.55,3,16.8)
    const fold=yield* sheet(20,10,(t,s)=>{const y=mix(-3,9,t),w=Math.sin(PI*t),edge=side*(.25+2.5*s*w);return [edge,y-3,-.25-1.55*Math.sin(PI*s)*w-.8*s]},p,outerCloth);folds.push(p);yield "fold"}
  const beams=[];for(let i=0;i<24;i++){const a=i*TAU/24;for(let j=0;j<24;j++){const y=mix(-12,22,j/24),ny=mix(-12,22,(j+1)/24);if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<mouth((y+ny)/2)+.017)continue;beams.push([along(y,a),along(ny,a),.085])}yield "ribs"}
  for(const s of [-1,1])for(let j=0;j<16;j++){const y=mix(-4,10,j/16),ny=mix(-4,10,(j+1)/16);beams.push([along(y,s*mouth(y)),along(ny,s*mouth(ny)),.15])}
  const ribs=inst(outer,tube,dark,beams.length);for(let i=0;i<beams.length;i++){rod(ribs,i,...beams[i]);if(i%6===5)yield "bent ribs"}ribs.instanceMatrix.needsUpdate=true
  const lathe=(rows,n=32)=>new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),n)
  mesh(outer,lathe([[.05,22],[2.8,22],[3.0,22.3],[3.8,22.7],[3.45,23.2],[2.6,23.7],[1.6,24.4],[.42,24.7],[.05,24.7]]),carved);yield "carved cap"
  mesh(outer,lathe([[.04,-14],[1.3,-14],[2.6,-13.3],[3.2,-12.6],[3.1,-12],[.04,-12]]),carved);yield "foot"
  const threads=inst(outer,tube,carved,45);rod(threads,0,[0,24.5,0],[0,26.8,0],.13);rod(threads,1,[0,-13.9,0],[0,-15.8,0],.17)
  for(let i=2;i<45;i++){const w=i*2.39996,R=.22+.50*rnd(),x=R*Math.sin(w),z=R*Math.cos(w);rod(threads,i,[x*.28,-15.7,z*.28],[x,-18.5-1.1*rnd(),z],.027)}threads.instanceMatrix.needsUpdate=true;yield "tassel"
  const floor=mesh(outer,new THREE.CylinderGeometry(15.4,15.4,.22,56),floorMat);floor.position.y=FLOOR-.11
  // The lintel is the continuous fold, not an arch in front. Two lit bands retreat inside it and a small floor comes to the very seam.
  const threshold=mesh(outer,new THREE.BoxGeometry(6.7,.18,3.3),floorMat);threshold.position.set(0,FLOOR-.09,16)
  const rim=inst(outer,tube,carved,6);let ri=0;for(const s of [-1,1]){rod(rim,ri++,[s*3.6,FLOOR,17.5],[s*3.15,7.8,17.1],.12);rod(rim,ri++,[s*3.15,FLOOR,15.9],[s*2.7,7.5,15.2],.08);rod(rim,ri++,[s*3.6,2.1,17.5],[s*4.5,2.8,15.8],.09)}yield "threshold"
  // Two inner cloth walls, then the hull and drawn timbers. Their openings coincide down the aisle.
  const curtains=[];for(let i=0;i<2;i++){const R=[6.6,10.1][i],h=[9,12][i],gap=[.57,.39][i]
    curtains.push(yield* sheet(22,60,(t,s)=>{const y=FLOOR+h*t,a=mix(gap,TAU-gap,s),r=R+.16*Math.sin(a*20+t*5)+.4*Math.sin(PI*t);return [r*Math.sin(a),y,r*Math.cos(a)]},inside,nearCloth[i]));yield "inner wall"}
  // Light from the first chamber and its keeper; coat is a curved shoulder and hem, not a cone.
  const walker=new THREE.Group();outer.add(walker)
  const person=(g,m,x,y,z,sx,sy,sz)=>{const p=mesh(walker,g,m);p.position.set(x,y,z);p.scale.set(sx,sy,sz);return p}
  const torso=person(lathe([[.04,.43],[.22,.48],[.26,.75],[.22,1.12],[.32,1.31],[.27,1.46],[.12,1.51],[.07,1.51]],14),coatMat,0,0,0,1,1,1)
  person(new THREE.SphereGeometry(1,10,7),faceMat,0,1.68,0,.14,.19,.14);person(tube,faceMat,0,1.51,0,.085,.14,.085)
  const feet=[person(tube,coatMat,-.12,.25,0,.085,.55,.085),person(tube,coatMat,.12,.25,0,.085,.55,.085)]
  const arms=[person(tube,coatMat,-.28,1.08,0,.065,.55,.065),person(tube,coatMat,.33,1.08,.10,.065,.55,.065)];arms[1].rotation.z=.65
  const flame=person(new THREE.SphereGeometry(1,8,6),emissive,.52,1.15,.12,.11,.16,.11);yield "keeper"
  // Hundreds of solid rings, not stacked gauze. A hall is two slender circles with four actual posts.
  const farMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}), farLamp=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});owned.add(farMat);owned.add(farLamp)
  const ringGeo=new THREE.TorusGeometry(1,.006,3,18);ringGeo.rotateX(PI/2)
  const farRod=new THREE.CylinderGeometry(1,1,1,4,1,true), rings=inst(far,ringGeo,farMat,HALLS*2), posts=inst(far,farRod,farMat,HALLS*4)
  const keepers=new THREE.Group();far.add(keepers);const head=inst(keepers,new THREE.SphereGeometry(1,6,4),farMat,HALLS), bodies=inst(keepers,new THREE.BoxGeometry(1,1,1),farMat,HALLS), legs=inst(keepers,farRod,farMat,HALLS*2), lamps=inst(keepers,new THREE.SphereGeometry(1,6,4),farLamp,HALLS)
  const gold=new THREE.Color(), rose=new THREE.Color(), shadow=new THREE.Color(.14,.063,.068), angle=2.39996323
  for(let i=0;i<HALLS;i++){const k=i/(HALLS-1),R=20+1680*k**1.8,Y=-2+R*.078+4*Math.sin(k*5),H=9+R*.105, c=.19+.42*(1-k)
    gold.setRGB(c,.58*c,.25*c);rose.setRGB(c*.7,.26*c,.35*c)
    put(rings,2*i,0,Y,0,R,Math.max(1,R*.08),R);put(rings,2*i+1,0,Y+H,0,R,Math.max(1,R*.08),R);rings.setColorAt(2*i,rose);rings.setColorAt(2*i+1,gold)
    for(let j=0;j<4;j++){const a=angle*i+j*PI/2,x=Math.sin(a)*R,z=Math.cos(a)*R;rod(posts,4*i+j,[x,Y,z],[x*.985,Y+H,z*.985],Math.max(.13,R*.002));posts.setColorAt(4*i+j,gold)}
    const a=PI+(i%2?-1:1)*(.11+.31*rnd()),x=Math.sin(a)*R,z=Math.cos(a)*R,scale=1+1.9*k, y=Y+scale*.76
    put(bodies,i,x,y,z,.39*scale,.78*scale,.28*scale,0,a,0);put(head,i,x,y+.58*scale,z,.13*scale,.16*scale,.13*scale)
    put(legs,i*2,x-.12*scale,Y+.24*scale,z,.07*scale,.48*scale,.07*scale,0,0,-.18);put(legs,i*2+1,x+.12*scale,Y+.24*scale,z,.07*scale,.48*scale,.07*scale,0,0,.18)
    put(lamps,i,x+.55*scale,y+.04*scale,z,.20*scale,.26*scale,.20*scale)
    bodies.setColorAt(i,shadow);head.setColorAt(i,rose);legs.setColorAt(2*i,shadow);legs.setColorAt(2*i+1,shadow);lamps.setColorAt(i,new THREE.Color(2.3,1.05,.27))
    if(i%10===9)yield "rings and distant keepers"}
  const skyLanterns=inst(far,lathe([[.07,-.8],[.5,-.55],[.75,0],[.5,.55],[.08,.8]],10),farLamp,120)
  for(let i=0;i<120;i++){const a=rnd()*TAU,R=45+1550*rnd(),y=45+R*.22+140*rnd(),sc=1.25+R*.009;put(skyLanterns,i,Math.sin(a)*R,y,Math.cos(a)*R,sc,sc,sc);skyLanterns.setColorAt(i,new THREE.Color(1.2+.4*rnd(),.38+.38*rnd(),.19+.24*rnd()));if(i%20===19)yield "sky of lanterns"}
  const skyU=U(0), skyMat=mat({vertexShader:SKY_V,fragmentShader:SKY_F,uniforms:{uSky:skyU},side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
  const sky=mesh(scene,new THREE.SphereGeometry(3200,18,10),skyMat,30);yield "night"
  let T=0, released=-1, gone=-1, seenOwn=0, pulse=0, shown=0, looked=false
  const target=V(0,2.8,-9), centre=V(0,3.5,0), original=V(), q=new THREE.Quaternion(), inverse=new THREE.Quaternion(), corner=V(), lo=V(), hi=V(), farEye=new THREE.PerspectiveCamera(), rawQ=new THREE.Quaternion()
  const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()};resize(width,height)
  const appearance=(own,open)=>{const k=gone<0?0:ease(.3,3.8,gone), room=open*(1-k)
    // Only two inner gauze walls plus the hull, solid on the way out; cutouts, not blended sheet layers.
    outerCloth.uniforms.uGauze.value=shown*own*(1-k);for(const m of nearCloth)m.uniforms.uGauze.value=shown*(1-k)
    inside.visible=room>.002||gone<0&&own<1;far.visible=room>.002&&shown>.002;far.scale.setScalar(Math.max(.001,mix(1,.006,k)));farMat.color.setScalar(1-k);farLamp.color.setScalar(1-k)
    skyU.value=room;sky.visible=room>.002;sky.position.copy(eye.position);u.uReveal.value=shown;for(let i=0;i<folds.length;i++)folds[i].rotation.y=(i?1:-1)*.30*shown
    // The hull and its opening are always drawn. Once outside, the little keeper belongs to it again.
    walker.visible=true
  }
  const site={gate:GATE.slice(),box:OUTSIDE.slice(),stay:false,glow:.2,
    see(e,own,open,she){if(she||e!==eye||own<1){if(released>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
      if(gone>=0&&own<1){const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(9,10.4,gone)),frame=ease(.5,3.8,gone)
        original.copy(e.position);rawQ.copy(e.quaternion);e.position.z+=100*fly;e.position.y+=3*fly;e.position.x*=1-hold
        // Keep a minimum portrait distance through the first look back, including its front depth.
        const tan=1/Math.max(.01,e.projectionMatrix.elements[5]),wide=tan*e.aspect,dist=19.2+19.2/Math.max(.08,wide*.91)
        e.position.z=mix(e.position.z,Math.max(dist,e.position.z),frame*hold);e.position.y=mix(e.position.y,centre.y+3,hold)
        farEye.position.copy(e.position);farEye.lookAt(centre);q.copy(farEye.quaternion);e.quaternion.copy(rawQ).slerp(q,hold);e.updateMatrixWorld(true)
        // For the translation alone this is WIDE minus delta; turning the lens needs the equivalent rotated bounds too.
        inverse.copy(e.quaternion).invert();lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity)
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inverse).applyQuaternion(rawQ).add(original);lo.min(corner);hi.max(corner)}
        site.box.splice(0,6,lo.x,lo.y,lo.z,hi.x,hi.y,hi.z);looked=true
      }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i];looked=false}
      // The post-draw own=1 call must not undo the compensation before the next bounds() call.
      appearance(own,open);if(she&&own<1){u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.03,mix(1.1,her.radius,own)));u.uHerLight.value.w=1/(u.uHerAt.value.w*her.reach)**2}
      else u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,Math.max(.03,her.radius*her.here))}}
  return {scene,eye,place:site,resize,
    step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*4);if(released<0&&(sat(m.release)>.05||sat(m.after)>.5))released=0;if(released>=0)released+=dt;if(gone>=0)gone+=dt
      shown=released<0?0:soft(.25,3.6,released);const rise=released<0?0:soft(1.2,11,released), out=gone<0?0:ease(.3,3.8,gone)
      eye.position.set(.25*Math.sin(T*.09),mix(3.35,17.5,rise),mix(13.2,8,rise));target.set(0,mix(2.8,23,rise),mix(-9,-34,rise));eye.lookAt(target);eye.updateMatrixWorld()
      // The first keeper crosses the aisle, the light turns away from us, and the released hall never resets on a clock.
      const walk=T*.32, x=1.5*Math.sin(walk*.23);walker.position.set(x,FLOOR,-7-.9*Math.sin(walk*.13));walker.rotation.y=.25*Math.sin(walk*.23)
      for(let i=0;i<2;i++){feet[i].rotation.x=.46*Math.sin(walk*4+i*PI);arms[i].rotation.x=.16*Math.sin(walk*4+i*PI)}
      keepers.rotation.y=.0025*T;torso.rotation.z=.035*Math.sin(walk*4);hands.set(.52,1.15,.12).applyAxisAngle(up,walker.rotation.y).add(walker.position);lampAt.copy(hands);flame.scale.set(.11*(1+.08*pulse),.16*(1+.08*pulse),.11*(1+.08*pulse));u.uT.value=T;u.uPulse.value=pulse
      by.set(0,mix(1.4,10,rise),mix(6,-5,rise));her.step(h,eye,dt)
      if(!looked&&gone<0)for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i]
      // The stage stops calling see() while resident. Restore our own view explicitly every frame, even after the post-draw callback last frame.
      appearance(1,1);if(gone>=0&&out>.999){far.visible=sky.visible=inside.visible=false}
    },dispose(){for(const o of owned)o.dispose()}}
}
