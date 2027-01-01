// The city under the umbrellas: wet stone and lamp streaks near us, and
// farther out a plan nobody sees from the street — avenues and rings that
// make a great shining flower, or an eye, when the city sinks away below.
// Also ground shadows, rim drops, the rain itself, and the lamps.
export const GROUND_VERT = /* glsl */`
varying vec3 vWorld;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  vWorld=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`
export const GROUND_FRAG = /* glsl */`
uniform float uTime,uRainFall,uWarm,uFogDen,uGather,uReveal;
uniform vec3 uCamPos,uFogCol;
uniform vec3 uLamps[8];
varying vec3 vWorld;
float hash21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
             mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec2 p=vWorld.xz;
  // wet stone slabs, each its own tone, seams dark, sky held in the puddles
  vec2 cell=floor(p/3.4);
  float tone=hash21(cell);
  vec2 f=fract(p/3.4);
  float seam=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
  float seamM=smoothstep(0.,.05,seam);
  float puddle=smoothstep(.42,.72,vnoise(p*.05)*.65+vnoise(p*.15)*.35);
  vec3 col=mix(vec3(.016,.024,.042),vec3(.030,.042,.066),tone);
  col=mix(col,vec3(.045,.075,.115),puddle*.85);
  col*=.45+.55*seamM;
  col+=vec3(.05,.035,.012)*vnoise(p*.012)*uWarm;                           // broad lamp-lit districts
  // ---- the flower / eye street plan, centred north of us -------------------
  vec2 c=p-vec2(0.,-34.);
  float rad=length(c);
  float ang=atan(c.y,c.x);
  float city=1.-smoothstep(70.,118.,rad);
  // twelve avenues running out like petals' veins
  float sector=abs(fract(ang/6.28318*12.+.5)-.5)*6.28318/12.;
  float avenue=(1.-smoothstep(.02,.075,sector*max(rad,6.)/26.))
              *smoothstep(4.,14.,rad)*city;
  // ring streets, and one wavy petal ring joining the avenue ends
  float ringD=abs(fract(rad/15.+.5)-.5)*15.;
  float rings=(1.-smoothstep(.35,1.15,ringD))*smoothstep(9.,20.,rad)*city;
  float petalR=52.+15.*pow(abs(sin(ang*6.)),1.5);
  float petal=(1.-smoothstep(.6,2.2,abs(rad-petalR)))*city;
  float petal2R=30.+8.*pow(abs(sin(ang*6.+1.047)),1.5);
  float petal2=(1.-smoothstep(.5,1.8,abs(rad-petal2R)))*city;
  // the eye at the heart: a dark almond pupil inside a golden ring
  vec2 eyeP=c/vec2(13.,8.5);
  float eyeD=length(eyeP);
  float eyeRing=(1.-smoothstep(.06,.22,abs(eyeD-1.)))*city;
  float pupil=(1.-smoothstep(.55,.95,eyeD))*city;
  float streets=max(max(avenue,rings*.8),max(petal,petal2*.85));
  streets=max(streets,eyeRing);
  // streets shine gold on wet stone; faint from the street, plain from above
  float shine=.16+.84*uReveal;
  col+=vec3(.50,.30,.10)*streets*shine*(.45+.75*puddle)*uWarm;
  col+=vec3(.65,.42,.16)*eyeRing*shine*uWarm;
  col=mix(col,vec3(.008,.014,.028),pupil*.75);
  // city blocks between the streets: dark roofs, a few lit windows
  float block=city*(1.-streets)*smoothstep(16.,34.,rad);
  vec2 bc=floor(p/7.);
  float win=step(.93,hash21(bc+floor(p*1.7)))*block;
  col=mix(col,vec3(.020,.028,.046),block*.55);
  col+=vec3(.55,.34,.13)*win*(.25+.75*uReveal);
  // ---- near lamps: long golden streaks mirrored in the wet stone ----------
  for(int i=0;i<8;i++){
    vec2 lp=uLamps[i].xz;
    vec2 axis=uCamPos.xz-lp;
    float al=max(length(axis),.001); axis/=al;
    vec2 rel=p-lp;
    float along=dot(rel,axis);
    float side=dot(rel,vec2(-axis.y,axis.x));
    float wob=sin(along*2.4-uTime*1.6+float(i)*7.)*.06*(1.+.25*along*.1);
    float sq=(side+wob)/(.15+.028*max(along,0.));
    float streak=exp(-sq*sq)*exp(-max(along,0.)*.045)*step(0.,along);
    float pool=exp(-dot(rel,rel)*.075);
    col+=vec3(.58,.34,.11)*(streak*(.5+1.0*puddle)+pool*.8)*uWarm;
  }
  // rain rings on the puddles, only while the rain truly falls
  vec2 rc=floor(p*1.3);
  float rh=hash21(rc);
  vec2 rf=fract(p*1.3)-.5;
  float rr=fract(uTime*.55+rh*7.);
  float ringD2=abs(length(rf)-rr*.42);
  float rainRings=(1.-smoothstep(0.,.035,ringD2))*(1.-rr)*step(.55,rh);
  col+=vec3(.14,.19,.26)*rainRings*puddle*uRainFall;
  // calm and dark behind the companion, lower middle of the picture
  vec2 calm=(p-vec2(uCamPos.x,uCamPos.z+15.))/vec2(16.,20.);
  col*=mix(.32,1.,smoothstep(.35,1.05,length(calm)));
  float d=length(vWorld-uCamPos);
  float fog=1.-exp(-d*uFogDen*1.1);
  col=mix(col,uFogCol,clamp(fog,0.,.94));
  gl_FragColor=vec4(col,1.);
}
`
export const SHADOW_VERT = /* glsl */`
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  vec3 wn; vec3 wp=place(vec3(position.x,0.,position.z),vec3(0.,1.,0.),0.,wn);
  // flatten onto the stones; the shadow stays behind when its umbrella leaves
  wp=vec3(wp.x,0.03,wp.z);
  vWorld=wp; vNrm=vec3(0.,1.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const SHADOW_FRAG = /* glsl */`
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal; varying float vInv;
void main(){
  float r=length(vUv-.5)*2.;
  float a=(1.-smoothstep(.55,1.,r))*.40*(1.-vRise*.95);
  gl_FragColor=vec4(vec3(.002,.004,.010),a);
}
`
export const DROP_VERT = /* glsl */`
attribute float aRib;
uniform float uPx;
void main(){
  vUv=vec2(aRib/8.,1.); vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  float th=aRib*6.28318/8.;
  float inv=invertAmt();
  // drops ride the rim, and lift with the petal tips when it turns inside out
  vec3 rim=vec3(cos(th)*1.12,mix(-.10,.72,inv),sin(th)*1.12);
  vec3 wn; vec3 wp=place(rim,vec3(0.,1.,0.),0.,wn);
  vWorld=wp; vNrm=wn;
  vec4 mv=viewMatrix*vec4(wp,1.);
  gl_Position=projectionMatrix*mv;
  float dist=max(length(wp-uCamPos),.1);
  gl_PointSize=clamp(uPx*.05/dist,1.2,10.);
}
`
export const DROP_FRAG = /* glsl */`
uniform float uKick;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal; varying float vInv;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q)*2.;
  float body=1.-smoothstep(.55,1.,d);
  float spark=1.-smoothstep(0.,.45,length(q-vec2(-.16,-.18))*2.);
  vec3 col=vec3(.34,.45,.58)*body+vec3(1.6,1.3,.88)*spark*(.35+.65*uKick);
  gl_FragColor=vec4(col,body*.85);
}
`
export const RAIN_VERT = /* glsl */`
attribute vec4 aRain;   // x, y, z, hash
attribute float aEnd;
uniform float uTravel,uLen,uAlpha;
uniform vec3 uDir;
varying float vA;
void main(){
  float y=mod(aRain.y-uTravel,126.)-6.;
  vec3 wp=vec3(aRain.x,y,aRain.z)+uDir*(aEnd*uLen*(.6+.7*aRain.w));
  float fade=smoothstep(-6.,2.,y)*(1.-smoothstep(92.,118.,y));
  vA=uAlpha*fade*(.35+.65*aRain.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const RAIN_FRAG = /* glsl */`
varying float vA;
void main(){ gl_FragColor=vec4(vec3(.42,.52,.66),vA); }
`
export const LAMP_VERT = /* glsl */`
attribute vec3 aLamp;
attribute float aHash;
uniform float uPx,uWarm;
varying float vH;
void main(){
  vH=aHash;
  vec4 mv=viewMatrix*vec4(aLamp,1.);
  gl_Position=projectionMatrix*mv;
  float dist=max(length(aLamp-cameraPosition),.1);
  gl_PointSize=clamp(uPx*1.05/dist,1.6,44.);
}
`
export const LAMP_FRAG = /* glsl */`
uniform float uWarm;
varying float vH;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q)*2.;
  float core=exp(-d*d*22.);
  float halo=exp(-d*d*3.2);
  vec3 col=vec3(3.8,2.2,.78)*core+vec3(.9,.5,.17)*halo*.55;
  gl_FragColor=vec4(col*uWarm*(.8+.4*vH),clamp(core+halo*.7,0.,1.));
}
`
