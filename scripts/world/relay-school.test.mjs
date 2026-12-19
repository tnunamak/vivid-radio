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
    home:()=>control.home,star:()=>control.star,attempt:a=>{attempts.push(a);control.home=control.star=null}}
  const session=createRelaySchool(THREE,scene,animals,model,host)
  const current=scene.getObjectByName("living current")
  const update=(ms,score=sheet,playing=true,still=false)=>session.update(score,ms,playing,still,camera)
  return {animals,session,control,current,update,camera,attempts}
}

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
  assert.equal(current.visible,false)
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

test("receivers stay separated and inside the picture before every legal press, after a long pass too",()=>{
  for(const aspect of [320/820,390/844,1,16/9]){
    for(const still of [true,false]){
      const {session,update,camera,animals}=setup(aspect)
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
        const cue=session.visible()
        if(cue&&Math.abs(cue.atMs-ms)<=cue[cue.left.reach==="near"?"left":"right"].windowMs){
          for(const side of ["left","right"]){
            const a=animals[byId.get(cue[side].to)]
            const p=a.j.group.position.clone().project(camera)
            const direction=side==="left"?-1:1
            const details=JSON.stringify({aspect,still,side,ms,p,id:a.id})
            assert.ok(p.x*direction>.21&&p.x*direction<.84,details)
            assert.ok(p.y>-.04&&p.y<.78,details)
            assert.ok(p.z>-1&&p.z<1,details)
            if(a.id==="lead")home++
          }
          checks++
        }
        if(ms>=beats[cursor]){
          const wish=cursor%3===0?"near":"far"
          session.press(cue.left.reach===wish?"left":"right","touch",ms)
          cursor++
        }
      }
      assert.ok(home>0&&checks>120)
    }
  }
})
