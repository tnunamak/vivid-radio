// The paper, what stands on it, and the person.
import {SQUARE} from "./night-ink-flow.js"
// A cloud that repeats: r fibres, g slow cloud, b fine grain, a hairs of a brush
export const GRAIN = `varying vec2 v;
float ha(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float no(vec2 p,vec2 m,float s){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,m)+s,b=mod(i+1.,m)+s; return mix(mix(ha(a),ha(vec2(b.x,a.y)),f.x),mix(ha(vec2(a.x,b.y)),ha(b),f.x),f.y); }
float fb(float m,float s){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*no(v*m,vec2(m),s+float(i)*17.); m*=2.; a*=.5; } return r/.97; }
void main(){ vec2 w=v+.01*vec2(no(v*9.,vec2(9.),3.),no(v*9.,vec2(9.),6.)); float fib=.5*no(w*vec2(18.,120.),vec2(18.,120.),5.)+.5*no(w.yx*vec2(14.,90.),vec2(14.,90.),9.); float hair=.55*no(v*vec2(48.,5.),vec2(48.,5.),21.)+.45*no(v*vec2(110.,9.),vec2(110.,9.),27.);
 gl_FragColor=vec4(fib,clamp((fb(5.,11.)-.5)*1.7+.5,0.,1.),no(v*128.,vec2(128.),40.),hair); }`
// Keep the oval behind the scroll and move only the image on it. At the
// handoff it samples the same region of paper as the full-screen view.
export const PAPER_VERT = `varying vec2 v; uniform float uPaperMode,uAlign;
void main(){
 if(uPaperMode>.5){
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   v=mix((uv-.5)*1.1+.5,gl_Position.xy/(2.*max(.01,gl_Position.w))+.5,uAlign);
 }else{v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
}`
export const PAPER_FRAG = `varying vec2 v; uniform sampler2D tI,tDrawn,tV,tGrain; uniform vec4 uView,uLamp; uniform vec2 uLow,uSize; uniform float uSim,uGreat,uWarp,uDawn,uRise,uPaperMode,uRoom,uOut,uIris; uniform vec4 uDisc,uMan;
void main(){ vec2 w=uView.xy+(v*2.-1.)*uView.zw, q=(w-uLow)/uSize; vec4 n=texture2D(tGrain,w*.55), m=texture2D(tGrain,w*2.3+.3);
 // evening on the paper: clear above, blue shade below, one warm pool round the lantern
 float up=smoothstep(.22,.78,v.y), side=abs(v.x-.5)*2.; vec3 dusk=mix(vec3(.042,.036,.046),vec3(.36,.295,.225),up)*(1.-.30*side*side*up); dusk=mix(dusk,dusk*1.35+vec3(.05,.02,.0),uGreat*up);
 vec2 l=w-uLamp.xy; l.y*=l.y<0.?2.1:1.; float pool=uLamp.z*exp(-dot(l,l)/uLamp.w); vec2 z=w-uMan.xy; z.y+=z.x*.16; pool*=1.-.85*smoothstep(.02,.12,z.x)*exp(-abs(z.y+.012)/(.02+.10*max(z.x,0.)))*exp(-max(z.x,0.)*1.6); vec3 c=dusk+pool*vec3(.50,.30,.13);
 c*=.94+.07*(n.r-.5)+.06*(m.r-.5)+.20*(n.g-.5)+.05*(m.b-.5);
 // the land: washes of old ink, ridge behind ridge, that stand up out of the sheet when we are far enough away to see them
 for(int i=0;i<3;i++){ float f=float(i), x=w.x*(.20+.05*f)+f*.37, h=mix(-.02-.06*f,.30-.20*f+(.17-.03*f)*(texture2D(tGrain,vec2(x,.13+f*.3)).g*2.-1.)+.05*(texture2D(tGrain,vec2(x*4.,.6+f*.1)).g-.5)+.10*smoothstep(.25,1.,abs(w.x-.15)),uRise), d=h-w.y, e=uView.w*.003;
  float a=smoothstep(-e,e,d)*(.20+.80*exp(-max(d,0.)*(5.-f))); c=mix(c,vec3(.085,.080,.095)*(1.-.26*f),a*(.34+.17*f)*smoothstep(0.,.45,uRise)); }
 vec2 in2=step(0.,q)*step(q,vec2(1.)); float inside=in2.x*in2.y; vec2 flow=uSim*texture2D(tV,q).xy; vec4 D=texture2D(tDrawn,q-flow*uWarp)*inside; vec4 I=texture2D(tI,q)*inside*uSim;
 float th=.14*(m.g-.5)+.10*(m.b-.5), red, wash, ink;
 if(uSim>.5){ float e=max(fwidth(I.b),.02); red=smoothstep(.5-e,.5+e,I.b+th*.5); e=max(fwidth(I.g),.02); wash=smoothstep(.30-e,.30+e,I.g+.22*(n.g-.5)); e=max(fwidth(I.r),.03); ink=smoothstep(.5-e,.5+e,I.r+th*.6)*(1.-D.g); }
 else { red=1.-smoothstep(-.004,.004,length(w-uDisc.xy)-uDisc.z*(1.+.05*(n.g-.5))); wash=0.; ink=0.; }
 vec3 sun=vec3(.50,.036,.020)*(.90+.40*(n.g-.5)+.20*(texture2D(tGrain,vec2(length(w-uDisc.xy)*.9,atan(w.y-uDisc.y,w.x-uDisc.x+1e-5)*.159155)).a-.5))*(.70+.30*up); c=mix(c,sun,red*.97);
 c=mix(c,c*vec3(.50,.55,.66),wash*.55); 
 vec3 black=vec3(.0070,.0072,.0105)*(1.+1.2*m.g); c=mix(c,black,ink*.97); c=mix(c,mix(vec3(.046,.046,.058),black,smoothstep(.30,1.,D.r/max(.01,D.b))),D.b);
 float alpha=mix(uRoom*(1.-smoothstep(1.6,1.9,length(v*2.-1.)+1.9*uIris)),uOut,step(.5,uPaperMode));gl_FragColor=vec4(c*uDawn*alpha,alpha);if(alpha<.002)discard; }`
export const MAN_VERT = `uniform vec4 uView,uMan,uWindow;uniform float uPaperMode,uAlign; varying vec2 p; void main(){ p=vec2(position.x*1.7+.35,position.y*1.25+1.05); vec2 w=uMan.xy+p*uMan.z; vec2 q=(w-uView.xy)/uView.zw;if(uPaperMode>.5){
 gl_Position=projectionMatrix*viewMatrix*vec4(uWindow.xy+q*uWindow.zw,26.32,1.);
 gl_Position.xy=mix(gl_Position.xy,q*gl_Position.w,uAlign);
}else gl_Position=vec4(q,0.,1.); }`
// uMan: where the knees are, size, 0 kneels 1 stands. uTip: where the brush touches, in the person's own measure. uTurn: how far the head is laid back
export const MAN_FRAG = `varying vec2 p; uniform vec4 uMan; uniform vec2 uTip; uniform float uTurn,uGlow,uPaperMode,uRoom,uOut,uDawn;
float seg(vec2 q,vec2 a,vec2 b,float r,float s){ vec2 d=b-a; float h=clamp(dot(q-a,d)/dot(d,d),0.,1.); return length(q-a-d*h)-mix(r,s,h); }
float both(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
void main(){ float up=uMan.w; vec2 sh=mix(vec2(.03,.50),vec2(.0,.74),up), hip=mix(vec2(-.10,.17),vec2(-.02,.40),up), knee=mix(vec2(.20,.08),vec2(.02,.05),up), toe=mix(vec2(-.24,.05),vec2(-.06,.05),up), head=sh+mix(vec2(.055,.17),vec2(.01,.17),uTurn), hand=mix(vec2(.30,.44),vec2(.20,.58),up);
 float b=both(seg(p,hip,sh,.155,.085),seg(p,hip,knee,.13,.085),.07); b=both(b,seg(p,hip,toe,.11,.055),.05); b=both(b,seg(p,sh+vec2(.0,-.02),hand,.060,.034),.03); b=max(b,-p.y); float h=length(p-head)-.072; b=both(b,h,.02);
 vec2 a=vec2(cos(uTurn*.75-.12),sin(uTurn*.75-.12)),k=p-head-vec2(0.,.035); k=vec2(dot(k,a),dot(k,vec2(-a.y,a.x))); float hat=max(abs(k.x)*.52+k.y-.125,-k.y-.004); b=min(b,hat);
 vec2 d=normalize(uTip-hand+1e-4), butt=hand-d*.42; float rod=seg(p,butt,uTip-d*.10,.012,.014), t=dot(p-uTip,d), hair=max(abs(dot(p-uTip,vec2(-d.y,d.x)))-.040*(1.-smoothstep(-.09,0.,t))*(1.-smoothstep(.10,.17,-t)),max(t,-t-.17)); b=min(b,min(rod,hair));
 float e=max(fwidth(b),.002), al=1.-smoothstep(-e,e,b); vec2 nn=vec2(dFdx(b),dFdy(b)); nn/=length(nn)+1e-5; float lit=uGlow*exp(-max(0.,p.x+.34)*2.2)*smoothstep(-.035,0.,b)*max(0.,dot(nn,(vec2(-.37,.115)-p)/(length(vec2(-.37,.115)-p)+1e-4))); vec3 c=vec3(.010,.011,.022)+vec3(.50,.26,.09)*lit;
 vec2 z=p-vec2(-.37,.115); float lamp=length(max(abs(z)-vec2(.050-4.*z.y*z.y,.078),0.))-.036, la=1.-smoothstep(-e,e,lamp); vec3 f=vec3(2.6,1.45,.55)*uGlow*(1.-.45*smoothstep(.0,.10,abs(z.y))); f=mix(f,vec3(.05,.03,.02),max(smoothstep(.092,.098,abs(z.y)),.5*(1.-smoothstep(.004,.010,abs(abs(z.y)-.034)))));
 c=mix(c,f,la); al=max(al,la); if(al<.004) discard; al*=mix(uRoom,uOut,step(.5,uPaperMode));gl_FragColor=vec4(c*al*uDawn,al); }`
