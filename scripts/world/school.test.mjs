import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"

// The school once wandered a wide box whatever the song did: two of ten swimmers near the lead on average, with no
// relation to how full the song was. These checks hold the school to the song.
const source=readFileSync("public/swimmers.js","utf8")
const load=text=>vm.runInNewContext(text+";({createSwimmers,companyPlace,songNumber,waterOf,COMPANY,WATER_FADE,WATER_EDGE,WATER_CLEAR})")
const {createSwimmers,companyPlace,songNumber,waterOf,COMPANY,WATER_FADE,WATER_EDGE,WATER_CLEAR}=load(source)

const SCHOOL=25, way={x:0,y:0,z:-4.6}, zero={x:0,y:0,z:0}
const song=n=>n.toString(16).padStart(64,"0")
const heard=(presence,recording=song(1),drive=1)=>({recording,drives:{
  "company.presence":{source:"presence",known:true,value:presence},"company.drive":{source:"song.drive",known:true,value:drive}}})
// A school scattered through its box, with swimmer 0 followed. `plan` is a list of [seconds, music].
// The water moves past at the speed of the pilot, as it does in the sea: `pilot` is how fast the origin travels.
function swim(plan,make=createSwimmers,velocity=way,pilot=velocity){
  const sim=make(SCHOOL,0)
  let seed=7
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  sim.spawn(0,zero,1.5)
  for(let i=1;i<SCHOOL;i++)sim.spawn(i,{x:30*random()-15,y:30*random()-15,z:30*random()-15},.4+.6*random())
  let t=0
  const origin={x:0,y:0,z:0}
  for(const [seconds,music] of plan)for(let i=0;i<seconds*60;i++,t+=1/60){
    origin.x+=pilot.x/60;origin.y+=pilot.y/60;origin.z+=pilot.z/60
    sim.prepare(0,origin,1/60)
    sim.step(origin,velocity,t,1/60,music,()=>.2)
  }
  return Array.from({length:SCHOOL},(_,i)=>({...sim.body(i)}))
}
// The place of a swimmer when the followed body goes straight ahead: x aside, y above, z along the way (ahead is -z).
// Each place is drawn into the clear part of that swimmer's own water.
const placeOf=(id,recording,loose=1)=>{
  const p=companyPlace(id,songNumber(recording),loose), near=Math.min(1,(waterOf({seed:id*2.39996})-WATER_CLEAR)/Math.max(Math.abs(p.aside),Math.abs(p.above),Math.abs(p.along)))
  return {x:p.aside*near,y:p.above*near,z:-p.along*near,joins:p.joins}
}
const shown=b=>{const u=Math.max(0,Math.min(1,(Math.max(Math.abs(b.x),Math.abs(b.y),Math.abs(b.z))-(waterOf(b)-WATER_FADE))/(WATER_FADE-.5)));return 1-u*u*(3-2*u)}
const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const atPlace=(bodies,recording,within=3.2)=>bodies.slice(1).filter(b=>apart(b,placeOf(b.id,recording))<within).length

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
  assert.ok(waiting(load(source.replace("const bound=company===null?wrap:within;","const bound=wrap;")).createSwimmers)>0)
  // The adapter fades a swimmer over the same water the school places it in.
  const adapter=readFileSync("public/shoal.js","utf8")
  assert.ok(adapter.includes("const half=17+5*(b.seed%3);")&&adapter.includes("half-"+WATER_FADE+",half-.5)"))
  for(const seed of [0,1.7,2.39996,40.8])assert.equal(waterOf({seed}),17+5*(seed%3))
  assert.ok(WATER_EDGE>.5&&WATER_EDGE<WATER_FADE&&WATER_CLEAR>=WATER_FADE+WATER_EDGE)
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

test("every place leaves clear water round the lead and lies where a camera behind the lead looks",()=>{
  for(let n=1;n<=40;n++)for(let id=0;id<34;id++){
    const p=companyPlace(id,songNumber(song(n)),1), deep=(COMPANY.back+p.along)/COMPANY.back
    // In the picture of a view that sits behind the lead, the place is clear of the lead and inside the frame.
    assert.ok(Math.hypot(p.aside,p.above)/deep>=COMPANY.clear-1e-9,"song "+n+" swimmer "+id)
    assert.ok(Math.hypot(p.aside/(COMPANY.wide*deep),p.above/(COMPANY.high*deep))<=1+1e-9,"song "+n+" swimmer "+id)
    assert.ok(p.along>=-COMPANY.behind&&p.along<=COMPANY.ahead&&COMPANY.behind<COMPANY.back)
    assert.ok(p.joins>=COMPANY.firstJoins&&p.joins<=COMPANY.lastJoins)
  }
  // A place that kept the same water from the way at every depth hid its swimmer behind the lead: deep in the picture
  // the lead covers more water. This was a fault, found when a tap on such a swimmer chose the lead.
  const hidden=(aside,above,along)=>Math.hypot(aside,above)*COMPANY.back/(COMPANY.back+along)<COMPANY.clear
  assert.ok(hidden(COMPANY.clear,0,COMPANY.ahead))
  // A calm song keeps the same company looser: every place is farther out by the same share.
  const tight=companyPlace(5,songNumber(song(3)),1), loose=companyPlace(5,songNumber(song(3)),1.8)
  for(const k of ["along","aside","above"])assert.ok(Math.abs(loose[k]-1.8*tight[k])<1e-9)
  assert.equal(loose.joins,tight.joins)
  const calm=swim([[12,heard(1,song(1),0)]]), driving=swim([[12,heard(1,song(1),1)]])
  const spread=bodies=>bodies.slice(1).reduce((sum,b)=>sum+Math.hypot(b.x,b.y,b.z),0)/(SCHOOL-1)
  assert.ok(spread(calm)>1.2*spread(driving),spread(calm)+" "+spread(driving))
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
