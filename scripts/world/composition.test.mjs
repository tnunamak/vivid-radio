import test from "node:test"
import assert from "node:assert/strict"
import {compose,validate,identify,variety,signature,IDENTITIES} from "../../runtime/world/core/composition.mjs"

// The composition contract is pure data, so these tests run no renderer. They
// make claims about plans, never about how a scene looks. Each rule has a
// negative control: a plan broken in exactly that way must be refused, so a
// validator that accepted everything could not pass.
const ids=Object.keys(IDENTITIES)
const SEEDS=300
const dialGrid=[{strangeness:0,grandeur:0,energy:0},{strangeness:1,grandeur:1,energy:1},{},
  {strangeness:1,grandeur:0,energy:1},{strangeness:0,grandeur:1,energy:0}]
const codes=c=>validate(c).map(v=>v.code)
const els=(c,role)=>c.elements.filter(e=>e.role===role)
const rel=(c,type)=>c.relations.filter(r=>r.type===type)
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const seeds=n=>Array.from({length:n},(_,i)=>i)
const edit=(c,f)=>{const m=structuredClone(c);f(m);return m}

test("the same inputs give the same plan, in any order, with no ambient randomness",()=>{
  const random=Math.random, now=Date.now
  Math.random=()=>{throw new Error("ambient randomness")}
  Date.now=()=>{throw new Error("ambient clock")}
  try{
    for(const id of ids)for(const seed of seeds(40)){
      const a=compose(seed,id,{strangeness:.7,energy:.2})
      compose(seed+1,id);compose(seed,ids[0])
      assert.deepEqual(compose(seed,id,{strangeness:.7,energy:.2}),a)
      assert.deepEqual(JSON.parse(JSON.stringify(a)),a)
      assert.ok(Object.isFrozen(a)&&Object.isFrozen(a.elements)&&Object.isFrozen(a.light))
    }
  }finally{Math.random=random;Date.now=now}
  assert.notDeepEqual(compose(1,"hush"),compose(2,"hush"))
  assert.notDeepEqual(compose(1,"hush"),compose(1,"bright-play"))
})

test("bad inputs are refused before anything is composed",()=>{
  assert.throws(()=>compose(1,"nowhere"),/Unknown identity/)
  for(const seed of [1.5,NaN,"3",Infinity])assert.throws(()=>compose(seed,"hush"),/integer/)
  for(const v of [-.1,1.1,NaN,Infinity])assert.throws(()=>compose(1,"hush",{energy:v}),/within 0..1/)
})

test("every plan the composer makes passes every rule, at every dial corner, in every identity",()=>{
  let n=0
  for(const id of ids)for(const seed of seeds(SEEDS))for(const d of dialGrid){
    const c=compose(seed,id,d)
    assert.deepEqual(validate(c),[],id+" "+seed+" "+JSON.stringify(d))
    n++
  }
  assert.equal(n,ids.length*SEEDS*dialGrid.length)
})

// Negative controls. Each finds a real plan that has the feature under test,
// breaks only that, and requires the matching refusal. The unbroken plan must
// be valid first, so a refusal can only come from the break.
const pool=ids.flatMap(id=>seeds(120).map(s=>compose(s,id,{strangeness:1,energy:.8})))
const find=pred=>{const c=pool.find(pred);assert.ok(c,"no plan to break: "+pred);return c}
const planeOf=c=>c.elements.find(e=>e.role==="focus")
const controls=[
  ["focus-count",{},c=>c.elements.push({...planeOf(c),id:"focus2"})],
  ["focus-dominance",{},c=>{els(c,"swarm")[0].weight=planeOf(c).weight}],
  ["attention-budget",{},c=>{planeOf(c).weight*=.5}],
  ["depth-planes",{},c=>c.elements.forEach(e=>{e.depth=planeOf(c).depth})],
  ["witness-missing",{},c=>{c.elements=c.elements.filter(e=>e.role!=="witness")}],
  ["witness-strange",{},c=>{els(c,"witness")[0].scale=1.5}],
  ["witness-far",{},c=>{els(c,"witness")[0].depth+=1}],
  ["element-out-of-class",{},c=>{els(c,"swarm")[0].scale=2}],
  ["inversion-undeclared",{pre:c=>rel(c,"scaleInversion").length},c=>{c.relations=c.relations.filter(r=>r.type!=="scaleInversion")}],
  ["inversion-mismatch",{pre:c=>rel(c,"scaleInversion").length},c=>{rel(c,"scaleInversion")[0].decades+=.5}],
  ["inversion-excess",{},c=>{Object.assign(planeOf(c),{kind:"mote",scale:2.8})}],
  ["containment-not-hollow",{pre:c=>rel(c,"containment").length},c=>{els(c,"host")[0].kind="monolith"}],
  ["containment-excess",{pre:c=>rel(c,"containment").length},c=>{els(c,"host")[0].scale=-5}],
  ["containment-lost",{pre:c=>rel(c,"containment").length},c=>{els(c,"host")[0].scale=planeOf(c).scale+3}],
  ["containment-sealed",{pre:c=>rel(c,"containment").some(r=>r.overflow>0)},c=>{rel(c,"containment")[0].aperture=.05}],
  ["containment-dangling",{pre:c=>rel(c,"containment").length},c=>{rel(c,"containment")[0].container="nothing"}],
  ["gravity-invisible",{pre:c=>rel(c,"gravity").length},c=>{rel(c,"gravity")[0].bound=[]}],
  ["gravity-parallel",{pre:c=>rel(c,"gravity").length},c=>{rel(c,"gravity")[0].axis=[0,0,1]}],
  ["gravity-faint",{pre:c=>rel(c,"gravity").length},c=>{rel(c,"gravity")[0].strength=.05}],
  ["gravity-indistinct",{pre:c=>rel(c,"gravity").length===2},c=>{rel(c,"gravity")[1].axis=rel(c,"gravity")[0].axis}],
  ["gravity-count",{pre:c=>rel(c,"gravity").length===2},c=>c.relations.push(structuredClone(rel(c,"gravity")[0]))],
  ["fall-ungoverned",{pre:c=>els(c,"swarm").some(s=>s.behavior==="fall")},c=>{c.relations=c.relations.filter(r=>r.type!=="gravity")}],
  ["light-dir",{},c=>{c.light.dir=[0,0,2]}],
  ["light-angle",{},c=>{c.light.dir=[0,0,1]}],  // flat, on the camera axis
  ["key-range",{},c=>{c.light.key=1.5}],
  ["contrast-range",{},c=>{c.light.contrast=1.5}],
  ["white-horizon",{id:"bright-play"},c=>{c.horizon=true}],
  ["shadow-misaligned",{},c=>{els(c,"receiver")[0].direction=c.light.dir}],  // shadow falls toward the light
  ["shadow-distance",{},c=>{els(c,"receiver")[0].distance=40}],
  ["shadow-contrast",{},c=>{els(c,"receiver")[0].contrast=0}],  // no shadow at all
  ["receiver-small",{},c=>{els(c,"receiver")[0].scale=planeOf(c).scale-2}],
  ["receiver-missing",{},c=>{c.elements=c.elements.filter(e=>e.role!=="receiver")}],
  ["negative-range",{},c=>{c.negative.fraction=.99}],
  ["focus-centered",{},c=>{c.negative.focusFrame=[0,0]}],
  ["focus-toward-void",{},c=>{c.negative.focusFrame=c.negative.dir.map(v=>v*.2)}],
  ["focus-faces-away",{},c=>{c.negative.focusFacing=c.negative.dir.map(v=>-v)}],
  ["swarm-count",{},c=>{c.elements=c.elements.filter(e=>e.role!=="swarm")}],
  ["swarm-duplicate",{},c=>c.elements.push({...els(c,"swarm")[0],id:"swarm9"})],
  ["swarm-behavior",{id:"hush"},c=>{els(c,"swarm")[0].behavior="scatter"}],  // not in hush's palette
  ["swarm-speed",{},c=>{els(c,"swarm")[0].speed=5}],
  ["swarm-uncoupled",{},c=>els(c,"swarm").forEach((s,i)=>{s.behavior=i?"stream":"drift"})],
  ["focus-kind",{id:"hush"},c=>{planeOf(c).kind="vault"}],  // not in hush's palette
  ["focus-scale",{},c=>{planeOf(c).scale=9}],
  ["kind-unknown",{},c=>{planeOf(c).kind="blob"}],
  ["light-roll",{id:"bright-play"},c=>{c.light.dir[1]*=-1}],  // white lit from below
  ["softness-range",{},c=>{c.light.softness=2}],
  ["containment-mismatch",{pre:c=>rel(c,"containment").length},c=>{c.elements=c.elements.filter(e=>e.role!=="host")}],
  ["identity-unknown",{},c=>{c.identity="nowhere"}],
]
for(const [code,{pre=()=>true,id},mutate] of controls)
  test("refuses "+code,()=>{
    const base=find(c=>(!id||c.identity===id)&&pre(c))
    assert.deepEqual(codes(base),[])
    assert.ok(codes(edit(base,mutate)).includes(code),code+" not refused: "+codes(edit(base,mutate)))
  })

test("refuses combinations that only a different identity would allow",()=>{
  // The same plans are valid under their own name and refused under another's.
  for(const [from,to] of [["bright-play","grand-night"],["grand-night","bright-play"],["hush","strange-dusk"],["strange-dusk","hush"]])
    for(const seed of seeds(40)){
      const c=compose(seed,from)
      assert.ok(codes({...structuredClone(c),identity:to}).includes("key-range"),from+" as "+to)
    }
  // A palette that forbids containment refuses a plan that has one.
  const withHost=find(c=>c.identity==="bright-play"&&rel(c,"containment").length)
  const closed={...IDENTITIES,"bright-play":{...IDENTITIES["bright-play"],containment:0}}
  assert.ok(validate(withHost,closed).some(v=>v.code==="containment-forbidden"))
  const withGravity=find(c=>c.identity==="hush"&&rel(c,"gravity").length)
  const still={...IDENTITIES,hush:{...IDENTITIES.hush,gravity:0}}
  assert.ok(validate(withGravity,still).some(v=>v.code==="gravity-forbidden"))
})

test("a flat copy-pasted scene is refused for many independent reasons",()=>{
  // Everything the user called flat at once: no witness, no receiver, frontal
  // light, a full frame, a centred focus, twin uncoupled swarms, one depth.
  const flat=edit(find(c=>c.identity==="hush"&&els(c,"swarm").length===2),c=>{
    c.elements=c.elements.filter(e=>e.role!=="witness"&&e.role!=="receiver")
    for(const e of c.elements)e.depth=1
    const [a,b]=els(c,"swarm");Object.assign(b,{kind:a.kind,behavior:"drift"});a.behavior="drift"
    c.light.dir=[0,0,1];c.negative.fraction=.02;c.negative.focusFrame=[0,0]
  })
  const found=new Set(codes(flat))
  for(const code of ["witness-missing","receiver-missing","light-angle","depth-planes","negative-range",
    "focus-centered","swarm-duplicate","swarm-uncoupled"])assert.ok(found.has(code),code)
  assert.ok(found.size>=8)
})

// Variety: a seed must change the structure, not just a number.
const varied=v=>v.distinct/v.n>=.6&&v.topShare<=.05
test("seeds change structure inside an identity, and a seed-blind composer is caught",()=>{
  for(const id of ids){
    const v=variety(seeds(SEEDS).map(s=>compose(s,id)))
    assert.ok(varied(v),id+" "+JSON.stringify(v))
    assert.ok(v.behaviors.length>=3,id+" behaviors "+v.behaviors)
  }
  // Control: one seed copied 300 times is the copy-paste failure.
  const copies=variety(seeds(SEEDS).map(()=>compose(7,"hush")))
  assert.equal(copies.distinct,1)
  assert.ok(!varied(copies))
  assert.equal(signature(compose(7,"hush")),signature(compose(7,"hush")))
})

test("swarm count and behavior vary with energy, never beyond the identity's range",()=>{
  for(const id of ids){
    const [lo,hi]=IDENTITIES[id].swarms
    const counts=new Set()
    for(const energy of [0,.25,.5,.75,1])for(const seed of seeds(80))
      counts.add(els(compose(seed,id,{energy}),"swarm").length)
    assert.deepEqual([...counts].sort(),Array.from({length:hi-lo+1},(_,i)=>lo+i),id)
    for(const seed of seeds(80)){
      let last=0
      for(const energy of [0,.25,.5,.75,1]){
        const n=els(compose(seed,id,{energy}),"swarm").length
        assert.ok(n>=last,id+" "+seed+" count fell as energy rose");last=n
      }
    }
  }
})

test("identities are separable by what they plan, and a collapsed palette is caught",()=>{
  let right=0,total=0
  for(const id of ids)for(const seed of seeds(SEEDS))for(const d of dialGrid){
    total++;if(identify(compose(seed,id,d))===id)right++
  }
  assert.ok(right/total>=.99,right+"/"+total)
  // Control: if every identity shared hush's palette, nothing could tell them apart.
  const same=Object.fromEntries(ids.map(id=>[id,IDENTITIES.hush]))
  let hits=0
  for(const id of ids)for(const seed of seeds(100))if(identify(compose(seed,id,{},same),same)===id)hits++
  assert.ok(hits/(ids.length*100)<=.3,String(hits))
})

test("high-key white is seamless, soft and still casts a shadow; the night is dark, hard and sometimes backlit",()=>{
  const all=id=>seeds(SEEDS).flatMap(s=>dialGrid.map(d=>compose(s,id,d)))
  const white=all("bright-play"), night=all("grand-night"), hush=all("hush")
  assert.ok(white.every(c=>c.light.key>=.8&&!c.horizon&&c.light.softness>=.7&&c.light.dir[1]>0))
  assert.ok(white.every(c=>els(c,"receiver")[0].contrast>=.12),"white scenes must keep a shadow")
  assert.ok(white.every(c=>c.negative.fraction>=.45))
  assert.ok(night.every(c=>c.light.key<=.2&&c.light.contrast>=.7&&planeOf(c).scale>=1.8))
  assert.ok(night.filter(c=>c.light.dir[2]<0).length/night.length>.25,"night sometimes backlit")
  assert.ok(white.every(c=>c.light.dir[2]>0),"high key is never backlit")
  const key=cs=>mean(cs.map(c=>c.light.key))
  assert.ok(key(white)>key(hush)&&key(hush)>key(all("strange-dusk"))&&key(all("strange-dusk"))>key(night))
  // Grandeur is a relationship: the night's focus dwarfs its witness far more than the white's.
  const ratio=cs=>mean(cs.map(c=>planeOf(c).scale-els(c,"witness")[0].scale))
  assert.ok(ratio(night)>ratio(white)+1.5)
})

test("continuous inputs move the plan smoothly and in the stated direction",()=>{
  const at=(id,d)=>seeds(SEEDS).map(s=>compose(s,id,d))
  for(const id of ids){
    const inversion=v=>mean(at(id,{strangeness:v}).map(c=>rel(c,"scaleInversion")[0]?.decades??0))
    const a=inversion(0),b=inversion(.5),z=inversion(1)
    assert.ok(a<b&&b<z,id+" inversion "+[a,b,z])
    const empty=v=>mean(at(id,{energy:v}).map(c=>c.negative.fraction))
    assert.ok(empty(0)>empty(.5)&&empty(.5)>empty(1),id+" empty space")
    for(const seed of seeds(60)){
      let last=-Infinity
      for(const grandeur of [0,.2,.4,.6,.8,1]){
        const s=planeOf(compose(seed,id,{grandeur})).scale
        assert.ok(s>last,id+" "+seed+" focus did not grow with grandeur");last=s
      }
    }
  }
  const hosts=v=>at("strange-dusk",{strangeness:v}).filter(c=>rel(c,"containment").length).length
  assert.ok(hosts(0)<hosts(.5)&&hosts(.5)<hosts(1))
  assert.equal(at("hush",{strangeness:1}).filter(c=>rel(c,"containment").length).length,0,"hush forbids containment")
})

test("features are independent: a dial moves only what it names",()=>{
  const lock=c=>({light:c.light,horizon:c.horizon})
  const body=c=>["focus","witness","host"].flatMap(r=>els(c,r)).map(({weight,...e})=>e)
  const swarmShape=c=>els(c,"swarm").map(s=>[s.id,s.kind,s.scale,s.behavior])
  for(const id of ids)for(const seed of seeds(60)){
    const base=compose(seed,id)
    for(const d of [{strangeness:0},{strangeness:1},{grandeur:0},{grandeur:1},{energy:0},{energy:1}])
      assert.deepEqual(lock(compose(seed,id,d)),lock(base),"light moved with "+JSON.stringify(d))
    for(const energy of [0,1])
      assert.deepEqual(body(compose(seed,id,{energy})),body(base),"energy moved the focus")
    for(const d of [{strangeness:0},{strangeness:1},{grandeur:0},{grandeur:1}])
      assert.deepEqual(swarmShape(compose(seed,id,d)),swarmShape(base),"swarms moved with "+JSON.stringify(d))
  }
})

test("the shadow, the focus and the void are coupled to the light and to each other",()=>{
  for(const id of ids)for(const seed of seeds(SEEDS)){
    const c=compose(seed,id),[rc]=els(c,"receiver")
    const d=rc.direction.reduce((s,v,i)=>s+v*c.light.dir[i],0)
    assert.ok(d<-.99,"receiver off the shadow ray "+d)
    // Moving the key light without moving the receiver breaks the plan.
    const moved=edit(c,m=>{m.light.dir=[-m.light.dir[0],m.light.dir[1],m.light.dir[2]]})
    if(Math.abs(c.light.dir[0])>.4)assert.ok(codes(moved).includes("shadow-misaligned"))
    const sum=c.elements.reduce((s,e)=>s+e.weight,0)
    assert.ok(Math.abs(sum-(1-c.negative.fraction))<.01,"attention budget")
  }
})
