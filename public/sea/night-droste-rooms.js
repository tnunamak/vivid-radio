// The places with walls: the first wall under its lamp, the theatre, and the stairwell that we look down into.
export const PLACES = `
// Bottle green damask, a brass lamp over the frame; the one with the lantern stands here only when we come back
vec3 wall(){
  vec2 w=W; float aa=px; vec2 lamp=vec2(0.,.735), off=w-lamp; float pulse=uLamp*(1.+.05*uKick+.02*sin(uT*2.3)+.014*sin(uT*7.1));
  // the light falls down over the picture and a little up, a soft shell on the wall
  float r=length(off*vec2(1.,.62)), pool=1./(1.+r*r*9.5), shell=smoothstep(1.1,-.3,abs(off.x)-.55*max(-off.y,0.)-.16); pool*=.22+.78*shell; pool+=.20*exp(-dot(off,off)*16.);
  vec2 c=vec2(w.x/.155,w.y/.235); float row=floor(c.y); c.x+=.5*mod(row,2.); vec2 e=(fract(c)-.5)*vec2(.155,.235); float a=abs(e.x),f=fine(26.,aa);
  // one flower of the silk: a tall bud between two leaves that curl away, in an ogee net
  float bud=length(vec2(a*1.9,e.y-.022))-.036-.010*cos(atan(e.y-.022,a)*7.), leaf=abs(length(vec2(a-.036,e.y+.030))-.028)-.0055*(1.+1.2*smoothstep(.0,.06,a)), stem=max(a-.0035,abs(e.y+.045)-.05);
  float curl=abs(length(vec2(a-.030,e.y-.062))-.017)-.0045, net=abs(a-.0775+.030*cos(e.y*26.7))-.0028, heart=length(vec2(a*1.6,e.y-.022))-.016;
  float silk=max(max(cut(bud,aa+.0015),cut(leaf,aa+.0015)),max(cut(stem,aa+.001),max(cut(curl,aa+.0015),cut(net,aa+.0015)))); silk*=1.-.85*cut(heart,aa+.002); silk=mix(.33,silk,f);
  float weave=.90+.2*noise(vec2(w.x*190.,w.y*9.))*fine(190.,aa);
  vec3 cloth=mix(vec3(.020,.072,.052),vec3(.060,.165,.105),silk)*weave; vec3 col=cloth*(.10+3.3*pool*pulse)*mix(vec3(.75,.95,1.),vec3(1.35,1.,.62),clamp(pool*1.3,0.,1.));
  // a rail, and dark wood under it
  float rail=w.y+.66; vec3 wood=vec3(.030,.017,.010)*(.5+.7*noise(vec2(w.x*50.,w.y*4.)))*(.5+2.5*pool); vec2 pane=vec2(mod(w.x+.14,.28)-.14,w.y+1.0); float field=box(pane,vec2(.105,.25)); wood*=1.+.9*exp(-abs(field)/.006)*sign(-pane.y+.01);
  col=mix(wood,col,smoothstep(-aa,aa,rail)); col+=vec3(.22,.12,.05)*pool*exp(-abs(rail-.012)/.006)*1.3; col*=1.-.55*smoothstep(.03,.0,-rail)*step(rail,0.);
  // the lamp: a half tube of brass on a bent arm, and the light under it
  vec2 l=at(.965)-vec2(0.,.732); float la=wide(.965), tube=max(box(l,vec2(.125,.010))-.008,-(l.y+.012)), arm=abs(length(l-vec2(0.,-.016))-.034)-.0035; arm=max(arm,-l.y);
  col=mix(col,vec3(.30,.17,.05)*(.3+1.1*smoothstep(-.01,.018,l.y)),cut(min(tube,arm),la+.0008)); col+=vec3(3.6,2.0,.82)*pulse*cut(box(l+vec2(0.,.013),vec2(.112,.0012))-.002,la+.0015);
  col+=vec3(1.,.55,.2)*pulse*.34*exp(-abs(l.y+.014)*34.)*smoothstep(.20,.06,abs(l.x));
  // dust that drifts through the light
  for(int i=0;i<2;i++){ float z=.86-.2*float(i); vec2 g=(at(z)+vec2(.006*sin(uT*.4),-uT*.006*(1.+float(i))))*13.; vec2 id=floor(g); float s=h2(id+float(i)*17.); vec2 o=fract(g)-.5-.35*vec2(sin(uT*.31+s*40.),cos(uT*.23+s*70.)); col+=AMBER*step(.74,s)*exp(-dot(o,o)*900.)*pool*.9*here(z)*(.4+.6*sin(uT*.7+s*50.)); }
  if(lev>uHere+.5){ float z=.93; vec2 q=at(z)-vec2(.245,-.47); col=mix(col,col*.5,cut(length(q*vec2(1.,3.))-.06,.03)); walker(col,q,.235,-1.,uTurn,wide(z)); }
  return col;
}
// An empty theatre. The picture is what is being played; only the footlights burn
vec3 theatre(){
  vec2 w=W; float aa=px; float foot=-.245; vec3 col=vec3(.016,.004,.006); float up=max(w.y-foot,0.);
  // the curtain, drawn aside, lit from below
  float sidex=abs(w.x), hem=.305+.030*cos(w.y*5.)+.05*smoothstep(.35,-.2,w.y), sway=.010*sin(uT*.6+w.y*4.);
  float ph=(sidex+sway*smoothstep(.7,-.2,w.y))*(74.-10.*w.y)+sin(w.y*6.+sign(w.x))*.5, fold=mix(.5,.5+.5*sin(ph),fine(13.,aa)), crease=mix(.5,.5+.5*sin(ph+1.1),fine(13.,aa));
  float glow=exp(-up*1.75); vec3 velvet=vec3(.62,.035,.040)*(.05+.95*fold*fold)*(.10+.95*glow)+vec3(1.,.28,.10)*pow(crease,9.)*glow*.34;
  col=mix(col,velvet,smoothstep(hem-aa,hem+aa,sidex)*step(foot,w.y));
  // three swags over it
  float vy=w.y-.70; for(int i=0;i<2;i++){ float o=float(i); float sx=mod(w.x+.5*o*.34+.17,.34)-.17; float drop=.10-.05*o-.115*(1.-sx*sx*34.6); float m=smoothstep(-aa,aa,vy-drop*1.-.02); float ring=length(vec2(sx,(vy-.22)*1.25)); float s=.5+.5*sin(ring*120.+o*2.); col=mix(col,vec3(.50,.025,.032)*(.08+.92*s*s)*(.24+.55*exp(-max(vy-drop,0.)*7.)),m); col+=vec3(.9,.45,.13)*.22*exp(-abs(vy-drop-.022)/.005)*(.55+.45*sin(sx*330.)*fine(53.,aa)); }
  // the tiers along both sides, a small lamp at every box
  float X=.415; float zs=cam+(1.-cam)*X/max(abs(w.x),.0001); if(zs<1.&&zs>cam){ float y=at(zs).y, t=(y+.18)/.27, b=fract(t), n=floor(t), bay=zs*11.; vec3 c=vec3(.050,.010,.010)*(.3+.7*smoothstep(.3,1.,zs)); float front=smoothstep(.0,.03,b)*smoothstep(.36,.33,b);
    c=mix(c*.25,vec3(.30,.085,.045)*(.35+.65*pow(abs(sin(bay*3.1416)),.5))*smoothstep(.25,1.,zs),front); c+=vec3(.9,.5,.17)*.30*exp(-abs(b-.35)/.02)*smoothstep(.3,1.,zs); vec2 o=vec2((fract(bay)-.5)*.09,(b-.43)*.27); c+=vec3(1.9,.95,.34)*exp(-dot(o,o)*9000.)+AMBER*.12*exp(-dot(o,o)*420.); if(n<-.5||n>3.5) c*=.25; col=mix(col,c*here(zs),smoothstep(1.,.985,zs)); }
  // the edge of the stage, with its row of lights
  float fl=w.y-foot; vec2 s=vec2(mod(w.x+.0275,.055)-.0275,fl+.012); if(fl<0.) col=mix(vec3(.11,.045,.018)*exp(fl*9.),col*.0+vec3(.004,.001,.002),smoothstep(-.02,-.055,fl));
  col+=vec3(2.6,1.35,.50)*exp(-dot(s,s)*9000./(1.+aa*aa*9000.))*(1.+.35*uKick)*step(abs(w.x),.42)+vec3(1.,.42,.14)*.30*exp(-abs(fl)*26.)*smoothstep(.50,.30,sidex);
  // rows and rows of empty seats, from the stage to us
  float near=0.; vec3 seat=vec3(0.);
  for(int i=0;i<10;i++){ float z=.40+.058*float(i); if(z<cam+.02) continue; vec2 q=at(z); float sh=.5*mod(float(i),2.), cell=q.x/.082+sh, id=floor(cell); vec2 e=vec2((fract(cell)-.5)*.082,q.y+.365); if(e.y>.02) continue;
    float gap=abs(q.x+.235)-.040, d=box(e+vec2(0.,.055),vec2(.018,.040))-.016; d=min(d,q.y+.43); d=max(d,-gap); float a=cut(d,wide(z)+.0006)*here(z)*(1.-near); float lit=exp(-(1.-z)*3.6);
    vec3 c=vec3(.30,.016,.022)*(.16+.55*smoothstep(-.05,.0,e.y))*lit+vec3(1.,.34,.14)*.55*exp(-abs(d)/.0035)*smoothstep(-.015,.0,e.y)*lit; c*=.85+.3*h1(id+float(i)*31.); seat+=c*a; near+=a; }
  col=col*(1.-near)+seat;
  { float z=.80; vec2 q=at(z)-vec2(-.235,-.46); vec3 c=col; walker(c,q,.155,1.,0.,wide(z)); col=mix(col,c,here(z)); }
  return col;
}
// A stairwell, looked down into: the picture lies at its bottom, and the flights wind around the way that we fall
vec3 stairs(){
  vec2 r=W-F; vec2 lo=vec2(-.335,-.615),hi=vec2(.335,.325); vec2 safe=vec2(abs(r.x)<1e-4?1e-4:r.x,abs(r.y)<1e-4?1e-4:r.y);
  vec2 bi=vec2(safe.x>0.?hi.x:lo.x,safe.y>0.?hi.y:lo.y)/safe, bo=(vec2(safe.x>0.?hi.x:lo.x,safe.y>0.?hi.y:lo.y)+sign(safe)*.215)/safe; float mi=min(bi.x,bi.y),mo=min(bo.x,bo.y), zi=cam+(1.-cam)*mi, zo=cam+(1.-cam)*mo;
  float a=atan(r.y+.14*clamp(mi,0.,1.5),r.x)/6.28318+.5; a=atan(r.y,r.x)/6.28318+.5; float turn=.155, zs=turn*(ceil(zi/turn-a)+a), z; vec3 base; bool tread=false,bottom=false; float face=1.;
  if(zs<zo&&zs<1.){ z=zs; tread=true; } else if(zo<1.){ z=zo; face=bo.x<bo.y?.8:1.15; } else { z=1.; bottom=true; }
  vec2 q=at(z)-F; float w=wide(z), n=a*52., st=fract(n);
  if(tread){ float run=max(bi.x/max(mi,1e-4),1.); float inner=max(max(q.x-hi.x,lo.x-q.x),max(q.y-hi.y,lo.y-q.y)); base=vec3(.060,.085,.135)*(.45+.75*st)*(.9+.2*h1(floor(n))); base*=1.-.75*smoothstep(.10,.0,st); float carpet=smoothstep(.040,.046,inner)*smoothstep(.175,.169,inner); base=mix(base,vec3(.030,.060,.125)*(.35+.95*st),carpet); base*=.55+.45*smoothstep(0.,.03,.215-inner); }
  else if(bottom){ vec2 t=q/.085; float ch=mod(floor(t.x)+floor(t.y),2.); base=mix(vec3(.018,.028,.055),vec3(.075,.095,.14),mix(.5,ch,fine(6.,w))); }
  else { float u=bo.x<bo.y?q.y:q.x; float up=(turn*(ceil(z/turn-a)+a)-z)/turn; base=vec3(.045,.072,.130)*face*(.8+.2*noise(vec2(u*20.,z*40.))); base=mix(base*.62,base,smoothstep(.34,.36,up)); base+=vec3(.10,.11,.12)*exp(-abs(up-.35)/.02)*.35; }
  // a lamp on the wall at two corners of every turn; each goes on as we come
  vec3 col=base*(.16+.10*z);
  for(int i=0;i<9;i++){ float l=float(i); float al=mod(l,2.)<.5?.155:.655; float zl=turn*(floor(l*.5)+al+1.)-.055; if(zl<cam-.1||zl>1.06) continue; vec2 pl=mod(l,2.)<.5?vec2(lo.x-.19,lo.y-.10):vec2(hi.x+.19,hi.y+.10); vec3 to=vec3(q-pl,(z-zl)*1.5); float on=smoothstep(.95,.55,zl-cam)*.45+.55; float d2=dot(to,to); col+=base*vec3(2.6,1.25,.42)*on*3.0/(1.+d2*34.)*(1.+.12*uKick);
    vec2 s=at(zl)-F-pl*.985; if(zl>cam+.04) col+=vec3(2.4,1.15,.38)*exp(-dot(s,s)*3800.)*on*here(zl)*step(zl,z+.06); }
  // the light that lies around the picture, and the air that darkens away from it
  float rr=length(q-vec2(0.,-.14)); col+=base*vec3(1.5,1.0,.55)*2.6*exp(-rr*rr*3.)*smoothstep(.55,1.,z);
  // the rail along the well
  float high=turn*(ceil(zi/turn-a)+a)-zi; if(zi<1.&&high<.052){ float wi=wide(zi), bal=abs(fract(a*156.)-.5), bars=mix(.35,smoothstep(.34,.26,bal),fine(156./2.4,wi)); float rail=smoothstep(.040,.042,high); float m=max(rail,bars*.9)*here(zi); vec3 wood=mix(vec3(.030,.040,.070),vec3(.34,.15,.055)*(.5+.7*smoothstep(.052,.045,high)),rail)*(.35+1.0*smoothstep(.3,1.,zi)); col=mix(col,wood,m); }
  // seen from above: a hat, a coat, and the light it carries round
  { float z0=.93; float an=.60+.05*sin(uT*.21); vec2 p0=vec2(-.44,-.02+.05*sin(uT*.17)); vec2 s=(at(z0)-F-p0); vec2 lamp=vec2(.030,-.034); float dl=length(s-lamp); col+=AMBER*(base*9.+.03)*exp(-dl*dl*190.)*1.2; col=mix(col,vec3(.008,.008,.014),cut(length(s*vec2(1.,1.35))-.026,.002+wide(z0))); col=mix(col,vec3(.05,.03,.025),cut(length(s)-.013,.002+wide(z0))); col+=vec3(3.,1.6,.55)*exp(-dl*dl*16000.); }
  return col;
}
`
