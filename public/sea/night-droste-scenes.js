// The places without walls: a birch wood that stands in a room, and the inside of a clouded sky.
export const SKIES = `
float trunk(vec2 q,float xc,float r,float id,float side,float w,float z,out vec3 c){
  float bend=.012*sin(q.y*3.+id*9.)+(h1(id+3.)-.5)*.07*(q.y-.2), x=q.x-xc-bend; r*=1.+.20*smoothstep(.0,-.42,q.y)*(1.+.25*sin(q.x*90.))-.10*q.y; float n=x/r;
  // white bark: thin dark strokes across, here and there a dark eye
  float f=fine(30.,w), stroke=noise(vec2(n*1.3+id*7.,q.y*74.+id*31.))*noise(vec2(n*.7+id*3.,q.y*19.)); float dark=smoothstep(.34,.52,stroke)*f; vec2 e=vec2(n,mod(q.y+h1(id)*.5,.31)-.155); float eye=smoothstep(1.,.55,length(vec2(e.x*1.25-.2,e.y*30.+abs(e.x)*.9))); dark=max(dark,eye*.95); dark=max(dark,smoothstep(.15,-.45,q.y+.25*noise(vec2(n*3.,id)))*.75*smoothstep(.35,.6,noise(vec2(n*5.,q.y*22.+id))));
  float lit=clamp(.52-.60*n*side,0.,1.); lit=lit*lit*(.7+.3*noise(vec2(n*6.,q.y*9.+id)))+.05*(1.-n*n); c=mix(vec3(.030,.055,.125),vec3(.62,.74,.95),lit); c*=1.-.90*dark; return cut(abs(x)-r,w+.0008);
}
vec3 birches(){
  vec2 w=W; float aa=px; vec2 o=w-P; float halo=exp(-dot(o*vec2(1.25,.8),o*vec2(1.25,.8))*3.2); vec3 air=mix(vec3(.006,.013,.040),vec3(.050,.110,.240),halo), col=air;
  // the snow on the floor, and the ceiling that it falls from
  float gy=-.42,cy=.93; if(w.y<F.y-.02){ float z=cam+(1.-cam)*(F.y-gy)/(F.y-w.y); if(z<2.6){ vec2 g=vec2(at(z).x,z); float soft=fbm(g*vec2(5.,9.)); float near=exp(-pow(length(vec2(g.x*.9,(z-1.)*1.5)),2.)*5.); float bars=.5+.5*sin(atan(g.x,abs(z-1.25)+.05)*17.+soft*3.); vec3 snow=vec3(.17,.26,.46)*(.08+1.05*near*(.45+.55*bars))*(.55+.8*soft); col=mix(snow,air,smoothstep(1.3,2.6,z)); } }
  if(w.y>F.y+.02){ float z=cam+(1.-cam)*(cy-F.y)/(w.y-F.y); if(z<1.9){ vec2 g=vec2(at(z).x,z); vec2 m=abs(fract(g*vec2(3.2,3.6)+.5)-.5); float coffer=max(m.x,m.y); float line=smoothstep(.36,.38,coffer)-.7*smoothstep(.43,.45,coffer); vec3 plaster=vec3(.040,.062,.115)*(.55+1.1*line)*(.25+1.3*exp(-pow(length(g-vec2(0.,1.1)),2.)*4.)); col=mix(plaster,air,smoothstep(1.2,1.9,z)); } }
  vec3 c; float a;
  for(int i=0;i<3;i++){ float z=1.75-.30*float(i); vec2 q=at(z); if(q.y>gy&&q.y<cy){ float cw=.17, id=floor(q.x/cw), xc=(id+.5+.55*(h1(id+float(i)*13.+uSeed)-.5))*cw; a=trunk(q,xc,.019+.011*h1(id+5.),id+float(i)*20.,sign(q.x),wide(z),z,c); col=mix(col,mix(air*1.15,c,.16+.16*float(i)),a); } }
  // the one that carries the picture
  { float z=1.01; vec2 q=at(z); if(q.y>gy&&q.y<cy){ a=trunk(q,.015,.088,4.,-.55,wide(z),z,c); col=mix(col,c*.62,a); } }
  for(int i=0;i<5;i++){ float z=.94-.125*float(i), fi=float(i); vec2 q=at(z); if(q.y<gy||q.y>cy) continue; float sd=sign(q.x), cw=.125+.02*fi, u=(abs(q.x)-.305*z-.03)/cw, id=floor(u); if(id<0.) continue; float k=id+fi*11.+(sd>0.?50.:0.)+uSeed; if(h1(k)<.20+.05*fi&&id>.5) continue;
    float xc=sd*(.305*z+.03+(id+.45+.35*(h1(k+2.)-.5))*cw); a=trunk(q,xc,.026+.014*h1(k+5.),k,sd,wide(z),z,c)*here(z); float far=length(vec2(xc,(z-1.)*.8)); col=mix(col,c*(.10+.95*exp(-far*far*7.)),a); }
  // the snow
  for(int i=0;i<5;i++){ float fi=float(i), z=1.15-.17*fi; if(z<cam+.05) continue; vec2 q=at(z)*(11.-fi)+vec2(.5*sin(uT*.35+fi)+fi*3.3,uT*(.55+.10*fi)); vec2 id=floor(q); float s=h2(id+fi*9.); vec2 e=fract(q)-.5-.3*vec2(sin(s*40.+uT*.8),cos(s*23.)); float rr=wide(z)*(11.-fi); col+=vec3(.55,.70,1.)*step(.52,s)*.55*exp(-dot(e,e)/(.0016+rr*rr*.7))*(.0016/(.0016+rr*rr*.7)+.1)*here(z)*(.35+.9*halo); }
  { float z=.90; vec2 q=at(z)-vec2(-.285+.012*sin(uT*.11),-.40); vec3 k=col; walker(k,q,.125,1.,0.,wide(z)); col=mix(col,k,here(z)); }
  return col;
}
// heaps of cloud, each layer a wreath around the open middle. The picture is their moon
float heap(vec2 p){ float n=0.,a=.56; for(int i=0;i<4;i++){ n+=a*(1.-abs(2.*noise(p)-1.)*.9); p=p*2.07+vec2(3.1,7.7); a*=.48; } return n; }
vec3 clouds(){
  vec2 w=W,o=w-P; float ring=length(o*vec2(1.35,.95)); vec3 col=mix(vec3(.17,.075,.20),vec3(.018,.012,.055),smoothstep(.22,1.0,ring)); col+=vec3(.50,.24,.34)*exp(-max(box(o,uHalf+FW),0.)*9.)*.55;
  { vec2 g=w*34.; vec2 id=floor(g); float s=h2(id); vec2 e=fract(g)-.5-.3*vec2(sin(s*90.),cos(s*70.)); col+=vec3(.9,.8,1.)*step(.90,s)*exp(-dot(e,e)*130./(1.+px*px*1e5))*(.35+.35*sin(uT*(.6+s)+s*60.)); }
  for(int i=0;i<4;i++){ float fi=float(i), z=1.05-.165*fi; if(z<cam+.03) continue; vec2 q=at(z); vec2 c=q-mix(F,P,z)+vec2(0.,0.); float far=length(c*vec2(1.25,1.)); vec2 p=q*(3.1-.25*fi)+vec2(fi*5.3+uSeed+uT*.012*(1.+fi),fi*2.1); float n=heap(p); vec2 dir=-c/max(far,.01);
    float open=(.40-.005*fi)*z+.10*smoothstep(.1,.6,c.y)*z, body=n*.62+(far-open)*1.9-.50+.22*smoothstep(.0,-.5,c.y), a=smoothstep(.0,.16,body)*here(z); float m=heap(p+dir*.20); float lit=clamp(.42+(n-m)*2.3,0.,1.)*exp(-max(far-open*.9,0.)*2.9); float edge=smoothstep(.30,.0,body);
    vec3 sh=mix(vec3(.045,.026,.095),vec3(.020,.014,.055),fi/3.), li=mix(vec3(.86,.42,.50),vec3(.60,.27,.42),fi/3.); vec3 k=sh*(.45+.75*n)+li*lit*(.55+.65*edge); col=mix(col,k,a);
    if(i==1){ // somebody's bed, and the one who has left it
      vec2 b=(at(.89)-vec2(-.275,-.345))/.115; float bw=wide(.89)/.115+.01; vec3 kk=col; float sheet=box(b-vec2(0.,.30),vec2(.74,.10))-.06; float quilt=box(b-vec2(.18,.34+.03*sin(b.x*7.)),vec2(.56,.11))-.07, pil=box(b-vec2(-.55,.48),vec2(.17,.06))-.06; float iron=min(min(abs(length(b-vec2(-.84,.62))-.0)-.05,seg(b,vec2(-.84,.0),vec2(-.84,1.02))-.030),min(seg(b,vec2(.84,.0),vec2(.84,.74))-.030,min(seg(b,vec2(-.84,1.),vec2(-.80,1.))-.05,seg(b,vec2(.84,.74),vec2(.80,.74))-.05)));
      kk=mix(kk,vec3(.018,.010,.035),cut(iron,bw)); kk=mix(kk,vec3(.50,.36,.50)*(.35+.9*smoothstep(.15,.45,b.y)),cut(sheet,bw)); kk=mix(kk,vec3(.95,.72,.78)*(.35+.75*smoothstep(.36,.56,b.y)),cut(pil,bw)); kk=mix(kk,vec3(.36,.15,.30)*(.35+1.1*smoothstep(.2,.5,b.y))*(.85+.15*sin(b.x*23.+b.y*9.)),cut(quilt,bw)); col=mix(col,kk,here(.89));
      float z1=.91; vec2 s=at(z1)-vec2(.285-.010*sin(uT*.13),-.215); kk=col; walker(kk,s,.115,-1.,0.,wide(z1)); col=mix(col,kk,here(z1)); } }
  return col;
}
`
