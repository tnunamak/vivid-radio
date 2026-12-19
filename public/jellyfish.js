/* One swim cycle, phase in radians -> contraction 0..1. A quick power
   stroke (28% of the cycle) squeezes the bell shut; a slow recovery lets
   it re-open while the body coasts. Pure and smooth (zero slope at both
   ends), shared by the pilot, the school and the visible anatomy. */
const SOLO_OPENING=.10;
function jellyStroke(phase) {
  const u = phase / 6.283185307 - Math.floor(phase / 6.283185307);
  if (u < .28) { const x = Math.sin(u / .28 * 1.5707963); return x * x; }
  return Math.pow(.5 + .5 * Math.cos((u - .28) / .72 * 3.14159265), 1.35);
}

// A rig owns all material state. The school supplies a read-only pose for
// each frame and can reset the wake when a pooled animal changes identity.
function createJellyfish(THREE, scene, sunDir, createTrail) {
  const TPTS = 36, tintVec = new THREE.Color();
  // Build the gel once for each body plan. The profile runs down the
  // outside, rolls round the lip and returns up the inside to the mouth.
  // A single shared vertex closes each pole, including on the coarse mesh.
  const bells = new Map();
  const thetaLength = Math.PI * .64, lip = Math.cos(thetaLength);
  function bellSkin(halo, seed) {
    const kind = Math.abs(Math.round(seed)) % 4;
    const key = kind + (halo ? 4 : 0);
    if (bells.has(key)) return bells.get(key);
    const lobes = [8, 6, 7, 5][kind], dome = [1, .85, 1.09, .93][kind];
    const around = halo ? 96 : 48;
    const counts = halo ? [10, 7, 5, 6, 4] : [6, 5, 3, 4, 2];
    // Cubic segments in (radius, height). The tucked mouth leaves room
    // for the oral arms to attach well inside the chamber.
    const profile = [
      [0,1], [.55,1], [1.01,.75], [.985,.14],
      [.976,-.08], [1.06,lip], [.95,lip],
      [.86,lip], [.866,-.25], [.797,-.037],
      [.68,.33], [.43,.54], [.255,.48],
      [.156,.447], [.138,.27], [0,.27]
    ];
    const open=[], thrust=[], shut=[], tissue=[], strips=[];
    const smooth=THREE.MathUtils.smoothstep;
    let previous=0, attachment=0;
    function ring(r,h,s,pole) {
      const start=open.length/3;
      const inside=smooth(s,1.92,2.52), hem=1-smooth(h,lip,.24);
      const skirt=smooth(r,.18,.93), roof=smooth(h,.02,.86);
      for(let j=0;j<(pole?1:around);j++){
        const a=j*2*Math.PI/around, x=Math.cos(a), z=Math.sin(a);
        const fold=Math.cos(lobes*a+.49*(1-h)+.32*Math.sin(3*a+kind));
        const lobe=fold*skirt;
        const wide=.044*Math.cos(2*a+kind)+.028*Math.sin(3*a-.7);
        const radius=r*(1+wide+(.023+.043*hem+.022*inside)*lobe);
        const height=h+(dome-1)*roof+hem*(.075*lobe+.046*Math.sin(3*a+.2))
          +.038*skirt*Math.sin(2*a+.3)+.052*inside*lobe;
        // The shoulder narrows and rises, thickening the roof over the
        // expelled water. The flexible margin curls in a little later.
        const bodyR=radius*(1-.155*skirt-.045*inside*skirt);
        const bodyH=height+.19*dome*roof*(1-inside)-.071*inside*(1-hem);
        const rimR=bodyR-radius*hem*(.165-.041*lobe);
        const rimH=bodyH+.08*dome*roof*(1-inside)-.04*inside*(1-hem)+hem*(.10-.041*lobe);
        open.push(radius*x,height,radius*z);
        thrust.push(bodyR*x,bodyH,bodyR*z);
        shut.push(rimR*x,rimH,rimR*z);
        const sac=.5+.5*Math.cos(4*(a-.4)+.45*(h-.38));
        tissue.push(inside, .5+.5*fold*smooth(r,.04,.37), hem, sac*smooth(r,.06,.29)*(1-smooth(r,.48,.82)));
      }
      const indices=[];
      strips.push(indices);
      if(start) for(let j=0;j<around;j++){
        const next=(j+1)%around;
        const a=previous?previous+j:0, b=previous?previous+next:0;
        const c=pole?start:start+j, d=pole?start:start+next;
        if(previous)indices.push(a,b,c);
        if(!pole)indices.push(b,d,c);
      }
      previous=start;
    }
    ring(0,1,0,true);
    for(let i=0;i<counts.length;i++){
      const [a,b,c,d]=profile.slice(i*3,i*3+4);
      for(let j=1;j<=counts[i];j++){
        const t=j/counts[i], u=1-t;
        const cubic=k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k];
        if(i===2&&j===Math.round(.72*counts[i]))attachment=open.length/3;
        ring(cubic(0),cubic(1),i+t,i===4&&j===counts[i]);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.parameters={thetaLength,around,attachment};
    // The far lining is visible through the outer gel. Submit it first
    // so the near wall filters its light in the same transparent draw.
    geometry.setIndex(strips.reverse().flat());
    geometry.setAttribute("tissue",new THREE.Float32BufferAttribute(tissue,4));
    // Normals belong to the moving surface. Three uses these same shape
    // keys in its vertex shader and its raycaster, including at the lip.
    const shapes=[open,thrust,shut].map(xyz=>{
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
      geometry.deleteAttribute("normal");
      geometry.computeVertexNormals();
      return {position:geometry.attributes.position,normal:geometry.attributes.normal};
    });
    geometry.morphTargetsRelative=true;
    for(const name of ["position","normal"]){
      const [base,body,margin]=shapes.map(shape=>shape[name]);
      for(let i=0;i<base.array.length;i++){
        margin.array[i]-=body.array[i];
        body.array[i]-=base.array[i];
      }
      geometry.setAttribute(name,base);
      geometry.morphAttributes[name]=[body,margin];
    }
    bells.set(key,geometry);
    return geometry;
  }

  // One pressure wave moves down the bell and out along both sorts of
  // strands. At a held note the whole animal can settle at the open pose.
  const WAVE_GLSL = `uniform vec4 uStroke;
    float squeeze(float y){
      float s=clamp(y*2.,0.,2.);
      return mix(mix(uStroke.y,uStroke.z,min(s,1.)),uStroke.w,max(0.,s-1.));
    }`;
  /* Knots hold the tail's lagged bend as fractions of its length. Smooth hats
     blend them, so the bend is continuous from the fixed root to the tip. */
  const TRAIL_GLSL = `vec3 trailAt(float f){
    float x=clamp(f,0.,1.)*4.;
    vec4 h=clamp(1.-abs(x-vec4(1.,2.,3.,4.)),0.,1.);
    h=h*h*(3.-2.*h);
    return uTrail[0]*h.x+uTrail[1]*h.y+uTrail[2]*h.z+uTrail[3]*h.w;
  }`;

  // Time since this animal received the call, in seconds. All three
  // surfaces share the same departure time at the hem. The slower decay
  // leaves a short luminous wake behind the leading edge.
  const ANSWER_GLSL = `uniform float uAnswerAge;
    float answerAt(float arrival) {
      float lag = uAnswerAge - arrival;
      return smoothstep(-.105, 0., lag) * (1. - smoothstep(0., .29, lag));
    }
    float downBell(float height) { return answerAt(.105 + .32*(1.-height)/1.4); }
    float downStrand(float distanceFromRoot) { return answerAt(.425 + .62*distanceFromRoot); }
  `;

  function makeJelly(scale, cA, cB, strands = 7, halo = false) {
    const group = new THREE.Group();
    const uAnswerAge = { value:5 };
    const visibility = { value:1 }, percussion={value:new THREE.Vector2()};
    /* swim state shared by every shader of this animal: stroke phase,
       strength, and the wake direction (local space) the trailing parts lag toward */
    const swim = {
      phase:{value:0}, amp:{value:0}, drag:{value:new THREE.Vector3()},
      wave:{value:new THREE.Vector4(0,0,0,0)}, energy:{value:.18}
    };
    const bellMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.FrontSide,
      extensions:{derivatives:true},
      uniforms: { visibility, uKey:{value:new THREE.Vector3()}, uSpill:{value:new THREE.Vector3()}, uGarden:{value:new THREE.Vector4()}, uSong:{value:new THREE.Vector2()}, uAnswerAge, uSun:{value:sunDir}, uPercussion:percussion, uLevel: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Vector3().fromArray(new THREE.Color(cA).toArray()) }, uWarm: { value: halo ? 1 : .08 },
        uStroke:swim.wave, uSwim: swim.phase, uAmp: swim.amp, uDrag: swim.drag, uCarry:{value:0} },
      vertexShader: `attribute vec4 tissue;
        varying vec3 vN, vP, vLocal;
        varying vec4 vTissue;
        varying vec2 vAccess;
        uniform vec3 uSun,uKey;
        uniform vec4 uStroke;
        #include <morphtarget_pars_vertex>
        // A ray from inside the bell can reach the light directly only
        // through the opening. Project onto the moving lip, in bell radii.
        float throughMouth(vec3 ray,vec3 down,vec3 opening,float radius){
          float facing=dot(ray,down);
          vec3 miss=opening*facing-ray*dot(opening,down);
          return smoothstep(-.14,.14,radius*facing-length(miss))*smoothstep(0.,.2,facing);
        }
        void main(){
          #include <beginnormal_vertex>
          #include <morphnormal_vertex>
          #include <begin_vertex>
          #include <morphtarget_vertex>
          vN = normalMatrix * objectNormal;
          vLocal = position;
          vTissue = tissue;
          vec3 down=-normalize(modelViewMatrix[1].xyz);
          vec3 mouth=vec3(0.,${lip}+.10*uStroke.y,0.);
          vec3 opening=mat3(modelViewMatrix)*(mouth-transformed)/length(modelViewMatrix[0].xyz);
          float radius=.86-.16*uStroke.x-.14*uStroke.y;
          vAccess=vec2(throughMouth(mat3(viewMatrix)*uSun,down,opening,radius),
                       throughMouth(mat3(viewMatrix)*uKey,down,opening,radius));
          vec4 mv = modelViewMatrix * vec4(transformed,1.);
          vP = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec3 vN, vP, vLocal;
        varying vec4 vTissue;
        varying vec2 vAccess;
        uniform vec3 uSun,uKey,uSpill,uTint,uDrag;
        uniform vec4 uGarden,uStroke;
        uniform vec2 uPercussion,uSong;
        uniform float uLevel,uWarm,visibility,uCarry;
        ${ANSWER_GLSL}
        void main(){
          vec3 n=normalize(vN), eye=normalize(-vP);
          vec3 sun=mat3(viewMatrix)*uSun, lamp=mat3(viewMatrix)*uKey;
          vec3 reflected=reflect(-eye,n);
          float incidence=dot(n,sun);
          float facing=clamp(abs(dot(n,eye)),0.,1.);
          float rim=(1.-facing)*(1.-facing);
          float cavity=vTissue.x, ridge=vTissue.y, hem=vTissue.z, sac=vTissue.w;
          float h=clamp(vLocal.y,-.4,1.);
          float stroke=uStroke.x;
          float channel=pow(max(0.,1.-ridge),6.);
          // Each fold branches into two narrow canals, then a fringe at
          // the lip. The branches move with the pressure in that tissue.
          float push=mix(stroke,uStroke.y,hem);
          float bend=sin(8.*h+3.*ridge-1.4*push);
          // Where the fibres fall below a pixel, keep their light and
          // let the individual lines disappear before they can flicker.
          float span=fwidth(ridge);
          float branch=1.-smoothstep(.012,.092,abs(ridge-.34-.14*bend));
          branch=mix(branch,.1,smoothstep(.06,.26,span));
          float fibre=.5+.5*cos(23.*ridge+2.4*sin(23.*h+5.*ridge-1.7*push));
          fibre=mix(fibre,.5,smoothstep(.04,.16,span));
          float reach=smoothstep(.02,.22,dot(vLocal.xz,vLocal.xz));
          float canals=reach*(.54*branch+.23*channel+.32*fibre*fibre*hem);
          float lip=smoothstep(.86,.996,hem);
          // The roof shelters the inner folds. Light crosses the thin
          // margin more readily than the crown, especially on a backlight.
          float thickness=clamp(.64+.18*stroke+.16*sac-.48*hem,.1,1.);
          float cup=cavity*(1.-hem);
          float shelter=1.-cup*(.19+.15*uStroke.y)-.17*channel;
          vec2 access=1.-.78*cup*(1.-vAccess);
          float direct=smoothstep(-.22,.94,incidence)*shelter*access.x;
          float back=max(0.,-incidence)*(.53+.47*max(0.,-dot(eye,sun)));
          float through=back*(1.-.72*thickness)*shelter;
          vec3 gel=mix(.61*uTint+vec3(.04,.07,.15),vec3(1.,.26,.115),uWarm);
          vec3 pearl=mix(.65*uTint+vec3(.2,.34,.42),vec3(1.,.81,.56),uWarm);
          vec3 c=gel*(.21+.75*direct+.86*through);
          c+=pearl*(.10+.32*through+.21*hem*ridge)*shelter;
          // Light gathers at the rolled edge and runs down the folds.
          float scatter=(.72+.52*push+.65*through+.45*direct)*shelter;
          c+=pearl*(canals*scatter+lip*(.28+.36*fibre+.31*back));
          c+=pearl*rim*(.82+.36*back+.32*hem);
          // A broad reflection and the wet pin of the same moving sun.
          float gleam=max(0.,dot(reflected,sun));
          float glint=pow(gleam,11.);
          c+=vec3(1.,.91,.79)*direct*(.34*glint+1.2*pow(glint,8.));
          vec3 incident=mat3(viewMatrix)*uGarden.xyz;
          vec3 flower=mix(vec3(1.,.19,.09),vec3(.16,.96,.68),
            smoothstep(.18,.82,uGarden.w/max(.001,length(incident))));
          c+=flower*max(0.,dot(n,incident))*(.35+.79*rim)*shelter;
          float pool=dot(n,lamp);
          float shine=pow(max(0.,dot(reflected,lamp)),21.);
          c+=uSpill*shelter*(access.y*(.27*max(0.,pool)+.62*shine)+rim*.55
            +.28*max(0.,-pool)*(1.-thickness));
          // The low pulse fills four sacs. A call goes from the crown to
          // the lip before travelling down the attached arms and threads.
          float lee=max(0.,dot(vLocal,uDrag));
          float lantern=sac*sac*(.34+.38*stroke+.22*uLevel+.23*lee);
          float surge=exp(-abs(h-(-.45+1.48*uPercussion.x))*10.)*smoothstep(.04,.24,uPercussion.x);
          c+=pearl*(lantern+.12*lee*hem+surge*(.36+.47*channel));
          c+=vec3(.29,.62,.81)*uPercussion.y*channel*.34;
          c+=vec3(.52,.76,.56)*(.16+.86*uSong.x)*uSong.y*(sac+.34*channel);
          c+=mix(vec3(.14,1.,.83),pearl,sac)*downBell(h)*(.36+1.2*sac+1.1*channel+.84*hem);
          c+=uCarry*vec3(1.36,.67,.14)*(.23+.66*sac+.54*channel+.75*rim+.31*hem);
          c/=1.+(.39+.17*uCarry)*max(0.,max(c.r,max(c.g,c.b))-.76);
          // At rest, borrow light from one flank for a fine seam on its
          // neighbour. Both have the same width and follow the same fold.
          float quiet=(1.-smoothstep(.53,.82,uSong.y))*(1.-smoothstep(.27,.48,uLevel));
          float crease=.25+.105*sin(12.*h+3.*vLocal.x-1.7*push);
          float relief=smoothstep(.015,.17,abs(1.-ridge-crease))-smoothstep(.015,.17,abs(ridge-crease));
          float visible=reach*(1.-smoothstep(.13,.33,span))*(1.-smoothstep(0.,.24,uCarry));
          c+=min(.36*c,.17*pearl)*relief*quiet*visible;
          float alpha=clamp(.23+.24*thickness+.36*rim+.13*ridge*hem+.14*direct+.24*canals+.14*lip,.2,.86);
          gl_FragColor=vec4(c,alpha*visibility);
        }`,
    });
    const bell = new THREE.Mesh(bellSkin(halo,0),bellMat);
    bell.scale.set(1, 0.78, 1);
    bell.renderOrder = 4;
    group.add(bell);
    /* organs inside the glass: four gonad lanterns + a frilled oral-arm heart */
    const core = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: cB, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false });
    const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,9),coreMat,5);
    const bead = new THREE.Object3D();
    for(let i=0;i<5;i++){
      const angle=i*1.570796+.4;
      if(i===4){
        bead.position.set(0,.02,0);bead.scale.set(.29,.34,.29);
      } else {
        bead.position.set(Math.cos(angle)*.42,.34,Math.sin(angle)*.42);
        bead.scale.set(.17,.095,.17);
      }
      bead.updateMatrix();pearls.setMatrixAt(i,bead.matrix);
    }
    core.add(pearls);
    // The gel must filter the lanterns. A group order would paint them over the bell.
    pearls.renderOrder = 3;
    group.add(core);
    // The oral arms are folded, translucent sheets, separate from the
    // hair-fine fishing tentacles. Both feel the same travelling squeeze.
    const trail = createTrail(THREE);
    if (halo || scale >= .55) {
      const geometry = new THREE.PlaneGeometry(1,1,halo ? 12 : 5,halo ? 94 : 48);
      for(let arm=0;arm<(halo?6:3);arm++){
        const mat=new THREE.ShaderMaterial({
          side:THREE.DoubleSide,transparent:true,depthWrite:false,
          uniforms:{visibility,uAnswerAge,clock:bellMat.uniforms.uTime,angle:{value:arm*2.4},
            energy:swim.energy,heat:{value:halo?1:0},uSun:bellMat.uniforms.uSun,uStroke:swim.wave,
            uSwim:swim.phase,uAmp:swim.amp,uDrag:swim.drag,uTrail:{value:trail.knots}},
          extensions:{derivatives:true},
          vertexShader:`uniform float clock, angle, energy, uSwim;
          uniform vec3 uDrag, uTrail[4];
          varying vec2 v; varying vec3 vP;
          ${WAVE_GLSL}
          ${TRAIL_GLSL}
          void main(){
            v=uv; float y=1.-uv.y, x=uv.x*2.-1.;
            float push=squeeze(y);
            float a=angle+y*(2.25+.95*sin(y*4.-clock*.65+angle))+.38*(push-uStroke.y);
            vec2 radial=vec2(cos(a),sin(a));
            float fold=sin(y*38.+angle*3.-clock*1.4+x*2.5);
            float width=(.104+.114*sin(y*3.14))*(1.-y*y*y);
            float r=(.18+y*(.19+.13*sin(angle+y*9.+clock)))*(1.-.32*push);
            vec3 pt;
            pt.xz=radial*(r+.071*x*fold*y)+vec2(-radial.y,radial.x)*x*width*(1.+.34*fold);
            pt.y=.43-.06*uStroke.x-y*(2.8+.49*cos(angle)+energy*.18+.24*push)+abs(x)*fold*.047*y;
            pt.xz+=vec2(.26*sin(6.*y-clock*.8)+.37*y,.24*cos(y*8.-clock*.6))*y;
            pt+=uDrag*pow(y,1.4)*(1.+.18*sin(y*7.-uSwim));
            pt+=trailAt(y)*2.5;
            vec4 mv=modelViewMatrix*vec4(pt,1.);
            vP=mv.xyz;
            gl_Position=projectionMatrix*mv;
          }`,
          fragmentShader:`varying vec2 v; varying vec3 vP;
          uniform float heat,visibility; uniform vec3 uSun;
          ${ANSWER_GLSL}
          void main(){
            vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
            float lit=abs(dot(n,mat3(viewMatrix)*uSun));
            float edge=pow(abs(v.x*2.-1.),4.);
            float shelter=.36+.64*smoothstep(.04,.43,1.-v.y);
            vec3 base=mix(vec3(.19,.58,.81),vec3(.96,.24,.103),heat);
            vec3 col=mix(base,vec3(1.,.86,.65),.1+.32*lit+.42*edge)*shelter*(.46+.7*lit);
            // The first sixth of each sheet runs inside the cup. The call
            // reaches the visible arm at the same time it reaches the lip.
            float travel=(.83-v.y)/.83;
            col+=vec3(.36,1.35,1.12)*downStrand(travel)*(.62+1.2*edge);
            gl_FragColor=vec4(col,visibility*(.28+edge*.28+.1*lit)*smoothstep(0.,.38,v.y));
          }`});
        const armMesh=new THREE.Mesh(geometry,mat);
        armMesh.frustumCulled=false;
        group.add(armMesh);
      }
    }
    // One indexed line mesh per animal, with the travelling impulse evaluated
    // on the GPU. Position stores distance, angle and an individual phase.
    const filaments=new THREE.BufferGeometry(), coords=[], indices=[];
    for(let strand=0;strand<strands;strand++){
      for(let k=0;k<TPTS;k++){
        const n=strand*TPTS+k;
        coords.push(k/(TPTS-1),strand/strands*6.283185,strand*.71);
        if(k)indices.push(n-1,n);
      }
    }
    filaments.setAttribute("position",new THREE.Float32BufferAttribute(coords,3));
    filaments.setIndex(indices);
    // Strand roots use actual vertices on the inner skirt. Bind the three
    // shapes once on spawn. The rest of the strand can lag behind the lip.
    let skinSeed;
    function bindSkin(seed){
      if(seed===skinSeed)return;
      skinSeed=seed;
      const skin=bell.geometry=bellSkin(halo,seed);
      const {around,attachment}=skin.parameters;
      const buffers=[skin.attributes.position,...skin.morphAttributes.position];
      ["anchor","bodyDelta","rimDelta"].forEach((name,i)=>{
        const attr=filaments.getAttribute(name)??new THREE.BufferAttribute(new Float32Array(strands*TPTS*3),3);
        for(let strand=0;strand<strands;strand++){
          const vertex=attachment+Math.round(strand*around/strands)%around;
          for(let k=0;k<TPTS;k++)attr.copyAt(strand*TPTS+k,buffers[i],vertex);
        }
        attr.needsUpdate=true;
        filaments.setAttribute(name,attr);
      });
    }
    bindSkin(0);
    const threads=new THREE.LineSegments(filaments,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{visibility,uAnswerAge,uPercussion:percussion,tint:{value:new THREE.Color(cA)},clock:bellMat.uniforms.uTime,
        energy:swim.energy,heat:bellMat.uniforms.uWarm,uStroke:swim.wave,uBellScale:{value:bell.scale},
        uSwim:swim.phase,uAmp:swim.amp,uDrag:swim.drag,uTrail:{value:trail.knots}},
      vertexShader:`uniform vec2 uPercussion;uniform float clock,energy,uSwim;
        uniform vec3 uDrag,uTrail[4],uBellScale;varying float f,spark;
        attribute vec3 anchor,bodyDelta,rimDelta;
        ${WAVE_GLSL}
        ${TRAIL_GLSL}
        void main(){
          f=position.x;float a=position.y;
          float len=2.9+.74*sin(a*7.)+.23*cos(a*3.);
          float push=squeeze(f);
          vec3 root=(anchor+uStroke.x*bodyDelta+uStroke.y*rimDelta)*uBellScale;
          float r=(.76*(1.-.38*f)+.17*sin(f*3.14))*(1.+energy*.1)*(1.-.32*push);
          float bend=.14*f*sin(clock*2.3+f*5.+a*3.);
          vec3 p=mix(root,vec3(cos(a)*r,-.13,sin(a)*r),smoothstep(0.,.29,f));
          p.x+=.52*f*f+.31*f*sin(f*5.6-clock*.8)+bend;
          p.y-=f*len*(1.+energy*.09+.055*push)-sin(f*3.14)*.1;
          p.z+=1.04*f*f+.22*f*cos(clock*1.6+f*5.+a*2.);
          p+=uDrag*pow(f,1.6)*(1.+.3*sin(f*6.-uSwim+a*2.));
          p+=trailAt(f)*(len+.12);
          spark=pow(.5+.5*cos(13.*f-clock*2.9+position.z),15.)*(1.+.8*push);
          float arrival=1.-pow(uPercussion.x,.44);
          spark+=1.42*exp(-abs(arrival-f)*16.)*smoothstep(.015,.12,uPercussion.x);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:` ${ANSWER_GLSL}
        uniform float visibility,energy,heat;uniform vec3 tint;varying float f,spark;
        void main(){
          vec3 color=mix(tint,vec3(1.,.74,.49),spark*.7);
          color+=vec3(.56,2.5,2.06)*downStrand(f)*(1.+.48*spark);
          gl_FragColor=vec4(color,visibility*(.17+.17*heat+spark*(.28+energy*.45))*(1.-smoothstep(.78,1.,f)));
        }`
    }));
    threads.frustumCulled=false; group.add(threads);
    group.scale.setScalar(scale);
    scene.add(group);
    const parts = { group, bell, bellMat, threads, core, coreMat, swim, trail,
      drag: new THREE.Vector3() };
    return {
      group, bell,
      get pickable() { return visibility.value > .25; },
      tint(tone, warmth) {
        setTint(parts, tone, halo);
        if (warmth !== undefined) bellMat.uniforms.uWarm.value = warmth;
      },
      resetMotion() { uAnswerAge.value = 5; trail.reset(); parts.drag.set(0,0,0); },
      hide() { trail.reset(); },
      fade(opacity) {
        visibility.value = opacity;
        coreMat.opacity *= opacity;
      },
      animate(t, dt, pose, music, light) {
        const { pressure, ripple, ready, reduced } = light;
        bindSkin(pose.seed??0);
        bellMat.uniforms.uCarry.value=light.carrying??0;
        const slowLevel=(music.drives?.['jellyfish.slowLevel']?.value??0);
        uAnswerAge.value = reduced ? 5 : pose.age;
        const key=bellMat.uniforms.uKey.value, spill=bellMat.uniforms.uSpill.value;
        if(light.incident)light.incident(group.position,key,spill);
        else {key.set(0,0,0);spill.set(0,0,0);}
        const probe=bellMat.uniforms.uGarden.value;
        if(light.illuminate)light.illuminate(group.position,probe);
        else probe.set(0,0,0,0);
        bellMat.uniforms.uSong.value.set((music.drives?.['jellyfish.bellBeat']?.value??0),reduced?0:(music.drives?.['jellyfish.songTexture']?.value??0));
        percussion.value.set(pressure,(music.drives?.['jellyfish.bellSwell']?.value??0));
        const level = ready ? .78 : .18 + slowLevel*.32 + pressure*.32 + pose.glow*.26;
        animateBell(parts, t, dt, reduced ? 0 : ripple*.038, level, reduced, pose, reduced ? 0 : (light.soloOpening??0)*SOLO_OPENING);
      }
    };
  }

  function setTint(j, tone, halo) {
    tintVec.setHex(tone);
    // Preserve the bell's internal light and use true separate hues on its strands.
    j.bellMat.uniforms.uTint.value.set(.43 + tintVec.r * .58, .43 + tintVec.g * .58, .54 + tintVec.b * .46);
    j.threads.material.uniforms.tint.value.setHex(halo ? 0xffab82 : tone);
    if (j.coreMat) j.coreMat.color.setHex(tone);
  }

  const swimQ = new THREE.Quaternion(), swimV = new THREE.Vector3();
  /* swim = { phase (radians), amp 0..1, vx, vy, vz (velocity through the water) }:
     drives the stroke in every shader of the animal and the lagging wake */
  function animateBell(j, t, dt, pulse, level, reduced, swim, opening) {
    j.bell.scale.set(1 + pulse + opening, .78 * (1 - pulse * .7), 1 + pulse + opening);
    const live = !!swim && !reduced;
    const stroke = live ? jellyStroke(swim.phase - .45) * swim.amp : 0;
    const wave=j.swim.wave.value;
    if(live){
      const turn=2*Math.PI, phase=swim.phase-.45;
      const angle=phase-turn*Math.floor(phase/turn);
      const delayed=lag=>jellyStroke(Math.max(0,angle-lag)*turn/(turn-lag))*swim.amp;
      wave.set(stroke,delayed(.78),delayed(1.61),delayed(2.56));
    } else wave.set(0,0,0,0);
    j.bell.morphTargetInfluences[0]=wave.x;
    j.bell.morphTargetInfluences[1]=wave.y;
    j.trail.step(j.group.quaternion, dt, live);
    j.swim.phase.value = live ? swim.phase : 0;
    j.swim.amp.value = live ? swim.amp : 0;
    if (live) {
      /* water-relative velocity into body space; the wake trails behind it with lag */
      swimV.set(swim.vx, swim.vy, swim.vz).applyQuaternion(swimQ.copy(j.group.quaternion).invert());
      swimV.multiplyScalar(-.42 / j.group.scale.x);
      if (swimV.lengthSq() > 1.1) swimV.setLength(1.05);
      j.drag.lerp(swimV, 1 - Math.exp(-dt * 1.9));
    } else if (!reduced && j.drag.lengthSq() > 1e-6) j.drag.multiplyScalar(Math.exp(-dt * 3));
    else j.drag.set(0, 0, 0);
    j.swim.drag.value.copy(j.drag);
    if (j.core) {
      const cs = 1 + pulse * 1.6 - .12 * wave.y;
      j.core.scale.set(cs, 1 - pulse * .9 + .08 * wave.y, cs);
      j.core.position.copy(j.drag).multiplyScalar(.1);   /* organs hang back in the flow */
      j.coreMat.opacity = .055 + Math.min(.14, level * .14) + .1 * stroke;
    }
    // Light may follow the song while a reduced-motion arm keeps its length.
    j.swim.energy.value = reduced ? .18 : level;
    j.bellMat.uniforms.uLevel.value = level;
    j.bellMat.uniforms.uTime.value = reduced ? 0 : t;
  }

  return makeJelly;
}
