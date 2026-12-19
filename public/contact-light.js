// Cast light through the swimmer's open bell or the whale's closed torso.
// Evaluate the ray in the animal's frame so the shadow follows its bank,
// and shade only the surfaces already in the scene.
window.createContactLight = function (THREE, scene) {
  const V=THREE.Vector3, M=THREE.Matrix4, smooth=THREE.MathUtils.smoothstep;
  const vertex=`
    uniform mat4 uContactFromClip;
    varying vec3 vContact;
    void main(){
      contactVertex();
      // Use the final vertex, including the receiver's own swimming motion.
      vContact=(uContactFromClip*gl_Position).xyz;
    }
  `;
  const fragment=`
    varying vec3 vContact;
    uniform vec4 uContactSun, uContactLamp, uContactTint;
    uniform vec3 uContactEye;

    // x is light lost in the thick centre, y is light bent into the lip.
    // An emitter between the surface and the bell cannot cast this shadow.
    vec2 throughBell(vec3 ray, float extent){
      float along=-dot(vContact,ray);
      float reach=smoothstep(.03,.65,along)*smoothstep(.03,.65,extent-along)
        *(1.-smoothstep(3.,9.,along));
      vec3 mid=vContact+ray*along;
      float rr=dot(mid,mid);
      float crown=mid.y+abs(ray.y)*sqrt(max(0.,1.-rr));
      float blur=.08+.042*clamp(along,0.,9.);
      float hem=smoothstep(uContactSun.w-blur,uContactSun.w+blur,crown);
      float inside=1.-smoothstep(.88-blur,1.+blur,rr);
      // Concentrate the refracted colour near the thin hem. A bright
      // complete ring on flat stone reads like a second object.
      float rim=smoothstep(.08,.91,rr);
      float lip=1.-smoothstep(.17,1.22,crown-uContactSun.w);
      return vec2(1.-.8*rim,rim*(.24+.76*lip))*inside*reach*hem;
    }
    vec2 pointThroughBell(vec3 point){
      vec3 ray=point-vContact;
      float d=max(.001,length(ray));
      return throughBell(ray/d,d);
    }
    void main(){
      contactShade();
      // Nine radii of reach, plus room for the soft edge.
      if(uContactTint.w>0. && dot(vContact,vContact)<84.){
        vec2 beam=throughBell(uContactSun.xyz,1000.);
        if(uContactLamp.w>0.) beam=max(beam,pointThroughBell(uContactLamp.xyz)*uContactLamp.w);
        vec2 glass=pointThroughBell(uContactEye);
        vec2 weight=max(beam,glass*vec2(.86,.42))*uContactTint.w;
        vec3 ink=gl_FragColor.rgb;
        gl_FragColor.rgb=ink*(1.-vec3(.77,.69,.53)*weight.x)
          +uContactTint.rgb*(.48+.24*min(ink,vec3(1.)))*weight.y;
      }
    }
  `;

  // Attach once per material, never per crossing. Some landmarks share one
  // uniform table with their corona and dust. Keep that table untouched.
  const surfaces=new Map();
  function surface(mat){
    if(surfaces.has(mat))return surfaces.get(mat);
    const lens={
      uContactFromClip:{value:new M()},uContactSun:{value:new THREE.Vector4()},
      uContactLamp:{value:new THREE.Vector4()},uContactEye:{value:new V()},
      uContactTint:{value:new THREE.Vector4(0,0,0,0)}
    };
    const before=mat.onBeforeCompile, own=Object.hasOwn(mat,"onBeforeCompile");
    function compile(shader,renderer){
      before.call(this,shader,renderer);
      shader.uniforms={...shader.uniforms,...lens};
      shader.vertexShader=shader.vertexShader.replace(/void main\s*\(\s*\)/,"void contactVertex()")+vertex;
      shader.fragmentShader=shader.fragmentShader.replace(/void main\s*\(\s*\)/,"void contactShade()")+fragment;
    }
    function release(){
      lens.uContactTint.value.w=0;
      mat.removeEventListener("dispose",release);
      if(mat.onBeforeCompile===compile){
        if(own)mat.onBeforeCompile=before;
        else delete mat.onBeforeCompile;
        mat.needsUpdate=true;
      }
      surfaces.delete(mat);
    }
    mat.onBeforeCompile=compile;
    mat.addEventListener("dispose",release);
    mat.needsUpdate=true;
    const binding={lens,release};
    surfaces.set(mat,binding);
    return binding;
  }
  function receive(material,source,strength){
    const {lens}=surface(material);
    if(!source||strength<=0)return;
    lens.uContactFromClip.value=source.fromClip;
    lens.uContactSun.value=source.sun;
    lens.uContactLamp.value=source.lamp;
    lens.uContactEye.value=source.eye;
    const tint=source.tint;
    lens.uContactTint.value.set(tint.x,tint.y,tint.z,strength*source.opacity);
  }

  const inverseWorld=new M(),forward=new V(),delta=new V(),ray=new V(),local=new V();
  const amber=new V(1,.39,.12);
  const pool=[];
  function emitter(j,camera,lights,index){
    const {group,bell}=j, u=bell.material.uniforms;
    const radius=group.scale.x*bell.scale.x;
    const depth=delta.subVectors(group.position,camera.position).dot(forward);
    const opacity=(u.visibility?.value??j.range??1)*smooth(depth-camera.near,.9*radius,2.1*radius);
    if(!(radius>0&&opacity>.001))return;
    const e=pool[index]??={fromWorld:new M(),fromClip:new M(),sun:new THREE.Vector4(),
      lamp:new THREE.Vector4(),eye:new V(),tint:new V()};
    e.j=j;e.center=group.position;e.radius=radius;e.opacity=opacity;
    bell.updateWorldMatrix(true,false);
    // Use the rig's actual shoulder and lip weights when available. In
    // the original rig a single stroke approximates both deformations.
    const shape=u.uStroke?.value;
    const stroke=shape?.x??(window.jellyStroke?.(u.uSwim.value-.45)??0)*u.uAmp.value;
    const width=1-.16*stroke;
    e.fromWorld.makeScale(1/width,1,1/width).multiply(inverseWorld.copy(bell.matrixWorld).invert());
    e.fromClip.multiplyMatrices(e.fromWorld,camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    e.eye.copy(camera.position).applyMatrix4(e.fromWorld);
    local.copy(u.uSun.value).transformDirection(e.fromWorld);
    e.sun.set(local.x,local.y,local.z,Math.cos(bell.geometry.parameters.thetaLength)+.1*(shape?.y??stroke));
    e.tint.copy(u.uTint.value).lerp(amber,u.uWarm.value*.72);

    // A nearby lamp supplies a second ray. At a change of nearest lamp
    // let the sun take over, so the shadow doesn't jump across the animal.
    let first=0,second=0,best=-1;
    for(let i=0;i<lights.lamps.length;i++){
      const light=lights.lamps[i];
      if(!(light.w>0))continue;
      const d=delta.copy(light).sub(e.center).length();
      const energy=light.w/(1+.006*d*d)*smooth(d,radius,2*radius)*(1-smooth(d,14,32));
      if(energy>first){second=first;first=energy;best=i;}
      else second=Math.max(second,energy);
    }
    e.light=lights.lamps[best];
    e.lamp.set(0,0,0,0);
    if(best>=0){
      local.copy(e.light).applyMatrix4(e.fromWorld);
      const power=first*smooth(first-second,0,.16);
      e.lamp.set(local.x,local.y,local.z,power);
      e.tint.lerp(lights.hues[best],.37*power);
    }
    e.tint.multiplyScalar(.76+.34*Math.min(1,u.uLevel.value));
    return e;
  }

  // Coarse sphere test only chooses the most relevant neighbour. The shader
  // still checks each actual surface point against the finite ray and hem.
  function crosses(source,radius,direction,limit){
    const along=delta.dot(direction);
    if(along<0||along>limit)return 0;
    const span=source.radius+radius;
    const side2=Math.max(0,delta.lengthSq()-along*along);
    return (1-smooth(side2,0,1.3*span*span))*(1-smooth(along/source.radius,3,9))
      *smooth(along,0,.4*radius)*smooth(limit-along,0,.4*radius);
  }
  function crossing(source,target,camera){
    const r=target.radius;
    delta.subVectors(source.center,target.center);
    if(delta.lengthSq()>(9*source.radius+r)**2)return 0;
    const sun=source.j.bell.material.uniforms.uSun.value;
    let score=0;
    if(sun.lengthSq()>0){
      ray.copy(sun).normalize();
      score=crosses(source,r,ray,Infinity);
    }
    if(source.lamp.w>0){
      ray.copy(source.light).sub(target.center);
      const d=ray.length();
      score=Math.max(score,source.lamp.w*crosses(source,r,ray.normalize(),d));
    }
    ray.subVectors(camera.position,target.center);
    const d=ray.length();
    return Math.max(score,crosses(source,r,ray.normalize(),d))*source.opacity;
  }

  // Only the whale's solid trunk can interrupt sunlight. The far wider
  // culling radius includes its wake, stars and long, flexible flukes.
  const trunk={radius:1,fromClip:new M(),sun:new THREE.Vector4(),
    lamp:new THREE.Vector4(0,0,0,0),eye:new V()};
  const toTrunk=new M(),half=new V();
  let measured=null;
  function whaleShadow(body,pilot,camera,schoolFocus){
    if(!body?.active||!body.node.visible||!pilot||schoolFocus>=1)return 0;
    const rig=body.node.children[0],skin=rig?.children[0];
    if(!rig?.visible||!skin?.visible||!skin.isMesh||!skin.material?.visible)return 0;
    const points=skin.geometry.attributes.position;
    if(!points||points.count<4)return 0;
    if(measured!==points){
      // Sample the length of the skin once. Increasing mesh detail must
      // not stall the first frame in which the visitor is visible.
      const box=new THREE.Box3(),steps=Math.min(points.count-1,512);
      for(let i=0;i<=steps;i++){
        box.expandByPoint(local.fromBufferAttribute(points,Math.round(i*(points.count-1)/steps)));
      }
      // The narrow tail stock at -X is about one half-girth long.
      box.min.x+=(box.max.z-box.min.z)*.5;
      box.getSize(half).multiplyScalar(.5);
      if(half.x<=0||half.y<=0||half.z<=0){measured=null;return 0;}
      measured=points;
      box.getCenter(local).divide(half).negate();
      toTrunk.makeScale(1/half.x,1/half.y,1/half.z).setPosition(local);
    }
    skin.updateWorldMatrix(true,false);
    const minor=half.z*skin.matrixWorld.getMaxScaleOnAxis();
    if(minor<.05)return 0;
    const depth=local.setFromMatrixPosition(skin.matrixWorld).sub(camera.position).dot(forward);
    trunk.opacity=body.exposure.value*(1-schoolFocus)*smooth(depth-minor,2,9);
    if(trunk.opacity<=0)return 0;
    const frame=inverseWorld.copy(skin.matrixWorld).invert().premultiply(toTrunk);
    ray.copy(pilot.j.bell.material.uniforms.uSun.value).transformDirection(frame);
    delta.copy(pilot.center).applyMatrix4(frame).negate();
    const score=crosses(trunk,pilot.radius/minor,ray,Infinity);
    if(!score)return 0;
    trunk.fromClip.multiplyMatrices(frame,camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    // A closed surface has no open hem. Keep the eye and lamp rays off.
    trunk.sun.set(ray.x,ray.y,ray.z,-2);
    trunk.tint=body.hue;
    return score*trunk.opacity;
  }

  let disposed=false;
  function update({camera,focus,landmarks,lights,swimmers,reduced,schoolFocus=0}){
    if(disposed)return;
    for(const {lens} of surfaces.values())lens.uContactTint.value.w=0;
    if(reduced)return;
    forward.set(0,0,-1).applyQuaternion(camera.quaternion);
    let count=0,pilot=null;
    for(const {j,swim} of swimmers){
      if(!swim.active||!j.group.visible||!j.bell?.visible||!j.bell.material.visible)continue;
      const body=emitter(j,camera,lights,count);
      if(!body)continue;
      if(body.j.group===focus)pilot=body;
      count++;
    }
    // Keep the gold and blue of a pass readable as the school takes focus.
    const strength=1-.78*schoolFocus;
    const shadow=whaleShadow(landmarks.find(body=>body.rider?.id==="whale"),pilot,camera,schoolFocus);
    for(let i=0;i<count;i++){
      const target=pool[i],j=target.j;
      let best=target===pilot?shadow:0,next=0,source=best?trunk:null;
      for(let k=0;k<count;k++){
        if(i===k)continue;
        const score=crossing(pool[k],target,camera);
        if(score>best){next=best;best=score;source=pool[k];}
        else next=Math.max(next,score);
      }
      // One caster per surface. At an ambiguous crossing, fade through
      // neutral instead of snapping between unrelated silhouettes.
      const fade=smooth(best-next,0,.24);
      receive(j.bell.material,source,strength*fade*target.opacity*(target===pilot ? .78 : 1));
      for(const part of j.group.children){
        if(part.isMesh&&part.material.uniforms?.uTrail)receive(part.material,target,strength*.86);
      }
    }
    // Windflowers share one instanced mesh. Its final clip coordinates
    // already include each opening petal, bud and trailing filament.
    const petals=scene.children.find(child=>child.name==="windflowers");
    if(petals?.visible&&petals.material?.isShaderMaterial&&petals.material.blending===THREE.NormalBlending){
      receive(petals.material,pilot,strength);
    }
    for(const body of landmarks){
      if(!body.active||!body.node.visible)continue;
      const range=pilot?body.node.position.distanceTo(pilot.center)-body.radius*body.node.scale.x:Infinity;
      const gain=pilot ? strength*body.exposure.value*(1-.75*(body.eclipseLight?.value??0))
        *(1-smooth(range,6*pilot.radius,10*pilot.radius)) : 0;
      body.node.traverse(mesh=>{
        const mat=mesh.material;
        if(mesh.isMesh&&mat?.isShaderMaterial&&mat.blending===THREE.NormalBlending)receive(mat,pilot,gain);
      });
    }
  }
  function dispose(){
    disposed=true;
    for(const binding of surfaces.values())binding.release();
    measured=null;
    pool.length=0;
  }
  return {update,dispose};
};
