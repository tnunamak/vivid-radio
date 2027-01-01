// A house-sized ember held in the folds of a sleeping bell. A slow, uneven opening reveals the light within.
export const about = {name: 'ember', says: 'a sleeping ember unfolds thick amber petals over dark stone'}
const TAU = Math.PI * 2
const sat = x => Math.min(1, Math.max(0, x))
const smooth = x => { x = sat(x); return x*x*(3-2*x) }
const damp = (x, to, dt, rate) => x + (to-x)*(1-Math.exp(-dt*rate))
export function create({THREE, seed, width, height, quality = {}}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width/height, .07, 150)
  const phase = ((seed >>> 0) % 1009)/1009*TAU, count = 7 + ((seed >>> 0) % 3)
  const detail = Number.isFinite(quality.detail) ? sat(quality.detail) : .5
  const N = Math.round(34+detail*20), M = Math.round(20+detail*12)
  const resources = new Set(), group = new THREE.Group(), petals = [], hinges = []
  const common = {uHeat:{value:0.10}, uOpen:{value:0}, uTime:{value:0}, uLamp:{value:new THREE.Vector3(0, .6, 0)}}
  const remember = x => {resources.add(x); return x}
  const shader = (vertexShader, fragmentShader, config = {}) => remember(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms:common, ...config}))
  const vert = `varying vec3 vP,vN,vLocal; varying vec2 vUV;
  void main(){vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); vLocal=position; vUV=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const skin = shader(vert, `varying vec3 vP,vN,vLocal; varying vec2 vUV; uniform float uHeat,uOpen,uTime; uniform vec3 uLamp;
  void main(){
    vec3 N=normalize(vN), V=normalize(cameraPosition-vP), L=normalize(uLamp-vP); float s=vUV.x, az=vUV.y*6.2831853;
    float view=abs(dot(N,V)), edge=pow(1.-view,2.3), inner=max(dot(N,L),0.);
    // Thickness follows the closed volume; looking across the shell makes it dark, not uniformly luminous.
    float taper=pow(max(sin(3.14159*s),.025),.63), thick=.035+.40*taper*(.75+.25*cos(az));
    float tr=exp(-3.25*thick/(.33+.67*view));
    float ribs=.5+.5*cos(az*5.+s*8.+.55*sin(s*17.));
    float whisper=pow(.5+.5*sin(az*9.+s*17.+1.8*sin(s*10.)),18.)*sin(3.14159*s);
    float broad=.5+.5*sin(az*2.6+s*9.); float crease=pow(max(ribs,0.),5.);
    vec3 dark=mix(vec3(.024,.005,.009),vec3(.108,.021,.016),broad*.66+inner*.25);
    dark*=1.-.65*crease; dark+=vec3(.008,.012,.022)*(1.-broad);
    float cavity=exp(-.12*dot(vP-uLamp,vP-uLamp));
    vec3 amber=mix(vec3(.98,.12,.041),vec3(2.0,.72,.21),tr*.72+inner*.20);
    vec3 rose=vec3(.82,.14,.19); float rim=edge*(.32+.68*tr);
    float light=uHeat*(.16+.84*cavity)*(.22+.78*tr)*(.42+.58*inner)*(1.-.78*crease);
    vec3 col=dark+amber*light+rose*rim*uHeat*(.48+.38*sin(s*3.14159));
    col+=vec3(.045,.13,.20)*edge*edge*(.23+.17*broad);
    col+=amber*whisper*uHeat*tr*.16;
    gl_FragColor=vec4(col,1.);
  }`, {side:THREE.DoubleSide})
  // Each tongue has a real cross-section. Root and tip almost close; the raised midrib twists into the tip.
  function petal(k) {
    const P=[], U=[], I=[]; const a=phase+k*1.618, sway=.17*Math.sin(a), long=3.60+.26*Math.sin(a*2.1)
    for(let i=0;i<=N;i++){
      const s=i/N, h=Math.pow(Math.max(.0001,Math.sin(Math.PI*s)),.67), w=(.91+.08*Math.cos(a))*h+.012, z=.12+1.35*Math.pow(Math.sin(Math.PI*s),.83)+.48*s*(1-s), y=long*s
      for(let j=0;j<=M;j++){
        const ang=j/M*TAU, x=Math.cos(ang)*w, thick=(.085+.32*h)*Math.sin(ang), ridge=.18*Math.pow(Math.abs(Math.cos(ang)),3)*h
        P.push(x+sway*s*s, y+.10*h*Math.cos(ang*2), z+thick-ridge+.085*h*Math.sin(s*10+a+ang*2)); U.push(s,j/M)
      }
    }
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const p=i*(M+1)+j, q=p+M+1; I.push(p,q,p+1,p+1,q,q+1)
    }
    // Close the two small ends instead of leaving hollow cut edges.
    for(let j=1;j<M-1;j++){I.push(0,j+1,j);const end=N*(M+1); I.push(end,end+j,end+j+1)}
    const geo=remember(new THREE.BufferGeometry()); geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); geo.setIndex(I); geo.computeVertexNormals()
    const radial=new THREE.Group(), hinge=new THREE.Group(), mesh=new THREE.Mesh(geo,skin)
    radial.rotation.y=phase+k/count*TAU; hinge.position.set(0,-1.65,.15); hinge.add(mesh); radial.add(hinge); group.add(radial); petals.push(radial); hinges.push(hinge)
  }
  for(let i=0;i<count;i++)petal(i)
  scene.add(group)
  // The small core remains physically inside the bud, whose own skin conceals it in the quiet.
  const heartMaterial=shader(vert, `varying vec3 vP,vN,vLocal; uniform float uHeat,uTime;
    void main(){float f=pow(max(0.,1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)))),1.35);
    float ripple=.88+.12*sin(vLocal.y*9.+vLocal.x*5.); gl_FragColor=vec4((vec3(2.4,.81,.23)*(1.-f)+vec3(1.4,.16,.08)*f)*uHeat*ripple,1.);}`)
  const core=new THREE.Mesh(remember(new THREE.SphereGeometry(.54,32,22)),heartMaterial); core.position.set(0,.05,0); core.scale.set(1.1,1.7,1.1); group.add(core)
  // One nearby receiver, cut from nearly black mineral. No extra lights.
  const floorMat=shader(vert, `varying vec3 vP,vN,vLocal; uniform float uHeat,uOpen; uniform vec3 uLamp;
  void main(){vec3 d=uLamp-vP; float r2=dot(d,d); vec3 N=normalize(vN); float lam=max(0.,dot(N,normalize(d)));
    float gain=uHeat*lam/(1.+r2*.20); float grain=.65+.35*sin(vP.x*6.7+2.*sin(vP.z*2.2))*sin(vP.z*8.4);
    float cut=1.-.58*pow(.5+.5*cos(vP.x*1.6+vP.z*.35),19.); float contact=1.-.92*exp(-(vP.x*vP.x+vP.z*vP.z)*.8);
    vec3 ink=vec3(.0035,.005,.010)*(1.2+grain*.4); vec3 reflected=vec3(.23,.069,.029)*gain*grain*cut*contact;
    gl_FragColor=vec4(ink+reflected,1.);}`)
  const floor=new THREE.Mesh(remember(new THREE.PlaneGeometry(80,80)),floorMat); floor.rotation.x=-Math.PI/2; floor.position.y=-2.35; scene.add(floor)
  const stoneMat=shader(vert, `varying vec3 vP,vN,vLocal; uniform float uHeat; uniform vec3 uLamp;
    void main(){vec3 N=normalize(vN),d=uLamp-vP;float light=uHeat*max(0.,dot(N,normalize(d)))/(1.+dot(d,d)*.18);
    float band=.73+.27*sin(vP.y*14.+.7*sin(vP.x*6.+vP.z*2.)); vec3 dark=vec3(.006,.010,.016)*band;
    gl_FragColor=vec4(dark+vec3(.32,.08,.035)*light*band,1.);}`)
  const rock=remember(new THREE.IcosahedronGeometry(1,1))
  for(let i=0;i<9;i++){
    const a=i/9*TAU+phase*.63, r=3.05+.75*Math.sin(i*2.399+phase), h=.22+.72*Math.pow(.5+.5*Math.sin(i*1.7+phase),2)
    const s=new THREE.Mesh(rock,stoneMat); s.position.set(Math.sin(a)*r,-2.30+h*.48,Math.cos(a)*r); s.scale.set(.38+.19*Math.cos(i*3),h,.55+.2*Math.sin(i)); s.rotation.set(.2*Math.sin(i),a,.14*Math.cos(i)); scene.add(s)
  }
  // Three depth planes, with no competing luminaries.
  const gateGeo=remember(new THREE.BoxGeometry(1,1,1))
  for(let i=0;i<5;i++){
    const k=i-2, ob=new THREE.Mesh(gateGeo,stoneMat); ob.position.set(k*3.5+.25*Math.sin(phase+i),-0.2,-6.5-Math.abs(k)*1.6); ob.scale.set(.56+.34*Math.abs(Math.sin(i+phase)),5.5+Math.abs(k),1.5); ob.rotation.z=k*.14; scene.add(ob)
  }
  // A faint halo immediately around the same heart, behind the solid folds, not a full-screen flare.
  const haloMat=shader(`varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec2 v; uniform float uHeat,uOpen;
    void main(){float r=length(v);float g=exp(-2.9*r*r)*pow(max(1.-r,0.),1.6); gl_FragColor=vec4(vec3(.20,.046,.026)*g*uHeat*(.20+.35*uOpen),g);}`,
    {transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})
  const halo=new THREE.Mesh(remember(new THREE.PlaneGeometry(2,2)),haloMat); halo.position.set(0,.05,-2.3); halo.scale.set(3.6,3.6,1); scene.add(halo)
  let open=0, heat=.10, gather=0, low=.12
  function resize(w,h){eye.aspect=Math.max(.1,w/h); eye.updateProjectionMatrix()}
  function step({t,dt,music}){
    dt=Math.max(0,Math.min(.2,dt||0)); const m=music||{}, after=sat(m.after||0), build=sat(Math.max(m.build||0,m.gather||0))
    gather=damp(gather,build,dt,1.1); low=damp(low,sat(m.low||0),dt,1.5)
    // A short release trigger is never itself a bright flash. Sustained release opens the bell in a measured sequence.
    open=damp(open,after,dt,after>open?.62:.32)
    const beat=.5+.5*Math.sin(t*1.7+phase)
    heat=damp(heat,.09+.29*gather+.75*open+.055*low+.022*beat,dt,1.25)
    common.uHeat.value=heat; common.uOpen.value=open; common.uTime.value=t
    group.position.y=.05*Math.sin(t*.14+phase); group.rotation.y=.15*Math.sin(t*.10+phase); group.rotation.z=.035*Math.sin(t*.13+phase)
    for(let i=0;i<count;i++){
      const delay=.08+.19*(i/count), amount=smooth((open-delay)/(.78-delay)), hinge=hinges[i]
      hinge.rotation.x=-.07-.09*gather+.81*amount+.021*Math.sin(t*.84+i*.8+phase)*(1-.55*open)
      hinge.rotation.z=.045*Math.sin(i*2.399+phase)*amount;
      petals[i].rotation.y=phase+i/count*TAU+.04*Math.sin(t*.23+i)*amount
    }
    common.uLamp.value.set(0,.20+group.position.y,0)
    core.scale.set(1.1+.20*open,1.70-.12*gather+.25*open,1.1+.20*open)
    const portrait=Math.max(1,.56/eye.aspect), dist=(12.3+4.1*open)*portrait
    const a=.15*Math.sin(t*.11+phase)+.14
    eye.position.set(Math.sin(a)*dist,1.8+.20*Math.sin(t*.11)+.36*open,Math.cos(a)*dist)
    eye.lookAt(0,.47+.25*open,0); halo.quaternion.copy(eye.quaternion)
  }
  resize(width,height); step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const r of resources)r.dispose()}}
}
