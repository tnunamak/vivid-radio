// The three places inside the speck, as distance fields. Used by dive-places.js only. Lengths inside a place are its own units.
const STORM_TILES = 8, STORM_CELLS = STORM_TILES ** 2
export const STORM_SHEET_SIZE = STORM_CELLS * STORM_TILES
const NOISE_CORNERS = /* glsl */`
// The eight hashes share almost all of their arithmetic. Work it out once for each side.
void corners(vec3 i,out vec4 low,out vec4 high){
  vec3 a=fract(i*vec3(.1031,.1030,.0973)),b=fract((i+1.)*vec3(.1031,.1030,.0973)); vec4 x=vec4(a.x,b.x,a.x,b.x),y=vec4(a.y,a.y,b.y,b.y),s=x+y,d=2.*x*y+33.33*s,d0=d+a.z*(a.z+33.33),d1=d+b.z*(b.z+33.33);
  low=fract((s+2.*d0)*(a.z+d0)); high=fract((s+2.*d1)*(b.z+d1));
}
`

export const NOISE = /* glsl */`
precision highp sampler3D;
float h13(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){return vec3(h13(p),h13(p+17.3),h13(p+41.7));}
${NOISE_CORNERS}
#ifdef STORM_SHEET
uniform highp sampler2D uStormSheet;
ivec2 stormCell(ivec3 c){return c.xy+ivec2(c.z%${STORM_TILES},c.z/${STORM_TILES})*${STORM_CELLS};}
#endif
float ns(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  vec4 low,high;
#ifdef STORM_SHEET
  ivec3 c=ivec3(i)+${STORM_CELLS / 2};
  if(all(greaterThanEqual(c,ivec3(0)))&&all(lessThan(c,ivec3(${STORM_CELLS},${STORM_CELLS},${STORM_CELLS - 1})))){
    low=texelFetch(uStormSheet,stormCell(c),0); high=texelFetch(uStormSheet,stormCell(c+ivec3(0,0,1)),0);
  }else
#endif
  corners(i,low,high);
  vec4 h=mix(low,high,f.z); vec2 g=mix(h.xy,h.zw,f.y); return mix(g.x,g.y,f.x);}
// Three octaves from one place that asks. The next octave is read from the last, so that a phone's compiler keeps the loop and does not copy ns three times.
float octaves(vec3 p,bool one){vec3 o=vec3(1.,0.,one?1.:.55); float s=0.; while(o.z>.1){s+=ns(p*o.x+o.y)*o.z; o=one?vec3(0.):o.x<2.?vec3(2.1,7.,.28):o.x<4.?vec3(4.3,3.,.17):vec3(0.);} return s;}
float fbm(vec3 p){return octaves(p,false);}
vec3 corner(int j){return vec3(j==0||j==3?1.:-1.,j>1?1.:-1.,j==1||j==3?1.:-1.);} // of a tetrahedron, 0..3
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25;}
`
// The same lattice values for every storm and time. Store four corners in a texel, one slice per tile.
export const STORM_SHEET = NOISE_CORNERS + /* glsl */`
void main(){ivec2 p=ivec2(gl_FragCoord.xy),tile=p/${STORM_CELLS};
  vec3 cell=vec3(vec2(p-tile*${STORM_CELLS}),float(tile.x+tile.y*${STORM_TILES}))-${STORM_CELLS / 2}.;
  vec4 low,high; corners(cell,low,high); gl_FragColor=low;}
`

// Each place gives: vec3 trace(ro, rd, out T) in its own units, T = metres of its own to what the eye meets.
export const SHARED = /* glsl */`
varying vec2 v; uniform vec3 uEye,uE,uAxis,uDark,uMid,uLit,uLamp,uOuter,uNextC,uWin; uniform mat3 uCam; uniform vec4 uRings; uniform float uAspect,uT,uBeats,uBeat,uR,uScale,uIn,uH,uNext,uNextH,uSeed,uTall,uOpen,uSnare,uPick;
vec2 ball(vec3 o,vec3 d,float r){float b=dot(o,d),e=b*b-dot(o,o)+r*r; if(e<0.)return vec2(1e6,-1e6); e=sqrt(e); return vec2(-b-e,-b+e);}
vec3 trace(vec3 ro,vec3 rd,out float T);
// Each kick sends a swelling out from the way on. uRings: how far the last two have come, in the measure of the place as we see it, and how strong they are.
float swell(vec3 q){vec2 k=max(1.-abs(length(q)/uScale-uRings.xy)*2.6,0.); return dot(k*k*(3.-2.*k),uRings.zw);}
float gFrom=0.,gFar=1e6; // the way that is known to be empty, and where the next place takes over: a ray need not walk either
#ifdef FIRST
// One ray for a whole tile of the picture, as thick as the tile. It stops where anything could touch it, so all rays of the tile may start there.
// The storm has no such pass: its walls are steeper than its map says, and the tiles would show.
float bare(vec3 q); uniform vec2 uGrid; uniform float uCone;
void main(){
  vec3 rd=normalize(uCam*vec3(((floor(gl_FragCoord.xy)+.5)*uGrid*2.-1.)*vec2(uAspect,1.)*.4663,-1.)),o=uEye*uScale; float t=max(length(uEye)-uR,0.)*uScale;
  for(int i=0;i<48;i++){float d=bare(o+rd*t); if(d<uCone*t+.004||t>200.)break; t=(t+d)/(1.+uCone);}
  gl_FragColor=vec4(t*.997);
}
#else
uniform highp sampler2D uFirst;
void main(){
  vec3 rd=normalize(uCam*vec3((v*2.-1.)*vec2(uAspect,1.)*.4663,-1.)),ro=uEye; float t0=0.; vec4 skin=vec4(0.);
  if(uIn<.5){
    vec2 b=ball(ro,rd,uR); if(b.x>1e5)discard; t0=max(b.x,0.);
    // The skin. It is closed far off. Near, it tears from the middle (uOpen, when: dive-places.js), and the torn wall shows its own thickness.
    float reach=acos(clamp(uR/length(ro),0.,1.)),near=uR/length(ro),open=uOpen; vec3 n=normalize(ro+rd*t0); float a=acos(clamp(dot(n,uE),-1.,1.))/reach; vec2 c=vec2(1e6); vec3 n2=n;
    // One place asks for all the noise of the skin, one step after the other: a phone's compiler copies the noise for each place that asks.
    // 0..2 how it is torn, 3..8 where it is whole, 9 how thick the wall is behind a tear, then 0..2 again for that wall, 10 its grain.
    float a2=0.,w=0.,x=0.,fold=0.,grain=0.,vein=0.,wave=0.,band=0.,pleat=0.; bool behind=false;
    for(int j=0;j<11;){
      vec3 by=vec3(j==0?2.3:j==1||j==3?7.:j==2?26.:j==4?46.:j==5?9.:j==6||j==8?3.:j==9?6.:30.); if(j==7)by=vec3(2.,8.,2.);
      vec3 p=(behind?n2:n)*by; float plus=j==0||j==8?uSeed:j==1?w*3.+uSeed:j==3?uSeed*2.:j==5?4.:j==6?uT*.1:j==9?uSeed*3.:0.;
      if(j==7){p.y+=2.*wave; plus=uSeed;}
      float h=octaves(p+plus,j==2||j==4||j==5||j==6||j==10); int next=j+1;
      if(j==0)w=h; else if(j==1)x=(w-.5)*2.6+(h-.5)*.55;
      else if(j==2){x+=(h-.5)*.07; if(behind){a2=acos(clamp(dot(n2,uE),-1.,1.))/max(reach,.35)+x+.02; next=a2>open?10:11;}else{a+=x; next=a>open?3:9;}}
      else if(j==3)fold=h; else if(j==4)grain=h; else if(j==5){vein=1.-abs(2.*h-1.); if(K!=2)next=11;} else if(j==6)wave=h; else if(j==7)band=h; else if(j==8){pleat=h; next=11;}
      else if(j==9){c=ball(ro,rd,uR*(.995-.20*smoothstep(.30,.72,h))); a2=a+2.5*smoothstep(.36,.62,h)*smoothstep(.95,.25,near); if(c.x<1e5){n2=normalize(ro+rd*c.x); behind=true; next=0;}else next=a2>open?10:11;}
      else grain=h;
      j=next;
    }
    if(a>open){
      float mu=clamp(dot(n,-rd),0.,1.),lit=.18+.82*max(dot(n,normalize(uCam*vec3(-.55,.6,.45)))*.7+.3,0.);
      float lip=a-open; vec3 body=mix(uOuter*.06+uMid*.45,uOuter*.55+uMid*.5,smoothstep(.35,.75,fold))*(.65+.45*grain)*lit; body*=.45+.9*pow(vein,3.); body+=uLit*.30*pow(vein,8.)*mu;
      body+=(uLit*.8+uLamp*.3)*(exp(-lip/.05)*.9+exp(-lip/.30)*.22)*(K==1?.5:.85)+uOuter*pow(1.-mu,3.)*.35;       // light from within comes through where it is thin
      if(K==2){float far=smoothstep(1.5,.3,uH); pleat=abs(sin(atan(n.z,n.x)*9.+1.6*pleat)); float core=pow(mu,2.6); vec3 warm=mix(uLamp*uLamp*vec3(.50,.32,.40),uLamp*1.15+uLit*.12,core*(.55+.45*pleat)); body=mix(body,warm*(.30+.9*core)*(.45+.95*smoothstep(.3,.72,band))*(.55+.45*smoothstep(.0,.35,pleat)),far*.85+.1);}              // the lamp is lit
      body=mix(uNextC*0.+uOuter*.9+uLamp*float(K==2),body,smoothstep(.012,.06,uH)); skin=vec4(body*(K==1?.55:.8),1.);
    }else if(a2>open){ // only through a tear do we see the wall behind
      float lip=a2-open; skin=vec4((uLit*.75+uLamp*.35)*(.25+.75*exp(-lip/.10))*(.55+.6*grain),1.); if(c.x<1e5)t0=c.x;
    }
    skin.rgb*=mix(1.,.20,smoothstep(.30,.80,near))*mix(1.,.5,smoothstep(-.1,1.1,uOpen)); // a torn skin loses its glow, and the rags fall into shade as they come up to the eye, so none leaves the picture as a flash
  }
  float T=0.; vec4 col=skin; float d=t0;
  if(skin.a<.5){
    vec3 o=(ro+rd*t0)*uScale; vec2 m=ball(o,rd,uNext); 
#if K<2
    gFrom=texelFetch(uFirst,ivec2(gl_FragCoord.xy)/TILE,0).r-t0*uScale;
#endif
    if(m.x>0.)gFar=m.x; T=1e5; col=vec4(trace(o,rd,T),1.);
    if(m.x>0.&&m.x<T){ T=m.x; vec3 n=normalize(o+rd*T); float mu=clamp(dot(n,-rd),0.,1.);
      if(K==2){ float light=1.-smoothstep(.03,.20,uNextH),gone=smoothstep(2.3,.8,uNextH),wisp=smoothstep(.55,-.05,mu+.75*(fbm(n*4.+uT*.12)-.5)+.14*(ns(n*22.)-.5))*gone; col=vec4(mix(uWin*(.12+.75*mu*mu)*light,(uLit*.10+uMid*.75+uWin*.20)*(.35+.9*fbm(n*9.+3.)),wisp*(1.-light)),max(light,wisp)); }
      else col=vec4(uNextC*(.7+.5*mu),1.); }
    d=t0+T/uScale; if(K<2&&T==m.x&&uNextH>.02)d=1e5; // there the next place is drawn, at any distance
  }
  if(K<2)col.rgb*=mix(1.,.30,smoothstep(.42,.86,uNextH/sqrt(uNextH*uNextH+4.599))); // and so does the place we leave, as the next one closes round us
  gl_FragColor=vec4(max(col.rgb,0.),col.a); gl_FragDepth=clamp(d/(d+2.),0.,.9999);
}
#endif
`

export const CELL_SHAPE = /* glsl */`
float cellTone(vec4 a){return fract(a.x*17.3+a.y*31.7+a.z*7.9);}
vec4 cellShape(vec4 a,vec3 at,float beats,float burst,vec4 wave,float wide){ // it parts on one beat and heals on the next, each in its own measure. In the great moment all part at once
  float ph=fract(beats*.5+cellTone(a)),s=max(smoothstep(0.,.5,ph)*smoothstep(1.,.74,ph),burst);
  vec2 k=max(1.-abs(length(at)/wide-wave.xy)*2.6,0.); // it swells while a kick goes by: in the whole part of w, s in the rest
  return vec4(normalize(a.zxy+vec3(.001,.002,.003))*s*.68*a.w,floor(dot(k*k*(3.-2.*k),wave.zw)*63.)+s*.99);
}
`
export const TISSUE = CELL_SHAPE + /* glsl */`
uniform sampler3D uCells; uniform float uBurst; vec3 gC; float gR,gH,gG;
#ifdef CELL_SHEET
uniform highp sampler2D uCellShape;
#endif
float map(vec3 q){
  vec3 b=floor(q/2.3); float d=1.6;
  for(int n=0;n<8;n++){ ivec3 i=ivec3(b)+ivec3(n&1,(n>>1)&1,n>>2); vec4 a=texelFetch(uCells,i&15,0); if(a.w<=0.)continue;
    vec3 e=q-(vec3(i)+a.xyz)*2.3; float limit=d+a.w*1.54; if(limit<0.||dot(e,e)>limit*limit)continue;
    #ifdef CELL_SHEET
    ivec3 cell=i&15; vec4 shape=texelFetch(uCellShape,ivec2(cell.x+16*cell.y,cell.z),0);
    #else
    vec4 shape=cellShape(a,(vec3(i)+a.xyz)*2.3,uBeats,uBurst,uRings,uScale);
    #endif
    vec3 ax=shape.xyz; float s=fract(shape.w)/.99,g=floor(shape.w)/63.,r=a.w*(1.-.23*s)*(1.+(.28-.20*s)*g),d1=length(e-ax)-r,d2=length(e+ax)-r,dd=s>.01?smin(d1,d2,.05+.35*s*(1.-s)*2.):d1;
    if(dd<d){gC=q-e+(d1<d2?ax:-ax); gR=r; gH=cellTone(a); gG=g;} d=smin(d,dd,.10);
  }
  return d;
}
float rough(vec3 q,float d){return d<.25?d+.06*(ns(q*3.1)-.5)+.022*(ns(q*13.)-.5):d;}
float fuzz(vec3 q){return rough(q,map(q));}
float bare(vec3 q){return (map(q)-.045)*.86;}
vec3 back(vec3 o,vec3 rd,float R){
  float n=fbm(rd*3.4+uSeed),m=1.-abs(2.*fbm(rd*7.+9.+uSeed)-1.); vec3 c=mix(uDark,uMid*.55,smoothstep(.35,.75,n))+uMid*.20*pow(m,7.);
  float ca=length(cross(o,rd)),w=ca/(R*.16+.5); c*=.25+.75/(1.+w*w*.12); return c+(uLit*.50+uLamp*.16)*min(1.,.22+R*.10)/(1.+w*w)+uLamp*(.22+.18*uBeat)/(1.+w*w*30.);
}
vec3 trace(vec3 o,vec3 rd,out float T){
  float R=length(o),t=max(gFrom,0.),far=min(16.,gFar); bool got=false; for(int i=0;i<STEPS;i++){if(t>far)break; float d=fuzz(o+rd*t); if(d<.0015*t+.002){got=true;break;} t+=d*.86;}
  vec3 bg=back(o,rd,R),c=bg; T=1e4;
  if(got){ T=t; vec3 q=o+rd*t; float e=.012+.001*t; vec3 cc=vec3(0.); float r=0.,h=0.,g=0.,ao=0.;
    vec3 N=vec3(0.); for(int j=0;j<6;j++){vec3 w=corner(j); float m=map(q+(j<4?w*e:j==4?vec3(0.):N*.45)); if(j<4)N+=w*rough(q+w*e,m); else if(j==4){cc=gC;r=gR;h=gH;g=gG;N=normalize(N);} else ao=clamp(m/.45,0.,1.);} // one place asks, see the storm
    float mu=clamp(dot(N,-rd),0.,1.),f=pow(1.-mu,3.); vec3 L=normalize(-q),key=normalize(uCam*vec3(-.5,.7,.25));
    vec3 rr=refract(rd,N,.90); float chord=2.*max(-dot(rr,q-cc),.02)*1.; vec2 nu=ball(q-cc,rr,r*.44);
    float g1=0.,g2=0.,dots=0.,gleam=0.;
    for(int j=0;j<5;j++){float m=octaves(j==0?(q+rr*.18)*vec3(3.,5.,3.)+h*9.:j==1?(q+rr*.55)*2.6+h*5.:j==2?(q+rr*.10)*15.:j==3?(q+rr*.35)*11.:q*9.,j>1); // again one place that asks
      if(j==0)g1=m; else if(j==1)g2=m; else if(j==2)dots=smoothstep(.74,.90,m); else if(j==3)dots+=.7*smoothstep(.76,.9,m); else gleam=m;} // the dots: grains swim at two depths under the wall
    vec3 hue=mix(mix(uLit,uLamp,h*h*.5),uMid*2.6+uLit*.25,step(.62,fract(h*5.3))*.75);
    float inside=nu.x<1e5?max(nu.x,0.):chord,thick=1.-exp(-inside*1.35*(.45+1.2*g2*g2));
    float near=1./(1.+dot(q,q)*.07),key1=max(dot(N,key)*.6+.4,0.),lampward=smoothstep(-.25,1.,dot(N,L)); // one light: the way on. Whoever faces it is lit, the nearer the more, and the side toward us sinks into shade
    vec3 gel=(mix(uMid*.40,hue*.50,smoothstep(.25,.85,g1)*.6)+hue*dots*(.42+2.4*uSnare*step(fract(h*7.+uPick),.6)))*(key1*.21+.04+lampward*near*3.0); // a snare lights the grains of other cells each time
    c=mix(back(q,rr,R)*mix(vec3(1.),hue,.4),gel,thick);
    if(nu.x<1e5){ vec3 p=q-cc+rr*nu.x,m=normalize(p); float knots=smoothstep(.34,.72,ns(p*13./r+h*20.)*.6+ns(p*31./r)*.4),mm=clamp(dot(m,-rr),0.,1.);
      vec3 seed=mix(uDark+uMid*.20,mix(uMid*1.1,uLamp,.18),knots*.8)*(.09+.36*max(dot(m,key),0.)+1.5*near*smoothstep(-.3,1.,dot(m,L)))+uLit*(.05+.35*near)*pow(1.-mm,2.); c=mix(c,seed,exp(-max(nu.x,0.)*.8)*smoothstep(0.,.35,mm)); }
    c*=mix(.22+.78*ao,1.,f); c+=hue*f*(.05+1.15*near*lampward)*(.4+.6*ao)+vec3(1.,.9,.8)*pow(max(dot(N,normalize(L-rd)),0.),36.)*.22*near*(.4+gleam);
    c+=(hue*.22+c*.38)*g*smoothstep(1.,6.,t); // and the light of the way on goes with it. A cell close to the eye only swells: it is half the picture, which would flash
    c=mix(bg,c,exp(-max(t-1.,0.)/(R*.75+4.)));
  }
  // The cell that holds the way on. Its wall is only a film, and we pass through it.
  vec2 w=ball(o,rd,1.345); if(w.x<1e5)w=ball(o,rd,1.32+.05*(ns(rd*4.+uT*.3)-.5)); if(w.x>0.&&w.x<T){ vec3 n=normalize(o+rd*w.x); float mu=dot(n,-rd),f=pow(max(1.-mu,0.),2.6),g=fbm(n*5.+uSeed); c=mix(c,uMid*.5+uLit*.35*g,.16+.30*f)+uLit*f*.75*(.5+g); }
  return c*.74;
}
`

export const TRUNK_SHAPE = /* glsl */`
vec4 trunkShape(vec4 a){
  float h=fract(a.x*17.31+a.y*43.17);
  return vec4(h,sin(h*40.),cos(h*70.),a.w-4.8-4.*fract(h*7.7));
}
`
export const FOREST = TRUNK_SHAPE + /* glsl */`
uniform highp sampler2D uTrunks; uniform float uTowns; vec4 gA; vec2 gE; float gK,gN,gTY; // the trunk we stand before: its row, the offset from its axis, what was met, its number, its town
#ifdef TRUNK_SHEET
uniform highp sampler2D uTrunkShape;
#endif
float map(vec3 q){
  if(q.y>19.)return q.y-17.4;
  vec2 b=floor(q.xz/7.); float d=3.2,wave=swell(q);
  for(int n=0;n<4;n++){ ivec2 i=ivec2(b)+ivec2(n&1,n>>1); vec4 a=texelFetch(uTrunks,i&31,0); if(a.z<=0.)continue;
    vec2 e=q.xz-(vec2(i)+a.xy)*7.; if(length(e)>a.z*2.4+d+2.9)continue; // it sways by less than 2.3
    #ifdef TRUNK_SHEET
    vec4 pose=texelFetch(uTrunkShape,i&31,0);
    #else
    vec4 pose=trunkShape(a);
    #endif
    float h=pose.x,up=a.w-q.y; e-=(vec2(sin(q.y*.17+h*40.),cos(q.y*.14+h*70.))-pose.yz)*.8; float l=length(e);
    if(l>a.z*2.4+d+.6)continue;
    float ty=pose.w,yy=(q.y-ty)/1.05,row=floor(yy+.5),in1=2.6-abs(row)-.01; bool town=in1>0.&&h>uTowns; float r=a.z*(1.-.018*q.y)*sqrt(clamp(up/4.,0.,1.))*(1.+(town?.12:.42)*wave);
    float least=max(l-max(r*1.07+.03,town?a.z*2.3:0.),-up-.2); if(least>.9){d=min(d,least);continue;} // too far for its bark and its houses to matter
    float ang=atan(e.y,e.x);
    float s=max(l-r-.07*r*sin(ang*7.+q.y*.5+h*30.+2.*sin(q.y*.3))-.03*sin(ang*17.-q.y*.8),-up-.2);
    float kind=0.;
    if(town){ float hh=h13(vec3(row,h*91.,2.)),rs=a.z*(1.22+.75*hh*hh)*(1.+.16*sin(ang*3.+hh*30.)); float y1=(yy-row)*1.05+.10*(l-r); float sh=max(l-rs,abs(y1)-.05-.07*smoothstep(rs,r,l))*.8; if(sh<s){s=sh;kind=1.;} }
    if(s<d){d=s;gA=a;gE=e;gK=kind;gN=h;gTY=ty;}
  }
  float cy=max(q.y,0.); if((length(q.xz)-1.65-cy*(.05+.012*cy))*.85>d)return d; // the cord hangs near the middle, and a snare swells its beads
  float bead=smoothstep(.30,.0,abs(fract(cy*.62+.35*sin(cy*1.7))-.5)); float cord=max(length(q.xz-vec2(sin(cy*.42)*.85+cy*cy*.012,sin(cy*.31)*.7-cy*.05)*smoothstep(.6,5.,cy))-.013-(.055+.13*uSnare)*bead*smoothstep(1.4,2.,cy),-q.y)*.85; if(cord<d&&q.y<17.){d=cord;gK=2.;}
  return d;
}
float bare(vec3 q){return map(q)*.80;}
vec3 back(vec3 o,vec3 rd,float R){
  float n=fbm(rd*vec3(3.,1.6,3.)+uSeed); vec3 c=mix(uMid*.95,uDark,smoothstep(-.55,.35,rd.y+.35*(n-.5)))*(.55+.7*n); // light comes up from below, where more towns are
  float ca=length(cross(o,rd)),w=ca/(R*.10+.8); return c*.75+uLamp*(.20+.05*uBeat)/(1.+w*w)+uLamp*.35/(1.+w*w*22.);
}
vec3 trace(vec3 o,vec3 rd,out float T){
  float R=length(o),t=0.,far=R*1.5+42.; bool got=false; if(o.y>19.&&rd.y<0.)t=(o.y-18.)/-rd.y;
  t=max(t,gFrom); far=min(far,gFar); for(int i=0;i<STEPS;i++){if(t>far)break; float d=map(o+rd*t); if(d<.0011*t+.002){got=true;break;} t+=d*.80;}
  vec3 bg=back(o,rd,R),c=bg; T=1e4; if(!got)return c;
  T=t; vec3 q=o+rd*t; float e=.01+.0011*t; vec4 a=vec4(0.); vec2 ax=vec2(0.); float kind=0.,h=0.,ty=0.,ao=0.;
  vec3 N=vec3(0.); for(int j=0;j<6;j++){vec3 w=corner(j); float m=map(q+(j<4?w*e:j==4?vec3(0.):N*.7)); if(j<4)N+=w*m; else if(j==4){a=gA;ax=gE;kind=gK;h=gN;ty=gTY;N=normalize(N);} else ao=clamp(m/.7,0.,1.)*.75+.25;} // one place asks, see the storm
  float ang=atan(ax.y,ax.x),l=length(ax),mu=clamp(dot(N,-rd),0.,1.),f=pow(1.-mu,3.);
  float px=t*.0013; vec3 moon=normalize(vec3(-.5,.75,.35)),L=-q; float dl=length(L); L/=dl;
  float bark=fbm(vec3(ang*5.*a.z,q.y*.55,h*30.)),hair=ns(vec3(ang*34.*a.z,q.y*1.3,h*9.)),moss=smoothstep(.45,.7,fbm(q*.45+h*3.));
  vec3 skin=mix(uDark*4.+uMid*.35,mix(uMid*1.2,uLit*.42,moss),bark*.9)*(.55+.75*hair);
  float high=smoothstep(-26.,14.,q.y),key=max(dot(N,moon)*.75+.25,0.),town=exp(-pow(abs((q.y-ty)/3.4),2.))*step(uTowns,h);
  c=skin*(key*(.10+.38*high)*ao+.03)+uLit*f*.10*high*ao; // the night of this place. Its one light is the lamp at the foot
  c+=skin*uLamp*(.55+.45*max(dot(N,L),0.))*max(dot(N,L)+.25,0.)*130./(40.+dl*dl)*ao;                // the lamp lights what stands round it
  c+=skin*uLamp*town*.55*(.4+.6*max(-N.y,0.))*ao;                                                  // and each town its own trunk
  c+=(skin*uLamp*1.5+uLamp*.04)*swell(q)*(.35+.65*mu)*ao;                                            // the swelling carries the lamp's light with it
  if(kind>1.5){float cy=max(q.y,0.),bead=smoothstep(.30,.0,abs(fract(cy*.62+.35*sin(cy*1.7))-.5)); c=uMid*.35+uLamp*(.05+(1.15+1.2*uSnare)*bead*bead*mu);}
  else{
    float yy=(q.y-ty)/1.05,row=floor(yy+.5),near=smoothstep(.16,.05,px);
    if(kind<.5&&h>uTowns&&abs(row)<2.6){ // windows, some warm, some dark, a few with someone walking past
      float cols=floor(6.2831853*a.z/.34),u=(ang/6.2831853+.5)*cols,id=floor(u); vec2 w=vec2(fract(u)-.5,fract(yy+.5)-.5); float on=h13(vec3(id,row,h*77.)),lit=step(.48+.35*uTowns,on)*(.45+.9*fract(on*13.));
      lit*=1.-.5*smoothstep(.2,.0,abs(fract(on*7.+uT*.05)-.5)); float pane=smoothstep(.30,.22,abs(w.x))*smoothstep(.26,.19,abs(w.y-.02))*(1.-.55*smoothstep(.05,.02,abs(w.x)));
      c+=mix(uLamp,uLamp.zyx*.8+.2,step(.93,on))*mix(.20,pane*lit*1.25,near);
    }
    if(kind>.5){ float u=ang*a.z*3.2,on=h13(vec3(floor(u),row,h*33.)),p=length(vec2((fract(u)-.5)*.31*l/a.z,l-a.z*(1.16+.24*on))); c=c*.85+step(.55,on)*uLamp*(smoothstep(.075,.03,p)*2.0+.28*exp(-p*7.))*near+uLamp*.012; }
  }
  return mix(bg,c,exp(-max(t-R*.75,0.)/(R*.55+9.)));
}
`

export const STORM = /* glsl */`
const float RP=.42; uniform float uTurn; vec3 swirl(vec3 n,float w){float c=cos(w),s=sin(w); return n*c+cross(uAxis,n)*s+uAxis*dot(uAxis,n)*(1.-c);}
// Height of the cloud over direction n, 0 is clear air. The storm winds round uAxis; its eye is a well with a high wall.
float heap(vec3 p){float a=abs(2.*ns(p)-1.); return a*(2.-a);}
float cloud(vec3 n,int fine){
  float ax=dot(n,uAxis),rho=ax>0.?length(n-uAxis*ax):1.,reach=smoothstep(1.05,.45,rho),wind=-1.9*log(max(rho,.16)/.7)*smoothstep(1.,.75,rho); vec3 m=swirl(n,wind+uTurn*reach),m2=swirl(n,wind*.45+uTurn*1.3*reach);
  float f=ns(m*3.1+uSeed)*.50+heap(m2*6.5+3.)*.30; f+=fine>0?heap(m2*15.+f*2.)*.19+heap(m2*36.)*.110:.10; if(fine>1)f+=heap(m2*85.)*.045+heap(m2*190.)*.018-.02;
  vec3 u=normalize(cross(uAxis,vec3(.31,.2,.9))),w=cross(uAxis,u); float arm=.5+.5*cos(atan(dot(m,w),dot(m,u))*3.);
  float x=max(f+reach*(.10+.20*arm)-mix(.43,.33,reach),0.)/.5,h=x*x*1.5/(.45+x*x+.25*x); // never quite flat on top: a level top shows as a painted patch
  h+=reach*.45*arm*f*f*1.6; float r=rho/.26;
  return h+1.25*exp(-pow(abs((r-1.35)/.36),2.))*(.35+1.1*f);
}
float well(vec3 n){float ax=dot(n,uAxis); return ax>0.?smoothstep(.33,.17,length(n-uAxis*ax)):0.;}
float over=0.; // the height of the cloud where map() last looked
float map(vec3 q,int fine){vec3 e=q+uAxis*.385; float l=length(e); if(l>RP+.16)return l-RP-.12; vec3 n=e/l; float w=well(n); float wall=w*(1.-w)*4.; if(wall>.02&&fine>0){vec3 s=swirl(q,l*14.+uTurn*1.5); wall*=.022*heap(s*19.)+.011*heap(s*43.)+(fine>1?.005*heap(s*100.):0.);}else wall*=.018; over=cloud(n,fine)+.9*swell(q*1.9); return l-RP-.052*over*(1.-.6*w)+w*w*.17-wall;}
vec3 back(vec3 rd){float n=fbm(rd*2.3+uSeed),m=fbm(rd*vec3(3.,9.,3.)+n*2.); return mix(uDark,uMid*.55,smoothstep(.35,.8,n*.6+m*.5))+uLit*.10*pow(m,3.);}
vec3 trace(vec3 o,vec3 rd,out float T){
  vec3 C=-uAxis*.385,e=o-C; vec2 b=ball(e,rd,RP+.16); vec3 side=normalize(cross(uAxis,vec3(.15,1.,.1))),sun=normalize(side*.95+uAxis*.16+vec3(0.,.25,0.)); T=1e4;
  float ca=length(cross(e,rd)),R=length(o); vec3 pn=normalize(e+rd*max(-dot(e,rd),0.)); float day=smoothstep(-.35,.6,dot(pn,sun));
  vec3 bg=back(rd)+mix(uMid,uLit,.35)*exp(-max(ca-RP,0.)/.035)*(.12+.95*day),c=bg; if(b.y<0.)return c;
  float t=max(b.x,0.),d=1.,far=min(b.y,gFar); bool got=false; for(int i=0;i<STEPS;i++){if(t>far)break; d=map(o+rd*t,1); if(d<.0008*t+.00015){got=true;break;} t+=d*.72;}
  if(!got&&t<far&&d<.05)got=true; if(!got)return c;
  T=t; vec3 q=o+rd*t; float s=.0006+.0016*t; // One place asks for the cloud's height near the point met, eleven times: a phone's compiler copies all of the cloud for each place that asks.
  vec3 N=vec3(0.),n=normalize(q-C); float d0=0.,sh=1.,hollow=0.;
  for(int j=0;j<12;j++){
    vec3 w=corner(j); float i=float(j-4),g=.010+.0052*i*i; // 0..3 the slope, 4..9 the shade from the coarse surface under us, or its difference from the fine one paints patches, 10 the hollow
    float m=map(j==11?C+n*RP:q+(j<4?w*s:j==4?vec3(0.):j<10?sun*g:n*.03),j<4?2:j<10?0:1);
    if(j<4)N+=w*m; else if(j==4)d0=m; else if(j<10)sh=min(sh,clamp(.72+(m-d0)/g*1.1,0.,1.)); else if(j==10)hollow=clamp((m-d)/.03,0.,1.);
  }
  N=normalize(N);
  float h=over,hole=well(n),wrap=max(dot(normalize(N+n*.45),sun)*.62+.38,0.),up=dot(n,sun),dusk=smoothstep(-.18,.35,up);
  sh=sh*sh*(3.-2.*sh)*(1.-.88*smoothstep(.25,.8,hole)); vec3 tq=swirl(q,1.3*log(max(length(q),.03))); 
  float fluff=0.,land=0.,grid=0.,town=0.;
  for(int j=0;j<6;){ // again one place that asks
    vec3 p=j==0?tq*34.:j==1?tq*83.+3.:j==2?tq*190.:j==3?n*5.2+uSeed+8.:j==4?n*150.:n*22.+3.;
    float m=octaves(p,j!=3); if(j<3)fluff+=m*(j==0?.45:j==1?.33:.22); else if(j==3)land=m; else if(j==4)grid=m; else town=m; j++;
  }
   vec3 tops=mix(uLit,vec3(1.35,1.22,1.15),.40)*.60*mix(vec3(1.),vec3(1.08,.62,.55),smoothstep(.55,.0,up)),shade=(uMid*1.2+uLit*.05)*(.7+.7*hollow);
  vec3 cl=mix(shade*(.10+.45*dusk),tops*.80,wrap*sqrt(wrap)*sh*dusk*(.55+.60*fluff))*(.70+.50*fluff)*(.35+.65*hollow)*(.62+.38*max(smoothstep(.0,1.3,h),hole)); cl+=uLit*.22*pow(1.-clamp(dot(N,-rd),0.,1.),3.)*dusk;
  // Under the cloud: a dark sea, shores, and the lamps of towns along them.
  float shore=smoothstep(.09,.0,abs(land-.52)),fade=smoothstep(.0032,.0010,t*.0013),lamps=mix(.10,smoothstep(.70,.90,grid),fade)*smoothstep(.40,.62,town);
  vec3 low=mix(vec3(.004,.030,.075)+uDark*.5,vec3(.05,.10,.09)+uMid*.22+uLit*.04,smoothstep(.50,.56,land))*(.35+.8*dusk*sh)+uLamp*lamps*(shore+.35*step(.52,land))*1.5+uLit*.35*dusk*pow(max(dot(reflect(rd,n),sun),0.),24.)*step(land,.5);
  c=mix(low,cl,max(smoothstep(.02,.30,h),smoothstep(.0,.25,hole)));
  float dl=length(q); float by=smoothstep(1.1,.35,R); c*=mix(1.,.20,by); c+=mix(uMid,uLit,.6)*uWin*smoothstep(-.15,.9,dot(N,-q/dl))*(.55+.45*fluff)*(.006+.006*by)/(.008+.014*by+dl*dl)*(.15+.85*hollow)*(1.+1.2*hole);       // the light of the world in the eye climbs its wall
  c+=mix(uLit,uWin,.5)*swell(q*1.9)*(.04+.26*hollow)*max(1.-hole,.3);                                   // each kick goes out from the eye as a ring, with its light
  float rim=hole*(1.-hole)*4.; c+=mix(uWin,uLit,.3)*uSnare*rim*rim*(.38+.35*hollow);                     // a snare lights the rim of the eye
  return mix(bg,c*.44,mix(1.,exp(-t/2.2),.55))+uMid*.16*day*(1.-.8*by)*pow(1.-clamp(dot(n,-rd),0.,1.),2.); // under the bend of the film curve, or the relief burns flat
}
`
