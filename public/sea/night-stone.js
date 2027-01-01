// A geological thin section that becomes a place. The grains share real Voronoi edges;
// their interiors sink into polygonal niches as the whole wall opens into a vast concave vault.
// Retardance and extinction angle are properties of each grain, not a coloured noise texture.
export const about={name:"stone",says:"a stone wall turns into an immense vaulted cavern of polarized colour"}
const clamp=x=>Math.max(0,Math.min(1,x))
export function create({THREE,seed,width,height,quality={detail:.55}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(54,width/height,.08,1000)
  const detail=clamp(quality.detail??.55),owned=[],keep=x=>(owned.push(x),x)
  let state=(seed|0)^0x31a2017b
  const random=()=>{state=state+0x6D2B79F5|0;let x=Math.imul(state^state>>>15,1|state);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}
  const minX=-135,maxX=135,minY=-148,maxY=148,cols=35+Math.floor(detail*8),rows=39+Math.floor(detail*9)
  const dx=(maxX-minX)/cols,dy=(maxY-minY)/rows,sites=[]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    // Some cells grow into their neighbours: a range of sizes, never a grid of even dots.
    const px=minX+(i+.5)*dx,py=minY+(j+.5)*dy
    const density=.5+.5*Math.sin(px*.046+py*.019)*Math.cos(py*.038-.3*Math.sin(px*.041))
    if(i>0&&j>0&&i<cols-1&&j<rows-1&&(i%3||j%3)&&random()<(.14+.54*(1-density)**2))continue
    const x=px+(random()-.5)*.80*dx,y=py+(random()-.5)*.80*dy
    const addGrain=(x,y)=>{const amber=Math.exp(-((x+27)**2+(y-65)**2)/590),violet=Math.exp(-((x-24)**2+(y-47)**2)/470)
      const arc=amber*amber*(3-2*amber),vio=violet*violet*(3-2*violet)
      const retard=690-242*arc+280*vio+(random()-.5)*32
      sites.push({x,y,angle:random()*Math.PI,retard,grain:random()})}
    addGrain(x,y)
    if(density>.84&&random()<.32)addGrain(px+(x<px?.29:-.29)*dx,py+(y<py?.27:-.27)*dy)
  }
  // Exact half-plane clipping in the plane. Edges on both sides derive from the same
  // bisector. Outer vertices follow the same cavern function, so there are no seam holes.
  function clip(poly,nx,ny,c){
    const out=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length], da=a[0]*nx+a[1]*ny-c,db=b[0]*nx+b[1]*ny-c
      if(da<=0)out.push(a)
      if((da<=0)!==(db<=0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
    }
    return out
  }
  const P=[], C=[], G=[], R=[], I=[]
  const radial=[0,.16,.35,.55,.74,.88,.96,1],recess=[1,.988,.90,.72,.43,.16,.04,0]
  for(const site of sites){
    let poly=[[minX,minY],[maxX,minY],[maxX,maxY],[minX,maxY]]
    for(const b of sites){
      if(b===site)continue
      const nx=b.x-site.x,ny=b.y-site.y
      // Finite bounding rectangle; distant bisectors cannot cut a polygon whose
      // every vertex is nearer than half that distance to this site.
      let furthest=0
      for(const p of poly)furthest=Math.max(furthest,(p[0]-site.x)**2+(p[1]-site.y)**2)
      if(nx*nx+ny*ny>4*furthest)continue
      poly=clip(poly,nx,ny,(b.x*b.x+b.y*b.y-site.x*site.x-site.y*site.y)*.5)
      if(poly.length<3)break
    }
    if(poly.length<3)continue
    // Shared edge midpoints in the steep cavern zone let its real surface curve
    // without elongating a single triangle across several metres of curved wall.
    const subdiv=[]
    for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length],x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;subdiv.push(a);if(Math.abs(x+6)<55&&Math.abs(y-42)<77)subdiv.push([x,y])}poly=subdiv
    let area=0
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-a[1]*b[0]}
    const size=Math.sqrt(Math.abs(area)*.5),start=P.length/3,k=poly.length
    for(let j=0;j<radial.length;j++)for(const p of poly){
      const t=radial[j],x=site.x+(p[0]-site.x)*t,y=site.y+(p[1]-site.y)*t
      P.push(x,y,-126);C.push(site.x,site.y);G.push(site.angle,site.retard,site.grain,size);R.push(t,recess[j])
    }
    for(let j=0;j<radial.length-1;j++)for(let i=0;i<k;i++){
      const a=start+j*k+i,b=start+j*k+(i+1)%k,c=a+k,d=b+k;I.push(a,b,c,b,d,c)
    }
  }
  const geo=keep(new THREE.BufferGeometry())
  geo.setAttribute("position",new THREE.Float32BufferAttribute(P,3));geo.setAttribute("aCenter",new THREE.Float32BufferAttribute(C,2));geo.setAttribute("aCell",new THREE.Float32BufferAttribute(G,4));geo.setAttribute("aShape",new THREE.Float32BufferAttribute(R,2));geo.setIndex(I)
  const u={uOpen:{value:0},uBuild:{value:0},uGather:{value:0},uFilter:{value:0},uLamp:{value:new THREE.Vector2(-12,28)},uLow:{value:0}}
  const vert=`attribute vec2 aCenter,aShape;attribute vec4 aCell;
varying vec3 vP;varying vec2 vXY,vCenter,vShape;varying vec4 vCell;varying float vRelease,vMouth,vDepth;
uniform float uOpen;
float wave(vec2 p){float delay=clamp(.28+.0021*p.x-.0019*p.y+.035*sin(p.y*.047),.02,.68);return smoothstep(delay,max(delay+.29,.31),uOpen);}
void main(){
  vec3 p=position;vXY=p.xy;vCenter=aCenter;vCell=aCell;vShape=aShape;
  float local=wave(aCenter),whole=smoothstep(.02,.95,uOpen);
  vec2 q=(p.xy-vec2(-6.+6.*sin((p.y-40.)*.042),42.))/vec2(39.,60.);
  // A continuous, vaulted canyon opens. Its deepest cells existed in the flat
  // section in frame one. Adjacent polygon rims move together, but each cup
  // has its own depth and curved shoulders below the rim.
  float mouth=length(q)*(1.+.079*sin(q.y*4.)+.051*cos(q.x*5.+q.y*2.)+.014*sin(q.x*10.-q.y*3.));
  float collar=1.-smoothstep(.54,1.22,mouth),passage=1.-smoothstep(.05,.93,mouth);
  float bulk=62.*collar+103.*passage;
  float lip=(1.-smoothstep(.05,.25,abs(mouth-.99)));
  float slope=smoothstep(.16,.44,mouth)*(1.-smoothstep(.84,1.18,mouth));
  float well=aCell.w*(.56+.76*aCell.z)*(1.+.25*collar)*(1.-.67*slope);
  float relief=.12*sin(p.x*.53+p.y*.31)+.085*sin(p.y*1.07-p.x*.83);
  p.z-=whole*bulk + aShape.y*(.38+local*well)+relief;
  p.z+=whole*lip*(4.0+2.4*sin(q.y*5.+q.x*3.));vMouth=mouth;vDepth=bulk/165.;
  vP=(modelMatrix*vec4(p,1.)).xyz;vRelease=local;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
  const frag=`varying vec3 vP;varying vec2 vXY,vCenter,vShape;varying vec4 vCell;varying float vRelease,vMouth,vDepth;
uniform float uOpen,uBuild,uGather,uFilter,uLow;uniform vec2 uLamp;
float mineralHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float mineralNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mineralHash(i),mineralHash(i+vec2(1,0)),f.x),mix(mineralHash(i+vec2(0,1)),mineralHash(i+vec2(1,1)),f.x),f.y);}
float band(float nm,float retard){float ph=3.14159265*retard/nm;return sin(ph)*sin(ph);}
vec3 interference(float d){
  // Crossed polarizers: retardance in nm, intensity sin²(pi*retardance/lambda).
  // Integrate two representative wavelengths per broad linear RGB sensor band
  // instead of choosing colours by hue. This is a three-channel approximation.
  return vec3(.58*band(625.,d)+.42*band(600.,d),.55*band(545.,d)+.45*band(520.,d),.59*band(455.,d)+.41*band(475.,d));
}
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(N,V)<0.)N=-N;
  vec2 mineral=vXY*.43;float coarse=mineralNoise(mineral),fine=mineralNoise(mineral*2.35+7.1);
  float bump=coarse*.68+fine*.32;vec2 rough=vec2(mineralNoise(mineral+vec2(.13,0))-coarse,mineralNoise(mineral+vec2(0,.13))-coarse);
  N=normalize(N+vec3(rough*.43,0.));
  vec2 p=vXY-vCenter, axis=vec2(cos(vCell.x),sin(vCell.x));
  float stripe=dot(p,axis)*(1.2+34./max(vCell.w,1.));float stripeWidth=fwidth(stripe);
  float twin=.5+.5*cos(stripe);twin=mix(twin,.5,smoothstep(.35,2.1,stripeWidth));
  float twinIndex=.25+.75*smoothstep(.15,.75,vCell.z);
  float twins=(twin-.5)*.057*twinIndex;
  float edgeWidth=max(fwidth(vShape.x),.006);
  float border=smoothstep(.959-edgeWidth+.018*(coarse-.5),.997,vShape.x);
  // A few dark cleavage lines pass across one grain, not the whole screen.
  float seamDist=abs(dot(p,vec2(-axis.y,axis.x))+.21*sin(dot(p,axis)*1.1));
  float crack=(1.-smoothstep(.025,.075+fwidth(seamDist),seamDist))*smoothstep(.70,.93,vCell.z)*(.35+.65*coarse);
  vec2 lightUV=(vCenter-uLamp)/vec2(23.,32.);float lampReach=exp(-dot(lightUV,lightUV));
  float angle=sin(2.*(vCell.x-uFilter));float extinction=angle*angle;
  float quiet=lampReach*smoothstep(.82,.99,extinction)*(.10+.35*uBuild)*(1.-uGather);
  float opened=vRelease*(.22+.58*extinction);
  float colorAmount=max(quiet,opened);
  // The companion hangs below the main vault: upper geology has color, lower stone
  // remains a quiet cool dark field and never becomes a bright variegated mosaic.
  float upper=.24+.76*smoothstep(-42.,36.,vCenter.y),lower=.40+.60*smoothstep(-54.,22.,vXY.y);
  colorAmount*=upper;
  vec3 rawHue=interference(vCell.y),hue=rawHue;float chroma=(vCell.y<490.||vCell.y>940.)?.47:.30;
  float silver=dot(hue,vec3(.2126,.7152,.0722));hue=mix(vec3(silver),hue,chroma);
  float pale=.65+.35*vCell.z;
  vec3 gray=mix(vec3(.052,.058,.066),vec3(.086,.088,.093),vCell.z)*(.67+.61*bump+twins);
  vec3 cavernLight=normalize(vec3(-29.,68.,-93.)-vP);float direct=.13+.87*max(dot(N,normalize(mix(normalize(vec3(-.69,.47,.50)),cavernLight,uOpen))),0.);
  float contact=mix(1.,.43,pow(vShape.y,1.4)*vRelease);
  float distant=length(cameraPosition-vP);
  float fade=1.-exp(-distant*.0028);
  vec3 c=gray*(.43+.74*direct+.44*lampReach)*contact;
  // Broad coherent mineral strata acquire colour from a single grazing source; recesses stay dark.
  float caveShade=mix(1.,.46+.54*exp(-dot((vXY+vec2(15.,-38.))/vec2(39.,51.),(vXY+vec2(15.,-38.))/vec2(39.,51.))),uOpen);
  vec3 pigment=mix(gray,hue*(.11+.38*direct),.58)*(.48+.52*contact)*pale*caveShade*(.80+.36*bump+.06*(twin-.5));
  c=mix(c,pigment,colorAmount*.58);
  c*=mix(1.,mix(.64,.82,uOpen),border*.83+crack*.29);
  // The main aperture is spatial, not a radial stain: thick near collar, illuminated
  // upper-left side, receding middle walls, and a dark passage where they meet.
  float collarLight=smoothstep(.64,.84,vMouth)*(1.-smoothstep(1.03,1.24,vMouth))*(.64+.36*coarse);
  float sideLit=.20+.80*smoothstep(-27.,16.,-vXY.x)*(.28+.72*smoothstep(8.,51.,vXY.y));
  c+=vec3(.12,.15,.16)*collarLight*sideLit*direct*contact*uOpen;
  float wallFacet=smoothstep(.27,.49,vMouth)*(1.-smoothstep(.94,1.18,vMouth));
  // A broad crystal face, not its outline, catches the singular upper-left light.
  float crystal=(.47+.53*bump)*(.36+.64*direct)*(.47+.53*contact);
  c+=mix(vec3(.10,.14,.145),hue*.19,.34)*wallFacet*sideLit*crystal*uOpen;
  // A coherent vein of large luminous mineral faces runs down the upper-left side of
  // the opening, where its surfaces turn into the one grazing light. It is not an edge outline.
  float veinX=(vXY.x+31.-6.*sin((vXY.y-43.)*.058))/10.;
  float vein=exp(-veinX*veinX)*smoothstep(25.,46.,vXY.y)*(1.-smoothstep(70.,98.,vXY.y));
  float facetGlow=(.46+.54*direct)*(.55+.45*contact)*(.69+.31*bump);
  c+=mix(vec3(.16,.24,.25),hue*.32,.35)*vein*facetGlow*uOpen;
  // Rounded mineral faces have broad, softly shaded highlights. Fine outlines in the
  // deepest part of the passage fade into atmospheric shadow instead of radial streaks.
  float rear=smoothstep(.38,.86,vDepth)*uOpen;
  vec3 H=normalize(cavernLight+V);float roundFace=pow(max(0.,dot(N,H)),8.)*(1.-smoothstep(.78,.99,vShape.x));
  c+=vec3(.07,.10,.105)*roundFace*(.34+.66*contact)*wallFacet*sideLit*(1.-rear)*uOpen;
  float crystalGlow=smoothstep(.81,.98,extinction)*smoothstep(.62,.93,vCell.z)*smoothstep(.13,.36,vShape.x)*(1.-smoothstep(.72,.91,vShape.x));
  float glintReach=vein+lampReach*.28*smoothstep(19.,47.,vXY.y);
  c+=rawHue*.13*crystalGlow*min(glintReach,1.)*(.37+.63*direct)*upper*(1.-rear)*uOpen;
  float depthShadow=1.-.83*smoothstep(.40,.98,vDepth)*uOpen;c*=depthShadow;
  c=mix(c,vec3(.009,.017,.025)*(.85+.15*direct),rear*.38);
  float lip=(1.-smoothstep(.04,.18,abs(vShape.x-.91)))*vRelease;
  c+=hue*lip*.009*direct*upper*colorAmount;
  c=mix(c,vec3(.010,.019,.027),fade*.30);
  c*=lower;
  gl_FragColor=vec4(c,1.);
}`
  const mat=keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,side:THREE.DoubleSide}))
  const wall=new THREE.Mesh(geo,mat);wall.frustumCulled=false;scene.add(wall)
  // Deep space behind the deforming rim is calm. The opening is created by the wall moving,
  // not by a background image turning on.
  const backdropMat=keep(new THREE.ShaderMaterial({uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uOpen;void main(){vec2 q=v*vec2(1.2,1.);float haze=exp(-dot(q,q));gl_FragColor=vec4(vec3(.004,.009,.023)+vec3(.008,.017,.027)*haze*uOpen,1.);}`}))
  const backdrop=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),backdropMat);backdrop.renderOrder=-1000;backdrop.frustumCulled=false;scene.add(backdrop)
  let open=0,retained=0,build=0,gather=0,low=0,phase=((seed>>>0)%97)*.064,travel=0
  const camera=()=>{
    eye.position.set(Math.sin(phase*.13)*2+open*7,5+open*8,12-travel)
    eye.lookAt(-6+Math.sin(phase*.10)*2,18+open*13,-240-open*120);const fov=54+open*3;if(Math.abs(eye.fov-fov)>.03){eye.fov=fov;eye.updateProjectionMatrix()}
  }
  camera()
  return {scene,eye,step({dt,music}){
    const after=clamp(music.after??0),rise=clamp(music.build??0),breath=clamp(music.gather??0)
    retained=Math.max(retained,after*.68)
    open+=(Math.max(after,retained)-open)*(1-Math.exp(-dt*.71));build+=(rise-build)*(1-Math.exp(-dt*.74));gather+=(breath-gather)*(1-Math.exp(-dt*1.9))
    low+=(clamp(music.low??0)-low)*(1-Math.exp(-dt*2))
    phase+=dt*(.20+.38*clamp(music.air??0))*(1-.62*gather)
    travel+=(open*64-travel)*(1-Math.exp(-dt*.31))
    u.uOpen.value=open;u.uBuild.value=build;u.uGather.value=gather;u.uLow.value=low;u.uFilter.value=phase*.49+open*.55
    u.uLamp.value.set(-12+22*Math.sin(phase*.75),28+12*Math.sin(phase*.58+.7));camera()
  },resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix()},dispose(){for(let i=owned.length-1;i>=0;i--)owned[i].dispose()}}
}
