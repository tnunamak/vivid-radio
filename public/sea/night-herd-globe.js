// Celestial globe: cut-through arch, brass engravings, a real ladder and a star-filled throat.
import {WORLD_VERT,WORLD_FRAG,seaFragment} from "./night-herd-shaders.js"
export const GATE=[0,.65,8.8], SHUT=[-23,-15,-31,23,33,18], WIDE=[-27,-16,-35,27,34,20]
const R=18,Y=8,Z=-8,TAU=Math.PI*2
export function* globe(THREE,u,random){
  const root=new THREE.Group(), turn=new THREE.Group(), made=[], val=value=>({value}), a=new THREE.Vector3(),b=new THREE.Vector3(),z=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),mid=new THREE.Vector3()
  const brass=[.24,.13,.044],gold=[.60,.39,.115],dark=[.075,.046,.021],blue=[.023,.078,.18], glass=[.054,.22,.32]
  let p=[],n=[],c=[];turn.position.set(0,Y,Z);root.add(turn)
  const add=function* (g,col,at=null,scale=null,rot=null){
    if(scale)g.scale(...scale);if(rot)g.applyQuaternion(rot);if(at)g.translate(...at)
    const pos=g.getAttribute("position"),norm=g.getAttribute("normal"),ix=g.index,count=ix?ix.count:pos.count
    for(let i=0;i<count;i++){let j=ix?ix.getX(i):i;p.push(pos.getX(j),pos.getY(j),pos.getZ(j));n.push(norm.getX(j),norm.getY(j),norm.getZ(j));c.push(...col);if(i%512===511)yield "vertices"}g.dispose()
  }
  const array=function* (v){const out=new Float32Array(v.length);for(let i=0;i<v.length;i++){out[i]=v[i];if(i%8192===8191)yield "buffer"}return out}
  const mesh=function* (mode,parent=root,order=0){const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(yield* array(p),3));g.setAttribute("normal",new THREE.BufferAttribute(yield* array(n),3));g.setAttribute("color",new THREE.BufferAttribute(yield* array(c),3));p=[];n=[];c=[]
    if(parent===turn)g.translate(0,-Y,-Z);g.computeBoundingBox()
    const mat=new THREE.ShaderMaterial({uniforms:{...u,uWorld:val(mode),uSeaFade:val(1),uLit:val(0),uFade:val(1),uTurn:val(0)},vertexShader:WORLD_VERT,fragmentShader:seaFragment(WORLD_FRAG),toneMapped:false,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
    const m=new THREE.Mesh(g,mat);m.renderOrder=order;parent.add(m);made.push(m);return m}
  const rod=function* (A,B,r,col,segments=6,r2=r){a.set(...A);b.set(...B);mid.copy(a).add(b).multiplyScalar(.5);b.sub(a);if(b.lengthSq()<1e-8)return;q.setFromUnitVectors(z,b.clone().normalize());yield* add(new THREE.CylinderGeometry(r2,r,b.length(),segments,1),col,mid.toArray(),null,q)}
  const ball=function* (at,s,col){yield* add(new THREE.SphereGeometry(1,6,4),col,at,Array.isArray(s)?s:[s,s,s])}
  const chip=function* (at,r,col){yield* add(new THREE.OctahedronGeometry(1),col,at,[r,r*1.5,r*.6])}
  yield* add(new THREE.SphereGeometry(R,48,30),blue,[0,Y,Z]);const shell=yield* mesh(1,root,-.6);yield "glass skin"
  // An elderly ring and little engraved graduations on its bronze face, the stand tapering into darkness.
  const ringQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(.34,.70,0,"YXZ")), ringPoint=(az,r,depth=0)=>new THREE.Vector3(r*Math.cos(az),r*Math.sin(az),depth).applyQuaternion(ringQ).add(new THREE.Vector3(0,Y,Z)).toArray()
  for(const [r,t,col] of [[19.23,.28,brass],[19.65,.095,gold]]){yield* add(new THREE.TorusGeometry(r,t,6,80),col,[0,Y,Z],null,ringQ);yield "ring"}
  for(let i=0;i<72;i++){let az=i*TAU/72;yield* rod(ringPoint(az,19.15,.24),ringPoint(az,19.15+(i%6===0?.37:.18),.24),i%6===0?.035:.019,i%6===0?gold:dark,4);if(i%12===11)yield "degrees"}
  for(const s of [-1,1]){const from=ringPoint(-Math.PI/2+s*.31,19.23);yield* rod(from,[s*6.6,-13.2,-9.5],.26,brass,8,.14);yield* rod([s*6.6,-13.2,-9.5],[s*8.8,-14.4,-9.5],.14,dark,6,.035)}
  // The cut edge is a sheet of thick vitreous material: two fine brass lines, not an inflated frame.
  const rim=[[-3.65,-3.55],[-3.65,2.55]];for(let i=1;i<=24;i++){let t=Math.PI-i*Math.PI/24;rim.push([3.65*Math.cos(t),2.55+3.65*Math.sin(t)])}rim.push([3.65,-3.55],[-3.65,-3.55])
  const front=(x,y)=>Z+Math.sqrt(Math.max(0,R*R-x*x-(y-Y)*(y-Y))), edge=(xy,deep)=>[xy[0],xy[1],front(...xy)-deep]
  for(let i=1;i<rim.length;i++){const A=rim[i-1],B=rim[i];yield* rod(edge(A,-.045),edge(B,-.045),.075,brass,6);yield* rod(edge(A,.52),edge(B,.52),.055,gold,6)
    if(i%2===0){let [x,y]=B, D=edge(B,-.07),E=[x+(x<0?-.12:.12),y+.06,D[2]-.015];yield* rod(D,E,.019,gold,4)}if(i%6===0)yield "fine arch"}
  yield* mesh(2,root,0);yield "old brass"
  {const pos=[];for(let i=1;i<rim.length;i++){const A=edge(rim[i-1],0),B=edge(rim[i],0),C=edge(rim[i],.54),D=edge(rim[i-1],.54);pos.push(...A,...B,...C,...A,...C,...D)}
   const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();yield* add(g,glass);yield* mesh(4,root,-.2)}yield "cut glass"
  // Physical stars fill the globe at distances of 2--26m behind this opening, not in a blue picture pasted across it.
  for(let layer=0;layer<5;layer++){let last=null;const depth=5.7-layer*5.6,spread=1.9+layer*1.55
    for(let j=0;j<17;j++){const x=(random()-.5)*2*spread,y=(random()-.28)*(4.2+layer*2.1),pt=[x,y,depth+(random()-.5)*2],r=.042+random()*.075;yield* chip(pt,r,[.49+random()*.45,.60+random()*.27,.92+random()*.18]);if(last&&j%4!==0&&j%3===1)yield* rod(last,pt,.017,[.58,.36,.105],4);last=pt;if(j%6===5)yield "stars within"}}
  yield* mesh(5,root,.05);yield "stars at depth"
  const person=function* (P,s,col){const at=(x,y,z)=>[P[0]+x*s,P[1]+y*s,P[2]+z*s],coat=col,face=[.51,.29,.15]
    yield* ball(at(0,1.88,.15),[.25*s,.30*s,.23*s],face);yield* rod(at(0,1.56,.15),at(0,1.67,.15),.13*s,face);yield* ball(at(0,2.09,.14),[.30*s,.13*s,.26*s],coat)
    yield* add(new THREE.CylinderGeometry(.32*s,.44*s,1.03*s,8,1),coat,at(0,.99,.12),[1,1,.64]);yield* ball(at(0,1.44,.12),[.37*s,.16*s,.19*s],coat)
    for(let k of [-1,1]){yield* rod(at(k*.18,.51,.10),at(k*.24,.12,-.01),.11*s,coat);yield* rod(at(k*.24,.12,-.01),at(k*.31,0,.18),.093*s,coat);yield* rod(at(k*.32,1.38,.15),at(k*.49,1.02,.23),.094*s,coat);yield* rod(at(k*.49,1.02,.23),at(k*.61,1.43,.42),.073*s,face)}
    yield* chip(at(.65,1.54,.45),.15*s,[2.5,1.45,.56]);yield* rod(at(.65,1.30,.45),at(.65,1.45,.45),.033*s,gold,4)}
  // A long, real ladder outside runs from below the nadir to above the pole, tangent to the globe.
  const rail=(x,t)=>[x,-13.55+43.75*t,8.6-.25*(-13.55+43.75*t-8)]
  for(let x of [-10.25,-8.65])yield* rod(rail(x,0),rail(x,1),.082,brass,6)
  for(let i=0;i<43;i++){let f=i/42;yield* rod(rail(-10.25,f),rail(-8.65,f),.06,(i%6===0?gold:brass),6);if(i%8===7)yield "tall ladder"}
  yield* person(rail(-9.45,.665),1.15,[.105,.16,.23]);yield "lamplighter"
  // And the inner ladder's foot in the throat; another flight leads into the opening's star depth.
  const stair=(x,t)=>[x,-3.2+14.0*t,5.5-13*t]
  for(let x of [-2.35,-.95])yield* rod(stair(x,0),stair(x,1),.055,dark,6)
  for(let i=0;i<21;i++){let f=i/20;yield* rod(stair(-2.35,f),stair(-.95,f),.04,brass,5);if(i%7===6)yield "ladder depth"}
  yield* person(stair(-1.65,.57),.72,[.13,.17,.24]);yield* mesh(2,root,.08);yield "depth and ladders"
  // Etchings are carried by their own spherical turning, the arch remains cut clear at every angle.
  function point(t,lat,r=18.10){return [r*Math.cos(lat)*Math.sin(t),Y+r*Math.sin(lat),Z+r*Math.cos(lat)*Math.cos(t)]}
  for(let k=0;k<12;k++){let last=null;const t=TAU*k/12;for(let j=0;j<5;j++){const lat=.55*Math.sin(k*1.8+j*1.4)+.05*j,ang=t+.15*j,pt=point(ang,lat);yield* chip(pt,.085+random()*.08,[.75,.52,.18]);if(last)yield* rod(last,pt,.021,gold,4);last=pt}yield "engraving"}
  yield* mesh(3,turn,.1);yield "turning sky"
  return {root,made,show(k,lit,t,orn=k){root.visible=k>.001||orn>.001;turn.rotation.y=t*.025;for(const m of made){const f=m===shell?k:orn;m.visible=f>.001;m.material.uniforms.uFade.value=f;m.material.uniforms.uLit.value=lit;m.material.uniforms.uTurn.value=t*.025;m.material.depthWrite=f>.98}},dispose(){for(const m of made){m.geometry.dispose();m.material.dispose()}}}
}
