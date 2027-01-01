// Light for upside. The hall is a box 20 high and 28 wide. y = -10 is black lacquer; y = +10, where the chandeliers are fastened, is
// polished too. What a mirror shows is drawn again beyond it (uFlip), a little darker and shaken by the rings that run over it.
const HALL = `
#define SIDE 14.
#define DUSK vec3(.016,.036,.105)
vec3 dusk(vec2 a){ float r=length(a*vec2(1.,.82)); return DUSK*(.05+1.7*exp(-r*7.)+.62*exp(-r*2.6)); }
`
const ROOM = `
uniform float uTime,uSway,uFlip,uPx,uAlong; uniform vec2 uUp,uSwing; uniform vec4 uRings[8];
attribute vec2 aBase; attribute vec3 aHang;
vec3 inRoom(vec3 p,vec3 hang,vec2 up){
  float k=p.y/16.; k*=k; float w=(aBase.y+uAlong)*.055+uTime*.62;
  p.xz+=vec2(sin(w),.45*cos(w*.8+1.))*uSway*k;
  p+=vec3(hang.x*up.x-hang.y*up.y,hang.x*up.y+hang.y*up.x,hang.z);
  return p+vec3(aBase.x,10.,aBase.y+uAlong);
}
// A point as the mirror at height uFlip shows it. The ring that runs over the lacquer pushes the picture aside where it is just now.
vec3 mirrored(vec3 p){
  if(uFlip==0.) return p;
  p.y=2.*uFlip-p.y; float t=(uFlip-cameraPosition.y)/(p.y-cameraPosition.y); vec2 on=mix(cameraPosition.xz,p.xz,t); float push=0.;
  if(uFlip<0.) for(int i=0;i<8;i++){ float d=length(on-uRings[i].xy)-uRings[i].z; push+=uRings[i].w*exp(-d*d*.35)*d; }
  p.y+=push*.75; p.x+=sin(on.y*.7+uTime*.5)*.05+push*.25; return p;
}
`
export const FRAME_V = ROOM + `
attribute vec3 aCol; varying vec3 vCol,vN; varying float vD,vThin;
void main(){
  vec3 c=inRoom(position,aHang,uUp), n=normal; if(dot(aHang,aHang)>0.) n=vec3(n.x*uUp.x-n.y*uUp.y,n.x*uUp.y+n.y*uUp.x,n.z);
  // Far wires are drawn a pixel wide and dimmer, so they never crawl.
  float d=max(1.,-(viewMatrix*vec4(c,1.)).z), wide=.5*d/uPx; vThin=clamp(.045/(.045+wide*.55),0.,1.); c+=n*wide*.55;
  if(uFlip!=0.) n.y=-n.y; vec4 mv=viewMatrix*vec4(mirrored(c),1.); vD=-mv.z; vCol=aCol; vN=mat3(viewMatrix)*n; gl_Position=projectionMatrix*mv;
}`
export const FRAME_F = HALL + `
uniform float uGlow,uDim; varying vec3 vCol,vN; varying float vD,vThin;
void main(){
  vec3 n=normalize(vN); float face=abs(n.z), shine=pow(max(0.,1.-abs(n.x*.8+n.y*.25-.35)),14.);
  vec3 c=vCol*(.07+.30*face*face+1.05*shine)*(.25+.95*uGlow)*vThin;
  float f=exp(-max(0.,vD-26.)*.024); if(uDim<1.) gl_FragColor=vec4(c*f*uDim,1.); else gl_FragColor=vec4(mix(DUSK*.34,c,f),1.);
}`
export const SPARK_V = ROOM + `
uniform float uGlow,uDim,uChime; attribute vec3 aLook; varying vec3 vC; varying float vKind;
void main(){
  vKind=aLook.y; vec3 p=inRoom(position,aHang,vKind<.5?uSwing:uUp); vec4 mv=viewMatrix*vec4(mirrored(p),1.); float d=max(1.,-mv.z), real=aLook.x*uPx/d, small=vKind<.5?2.2:3.4, size=max(real,small);
  float keep=real/size; keep=vKind<.5?keep*keep:mix(keep*keep,keep,.35);
  if(vKind<.5){ float a=aLook.z*41.+cameraPosition.z*(.9+aLook.z)+p.x*1.3+uSwing.x*5.+uTime*.35, g=max(0.,sin(a)); g*=g; g*=g; g*=g;
    vec3 tint=aLook.z<.72?vec3(1.,.70,.34):(aLook.z<.93?vec3(1.,.90,.74):vec3(.50,.72,1.)); vC=tint*(.26+4.0*g*(1.+1.6*uChime)+.7*uChime)*(.35+.75*uGlow); }
  else vC=vec3(1.)*(.93+.07*sin(uTime*(2.+aLook.z*2.)+aLook.z*50.))*(.45+.62*uGlow);
  vC*=keep*exp(-max(0.,d-25.)*.0085)*uDim*smoothstep(2.,7.,d); gl_PointSize=min(size,90.); gl_Position=projectionMatrix*mv;
}`
export const SPARK_F = `
uniform float uLean; varying vec3 vC; varying float vKind;
void main(){
  vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; float e=1.-smoothstep(.75,1.,length(q)); vec3 c;
  if(vKind<.5) c=vec3(1.)*exp(-dot(q,q)*4.5);
  else { q.x+=uLean*(q.y+.5); float w=mix(.30,.055,clamp(q.y*.62+.42,0.,1.)), x=q.x/w, y=(q.y+.10)/.62, r=x*x*.8+y*y*1.1;
    c=vec3(3.6,2.25,.85)*exp(-r*1.6)+vec3(.95,.34,.06)*exp(-dot(q,q)*3.2)*.42; }
  gl_FragColor=vec4(c*vC*e,1.);
}`
export const LINE_V = ROOM + `varying float vA; void main(){ vec4 mv=viewMatrix*vec4(mirrored(inRoom(position,aHang,uSwing)),1.); vA=exp(-max(0.,-mv.z-14.)*.035); gl_Position=projectionMatrix*mv; }`
export const LINE_F = `uniform float uGlow,uDim; varying float vA; void main(){ gl_FragColor=vec4(vec3(.62,.40,.17)*vA*(.10+.26*uGlow)*uDim,1.); }`
// Warm air round a ring of candles.
export const HALO_V = `
uniform float uTime,uSway,uFlip,uAlong; attribute vec3 aAt,aMore; varying vec2 vQ; varying float vA;
void main(){
  vec3 p=aAt; p.z+=uAlong; float k=(10.-p.y)/16.; k*=k; float w=p.z*.055+uTime*.62; p.xz+=vec2(sin(w),.45*cos(w*.8+1.))*uSway*k; if(uFlip!=0.) p.y=2.*uFlip-p.y;
  vec4 mv=viewMatrix*vec4(p,1.); vQ=position.xy; vA=aMore.y*exp(-max(0.,-mv.z-25.)*.0095)*smoothstep(4.,16.,-mv.z); mv.xy+=position.xy*aMore.x; gl_Position=projectionMatrix*mv;
}`
export const HALO_F = `uniform float uGlow,uDim; varying vec2 vQ; varying float vA; void main(){ float r=dot(vQ,vQ), g=max(0.,1.-r); g=g*g*(.35+.65*g*g); gl_FragColor=vec4(vec3(.80,.40,.115)*g*vA*(.25+.9*uGlow)*uDim,1.); }`
// The air, the walls, both polished planes, and the blue arch at the end: one picture behind everything.
export const HALL_V = `varying vec3 vRay; void main(){ vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); vRay=v*mat3(viewMatrix); gl_Position=vec4(position.xy,1.,1.); }`
export const HALL_F = HALL + `
uniform float uGlow,uArch,uTurned,uTime; uniform vec4 uRings[8],uUnder[4]; varying vec3 vRay;
vec3 rings(vec2 p,vec4 r,float px){ float d=length(p-r.xy)-r.z, w=max(.20,px*1.1), back=exp(min(0.,d)*.55)*step(d,0.); return vec3(1.,.56,.18)*r.w*(exp(-d*d/(w*w))*min(1.,.28/w+.25)+back*.10); }
void main(){
  vec3 d=vRay, o=cameraPosition; vec2 a=d.xy/max(.2,-d.z); vec3 air=dusk(a);
  float ax=max(1e-4,abs(d.x)), ay=max(1e-4,abs(d.y)), tx=(SIDE-o.x*sign(d.x))/ax, ty=(10.-o.y*sign(d.y))/ay;
  // The wall, seen straight or in a mirror: the height is folded back into the room.
  float y=o.y+d.y*tx, z=o.z+d.z*tx, far=exp(-tx*.0125), cell=(fract((z+18.)/21.)-.5)*21., fold=abs(mod(y+10.,40.)-20.); fold=10.-fold; // -10 lacquer .. 10 ceiling
  float pz=fwidth(z)+1e-3, soft=clamp(1.6/pz,0.,1.), head=6.-max(0.,abs(cell)-.0)*abs(cell)*.42, in1=(1.-smoothstep(3.1,3.1+max(.12,pz),abs(cell)))*smoothstep(-8.6,-8.2,fold)*(1.-smoothstep(head-.2,head+.2,fold));
  vec3 wall=vec3(.006,.008,.020)+DUSK*in1*soft*(.05+.40*exp(-(fold+8.)*.16))*(1.-.6*cell*cell/10.);
  wall+=vec3(.42,.21,.065)*exp(-cell*cell*.045-(fold+3.)*(fold+3.)*.030)*.085*(.3+uGlow);
  float edge=exp(-pow(abs(abs(cell)-3.25)/max(.10,pz),2.))*smoothstep(-8.6,-8.,fold)*(1.-smoothstep(1.2,2.,fold)); wall+=vec3(.55,.30,.10)*edge*.09*min(1.,.10/max(.10,pz))*(.3+uGlow);
  float bounce=ty<tx?.50:1.; vec3 c=mix(air,wall*bounce,far);
  if(ty<tx){
    vec2 p=(o+d*ty).xz; float px=fwidth(length(p-o.xz)), clear=exp(-ty*.0105), row=abs(abs(p.x)-5.4), beat=.5+.5*cos((p.y+18.)*6.28318/21.);
    c=c*.9+vec3(.50,.25,.075)*exp(-row*row*.10)*(.25+.75*beat*beat)*.045*clear*(.3+uGlow);
    vec3 g=vec3(0.); if(d.y<0.) for(int i=0;i<8;i++) g+=rings(p,uRings[i],px); else for(int i=0;i<4;i++) g+=rings(p,uUnder[i],px); c+=g*1.0*exp(-ty*.0085);
  }
  // The end of the avenue.
  float te=(o.z+290.)/max(.05,-d.z); vec2 e=o.xy+d.xy*te; float seen=.30+.70*smoothstep(-9.,9.,e.y); if(e.y>10.) seen=.55*exp(-(e.y-10.)*.13); if(e.y>10.) e.y=20.-e.y; float r=max(length(vec2(e.x,max(0.,-e.y-1.)))-6.,e.y-10.); float arch=(1.-smoothstep(-.9,.9,r)); r=max(r,length(e)-16.)+max(0.,length(a)-.09)*300.;
  c+=vec3(.24,.44,.84)*(arch*seen*(1.-.35*e.x*e.x/36.)*(.22+1.25*uArch)+exp(-max(0.,r)*.10)*(.05+.22*uArch));
  gl_FragColor=vec4(c,1.);
}`
// Drops that hang in the air while the room goes round, each with the hall the wrong way up inside it.
export const DROP_V = `uniform float uTime,uDrops; attribute vec3 aAt,aMore; varying vec2 vQ; varying float vD; void main(){ vec3 p=aAt+vec3(sin(uTime*.4+aMore.y),cos(uTime*.33+aMore.y*2.),0.)*.22; vec4 mv=modelViewMatrix*vec4(p,1.); vD=-mv.z; vQ=position.xy; float s=clamp(uDrops*1.6-aMore.z*.6,0.,1.); mv.xy+=position.xy*aMore.x*s*s*(3.-2.*s)*smoothstep(3.,9.,vD); gl_Position=projectionMatrix*mv; }`
export const DROP_F = HALL + `uniform vec2 uUp; uniform float uGlow; varying vec2 vQ; varying float vD;
void main(){
  float r=length(vQ); if(r>=1.) discard; float w=fwidth(r)+1e-3, in1=1.-smoothstep(1.-1.6*w,1.,r), bend=1.+.9*r*r; vec2 q=-vQ*bend; q=vec2(q.x*uUp.x-q.y*uUp.y,q.x*uUp.y+q.y*uUp.x);
  float up=abs(q.y)+.02, lane=(abs(q.x)-up*.62)/(.05+.16*up), dots=.55+.45*cos(log(up)*9.); vec3 c=vec3(1.3,.72,.24)*exp(-lane*lane)*dots*smoothstep(.04,.35,up)*(q.y>0.?1.:.45)*(.4+.6*uGlow);
  c+=vec3(.16,.32,.70)*exp(-dot(q,q)*9.)*.9+DUSK*.5; float rim=r*r; rim*=rim; rim*=rim; c+=mix(vec3(.9,.5,.18),vec3(.35,.55,1.),.5+.5*vQ.y)*rim*.55;
  vec2 h=vQ-vec2(-.36,.42); c+=vec3(1.5,1.2,.8)*exp(-dot(h,h)*70.); float f=exp(-max(0.,vD-20.)*.012)*in1; gl_FragColor=vec4(c*f,.72*f);
}`
// The one in white. The dress swings a little behind the step; the head turns by itself.
export const WALKER_V = `
uniform float uTime,uStep,uWalk,uLook,uSpin; attribute vec3 aCol; varying vec3 vN; varying float vPart,vH,vFold,vD;
void main(){
  vec3 p=position,n=normal; vPart=aCol.r; vH=aCol.g; vFold=0.; float s=uStep*3.14159;
  if(vPart<.5){
    float low=1.-vH, a=atan(p.z,p.x), k=low*low, late=s-low*1.5; vFold=cos(a*9.+low*1.6+sin(a*2.)*1.1);
    float r=1.+.10*vFold*low+uSpin*.38*low; p.xz*=r; p.z-=k*(.16+.34*uWalk)*(.5-.5*sin(a))*1.; // the train lies behind
    p.x+=sin(late)*.13*k*uWalk+sin(uTime*.7-low*2.)*.035*k; p.z+=cos(late*2.)*.05*k*uWalk; p.z+=max(0.,sin(a))*k*.16*uWalk*max(0.,sin(late+p.x*6.)); p.y+=k*.05*(.5+.5*sin(a*2.+late*2.))*uWalk+uSpin*k*.20;
    float g=-sin(a*9.+low*1.6+sin(a*2.)*1.1)*.6*low; n=normalize(vec3(n.x+sin(a)*g,n.y,n.z-cos(a)*g));
  } else if(vPart>1.5){ float c=cos(uLook),q=sin(uLook); p.xz=vec2(p.x*c+p.z*q,-p.x*q+p.z*c); n.xz=vec2(n.x*c+n.z*q,-n.x*q+n.z*c); float t=abs(uLook)*.10; p.y+=p.z*t; }
  else if(vH<.95) { p.z+=sin(s)*sign(p.x)*.10*uWalk*(1.41-p.y); }
  p.x+=sin(s)*.018*uWalk*(p.y); vec4 w=modelMatrix*vec4(p,1.); vec4 mv=viewMatrix*w; vD=-mv.z; vN=mat3(viewMatrix)*mat3(modelMatrix)*n; gl_Position=projectionMatrix*mv;
}`
export const WALKER_F = HALL + `
uniform float uGlow,uDim,uShow; varying vec3 vN; varying float vPart,vH,vFold,vD;
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float warm=.5+.5*dot(n,normalize(vec3(-.55,-.35,.6))), cold=max(0.,dot(n,normalize(vec3(.7,.5,.15)))), rim=1.-clamp(abs(n.z),0.,1.);
  vec3 base=vPart<1.5?vec3(.92,.84,.74):(vPart<2.5?vec3(.80,.52,.36):vec3(.055,.030,.022));
  vec3 c=base*(vec3(.92,.66,.42)*warm*warm*(.50+.42*uGlow)+vec3(.10,.19,.42)*cold+vec3(.05,.06,.09)); if(vPart<.5) c*=.80+.22*vFold*(1.-vH); c+=vec3(.9,.55,.25)*rim*rim*rim*.22*(vPart>2.5?.3:1.);
  gl_FragColor=vec4(c*exp(-max(0.,vD-45.)*.006)*uDim,uShow);
}`
