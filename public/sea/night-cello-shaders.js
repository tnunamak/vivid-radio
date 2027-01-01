// Shaders for the cello interior: wood lit only through the two f-holes,
// blades of dusty daylight, and gold dust on the floor and in the air.
export const WOOD_VS = `
attribute vec3 aPanel;
uniform float uBreathe,uWave,uWavePhase,uRibOpen,uKind;
varying vec3 vPos;
varying vec3 vNorm;
varying vec2 vUv;
void main(){
  vec3 pos=position;
  vec3 nor=normal;
  float across=max(0.,1.-uv.x*uv.x);
  if(uKind<.5){ // back plate, the floor
    pos.y+=uBreathe*.4*across+sin(pos.z*.30-uWavePhase)*uWave*.22*across;
  }else if(uKind<1.5){ // front plate, the ceiling
    pos.y-=uBreathe*1.15*across;
    pos.y+=sin(pos.z*.26-uWavePhase)*uWave*.55*across;
  }else if(uKind<2.5&&abs(aPanel.x)>.5){ // rib panels, hinged at the floor
    float side=aPanel.x;
    float ang=uRibOpen*(.30+.15*sin(aPanel.y*.10+1.3))
      +sin(aPanel.y*.34-uWavePhase)*uWave*.045;
    float dx=pos.x-aPanel.z,dy=pos.y;
    float ca=cos(ang),sa=sin(ang);
    pos.x=aPanel.z+dx*ca+side*dy*sa;
    pos.y=-side*dx*sa+dy*ca;
    float nx=nor.x,ny=nor.y;
    nor.x=nx*ca+side*ny*sa;
    nor.y=-side*nx*sa+ny*ca;
    pos.x+=side*uBreathe*.5*uv.y;
    pos.x+=side*sin(pos.z*.34-uWavePhase)*uWave*.8*uv.y;
  }else if(uKind>3.5&&uKind<4.5){ // the larger bodies behind the ribs
    pos.x*=1.+.035*uRibOpen*sin(pos.z*.12-uWavePhase*.6);
    pos.y*=1.+.02*uRibOpen;
  }
  vec4 world=modelMatrix*vec4(pos,1.);
  vPos=world.xyz;
  vNorm=normalize(mat3(modelMatrix)*nor);
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
export const WOOD_FS = `
uniform float uTime,uLow,uOpen,uKind,uKick,uSeed,uBladeW;
uniform vec3 uCam,uLamp;
varying vec3 vPos;
varying vec3 vNorm;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vnoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fhole(vec2 p){
  // Distance to a curved f spine, minus its changing radius.
  float best=1e5;
  vec2 a=vec2(.0,3.1),b=vec2(-.85,.4),c=vec2(.55,-3.2);
  for(int i=0;i<14;i++){
    float t0=float(i)/14.,t1=float(i+1)/14.;
    vec2 p0=mix(mix(a,b,t0),mix(b,c,t0),t0);
    vec2 p1=mix(mix(a,b,t1),mix(b,c,t1),t1);
    vec2 pa=p-p0,ba=p1-p0;
    float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.);
    float rad=mix(.34,.20,t0)+.55*pow(abs(t0-.5)*2.,6.);
    best=min(best,length(pa-ba*h)-rad);
  }
  best=min(best,length(p-a)-.62);
  best=min(best,length(p-c)-.88);
  best=min(best,length(p-vec2(-.62,.1))-.30);
  return best;
}
void main(){
  vec3 vdir=normalize(uCam-vPos);
  vec3 n=normalize(vNorm);
  if(dot(n,vdir)<0.)n=-n;
  float z=vPos.z;
  // Wood: spruce lines run along the length, maple flame runs across it.
  float wob=vnoise(vec2(vPos.x*.16,z*.05))*2.4;
  float spruce=.5+.5*sin((vPos.x+wob)*7.5);
  spruce=pow(spruce,3.);
  float flame=.5+.5*sin(z*.85+vnoise(vec2(vPos.x*.3,z*.08))*5.+vPos.x*.12);
  flame=pow(flame,2.);
  float fine=vnoise(vec2(vPos.x*3.1+vPos.y*2.7,z*.55));
  float tool=.5+.5*sin(z*2.0+sin(vPos.x*1.6+vPos.y*1.3)*1.8);
  vec3 deep=vec3(.016,.007,.003);
  vec3 honey=vec3(.20,.085,.030);
  vec3 pale=vec3(.34,.20,.095);
  vec3 base;
  if(uKind<.5)base=mix(deep,honey,.25+.55*flame)*(.8+.35*fine);
  else if(uKind<1.5)base=mix(deep*1.4,pale,.18+.62*spruce)*(.85+.3*fine);
  else if(uKind<2.5)base=mix(deep,honey,.30+.5*flame)*(.8+.35*fine);
  else if(uKind<3.5)base=mix(deep,honey,.22+.5*spruce)*(.8+.35*fine);
  else if(uKind<4.5)base=mix(deep*.7,honey*.55,.3+.5*flame);
  else if(uKind<5.5)base=mix(honey,pale,.35+.45*spruce);
  else if(uKind<6.5)base=mix(deep,honey,.45+.3*flame);
  else base=vec3(.030,.035,.055)*(.8+.4*fine);
  base*= .92+.13*tool;
  // Linings: pale strips where ribs meet the plates.
  if(uKind>1.5&&uKind<2.5){
    float edge=min(vUv.y,1.-vUv.y);
    float lining=1.-smoothstep(.015,.055,edge);
    base=mix(base,pale*.8,lining*.75);
    float seam=smoothstep(.045,.06,edge)*(1.-smoothstep(.06,.085,edge));
    base*=1.-.55*seam;
  }
  // Light only from the two f-holes, far and high.
  vec3 light=vec3(0.);
  vec3 spec=vec3(0.);
  for(int i=0;i<2;i++){
    float sx=i==0?-7.5:7.5;
    vec3 lp=vec3(sx,20.,-86.);
    vec3 lv=lp-vPos;
    float dist=length(lv);
    vec3 l=lv/max(dist,.001);
    float att=1./(1.+dist*dist*.0011);
    float dif=max(dot(n,l),0.);
    light+=vec3(1.15,.82,.52)*dif*att*(2.6+1.5*uOpen+.7*uLow);
    vec3 hv=normalize(l+vdir);
    spec+=vec3(1.,.72,.42)*pow(max(dot(n,hv),0.),46.)*att*1.5;
  }
  // The lamp beside the sound post, a small warm pool.
  vec3 ll=uLamp-vPos;
  float ldist=length(ll);
  float latt=1./(1.+ldist*ldist*.16);
  light+=vec3(1.,.58,.24)*max(dot(n,ll/max(ldist,.001)),0.)*latt*(1.5+.5*uKick);
  spec+=vec3(1.,.6,.3)*pow(max(dot(n,normalize(ll/max(ldist,.001)+vdir)),0.),30.)*latt*.8;
  vec3 col=base*(vec3(.16,.11,.07)+light)+base*spec*2.2;
  // Blade pools on the floor, and the four string shadows trembling in them.
  if(uKind<.5){
    float pool=0.;
    for(int i=0;i<2;i++){
      float sx=i==0?-3.6:3.6;
      vec2 q=vec2((vPos.x-sx)/6.5,(z+46.)/30.);
      pool+=exp(-dot(q,q)*1.6);
    }
    pool=min(pool,1.15)*(.55+.45*uBladeW);
    float shade=0.;
    for(int i=0;i<4;i++){
      float lx=(float(i)-1.5)*4.6*(.62+.38*clamp((z+88.)/110.,0.,1.));
      lx+=sin(z*.75+uTime*6.5+float(i)*1.7)*.14*(uLow+.8*uKick);
      float d=abs(vPos.x-lx);
      shade=max(shade,exp(-d*d*2.6));
    }
    col+=vec3(.42,.27,.13)*pool*(1.-.62*shade*clamp(pool,0.,1.))
      *(.55+.5*uLow+.55*uOpen);
    col*=1.-.18*shade*clamp(pool,0.,1.);
  }
  // The f-holes themselves, cut in the far wall.
  if(uKind>2.5&&uKind<3.5){
    float d=min(fhole(vec2(vPos.x+7.5,vPos.y-20.)),
                fhole(vec2(-(vPos.x-7.5),vPos.y-20.)));
    float inside=1.-smoothstep(-.06,.06,d);
    float rim=exp(-abs(d-.22)*3.2);
    float halo=exp(-max(d,0.)*.42);
    col*=1.-.75*rim*(1.-inside);
    col+=vec3(.55,.34,.15)*halo*(.5+.45*uLow+.5*uOpen);
    vec3 daylight=vec3(3.4,2.35,1.30)*(.82+.30*vnoise(vPos.xy*.8));
    col=mix(col,daylight*(.85+.35*uLow+.30*uOpen),inside);
  }
  // Outer bodies: a faint warm rim where the opened ribs reveal them.
  if(uKind>3.5&&uKind<4.5){
    float fres=pow(1.-abs(dot(n,vdir)),2.5);
    col+=vec3(.30,.16,.06)*fres*uOpen;
    col+=vec3(.05,.028,.012)*uOpen*smoothstep(0.,30.,vPos.y);
  }
  // Distance haze inside the body, warm and dusty.
  float camd=length(uCam-vPos);
  float haze=1.-exp(-camd*.0065);
  col=mix(col,vec3(.045,.026,.013),haze*.55);
  gl_FragColor=vec4(col,1.);
}`
export const BLADE_VS = `
uniform float uBladeW,uTime,uLow;
varying vec2 vUv;
varying vec3 vPos;
void main(){
  vec3 pos=position;
  float along=uv.y;
  float width=mix(1.5,5.6,along)*uBladeW;
  pos.x+=uv.x*width;
  pos.x+=sin(along*3.14159+uTime*.11)*.35*uLow;
  vUv=uv;
  vec4 world=modelMatrix*vec4(pos,1.);
  vPos=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
export const BLADE_FS = `
uniform float uTime,uLow,uOpen,uSeed;
varying vec2 vUv;
varying vec3 vPos;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float vnoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  float edge=pow(max(0.,1.-vUv.x*vUv.x),1.6);
  float ends=smoothstep(0.,.14,vUv.y)*(1.-smoothstep(.82,1.,vUv.y)*.55);
  float streaks=.55+.65*vnoise(vec2(vUv.x*3.5,vUv.y*7.-uTime*.05));
  float motes=pow(vnoise(vec2(vPos.x*2.6,vPos.y*2.6-uTime*.22)),7.)*2.4;
  float a=edge*ends*streaks*(.055+.05*uLow+.075*uOpen);
  vec3 col=vec3(1.25,.88,.52)*(a+motes*edge*ends*.05);
  gl_FragColor=vec4(col,a);
}`
export const FLOOR_DUST_VS = `
attribute vec4 aSeed;
uniform float uTime,uDustAmp,uModeMix,uOpen,uKick,uPixel;
varying float vA;
varying float vSeed;
float chladni(vec2 p,float m,float n){
  return cos(m*3.14159*p.x)*cos(n*3.14159*p.y)
       - cos(n*3.14159*p.x)*cos(m*3.14159*p.y);
}
void main(){
  vec3 pos=position;
  pos.x+=sin(uTime*.7+aSeed.x*39.)*.03;
  vec2 p=vec2(clamp(pos.x/26.+.5,0.,1.),clamp((pos.z+74.)/80.,0.,1.));
  float f=mix(chladni(p,2.,3.),chladni(p,3.,5.),uModeMix);
  f=mix(f,chladni(p,4.,6.),uOpen*.85);
  float nodal=exp(-f*f*16.);
  float region=(1.-smoothstep(10.,15.,abs(pos.x)))*(1.-smoothstep(-2.,8.,pos.z))
    *smoothstep(-80.,-68.,pos.z);
  vA=nodal*region*uDustAmp*(.45+.55*aSeed.y);
  vSeed=aSeed.z;
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  gl_PointSize=clamp(uPixel*(1.4+1.8*aSeed.w)*22./max(1.,-mv.z),1.,7.);
  gl_Position=projectionMatrix*mv;
}`
export const AIR_DUST_VS = `
attribute vec3 aTarget;
attribute vec4 aSeed;
uniform float uTime,uLift,uTurn,uKick,uPixel,uOpen;
varying float vA;
varying float vSeed;
void main(){
  float lift=smoothstep(aSeed.w*.45,.55+aSeed.w*.45,uLift);
  vec3 target=aTarget;
  float dir=aSeed.z<.5?-1.:1.;
  float ang=uTurn*dir*(.55+.45*aSeed.y);
  vec2 rel=target.xz-vec2(0.,-40.);
  float ca=cos(ang),sa=sin(ang);
  target.xz=vec2(0.,-40.)+vec2(rel.x*ca-rel.y*sa,rel.x*sa+rel.y*ca);
  target.y+=sin(uTime*.35+aSeed.x*43.)*.35*lift;
  vec3 pos=mix(position,target,lift);
  vA=lift*(.30+.70*aSeed.y)*(.8+.2*sin(uTime*.9+aSeed.x*61.))
    +.10*uKick*lift;
  vSeed=aSeed.x;
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  gl_PointSize=clamp(uPixel*(1.8+2.6*aSeed.w)*26./max(1.,-mv.z),1.,9.);
  gl_Position=projectionMatrix*mv;
}`
export const DUST_FS = `
uniform float uOpen;
varying float vA;
varying float vSeed;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q)*2.;
  float disc=exp(-d*d*3.2);
  vec3 col=mix(vec3(.85,.58,.26),vec3(1.35,.95,.52),vSeed);
  col*= .55+.75*uOpen;
  gl_FragColor=vec4(col*disc*vA,disc*vA);
}`
export const GLOW_VS = `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
export const GLOW_FS = `
uniform float uKick;
varying vec2 vUv;
void main(){
  vec2 q=vUv-.5;
  float d=length(q)*2.;
  float core=exp(-d*d*7.);
  float halo=exp(-d*d*2.2);
  vec3 col=vec3(1.5,.82,.34)*(core*1.6+halo*.35)*(1.+.35*uKick);
  gl_FragColor=vec4(col,core+halo*.4);
}`
