// The places without walls: a birch wood that stands in a room, and the inside of a clouded sky.
export const BIRCHES = `
float fbm(vec2 p){ float s=0.; for(int i=0;i<32;i++){ ROUNDS(3) s+=(i==0?.56:i==1?.29:.15)*noise(i==0?p:i==1?p*2.03+7.1:p*4.1+3.7); } return s; }
float trunk(vec2 q,float xc,float r,float id,float side,float w,float z,out vec3 c){
  float bend=.022*sin(q.y*3.+id*9.)+(h1(id+3.)-.5)*.07*(q.y-.2), x=q.x-xc-bend; c=vec3(0.); r*=1.+.20*(1.-smoothstep(-.42,.0,q.y))*(1.+.25*sin(q.x*90.))-.10*q.y; float n=x/r; if(abs(x)-r>=w+.0008) return 0.; // beside it there is nothing to reckon
  // white bark: thin dark strokes across, here and there a dark eye
  float f=fine(30.,w), stroke, foot, moss; // five looks at the noise, asked for in one place
  for(int i=0;i<32;i++){ ROUNDS(4) float k=noise(i==0?vec2(n*1.3+id*7.,q.y*120.+id*31.):i==1?vec2(n*.7+id*3.,q.y*23.):i==2?vec2(n*3.,id):vec2(n*5.,q.y*22.+id)); if(i==0) stroke=k; else if(i==1) stroke*=k; else if(i==2) foot=k; else moss=k; }
  float dark=smoothstep(.30,.57,stroke)*f; vec2 e=vec2(n,mod(q.y+h1(id)*.5,.31)-.155); float eye=(1.-smoothstep(.55,1.,length(vec2(e.x*1.25-.2,e.y*44.+abs(e.x)*.9)))); dark=max(dark,eye*.95); dark=max(dark,(1.-smoothstep(-.45,.15,q.y+.25*foot))*.75*smoothstep(.35,.6,moss));
  float lit=clamp(.48-.72*n*side,0.,1.); lit=lit*lit*(.7+.3*foot)+.05*(1.-n*n); c=mix(vec3(.030,.055,.125),vec3(.55,.67,.85),lit); c*=1.-.90*dark; c=mix(c,vec3(.10,.17,.33)*(.35+lit),(1.-smoothstep(-.395,-.345,q.y+.03*n*n+.02*sin(id*5.)))); return cut(abs(x)-r,w+.0008)*smoothstep(-.42,-.395,q.y-.022*(1.-n*n)+.01);
}
vec3 birches(){
  vec2 w=W; float aa=px; vec2 o=w-P; float halo=exp(-dot(o*vec2(1.25,.8),o*vec2(1.25,.8))*3.2); vec3 air=mix(vec3(.009,.017,.045),vec3(.075,.145,.29),halo), col=air;
  // the snow on the floor, and the ceiling that it falls from
  float gy=-.42,cy=.93; if(w.y<F.y-.02){ float z=cam+(1.-cam)*(F.y-gy)/(F.y-w.y); if(z<2.6){ vec2 g=vec2(at(z).x,z); float soft=fbm(g*vec2(5.,9.)); vec2 h=vec2(g.x*.9,(z-1.)*1.5);float near=exp(-dot(h,h)*5.);float bars=.5+.5*sin(g.x*24./max(abs(z-1.25),.2)+soft*3.); vec3 snow=vec3(.13,.21,.40)*(.07+.95*near*(.40+.60*bars))*(.55+.8*soft); col=mix(snow*(1.+1.8*uReturn),air,smoothstep(1.3,2.6,z)); } }
  if(w.y>F.y+.02){ float z=cam+(1.-cam)*(cy-F.y)/(w.y-F.y); if(z<1.9){ vec2 g=vec2(at(z).x,z); vec2 m=abs(fract(g*vec2(3.2,3.6)+.5)-.5); float coffer=max(m.x,m.y); float line=smoothstep(.36,.38,coffer)-.7*smoothstep(.43,.45,coffer); vec3 plaster=vec3(.040,.062,.115)*(.55+1.1*line)*(.16+.75*exp(-dot(g-vec2(0.,1.1),g-vec2(0.,1.1))*4.)); col=mix(plaster,air,smoothstep(1.2,1.9,z)); } }
  vec3 c; float a;
  // the trunks: three far ones, the one that carries the picture, and five rows beside our way; and then the snow, in three sheets
  for(int i=0;i<12;i++){
    if(i>8){ float fi=float(i-9), z=1.15-.17*fi; if(z<cam+.05) continue; vec2 q=at(z)*(11.-fi)+vec2(.5*sin(uT*.35+fi)+fi*3.3,uT*(.55+.10*fi)); vec2 id=floor(q); float s=h2(id+fi*9.); vec2 e=fract(q)-.5-.3*vec2(sin(s*40.+uT*.8),cos(s*23.)); float rr=wide(z)*(11.-fi); col+=vec3(.55,.70,1.)*step(.52,s)*.55*exp(-dot(e,e)/(.0016+rr*rr*.7))*(.0016/(.0016+rr*rr*.7)+.1)*here(z)*(.35+.9*halo); continue; }
    float fi=float(i<4?i:i-4), z=i<3?1.75-.30*fi:i<4?1.01:.94-.125*fi, xc=.015,r=.070,id=4.,sd=-.55; vec2 q=at(z); if(q.y<=gy||q.y>=cy) continue;
    if(i<3){ float cw=.17, n=floor(q.x/cw); xc=(n+.5+.55*(h1(n+fi*13.+uSeed)-.5))*cw; r=.019+.011*h1(n+5.); id=n+fi*20.; sd=sign(q.x); }
    else if(i>3){ sd=sign(q.x); float cw=.125+.02*fi, u=(abs(q.x)-.305*z-.03)/cw, n=floor(u); if(n<0.) continue; id=n+fi*11.+(sd>0.?50.:0.)+uSeed; if(h1(id)<.20+.05*fi&&n>.5) continue; xc=sd*(.305*z+.03+(n+.45+.35*(h1(id+2.)-.5))*cw); r=.026+.014*h1(id+5.); }
    a=trunk(q,xc,r,id,sd,wide(z),z,c); if(a<=0.) continue;
    if(i<3) col=mix(col,mix(air*1.15,c*(1.+.65*uReturn),.16+.16*fi),a); else if(i<4) col=mix(col,mix(vec3(.018,.034,.080),c*.55,smoothstep(-.1,.6,q.y)),a*smoothstep(-.43,-.30,q.y)); else { a*=here(z); float far=length(vec2(xc,(z-1.)*.8)); col=mix(col,c*(.10+.95*exp(-far*far*7.))*(1.+1.4*uReturn),a); } }
  { float coming=uAct*step(5.5,lev)*step(lev,6.5),z=mix(mix(.68,1.04,uJourney),.58,coming);float x=mix(mix(-.30,-.09,uJourney),-.17,coming);stand(at(z)-vec2(x,-.40),.165,1.,max(smoothstep(.7,1.,uJourney),smoothstep(.51,.77,cam)),wide(z),here(z)); }
  return col;
}`
export const CLOUDS = `
// heaps of cloud: every heap is made of round heads, and every head of smaller ones, each lit from the side of the picture, which is their moon
float heads(vec2 p,out vec2 n){ vec2 id=floor(p),f=fract(p); float sum=0.,top=0.; n=vec2(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); float s=h2(id+o); vec2 d=f-o-.5-.36*(vec2(s,fract(s*57.3))*2.-1.); float r=.66+.26*fract(s*91.7), h=r-length(d), k=exp(h*11.); sum+=k; top+=h*k; n+=d/r*k; } n/=sum; return top/sum; }
vec3 clouds(){
  vec2 w=W,o=w-P; float ring=length(o*vec2(1.35,.95)); vec3 col=mix(vec3(.105,.050,.135),vec3(.012,.009,.042),smoothstep(.25,.95,ring)); col+=vec3(.55,.26,.34)*exp(-max(box(o,uHalf+FW),0.)*11.)*.42;
  { vec2 g=w*34.; vec2 id=floor(g); float s=h2(id); vec2 e=fract(g)-.5-.3*vec2(sin(s*90.),cos(s*70.)); col+=vec3(.9,.8,1.)*step(.88,s)*exp(-dot(e,e)*130./(1.+px*px*1e5))*(.35+.35*sin(uT*(.6+s)+s*60.)); }
  for(int i=0;i<4;i++){ float fi=float(i), z=1.05-.165*fi; if(z>cam+.03){ vec2 q=at(z), c=q-mix(F,P,z); float far=length(c*vec2(1.18,1.)); float slow=uT*(.006+.005*fi);
    vec2 p=q*(4.3-.55*fi)+vec2(fi*5.3+uSeed+slow,fi*2.1), ns,b=(at(.89)-vec2(-.258,-.330))/.155,nz; float puff,thick,hz; bool bed=i==1&&cam<.84; for(int j=0;j<4;j++){ if(j==3&&!bed) break; vec2 n; float h=heads(j==0?p:j==1?p*2.6+3.3-slow:j==2?p*6.3+1.7:b*vec2(1.7,2.2)+vec2(3.,uT*.02),n); if(j==0){ puff=h*.155; thick=h*.9; ns=n*1.25; } else if(j==1){ puff+=h*.062; thick+=.25*h; ns+=n*.60; } else if(j==2){ puff+=h*.022*fine(40.,px); ns+=n*.26; } else { hz=h; nz=n; } } // the last are the heaps that the bed stands in. Summed at once: kept apart, they were more than a phone has room for, and it went to its memory for them
    float open=(.435+.155*fi)*z, body=puff+(far-open)*.95-.045+.10*(1.-smoothstep(-.5,-.1,c.y))*step(fi,1.5), a=smoothstep(.0,.010+wide(z),body)*here(z);
    vec3 nn=normalize(vec3(ns,.60)), light=normalize(vec3(-c/max(far,.01),.10)); float lit=max(dot(nn,light),0.), fall=exp(-max(far-open+.10,0.)*(3.4-.3*fi))*(1.-.17*fi), deep=clamp(thick+.15,0.,1.);
    vec3 k=mix(vec3(.016,.010,.044),vec3(.085,.040,.120),deep*(.35+.65*fall)); k+=vec3(.98,.47,.46)*lit*lit*fall*.95+vec3(1.,.55,.48)*.30*(1.-smoothstep(.0,.030,body))*fall; col=mix(col,k,a);
      if(bed){ // somebody's bed, and the one who has left it
      float bw=wide(.89)/.155+.01; vec3 kk=col; float sheet=box(b-vec2(0.,.34),vec2(.74,.15))-.06; float quilt=box(b-vec2(.20,.37+.035*sin(b.x*7.)),vec2(.54,.17))-.08, pil=box(b-vec2(-.54,.60),vec2(.17,.07))-.07; float iron=min(min(seg(b,vec2(-.84,.0),vec2(-.84,1.02))-.030,seg(b,vec2(.84,.0),vec2(.84,.74))-.030),min(length(b-vec2(-.84,1.05))-.06,length(b-vec2(.84,.77))-.06));
      iron=min(iron,min(abs(length((b-vec2(-.84,.62))*vec2(3.,1.))-.26)-.03,seg(b,vec2(-.84,.2),vec2(.84,.2))-.03)); kk=mix(kk,vec3(.014,.008,.030),cut(iron,bw)); kk=mix(kk,vec3(.60,.42,.52)*(.25+.9*smoothstep(.15,.45,b.y)),cut(sheet,bw)); kk=mix(kk,vec3(1.1,.80,.80)*(.35+.75*smoothstep(.42,.70,b.y)),cut(pil,bw)); float fold=noise(vec2(b.x*5.+b.y*2.,b.y*3.)), moon=smoothstep(-.9,.9,b.x)*.6+.4; kk=mix(kk,vec3(.46,.11,.17)*(.16+1.5*smoothstep(.18,.62,b.y)*moon)*(.55+.9*fold),cut(quilt,bw)); kk+=vec3(1.,.55,.5)*.35*exp(-abs(quilt)/.03)*smoothstep(.45,.6,b.y)*moon; { float low=b.y-.02-.30*hz-.10*noise(b*5.); kk=mix(kk,mix(vec3(.05,.024,.085),vec3(.62,.30,.36),clamp(.25+nz.y*.5+nz.x*.3,0.,1.)),(1.-smoothstep(-.06,.10,low))*(1.-smoothstep(.8,1.35,abs(b.x)))*smoothstep(-.75,-.25,b.y)); } col=mix(col,kk,here(.89));
      float z1=.91; vec2 s=at(z1)-vec2(.290-.010*sin(uT*.13),-.235); kk=col; walker(kk,s,.120,-1.,smoothstep(.4,.7,cam),wide(z1)); col=mix(col,kk,here(z1)); } } }
  return col;
}
`
