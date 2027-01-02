// All the light of the well of coloured air. Five programs: the solid things (tower, room, shaft, floor, person), the ovals
// of coloured air, the sky at the top of the shaft (the only place noise is called), the snow of light, and plain glows.
// Output is premultiplied; additive light adds to the colour and not to the alpha. Every smooth gradient carries a dither of
// half a step, so the air does not band. Linear light: deep parts .002 to .03, lit surfaces .1 to .6, sources 1.5 to 6.
import {HER} from "./night-her.js"
const HEAD = /* glsl */`
uniform float uTime,uOpen,uOwn,uApart,uVeil,uGlowAmt,uSnowAmt; uniform vec3 uEye;
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 ramp(float t){ t=sat(t); vec3 a=vec3(.15,.06,.40),b=vec3(.34,.15,.66),c=vec3(.88,.32,.44),d=vec3(1.,.64,.38);
  return t<.38?mix(a,b,t/.38):t<.72?mix(b,c,(t-.38)/.34):mix(c,d,(t-.72)/.28); }
float dither(vec2 p){ return (fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5)*.004; }
` + HER
export const SOLID_VERT = HEAD + /* glsl */`
attribute vec4 aWhat; varying vec3 vP,vN; varying vec4 vWhat;
void main(){ vP=position; vN=normal; vWhat=aWhat; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const SOLID_FRAG = HEAD + /* glsl */`
varying vec3 vP,vN; varying vec4 vWhat;
float arch(vec2 p){ return p.y<6.2?abs(p.x)-3.:length(vec2(p.x,p.y-6.2))-3.; }
void main(){
  float kind=vWhat.x; vec3 n=normalize(vN); vec3 toEye=normalize(uEye-vP); float dist=length(uEye-vP);
  vec3 key=normalize(vec3(-.45,.75,.55)); float lit=max(dot(n,key),0.), fres=pow(1.-abs(dot(n,toEye)),3.);
  vec3 col=vec3(0.); float alpha=1.;
  if(kind<.5){ // the tower: milky rings, deep violet below to peach above, a lit seam where one ring rests on the next
    float d=arch(vP.xy);
    if(d<0.&&vP.z>3.&&n.z>.2) discard; // the gate: a real opening, with the room lit inside it
    float seam=exp(-pow(fract(vP.y/4.4+.096)-.5,2.)*90.), ring=.5+.5*sin(vP.y*1.428+.6);
    col=ramp(vP.y/44.)*(.035+.30*lit+.16*ring+.55*seam*(.4+.6*lit));
    col+=ramp(vP.y/44.+.15)*fres*.35; // the edge melts into the dark
    col+=vec3(1.,.62,.34)*exp(-abs(d)*1.9)*step(0.,vP.z)*ss(.1,.6,n.z)*(.55+.45*uGlowAmt); // the rim of the arch, sharp on this side
    col+=vec3(1.,.70,.42)*ss(39.5,42.,vP.y)*.8; // the oculus in the cap
    col+=her(vP,n)*vec3(.55,.48,.62);
  } else if(kind<1.5){ // the room wall: the inside of the lowest rings, lit from the ring of light overhead
    float d=arch(vP.xy);
    if(d<0.&&vP.z>3.&&n.z<-.2) discard;
    float seam=exp(-pow(fract(vP.y/4.4+.096)-.5,2.)*90.);
    col=ramp(.06+vP.y/60.)*(.05+.34*ss(0.,12.,vP.y)+.30*seam);
    col+=vec3(1.,.66,.40)*exp(-abs(d)*1.9)*step(0.,vP.z)*.35;
    col+=her(vP,n)*vec3(.6,.52,.66);
  } else if(kind<2.5){ // the shaft: rings of coloured air crowding with distance, brighter toward the sky at its top
    float h=vWhat.y, seam=exp(-pow(fract(h*3.4)-.5,2.)*70.);
    col=ramp(.18+h*.30)*(.10+.55*ss(0.,2.6,h)+.85*seam*ss(.1,1.4,h));
    col+=vec3(1.,.72,.48)*pow(ss(1.6,2.61,h),2.)*1.4;
    col+=her(vP,n)*.35;
    alpha=uVeil; // only while she is inside: from the sea it would stand through the tower
  } else if(kind<3.5){ // floor and ground: a pool of light under the ring, a lit path to the gate, fading at the edge
    float r=length(vP.xz), pool=exp(-r*r/38.);
    col=vec3(.10,.08,.16)*(.25+.75*pool)+ramp(.55)*pool*.30;
    col+=vec3(1.,.64,.36)*exp(-pow(vP.x,2.)/2.6)*ss(2.,9.,vP.z)*.30; // the path
    col+=her(vP,n)*vec3(.6,.54,.68);
    alpha=vWhat.y>.98?0.:1.-ss(.82,1.,vWhat.y);
    alpha*=mix(1.,uOpen,step(11.,r)); // the ground round the tower comes with her; the room floor is always there
    if(alpha<=0.) discard;
  } else { // the person, small and still, in the pool of light
    vec3 cloth=vWhat.y<.5?vec3(.42,.30,.24):vWhat.y<1.5?vec3(.16,.20,.38):vWhat.y<2.5?vec3(.10,.12,.24):vec3(.05,.04,.06);
    col=cloth*(.10+.85*max(n.y,0.))*(.55+.45*uGlowAmt)+her(vP,n)*.8;
    col+=ramp(.6)*max(n.y,0.)*.10;
  }
  col*=1.-.35*ss(60.,190.,dist)*step(1.5,kind)*step(kind,2.5); // the far shaft softens, never greys
  gl_FragColor=vec4(col*alpha+dither(gl_FragCoord.xy)*alpha,alpha);
}`
export const OVAL_VERT = HEAD + /* glsl */`
attribute vec2 aUV; attribute vec4 aRing; varying vec2 vUV; varying vec3 vCol; varying float vRisen,vSeed;
float shaftR(float y){ float v=sat(log(max(y,11.8)/11.8)/log(160./11.8)); return 9.7*pow(3.1/9.7,pow(v,.8)); }
void main(){
  float i=aRing.x, start=i<5.?i*.07:.35+(i-5.)*.085; // five first, then the rest
  float k=ss(start,start+.5,uApart); vRisen=k; vUV=aUV; vSeed=aRing.w;
  float y=mix(11.2+i*.07,13.+pow(i+1.,1.35)*.85,k); // the highest stays within the tower's height
  float r=mix(aRing.y,shaftR(y)*1.04,k);
  vec3 p=position*vec3(r,1.,r*mix(.86,1.,k));
  float tilt=mix(.03,.16,k)*sin(i*2.4+uTime*.05), cs=cos(tilt), sn=sin(tilt);
  p=vec3(p.x,p.y*cs-p.z*sn,p.y*sn+p.z*cs); p.y+=y;
  vCol=ramp(mix(.30,aRing.z,k));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
export const OVAL_FRAG = HEAD + /* glsl */`
varying vec2 vUV; varying vec3 vCol; varying float vRisen,vSeed;
void main(){
  float u=vUV.x;
  float a=ss(0.,.07,u)*pow(1.-u,1.5); // sharp on the inner side, melting on the outer
  a*=mix(1.,uVeil,vRisen)*(.42+.30*vRisen);
  vec3 col=vCol*(1.15+1.5*exp(-u*7.))*(.8+.35*uGlowAmt);
  gl_FragColor=vec4(col*a+dither(gl_FragCoord.xy)*a,a);
}`
export const SKY_VERT = HEAD + /* glsl */`
varying vec2 vP;
void main(){ vP=position.xy/3.4; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const SKY_FRAG = HEAD + /* glsl */`
varying vec2 vP;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
void main(){ // another sky, with slow weather in it: the only noise in the place, rounds the compiler cannot count
  vec2 p=vP*2.6+vec2(uTime*.008,uTime*.005); float w=0., amp=.55;
  for(int i=0;i<32;i++){ if(float(i)>3.5+uTime*1e-9) break; w+=amp*vn(p); p=p*2.13+vec2(4.7,2.9); amp*=.52; }
  float r=length(vP);
  vec3 col=mix(vec3(.30,.22,.52),vec3(1.,.62,.40),ss(.25,.85,w));
  col=mix(col,vec3(1.05,.86,.66),ss(.62,.95,w)*.7);
  col*=1.5+1.6*ss(.4,.9,w); col*=1.-.55*ss(.55,1.,r);
  float a=uVeil*(1.-ss(.92,1.,r));
  gl_FragColor=vec4(col*a+dither(gl_FragCoord.xy)*a,a);
}`
export const SNOW_VERT = HEAD + /* glsl */`
attribute vec4 aSeed; varying float vA;
void main(){
  float fall=fract(aSeed.z-uTime*.006*aSeed.w*(0.6+0.4*uGlowAmt));
  float y=mix(64.,.3,fall), shrink=mix(.34,1.,fall);
  float th=aSeed.x+uTime*.01*(aSeed.w-.5)+sin(uTime*.11+aSeed.z*40.)*.05;
  vec3 p=vec3(sin(th)*aSeed.y*shrink,y,cos(th)*aSeed.y*shrink);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_PointSize=clamp(150./max(1.,-mv.z),1.,6.)*(0.6+0.4*aSeed.w);
  vA=uSnowAmt*uVeil*ss(0.,.08,fall)*(1.-ss(.94,1.,fall));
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
