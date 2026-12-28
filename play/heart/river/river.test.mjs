import test from "node:test"
import assert from "node:assert/strict"
import{begin,step,loose,coiled,leaping,HZ}from"./rules.mjs"
import{createHand,STYLES,CAREER}from"./hands.mjs"
const to=(x,y)=>{const d=Math.hypot(x,y)||1;return{down:true,dx:x/d,dy:y/d}},up=to(0,-1),none={down:false},strike=(x,y=0)=>({...to(x,y),strike:true})
// Red tows, the heart hangs straight below; blue waits beside the line; yellow is far away.
function scene(k={},{side=1,far=120}={}){
  const s=begin(3,k);s.tick=20*HZ;Object.assign(s.players[0],{x:200,y:300,vx:0,vy:0,down:true});Object.assign(s.players[1],{x:200+side*far,y:370,vx:0,vy:0,down:true});Object.assign(s.players[2],{x:200-side*170,y:80})
  Object.assign(s.heart,{x:200,y:300+s.k.line,tower:0,since:0,loose:4});s.rings=[7,2,1];return s
}
const still={down:true,dx:0,dy:-.01},run=(s,secs,red,blue=none)=>{for(let n=0;n<secs*HZ;n++)step(s,[typeof red==="function"?red(n/HZ):red,blue,none]);return s}
// Red holds still; blue strikes at once; red lets go so many seconds after the sign.
const call=(lift,side=1,far=120)=>{const s=scene({},{side,far});step(s,[still,strike(-side),none]);return run(s,.8,t=>t<lift?still:none)}
test("the same seed and the same fingers give the same match",()=>{
  const s=begin(85),hands=[0,1,2].map(i=>createHand("person",32+i,i)),log=[]
  for(let i=0;i<6*HZ;i++){const e={beat:i%60===0,opening:i===5*HZ?1:null},now=hands.map(h=>({...h(s)}));log.push([now,e]);step(s,now,e)}
  const play=seed=>{const r=begin(seed);for(const[hands,e]of log)step(r,hands,e);return r}
  assert.deepEqual(play(85),s);assert.notDeepEqual(play(86),s)
})
test("a strike shows its sign first, then takes the heart and only the rings at stake",()=>{
  for(const side of[-1,1]){const s=scene({},{side});step(s,[still,strike(-side),none]);run(s,.3,still);assert.ok(coiled(s,1));assert.equal(s.cuts,0)
    run(s,.1,still);assert.ok(leaping(s,1));run(s,.4,still);assert.equal(s.heart.tower,1);assert.deepEqual(s.rings,[3,6,1]);assert.equal(loose(s,1),0);assert.equal(s.players[1].tumble,0)}
})
test("letting go under a leap keeps the rings, makes the striker tumble and leaves the heart to be caught again",()=>{
  for(const side of[-1,1])for(const far of[80,120,170])for(const lift of[.35,.4,.47]){const s=call(lift,side,far);assert.equal(s.cuts,0);assert.equal(s.saves,1);assert.deepEqual(s.rings,[7,2,1]);assert.ok(s.players[1].tumble>0);assert.notEqual(s.heart.by,0)}
  const s=call(.42);for(let n=0;n<2*HZ&&s.heart.tower<0;n++)step(s,[to(s.heart.x-s.players[0].x,s.heart.y-s.players[0].y),to(s.heart.x-s.players[1].x,s.heart.y-s.players[1].y),none]);assert.equal(s.heart.tower,0)
})
test("a heart that is let go above the edge or at the side comes back by itself, without a jump",()=>{
  for(const[x,y]of[[200,8],[200,-40],[11,300],[389,300],[12,20]])for(const v of[-500,0,300]){
    const s=scene();Object.assign(s.players[0],{x:200,y:60});Object.assign(s.players[1],{x:200,y:560});Object.assign(s.players[2],{x:200,y:560});Object.assign(s.heart,{x,y,vx:0,vy:v,tower:-1,by:-1,since:0,loose:0});let back=null
    for(let n=0;n<HZ;n++){const{x,y}=s.heart;run(s,1/HZ,none);if(s.heart.tower>=0)break;const way=Math.hypot(s.heart.x-x,s.heart.y-y);assert.ok(way<8,`from ${x},${y} to ${s.heart.x},${s.heart.y}`);if(s.heart.y>=70)back??=n;if(back!==null&&n>back)assert.ok(s.heart.y>=70)}
    assert.ok(back!==null||s.heart.tower>=0,`${x},${y},${v}: still at ${s.heart.y}`)}
})
test("of two leaps the one that crosses the line first takes the heart, once",()=>{
  for(const first of[1,2]){const s=scene();for(const i of[1,2]){const q=s.players[i],side=i===1?1:-1;Object.assign(q,{x:200+side*(i===first?4:7),y:370,vx:-side*1200,vy:0,strike:(s.k.coil+.1)*HZ})}step(s,[still,none,none]);assert.equal(s.heart.tower,first);assert.equal(s.cuts,1);assert.equal(s.players[first].strike,-1)}
})
test("a swipe at the line one sees strikes, however fast the tower swims",()=>{
  for(const[vx,vy]of[[330,0],[-330,0],[0,-330]]){const s=scene({},{far:90});Object.assign(s.players[0],{vx,vy});Object.assign(s.heart,{vx,vy});step(s,[to(vx,vy),strike(-1),none]);assert.equal(s.players[1].strike,1)}
})
test("who tumbles cannot catch the heart",()=>{
  const s=call(.42);for(let n=0;n<HZ&&!s.players[1].tumble;n++)step(s,[none,still,none]);let n=0;while(s.players[1].tumble&&n<3*HZ){Object.assign(s.players[1],{x:s.heart.x,y:s.heart.y});step(s,[none,still,none]);n++;if(s.players[1].tumble)assert.equal(s.heart.tower,-1)}
  assert.ok(n/HZ>.7);step(s,[none,still,none]);Object.assign(s.players[1],{x:s.heart.x,y:s.heart.y});step(s,[none,still,none]);assert.equal(s.heart.tower,1)
})
test("letting go before the leap keeps the rings, but the heart is lost and the striker swims on",()=>{
  const s=scene();step(s,[still,strike(-1),none]);run(s,.2,still);step(s,[none,none,none]);step(s,[none,none,none]);assert.equal(s.heart.by,0);assert.equal(s.saves,0);assert.deepEqual(s.rings,[7,2,1]);assert.equal(s.players[1].strike,-1);assert.equal(s.players[1].tumble,0)
})
test("letting go too late loses the heart",()=>assert.equal(call(.62).cuts,1))
test("nothing turns or stops a leap",()=>{
  const end=blue=>{const s=scene();step(s,[still,strike(-1),none]);run(s,.34,still);run(s,.2,none,blue);return[s.players[1].x,s.players[1].y]}
  assert.deepEqual(end(to(1,-1)),end(none))
})
test("a swipe back during the sign breaks the strike off, and it costs speed and the next strike",()=>{
  for(const side of[-1,1]){const s=scene({},{side});step(s,[still,strike(-side),none]);run(s,.2,still);step(s,[still,strike(side),none]);const p=s.players[1];assert.equal(p.strike,-1);assert.equal(s.feints,1);assert.equal(p.tumble,0)
    step(s,[still,strike(-side),none]);assert.equal(p.strike,-1);run(s,.3,still,up);assert.ok(Math.hypot(p.vx,p.vy)<.65*s.k.speed);assert.equal(s.cuts+s.misses,0);assert.deepEqual(s.rings,[7,2,1])
    run(s,.25,still);const r=s.players[0],h=s.heart;step(s,[still,strike((r.x+h.x)/2-p.x,(r.y+h.y)/2-p.y),none]);assert.ok(coiled(s,1))}
})
test("a swipe onwards does not break a strike off, nor does any swipe during the leap",()=>{
  for(const[wait,x]of[[.2,-1],[.4,1]]){const s=scene();step(s,[still,strike(-1),none]);run(s,wait,still);step(s,[still,strike(x),none]);assert.equal(s.feints,0);run(s,.5,still);assert.equal(s.cuts,1)}
})
test("who lets go at a strike that was broken off has lost the heart",()=>{
  const s=scene();step(s,[still,strike(-1),none]);run(s,.2,still);step(s,[still,strike(1),none]);run(s,.2,still);run(s,.02,none);assert.equal(s.saves,0);assert.equal(s.heart.by,0)
})
test("only the song opens the heart, and then every ring counts, those at stake too",()=>{
  const s=scene();s.rings=[70,30,20];s.heart.loose=9;step(s,[still,none,none],{beat:true});assert.equal(s.openings,0);const was=s.rings.slice();step(s,[still,none,none],{opening:.65});assert.deepEqual(s.flowers,was);assert.deepEqual(s.rings,[0,0,0]);assert.equal(s.heart.tower,-1)
})
test("who begins with the heart tows it in the bright current, and the rivals wait at both sides",()=>{
  for(let seed=1;seed<30;seed++)for(const i of[0,1,2]){const s=begin(seed,{},i),p=s.players;assert.equal(s.heart.tower,i);s.heart.beats=1;step(s,[none,none,none],{beat:true});assert.equal(s.rings[i],1);for(const j of[0,1,2])if(j!==i)assert.ok(Math.hypot(p[j].x-p[i].x,p[j].y-p[i].y)>110);assert.ok(p[(i+1)%3].x<p[i].x&&p[(i+2)%3].x>p[i].x)}
})
test("the first rivals never break a strike off, the last ones do",()=>{
  const feints=pair=>{let n=0;for(let seed=1;seed<6;seed++){const s=begin(seed,{},0),hands=["person",...pair].map((k,i)=>createHand(k,seed*7+i,i));for(let t=1;t<20*HZ;t++)step(s,hands.map(f=>f(s)),{beat:t%60===0});n+=s.feints}return n}
  for(const pair of CAREER)for(const k of pair)assert.ok(STYLES[k]);assert.equal(feints(CAREER[0]),0);assert.ok(feints(CAREER.at(-1))>0)
})
test("swimming over the line takes nothing, nor does a swipe away from it or from afar",()=>{
  const s=scene({},{far:45});run(s,.4,still,to(-1,0));assert.ok(s.players[1].x<170);assert.equal(s.cuts,0)
  const away=scene();step(away,[still,strike(1),none]);assert.equal(away.players[1].strike,-1)
  const afar=scene({reach:100});step(afar,[still,strike(-1),none]);assert.equal(afar.players[1].strike,-1)
})
test("the longer one holds the more a beat brings, and every take starts again",()=>{
  const s=scene({wind:0,bend:0});s.heart.loose=0;s.rings=[0,0,0];const got=[];for(let n=0;n<6;n++){const was=s.rings[0];step(s,[still,none,none],{beat:true});got.push(s.rings[0]-was)}assert.deepEqual(got,[0,1,2,3,4,4]);assert.equal(loose(s,0),14)
  step(s,[still,strike(-1),none]);run(s,.7,still,still);assert.equal(s.heart.tower,1);s.players[1].x=200;const was=s.rings[1];step(s,[none,still,none],{beat:true});assert.equal(s.rings[1]-was,0);step(s,[none,still,none],{beat:true});assert.equal(s.rings[1]-was,1)
})
test("a tower cannot hide its line in the thumb's place",()=>{
  const free=k=>{const s=scene(k);run(s,3,to(0,1));return(560-s.players[0].y)/s.k.line}
  assert.ok(free({})>.35,`${free({})} of the line can be reached`);assert.ok(free({lift:0})<.05)
})
const thrown=side=>{const s=scene();s.heart.vx=side*150;s.heart.vy=-60;step(s,[none,none,none]);return s}
test("letting go throws the heart the way it swings, to either side",()=>{
  for(const side of[-1,1]){const s=thrown(side),x=s.heart.x;run(s,.3,none);assert.ok((s.heart.x-x)*side>100,`flew ${(s.heart.x-x)*side}`)}
})
test("who lets go without a leap gets the heart back only when it has slowed down, a rival sooner",()=>{
  const chase=i=>{const s=thrown(1);for(let n=0;n<6*HZ;n++){Object.assign(s.players[i],{x:s.heart.x,y:Math.min(560,s.heart.y),vx:0,vy:0});const v=Math.hypot(s.heart.vx,s.heart.vy);step(s,[0,1,2].map(j=>j===i?up:none));if(s.heart.tower===i)return v}return null}
  assert.ok(chase(0)<130);assert.ok(chase(1)>200)
})
test("a heart thrown low comes back to where swimmers can reach it",()=>{
  const s=scene();Object.assign(s.players[0],{y:540});Object.assign(s.heart,{x:200,y:684,vx:0,vy:200});let n=0;do step(s,[none,none,none]);while(s.heart.y>560&&++n<4*HZ);assert.ok(n/HZ<.8,`${n/HZ} s`)
})
// A rival of the first evening as blue, for a few seconds beside red's line, many times over: how often does it strike?
const pressed=rings=>{let n=0;for(let seed=0;seed<60;seed++){const s=scene(),hand=createHand(CAREER[0][0],seed,1);s.rings=[...rings];s.heart.loose=5;for(let t=0;t<2*HZ;t++){step(s,[still,hand(s),none]);if(s.players[1].strike>=0){n++;break}}}return n}
test("rivals go for the one who leads and leave the last one in peace",()=>{
  const leads=pressed([25,10,10]),last=pressed([15,20,20]);assert.ok(leads>=20,`${leads}`);assert.ok(last<=leads/3,`${last} of ${leads}`)
})
// The same rival as the tower: how often is it robbed by the first strike, and by the sixth in a row?
test("a strike surprises a rival; who strikes again and again is known",()=>{
  const robbed=[0,0,0,0,0,0];for(let seed=0;seed<80;seed++){const hand=createHand(CAREER[0][0],seed,0);for(let n=0;n<6;n++){const s=scene();for(let t=0;t<1.5*HZ;t++)step(s,[t<.5*HZ||s.cuts?(hand(s),still):hand(s).down?still:none,t===Math.round(.5*HZ)?strike(-1):still,none]);robbed[n]+=s.cuts}}
  assert.ok(robbed[0]>=18,`${robbed}`);assert.ok(robbed[5]<=robbed[0]/2,`${robbed}`)
})
test("nobody can stop the match by holding the heart still beside the bright current",()=>{
  for(let seed=0;seed<12;seed++){const s=begin(seed,{},0),hands=CAREER[0].map((n,i)=>createHand(n,seed+i,i+1));let t=0;while(s.players[1].strike<0&&s.players[2].strike<0&&t++<20*HZ)step(s,[to(-1,0),...hands.map(h=>h(s))],{beat:t%60===0});assert.ok(t<20*HZ,`match ${seed}`)}
})
test("a rival decides from what it has seen, never from what is so now",()=>{
  // Two worlds that were alike until a moment ago. In one of them the tower and its heart are somewhere else now: that cannot change what a rival does.
  let struck=0;for(let seed=0;seed<600;seed++){
    const hands=[0,1].map(()=>createHand(CAREER.at(-1)[0],seed,1)),worlds=[0,1].map(()=>{const s=scene();s.heart.loose=9;return s});let out
    for(let t=0;t<HZ;t++){if(t===HZ-20){const[,b]=worlds;b.players[0].x+=170;b.heart.x+=170;b.heart.loose=0}out=worlds.map((s,i)=>{s.tick=t;const o=hands[i](s);return JSON.stringify(o)});assert.equal(out[0],out[1],`seed ${seed}, step ${t}`);if(t>=HZ-20&&JSON.parse(out[0]).strike)struck++}
  }
  assert.ok(struck>5,`${struck}`)
})
