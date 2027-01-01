import {HER} from "./night-her.js"
// How the night looks: the sky with its veiled moon and the mist, the bark, the clouds of blossom, the near flowers, the person with the lamp, and the petals on the wind.
export const BASE = /* glsl */`
#define sat(x) clamp(x,0.,1.)
#define MOON vec2(.60,.715)
uniform float uTime,uAspect,uFar,uMoon,uLamp,uFront,uSway,uBreath,uTall,uLit,uFog,uWave,uMoonSize; uniform vec3 uLampAt,uEye;
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float h1(vec2 p){p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
// the calm night itself at a place of the picture (0 to 1), without moon and veils: what is far away fades into it
vec3 night(vec2 s){ float y=s.y; vec3 c=mix(vec3(.0125,.020,.050),vec3(.0035,.0055,.020),ss(.35,1.,y)); c=mix(c,vec3(.0055,.0085,.025),1.-ss(.0,.42,y)); vec2 q=(s-MOON)*vec2(uAspect,1.); c+=vec3(.030,.040,.070)*exp(-dot(q,q)*13.)*(.5+uMoon); c+=vec3(.0125,.0175,.034)*uFar*exp(-pow(abs(y-.285)*7.5,2.)); return c; }
float fog(float far,float y){ return sat(1.-exp(-max(far-13.,0.)*uFog)*(1.-uFar*.96*(1.-ss(-80.,-2.,y)))); }
`
export const SKY_VERT = "varying vec2 s; void main(){ s=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const SKY_FRAG = BASE + /* glsl */`uniform float uOpen; varying vec2 s;
void main(){ vec3 c=night(s); vec2 q=(s-MOON)*vec2(uAspect,1.); float r=length(q)/uMoonSize,disc=1.-ss(.985,1.012,r);
 vec2 qq=q; q=mat2(.8,.6,-.6,.8)*q+.035*vec2(vn(q*21.),vn(q*21.+5.)); float sea=vn(q*16.+3.)*.5+vn(q*33.+9.)*.3+vn(q*70.)*.2; vec3 m=mix(vec3(.42,.50,.66),vec3(.80,.85,.92),ss(.25,.62,sea))*(1.-.18*r*r);
 vec2 w=vec2(s.x*uAspect*2.2-uTime*.010,s.y*9.+.6*vn(s*3.)); float veil=ss(.30,.85,vn(w)*.62+vn(w*2.3+uTime*.008)*.38);
 float thick=mix(.80,.30,uMoon); c=mix(c,m*mix(.34,.72,uMoon),disc*(1.-veil*thick*.85)); q=qq; c+=vec3(.060,.080,.135)*veil*exp(-dot(q,q)*9.)*(.5+.5*uMoon);
 // far hills in the mist, that say how large the tree is
 for(int i=0;i<3;i++){ float f=float(i),x=(s.x-.5)*uAspect*(2.6+f*1.1)+f*7.3,y=.335-.075*f+.060*(vn(vec2(x,f))-.5)+.016*vn(vec2(x*6.,f+4.))+.005*vn(vec2(x*23.,f)); float in1=1.-ss(-.002,.002,s.y-y); vec3 hill=mix(night(s)*1.25+vec3(.006,.010,.022),night(s)*(.80-.10*f),ss(-.110,.0,s.y-y)); c=mix(c,hill,in1*uFar*.55); }
 float mx=(s.x-.5)*uAspect; vec2 mq=vec2(mx*2.4-uTime*.018,s.y*8.); mq+=.7*vec2(vn(mq*1.3+4.),vn(mq*1.3+9.)); float mm=vn(mq)*.6+vn(mq*2.4+vec2(uTime*.03,0.))*.4,band=ss(.02,.12,s.y)*(1.-ss(.24,.40,s.y)); float mal=ss(.28,.80,mm+.22*(1.-ss(.10,.33,s.y)))*band*uFar*.82; c=mix(c,mix(vec3(.010,.015,.036),vec3(.042,.056,.100),ss(.06,.36,s.y)*(.45+.55*mm)),mal);
 gl_FragColor=vec4(c*uOpen,uOpen); }`

export const WOOD_VERT = BASE + /* glsl */`attribute vec4 how; varying vec3 p,n; varying vec4 w; varying vec2 s; varying float far;
void main(){ p=position; n=normal; w=how; vec4 v=viewMatrix*vec4(p*.3+vec3(0.,11.,0.),1.); far=-v.z/.3; gl_Position=projectionMatrix*v; s=gl_Position.xy/gl_Position.w*.5+.5; }`
export const WOOD_FRAG = HER + BASE + /* glsl */`uniform float uOwn; varying vec3 p,n; varying vec4 w; varying vec2 s; varying float far;
float bark(vec2 q){ float a=vn(q*vec2(2.1,.75)+vn(q*.9)*1.2),b=vn(q*vec2(6.,2.0)+7.); return 1.-abs(a*2.-1.)*.75-abs(b*2.-1.)*.35; }
void main(){ vec3 c0,N=normalize(n); float near1=1.-ss(20.,60.,far),h=.5; 
 if(near1>.01){ vec2 q=vec2(w.z*max(w.y,.3)*1.5,w.w*1.3); float e=.035; h=bark(q); float ha=bark(q+vec2(e,0.)),hb=bark(q+vec2(0.,e)); vec3 t=normalize(cross(N,vec3(.13,.21,.97))),b=cross(N,t); N=normalize(N-near1*.085*((ha-h)*normalize(vec3(N.y,-N.x,.2*N.x))+(hb-h)*vec3(.9,.1,.0))/e); }
 float big=(1.-near1)*bark(vec2(w.z*1.6,w.w*.055)); vec3 base=mix(vec3(.030,.030,.046),vec3(.105,.095,.115),ss(.1,.85,h)); base=mix(mix(vec3(.018,.018,.032),vec3(.085,.080,.110),ss(.15,.9,big)),base,near1); c0=vec3(.20,.30,.58)*pow(sat(1.-abs(N.z)),2.5)*sat(.25+dot(N,vec3(.75,.55,0.)))*uFar;
 vec3 L=uLampAt-p; float d2=dot(L,L); L/=max(sqrt(d2),.01); vec3 c=base*vec3(1.,.50,.17)*sat(dot(N,L)*.8+.2)*uLamp*6./(1.+d2*1.5);
 c+=base*vec3(.34,.48,.85)*(pow(sat(dot(N,vec3(.18,.82,-.54))),1.4)*1.5+.30*sat(.5+.5*N.y)+.10*sat(N.z))*mix(1.8,1.,uOwn);
 c+=base*her(p*.3+vec3(0.,11.,0.),N)*1.3; vec3 gp=p-vec3(-20.7,2.7,35.); c+=vec3(1.,.50,.18)*exp(-dot(gp,gp)/240.)*mix(.55,.16,uOwn)*sat(.30+.70*abs(N.z));
 c+=c0*(1.-near1)*.42; float done=ss(0.,1.,(uFront-w.x)/(5.+.10*w.x)); c+=base*vec3(.95,.24,.42)*done*uLit*(.35+.45*sat(-N.y)+.35*sat(N.z));
 c=mix(c,night(s)*1.02,fog(far,p.y)); gl_FragColor=vec4(c,1.); }`

// a place and size, b way out of its puff and how high in the cloud, c way along the wood, own number, phase of the cloud, 1 for the soft body of a puff
export const GRAIN_VERT = HER + BASE + /* glsl */`attribute vec4 a,b,c; uniform float uRing,uRingLight; varying vec2 v; varying vec4 col; varying vec2 kind;
void main(){ vec3 p=a.xyz; float k=ss(0.,1.,(uFront-c.x)/(5.+.10*c.x)),own=c.y; 
 p+=b.xyz*uBreath*(.5+.5*sin(c.z+uTime*.5))*.9; p.x+=uSway*(.45*sin(uTime*1.1+p.y*.06+c.z)+.18*sin(uTime*2.3+own*6.3)); p.y+=uSway*.22*sin(uTime*1.4+p.x*.08+own*2.);
 vec4 q=viewMatrix*vec4(p*.3+vec3(0.,11.,0.),1.); float far=max(-q.z/.3,.1),size=a.w*mix(.16,1.,k)*(1.+.10*uBreath*b.w),px=size*projectionMatrix[1][1]*.5*uTall/far; float keep=min(px/1.1,1.); size*=max(1.,1.1/max(px,.01));
 float t=own*40.; vec2 o=position.xy; o=mat2(cos(t),sin(t),-sin(t),cos(t))*o; o.y*=mix(1.,.62+.38*fract(own*17.),1.-c.w); q.xy+=o*size*.3; v=position.xy; kind=vec2(c.w,ss(5.,16.,px));
 float up=sat(.5+.5*dot(b.xyz,vec3(-.38,.80,.46))),l=sat(.62*up+.38*sat(.5+.55*b.w)+.16*(own-.5)); float ring=(c.x-uRing)/16.; l=sat(l+uRingLight*.30*exp(-ring*ring)); if(c.w>.5)l=.16+.22*sat(.5+.5*b.w);
 vec3 f=mix(vec3(.040,.006,.030),vec3(.30,.050,.125),ss(.08,.40,l)); f=mix(f,vec3(.74,.40,.50),ss(.34,.60,l)); f=mix(f,vec3(1.,.93,.93),ss(.52,.84,l));
 vec3 e=f*mix(.62,.80,uLit); float wave=(uFront-c.x)/(6.+.16*c.x); e*=1.+.35*uRingLight*exp(-ring*ring); e+=vec3(1.,.42,.12)*.9*ss(18.,75.,far)*exp(-pow(abs(wave-.75)*1.5,2.))*uWave*(.35+l);
 vec3 Lp=uLampAt-p; e+=f*vec3(1.,.55,.24)*uLamp*1.5/(1.+dot(Lp,Lp)*.05); e=mix(vec3(.075,.016,.034),e,k); e+=f*her(p*.3+vec3(0.,11.,0.),normalize(b.xyz+vec3(0.,.25,.35)))*(.35+.65*k);
 gl_Position=projectionMatrix*q; vec2 s=gl_Position.xy/gl_Position.w*.5+.5; e=mix(e,night(s),fog(far,p.y)); col=vec4(e,keep*mix(ss(0.,.3,k+.35*(1.-c.w)),k*.85,c.w)*ss(3.,9.,far)*mix(1.,ss(30.,70.,far),1.-ss(.02,.25,k))); }`
export const GRAIN_FRAG = BASE + /* glsl */`varying vec2 v; varying vec4 col; varying vec2 kind;
void main(){ float r=length(v),al; vec3 c=col.rgb; if(kind.x>.5)al=exp(-r*r*2.6)*(1.-ss(.7,1.,r)); else { float five=.74+.26*cos(atan(v.y,v.x+1e-4)*5.),R=mix(1.,five,kind.y); al=1.-ss(mix(.45,.90,kind.y),1.,r/R); c*=mix(vec3(1.),mix(vec3(.86,.40,.50),vec3(1.06),ss(.02,.55,r))*(.90+.10*cos(atan(v.y,v.x+1e-4)*5.)),kind.y); } al*=col.a; if(al<.004)discard; gl_FragColor=vec4(c*al,al); }`

// A flower of five petals and its golden threads, from the closed bud to wide open. position: side, along, which; petals 0 to 4, threads 10 and more, green husk never
export const FLOWER_VERT = BASE + /* glsl */`attribute vec4 a,b,c; uniform float uFirst; varying vec3 P,N; varying vec3 uvk; varying vec2 s; varying float far,own;
vec3 petal(float u,float v,float k,float i){ v=clamp(v,0.,1.03); float A=i*1.2566371,c1=1.05*(1.-.25*v*v); float an=A+u*c1+v*.55,r=.37*pow(max(sin(3.1416*(.06+.90*pow(max(v,0.),.80))),0.),.8)*(1.+.05*u); vec3 shut=vec3(sin(an)*r,v*1.02,cos(an)*r);
 float w=.60*pow(max(sin(3.1416*(.05+.80*pow(max(v,0.),.85))),0.),.75),R=.07+1.02*v-.13*ss(.75,1.,v)*exp(-u*u*9.),y=.10+.34*v*v-.16*v*v*v*v+.13*u*u*v+.03*sin(u*5.+i*2.)*v; vec3 o=vec3(sin(A),0.,cos(A))*R+vec3(cos(A),0.,-sin(A))*u*w; o.y=y+.02*i*(1.-v); 
 float kk=k*k*(3.-2.*k); vec3 m=mix(shut,o,kk); m.xz*=1.+.25*sin(3.1416*k)*v; return m; }
vec3 thread(float u,float v,float k,float i){ float A=i*2.39996,L=.34+.16*fract(i*.37),th=(.25+.55*fract(i*.61))*k; vec3 d=vec3(sin(A)*sin(th),cos(th),cos(A)*sin(th)); return vec3(0.,.08,0.)+d*L*v*(.3+.7*k)+vec3(cos(A),0.,-sin(A))*u*(v>.8?.030:.008); }
void main(){ own=c.y; float k=c.x<.01?uFirst:ss(0.,1.,(uFront-c.x)/(3.+.10*c.x)),i=position.z; float grow=c.x<.01?mix(1.,.84,uFirst):mix(.24,1.,ss(0.,.5,k)); vec3 o,m; 
 if(i<9.){ o=petal(position.x,position.y,k,i); vec3 x=petal(position.x+.06,position.y,k,i)-petal(position.x-.06,position.y,k,i),y=petal(position.x,position.y+.03,k,i)-petal(position.x,position.y-.03,k,i); m=cross(y,x); } else { o=thread(position.x,position.y,k,i); m=vec3(0.,1.,0.); }
 vec3 up=normalize(c.x<.01?mix(vec3(.04,1.,.12),vec3(.34,.62,.72),uFirst):b.xyz),t=normalize(cross(up,vec3(.31,.12,.94))),q=cross(up,t); float e=b.w; vec3 X=t*cos(e)+q*sin(e),Z=q*cos(e)-t*sin(e); mat3 M=mat3(X,up,Z); 
 P=a.xyz+M*o*a.w*grow; if(c.x<.01)P+=vec3(-.10,.20,.10)*ss(.2,1.,uFirst); P.x+=uSway*.04*sin(uTime*1.7+own*9.)*o.y; N=M*m; uvk=vec3(position.xy,i<9.?k:2.+k); vec4 V=viewMatrix*vec4(P*.3+vec3(0.,11.,0.),1.); far=-V.z/.3; gl_Position=projectionMatrix*V; s=gl_Position.xy/gl_Position.w*.5+.5; }`
export const FLOWER_FRAG = HER + BASE + /* glsl */`uniform float uSeam; varying vec3 P,N,uvk; varying vec2 s; varying float far,own;
void main(){ float u=uvk.x,v=uvk.y,k=uvk.z,husk=0.; vec3 L=uLampAt-P; float d2=dot(L,L); L/=max(sqrt(d2),.01); vec3 amber=vec3(1.,.66,.36)*uLamp*1.9/(1.+d2*1.3),c; 
 if(k>1.5){ c=mix(vec3(.55,.30,.16),vec3(1.,.66,.18),v)*(amber*.8+.35*uLit)*(v>.8?1.5:.7); }
 else { vec3 n=normalize(N+1e-5),e=normalize(uEye-P); if(dot(n,e)<0.)n=-n; float nl=dot(n,L),front=sat(nl*.75+.25),thru=sat(-nl*.6+.3); float vein=.95+.05*k*sin(u*26.+sin(v*9.)*1.2)*ss(.05,.5,v)*(1.-ss(.8,1.,v));
  vec3 tint=mix(vec3(.50,.05,.17),vec3(.90,.48,.60),ss(.0,.50,v)); tint=mix(tint,vec3(1.,.90,.91),ss(.25,.85,v)*(.35+.65*k)); tint=mix(tint,tint*mix(vec3(.72,.24,.44),vec3(.98,.72,.80),ss(.35,.95,v)),(1.-k)*.85)*vein;
  c=tint*amber*(front+thru*.75*vec3(1.,.62,.55)); c+=tint*vec3(.34,.46,.80)*(.05+.16*pow(sat(1.-abs(dot(n,e))),2.)+.10*sat(n.y)); c+=tint*(.10+.42*uLit)*k; c+=tint*her(P*.3+vec3(0.,11.,0.),n);
  float rim=ss(.80,1.,abs(u))*(1.-k); c+=vec3(1.,.48,.20)*rim*uSeam*(.25+.75*v)*.9; c*=mix(1.,(.45+.55*ss(.0,.45,v))*(1.-.38*ss(.45,.98,abs(u))),1.-k); husk=(1.-ss(-.012,.012,v-.34*(1.-pow(abs(u),1.5))-.05))*(1.-ss(.55,.95,k)); c=mix(c,vec3(.085,.040,.050)*(amber*front*1.3+vec3(.10,.13,.22)),husk); }
 c=mix(c,night(s),fog(far,P.y)); gl_FragColor=vec4(c,1.); }`

// The person: legs over the edge, a lamp held out to the bud. The seat is at 0,0
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; varying vec2 v; void main(){ v=position.xy*vec2(.80,.80)+vec2(-.06,.22); vec4 q=viewMatrix*vec4(uManAt*.3+vec3(0.,11.,0.),1.); q.xy+=v*.3; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = BASE + /* glsl */`uniform float uSwing,uLean; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ float e=max(fwidth(v.y),.0015)*1.1; vec2 p=v,t=p; t.x+=uLean*.16*sat(t.y)*sat(t.y+.3); float s1=.10*sin(uSwing),s2=.10*sin(uSwing+2.6);
 vec2 lamp=vec2(-.445,.315+.01*sin(uSwing*.5)); 
 vec2 k1=vec2(-.235,.055),k2=vec2(-.175,.035),f1=k1+vec2(-.02+s1*1.3,-.285),f2=k2+vec2(.0+s2*1.3,-.275);
 float legs=min(min(seg(p,vec2(.05,.07),k1,.100,.064),seg(p,k1,f1,.058,.040)),min(seg(p,vec2(.07,.05),k2,.100,.060),seg(p,k2,f2,.055,.040)));
 float boots=min(seg(p,f1,f1+vec2(-.065,-.025),.050,.036),seg(p,f2,f2+vec2(-.065,-.025),.048,.036));
 float coat=min(seg(t,vec2(.03,.07),vec2(.0,.44),.205,.125),seg(p,vec2(-.08,.06),vec2(.12,.03),.105,.105)); coat=min(coat,seg(t,vec2(.10,.44),vec2(.17,.20),.065,.055)); coat=min(coat,seg(t,vec2(.17,.20),vec2(.05,.08),.055,.05));
 float arm=min(seg(t,vec2(-.07,.43),vec2(-.20,.34),.065,.052),seg(t,vec2(-.20,.34),vec2(-.34,.43),.050,.038)),hand=length(t-vec2(-.365,.445))-.036;
 float head=length((t-vec2(-.035,.655))*vec2(1.,.95))-.125,hair=max(length(t-vec2(.005,.685))-.150,-(length((t-vec2(-.095,.625))*vec2(1.,.9))-.118)); hair=min(hair,length(t-vec2(.06,.835))-.060);
 float scarf=seg(t,vec2(-.09,.525),vec2(.07,.520),.050,.055); scarf=min(scarf,seg(t,vec2(.07,.51),vec2(.24+.02*sin(uTime*1.7),.40+.03*sin(uTime*2.1)),.040,.055));
 vec2 l=p-lamp; float box=max(abs(l.x)-.052,abs(l.y)-.070)-.012,cap=min(seg(l,vec2(-.05,.085),vec2(.05,.085),.014,.014),min(seg(l,vec2(-.045,-.085),vec2(.045,-.085),.013,.013),seg(l,vec2(0.,.09),vec2(.03,.13),.007,.007)));
 float d=min(min(min(legs,boots),min(coat,arm)),min(min(hand,head),min(hair,scarf))); d=min(d,min(box,cap)); float body=1.-ss(-e,e,d); 
 vec3 c=vec3(.30,.25,.30); float part=legs; c=mix(c,vec3(.16,.045,.060),1.-ss(-e,e,boots)); float q=1.-ss(-e,e,coat); c=mix(c,vec3(.070,.105,.260),q); part=mix(part,coat,q); 
 q=1.-ss(-e,e,head); c=mix(c,vec3(.80,.50,.38),q); part=mix(part,head,q); q=1.-ss(-e,e,hair); c=mix(c,vec3(.050,.030,.034),q); part=mix(part,hair,q); q=1.-ss(-e,e,scarf); c=mix(c,vec3(.62,.10,.17),q); part=mix(part,scarf,q);
 q=1.-ss(-e,e,arm); c=mix(c,vec3(.085,.125,.290),q); part=mix(part,arm,q); q=1.-ss(-e,e,hand); c=mix(c,vec3(.80,.50,.38),q); part=mix(part,hand,q);
 float eye1=length((t-vec2(-.105,.655))*vec2(1.3,1.))-.013; c=mix(c,vec3(.04,.02,.03),(1.-ss(-e,e,eye1))*(1.-ss(-e,e,head)));
 vec2 g=vec2(dFdx(part),dFdy(part))/max(e*.9,1e-4); float deep=sat(-part/.10); vec3 n=normalize(vec3(g*(1.-deep*.85),.35+deep)); vec3 L=normalize(vec3(lamp-p,.12)); float d2=dot(lamp-p,lamp-p);
 vec3 o=c*vec3(1.,.55,.22)*uLamp*(sat(dot(n,L)*.75+.25))*1.7/(1.+d2*6.)+c*vec3(.34,.46,.80)*(.16+.55*pow(sat(n.y*.8-n.z*.1+.2),2.));
 q=1.-ss(-e,e,box); o=mix(o,vec3(3.4,1.75,.62)*uLamp*(.55+.75*exp(-dot(l,l)*500.)),q); q=1.-ss(-e,e,cap); o=mix(o,vec3(.05,.03,.02),q); gl_FragColor=vec4(o*body,body); }`

export const HALO_VERT = /* glsl */`uniform vec3 uLampAt; uniform float uHalo; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uLampAt*.3+vec3(0.,11.,0.),1.); q.xy+=position.xy*uHalo*.3; q.z+=.3; gl_Position=projectionMatrix*q; }`
export const HALO_FRAG = BASE + /* glsl */`varying vec2 v; void main(){ float r=length(v),star=exp(-r*r*260.)*4.2+exp(-r*r*45.)*.62; gl_FragColor=vec4(vec3(1.,.52,.18)*uLamp*((exp(-r*r*16.)*.26+exp(-r*4.5)*.16)+star*uFar)*(1.-ss(.6,1.,r)),0.); }`

// Petals on the wind, in the picture itself: a which stream, place along it, off it, how near; b own numbers
export const PETAL_VERT = BASE + /* glsl */`attribute vec4 a,b; uniform float uFlow,uGust,uOpen; varying vec2 v; varying vec4 col; varying float blur;
float path(float X,float st){ float turn=.45*sin(uTime*.06); return (st<.5?-.03+.12*sin(X*2.5+3.5+turn):st<1.5?.09+.15*sin(X*2.5-.25-turn):.70+.13*sin(X*1.9+4.1+turn))+.030*sin(X*6.+st*5.+uTime*.35)+.012*sin(X*13.-uTime*.5+st); }
void main(){ float veil=step(a.w,-.5),near1=max(a.w,0.),st=a.x; // all of one stream fly at one speed, and only sway about their place in it: so it stays a stream. a.w -1: a breath of silk in it
 float x=fract(a.y+uFlow*(st<.5?1.:st<1.5?.80:1.2)+.014*sin(uTime*.45+b.y*40.)),X=mix(-1.35,1.35,x),y=path(X,st),slope=(path(X+.03,st)-path(X-.03,st))/.06; vec2 along=normalize(vec2(uAspect,slope));
 y+=a.z*(.018+.034*abs(sin(X*1.7+st+uTime*.1))+.085*near1)*(1.-.35*veil)+.008*sin(uTime*1.6+b.y*40.)*(1.-veil);
 float size=mix(.00135,.027,near1*near1*near1)*(.7+.6*b.z),t=(.25+.9*sin(uTime*(.9+b.w)+b.y*40.))*(1.-veil); vec2 o=position.xy*vec2(1.25,.35+.45*abs(sin(uTime*(.8+b.w)+b.x*9.)))*size; if(veil>.5)o=position.xy*vec2(.075,.017)*(.6+.8*b.z);
 o=mat2(along.x,along.y,-along.y,along.x)*mat2(cos(t),sin(t),-sin(t),cos(t))*o; v=position.xy; blur=max(ss(.25,.8,near1),veil);
 gl_Position=vec4(X+o.x*2./uAspect,y+o.y*2.,0.,1.); float l=.45+.55*b.z; col=vec4(mix(vec3(.62,.20,.32),vec3(1.,.82,.84),l)*mix(.75,.42,blur),1.); col.a=mix(ss(b.w*.8,b.w*.8+.25,uGust),.075*ss(.1,.8,uGust),veil)*ss(0.,.10,x)*(1.-ss(.9,1.,x))*mix(.80,.50,blur*(1.-veil))*mix(1.,.30,1.-ss(-.30,-.10,y)); vec4 lamp=projectionMatrix*viewMatrix*vec4(uLampAt*.3+vec3(0.,11.,0.),1.); vec2 to=(vec2(X,y)-lamp.xy/max(lamp.w,.1))*vec2(uAspect,1.)*.5; col.a*=mix(.06,1.,ss(.025,.085,length(to)))*uOpen; }`
export const PETAL_FRAG = BASE + /* glsl */`varying vec2 v; varying vec4 col; varying float blur; void main(){ if(col.a<.004)discard; float r=length(v*vec2(1.,1.+.12*v.x)); float al=(1.-ss(mix(.72,.0,blur),1.,r))*col.a; gl_FragColor=vec4(col.rgb*al,al); }`

// A few birds far behind the tree, across the moon: they say how large it is. a: place in the flock, size, own beat
export const BIRD_VERT = BASE + /* glsl */`attribute vec4 a; uniform float uBird; varying vec2 v; varying float flap; void main(){ v=position.xy; float n=a.w*6.28; flap=.25+.55*sin(uTime*(4.2+a.w)+n)*ss(-.3,.5,sin(uTime*.6+n)); vec2 at=vec2(.235-uBird*.024,-.030+.014*sin(uBird*.35))+a.xy+.004*sin(uTime*vec2(.7,.9)+n); vec2 p=MOON+(at+position.xy*a.z)/vec2(uAspect,1.); gl_Position=vec4(p*2.-1.,.9998,1.); }`
export const BIRD_FRAG = BASE + /* glsl */`uniform float uBird,uOpen; varying vec2 v; varying float flap; void main(){ float x=abs(v.x),y=v.y-flap*x*(1.6-x)+.12*x*x,w=.20*(1.-x)+.035,e=max(fwidth(v.y),.02); float al=(1.-ss(w-e,w+e,abs(y)))*(1.-ss(.9,1.,x)); al=max(al,1.-ss(.9,1.1,length((v-vec2(.0,-.02))/vec2(.13,.26)))); al*=.85*uFar*ss(0.,1.5,uBird)*uOpen; if(al<.01)discard; gl_FragColor=vec4(vec3(.012,.014,.034)*al,al); }`
