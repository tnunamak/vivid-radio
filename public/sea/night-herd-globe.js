// Celestial globe: cut-through arch, brass engravings, a real ladder and a star-filled throat.
import {WORLD_VERT,WORLD_FRAG,seaFragment} from "./night-herd-shaders.js"
export const GATE=[0,.65,8.8], SHUT=[-23,-15,-31,23,33,18], WIDE=[-22,-15.5,-28,22,33,16]
const R=18,Y=8,Z=-8,TAU=Math.PI*2,mix=(a,b,k)=>a+(b-a)*k
export function* globe(THREE,u,random){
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
    const mat=new THREE.ShaderMaterial({uniforms:{...u,uWorld:val(mode),uSeaFade:val(1),uLit:val(0),uFade:val(1),uTurn:val(0)},vertexShader:WORLD_VERT,fragmentShader:seaFragment(WORLD_FRAG),toneMapped:false,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
    const m=new THREE.Mesh(g,mat);m.renderOrder=order;parent.add(m);made.push(m);return m}
  const rod=function* (A,B,r,col,segments=6,r2=r){ // threads of gold (negative red) have no caps: nobody sees them
    a.set(...A);b.set(...B);mid.copy(a).add(b).multiplyScalar(.5);b.sub(a);if(b.lengthSq()<1e-8)return;q.setFromUnitVectors(z,b.clone().normalize());yield* add(new THREE.CylinderGeometry(r2,r,b.length(),segments,1,col[0]<0),col,mid.toArray(),null,q)}
  const ball=function* (at,s,col){yield* add(new THREE.SphereGeometry(1,6,4),col,at,Array.isArray(s)?s:[s,s,s])}
  const chip=function* (at,r,col){yield* add(new THREE.OctahedronGeometry(1),col,at,[r,r*1.5,r*.6])}
  // Ten original constellations, threads of gold on the glass, outside and in.
  const deer=[[-.85,-.75],[-.35,.02],[.3,.09],[.65,-.75],[.38,.64],[.68,.78],[.25,.97],[.03,.72]], deerLines=[[0,1],[1,2],[2,3],[2,4],[4,5],[4,6],[4,7]]
  const swan=[[-.94,.61],[-.35,.12],[.14,-.16],[.65,.06],[.82,.69],[.59,.92],[.12,.66],[.02,-.75]], swanLines=[[0,1],[1,2],[2,3],[3,4],[4,5],[2,6],[2,7]]
  const glyphs=[
    [deer,deerLines],[swan,swanLines],
    [[[-.87,-.3],[-.50,.12],[-.06,.36],[.52,.30],[.84,-.10],[.47,-.64],[-.22,-.57]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,0]]],
    [[[-.78,-.7],[-.64,.05],[-.15,.19],[.49,.27],[.67,.78],[.85,.51],[.42,-.66]],[[0,1],[1,2],[2,3],[3,4],[4,5],[3,6]]],
    [[[-.87,.53],[-.50,.32],[-.3,-.14],[.27,-.17],[.53,.35],[.88,.61],[.47,.80]],[[0,1],[1,2],[2,3],[3,4],[4,5],[4,6]]],
    [[[-.83,.52],[-.28,.05],[.36,.09],[.81,.50],[.65,-.22],[.08,-.68],[-.35,-.34]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,1]]],
    [[[-.9,-.15],[-.45,.37],[.06,.47],[.57,.31],[.90,-.05],[.53,-.6],[.03,-.4],[-.49,-.62]],[[0,1],[1,2],[2,3],[3,4],[3,5],[2,6],[1,7]]],
    [[[-.79,-.55],[-.31,-.10],[-.06,.36],[.40,.35],[.80,.71],[.62,-.19],[.78,-.65]],[[0,1],[1,2],[2,3],[3,4],[3,5],[5,6]]],
    [[[-.85,.05],[-.46,.35],[.05,.12],[.50,.28],[.9,.04],[.51,-.27],[.05,-.48],[-.44,-.25]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0]]],
    [[[-.85,-.47],[-.45,.12],[-.08,.48],[.40,.39],[.83,.67],[.58,-.23],[.16,-.65]],[[0,1],[1,2],[2,3],[3,4],[3,5],[5,6]]]
  ]
  for(const r of [R+.05,R-.16]){const on=(x,y)=>{const yaw=x*TAU,lat=y*Math.PI;return [r*Math.sin(yaw)*Math.cos(lat),r*Math.sin(lat),r*Math.cos(yaw)*Math.cos(lat)]}
    for(let i=0;i<glyphs.length;i++){const [pts,links]=glyphs[i],cx=(i%5+.5)/5+(i<5?.1:0)-.5,cy=i<5?-.07:.17 /* one over the door, one on either side of it */,at=pts.map(([a,b])=>[cx+a*.05,cy+b*.08])
      for(const [a,b] of links){yield "gold threads";for(let k=0;k<4;k++)yield* rod(on(mix(at[a][0],at[b][0],k/4),mix(at[a][1],at[b][1],k/4)),on(mix(at[a][0],at[b][0],(k+1)/4),mix(at[a][1],at[b][1],(k+1)/4)),.023,[-.95,.60,.18],5)}
      for(const q of at)yield* chip(on(...q),.125,[1.7,1.25,.66])
      yield "gold threads"}}
  const signs=yield* mesh(6,root,.04);signs.position.set(0,Y,Z);yield "constellations on the glass"
  yield* add(new THREE.SphereGeometry(R,48,30),blue,[0,Y,Z]);const shell=yield* mesh(1,root,-.6);yield "glass skin"
  // An elderly ring and little engraved graduations on its bronze face, the stand tapering into darkness.
  const ringQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(.34,.70,0,"YXZ")), ringPoint=(az,r,depth=0)=>new THREE.Vector3(r*Math.cos(az),r*Math.sin(az),depth).applyQuaternion(ringQ).add(new THREE.Vector3(0,Y,Z)).toArray()
  for(const [r,t,col] of [[19.23,.28,brass],[19.65,.095,gold]]){yield* add(new THREE.TorusGeometry(r,t,6,80),col,[0,Y,Z],null,ringQ);yield "ring"}
  for(let i=0;i<72;i++){let az=i*TAU/72;yield* rod(ringPoint(az,19.15,.24),ringPoint(az,19.15+(i%6===0?.37:.18),.24),i%6===0?.035:.019,i%6===0?gold:dark,4);if(i%12===11)yield "degrees"}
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
    for(let j=0;j<12;j++){const x=(random()-.5)*2*spread,y=(random()-.28)*(4.2+layer*2.1),pt=[x,y,depth+(random()-.5)*2],r=.027+random()*.049;yield* chip(pt,r,[.24+random()*.18,.34+random()*.20,.56+random()*.25]);if(j%6===5)yield "stars within"}}
  // The deer and swan each have eight joints on a quiet, slightly tilted plane of their own.
  for(const [glyph,edges,ox,oy,oz,sc] of [[deer,deerLines,2.8,1.4,-7,1.85],[swan,swanLines,-1.0,5.6,-17,2.9]]){const pts=glyph.map(([x,y])=>[ox+sc*x,oy+sc*y,oz+.24*x])
    for(const pt of pts)yield* chip(pt,.060,[1.5,1.12,.60])
    for(const [a,b] of edges)yield* rod(pts[a],pts[b],.023,[-.85,.51,.13],5)
  }
  yield* mesh(5,root,.05);yield "two constellations at depth"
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
  return {root,made,show(k,lit,t,orn=k){root.visible=k>.001||orn>.001;for(const m of made){const f=m===shell?k:orn;m.visible=f>.001;m.material.uniforms.uFade.value=f;m.material.uniforms.uLit.value=lit;m.material.uniforms.uTurn.value=t*.007;signs.rotation.y=-t*.007;m.material.depthWrite=f>.98}},dispose(){for(const m of made){m.geometry.dispose();m.material.dispose()}}}
}
