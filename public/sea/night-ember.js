// A house-sized ember held in the folds of a sleeping bell. A slow, uneven opening reveals the light within.
export const about = {name: 'ember', says: 'a sleeping ember unfolds thick amber petals over dark stone'}
const TAU = Math.PI * 2
const sat = x => Math.min(1, Math.max(0, x))
const smooth = x => { x = sat(x); return x*x*(3-2*x) }
const damp = (x, to, dt, rate) => x + (to-x)*(1-Math.exp(-dt*rate))
export function create({THREE, seed, width, height, quality = {}}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width/height, .07, 150)
  const phase = ((seed >>> 0) % 1009)/1009*TAU, count = 21
  const detail = Number.isFinite(quality.detail) ? sat(quality.detail) : .5
  const N = Math.round(28+detail*14), M = Math.round(16+detail*8)
  const resources = new Set(), group = new THREE.Group(), petals = [], hinges = []
  const common = {uHeat:{value:0.10}, uOpen:{value:0}, uTime:{value:0}, uLamp:{value:new THREE.Vector3(0, .6, 0)}}
  const remember = x => {resources.add(x); return x}
  const shader = (vertexShader, fragmentShader, config = {}) => remember(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms:common, ...config}))
  const vert = `varying vec3 vP,vN,vLocal; varying vec2 vUV;
  void main(){vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vP=(modelMatrix*p).xyz; vN=normalize(mat3(modelMatrix)*n); vLocal=position; vUV=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const skin = shader(vert, `varying vec3 vP,vN,vLocal; varying vec2 vUV; uniform float uHeat,uOpen,uTime; uniform vec3 uLamp;
  void main(){
    vec3 N=normalize(vN), V=normalize(cameraPosition-vP), L=normalize(uLamp-vP); float s=vUV.x, az=vUV.y*6.2831853;
    float view=abs(dot(N,V)), edge=pow(1.-view,2.3), inner=max(dot(N,L),0.);
    // Thickness follows the closed volume; looking across the shell makes it dark, not uniformly luminous.
    float taper=pow(max(sin(3.14159*s),.025),.63), thick=.035+.40*taper*(.75+.25*cos(az));
    float tr=exp(-3.25*thick/(.33+.67*view));
    float veinPhase=az*7.+1.4*sin(s*6.+az*2.)+.3*sin(s*21.+az*3.);float veins=pow(.5+.5*cos(veinPhase),35.)*sin(3.14159*s);
    float branching=pow(.5+.5*cos(veinPhase*2.+s*19.),45.)*.18;
    vec3 dark=mix(vec3(.007,.003,.005),vec3(.11,.047,.023),.10+.55*inner);
    float cavity=exp(-.12*dot(vP-uLamp,vP-uLamp));
    vec3 amber=mix(vec3(.48,.13,.025),vec3(3.0,1.90,1.26),tr*.82+inner*.12);
    float rim=edge*(.18+.82*tr);float topShade=1.-.86*smoothstep(.35,.97,s)*(1.-uOpen);
    float light=uHeat*(.10+.90*cavity)*(.10+.90*tr)*(.21+.79*inner)*topShade;
    vec3 col=dark*topShade+amber*light*(.72+.64*smoothstep(.25,.9,uOpen))+vec3(.57,.33,.18)*rim*uHeat*.46;
    col+=vec3(.026,.058,.10)*edge*edge*.36;
    col+=amber*(veins*.075+branching*.035)*uHeat*tr;
    vec3 H=normalize(V+L);col+=vec3(.56,.42,.32)*pow(max(abs(dot(N,H)),0.),9.)*.21;
    gl_FragColor=vec4(col,1.);
  }`, {side:THREE.DoubleSide})
  // Each tongue has a real cross-section. Root and tip almost close; the raised midrib twists into the tip.
  function petal(k) {
    const ring=Math.floor(k/7), P=[], U=[], I=[]; const a=phase+k*1.618, sway=.17*Math.sin(a), long=4.65-.67*ring+.48*Math.sin(a*2.1)
    for(let i=0;i<=N;i++){
      const s=i/N, h=Math.pow(Math.max(.0001,Math.sin(Math.PI*s)),.67), w=(1.13-.15*ring+.16*Math.cos(a))*h+.012, z=.16+.78*Math.pow(Math.sin(Math.PI*s),.83)+.38*s*(1-s)+.48*s*s, y=long*s-.55*s*s*s
      for(let j=0;j<=M;j++){
        const ang=j/M*TAU, x=Math.cos(ang)*w, thick=(.085+.32*h)*Math.sin(ang), ridge=.18*Math.pow(Math.abs(Math.cos(ang)),3)*h
        P.push(x+sway*s*s, y+.10*h*Math.cos(ang*2), z+thick-ridge+.14*h*Math.sin(s*8+a+ang*2)); U.push(s,j/M)
      }
    }
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const p=i*(M+1)+j, q=p+M+1; I.push(p,q,p+1,p+1,q,q+1)
    }
    // Close the two small ends instead of leaving hollow cut edges.
    for(let j=1;j<M-1;j++){I.push(0,j+1,j);const end=N*(M+1); I.push(end,end+j,end+j+1)}
    const geo=remember(new THREE.BufferGeometry()); geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); geo.setIndex(I); geo.computeVertexNormals()
    const radial=new THREE.Group(), hinge=new THREE.Group(), mesh=new THREE.Mesh(geo,skin)
    radial.rotation.y=phase+(k%7)/7*TAU+ring*.35; hinge.position.set(0,-1.65+ring*.18,.24-ring*.08); hinge.add(mesh); radial.add(hinge); group.add(radial); petals.push(radial); hinges.push(hinge)
  }
  for(let i=0;i<count;i++)petal(i)
  scene.add(group)
  // Visible stems surround an empty luminous cup, rather than a solid central ball.
  const stemMat=shader(vert, `varying vec3 vP; uniform float uHeat,uOpen;void main(){gl_FragColor=vec4(vec3(3.5,1.85,.72)*uHeat*smoothstep(.32,.75,uOpen),1.);}`)
  const stemG=remember(new THREE.CylinderGeometry(.025,.045,1.0,6)), tipG=remember(new THREE.SphereGeometry(.065,8,5));
  const stems=new THREE.InstancedMesh(stemG,stemMat,18),tips=new THREE.InstancedMesh(tipG,stemMat,18), obj=new THREE.Object3D();
  for(let i=0;i<18;i++){const a=i/18*TAU, r=.46+.18*Math.sin(i*2.4), y=-.95+.18*Math.cos(i*1.7);obj.position.set(Math.cos(a)*r,y,Math.sin(a)*r);obj.rotation.set(-.23*Math.sin(a),0,.23*Math.cos(a));obj.updateMatrix();stems.setMatrixAt(i,obj.matrix);obj.position.set(Math.cos(a)*(r+.13),y+.47,Math.sin(a)*(r+.13));obj.rotation.set(0,0,0);obj.updateMatrix();tips.setMatrixAt(i,obj.matrix);}group.add(stems,tips);
  // One nearby receiver, cut from nearly black mineral. No extra lights.
  const floorMat=shader(vert, `varying vec3 vP,vN,vLocal; uniform float uHeat,uOpen; uniform vec3 uLamp;
  void main(){vec3 d=uLamp-vP; float r2=dot(d,d); vec3 N=normalize(vN); float lam=max(0.,dot(N,normalize(d)));
    float gain=uHeat*lam/(1.+r2*mix(.36,.065,uOpen)); float grain=.88+.12*sin(vP.x*2.7+2.*sin(vP.z*1.2))*sin(vP.z*3.4);
    float cut=1.-.16*pow(.5+.5*cos(vP.x*.9+vP.z*.27+sin(vP.z*.7)),7.); float contact=1.-.92*exp(-(vP.x*vP.x+vP.z*vP.z)*.8);
    float dist=length(vP.xz);vec3 ink=vec3(.0035,.005,.010)*(1.2+grain*.4)*exp(-dist*.06); vec3 reflected=vec3(.52,.25,.092)*gain*grain*cut*contact*exp(-dist*.025);
    gl_FragColor=vec4(ink+reflected,1.);}`)
  const floor=new THREE.Mesh(remember(new THREE.PlaneGeometry(80,80)),floorMat); floor.rotation.x=-Math.PI/2; floor.position.y=-2.37; scene.add(floor)
  // A faint halo immediately around the same heart, behind the solid folds, not a full-screen flare.
  const haloMat=shader(`varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec2 v; uniform float uHeat,uOpen;
    void main(){float r=length(v);float g=exp(-2.9*r*r)*pow(max(1.-r,0.),1.6); gl_FragColor=vec4(vec3(.32,.13,.052)*g*uHeat*(.13+.48*uOpen),g);}`,
    {transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})
  const halo=new THREE.Mesh(remember(new THREE.PlaneGeometry(2,2)),haloMat); halo.position.set(0,-1.25,-2.3); halo.scale.set(6.4,2.4,1); scene.add(halo)
  let open=0, heat=.10, gather=0, low=.12
  function resize(w,h){eye.aspect=Math.max(.1,w/h); eye.updateProjectionMatrix()}
  function step({t,dt,music}){
    dt=Math.max(0,Math.min(.2,dt||0)); const m=music||{}, after=sat(m.after||0), build=sat(Math.max(m.build||0,m.gather||0))
    gather=damp(gather,build,dt,1.1); low=damp(low,sat(m.low||0),dt,1.5)
    // A short release trigger is never itself a bright flash. Sustained release opens the bell in a measured sequence.
    open=damp(open,after,dt,after>open?.62:.32)
    const beat=.5+.5*Math.sin(t*.6+phase)
    heat=damp(heat,.09+.29*gather+.75*open+.055*low+.022*beat,dt,1.25)
    common.uHeat.value=heat; common.uOpen.value=open; common.uTime.value=t
    group.position.y=-.20+.035*Math.sin(t*.14+phase); group.rotation.y=.15*Math.sin(t*.10+phase); group.rotation.z=.035*Math.sin(t*.13+phase)
    for(let i=0;i<count;i++){
      const ring=Math.floor(i/7), delay=.04+ring*.19+.05*(i%7)/7, amount=smooth((open-delay)/(1.-delay)), hinge=hinges[i]
      hinge.rotation.x=-.09-.08*gather+(1.31-ring*.19)*amount+.021*Math.sin(t*.84+i*.8+phase)*(1-.55*open)
      hinge.rotation.z=.045*Math.sin(i*2.399+phase)*amount;
      petals[i].rotation.y=phase+(i%7)/7*TAU+ring*.35+.04*Math.sin(t*.23+i)*amount
    }
    common.uLamp.value.set(0,.20+group.position.y,0)
    const portrait=Math.max(1,.56/eye.aspect), dist=(8.9+4.3*open)*portrait
    const a=.11*Math.sin(t*.11+phase)+.14+.28*open
    eye.position.set(Math.sin(a)*dist,.05+.12*Math.sin(t*.11)+2.6*open,Math.cos(a)*dist)
    eye.lookAt(0,.55-.05*open,0); halo.quaternion.copy(eye.quaternion)
  }
  resize(width,height); step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const r of resources)r.dispose()}}
}
