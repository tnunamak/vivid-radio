import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"
import {runInNewContext} from "node:vm"
import * as THREE from "three"
import * as model from "../../runtime/world/core/relay.mjs"

const load=(name,fn)=>runInNewContext(readFileSync("public/"+name+".js","utf8")+";"+fn)
const createRelaySchool=load("relay-school","createRelaySchool")
const createSwimmers=load("swimmers","createSwimmers")
const createChase=load("chase","createChase")
const createPilot=load("pilot","createPilot")
const createShoal=runInNewContext(readFileSync("public/shoal.js","utf8")+";window.createShoal",{window:{},createSwimmers})
const beats=[2200,4700,7000,9300,12150,14470,17800,20300,23350,25900,28710]
const sheet={version:1,recording:"9".repeat(64),durationMs:30000,lifts:[],
  hits:{low:{at:beats,strength:beats.map(()=>190)},mid:{at:[],strength:[]}}}
const zero=new THREE.Vector3()

function setup(aspect=390/844,layout="kelp"){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,aspect,.2,220)
  const animals=[1.52,1.05,.72,.58,.64,.5,.56,.44,.48,.4,.44].map((size,i)=>{
    const group=new THREE.Group()
    group.scale.setScalar(size)
    return {id:i?"school:"+(i-1):"lead",j:{group}}
  })
  const attempts=[], control={mode:"play",epoch:0,home:null,star:null,layout}
  const host={mode:()=>control.mode,epoch:()=>control.epoch,layout:()=>control.layout,extend:()=>control.extend,
    current:ms=>control.current?.(ms),tide:()=>control.tide,start:()=>control.start?.(),
    home:()=>control.home,star:()=>control.star,attempt:a=>{attempts.push(a);control.home=control.star=null}}
  const session=createRelaySchool(THREE,scene,animals,model,host)
  const current=scene.getObjectByName("living current")
  const step=(ms,score=sheet,playing=true,still=false)=>session.update(score,ms,playing,still,camera)
  // Model checks use settled receivers. Movement checks below advance the
  // actual bodies and camera themselves before presenting a frame.
  function update(ms,score=sheet,playing=true,still=false){
    const pass=step(ms,score,playing,still)
    if(!pass)return null
    pass.member.j.group.position.set(0,0,0)
    for(const [index,p] of pass.places)animals[index].j.group.position.copy(p)
    camera.position.set(0,1.45,pass.distance)
    camera.updateMatrixWorld()
    session.draw(camera,still)
    return pass
  }
  return {animals,session,control,current,update,step,camera,attempts}
}

test("a frame must present every choice before it can score, including the shorter adjustment",()=>{
  const {session,step,update,attempts,camera,animals}=setup()
  const bell=id=>animals.find(a=>a.id===id).j
  step(1400)
  assert.equal(session.visible(),null)
  assert.ok(!session.press("left","touch",2200),"a simulation tick is not a shown frame")
  for(const hidden of ["outside","swapped","behind","overlap","hidden","faded"]){
    update(1760)
    const cue=session.visible(),a=bell(cue.left.to),b=bell(cue.right.to),p=a.group.position
    if(hidden==="outside")p.x=-32
    if(hidden==="swapped")p.x=-p.x
    if(hidden==="behind")p.z=camera.position.z+2
    if(hidden==="overlap")p.copy(bell(cue.from).group.position).x=-.01
    if(hidden==="hidden")b.group.visible=false
    if(hidden==="faded")a.pickable=false
    session.draw(camera,false)
    assert.equal(session.visible(),null,hidden)
    assert.ok(!session.press("left","touch",2200),hidden)
    b.group.visible=a.pickable=true
  }
  update(2175)
  assert.ok(!session.press("left","touch",2200,140),"a delayed tap during occlusion cannot use a recovered view")
  assert.ok(session.press("left","touch",2200))
  const {places}=update(4100)
  const cue=session.visible(), far=cue.left.reach==="far"?cue.left:cue.right
  const other=Array.from(places.keys()).map(i=>animals[i]).find(a=>a.id!==cue.left.to&&a.id!==cue.right.to)
  other.j.group.position.copy(bell(far.to).group.position)
  session.draw(camera,false)
  assert.ok(!session.press("right","key",4700))
  assert.equal(attempts.length,1)
  update(4560)
  assert.ok(session.press("right","key",4700))
})

test("changing course invalidates the old view even when the same two swimmers are offered",()=>{
  const {control,session,update,attempts}=setup()
  update(4160)
  const before=session.visible()
  control.tide=true
  assert.equal(session.visible(),null)
  assert.ok(!session.press("right","key",4700))
  update(4520)
  assert.deepEqual(session.visible(),before)
  assert.ok(!session.press("right","key",4700,250))
  assert.ok(session.press("right","key",4700))
  assert.equal(attempts.length,1)
})

test("practice recalls the actual swimmer, heading and trim from the chosen start, once per reset",()=>{
  const {control,session,update}=setup()
  const plan=model.relay(sheet,control.layout,true)
  const first=plan.cue(plan.initial,2200), side=first.left.reach==="far"?"left":"right"
  const start=plan.trim(plan.press(plan.initial,2200,side,"key","play"),false)
  let reads=0
  Object.assign(control,{mode:"practice",start:()=>{reads++;return start},tide:true,extend:false})
  update(4000)
  const opening=plan.cue(start,4100)
  assert.deepEqual(session.visible(),opening)
  for(const t of [4050,4120,4230])update(t)
  assert.equal(reads,1)
  assert.ok(session.press("left","key",4700))
  assert.notEqual(update(4930).member.id,start.carrier)
  control.epoch++
  update(4000)
  assert.deepEqual(session.visible(),opening)
  assert.equal(reads,2)
  update(4100,{...sheet,recording:"a".repeat(64)})
  assert.equal(session.visible().from,"lead")
  control.mode="play"
  update(4230)
  assert.equal(session.visible().from,"lead")
  assert.equal(reads,3)
})

test("before a decision a longer gap sends only the long receiver higher and deeper",()=>{
  const at=[2250,3000,4200]
  for(const aspect of [320/820,1,16/9]){
    const forks=at.map(time=>{
      const {control,session,update,animals}=setup(aspect)
      control.tide=true
      const pose=update(time-900,{...sheet,hits:{...sheet.hits,low:{at:[time],strength:[220]}}})
      const cue=session.visible()
      const point=path=>pose.places.get(animals.findIndex(({id})=>id===path.to))
      const far=cue.left.reach==="far"?"left":"right"
      return {far:point(cue[far]),near:point(cue[far==="left"?"right":"left"])}
    })
    for(let i=1;i<forks.length;i++){
      const a=forks[i-1],b=forks[i]
      assert.deepEqual(a.near,b.near)
      assert.ok(b.far.z<a.far.z-1)
      assert.ok(b.far.y>a.far.y+.7)
      assert.ok(Math.abs(b.far.x)>Math.abs(a.far.x))
    }
  }
})

test("a returning large bell clears the wave preview on a phone",()=>{
  const {control,session,update,camera,animals}=setup(360/740,"same-school")
  const times=[2000,4840,7540,10190]
  const recording={...sheet,hits:{...sheet.hits,low:{at:times,strength:times.map(()=>190)}}}
  control.tide=true
  for(const [i,wish] of ["near","far","far"].entries()){
    update(times[i],recording)
    const cue=session.visible(),side=cue.left.reach===wish?"left":"right"
    if(i===2){
      assert.equal(cue[side].to,"lead")
      const bell=animals[0].j.group
      const top=bell.position.clone().add(new THREE.Vector3(0,bell.scale.x,0)).project(camera)
      assert.ok((1-top.y)*370>166,"the gold bell obscures the last wave")
    }
    assert.ok(session.press(side,"touch",times[i]+90))
  }
})

test("the hand steers in the plane of the water on heard time, with no uncommanded descent",()=>{
  const {control,camera,update}=setup()
  const sampled=[]
  control.current=ms=>{sampled.push(ms);return {x:.76,y:0,drive:.6}}
  camera.rotation.set(-.7,.3,.04,"YXZ")
  const pass=update(1900), right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion)
  assert.deepEqual(sampled,[1900])
  assert.ok(pass.current.dot(right)>4)
  assert.equal(pass.current.y,0)
  assert.equal(update(1950,sheet,true,true).current,null)
  assert.equal(update(1950,sheet,false).current,null)
  assert.deepEqual(sampled,[1900])
  for(const value of [null,{x:NaN,y:0,drive:1},{x:0,y:Infinity,drive:0},{x:0,y:0,drive:0}]){
    control.current=()=>value
    assert.equal(update(2000).current,null)
  }
  control.current=()=>({x:30,y:-30,drive:30})
  assert.ok(update(2050).current.length()<10)
})

test("the body turns, moves and leads the camera through the same water in both hands",()=>{
  function swim(sign){
    const {step:update,camera,animals,control}=setup()
    const flight=createPilot(THREE), chase=createChase(THREE,camera,()=>{})
    const shoal=createShoal(THREE,animals,createSwimmers,animals[0].j)
    const command={axis:new THREE.Vector3(),aim:new THREE.Quaternion(),thrust:1,radius:1}
    control.current=()=>({x:.78*sign,y:0,drive:.6*Math.abs(sign)})
    const dt=1/60,up=new THREE.Vector3(0,1,0)
    for(let i=0;i<90;i++){
      const t=i*dt,pass=update(Math.round(t*1000)),j=pass.member.j
      const offset=shoal.prepare(j,flight.origin,dt)
      command.current=pass.current
      flight.step(t,dt,.3,command,false)
      shoal.update(flight.origin,flight.velocity,j,t,dt,{},()=>0,null,false,null,false,pass.places,pass.current)
      assert.deepEqual(j.group.position.toArray(),[offset.x,offset.y,offset.z])
      chase.update({t,dt,reduced:false,first:!i,subject:pass.member.id,position:j.group.position,
        size:1.5,velocity:flight.velocity,sight:{point:zero,weight:0},turn:0,free:false,steering:false,
        turning:0,passing:pass,look:{yaw:0,pitch:0,panX:0,panY:0,camDist:12}})
      camera.updateMatrixWorld()
    }
    return {x:flight.origin.x, heading:camera.getWorldDirection(new THREE.Vector3()).x,
      bank:up.applyQuaternion(animals[0].j.group.quaternion).x,travel:flight.distance}
  }
  const left=swim(-1),right=swim(1),rest=swim(0)
  assert.ok(left.x<rest.x-4&&right.x>rest.x+4)
  assert.ok(left.heading<rest.heading-.18&&right.heading>rest.heading+.18)
  assert.ok(left.bank<-.32&&right.bank>.32)
  assert.ok(Math.min(left.travel,right.travel)>rest.travel+3)
})

test("the origin transfer and the contact centre follow the same swimmer on the landing tick",()=>{
  const sim=createSwimmers(2,0), origin=new THREE.Vector3(2,0,-5)
  sim.spawn(0,zero,1)
  sim.spawn(1,{x:6,y:4,z:-3},1)
  sim.prepare(0,origin,1/60)
  const where=sim.prepare(1,origin,1/60)
  assert.ok(origin.clone().add(where).distanceTo(new THREE.Vector3(8,4,-8))<1e-9)
  sim.step(origin,zero,1,1/60,{},()=>0)
  const {x,y,z}=sim.body(1)
  assert.deepEqual([x,y,z],[where.x,where.y,where.z])
})

test("only a deliberate first press on the displayed score reports evidence, even across fast mode changes",()=>{
  const {session,update,control,attempts,current,camera}=setup()
  assert.equal(session.visible(),null)
  assert.equal(update(1400,null),null)
  update(1400)
  const cue=session.visible()
  assert.equal(cue.atMs,2200)
  assert.ok(!session.press("left","touch",4700),"no credit for an accent the person never saw")
  update(1800,sheet,false)
  assert.equal(session.press("left","touch",2200),false)
  update(2100)
  control.epoch++
  assert.equal(session.visible(),null)
  assert.equal(session.press("right","key",2200),false)
  update(2200)
  assert.ok(session.press("left","key",2200))
  assert.ok(!session.press("right","key",2205))
  assert.equal(attempts.length,1)
  assert.equal(attempts[0].input,"key")
  assert.equal(attempts[0].outcome,"precise")
  assert.equal(update(2300).member.id,cue.left.to)
  assert.equal(update(3400).member.id,cue.left.to)
  update(3800)
  assert.equal(session.visible().from,cue.left.to)
  session.draw(camera,false)
  assert.ok(current.visible)
  control.mode="off"
  assert.equal(session.press("right","key",4700),false)
  assert.equal(update(4700),null)
  assert.equal(current.visible,false)
  assert.equal(session.visible(),null)
  control.mode="practice"
  update(4700)
  assert.equal(session.visible().from,"lead")
  assert.ok(session.press("right","pen",4700))
  assert.equal(attempts[1].mode,"practice")
  assert.equal(update(4840).member.id,attempts[1].cue.right.to)
  update(6400,{...sheet,recording:"2".repeat(64)})
  assert.equal(session.visible().from,"lead")
  update(6900)
  session.reset()
  assert.equal(session.press("left","key",7000),false)
  assert.equal(attempts.length,2)
})

test("home and the sought bell are different physical signs, captured before the host clears them",()=>{
  const {session,update,control,current,camera,animals}=setup()
  update(1400)
  const cue=session.visible()
  session.draw(camera,false)
  assert.equal(current.material.uniforms.homeAtSource.value,1)
  control.home=cue.left.to;control.star=cue.right.to
  update(1500)
  session.draw(camera,false)
  const u=current.material.uniforms
  assert.equal(u.channel.value.y,-1)
  assert.equal(u.sought.value,1)
  assert.equal(u.homeAtSource.value,0)
  assert.equal(session.press("left","mouse",2190),true)
  assert.equal(control.home,null)
  const contact=update(2280)
  assert.equal(contact.member.id,cue.left.to)
  assert.equal(contact.contact,true)
  assert.equal(contact.returned,true)
  session.draw(camera,false)
  assert.equal(u.channel.value.y,-1)
  assert.equal(u.sought.value,1)
  assert.equal(u.channel.value.z,-1)
  assert.equal(u.channel.value.w,2)
  assert.ok(session.light(contact.member.j)>session.light(animals[0].j))
  assert.equal(update(2300).returned,false)
  update(3150)
  session.draw(camera,false)
  assert.ok(current.visible,"the carrier keeps the light during the gap")
  assert.equal(u.motion.value.x,2,"both offered currents have subsided")
  assert.equal(u.first.value.w,contact.member.j.group.scale.x)
})

test("the white core crosses the chosen path once, recoils on a miss and rests inside one real bell",()=>{
  for(const [press,won] of [[2110,true],[2200,true],[1660,false]]){
    const {session,update,current,camera}=setup()
    const pose=update(press)
    pose.member.j.group.position.set(1,2,3)
    const u=current.material.uniforms
    session.draw(camera,false)
    assert.equal(u.core.value.x,0)
    const side=session.visible().left.reach==="near"?"left":"right"
    session.press(side,"key",press)
    const at=ms=>{update(ms);session.draw(camera,false);return u.core.value.x}
    assert.ok(at(press+45)>0&&u.core.value.x<1)
    if(won)assert.equal(at(press+90),1)
    else assert.equal(at(press+360),0)
    assert.equal(at(3100),0)
    assert.equal(current.geometry.instanceCount,11)
    assert.equal(current.visible,true)
    session.reset()
    assert.equal(current.visible,false)
  }
})

test("trimming a precise pass changes the reachable bell without pulling one across the screen",()=>{
  const {session,update,control,animals,attempts}=setup()
  update(1400)
  session.press("left","touch",2200)
  update(2350)
  control.home="lead"
  const before=update(4170)
  const cue=session.visible(), long=cue.left.reach==="far"?"left":"right"
  const slots=Array.from(before.places,([index,p])=>[animals[index].id,p.toArray()])
  assert.equal(slots.length,3)
  control.extend=false
  assert.ok(!session.press(long,"touch",4170),"wait for the new fork to appear")
  const after=update(4170)
  const trimmed=session.visible()
  assert.notEqual(trimmed[long].to,cue[long].to)
  assert.deepEqual(Array.from(after.places,([index,p])=>[animals[index].id,p.toArray()]).sort(),slots.sort())
  assert.ok(!session.press(long,"touch",4200,100),"a delayed down on the previous paths cannot select a different one")
  assert.ok(session.press(long,"touch",4700))
  assert.equal(attempts[1].cue[long].to,trimmed[long].to)
  assert.equal(attempts[1].extend,false)
  assert.equal(update(4900).member.id,trimmed[long].to)
})

test("a press changes the next display frame before another physics tick, while the carrier waits for contact",()=>{
  for(const [at,grade] of [[1720,-1],[2110,1],[2200,2]]){
    const {session,update,camera,current,animals}=setup()
    update(at)
    const cue=session.visible()
    const near=cue.left.reach==="near"?"left":"right"
    const target=animals.find(({id})=>id===cue[near].to).j
    const before=session.light(target)
    session.draw(camera,false)
    const channel=current.material.uniforms.channel.value
    assert.equal(channel.w,0)
    assert.ok(session.press(near,"key",at))
    session.draw(camera,false)
    assert.equal(channel.w,grade)
    assert.equal(channel.z,near==="left"?-1:1)
    assert.equal(update(at+1).member.id,"lead")
    if(grade<0)assert.ok(session.light(target)<before)
    else assert.ok(session.light(target)>before)
  }
})

test("early flailing consumes the opportunity, never moving the body or faking a return",()=>{
  const {session,update,control,attempts}=setup()
  update(1100)
  control.home=session.visible().right.to
  for(let ms=1100;ms<3100;ms+=50){
    update(ms)
    session.press("right","touch",ms)
    const body=update(ms)
    assert.equal(body.member.id,"lead")
    assert.ok(!body.contact&&!body.returned)
  }
  assert.equal(attempts.length,1)
  assert.equal(attempts[0].outcome,"miss")
  update(4600)
  assert.equal(session.visible().from,"lead")
  assert.ok(session.press("left","touch",4700))
  assert.equal(update(4810).contact,true)
})

test("a delayed press still belongs to the fork that was shown, never to an unseen or expired one",()=>{
  for(const lag of [293,299,359,408,500]){
    const {session,update,control,attempts}=setup()
    update(1520)
    update(2200+lag)
    assert.ok(session.press("left","touch",2200+lag,lag))
    assert.equal(attempts.at(-1).offsetMs,0)
    assert.equal(attempts.at(-1).outcome,"precise")
    update(4000)
    control.epoch++
    assert.ok(!session.press("right","touch",4700+lag,lag))
    update(4700+lag)
    assert.ok(!session.press("right","touch",4700+lag,lag))
    assert.equal(attempts.length,1)
  }
  const {session,update}=setup()
  update(1200)
  assert.ok(!session.press("left","touch",2701,501))
})

test("a busy display still delivers one physical catch if the first update misses the old fork",()=>{
  for(const reset of [false,true]){
    const {session,update,control,current,camera,attempts}=setup()
    update(1650)
    const cue=session.visible()
    const side=cue.left.reach==="near"?"left":"right"
    control.home=cue[side].to
    update(2350)
    assert.ok(session.press(side,"touch",2900,500))
    assert.equal(attempts[0].atMs,2400)
    assert.equal(attempts[0].outcome,"catch")
    if(reset)control.epoch++
    const result=update(3030)
    assert.equal(result.member.id,reset?"lead":cue[side].to)
    assert.equal(result.contact,!reset)
    assert.equal(result.returned,!reset)
    session.draw(camera,false)
    const u=current.material.uniforms
    assert.equal(u.motion.value.x,2,"a late receipt must not reopen a closed fork")
    assert.equal(u.core.value.y,reset?0:1)
    assert.equal(update(3047).contact,false)
    assert.equal(attempts.length,1)
  }
  const {session,update}=setup()
  update(1550)
  assert.ok(session.press("right","key",2200))
  assert.equal(update(4500).contact,false,"a long interruption must not manufacture a new arrival")
})

for(const tide of [false,true])test("receivers stay separated and inside the picture after long passes on "+(tide?"varying":"fixed")+" reaches",()=>{
  for(const aspect of [320/820,390/844,1,16/9]){
    for(const still of [true,false]){
      const {session,step:update,camera,animals,control}=setup(aspect)
      control.tide=tide
      const sim=createSwimmers(animals.length,0), chase=createChase(THREE,camera,()=>{})
      const pilot=new THREE.Vector3(),velocity=new THREE.Vector3(1.1,.4,-2.7)
      const byId=new Map(animals.map((a,i)=>[a.id,i]))
      animals.forEach((a,i)=>sim.spawn(i,{x:10*Math.sin(i),y:1.6*i,z:-i},a.j.group.scale.x))
      const dt=still?0:1/60
      let cursor=0, checks=0, home=0
      for(let frame=0;frame<60*30;frame++){
        const t=frame/60,ms=Math.round(t*1000), pass=update(ms,sheet,true,still)
        const {member,places}=pass
        sim.prepare(member.index,pilot,dt)
        pilot.addScaledVector(velocity,dt)
        sim.step(pilot,velocity,t,dt,{},()=>0,false,null,places)
        for(let i=0;i<animals.length;i++){
          const b=sim.body(i)
          animals[i].j.group.position.set(b.x,b.y,b.z)
        }
        chase.update({t,dt,reduced:still,first:frame===0,subject:member.id,position:member.j.group.position,
          size:member.j.group.scale.x,velocity,sight:{point:zero,weight:0},turn:0,free:false,steering:false,
          turning:0,passing:pass,look:{yaw:0,pitch:0,panX:0,panY:0,camDist:12}})
        camera.updateMatrixWorld()
        session.draw(camera,still)
        const cue=session.visible()
        if(cue&&Math.abs(cue.atMs-ms)<=cue[cue.left.reach==="near"?"left":"right"].windowMs){
          for(const side of ["left","right"]){
            const a=animals[byId.get(cue[side].to)]
            const p=a.j.group.position.clone().project(camera)
            const direction=side==="left"?-1:1
            const details=JSON.stringify({aspect,still,side,ms,p,id:a.id,tide})
            assert.ok(p.x*direction>.21&&p.x*direction<.84,details)
            assert.ok(p.y>-.04&&p.y<.78,details)
            assert.ok(p.z>-1&&p.z<1,details)
            if(a.id==="lead")home++
          }
          checks++
        }
        if(ms>=beats[cursor]){
          const wish=(cursor%3===0)!==tide?"near":"far"
          session.press(cue.left.reach===wish?"left":"right","touch",ms)
          cursor++
        }
      }
      assert.ok(home>0&&checks>120)
    }
  }
})

// A settled fork was clear even when a hard reversal pushed the outside
// bell through the edge of the display. Start moving before the preview.
// Check both possible long passes, including the one the player can still
// choose by shortening the route. A hidden fork cannot count as a pass.
test("both choices and the alternate stay clear through reversals and late catches",()=>{
  const times=[2050,4350,7290,11330,13440,15880,18500,22550,24800,28360,30700,33480]
  const score={...sheet,durationMs:36000,hits:{...sheet.hits,low:{at:times,strength:times.map(()=>180)}}}
  for(const [aspect,lens,seed] of [[320/820,48,0],[360/740,58,1],[390/844,65,2],[718/452,48,0],[840/360,58,1]]){
    const {camera,animals,session,control,step,attempts}=setup(aspect,"sweep-"+seed)
    camera.fov=lens
    camera.updateProjectionMatrix()
    const sim=createSwimmers(animals.length,0), chase=createChase(THREE,camera,()=>{})
    const origin=new THREE.Vector3(),velocity=new THREE.Vector3()
    const dt=1/60,hand={x:0,y:0,drive:.7},direction=seed%2?1:-1
    control.current=()=>hand
    control.tide=true
    animals.forEach(({j},i)=>sim.spawn(i,{x:Math.sin(i)*(2+i),y:i*.72,z:2-i*1.6},j.group.scale.x))
    let cursor=0,move=1,adjustments=0
    for(let frame=0;frame<60*35&&cursor<times.length;frame++){
      const t=frame*dt,ms=Math.round(t*1000),age=ms-times[cursor]
      if(age>=-870)move=direction*(-1)**cursor
      hand.x+=.115*(move*.73-hand.x)
      hand.y+=.115*(direction*.48*Math.sin(.75*t)-hand.y)
      const pass=step(ms,score), {member,places}=pass
      sim.prepare(member.index,origin,dt)
      velocity.copy(pass.current)
      velocity.z-=3
      origin.addScaledVector(velocity,dt)
      sim.step(origin,velocity,t,dt,{},()=>0,false,null,places)
      animals.forEach(({j},i)=>{
        const b=sim.body(i)
        j.group.position.set(b.x,b.y,b.z)
      })
      chase.update({t,dt,reduced:false,first:frame===0,subject:member.id,position:member.j.group.position,
        size:member.j.group.scale.x,velocity,sight:{point:zero,weight:0},turn:0,free:false,steering:false,
        turning:0,passing:pass,look:{yaw:0,pitch:0,panX:0,panY:0,camDist:12}})
      camera.updateMatrixWorld()
      session.draw(camera,false)
      if(age< -800)continue
      const cue=session.visible()
      assert.equal(cue?.atMs,times[cursor],"lost the fork at "+ms+" on "+aspect)
      const discs=[]
      for(const index of [member.index,...places.keys()]){
        const group=animals[index].j.group,p=group.position.clone().project(camera)
        const rim=group.position.clone().add(new THREE.Vector3(group.scale.x,0,0).applyQuaternion(camera.quaternion)).project(camera)
        const radius=Math.abs(rim.x-p.x)*aspect
        assert.ok((1-Math.abs(p.x))*aspect>radius&&1-Math.abs(p.y)>radius,"a rim crossed the frame")
        for(const d of discs)
          assert.ok(Math.hypot((p.x-d.p.x)*aspect,p.y-d.p.y)>d.radius+radius,"two bells crossed")
        discs.push({p,radius})
      }
      if(places.size===3)adjustments++
      const wish=[2,4].includes(cursor%5)?"near":"far"
      if(age>=(cursor%3===0?(wish==="near"?192:90):0)){
        assert.ok(session.press(cue.left.reach===wish?"left":"right","touch",ms))
        control.extend=(cursor+seed)%4!==2
        cursor++
      }
    }
    assert.ok(adjustments>100)
    assert.equal(attempts.length,times.length)
    assert.ok(attempts.every(e=>e.outcome!=="miss"))
    assert.ok(attempts.some(e=>e.offsetMs>180))
  }
})
