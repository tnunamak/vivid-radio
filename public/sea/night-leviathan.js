// A mountain that is alive. Far off it is a dark ridge over violet dusk, with
// pines and a few lit windows along its back, so you take it for land. We travel
// to it along its flank — old whale skin, pleated throat, scars, stone growth,
// moss — until its eye fills the upper picture and holds us. Then, from behind
// and below, it lifts into a wide turn: two wing-fins spread the whole width,
// the dusk shining through them round their bones, its shade running over the
// land and the river. At rest it lies again as a ridge on the horizon.
import {BODY_VERT,BODY_FRAG,EYE_VERT,EYE_FRAG,FIN_VERT,FIN_FRAG,TREE_VERT,FERN_VERT,GREEN_FRAG,WINDOW_VERT,WINDOW_FRAG} from "./night-leviathan-skin.js"
export const about = {name:"leviathan", says:"the dark ridge over the dusk is alive: it opens an old kind eye, then spreads great veined wings and flies"}
const COUNT=40
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0))
const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,k)=>a+(b-a)*k
function grid(THREE,along,across){
 const p=new Float32Array((along+1)*(across+1)*3),ix=new Uint32Array(along*across*6);let k=0
 for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){p[k++]=i/along;p[k++]=j/across;p[k++]=0}
 k=0
 for(let i=0;i<along;i++)for(let j=0;j<across;j++){
   const a=i*(across+1)+j,b=a+across+1
   ix[k++]=a;ix[k++]=b;ix[k++]=a+1;ix[k++]=b;ix[k++]=b+1;ix[k++]=a+1
 }
 const g=new THREE.BufferGeometry()
 g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setIndex(new THREE.BufferAttribute(ix,1));return g
}
function instanced(THREE,base,count,random,place){
 const g=new THREE.InstancedBufferGeometry()
 g.setAttribute("position",base.getAttribute("position").clone())
 if(base.getAttribute("normal"))g.setAttribute("normal",base.getAttribute("normal").clone())
 if(base.index)g.setIndex(base.index.clone())
 base.dispose()
 const seeds=new Float32Array(count*4)
 for(let i=0;i<count;i++){const v=place(i);seeds.set(v,i*4)}
 g.setAttribute("aSeed",new THREE.InstancedBufferAttribute(seeds,4));g.instanceCount=count;return g
}
function fernGeometry(THREE){
 const pos=[]
 for(let b=0;b<6;b++){
   const ang=b/6*Math.PI*2,dx=Math.cos(ang),dz=Math.sin(ang),px=-dz,pz=dx
   const tip=[dx*.85,.62,dz*.85],mid=[dx*.45,.52,dz*.45]
   pos.push(-px*.07,0,-pz*.07, px*.07,0,pz*.07, mid[0]-px*.05,mid[1],mid[2]-pz*.05)
   pos.push(px*.07,0,pz*.07, mid[0]+px*.05,mid[1],mid[2]+pz*.05, mid[0]-px*.05,mid[1],mid[2]-pz*.05)
   pos.push(mid[0]-px*.05,mid[1],mid[2]-pz*.05, mid[0]+px*.05,mid[1],mid[2]+pz*.05, tip[0],tip[1],tip[2])
 }
 const g=new THREE.BufferGeometry()
 g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(pos),3));return g
}
export function create({THREE,quality,random,seed,width,height}){
 const scene=new THREE.Scene();scene.background=new THREE.Color(.012,.012,.030)
 const eye=new THREE.PerspectiveCamera(48,width/Math.max(1,height),.08,1600),subject=new THREE.Group();scene.add(subject)
 const detail=Math.min(1,Math.max(.35,quality?.detail??.7))
 const spine=Array.from({length:COUNT},()=>new THREE.Vector4())
 const uniforms={uSpine:{value:spine},uBreath:{value:0},uOpen:{value:0},uGather:{value:0},uT:{value:0},uApproach:{value:0},uGaze:{value:0},uBeat:{value:0},uKick:{value:0},uFlight:{value:0},uLid:{value:.1},uBody:{value:new THREE.Vector3()},uTurn:{value:0},uDawn:{value:0}}
 const owned=[]
 function mesh(geometry,vertexShader,fragmentShader,extra={}){
   const material=new THREE.ShaderMaterial({uniforms:{...uniforms,...extra},vertexShader,fragmentShader,side:THREE.DoubleSide,toneMapped:false})
   const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;subject.add(object);owned.push(object);return object
 }
 mesh(grid(THREE,Math.round(190*detail),Math.round(92*detail)),BODY_VERT,BODY_FRAG)
 for(const side of [-1,1])mesh(grid(THREE,36,72),EYE_VERT,EYE_FRAG,{uSide:{value:side}})
 for(let i=0;i<2;i++)for(const side of [-1,1])
   mesh(grid(THREE,Math.round(46*detail),Math.round(26*detail)),FIN_VERT,FIN_FRAG,{uSide:{value:side},uWhich:{value:i}})
 // Pines along the back, fern tufts in the moss, and a few lit windows in
 // three hamlets on the upper flank: the scale by which it reads as land.
 const trees=Math.max(36,Math.round(105*detail))
 mesh(instanced(THREE,new THREE.ConeGeometry(1,1,7,1),trees,random,()=>[random(),random(),random(),random()]),TREE_VERT,GREEN_FRAG)
 const ferns=Math.max(40,Math.round(130*detail))
 mesh(instanced(THREE,fernGeometry(THREE),ferns,random,()=>[random(),random(),random(),random()]),FERN_VERT,GREEN_FRAG)
 const hamlets=[.20,.48,.72]
 mesh(instanced(THREE,new THREE.PlaneGeometry(1,1),30,random,i=>{
   const c=hamlets[i%3];return [c+(random()-.5)*.075,random(),random(),random()]
 }),WINDOW_VERT,WINDOW_FRAG)
 // One low dusk: violet above, a burning rose belt where the ridge stands.
 const skyGeo=new THREE.SphereGeometry(900,48,24)
 const skyMat=new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,toneMapped:false,
   vertexShader:"varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
   fragmentShader:`varying vec3 v;uniform float uDawn,uFlight;void main(){
     vec3 q=normalize(v),D=normalize(vec3(-.96,.045,-.21));
     float facing=pow(max(0.,dot(q,D)),2.6);
     vec3 c=mix(vec3(.052,.040,.095),vec3(.010,.014,.038),smoothstep(-.02,.72,q.y));
     c+=vec3(.34,.115,.075)*exp(-abs(q.y-.015)*7.5)*(.35+.65*facing)*(.75+.45*uDawn);
     c+=vec3(.85,.30,.16)*exp(-pow(abs(q.y-.03)*13.,2.))*facing*(.20+.38*uDawn);
     c+=vec3(.16,.10,.16)*exp(-abs(q.y-.16)*6.)*.5;
     c=mix(c,vec3(.018,.020,.045),1.-smoothstep(-.45,-.03,q.y));
     gl_FragColor=vec4(c,1.);
   }`})
 const sky=new THREE.Mesh(skyGeo,skyMat);sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky)
 // Dark land far below, one winding river catching the dusk, and the great
 // shade that runs over both when it flies.
 const landGeo=new THREE.PlaneGeometry(2600,2600,1,1)
 const landMat=new THREE.ShaderMaterial({uniforms,toneMapped:false,
   vertexShader:"varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
   fragmentShader:`varying vec3 vP;uniform vec3 uBody;uniform float uTurn,uDawn,uOpen,uFlight;
     void main(){
       float dist=distance(cameraPosition,vP);vec2 p=vP.xz;
       float wave=.5+.5*sin(p.x*.026+p.y*.018+1.4*sin(p.y*.021));
       vec3 c=mix(vec3(.007,.010,.022),vec3(.017,.019,.036),wave*.55);
       float river=42.*sin(p.y*.0065)+18.*sin(p.y*.017+.8);
       float w=1.3+.7*sin(p.y*.012)*sin(p.y*.012),r=abs(p.x-river);
       float line=1.-smoothstep(w,w+max(.9,fwidth(r)),r);
       vec3 water=mix(vec3(.020,.028,.050),vec3(.30,.13,.075),.30+.45*uDawn);
       c=mix(c,water,line*.85);
       vec2 a=p-uBody.xz;float sn=sin(uTurn),cs=cos(uTurn);
       a=mat2(cs,-sn,sn,cs)*a;
       float height=max(1.,uBody.y+35.);
       float bodyShade=exp(-pow(abs(a.x)/(20.+height*.20),2.)-pow(abs(a.y+16.)/(52.+height*.24),2.));
       float wingShade=exp(-pow(abs(a.x)/(58.+height*.30),2.)-pow(abs(a.y+6.)/(17.+height*.10),2.));
       float shade=max(bodyShade,wingShade*uOpen);
       c*=1.-shade*(.22+.30*uFlight);
       float haze=1.-exp(-dist*.0024);
       c=mix(c,vec3(.038,.030,.055),haze*.85);
       gl_FragColor=vec4(c,1.);
     }`})
 const land=new THREE.Mesh(landGeo,landMat);land.rotation.x=-Math.PI/2;land.position.y=-35;scene.add(land)
 let wave=0,breath=0,open=0,gather=0,journey=0,oldKick=0,oldRelease=false,releaseAge=-1
 let lid=.1,beatPhase=0,kickSmooth=0,lowSmooth=0,rest=0,flightTurn=0
 const phase=(seed%997)*.027
 const camPos=new THREE.Vector3(348,10,-16),tgtPos=new THREE.Vector3(0,-34,-24)
 const wantCam=new THREE.Vector3(),wantTgt=new THREE.Vector3(),tmp=new THREE.Vector3()
 const pose=(x,y,z)=>new THREE.Vector3(x,y,z)
 const FAR=pose(348,10,-16),FAR_T=pose(0,-34,-24),APPR=pose(58,6,74),APPR_T=pose(0,0,10)
 const FLANK_A=pose(19,2.5,32),FLANK_A_T=pose(-2,0,6),FLANK_B=pose(15.5,-1.5,-20),FLANK_B_T=pose(-2,-1,-34)
 const FLY=pose(112,-40,-82),REST=pose(330,15,-36),REST_T=pose(0,-30,-24)
 for(let i=0;i<COUNT;i++){const s=i/(COUNT-1);spine[i].set(Math.sin(phase-s*5)*s*s*5,Math.sin(s*Math.PI)*2.2,26-96*s,0)}
 eye.position.copy(camPos);eye.lookAt(tgtPos);sky.position.copy(eye.position)
 return {scene,eye,
   step({dt,music}){
     dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0))
     const level=clamp(music?.level),kick=clamp(music?.hitKick),low=clamp(music?.low)
     const release=clamp(music?.release),inhale=clamp(music?.gather),after=clamp(music?.after)
     const build=clamp(music?.build),hush=clamp(music?.hush),again=release>.15
     if(again&&!oldRelease)releaseAge=0
     oldRelease=again
     if(releaseAge>=0)releaseAge+=dt
     gather+=(inhale-gather)*(1-Math.exp(-dt*2.6))
     breath+=(level-breath)*(1-Math.exp(-dt*1.5))
     lowSmooth+=(low-lowSmooth)*(1-Math.exp(-dt*2.2))
     kickSmooth=Math.max(kick,kickSmooth*Math.exp(-dt*3.2))
     const finWant=releaseAge<0?0:ease(4.,7.2,releaseAge)*(1-ease(11.5,15.5,releaseAge))
     open+=(finWant-open)*(1-Math.exp(-dt*.85))
     journey=Math.min(1,journey+dt*(.006+.030*level+.052*build+.050*gather))
     const restWant=releaseAge>11.5?clamp((hush-.32)*2.4)*(1-after):0
     rest+=(restWant-rest)*(1-Math.exp(-dt*.45))
     wave+=dt*(.20+.12*breath)
     beatPhase+=dt*(.55+.55*lowSmooth)*(0.35+0.65*open)
     // One slow blink as the breath is drawn in; open again at the release,
     // and a sleepy lid when it settles back into the ridge.
     const lidWant=releaseAge<0&&gather>.72?.88:rest*.4+.08
     lid+=(lidWant-lid)*(1-Math.exp(-dt*(lidWant>lid?.55:1.15)))
     const focusIn=ease(.48,.92,gather)
     const focus=releaseAge<0?focusIn:Math.max(focusIn,1)*(1-ease(4.,6.2,releaseAge))
     const flight=releaseAge<0?0:ease(4.2,10.,releaseAge)
     const wing=releaseAge<0?0:ease(4.,9.5,releaseAge)
     const away=releaseAge<0?0:Math.pow(ease(4.5,13.,releaseAge),1.4)
     flightTurn=flight*(1-rest)
     uniforms.uT.value=wave;uniforms.uBreath.value=breath;uniforms.uOpen.value=open
     uniforms.uGather.value=gather;uniforms.uGaze.value=focus;uniforms.uLid.value=lid
     uniforms.uBeat.value=beatPhase;uniforms.uKick.value=kickSmooth;uniforms.uFlight.value=flight*(1-rest)
     uniforms.uDawn.value=.25*breath+.75*Math.max(flight,after*.8)
     uniforms.uApproach.value=ease(.05,.6,journey)
     for(let i=COUNT-1;i>=0;i--){
       const p=spine[i],s=i/(COUNT-1)
       const desire=i===0?(kick>.16&&kick>oldKick+.025?kick:0):spine[i-1].w*.988
       p.w=Math.max(0,p.w+(desire-p.w)*(1-Math.exp(-dt*(i===0?18:11))))
       const bend=s*s*(4.6+3.4*open)
       const x=Math.sin(phase+wave-s*5.3)*bend+Math.sin(s*Math.PI)*flightTurn*6.-s*s*flightTurn*9.
       const y=Math.sin(s*Math.PI)*2.2+Math.sin(phase*.75+wave*.68-s*3.1)*s*1.7+open*s*Math.sin(s*4.)*1.6
       const k=1-Math.exp(-dt*(5.8-3.2*s));p.x+=(x-p.x)*k;p.y+=(y-p.y)*k
     }
     oldKick=kick
     subject.rotation.y=-.98*flightTurn
     subject.position.set(-46*away*(1-rest),26*flight*(1-rest),30*away*(1-rest))
     uniforms.uBody.value.copy(subject.position);uniforms.uTurn.value=subject.rotation.y
     // Camera: far ridge, glide in, travel the flank, hold the eye in the
     // upper picture until four seconds after the release, then fall behind
     // and below for the wide turn, and at last pull back to the ridge.
     wantCam.copy(FAR);wantTgt.copy(FAR_T)
     wantCam.lerp(APPR,ease(.08,.42,journey));wantTgt.lerp(APPR_T,ease(.08,.42,journey))
     wantCam.lerp(FLANK_A,ease(.38,.62,journey));wantTgt.lerp(FLANK_A_T,ease(.38,.62,journey))
     wantCam.lerp(FLANK_B,ease(.60,.94,journey));wantTgt.lerp(FLANK_B_T,ease(.60,.94,journey))
     const eyeX=spine[4].x+6.35,eyeY=spine[4].y+.55,eyeZ=16.1
     tmp.set(eyeX+4.7,eyeY+.25,eyeZ+1.3);wantCam.lerp(tmp,focus)
     tmp.set(eyeX,eyeY-.85,eyeZ);wantTgt.lerp(tmp,focus)
     wantCam.lerp(FLY,wing*(1-rest))
     tmp.copy(subject.position);tmp.y+=3;wantTgt.lerp(tmp,wing*(1-rest))
     wantCam.lerp(REST,rest);wantTgt.lerp(REST_T,rest)
     const rate=focus>.3?2.0:.55+.75*wing+.5*rest
     camPos.lerp(wantCam,1-Math.exp(-dt*rate))
     tgtPos.lerp(wantTgt,1-Math.exp(-dt*(focus>.3?2.2:.8+.6*wing)))
     eye.position.copy(camPos);eye.lookAt(tgtPos);sky.position.copy(eye.position)
     const fov=48+6*wing*(1-rest)
     if(Math.abs(eye.fov-fov)>.02){eye.fov+=(fov-eye.fov)*(1-Math.exp(-dt*1.2));eye.updateProjectionMatrix()}
   },
   resize(w,h){eye.aspect=Math.max(1,w)/Math.max(1,h);eye.updateProjectionMatrix()},
   dispose(){for(const o of owned){o.geometry.dispose();o.material.dispose();subject.remove(o)}scene.remove(subject);scene.remove(sky);scene.remove(land);skyGeo.dispose();skyMat.dispose();landGeo.dispose();landMat.dispose();owned.length=0}
 }
}
