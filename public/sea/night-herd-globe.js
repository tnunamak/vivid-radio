// Celestial globe: cut-through arch, brass engravings, a real ladder and a star-filled throat.
import {WORLD_VERT,WORLD_FRAG,seaFragment} from "./night-herd-shaders.js"
export const GATE=[0,.65,8.8], SHUT=[-23,-15,-31,23,33,18], WIDE=[-22,-15.5,-28,22,33,16]
const R=18,Y=8,Z=-8,TAU=Math.PI*2,mix=(a,b,k)=>a+(b-a)*k
// where the animals lie on the ball: degrees to the right of the door and up, how wide, and which way they look
const SIGNS=[["bear",26,24,36,-1],["stag",77,-4,31,-1],["bull",-36,-6,27,1],["swan",-88,26,40,-1],["horse",128,14,31,-1],["bear",-142,-2,30,1]]
/** atlas: the drawings (night-herd-atlas.js). asleep: where the stars of the sleeping herd are, and which belong together */
export function* globe(THREE,u,random,atlas,asleep){
  const root=new THREE.Group(), made=[], val=value=>({value}), a=new THREE.Vector3(),b=new THREE.Vector3(),z=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),mid=new THREE.Vector3()
  const brass=[.24,.13,.044],gold=[.60,.39,.115],dark=[.075,.046,.021],blue=[.023,.078,.18], glass=[.054,.22,.32]
  let p=[],n=[],c=[]
  const add=function* (g,col,at=null,scale=null,rot=null){
    if(scale)g.scale(...scale);if(rot)g.applyQuaternion(rot);if(at)g.translate(...at)
    const pos=g.getAttribute("position"),norm=g.getAttribute("normal"),ix=g.index,count=ix?ix.count:pos.count
    for(let i=0;i<count;i++){let j=ix?ix.getX(i):i;p.push(pos.getX(j),pos.getY(j),pos.getZ(j));n.push(norm.getX(j),norm.getY(j),norm.getZ(j));c.push(...col);if(i%512===511)yield "vertices"}g.dispose()
  }
  const array=function* (v){const out=new Float32Array(v.length);for(let i=0;i<v.length;i++){out[i]=v[i];if(i%8192===8191)yield "buffer"}return out}
  const mesh=function* (mode,parent=root,order=0){const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(yield* array(p),3));g.setAttribute("normal",new THREE.BufferAttribute(yield* array(n),3));g.setAttribute("color",new THREE.BufferAttribute(yield* array(c),3));p=[];n=[];c=[]
    g.computeBoundingBox()
    const mat=new THREE.ShaderMaterial({uniforms:{...u,uWorld:val(mode),uSeaFade:val(1),uLit:val(0),uFade:val(1),uTurn:val(0),uAtlas:val(atlas.texture)},vertexShader:WORLD_VERT,fragmentShader:seaFragment(WORLD_FRAG),toneMapped:false,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
    const m=new THREE.Mesh(g,mat);m.renderOrder=order;parent.add(m);made.push(m);return m}
  const rod=function* (A,B,r,col,segments=6,r2=r){ // threads of gold (negative red) have no caps: nobody sees them
    a.set(...A);b.set(...B);mid.copy(a).add(b).multiplyScalar(.5);b.sub(a);if(b.lengthSq()<1e-8)return;q.setFromUnitVectors(z,b.clone().normalize());yield* add(new THREE.CylinderGeometry(r2,r,b.length(),segments,1,col[0]<0),col,mid.toArray(),null,q)}
  const ball=function* (at,s,col){yield* add(new THREE.SphereGeometry(1,6,4),col,at,Array.isArray(s)?s:[s,s,s])}
  const chip=function* (at,r,col){yield* add(new THREE.OctahedronGeometry(1),col,at,[r,r*1.5,r*.6])}
  // The constellations: an animal drawn in gold on the enamel, and on its own joints the stars, with threads from one to the next.
  const signs=new THREE.Group();signs.position.set(0,Y,Z);root.add(signs)
  const spots=SIGNS.map(([kind,yaw,lat,half,way])=>{const s=Math.PI/180,cy=Math.cos(yaw*s),sy=Math.sin(yaw*s),cl=Math.cos(lat*s),sl=Math.sin(lat*s);return {...atlas.drawn[kind],on(a,b,r){a*=half*s*way;b*=half*s;const far=Math.hypot(a,b)||1e-6,k=Math.sin(far)/far,x=a*k,y0=b*k,z0=Math.cos(far),y=y0*cl+z0*sl,z=z0*cl-y0*sl;return [r*(x*cy+z*sy),r*y,r*(z*cy-x*sy)]}}})
  for(const s of spots){const N=16,net=[];for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const a=i/N*2-1,b=j/N*2-1;net.push([s.on(a,b,1),s.uv(a,b)])}yield "the drawings on the globe"
    for(let i=0;i<N;i++){for(let j=0;j<N;j++)for(const o of [0,N+1,N+2,0,N+2,1]){const [d,[a,b]]=net[i*(N+1)+j+o];p.push(d[0]*(R+.07),d[1]*(R+.07),d[2]*(R+.07));n.push(d[0],d[1],d[2]);c.push(a,b,0)}if(i%8===7)yield "the drawings on the globe"}}
  const drawings=yield* mesh(7,signs,.03);yield "the drawings on the globe"
  for(const s of spots){for(const [i,j] of s.links){const A=s.at[i],B=s.at[j];for(let k=0;k<3;k++)yield* rod(s.on(mix(A[0],B[0],k/3),mix(A[1],B[1],k/3),R+.11),s.on(mix(A[0],B[0],(k+1)/3),mix(A[1],B[1],(k+1)/3),R+.11),.023,[-.95,.60,.18],5)}
    for(let i=0;i<s.at.length;i++)yield* chip(s.on(...s.at[i],R+.14),[.20,.10,.135][i%3],[1.7,1.25,.66]);yield "gold threads"}
  yield* mesh(6,signs,.04);yield "constellations on the globe"
  yield* add(new THREE.SphereGeometry(R,48,30),blue,[0,Y,Z]);const shell=yield* mesh(1,root,-.6);yield "glass skin"
  // An elderly ring and little engraved graduations on its bronze face, the stand tapering into darkness.
  const ringQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(.34,.70,0,"YXZ")), ringPoint=(az,r,depth=0)=>new THREE.Vector3(r*Math.cos(az),r*Math.sin(az),depth).applyQuaternion(ringQ).add(new THREE.Vector3(0,Y,Z)).toArray()
  // a broad flat band of brass with a bead along both edges; every five degrees a mark is cut into it, every thirty a long one and a star
  {const N=96,I=18.72,O=19.86,D=.20;for(const [r0,d0,r1,d1,nr,nd] of [[I,D,O,D,0,1],[O,-D,I,-D,0,-1],[O,D,O,-D,1,0],[I,-D,I,D,-1,0]]){for(let i=0;i<N;i++){const A=i*TAU/N,B=(i+1)*TAU/N;for(const [az,far] of [[A,0],[A,1],[B,1],[A,0],[B,1],[B,0]]){p.push(...ringPoint(az,far?r1:r0,far?d1:d0));mid.set(nr*Math.cos(az),nr*Math.sin(az),nd).applyQuaternion(ringQ);n.push(mid.x,mid.y,mid.z);c.push(...brass)}}yield "ring"}}
  for(const r of [18.74,19.84]){yield* add(new THREE.TorusGeometry(r,.085,5,96),gold,[0,Y,Z],null,ringQ);yield "ring"}
  for(let i=0;i<72;i++){const az=i*TAU/72,long=i%6===0;yield* rod(ringPoint(az,18.93,.205),ringPoint(az,long?19.52:i%2?19.14:19.30,.205),long?.075:.045,[.020,.012,.006],4);if(long)yield* chip(ringPoint(az,19.66,.20),.11,[1.2,.85,.35]);if(i%12===11)yield "degrees"}
  for(const s of [-1,1]){const from=ringPoint(-Math.PI/2+s*.31,19.23);yield* rod(from,[s*6.6,-13.2,-9.5],.26,brass,8,.14);yield* rod([s*6.6,-13.2,-9.5],[s*8.8,-14.4,-9.5],.14,dark,6,.035)}
  // The cut edge is a sheet of thick vitreous material: only hinges and latch accent its softly lit glass.
  const rim=[[-3.65,-.65],[-3.65,2.55]];for(let i=1;i<=24;i++){let t=Math.PI-i*Math.PI/24;rim.push([3.65*Math.cos(t),2.55+3.65*Math.sin(t)])}for(let i=0;i<=12;i++){const t=i*Math.PI/24;rim.push([.6+3.05*Math.cos(t),-.65-3.05*Math.sin(t)])}for(let i=1;i<=4;i++)rim.push([.6-1.2*i/4,-3.7]);for(let i=1;i<=12;i++){const t=Math.PI/2+i*Math.PI/24;rim.push([-.6+3.05*Math.cos(t),-.65-3.05*Math.sin(t)])}
  const front=(x,y)=>Z+Math.sqrt(Math.max(0,R*R-x*x-(y-Y)*(y-Y))), edge=(xy,deep)=>[xy[0],xy[1],front(...xy)-deep]
  // Two small hinges and one latch, the rest is the softly luminous cut glass itself.
  for(const y of [-.1,2.1]){const A=edge([-3.69,y-.28],-.04),B=edge([-3.69,y+.28],-.04);yield* rod(A,B,.09,brass,6);yield* rod(edge([-3.86,y],-.04),edge([-3.48,y],-.04),.042,gold,6)}
  yield* rod(edge([3.48,.6],-.10),edge([3.76,.6],-.10),.065,gold,6)
  yield* rod([0,-10.5,-8],[0,-13.3,-8],.67,brass,12,.95)
  yield* add(new THREE.CylinderGeometry(1.30,.76,.40,16),brass,[0,-13.4,-8])
  yield* rod([0,-13.5,-8],[0,-14.2,-17.7],.17,dark,8,.035)
  yield* mesh(2,root,0);yield "old brass"
  {const pos=[];for(let i=1;i<rim.length;i++){const A=edge(rim[i-1],0),B=edge(rim[i],0),C=edge(rim[i],.54),D=edge(rim[i-1],.54);pos.push(...A,...B,...C,...A,...C,...D)}
   const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();yield* add(g,glass);yield* mesh(4,root,-.2)}yield "cut glass"
  // Physical stars fill the globe at distances of 2--26m behind this opening, not in a blue picture pasted across it.
  for(let layer=0;layer<5;layer++){const depth=5.7-layer*5.6,spread=1.9+layer*1.55
    for(let j=0;j<12;j++){const x=(random()-.5)*2*spread,y=(random()-.28)*(4.2+layer*2.1),pt=[x,y,depth+(random()-.5)*2],r=(.027+random()*.049)*.7;yield* chip(pt,r,[.24+random()*.18,.34+random()*.20,.56+random()*.25]);if(j%6===5)yield "stars within"}}
  // the threads of the herd that sleeps in there
  for(const b of asleep){for(const pt of b.at)yield* chip(pt,.030*Math.sqrt(b.big),[.85,.72,.46]);for(const [i,j] of b.links)yield* rod(b.at[i],b.at[j],.023,[-.20,.135,.055],5);yield "threads of the sleepers"}
  yield* mesh(5,root,.05);yield "constellations at depth"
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
  // Inside stands the ladder of the lamplighter, where his own will be: on the way in the one goes over into the other, and there is only one of him.
  const stair=(x,t)=>[x-.10+2.1*t,-9.5+21.5*t,-8]
  for(let x of [-.36,.36])yield* rod(stair(x,0),stair(x,1),.05,brass,6)
  for(let i=0;i<34;i++){let f=i/33;yield* rod(stair(-.36,f),stair(.36,f),.036,brass,5);if(i%7===6)yield "ladder depth"}
  // A drift of small stars low in the globe, under the sill of the door
  for(let i=0;i<70;i++){const k=random(),x=(k-.5)*22,y=-4.2-3.2*random()+1.5*Math.sin(k*7),zz=-2-11*random();yield* chip([x,y,zz],.035+.055*random()**2,[.30+random()*.3,.42+random()*.25,.70+random()*.3]);if(i%8===7)yield "low stars"}
  // And some have drifted out and hang under the glass, blue ones and here and there a lit one.
  for(let i=0;i<120;i++){const k=random(),q=-1.25+2.5*k,l=.55+.75*random(),far=R+.9+5.5*random()**1.6,lit=i%7===0,r=(lit?.075:.035+.06*random()**2);yield* chip([far*Math.sin(q)*Math.cos(l)*1.05,Y-far*Math.sin(l),Z+far*Math.cos(q)*Math.cos(l)],r,lit?[1.9,1.15,.45]:[.34+random()*.3,.48+random()*.25,.80+random()*.3]);if(i%8===7)yield "stars under the glass"}
  yield* mesh(2,root,.08);yield "depth and ladders"
  return {root,made,show(k,lit,t,orn=k,coming=false){root.visible=k>.001||orn>.001;for(const m of made){const f=m===shell?k:orn;m.visible=f>.001;m.material.uniforms.uFade.value=f;m.material.uniforms.uLit.value=lit;m.material.uniforms.uTurn.value=t*.007;signs.rotation.y=-t*.007;m.material.depthWrite=(f>.98||coming&&m===shell/* as it melts away round her, what stands behind the ball must not show through it at once */)&&m!==drawings}},dispose(){for(const m of made){m.geometry.dispose();m.material.dispose()}}}
}
