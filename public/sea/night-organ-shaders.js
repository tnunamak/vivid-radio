// The light of the organ: pewter that mirrors a cold sky and a golden breath, and arched mouths with an upper and a lower lip. What is air, ground or a person stands in night-organ-air.js.

import {HER} from "./night-her.js"
export const COMMON = HER + /* glsl */`
uniform vec3 uEye,uLampAt; uniform float uOwn,uBloom,uHaze,uTime,uLamp,uCool,uSeam; uniform vec2 uGate;
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
vec3 night(float y){return mix(mix(vec3(.034,.052,.092),vec3(.007,.011,.028),ss(0.,26.,y)),mix(vec3(.050,.046,.066),vec3(.012,.018,.050),ss(0.,34.,y)),uBloom);}
float haze(vec3 P){return 1.-exp(-length(P-uEye)*uHaze*(1.+2.5*exp(-max(P.y,0.)*.35)));}
vec3 veil(vec3 c,vec3 P){c=mix(c,night(P.y),haze(P));if(P.y<16.){float m=uBloom*.55*exp(-max(P.y,0.)/2.)*exp(-sq((P.z-2.)/16.))*(.35+.8*vn(P.xz*.22+vec2(uTime*.05,0.)));c=mix(c,vec3(.120,.072,.070),sat(m));}
  // seen from afar the street is full of golden air
  if(abs(P.x)>=3.6||P.z>=1.)return c; float s=uBloom*ss(20.,70.,length(uEye-P))*(1.-ss(2.6,3.6,abs(P.x)))*(1.-exp(min(P.z-1.,0.)*.045))*(1.-ss(-3.,1.,P.z))*(1.-ss(8.,15.,P.y)); return mix(c,vec3(1.,.58,.24)*1.5,.74*s); }
float calm(vec3 C){vec2 q=(C.xy/max(C.z,.001)-vec2(0.,-.24))/vec2(.56,.36);float r=dot(q,q);return 1.-.74*uBloom*uOwn*exp(-r*r);}
float p3(float x){x=max(x,0.);return x*x*x;} float p4(float x){x=max(x,0.);return sq(x*x);} float p5(float x){x=max(x,0.);return x*sq(x*x);}
vec3 metal(vec3 n,vec3 V){vec3 R=reflect(-V,n);
  vec3 c=vec3(.50,.66,1.)*uCool*(p3(dot(R,vec3(-.10,.20,-.975)))+.16*(.6+.4*R.y)+.20*p4(dot(R,vec3(-.55,.35,.758))));
  c+=uBloom*(vec3(.62,.70,.95)*.42*p5(dot(R,vec3(-.74,.15,.656)))+vec3(1.,.56,.30)*.24*p4(dot(R,vec3(.86,-.20,.469)))+vec3(.050,.058,.105));
  return c*vec3(.74,.78,.86);}
// what passes close to the eye on the way back comes out of the dark
float close1(vec3 P){return 1.-sat(uBloom*6.)*.94*(1.-ss(3.5,15.,length(P-uEye)));}
// The gate and the pipes beside it come into the picture from both sides at once, so they come out of the dark: uGate says at which distance the gate stands at the edges, and where all is in full light
float gate1(vec3 P){return 1.-sat(uBloom*6.)*.95*(1.-ss(uGate.x,uGate.y,length(P-uEye)));}
vec3 lantern(vec3 P,vec3 n){vec3 l=uLampAt-P;float d=dot(l,l)+.01;return vec3(1.,.56,.22)*uLamp*sat(dot(n,l/sqrt(d))*.75+.25)/(1.+1.3*d);}
`
// at: x, z, foot, top.  form: radius, where it faces, a number of its own, which one.  note: height of the mouth, when it sounds, how thin the foot is, row
export const HEAD = COMMON + /* glsl */`attribute vec4 at,form,note; uniform float uWave,uRun,uRunGlow,uNoteId[4],uNoteGlow[4];
float lit(){return ss(0.,.7,uWave-note.y);}
float hot(){float w=(note.y-uRun)/.24;float g=uRunGlow*exp(-w*w);for(int i=0;i<4;i++)g+=uNoteGlow[i]*(1.-step(.5,abs(form.w-uNoteId[i])));return g;}
`
// position.x: which ring of the turned profile (0 foot .. 6 inside of the top), .y: angle, 0 towards the street
export const PIPE_VERT = HEAD + /* glsl */`varying vec2 vA,vF,vM; varying vec3 vP,vC; varying vec4 vS; varying vec2 vCap; uniform float uOpen;
void main(){ float k=position.x,a=position.y,r=form.x,top=at.w,w=1.,y=top;
  if(k<.5){w=note.z;y=at.z-(at.z<.1?5.5*(1.-uOpen):0.);} /* seen from the sea what stands on the ground goes on down into the deep */else if(k<1.5){y=max(at.z+.05,note.x-.25*r);}else if(k<2.5){y=top-.34*r;}else if(k<3.5){w=1.07;y=top-.26*r;}else if(k<4.5){w=1.07;}else if(k<5.5){w=.80;y=top-.02*r;}else{w=0.;y=top-.25*r;}
  vP=vec3(at.x+sin(a+form.y)*r*w,y,at.y+cos(a+form.y)*r*w); vA=vec2(sin(a),cos(a)); vF=vec2(sin(form.y),cos(form.y)); vM=vec2(note.x,r); vS=vec4(lit(),hot(),form.z,top); vCap=vec2(step(4.5,k),note.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vC=gl_Position.xyw; }`
export const PIPE_FRAG = COMMON + /* glsl */`varying vec2 vA,vF,vM; varying vec3 vP,vC; varying vec4 vS; varying vec2 vCap; uniform float uOpen;
float arch(vec2 q){return max(length(vec2(q.x,max(q.y-1.05,0.)*.72))-.44,-q.y);}
void main(){ vec2 l=normalize(vA); float ang=atan(l.x,l.y),r=vM.y,on=vS.x,hit=vS.y,own=vS.z;
  vec3 N0=vec3(l.x*vF.y+l.y*vF.x,0.,l.y*vF.y-l.x*vF.x),T=vec3(N0.z,0.,-N0.x),M=vec3(vF.x,0.,vF.y),V=normalize(uEye-vP),Y=vec3(0.,1.,0.);
  vec2 q=vec2(ang,(vP.y-vM.x)/r);
#ifdef GREAT
  const bool great=true; q*=vec2(.75,.85); float d=arch(q); if(d<0.)discard; // the greatest pipe: the street lies in its mouth
#else
  const bool great=false; float d=arch(q); // no discard here, so what stands behind a pipe is never reckoned
#endif
  float e=clamp(fwidth(d),.004,.35),soft1=calm(vC);
  // the lips: a raised rim round the mouth, and over it the pipe is pressed flat in the form of a long leaf
  float leaf=(1.-ss(-.06,.05,abs(q.x)-.50*(1.-ss(1.0,3.6,q.y))))*step(0.,q.y)*(1.-ss(2.6,3.4,q.y)); vec3 n=N0; vec2 g=vec2(0.,-1.); float rim=0.;
  if(leaf>0.||d<max(.17,e)){ n=normalize(mix(N0,M,.70*leaf)+vec3(0.,-.10*leaf,0.)); if(q.y>=0.)g=normalize(vec2(q.x,max(q.y-1.05,0.)*.5)+vec2(1e-4,0.)); rim=ss(-.01,.02,d)*(1.-ss(.10,.17,d)); n=normalize(n+(T*g.x+Y*g.y)*mix(-1.,1.,ss(.02,.14,d))*rim*.9); }
  float gild=uBloom*leaf*ss(.02,.10,d);
  // the great show pipes are beaten in a net of diamonds, as the old masters did it
  float show=uBloom*ss(1.35,1.6,r)*ss(3.6,4.4,q.y)*(1.-ss(-1.25,-.95,(vP.y-vS.w)/r)); if(show>.001){ float m=ang*1.273,w=(vP.y-vM.x)/r*.46; vec2 z=vec2(m+w,m-w),f=fract(z)-.5; float fine=1.-ss(.25,.8,max(fwidth(z.x),fwidth(z.y)));
    vec2 s=clamp(f*7.,-1.,1.); n=normalize(n+(T*(s.x+s.y)+Y*(s.x-s.y))*.15*show*fine); gild=max(gild,show*fine*.6*(1.-ss(.02,.05,.5-max(abs(f.x),abs(f.y))))); }
  float brushed=.5,plain=ss(.15,.7,fwidth(ang)*11.); if(plain<1.)brushed=mix(vn(vec2(ang*11.+own*50.,vP.y*.30+own*9.))*.6+vn(vec2(ang*29.+own*80.,vP.y*.8))*.4,.5,plain);
  float crease=mix(.30,1.,ss(-.35,.60,l.y)),down=1.-.34*exp(-max(vP.y-vM.x+2.5*r,0.)*.9)*step(1.,vM.x);
  vec3 c=metal(n,V)*(.72+.56*brushed)*crease*down*mix(mix(1.,.42,ss(3.,24.,vP.y)),1.,uBloom)*(.86+.28*own);
  c=mix(c,(dot(c,vec3(.4))+.03)*vec3(1.9,1.02,.40),gild*.75); if(great)c+=vec3(1.,.56,.22)*.34*uBloom*leaf*ss(.02,.10,d)*(1.-ss(1.6,3.3,q.y));
  c+=(lantern(vP,n)+her(vP,n))*vec3(.62,.60,.62)*(.8+.4*brushed);
  // its own breath lights the pipe over the mouth; a loud note lights it far up
  float up=max(q.y-.7,0.),front=sat(l.y*.9+.1); c+=vec3(1.,.60,.26)*on*front*(mix(.24,.07,ss(1.2,1.7,r)*uBloom)*exp(-up/2.6)+hit*mix(.22,.55,uOpen)*exp(-up/6.5)); c+=vec3(1.,.60,.26)*on*rim*.30;
  if(great)c*=1.-.62*(1.-.9*gild)*uBloom*(1.-ss(1.5,7.,q.y)); // dark round the gate, so that the street stands bright in it
  float under=(vS.w-vP.y)/r; c+=vec3(1.,.62,.34)*on*.34*exp(-sq((under-.13)/.12))*(.35+.65*l.y); c*=1.-.45*exp(-sq((under-.40)/.10)); c+=vec3(1.,.55,.40)*uBloom*.16*exp(-max(under,0.)*1.1)*(.4+.6*abs(l.x));
  c=mix(c,vec3(.010,.012,.022)+vec3(1.,.56,.34)*.22*on,vCap.x);
  // the mouth is a real hollow: we look past the thickness of the metal at what lies behind
  float mouth=(1.-ss(-e,e,d))*step(0.,l.y)*(1.-vCap.x); if(mouth>0.){
  float deep=max(dot(V,N0),.22); vec2 b=q-clamp(vec2(dot(V,T),V.y)*.34/deep,vec2(-.55),vec2(.55)); float in1=arch(b),back=1.-ss(-e-.01,e+.01,in1);
  float seam=(exp(-max(b.y,0.)*13.)+.28*exp(-abs(in1)*26.))*(uSeam+2.2*hit),boards=.75+.25*ss(.0,.10,abs(fract(b.x*3.4+.5)-.5));
  vec3 door=(vec3(.012,.016,.030)+lantern(vP,N0)*vec3(.50,.34,.24))*boards+vec3(1.,.60,.24)*seam;
  vec3 breath=mix(vec3(1.,.70,.34),vec3(1.,.46,.16),sat(b.y/1.66))*(2.3-1.05*sat(b.y/1.5))*(1.+1.1*hit)*(.86+.14*sin(uTime*.9+own*40.));
  vec3 jamb=vec3(.018,.022,.036)+lantern(vP,-g.x*T+.4*N0)*.6+vec3(1.,.60,.26)*(.55*on+.16*seam); vec3 hole=mix(jamb,mix(door,breath,on),back);
  c=mix(c,hole,mouth); } // far rows stand in the air between them; over the tops of the row before hangs its breath; the wings sink into the night
  float row=vCap.y,feet=row>.5?exp(-max(vP.y-vM.x+1.2*r,0.)/(3.+1.5*row)):0.; c*=mix(1.,mix(1.15,.34,ss(5.,24.,abs(vP.x))),uBloom);
  c=mix(c,vec3(.075,.062,.135),uBloom*.17*row); c=mix(c,vec3(.25,.110,.135)*mix(1.,.35,ss(6.,25.,abs(vP.x))),uBloom*.42*feet*on);
  c=veil(c*soft1,vP)*close1(vP)*mix(1.,gate1(vP),step(.5,vF.y)); float there=1.;
  // and there it has dark edges, so that it stands clear before bright water too, and its feet are lost without a line
  if(uOpen<1.){ float out1=1.-uOpen; c*=1.-.62*out1*(1.-ss(.10,.62,dot(N0,V))); if(vP.y<1.){ there=ss(-5.3,-.2,vP.y+.4*sin(vP.x*1.7+2.*sin(vP.z*1.1+uTime*.2))*sat(.4-.4*vP.y)); c*=mix(.30,1.,ss(-2.6,.6,vP.y)); } }
  gl_FragColor=vec4(c,1.)*there; }`

// The moulding round the doors of the street, a rope of metal. position.x: way round the arch 0..1, .y: round the rope
export const LIP_VERT = HEAD + /* glsl */`varying vec3 vP,vN,vC; varying vec4 vS;
vec2 way(float p){p=fract(p);if(p<.1875)return vec2(-.5+p/.1875,-.02);if(p<.40625)return vec2(.5,-.02+1.07*(p-.1875)/.21875);if(p<.78125){float t=(p-.40625)/.375*3.14159265;return vec2(.5*cos(t),1.05+.694*sin(t));}return vec2(-.5,1.05-1.07*(p-.78125)/.21875);}
void main(){ float th=position.y,r=form.x,p=r>3.2&&position.x<.18?.1875:position.x; /* a gate has no sill: we go through it */ vec2 q=way(p),t=normalize(way(p+.006)-way(p-.006)+vec2(1e-5,0.)),g=vec2(t.y,-t.x); float fat=mix(.13,.075,ss(.16,.22,p)*(1.-ss(.97,1.,p))); q+=g*cos(th)*fat; if(r>3.2)q/=vec2(.75,.85); /* the gate is a little wider than the mouths of the others */
  float a=q.x+form.y; vec3 N=vec3(sin(a),0.,cos(a)),T=vec3(N.z,0.,-N.x); vP=vec3(at.x,note.x+q.y*r,at.y)+N*r*(1.01+sin(th)*fat); vN=normalize(N*sin(th)+(T*g.x+vec3(0.,1.,0.)*g.y)*cos(th)); vS=vec4(lit(),hot(),max(-cos(th),0.),step(3.2,r));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vC=gl_Position.xyw; }`
export const LIP_FRAG = COMMON + /* glsl */`varying vec3 vP,vN,vC; varying vec4 vS;
void main(){ vec3 n=normalize(vN),V=normalize(uEye-vP); vec3 c=metal(n,V)*1.25+lantern(vP,n)*.8+vec3(1.,.60,.26)*vS.z*(.85*vS.x+.20*uSeam+.7*vS.y); gl_FragColor=vec4(veil(c*calm(vC),vP)*close1(vP)*mix(1.,gate1(vP),vS.w),1.); }`
