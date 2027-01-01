// How the nave, its great window, the light in the air and the person with the broom are painted.
import {CELLS} from "./night-rose-glass.js"
const F = x => x.toFixed(4), cells = k => CELLS.map(c => F(c[k])).join()
const BASE = /* glsl */`float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
uniform sampler2D uPanes,uWheel,uUneven; uniform float uTime,uLit,uMoon; uniform vec3 uEye,uSun;
`
// Where a place of a pane is. a: turn, kind, chance, size; b: foot, tilt, depth, way outwards. uOpens: how far each kind has come loose
const POSE = /* glsl */`uniform vec4 uOpens; uniform float uTurn,uR; uniform vec3 uMid,uFall; attribute vec4 a,b;
float loose(){ return dot(uOpens,vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.)))); }
vec3 pose(vec2 p,float z){ float o=loose(),up=p.y-b.x,t=b.y*o*(.45+1.9*up),s=sin(t),c=cos(t); vec3 q=vec3(p.x*(1.+.05*o),b.x+up*c-z*s+b.w*o,up*s+z*c+b.z*o); float g=a.x+uTurn,S=sin(g),C=cos(g); return uMid+uR*vec3(q.x*C+q.y*S,q.y*C-q.x*S,q.z); }
vec3 down(vec3 P){ return vec3(P.x+uFall.x*P.y,0.,P.z+uFall.z*P.y); }
const vec4 MID=vec4(${cells(0)}),WIDE=vec4(${cells(1)}),HIGH=vec4(${cells(2)}); vec3 cell(){ vec4 k=vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.))); return vec3(dot(MID,k),dot(WIDE,k),dot(HIGH,k)); }
`
const GLASS = /* glsl */`vec3 dye(float tone,float kind,float thin){ vec3 blue=mix(vec3(.004,.020,.17),vec3(.015,.11,.72),tone),ruby=mix(vec3(.16,.002,.010),vec3(.80,.018,.030),tone),gold=vec3(1.,.50,.12);
 vec3 c=mix(blue,ruby,ss(.2,.4,kind)); c=mix(c,gold,ss(.65,.85,kind)); return c*(.35+1.1*thin)+mix(vec3(.05,.20,.42),vec3(.30,.06,.02),ss(.2,.4,kind))*sq(thin)*tone*.9; }
`
export const QUAD = /* glsl */`uniform float uAspect; varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(v,.9999,1.); }`

export const WALL_VERT = /* glsl */`varying vec3 vP; void main(){ vP=vec3(position.x*90.,position.y*45.+45.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const WALL_FRAG = BASE + /* glsl */`uniform vec3 uMid; uniform float uR,uTurn; varying vec3 vP;
void main(){ vec2 p=(vP.xy-uMid.xy)/uR; float r=length(p),g=atan(p.x,p.y)-uTurn,f=abs(fract(g/.5235988+.5)-.5)*2.; float d=(texture2D(uWheel,vec2(f,r/1.2)).r-.5)*.1; vec4 n=texture2D(uUneven,vP.xy*.045);
 vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s); vec3 sky=vec3(.006,.020,.085)*(.3+.7*uLit)+uLit*(vec3(.05,.17,.55)*exp(-sun*2.2)+vec3(1.,.75,.45)*exp(-sun*16.)*1.2);
 float e=max(fwidth(d),.0008),hole=(1.-ss(-e,e,d))*(1.-ss(1.0,1.02,r));
 // stone: a hollow moulding round each opening catches the light
 vec2 to=vec2(dFdx(d),dFdy(d)); float inner=1.-ss(1.,1.03,r),edge=exp(-sq(d/.007))*.8+exp(-max(d,0.)/.018)*.25; vec3 wall=vec3(.010,.015,.030)*(.4+.9*n.r)*(uMoon*.6+uLit);
 wall+=vec3(.10,.19,.46)*edge*inner*(.06*uMoon+uLit*(.15+exp(-sun*1.6)))*(.6+.8*n.g);
 float ring=exp(-sq((r-1.065)/.018))+.6*exp(-sq((r-1.13)/.014)); wall+=vec3(.018,.032,.080)*ring*(.3+uLit)*(.5+n.r);
 // blind arches at its foot
 float x=(fract(vP.x/3.2+.5)-.5)*3.2,y=vP.y-4.2,arch=(y>0.?length(vec2(abs(x)+.75,y))-2.0:abs(x)-1.25),low=1.-ss(6.6,6.8,vP.y); wall*=mix(1.,.35+.65*ss(-.1,.1,arch),low); wall+=vec3(.014,.024,.055)*(.35*uMoon+uLit)*low*exp(-sq((arch-.08)/.09)); wall+=vec3(.012,.02,.045)*(.35*uMoon+uLit)*exp(-sq((vP.y-7.)/.16));
 wall*=exp(-sq(p.x*.55)); gl_FragColor=vec4(mix(wall,sky,hole),1.); }`

export const FLOOR_VERT = /* glsl */`varying vec3 vP; void main(){ vP=vec3(position.x*90.,0.,position.y*45.+45.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const FLOOR_FRAG = BASE + /* glsl */`uniform vec3 uWho,uMid; uniform float uR; varying vec3 vP;
void main(){ vec2 p=vP.xz; float row=floor(p.y/1.15),h=fract(sin(row*17.3)*43.7),col=floor(p.x/1.9+h*3.),q=fract(sin(col*91.7+row*37.1)*437.5); vec2 f=vec2(fract(p.x/1.9+h*3.)-.5,fract(p.y/1.15)-.5)*vec2(1.9,1.15),e=vec2(.95,.575)-abs(f); float w=fwidth(p.y)+.015,gap=ss(0.,w+.03,min(e.x,e.y)),far=ss(.05,.5,w); vec4 n=texture2D(uUneven,p*.11),m=texture2D(uUneven,p*.021);
 float stone=mix((.55+.45*q)*(.55+.9*n.r)*(.9+.3*n.a),.85,far)*mix(gap*.85+.15,.95,far)*(.6+.8*m.r);
 vec2 o=p-uWho.xz; float pool=exp(-dot(o*vec2(.16,.10),o*vec2(.16,.10))); vec3 c=vec3(.0055,.0085,.018)*stone*(.35+.5*uLit)+vec3(.016,.025,.050)*stone*pool*uMoon;
 // the window in the worn stone, as in dark water
 float z=vP.z/max(uEye.y,.1); vec2 g=vec2(p.x-mix(uMid.x,uEye.x,vP.z/max(uEye.z,1.)),0.); c+=vec3(.010,.030,.095)*uLit*exp(-sq(g.x/(9.)))*(.3+.7*n.g)*stone*exp(-vP.z/40.)*1.2;
 // somebody's shadow falls towards us
 float sh=exp(-sq(o.x/.33)-sq((o.y-.10)/.25))+.6*exp(-sq((o.x+.15*o.y)/(.26+.05*max(o.y,0.))))*ss(-.1,.2,o.y)*(1.-ss(.6,2.6,o.y)); gl_FragColor=vec4(c*(1.-.75*sat(sh)),1.); }`

export const PATCH_VERT = BASE + POSE + /* glsl */`varying vec2 vUv; varying vec4 vA; varying vec2 vF; void main(){ vec3 c=cell(); vec2 l=position.xy; vec3 P=down(pose(vec2(l.x*c.y*a.w,mix(c.x,b.x,step(a.w,.9))+l.y*c.z*a.w),0.)); vUv=(vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5; vA=a; vF=P.xz; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PATCH_FRAG = BASE + GLASS + /* glsl */`uniform float uPatch,uWarm; varying vec2 vUv,vF; varying vec4 vA;
void main(){ vec4 t=texture2D(uPanes,vUv,2.2); float in1=ss(.42,.80,t.r),odd=mod(floor(vA.z*16.),2.); float n=texture2D(uUneven,vF*.05+uTime*.004).r; vec3 c=dye(fract(t.b+vA.z),max(t.a*mix(odd,1.,step(.5,abs(vA.y-2.))),step(vA.w,.9)*.5),.45+.4*n)*(.35+.65*t.g); gl_FragColor=vec4(c*in1*uPatch*(.6+.8*n),0.); }`

export const PANE_VERT = BASE + POSE + /* glsl */`varying vec3 vL; varying vec4 vA; varying vec3 vP; void main(){ vec3 c=cell(); float mid=mix(c.x,b.x,step(a.w,.9)); vec2 l=position.xy; vec3 P; 
 if(position.z>1.5){ vec2 q=vec2(l.x,l.y-c.x)*a.w; P=pose(vec2(q.x,mid+q.y),-(position.z-2.)*.045*min(loose()*3.,1.)); vL=vec3(l,position.z-1.); } else { P=pose(vec2(l.x*c.y*a.w,mid+l.y*c.z*a.w),0.); vL=vec3((vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5,0.); }
 vA=a; vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PANE_FRAG = BASE + GLASS + /* glsl */`uniform float uR,uRun; uniform vec4 uOpens; varying vec3 vL,vP; varying vec4 vA;
void main(){ vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s),glow=.22+.95*exp(-sun*1.5),seen=uLit; 
 if(vL.z>.5){ float k=vL.z-1.; float run=exp(-sq(fract(atan(vL.x,vL.y-.6)*.159+vA.z-uRun)-.5)*40.); vec3 c=vec3(.10,.34,.95)*(.35+1.1*run)*glow; c=mix(c,vec3(.9,.10,.07)*(.3+run)*glow,step(.5,vA.y)*step(vA.y,1.5)*.8); gl_FragColor=vec4(c*(1.-k)*(1.-k)*seen*1.3,(1.-k*.9)*.9*sat(uOpens.z*6.)); return; }
 vec4 t=texture2D(uPanes,vL.xy); vec4 n=texture2D(uUneven,vL.xy*1.7+vA.z*vec2(3.1,5.3)),m=texture2D(uUneven,vL.xy*5.+vA.z*vec2(7.1,1.3)); float d=(t.r-.5)*.1,e=max(fwidth(d),.0006),a=ss(-e*.3,e*1.4,d); 
 float odd=mod(floor(vA.z*16.),2.),kind=max(t.a*mix(odd,1.,step(.5,abs(vA.y-2.))),step(vA.w,.9)*.5),tone=fract(t.b+vA.z),l=t.g*.03;
 float lead=ss(.0035,.0035+max(e*1.5,.002),l),thin=sat(.15+.55*n.g+.45*n.r+.35*(m.g-.5)+.25*exp(-l/.006)); 
 vec3 c=dye(tone,kind,thin)*(.75+.5*m.r)+vec3(.10,.25,.55)*m.b*.35*tone; c*=lead; c=c*glow*seen*1.25+vec3(.25,.55,1.)*exp(-sq((d-.0035)/.0022))*seen*glow*(.25+.8*sat(uOpens.z));
 c+=vec3(.0015,.004,.014)*lead*uMoon; gl_FragColor=vec4(c*a,a*.95); }`

// Light in the air: a broad soft band from each great petal to its patch on the floor
export const BEAM_VERT = BASE + POSE + /* glsl */`uniform float uWide; varying vec2 v; varying vec4 vA; varying vec2 vF; void main(){ vec3 c=cell(),A=pose(vec2(0.,c.x+.03),0.),B=down(A); float k=position.y*.5+.5; vec3 P=mix(A,B,k*1.04),x=normalize(cross(B-A,uEye-P)); P+=x*position.x*uWide*uR*b.w; v=vec2(position.x,k); vA=a; vF=vec2(length(B-A),0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const BEAM_FRAG = BASE + GLASS + /* glsl */`uniform float uBeam; varying vec2 v; varying vec4 vA;
void main(){ float x=1.-v.x*v.x,body=x*x,n=texture2D(uUneven,vec2(v.x*.11+vA.z*3.7,v.y*.10-uTime*.003)).r,s=texture2D(uUneven,vec2(v.x*.16+vA.z*5.1,v.y*.02+uTime*.002)).g,dust=texture2D(uUneven,vec2(v.x*.5+vA.z,v.y*1.9-uTime*.01)).a;
 float along=ss(.04,.40,v.y)*(1.-ss(.90,1.,v.y)); vec3 c=vA.y<.5?vec3(.75,.48,.22):vA.w>1.5?vec3(.62,.035,.05):mix(vec3(.025,.11,.50),vec3(.05,.20,.62),fract(vA.z*7.)); gl_FragColor=vec4(c*body*along*uBeam*(.35+.6*n+.6*s)*(.88+.24*dust),0.); }`

export const DUST_VERT = BASE + POSE + /* glsl */`uniform float uWide,uTall,uDust; attribute vec4 c; varying vec2 v; varying vec3 vC; void main(){ vec3 m=cell(),A=pose(vec2(0.,m.x+.03),0.),B=down(A); float k=fract(c.x+uTime*.006*(1.+c.w)); vec3 P=mix(A,B,.12+.86*k); P+=uR*.13*vec3(c.y+.1*sin(uTime*.21+c.w*40.),.3*c.z+.06*sin(uTime*.3+c.x*50.),c.z); v=position.xy; 
 float s=.055*(.5+c.w); vec4 q=viewMatrix*vec4(P,1.); float pix=-q.z*projectionMatrix[1][1]; s=max(s,1.1*-q.z/(projectionMatrix[1][1]*uTall)*1.); vC=(a.w>1.5?vec3(1.,.22,.18):a.y<.5?vec3(1.,.72,.38):vec3(.35,.62,1.))*uDust*(.5+.5*sin(uTime*(.7+c.w)+c.x*90.))*ss(0.,.1,k)*(1.-ss(.9,1.,k)); q.xy+=position.xy*s; gl_Position=projectionMatrix*q; }`
export const DUST_FRAG = /* glsl */`varying vec2 v; varying vec3 vC; void main(){ float r=max(1.-dot(v,v),0.); gl_FragColor=vec4(vC*r*r,0.); }`

// Somebody in a long apron, in metres. uUp 0: sweeps, 1: stands still and looks up
export const WHO_VERT = /* glsl */`uniform vec3 uWho; uniform float uFace; varying vec2 v; void main(){ v=vec2(position.x*1.25,position.y*1.05+.98); vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=vec2(v.x*uFace,v.y); gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = BASE + /* glsl */`uniform float uSweep,uUp,uStride; uniform vec3 uTint; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ float e=max(fwidth(v.y),.002)*1.1; vec2 p=v; float w=uSweep*(1.-uUp),lean=mix(.20+.05*w,.0,uUp); vec2 hip=vec2(0.,.86),neck=hip+vec2(lean,.52),t=neck+vec2(-.01,-.07);
 float skirt=seg(p,hip,vec2(-.03+.02*w,.16),.135,.27); skirt=max(skirt,.07-p.y+.012*sin(p.x*30.)); float body=min(skirt,seg(p,hip+vec2(0.,.03),t,.13,.135));
 float shoe=min(seg(p,vec2(-.12+.03*uStride,.05),vec2(.02+.03*uStride,.04),.045,.035),seg(p,vec2(.08-.03*uStride,.05),vec2(.22-.03*uStride,.04),.045,.035));
 vec2 h1=mix(vec2(.50+.15*w,1.02),vec2(.34,1.10),uUp),h2=mix(vec2(.40+.06*w,.80),vec2(.36,.92),uUp),tip=mix(vec2(.86+.24*w,.13),vec2(.40,.13),uUp),top=h1+(h1-tip)*mix(.42,.35,uUp);
 float stick=seg(p,tip,top,.014,.014); vec2 ax=normalize(tip-h1),o=p-tip; float along=dot(o,ax),side=dot(o,vec2(-ax.y,ax.x)); float brush=max(abs(side+along*w*.25)-(.035+.45*max(along+.06,0.)),max(-along-.08,min(along-.20,-(p.y-.01)+.0)));  brush=max(brush,-p.y+.015);
 float arm=min(min(seg(p,t+vec2(.0,-.02),mix(t,h1,.5)+vec2(-.05,-.13),.075,.065),seg(p,mix(t,h1,.5)+vec2(-.05,-.13),h1,.065,.042)),1.),hand=min(length(p-h1)-.042,length(p-h2)-.040);
 vec2 hc=neck+mix(vec2(.06,.10),vec2(-.02,.12),uUp); float head=length(p-hc)-.105; float scarf=min(max(length(p-hc+mix(vec2(.02,-.012),vec2(.025,.01),uUp))-.125,dot(p-hc,normalize(mix(vec2(1.,-.35),vec2(.75,.66),uUp)))-.035),seg(p,hc+vec2(-.10,-.06),hc+vec2(-.17,-.17),.045,.02));
 // the apron hangs before the skirt
 float apron=max(seg(p,hip+vec2(.07,-.02),vec2(.13+.02*w,.24),.085,.155),skirt+.012); apron=min(apron,max(seg(p,hip+vec2(.06,.0),t+vec2(.07,-.05),.07,.06),body+.01));
 float d=min(min(min(body,shoe),min(stick,brush)),min(min(arm,hand),min(head,scarf))),a=1.-ss(-e,e,d),q,part=body; vec3 c=vec3(.060,.075,.13);
 #define ON(D,C) q=1.-ss(-e,e,D); c=mix(c,C,q); part=mix(part,D,q);
 ON(shoe,vec3(.03,.025,.03)) ON(apron,vec3(.46,.50,.60)) ON(stick,vec3(.24,.16,.10)) ON(brush,vec3(.46,.33,.18)*(.7+.5*sin(side*260.))) ON(head,vec3(.62,.40,.32)) ON(scarf,vec3(.34,.38,.50)) ON(arm,vec3(.55,.035,.045)) ON(hand,vec3(.62,.40,.32))
 vec2 g=vec2(dFdx(part),dFdy(part))/max(fwidth(v.y),1e-4); float rim=sat(1.+part/.05),up=sat(.25+.75*g.y*sign(dFdy(v.y))),fold=.88+.12*sin(p.x*42.+p.y*4.);
 vec3 light=vec3(.11,.16,.30)*(.35+.9*up*rim)+uTint*(.35+1.1*up*(.3+.7*rim)); gl_FragColor=vec4(c*fold*light*a,a); }`
