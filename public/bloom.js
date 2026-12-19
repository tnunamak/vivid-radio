// A lattice rotated away from the tour. In any direction there are at most
// eight candidate cells inside one spacing. Use a fixed pool, and fade out
// before reassigning a slot. Neither visibility nor steering reads the camera.
window.createBloomField=function(THREE,worldSeed=17){
  const V=THREE.Vector3, step=38
  const salt=Math.imul(worldSeed^17,0x9e3779b1)
  const turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(.41,-.61,.32))
  const back=turn.clone().invert(), offset=new V(1,7,-21)
  const grid=new V(), anchor=new V(), toBell=new V(), tip=new V()
  // Only a divided crown outlives its slot. Keep the swimmer and direction
  // in world space, never a reference into the moving pool.
  const colonies=new Map()
  const sites=Array.from({length:12},()=>({
    position:new V(),visible:false,x:Infinity,y:0,z:0,gene:0,size:0,
    radius:0,open:0,answer:0,nectar:0,visits:0,
    petals:0,bud:new V(),side:new V(),brush:0,guest:null,bond:null,split:0,approach:0
  }))
  const smooth=THREE.MathUtils.smoothstep
  function gene(x,y,z,trait){
    let n=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^salt^trait
    n=Math.imul(n^(n>>>16),0x7feb352d)
    n=Math.imul(n^(n>>>15),0x846ca68b)
    return ((n^(n>>>16))>>>0)/4294967296
  }
  function place(origin){
    grid.subVectors(origin,offset).applyQuaternion(back).divideScalar(step).floor()
    // Mark retained slots before claiming free ones. This keeps the memory
    // of a visit through sector boundaries and arbitrary changes of course.
    for(const s of sites){
      if(!s.visible)continue
      if(anchor.set(s.x,s.y,s.z).multiplyScalar(step).applyQuaternion(turn).add(offset).distanceToSquared(origin)>=step*step)s.visible=false
    }
    for(let i=0;i<8;i++){
      const x=grid.x+(i&1),y=grid.y+((i>>1)&1),z=grid.z+(i>>2)
      anchor.set(x,y,z).multiplyScalar(step).applyQuaternion(turn).add(offset)
      const distance=anchor.distanceTo(origin)
      if(distance>=step)continue
      let s=sites.find(p=>p.visible && p.x===x && p.y===y && p.z===z)
      if(!s){
        s=sites.find(p=>!p.visible)
        s.x=x;s.y=y;s.z=z;s.visible=true
        s.gene=gene(x,y,z,37)
        s.radius=2.8+3.9*gene(x,y,z,72)
        s.petals=5+Math.floor(7*gene(x,y,z,94))
        s.key=x+","+y+","+z
        s.bond=colonies.get(s.key)??null
        s.brush=s.approach=0;s.guest=null
        s.side.set(0,0,0);s.bud.set(0,0,0)
        if(s.bond)s.bud.copy(s.bond.stem)
        s.answer=s.visits=s.open=0
        s.nectar=.35+.38*s.gene
      }
      // The actual flower can stray off the lattice within this fade.
      s.position.set(gene(x,y,z,11)-.5,gene(x,y,z,23)-.5,gene(x,y,z,53)-.5)
        .multiplyScalar(12).add(anchor).sub(origin)
      s.size=s.radius*(1-smooth(distance,27,38))
    }
  }
  // A glancing pass parts the inner petals on the side the bell touched.
  // They close unless a stroke or a rise lands before the wake dies. A relay
  // catch is itself a scored landing, but must be inside this same crown.
  function divide(s,player,distance,stroke,intake,dt){
    const id=player?.contactId
    const v=player?.velocity, core=.56*s.size+(player?.radius??0)
    // Fan the outer petals into the oncoming current. A projected brush
    // can open the fan, but only the bell itself can leave a wake.
    let fan=0
    if(!s.bond && id!=null && player.exploring && v?.lengthSq()>.01){
      const ahead=Math.min(1.7,-toBell.dot(v)/v.lengthSq())
      if(ahead>0){
        const closest=tip.copy(toBell).addScaledVector(v,ahead).length()
        fan=1-smooth(closest,core-.6,core+1)
      }
    }
    s.approach+=(fan-s.approach)*(1-Math.exp(-dt*7))
    if(!s.bond){
      const touch=id!=null && s.size>.1 && (player.exploring||player.catch) &&
        distance<=core
      if(s.guest!==id)s.brush=0
      if(touch){
        if(!s.brush){
          s.guest=id
          s.side.copy(toBell)
          if(v?.lengthSq()>.01)s.side.projectOnPlane(v)
          // A pass straight through the heart has no preferred side.
          if(s.side.lengthSq()<.01){
            s.side.set(1,0,0)
            if(v?.lengthSq()>.01){
              if(Math.abs(v.x)>.8*v.length())s.side.set(0,1,0)
              s.side.projectOnPlane(v)
            }
          }
          s.side.normalize()
        }
        s.brush=.55
      }else s.brush=Math.max(0,s.brush-dt)
      if(s.brush && (stroke || touch && player.catch)){
        s.bond={swimmer:id,stem:s.side.clone().multiplyScalar(1.72)}
        colonies.set(s.key,s.bond)
        if(colonies.size>64)colonies.delete(colonies.keys().next().value)
      }
    }
    if(s.bond){
      tip.copy(s.bond.stem).multiplyScalar(1+.18*intake)
      if(s.bond.swimmer===id){
        const reach=1-smooth(distance,s.size*.6,s.size+10)
        tip.addScaledVector(toBell,.65*reach/Math.max(1,distance))
      }
    }else{
      if(!s.brush && s.bud.lengthSq()<1e-6){s.bud.set(0,0,0);return}
      tip.copy(s.side).multiplyScalar(s.brush ? .28 : 0)
    }
    s.bud.lerp(tip,1-Math.exp(-dt*(s.bond?3.6:10)))
  }
  function update(origin,pilot,visitor,music,dt,pressure,player){
    place(origin)
    const lead=music.drives?.["soloist.arrive"]
    const note=lead?.source!=null?lead:music.drives?.front
    const rise=music.drives?.["company.rise"]
    const stroke=note?.fresh && note.strength>0 || rise?.fresh && rise.strength>0
    const voice=music.drives?.['bloom.vocalIntake']?.value??0
    const low=music.drives?.['bloom.lowIntake']?.value??0
    for(const s of sites){
      if(!s.visible)continue
      // The daughter reaches for the other part of the song. Both mouths
      // fill the same reservoir that migrating swimmers can empty.
      const intake=voice*(1-s.gene)+low*s.gene
      const other=voice*s.gene+low*(1-s.gene)
      if(music.reset||music.reduced)s.brush=s.approach=0
      else if(dt>0 && music.playing!==false){
        const distance=toBell.subVectors(pilot,s.position).length()
        divide(s,player,distance,stroke,other,dt)
      }
      // The pair shares a fixed centre. As the smaller head extends, the
      // feeding mouth recoils the other way, taking the flock with it.
      s.position.addScaledVector(s.bud,-.3*s.size)
      s.split=s.bond ? smooth(s.bud.length(),.28,1.4) : 0
      if(music.playing===false){s.visits=0;continue}
      if(!dt||music.reduced){
        if(!s.open||music.reset||music.reduced){s.open=.24;s.answer=s.visits=0}
        continue
      }
      const reach=s.size+6
      const near=1-smooth(Math.min(s.position.distanceTo(pilot),s.position.distanceTo(visitor)),s.size*.65,reach)
      const arrival=Math.min(1,pressure(s.position))
      const feed=Math.min(1,s.visits*.24)
      s.visits=0
      const food=intake+s.split*other
      s.nectar=THREE.MathUtils.clamp(s.nectar+dt*((.045+.37*food)*(1-s.nectar)-feed*.58),0,1)
      // Visitors disturb the bud, the passing shoal draws out its colour.
      const excitation=Math.min(1,arrival*.82+near*.78+feed*.52)
      s.answer+=(excitation-s.answer)*(1-Math.exp(-dt*(excitation>s.answer?10:1.85)))
      const target=Math.min(1,.12+s.nectar*.42+intake*.34+s.answer*.65+s.split*.22)
      s.open+=(target-s.open)*(1-Math.exp(-dt*(target>s.open?3.6:1.05)))
    }
  }
  // A small light probe on the swimmer. Keep the vector magnitude as
  // irradiance so crossing between two sources cannot snap the direction.
  function light(s,source,size,share,position,probe){
    const d=source.distanceTo(position)
    if(d>=size+9)return
    const power=(1-smooth(d,0,size+9))*s.open*(.46+.44*s.answer)*Math.min(1,size/2)*share
    const k=power/Math.max(1,d)
    probe.x+=(source.x-position.x)*k
    probe.y+=(source.y-position.y)*k
    probe.z+=(source.z-position.z)*k
    probe.w+=s.gene*power
  }
  function illuminate(position,probe){
    probe.set(0,0,0,0)
    for(const s of sites){
      if(!s.visible || s.size<.1)continue
      const share=.35*s.split
      light(s,s.position,s.size,1-share,position,probe)
      if(share>0){
        tip.copy(s.position).addScaledVector(s.bud,s.size)
        light(s,tip,.72*s.size,share,position,probe)
      }
    }
  }
  return {sites,update,illuminate}
}
