// The square under the umbrellas: wet stones, lamp reflections, rain rings,
// ground shadows, rim drops, the rain itself, and the lamps.
export const GROUND_VERT = /* glsl */`
varying vec3 vWorld;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  vWorld=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`
export const GROUND_FRAG = /* glsl */`
uniform float uTime,uRainFall,uWarm,uFogDen,uGather;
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
  // wet stone slabs, each its own tone, seams dark
  vec2 cell=floor(p/3.);
  float tone=hash21(cell);
  vec2 f=fract(p/3.);
  float seam=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
  float seamM=smoothstep(0.,.045,seam);
  float puddle=smoothstep(.45,.75,vnoise(p*.055)*.65+vnoise(p*.16)*.35);
  vec3 col=mix(vec3(.010,.016,.030),vec3(.020,.030,.048),tone);
  col=mix(col,vec3(.030,.052,.085),puddle*.8);                              // sky held in the wet stone
  col*= .35+.65*seamM;
  // broad plaza rings around the middle, worn pale
  float rad=length(p-vec2(0.,-4.));
  float ring=1.-smoothstep(0.,.35,abs(fract(rad/9.+.5)-.5)*9.);
  col+=vec3(.012,.016,.022)*ring;
  // lamp reflections: long streaks on the stones toward the eye
  for(int i=0;i<8;i++){
    vec2 lp=uLamps[i].xz;
    vec2 axis=uCamPos.xz-lp;
    float al=max(length(axis),.001); axis/=al;
    vec2 rel=p-lp;
    float along=dot(rel,axis);
    float side=dot(rel,vec2(-axis.y,axis.x));
    float wob=sin(along*2.6-uTime*1.7+float(i)*7.)*.05*(1.+.3*along*.1);
    float sq=(side+wob)/(.16+.030*max(along,0.));
    float streak=exp(-sq*sq)
                *exp(-max(along,0.)*.055)*step(0.,along);
    float pool=exp(-dot(rel,rel)*.10);
    col+=vec3(.42,.24,.075)*(streak*(.35+.85*puddle)+pool*.55)*uWarm;
  }
  // rain rings on the puddles, only while the rain truly falls
  vec2 rc=floor(p*1.4);
  float rh=hash21(rc);
  vec2 rf=fract(p*1.4)-.5;
  float rr=fract(uTime*.55+rh*7.);
  float ringD=abs(length(rf)-rr*.42);
  float rings=(1.-smoothstep(0.,.035,ringD))*(1.-rr)*step(.55,rh);
  col+=vec3(.10,.14,.19)*rings*puddle*uRainFall;
  // calm and dark behind the companion, lower middle of the picture
  vec2 calm=(p-vec2(uCamPos.x,uCamPos.z+17.))/vec2(17.,21.);
  col*=mix(.30,1.,smoothstep(.35,1.05,length(calm)));
  float d=length(vWorld-uCamPos);
  float fog=1.-exp(-d*uFogDen*1.15);
  col=mix(col,uFogCol,clamp(fog,0.,.95));
  gl_FragColor=vec4(col,1.);
}
`
export const SHADOW_VERT = /* glsl */`
void main(){
  vUv=uv; vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  vec3 wn; vec3 wp=place(vec3(position.x,0.,position.z),vec3(0.,1.,0.),0.,wn);
  // flatten onto the stones; the shadow stays when its umbrella leaves
  wp=vec3(wp.x,0.03,wp.z);
  vWorld=wp; vNrm=vec3(0.,1.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const SHADOW_FRAG = /* glsl */`
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal;
void main(){
  float r=length(vUv-.5)*2.;
  float a=(1.-smoothstep(.55,1.,r))*.42*(1.-vRise*.95);
  gl_FragColor=vec4(vec3(.002,.004,.010),a);
}
`
export const DROP_VERT = /* glsl */`
attribute float aRib;
uniform float uPx;
void main(){
  vUv=vec2(aRib/8.,1.); vMisc=aMisc; vPhase=aPos.w; vLocal=position; vTop=vec3(0.);
  float th=aRib*6.28318/8.;
  vec3 rim=vec3(cos(th)*1.10,-.10,sin(th)*1.10);
  vec3 wn; vec3 wp=place(rim,vec3(0.,1.,0.),0.,wn);
  vWorld=wp; vNrm=wn;
  vec4 mv=viewMatrix*vec4(wp,1.);
  gl_Position=projectionMatrix*mv;
  float dist=max(length(wp-uCamPos),.1);
  gl_PointSize=clamp(uPx*.045/dist,1.2,9.);
}
`
export const DROP_FRAG = /* glsl */`
uniform float uKick;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vMisc; varying vec3 vTop;
varying float vRise; varying float vPhase; varying vec3 vLocal;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q)*2.;
  float body=1.-smoothstep(.55,1.,d);
  float spark=1.-smoothstep(0.,.45,length(q-vec2(-.16,-.18))*2.);
  vec3 col=vec3(.30,.40,.52)*body+vec3(1.5,1.25,.85)*spark*(.35+.65*uKick);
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
  float y=mod(aRain.y-uTravel,84.)-8.;
  vec3 wp=vec3(aRain.x,y,aRain.z)+uDir*(aEnd*uLen*(.6+.7*aRain.w));
  float fade=smoothstep(-8.,-1.,y)*(1.-smoothstep(58.,76.,y));
  vA=uAlpha*fade*(.35+.65*aRain.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const RAIN_FRAG = /* glsl */`
varying float vA;
void main(){ gl_FragColor=vec4(vec3(.34,.44,.58),vA); }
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
  gl_PointSize=clamp(uPx*1.1/dist,2.,48.);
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
  vec3 col=vec3(3.6,2.1,.75)*core+vec3(.85,.48,.16)*halo*.55;
  gl_FragColor=vec4(col*uWarm,clamp(core+halo*.7,0.,1.));
}
`
