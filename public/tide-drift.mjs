// A tidepool joins the current ahead of the school. Pick a clear bearing when
// it arrives, then keep its place in world coordinates, even during a turn.
export function createDrift(THREE, camera, seed) {
  const {Vector3,MathUtils}=THREE
  const eye=camera.clone()
  const position=new Vector3(), local=new Vector3(), projected=new Vector3()
  const anchor=new Vector3(), toward=new Vector3(), offset=new Vector3()
  const course=new Vector3(), inverse=new THREE.Quaternion()
  const screen={x:0,y:0,r:0,visible:false}
  let visit=0, born, last, radius=1, span=1, phase=0, off=0
  function update({origin,center,velocity,aim,steering,free,width,height,time}) {
    const dt=last===undefined ? 0 : Math.min(.25,Math.max(0,time-last))
    last=time
    camera.updateMatrixWorld()
    const focal=height*.5*camera.projectionMatrix.elements[5]
    const short=Math.min(width,height)
    if(born===undefined || off>4) {
      born=time
      off=0
      const n=Math.imul(seed+visit++,0x9e3779b1)>>>0
      phase=n/4294967296*2*Math.PI
      // Give a held stroke time to turn before it reaches the glass.
      // It stays on its bearing until it has left the view.
      const depth=Math.max(14,camera.position.distanceTo(center)+13)
      // Find space beside the guide, above the player's controls.
      projected.copy(center).project(camera)
      const side=Math.abs(projected.x)<.16 ? (n>>>31 ? 1 : -1) : -Math.sign(projected.x)
      const dx=side*(.22+.045*Math.sin(phase*3))*short
      const dy=(.132+.036*Math.cos(phase*5))*height
      offset.set(dx*depth/focal,dy*depth/focal,-depth).applyQuaternion(camera.quaternion)
      anchor.copy(origin).add(camera.position).add(offset)
      radius=Math.max(27,Math.min(68,.097*short))*depth/focal
    }
    // Guided travel shares the current. Manual steering closes the gap.
    if(!free && !steering)anchor.addScaledVector(velocity,dt*.82)
    const age=time-born
    position.copy(anchor)
    position.y+=.19*Math.sin(age*1.06+phase)
    position.x+=.24*Math.cos(age*.59+phase)
    local.copy(position).sub(origin)
    const depth=-projected.copy(local).applyMatrix4(camera.matrixWorldInverse).z
    span=radius/.61
    projected.copy(local).project(camera)
    screen.x=(projected.x+1)*width*.5
    screen.y=(1-projected.y)*height*.5
    screen.r=radius*focal/Math.max(.1,depth)
    screen.visible=depth>radius && screen.x>0 && screen.x<width && screen.y>0 && screen.y<height
    off=screen.visible ? 0 : off+dt
    toward.copy(local).sub(center)
    course.copy(toward).applyQuaternion(inverse.copy(aim??camera.quaternion).invert())
    const gap=toward.length()
    // Deliberate inward movement, not a fast tangent at the outer lip.
    return !!steering && gap<Math.min(2.3,radius+.48)
      && toward.dot(velocity)>Math.max(.35,.58*velocity.length())*gap
  }
  function hit(x,y) {
    return screen.visible && Math.hypot(x-screen.x,y-screen.y)<=Math.max(25,screen.r*1.13)
  }
  // Only the eye moves during a tap-to-swim. The guide never changes course
  // and Watch gets its own camera back as soon as this pass is over.
  function lens(amount) {
    if(amount<=0)return camera
    const mix=MathUtils.smoothstep(amount,0,1)
    eye.copy(camera,false)
    const len=camera.position.distanceTo(local)
    const close=radius*camera.projectionMatrix.elements[5]/(.89*Math.min(1,camera.aspect))
    eye.position.lerp(local, mix*Math.max(0,1-close/Math.max(len,.001)))
    eye.lookAt(local)
    eye.quaternion.slerp(camera.quaternion,1-mix)
    eye.updateMatrixWorld()
    return eye
  }
  return {update,hit,lens,position,local,course,screen,get scale(){return span},get age(){return last-born}}
}
