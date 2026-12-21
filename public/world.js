/* ------------------------------------------------------------ the abyss:
   the world itself, fullscreen, with the UI floating over it. one shader
   sky, a school of jellyfish, every stylization behind a single post pass
   so pipelines stay swappable. the scene listens: analyser bands drive
   pulses, an integrator remembers how the music has moved, track tags and
   the station's history tint the sky. */
// Only these normalized fields cross into the other listener feedback.
function emitSeaAct(target,kind,weight,act={},ok=true) {
  const pointer=["touch","mouse","pen","key"].includes(act.pointer)?act.pointer:"key";
  const bound=Number.isFinite(weight)?Math.min(1,Math.max(0,weight)):0;
  target.dispatchEvent(new CustomEvent("jam:act",{detail:{kind,weight:bound,ok,pointer,
    x:Number.isFinite(act.x)?act.x:null,y:Number.isFinite(act.y)?act.y:null}}));
}

// An empty press pair resets only once both gestures were recognised as taps.
function seaWave(age,strength=1) {
  return age>=0&&age<.42?strength*Math.sin(age/.42*Math.PI):0;
}

function createWaterTap() {
  let last=null;
  return {
    finish(hit,t) {
      if(hit){last=null;return "creature";}
      if(last!==null&&t>=last&&t-last<320){last=null;return "reset";}
      last=t;return "water";
    },
    clear(){last=null;},
  };
}

// An airing and a recording are different identities. A station can queue
// the same recording twice, or update its title before the audio switches.
// Share the validated sheet already used by the world. Only an explicit
// offline host supplies its own sheet and transport.
function createRelaySource(player,host,section,airingKey) {
  const audio=player.audio, bundled="castScore" in host;
  let source="",sounding="",airing="",current=null;
  function select(id){
    const url=audio.currentSrc||audio.src, key=airingKey(player.currentTrack());
    if(!id||source!==url||airing!==key||sounding!==id)current=null;
    source=url;sounding=id;airing=key;
  }
  function read(){
    const track=player.currentTrack(), packet=bundled?host.castScore:section();
    if(!track||!packet?.sheet||packet.id!==track.id)return null;
    if(!bundled&&(!sounding||track.id!==sounding||airing!==airingKey(track)||
      (audio.currentSrc||audio.src)!==source||audio.src&&audio.src!==source||player.remotePlayback?.()))return null;
    if(current?.id!==track.id||current?.sheet.recording!==packet.sheet.recording)
      current=Object.freeze({id:track.id,sheet:packet.sheet});
    return current;
  }
  return {read,select};
}

// The origin has already moved toward the selected swimmer. Pair its
// remaining offset with its identity before sampling any nearby flowers.
function placePilotContact(pilot,center,id,pass,exploring){
  pilot.current=pass?.current??null;
  pilot.contactId=id;
  pilot.catch=pass?.contact===true;
  pilot.exploring=pass?!!pass.current:exploring;
  if(center&&(pass||exploring))pilot.center.copy(center);
}

// Slow shading must not keep the next input waiting for another expensive
// frame. A single shader compile or tab switch says little about capacity.
function createDetailBudget(orchard){
  let stalls=0,mean=17,frames=0;
  return function select(tier,elapsed,width){
    stalls=elapsed>=90?stalls+1:0;
    if(stalls>=3){
      frames=0;mean=27;
      return 0;
    }
    if(!(elapsed>0&&elapsed<250))return tier;
    mean+=(elapsed-mean)*.06;
    if(++frames<(orchard&&mean>32?36:105))return tier;
    frames=0;
    const ceiling=width<700?2:3;
    return mean>27?Math.max(0,tier-1):mean<19?Math.min(ceiling,tier+1):tier;
  };
}
// The live host uses the browser frame scheduler. The offline lab owns
// stepping and instrumentation, with the same scene and renderer.
async function mountWorld(player, host = {}) {
  const nowMs = host.nowMs ?? (() => performance.now());
  const { $, sea, setImmersive, jamToast, audio, currentTrack, sampleBands, bands } = player;
  // World, radiance pyramid, then screen composite. Player controls stay sharp.
  const STYLES = ["Silk", "Watercolor", "Ink", "Prism"];
  let styleIdx = 0;
  try {
    const saved = localStorage.getItem("jj-lens-v2");
    const legacy = localStorage.getItem("jj-lens");
    if (saved != null && STYLES.includes(saved)) styleIdx = STYLES.indexOf(saved);
    else if (legacy != null) styleIdx = [1, 0, 2, 3][Number(legacy)] ?? 0;
  } catch {}
  const lensBtn = $("lensBtn"), canvas = $("abyss");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let renderer;
  function useFlatWorld() {
    if (canvas) canvas.style.display = "none";
    sea.style.display = "";
    $("immerse").hidden=true;setImmersive(false);
    lensBtn.disabled = true;
    lensBtn.title = "3D lenses are unavailable; the station is still live";
  }
  if (!window.THREE || !canvas || !window.createVoyage || !window.createLook || !window.createChase) { useFlatWorld(); return; }
  let handApi;
  try { handApi=host.handApi??await import("/hand.js?v=55"); }
  catch { useFlatWorld(); return; }
  const {createHand,nearestCreature}=handApi;
  const sayAct=(kind,act,ok,weight=window.jamAnswer?.weightFor?.(kind))=>emitSeaAct(window,kind,weight,act,ok);
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "low-power" }); }
  catch { useFlatWorld(); return; }
  const updateLensLabel = () => {
    lensBtn.textContent = STYLES[styleIdx];
    lensBtn.setAttribute("aria-label", "Current lens: " + STYLES[styleIdx] + ". Switch lens");
  };
  let previousStyle = styleIdx, switchedAt = -1000;
  updateLensLabel();
  lensBtn.onclick = e => {
    const now = nowMs();
    if (now - switchedAt >= 150) previousStyle = styleIdx;
    styleIdx = (styleIdx + 1) % STYLES.length;
    switchedAt = now;
    updateLensLabel();
    try { localStorage.setItem("jj-lens-v2", STYLES[styleIdx]); } catch {}
    sayAct("lens",eventPoint(e));
    requestWorld();
  };

  renderer.setClearColor(0x06111b, 1);
  const scene = new THREE.Scene();
  let voyage;
  const params=new URLSearchParams(window.location.search);
  let orchard=params.get("world")==="orchard" && !!window.createSunOrchard;
  if(orchard){
    try {
      if(!window.orchardSky || !window.orchardTree || !window.orchardBark || !window.orchardLife)
        throw Error("Missing Orchard component");
      voyage=window.createSunOrchard(THREE,scene,Number(params.get("seed")??17)|0);
    } catch(error){
      console.warn("Orchard unavailable, returning to the sea",error);
      scene.clear();
      orchard=false;
    }
  }
  try { if(!orchard)voyage=createVoyage(THREE,scene,Number(params.get("seed")??17)|0); }
  catch (error) {
    console.error("Unable to build the 3D world",error);
    renderer.dispose();
    useFlatWorld();
    return;
  }
  scene.fog = new THREE.FogExp2(0x0c1c30, 0.013);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);

  // A direction field gives the distant sky no poles, horizon or longitude seam.
  const weather = window.createWeather(THREE);
  voyage.pilot.sun=weather.sunDir;

  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...weather.uniforms, ...voyage.shadow.uniforms, uTime: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uLamps:{value:voyage.lamps},uHues:{value:voyage.hues},uFraming:voyage.framing, uTide:{value:new THREE.Vector4()}, uTimbre:{value:new THREE.Vector4()}, uTravel: { value:voyage.origin }, uEnergy: { value: 0 }, uRoomGlow: { value: 0 } },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDir;
      uniform vec4 uLamps[${voyage.lamps.length}]; uniform vec3 uHues[${voyage.lamps.length}];
      uniform vec4 uTide,uTimbre,uFraming; uniform vec3 uTravel; uniform float uTime; uniform vec3 uTint; uniform float uEnergy; uniform float uRoomGlow;
      ${voyage.shadow.glsl}
      ${window.vividWeather.glsl.declare}${window.vividWeather.glsl.sky}
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.55; for(int i=0;i<4;i++){v+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=.5;} return v;}
      void main(){
        vec3 d=normalize(vDir);
        float t=uTime;
        vec3 drift=uTravel*.0017;
        vec2 p=vec2(.86*d.x+.48*d.z,.94*d.y-.27*d.z)+drift.xy+.4*drift.z;
        float f=fbm(p*3.7+vec2(t*.009,-t*.006));
        float haze=fbm(p*8.0+vec2(f*1.7,f*.74+t*.014));
        float dust=fbm(p*23.+haze*2.);
        float ink=fbm(p*63.+dust*2.);
        float q=.66*d.y-.38*d.x+.27*d.z+.25*sin(d.x*4.+d.z*2.)+.52*(haze-.52);
        float ribbon=exp(-abs(q)*4.3);
        float under=.5+.5*sin(uTravel.z*.051+uTravel.y*.045);
        vec3 cobalt=mix(vec3(.085,.18,.49),vec3(.03,.47,.54),under);
        vec3 rose=mix(vec3(.7,.16,.23),vec3(.46,.12,.58),under);
        vec3 tint=mix(cobalt,rose,smoothstep(.26,.71,f+.18*d.x));
        vec3 col=vec3(.004,.009,.037)+vec3(.024,.026,.091)*dust;
        float crease=q+.15*(dust-.5)+.04*(ink-.5);
        float density=pow(max(0.,dust*.72+haze*.67+ink*.3-.34),2.);
        col+=ribbon*tint*(.24+density*1.35)*uTint;
        col+=vec3(.93,.51,.26)*exp(-abs(crease)*28.)*(.1+density*.57);
        col*=1.-.66*smoothstep(.42,.73,ink)*exp(-abs(crease-.072)*9.);
        // Folded spectral curtains appear on both sides of the crossing.
        float band=d.y+.24*sin(d.x*4.+d.z*2.+t*.057)+.34*d.z+.16*(f-.5);
        float threads=.5+.5*sin((p.x+.11*haze)*169.+t*.31+sin(d.z*52.));
        float curtain=exp(-8.*abs(band-.34))*smoothstep(.12,.34,band);
        col+=mix(vec3(.1,.76,.71),vec3(.56,.16,.53),smoothstep(.3,.55,band))
          *curtain*(.24+.48*threads+.3*uEnergy);
        // A second band gives the underside its own distant geography.
        float deep=abs(d.y+.48-.3*d.z+.29*sin(p.x*4.)+.16*haze);
        col+=mix(rose,cobalt,haze)*exp(-7.*deep)*(.13+density*.68);
        for(int layer=0;layer<3;layer++){
          float n=float(layer);
          vec2 sp=vec2(d.x+.57*d.z,d.y-.34*d.z)*(77.+112.*n)+n*4.;
          float h=hash(floor(sp));
          vec2 delta=fract(sp)-.5;
          float r=length(delta);
          float star=(1.-smoothstep(.3,1.3,length(fwidth(sp))))*step(.958+n*.008,h)*(exp(-r*r*175.)+.095*exp(-r*r*13.));
          col+=mix(vec3(.55,.81,1.),vec3(1.,.8,.49),fract(h*745.))*star*(.65+.3*sin(t*.8+h*411.)+.32*uRoomGlow);
        }
        // The same vault seen from below, inside and beyond. Distant folded
        // terrain silhouettes occlude the stars. The hollow stays open in
        // every direction, without a ground plane at the swimmer's feet.
        float mile=(-uTravel.z+.78*uTravel.x+.91*uTravel.y)*.03020762;
        mile+=.64*sin(.033*uTravel.x+.017*uTravel.y)+.43*sin(.029*uTravel.y-.018*uTravel.x);
        float dawn=smoothstep(.04,.96,cos(mile-1.4));
        float garden=smoothstep(.05,.92,cos(mile-3.46));
        float midnight=smoothstep(.1,.98,cos(mile-5.31));
        vec3 sunDir=normalize(vec3(-.31+.42*sin(mile*.7),.18+.16*sin(mile),-1.));
        float sunDist=length(d-sunDir);
        float sun=exp(-sunDist*3.8);
        float latitude=d.y+.15*d.x+.14*sin(d.x*3.+mile)+.18*(f-.5);
        float valley=abs(latitude);
        float mist=exp(-valley*3.1);
        float shafts=pow(.5+.5*sin((d.x-.28*d.y+f*.09)*51.+t*.19),4.);
        vec3 ember=mix(vec3(.12,.019,.088),vec3(1.,.31,.074),mist*(.55+haze*.58));
        vec3 jade=mix(vec3(.006,.025,.086),vec3(.035,.65,.55),.8*mist+.22*haze);
        vec3 daylight=mix(ember,jade,garden);
        float weather=max(garden,dawn);
        vec3 cloud=daylight*(.42+.54*haze+.11*shafts)+vec3(1.,.68,.29)*sun*(.64+.61*dust);
        cloud+=vec3(1.,.87,.6)*(.68+uEnergy*.43)*(1.-smoothstep(.094,.098,sunDist));
        for(int j=0;j<3;j++){
          float n=float(j);
          vec2 ground=d.xz*(3.2+n*1.7)+uTravel.xz*(.008+n*.004)+n*12.;
          float ridge=noise(ground)*.28+noise(ground*3.1)*.105+noise(ground*11.)*.039;
          float cut=-latitude-.37-n*.108+ridge;
          vec3 rock=mix(daylight*(.41-.14*n),vec3(.013,.009,.04),.33+n*.22);
          cloud=mix(cloud,rock,smoothstep(-.006,.006,cut));
          cloud+=daylight*exp(-abs(cut)*83.)*.22;
        }
        col=mix(col,cloud+col*.18,weather*.94);
        col*=mix(vec3(1.),vec3(.39,.38,.69),midnight);
        col+=vec3(.15,.095,.51)*midnight*exp(-abs(latitude-.34)*6.)*haze;
        // An accretion flow seen obliquely. Arcs are two folded images of
        // the same striated disk. Animate the gas along the arcs, never the eye.
        vec3 pole=normalize(vec3(.88,.23,.46)+.11*sin(drift.yzx*2.));
        vec3 east=normalize(cross(vec3(0.,1.,0.),pole));
        vec3 north=cross(pole,east);
        vec2 sky=vec2(dot(d,east),dot(d,north));
        sky=mat2(.94,-.34,.34,.94)*sky;
        float rad=length(sky);
        if(dot(d,pole)>.31){
          float rr=rad/.182;
          float az=atan(sky.y,sky.x);
          float warp=sky.y+.028*sin(5.*sky.x+.5);
          float acc=length(vec2(sky.x,warp*6.7))/.182;
          float lens=abs(rr-1.03);
          float rings=sin(sky.x*32.+t*.3+rr*14.);
          float gas=fbm(vec2(acc*14.+.4*rings,sky.x*5.-t*.31));
          float fibers=.5+.5*sin(133.*acc+gas*21.);
          float disk=exp(-.83*max(0.,acc-1.25))*smoothstep(.92,1.26,acc);
          float folded=exp(-lens*6.)*(.56+.44*sin(165.*lens+4.*rings+az*7.-t*.38));
          float glow=exp(-lens*2.3);
          vec3 fire=mix(vec3(1.,.35,.08),vec3(.63,.89,1.1),smoothstep(-.3,.4,sky.x+.14*rings));
          col*=smoothstep(.91,.975,rr);
          col+=fire*(glow*.31+folded*.58+exp(-lens*83.)*1.45)*smoothstep(.85,1.02,rr);
          col+=fire*disk*(.45+1.4*gas+.31*fibers)*(.81+.35*uEnergy)*smoothstep(-.05,.045,warp+.042);
          col+=vec3(.48,.21,.12)*exp(-abs(warp)*68.)*exp(-abs(sky.x)*2.3);
        }
        col=wxSky(col,d,t);
        // A thin refracting shell. Its projected rim runs away from the
        // source and around the viewer, including behind the flight path.
        if(uTimbre.x>0.){
          float r=length(uTide.xyz);
          vec3 bearing=uTide.xyz/max(.01,r);
          float mu=dot(d,bearing);
          float path=length(40.*d-uTide.xyz);
          float shell=path-uTide.w+(ink-.5)*3.8;
          float fold=exp(-abs(shell)*.45);
          vec3 opal=mix(vec3(.08,.55,.96),vec3(.99,.32,.14),uTimbre.z);
          vec3 silk=mix(opal,vec3(.22,1.,.7),uTimbre.y);
          float veil=smoothstep(-.4,.96,mu);
          col*=1.-.43*veil*uTimbre.w;
          col+=silk*uTimbre.x*(fold*(.18+.49*ink)+.38*exp(-abs(shell+1.)*3.));
        }
        // Expose for the foreground. Compress the sky before the 8-bit
        // target loses its hue and the bloom pyramid multiplies the glare.
        float peak=max(col.r,max(col.g,col.b));
        float recess=smoothstep(.91,.999,dot(d,uFraming.xyz));
        col*= (1.-.57*recess)*(1.-.39*uFraming.w)/(1.+1.18*peak);
        // Distance from this sight line to each light. Nearby silhouettes
        // interrupt the scattered light naturally through the depth buffer.
        vec3 scatter=vec3(0.);
        for(int i=0;i<${voyage.lamps.length};i++){
          vec3 source=uLamps[i].xyz-cameraPosition;
          float along=dot(d,source);
          vec3 delta=source-d*max(along,0.);
          float falloff=1./(1.+dot(delta,delta)*.005);
          scatter+=uHues[i]*uLamps[i].w*falloff*falloff
            *smoothstep(-9.,8.,along)*(1.-smoothstep(32.,78.,along));
        }
        col+=scatter*(.12+.29*haze+.13*dust)*(1.-.56*recess);
        float veil=cityShadow(d);
        if(veil>0.)col=mix(col,vec3(.045,.10,.23)*col/(.45+max(col,vec3(0.))),veil);
        gl_FragColor=vec4(col,1.);
      }`,
  });
  if(orchard) voyage.sky(domeMat);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(65, 40, 28), domeMat);
  dome.frustumCulled = false; dome.renderOrder = -5; scene.add(dome);

  /* one soft round dot sprite, shared by every bead and flake in the world */
  const softDot = (() => {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const c2 = cv.getContext("2d");
    const g = c2.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c2.fillStyle = g; c2.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();

  const makeJelly = createJellyfish(THREE, scene, weather.sunDir, createTrail);
  const TAXI = { aqua: 0x44c6e8, coral: 0xff749b, sand: 0xf9bf67, lilac: 0xa785fa, glass: 0x53e6be };
  function trackTone(track) {
    const tags = String(track?.tags || "").toLowerCase();
    return /nostalg|dream|ambient|cinematic/.test(tags) ? TAXI.lilac
      : /tropical|house|electronic|synth/.test(tags) ? TAXI.glass
      : /heavy|djent|metal|bass drop/.test(tags) ? TAXI.coral
      : /acoustic|folk|singer|soul/.test(tags) ? TAXI.sand : TAXI.aqua;
  }
  function stableSeed(key) {
    let n = 2166136261;
    for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619);
    return (n >>> 0) / 4294967295;
  }
  const clamped = (v, min, max) => Math.min(max, Math.max(min, v));
  const lead = makeJelly(orchard ? 1.07 : 1.52, 0xffb079, 0xff7055, 31, true);
  const juvenile = makeJelly(.43, TAXI.coral, TAXI.sand, 7, false);
  juvenile.group.visible = false;
  let incarnation=0;
  const newPool = (n, lim, tone) => Array.from({ length: n }, (_, i) => {
    const j = makeJelly(.36, tone, TAXI.glass, lim, false);
    j.group.visible = false;
    return { j, key: null, rank: i, size: .36, phase: 0 };
  });
  const archivePool = newPool(14, 5, TAXI.aqua), motePool = newPool(8, 3, TAXI.glass);
  /* the resident school: companions at every depth so the world is never a
     lone demo jelly — one huge soft foreground drifter for parallax, a mid
     ring that dances with the lead, and far silhouettes in the aurora */
  const SCHOOL_TONES = [TAXI.aqua, TAXI.coral, TAXI.glass, TAXI.lilac, TAXI.sand];
  const school = [
    { r: 3.4, h: 1.5, z: 4.6, size: 1.05, phase: 2.6 },   /* foreground giant */
    { r: 3.1, h: 1.9, z: -1.5, size: .72, phase: .4 },
    { r: 3.9, h: .4, z: -3.0, size: .58, phase: 2.2 },
    { r: 4.6, h: 2.6, z: -4.5, size: .64, phase: 4.0 },
    { r: 5.4, h: -.6, z: -6.0, size: .50, phase: 1.1 },
    { r: 6.4, h: 3.4, z: -8.0, size: .56, phase: 5.3 },
    { r: 7.6, h: 1.2, z: -10.5, size: .44, phase: 3.4 },
    { r: 9.0, h: 4.4, z: -13.0, size: .48, phase: .9 },
    { r: 10.5, h: -.2, z: -15.5, size: .40, phase: 4.7 },
    { r: 12.0, h: 5.6, z: -18.0, size: .44, phase: 2.9 },
  ].map((cfg, i) => {
    const j = makeJelly(cfg.size, SCHOOL_TONES[i % 5], SCHOOL_TONES[(i + 2) % 5], i < 4 ? 9 : 6, false);
    const a=cfg.phase;
    j.group.position.set(Math.cos(a)*cfg.r,cfg.h,cfg.z+Math.sin(a)*1.1);
    return {j};
  });
  const worldTint = new THREE.Color(TAXI.aqua);
  let roomWave=false, voyageGlow=0, followed=null, lastTarget=null;
  window.addEventListener("jam:chorus",({detail})=>{
    voyage.respond(detail.kind,detail.group);
    if(detail.group){roomWave=true;tapPulse=true;voyageGlow=1;}
  });
  const look=createLook(), chase=createChase(THREE,camera,voyage.guideEye);
  const sightline=new THREE.Line3(), nearest=new THREE.Vector3();
  const raycaster=new THREE.Raycaster(), pointerNdc=new THREE.Vector2();
  const followables=[{j:lead,id:"lead",label:"the lead"},...school.map((m,i)=>({j:m.j,id:"school:"+i,label:"schoolmate "+(i+1)})),
    {j:juvenile,id:"arrival",label:"the arriving jelly"},...archivePool.map((m,i)=>({j:m.j,slot:m,label:"archive jelly "+(i+1)})),
    ...motePool.map((m,i)=>({j:m.j,slot:m,label:"listener jelly "+(i+1)}))];
  const shoal=createShoal(THREE,followables,undefined,lead);
  const relaySource=host.relay?createRelaySource(player,host,()=>sectionScore,airingKey):null;
  let passing=null;
  async function enableRelay(module){
    if(!relaySource||typeof createRelaySchool!=="function")return false;
    if(passing)return true;
    try{
      const model=module??await import("/api/direction-v1/relay.mjs");
      if(model.RELAY_RULES!==2||!model.relay||!model.pressTimeMs)return false;
      if(!passing){
        passing=createRelaySchool(THREE,scene,followables.slice(0,1+school.length),model,host.relay);
        audio.addEventListener("seeking",passing.reset);
        audio.addEventListener("emptied",passing.reset);
      }
      return true;
    }catch{return false;} // A missing game module must leave the sea and audio running.
  }
  if(host.relay&&!host.relay.lazy)await enableRelay();
  function relayInput(){
    return passing?.enabled()&&player.joined&&!motion.matches&&relaySource.read();
  }
  function releaseFollow(act){
    if(!followed)return;
    if(act)sayAct("leave",act);
    voyage.mountAnimal(null);
    followed=null;
    window.dispatchEvent(new CustomEvent("jam:follow",{detail:{active:false}}));
  }
  function followJelly(item,act){
    if(followed===item)return releaseFollow(act);
    followed=item;
    sayAct("choose",act);
    voyage.mountAnimal(item.body?item:null);
    tapPulse=true;
    $("release").textContent=(item.body ? item.label+" · " : "")+"Exit follow ×";
    voyage.resumeTour();
    look.reset();
    viewDirty=true;
    window.dispatchEvent(new CustomEvent("jam:follow",{detail:{active:true,label:item.label}}));
  }
  window.addEventListener("jam:release",e=>releaseFollow(eventPoint(e)));
  window.addEventListener("keydown",e=>{if(e.key==="Escape")releaseFollow({pointer:"key"});});
  let leadTone = null, juvenileState = "", juvenileTone = null, juvenileSize = .1;
  let signature = "", starCount = 0;
  const starGeo = new THREE.BufferGeometry();
  const stars = new THREE.BufferAttribute(new Float32Array(400 * 3), 3);
  starGeo.setAttribute("position", stars);
  starGeo.setDrawRange(0, 0);
  const starDeck = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xf1ebd9, size: 3.1, sizeAttenuation: false, map: softDot,
    transparent: true, opacity: .92, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  starDeck.frustumCulled = false; scene.add(starDeck);

  function fillPool(pool, rows, kind, likes) {
    const selected = rows.slice(0, pool.length);
    const take = new Set(selected.map(row => row.key));
    for (const slot of pool) if (!take.has(slot.key)) {
      if(slot.key!==null)shoal.retire(slot.j);
      slot.key = null; slot.j.group.visible = false;
    }
    selected.forEach((row, rank) => {
      const item = pool.find(slot => slot.key === row.key) || pool.find(slot => slot.key === null);
      if (!item) return;
      const wasFree = item.key === null;
      if (wasFree) {
        item.phase = stableSeed(row.key) * Math.PI * 2;
        item.incarnation=++incarnation;
      }
      item.key = row.key; item.rank = rank;
      const likeCount = Math.max(0, Number(likes?.[row.key]) || 0);
      item.size = kind === "archive" ? .36 + Math.min(.36, Math.log1p(likeCount) * .105) : .12;
      if (wasFree) {
        const r=kind==="archive"?6+rank*.9:3.5+rank;
        item.j.group.position.set(Math.cos(item.phase)*r,Math.sin(rank*2.4)*r*.6,-r+3*Math.sin(item.phase));
        item.j.group.scale.setScalar(item.size);
        shoal.spawn(item.j);
      }
      item.j.tint(kind === "archive" ? trackTone(row.track) : [TAXI.aqua, TAXI.glass, TAXI.sand][Math.floor(stableSeed(row.key) * 3)]);
    });
  }
  // Every recording has its own water color. Carry the last one forward
  // until a refracting wave from the school reveals the new recording.
  let waterKey = "", fromHue = 0, toHue = 0, crossing = 1;
  // The character of the song on each side of the crossing wave: how far it is known, its drive and its tone.
  const temperIn=[0,0,0], temperOut=[0,0,0];
  function reconcile(s) {
    const unique = new Map(), knownListeners = new Map();
    for (const track of Array.isArray(s?.history) ? s.history : []) {
      if (track?.id && !unique.has(track.id)) unique.set(track.id, track);
    }
    for (const item of Array.isArray(s?.listeners) ? s.listeners : []) {
      const name = typeof item?.name === "string" ? item.name.trim() : "";
      const key = name.toLowerCase();
      if (key && !knownListeners.has(key)) knownListeners.set(key, item);
    }
    const tracks = [...unique].map(([key, track]) => ({ key, track }));
    const shelf = [...knownListeners].map(([key]) => ({ key }));
    const next = s?.queue?.[0];
    const key = JSON.stringify([
      s?.current?.id, s?.current?.startedAt, s?.current?.tags, next?.id, next?.tags, s?.station?.generating === true,
      tracks.map(({key, track}) => [key, track.tags, s?.likes?.[key]]), shelf.map(({key}) => key),
    ]);
    if (key === signature) return;
    const arriving=s?.current?.id&&signature&&s.current.id!==JSON.parse(signature)[0];
    signature = key;
    if(arriving){voyageGlow=1;tapPulse=true;}
    if (s?.current?.id && waterKey !== s.current.id) {
      fromHue += (toHue - fromHue) * crossing;
      const variation = stableSeed(s.current.id + "/tide");
      const tone = (variation - .5) * 2.35;
      toHue = waterKey && Math.abs(tone-fromHue)<.52 ? tone + (tone>0 ? -.95 : .95) : tone;
      crossing = waterKey ? 0 : 1;
      for(let i=0;i<3;i++)temperOut[i]+=(temperIn[i]-temperOut[i])*crossing;
      waterKey = s.current.id;
    }
    leadTone = trackTone(s?.current); lead.tint(leadTone); worldTint.setHex(leadTone);
    const nextState = next?.id ? "ready" : s?.station?.generating === true ? "shaping" : "";
    if (nextState !== juvenileState && juvenileState === "") juvenileSize = .09;
    juvenileState = nextState;
    juvenileTone = nextState === "ready" ? trackTone(next) : TAXI.glass;
    juvenile.tint(juvenileTone, nextState === "ready" ? .78 : .26);
    fillPool(archivePool, tracks, "archive", s?.likes);
    fillPool(motePool, shelf, "shelf");
    // Only the bounded archive snapshot participates. Cross-device permanence
    // beyond that window requires a durable server-owned airing ledger.
    const n = Math.min(stars.count, tracks.length);
    for (let i = 0; i < n; i++) {
      const k = tracks[i].key;
      stars.setXYZ(i, -9 + 18 * stableSeed(k + "/x"), 2.0 + 6.2 * stableSeed(k + "/y"),
        -5.2 - 15 * stableSeed(k + "/z"));
    }
    starCount = n; starGeo.setDrawRange(0, n); stars.needsUpdate = true;
  }
  window.addEventListener("jam:station-state", e => reconcile(e.detail));
  reconcile(player.state);

  const rt = new THREE.WebGLRenderTarget(2, 2);
  // Threshold before building the radiance pyramid. Low-frequency glow
  // surrounds hot filaments but leaves the black between stars intact.
  const glow = new THREE.WebGLRenderTarget(2,2,{depthBuffer:false,
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  const lightScene=new THREE.Scene();
  const bright=new THREE.ShaderMaterial({
    uniforms:{image:{value:rt.texture},px:{value:new THREE.Vector2()}},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;uniform sampler2D image;uniform vec2 px;
      vec3 threshold(vec2 p){
        vec3 c=texture2D(image,p).rgb;
        return c*smoothstep(.44,.94,max(c.r,max(c.g,c.b)));
      }
      void main(){
        vec2 d=vec2(-px.x,px.y);
        gl_FragColor=vec4(.25*(threshold(st+px)+threshold(st-px)+threshold(st+d)+threshold(st-d)),1.);
      }`
  });
  lightScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),bright));
  const postMat = new THREE.ShaderMaterial({
    uniforms: {
      ...weather.uniforms,
      radiance:{value:glow.texture}, uTex: { value: rt.texture }, uRes: { value: new THREE.Vector2(2, 2) },
      uArc:{value:new THREE.Vector4()},
      uFill:{value:new THREE.Vector2(1,0)}, uHalo:{value:new THREE.Vector3(.5,.37,0)}, uTemper:{value:new THREE.Vector4()},
      uWater: { value: new THREE.Vector3(0,0,1) },
      uSurface: { value: new THREE.Vector3(0,0,0) },
      uLens: { value: styleIdx }, uPrevious: { value: styleIdx }, uFade: { value: 1 },
    },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uTex, radiance; uniform vec2 uRes;
      uniform vec4 uArc;
      uniform vec2 uFill;
      uniform vec3 uHalo;
      uniform vec4 uTemper;
      uniform vec3 uWater, uSurface;
      uniform int uLens; uniform int uPrevious; uniform float uFade;
      ${window.vividWeather.glsl.declare}${window.vividWeather.glsl.lens}
      float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
      float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      vec3 look(int n,vec2 uv){
        vec2 texel=1.0/uRes;
        vec3 c=texture2D(uTex,uv).rgb;
        vec3 east=texture2D(uTex,uv+vec2(texel.x,0.)).rgb;
        vec3 north=texture2D(uTex,uv+vec2(0.,texel.y)).rgb;
        float y=luminance(c);
        float edge=abs(luminance(east)-y)+abs(luminance(north)-y);
        float noise=grain(floor(uv*uRes))-.5;
        vec3 glass=vec3(.020,.047,.063);
        vec3 halo=texture2D(radiance,uv,2.4).rgb*.39+texture2D(radiance,uv,3.8).rgb*.46
                 +texture2D(radiance,uv,5.3).rgb*.45;
        if(n==1){ /* Watercolor: pigment pools, paper tooth, still luminous */
          vec2 jitter=vec2(noise,grain(floor(uv*uRes)+24.)-.5)*texel*1.6;
          vec3 pigment=(texture2D(uTex,uv+jitter+texel*1.4).rgb+c+east+north)*.25;
          pigment=mix(glass,pigment,.94)+vec3(.020,.017,.013)+noise*.030;
          pigment+=halo*.55;
          return pigment*(1.-.52*smoothstep(.018,.24,edge));
        }
        if(n==2){ /* Ink: woodcut tones over the glow */
          float tone=.16*step(.12,y)+.26*step(.27,y)+.34*step(.52,y);
          vec3 wood=glass+vec3(.66,.76,.72)*tone+halo*.35;
          float hatch=step(.24,fract((uv.x+uv.y)*max(uRes.x,uRes.y)*.29));
          return wood*(.82+.18*hatch)*(1.-.60*smoothstep(.042,.18,edge));
        }
        if(n==3){ /* Prism: chromatic split on every luminous edge */
          float a=smoothstep(.020,.11,edge);
          vec2 shift=texel*vec2(3.4,-1.6)*a;
          vec3 split=vec3(texture2D(uTex,uv+shift).r,c.g,texture2D(uTex,uv-shift).b);
          return mix(c,split,a*.88)*vec3(.97,1.06,1.10)+halo*.5;
        }
        /* Silk (default): saturated painterly light, gentle vignette */
        vec2 z=uv-.5;
        float sat=1.07;
        vec3 vivid=mix(vec3(y),c,sat);
        vec3 lit=max(vec3(0.),vivid+halo*.46);
        return (lit/(.84+lit*.38))*(1.-.60*dot(z,z))+noise*.022;
      }
      ${window.vividWeather.glsl.grade}
      void main(){
        vec2 uv=vUv;
        float shift=uWater.y;
        vec2 temper=uTemper.xy;
        float lip=0.;
        float foam=0.;
        if(uWater.z<1.){
          vec2 p=vUv-vec2(.5,.56);
          p.x*=uRes.x/uRes.y;
          float r=length(p);
          float theta=atan(p.y,p.x+.00001);
          float span=length(vec2(.5*uRes.x/uRes.y,.56));
          float front=mix(-.18,span+.24,uWater.z);
          float d=r-front+.018*sin(theta*5.+front*10.)+.011*cos(theta*9.-front*5.);
          // Ahead of the wave the water keeps the colour and character of the song that is leaving.
          float ahead=smoothstep(-.12,.12,d);
          shift=mix(uWater.y,uWater.x,ahead);
          temper=mix(uTemper.xy,uTemper.zw,ahead);
          lip=exp(-abs(d)*34.);
          foam=exp(-abs(d+.055)*19.)*(.5+.5*cos(130.*d+theta*3.));
          uv=clamp(uv+(vUv-.5)*(.026*lip-.013*foam),vec2(.001),vec2(.999));
        }
        // A narrow traveling meniscus bends the image at a crossing. It
        // never displaces controls, text or the gesture target by more than
        // a fraction of a bell width.
        float depth=uSurface.x;
        float swell=uv.y-.5+depth*.39+.027*sin(uv.x*14.+uSurface.y*1.8);
        float meniscus=exp(-abs(swell)*21.)*uSurface.z;
        uv.y+=meniscus*.014*sin(46.*swell+uSurface.y);
        uv.x+=meniscus*.006*cos(uv.y*34.+uv.x*16.);
        uv=wxLens(uv);
        vec3 incoming=look(uLens,uv);
        vec3 col=incoming;
        if(uFade<.999) col=mix(look(uPrevious,uv),incoming,uFade);
        // Turn cool water through violet and turquoise, keeping warm bells luminous.
        vec3 axis=vec3(.57735027);
        float angle=shift*(.11+.41*smoothstep(-.06,.16,col.b-col.r));
        vec3 rotated=col*cos(angle)+cross(axis,col)*sin(angle)+axis*dot(axis,col)*(1.-cos(angle));
        col=mix(col,rotated,.9);
        col*=mix(vec3(1.),vec3(.76,.97,1.13),smoothstep(.0,.85,-sin(depth*.174533)));
        col+=meniscus*vec3(.075,.17,.21);
        col+=vec3(.26,.54,.65)*lip+vec3(.44,.22,.42)*foam;
        col=wxGrade(col,vUv);
        // Signed grain is valid in the lens, but cannot carry negative
        // light through the colour-preserving division below.
        col=max(col,vec3(0.));
        // The slow contour of the song drifts the colour: cooler where louder music is ahead, warmer in the
        // aftermath. It reads half-second levels and looks ahead, so it never changes the light. Presence does
        // that below, on the measured frame. Every pixel keeps the luminance it was given, whatever its colour.
        // The release of a moment the director placed is dated by the sound, so it may add light after that.
        float edge=smoothstep(.10,.67,length(vUv-.5));
        float kept=luminance(col);
        col*=mix(vec3(1.),vec3(.856,1.010,1.329),uArc.x);
        col*=mix(vec3(1.),vec3(1.200,.953,.875),uArc.y);
        col+=uArc.w*vec3(.025,.13,.105)*col*(1.-.5*edge);
        col*=kept/max(luminance(col),1e-5);
        col+=uArc.z*vec3(.025,.13,.105)*col*(1.-.5*edge);
        // The lead lights the haze round it by the song's own level, and the kick flares that light.
        // Real darkness stays beyond its reach. A calm song lights turquoise water and a driving one violet.
        vec2 reach=(vUv-uHalo.xy)*vec2(uRes.x/uRes.y,1.);
        vec3 haze=mix(vec3(.03,.11,.20),vec3(.08,.07,.30),.5+.5*temper.x)*uHalo.z*exp(-dot(reach,reach)/.09);
        col+=haze*(1.-min(col,vec3(1.)));
        // The song's own character colours the whole of it. A driving song is
        // more saturated. A bright-toned one is lighter and warmer, a dark one
        // deeper and cooler.
        col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.+.45*max(temper.x,0.)+.28*min(temper.x,0.)+.15*temper.y);
        col=pow(max(col,vec3(0.)),vec3(1.-.32*temper.y-.08*temper.x));
        col*=1.+temper.y*vec3(.10,.02,-.11);
        // A quiet passage leaves the swimmer in a pool of light and drains
        // the colour around it. A full passage opens the whole frame.
        // The pool sits on the swimmer, a little below the middle of the frame.
        // Where the song steps up, the whole frame flares past full, most at the edges.
        // A stop is darker again than a quiet passage: the last of the light goes with the sound.
        float hush=1.-uFill.x, flare=uFill.y, far=smoothstep(.12,.6,length(vUv-vec2(.5,.37)));
        col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),hush*(.05+.67*far)-.5*flare*far);
        col*=(1.-hush*(.06+.76*far))*(1.-.35*hush*hush*hush)+flare*(.3+.36*far);
        // Roll bright energy into a shoulder before the display clips.
        vec3 over=max(vec3(0.),col-.71);
        col=min(col,vec3(.71))+.29*over/(.29+over);
        gl_FragColor=vec4(max(col,vec3(0.)),1.);
      }`,
  });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));



  // The reader owns timed recognition. Only this layer takes actions on the view and the sea.
  const hand=createHand(), waterTap=createWaterTap();
  const down=new Set(), aimAngles=new THREE.Euler(0,0,0,"YXZ");
  const moves=new Set(["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","ShiftLeft","ShiftRight","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyR"]);
  let flying=false, aiming=false, takingView=false, explainedCoast=false, explainedRest=false, viewDirty=false;
  let steeringAct={pointer:"key"}, press=null, lastContact=0;
  const stick=document.createElement("div");
  stick.style.cssText="position:fixed;z-index:46;pointer-events:none;border:1px solid #d6fff999;border-radius:50%;width:94px;height:94px;background:#02132640;box-shadow:inset 0 0 20px #7aeede22";
  const thumb=document.createElement("div");
  thumb.style.cssText="margin:31px;border-radius:50%;width:30px;height:30px;background:#d6fff9a1;box-shadow:0 0 14px #8bffeb70";
  stick.append(thumb);
  stick.hidden=true;
  const lamp=document.createElement("div");
  lamp.style.cssText="position:fixed;z-index:45;pointer-events:none;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle,#d6fff970,transparent 70%);border:1px solid #d6fff9bb";
  lamp.hidden=true;
  // Large rideable bodies do not use the jelly animator; keep their answer
  // attached to the hit point rather than lighting the whole view.
  const riderFlash=document.createElement("div");
  riderFlash.style.cssText="position:fixed;z-index:44;pointer-events:none;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle,#c4fff68a,transparent 70%);transform:translate(-50%,-50%)";
  riderFlash.hidden=true;
  document.body.append(riderFlash,lamp,stick);
  let stickId=null,stickX=0,stickZ=0,wasMoving=false;
  const pivot=createStick({radius:46}), idle=createIdleGuide(35), projected=new THREE.Vector3();
  const noteInput=()=>idle.touch(nowMs()/1000);
  for(const type of ["pointerdown","pointermove","pointerup","pointercancel","wheel","keydown","keyup","touchstart","click"])
    window.addEventListener(type,noteInput,{passive:true,capture:true});
  function canFly(event){
    // A range still has focus on the first pointerdown after a scrub.
    // Only a pass on the canvas leaves that control. Its keys stay local.
    const waterTap=event?.type==="pointerdown"&&event.target===canvas&&document.activeElement?.matches("input[type=range]");
    return player.joined && !host.tide?.approaching && $("console").hidden && $("sheet").hidden && !document.querySelector("dialog[open]") &&
      (waterTap||!document.activeElement?.matches("input,select,textarea,[contenteditable=true]"));
  }
  function eventPoint(e) {
    const pointer=["mouse","pen","touch"].includes(e?.pointerType)?e.pointerType:e?.detail>0?"mouse":"key";
    return {pointer,x:pointer==="key"?null:e?.clientX,y:pointer==="key"?null:e?.clientY};
  }
  function resetFlight(act){
    viewDirty=true;
    down.clear();
    releaseFollow();
    voyage.resumeTour();
    look.reset();
    sayAct("reset",act);
  }
  function restStick(){
    stickId=null;
    stickX=stickZ=0;
    stick.hidden=true;
    thumb.style.transform="";
  }
  function clearPress(){
    press=null;
    lamp.hidden=riderFlash.hidden=true;
  }
  function showPress(act,progress=0){
    const strength=seaWave(.21,.25+.75*progress);
    lamp.style.left=act.x+"px";
    lamp.style.top=act.y+"px";
    lamp.style.transform="translate(-50%,-50%) scale("+(1+progress*.7)+")";
    lamp.style.opacity=String(strength);
    lamp.hidden=false;
    if(press){
      press.strength=strength;
      if(press.item?.body){
        riderFlash.style.left=act.x+"px";
        riderFlash.style.top=act.y+"px";
        riderFlash.style.opacity=String(strength);
        riderFlash.hidden=false;
      }
    }
  }
  function hitCreature(act) {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    if(host.tide?.hit(act.x-rect.left,act.y-rect.top))return host.tide;
    camera.updateMatrixWorld();
    pointerNdc.set(((act.x-rect.left)/rect.width)*2-1,-((act.y-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(pointerNdc,camera);
    const visible=followables.filter(item=>item.j.group.visible && item.j.pickable);
    const hits=raycaster.intersectObjects(visible.map(item=>item.j.bell),false);
    let root=hits[0]?.object;
    while(root&&!visible.some(item=>item.j.group===root))root=root.parent;
    const direct=voyage.pickAnimal(raycaster,hits[0]?.distance??Infinity) ||
      (root&&visible.find(candidate=>candidate.j.group===root));
    if(direct||act.pointer!=="touch")return direct??null;
    const candidates=[];
    for(const item of visible) {
      item.j.group.getWorldPosition(projected).project(camera);
      if(projected.z< -1||projected.z>1||Math.abs(projected.x)>1||Math.abs(projected.y)>1)continue;
      candidates.push({item,x:rect.left+(projected.x+1)*rect.width/2,y:rect.top+(1-projected.y)*rect.height/2});
    }
    return nearestCreature(null,candidates,act)?.item??null;
  }
  function acceptSteering(act) {
    if(!canFly())return false;
    if(motion.matches){
      if(!explainedRest){
        explainedRest=true;
        jamToast("Steering is off while Reduce Motion is on.");
      }
      return false;
    }
    steeringAct=act;
    return true;
  }
  function clearInput(){
    handleHand({kind:"reset",t:nowMs()});
    restStick(); clearPress(); waterTap.clear(); down.clear();
    flying=aiming=false;
    look.stop();
  }
  window.addEventListener("blur",clearInput);
  document.addEventListener("visibilitychange",clearInput);
  function readFlight(){
    if((down.size || hand.active) && !canFly())clearInput();
    if(motion.matches){down.clear();restStick();flying=false;}
    const key=code=>Number(down.has(code));
    const axis=voyage.pilot.axis;
    axis.set(key("KeyD")-key("KeyA"),
      key("KeyE")-key("KeyQ"),
      stickZ+key("KeyS")-key("KeyW")+key("ArrowDown")-key("ArrowUp"));
    voyage.pilot.sprint=!!(key("ShiftLeft")||key("ShiftRight"));
    const moving=axis.lengthSq()>.001;
    if(wasMoving && !moving && voyage.free)voyage.brake();
    wasMoving=moving;
    return moving;
  }
  function handleHand(sample){
    for(const act of hand.sample(sample)){
      switch(act.kind){
        case "press":
          if(hand.active===1){
            look.takeover();
            press={id:act.pointerId,item:hitCreature(act),x:act.x,y:act.y,strength:.25};
            showPress(act);
          }
          takingView=true;
          sayAct("press",act);
          break;
        case "hold-progress":
          if(press?.id===act.pointerId)showPress(press,act.progress);
          break;
        case "hold":
          if (press?.id===act.pointerId && press.item?.visit && canFly()) {
            const pool=press.item;
            clearPress(); waterTap.clear(); pool.visit(act);
            break;
          }
          clearPress();
          if(acceptSteering(act)){flying=true;sayAct("fly",act);}
          else sayAct("refuse",act,false);
          break;
        case "tap": {
          const item=press?.id===act.pointerId?press.item:hitCreature(act);
          clearPress();
          if(!canFly()){waterTap.clear();sayAct("refuse",act,false);break;}
          if(item?.visit){waterTap.clear();item.visit(act);break;}
          if(document.body.classList.contains("immersive")){waterTap.clear();setImmersive(false);sayAct("leave",act);break;}
          const intent=waterTap.finish(item,act.t);
          if(intent==="reset")resetFlight(act);
          else if(intent==="creature")followJelly(item,act);
          else {pendingHandWave=true;voyage.toggleHover();sayAct("tap",act);}
          break;
        }
        case "pinch-start":
          clearPress(); look.takeover(); flying=false;
          for(const outcome of act.outcomes??[])sayAct("pinch",outcome);
          break;
        case "rebase":
          clearPress();
          break;
        case "drag":
          clearPress(); takingView=aiming=true;
          look.drag(act.dx,act.dy);
          if(act.outcome)sayAct("orbit",act);
          if(followed&&!voyage.free&&stickId===null)voyage.brake();
          break;
        case "pinch":
          takingView=true;
          look.pinch(1,act.scale,act.dx,act.dy);
          break;
        case "stick": {
          clearPress();
          if(!acceptSteering(act)){if(act.outcome)sayAct("refuse",act,false);break;}
          if(act.outcome)sayAct("fly",act);
          if(stickId===null){stickId=act.pointerId;pivot.begin(act.startX,act.startY);stick.hidden=false;}
          const r=pivot.move(act.x,act.y);
          stickX=r.x;stickZ=r.z;
          stick.style.left=(pivot.base.x-48)+"px";
          stick.style.top=(pivot.base.y-48)+"px";
          thumb.style.transform="translate("+(act.x-pivot.base.x)*.74+"px,"+(act.y-pivot.base.y)*.74+"px)";
          break;
        }
        case "release":
          if(act.outcome)sayAct("refuse",act,false);
          if(act.gesture!=="tap")waterTap.clear();
          if(press?.id===act.pointerId)clearPress();
          if(stickId===act.pointerId)restStick();
          if(act.gesture==="drag")look.releaseDrag(act.vx,act.vy);
          if(act.gesture==="pinch")look.releasePinch(act.vx,act.vy,act.zoomVelocity);
          if(flying&&act.gesture==="hold"){
            flying=false;
            if(voyage.free&&!explainedCoast&&!document.body.classList.contains("immersive")){
              explainedCoast=true;jamToast("Tap open space to stop · Double tap for the guided ride");
            }
          }
          break;
        case "cancel":
          if(act.outcome)sayAct("refuse",act,false);
          if(press?.id===act.pointerId)clearPress();
          if(stickId===act.pointerId)restStick();
          flying=false; waterTap.clear(); look.stop();
          break;
        case "wheel":
          takingView=true; look.wheel(act.dy); sayAct("lens",act);
          break;
        case "key":
          if(!act.down){down.delete(act.key);break;}
          takingView=true;
          if(act.key==="KeyR")resetFlight(act);
          else if(acceptSteering(act))down.add(act.key);
          break;
      }
    }
  }
  const inputTime=e=>host.nowMs||!Number.isFinite(e.timeStamp)?nowMs():e.timeStamp;
  function pointSample(kind,e){
    const pointer=["touch","mouse","pen"].includes(e.pointerType)?e.pointerType:"mouse";
    return {kind,pointerId:e.pointerId,pointer,x:e.clientX,y:e.clientY,t:inputTime(e),
      stick:kind==="down"&&pointer==="touch"&&e.clientX<innerWidth*.4&&e.clientY>innerHeight*.38};
  }
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  // Judge the first down against the playing medium. Release, key repeat,
  // a second finger and the application's own controls cannot also pass.
  function passLight(side,input,event){
    if(audio.paused||audio.seeking||document.hidden||lost||!canFly(event))return;
    const score=relaySource.read();
    if(!score||score.sheet.recording!==passing.recording())return;
    const heard=clock.audioTime(audio.currentTime,undefined,true,1,0,0);
    const lag=event.isTrusted?performance.now()-event.timeStamp:0;
    if(passing.press(side,input,heard*1000,lag,audio.playbackRate??1))viewDirty=true;
  }
  canvas.addEventListener("pointerdown",e=>{
    if(relayInput()){
      if(e.button===0&&(e.isPrimary!==false||(e.pointerType==="touch"&&host.relay.steeringTouch?.()))){
        const box=canvas.getBoundingClientRect();
        passLight(e.clientX<box.left+box.width/2?"left":"right",pointSample("down",e).pointer,e);
      }
      return;
    }
    if(!canFly())return;
    if(canvas.hasPointerCapture&&!canvas.hasPointerCapture(e.pointerId)&&e.isTrusted)canvas.setPointerCapture(e.pointerId);
    handleHand(pointSample("down",e));
  });
  window.addEventListener("pointermove",e=>handleHand(pointSample("move",e)));
  window.addEventListener("pointerup",e=>handleHand(pointSample("up",e)));
  window.addEventListener("pointercancel",e=>handleHand(pointSample("cancel",e)));
  window.addEventListener("keydown",e=>{
    if(relayInput()){
      if(!canFly()||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey)return;
      const side=(host.relay.keys?.()??["KeyJ","KeyK"]).indexOf(e.code);
      if(side===0||side===1){
        e.preventDefault();
        if(!e.repeat)passLight(side?"right":"left","key",e);
      }
      return;
    }
    if(!canFly()||!moves.has(e.code)||e.ctrlKey||e.altKey||e.metaKey)return;
    e.preventDefault();
    if(!e.repeat)handleHand({kind:"key",key:e.code,down:true,t:inputTime(e)});
  });
  window.addEventListener("keyup",e=>{
    if(moves.has(e.code))handleHand({kind:"key",key:e.code,down:false,t:inputTime(e)});
  });
  canvas.addEventListener("wheel",e=>{
    if(!canFly())return;
    e.preventDefault();
    handleHand({kind:"wheel",...eventPoint(e),pointer:"mouse",dy:e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1),t:inputTime(e)});
  },{passive:false});

  const scales = [.72, 1, 1.35, 1.55], populations = [5, 8, 11, 14];
  const chooseDetail=createDetailBudget(orchard);
  let tier = host.fixedTier ?? (orchard && innerWidth<700 ? 1 : 2);
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), scale = scales[tier];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Math.max(1,scale), Math.sqrt(2400000 / (w*h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const pixelCap = Math.min(scale, Math.max(1, devicePixelRatio || 1), Math.sqrt(1900000 / (w * h)));
    if(orchard && renderer.capabilities.isWebGL2){
      const samples=tier>=2 ? Math.min(w<700 ? 2 : 4,renderer.capabilities.maxSamples) : 0;
      if(rt.samples!==samples){rt.dispose();rt.samples=samples;}
    }
    rt.setSize(Math.max(2, Math.round(w * pixelCap)), Math.max(2, Math.round(h * pixelCap)));
    glow.setSize(Math.max(2,rt.width>>1),Math.max(2,rt.height>>1));
    bright.uniforms.px.value.set(.5/rt.width,.5/rt.height);
    postMat.uniforms.uRes.value.set(rt.width, rt.height);
  }
  window.addEventListener("resize", () => { resize(); requestWorld(); });
  resize();

  camera.position.set(0, 1.3, 12);
  let frameId = 0, lost = false, worldTime = 0, worldFrames = 0, tick=0, dropped=0;
  const clock=createWorldClock(), rhythm=createRhythm(), scoreRhythm=createScoreRhythm(), sampleMusic=createMusicFrame();
  let wave=-10, waveByHand=false, pendingHandWave=false;
  let tapPulse = false;

  // Bind cues to the media that actually started. Station metadata may
  // already describe the next song while the old source is still playing.
  let live, loading, sounding="", directed=null, sectionScore=null, sectionSelection=0;
  const patchCue=createPatchCue();
  let strokeLoad, strokeStep, driveOut, readingOut, frameReadingOut, tickReading=null, driveDt=0, previousDrives=null, tickRecording="";
  let heardFilter, readVoice, voiceTimings, voiceAt, tickVoice=null;
  let buildCast, castAt, castSource, castTrack, castTimings, castLyrics, tickCast=null;
  const bindDrives=live=>strokeStep?strokeStep(tickReading,live,driveDt,driveOut,patchCue.read(tickRecording,live),tickVoice,tickCast):null;
  async function setStrokePatch(variant) {
    try {
      strokeLoad ??= Promise.all([import("/api/direction-v1/patch.mjs"),import("/api/direction-v1/reading.mjs"),import("/api/direction-v1/cast.mjs")]);
      const [patch,reading,company]=await strokeLoad;
      strokeStep=patch.play(patch.patchFor(variant));
      const next=patch.blank();
      if(previousDrives)carryBootDrives(next,previousDrives,(target,source)=>patch.carryLandmark?.(variant,target,source));
      driveOut=next;
      readingOut??=reading.blank();
      frameReadingOut??=reading.blank();
      readVoice=reading.voiceReader;
      buildCast=company.cast;
      if(!heardFilter&&!host.input)import("/api/direction-v1/heard.mjs").then(module=>{heardFilter=module.heardDelay;}).catch(()=>{});
      return true;
    } catch {
      strokeLoad=null; // Missing score assets leave the existing free swim in place.
      return false;
    }
  }
  async function followAudio() {
    const id = new URL(audio.currentSrc || audio.src, location.href).pathname.match(/^\/audio\/([a-f0-9]{16})$/)?.[1] || "";
    if (id!==sounding) { sectionScore=null; sectionSelection++; }
    sounding=id;
    relaySource?.select(id);
    if (!id || motion.matches || host.direction) return;
    if(!strokeLoad)void setStrokePatch(new URLSearchParams(location.search).get("patch"));
    try {
      loading ??= Promise.all([
        import("/api/direction-v1/live.mjs"),
        Promise.all([import("/api/direction-v1/score.mjs"), import("/api/direction-v1/reading.mjs")]).catch(() => null),
      ]);
      const [{liveDirection}, sectionReader] = await loading;
      if (sounding!==id) return;
      const selected=document.documentElement.dataset.encounter;
      live ??= liveDirection(async key=>{
        const selection=sectionSelection;
        const res=await fetch("/api/score/"+key,{signal:AbortSignal.timeout(10000)});
        if (res.status!==200) return null;
        const result=await res.json();
        if (selection===sectionSelection && sounding===key && result?.id===key && sectionReader) {
          try {
            const [{readScore},{steadyBars}]=sectionReader;
            const {sheet}=readScore(result.sheet), pulse=sheet.pulse;
            sectionScore={id:key,sheet,lifts:sheet.lifts,
              bars:pulse?steadyBars(pulse.bars,pulse.beats.length).map(i=>pulse.beats[i]):[]};
          } catch { /* Weather keeps its lyric-only timing. */ }
        }
        return result;
      },selected==="migration" || selected==="eclipse" || (selected==="passage" && window.makePassageSchool) ? selected : null);
      await live.select(id);
    } catch { loading=null; } // The spectrum continues to drive the scene.
  }
  audio.addEventListener("playing",followAudio);
  audio.addEventListener("emptied",()=>{sounding="";sectionScore=null;sectionSelection++;relaySource?.select("");live?.select("");});
  if (!audio.paused) followAudio();

  function airingKey(track) {
    return player.mode+"/"+(track?.id||"")+"/"+(player.mode==="live"?track?.startedAt||0:0);
  }
  const haloAt=new THREE.Vector3();
  let lastView=null, fill=1, flareSong="", flareCount=-1, schoolFocus=0;
  function displayView(reduced,dt,frame=lastView){
    look.coast(stickId!==null||down.size>0,hand.active>0,reduced,dt);
    if(!frame)return;
    const {view,targetGroup,migration,fill=1}=frame;
    frame.dt=dt;
    chase.update({...view,dt,first:!worldFrames});
    voyage.compose(camera,targetGroup,migration,fill,schoolFocus);
    dome.position.copy(camera.position);
    postMat.uniforms.uSurface.value.set(voyage.depthAt(camera.position,worldTime),worldTime,reduced?0:1);
  }
  function frame(now) {
    frameId = 0;
    if (document.hidden || lost) return;
    if (host.tide?.playing) { clock.reset(); return; }
    const {steps,dt,elapsed,dropped:skipped}=clock.advance(now);
    dropped+=skipped;
    if (host.fixedTier == null) {
      const next=chooseDetail(tier,elapsed,innerWidth);
      if(next!==tier){tier=next;resize();}
    }

    if(hand.active)handleHand({kind:"tick",t:nowMs()});
    const reduced=motion.matches;
    const handFrame=!host.input&&(viewDirty||hand.active>0||look.gliding);
    const displayDt=Math.min(elapsed/1000,dt*4);
    if (!steps) {
      if(handFrame&&lastView){
        look.handback(false,takingView||hand.active>0,displayDt);
        displayView(reduced,displayDt);
        drawWorld();
        viewDirty=false;
      }
      requestWorld();
      return;
    }
    const track=currentTrack();
    const trackKey=airingKey(track);
    const { analyser } = player;
    // Without a film graph the recording's score stands in for the spectrum:
    // the same four bands and attacks, read at the element's own clock.
    const playing=!audio.paused;
    const scoreFed=!host.input&&!analyser;
    // A live FFT observation describes one instant. Hold its continuous
    // bands across catch-up steps, never copy its attack to another tick.
    const a=audio.currentTime||0;
    // The local media graph cannot tell us what a remote speaker has played.
    clock.observeOutput(heardFilter,player.audioContext,playing?elapsed:0,!!host.input||!!player.remotePlayback?.());
    const timings=track?.timings;
    if(readVoice&&voiceTimings!==timings){
      voiceTimings=timings;
      voiceAt=Array.isArray(timings)?readVoice(timings):null;
    }
    const sectionInput=(host.input||host.relay&&"castScore" in host?host.castScore:sectionScore);
    const castInput=sectionInput?.id===track?.id?sectionInput:null;
    if(buildCast&&(castSource?.sheet!==castInput?.sheet||castTrack!==track?.id||castTimings!==timings||castLyrics!==track?.lyrics)){
      castSource=castInput;castTrack=track?.id;castTimings=timings;castLyrics=track?.lyrics;
      castAt=castInput?buildCast(castInput.sheet,timings,window.vividWeather.profile(track,castInput).sections):null;
    }
    const frameReading=scoreFed&&playing&&!reduced&&frameReadingOut&&sounding===track?.id
      ? live?.reading(sounding,a,frameReadingOut)??null : null;
    if (!host.input && !scoreFed) sampleBands();
    const hits=host.input?null:scoreFed
      ? scoreRhythm.update(frameReading,dt*steps,playing && !reduced,trackKey,bands)
      : rhythm.update(analyser,a,dt*steps,playing && !reduced,trackKey);
    for(let i=0;i<steps;i++){
      const recorded=host.input?.(tick);
      const signal=recorded?.hits ?? (i===0?hits:{...hits,beat:false});
      const recording=recorded?track?.id||"":sounding;
      const scoreTime=clock.audioTime(a,recorded?.time,playing,steps,i,dt);
      const reading=readingOut && playing && !reduced
        ? (host.reading ? host.reading(recording,scoreTime,readingOut) : live?.reading(recording,scoreTime,readingOut))
        : null;
      tickReading=reading??null;
      tickVoice=playing&&!reduced&&recording&&recording===track?.id?voiceAt?.(scoreTime)??null:null;
      tickCast=playing&&!reduced&&recording===castTrack?castAt?.(scoreTime*1000,tickReading)??null:null;
      tickRecording=recording;
      driveDt=dt;
      const music=sampleMusic(recorded?airingKey(track):trackKey,recorded?.time??a,dt,playing,reduced,recorded?.bands??bands,signal,bindDrives,recording);
      previousDrives=music.drives;
      updateScene(now-(steps-1-i)*dt*1000,dt,reduced,track,music,reading?.tap?.phase??null,scoreTime,handFrame?displayDt/steps:dt);
      tick++;
    }
    drawWorld();
    viewDirty=false;
    requestWorld();
  }
  function drawWorld(){
    // Project only once per displayed pose, after the chase, all hand
    // movement and visibility changes. Catch-up ticks do no shading work.
    if(lastView&&(voyage.contactLight||lastView.view.passing)){
      camera.updateMatrixWorld();
      if(lastView.view.passing)passing.draw(camera,lastView.view.reduced);
      voyage.contactLight?.(camera,lastView.targetGroup,shoal.bodies,lastView.dt,lastView.view.reduced);
    }
    host.beforeDraw?.();
    const eye=host.tide?.frame({
      time:worldTime,origin:voyage.origin,center:voyage.pilot.center,velocity:voyage.velocity,aim:voyage.pilot.aim,
      free:voyage.free,steering:!!lastView?.view.steering,reduced:motion.matches,
      pulse:previousDrives?.["company.heartbeat"]?.value??0,width:innerWidth,height:innerHeight
    });
    renderer.setRenderTarget(rt);
    renderer.render(scene, eye??camera);
    renderer.setRenderTarget(glow);
    renderer.render(lightScene,postCam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
    if (!worldFrames) window.jamFilmReady = true;
    if (window.drawJamFilm) window.drawJamFilm(canvas);
    worldFrames++;
  }
  function updateScene(now,dt,reduced,track,music,tapPhase,scoreTime,viewDt) {
    if(!reduced)worldTime+=dt;
    const t=worldTime;
    const {time:a,playing}=music;
    if(music.reset){wave=-10;waveByHand=false;}
    const bellBeat=music.drives["jellyfish.bellBeat"].value;
    voyageGlow*=Math.exp(-dt*.38);
    if(reduced){wave=-10;waveByHand=false;}
    else if(pendingHandWave){wave=t;waveByHand=true;}
    else if(!playing&&!waveByHand)wave=-10;
    else if(tapPulse&&playing){wave=t;waveByHand=false;}
    pendingHandWave=tapPulse=false;

    const pulseAt = (delay) => {
      return seaWave(t-wave-delay);
    };
    const active=passing?.enabled()&&player.joined&&!reduced;
    // One final update puts the light away. A listener who leaves the
    // game then has the ordinary watch loop, including its native timing.
    const pass=active||lastView?.view.passing?passing.update(active?relaySource.read()?.sheet:null,
      Math.round(scoreTime*1000),playing&&!audio.seeking,reduced,camera):null;
    if(pass&&!lastView?.view.passing){
      // A held drag or an animal ride belongs to free swimming. Let the
      // chase ease into the new view without touching the media transport.
      clearInput();
      releaseFollow();
      voyage.resumeTour();
      look.reset();
    }
    const manual=readFlight();
    const turning=Number(down.has("ArrowLeft"))-Number(down.has("ArrowRight"))-stickX;
    look.turn(turning,dt);
    // Camera elevation and the over-the-shoulder offset are composition
    // choices. Swimming forward must not slowly steer us into a dive.
    if(followed && (!followed.j.group.visible || (followed.j===juvenile && !juvenileState)))releaseFollow();
    const selected=pass?pass.member.j:followed?.body?null:followed?.j || lead;
    const step=reduced?0:dt;
    const center=shoal.prepare(selected,voyage.origin,step);
    voyage.pilot.aim.setFromEuler(aimAngles.set(-look.pitch,look.yaw,0));
    voyage.pilot.following=!!followed;
    voyage.pilot.radius=selected ? shoal.state(selected).radius : 1;
    const pilotPhase=selected ? shoal.state(selected).phase : 0;
    voyage.pilot.thrust=.76+.68*jellyStroke(pilotPhase)*shoal.depth(music);
    const steering=manual || flying;
    const contactId=!pass&&followed?.slot?"visitor:"+followed.slot.incarnation:selected?shoal.state(selected).id:null;
    placePilotContact(voyage.pilot,center,contactId,pass,steering||voyage.free);
    // Quiet for 35 s while flying by hand: hand the swim back to the guide.
    // Velocity and camera already ease, so only the look offset needs unwinding.
    const busy=takingView || steering || turning!==0 || hand.active>0 || stickId!==null || down.size>0 || !canFly();
    takingView=false;
    const resumed=idle.update(now/1000,busy,voyage.free);
    if(resumed)voyage.resumeTour();
    look.handback(resumed,busy,viewDt);
    // A turn in place changes the swimmer's heading as well as the camera.
    if(turning && !manual)voyage.brake();
    if(voyage.free && !manual && !flying && (turning || aiming))
      voyage.aimCourse();
    aiming=false;
    if(document.body.classList.contains("steering")!==steering)
      document.body.classList.toggle("steering",steering);
    const manualView=steering || voyage.free;
    const intent = reduced ? null : host.direction ? host.direction(a)
      : sounding && sounding===track?.id ? live?.sample(sounding,scoreTime,manualView) : null;
    const arc=reduced?null:host.contour?host.contour():host.direction?intent?.arc:
      sounding===track?.id?live?.contour?.(sounding,scoreTime):null;
    const sung=track?.timings?.find(line=>line.measured && a>=line.start && a<line.end);
    const vocal=!reduced && sung ? Math.sin(Math.PI*(a-sung.start)/(sung.end-sung.start)) : 0;
    directed=intent ?? null;
    patchCue.save(tickRecording,playing&&!reduced?intent?.cue??null:null);
    // How much of the frame the song fills. Most of a song sits near full,
    // so the quiet tenth of a typical song falls most of the way to empty.
    const presence=music.drives["company.presence"];
    fill=reduced ? 1 : THREE.MathUtils.smoothstep(presence.value,.3,.95);
    // Where the song steps up, the frame flares past full and settles: a fast start and a slower fade.
    const rise=music.drives["company.rise"];
    // Only a rise heard as it lands flares. Joining or seeking just after one shows the open frame alone,
    // also when that rise was heard before the seek.
    if(music.reset)flareCount=-1;
    if(rise.fresh){flareSong=tickRecording;flareCount=rise.count;}
    const heard=!reduced&&rise.source!=null&&rise.since>=0&&flareSong===tickRecording&&flareCount===rise.count;
    const bloom=heard ? rise.strength*Math.exp(-rise.since/600) : 0;
    // The kick on the beat pushes the whole frame in at once and lets it settle before the next one.
    // A full-strength kick in the hardest-driving song narrows the lens by this many degrees.
    // A hand on the view owns it, in a guided flight too: no push while the listener drags, steers or turns.
    const held=manualView || hand.active>0 || stickId!==null || down.size>0 || turning!==0;
    const HEART_PUSH=1.8, heartbeat=music.drives["company.heartbeat"].value;
    const fov=58+(manualView ? 0 : (intent?.lens ?? 0)-5*(1-fill)+3*bloom)-(held ? 0 : HEART_PUSH*heartbeat);
    if (camera.fov!==fov) {
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
    voyage.update(t,step,camera,music,wave,flying,tier,intent,arc,vocal);
    const contact=voyage.pilot.contact;
    if(step>0&&contact>lastContact*Math.exp(-step*4)+1e-6)sayAct("contact",{pointer:steeringAct.pointer},true,contact);
    lastContact=contact;

    for(const item of archivePool){
      item.j.group.visible=item.key!==null && (item.rank<populations[tier] || item.j===selected);
      const radius=shoal.state(item.j).radius;
      shoal.size(item.j,radius+(item.size-radius)*(1-Math.exp(-dt*4)));
    }
    for(const item of motePool)item.j.group.visible=item.key!==null && (item.rank<(tier<2?4:8) || item.j===selected);
    if(!juvenile.group.visible && juvenileState){
      juvenile.group.position.set(-2,-1,-3);
      shoal.spawn(juvenile);
    }else if(juvenile.group.visible && !juvenileState)shoal.retire(juvenile);
    juvenile.group.visible=!!juvenileState;
    if(juvenile.group.visible){
      juvenileSize+=((juvenileState==="ready"?.50:.23)-juvenileSize)*(1-Math.exp(-dt*3.8));
      shoal.size(juvenile,juvenileSize);
    }
    const leadHeld=steering||turning!==0||hand.active>0||press?.item?.j===lead;
    if(pass?.returned){wave=t;waveByHand=true;roomWave=true;}
    if(pass?.contact)shoal.state(selected).age=0;
    shoal.update(voyage.origin,voyage.velocity,selected,t,step,music,jellyStroke,voyage.hovering?voyage.pilot.aim:null,roomWave,voyage.current,leadHeld,pass?.places,pass?.current);
    const depth=shoal.depth(music), breath=music.drives?.["soloist.swell"];
    const soloOpening=!leadHeld&&!reduced&&breath?.source!=null&&Number.isFinite(breath.value) ? Math.max(0,Math.min(1,breath.value)) : 0;
    host.stroke?.(selected?shoal.state(selected).phase:null,tapPhase,music.drives?.stroke.lock??0,tick,music.drives);
    roomWave=false;
    for(const b of shoal.bodies){
      if(!b.swim.active || !b.j.group.visible){b.j.hide();continue;}
      const {j,swim,phase}=b, main=j===selected;
      const ripple=Math.max(pulseAt(j.group.position.length()*.052),press?.item?.j===j?press.strength:0);
      // Keep the pilot readable. The incoming tide can reach it, but
      // it should not light itself a second time from its own outbound wave.
      const pressure=main ? Math.max(.62*bellBeat,voyage.pilot.contact,.35*voyage.pressureAt(j.group.position,true)) : voyage.pressureAt(j.group.position);
      j.animate(t+phase, dt, depth===1 ? swim : {...swim,amp:swim.amp*depth}, music, {
        pressure, ripple, carrying:pass?passing.light(j):0, illuminate:voyage.illuminate, incident:voyage.incident, reduced, main, soloOpening:j===lead?soloOpening:0,
        ready:j===juvenile && juvenileState==="ready"
      });
    }

    domeMat.uniforms.uTime.value = t;
    domeMat.uniforms.uTide.value.copy(voyage.tide);
    domeMat.uniforms.uTimbre.value.copy(voyage.timbre);
    domeMat.uniforms.uEnergy.value = Math.min(1,music.drives["dome.energy"].value+voyageGlow*voyage.audienceLight*.10);
    domeMat.uniforms.uRoomGlow.value = voyageGlow*voyage.audienceLight*.06;
    look.coast(stickId!==null||down.size>0,hand.active>0,reduced,viewDt);
    const st = domeMat.uniforms.uTint.value, blend = 1 - Math.exp(-dt * 1.45);
    st.x += (.76 + worldTint.r * .24 - st.x) * blend;
    st.y += (.76 + worldTint.g * .24 - st.y) * blend;
    st.z += (.76 + worldTint.b * .24 - st.z) * blend;

    const targetGroup=pass?.member.j.group || followed?.j.group || lead.group;
    const riding=!pass && !!followed?.body;
    const size=targetGroup.scale.x;
    voyage.pilot.center.copy(targetGroup.position);
    // Keep the guide legible through a foreground transit. Only the two
    // animals changing roles need their depth mode adjusted.
    if(lastTarget!==targetGroup){
      if(lastTarget && !voyage.mounts.some(m=>m.j.group===lastTarget))
        lastTarget.traverse(o=>{if(o.material)o.material.depthTest=true;});
      if(!riding)targetGroup.traverse(o=>{if(o.material)o.material.depthTest=false;});
    }
    lastTarget=targetGroup;
    const view={t,reduced,free:voyage.free,steering,turning,passing:pass,
      subject:pass?.member.id ?? followed?.id ?? followed?.slot?.incarnation ?? null,position:targetGroup.position,size,velocity:voyage.velocity,
      sight:voyage.encounter,turn:voyage.glide*.32,music,look};
    lastView={view,targetGroup,migration:intent?.migration,fill,dt:viewDt};
    const attention=chase.update({...view,dt:viewDt,first:!worldFrames});
    // A nearer bell can fill the whole screen when following a tiny swimmer.
    // Let it dissolve only as it crosses the line of sight.
    sightline.set(camera.position,targetGroup.position);
    for(const {j} of followables){
      if(!j.group.visible)continue;
      if(pass){j.fade(passing.opacity(j));continue;}
      const pos=j.group.position, radius=j.group.scale.x;
      sightline.closestPointToPoint(pos,true,nearest);
      const alpha=j.group===targetGroup ? 1 :
        THREE.MathUtils.smoothstep(nearest.distanceTo(pos)/radius,.8,1.85);
      // Reveal an approaching animal behind the lead without losing the guide.
      const reveal=!followed && j===lead && voyage.mounts.some(m=>(m.j.group.visible && m.j.group.position.distanceToSquared(voyage.encounter.point)<.01));
      j.fade((j.range??1)*(riding?alpha*.52:reveal?1-.66*attention:alpha));
    }

    const focus=pass?1:0;
    schoolFocus=reduced||!worldFrames?focus:schoolFocus+(focus-schoolFocus)*(-Math.expm1(-dt*5));
    voyage.compose(camera,targetGroup,intent?.migration,fill,schoolFocus);
    dome.position.copy(camera.position);
    crossing = reduced ? 1 : Math.min(1, crossing + dt/3.6);
    // A song's character settles in slowly and turns the water with it: calm
    // toward turquoise, driving toward violet. Each recording keeps a smaller
    // turn of its own. An arrangement that does not link the character leaves
    // the water as it was.
    const songDrive=music.drives["company.drive"], songTone=music.drives["company.tone"];
    // Behind the wave the water takes a new song's character quickly, and never in one frame.
    const settle=1-Math.exp(-dt/(crossing<1 ? .35 : 2.5));
    const wanted=[songDrive.source==null ? 0 : 1, songDrive.source==null ? 0 : 2*songDrive.value-1, songTone.source==null ? 0 : 2*songTone.value-1];
    for(let i=0;i<3;i++)temperIn[i]+=(wanted[i]-temperIn[i])*settle;
    const turned=(hue,temper)=>hue*(1-.62*temper[0])+1.5*temper[1];
    voyage.transition(targetGroup.position,crossing,turned(toHue,temperIn));
    weather.update({track,t,dt,playing,reduced,music,camera,scene,tier,time:scoreTime,
      sectionCues:(host.input?host.castScore:sectionScore)?.id===track?.id?(host.input?host.castScore:sectionScore):null,
      progress:track?.durationSec?scoreTime/track.durationSec:undefined});
    postMat.uniforms.uArc.value.set(arc?.build??0,arc?.after??0,(intent?.migration?.release??0)*.8,(arc?.harmonic??0)*.28);
    postMat.uniforms.uFill.value.set(fill+(1-fill)*schoolFocus*.49,bloom*(1-.77*schoolFocus));
    // The light the lead throws into the water: as much as the song fills the frame, and up to as much again on a kick.
    // It sits on the swimmer wherever the camera puts it, and a swimmer behind the camera lights nothing.
    const HALO=1, HALO_BEAT=2;
    camera.updateMatrixWorld();
    haloAt.copy(targetGroup.position).project(camera);
    postMat.uniforms.uHalo.value.set(.5+.5*haloAt.x,.5+.5*haloAt.y,haloAt.z<1 ? HALO*fill*(1+Math.min(1,HALO_BEAT*heartbeat)) : 0);
    postMat.uniforms.uWater.value.set(turned(fromHue,crossing<1?temperOut:temperIn),turned(toHue,temperIn),crossing);
    postMat.uniforms.uTemper.value.set(temperIn[1],temperIn[2],temperOut[1],temperOut[2]);
    postMat.uniforms.uSurface.value.set(voyage.depthAt(camera.position,t),t,reduced?0:1);
    postMat.uniforms.uLens.value = styleIdx;
    postMat.uniforms.uPrevious.value = previousStyle;
    postMat.uniforms.uFade.value = reduced ? 1 : THREE.MathUtils.smoothstep(now - switchedAt, 0, 300);
    if (intent) postMat.uniforms.uWxC.value.z += intent.light * .22;
  }
  function requestWorld() {
    if (!host.attach && !frameId && !lost && !document.hidden && !player.resting?.()) frameId = requestAnimationFrame(frame);
  }
  window.addEventListener("jam:world-wake", () => { clock.reset(); requestWorld(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; }
    clock.reset();
    if (!document.hidden) requestWorld();
  });
  canvas.addEventListener("webglcontextlost", () => {
    lost = true; cancelAnimationFrame(frameId); frameId = 0;
    host.tide?.loseWorld();
    voyage.dispose?.();
    useFlatWorld();
  }, { once: true });
  window.addEventListener("pagehide",e=>{if(!e.persisted)voyage.dispose?.();});
  sea.style.display = "none";
  // Slot labels are reused. Never expose the listener key to the lab.
  function subject(item){
    if(!item)return null;
    return item.slot ? item.label+"#"+item.slot.incarnation : item.body ? item.id : item.label;
  }
  const rig={renderer,scene,camera,frame,rt,followAudio,setStrokePatch,enableRelay,clearInput,
    // A pool can be visited on a quiet or unscored song. This only lights
    // the membrane. Neither physics nor input depends on the station clock.
    tidePulse(){
      if(motion.matches||audio.paused||!frameReadingOut||sounding!==currentTrack()?.id)return 0;
      const low=live?.reading(sounding,audio.currentTime,frameReadingOut)?.low;
      return low?.since>=0 ? Math.exp(-6*low.since) : 0;
    },
    relayReady:()=>!!passing&&worldFrames>0&&!lost&&!motion.matches&&canvas.isConnected&&!canvas.hidden,
    relayScore:()=>relaySource?.read()??null,
    relay:()=>passing&&relaySource.read()?.sheet.recording===passing.recording()?passing.visible():null,
    relayTimeMs:()=>passing?.time()??0,
    get time(){return worldTime;},
    subject:()=>subject(followed), targets:()=>[...followables,...voyage.mounts]
      .filter(m=>m.j.group.visible && (m.body || m.j.pickable))
      .map(m=>({id:subject(m),position:m.j.group.position.clone().project(camera).toArray()})) };
  host.attach?.(rig);
  requestWorld();
  window.__jam = {
    get tidepool() { return host.tide?.snapshot()??null; },
    get drawnFrames() { return worldFrames; },
    get dist() { return look.camDist; },
    get yaw() { return look.yaw; },
    get pitch() { return look.pitch; },
    get follow() { return followed?.label || null; },
    get pan() { return [look.panX, look.panY]; },
    get style() { return styleIdx; },
    get world() { return { region:orchard?"orchard":"sea", direction:directed, answering:shoal.bodies.filter(b=>b.swim.active && b.swim.glow>.1).length, beatCount:sampleMusic.observedBeatCount(), tick, dropped, velocity:voyage.velocity.toArray(), contact:voyage.pilot.contact, location:voyage.origin.toArray(), travel:voyage.distance, flight:voyage.hovering?"hover":voyage.free?"cruise":"guided", music:{...voyage.music}, archive: archivePool.filter(x => x.j.group.visible).length,
      stars: starCount, shelf: motePool.filter(x => x.j.group.visible).length,
      following: followed?.label, crossing, hue: toHue, juvenile: juvenileState, frames: worldFrames, reduced: motion.matches, tier }; },
  };
  return rig;
}
