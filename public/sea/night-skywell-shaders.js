// All the light of the well of coloured air. Five programs: the solid things (tower, room, shaft, floor, arch, person), the
// ovals of coloured air, the sky at the top of the shaft with its one slow cloud (the only place noise is called), the
// snow of light, and a plain
// glow in the arch. Output is premultiplied; additive light adds to the colour and not to the alpha. Every smooth gradient
// carries a dither of half a step, so the air does not band. Linear light: deep parts .002 to .03, lit surfaces .1 to .6,
// sources 1.5 to 6. Nothing here switches: the shaft, its sky and its snow are lit only as the ovals come apart, over
// seconds, so no picture jumps before the release or after it.
import {HER} from "./night-her.js"
const HEAD = /* glsl */`
uniform float uTime,uOpen,uOwn,uApart,uShaft,uGlowAmt,uSnowAmt,uRest; uniform vec3 uEye;
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 ramp(float t){ t=sat(t); vec3 a=vec3(.15,.06,.40),b=vec3(.34,.15,.66),c=vec3(.88,.32,.44),d=vec3(1.,.64,.38);
  return t<.38?mix(a,b,t/.38):t<.72?mix(b,c,(t-.38)/.34):mix(c,d,(t-.72)/.28); }
float dither(vec2 p){ return (fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5)*.004; }
` + HER
export const SOLID_VERT = HEAD + /* glsl */`
attribute vec4 aWhat; varying vec3 vP,vN; varying vec4 vWhat;
void main(){ vP=position; vN=normal; vWhat=aWhat;
  if(aWhat.x<.5) vP.y+=uRest*.24*floor((position.y+2.)/4.4); // on the way out the tower's rings stand a little apart
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`
export const SOLID_FRAG = HEAD + /* glsl */`
varying vec3 vP,vN; varying vec4 vWhat;
float arch(vec2 p){ return p.y<6.2?abs(p.x)-3.:length(vec2(p.x,p.y-6.2))-3.; }
void main(){
  float kind=vWhat.x; vec3 n=normalize(vN); vec3 toEye=normalize(uEye-vP); float dist=length(uEye-vP);
  vec3 key=normalize(vec3(-.45,.75,.55)); float lit=max(dot(n,key),0.), fres=pow(1.-abs(dot(n,toEye)),3.);
  vec3 col=vec3(0.); float alpha=1.;
  if(kind<.5){ // the tower: milky rings, deep violet below to peach above, a lit seam where one ring rests on the next
    float d=arch(vP.xy);
    if(d<0.&&vP.z>3.&&n.z>.2) discard; // the gate: a real opening, framed by the arch, with the room lit inside it
    float seam=exp(-pow(fract(vP.y/4.4+.096)-.5,2.)*90.), ring=.5+.5*sin(vP.y*1.428+.6);
    col=ramp(vP.y/44.)*(.035+.30*lit+.16*ring+.55*seam*(.4+.6*lit));
    col+=ramp(vP.y/44.+.15)*fres*.35; // the edge melts into the dark
    col+=vec3(1.,.66,.40)*seam*uRest*.9; // light between the rings once they stand apart
    col+=vec3(1.,.70,.42)*ss(39.5,42.,vP.y)*.8; // the oculus in the cap
    col+=her(vP,n)*vec3(.55,.48,.62);
  } else if(kind<1.5){ // the room: three tones. Deep dark in the dome, the ring's light on the upper wall falling off
    // downwards, and the curve of the wall read by how squarely it faces us: the sides go dark, the far wall is lit.
    float d=arch(vP.xy);
    if(d<0.&&vP.z>3.&&n.z<-.2) discard;
    float face=pow(abs(dot(n,toEye)),2.2), fall=exp(-max(14.6-vP.y,0.)/5.2);
    float rib=.92+.08*sin(atan(vP.x,vP.z)*36.); // fibres up the wall, so it is not plastic
    col=vec3(.010,.007,.026) // the deep dark above and below
      +vec3(.30,.17,.52)*fall*(.05+.95*face)*rib*(.75+.45*uGlowAmt) // the ring's violet light on the far wall only: the
      // sides fall dark, so the curve of the wall is read and it is never one even wall of colour
      +vec3(.55,.28,.62)*exp(-max(vP.y-1.2,0.)/2.6)*face*.10 // a low breath of it where the wall meets the floor's pool
      +vec3(1.,.62,.36)*exp(-abs(length(vP.xz)-7.5)*1.1)*ss(11.,14.6,vP.y)*.22; // warm where the dome meets the ring
    col+=her(vP,n)*vec3(.6,.52,.66);
  } else if(kind<2.5){ // the shaft is AIR, not black: between the rings lie veils of coloured light, deep violet near
    // us over rose to peach at the top, no black anywhere. Each veil is brightest just above its ring and melts upward
    // into the next; the far wall of the shaft carries it, the sides thin to almost nothing. It is not there at all
    // until the ovals come apart, and it is gone again on the way out.
    float h=vWhat.y, face=pow(abs(dot(n,toEye)),1.6);
    float band=fract(h*5.58+.08); // the rings' own spacing in log height: one veil between each pair
    float veil=.38+.62*exp(-band*2.6); // lit at the ring, melting up
    col=ramp(.06+h*.40)*(.10+.34*veil)*(.25+.75*face)*(.94+.06*sin(atan(vP.x,vP.z)*48.));
    col+=ramp(.35+h*.30)*exp(-band*7.)*.20*face; // the ring's light spilling into the air just above it
    col+=vec3(1.,.72,.48)*pow(ss(1.7,2.20,h),2.)*.16; // the sky's light spilling down the last of it
    col+=her(vP,n)*.2;
    alpha=uShaft*(.35+.65*face);
    if(alpha<=.001) discard;
  } else if(kind<3.5){ // the floor: a pool under the ring, the ring reflected in it, and the arch's light falling in
    float r=length(vP.xz), pool=exp(-r*r/46.);
    col=vec3(.05,.04,.10)*(.3+.7*pool)+ramp(.45)*pool*.16;
    col+=vec3(.62,.34,.62)*exp(-pow((r-6.7)/1.15,2.))*.30*(.7+.5*uGlowAmt); // the ring, reflected: wide and soft
    col+=vec3(1.,.64,.36)*exp(-pow(vP.x/2.2,2.))*ss(1.,8.,vP.z)*ss(10.6,7.,r)*.22; // light in through the arch
    col+=her(vP,n)*vec3(.6,.54,.68);
    alpha=1.-ss(.9,1.,vWhat.y);
    if(alpha<=0.) discard;
  } else if(kind<4.5){ // the person, from behind and mostly dark: the ring lights their head and shoulders from above
    vec3 cloth=vWhat.y<.5?vec3(.40,.28,.22):vWhat.y<1.5?vec3(.13,.16,.34):vWhat.y<2.5?vec3(.08,.10,.20):vec3(.04,.03,.05);
    col=cloth*(.06+.9*pow(max(n.y,0.),1.6))*(.7+.5*uGlowAmt)+her(vP,n)*.7;
    col+=ramp(.5)*pow(max(n.y,0.),2.)*.16; // violet on the top of the head and the shoulders
    col+=vec3(1.,.62,.36)*fres*.10; // a warm edge where they stand against the floor's pool
  } else if(kind<5.5){ // the arch, with thickness: the front milky like the tower, the inner face lit from the room,
    // brighter the deeper in it goes, so the light is seen to come from inside and not to be painted on the rim
    float inner=ss(.35,.75,abs(n.x))+ss(.35,.75,-n.y); inner=sat(inner);
    float deep=ss(11.9,8.7,vP.z); // 0 at the front face, 1 where it meets the room
    col=ramp(.04+vP.y/90.)*(.05+.34*lit+.18*fres);
    col=mix(col,vec3(1.,.60,.32)*(.10+.85*deep)*(.65+.5*uGlowAmt),inner);
    col+=vec3(1.,.66,.38)*ss(.75,.98,n.z)*exp(-abs(arch(vP.xy))*.55)*.16; // a thin warm line where the front turns in
    col+=her(vP,n)*vec3(.55,.48,.62);
  } else { // the ground round the tower, fading at its edge, growing round her as she comes
    float r=length(vP.xz), pool=exp(-pow(max(r-11.,0.)/5.,2.));
    col=vec3(.06,.05,.12)*pool+ramp(.2)*pool*.10;
    col+=vec3(1.,.64,.36)*exp(-pow(vP.x/2.6,2.))*ss(9.,13.,vP.z)*.20; // the lit path to the gate
    col+=her(vP,n)*vec3(.6,.54,.68);
    alpha=(1.-ss(.8,1.,vWhat.y))*uOpen;
    if(alpha<=0.) discard;
  }
  col*=1.-.3*ss(60.,190.,dist)*step(1.5,kind)*step(kind,2.5); // the far shaft softens, never greys
  gl_FragColor=vec4(col*alpha+dither(gl_FragCoord.xy)*alpha,alpha);
}`
export const OVAL_VERT = HEAD + /* glsl */`
attribute vec2 aUV; attribute vec4 aRing; varying vec2 vUV; varying vec3 vCol; varying float vRisen,vSeed,vWhich;
void main(){
  float i=aRing.x;
  float start=i<5.?i*.06:.30+(i-5.)*.075; // five first, then the rest, over the seconds apart takes
  float k=ss(start,start+.55,uApart); vRisen=k; vUV=aUV; vSeed=aRing.z; vWhich=i;
  // Heights spread by multiplication, radii shrinking: each oval smaller and further than the last, so depth is felt.
  float y=mix(13.9,16.*pow(115./16.,i/11.),k); // the ring hangs clear below the dome's edge, no two skins together
  float r=mix(7.5,7.4*pow(1.5/7.4,i/11.),k);
  vec3 p=position*vec3(r,1.,r);
  // Each a little aside of the last, and tilted its own way; the ring over the room lies level.
  float tx=mix(0.,.10*sin(i*2.4+uTime*.04),k), tz=mix(0.,.10*cos(i*1.9+uTime*.03),k);
  p=vec3(p.x,p.y*cos(tx)-p.z*sin(tx),p.y*sin(tx)+p.z*cos(tx));
  p=vec3(p.x*cos(tz)-p.y*sin(tz),p.x*sin(tz)+p.y*cos(tz),p.z);
  p+=vec3(mix(0.,sin(i*2.1)*(.35+i*.07),k),y,mix(0.,cos(i*1.7)*(.30+i*.06),k));
  vCol=ramp(mix(.42,aRing.y,k));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
export const OVAL_FRAG = HEAD + /* glsl */`
varying vec2 vUV; varying vec3 vCol; varying float vRisen,vSeed,vWhich;
void main(){
  float u=vUV.x;
  // Sharp on the inner side, melting on the outer. The one ring over the room is soft on both sides until it rises.
  float sharp=ss(0.,mix(.30,.045,vRisen),u); // the inner edge sharp, the outer side melting into the veil of air
  float a=sharp*(.62*pow(1.-u,mix(1.1,1.45,vRisen))+.38*exp(-u*2.6));
  a*=vWhich<.5?1.:ss(.04,.5,vRisen); // the rest are not there until they lift out of the ring
  a*=mix(.62,.58,vRisen)*(.85+.3*fract(vSeed*7.));
  vec3 col=vCol*(1.0+.85*exp(-u*5.)*vRisen+.7*exp(-pow((u-.3)/.3,2.))*(1.-vRisen))*(.8+.4*uGlowAmt);
  gl_FragColor=vec4(col*a+dither(gl_FragCoord.xy)*a,a);
}`
export const SKY_VERT = HEAD + /* glsl */`
varying vec2 vP;
void main(){ vP=position.xy/2.1; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const SKY_FRAG = HEAD + /* glsl */`
varying vec2 vP;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
void main(){ // another sky, small, far and bright, with ONE slow cloud in it: the only noise in the place
  vec2 drift=vec2(uTime*.006,uTime*.004);
  float w=0., amp=.6; vec2 p=vP*1.5+drift;
  for(int i=0;i<32;i++){ if(float(i)>2.5+uTime*1e-9) break; w+=amp*vn(p); p=p*2.13+vec2(4.7,2.9); amp*=.5; }
  float r=length(vP);
  float cloud=ss(.58,.92,w+.18*vn(vP*3.1-drift*1.7)); // one soft body of cloud, drifting, its edges melting
  vec3 col=mix(vec3(.34,.20,.58),vec3(1.,.62,.40),ss(-.7,.9,vP.y+.35*vP.x)); // deep violet to peach across it
  col=mix(col,vec3(1.10,.88,.68),cloud*.85); // the cloud lit from inside the sky
  col*=1.5+.9*cloud; col*=1.-.5*ss(.55,1.,r);
  float a=uShaft*(1.-ss(.9,1.,r));
  gl_FragColor=vec4(col*a+dither(gl_FragCoord.xy)*a,a);
}`
export const SNOW_VERT = HEAD + /* glsl */`
attribute vec4 aSeed; varying float vA;
void main(){
  float fall=fract(aSeed.z-uTime*.006*aSeed.w*(0.6+0.4*uGlowAmt));
  float y=mix(95.,.3,fall), shrink=mix(.30,1.,fall);
  float th=aSeed.x+uTime*.01*(aSeed.w-.5)+sin(uTime*.11+aSeed.z*40.)*.05;
  vec3 p=vec3(sin(th)*aSeed.y*shrink,y,cos(th)*aSeed.y*shrink);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_PointSize=clamp(150./max(1.,-mv.z),1.,6.)*(0.6+0.4*aSeed.w);
  vA=uSnowAmt*ss(0.,.08,fall)*(1.-ss(.94,1.,fall));
  gl_Position=projectionMatrix*mv;
}`
export const SNOW_FRAG = HEAD + /* glsl */`
varying float vA;
void main(){
  float d=length(gl_PointCoord-.5)*2., a=exp(-d*d*3.2)*vA*.55;
  gl_FragColor=vec4(vec3(1.,.78,.55)*a*1.6,0.); // additive: colour, not alpha
}`
export const GLOW_VERT = HEAD + /* glsl */`
attribute vec4 aAt; attribute vec3 aTint; varying vec2 vP; varying vec3 vTint;
void main(){
  vP=position.xy; vTint=aTint;
  vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  vec3 p=aAt.xyz+(right*position.x+up*position.y)*aAt.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const GLOW_FRAG = HEAD + /* glsl */`
varying vec2 vP; varying vec3 vTint;
void main(){
  float r=length(vP), a=(.34*exp(-r*r*3.)+.55*exp(-sqrt(r*r+.02)*2.6))*(.75+.4*uGlowAmt);
  gl_FragColor=vec4(vTint*a,0.);
}`
