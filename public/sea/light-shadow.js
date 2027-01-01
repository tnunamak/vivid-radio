// Two square pictures of the world from the light's side: a fine one round the lead and a wide one for the far.
// Each keeps, per texel, exp(depth), its square, depth, and its square. Those can be averaged, so a soft shadow is one small copy of the
// picture (a mip) and needs no grain. The further a caster is from what it shades, the smaller the copy, the softer the edge.
const WARP = .55                // exp(WARP * metres). Higher parts near layers better, but the squares must fit a float
const SOFT = .045               // metres of blur per metre between caster and surface
const WIDE = 3.4                // metres: the widest a soft edge gets, and so the smallest copy ever read

export function createShadow({THREE, renderer, camera, water, quality, pace}, scene) {
  const strong = quality.name === "strong", RES = strong ? 1024 : 512
  // Some phones cannot smooth full floats. Half floats hold less, so depth is bent less there and edges leak a little more light
  const fine = renderer.extensions.has("OES_texture_float_linear"), bend = range => fine ? WARP * range : Math.min(WARP * range, 9.6), FROM = fine ? "1." : ".5", LEAST = fine ? "4e-4" : "2e-3"
  const maps = [{half: 16, ahead: 12, up: 60}, {half: 64, ahead: 46, up: 80}].map(o => {
    const target = new THREE.WebGLRenderTarget(RES, RES, {type: fine ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true})
    const range = o.up + o.half * 1.5, cam = new THREE.OrthographicCamera(-o.half, o.half, o.half, -o.half, 0, range)
    cam.layers.set(LAYER); cam.matrixAutoUpdate = false
    const top = Math.ceil(Math.log2(WIDE * RES / (o.half * 2)) - (strong ? 0 : .5)) // the last copy shadeIn can ask for
    return {...o, target, cam, range, top, matrix: new THREE.Matrix4(), drawn: -1, capped: null}
  })
  const own = {uLampNow: {value: new THREE.Color()}, uShadeOn: {value: 1}, uShadeA: {value: maps[0].target.texture}, uShadeB: {value: maps[1].target.texture}, uShadeMA: {value: maps[0].matrix}, uShadeMB: {value: maps[1].matrix}}
  Object.assign(water.uniforms, own)
  const glsl = /* glsl */`
uniform highp sampler2D uShadeA,uShadeB; uniform mat4 uShadeMA,uShadeMB; uniform float uShadeOn,uKeySoft;
float shadeIn(highp sampler2D m,vec3 q,float size,float range,float bend){
  float texel=size/${RES}.,look=log2(.7/texel),n=0.,g=0.;
  for(int i=0;i<${strong ? 7 : 4};i++){ // how far away are the casters round here?
    float a=float(i)*${strong ? "1.0471976" : "2.0943951"}; vec2 o=i==${strong ? 6 : 3}?vec2(0.):vec2(cos(a),sin(a))*1.1/size;
    float d=(q.z-textureLod(m,q.xy+o,look).z)*range,w=clamp(d*2.-.1,0.,1.); n+=w; g+=w*d; }
  // Each small patch answers for itself and the answers are averaged. One wide patch would call everything lit as soon as it
  // holds a single gap, because the depth behind the gap outweighs all the rest: whole steps of a stair then flip at once.
  float r=clamp(g/max(n,1e-3)*${SOFT}*uKeySoft,texel,${WIDE}),lod=max(log2(r/texel)${strong ? "" : "-.5"},0.),t=exp(bend*(q.z-${FROM})),lit=0.; vec2 plain=vec2(0.);
  for(int i=0;i<4;i++){ vec4 mo=textureLod(m,q.xy+(vec2(i&1,i>>1)-.5)*r/size,lod); plain+=mo.zw*.25; float v=max(mo.y-mo.x*mo.x,t*t*${LEAST}),d=t-mo.x; lit+=d<=0.?1.:smoothstep(.18,1.,v/(v+d*d)); }
  // And once by plain depth, over all four together: there a gap counts only for its size. The darker answer is the true one,
  // or a wide soft shadow is lost but for the coarse squares that lie wholly inside it.
  float behind=max(q.z-plain.x,0.),spread=max(plain.y-plain.x*plain.x,${fine ? "1e-5" : "1e-3"});
  return min(lit*.25,smoothstep(.18,1.,spread/(spread+behind*behind)));
}
float seaShadeAir(vec3 p){ // the same for a point in the open medium, in one look: for light shafts and haze
  vec3 b=(uShadeMB*vec4(p,1.)).xyz; vec2 f=abs(b.xy-.5)*2.; vec2 mo=textureLod(uShadeB,b.xy,${strong ? "2.5" : "1.5"}).xy;
  float t=exp(${bend(maps[1].range).toFixed(2)}*(b.z-${FROM})),d=t-mo.x,v=max(mo.y-mo.x*mo.x,t*t*1e-3);
  return d<=0.||uShadeOn<.5?1.:mix(1.,smoothstep(.15,1.,v/(v+d*d)),smoothstep(.98,.8,max(f.x,f.y)));
}
// The lead is a lamp. The ground lies ten to thirty metres behind it, and a true lamp would light all of that evenly or not at all.
// So the way along the line of sight counts for little: its pool lies round the lead on whatever is behind, and slides over it.
uniform mediump vec3 uLampNow;
mediump vec3 seaLamp(vec3 p,vec3 N){
  vec3 h=uHeroPos-p,e=cameraPosition-p; float r2=dot(h,h),a=dot(h,e); mediump float d=(r2-a*a/dot(e,e)*.997)*.12,wrap=max(dot(N,h)*inversesqrt(r2)*.95+.05,0.);
  return uLampNow*(wrap*wrap*(d+.042)/((d+.35)*(1.+d*d))); // least right behind the lead, or its threads drown in their own light
}
mediump float seaShade(vec3 p,vec3 N){
  if(uShadeOn<.5) return 1.;
  p+=N*(.02+${(32 / RES * 2.2).toFixed(4)}*(1.-clamp(dot(N,uSun),0.,1.))); vec3 a=(uShadeMA*vec4(p+uSun*${strong ? ".05" : ".2"},1.)).xyz,b=(uShadeMB*vec4(p+uSun*.55+N*.1,1.)).xyz; // slack: a swimmer moves on before its picture is drawn again
  vec2 e=abs(a.xy-.5)*2.,f=abs(b.xy-.5)*2.;
  float near=smoothstep(.98,.86,max(e.x,e.y)),far=smoothstep(.98,.8,max(f.x,f.y)); mediump float s=1.;
  if(near<1.&&far>0.) s=mix(1.,shadeIn(uShadeB,b,${maps[1].half * 2}.,${maps[1].range.toFixed(1)},${bend(maps[1].range).toFixed(2)}),far);
  if(near>0.) s=mix(s,shadeIn(uShadeA,a,${maps[0].half * 2}.,${maps[0].range.toFixed(1)},${bend(maps[0].range).toFixed(2)}),near);
  return s;
}
`
  if (!water.glsl.includes(water.shadeStub ?? "\0")) throw Error("water.js has no seaShade to replace")
  water.glsl = water.glsl.replace(water.shadeStub, glsl)

  // ---- the same shapes, seen by the light
  const eye = {value: new THREE.Vector3()}, twins = new Map()
  const twin = mat => {
    let t = twins.get(mat); if (t) return t
    const vertexShader = mat.vertexShader.replace(/\bcameraPosition\b/g, "uMainEye").replace(/\}\s*$/, "gl_Position.z=max(gl_Position.z,-gl_Position.w);}") // what is behind the light's own start still casts
    t = new THREE.ShaderMaterial({vertexShader: "uniform vec3 uMainEye;\n" + vertexShader, side: THREE.DoubleSide, defines: {...(mat.userData.shadowDefines ?? mat.defines), CASTS: 1}, uniforms: {...mat.uniforms, uMainEye: eye, uWarp: warp},
      fragmentShader: "uniform float uWarp; void main(){float z=gl_FragCoord.z,t=exp(uWarp*(z-FROM)); gl_FragColor=vec4(t,t*t,z,z*z);}".replace("FROM", FROM)})
    twins.set(mat, t); return t
  }
  const warp = {value: 1}, casters = [], away = new THREE.Vector3(), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), at = new THREE.Vector3(), white = new THREE.Color(1, 1, 1), was = new THREE.Color()
  const casts = (mesh, lead) => { const m = mesh.material; return m?.isShaderMaterial && m.depthWrite && m.side !== THREE.BackSide && (!m.transparent || lead) && mesh.userData.shadow !== false && !(m.uniforms.uScales && !m.defines?.SCHOOL) } // single small fish are too slight to be worth their triangles
  const gather = (o, lead) => { if (!o.visible && !(o.userData.casting > 0)) return; lead = lead || o.userData.lead; if (o.isMesh && o.layers.mask && casts(o, lead)) casters.push(o); for (const c of o.children) gather(c, lead) }
  // A thing with userData.sift(sees, wide, camera) answers with what of it to draw: true, false, or a number
  // of copies. Do not cull at the light's near plane: the caster shader clamps to it.
  let looking = null; const sees = (at, radius) => { const {half, range} = looking; z.subVectors(at, lightAt); return Math.abs(z.dot(lightX)) <= half + radius && Math.abs(z.dot(lightY)) <= half + radius && z.dot(lightZ) >= -range - radius }
  const lightAt = new THREE.Vector3(), lightX = new THREE.Vector3(), lightY = new THREE.Vector3(), lightZ = new THREE.Vector3()
  const aim = map => { // moves only in whole steps of its coarsest copy, so nothing crawls as the camera travels
    const size = map.half * 2, step = size / RES * 32, {cam} = map
    z.copy(water.uniforms.uSun.value).normalize(); x.set(1, 0, 0).addScaledVector(z, -z.x).normalize(); y.crossVectors(z, x)
    camera.getWorldDirection(away); at.copy(camera.position).addScaledVector(away, map.ahead)
    const a = Math.round(at.dot(x) / step) * step, b = Math.round(at.dot(y) / step) * step, c = Math.round(at.dot(z) / step) * step + map.up
    cam.matrix.makeBasis(x, y, z).setPosition(x.x * a + y.x * b + z.x * c, x.y * a + y.y * b + z.y * c, x.z * a + y.z * b + z.z * c)
    cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert()
  }
  // Does a thing this big, here, darken anything the lens sees? Its shadow is followed down the light.
  const sight = new THREE.Matrix4(), lens = new THREE.Frustum(), ball = new THREE.Sphere()
  water.throwsInto = (at, radius) => { if (at.distanceTo(camera.position) > radius + 90) return false; lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.radius = radius; ball.center.copy(at)
    for (let gone = 0; gone < 60; gone += radius) { ball.center.addScaledVector(water.uniforms.uSun.value, -radius); if (ball.center.distanceTo(camera.position) < radius + 62 && lens.intersectsSphere(ball)) return true } return false }
  const reset = () => { for (const map of maps) map.drawn = -1 }
  renderer.domElement.addEventListener("webglcontextrestored", reset)
  const gl = renderer.getContext(), depthAttachment = [gl.DEPTH_ATTACHMENT]
  const renderMoments = (map, clearColour, clearDepth) => {
    const {target, cam} = map
    renderer.setRenderTarget(target)
    if (clearColour || clearDepth) renderer.clear(clearColour, clearDepth, false) // render() normally clears both
    // The depth is finished when the casters are drawn. Discard it before making the mips, which
    // can end the tile pass and force a store. This is the same mip generation Three does at render end.
    const texture = target.texture
    texture.generateMipmaps = false
    try { renderer.render(scene, cam) } finally { texture.generateMipmaps = true }
    gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, depthAttachment)
    const made = renderer.properties.get(texture).__webglTexture
    renderer.state.bindTexture(gl.TEXTURE_2D, made)
    // Each smaller copy is a pass for the card, so none is made that no shader reads. A restored context makes a new texture
    if (map.capped !== made) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, map.top); map.capped = made }
    gl.generateMipmap(gl.TEXTURE_2D)
    renderer.state.unbindTexture()
  }
  return {
    own, maps, casters,
    twinned() { // everything that throws a shadow, the hidden shapes too, with the shaders for it
      const all = new THREE.Scene(), of = new Map()
      const find = (o, lead) => { lead = lead || o.userData.lead; if (o.isMesh && casts(o, lead)) { const t = new THREE.Mesh(o.geometry, twin(o.material)); all.add(t); of.set(o, t) } for (const c of o.children) find(c, lead) }
      find(scene, false); return {all, map: maps[0], of}
    },
    warm() { // build every shader now, so that a new arrival never stalls the film
      const {all, map} = this.twinned(), target = renderer.getRenderTarget()
      renderer.setRenderTarget(map.target); renderer.compile(all, map.cam); renderer.setRenderTarget(target)
    },
    draw(frame) {
      const pictures = maps.some(m => m.drawn < 0) ? 3 : pace.shadows(frame.n, maps[0].drawn, maps[1].drawn)
      if (!pictures) return
      eye.value.copy(camera.position); casters.length = 0
      for (const o of scene.children) gather(o, false)
      const kept = casters.map(m => [m.material, m.visible, m.layers.mask, m.geometry, m.geometry.instanceCount])
      const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.getClearColor(was)
      const clearColour = !renderer.autoClear || !renderer.autoClearColor, clearDepth = !renderer.autoClear || !renderer.autoClearDepth
      renderer.setClearColor(white, 1)
      try {
        for (let i = 0; i < maps.length; i++) {
          if (!(pictures & (1 << i))) continue
          const map = maps[i]; aim(map); warp.value = bend(map.range); looking = map
          lightAt.setFromMatrixPosition(map.cam.matrixWorld); lightX.setFromMatrixColumn(map.cam.matrixWorld, 0); lightY.setFromMatrixColumn(map.cam.matrixWorld, 1); lightZ.setFromMatrixColumn(map.cam.matrixWorld, 2)
          casters.forEach((m, k) => {
            const [mat, shown, , geo, count] = kept[k], casting = m.userData.casting
            m.material = twin(mat); m.layers.enable(LAYER)
            // A mesh prepared for the light can supply a grid in shadow texels instead of screen pixels.
            m.geometry = m.userData.shadowForm?.(geo, map.half * 2 / RES, sees, i) ?? geo
            const n = m.userData.sift?.(sees, i === 1, map.cam)
            m.visible = n === undefined ? shown || casting > 0 : n !== false && n !== 0
            if (m.geometry.isInstancedBufferGeometry) {
              if (typeof n === "number") m.geometry.instanceCount = n
              else if (typeof casting === "number" && casting > 0) m.geometry.instanceCount = casting
              else if (m.geometry === geo) m.geometry.instanceCount = count
              m.visible = m.visible && m.geometry.instanceCount > 0
            }
          })
          renderMoments(map, clearColour, clearDepth)
          map.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(map.cam.projectionMatrix).multiply(map.cam.matrixWorldInverse)
          map.drawn = frame.n
        }
      } finally {
        casters.forEach((m, i) => {
          const [mat, shown, layers, geo, count] = kept[i]
          m.material = mat; m.visible = shown; m.layers.mask = layers; m.geometry = geo
          if (geo.isInstancedBufferGeometry) geo.instanceCount = count
        })
        renderer.setClearColor(was, alpha); renderer.setRenderTarget(target)
      }
    },
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", reset); for (const m of maps) m.target.dispose(); for (const t of twins.values()) t.dispose() },
  }
}

const LAYER = 7
