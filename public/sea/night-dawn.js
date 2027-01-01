// One continuous dawn over impossible distances. Nothing is replaced at
// release: air, valleys and the same mountains are disclosed by rising light.
export const about={name:"dawn",says:"the edge of the earth lifts from night and an immense valley takes light"}

const ATM=`
uniform float altitude,now;
uniform vec3 sun;
const vec3 BETA_R=vec3(.052,.112,.258);
const vec3 BETA_M=vec3(.055,.050,.046);
float airmass(float h){return 1./max(.105,h+.105);}
vec3 sunThrough(float h){return exp(-(BETA_R+BETA_M)*airmass(h));}
float daylight(float h){return smoothstep(-.205,.005,h);}
vec3 atmosphere(vec3 ray){
  float h=max(ray.y,0.);
  float distanceAir=airmass(h);
  float mu=clamp(dot(ray,sun),-1.,1.);
  float rayleigh=.75*(1.+mu*mu);
  float g=.76;
  float mie=(1.-g*g)/pow(max(1.+g*g-2.*g*mu,.001),1.5);
  vec3 tr=sunThrough(altitude);
  // Closed-form, single-scattering integral for an exponential air column.
  // The wavelength-specific extinction is shared by the terrain lighting.
  vec3 extinct=BETA_R+BETA_M;
  vec3 scatter=(BETA_R*rayleigh+BETA_M*.56*min(mie,2.8))/extinct;
  vec3 one=tr*scatter*(1.-exp(-extinct*distanceAir));
  // Diffuse second scatter: light redirected by the upper illuminated air.
  vec3 bounce=vec3(.26,.43,.86)*(1.-exp(-BETA_R*distanceAir))*.105;
  float earthShadow=smoothstep(-.14,.045,altitude+max(ray.y,0.)*.22);
  vec3 night=vec3(.0025,.0050,.012)*(1.+.6*(1.-h));
  float quietRim=exp(-h*14.)*(.48+.52*pow(max(mu,0.),4.));
  night+=vec3(.006,.014,.021)*quietRim;
  float solarRim=exp(-h*12.)*pow(max(mu,0.),5.)*daylight(altitude);
  // Rays close to the skyline travel through a longer column: they lose
  // more blue light than high sky. Keep that belt thin and directional.
  float belt=(ray.y-.041)/.046;
  vec3 horizontalRay=normalize(vec3(ray.x,0.,ray.z)+vec3(.00001,0.,0.));
  vec3 horizontalSun=normalize(vec3(sun.x,0.,sun.z));
  float direction=pow(max(dot(horizontalRay,horizontalSun),0.),26.);
  vec3 warmPath=exp(-extinct*airmass(altitude)*1.77);
  vec3 horizon=warmPath*exp(-belt*belt)*(.33+.34*direction)*daylight(altitude);
  return night+(one*.43+bounce)*daylight(altitude)*(.30+.70*earthShadow)+tr*solarRim*.095+horizon;
}
`
const SKYV=`
varying vec2 v;
void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}
`
const SKY=ATM+`
varying vec2 v;
uniform mat3 basis;
uniform float aspect,seed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
float cloudNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec2 p=v*vec2(aspect,1.)*.488;
  vec3 rd=normalize(basis*vec3(p,-1.));
  vec3 col=atmosphere(rd);
  // A few long, faint, irregular high wisps. Angularly anchored, not
  // horizontal stripes; quiet sky retains its star-filled space.
  vec2 cp=vec2(atan(rd.x,-rd.z)*4.3+now*.008,rd.y*21.);
  cp.y+=cloudNoise(cp*vec2(.64,.33)+vec2(9.,2.))*1.1;
  float wisps=cloudNoise(cp)*.74+cloudNoise(cp*vec2(1.9,1.7))*.26;
  float cloud=smoothstep(.73,.90,wisps)*smoothstep(.10,.17,rd.y)*(1.-smoothstep(.29,.45,rd.y));
  col+=vec3(.006,.009,.014)*cloud*daylight(altitude);
  col+=sunThrough(altitude)*cloud*.006*daylight(altitude)*pow(max(dot(rd,sun),0.),9.);
  // A rotating direction-space star field, not screen noise. The
  // finite width of each star softens tiny changes in camera direction.
  float ang=now*.008;
  vec3 r=vec3(rd.x*cos(ang)-rd.y*sin(ang),rd.x*sin(ang)+rd.y*cos(ang),rd.z);
  vec2 uv=vec2(atan(r.x,-r.z)*130.,asin(clamp(r.y,-1.,1.))*130.);
  vec2 id=floor(uv),f=fract(uv)-vec2(.5);
  float chance=hash(id);
  vec2 offset=vec2(hash(id+vec2(4.,1.)),hash(id+vec2(7.,13.)))-vec2(.5);
  f-=offset*.65;
  float size=.045+.058*hash(id+vec2(11.,2.));
  float star=exp(-dot(f,f)/(size*size))*smoothstep(.971,.998,chance);
  star*=smoothstep(.035,.18,rd.y)*(1.-smoothstep(-.145,-.042,altitude));
  col+=vec3(.56,.72,1.)*star*.90;
  float cosine=dot(rd,sun);
  float disc=smoothstep(cos(.0235),cos(.0185),cosine);
  float visible=smoothstep(-.046,.035,altitude);
  vec3 diskLight=vec3(5.8)*sunThrough(altitude)*exp(-BETA_R*airmass(altitude)*.45);
  col+=diskLight*disc*visible;
  float aureole=exp(-(1.-cosine)*1800.);
  col+=diskLight*aureole*.031*visible;
  gl_FragColor=vec4(col,1.);
}`
const LANDV=`
varying vec3 wp,wn;
varying vec2 vTex;
void main(){
  wp=(modelMatrix*vec4(position,1.)).xyz;wn=normalize(mat3(modelMatrix)*normal);
  vTex=uv;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const LAND=ATM+`
varying vec3 wp,wn;
varying vec2 vTex;
uniform float shadowAngle,baseY,rangeY,distanceBand,seed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
float mineral(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec3 ray=wp-cameraPosition;float d=length(ray);ray/=max(d,.001);
  vec3 n=normalize(wn);
  float elev=clamp((wp.y-baseY)/rangeY,0.,1.);
  float grazing=max(dot(n,sun),0.);
  float shadow=shadowAngle+(.036*(1.-elev));
  float direct=smoothstep(shadow-.012,shadow+.022,altitude);
  float skyFill=daylight(altitude);
  float grain=mineral(wp.xz*.012)*.68+mineral(wp.xz*.055)*.32;
  float channel=mineral(vec2(wp.x*.020,wp.z*.006+wp.y*.012));
  float slope=1.-max(n.y,0.);
  float nearDetail=1.-smoothstep(900.,6700.,d);
  // Dendritic weathering follows the broad relief; small fine variations
  // appear on lit rock but vanish before becoming pixel texture in haze.
  float channelWarp=mineral(wp.xz*.007+wp.y*.003);
  float erosion=mineral(vec2(wp.x*.043+wp.z*.013+channelWarp*2.,wp.z*.013+wp.y*.019));
  float trench=1.-smoothstep(.025,.14,abs(erosion-.50));
  float stratum=mineral(vec2(wp.x*.015,wp.y*.06+wp.z*.012));
  vec3 rock=mix(vec3(.013,.017,.037),vec3(.049,.046,.071),grain);
  rock=mix(rock,vec3(.024,.031,.057),channel*.36*(1.-slope));
  rock*=1.-nearDetail*(.085*trench+.07*(1.-stratum))*smoothstep(.08,.72,slope);
  // Weak sky illumination preserves shadowed mountains as mountains;
  // sunlight reaches the high crests and then spills down the slopes.
  vec3 col=rock*(.27+.72*skyFill)*(.55+.45*max(n.y,0.));
  col+=vec3(.004,.009,.017)*max(n.y,0.)*(.5+.5*elev)*(1.-skyFill*.6);
  col+=sunThrough(altitude)*direct*(.026+.48*grazing)*rock*(2.+grain);
  col+=sunThrough(altitude)*direct*.065*pow(grazing,.85)*(.6+.4*elev);
  float terminator=(altitude-shadow)/.012;
  float wakeRim=exp(-terminator*terminator)*sqrt(grazing)*(.25+.75*elev);
  col+=sunThrough(altitude)*wakeRim*.20*vec3(1.,.75,.62);
  float east=smoothstep(-.10,.17,ray.x);
  vec3 warmRidge=sunThrough(altitude)*exp(-BETA_R*airmass(altitude)*.45);
  col+=warmRidge*direct*pow(grazing,.65)*(.035+.10*east)*(.45+.55*elev);
  float contour=smoothstep(.20,.72,grazing)*(1.-smoothstep(.58,.97,n.y))*smoothstep(.58,.94,elev);
  col+=warmRidge*direct*contour*(.045+.12*east);
  float lip=nearDetail*smoothstep(.42,.81,elev)*smoothstep(.17,.61,grazing)*(1.-trench)*stratum;
  col+=warmRidge*direct*lip*(.012+.023*east);
  float ridge=smoothstep(.60,.94,elev)*smoothstep(.74,.99,max(n.y,0.));
  col+=sunThrough(altitude)*direct*ridge*.065+warmRidge*direct*ridge*east*.12;
  // The long, height-sensitive atmospheric column accumulates across
  // separate valley distances; darker low slopes hold more fog.
  float lowAir=exp(-max(wp.y-baseY,0.)/max(rangeY*.48,40.));
  float optical=d*(.000052+.000095*lowAir);
  float fog=1.-exp(-optical);
  vec3 haze=atmosphere(normalize(vec3(ray.x,max(ray.y,.015),ray.z)));
  haze*=.62+.38*direct;
  // The foreground stays a dark silhouette even in the calm daylight.
  gl_FragColor=vec4(mix(col,haze,fog*.89),1.);
}`
const MIST=ATM+`
varying vec3 wp,wn;
varying vec2 vTex;
uniform float shadowAngle,depthDensity,seed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec3 ray=normalize(wp-cameraPosition);
  vec2 e=min(vTex,vec2(1.)-vTex);
  float edge=smoothstep(0.,.16,e.x)*smoothstep(0.,.23,e.y);
  float roll=noise2(wp.xz*.003+vec2(now*.018,0.));
  float broad=noise2(wp.xz*.0011+vec2(seed,now*.006));
  // Analytical optical depth through a soft density slab, with a slowly
  // drifting broad modulation and vanishing boundaries.
  float optical=depthDensity*edge*(.42+.58*roll)*(.55+.45*broad)/max(abs(ray.y),.08);
  float opacity=1.-exp(-optical);
  float threshold=shadowAngle+(broad-.5)*.024;
  float lit=smoothstep(threshold-.008,threshold+.035,altitude);
  vec3 tr=sunThrough(altitude);
  vec3 cool=atmosphere(normalize(vec3(ray.x,max(ray.y,.018),ray.z)))*.56;
  float forward=pow(max(0.,dot(ray,sun)),7.);
  float east=smoothstep(-.07,.15,ray.x);
  float beam=pow(max(0.,dot(ray,sun)),15.);
  vec3 warmPath=tr*exp(-BETA_R*airmass(altitude)*.4);
  vec3 col=cool+tr*lit*(.018+.16*forward)*vec3(1.,.83,.80)+warmPath*lit*east*beam*.285;
  gl_FragColor=vec4(col,opacity*(.58+.065*smoothstep(.08,.15,depthDensity)));
}`
const WINDOW=ATM+`
void main(){
  float lamp=1.-smoothstep(-.07,.13,altitude);
  gl_FragColor=vec4(mix(vec3(.16,.17,.13),vec3(3.5,1.25,.29),lamp),1.);
}`

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=(a,b,dt,k)=>a+(b-a)*(1-Math.exp(-dt*k))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
export function create({THREE,seed,width,height,quality={detail:.55}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/height,.2,32000)
  const owned=[],keep=o=>(owned.push(o),o)
  const detail=Math.max(.42,Math.min(1,quality.detail??.55))
  const scalar=((seed%997+997)%997)/997*19.
  const shared={altitude:{value:-.214},now:{value:0},sun:{value:new THREE.Vector3()},
    basis:{value:new THREE.Matrix3()},aspect:{value:width/height},seed:{value:scalar}}
  const mat=(v,f,u,more={})=>keep(new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:u,toneMapped:false,...more}))
  const sky=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),
    mat(SKYV,SKY,shared,{depthWrite:false,depthTest:false}))
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)

  // Erosion-inspired ridge profiles. A broad ridge turns into branching
  // channels; on steeper parts the fine detail is greater, in basins smaller.
  const rnd=(x,z)=>{const n=Math.sin(x*127.1+z*311.7+scalar*17.1)*43758.5453;return n-Math.floor(n)}
  const noise=(x,z)=>{
    const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b)
    const m=rnd(a,b)*(1-u)+rnd(a+1,b)*u,n=rnd(a,b+1)*(1-u)+rnd(a+1,b+1)*u
    return m*(1-v)+n*v
  }
  const fractal=(x,z)=>noise(x,z)*.56+noise(x*2.03+3.2,z*2.07-1.7)*.28+noise(x*4.17-2,z*4.11+7)*.16
  // z centre, width, depth, low basin height, elevation range, shadow angle.
  // As distances increase, the same modest angular ridge appears immensely bigger.
  const bands=[
    [-660,1700,640,37,255,.115],
    [-1420,3500,990,60,324,.096],
    [-2450,5600,1460,82,420,.079],
    [-3980,8600,1790,115,590,.057],
    [-6200,13300,2670,180,810,.038],
    [-9560,19600,4180,240,1130,.022],
    [-14900,29200,6800,330,1740,.007]
  ]
  function heightAt(i,x,z){
    const [center,wide,depth,base,h]=bands[i]
    const xx=x/wide*5.6,zz=(z-center)/depth
    const bend=(fractal(xx*.67+i*5.,i*.87)-.5)*.42
    const offset=zz-bend
    const mantle=Math.exp(-offset*offset*(offset>0?8.4+i*.29:14.2-i*.38))
    const crag=1.-Math.abs(2.*noise(xx*(2.6+i*.13)+i*7.,i*2.7)-1.)
    const saw=1.-Math.abs(2.*noise(xx*4.2+i*1.9,zz*1.5+i*3.4)-1.)
    let profile=.36+.62*fractal(xx*(1.45+i*.14)+i*4.,i*3.8)+.16*crag+.09*saw
    // One distant, left-of-sun summit and a cut valley beside it give the
    // eye a specific place, rather than seven interchangeable ridgelines.
    if(i===4){const focus=(xx+.23)/.32,cut=(xx-.43)/.29;profile+=.31*Math.exp(-focus*focus)-.19*Math.exp(-cut*cut)}
    if(i===5){const basin=(xx-.44)/.40;profile-=.15*Math.exp(-basin*basin)}
    const slope=Math.abs(fractal(xx+.055,zz*3.+i)-fractal(xx-.055,zz*3.+i))
    const channel=1.-Math.abs(2.*noise(xx*6.7+i,zz*10.1+i*2.)-1.)
    const cuts=channel*channel*(.105+.22*slope)*mantle
    const rough=fractal(xx*7.3+i,zz*14.+i*6.)-.5
    return base+h*(mantle*(profile-cuts)+rough*(.070+.20*slope))+
      h*.045*Math.sin(xx*1.2+i)*mantle
  }
  for(let i=0;i<bands.length;i++){
    const [center,wide,depth,base,h,angle]=bands[i]
    const nx=Math.round(184*detail),nz=Math.round(54*detail)
    const P=new Float32Array((nx+1)*(nz+1)*3),UV=new Float32Array((nx+1)*(nz+1)*2)
    const I=[]
    let at=0,qt=0
    for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
      const x=(k/nx-.5)*wide,z=center+(j/nz-.5)*depth
      P[at++]=x;P[at++]=heightAt(i,x,z);P[at++]=z
      UV[qt++]=k/nx;UV[qt++]=j/nz
    }
    for(let j=0;j<nz;j++)for(let k=0;k<nx;k++){
      const a=j*(nx+1)+k,b=a+nx+1
      I.push(a,b,a+1,a+1,b,b+1)
    }
    const geo=keep(new THREE.BufferGeometry())
    geo.setAttribute("position",new THREE.BufferAttribute(P,3))
    geo.setAttribute("uv",new THREE.BufferAttribute(UV,2))
    geo.setIndex(I);geo.computeVertexNormals()
    const u={...shared,shadowAngle:{value:angle},baseY:{value:base},rangeY:{value:h},distanceBand:{value:-center}}
    const land=new THREE.Mesh(geo,mat(LANDV,LAND,u))
    scene.add(land)
    // Soft, bounded volume approximated by an analytic density integral.
    // Each sheet is at the base of an actual valley, behind its nearest ridge.
    if(i>0){
      const mistGeo=keep(new THREE.PlaneGeometry(wide*.86,depth*.79))
      mistGeo.rotateX(-Math.PI/2)
      const mistU={...shared,shadowAngle:{value:angle+.012},depthDensity:{value:.026+.021*i}}
      const mist=new THREE.Mesh(mistGeo,mat(LANDV,MIST,mistU,{
        transparent:true,depthWrite:false,side:THREE.DoubleSide
      }))
      mist.position.set(0,base+h*.19,center+depth*.34)
      mist.renderOrder=20-i
      scene.add(mist)
    }
  }

  // One small window provides the ruler for this landscape. No hero
  // figure is added here. It belongs to the caller, below the skyline.
  const wx=-108,wz=-545,wy=heightAt(0,wx,wz)+2.6
  const shelter=new THREE.Mesh(keep(new THREE.BoxGeometry(6.5,4.1,5.2)),
    keep(new THREE.MeshBasicMaterial({color:new THREE.Color(.008,.010,.015),toneMapped:false})))
  shelter.position.set(wx,wy,wz)
  scene.add(shelter)
  const roof=new THREE.Mesh(keep(new THREE.CylinderGeometry(0,4.8,2.1,4,1)),
    keep(new THREE.MeshBasicMaterial({color:new THREE.Color(.009,.011,.015),toneMapped:false})))
  roof.rotation.y=Math.PI*.25;roof.position.set(wx,wy+2.8,wz);scene.add(roof)
  const pane=new THREE.Mesh(keep(new THREE.PlaneGeometry(3.0,1.45)),
    mat(`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,WINDOW,shared))
  pane.position.set(wx+.4,wy+.15,wz+2.62);scene.add(pane)

  let pre=0,reveal=0,time=0,travel=0,lateRise=0
  const aim=new THREE.Vector3()
  const update=()=>{
    const alt=-.214+.195*pre+.192*(.65*reveal+.35*smooth(reveal))+lateRise
    shared.altitude.value=alt
    shared.sun.value.set(.16,Math.sin(alt),-Math.cos(alt)).normalize()
    shared.now.value=time
    eye.position.set(-20+travel*32,365+travel*16,55-travel*140)
    aim.set(eye.position.x+6,eye.position.y-113-eye.position.z*.015,eye.position.z-1000)
    eye.lookAt(aim);eye.updateMatrixWorld()
    shared.basis.value.setFromMatrix4(eye.matrixWorld)
  }
  update()
  return{scene,eye,
    step({dt,music:m}){
      dt=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0
      time+=dt
      // Before release, a rising level/build/gather can only carry dawn
      // forward. The breath brings us to a burning but still dark rim.
      const target=clamp(.18*clamp(m.level??0)+.62*clamp(m.build??0)+.23*clamp(m.gather??0))
      pre=Math.max(pre,ease(pre,target,dt,.90))
      if(Math.max(clamp(m.release??0),clamp(m.after??0))>.10)
        reveal=clamp(reveal+dt/6.4)
      if(reveal>.97)lateRise=Math.min(.018,lateRise+dt*.0025)
      // Once the ridge is visible it stays visible; no return to night.
      travel=ease(travel,Math.max(pre*.19,reveal),dt,.26)
      update()
    },
    resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix();shared.aspect.value=w/h},
    dispose(){for(const o of owned)o.dispose()}
  }
}
