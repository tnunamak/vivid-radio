import test from "node:test"
import assert from "node:assert/strict"
import{readFileSync}from"node:fs"
import{HZ,crossing}from"./rules.mjs"
import{start,step}from"./match.mjs"
import{remember}from"./remembers.mjs"
// The sea's half of what a rival believes (public/sea/river-belief.js). It needs nothing of the sea, so it is read here as it is.
const{createBelief,driveOf}=await import("data:text/javascript,"+encodeURIComponent(readFileSync(new URL("../../../public/sea/river-belief.js",import.meta.url),"utf8")))
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}copy(o){return this.set(o.x,o.y,o.z)}dot(o){return this.x*o.x+this.y*o.y+this.z*o.z}addScaledVector(o,k){return this.set(this.x+o.x*k,this.y+o.y*k,this.z+o.z*k)}
  normalize(){const l=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/l,this.y/l,this.z/l)}lerp(o,k){return this.set(this.x+(o.x-this.x)*k,this.y+(o.y-this.y)*k,this.z+(o.z-this.z)*k)}crossVectors(a,b){return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}}
const SIGN=4
// A match as river.js hands it over: x to the right, y downwards, the lens looking along -z.
function watch(seed,believes,each,secs=30,lets=false){let up=0
  const s=start(seed,{evening:7}),memory=remember(s,believes),belief=createBelief(memory),rivals=[null,...[1,2].map(()=>({dir:new V(0,1,0),drive:1,size:1,bank:0,phase:0}))],due=[["d",200,660]],drawn=[]
  const own={line:(kind,...a)=>drawn.push([kind,...a]),rivals,f:new V(0,0,-1),Y:new V(0,1,0),v:new V,w:new V,point:(x,y,out)=>out.set(x,-y,0),SIGN,COLOURS:[[1,0,0],[0,1,1],[1,1,0]],over:false}
  for(let t=0;t<secs*HZ;t++){
    if(t%72===0&&t)due.push(["w",0,0]);if(lets&&!up&&memory.tells(1)+memory.tells(2)<-.8){up=t;due.push(["u",0,0])}if(up&&t===up+24){up=0;due.push(["d",200,660])}if(!up&&t%12===5){const h=s.heart,q=s.players[0],x=h.tower===0?200-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.hypot(x,y)||1;due.push(["m",200+x/d*40,660+y/d*40])}
    step(s,due);if(t%2)continue
    const us=s.players.map((p,i)=>({x:p.x,y:p.y,holds:s.heart.tower===i,mode:p.strike>=.33*HZ?"leap":p.strike>=0?"coil":p.tumble?"tumble":p.tired?"tired":"swim"})),heart={x:s.heart.x,y:s.heart.y,holder:s.heart.tower}
    for(const i of[1,2]){rivals[i].drive=1;rivals[i].size=1}
    drawn.length=0;belief.show({...own,us,seen:us,heart,at:heart.holder<0?.5:crossing(s),t:t/HZ});each({s,memory,rivals,drawn,us,heart,t})}
}
test("the fold never touches how a wild one swims, and goes over into it without a jump",()=>{
  for(const swims of[.12,.8,1,2])assert.equal(driveOf(0,swims),swims)
  assert.equal(driveOf(1,1),4);for(let g=0;g<1;g+=.01)assert.ok(Math.abs(driveOf(g+.01,1)-driveOf(g,1))<.12,`${g}`)
  // The shapes answer only outside of 0 to 2, where no wild one goes.
  const bodies=readFileSync(new URL("../../../public/sea/life-dream.js",import.meta.url),"utf8");assert.equal(bodies.split("fold=clamp(drive*.5-1.,0.,1.)").length,3)
})
test("one ribbon for each strike and no other sign: it ends where the strike goes, at the line or at the drop, and the body looks there",()=>{
  const n={drop:0,line:0};let looks=0,close=0;for(let seed=1;seed<=8;seed++)watch(seed,.6,({s,memory,rivals,drawn,us,heart})=>{
    assert.ok(drawn.every(d=>d[0]===SIGN),"nothing but ribbons");assert.ok(drawn.length<=4)
    for(const i of[1,2]){const k=memory.tells(i);assert.ok(rivals[i].drive>=0&&rivals[i].drive<=4);if(!k||heart.holder<0)continue
      const colour=i===1?0:1,mine=drawn.filter(d=>d[9][0]===colour);assert.equal(mine.length,2,"a shaft and a point");const me=us[heart.holder],u=crossing(s),d=memory.drop(i),to=k<0?d:{x:me.x+u*(heart.x-me.x),y:me.y+u*(heart.y-me.y)};n[k<0?"drop":"line"]++
      const[shaft,point]=mine;assert.ok(Math.hypot(point[5]-to.x,point[6]-to.y)<=4.01,"it ends elsewhere");assert.ok(point[7]>1.8*shaft[7]&&point[8]<=1,"the end is the widest part and comes to a point");assert.ok(point[14]>=shaft[14],"the point is there first");assert.ok(shaft[14]>=.35*Math.abs(k)-1e-9,"the shaft shows too");if(Math.abs(k)<1)continue
      assert.ok(rivals[i].drive>2.5,"its wings fold for either");const{dir}=rivals[i],x=to.x-us[i].x,y=to.y-us[i].y,l=Math.hypot(x,y);if(l>15){looks++;close+=(dir.x*x-dir.y*y)/l>.9}}},30,seed%2===0)
  assert.ok(n.drop>100&&n.line>100,JSON.stringify(n));assert.ok(close>.8*looks,`${close} of ${looks}`)
})
test("with the leap the ribbon is gone, and the body is the sea's own again",()=>{
  let n=0;for(let seed=1;seed<=6;seed++)watch(seed,.9,({rivals,drawn,us})=>{for(const i of[1,2])if(us[i].mode==="leap"){n++;assert.equal(rivals[i].drive,1);assert.equal(drawn.filter(d=>d[9][0]===(i===1?0:1)).length,0)}})
  assert.ok(n>60,`${n}`)
})
