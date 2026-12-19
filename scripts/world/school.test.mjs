import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"

// The school once wandered a wide box whatever the song did: two of ten swimmers near the lead on average, with no
// relation to how full the song was. These checks hold the school to the song.
const source=readFileSync("public/swimmers.js","utf8")
const load=text=>vm.runInNewContext(text+";({createSwimmers,companyPlace,songNumber,waterOf,waterShown,COMPANY,WATER_FADE,WATER_SHUT,WATER_EDGE,WATER_CLEAR})")
const {createSwimmers,companyPlace,songNumber,waterOf,waterShown:shown,COMPANY,WATER_FADE,WATER_SHUT,WATER_EDGE,WATER_CLEAR}=load(source)

const SCHOOL=25, way={x:0,y:0,z:-4.6}, zero={x:0,y:0,z:0}
const song=n=>n.toString(16).padStart(64,"0")
const heard=(presence,recording=song(1),drive=1)=>({recording,drives:{
  "company.presence":{source:"presence",known:true,value:presence},"company.drive":{source:"song.drive",known:true,value:drive}}})
const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
// A school scattered through its box, with swimmer 0 followed. `plan` is a list of [seconds, music, change]. A change
// may turn the way (`velocity`), follow another swimmer or none (`follow`), or send a crossing wave (`current`).
// The water moves past at the speed of the pilot, as it does in the sea: `pilot` is how fast the origin travels.
// The answer carries `jumps`: how often a swimmer moved three lengths in one frame while any of it showed.
function swim(plan,make=createSwimmers,velocity=way,pilot=velocity){
  const sim=make(SCHOOL,0)
  let seed=7
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  sim.spawn(0,zero,1.5)
  for(let i=1;i<SCHOOL;i++)sim.spawn(i,{x:30*random()-15,y:30*random()-15,z:30*random()-15},.4+.6*random())
  let t=0, follow=0, jumps=0
  const origin={x:0,y:0,z:0}
  for(const [seconds,music,change={}] of plan){
    if(change.velocity)velocity=pilot=change.velocity
    if(change.follow!==undefined)follow=change.follow
    for(let i=0;i<seconds*60;i++,t+=1/60){
      const before=Array.from({length:SCHOOL},(_,k)=>({...sim.body(k)}))
      origin.x+=pilot.x/60;origin.y+=pilot.y/60;origin.z+=pilot.z/60
      sim.prepare(follow,origin,1/60)
      sim.step(origin,velocity,t,1/60,music,()=>.2,false,change.current??null)
      for(let k=0;k<SCHOOL;k++)if(k!==follow&&apart(sim.body(k),before[k])>3&&(shown(before[k])>0||shown(sim.body(k))>0))jumps++
    }
  }
  return Object.assign(Array.from({length:SCHOOL},(_,i)=>({...sim.body(i)})),{jumps})
}
const roomOf=id=>waterOf({seed:id*2.39996})-WATER_CLEAR
// The place of a swimmer in its own water when the followed body goes straight ahead: x aside, y above, z along the way
// (ahead is -z). `right` is the same place when the followed body goes to the right (+x).
const placeOf=(id,recording,loose=1,right=false)=>{
  const p=companyPlace(id,songNumber(recording),loose,roomOf(id))
  return right?{x:p.along,y:p.above,z:p.aside,joins:p.joins}:{x:p.aside,y:p.above,z:-p.along,joins:p.joins}
}
// How many swimmers are at their places round the followed one.
const atPlace=(bodies,recording,within=3.2,{loose=1,right=false,follow=0}={})=>bodies.filter(b=>b.id!==follow&&
  apart({x:b.x-bodies[follow].x,y:b.y-bodies[follow].y,z:b.z-bodies[follow].z},placeOf(b.id,recording,loose,right))<within).length
// Where a place lies in the picture of a view `back` behind the followed body: its distance from the middle, measured
// at the body's own depth, and its share of the way to the edge of the frame.
const pictured=p=>{
  const deep=(COMPANY.back+p.along)/COMPANY.back
  return {deep,off:Math.hypot(p.aside,p.above)/deep,frame:Math.hypot(p.aside/(COMPANY.wide*deep),p.above/(COMPANY.high*deep))}
}

test("in a full passage the whole school is at its places with the lead, and in a thin one it waits far out",()=>{
  const full=swim([[6,heard(1)]])
  assert.equal(atPlace(full,song(1)),SCHOOL-1)
  // It travels with the lead: no swimmer falls behind at the lead's own speed, and every one is in plain sight.
  for(const b of full.slice(1)){
    assert.ok(Math.abs(b.vz-way.z)<1.5,"swimmer "+b.id+" "+b.vz)
    assert.ok(shown(b)>.9,"swimmer "+b.id+" "+shown(b))
  }
  const thin=swim([[10,heard(1)],[40,heard(.1)]])
  assert.equal(atPlace(thin,song(1)),0)
  for(const b of thin.slice(1)){
    assert.ok(Math.hypot(b.x,b.y,b.z)>12,"swimmer "+b.id)
    assert.ok(shown(b)<.45,"swimmer "+b.id+" "+shown(b))
  }
  // A school that does not travel with the lead is left behind at once: this was the first fault found.
  const left=load(source.replace("keepX=velocity.x+x*speed;keepY=velocity.y+y*speed;keepZ=velocity.z+z*speed;","keepX=x*speed;keepY=y*speed;keepZ=z*speed;")).createSwimmers
  assert.ok(atPlace(swim([[6,heard(1)]],left),song(1))<SCHOOL-1)
})

test("a waiting swimmer never comes back through the middle of the picture",()=>{
  const waiting=(make,velocity=way)=>{
    const sim=make(SCHOOL,0), origin={x:0,y:0,z:0}
    sim.spawn(0,zero,1.5)
    for(let i=1;i<SCHOOL;i++){const p=placeOf(i,song(1));sim.spawn(i,p,.5)}
    let jumps=0
    for(let i=0,t=0;i<60*60;i++,t+=1/60){
      const before=Array.from({length:SCHOOL},(_,k)=>({...sim.body(k)}))
      origin.x+=velocity.x/60;origin.z+=velocity.z/60
      sim.prepare(0,origin,1/60)
      // Hard strokes, which throw a swimmer farther than a gentle one.
      sim.step(origin,velocity,t,1/60,heard(.1),()=>.2+.8*Math.max(0,Math.sin(t*5)))
      for(let k=1;k<SCHOOL;k++)jumps+=Number(apart(sim.body(k),before[k])>3)
    }
    return jumps
  }
  assert.equal(waiting(createSwimmers),0)
  assert.equal(waiting(createSwimmers,{x:4.6,y:0,z:0}),0)
  // Left to return on the other side as a lone swimmer does, the waiting swimmers cross the edge.
  assert.ok(waiting(load(source.replace("const bound=company===null&&waterShown(b)===0?cross:within;","const bound=wrap;")).createSwimmers)>0)
  // The adapter fades a swimmer by the school's own rule, and states no water of its own.
  const adapter=readFileSync("public/shoal.js","utf8")
  assert.ok(adapter.includes("j.range=control?1:sim.shown(b);")&&!adapter.includes("seed%3"))
  for(const seed of [0,1.7,2.39996,40.8]){
    const half=waterOf({seed}), at=x=>shown({seed,x,y:0,z:0})
    assert.equal(half,17+5*(seed%3))
    assert.equal(at(half-WATER_FADE),1)
    assert.equal(at(half-WATER_SHUT),0)
    assert.equal(at(-half),0)
    assert.ok(at(half-WATER_EDGE)>0&&at(half-WATER_EDGE)<.3&&at(half-WATER_CLEAR)===1)
  }
  assert.ok(WATER_EDGE>WATER_SHUT&&WATER_EDGE<WATER_FADE&&WATER_CLEAR>=WATER_FADE+WATER_EDGE)
})

test("a transfer across a water boundary leaves both sides of the crossing invisible",()=>{
  for(const axis of ["x","y","z"])for(const sign of [-1,1]){
    const s=createSwimmers(2,0), origin={...zero}
    s.spawn(0,{...zero,[axis]:16*sign},1)
    s.spawn(1,zero,1)
    s.prepare(1,origin,0)
    const other=s.body(0)
    assert.ok(shown(other)>0)
    // Neither a large origin correction nor the first unmeasured frame
    // should carry a still-visible neighbour to the far side of its box.
    origin[axis]=-2*sign
    s.step(origin,zero,0,0,{},()=>0)
    assert.ok(other[axis]*sign>16)
    assert.equal(shown(other),0)
    origin[axis]=-4*sign
    s.step(origin,zero,0,0,{},()=>0)
    assert.ok(other[axis]*sign<0)
    assert.equal(shown(other),0)
    origin[axis]=-6*sign
    s.step(origin,zero,0,0,{},()=>0)
    assert.ok(other[axis]*sign<0)
    assert.ok(shown(other)>0)
  }
})

test("no swimmer jumps where it shows: not when the song lets it go, nor when the view follows another, nor when it follows none",()=>{
  const silent={recording:song(1),drives:{}}
  // Thin, so the school waits at the edge of its water. Then the measure is lost, and each swimmer wanders as it did.
  for(const velocity of [way,{x:4.6,y:0,z:0},{x:-3,y:2,z:3}]){
    assert.equal(swim([[6,heard(1)],[20,heard(.1)],[12,silent]],createSwimmers,velocity).jumps,0)
    assert.equal(swim([[6,heard(1)],[20,heard(.1)],[12,heard(.1),{follow:-1}]],createSwimmers,velocity).jumps,0)
  }
  // A sharp turn swings every place round the followed body. The school swims round: none of it jumps.
  const turned=swim([[8,heard(1)],[6,heard(1),{velocity:{x:4.6,y:0,z:0}}]])
  assert.equal(turned.jumps,0)
  assert.equal(atPlace(turned,song(1),3.2,{right:true}),SCHOOL-1)
  // The view follows another swimmer: the school gathers round that one, the old lead among it.
  const other=swim([[8,heard(1)],[8,heard(1),{follow:5}]])
  assert.equal(other.jumps,0)
  assert.equal(atPlace(other,song(1),3.2,{follow:5}),SCHOOL-1)
  // The check sees a jump: a held swimmer sent to the far side of its water from where it shows is counted.
  const thrown=load(source.replace("b.x=bound(b.x-dx+b.vx*dt,half);","b.x=bound(b.x-dx+b.vx*dt,half);if(company!==null&&t>7&&t<7.02&&b.id===3)b.x=-b.x;")).createSwimmers
  assert.ok(swim([[8,heard(1)]],thrown).jumps>0)
})

test("the company keeps its form whichever way the followed body goes, and keeps it when the body stops",()=>{
  // The distances between the swimmers are those between their places, whatever way the frame is turned. A frame that
  // is not square, or that folds flat, changes them.
  const strain=bodies=>{
    let sum=0, n=0
    for(const a of bodies)for(const b of bodies)if(a.id<b.id){
      const pa=a.id?placeOf(a.id,song(1)):zero, pb=placeOf(b.id,song(1))
      sum+=Math.abs(apart(a,b)-apart(pa,pb));n++
    }
    return sum/n
  }
  const ways=[way,{x:4.6,y:0,z:0},{x:0,y:0,z:4.6},{x:0,y:4.6,z:0},{x:0,y:-4.6,z:0},{x:.001,y:4.6,z:0},{x:3,y:-2,z:1},{x:0,y:0,z:.5},zero]
  for(const velocity of ways){
    const school=swim([[10,heard(1)]],createSwimmers,velocity)
    for(const b of school)assert.ok([b.x,b.y,b.z,b.vx,b.vy,b.vz].every(Number.isFinite),JSON.stringify(velocity))
    assert.ok(strain(school)<1.2,JSON.stringify(velocity)+" "+strain(school))
  }
  const flat=load(source.replace("side.x=-way.z/level;side.z=way.x/level;","side.x=way.x/level;side.z=way.z/level;")).createSwimmers
  assert.ok(strain(swim([[10,heard(1)]],flat))>1.2)
  // Straight up after going right, the body has no side of its own and keeps the one it had.
  assert.ok(strain(swim([[8,heard(1),{velocity:{x:4.6,y:0,z:0}}],[8,heard(1),{velocity:{x:0,y:4.6,z:0}}]]))<1.2)
  // A body that stops keeps the way it had: the company stays where it was round it.
  const stopped=swim([[8,heard(1),{velocity:{x:4.6,y:0,z:0}}],[6,heard(1),{velocity:zero}]])
  assert.equal(atPlace(stopped,song(1),3.2,{right:true}),SCHOOL-1)
  const ahead=source.replace("if(going>COMPANY.underWay){way.x=velocity.x/going;way.y=velocity.y/going;way.z=velocity.z/going;}",
    "if(going>COMPANY.underWay){way.x=velocity.x/going;way.y=velocity.y/going;way.z=velocity.z/going;}else{way.x=0;way.y=0;way.z=-1;}")
  assert.notEqual(ahead,source)
  assert.ok(atPlace(swim([[8,heard(1),{velocity:{x:4.6,y:0,z:0}}],[6,heard(1),{velocity:zero}]],load(ahead).createSwimmers),song(1),3.2,{right:true})<SCHOOL-1)
  // A velocity that is no number must not poison the next checkpoint.
  for(const bad of [{x:Infinity,y:0,z:0},{x:NaN,y:0,z:-4}]){
    const sim=createSwimmers(4,0)
    for(let i=0;i<4;i++)sim.spawn(i,{x:i,y:0,z:0},1)
    sim.prepare(0,{x:0,y:0,z:0},1/60)
    sim.step({x:0,y:0,z:0},bad,0,1/60,heard(1),()=>.2)
    for(let i=0;i<4;i++){const b=sim.body(i);assert.ok([b.x,b.y,b.z,b.vx,b.vy,b.vz].every(Number.isFinite))}
    createSwimmers(4,0).restore(sim.snapshot())
  }
  // A checkpoint carries the way the body had, and one from before the company restores to a body that faces ahead.
  const sim=createSwimmers(4,0), origin={x:0,y:0,z:0}
  for(let i=0;i<4;i++)sim.spawn(i,{x:i,y:0,z:0},1)
  assert.equal(sim.snapshot().heading,undefined)
  sim.prepare(0,origin,1/60);sim.step(origin,{x:4.6,y:0,z:0},0,1/60,heard(1),()=>.2)
  const kept=sim.snapshot(), again=createSwimmers(4,0)
  assert.deepEqual(JSON.parse(JSON.stringify(kept.heading)),{way:{x:1,y:0,z:0},side:{x:0,z:1}})
  for(const bad of [{way:zero},{side:{x:0,z:0}},{side:{x:1,z:0}},{way:{x:2,y:0,z:0}}]){
    const before=again.snapshot()
    assert.throws(()=>again.restore({...kept,heading:{...kept.heading,...bad}}),/checkpoint/)
    assert.deepEqual(again.snapshot(),before)
  }
  again.restore(JSON.parse(JSON.stringify(kept)))
  sim.step(origin,zero,1/60,1/60,heard(1),()=>.2);again.step(origin,zero,1/60,1/60,heard(1),()=>.2)
  assert.deepEqual(again.snapshot(),sim.snapshot())
  const {heading,...old}=kept
  again.restore(old)
  assert.equal(again.snapshot().heading,undefined)
})

test("a crossing wave throws the company from its places, and it comes back",()=>{
  const wave={wave:{x:0,y:0,z:0,w:4},power:1,gather:0}
  const thrown=swim([[8,heard(1)],[1,heard(1),{current:wave}]]), back=swim([[8,heard(1)],[1,heard(1),{current:wave}],[3,heard(1),{current:null}]])
  assert.ok(atPlace(thrown,song(1),1.5)<atPlace(swim([[9,heard(1)]]),song(1),1.5))
  assert.equal(atPlace(back,song(1)),SCHOOL-1)
  assert.equal(back.jumps,0)
})

test("more of the school joins as the song fills, each swimmer at its own level",()=>{
  const counts=[.2,.4,.55,.7,.85,1].map(level=>atPlace(swim([[10,heard(1)],[40,heard(level)]]),song(1)))
  for(let i=1;i<counts.length;i++)assert.ok(counts[i]>counts[i-1]||counts[i-1]===0,counts.join(" "))
  assert.equal(counts[0],0)
  assert.ok(counts[2]>=1&&counts[2]<=8,counts.join(" "))
  assert.ok(counts[4]>=13&&counts[4]<=SCHOOL-4,counts.join(" "))
  assert.equal(counts.at(-1),SCHOOL-1)
  // The swimmers at their places at a middle level are the ones whose own level is below it.
  const half=swim([[10,heard(1)],[40,heard(.7)]])
  for(const b of half.slice(1)){
    const place=placeOf(b.id,song(1))
    if(place.joins<=.7-COMPANY.join)assert.ok(apart(b,place)<3.2,"swimmer "+b.id+" should have joined")
    if(place.joins>.7)assert.ok(apart(b,place)>3.2,"swimmer "+b.id+" should be waiting")
  }
  // Half the time a song is nearly full, so the last swimmers come only above that: at the very fullest the company is whole.
  assert.ok(COMPANY.lastJoins+COMPANY.join<=1&&COMPANY.lastJoins>=.8)
  // A last swimmer that started in at the top level would never arrive: this was a fault.
  const late=load(source.replace("lastJoins:.85","lastJoins:1"))
  assert.ok(atPlace(swim([[20,heard(1)]],late.createSwimmers),song(1))<SCHOOL-1)
})

test("a short stop does not scatter the company, and a rise finds it there",()=>{
  const held=swim([[10,heard(1)],[2.4,heard(0)]])
  // Two and a half seconds of silence: every swimmer is still within a few lengths of its place.
  const gone=b=>apart(b,placeOf(b.id,song(1)))
  for(const b of held.slice(1))assert.ok(gone(b)<9,"swimmer "+b.id+" "+gone(b))
  assert.ok(held.slice(1).filter(b=>shown(b)>.9).length>=SCHOOL-4)
  const back=swim([[10,heard(1)],[2.4,heard(0)],[2.5,heard(1)]])
  assert.equal(atPlace(back,song(1)),SCHOOL-1)
  // A long quiet passage does empty the water round the lead.
  assert.equal(atPlace(swim([[10,heard(1)],[30,heard(0)]]),song(1)),0)
  // A school that left as fast as it comes would be gone after the same short stop.
  const hasty=load(source.replace("drift:1.4","drift:7")).createSwimmers
  assert.ok(swim([[10,heard(1)],[2.4,heard(0)]],hasty).slice(1).some(b=>gone(b)>9))
  // One that came as slowly as it leaves would miss the rise.
  const slow=load(source.replace("gather:7","gather:1.4")).createSwimmers
  assert.ok(atPlace(swim([[10,heard(1)],[2.4,heard(0)],[2.5,heard(1)]],slow),song(1))<SCHOOL-1)
})

test("every place leaves clear water round the followed body and lies in the frame of a view behind it, at any looseness and in any water",()=>{
  const loosest=1+COMPANY.loose
  // How many places break the promise: in the picture of a view that sits behind the followed body, each is clear of
  // the body and inside the frame, in front of the view, and within the room its swimmer has.
  const broken=place=>{
    let n=0
    for(let s=1;s<=40;s++)for(let id=0;id<34;id++)for(const loose of [1,1.4,loosest])for(const room of [Infinity,roomOf(id),9,14,24]){
      const p=place(id,songNumber(song(s)),loose,room), {deep,off,frame}=pictured(p)
      n+=Number(!(deep>.3&&off>=COMPANY.clear-1e-9&&frame<=1+1e-9&&Math.hypot(p.along,p.aside,p.above)<=room+1e-9&&
        p.along>=-COMPANY.behind-1e-9&&p.along<=COMPANY.ahead*loose+1e-9&&p.joins>=COMPANY.firstJoins&&p.joins<=COMPANY.lastJoins))
    }
    return n
  }
  assert.equal(broken(companyPlace),0)
  assert.ok(COMPANY.behind<COMPANY.back&&9>COMPANY.high)
  // Loosened by the same share in every direction, a calm company's places left the frame. Drawn nearer the followed
  // body to fit small water, a place lost its clear water. Both were faults that a review found by arithmetic.
  assert.ok(broken((id,s,loose)=>{const p=companyPlace(id,s,1);return {...p,along:p.along*loose,aside:p.aside*loose,above:p.above*loose}})>0)
  assert.ok(broken((id,s,loose,room)=>{const p=companyPlace(id,s,loose), near=Math.min(1,room/Math.hypot(p.along,p.aside,p.above));return {...p,along:p.along*near,aside:p.aside*near,above:p.above*near}})>0)
  // A place that kept the same water from the way at every depth hid its swimmer behind the followed body: deep in the
  // picture that body covers more water. This was a fault, found when a tap on such a swimmer chose the lead.
  assert.ok(pictured({aside:COMPANY.clear,above:0,along:COMPANY.ahead}).off<COMPANY.clear)
  // A calm song keeps the same company looser: each place lies the same way from the followed body in the picture, no
  // nearer to it there, and deeper if it lay ahead. It joins at the same fullness.
  for(let id=0;id<34;id++){
    const tight=companyPlace(id,songNumber(song(3)),1), loose=companyPlace(id,songNumber(song(3)),loosest)
    assert.ok(Math.abs(Math.atan2(loose.above,loose.aside)-Math.atan2(tight.above,tight.aside))<1e-9)
    assert.ok(pictured(loose).off>=pictured(tight).off-1e-9)
    assert.ok(tight.along>0?Math.abs(loose.along-loosest*tight.along)<1e-9:loose.along===tight.along)
    assert.equal(loose.joins,tight.joins)
  }
  const calm=swim([[12,heard(1,song(1),0)]]), driving=swim([[12,heard(1,song(1),1)]])
  assert.equal(atPlace(calm,song(1),3.2,{loose:loosest}),SCHOOL-1)
  const spread=bodies=>bodies.slice(1).reduce((sum,b)=>sum+Math.hypot(b.x,b.y,b.z),0)/(SCHOOL-1)
  assert.ok(spread(calm)>1.15*spread(driving),spread(calm)+" "+spread(driving))
  // However loose, a place stays in the clear part of its swimmer's water: every swimmer of a calm company is in sight.
  for(const b of calm.slice(1))assert.ok(shown(b)>.9,"swimmer "+b.id+" "+shown(b))
})

test("across songs the company is arranged anew: other swimmers come first, and the places make no pattern",()=>{
  const songs=Array.from({length:40},(_,n)=>song(n+1))
  const first=recording=>Array.from({length:24},(_,i)=>i+1).sort((a,b)=>placeOf(a,recording).joins-placeOf(b,recording).joins).slice(0,6).join(",")
  assert.ok(new Set(songs.map(first)).size>=38)
  // Walking the swimmers in order, the turn from one place to the next is not the same step each time. A spiral of
  // places looked like beads on a string, and it fails here.
  const steps=place=>{
    const turns=Array.from({length:24},(_,i)=>{const p=place(i+1);return Math.atan2(p.above,p.aside)})
    const step=turns.slice(1).map((a,i)=>((a-turns[i])%(2*Math.PI)+2*Math.PI)%(2*Math.PI))
    const mean=step.reduce((a,b)=>a+b)/step.length
    return Math.sqrt(step.reduce((a,b)=>a+(b-mean)**2,0)/step.length)
  }
  for(const recording of songs)assert.ok(steps(id=>companyPlace(id,songNumber(recording),1))>.9,recording)
  assert.ok(steps(id=>({aside:Math.cos(id*2.39996),above:Math.sin(id*2.39996)}))<1e-6)
  // Nor do the places lie on one ring round the lead: some keep close to it and some keep to the edge of the frame.
  for(const recording of songs.slice(0,10)){
    const rings=Array.from({length:24},(_,i)=>{const p=companyPlace(i+1,songNumber(recording),1);return Math.hypot(p.aside,p.above)*COMPANY.back/(COMPANY.back+p.along)})
    assert.ok(Math.max(...rings)-Math.min(...rings)>1.5,recording)
  }
  // Forget which swimmer has which place: the shape itself differs from song to song. From each place of one song to
  // the nearest place of another is a long way. The same places handed to other swimmers would be no way at all, and
  // would pass every check above.
  const shape=recording=>Array.from({length:24},(_,i)=>{const p=companyPlace(i+1,songNumber(recording),1);return {x:p.aside,y:p.above,z:p.along}})
  const unlike=(a,b)=>a.reduce((sum,p)=>sum+Math.min(...b.map(q=>apart(p,q))),0)/a.length
  const shapes=songs.map(shape)
  let nearest=Infinity
  for(let i=0;i<shapes.length;i++)for(let k=0;k<shapes.length;k++)if(i!==k)nearest=Math.min(nearest,unlike(shapes[i],shapes[k]))
  assert.ok(nearest>1.2,String(nearest))
  assert.ok(unlike(shapes[0],shapes[0].map((_,i)=>shapes[0][(i*7+3)%24]))<1e-9)
  // Two songs put the same swimmer in different places, and the same song always in the same one.
  let moved=0
  for(let id=1;id<25;id++)moved+=Number(apart(placeOf(id,song(1)),placeOf(id,song(2)))>2)
  assert.ok(moved>=18,String(moved))
  assert.deepEqual(companyPlace(7,songNumber(song(9)),1),companyPlace(7,songNumber(song(9)),1))
  // A new song re-forms the company within a few seconds.
  const next=swim([[10,heard(1,song(1))],[5,heard(1,song(2))]])
  assert.equal(atPlace(next,song(2)),SCHOOL-1)
})

test("an arrangement that does not say how full the song is leaves the school to wander as it did",()=>{
  // Without the measure the followed body's speed reaches no other swimmer: the school is the same whatever it is.
  const silent={recording:song(1),drives:{}}
  const slow=swim([[6,silent]],createSwimmers,{x:0,y:0,z:-1},way), fast=swim([[6,silent]],createSwimmers,way)
  for(let i=1;i<SCHOOL;i++)assert.deepEqual(slow[i],fast[i])
  const unknown={recording:song(1),drives:{"company.presence":{source:null,known:false,value:1}}}
  assert.deepEqual(swim([[6,unknown]]).slice(1),fast.slice(1))
  // With the measure it does.
  assert.notDeepEqual(swim([[6,heard(1)]],createSwimmers,{x:0,y:0,z:-1},way).slice(1),swim([[6,heard(1)]]).slice(1))
  // A turn of the way turns the company with it: the places follow the way the lead is going.
  const turned=swim([[12,heard(1)]],createSwimmers,{x:4.6,y:0,z:0})
  let ahead=0
  for(const b of turned.slice(1))ahead+=Number(b.x>-COMPANY.behind-2.5)
  assert.equal(ahead,SCHOOL-1)
})
