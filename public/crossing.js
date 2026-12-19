// The score owns time. The crossing chooses a place once, before it becomes
// visible. Turning the camera or switching riders cannot drag it around.
window.createCrossing = function(THREE,scene,schoolFocus){
  const V=THREE.Vector3, anchor=new V(), ahead=new V(), lateral=new V()
  const center=new V(), axis=new V()
  const choir=window.makeChoir?.(THREE,scene,schoolFocus)
  const event={center,axis,radius:0,variation:0,age:0,attack:0,brilliance:0,strength:0,presence:0,gather:0,release:0}
  let id=null, lastAge=-Infinity
  const wave=new THREE.Vector4(), color=new THREE.Vector4()
  function place(c,origin,velocity){
    ahead.copy(velocity)
    if(ahead.lengthSq()<.01)ahead.set(0,0,-1)
    ahead.normalize()
    lateral.set(-ahead.z,0,ahead.x)
    if(lateral.lengthSq()<.01)lateral.set(1,0,0)
    lateral.normalize()
    // Region coordinates vary continuously across sector boundaries. A
    // ridge turns migrations side-on, a valley channels them lengthwise.
    const ridge=Math.sin(origin.x*.018+origin.z*.036)*Math.cos(origin.y*.023)
    const v=c.variation+.23*ridge
    event.variation=v-Math.floor(v)
    event.radius=13+7*c.weight+4*c.prominence+2*ridge
    const bank=Math.sin(6.283*v)
    axis.copy(ahead).multiplyScalar(.95-.68*c.brilliance).addScaledVector(lateral,bank*1.4)
    axis.y+=.54*Math.cos(6.283*v)
    axis.normalize()
    // Let the principal swimmer cross in front of the distant architecture.
    if(c.visitor){
      anchor.copy(origin).addScaledVector(ahead,1.5).addScaledVector(velocity,Math.min(2.4,Math.max(0,-c.age)))
      anchor.y+=2
      return
    }
    anchor.copy(origin).addScaledVector(ahead,17+5*c.weight)
      .addScaledVector(velocity,Math.min(2.4,Math.max(-1,-c.age)))
    anchor.addScaledVector(lateral,bank*4)
    anchor.y+=3+2*ridge
  }
  function update(t,music,tier,c,origin,velocity,crowd){
    if(!c){
      id=null
      wave.set(0,0,0,-100)
      color.set(0,0,0,0)
      choir?.(music,tier,null,0,0)
      return
    }
    if(c.id!==id || c.age<lastAge-.1 || music.reset)place(c,origin,velocity)
    id=c.id
    lastAge=c.age
    center.subVectors(anchor,origin)
    event.age=c.age
    event.strength=c.strength
    event.attack=c.attack
    event.brilliance=c.brilliance
    event.gather=c.gather
    event.release=c.release
    const power=c.presence*(.55+.45*c.prominence)
    // Distance from the release in world units, shared by distant places,
    // local swimmers and the rider. Reactions amplify the arriving edge.
    wave.set(center.x,center.y,center.z,c.age*(13+12*c.attack))
    color.set(power*(1+.32*crowd),c.brilliance,c.weight,c.gather*power)
    event.presence=power
    choir?.(music,tier,event,power*c.sails*(c.visitor ? .24 : 1),power*c.vault*(c.visitor ? .66 : 1))
  }
  function pressure(p){
    const delta=wave.w-Math.hypot(p.x-wave.x,p.y-wave.y,p.z-wave.z)
    return color.x*Math.exp(-delta*delta*.089)
  }
  return {update,wave,color,pressure}
}
