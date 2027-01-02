import {HER} from "./night-her.js"
// How the night looks: the sky with its one moon and the mist, the bark, the mossy ground and the gate, the clouds of blossom, the near flowers, the person with the lamp, and the petals on the wind.
export const BASE = /* glsl */`
#define sat(x) clamp(x,0.,1.)
uniform float uTime,uAspect,uFar,uMoon,uLamp,uFront,uSway,uBreath,uTall,uLit,uFog,uWave; uniform vec3 uLampAt,uEye,uMoonSee; // uMoonSee: where in the picture (0 to 1) the one moon stands, and its radius in heights of the picture
#define MOON uMoonSee.xy
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float h1(vec2 p){p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
// the calm night itself at a place of the picture (0 to 1), without moon and veils: what is far away fades into it
vec3 night(vec2 s){ float y=s.y; vec3 c=mix(vec3(.0125,.020,.050),vec3(.0035,.0055,.020),ss(.35,1.,y)); c=mix(c,vec3(.0055,.0085,.025),1.-ss(.0,.42,y)); vec2 q=(s-MOON)*vec2(uAspect,1.); c+=vec3(.030,.040,.070)*exp(-dot(q,q)*13.)*(.5+uMoon); c+=vec3(.0125,.0175,.034)*uFar*exp(-pow(abs(y-.285)*7.5,2.)); return c; }
float fog(float far,float y){ return sat(1.-exp(-max(far-13.,0.)*uFog)*(1.-uFar*.96*(1.-ss(-80.,-2.,y)))); }
`
export const SKY_VERT = "varying vec2 s; void main(){ s=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const SKY_FRAG = BASE + /* glsl */`uniform float uOpen; uniform sampler2D uGrain; varying vec2 s;
float pool(vec2 d,vec2 at,float r){ return 1.-.92*(1.-ss(r*.30,r*1.45,length(d-at))); }
// The old moon: pale high land, quiet grey seas with soft shores that run into each other, one bright young crater. It is a thing of this place, and stands behind the tree also when the sky is not there
vec3 moon(vec2 d){ vec4 A=texture2D(uGrain,d*.31+.37),B=texture2D(uGrain,d*.82+.11); d+=.30*(vec2(A.a,texture2D(uGrain,d.yx*.31+.71).a)-.5)+.10*(B.gb-.5); float sea=1.-pool(d,vec2(-.36,.34),.36)*pool(d,vec2(.08,.46),.20)*pool(d,vec2(.34,.27),.25)*pool(d,vec2(.50,-.04),.19)*pool(d,vec2(-.56,-.06),.30)*pool(d,vec2(-.24,-.36),.24)*pool(d,vec2(.74,.34),.12);
 vec3 c=mix(vec3(.95,.93,.90),vec3(.55,.60,.72),sat(sea*.86)*(.62+.38*B.a)); c*=.84+.32*B.r; vec2 y=d-vec2(-.10,-.68); c+=.10*exp(-dot(y,y)*90.)+.05*exp(-dot(y,y)*9.); return c; }
void main(){ vec2 q=(s-MOON)*vec2(uAspect,1.); float r=length(q)/uMoonSee.z; if(uOpen<=0.&&r>1.04)discard;
 vec3 c=night(s); float soft=max(.016,fwidth(r)*1.2),disc=1.-ss(1.-soft*1.5,1.+soft,r); vec3 m=r<1.1?moon(q/uMoonSee.z)*(1.-.24*r*r*r):vec3(0.);
 vec2 w=vec2(s.x*uAspect*2.2-uTime*.010,s.y*9.+.6*vn(s*3.)); float veil=ss(.30,.85,texture2D(uGrain,w*.125).a*.75+texture2D(uGrain,w*.29+uTime*.001).a*.25);
 float thick=mix(.62,.26,uMoon)*uOpen; vec4 o=vec4(c*uOpen,uOpen); m=mix(m*m*mix(.47,.50,uMoon),c*1.6,veil*thick*.7); m*=mix(vec3(1.22,1.16,1.04),vec3(1.),uOpen); o=mix(o,vec4(m,1.),disc); o.rgb+=vec3(.060,.080,.135)*(veil*exp(-dot(q,q)*9.)*(.5+.5*uMoon)+.9*(1.-disc)*exp(-max(r-1.,0.)*3.2)*(.4+.6*uMoon))*uOpen;
 // far hills in the mist, that say how large the tree is. The line of each is reckoned only as high as it can run, and as far below it as its shade reaches
 if(uFar>0.&&s.y<.40){ for(int i=0;i<3;i++){ float f=float(i),d=s.y-.389+.075*f; if(d<0.){ if(d>-.2){ float x=(s.x-.5)*uAspect*(2.6+f*1.1)+f*7.3; d+=.054-.060*(vn(vec2(x,f))-.5)-.016*vn(vec2(x*6.,f+4.))-.005*vn(vec2(x*23.,f)); } o=mix(o,vec4(mix(c*1.25+vec3(.006,.010,.022),c*(.80-.10*f),ss(-.110,.0,d)),1.),(1.-ss(-.002,.002,d))*uFar*.55*uOpen); } }
 float mx=(s.x-.5)*uAspect; vec2 mq=vec2(mx*2.4-uTime*.018,s.y*8.); mq+=.7*vec2(texture2D(uGrain,mq*.16+.5).a,texture2D(uGrain,mq*.16+.1).a); float mm=texture2D(uGrain,mq*.125).a*.65+texture2D(uGrain,mq*.3+vec2(uTime*.004,0.)).a*.35,band=ss(.02,.12,s.y)*(1.-ss(.24,.40,s.y)); float mal=ss(.28,.80,mm+.22*(1.-ss(.10,.33,s.y)))*band*uFar*.82*uOpen; o=mix(o,vec4(mix(vec3(.010,.015,.036),vec3(.042,.056,.100),ss(.06,.36,s.y)*(.45+.55*mm)),1.),mal); }
 gl_FragColor=o; }`

export const WOOD_VERT = BASE + /* glsl */`attribute vec4 how; varying vec3 p,n; varying vec4 w; varying vec2 s; varying float far;
void main(){ p=position; n=normal; w=how; if(how.x>997.5&&how.x<998.5){ float k=how.y*how.y; p.x+=k*(.22+.3*uSway)*sin(uTime*1.3+position.x*.21+position.z*.13+how.w*2.); } vec4 v=viewMatrix*vec4(p*.3+vec3(0.,11.,0.),1.); far=-v.z/.3; gl_Position=projectionMatrix*v; s=gl_Position.xy/gl_Position.w*.5+.5; }`
// The tree with its roots. w.x: the way from the first bud
export const WOOD_FRAG = HER + BASE + /* glsl */`uniform float uOwn; varying vec3 p,n; varying vec4 w; varying vec2 s; varying float far;
float bark(vec2 q){ float a=vn(q*vec2(2.1,.75)+vn(q*.9)*1.2),b=vn(q*vec2(6.,2.0)+7.); return 1.-abs(a*2.-1.)*.75-abs(b*2.-1.)*.35; }
void main(){ vec3 M=p*.3+vec3(0.,11.,0.),N=normalize(n),L=uLampAt-p; float d2=dot(L,L),h=.5; L/=max(sqrt(d2),.01); vec2 q=vec2(w.z*max(w.y,.3)*1.5,w.w*1.3); float px=length(fwidth(q)),near1=1.-ss(mix(.16,.09,uOwn),mix(.75,.42,uOwn),px);
 if(near1>.01){ float e=.035; h=bark(q); float ha=bark(q+vec2(e,0.)),hb=bark(q+vec2(0.,e)); N=normalize(N-near1*.085*((ha-h)*normalize(vec3(N.y,-N.x,.2*N.x)+1e-4)+(hb-h)*vec3(.9,.1,.0))/e); }
 float big=(1.-near1)*bark(vec2(w.z*1.6,w.w*.055)); vec3 base=mix(vec3(.030,.030,.046),vec3(.105,.095,.115),ss(.1,.85,h)); base=mix(mix(vec3(.018,.018,.032),vec3(.085,.080,.110),ss(.15,.9,big)),base,near1);
 base=mix(base,base*1.9+vec3(.02,.03,.06),(1.-uOwn)*(1.-near1)); float moss=ss(.30,.85,N.y+.3*(h-.5))*(1.-ss(1.5,4.5,M.y-.10*w.y)); base=mix(base,vec3(.045,.085,.070)*(.6+.8*h),moss*.8);
 vec3 rim=vec3(.20,.30,.58)*pow(sat(1.-abs(N.z)),2.5)*sat(.25+dot(N,vec3(.75,.55,0.)))*mix(1.9,uFar,uOwn);
 vec3 c=base*vec3(1.,.50,.17)*sat(dot(N,L)*.8+.2)*uLamp*(6./(1.+d2*1.5)+1.3/(1.+d2*.045));
 c+=base*vec3(.34,.48,.85)*(pow(sat(dot(N,vec3(.18,.82,-.54))),1.4)*1.5+.30*sat(.5+.5*N.y)+.10*sat(N.z))*mix(2.1,1.,uOwn);
 c+=base*her(M,N)*1.3; c+=rim*(1.-near1)*.42; float done=ss(0.,1.,(uFront-w.x)/(5.+.10*w.x)); c+=base*vec3(.95,.24,.42)*done*uLit*(.35+.45*sat(-N.y)+.35*sat(N.z));
 c=mix(c,night(s)*1.02,fog(far,p.y)); gl_FragColor=vec4(c,1.); }`
// The ground 997, the grass 998, the beams of the gate 999: see night-blossom-island.js. uGrain is a picture of noise that fits to itself: r fine, gb how r rises, a coarse
export const GROUND_FRAG = HER + BASE + /* glsl */`uniform float uOwn,uFall; uniform sampler2D uGrain; varying vec3 p,n; varying vec4 w; varying vec2 s; varying float far;
const vec3 MOONWARD=vec3(.109,.566,-.817);
void main(){ vec3 M=p*.3+vec3(0.,11.,0.),N=normalize(n),L=uLampAt-p,alb; float d2=dot(L,L),shade=1.,open=1.,up=ss(.45,.85,n.y); L/=max(sqrt(d2),.01); float beam=step(998.5,w.x);
 vec2 q=mix(normalize(M.xz+vec2(1.,0.)+1e-4)*w.w*.125,vec2(w.z*w.y*.31,w.w*.026),beam); vec4 T=texture2D(uGrain,q),C=texture2D(uGrain,mix(vec2(M.x*.0875+M.z*.0625,M.y*.40+T.r*.19),vec2(w.z*w.y*.39+.3,w.w*.02),beam)),W=texture2D(uGrain,M.xz*.069+M.y*.03); vec2 rise=(T.gb-.5)*12.;
 if(beam>.5){ // old hewn wood: long fibres, a few cracks that run with them, moss on top and at the foot
  float h=T.r*(.35+.65*ss(.0,.035,abs(C.a-.52))); vec3 b=normalize(cross(N,vec3(.03,.99,.11))); N=normalize(N-b*rise.x*.045); alb=mix(vec3(.040,.030,.034),vec3(.225,.165,.140),ss(.15,.72,h)); alb=mix(alb,alb*vec3(.80,1.,1.25)+.02,ss(.4,.7,W.a)*.6);
  float moss=ss(.40,.85,n.y+.6*(W.r-.5))+1.-ss(7.4,10.4,M.y+1.6*W.a); alb=mix(alb,mix(vec3(.030,.066,.056),vec3(.090,.155,.105),T.r),sat(moss)*.85); open=mix(.35,1.,ss(6.8,9.5,M.y)); }
 else if(w.x>997.5){ alb=mix(vec3(.022,.050,.045),vec3(.115,.190,.130),w.y*(.6+.4*w.w)); shade=w.z*(.5+.9*w.y); open=.4+.6*w.y; N=normalize(N+MOONWARD*.6); up=0.; }
 else { float rock=ss(.34,.62,1.-N.y+.5*(T.r-.5)); shade=w.y*(.80+.40*ss(.3,.7,W.a)); open=w.z; N=normalize(N-mix(.15,.28,rock)*vec3(rise.x,0.,rise.y));
  alb=mix(mix(vec3(.030,.070,.060),vec3(.085,.150,.105),ss(.25,.75,T.r)),mix(vec3(.050,.050,.072),vec3(.155,.150,.185),ss(.2,.8,C.a)),rock); }
 // single petals that lie about: of each field so many of a hundred hold one. Far off they are a breath of pink
 vec2 g=M.xz*2.3+M.y*beam,i=floor(g),f=g-i; float e=length(fwidth(g)),a=h1(i+17.3),b=h1(i+71.9),amount=mix(.045,.60,uFall); f-=vec2(.3+.4*fract(a*91.),.3+.4*fract(b*57.)); float t=b*40.; f=mat2(cos(t),sin(t),-sin(t),cos(t))*f*vec2(1.,1.75);
 alb=mix(alb,mix(vec3(.62,.24,.34),vec3(.95,.72,.78),b),up*mix(step(a,amount)*(1.-ss(.20,.24+e,length(f))),amount*.42*uFall,ss(.25,.8,e)));
 vec3 c=alb*(vec3(.50,.66,1.)*shade*(2.3*sat(dot(N,MOONWARD))+.55*pow(sat(1.-abs(N.z)),3.)*sat(.3+N.y))+vec3(.13,.18,.34)*(.66+.34*N.y)*open*mix(1.5,1.,uOwn));
 c+=alb*vec3(1.,.50,.18)*(sat(dot(N,L)*.85+.15)*uLamp*(5./(1.+d2*1.2)+1.5/(1.+d2*.011))); c+=alb*her(M,N)*1.5; c+=alb*vec3(.9,.34,.50)*uLit*.16*(.5+.5*N.y);
 c=mix(c,night(s)*1.02,fog(far,p.y)); gl_FragColor=vec4(c,1.); }`

// a place and size, b way out of its puff and how high in the cloud, c way along the wood, own number, phase of the cloud, 1 for the soft body of a puff
export const GRAIN_VERT = HER + BASE + /* glsl */`attribute vec4 a,b,c; uniform float uRing,uRingLight,uOwn; varying vec2 v; varying vec4 col; varying vec2 kind;
void main(){ if(a.w<0.&&uFront>245.){ gl_Position=vec4(2.,2.,2.,1.); return; } // all is in bloom, and this one lies under others
 vec3 p=a.xyz; float k=ss(0.,1.,(uFront-c.x)/(5.+.10*c.x)),own=c.y; 
 p+=b.xyz*uBreath*(.5+.5*sin(c.z+uTime*.5))*.9; p.x+=uSway*(.45*sin(uTime*1.1+p.y*.06+c.z)+.18*sin(uTime*2.3+own*6.3)); p.y+=uSway*.22*sin(uTime*1.4+p.x*.08+own*2.);
 vec4 q=viewMatrix*vec4(p*.3+vec3(0.,11.,0.),1.); float far=max(-q.z/.3,.1),size=abs(a.w)*mix(mix(.40,.28,uOwn),1.,k)*(1.+.10*uBreath*b.w),px=size*projectionMatrix[1][1]*.5*uTall/far; float keep=min(px/1.1,1.); size*=max(1.,1.1/max(px,.01));
 float t=own*40.; vec2 o=position.xy; o=mat2(cos(t),sin(t),-sin(t),cos(t))*o; o.y*=mix(1.,.62+.38*fract(own*17.),1.-c.w); q.xy+=o*size*.3; v=position.xy; kind=vec2(c.w,ss(5.,16.,px));
 float up=sat(.5+.5*dot(b.xyz,vec3(-.38,.80,.46))),l=sat(.62*up+.38*sat(.5+.55*b.w)+.16*(own-.5)); float ring=(c.x-uRing)/16.; l=sat(l+uRingLight*.30*exp(-ring*ring)); if(c.w>.5)l=.16+.22*sat(.5+.5*b.w);
 vec3 f=mix(vec3(.040,.006,.030),vec3(.30,.050,.125),ss(.08,.40,l)); f=mix(f,vec3(.74,.40,.50),ss(.34,.60,l)); f=mix(f,vec3(1.,.93,.93),ss(.52,.84,l));
 vec3 e=f*mix(.62,.80,uLit); float wave=(uFront-c.x)/(6.+.16*c.x); e*=1.+.35*uRingLight*exp(-ring*ring); e+=vec3(1.,.50,.40)*.26*ss(18.,75.,far)*exp(-pow(abs(wave-.75)*1.5,2.))*uWave*(.35+l);
 vec3 Lp=uLampAt-p; e+=f*vec3(1.,.55,.24)*uLamp*1.5/(1.+dot(Lp,Lp)*.05); e=mix(mix(vec3(.24,.04,.08),vec3(.15,.025,.055),uOwn),e,k); e+=vec3(.30,.06,.09)*(1.-uOwn)*(1.-k)*ss(.80,.96,fract(own*7.31)); e+=f*her(p*.3+vec3(0.,11.,0.),normalize(b.xyz+vec3(0.,.25,.35)))*(.35+.65*k);
 gl_Position=projectionMatrix*q; vec2 s=gl_Position.xy/gl_Position.w*.5+.5; e=mix(e,night(s),fog(far,p.y)); col=vec4(e,keep*mix(ss(0.,.3,k+.35*(1.-c.w)),k*.85,c.w)*ss(3.,9.,far)*mix(ss(30.,70.,far),1.,ss(.02,.25,k))); }`
export const GRAIN_FRAG = BASE + /* glsl */`varying vec2 v; varying vec4 col; varying vec2 kind;
void main(){ float r=length(v),al; vec3 c=col.rgb; if(kind.x>.5)al=exp(-r*r*2.6)*(1.-ss(.7,1.,r)); else { float R=1.; if(kind.y>0.){ float five=cos(atan(v.y,v.x+1e-4)*5.); R=mix(1.,.74+.26*five,kind.y); c*=mix(vec3(1.),mix(vec3(.86,.40,.50),vec3(1.06),ss(.02,.55,r))*(.90+.10*five),kind.y); } al=1.-ss(mix(.45,.90,kind.y),1.,r/R); } al*=col.a; if(al<.004)discard; gl_FragColor=vec4(c*al,al); }`

// A flower of five petals and its golden threads, from the closed bud to wide open. position: side, along, which; petals 0 to 4, threads 10 and more, green husk never
export const FLOWER_VERT = BASE + /* glsl */`attribute vec4 a,b,c; uniform float uFirst; varying vec3 P,N; varying vec3 uvk; varying vec2 s; varying float far,own;
vec3 petal(float u,float v,float k,float i){ v=clamp(v,0.,1.03); float A=i*1.2566371,c1=1.05*(1.-.25*v*v); float an=A+u*c1+v*.55,r=.37*pow(max(sin(3.1416*(.06+.90*pow(max(v,0.),.80))),0.),.8)*(1.+.05*u)*(1.-.86*ss(.80,1.,v)*(1.-k)); vec3 shut=vec3(sin(an)*r,v*1.02,cos(an)*r);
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

// The person sits sideways on the bough, 0,0 is the seat: a long coat with a sash, a wide sleeve, knees, feet over the edge, and a lamp held out to the bud
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; varying vec2 v; void main(){ v=position.xy*vec2(.80,.80)+vec2(-.06,.22); vec4 q=viewMatrix*vec4(uManAt*.3+vec3(0.,11.,0.),1.); q.xy+=v*.3; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = BASE + /* glsl */`uniform float uSwing,uLean; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float join(float a,float b,float k){ float h=sat(.5+.5*(b-a)/k); return mix(b,a,h)-k*h*(1.-h); }
void main(){ float e=max(fwidth(v.y),.0015)*1.1; vec2 p=v,t=p; t.x+=uLean*.16*sat(t.y)*sat(t.y+.3); float s1=.08*sin(uSwing),s2=.08*sin(uSwing+2.6);
 vec2 lamp=vec2(-.445,.315+.01*sin(uSwing*.5)),k1=vec2(-.245,.060),k2=vec2(-.195,.050),f1=k1+vec2(-.035+s1*1.3,-.270),f2=k2+vec2(.015+s2*1.3,-.265);
 float legs=min(seg(p,k1,f1,.046,.030),seg(p,k2,f2,.046,.030)),boots=min(min(seg(p,f1+vec2(.0,.06),f1,.038,.036),seg(p,f1,f1+vec2(-.070,-.016),.034,.020)),min(seg(p,f2+vec2(.0,.06),f2,.038,.036),seg(p,f2,f2+vec2(-.070,-.016),.034,.020)));
 float coat=join(seg(t,vec2(.045,.20),vec2(.015,.395),.086,.088),seg(t,vec2(-.045,.425),vec2(.085,.435),.050,.054),.05); coat=join(coat,seg(t,vec2(.055,.085),vec2(.045,.20),.118,.086),.04); coat=join(coat,seg(p,vec2(.04,.065),vec2(-.235,.080),.098,.058),.05); coat=join(coat,seg(p,vec2(.10,.03),vec2(.205,-.085+.012*sin(uTime*1.3)),.085,.030),.05);
 float arm=join(seg(t,vec2(.025,.425),vec2(-.085,.285),.056,.050),seg(t,vec2(-.085,.285),vec2(-.285,.395),.050,.034),.03); arm=join(arm,seg(t,vec2(-.150,.290),vec2(-.255,.335),.046,.036),.04); float hand=seg(t,vec2(-.300,.405),vec2(-.365,.440),.022,.024);
 float head=min(length((t-vec2(-.030,.630))*vec2(1.10,.93))-.098,seg(t,vec2(-.118,.618),vec2(-.136,.606),.014,.008)); head=min(head,seg(t,vec2(.005,.48),vec2(-.005,.58),.040,.040)); float hair=max(length((t-vec2(.006,.650))*vec2(1.,.96))-.118,-(length((t-vec2(-.098,.590))*vec2(1.,.72))-.098)); hair=min(hair,min(length(t-vec2(.062,.775))-.046,seg(t,vec2(.070,.62),vec2(.080,.52),.045,.022)));
 float w1=.03*sin(uTime*1.7),w2=.035*sin(uTime*2.1+.6),scarf=min(seg(t,vec2(-.075,.505),vec2(.070,.500),.040,.044),min(seg(t,vec2(.07,.50),vec2(.20,.455+w1),.036,.030),seg(t,vec2(.20,.455+w1),vec2(.335,.450+w2),.030,.010)));
 vec2 l=p-lamp; float box=max(abs(l.x)-.046,abs(l.y)-.064)-.012,cap=min(seg(l,vec2(-.044,.080),vec2(.044,.080),.014,.014),min(seg(l,vec2(-.042,-.078),vec2(.042,-.078),.013,.013),min(seg(l,vec2(0.,.09),vec2(.05,.125),.006,.006),seg(l,vec2(0.,-.06),vec2(0.,.06),.004,.004))));
 float d=min(min(min(legs,boots),min(coat,arm)),min(min(hand,head),min(hair,scarf))); d=min(d,min(box,cap)); float body=1.-ss(-e,e,d);
 vec3 c=vec3(.11,.095,.15); float part=legs,q=1.-ss(-e,e,boots); c=mix(c,vec3(.15,.045,.055),q); part=mix(part,boots,q);
 // the coat falls in folds from the shoulder to the sash, and from the sash over the lap
 float sash=1.-ss(.022,.030,abs(t.y-.205-.10*t.x)),low=1.-ss(.10,.20,t.y),fold=sin(t.x*52.+t.y*mix(16.,-34.,low)+3.*t.y*t.x*20.)*.5+.5; q=1.-ss(-e,e,coat); c=mix(c,mix(vec3(.060,.095,.235)*(.84+.26*fold),vec3(.42,.070,.110),sash),q); part=mix(part,coat+.005*fold*(1.-sash),q);
 q=1.-ss(-e,e,head); c=mix(c,vec3(.80,.50,.38),q); part=mix(part,head,q); q=1.-ss(-e,e,hair); c=mix(c,vec3(.050,.030,.034),q); part=mix(part,hair,q); q=1.-ss(-e,e,scarf); c=mix(c,vec3(.62,.10,.17),q); part=mix(part,scarf,q);
 q=1.-ss(-e,e,hand); c=mix(c,vec3(.80,.50,.38),q); part=mix(part,hand,q); q=1.-ss(-e,e,arm); c=mix(c,vec3(.085,.130,.300)*(.9+.14*sin(t.x*60.-t.y*50.)),q); part=mix(part,arm,q);
 float eye1=length((t-vec2(-.088,.628))*vec2(1.5,1.))-.011; c=mix(c,vec3(.04,.02,.03),(1.-ss(-e,e,eye1))*(1.-ss(-e,e,head)));
 vec2 g=vec2(dFdx(part),dFdy(part))/max(e*.9,1e-4); g/=max(1.,length(g)); float deep=sat(-part/.085); vec3 n=normalize(vec3(g*(1.-deep*.80),.30+deep)); vec3 L=normalize(vec3(lamp-p,.12)); float d2=dot(lamp-p,lamp-p);
 vec3 o=c*vec3(1.,.55,.22)*uLamp*(sat(dot(n,L)*.80+.20))*1.9/(1.+d2*6.)+c*vec3(.34,.46,.80)*(.16+.55*pow(sat(n.y*.8-n.z*.1+.2),2.))+vec3(.16,.21,.32)*(1.-deep)*(1.-deep)*sat(.35+n.x*.5+n.y*.5)*uMoon*.8;
 q=1.-ss(-e,e,box); o=mix(o,vec3(3.4,1.75,.62)*uLamp*(.55+.75*exp(-dot(l,l)*500.)),q); q=1.-ss(-e,e,cap); o=mix(o,vec3(.05,.03,.02),q); gl_FragColor=vec4(o*body,body); }`

// Petals. a which kind, place along, off it, how near; b own numbers. 0 to 2: three streams on the wind, in the picture itself. 3: they fall from the crown, in the place itself. 4: they go round the jellyfish; what is before her is drawn over her (uBefore: -1 what is behind, 0 to 1 how much of what is before)
export const PETAL_VERT = HER + BASE + /* glsl */`attribute vec4 a,b; uniform float uFlow,uGust,uOpen,uFall,uDrop,uBefore,uRound,uStray,uLast; uniform vec4 uHerSee; varying vec2 v; varying vec4 col; varying float blur;
float path(float X,float st){ float turn=.45*sin(uTime*.06); return (st<.5?-.03+.12*sin(X*2.5+3.5+turn):st<1.5?.09+.15*sin(X*2.5-.25-turn):.70+.13*sin(X*1.9+4.1+turn))+.030*sin(X*6.+st*5.+uTime*.35)+.012*sin(X*13.-uTime*.5+st); }
void main(){ float veil=step(a.w,-.5),near1=max(a.w,0.),st=a.x,l=.45+.55*b.z,size,X,y,t=(.25+.9*sin(uTime*(.9+b.w)+b.y*40.))*(1.-veil); vec2 along=vec2(1.,0.); float al,deep=.9; vec3 tint=mix(vec3(.62,.20,.32),vec3(1.,.82,.84),l); v=position.xy*mix(1.,.88,veil); /* of the silk only what can be seen: its rim is clear */ blur=max(ss(.25,.8,near1),veil);
 if(st<2.5){ // all of one stream fly at one speed, and only sway about their place in it: so it stays a stream. a.w -1: a breath of silk in it
  float x=fract(a.y+uFlow*(st<.5?1.:st<1.5?.80:1.2)+.014*sin(uTime*.45+b.y*40.)); X=mix(-1.35,1.35,x); y=path(X,st); float slope=(path(X+.03,st)-path(X-.03,st))/.06; along=normalize(vec2(uAspect,slope));
  y+=a.z*(.018+.034*abs(sin(X*1.7+st+uTime*.1))+.085*near1)*(1.-.35*veil)+.008*sin(uTime*1.6+b.y*40.)*(1.-veil);
  size=mix(.00135,.027,near1*near1*near1)*(.7+.6*b.z); al=mix(ss(b.w*.8,b.w*.8+.25,uGust),.075*ss(.1,.8,uGust),veil)*ss(0.,.10,x)*(1.-ss(.9,1.,x))*mix(.80,.50,blur*(1.-veil))*mix(1.,.30,1.-ss(-.30,-.10,y))*uOpen*uOpen; // the silk is large and hardly to be seen: it goes before the sky does
 } else if(st<3.5){ float turn1=fract(b.x+uDrop*(.7+.6*b.y)),round1=6.2832*a.y,wide=sqrt(b.w)*(18.5-6.*turn1); vec3 P=vec3(cos(round1)*wide+1.2*sin(uTime*.5+b.y*30.)+4.*turn1*turn1,mix(18.+16.*(1.-b.w)*b.z+3.*b.z,1.5,turn1),sin(round1)*wide*.5+.8*sin(uTime*.37+b.z*30.)); vec4 q=projectionMatrix*viewMatrix*vec4(P,1.);
  X=q.x/q.w; y=q.y/q.w; deep=clamp(q.z/max(q.w,.01),-1.,1.); float px=.115*(.7+.6*b.z)*projectionMatrix[1][1]/max(q.w,.3); size=max(px,1.5/uTall)*.5; blur=ss(.016,.05,size); tint+=tint*her(P,normalize(vec3(0.,.3,1.)))*.8; al=step(.3,q.w)*ss(0.,.10,turn1)*(1.-ss(.86,1.,turn1))*uFall*(1.-ss(b.z*.6,b.z*.6+.4,uLast))*mix(.85,.45,blur)*min(1.,.4+px*uTall*.5);
 } else { float w=6.2832*a.y+uTime*(.42+.22*b.y),R=uHerSee.z*(1.35+1.5*b.w+.12*sin(uTime*.7+b.y*20.))*(1.+1.6*uStray*b.z),before=ss(-.12,.12,-sin(w)); vec2 o=vec2(cos(w)*R,sin(w)*R*.30+uHerSee.z*(a.z*1.5+.30*sin(uTime*.5+b.x*12.)-uStray*(1.+b.y))); X=uHerSee.x+o.x/uAspect; y=uHerSee.y+o.y; along=normalize(vec2(-sin(w),cos(w)*.30)+1e-3);
  size=uHerSee.z*(.018+.022*b.z)*(1.-.28*sin(w)); tint=tint*.70+.35*tint*uHerLight.rgb; al=uRound*ss(b.x*.7,b.x*.7+.3,uRound)*(1.-ss(b.x*.6,b.x*.6+.4,uStray))*(uBefore<0.?1.-before:before*uBefore)*.92; }
 vec2 o=position.xy*vec2(1.25,.35+.45*abs(sin(uTime*(.8+b.w)+b.x*9.)))*size; if(veil>.5)o=v*vec2(.075,.017)*(.6+.8*b.z);
 o=mat2(along.x,along.y,-along.y,along.x)*mat2(cos(t),sin(t),-sin(t),cos(t))*o; if(al<.003)o=vec2(0.);
 gl_Position=vec4(X+o.x*2./uAspect,y+o.y*2.,st<3.5&&st>2.5?deep:0.,1.); col=vec4(tint*mix(.75,.42,blur),al); vec4 lamp=projectionMatrix*viewMatrix*vec4(uLampAt*.3+vec3(0.,11.,0.),1.); vec2 to=(vec2(X,y)-lamp.xy/max(lamp.w,.1))*vec2(uAspect,1.)*.5; if(st<2.5)col.a*=mix(.06,1.,ss(.025,.085,length(to))); }`
export const PETAL_FRAG = BASE + /* glsl */`varying vec2 v; varying vec4 col; varying float blur; void main(){ if(col.a<.004)discard; float x=v.x,y=v.y/(.62+.38*sat(.5+.9*x)),notch=.30*exp(-v.y*v.y*22.)*ss(.2,1.,x),r=length(vec2(x+notch,y)); float al=(1.-ss(mix(.76,.0,blur),1.,r))*col.a; vec3 c=col.rgb*mix(mix(vec3(.80,.40,.52),vec3(1.04),ss(-.9,.2,x+.25*abs(y)))*(.90+.16*y),vec3(1.),blur); gl_FragColor=vec4(c*al,al); }`

// The light round the lamp (a.w -1), and a few birds far behind the tree, across the moon: they say how large it is. a: place in the flock, size, own beat
export const SMALL_VERT = BASE + /* glsl */`attribute vec4 a; uniform float uBird,uHalo; varying vec2 v; varying float flap; void main(){ v=position.xy; float n=a.w*6.28; flap=.25+.55*sin(uTime*(4.2+a.w)+n)*ss(-.3,.5,sin(uTime*.6+n)); vec2 at=vec2(.235-uBird*.024,-.030+.014*sin(uBird*.35))+a.xy+.004*sin(uTime*vec2(.7,.9)+n); vec2 p=MOON+(at+position.xy*a.z)/vec2(uAspect,1.); gl_Position=vec4(p*2.-1.,.9998,1.);
 if(a.w<0.){ flap=-9.; vec4 q=viewMatrix*vec4(uLampAt*.3+vec3(0.,11.,0.),1.); q.xy+=position.xy*uHalo*.3; q.z+=.3; gl_Position=projectionMatrix*q; } }`
export const SMALL_FRAG = BASE + /* glsl */`uniform float uBird,uOpen; varying vec2 v; varying float flap; void main(){ float e=max(fwidth(v.y),.02);
 if(flap<-8.){ float r=length(v),star=exp(-r*r*260.)*4.2+exp(-r*r*45.)*.62; gl_FragColor=vec4(vec3(1.,.52,.18)*uLamp*((exp(-r*r*16.)*.26+exp(-r*4.5)*.16)+star*uFar)*(1.-ss(.6,1.,r)),0.); return; }
 float x=abs(v.x),y=v.y-flap*x*(1.6-x)+.12*x*x,w=.20*(1.-x)+.035; float al=(1.-ss(w-e,w+e,abs(y)))*(1.-ss(.9,1.,x)); al=max(al,1.-ss(.9,1.1,length((v-vec2(.0,-.02))/vec2(.13,.26)))); al*=.85*uFar*ss(0.,1.5,uBird)*uOpen; if(al<.01)discard; gl_FragColor=vec4(vec3(.012,.014,.034)*al,al); }`
