// Serialized into the lab page with toString(): keep self-contained, no imports or closures.
export function attributeLight() {
  const {scene, camera, renderer, rt} = window.rig
  const width = rt.width, height = rt.height
  const target = rt.clone()
  const previousTarget = renderer.getRenderTarget()
  const hidden = scene.children.map(child => child.visible)
  const average = (data, i) => (data[i] + data[i + 1] + data[i + 2]) / 3
  const scratch=new Uint8Array(width*height*4)
  const draw = (data) => {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, data)
    return data
  }
  const firstDrawable = object => {
    let found = null
    object.traverseVisible(o => { if (!found && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) found = o })
    return found
  }
  const signature = (object,item) => {
    const material = item && (Array.isArray(item.material) ? item.material[0] : item.material)
    const keys = material?.uniforms ? Object.keys(material.uniforms).slice(0, 8) : [material?.type ?? item?.type ?? object.type]
    let named = null
    object.traverse(o => { if (!named && o !== object && o.name) named = o.name })
    return named ? [...keys, named] : keys
  }
  try {
    const base = draw(new Uint8Array(scratch.length))
    // Re-render the same visible reaction at full power and with its mesh
    // removed. No tick advances. The dome is unchanged between these draws.
    let reaction=null
    const petals=scene.children.find(o=>o.visible && o.material?.vertexShader?.includes("glow=chorus.w"))
    if(petals){
      const chorus=petals.material.uniforms.chorus.value, gain=chorus.w
      try{
        petals.visible=false
        const absent=draw(new Uint8Array(base.length))
        petals.visible=true
        chorus.w=1
        const full=draw(scratch)
        let dimmedLight=0,fullLight=0
        for(let i=0;i<base.length;i+=4){
          dimmedLight+=Math.max(0,average(base,i)-average(absent,i))
          fullLight+=Math.max(0,average(full,i)-average(absent,i))
        }
        reaction={gain,dimmedLight,fullLight}
      }finally{petals.visible=true;chorus.w=gain}
    }
    const brightIndexes = []
    for (let i = 0; i < base.length; i += 4) if (average(base, i) >= 185) brightIndexes.push(i)
    const rows = []
    scene.children.forEach((child, index) => {
      const item = hidden[index] && firstDrawable(child)
      if (!item) return
      child.visible = false
      let loss = 0, removed = 0
      try {
        const data = draw(scratch)
        for (const i of brightIndexes) {
          const before = average(base, i), after = average(data, i)
          if (before > after) loss += before - after
          if (after < 185) removed++
        }
      } finally { child.visible = hidden[index] }
      rows.push({
        index, name: child.name || "", type: child.type, children: child.children.length,
        signature: signature(child,item), vertices:item.geometry?.attributes.position?.count, instances:item.geometry?.instanceCount, loss: loss / 255, removed
      })
    })
    rows.sort((a, b) => b.loss - a.loss)
    return {width, height, reaction, bright: brightIndexes.length, ranked: rows.slice(0, 12)}
  } finally {
    scene.children.forEach((child, index) => { child.visible = hidden[index] })
    renderer.setRenderTarget(previousTarget)
    target.dispose()
  }
}
