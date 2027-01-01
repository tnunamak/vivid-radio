// Inside an immense cello: rib walls, two f-holes of dusty daylight, a sound
// post, a tiny keeper with a lamp, and dust that stands up as sound.
import {WOOD_VS,WOOD_FS,BLADE_VS,BLADE_FS,FLOOR_DUST_VS,AIR_DUST_VS,
  DUST_FS,GLOW_VS,GLOW_FS} from "./night-cello-shaders.js"
export const about = {name:"cello",
  says:"inside a cello as large as a cathedral, the dust stands up as sound"}
const sat = x => Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const lerp = (a,b,t) => a+(b-a)*t
const gauss = (x,c,w) => Math.exp(-((x-c)/w)*((x-c)/w))
// The outline of the body along its length: upper bout, waist, lower bout.
function widthAt(z){
  const t=(z+88)/122
  return 9+5.5*gauss(t,.18,.16)+8*gauss(t,.82,.20)
}
function ceilEdgeAt(z){ return 24.5-1.5*Math.sin(Math.PI*(z+88)/122) }
function floorY(u,z){ return -1.5*(1-u*u)+.4*Math.sin(z*.05) }
function ceilY(u,z){ return ceilEdgeAt(z)+6*(1-u*u) }

export function create({THREE,quality,random,seed,width,height}){
  const scene=new THREE.Scene()
  scene.background=new THREE.Color(.004,.002,.001)
  const eye=new THREE.PerspectiveCamera(56,width/Math.max(1,height),.1,600)
  const detail=Math.max(.35,Math.min(1,quality?.detail??.7))
  let rng=typeof random==="function"?random:null
  if(!rng){ let s=(seed|0)||17
    rng=()=>{ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s)
      t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296 } }
  const resources=[]
  const u={uTime:{value:0},uLow:{value:0},uOpen:{value:0},uKick:{value:0},
    uSeed:{value:(seed%997)*.037},uBladeW:{value:.9},uBreathe:{value:0},
    uWave:{value:0},uWavePhase:{value:0},uRibOpen:{value:0},
    uDustAmp:{value:.4},uModeMix:{value:0},uLift:{value:0},uTurn:{value:0},
    uPixel:{value:Math.max(.6,height/700)},
    uCam:{value:new THREE.Vector3(0,8,42)},
    uLamp:{value:new THREE.Vector3(8.3,.7,-33.2)}}
  const woodMat=kind=>{ const m=new THREE.ShaderMaterial({
      uniforms:Object.assign({},u,{uKind:{value:kind}}),
      vertexShader:WOOD_VS,fragmentShader:WOOD_FS,
      side:THREE.DoubleSide,toneMapped:false})
    resources.push(m); return m }
  const plainMat=(vs,fs,opts)=>{ const m=new THREE.ShaderMaterial(
      Object.assign({uniforms:u,vertexShader:vs,fragmentShader:fs,
        toneMapped:false},opts||{}))
    resources.push(m); return m }
  const add=(geo,mat,order)=>{ const mesh=new THREE.Mesh(geo,mat)
    mesh.frustumCulled=false; if(order)mesh.renderOrder=order
    scene.add(mesh); resources.push(geo); return mesh }
  // Build one geometry from parametric patches. fn(u,v) returns
  // [x,y,z, uvx,uvy, panelSide,panelCentreZ,pivotX].
  function buildPatches(patches){
    const pos=[],uvs=[],panel=[],idx=[]; let base=0
    for(const patch of patches){
      for(let j=0;j<=patch.ny;j++)for(let i=0;i<=patch.nx;i++){
        const r=patch.fn(i/patch.nx,j/patch.ny)
        pos.push(r[0],r[1],r[2]); uvs.push(r[3]||0,r[4]||0)
        panel.push(r[5]||0,r[6]||0,r[7]||0)
      }
      for(let j=0;j<patch.ny;j++)for(let i=0;i<patch.nx;i++){
        const a=base+j*(patch.nx+1)+i,b=a+1,c=a+patch.nx+1,d=c+1
        idx.push(a,c,b,b,c,d)
      }
      base+=(patch.nx+1)*(patch.ny+1)
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2))
    geo.setAttribute("aPanel",new THREE.Float32BufferAttribute(panel,3))
    geo.setIndex(idx); geo.computeVertexNormals()
    return geo
  }
  const platePatch=(isCeil)=>({nx:48,ny:80,fn:(a,b)=>{
    const uu=a*2-1,z=lerp(34,-88,b),w=widthAt(z)
    return [uu*w,isCeil?ceilY(uu,z):floorY(uu,z),z,uu,b] }})
  add(buildPatches([platePatch(false)]),woodMat(0))       // back plate floor
  add(buildPatches([platePatch(true)]),woodMat(1))        // spruce ceiling
  // Rib walls in nine panels a side, hinged at the floor for the release.
  const ribPatches=[]
  for(const side of [-1,1])for(let k=0;k<9;k++){
    const z0=lerp(30,-88,k/9),z1=lerp(30,-88,(k+1)/9),zc=(z0+z1)/2
    ribPatches.push({nx:10,ny:12,fn:(a,b)=>{
      const z=lerp(z0,z1,a)
      return [side*widthAt(z),b*ceilEdgeAt(z),z,side,b,
        side,zc,side*widthAt(zc)] }})
  }
  add(buildPatches(ribPatches),woodMat(2))
  // Far wall with the two f-holes.
  add(buildPatches([{nx:24,ny:18,fn:(a,b)=>
    [lerp(-14,14,a),lerp(-1,31,b),-88,a*2-1,b]}]),woodMat(3))
  // Linings where ribs meet plates, floor and ceiling, both sides.
  const liningPatches=[]
  for(const side of [-1,1]){
    liningPatches.push({nx:64,ny:2,fn:(a,b)=>{
      const z=lerp(30,-88,a),w=widthAt(z)
      return [side*(w-1.7+b*1.55),.30+b*.85,z,side,b] }})
    liningPatches.push({nx:64,ny:2,fn:(a,b)=>{
      const z=lerp(30,-88,a),w=widthAt(z)
      return [side*(w-1.7+b*1.55),ceilEdgeAt(z)+.55-b*1.35,z,side,b] }})
  }
  add(buildPatches(liningPatches),woodMat(6))
  // The larger bodies behind the ribs, revealed as they open.
  const shell=(scale,high,zFar,zNear)=>({nx:56,ny:36,fn:(a,b)=>{
    const z=lerp(zNear,zFar,a),ang=Math.PI*b
    return [Math.cos(ang)*(widthAt(z)*scale+3),Math.sin(ang)*high-1,z,
      Math.cos(ang),Math.sin(ang)] }})
  add(buildPatches([shell(1.55,40,-112,44)]),woodMat(4))
  add(buildPatches([{nx:20,ny:14,fn:(a,b)=>
    [lerp(-27,27,a),lerp(-1,43,b),-112,a*2-1,b]}]),woodMat(3))
  add(buildPatches([shell(2.3,58,-130,52)]),woodMat(4))
  // Glued blocks along the rib joints, top and bottom.
  function merged(parts){
    const pos=[],nor=[],uvs=[],panel=[]
    for(const part of parts){
      const g=part.geo.toNonIndexed(); g.applyMatrix4(part.matrix)
      const p=g.attributes.position,n=g.attributes.normal,t=g.attributes.uv
      for(let i=0;i<p.count;i++){
        pos.push(p.getX(i),p.getY(i),p.getZ(i))
        nor.push(n.getX(i),n.getY(i),n.getZ(i))
        uvs.push(t?t.getX(i):0,t?t.getY(i):0); panel.push(0,0,0)
      }
      g.dispose(); part.geo.dispose()
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3))
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2))
    geo.setAttribute("aPanel",new THREE.Float32BufferAttribute(panel,3))
    return geo
  }
  const mat4=(x,y,z,ry,s)=>new THREE.Matrix4()
    .makeRotationY(ry||0).premultiply(new THREE.Matrix4()
    .makeScale(s||1,s||1,s||1)).setPosition(x,y,z)
  const blocks=[]
  for(const side of [-1,1])for(let z=-80;z<=24;z+=8){
    const w=widthAt(z),s=.85+rng()*.4
    blocks.push({geo:new THREE.BoxGeometry(1.5,2.3,2.7),
      matrix:mat4(side*(w-.75),1.15,z,side*.18,s)})
    blocks.push({geo:new THREE.BoxGeometry(1.3,1.9,2.3),
      matrix:mat4(side*(w-.65),ceilEdgeAt(z)-.95,z+4,side*.18,s)})
  }
  add(merged(blocks),woodMat(6))
  // The sound post, floor to ceiling, and the tiny keeper beside it.
  const postGeo=new THREE.CylinderGeometry(.42,.62,29,20,1)
  const post=add(postGeo,woodMat(5)); post.position.set(5.5,12.9,-38)
  postGeo.setAttribute("aPanel",new THREE.Float32BufferAttribute(
    new Float32Array(postGeo.attributes.position.count*3),3))
  const keeper=add(merged([
    {geo:new THREE.ConeGeometry(.58,1.3,14),matrix:mat4(7.2,-.45,-34,0,1)},
    {geo:new THREE.SphereGeometry(.21,12,10),matrix:mat4(7.2,.42,-34,0,1)},
    {geo:new THREE.ConeGeometry(.36,.3,12),matrix:mat4(7.2,.66,-34,0,1)},
    {geo:new THREE.CylinderGeometry(.07,.09,.85,8),
      matrix:new THREE.Matrix4().makeRotationZ(.9).setPosition(6.75,-.05,-33.7)},
  ]),woodMat(7))
  const lampPost=add(merged([
    {geo:new THREE.CylinderGeometry(.045,.06,1.55,8),
      matrix:mat4(8.3,-.32,-33.2,0,1)}]),woodMat(7))
  const lampBallMat=new THREE.MeshBasicMaterial({toneMapped:false})
  lampBallMat.color.setRGB(3.2,1.75,.68); resources.push(lampBallMat)
  const lampBall=new THREE.Mesh(new THREE.SphereGeometry(.21,14,10),lampBallMat)
  lampBall.position.set(8.3,.7,-33.2); scene.add(lampBall)
  resources.push(lampBall.geometry)
  const glow=add(new THREE.PlaneGeometry(3.4,3.4),
    plainMat(GLOW_VS,GLOW_FS,{transparent:true,depthWrite:false,
      blending:THREE.AdditiveBlending}),6)
  glow.position.set(8.3,.7,-33.2)
  // A broom, swept slowly in the verse, still in the breath.
  const broom=new THREE.Group(); broom.position.set(6.55,.15,-33.6)
  const broomMesh=new THREE.Mesh(merged([
    {geo:new THREE.CylinderGeometry(.035,.035,1.4,7),
      matrix:mat4(0,-.45,0,0,1)},
    {geo:new THREE.ConeGeometry(.30,.62,10),matrix:mat4(0,-1.28,0,0,1)},
  ]),woodMat(6))
  broomMesh.frustumCulled=false; broom.add(broomMesh)
  resources.push(broomMesh.geometry); scene.add(broom)
  // Two bending blades of dusty daylight from the f-holes.
  const bladePatches=[]
  for(const side of [-1,1])bladePatches.push({nx:8,ny:28,fn:(a,b)=>{
    const uu=a*2-1,e=b*b*(3-2*b)
    return [side*lerp(7.5,3.6,Math.pow(b,.8))+side*Math.sin(b*Math.PI)*1.6,
      lerp(20,-.9,e),lerp(-86,-34,b),uu,b] }})
  add(buildPatches(bladePatches),
    plainMat(BLADE_VS,BLADE_FS,{transparent:true,depthWrite:false,
      side:THREE.DoubleSide,blending:THREE.AdditiveBlending}),5)
  // Dust: grains on the floor in Chladni figures, and grains that rise
  // into nodal sheets and shells on the release.
  function dustPoints(count,withTarget){
    const pos=new Float32Array(count*3),seedArr=new Float32Array(count*4)
    const target=withTarget?new Float32Array(count*3):null
    for(let i=0;i<count;i++){
      let x=(rng()*2-1)*13.5; const z=-74+rng()*80,w=widthAt(z)-.6
      if(Math.abs(x)>w)x=Math.sign(x)*w*rng()
      pos[i*3]=x; pos[i*3+1]=floorY(x/widthAt(z),z)+.07+rng()*.14
      pos[i*3+2]=z
      seedArr[i*4]=rng(); seedArr[i*4+1]=rng()
      seedArr[i*4+2]=rng(); seedArr[i*4+3]=rng()
      if(target){
        const family=rng(); let tx,ty,tz
        if(family<.40){ // concentric shells round the sound post
          const shellIdx=Math.floor(rng()*4),th=rng()*Math.PI*2
          const ph=Math.acos(rng()*2-1),r=.45+.19*shellIdx
          tx=Math.sin(ph)*Math.cos(th)*14*r
          ty=14+Math.cos(ph)*11*r
          tz=-40+Math.sin(ph)*Math.sin(th)*27*r
        }else if(family<.75){ // vertical nodal sheets
          const k=Math.floor(rng()*5)-2
          tz=-68+rng()*56; ty=3+rng()*24
          tx=k*5.5+3.2*Math.sin((tz+40)*.16+k*1.7)+1.2*Math.sin(ty*.35+k)
        }else{ // horizontal nodal sheets
          const k=Math.floor(rng()*4)
          tx=(rng()*2-1)*13; tz=-70+rng()*60
          ty=6+k*5.2+1.6*Math.sin(tx*.35+k*2)+1.1*Math.sin(tz*.22)
        }
        target[i*3]=tx; target[i*3+1]=Math.max(1.2,ty); target[i*3+2]=tz
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute("position",new THREE.BufferAttribute(pos,3))
    geo.setAttribute("aSeed",new THREE.BufferAttribute(seedArr,4))
    if(target)geo.setAttribute("aTarget",new THREE.BufferAttribute(target,3))
    resources.push(geo); return geo
  }
  const floorDust=new THREE.Points(
    dustPoints(Math.max(2600,Math.round(7200*detail)),false),
    plainMat(FLOOR_DUST_VS,DUST_FS,{transparent:true,depthWrite:false,
      blending:THREE.AdditiveBlending}))
  floorDust.frustumCulled=false; floorDust.renderOrder=4; scene.add(floorDust)
  const airDust=new THREE.Points(
    dustPoints(Math.max(3800,Math.round(10500*detail)),true),
    plainMat(AIR_DUST_VS,DUST_FS,{transparent:true,depthWrite:false,
      blending:THREE.AdditiveBlending}))
  airDust.frustumCulled=false; airDust.renderOrder=7; scene.add(airDust)

  let elapsed=0,lowS=0,buildS=0,gatherS=0,fullS=0,open=0,lift=0,ribS=0
  let wavePhase=0,turn=0,kickPulse=0,approach=0,approachGoal=0
  let openLatched=false,fullSeen=false,restS=0
  eye.position.set(-2.2,8,42); eye.lookAt(1.2,13.5,-80)
  return {scene,eye,
    step({dt,music}){
      dt=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0)); elapsed+=dt
      const m=music||{}
      const ease=(rate)=>1-Math.exp(-dt*rate)
      lowS+=(sat(m.low)-lowS)*ease(1.6)
      buildS+=(sat(m.build)-buildS)*ease(.8)
      gatherS+=(sat(m.gather)-gatherS)*ease(1.4)
      fullS+=(sat(m.after)-fullS)*ease(.7)
      if(sat(m.release)>.12||sat(m.after)>.55)openLatched=true
      if(fullS>.8)fullSeen=true
      const resting=fullSeen&&sat(m.after)<.62
      restS+=((resting?1:0)-restS)*ease(.35)
      open+=((openLatched?1:0)-open)*ease(.42)
      const liftGoal=resting?0:Math.max(0,Math.min(1,(open-.32)/.55))
      lift+=(liftGoal-lift)*ease(liftGoal>lift?.5:.28)
      ribS+=(open*(1-.38*restS)-ribS)*ease(.5)
      kickPulse=Math.max(sat(m.hitKick),kickPulse*Math.exp(-dt*3.2))
      wavePhase+=dt*(1.1+3.4*fullS+1.8*lowS)
      turn+=dt*(.015+.11*fullS+.04*open)
      approachGoal=Math.max(approachGoal,buildS*.45+gatherS*.18,
        open*.88,fullS,restS)
      approach+=(approachGoal-approach)*ease(.38)
      const a=approach*approach*(3-2*approach)
      u.uTime.value=elapsed; u.uLow.value=lowS; u.uOpen.value=open
      u.uKick.value=kickPulse; u.uLift.value=lift; u.uTurn.value=turn
      u.uRibOpen.value=ribS; u.uWavePhase.value=wavePhase
      u.uWave.value=Math.min(1,open*(1-open)*3.2+fullS*.4)*(1-restS*.7)
      u.uBreathe.value=((lowS-.35)*1.35+kickPulse*.18)
        *(1-gatherS*.92)*(1-open*.35)
      u.uBladeW.value=.82+.45*lowS*(1-gatherS*.7)+.28*open
      u.uModeMix.value=buildS
      u.uDustAmp.value=Math.max(
        Math.min(1,.30+.75*Math.max(buildS,fullS))*(1-lift*.82),
        restS*.9*(1-lift))
      broom.rotation.z=.14*Math.sin(elapsed*1.35)
        *(1-gatherS)*(1-fullS*.75)*(1-restS)
      broom.rotation.x=.05*Math.sin(elapsed*.9+1)
      eye.position.set(lerp(-2.2,-.5,a)+Math.sin(elapsed*.05)*.7,
        lerp(8,15,a)+Math.sin(elapsed*.07)*.4,
        lerp(42,-24,a)-2*restS)
      eye.lookAt(lerp(1.2,2.2,a),lerp(13.5,16.5,a),-80)
      u.uCam.value.copy(eye.position)
      glow.quaternion.copy(eye.quaternion)
    },
    resize(w,h){ eye.aspect=w/Math.max(1,h); eye.updateProjectionMatrix()
      u.uPixel.value=Math.max(.6,h/700) },
    dispose(){ for(const r of resources)r.dispose() } }
}
