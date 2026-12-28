import test from "node:test"
import assert from "node:assert/strict"
import{readFileSync}from"node:fs"
import{HZ,step as swim}from"./rules.mjs"
import{start,step}from"./match.mjs"
import{remember}from"./remembers.mjs"
// The sea's half of what a rival believes (public/sea/river-belief.js). It needs nothing of the sea, so it is read here as it is.
const{createBelief,driveOf,fallsTo}=await import("data:text/javascript,"+encodeURIComponent(readFileSync(new URL("../../../public/sea/river-belief.js",import.meta.url),"utf8")))
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}copy(o){return this.set(o.x,o.y,o.z)}dot(o){return this.x*o.x+this.y*o.y+this.z*o.z}addScaledVector(o,k){return this.set(this.x+o.x*k,this.y+o.y*k,this.z+o.z*k)}
  normalize(){const l=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/l,this.y/l,this.z/l)}lerp(o,k){return this.set(this.x+(o.x-this.x)*k,this.y+(o.y-this.y)*k,this.z+(o.z-this.z)*k)}crossVectors(a,b){return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}}
const HEART=2,TRAIL=1
// A match as river.js hands it over: x to the right, y downwards, the lens looking along -z.
function watch(seed,believes,each,secs=30,lets=false){let up=0
  const s=start(seed,{evening:7}),memory=remember(s,believes),belief=createBelief(memory),rivals=[null,...[1,2].map(()=>({dir:new V(0,1,0),drive:1,size:1,bank:0,phase:0}))],due=[["d",200,660]],drawn=[]
  const lines={line:(kind,...a)=>drawn.push([kind,...a]),round:(kind,x,y,r)=>drawn.push([kind,x,y,r])},own={lines,rivals,f:new V(0,0,-1),Y:new V(0,1,0),v:new V,w:new V,point:(x,y,out)=>out.set(x,-y,0),HEART,TRAIL,COLOURS:[[1,0,0],[0,1,1],[1,1,0]],r:25,over:false}
  for(let t=0;t<secs*HZ;t++){
    if(t%72===0&&t)due.push(["w",0,0]);if(lets&&!up&&memory.tells(1)+memory.tells(2)<-.8){up=t;due.push(["u",0,0])}if(up&&t===up+24){up=0;due.push(["d",200,660])}if(!up&&t%12===5){const h=s.heart,q=s.players[0],x=h.tower===0?200-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.hypot(x,y)||1;due.push(["m",200+x/d*40,660+y/d*40])}
    step(s,due);if(t%2)continue
    const us=s.players.map((p,i)=>({x:p.x,y:p.y,holds:s.heart.tower===i,mode:p.strike>=.33*HZ?"leap":p.strike>=0?"coil":p.tumble?"tumble":p.tired?"tired":"swim"})),heart={x:s.heart.x,y:s.heart.y,holder:s.heart.tower}
    for(const i of[1,2]){rivals[i].drive=1;rivals[i].size=1}
    drawn.length=0;belief.show({...own,us,seen:us,heart,t:t/HZ});each({s,memory,rivals,drawn,us,heart,t})}
}
test("a gesture never touches how a wild one swims, and goes over into it without a jump",()=>{
  for(const swims of[.12,.8,1,2])assert.equal(driveOf(0,swims),swims)
  assert.equal(driveOf(-1,1),-1);assert.equal(driveOf(1,1),4);for(let g=-1;g<1;g+=.01)assert.ok(Math.abs(driveOf(g+.01,1)-driveOf(g,1))<.12,`${g}`)
  // The shapes answer only outside of 0 to 2, where no wild one goes.
  const bodies=readFileSync(new URL("../../../public/sea/life-dream.js",import.meta.url),"utf8");assert.equal(bodies.split("fold=clamp(drive*.5-1.,0.,1.),open=clamp(-drive,0.,1.)").length,3)
})
test("the ghost lies where the heart would really be",()=>{
  const off=[],out={};for(let seed=1;seed<=12;seed++){let went=0;watch(seed,.9,({s,t})=>{
    if(s.heart.tower!==0||t%36||t<HZ)return
    const c=structuredClone({...s,finger:undefined,hands:undefined}),p=c.players[0],h=c.heart,x=h.x-p.x,y=h.y-p.y,side=((h.vx-p.vx)*y-(h.vy-p.vy)*x)<0?-1:1;fallsTo(p.x,p.y,h.x,h.y,side,out)
    const no={down:false,dx:0,dy:0};for(let n=0;n<.35*HZ;n++)swim(c,[no,no,no]);if(h.tower<0){off.push(Math.hypot(h.x-out.x,h.y-out.y));went++}},20)}
  off.sort((a,b)=>a-b);assert.ok(off.length>60,`${off.length}`);assert.ok(off[off.length>>1]<45,`half of them within ${off[off.length>>1]}`);assert.ok(off[off.length*.9|0]<110,`nine of ten within ${off[off.length*.9|0]}`)
})
test("wings reach out for a fake, with a ghost of the heart, and fold for a strike, without one",()=>{
  const n={fake:0,strike:0};for(let seed=1;seed<=6;seed++)watch(seed,.5,({s,memory,rivals,drawn,heart})=>{
    const ghosts=drawn.filter(d=>d[0]===HEART);for(const i of[1,2]){const t=memory.tells(i);assert.ok(rivals[i].drive>=-1&&rivals[i].drive<=4);if(Math.abs(t)<.9)continue
      if(t<0){n.fake++;assert.ok(rivals[i].drive<-.2,`${rivals[i].drive}`);if(heart.holder===0)assert.ok(ghosts.length)}else{n.strike++;assert.ok(rivals[i].drive>2.5,`${rivals[i].drive}`)}}
    if(![1,2].some(i=>memory.tells(i)<0)&&ghosts.length)assert.ok(heart.holder===0,"no ghost while nobody can let go")
    if(heart.holder!==0)assert.equal(drawn.length,0)},30,seed%2===0)
  assert.ok(n.fake>30&&n.strike>30,JSON.stringify(n))
})
test("the ghost ends in the wings of the one who waits for it, on whichever side the heart would fall",()=>{
  let there=0,away=0;const out={};for(let seed=1;seed<=8;seed++)watch(seed,.7,({s,memory,drawn,us,heart})=>{for(const i of[1,2]){if(memory.tells(i)!==-1||memory.tells(3-i)||heart.holder!==0)continue
    const g=drawn.filter(d=>d[0]===HEART);const off=Math.min(...g.map(d=>Math.hypot(d[1]-us[i].x,d[2]-us[i].y)));assert.ok(off<45,`${off}`);there++
    const p=s.players[0],h=s.heart,x=h.x-p.x,y=h.y-p.y,side=((h.vx-p.vx)*y-(h.vy-p.vy)*x)<0?-1:1;fallsTo(p.x,p.y,h.x,h.y,side,out);away+=(out.x-h.x)*(us[i].x-h.x)<0}})
  assert.ok(there>100&&away>30,`${there} ${away}`)
})
test("it looks at the ghost of your heart when it fakes, and while it waits beside you it says a little of what it expects",()=>{
  const sum={low:0,high:0},n={low:0,high:0};let looks=0,close=0
  for(let seed=1;seed<=6;seed++)watch(seed,.98,({memory,rivals,us,heart,drawn})=>{const b=memory.believes,k=b>.7?"high":b<.3?"low":null
    for(const i of[1,2]){const t=memory.tells(i),{dir,drive}=rivals[i];assert.ok(Math.abs(Math.hypot(dir.x,dir.y,dir.z)-1)<1e-6)
      if(!t&&k&&heart.holder===0&&us[i].mode==="swim"){sum[k]+=drive;n[k]++}
      const g=drawn.find(d=>d[0]===HEART);if(t===-1&&g&&!memory.tells(3-i)){const x=g[1]-us[i].x,y=g[2]-us[i].y,l=Math.hypot(x,y);if(l>15){looks++;const c=(dir.x*x-dir.y*y)/l;close+=c>.9;assert.ok(c>.3,`${c}`)}}}})
  assert.ok(looks>10&&close>=.85*looks,`${close} of ${looks}`);assert.ok(sum.high/n.high<.8&&sum.low/n.low>1.6,`${sum.high/n.high} ${sum.low/n.low}`)
})
