// THE AIR OF THE ROOM: how far away looks in it, and how things go into its haze. Paper white, a glad morning, or night.
// The room's own distance and haze. Dark = 0 paper, 1 night.
// The rooms: paper and stone, a glad morning, night, white. What tells them apart never changes within one, so each has its own text for what fills the picture.
// All four in one shader had no room in a phone's chip, which then kept half its sums in slow memory.
export const ROOMS = {exact: {uPlay: 0, uDark: 0, uWhite: 0}, play: {uPlay: 1, uDark: 0, uWhite: 0}, dark: {uPlay: 0, uDark: 1, uWhite: 0}, white: {uPlay: 1, uDark: 0, uWhite: 1}}
const SHARED = "uniform float uRoomFire,uDark,uRoomPulse,uPlay,uRoomBurst,uWhite;"
export const roomText = mood => roomGLSL.replace(SHARED, "uniform float uRoomFire,uRoomPulse,uRoomBurst; const float " + Object.entries(ROOMS[mood]).map(([k, v]) => `${k}=${v}.`).join() + ";")
export const roomGLSL = /* glsl */`
uniform float uRoomFire,uDark,uRoomPulse,uPlay,uRoomBurst,uWhite; uniform vec3 uRoomTint,uRoomDeep,uWhiteSun; // which way the heart of the room lies: straight on from the opening one came by
vec3 roomHeart(){return normalize(uRoomDeep+vec3(.05,.09,.04));}
// Each room has one light. In the playroom it is the fire in its heart, in the white room the sun that comes through the openings.
vec3 sunDir(){return uWhite>.5?uWhiteSun:uPlay>.5?roomHeart():uSun;}
// The white room's air: bright, warm toward the sun and cool away from it, never lilac and never blue. The song brings out its colours, not its brightness.
vec3 whiteAir(vec3 rd){float up=dot(rd,uWhiteSun)*.5+.5,side=dot(rd,normalize(vec3(.77,-.36,.53)))*.5+.5; vec3 c=mix(vec3(1.26,1.35,1.42),vec3(1.33,1.36,1.40),smoothstep(.2,.8,side)); c=mix(c,vec3(1.46,1.48,1.48),smoothstep(.35,.95,up)); float g=dot(c,vec3(.33)); c=max(mix(vec3(g),c,1.+.9*uRoomBurst),0.);
  float toward=dot(rd,uWhiteSun); c*=mix(vec3(.52,.55,.66),vec3(1.12,1.02,.84),smoothstep(-.25,.90,toward)); // bright only where the sun stands
  return uWorld>.5?c*vec3(.95,1.,1.10):c;} // in there the glad song's grade warms everything: white has to stay white
// A burst gives the white room more colour and a little less light, never more.
vec3 whiteSong(vec3 c){return max(mix(vec3(dot(c,vec3(.33))),c,1.+1.3*uRoomBurst),0.)*(1.-.13*uRoomBurst);}
vec3 roomFar(vec3 rd){
  if(uWhite>.5)return whiteAir(rd);
  float up=dot(rd,uSun)*.5+.5,side=dot(rd,normalize(vec3(.77,-.36,.53)))*.5+.5; vec3 k=rd+.22*sin(rd.zxy*2.3+vec3(1.,3.,5.)+uTime*.02); float fold=.5+.5*sin(k.x*2.2+1.7*sin(k.y*1.9+.6)+1.1*k.z);
  vec3 rose=vec3(.42,.06,.22),blue=vec3(.060,.030,.17),paper=vec3(.72,.30,.20);
  vec3 c=mix(blue,rose,smoothstep(.25,.85,side*.7+fold*.3)); c=mix(c,paper,smoothstep(.34,.98,up*.75+fold*.28));
  vec3 n=mix(vec3(.006,.022,.095),vec3(.120,.012,.075),smoothstep(.3,.9,side*.6+fold*.4)); n+=vec3(.34,.095,.030)*pow(up,5.)+vec3(.0,.010,.035)*fold;
  // Straight on it grows deep in colour, and far down there a light burns. What hangs between stands dark against it and lit along its edges.
  float w=dot(rd,roomHeart()),deep=smoothstep(.15,.90,w+.10*(fold-.5)),live=.45+.20*uRoomPulse+.15*uLife+.80*uRoomBurst;
  c=mix(c*uRoomTint,mix(vec3(.022,.045,.17),vec3(.19,.016,.10),fold),deep*.92); n=mix(n,vec3(.012,.010,.060),deep);
  vec3 ember=mix(mix(vec3(1.8,.70,.26),vec3(1.9,.62,.34),uPlay),vec3(1.5,.34,.07),uDark); c=mix(c,n,uDark);
  // The playroom is lit by its fire alone: gold round it, then rose and violet, and deep blue night behind one's back.
  if(uPlay>.5){float f=w+.18*(fold-.5); c=mix(vec3(.020,.042,.185),vec3(.155,.050,.265),smoothstep(-.40,.35,f)); c=mix(c,vec3(.50,.14,.19),smoothstep(.20,.75,f)); c=mix(c,vec3(.74,.34,.15),smoothstep(.62,1.,f));}
  float a=max(w,0.); return c+live*(ember*(.020*pow(a,4.)+.045*pow(a,14.)+.15*pow(a,70.))+mix(vec3(2.6,2.2,1.7),vec3(2.4,1.2,.45),uDark)*.10*pow(a,300.));
}
// The coloured air round the fire: gold close to it, then coral, then a breath of violet. Haze carries it in front of whatever hangs there.
vec3 roomHalo(vec3 rd){if(uWhite>.5)return vec3(0.); float w=dot(rd,roomHeart()); if(w<.2)return vec3(0.); float e=sqrt(max(2.-2.*w,0.))/uRoomFire;
  vec3 a=mix(mix(vec3(1.5,.62,.20),vec3(1.55,.52,.30),uPlay),vec3(1.4,.38,.07),uDark),b=mix(mix(vec3(.62,.09,.20),vec3(.70,.10,.34),uPlay),vec3(.55,.05,.07),uDark),v=vec3(.16,.05,.34);
  return (a*exp(-e*1.05)*.95+b*exp(-e*.52)*.40+v*exp(-e*.27)*.22)*(.55+.80*uRoomBurst+.15*uRoomPulse);}
// The eight corners are worked out together: asked for one by one, a phone's compiler copied the corner two hundred times into one program.
float rmN(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); highp uvec3 K=uvec3(1597334673U,3812015801U,2798796415U),a=uvec3(ivec3(i))*K,b=a+K; highp uvec4 n=uvec4(a.x,b.x,a.x,b.x)^uvec4(a.yy,b.yy),l=(n^a.z)*K.x,m=(n^b.z)*K.x; vec4 h=mix(vec4(l^(l>>16)),vec4(m^(m>>16)),f.z)*2.3283064e-10; vec2 g=mix(h.xz,h.yw,f.x); return mix(g.x,g.y,f.y);}
// The sky itself, asked for once a pixel: banks of lit vapour, and in the heart of it a burning blossom, petal behind petal, that opens with the song.
vec3 roomSky(vec3 rd){
  if(uWhite>.5)return whiteAir(rd);
  vec3 c=roomFar(rd),H=roomHeart(),A=normalize(cross(H,vec3(.31,.93,.19))),B=cross(H,A); float w=dot(rd,H),near=max(w,0.),t=uTime*.012;
  vec3 k=rd*3.1+vec3(t,-t,t*.7); k+=.9*vec3(rmN(k*1.3),rmN(k*1.3+7.),rmN(k*1.3+13.)); float n=rmN(k)*.55+rmN(k*2.3+3.)*.29+rmN(k*5.1+9.)*.16,lee=rmN(k+H*.28)*.55+rmN((k+H*.28)*2.3+3.)*.29+.08;
  vec3 warm=mix(mix(vec3(1.9,.82,.34),vec3(2.0,.74,.42),uPlay),vec3(1.7,.42,.09),uDark); float body=smoothstep(.34,.72,n),lit=clamp((n-lee)*4.5+.35,0.,1.);
  c*=mix(1.12,.40+.75*lit,body); c+=mix(mix(vec3(.10,.24,.27),vec3(.50,.16,.42),uPlay),vec3(.10,.03,.13),uDark)*body*lit*lit*(1.-.8*near*near)*(.42+.4*uRoomBurst)*(uPlay>.5?smoothstep(-.1,.8,w):1.); c+=warm*body*lit*(.05+.09*near*near)*(.55+.6*uRoomBurst);
  // THE FIRE. A white-hot heart, and round it petals so thin that it shines through them: pale gold near it, coral and rose toward the tips,
  // darker where their veins run and where one lies over another, bright along the edge. They stir slowly, each in its own time.
  float r=sqrt(max(2.-2.*w,0.)),R=uRoomFire*(.86+.34*uRoomBurst+.05*uRoomPulse); vec3 halo=roomHalo(rd); if(w<.3||r>R*9.)return c+halo*.55;
  float a=atan(dot(rd,B),dot(rd,A)),e=max(r-R*.75,0.)/R,power=.80+.95*uRoomBurst+.22*uRoomPulse; vec2 ray=vec2(cos(a),sin(a));
  float str=rmN(vec3(ray*5.5,uTime*.10+r/R*.25))*.6+rmN(vec3(ray*17.,uTime*.16-r/R*.35))*.4;
  c+=halo*(.55+1.5*str*str*smoothstep(9.,6.,r/R))+warm*power*exp(-e*1.5)*2.2*str*str*str*smoothstep(9.,6.,r/R);
  vec3 white=mix(mix(vec3(6.2,4.9,3.1),vec3(6.2,4.7,3.6),uPlay),vec3(6.4,4.1,1.7),uDark),gold=mix(mix(vec3(3.1,1.55,.42),vec3(3.2,1.42,.62),uPlay),vec3(3.2,1.10,.18),uDark),tip=mix(mix(vec3(1.35,.20,.24),vec3(1.65,.24,.50),uPlay),vec3(1.30,.13,.05),uDark);
  if(r<R*1.25)for(int i=0;i<6;i++){
    float f=float(i),many=17.-2.*f,turn=a/6.2831853*many+f*.37+uTime*(i%2==0?.011:-.014),id=mod(floor(turn),many)+f*31.,own_=fract(sin(id*12.9898+1.)*437.585),beat=sin(uTime*(.45+.3*own_)+own_*40.);
    float len=R*(1.-.155*f)*(.93+.14*own_)*(1.+.05*beat),s=clamp(r/len,0.,1.3),u=fract(turn)-.5+.07*beat*s*(1.-4.*(fract(turn)-.5)*(fract(turn)-.5)),x=abs(u)*2.,Ri=len*(1.-.42*x*x),up=clamp(r/Ri,0.,1.),px=max(.0012,R*.012),in_=smoothstep(Ri+px,Ri-px,r);
    float mid=smoothstep(.10,.0,abs(u)),veins=smoothstep(.20,.0,abs(fract(s*6.5-x*2.6)-.5))*smoothstep(1.,.6,x),edge=smoothstep(.80,.99,up)+.7*smoothstep(.80,1.,x)*smoothstep(.25,.6,s),near_=exp(-r*r/(R*R*.20));
    vec3 skin=mix(gold,tip,smoothstep(.12,.95,s)*(1.-.09*f)); skin=mix(skin,white*.62,near_); skin*=(.50+.62*near_)*(1.-.42*max(mid*.8,veins*.65)*(1.-.6*near_))+.62*edge; // light that has come through it
    c*=1.-.30*(1.-in_)*smoothstep(R*.10,0.,r-Ri)*(1.-near_); c=mix(c,skin*power,in_*.88); }
  float core=r/(R*(.24+.05*uRoomBurst)); c+=white*power*(.95*exp(-core*core)+.16*exp(-core*.9)); return c;
}
float roomHaze(float L){if(uWhite>.5)return 1.-exp(-pow(L/400.,2.1)); return (1.-exp(-pow(L/mix(mix(185.,150.,uDark),172.,uPlay),1.6)))*(1.-.10*uPlay);}
vec3 roomSeen(vec3 c,vec3 rd,float L){if(uWhite>.5&&uWorld>.5)c*=vec3(.965,1.,1.075); float h=roomHaze(L); if(uWhite>.5)return whiteSong(mix(c,roomFar(rd),h)); return mix(c,roomFar(rd),h)+roomHalo(rd)*h*.55;}
vec3 toRoom(vec3 c,vec3 rd,float L){return through(0,c,rd,L*(uWhite>.5?.09:.4));}
`
