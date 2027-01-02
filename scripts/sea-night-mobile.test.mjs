import assert from "node:assert/strict"
import test from "node:test"
import {HERE,THREE,make,paper,worldOf} from "./night/made.mjs"
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), sat=x=>Math.max(0,Math.min(1,x)), smooth=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)}, project=(p,e)=>p.project(e)
const eq=(a,b,t=.0005)=>Math.abs(a-b)<t
function extent(points,e){const box=[Infinity,Infinity,-Infinity,-Infinity];for(const p of points){const q=p.clone().project(e);box[0]=Math.min(box[0],q.x);box[1]=Math.min(box[1],q.y);box[2]=Math.max(box[2],q.x);box[3]=Math.max(box[3],q.y)}return box}
// Conservative home body, roof, tree, gate, knot, and visibly drawn waterfall. The root
// shader's outside alpha reaches zero at .56*46m. Include the full extension inside.
function homeBounds(home,eye,outside){
 const pts=[];for(let i=0;i<8;i++)pts.push(V(i&1?18:-18,i&2?18:-28,i&4?18:-18).applyMatrix4(home.matrixWorld))
 return extent(pts,eye)
}
function intersects(a,b,c,d){const turn=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);return turn(a,b,c)*turn(a,b,d)<-1e-8&&turn(c,d,a)*turn(c,d,b)<-1e-8}
test("one rooted three-tier mobile, level exchange, whole garden through the exit",async()=>{
 const module=await worldOf(HERE,"mobile"),{foretold}=await worldOf(HERE,"stage-guest")
 for(const [W,H] of [[412,892],[1280,720]]){
  const w=make(module,paper(),{seed:17,width:W,height:H,quality:{detail:.55}}).world
  const home=w.scene.children.find(o=>o.isGroup&&o.children.some(c=>c.geometry?.attributes.aSheet)),islands=w.scene.children.filter(o=>o.isInstancedMesh),eye=new THREE.PerspectiveCamera(50,W/H,.5,1200),she=V(),e0=V()
  let line,u,point,tri=0,programs=new Set;w.scene.traverse(o=>{if(!o.geometry)return;const g=o.geometry,m=o.material;if(g.attributes.aA&&g.attributes.aB)line=o;if(g.attributes.aM)point=o;if(m.uniforms?.uHome)u=m.uniforms;programs.add(m.vertexShader+"\0"+m.fragmentShader);if(!o.isPoints)tri+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.instanceMatrix.count:g.isInstancedBufferGeometry?g.instanceCount:1)})
  assert.equal(w.islands,8);assert.equal(islands.length,7);assert.ok(intersects(V(-1,-1),V(1,1),V(-1,1),V(1,-1)));assert.equal(point.geometry.attributes.aM.count,Math.round(56*.55)+25);assert.ok(programs.size<=8);assert.ok(tri<=120000)
  const targets=new Set([-24,-14,-7,-3,0,1,2,3,5,8,9,10,11,12,16,17,17.5,18,19,24,26]);const moments=new Map();let maxLines=0,lastOwn
  for(let n=0;n<=64*60;n++){
   const t=n/60-37.5;w.step({dt:1/60,music:foretold(37.5,n)});w.scene.updateMatrixWorld(true);eye.copy(w.eye);eye.updateMatrixWorld()
   if(t<-10){eye.position.set(-3,19,t<-20?130:90);eye.lookAt(-3,12,-12);eye.updateMatrixWorld();w.place.see(eye,0,0,she.copy(e0))}
   if(t>=17){const g=t-17,k=1-smooth(0,4,g);eye.position.set(8*g+12,20,65+g*8).lerp(w.eye.position,k);eye.lookAt(0,14,-8);eye.updateMatrixWorld();w.place.see(eye,k,1-smooth(.3,3.4,g),she.copy(e0))}
   maxLines=Math.max(maxLines,line.geometry.instanceCount)
   if(!targets.has(t))continue
   const g=line.geometry,rods=[],starts=[],ends=[],leaves=islands.reduce((k,m)=>k+m.count,0),box=homeBounds(home,eye,t>=17)
   for(let i=0;i<g.instanceCount;i++){const a=V().fromBufferAttribute(g.attributes.aA,i),b=V().fromBufferAttribute(g.attributes.aB,i),v=g.attributes.aS.getZ(i);starts.push(a);ends.push(b);if(v>.49&&Math.abs(a.x-b.x)>3&&Math.abs(a.y-b.y)<8)rods.push([a,b,project(a.clone(),eye),project(b.clone(),eye)])}
   if(t>=10&&t<=12){assert.equal(rods.length,7);assert.equal(leaves,7);assert.ok(islands.every(o=>o.count===1),"no duplicated readable island variant");for(let i=0;i<rods.length;i++)for(let j=i+1;j<rods.length;j++)assert.ok(!intersects(rods[i][2],rods[i][3],rods[j][2],rods[j][3]),`crossing rods at ${W} ${t}`)
    const first=rods.find(r=>eq(Math.hypot(r[0].x-r[1].x,r[0].z-r[1].z),34.5,.01));assert.ok(first);assert.ok(Math.abs(first[0].y-first[1].y)<.05,"first pair level during the exchange")
    for(const r of rods){const a=r[0],b=r[1],k=b.clone().sub(a).normalize(),len=a.distanceTo(b);const parent=ends.some(e=>{const d=e.clone().sub(a),off=d.clone().addScaledVector(k,-d.dot(k));return d.dot(k)>.1&&d.dot(k)<len-.1&&off.length()<.003});assert.ok(parent,"each rod attached through an interior pivot")}
   }
   if(t>=18){assert.ok(box.every(v=>Math.abs(v)<.98),`${W}: garden crop ${t} ${box}`);assert.ok((box[2]-box[0])/2>(W<H?.38:.20));assert.ok((box[2]+box[0])/2<.08,"garden just left of center")}
   assert.ok(box.every(Number.isFinite));moments.set(t,{rods:rods.length,leaves,home:u.uHome.value.clone(),eye:eye.position.clone(),box})
   console.log(W,t,JSON.stringify({leaves,rods:rods.length,lines:g.instanceCount,home:u.uHome.value.toArray().map(v=>+v.toFixed(2)),bounds:box.map(v=>+v.toFixed(3)),hint:+u.uSignal.value.toFixed(2)}))
  }
  assert.equal(moments.get(3).leaves,1);assert.ok(moments.get(5).leaves>1);assert.equal(moments.get(12).leaves,7);assert.equal(moments.get(16).leaves,7)
  assert.ok(moments.get(9).home.distanceTo(moments.get(11).home)<.1);assert.ok(maxLines<90);console.log("programs",programs.size,"triangles initial",tri,"max lines",maxLines);w.dispose()
 }
})
