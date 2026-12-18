// A lattice rotated away from the tour. In any direction there are at most
// eight candidate cells inside one spacing. Use a fixed pool, and fade out
// before reassigning a slot. Neither visibility nor steering reads the camera.
window.createBloomField=function(THREE){
  const V=THREE.Vector3, step=38
  const turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(.41,-.61,.32))
  const back=turn.clone().invert(), offset=new V(1,7,-21)
  const grid=new V(), anchor=new V()
  const sites=Array.from({length:12},()=>({
    position:new V(),visible:false,x:Infinity,y:0,z:0,gene:0,size:0,
    radius:0,open:0,answer:0,nectar:0,visits:0
  }))
  const smooth=THREE.MathUtils.smoothstep
  function gene(x,y,z,salt){
    let n=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^salt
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
        s.answer=s.visits=s.open=0
        s.nectar=.35+.38*s.gene
      }
      // The actual flower can stray off the lattice within this fade.
      s.position.set(gene(x,y,z,11)-.5,gene(x,y,z,23)-.5,gene(x,y,z,53)-.5)
        .multiplyScalar(12).add(anchor).sub(origin)
      s.size=s.radius*(1-smooth(distance,27,38))
    }
  }
  function update(origin,pilot,visitor,music,dt,pressure){
    place(origin)
    for(const s of sites){
      if(!s.visible)continue
      if(!dt){s.open=.24;s.answer=s.visits=0;continue}
      const reach=s.size+6
      const near=1-smooth(Math.min(s.position.distanceTo(pilot),s.position.distanceTo(visitor)),s.size*.65,reach)
      const arrival=Math.min(1,pressure(s.position))
      const feed=Math.min(1,s.visits*.24)
      s.visits=0
      const intake=(music.drives?.['bloom.vocalIntake']?.value??0)*(1-s.gene)+(music.drives?.['bloom.lowIntake']?.value??0)*s.gene
      s.nectar=THREE.MathUtils.clamp(s.nectar+dt*((.045+.37*intake)*(1-s.nectar)-feed*.58),0,1)
      // Visitors disturb the bud, the passing shoal draws out its colour.
      const excitation=Math.min(1,arrival*.82+near*.78+feed*.52)
      s.answer+=(excitation-s.answer)*(1-Math.exp(-dt*(excitation>s.answer?10:1.85)))
      const target=Math.min(1,.12+s.nectar*.42+intake*.34+s.answer*.65)
      s.open+=(target-s.open)*(1-Math.exp(-dt*(target>s.open?3.6:1.05)))
    }
  }
  // A small light probe on the swimmer. Keep the vector magnitude as
  // irradiance so crossing between two sources cannot snap the direction.
  function illuminate(position,probe){
    probe.set(0,0,0,0)
    for(const s of sites){
      if(!s.visible || s.size<.1)continue
      const d=s.position.distanceTo(position)
      if(d>=s.size+9)continue
      const power=(1-smooth(d,0,s.size+9))*s.open*(.46+.44*s.answer)*Math.min(1,s.size/2)
      const k=power/Math.max(1,d)
      probe.x+=(s.position.x-position.x)*k
      probe.y+=(s.position.y-position.y)*k
      probe.z+=(s.position.z-position.z)*k
      probe.w+=s.gene*power
    }
  }
  return {sites,update,illuminate}
}
