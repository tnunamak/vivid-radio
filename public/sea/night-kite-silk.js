// Silk and paper with a lamp behind: the body of the dragon, its ribbons, its face, and the clouds that it was.
import {NOISE} from "./night-kite-shaders.js"
import {FACE} from "./night-kite-head.js"
const AIR = `const vec3 DUSK=vec3(.050,.052,.105);`
export const BODY_V = n => `
uniform sampler2D uBody; uniform float uSway; varying float vAng,vLong,vLight,vShow,vHaze,vFace,vFin,vUp;
vec4 at(float i,float r){ return texture2D(uBody,vec2((clamp(i,0.,${n - 1}.)+.5)/${n}.,(r+.5)/2.)); }
void main(){
 float i=position.x, fin=position.z; vec4 c=at(i,0.), k=at(i,1.); vec3 T=at(i+1.,0.).xyz-at(i-1.,0.).xyz, V=normalize(cameraPosition-c.xyz); T=normalize(T+vec3(1e-5,0.,0.));
 vec3 B=normalize(cross(T,vec3(0.,1.,0.)+V*.55)), D=cross(B,T); float a=position.y*3.14159*(1.-fin);
 vec3 n=D*cos(a)+B*sin(a), w=c.xyz+n*c.w;
 if(fin>.5){ float h=position.y; w=c.xyz+D*c.w*(.93+.62*h)-T*c.w*h*h*.9+B*c.w*.10*h*sin(k.x*.9-uSway*3.); }
 vAng=a; vLong=k.x; vLight=k.y; vShow=k.z; vHaze=k.w; vFace=dot(n,normalize(cameraPosition-w)); vFin=fin; vUp=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const BODY_F = NOISE + AIR + `
varying float vAng,vLong,vLight,vShow,vHaze,vFace,vFin,vUp;
void main(){
 vec3 col; float alpha=vShow;
 if(vFin>.5){ // silk flames along the back
  float x=fract(vLong*1.15+vUp*.55), top=.30+.70*pow(max(1.-abs(x*2.-1.),0.),.8), e=fwidth(vUp)+.06; alpha*=(1.-smoothstep(top-e,top,vUp))*.92;
  col=mix(vec3(.62,.060,.020),vec3(1.25,.50,.12),vUp*.9+.1*x)*(.35+.65*vLight);
 } else {
  float face=max(vFace,0.), back=cos(vAng), e=fwidth(vFace)*1.2+.01; if(vFace<0.) discard; alpha*=smoothstep(0.,e+.05,face);
  // every scale a paper kite: a long diamond with its two sticks
  vec2 c=vec2(vLong*2.3,vAng*1.90986), d=vec2(c.x+c.y,c.x-c.y), f=fract(d); vec2 id=floor(d); float fine=1.-smoothstep(.18,.60,fwidth(d.x)+fwidth(d.y)*.5);
  float edge=min(min(f.x,1.-f.x),min(f.y,1.-f.y)), sticks=min(abs(f.x-f.y),abs(f.x+f.y-1.)), tip=(f.x+f.y)*.5, own=texture2D(uN,(id+.5)/128.).x;
  float belly=1.-smoothstep(-.62,-.38,back), plate=abs(fract(vLong*.9)-.5);
  vec3 dye=mix(vec3(1.25,.50,.13),vec3(.88,.125,.026),smoothstep(-.45,.35,back)); dye=mix(dye,vec3(.40,.026,.020),smoothstep(.35,.95,back));
  float ink=mix(1.-smoothstep(.02,.10,edge),0.,belly)*.62+(1.-smoothstep(.0,.05,sticks))*.20*(1.-belly); ink=mix(ink,.55*smoothstep(.40,.48,plate),belly);
  float lum=(.20+.95*face*face)*mix(1.,(.62+.55*own)*(1.18-.50*tip),fine*(1.-belly));
  float lamps=.5+.5*cos(vLong*1.35); lamps*=lamps*lamps*face*face; lum+=lamps*.55; dye=mix(dye,vec3(1.35,.62,.20),lamps*.6); col=dye*lum*vLight*(1.-ink*fine); col+=vec3(1.,.55,.18)*vLight*vLight*.22*face*face*face; col+=vec3(.030,.040,.085)*(1.-face)*max(back,0.);
 }
 col=mix(col,DUSK+col*.35,vHaze);
 gl_FragColor=vec4(col,alpha);
}`
// a ribbon: a (where it is sewn on, which way, how long) b (width, bend, its own time, colour)
export const SILK_V = `
attribute vec4 a,b; uniform vec3 uHeadAt,uHeadTurn,uTailAt,uTailTurn; uniform float uSway; varying vec2 vP; varying float vTone;
void main(){ float t=position.y, L=a.w, sway=sin(uSway*2.6-t*3.6+b.z)*.13*t+sin(uSway*1.3-t*2.+b.z*2.)*.10*t*t; vec2 d=vec2(cos(a.z),sin(a.z)), n=vec2(-d.y,d.x);
 float bend=b.y*t*t+sway, slope=2.*b.y*t+.10; vec2 side=normalize(n-d*slope); float w=b.x*(abs(b.w-2.)<.1?(1.-.75*t):sin(3.1416*pow(max(t*.94+.03,0.),.6))+.12*(1.-t));
 vec2 p=a.xy+d*L*(t-.25*b.y*b.y*t*t*t)+n*L*bend+side*w*position.x; vP=vec2(position.x,t); vTone=b.w; bool tail=b.w>2.5; vec3 at=tail?uTailAt:uHeadAt, turn=tail?uTailTurn:uHeadTurn;
 vec3 o=at+vec3(p.x*turn.x-p.y*turn.y,p.x*turn.y+p.y*turn.x,0.); gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }`
export const SILK_F = `
varying vec2 vP; varying float vTone; uniform float uShow,uBeat;
void main(){ float e=1.-abs(vP.x), t=vP.y; vec3 c=abs(vTone-2.)<.1?vec3(1.3,.72,.30):mix(vec3(.38,.026,.012),mix(vec3(.85,.14,.030),vec3(1.15,.44,.11),fract(vTone)),t*t*.9+.06)*(.40+.60*smoothstep(0.,.8,e+.3*vP.x)); if(vTone>2.9) c=mix(c*.5,vec3(.10,.06,.11),.35);
 gl_FragColor=vec4(c*(.62+.25*uBeat),uShow*smoothstep(0.,.35,e)*(1.-smoothstep(.90,1.,t))*.94); }`
export const FACE_V = `uniform vec3 uHeadAt,uHeadTurn; varying vec2 vP; void main(){ vec2 p=position.xy; vP=p; vec3 o=uHeadAt+vec3(p.x*uHeadTurn.x-p.y*uHeadTurn.y,p.x*uHeadTurn.y+p.y*uHeadTurn.x,0.); gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }`
export const FACE_F = NOISE + `
varying vec2 vP; uniform sampler2D uFace; uniform float uShow,uBlink,uBeat;
vec4 cut(vec2 p){ return (texture2D(uFace,(p-vec2(${FACE.x},${FACE.y}))/vec2(${FACE.w},${FACE.h}))-.5)*${(2 * FACE.reach).toFixed(3)}; }
void main(){
 vec2 p=vP; vec4 d=cut(p), s=cut(p+vec2(-.018,.030)); float px=length(fwidth(p))*.6;
 float skull=1.-smoothstep(-px,px,d.x), jaw=1.-smoothstep(-px,px,d.y), horn=1.-smoothstep(-px,px,d.z), brush=1.-smoothstep(-px,px+.006,d.w);
 float a=max(max(skull,jaw),horn); if(a<.01) discard;
 vec4 lean=clamp((s-d)*26.+.0,-1.,1.); // which way the paper bends
 float deep=smoothstep(0.,.15,-d.x), lamp=.36+.74*exp(-dot(p-vec2(.02,-.02),p-vec2(.02,-.02))*2.0);
 vec3 horns=mix(vec3(.50,.20,.060),vec3(1.25,.72,.30),smoothstep(.3,1.2,length(p)))*(.55+.35*lean.z);
 vec3 jaws=mix(vec3(.34,.030,.014),vec3(.98,.32,.075),smoothstep(0.,.09,-d.y))*(.62+.22*lean.y);
 vec3 dye=mix(vec3(1.15,.42,.10),vec3(.62,.060,.018),smoothstep(-.14,.34,p.y+.10*p.x));
 vec3 face=dye*(.22+.95*deep*lamp)*(1.+.5*lean.x);
 // scales on cheek and brow, where the head becomes the body
 vec2 c=vec2(p.x*5.5+p.y*2.,p.y*6.-p.x*1.), q=vec2(c.x+c.y,c.x-c.y), f=fract(q); float edge=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); face*=1.-.45*(1.-smoothstep(.02,.10,edge))*smoothstep(.02,.35,p.x);
 face*=1.-.80*brush;
 // the eye: large, dark and kind
 vec2 e=(p-vec2(-.275,.145))*mat2(.66,-.10,.10,.66); float lid=uBlink*.10, open=length(vec2(e.x,e.y*1.55+e.x*e.x*1.9))-.118, white=1.-smoothstep(-px,px,max(open,e.y-.048+.20*e.x+lid*1.6)); float r=length(e-vec2(-.016,-.010));
 vec3 eye=mix(mix(vec3(.55,.20,.05),vec3(1.9,.95,.28),1.-smoothstep(.050,.062,r)),vec3(.012,.005,.005),1.-smoothstep(.036,.046,r)); eye+=vec3(2.4,2.1,1.7)*(1.-smoothstep(.010,.018,length(e-vec2(-.034,.010))));
 face=mix(face,vec3(.045,.006,.006),1.-smoothstep(0.,.030,open)); face=mix(face,eye,white);
 vec3 col=horns; col=mix(col,jaws,jaw); col=mix(col,face,skull);
 gl_FragColor=vec4(col*(.88+.2*uBeat),a*uShow);
}`
// clouds: a (across, height, half width, half height) b (its own number, behind, light, side of the light)
export const PUFF_V = `attribute vec4 a,b; uniform vec3 uEye0; uniform float uSpread; varying vec2 vP; varying vec4 vB; void main(){ vP=position.xy; vB=b; float d=b.y>.5?950.:290.; vec2 q=vec2(a.x*.2405*uSpread,a.y)+position.xy*vec2(a.z*mix(1.,uSpread,.3),a.w); gl_Position=projectionMatrix*viewMatrix*vec4(uEye0+vec3(q*d,-d),1.); }`
export const PUFF_F = NOISE + AIR + `
varying vec2 vP; varying vec4 vB; uniform float uPuff,uDrift,uBeat;
void main(){ vec2 p=vP; float r=dot(p,p); if(r>1.) discard; float fall=(1.-r)*(1.-r);
 if(vB.y>.5){ float n=rough(p*vec2(2.6,2.2)+vB.x*9.+vec2(uDrift*.4,0.)); gl_FragColor=vec4(mix(vec3(.55,.115,.050),vec3(1.1,.42,.12),fall*n)*vB.z*(1.+.3*uBeat),fall*n*.55*uPuff); return; }
 vec2 g=mat2(.82,-.57,.57,.82)*(p*vec2(1.5,.95))+vB.x*7.+vec2(uDrift*.5,0.); g+=(N(g*.8).xy-.5)*.5; float n=rough(g), m=rough(g+vec2(-.12,.17)), dens=smoothstep(.24,.60,n*.62+fall*.50-.02)*smoothstep(0.,.45,fall);
 vec3 c=mix(vec3(.058,.044,.080),vec3(.36,.135,.105)*vB.z,clamp((n-m)*1.7+.42,0.,1.)); gl_FragColor=vec4(c,min(dens,.88)*uPuff); }`
