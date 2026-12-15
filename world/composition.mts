// Experimental authoring contract for one scene's composition. Pure data in,
// pure data out: no renderer, clock, DOM or Math.random, and nothing imports
// it yet. It plans RELATIONSHIPS (scale inversion, containment, gravity, one
// focus, empty space, a scale witness, a key light and its shadow receiver)
// and rejects impossible combinations before any renderer exists. A plan is
// not a picture: whether it looks good is only decided by paired viewing.
// See docs/composition.md for what is and is not proven.
export type Range=readonly [number,number]
export type Vec2=readonly [number,number]
export type Vec3=readonly [number,number,number]
// Scale is log10 of size, where 0 is the viewer's own size. Kinds are abstract
// classes a renderer maps to its own forms, never a literal motif.
export type Kind="mote"|"drifter"|"body"|"monolith"|"vault"|"plane"
export type Role="focus"|"witness"|"host"|"receiver"|"swarm"
export type Behavior="drift"|"stream"|"orbit"|"scatter"|"cluster"|"fall"
export type Dials=Readonly<{strangeness:number,grandeur:number,energy:number}>
export type Element=Readonly<{id:string,role:Role,kind:Kind,scale:number,depth:number,weight:number,
  behavior?:Behavior,speed?:number,population?:number,distance?:number,contrast?:number,direction?:Vec3}>
export type Relation=
  |Readonly<{type:"scaleInversion",of:string,decades:number}>
  |Readonly<{type:"containment",container:string,contained:string,overflow:number,aperture:number}>
  |Readonly<{type:"gravity",mode:"uniform"|"toward-focus"|"tangent",axis:Vec3,strength:number,bound:readonly string[]}>
export type Composition=Readonly<{version:1,seed:number,identity:string,dials:Dials,
  light:Readonly<{dir:Vec3,key:number,contrast:number,softness:number}>,horizon:boolean,
  negative:Readonly<{fraction:number,dir:Vec2,focusFrame:Vec2,focusFacing:Vec2}>,
  elements:readonly Element[],relations:readonly Relation[]}>
export type Violation=Readonly<{code:string,detail:string}>

export const KINDS:Readonly<Record<Kind,{scale:Range,hollow:boolean}>>={
  mote:{scale:[-1.2,-.3],hollow:false},drifter:{scale:[-.3,.4],hollow:true},
  body:{scale:[.4,1.2],hollow:true},monolith:{scale:[1.2,2.4],hollow:false},
  vault:{scale:[1.6,2.8],hollow:true},plane:{scale:[.8,3],hollow:false}}
// What a behavior reacts to. Free behaviors ignore everything else.
export const COUPLING:Readonly<Record<Behavior,"free"|"focus"|"light"|"gravity">>={
  drift:"free",stream:"free",orbit:"focus",scatter:"focus",cluster:"light",fall:"gravity"}

// The only hand-authored art: ranges and weights per emotional identity. A
// range is spent by continuous inputs and a seed, so no two scenes coincide.
// Ranges are hypotheses until paired viewing judges them.
export type Identity=Readonly<{
  key:Range,contrast:Range,softness:Range,negative:Range,grand:Range,swarms:Range,speed:Range,shadow:Range,
  lightAngle:Range,lightRoll:Range,horizon:number,maxInversion:number,maxOverflow:number,
  containment:number,gravity:number,focus:Partial<Record<Kind,number>>,behaviors:Partial<Record<Behavior,number>>}>
export type Palettes=Readonly<Record<string,Identity>>
export const IDENTITIES:Palettes={
  // Calm and coherent. Nearest to the Orchard, so the control for "flat".
  hush:{key:[.38,.55],contrast:[.3,.5],softness:[.4,.8],negative:[.25,.4],grand:[.6,1.2],swarms:[1,2],speed:[.05,.3],
    shadow:[.2,.45],lightAngle:[30,100],lightRoll:[20,80],horizon:.5,maxInversion:.5,maxOverflow:0,
    containment:0,gravity:.5,focus:{body:3,drifter:1,monolith:1},behaviors:{drift:3,cluster:2,stream:1}},
  // High key, infinite white, playful: much room, small bodies, many swarms.
  "bright-play":{key:[.8,.95],contrast:[.12,.35],softness:[.7,1],negative:[.45,.7],grand:[.1,.9],swarms:[3,6],speed:[.3,.9],
    shadow:[.12,.4],lightAngle:[25,70],lightRoll:[50,90],horizon:0,maxInversion:1.4,maxOverflow:1.2,
    containment:.8,gravity:.6,focus:{drifter:2,body:2,mote:1,monolith:1},
    behaviors:{scatter:3,orbit:3,stream:2,drift:1,cluster:1}},
  // Grand, nocturnal: a vast low-key presence, few small things, real darkness.
  "grand-night":{key:[.04,.2],contrast:[.7,.95],softness:[.1,.4],negative:[.4,.6],grand:[1.8,2.8],swarms:[1,4],speed:[.02,.25],
    shadow:[.5,.9],lightAngle:[40,160],lightRoll:[10,80],horizon:.7,maxInversion:1.2,maxOverflow:.6,
    containment:.5,gravity:.8,focus:{vault:3,monolith:3,body:1,mote:1},behaviors:{stream:3,orbit:2,drift:2,cluster:1}},
  // Uncanny: impossible containment, two gravities, mixed behaviors, under-light.
  "strange-dusk":{key:[.22,.36],contrast:[.5,.7],softness:[.3,.7],negative:[.2,.38],grand:[.9,1.8],swarms:[2,5],speed:[.1,.6],
    shadow:[.3,.7],lightAngle:[35,120],lightRoll:[-40,50],horizon:.3,maxInversion:1.6,maxOverflow:1.5,
    containment:.8,gravity:.9,focus:{body:2,drifter:2,monolith:2,vault:1,mote:1},
    behaviors:{fall:3,orbit:2,cluster:2,scatter:1,stream:1}}}

const clamp=(x:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const lerp=(r:Range,t:number)=>r[0]+(r[1]-r[0])*t
// A dial moves a value half the way; the seed decides the other half.
const blend=(u:number,dial:number)=>.5*u+.5*dial
const rad=(deg:number)=>deg*Math.PI/180, deg=(r:number)=>r*180/Math.PI
const dot=(a:readonly number[],b:readonly number[])=>a.reduce((s,v,i)=>s+v*b[i]!,0)
const deviation=(kind:Kind,scale:number)=>{const [lo,hi]=KINDS[kind].scale;return scale<lo?lo-scale:scale>hi?scale-hi:0}

// One independent stream per feature: asking for another swarm or changing a
// dial never moves the light, and adding a feature never moves the others.
function stream(seed:number,label:string){
  let h=2166136261^(seed|0)
  for(let i=0;i<label.length;i++)h=Math.imul(h^label.charCodeAt(i),16777619)
  h=Math.imul(h^(h>>>16),2246822507)
  let s=h>>>0
  return ()=>{
    s=(s+0x6d2b79f5)|0
    let x=Math.imul(s^(s>>>15),1|s)
    x^=x+Math.imul(x^(x>>>7),61|x)
    return ((x^(x>>>14))>>>0)/4294967296
  }
}
function pick<K extends string>(u:number,table:Partial<Record<K,number>>,skip:(k:K)=>boolean=()=>false):K|undefined{
  const items=(Object.entries(table) as [K,number][]).filter(([k,w])=>w>0&&!skip(k))
  let t=u*items.reduce((s,[,w])=>s+w,0)
  for(const [k,w] of items){t-=w;if(t<0)return k}
  return items[items.length-1]?.[0]
}
function seal<T>(v:T):T{
  if(typeof v==="number")return (Math.round(v*1e4)/1e4) as T
  if(Array.isArray(v))return Object.freeze(v.map(seal)) as T
  if(v&&typeof v==="object")return Object.freeze(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,seal(x)]))) as T
  return v
}
function readDials(input:Partial<Dials>):Dials{
  const d={strangeness:.5,grandeur:.5,energy:.5,...input}
  for(const [k,v] of Object.entries(d))
    if(!Number.isFinite(v)||v<0||v>1)throw RangeError("Dial "+k+" must be within 0..1")
  return d
}

export function compose(seed:number,identity:string,dials:Partial<Dials>={},palettes:Palettes=IDENTITIES):Composition{
  const p=palettes[identity]
  if(!p)throw RangeError("Unknown identity: "+identity)
  if(!Number.isSafeInteger(seed))throw RangeError("Seed must be an integer")
  const d=readDials(dials), R=(label:string)=>stream(seed,label)

  // Light first. The shadow ray, receiver and swarm coupling derive from it.
  const L=R("light")
  const theta=rad(lerp(p.lightAngle,L())), phi=rad(lerp(p.lightRoll,L())), side=L()<.5?-1:1
  const dir:Vec3=[side*Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta)]
  const light={dir,key:lerp(p.key,L()),contrast:lerp(p.contrast,L()),softness:lerp(p.softness,L())}
  const horizon=L()<p.horizon

  // One focus. Its kind is chosen to land near the scale inversion that the
  // strangeness dial asks for, so the dial is continuous over discrete kinds.
  const F=R("focus"), [fu,fd,fz]=[F(),F(),F()] as [number,number,number]
  const fscale=lerp(p.grand,blend(fu,d.grandeur)), want=lerp([0,p.maxInversion],blend(fd,d.strangeness))
  const cand=(Object.entries(p.focus) as [Kind,number][]).filter(([,w])=>w>0)
    .map(([kind,w])=>({kind,w,dev:deviation(kind,fscale)}))
  if(!cand.length)throw RangeError("Identity "+identity+" has no focus kinds")
  const fit=cand.filter(c=>c.dev<=p.maxInversion+1e-9)
  const score=(c:{dev:number,w:number})=>Math.abs(c.dev-want)-.05*Math.log(c.w)
  const best=[...(fit.length?fit:cand)].sort((a,b)=>score(a)-score(b))[0]!
  const fdepth=lerp([.8,1.6],fz)
  const focus:Element={id:"focus",role:"focus",kind:best.kind,scale:fscale,depth:fdepth,weight:0}
  const relations:Relation[]=[]
  if(best.dev>.05)relations.push({type:"scaleInversion",of:"focus",decades:best.dev})

  // A witness of familiar size keeps the focus's size readable.
  const W=R("witness")
  const witness:Element={id:"witness",role:"witness",kind:"drifter",scale:lerp([-.2,.35],W()),
    depth:fdepth+lerp([-.1,.1],W()),weight:0}

  // Containment: the focus sits inside a hollow thing, possibly smaller than it.
  const H=R("host"), [hin,hover,hap]=[H(),H(),H()] as [number,number,number]
  const elements:Element[]=[focus,witness]
  if(hin<Math.min(1,p.containment*(.25+1.5*d.strangeness))){
    const target=lerp([-.4,p.maxOverflow],blend(hover,d.strangeness))
    const hosts=(Object.keys(KINDS) as Kind[]).filter(k=>KINDS[k].hollow).map(kind=>{
      const [lo,hi]=KINDS[kind].scale, scale=clamp(fscale-target,lo,hi)
      return {kind,scale,overflow:fscale-scale}
    }).filter(h=>h.overflow<=p.maxOverflow+1e-9&&h.overflow>=-1.5)
      .sort((a,b)=>Math.abs(a.overflow-target)-Math.abs(b.overflow-target))
    const h=hosts[0]
    if(h){
      elements.push({id:"host",role:"host",kind:h.kind,scale:h.scale,depth:fdepth-.1,weight:0})
      relations.push({type:"containment",container:"host",contained:"focus",overflow:h.overflow,aperture:lerp([.3,.8],hap)})
    }
  }

  // The key light's shadow must land on something big enough to catch it.
  const S=R("shadow"), [sk,sd,sc,sz]=[S(),S(),S(),S()] as [number,number,number,number]
  const need=Math.min(fscale+.4,KINDS.plane.scale[1])
  const kinds:Partial<Record<Kind,number>>={plane:2,body:1,monolith:1,vault:1}
  const rk=pick(sk,kinds,k=>KINDS[k].scale[1]<need)??"plane"
  elements.push({id:"receiver",role:"receiver",kind:rk,scale:Math.max(KINDS[rk].scale[0],need),
    depth:fdepth+lerp([.35,.55],sz),weight:0,distance:lerp([.8,6],sd),contrast:lerp(p.shadow,sc),
    direction:[-dir[0],-dir[1],-dir[2]]})

  // Swarms: count, kinds, behaviors and speeds vary; no two are alike.
  const C=R("swarms"), count=Math.round(lerp(p.swarms,blend(C(),d.energy)))
  const swarms:Element[]=[], used=new Set<string>()
  for(let i=0;i<count;i++){
    const [uk,ub,us,up,uv,ud]=[C(),C(),C(),C(),C(),C()] as [number,number,number,number,number,number]
    const kind:Kind=uk<.6?"mote":"drifter"
    const behavior=pick(ub,p.behaviors,b=>used.has(b+"/"+kind))
    if(!behavior)continue
    used.add(behavior+"/"+kind)
    swarms.push({id:"swarm"+i,role:"swarm",kind,scale:lerp(KINDS[kind].scale,us),behavior,
      population:lerp([1,4],blend(up,d.energy)),speed:lerp(p.speed,blend(uv,d.energy)),
      depth:fdepth+(i%2?lerp([.65,1],ud):-lerp([.45,.8],ud)),weight:0})
  }
  // Coupled: at least one swarm answers to the focus, the light or gravity.
  const first=swarms[0]
  if(first&&swarms.every(s=>COUPLING[s.behavior!]==="free")){
    const b=(Object.entries(p.behaviors) as [Behavior,number][]).filter(([k,w])=>w>0&&COUPLING[k]!=="free")
      .sort((a,b)=>b[1]-a[1])[0]?.[0]
    if(b)swarms[0]={...first,behavior:b}
  }

  // Gravity fields exist only to move something: each binds a swarm.
  const G=R("gravity")
  let fields=(G()<p.gravity?1:0)+(G()<p.gravity*.4?1:0)
  if(swarms.some(s=>s.behavior==="fall"))fields=Math.max(1,fields)
  fields=Math.min(fields,swarms.length)
  const phi0=G()*2*Math.PI, spread=lerp([rad(100),rad(260)],G())
  for(let k=0;k<fields;k++){
    const z=(G()-.5), c=Math.sqrt(1-z*z), a=phi0+k*spread
    const mode=pick(G(),{uniform:2,"toward-focus":2,tangent:1} as const)!
    const bound=swarms.filter((s,i)=>(k===0&&s.behavior==="fall")||i===k).map(s=>s.id)
    relations.push({type:"gravity",mode,axis:[c*Math.cos(a),c*Math.sin(a),z],strength:lerp([.2,.9],G()),bound})
  }
  elements.push(...swarms)

  // Negative space is a budget: attention is what the empty fraction leaves.
  const N=R("negative"), [nf,na,nr,no]=[N(),N(),N(),N()] as [number,number,number,number]
  const fraction=lerp(p.negative,blend(nf,1-d.energy)), ang=na*2*Math.PI, face=ang+(nr-.5)*1.4
  const ndir:Vec2=[Math.cos(ang),Math.sin(ang)], off=lerp([.1,.3],no)
  const raw=elements.map(e=>e===focus?0:e.role==="witness"?.22:e.role==="host"?.3:e.role==="receiver"?.18
    :.12+.2/Math.sqrt(Math.max(1,swarms.length)))
  const fraw=1.7*Math.max(...raw), total=fraw+raw.reduce((s,v)=>s+v,0)
  const weighted=elements.map((e,i)=>({...e,weight:(e===focus?fraw:raw[i]!)/total*(1-fraction)}))

  return seal({version:1,seed,identity,dials:d,light,horizon,
    negative:{fraction,dir:ndir,focusFrame:[-ndir[0]*off,-ndir[1]*off] as Vec2,focusFacing:[Math.cos(face),Math.sin(face)] as Vec2},
    elements:weighted,relations})
}

// Checks a composition from its data alone, so a faulty composer, an edited
// palette or a hand-made scene cannot pass by construction. Empty means valid.
export function validate(c:Composition,palettes:Palettes=IDENTITIES):Violation[]{
  const out:Violation[]=[]
  const bad=(code:string,detail="")=>{out.push({code,detail})}
  const within=(code:string,v:number,r:Range,tol=2e-3)=>{if(!(v>=r[0]-tol&&v<=r[1]+tol))bad(code,v+" outside "+r.join(".."))}
  const p=palettes[c.identity]
  if(!p){bad("identity-unknown",c.identity);return out}
  const els=c.elements, role=(r:Role)=>els.filter(e=>e.role===r)
  const foci=role("focus")
  if(foci.length!==1){bad("focus-count",String(foci.length));return out}
  const f=foci[0]!
  if(f.weight<1.35*Math.max(0,...els.filter(e=>e!==f).map(e=>e.weight)))bad("focus-dominance")
  if(Math.abs(els.reduce((s,e)=>s+e.weight,0)-(1-c.negative.fraction))>.01)bad("attention-budget")
  for(const e of els){
    if(!KINDS[e.kind]){bad("kind-unknown",e.id);continue}
    if(e.role!=="focus"&&deviation(e.kind,e.scale)>1e-3)bad("element-out-of-class",e.id)
  }
  within("focus-scale",f.scale,p.grand)
  if(!((p.focus[f.kind]??0)>0))bad("focus-kind",f.kind)

  // Scale inversion must be declared, honest and bounded.
  const dev=KINDS[f.kind]?deviation(f.kind,f.scale):0
  const inv=c.relations.find(r=>r.type==="scaleInversion")
  if(dev>.05&&!inv)bad("inversion-undeclared",String(dev))
  if(inv&&Math.abs(inv.decades-dev)>.01)bad("inversion-mismatch",inv.decades+" vs "+dev)
  if(dev>p.maxInversion+.01)bad("inversion-excess",String(dev))

  // The witness is familiar-sized and shares the focus's plane.
  const w=role("witness")
  if(w.length!==1)bad("witness-missing",String(w.length))
  else{
    if(w[0]!.kind!=="drifter"||Math.abs(w[0]!.scale)>.5)bad("witness-strange")
    if(Math.abs(w[0]!.depth-f.depth)>.25)bad("witness-far")
  }
  const depths=els.map(e=>e.depth).sort((a,b)=>a-b)
  if(1+depths.filter((v,i)=>i>0&&v-depths[i-1]!>.2).length<3)bad("depth-planes")

  // Containment may defy size, but only through a hollow, open container.
  const cont=c.relations.filter(r=>r.type==="containment")
  if(role("host").length!==cont.length)bad("containment-mismatch")
  if(cont.length&&p.containment===0)bad("containment-forbidden")
  for(const r of cont){
    const h=els.find(e=>e.id===r.container), t=els.find(e=>e.id===r.contained)
    if(!h||!t||h.role!=="host"){bad("containment-dangling");continue}
    const overflow=t.scale-h.scale
    if(!KINDS[h.kind].hollow)bad("containment-not-hollow",h.kind)
    if(Math.abs(overflow-r.overflow)>.01)bad("containment-mismatch")
    if(overflow>p.maxOverflow+.01)bad("containment-excess",String(overflow))
    if(overflow<-1.5-.01)bad("containment-lost",String(overflow))
    if(overflow>0&&r.aperture<.25)bad("containment-sealed")
  }

  // Gravity must visibly move something and not point down the view axis.
  const swarms=role("swarm"), grav=c.relations.filter(r=>r.type==="gravity")
  if(grav.length>2)bad("gravity-count")
  if(grav.length&&p.gravity===0)bad("gravity-forbidden")
  for(const g of grav){
    if(g.strength<.15)bad("gravity-faint")
    if(!g.bound.length||g.bound.some(id=>!swarms.some(s=>s.id===id)))bad("gravity-invisible")
    if(Math.abs(g.axis[2])>.85)bad("gravity-parallel")
  }
  if(grav.length===2&&dot(grav[0]!.axis,grav[1]!.axis)>Math.cos(rad(60)))bad("gravity-indistinct")
  for(const s of swarms)if(s.behavior==="fall"&&!grav.some(g=>g.bound.includes(s.id)))bad("fall-ungoverned",s.id)

  // Light: in the identity's key, never flat on the camera axis, seamless if white.
  const [x,y,z]=c.light.dir
  if(Math.abs(Math.hypot(x,y,z)-1)>2e-3)bad("light-dir")
  within("light-angle",deg(Math.acos(clamp(z,-1,1))),p.lightAngle,.5)
  within("light-roll",deg(Math.atan2(y,Math.abs(x))),p.lightRoll,.5)
  within("key-range",c.light.key,p.key)
  within("contrast-range",c.light.contrast,p.contrast)
  within("softness-range",c.light.softness,p.softness)
  if(c.light.key>.75&&c.horizon)bad("white-horizon")

  // Shadow: a receiver on the shadow ray, near enough to read, with real contrast.
  const rc=role("receiver")
  if(rc.length!==1)bad("receiver-missing",String(rc.length))
  else{
    const r=rc[0]!
    if(!r.direction||dot(r.direction,c.light.dir)>-Math.cos(rad(20)))bad("shadow-misaligned")
    within("shadow-distance",r.distance??NaN,[.6,12],0)
    within("shadow-contrast",r.contrast??NaN,p.shadow)
    if(r.scale<f.scale-.3)bad("receiver-small")
  }

  // Negative space: in range, with the focus off-centre and facing into it.
  const n=c.negative
  within("negative-range",n.fraction,p.negative)
  if(Math.hypot(...n.focusFrame)<.08)bad("focus-centered")
  if(dot(n.focusFrame,n.dir)>=0)bad("focus-toward-void")
  if(dot(n.focusFacing,n.dir)<.5)bad("focus-faces-away")

  // Swarms: counted, varied, in the palette, and at least one coupled.
  within("swarm-count",swarms.length,p.swarms,0)
  const seen=new Set<string>()
  for(const s of swarms){
    const key=s.behavior+"/"+s.kind
    if(seen.has(key))bad("swarm-duplicate",key)
    seen.add(key)
    if(!s.behavior||!((p.behaviors[s.behavior]??0)>0))bad("swarm-behavior",s.id)
    within("swarm-speed",s.speed??NaN,p.speed)
  }
  if(swarms.length&&swarms.every(s=>COUPLING[s.behavior!]==="free"))bad("swarm-uncoupled")
  return out
}

// Which identity a composition reads as, by feature distance outside each range.
export function identify(c:Composition,palettes:Palettes=IDENTITIES):string{
  const swarms=c.elements.filter(e=>e.role==="swarm").length
  const f=c.elements.find(e=>e.role==="focus")?.scale??0
  const out=(v:number,r:Range,w:number)=>(v<r[0]?r[0]-v:v>r[1]?v-r[1]:0)/w
  let best="",low=Infinity
  for(const [name,p] of Object.entries(palettes)){
    const s=out(c.light.key,p.key,1)+out(c.light.contrast,p.contrast,1)+out(c.negative.fraction,p.negative,1)
      +out(f,p.grand,3)+out(swarms,p.swarms,6)
    if(s<low){low=s;best=name}
  }
  return best
}

// A coarse structural fingerprint, to ask whether scenes are copies of each other.
export function signature(c:Composition):string{
  const kind=(r:Role)=>c.elements.find(e=>e.role===r)?.kind??"-"
  const rel=[...new Set(c.relations.map(r=>r.type))].sort().join("+")||"none"
  const sw=c.elements.filter(e=>e.role==="swarm").map(e=>e.behavior+":"+e.kind).sort().join(",")
  const [x,y,z]=c.light.dir
  const lit=(x<0?"L":"R")+(y>.5?"hi":y>0?"mid":"lo")+(z<0?"back":"front")
  const void8=Math.round(Math.atan2(c.negative.dir[1],c.negative.dir[0])/(Math.PI/4))
  return [c.identity,kind("focus"),kind("host"),kind("receiver"),rel,sw,lit,void8].join("|")
}

export function variety(list:readonly Composition[]){
  const counts=new Map<string,number>(), swarmCounts=new Map<number,number>(), behaviors=new Set<string>()
  for(const c of list){
    const s=signature(c)
    counts.set(s,(counts.get(s)??0)+1)
    const sw=c.elements.filter(e=>e.role==="swarm")
    swarmCounts.set(sw.length,(swarmCounts.get(sw.length)??0)+1)
    for(const e of sw)behaviors.add(e.behavior!)
  }
  return {n:list.length,distinct:counts.size,topShare:Math.max(0,...counts.values())/Math.max(1,list.length),
    swarmCounts:[...swarmCounts.keys()].sort((a,b)=>a-b),behaviors:[...behaviors].sort()}
}
