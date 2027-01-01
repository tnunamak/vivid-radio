// The places with walls: the first wall under its lamp, the theatre, and the stairwell that we look down into.
export const WALL = `
// Bottle green damask, a brass lamp over the frame; the one with the lantern stands here only when we come back
vec3 wall(){
  vec2 w=W; float aa=px; vec2 lamp=vec2(0.,.735), off=w-lamp; float pulse=uLamp*(1.+.05*uKick+.02*sin(uT*2.3)+.014*sin(uT*7.1));
  // the light falls down over the picture and a little up, a soft shell on the wall
  float r=length(off*vec2(1.,.62)), pool=1./(1.+r*r*9.5), shell=(1.-smoothstep(-.3,1.1,abs(off.x)-.55*max(-off.y,0.)-.16)); pool*=.22+.78*shell; pool+=.20*exp(-dot(off,off)*16.);
  vec2 cell=vec2(.118,.198), c=w/cell; c.x+=.5; float row=floor(c.y); c.x+=.5*mod(row,2.); vec2 e=(fract(c)-.5)*cell; float f=fine(40.,aa), s1=aa+.0011;
  // the silk: an ogee net of two threads, and in every eye of it a palm leaf of seven fingers over a small bow
  vec2 g=e+vec2(0.,.040); float ang=atan(e.x,g.y), rr=length(g), fing=ang*2.9, palm=(rr-.094*pow(max(cos(ang*.72),0.),1.6)*(.56+.44*pow(abs(cos(fing)),.8)))*.7, core=abs(fract(fing/3.14159+.5)-.5)*rr*1.1-.0012;
  float wave=.0295*cos(w.y/cell.y*3.14159*2.), net=abs(abs(e.x)-.0295-wave*(1.))-.0016, bow=abs(length(vec2(abs(e.x)-.016,e.y+.052))-.0120)-.0022;
  float silk=max(cut(palm,s1)*(1.-.7*cut(core,s1)*smoothstep(.012,.02,rr)),max(.8*cut(net,s1),cut(bow,s1))); silk=mix(.28,silk,f);
  // the silk's weave, where it is worn, and under the rail the grain of the wood and the sheen of the floor at z
  float rail=w.y+.66, z=cam+(1.-cam)*(F.y+.845)/max(F.y-w.y,.01); vec2 fl=vec2(at(min(z,1.)).x,z); float weave, worn, grain=0., board=0., sheen=0.;
  for(int i=0;i<32;i++){ ROUNDS(rail<aa?5:2) float k=noise(i==0?vec2(w.x*210.,w.y*11.):i==1?w*3.1+4.:i==2?vec2(w.x*50.,w.y*4.):vec2(fl.x*60.,fl.y*(i==3?9.:14.))); if(i==0) weave=k; else if(i==1) worn=k; else if(i==2) grain=k; else if(i==3) board=k; else sheen=k; }
  weave=.88+.24*weave*fine(210.,aa); worn=.82+.36*worn;
  vec3 cloth=mix(vec3(.022,.050,.040),vec3(.052,.094,.062),silk)*weave*worn; vec3 col=cloth*(.13+3.0*pool*pulse)*mix(vec3(.70,.95,1.02),vec3(1.55,1.,.52),clamp(pool*1.25,0.,1.));
  // a rail, and dark wood under it
  if(rail<aa){ vec3 wood=vec3(.030,.017,.010)*(.5+.7*grain)*(.5+2.5*pool); vec2 pane=vec2(mod(w.x+.14,.28)-.14,w.y+1.0); float field=box(pane,vec2(.105,.25)); wood*=1.+.9*exp(-abs(field)/.006)*sign(-pane.y+.01);
  wood=mix(wood,vec3(.040,.021,.011)*(.25+1.5*pool)*(.6+.6*board)*(.45+.55*smoothstep(.0,.06,abs(fract(fl.x*7.)-.5)))*(.5+.5*smoothstep(.0,.03,1.-z))+(vec3(.085,.048,.022)*exp(-fl.x*fl.x*16.)+vec3(-.014,.020,.034)*exp(-fl.x*fl.x*60.))*smoothstep(.25,.95,z)*(.35+.9*sheen)*pulse,(1.-smoothstep(-aa,aa,w.y+.845))); col=mix(wood,col,smoothstep(-aa,aa,rail)); } col+=vec3(.22,.12,.05)*pool*exp(-abs(rail-.012)/.006)*1.3; col*=1.-.55*(1.-smoothstep(.0,.03,-rail))*step(rail,0.);
  // the lamp: a half tube of brass on a bent arm, and the light under it
  vec2 l=at(.965)-vec2(0.,.732); float la=wide(.965), tube=max(box(l,vec2(.125,.010))-.008,-(l.y+.012)), arm=abs(length(l-vec2(0.,-.016))-.034)-.0035; arm=max(arm,-l.y);
  col=mix(col,vec3(.30,.17,.05)*(.3+1.1*smoothstep(-.01,.018,l.y)),cut(min(tube,arm),la+.0008)); col+=vec3(3.6,2.0,.82)*pulse*cut(box(l+vec2(0.,.013),vec2(.112,.0012))-.002,la+.0015);
  col+=vec3(1.,.55,.2)*pulse*.34*exp(-abs(l.y+.014)*34.)*(1.-smoothstep(.06,.20,abs(l.x)));
  // dust that drifts through the light
  for(int i=0;i<32;i++){ ROUNDS(2) float z=.86-.2*float(i); vec2 g=(at(z)+vec2(.006*sin(uT*.4),-uT*.006*(1.+float(i))))*13.; vec2 id=floor(g); float s=h2(id+float(i)*17.); vec2 o=fract(g)-.5-.35*vec2(sin(uT*.31+s*40.),cos(uT*.23+s*70.)); col+=AMBER*step(.74,s)*exp(-dot(o,o)*900.)*pool*.9*here(z)*(.4+.6*sin(uT*.7+s*50.)); }
  if(lev>uHere+.5){ float z=.93; vec2 q=at(z)-vec2(.305,-.775); col=mix(col,col*.35,cut(length(q*vec2(1.,3.5))-.07,.03)); stand(q,.265,-1.,uTurn,wide(z),1.); }
  return col;
}`
export const THEATRE = `
// An empty theatre. The picture is what is being played; only the footlights burn
vec3 theatre(){
  vec2 w=W; float aa=px; float foot=-.245; vec3 col=vec3(.016,.004,.006); float up=max(w.y-foot,0.);
  // the curtain, drawn aside, lit from below
  float sidex=abs(w.x), hem=.305+.030*cos(w.y*5.)+.05*(1.-smoothstep(-.2,.35,w.y)), sway=.010*sin(uT*.6+w.y*4.);
  float ph=(sidex+sway*(1.-smoothstep(-.2,.7,w.y)))*(74.-10.*w.y)+sin(w.y*6.+sign(w.x))*.5, fold=mix(.5,.5+.5*sin(ph),fine(13.,aa)), crease=mix(.5,.5+.5*sin(ph+1.1),fine(13.,aa));
  float glow=exp(-up*1.75); vec3 velvet=vec3(.62,.035,.040)*(.05+.95*fold*fold)*(.10+.95*glow)+vec3(1.,.28,.10)*pow(max(crease,0.),9.)*glow*.34;
  col=mix(col,velvet,smoothstep(hem-aa,hem+aa,sidex)*step(foot,w.y));
  // three swags over it
  for(int i=0;i<32;i++){ ROUNDS(2) float o=float(i), sp=.31, sx=(mod(w.x+.5*o*sp+.5*sp,sp)-.5*sp)/(.5*sp), sag=1.-sx*sx, hemy=.845-.055*o-.135*sag, top=1.06, t=(w.y-hemy)/(top-hemy); if(t<-.05) continue;
    float pl=pow(max(t,0.),.62)*6.2+.25*sin(sx*3.+o), ridge=mix(.45,.5+.5*cos(pl*6.2832),fine(70.,aa)), m=smoothstep(-aa,aa,w.y-hemy); vec3 sw=vec3(.56,.030,.036)*(.07+.93*ridge*ridge)*(.20+.62*exp(-max(w.y-hemy,0.)*6.))*(.55+.45*sag);
    col*=1.-.55*smoothstep(-.05,.0,w.y-hemy)*(1.-m); col=mix(col,sw,m); float fr=w.y-hemy; col=mix(col,vec3(.85,.44,.13)*(.28+.30*sag)*(.5+.5*mix(.5,.5+.5*sin(w.x*520.),fine(83.,aa))),cut(abs(fr+.004)-.009,aa)); }
  // the tiers along both sides, a small lamp at every box
  float X=.415; float zs=cam+(1.-cam)*X/max(abs(w.x),.0001); if(zs<1.&&zs>cam){ float y=at(zs).y, t=(y+.18)/.27, b=fract(t), n=floor(t), bay=zs*11.; vec3 c=vec3(.050,.010,.010)*(.3+.7*smoothstep(.3,1.,zs)); float front=smoothstep(.0,.03,b)*(1.-smoothstep(.33,.36,b));
    c=mix(c*.25,vec3(.30,.085,.045)*(.35+.65*pow(abs(sin(bay*3.1416)),.5))*smoothstep(.25,1.,zs),front); c+=vec3(.9,.5,.17)*.30*exp(-abs(b-.35)/.02)*smoothstep(.3,1.,zs); vec2 o=vec2((fract(bay)-.5)*.09,(b-.43)*.27); c+=vec3(1.9,.95,.34)*exp(-dot(o,o)*9000.)+AMBER*.12*exp(-dot(o,o)*420.); if(n<-.5||n>3.5) c*=.25; col=mix(col,c*here(zs),(1.-smoothstep(.985,1.,zs))); }
  // the edge of the stage, with its row of lights
  float fl=w.y-foot; vec2 s=vec2(mod(w.x+.0275,.055)-.0275,fl+.012); if(fl<0.) col=mix(vec3(.11,.045,.018)*exp(fl*9.),col*.0+vec3(.004,.001,.002),(1.-smoothstep(-.055,-.02,fl)));
  col+=vec3(2.6,1.35,.50)*exp(-dot(s,s)*9000./(1.+aa*aa*9000.))*(1.+.35*uKick)*step(abs(w.x),.42)+vec3(1.,.42,.14)*.30*exp(-abs(fl)*26.)*(1.-smoothstep(.30,.50,sidex));
  // rows and rows of empty seats, from the stage to us
  float near=0.; vec3 seat=vec3(0.);
  for(int i=0;i<10;i++){ float z=.40+.058*float(i); if(z<cam+.02) continue; vec2 q=at(z); float sh=.5*mod(float(i),2.), cell=q.x/.082+sh, id=floor(cell); vec2 e=vec2((fract(cell)-.5)*.082,q.y+.365); if(e.y>.02) continue;
    float gap=abs(q.x+.235)-.040, d=box(e+vec2(0.,.055),vec2(.018,.040))-.016; d=min(d,q.y+.43); d=max(d,-gap); float a=cut(d,wide(z)+.0006)*here(z)*(1.-near); float lit=exp(-(1.-z)*3.6);
    vec3 c=vec3(.30,.016,.022)*(.16+.55*smoothstep(-.05,.0,e.y))*lit+vec3(1.,.34,.14)*.55*exp(-abs(d)/.0035)*smoothstep(-.015,.0,e.y)*lit; c*=.85+.3*h1(id+float(i)*31.); seat+=c*a; near+=a; }
  col=col*(1.-near)+seat;
  { float z=.80; stand(at(z)-vec2(-.235,-.46),.155,1.,0.,wide(z),here(z)); }
  return col;
}`
export const STAIRS = `
// A stairwell, looked down into: the picture lies at its bottom, and the flights wind around the way that we fall
vec3 stairs(){
  vec2 r=W-F; vec2 lo=vec2(-.335,-.615),hi=vec2(.335,.325); vec2 safe=vec2(abs(r.x)<1e-4?1e-4:r.x,abs(r.y)<1e-4?1e-4:r.y);
  vec2 bi=vec2(safe.x>0.?hi.x:lo.x,safe.y>0.?hi.y:lo.y)/safe, bo=(vec2(safe.x>0.?hi.x:lo.x,safe.y>0.?hi.y:lo.y)+sign(safe)*.215)/safe; float mi=min(bi.x,bi.y),mo=min(bo.x,bo.y), zi=cam+(1.-cam)*mi, zo=cam+(1.-cam)*mo;
  float a=atan(r.y+.14*clamp(mi,0.,1.5),r.x)/6.28318+.5; a=atan(r.y,r.x)/6.28318+.5; float turn=.155, zs=turn*(ceil(zi/turn-a)+a), z; vec3 base; bool tread=false,bottom=false; float face=1.;
  if(zs<zo&&zs<1.){ z=zs; tread=true; } else if(zo<1.){ z=zo; face=bo.x<bo.y?.8:1.15; } else { z=1.; bottom=true; }
  vec2 q=at(z)-F; float w=wide(z), n=a*52., st=fract(n);
  if(tread){ float run=max(bi.x/max(mi,1e-4),1.); float inner=max(max(q.x-hi.x,lo.x-q.x),max(q.y-hi.y,lo.y-q.y)); base=vec3(.105,.098,.115)*(.35+.85*st)*(.9+.2*h1(floor(n))); base*=1.-.75*(1.-smoothstep(.0,.10,st)); float carpet=smoothstep(.040,.046,inner)*(1.-smoothstep(.169,.175,inner)); base=mix(base,vec3(.016,.048,.080)*(.30+.95*st),carpet); base*=.55+.45*smoothstep(0.,.03,.215-inner); }
  else if(bottom){ vec2 t=q/.085; float ch=mod(floor(t.x)+floor(t.y),2.); base=mix(vec3(.007,.012,.030),vec3(.040,.037,.046),mix(.5,ch,fine(6.,w))); }
  else { float u=bo.x<bo.y?q.y:q.x; float up=(turn*(ceil(z/turn-a)+a)-z)/turn; base=vec3(.080,.076,.095)*face*(.8+.2*noise(vec2(u*20.,z*40.))); base=mix(base*.62,base,smoothstep(.34,.36,up)); base+=vec3(.10,.11,.12)*exp(-abs(up-.35)/.02)*.35; }
  // a lamp on the wall at two corners of every turn; each goes on as we come
  vec3 col=base*vec3(.30,.78,1.50)*(.26+.22*z), bulbs=vec3(0.);
  for(int i=0;i<10;i++){ float l=float(i); float al=mod(l,2.)<.5?.1707:.6225; float zl=turn*(floor(l*.5)+al+2.)-.062; if(zl<cam-.1||zl>1.06) continue; vec2 pl=mod(l,2.)<.5?lo:hi; vec3 to=vec3(q-pl,(z-zl-.03)*1.5); float on=(1.-smoothstep(.55,.95,zl-cam))*.45+.55; float d2=dot(to,to); col+=base*vec3(2.6,1.25,.42)*on*6.2/(1.+d2*85.+d2*d2*900.)*(1.+.12*uKick);
    vec2 s=at(zl)-F-pl; if(zl>cam+.04) bulbs+=(vec3(3.4,1.9,.75)*exp(-dot(s,s)*9000.)+AMBER*.35*exp(-dot(s,s)*700.))*on*here(zl)*step(zl,z+.02); }
  // the light that lies around the picture, and the air that darkens away from it
  float rr=length(q-vec2(0.,-.14)); col+=base*vec3(1.5,.85,.38)*1.7*exp(-rr*rr*3.)*smoothstep(.55,1.,z);
  // the rail along the well
  float high=turn*(ceil(zi/turn-a)+a)-zi; if(zi+high<1.&&high<.052){ float wi=wide(zi), bal=abs(fract(a*156.)-.5), bars=mix(.35,(1.-smoothstep(.26,.34,bal)),fine(156./2.4,wi)); float rail=smoothstep(.040,.042,high); float m=max(rail,bars*.9)*here(zi); vec3 wood=mix(vec3(.030,.040,.070),vec3(.34,.15,.055)*(.5+.7*(1.-smoothstep(.045,.052,high))),rail)*(.35+1.0*smoothstep(.3,1.,zi)); col=mix(col,wood,m); }
  col+=bulbs; { float z0=.965; stand(at(z0)-vec2(.318-.008*sin(uT*.15),-.305),.125,-1.,0.,wide(z0),1.); }
  return col;
}
`
