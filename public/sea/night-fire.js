// A mountain that wakes: one perfect snow cone across a black glass lake at the end of blue dusk,
// a thin feather of steam over its summit glowing rose with the low notes, one tiny boat house
// with a lamp on the near shore. On the release a fountain of liquid fire rises slow and without
// any flash, rivers of fire draw the whole cone in light, and the lake holds it all a second time.
export const about = {name: "fire", says: "a snow volcano across a black lake wakes into a slow fountain of fire"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
// The mountain: summit 420 m over the lake, 1350 m away, a little left of centre so its
// reflection column falls beside the jellyfish, not behind her. The lake stays calm and dark
// in the lower middle; the great thing lives in the upper half.
const VX = -35, VZ = -1350, VH = 420, VB = 380
const NOISE = ` uniform float uSeed;
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*17.31)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+vec2(11.3,7.9);a*=.5;}return s;}`
const HAZE = ` vec3 haze(vec3 col,vec3 world,float dusk,float gather){
 float dist=length(world-cameraPosition); vec3 hazeCol=mix(vec3(.008,.013,.030),vec3(.040,.032,.052),dusk*.7)*(1.-.45*gather);
 return mix(col,hazeCol,(1.-exp(-dist*.00020))*.85);}`
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .5, 7000)
  const rnd = typeof random === "function" ? random : () => .5
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : .7, .35, 1)
  const resources = []
  const u = {uT: {value: 0}, uSeed: {value: ((seed || 0) % 997) * .037}, uFountain: {value: 0}, uFlow: {value: 0},
    uRiver: {value: 0}, uSteamGlow: {value: 0}, uSteamAmt: {value: .3}, uSteamWidth: {value: .55},
    uGather: {value: 0}, uDusk: {value: .8}, uCloud: {value: 0}, uReflect: {value: 0}, uKick: {value: 0},
    uLamp: {value: 1}, uPx: {value: height / (2 * Math.tan(27 * Math.PI / 180))}}
  const add = (geo, vs, fs, opts) => {
    const mat = new THREE.ShaderMaterial(Object.assign({uniforms: u, vertexShader: vs, fragmentShader: fs}, opts || {}))
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh)
    resources.push(geo, mat); return mesh
  }
  const WORLD_VERT = `varying vec3 vWorld;varying vec3 vN;varying vec2 vUv;varying vec3 vLocal;
void main(){vLocal=position;vUv=uv;vN=normalize(mat3(modelMatrix)*normal);
 vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
  // ---- sky: blue dusk, a rose band on the horizon, one wide cloud whose underside takes the red
  const dome = add(new THREE.SphereGeometry(3200, 40, 24),
    `varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    NOISE + `varying vec3 vDir;uniform float uT,uDusk,uGather,uCloud,uFountain;
void main(){ vec3 d=normalize(vDir);float e=d.y,az=atan(d.x,-d.z);
 vec3 col=mix(vec3(.004,.008,.022),vec3(.010,.020,.045),exp(-max(e,0.)*2.6)); col+=vec3(.018,.032,.066)*exp(-abs(e)*4.5)*uDusk;
 col+=vec3(.150,.055,.038)*exp(-abs(e)*11.)*uDusk;              // last rose of dusk on the horizon
 col*=1.-.55*uGather;                                            // the breath: the sky sinks
 vec2 g=vec2(az,asin(clamp(e,-1.,1.)))*72.;vec2 id=floor(g),f=fract(g); vec2 k=vec2(hash21(id),hash21(id+13.7));
 float star=(1.-smoothstep(.02,.09,length(f-mix(vec2(.2),vec2(.8),k))))*step(.968,k.x);
 col+=vec3(.20,.27,.38)*star*smoothstep(.10,.30,e)*(.25+.75*uGather)*(1.-.7*uFountain);
 vec2 wq=vec2((az+.03)*1.35,(e-.26)*2.1);float warm=exp(-dot(wq,wq));
 col+=vec3(.30,.085,.028)*warm*uFountain*.55;                    // firelight breathing on the air
 float n=fbm(vec2(az*2.6+uT*.004,e*5.5)); float shape=smoothstep(.40,.74,n+.20*exp(-((az+.03)/.58)*((az+.03)/.58)));
 float band=smoothstep(.20,.38,e)*smoothstep(.82,.54,e); float under=smoothstep(.58,.30,e),glowAz=exp(-((az+.03)/.64)*((az+.03)/.64));
 vec3 cloudCol=vec3(.026,.036,.060)*(0.55+0.45*uDusk)*(1.-.4*uGather); cloudCol+=vec3(.10,.042,.028)*under*uDusk;
 cloudCol+=vec3(.60,.155,.048)*under*glowAz*uCloud;              // the cloud's underside takes the red
 col=mix(col,cloudCol,band*shape*.85); float wisp=smoothstep(.05,.11,e)*smoothstep(.24,.13,e)*smoothstep(.48,.78,fbm(vec2(az*4.2-uT*.006,e*22.)));
 col=mix(col,vec3(.035,.040,.062)*(1.-.5*uGather)+vec3(.05,.02,.014)*uDusk,wisp*.5); gl_FragColor=vec4(col,1.);}`,
    {side: THREE.BackSide, depthWrite: false})
  dome.renderOrder = -2
  // ---- land: far ground, a low shore ridge with a dip before the mountain, two near rock points
  const LAND_FRAG = NOISE + HAZE + `varying vec3 vWorld;varying vec3 vN;varying vec2 vUv;varying vec3 vLocal;
uniform float uDusk,uGather,uFountain; void main(){
 float lift=clamp(vWorld.y/75.,0.,1.); vec3 col=mix(vec3(.0035,.006,.014),vec3(.020,.028,.048),lift)*(.45+.55*uDusk)*(1.-.4*uGather);
 col+=vec3(.10,.030,.010)*uFountain*exp(-length(vWorld-cameraPosition)/950.); gl_FragColor=vec4(haze(col,vWorld,uDusk,uGather),1.);}`
  const ground = new THREE.PlaneGeometry(7200, 3600); ground.rotateX(-Math.PI / 2)
  add(ground, WORLD_VERT, LAND_FRAG).position.set(0, -2.5, -1300)
  const ribbon = (len, seg, hFn) => {
    const P = [], N = [], UV = [], I = []
    for (let i = 0; i <= seg; i++) {
      const x = -len / 2 + len * i / seg, h = hFn(x)
      P.push(x, -6, 0, x, h, 0); N.push(0, .35, .94, 0, .35, .94); UV.push(i / seg, 0, i / seg, 1)
      if (i < seg) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g
  }
  const ph = [rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9]
  const ridgeH = x => (34 + 30 * Math.sin(x * .004 + ph[0]) + 22 * Math.sin(x * .011 + ph[1]) + 10 * Math.sin(x * .031 + ph[2]))
    * (.18 + .82 * sstep(150, 560, Math.abs(x - VX)))
  add(ribbon(3400, 110, ridgeH), WORLD_VERT, LAND_FRAG, {side: THREE.DoubleSide}).position.set(0, 0, -862)
  const rockH = x => Math.max(.5, (5 + 4.5 * Math.sin(x * .02 + ph[3]) + 2.5 * Math.sin(x * .057 + ph[0])) * sstep(215, 120, Math.abs(x)))
  const rockL = add(ribbon(440, 60, rockH), WORLD_VERT, LAND_FRAG, {side: THREE.DoubleSide})
  rockL.position.set(-84, 0, -350); rockL.rotation.y = Math.PI / 2
  const rockR = add(ribbon(440, 60, rockH), WORLD_VERT, LAND_FRAG, {side: THREE.DoubleSide})
  rockR.position.set(86, 0, -350); rockR.rotation.y = Math.PI / 2
  // ---- the lake: black glass, dusk sheen far off, the fire held again as trembling streaks
  const lakeGeo = new THREE.PlaneGeometry(5600, 1050); lakeGeo.rotateX(-Math.PI / 2)
  add(lakeGeo, WORLD_VERT, NOISE + `varying vec3 vWorld;varying vec3 vN;varying vec2 vUv;varying vec3 vLocal;
uniform float uT,uDusk,uGather,uReflect,uFlow,uKick,uLamp; void main(){
 float shore=clamp(-vWorld.z/845.,0.,1.);                        // 1 at the far shore
 float dx=vWorld.x-(${VX}.); vec3 col=mix(vec3(.0018,.0035,.009),vec3(.010,.016,.032),shore*shore)*(.4+.6*uDusk);
 col+=vec3(.085,.038,.030)*uDusk*smoothstep(.62,.98,shore);      // rose dusk lying on the far water
 col*=1.-.82*uGather;                                            // in the breath the lake turns black
 float hw=42.+(1.-shore)*270.; float wedge=smoothstep(hw,hw*.5,abs(dx));
 col+=vec3(.011,.015,.027)*wedge*shore*uDusk*(1.-.7*uGather);   // the cone's dim mirror
 col+=vec3(.045,.050,.064)*exp(-(dx/30.)*(dx/30.))*smoothstep(.55,.97,shore)*uDusk*(1.-.7*uGather);
 float tremble=vnoise(vec2(vWorld.x*.10,vWorld.z*.16-uT*.35)); float cols=vnoise(vec2(vWorld.x*.85+tremble*3.2,vWorld.z*.05-uT*.10));
 float streak=pow(cols,3.)*2.3*mix(.45,1.,smoothstep(.92,.35,shore)); float band=.62+.38*sin(vWorld.z*1.15+tremble*9.-uT*.8+uKick*1.4*sin(vWorld.z*.5));
 float w=16.+(1.-shore)*58.; float column=exp(-(dx/w)*(dx/w));
 float nearFade=mix(.22,1.,smoothstep(.04,.55,shore));           // calm and dark in the lower middle
 vec3 fire=mix(vec3(.80,.185,.035),vec3(1.45,.60,.135),clamp(streak*.45,0.,1.)); col+=fire*column*(.10+streak*band)*uReflect*nearFade;
 col+=vec3(.42,.11,.025)*exp(-(dx/175.)*(dx/175.))*smoothstep(.3,.9,shore)*uReflect*.5; for(int i=0;i<5;i++){float off=-124.+float(i)*62.;
  float rw=7.+(1.-shore)*17.; col+=vec3(.95,.30,.06)*exp(-((dx-off)/rw)*((dx-off)/rw))*uFlow*uReflect*.30*band*nearFade;}
 float lw=2.6+(1.-shore)*9.; col+=vec3(1.15,.55,.18)*exp(-((vWorld.x-97.5)/lw)*((vWorld.x-97.5)/lw))*(.25+.75*cols*cols)*uLamp*.55*nearFade;
 gl_FragColor=vec4(col,1.);}`).position.set(0, 0, -320)
  // ---- the volcano: a lathed near-perfect cone, snow shoulders, gullies, branching rivers of fire
  const coneGeo = (() => {
    const seg = Math.round(120 + 80 * detail), rings = 46, P = [], UV = [], I = []
    const p1 = rnd() * 9, p2 = rnd() * 9
    const ring = (s, r, y) => {
      for (let i = 0; i <= seg; i++) {
        const a = -Math.PI + 2 * Math.PI * i / seg
        const gully = Math.pow(.5 + .5 * Math.cos(a * 34 + p1 + 2.2 * Math.sin(a * 5 + p2)), 3)
        const disp = (Math.sin(a * 7 + p1) * 5 + Math.sin(a * 13 + p2 + s * 4) * 3.5 - gully * 7)
          * sstep(0, .12, s) * (1 - s * .8)
        const rr = Math.max(.1, r + disp)
        P.push(Math.sin(a) * rr, y, Math.cos(a) * rr); UV.push(i / seg, s)
      }
    }
    for (let j = 0; j <= rings; j++) {
      const s = 1 - Math.pow(1 - j / rings, 1.3)
      ring(s, 30 + (VB - 30) * Math.pow(1 - s, 1.06), VH * s)
    }
    ring(1, 19, VH - 11); ring(1, .1, VH - 17)                     // the crater bowl
    const rows = rings + 3
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i; I.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals()
    return g
  })()
  add(coneGeo, WORLD_VERT, NOISE + HAZE + `varying vec3 vWorld;varying vec3 vN;varying vec2 vUv;varying vec3 vLocal;
uniform float uT,uDusk,uGather,uFountain,uFlow,uRiver,uSteamGlow; void main(){
 float s=vUv.y,a=atan(vLocal.x,vLocal.z); vec3 N=normalize(vN);
 float gully=pow(.5+.5*cos(a*34.+1.7+2.2*sin(a*5.+.6)),3.); float snowLine=.60+.13*(vnoise(vec2(a*7.,3.7))-.5)-.17*gully;
 float snow=smoothstep(snowLine,snowLine+.10,s); vec3 rock=mix(vec3(.015,.021,.038),vec3(.042,.050,.072),vnoise(vLocal.xz*.02+s*8.));
 rock*= .9+.1*sin(s*90.+vnoise(vec2(a*9.,s*20.))*4.); float diff=clamp(dot(N,normalize(vec3(-.55,.38,.45)))*.5+.5,0.,1.);
 vec3 snowCol=vec3(.150,.180,.262)*(.42+.78*diff); snowCol+=vec3(.185,.065,.045)*pow(clamp(dot(N,normalize(vec3(-.72,.18,.25))),0.,1.),2.)*uDusk;
 vec3 col=mix(rock*(.5+.6*diff),snowCol,snow)*(.45+.55*uDusk)*(1.-.42*uGather); float warm=exp(-length(vLocal-vec3(0.,${VH}.,0.))/235.);
 col+=vec3(.55,.20,.06)*warm*(uFountain*.55+uSteamGlow*.10)*(.30+.70*snow); col=haze(col,vWorld,uDusk,uGather);
 float sd=1.-s,front=uFlow*1.12; float accCore=0.,accHalo=0.,accEdge=0.;
 for(int i=0;i<7;i++){float fk=float(i); float centre=-1.02+fk*.34+(hash21(vec2(fk,7.))-.5)*.12;
  centre+=.055*sin(s*11.+fk*2.39)+.028*sin(s*27.+fk*5.1); float w=mix(.060,.015,sd),d=abs(a-centre);
  float vis=smoothstep(front,front-.07,sd); float core=smoothstep(w,w*.30,d)*vis;
  float fork=smoothstep(.68,.55,s); float off=(mod(fk,2.)<.5?1.:-1.)*.135*smoothstep(.60,.16,s);
  float coreB=smoothstep(w*.72,w*.20,abs(a-centre-off))*vis*fork; accCore=max(accCore,max(core,coreB*.85));
  accHalo=max(accHalo,smoothstep(w*4.6,w,d)*vis);
  accEdge=max(accEdge,exp(-((sd-front)/.045)*((sd-front)/.045))*smoothstep(w*1.6,w*.4,d)*step(.001,uFlow)); }
 col=mix(col,vec3(.009,.011,.018),clamp(accHalo,0.,1.)*.5);      // wet black melt beside the fire
 col+=vec3(.15,.125,.145)*accHalo*snow*(.20+.80*uFountain)*uFlow; // steam where fire meets snow
 col+=(vec3(1.55,.29,.045)*accCore+vec3(1.75,.82,.19)*pow(accCore,3.))*uRiver;
 col+=vec3(2.1,.75,.18)*accEdge*uRiver*.8;                        // the bright advancing front
 col+=vec3(2.2,.80,.20)*smoothstep(.962,1.,s)*(uFountain*.85+uSteamGlow*.20); gl_FragColor=vec4(col,1.);}`).position.set(VX, 0, VZ)
  // ---- the boat house: one tiny lit window against the huge dark, and its lamp's halo
  const houseGroup = new THREE.Group(); houseGroup.position.set(102, 0, -580); houseGroup.rotation.y = -.45
  scene.add(houseGroup)
  const pointGeo = new THREE.ConeGeometry(62, 11, 26)
  const point = add(pointGeo, WORLD_VERT, LAND_FRAG); scene.remove(point); houseGroup.add(point); point.position.y = 1.5
  const HOUSE_FRAG = HAZE + `varying vec3 vWorld;varying vec3 vN;varying vec2 vUv;varying vec3 vLocal;
uniform float uDusk,uGather,uLamp; void main(){
 vec3 col=vec3(.030,.026,.030)*(.5+.5*uDusk)*(.7+.3*clamp(vN.y,0.,1.)); float d=length(vLocal-vec3(-2.,.6,7.));
 col+=vec3(.55,.28,.10)*exp(-d*.16)*uLamp*.75;
 float win=step(5.9,vLocal.z)*step(-4.5,vLocal.x)*step(vLocal.x,.5)*step(-1.1,vLocal.y)*step(vLocal.y,2.2)*step(.85,abs(vN.z));
 col=mix(col,vec3(2.4,1.12,.36)*uLamp,win); gl_FragColor=vec4(haze(col,vWorld,uDusk,uGather),1.);}`
  const house = add(new THREE.BoxGeometry(17, 9, 12), WORLD_VERT, HOUSE_FRAG)
  scene.remove(house); houseGroup.add(house); house.position.y = 10.5
  const roofGeo = new THREE.ConeGeometry(13.5, 7, 4); roofGeo.rotateY(Math.PI / 4); roofGeo.scale(1, 1, .78)
  const roof = add(roofGeo, WORLD_VERT, HOUSE_FRAG)
  scene.remove(roof); houseGroup.add(roof); roof.position.y = 18.5
  const lampGlow = add(new THREE.PlaneGeometry(1, 1),
    `varying vec2 vQ;void main(){vQ=position.xy*2.;
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 p=vec3(97.5,11.,-575.)+(right*position.x+up*position.y)*30.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `varying vec2 vQ;uniform float uLamp;
void main(){float r=length(vQ);float a=exp(-r*r*4.5)*.55+exp(-r*r*22.)*.8; gl_FragColor=vec4(vec3(1.5,.72,.28)*a*uLamp,1.);}`,
    {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})
  lampGlow.renderOrder = 14
  // ---- steam: a thin feather over the summit, rose with the low notes, sinking in the breath
  const steamGeo = new THREE.CylinderGeometry(46, 13, 320, 24, 12, true); steamGeo.translate(0, 160, 0)
  const steam = add(steamGeo,
    `varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;varying float vAng;
uniform float uSteamWidth,uSteamAmt; void main(){vUv=uv;vAng=atan(position.x,position.z);vec3 p=position;
 p.xz*=uSteamWidth;p.x+=uv.y*uv.y*88.*(.55+.45*uSteamAmt); vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;vN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*w;}`,
    NOISE + `varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;varying float vAng;
uniform float uT,uSteamGlow,uSteamAmt,uFountain; void main(){
 float n=fbm(vec2(vAng*1.6,vUv.y*2.4-uT*.045)); float body=smoothstep(.30,.80,n+.16*(1.-vUv.y));
 float vert=smoothstep(0.,.16,vUv.y)*smoothstep(1.,.42,vUv.y); float edge=pow(abs(dot(normalize(vN),normalize(cameraPosition-vWorld))),1.35);
 vec3 col=mix(vec3(.085,.105,.165),vec3(.80,.28,.20),uSteamGlow); col=mix(col,vec3(.52,.40,.38),uFountain*.55);
 gl_FragColor=vec4(col*body*vert*edge*uSteamAmt*.42,1.);}`,
    {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide})
  steam.position.set(VX, VH - 8, VZ); steam.renderOrder = 10
  // ---- the smooth inner glow the drops are added over; before the release, only a rose breath
  const glowPts = [[62, 0], [46, 70], [30, 150], [17, 235], [8, 310], [2, 372]].map(p => new THREE.Vector2(p[0], p[1]))
  const glow = add(new THREE.LatheGeometry(glowPts, 40),
    `varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;varying float vAng;
uniform float uFountain; void main(){vUv=uv;vAng=atan(position.x,position.z);vec3 p=position;
 p.y*=mix(.14,1.,pow(uFountain,1.2));p.xz*=mix(.5,1.,uFountain); vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;vN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*w;}`,
    NOISE + `varying vec2 vUv;varying vec3 vWorld;varying vec3 vN;varying float vAng;
uniform float uT,uFountain,uSteamGlow; void main(){
 float edge=pow(abs(dot(normalize(vN),normalize(cameraPosition-vWorld))),1.6); float streaks=.72+.5*vnoise(vec2(vAng*7.,vUv.y*3.-uT*.55));
 float vert=smoothstep(0.,.10,vUv.y)*smoothstep(1.,.52,vUv.y); vec3 col=mix(vec3(2.6,1.25,.30),vec3(1.9,.55,.10),smoothstep(0.,.55,vUv.y));
 col=mix(col,vec3(.9,.18,.03),smoothstep(.55,1.,vUv.y)); col=mix(col,vec3(1.15,.34,.30),clamp(uSteamGlow*(1.-uFountain),0.,1.)*.8);
 float strength=uFountain*1.12+uSteamGlow*.10; gl_FragColor=vec4(col*edge*vert*streaks*strength,1.);}`,
    {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})
  glow.position.set(VX, VH - 14, VZ); glow.renderOrder = 11
  // ---- the fountain: some thousand drops on true ballistic paths, worked out in the vertex shader
  const makePoints = (count, vs, fs) => {
    const pos = new Float32Array(count * 3), sd = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) { sd[i * 4] = rnd(); sd[i * 4 + 1] = rnd(); sd[i * 4 + 2] = rnd(); sd[i * 4 + 3] = rnd() }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 4))
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts)
    resources.push(g, mat); return pts
  }
  const fountain = makePoints(Math.round(2600 + 3400 * detail),
    `attribute vec4 aSeed;uniform float uT,uFountain,uPx;
varying vec3 vCol;varying float vA;varying float vStretch; void main(){
 float ang=aSeed.x*6.2831853; float spd=mix(86.,134.,aSeed.y);
 float tilt=mix(.03,.17,pow(aSeed.y,1.4))*(.7+.6*aSeed.w); vec3 vel=vec3(sin(ang)*sin(tilt),cos(tilt),cos(ang)*sin(tilt))*spd;
 float life=2.*vel.y/26.;                       // gravity 26: a thousand metres, falling slow
 float age=fract(uT/life+aSeed.z)*life; vec3 src=vec3(${VX}.,${VH - 6}.,${VZ}.);
 vec3 p=src+vec3(sin(ang),0.,cos(ang))*22.+vel*age+vec3(0.,-13.,0.)*age*age;
 float hScale=mix(.10,1.,pow(uFountain,1.35));  // the jet itself grows and subsides, nothing pops
 float wScale=mix(.30,1.,uFountain); p.x=src.x+(p.x-src.x)*wScale;p.z=src.z+(p.z-src.z)*wScale;p.y=src.y+(p.y-src.y)*hScale;
 float vy=(vel.y-26.*age)*hScale; float gate=smoothstep(aSeed.w,aSeed.w+.18,uFountain);
 float phase=age/life; float fade=smoothstep(0.,.06,phase)*smoothstep(1.,.82,phase);
 float radial=clamp(length(p.xz-src.xz)/195.,0.,1.); float cool=clamp(phase*.85+radial*.55,0.,1.);
 vCol=mix(vec3(2.9,1.55,.42),vec3(1.85,.52,.10),smoothstep(0.,.55,cool)); vCol=mix(vCol,vec3(.85,.16,.03),smoothstep(.55,1.,cool));
 vA=gate*fade*(.34-.16*radial); vStretch=clamp(abs(vy)/95.,0.,1.);
 vec4 mv=viewMatrix*vec4(p,1.); float size=mix(3.6,7.2,aSeed.w)*(1.+.45*(1.-vStretch));
 gl_PointSize=clamp(size*uPx/max(1.,-mv.z)*mix(1.,2.7,vStretch),1.,72.); gl_Position=projectionMatrix*mv;}`,
    `varying vec3 vCol;varying float vA;varying float vStretch;
void main(){ vec2 q=gl_PointCoord-.5;
 vec2 qq=vec2(q.x*4.2,q.y*mix(4.2,1.55,vStretch));float a=exp(-dot(qq,qq)); a*=smoothstep(.5,.34,abs(q.y))*smoothstep(.5,.40,abs(q.x));
 gl_FragColor=vec4(vCol*vA*a,1.);}`)
  fountain.renderOrder = 12
  // sparks climbing out of the fountain, slow, never a sparkle everywhere
  const sparks = makePoints(Math.round(420 + 480 * detail),
    `attribute vec4 aSeed;uniform float uT,uFountain,uPx;
varying float vA; void main(){
 float life=mix(6.,11.,aSeed.y); float age=fract(uT/life+aSeed.z)*life,phase=age/life;
 float ang=aSeed.x*6.2831853+age*(.10+.22*aSeed.w); float rad=(14.+age*(4.+9.*aSeed.w))*mix(.3,1.,uFountain);
 vec3 p=vec3(${VX}.+sin(ang)*rad,${VH - 4}.+age*(24.+30.*aSeed.y)*mix(.25,1.,uFountain),${VZ}.+cos(ang)*rad);
 vA=smoothstep(0.,.12,phase)*smoothstep(1.,.55,phase)*uFountain; vA*=.65+.35*sin(uT*1.7+aSeed.x*43.);
 vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp(mix(1.4,2.6,aSeed.w)*uPx/max(1.,-mv.z),1.,5.);
 gl_Position=projectionMatrix*mv;}`,
    `varying float vA;
void main(){vec2 q=gl_PointCoord-.5;float a=exp(-dot(q,q)*9.); gl_FragColor=vec4(vec3(2.6,1.35,.45)*vA*a*.8,1.);}`)
  sparks.renderOrder = 13
  // ---- the song drives the forces, never the pixels; state only, no allocation in step
  const EMPTY = {}
  let elapsed = 0, lowS = .15, gatherS = 0, afterS = 0, hushS = .6, hold = 0, lastRel = false
  let fount = 0, flow = 0, approach = 0, cloudS = 0, kickS = 0, steamGlowS = 0
  const setFov = (w, h) => {
    eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1.15 ? 47 : 54; eye.updateProjectionMatrix()
    u.uPx.value = h / (2 * Math.tan(eye.fov * Math.PI / 360))
  }
  setFov(width, height)
  eye.position.set(0, 14, 0); eye.lookAt(VX, 178, VZ)
  return {scene, eye,
    step(frame) {
      let dt = Number.isFinite(frame.dt) ? frame.dt : 0; dt = clamp(dt, 0, .05); elapsed += dt
      const m = frame.music || EMPTY
      const rel = sat(m.release)
      if (rel > .15 && !lastRel) hold = 1
      lastRel = rel > .15; hold *= Math.exp(-dt * .14)
      afterS += (sat(m.after) - afterS) * (1 - Math.exp(-dt * .9))
      gatherS += (sat(m.gather) - gatherS) * (1 - Math.exp(-dt * 1.2))
      hushS += (sat(m.hush) - hushS) * (1 - Math.exp(-dt * .8))
      lowS += (sat(m.low) - lowS) * (1 - Math.exp(-dt * 1.6))
      kickS = Math.max(kickS * Math.exp(-dt * 3.5), sat(m.hitKick))
      const erupt = Math.max(afterS, hold)
      // the fountain rises with weight over seconds and subsides slower; no flash, ever
      fount += (erupt - fount) * (1 - Math.exp(-dt * (erupt > fount ? .42 : .20)))
      if (fount > .22 && flow < 1) flow = Math.min(1, flow + dt * (.050 + .090 * fount))
      approach += (Math.max(afterS, hold * .7) - approach) * (1 - Math.exp(-dt * (afterS > approach ? .07 : .018)))
      cloudS += (fount - cloudS) * (1 - Math.exp(-dt * .25))
      const glowGoal = clamp(lowS * 1.15 - .08, 0, 1) * (1 - gatherS * .92) * (1 - afterS * .55)
        + kickS * .10 * (1 - gatherS)
      steamGlowS += (glowGoal - steamGlowS) * (1 - Math.exp(-dt * 2.2))
      u.uT.value = elapsed; u.uFountain.value = fount; u.uFlow.value = flow
      u.uRiver.value = flow > 0 ? (.30 + .85 * afterS + .25 * fount) * (1 - .35 * hushS) + kickS * .05 : 0
      u.uSteamGlow.value = clamp(steamGlowS, 0, 1)
      u.uSteamAmt.value = .30 + .70 * Math.max(fount, steamGlowS * .55)
      u.uSteamWidth.value = .55 + .75 * fount + .18 * steamGlowS
      u.uGather.value = gatherS
      u.uDusk.value = clamp(1.05 - hushS * .72 - gatherS * .85, .12, 1)
      u.uCloud.value = cloudS
      u.uReflect.value = clamp(fount * .92 + flow * (.35 * afterS + .12), 0, 1.15)
      u.uKick.value = kickS
      u.uLamp.value = .94 + .04 * Math.sin(elapsed * 7.3) + kickS * .05
      // a slow camera with weight, travelling in over the water while the fire stands
      const cx = 6 * Math.sin(elapsed * .045) + 9 * approach * Math.sin(elapsed * .03 + 1.7)
      eye.position.set(cx, 14 + 11 * approach + 1.2 * Math.sin(elapsed * .11), 150 * approach)
      eye.lookAt(VX + 4 * Math.sin(elapsed * .037), 178 + 52 * approach, VZ)
      dome.position.set(cx, 0, 150 * approach)
    },
    resize(w, h) { setFov(w, h) },
    dispose() { for (const r of resources) r.dispose() }}
}
