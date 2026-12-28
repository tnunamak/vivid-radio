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
// The thread of the rival that holds the heart, from its body at 0,0 to the heart 200 to the right.
function threads(tight,secs=2){
  const LINE=0,memory={holds:()=>tight()},belief=createBelief(memory),all=[];for(let n=0;n<=secs*60;n++){const drawn=[],t=n/60;belief.thread({line:(...a)=>drawn.push(a),LINE,i:1,t,ax:14,ay:0,zx:200,zy:0,ux:1,uy:0,tower:{x:0,y:0},wide:4.6,colour:[1,0,0],light:1,hot:.5,warn:0});all.push(drawn)}
  return all
}
const bow=drawn=>Math.max(...drawn.slice(0,2).map(([,,ay,,by,,cy])=>Math.abs(by-(ay+cy)/2)))
test("the thread of a rival that will let go hangs slack, and of one that will hold on it is straight and wound round its body",()=>{
  for(const drawn of threads(()=>false)){assert.equal(drawn.length,2,"nothing is wound round it");assert.ok(bow(drawn)>18,`it hangs only ${bow(drawn)}`)}
  for(const drawn of threads(()=>true).slice(30)){assert.equal(drawn.length,5);assert.ok(bow(drawn)<2,`it hangs ${bow(drawn)}`);for(const[,ax,ay,,,cx,cy]of drawn.slice(2))assert.ok(ay<-15&&cy>15&&Math.abs(ax)<20&&Math.abs(cx)<20,"a loop goes round the body")}
  // Either way it is one thread, from the body to the heart, and its middle stays on the line that a strike goes for.
  for(const tight of[false,true])for(const[a,b]of threads(()=>tight)){assert.deepEqual([a[1],a[2],b[5],b[6]],[14,0,200,0]);assert.deepEqual(a.slice(5,7),b.slice(1,3));assert.ok(Math.abs(a[6])<8,`${a[6]}`)
    // Its white is that of one line: at the same place, as thick and as long, wherever the two halves meet.
    assert.deepEqual([a[12]/2,(b[12]+1)/2,a[14],b[14]],[.5,.5,.5,.5]);assert.equal(a[13],b[13])}
})
test("the picture swells a thread of two halves exactly as it swells one whole line",()=>{
  // The sum as the graphics card gets it, taken from its text: D is (kind, place, strength, what is missing), t runs along the line.
  const[,part,off,more]=readFileSync(new URL("../../../public/sea/river-lines.js",import.meta.url),"utf8").match(/if\(D\.x<\.5\)\{float part=([^,;]+),off=([^;]+); w\+=([^;]+);\}/),swells=Function("D","t",`const{exp}=Math,w=1,part=${part},off=${off};return ${more}`)
  // A half carries twice the place and twice the strength of the whole, and says that half is missing (public/sea/river-belief.js).
  for(const h of[.3,.5,.7])for(const half of[0,1])for(let n=0;n<=20;n++){const t=n/20,is=swells({y:2*h-half,z:.8,w:.5},t),whole=swells({y:h,z:.4,w:0},(half+t)/2);assert.ok(Math.abs(is-whole)<1e-9,`struck at ${h}, half ${half}, at ${t}: ${is} and not ${whole}`)}
  assert.ok(swells({y:.5,z:.4,w:0},.5)>.3,"and it does swell")
})
test("a memory that knows nothing of holding on, as an older page may still have it, leaves the thread slack and breaks nothing",()=>{
  const drawn=[],belief=createBelief({tells:()=>0,drop:()=>null});for(let n=0;n<9;n++){drawn.length=0;belief.thread({line:(...a)=>drawn.push(a),LINE:0,i:1,t:n/60,ax:14,ay:0,zx:200,zy:0,ux:1,uy:0,tower:{x:0,y:0},wide:4.6,colour:[1,0,0],light:1,hot:.5,warn:0})}
  assert.equal(drawn.length,2);assert.ok(bow(drawn)>18)
})
test("the thread is drawn tight within half a second, and never jumps",()=>{
  let n=0;const all=threads(()=>n++>60,2).map(bow);for(let k=1;k<all.length;k++)assert.ok(Math.abs(all[k]-all[k-1])<8,`${all[k-1]} to ${all[k]}`);assert.ok(all[60]>18&&all[95]<3,`${all[60]}, ${all[95]}`)
})
test("with the leap the ribbon is gone, and the body is the sea's own again",()=>{
  let n=0;for(let seed=1;seed<=6;seed++)watch(seed,.9,({rivals,drawn,us})=>{for(const i of[1,2])if(us[i].mode==="leap"){n++;assert.equal(rivals[i].drive,1);assert.equal(drawn.filter(d=>d[9][0]===(i===1?0:1)).length,0)}})
  assert.ok(n>60,`${n}`)
})
