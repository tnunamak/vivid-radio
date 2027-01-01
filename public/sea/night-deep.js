// A city grown out of the vertical walls of a bottomless place. The little lamps on the balcony
// are our ruler: below them the terraces become towers, and far beyond the towers, another city.
export const about = {name: "deep", says: "a balcony above a city kilometres deep, opening its distant lights"}

const clamp = v => Math.max(0, Math.min(1, v))
export function create({THREE, seed, width, height, quality = {detail: .55}}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / height, .08, 3900)
  const detail = clamp(quality.detail ?? .55)
  let s = (seed | 0) ^ 0x2bb8c5b7
  const random = () => { s = s + 0x6D2B79F5 | 0; let k = Math.imul(s ^ s >>> 15, s | 1); k = k + Math.imul(k ^ k >>> 7, k | 61) ^ k; return ((k ^ k >>> 14) >>> 0) / 4294967296 }
  const between = (a,b) => a + (b-a)*random(), PI = Math.PI
  const own = {uOpen: {value: 0}, uBuild: {value: 0}, uLow: {value: 0}, uAspect: {value: width/height}}
  const owned = [], keep = o => (owned.push(o), o)
  const skyMat = keep(new THREE.ShaderMaterial({uniforms: own, depthTest:false, depthWrite:false,
    vertexShader:`varying vec2 v; void main(){v=position.xy; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v; uniform float uOpen,uBuild,uAspect;
void main(){vec2 p=v*vec2(uAspect,1.); float band=(p.y+.26)*1.55; float haze=exp(-band*band);
  float well=exp(-dot(p*vec2(1.9,.85),p*vec2(1.9,.85))); vec3 ink=vec3(.006,.011,.025);
  vec3 c=ink+vec3(.013,.025,.052)*haze+vec3(.021,.027,.055)*well;
  c+=vec3(.049,.041,.059)*well*(.12+.68*uOpen); gl_FragColor=vec4(c,1.);}` }))
  const sky = new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),skyMat)
  sky.frustumCulled=false; sky.renderOrder=-1000; scene.add(sky)

  // Window count derives from the module's physical dimensions: far faces have more districts.
  const vert = `varying vec3 vP,vQ,vN,vDims; varying float vTone;
void main(){vec4 q=instanceMatrix*vec4(position,1.); vQ=position;
  vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
  vDims=vec3(length(a),length(b),length(c));
  vec3 nn=a*normal.x/max(dot(a,a),.0001)+b*normal.y/max(dot(b,b),.0001)+c*normal.z/max(dot(c,c),.0001);
  vP=(modelMatrix*q).xyz; vN=normalize(mat3(modelMatrix)*nn); vTone=fract(sin(dot(instanceMatrix[3].xz,vec2(.137,.179)))*173.37);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const shade = `varying vec3 vP,vQ,vN,vDims; varying float vTone; uniform float uOpen,uBuild,uLow;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 air(vec3 colour){float d=length(vP-cameraPosition); float f=1.-exp(-d*.00165); vec3 mist=mix(vec3(.025,.043,.079),vec3(.065,.060,.099),uOpen*.65);
  return mix(colour,mist,f*.93);}
float lightHere(){vec3 n=normalize(vN); return .62+.38*max(dot(n,normalize(vec3(-.35,.78,.51))),0.);}
float rimHere(){return pow(max(0.,1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)))),2.4);}
`
  const faceMat=keep(new THREE.ShaderMaterial({uniforms:own,vertexShader:vert,fragmentShader:shade+`
void main(){float dist=length(vP-cameraPosition), a=length(vQ.xz)>.0001?atan(vQ.z,vQ.x)/6.2831853+.5:.5;
  float floors=clamp(floor(vDims.y/4.2),3.,160.), columns=clamp(floor(vDims.x*1.5),4.,150.);
  vec2 tile=vec2(a*columns,(vQ.y+.5)*floors); vec2 id=floor(tile), f=fract(tile);
  float fw=max(fwidth(tile.x),fwidth(tile.y));
  float slot=1.-smoothstep(.23,.23+max(.012,fw*.48),abs(f.x-.5));
  float top=1.-smoothstep(.32,.32+max(.012,fw*.43),length(vec2((f.x-.5)*.68,max(f.y-.5,0.))));
  float sill=smoothstep(.20-max(.012,fw*.35),.20+max(.012,fw*.35),f.y);
  float mask=slot*top*sill; float known=hash(id+vTone*47.);
  // Warm streets wake from this balcony towards the far walls, without a beat strobe or switch.
  float front=clamp((dist-16.)/1350.,0.,.86); float district=smoothstep(front-.10,front+.20,uOpen);
  float dwelling=mix(.10+.29*smoothstep(.47,.87,known),.42+.55*smoothstep(.16,.79,known),district);
  float fine=1.-smoothstep(.26,.85,fw); float window=mix(.19*(.35+.44*district),mask*dwelling,fine);
  float rib=.72+.28*cos(a*6.2831853*6.); float floorBands=.76+.24*mix(1.,smoothstep(.06,.16,f.y),fine);
  vec3 base=mix(vec3(.014,.021,.034),vec3(.060,.047,.079),vTone)*lightHere()*rib*floorBands;
  base+=vec3(.017,.032,.044)*rimHere()*(.5+.65*uOpen);
  vec3 amber=mix(vec3(.42,.21,.09),vec3(1.7,.84,.28),district); vec3 violet=vec3(.25,.31,.61);
  vec3 lamp=mix(amber,violet,mix(.18,.55*smoothstep(.58,.93,known),fine));
  // Window glow persists even when a floor is smaller than a pixel: its mean, not a noisy grid.
  vec3 col=base+lamp*window*(.20+.95*district)*(.88+.18*uLow);
  gl_FragColor=vec4(air(col),1.);}` }))
  const stoneMat=keep(new THREE.ShaderMaterial({uniforms:own,vertexShader:vert,fragmentShader:shade+`
void main(){float bands=.78+.22*sin(vQ.y*15.+vQ.x*5.); vec3 col=mix(vec3(.027,.032,.048),vec3(.073,.055,.081),vTone)*lightHere()*bands;
  float reach=exp(-length(vP-cameraPosition)*.095); col+=vec3(.12,.053,.018)*reach*(.6+.5*uOpen);
  col+=vec3(.018,.038,.054)*rimHere(); gl_FragColor=vec4(air(col),1.);}` }))
  const plantMat=keep(new THREE.ShaderMaterial({uniforms:own,vertexShader:vert,fragmentShader:shade+`
void main(){vec3 col=mix(vec3(.032,.072,.073),vec3(.115,.054,.105),vTone)*lightHere();
  col+=vec3(.05,.14,.11)*rimHere()*(.35+uOpen*.85); gl_FragColor=vec4(air(col),1.);}` }))
  const pearlMat=keep(new THREE.ShaderMaterial({uniforms:own,vertexShader:vert,fragmentShader:shade+`
void main(){float d=length(vP-cameraPosition); float district=smoothstep(clamp(d/1000.,0.,.86)-.08,clamp(d/1000.,0.,.86)+.23,uOpen);
  vec3 lamp=mix(vec3(1.46,.60,.18),vec3(2.38,1.25,.48),district); lamp*=.70+.3*abs(dot(normalize(vN),normalize(cameraPosition-vP)));
  gl_FragColor=vec4(air(lamp),1.);}` }))

  // Ribbed taper, tier by tier. Each silhouette is sculpted, rather than a stack of straight boxes.
  const body=keep(new THREE.CylinderGeometry(.73,1,1,14,10,false)); const pos=body.attributes.position
  for(let i=0;i<pos.count;i++) {
    let x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i), a=Math.atan2(z,x), h=y+.5
    let r=(.93+.12*Math.cos(a*7))*(.82+.18*Math.cos(h*PI*5)+.10*Math.sin(h*PI*9));
    if(h>.82) r*=1-.39*(h-.82)/.18; pos.setXYZ(i,x*r,y,z*r)
  }
  body.computeVertexNormals(); pos.needsUpdate=true
  const box=keep(new THREE.BoxGeometry(1,1,1)), disc=keep(new THREE.CylinderGeometry(1,.74,1,14,1)),
    arch=keep(new THREE.TorusGeometry(1,.12,6,12,PI)), rod=keep(new THREE.CylinderGeometry(.66,1,1,8,1)),
    pebble=keep(new THREE.IcosahedronGeometry(1,1)), ball=keep(new THREE.SphereGeometry(1,8,5))
  const bodies=[], slabs=[], ledges=[], arches=[], pillars=[], plants=[], pearls=[]
  const add=(list,x,y,z,sx,sy,sz,yaw=0,roll=0,pitch=0)=>list.push([x,y,z,sx,sy,sz,yaw,roll,pitch])
  function tower(x,z,r,h,top,full) {
    const yaw=between(-PI,PI); add(bodies,x,top-h*.5,z,r,h,r*.84,yaw)
    add(ledges,x,top-2.1,z,r*1.04,2.2,r*.91,yaw)
    if(!full)return
    // Broad horizontal shelves and gardens give the enormous stone human scale.
    const steps=2+Math.floor(detail*2)
    for(let f=0;f<steps;f++) {
      const yy=top-6-f*h/(steps+1), rr=r*(.83+.12*f)
      add(ledges,x,yy,z,rr*1.25,1.25,rr*1.07,yaw)
      for(let j=0;j<5;j++) {
        const a=yaw+j*PI*2/5, cx=x+Math.sin(a)*rr*.91,cz=z+Math.cos(a)*rr*.91
        add(pillars,cx,yy+1.6,cz,.43,2.8,.43)
        add(pearls,cx,yy+3.0,cz,.27,.33,.27)
        if((j+f)%2===0) {
          add(plants,cx+.7,yy+1.5,cz,.64,1.55,.60,a)
          add(plants,cx+1.0,yy+2.25,cz+.22,.48,.83,.46,a,.4)
        }
      }
    }
    for(let j=0;j<4;j++) { const a=yaw+j*PI/2; add(arches,x+Math.sin(a)*r*.47,top-2.8,z+Math.cos(a)*r*.47,r*.40,r*.69,r*.33,a) }
  }
  // Near lamps establish scale and never go dark.
  add(slabs,0,-1.35,7,13,1.9,14); add(ledges,0,-1.6,.25,6.7,.75,2.1)
  add(slabs,0,1.1,.8,13,.18,.36); add(slabs,0,-.55,.8,13,.23,.48)
  for(let j=-6;j<=6;j++) {add(pillars,j,-.02,.8,.13,2.1,.13); if(j<6)add(arches,j+.5,-.43,.8,.49,.89,.52)}
  for(const x of [-2.35,2.35,-5.6,5.6]) {
    add(pillars,x,1.02,.8,.24,2.4,.24); add(ledges,x,2.16,.8,.38,.24,.38); add(pearls,x,2.52,.8,.25,.37,.25); add(ledges,x,2.93,.8,.37,.11,.37)
  }
  for(const side of [-1,1]) for(let i=0;i<9;i++) {
    const x=side*between(4.35,6.0),z=between(2,12),h=between(.65,1.7)
    add(pillars,x,h*.4-.25,z,.09,h,.09,0,side*.2); add(plants,x+side*.28,h-.13,z,.25,.50,.29,0,side*.6)
  }
  // The first pair leaves an open sightline down the abyss. Irregular rows vanish below the lip.
  tower(-17,-38,7.1,92,11,true); tower(18,-43,7.8,110,16,true)
  tower(-31,-67,10,138,-8,true); tower(31,-76,10,145,3,true)
  for(let row=0;row<8;row++) {
    const z=-105-row*77, count=6+Math.floor(detail*6)
    for(let j=0;j<count;j++) {
      const x=(j-(count-1)*.5)*(19+row*4)+between(-7,7), radius=between(4.8,11.5)*(1+row*.15)
      tower(x,z+between(-18,18),radius,between(85,215)*(1+row*.23),between(-98,-13)-row*6,row<3)
    }
  }
  for(let i=0;i<8;i++) {
    const z=-83-i*64,y=-21-i*11,w=28+i*8;
    add(slabs,0,y,z,w,1.35,3.5)
    for(let j=-2;j<=2;j++){add(arches,j*w/5,y-10-i*.7,z,w/10,11+i*.75,2.4); add(pearls,j*w/5,y+1,z,.35,.45,.35)}
  }
  // The far wall is actual geometry: districts hundreds of near terrace units high.
  for(let i=0;i<11;i++) { const x=(i-5)*138+between(-32,32),z=-1040+between(-100,80),r=between(61,109);
    tower(x,z,r,between(520,870),between(-5,150),false)
    add(ledges,x,-153,z,r*1.36,7.5,r*.94)
  }
  for(let i=0;i<9;i++){const x=(i-4)*300+between(-65,65);tower(x,-2180+between(-180,140),between(160,230),between(950,1550),between(40,320),false)}

  const transform=new THREE.Object3D()
  function instanced(g,material,entries) {
    if(!entries.length)return
    const mesh=new THREE.InstancedMesh(g,material,entries.length)
    for(let i=0;i<entries.length;i++) {const p=entries[i];transform.position.set(p[0],p[1],p[2]);transform.scale.set(p[3],p[4],p[5]);transform.rotation.set(p[8],p[6],p[7]);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix)}
    mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere(); scene.add(mesh); owned.push(mesh)
  }
  instanced(body,faceMat,bodies); instanced(box,stoneMat,slabs); instanced(disc,stoneMat,ledges); instanced(arch,stoneMat,arches)
  instanced(rod,stoneMat,pillars); instanced(pebble,plantMat,plants); instanced(ball,pearlMat,pearls)
  let opened=0, gathered=0, drift=0, low=0
  const positionEye=()=>{
    // Move above the rail, never through it. On release lean just beyond and see streets below.
    const lean=opened*.97+gathered*.03
    eye.position.set(Math.sin(drift*.18)*.42,3.1+lean*1.7,11.8-lean*11.7)
    eye.lookAt(.1+Math.sin(drift*.11)*.8,-10-lean*76,-150+lean*15)
  }
  positionEye()
  return {scene,eye,
    step({dt,music}) {
      const after=clamp(music.after??0), build=clamp(music.build??0), l=clamp(music.low??0)
      opened+=(after-opened)*(1-Math.exp(-dt*1.25)); gathered+=(build-gathered)*(1-Math.exp(-dt*.8)); low+=(l-low)*(1-Math.exp(-dt*2))
      drift+=dt*(.20+.32*opened); own.uOpen.value=opened;own.uBuild.value=gathered;own.uLow.value=low; positionEye()
    },
    resize(w,h) {eye.aspect=w/h; eye.updateProjectionMatrix();own.uAspect.value=w/h},
    dispose() {for(let i=owned.length-1;i>=0;i--)owned[i].dispose()}
  }
}
