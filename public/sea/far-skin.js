// How a far thing takes light. Two small programs: the dark body, and the one light behind it, which also clears the distance round it.
const PLACE = /* glsl */`// The lens sees 220 m. What lies further is drawn in toward the lens along its own line of sight: it covers the same dots, and nearer still hides further.
vec4 afar(vec3 p){ vec3 d=p-cameraPosition; float l=length(d),x=max(l-130.,0.); return projectionMatrix*viewMatrix*vec4(cameraPosition+d*((min(l,130.)+80.*x/(x+150.))/max(l,.01)),1.); }
`
export function farSkins({THREE, water}, bones) {
  const own = {uJoint: {value: Array.from({length: bones}, () => new THREE.Matrix4())}, uTurned: {value: 0}, uSeen: {value: 0}, uLamp: {value: new THREE.Vector4(0, 0, 0, 9)}, uWarm: {value: new THREE.Vector3(1, .8, .55)}, uCool: {value: new THREE.Vector3(.2, .3, .9)}, uNight: {value: new THREE.Vector3(.02, .02, .06)}, uBeat: {value: 0}, uDim: {value: 1}, uIris: {value: 0}, uWide: {value: 46}, uFace: {value: new THREE.Vector3(0, 0, 1)}}
  const uniforms = {...water.uniforms, ...own}
  const body = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: true, vertexShader: water.glsl + PLACE + /* glsl */`attribute vec3 go,bone; attribute vec4 tag; uniform mat4 uJoint[${bones}]; uniform mediump float uTurned; varying vec3 vP,vN; varying vec4 vT;
void main(){ vec3 q=position+go*uTurned; mat4 a=uJoint[int(bone.x+.5)],b=uJoint[int(bone.y+.5)]; vec4 p=modelMatrix*vec4(mix((a*vec4(q,1.)).xyz,(b*vec4(q,1.)).xyz,bone.z),1.);
  vN=mat3(modelMatrix)*mix(mat3(a)*normal,mat3(b)*normal,bone.z); vP=p.xyz; vT=tag; gl_Position=afar(vP); }`,
  fragmentShader: water.glsl + /* glsl */`uniform highp vec4 uLamp; uniform mediump vec3 uWarm,uCool,uNight; uniform mediump float uSeen,uBeat,uDim,uTurned; varying vec3 vP,vN; varying vec4 vT;
float bit(vec2 c){ vec3 q=fract(vec3(c.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
mediump float soft(vec2 x){ vec2 i=floor(x),f=x-i; f*=f*(3.-2.*f); return mix(mix(bit(i),bit(i+vec2(1.,0.)),f.x),mix(bit(i+vec2(0.,1.)),bit(i+1.),f.x),f.y); }
mediump float ring(vec2 d,float r,float w){ return smoothstep(w,0.,abs(length(d)-r)); }
void main(){
  vec3 to=vP-cameraPosition; float L=length(to); mediump vec3 V=to/-L,N=normalize(vN); mediump float face=dot(N,V); if(face<0.){N=-N;face=-face;}
  vec3 h=uLamp.xyz-vP; float far=length(h); mediump vec3 H=h/max(far,.01); mediump float kind=floor(vT.x),near=smoothstep(120.,45.,L);
  // The way from the eye past this point to the light: how close to its middle, in radii of the light
  float past=length(cross(to/L,uLamp.xyz-cameraPosition))/uLamp.w; mediump float halo=exp(-past*.62),edge=pow(max(1.-face,0.),3.),side=max(dot(N,H)+.25,0.)/1.25;
  mediump float grain=soft(vT.yz*vec2(1.7,.55)+.4*soft(vT.yz*2.3)),fine=soft(vT.yz*vec2(7.,1.6)),smooth_=step(.4,vT.x)*step(vT.x,.9); grain=mix(grain,.75+.25*grain,smooth_);
  mediump vec3 c=uNight*(.55+.45*grain)+uCool*(.030+.05*near)*max(N.y*.5+.5,0.)*(.5+.7*grain);      // what the open dark gives it
  c+=mix(uCool,vec3(.8,.9,1.),.5)*smooth_*.075*smoothstep(.1,.9,uTurned)*(.4+.6*max(N.y,0.)+.5*edge); c+=uWarm*(edge*(.30+2.1*halo)+side*side*halo*.45)*(.55+.45*grain)*(1.-.35*fine*near);                // the line of light round it
  if(kind>1.5&&fract(vT.x)>.8){ mediump float fire=smoothstep(1.,1.6,vT.z); c+=mix(uCool,uWarm,.55+.45*fire)*(.10+.65*halo+.40*fire)*(.35+.65*min(vT.z,1.))*smoothstep(.1,1.,uTurned)*(.7+.3*grain); } // a feather, a petal, a flame
  else if(kind>1.5){ vec2 w=vT.yz; float own=fract(vT.x); // a wing: veins that run to the hem, panes between them, and one great eye
    float fan=w.y*7.+1.6*sin(w.x*3.1+own*5.); mediump float vein=smoothstep(.10,.02,abs(fract(fan)-.5)*mix(.8,1.3,w.x)),cross_=smoothstep(.06,.0,abs(fract(w.x*9.+.35*sin(fan*3.1)+.5*floor(fan))-.5))*step(.3,w.x),hem=smoothstep(.80,.93,w.y+.12*smoothstep(.7,1.,w.x))+smoothstep(.93,.99,w.x);
    vec2 e=(w-vec2(.60,.46))*vec2(1.,.55)*(1.+own); mediump float eye=smoothstep(.115,.09,length(e)),iris=ring(e,.075,.022),band=smoothstep(.16,0.,abs(w.x-.30-.10*sin(w.y*5.)))*.7;
    mediump float through=(1.-.88*max(vein,cross_*.7))*(1.-.80*min(hem,1.))*(.45+.55*soft(w*vec2(9.,5.)+own*9.));
    mediump vec3 glass=mix(mix(uWarm,uCool*1.5,smoothstep(.15,.85,w.x+.25*sin(w.y*6.))),uWarm*vec3(1.1,.45,.5),band); glass=mix(glass,uCool*.25,eye); glass+=uWarm*iris*1.2;
    c+=glass*through*(.10+.95*halo)*smoothstep(.05,1.,uTurned)*1.2; c+=uWarm*vein*.10*uBeat*uTurned;
    c+=mix(uCool,vec3(.9),.6)*(1.-smoothstep(0.,.5,uTurned))*step(own,.3)*smoothstep(.42,.24,w.x+.16*soft(w*vec2(4.,19.)))*(.35+.65*smoothstep(.7,.1,w.y))*.42; } // and as long as it is a mountain there is snow on it
  else if(vT.x>.1&&vT.x<.3){ // bark that has become skin: its furrows stay, and the light behind it runs through its veins
    mediump float bend=soft(vT.yz*vec2(.5,.16)+3.),bark=1.-abs(2.*soft(vec2(vT.y*2.9+2.*bend,vT.z*.36))-1.),a=abs(fract(vT.y*.62+.9*bend)-.5),b=abs(fract(vT.y*.41-1.3*bend+.3)-.5),thin=.35+.65*soft(vT.yz*vec2(.6,.22)+11.);
    mediump float vein=smoothstep(.055*thin,0.,min(a,b*.8))*thin; c*=1.-.50*smoothstep(.62,.95,bark)*mix(1.,.62,uTurned); c+=uWarm*vein*(.04+.20*uTurned+.12*uBeat)*(.35+.65*halo); }
  else if(kind>.5) c*=.8+.25*sin(vT.z*1.3+.6*sin(vT.y*.7));                                            // folds of a lid, furrows of a hill
  mediump float jelly=dot(uHeroPos-vP,uHeroPos-vP); c+=uHeroGlow*max(dot(N,normalize(uHeroPos-vP))+.3,0.)*1.4/(1.+jelly*.03);
  c=mix(c,uNight*1.3+uCool*.05+uWarm*halo*.10,.45*smoothstep(30.,150.,L));                              // the air between
  // What melts away goes off into the distance too: the sea lays its mist by depth, and a clear foot that stayed near would stand in it with a hard edge below.
  float there=1.-(vT.w<1.003?vT.w:(vT.w-1.)*1.01*(1.-smoothstep(.1,.7,uTurned))); gl_FragDepth=1.-(1.-gl_FragCoord.z)*clamp(there,.02,1.);
  gl_FragColor=vec4(c*mix(.75,1.,uDim),uSeen*there); }`})
  const light = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: PLACE + /* glsl */`uniform vec4 uLamp; uniform float uWide; uniform vec3 uFace; varying vec2 v; void main(){ float R=uWide*3.; v=position.xy*R; vec3 x=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),y=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); gl_Position=afar(uLamp.xyz+x*v.x+y*v.y); }`,
    fragmentShader: /* glsl */`uniform mediump vec3 uWarm,uCool,uNight; uniform highp float uWide; uniform highp vec4 uLamp; uniform mediump float uSeen,uBeat,uDim,uIris; varying highp vec2 v;
float bit(vec2 c){ vec3 q=fract(vec3(c.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
mediump float soft(vec2 x){ vec2 i=floor(x),f=x-i; f*=f*(3.-2.*f); return mix(mix(bit(i),bit(i+vec2(1.,0.)),f.x),mix(bit(i+vec2(0.,1.)),bit(i+1.),f.x),f.y); }
void main(){ highp float l=length(v),r=l/uLamp.w; mediump float far=clamp(l/(uWide*3.),0.,1.),clear_=1.-far; clear_=clear_*clear_*(3.-2.*clear_);
  mediump float disc=smoothstep(1.02,.95,r),halo=exp(-r*.62); mediump vec3 moon=vec3(0.);
  if(r<1.03) moon=mix(uWarm,vec3(1.),.35)*(.82+.25*soft(v*.33)+.10*soft(v*1.1))*(1.-.28*r*r); // its face is worked out only where one sees it: the halo fills the picture
  if(uIris>0.&&r<1.03){ float a=atan(v.y,v.x),q=.5+.5*sin(a*2.); mediump float threads=.55+.6*soft(vec2(a*14.,r*2.6+2.))*mix(.7,1.2,soft(vec2(a*5.+9.,r*5.))),pupil=smoothstep(.34,.50,r),rim=smoothstep(1.,.78,r); mediump vec3 iris=mix(vec3(1.05,.74,.34),vec3(.10,.55,.52),smoothstep(.50,1.,r+.10*q))*threads*rim*1.15+uWarm*.5*exp(-(r-.44)*(r-.44)*144.); iris=mix(uNight*.5,iris,pupil); iris+=vec3(1.)*smoothstep(.13,.08,length(v/uLamp.w-vec2(-.27,.30)))*.9; moon=mix(moon,iris,uIris); }
  mediump vec3 air=uNight+uCool*.16*exp(-r*.20)+uWarm*halo*(.34+.05*uBeat); mediump float cover=.90*clear_;
  gl_FragColor=vec4(mix(air*cover,moon*1.45,disc)*mix(.55,1.,uDim),max(cover,disc))*uSeen; }`})
  return {own, body, light, dispose() { body.dispose(); light.dispose() }}
}
