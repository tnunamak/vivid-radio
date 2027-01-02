// What the hands play with: the round stage that is the moon, the dancer in the long red dress, the threads, and the dark blue air round them. The stage lies in the origin.
import {SUMS as FEW} from "./night-marionette-hands.js"
import {HER} from "./night-her.js"
export const S = 2.2 // metres to one of the scene's own measures: the dancer is a little under four metres tall, her theatre some thirty-five across
const SUMS = FEW + /* glsl */`float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y);
  float b=mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y);return mix(a,b,f.z);}
`
export const RADIUS = 1.75, LINES = 40

/** A net of nx by ny cells, several copies in one drawing, made in pieces: position is (0..1 along, 0..1 across, which copy). */
export function* net(THREE, nx, ny, copies = 1, Kind = THREE.BufferGeometry) {
  const each = (nx + 1) * (ny + 1), at = new Float32Array(each * copies * 3), index = new Uint16Array(nx * ny * 6 * copies); let p = 0, q = 0
  for (let c = 0; c < copies; c++) for (let i = 0; i <= nx; i++) { for (let j = 0; j <= ny; j++) { at[p++] = i / nx; at[p++] = j / ny; at[p++] = c; if (i < nx && j < ny) { const a = c * each + i * (ny + 1) + j, b = a + ny + 1; index[q++] = a; index[q++] = b; index[q++] = a + 1; index[q++] = b; index[q++] = b + 1; index[q++] = a + 1 } } if (i % 8 === 7) yield "a net" }
  const g = new Kind(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g
}

// The air is asked for by a direction, so that it stays where it is while the eye goes up and looks down. s: the great picture's own flat measure, as its eye sees it.
export const SKY_VERT = /* glsl */`varying vec2 v; varying vec3 vRay;
void main(){ v=position.xy*.5+.5; vRay=transpose(mat3(viewMatrix))*vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = SUMS + /* glsl */`uniform sampler2D uPuff; uniform float uTime,uMoon,uWarm,uRose,uStretch,uOpen; varying vec2 v; varying vec3 vRay;
void main(){ vec3 d=normalize(vRay); vec3 cam=cameraPosition/2.2; vec2 s=vec2(d.x,d.y*.4695-d.z*.8829)/(.35+abs(d.y*.8829+d.z*.4695)*.65);
  vec2 w=vec2(uTime*.0016,uTime*.0007); vec4 a=texture2D(uPuff,s*.55+w),b=texture2D(uPuff,s*1.55-w*1.6+.3+a.a*.06),e=texture2D(uPuff,s*3.9+w*2.+.7);
  float m=.42*a.a+.24*a.r+.22*b.r+.12*e.r,bank=ss(.36,.74,m);
  vec3 c=vec3(.0022,.0045,.0115)+vec3(.0040,.0100,.0225)*bank;
  // behind the dancer the lamp hangs in the haze, hardly seen
  if(uMoon<.9999){ vec3 o=normalize(vec3(0.,1.25,0.)-cam); vec2 by=d.xy-o.xy; float beam=exp(-sq(by.x/(.050+.20*(1.-ss(-.26,.34,by.y)))));
  c+=(vec3(.026,.0175,.0105)*beam*ss(-.24,-.10,by.y)*(.70+.35*a.a)+vec3(.020,.0115,.0060)*exp(-sq(length(by)/.17)))*uWarm*(1.-uMoon);
  c+=vec3(.0020,.0085,.0200)*exp(-sq(distance(d,o)/.46))*(.15+1.5*bank)*(1.-uMoon); }
  // round the moon the air is calm and blue; high up the evening is left in the undersides of the clouds
  float r=length(s*vec2(1.,.92)); c+=vec3(.012,.021,.048)*(.62*exp(-sq(r/.20))+.30*exp(-r*5.5))*uMoon*(.45+.9*bank);
  float high=ss(.10,.38,s.y)*uRose; if(high>0.&&m>.44){ float under=sat(.5+(a.r-texture2D(uPuff,s*.55+w+vec2(0.,-.035)).r)*2.6);
  c+=(vec3(.100,.030,.040)*under*under+vec3(.012,.014,.040))*ss(.44,.80,m)*high*.9; }
  vec2 g=s*46.,cell=floor(g),f=fract(g)-.5; float h=h3(vec3(cell,3.)); vec2 at=vec2(h3(vec3(cell,7.)),h3(vec3(cell,11.)))*.6-.3; // a few stars
  if(h>.9)c+=vec3(.72,.80,1.)*ss(.90,1.,h)*exp(-dot(f-at,f-at)*mix(260.,90.,h3(vec3(cell,5.))))*(.45+.25*sin(uTime*(.5+h3(vec3(cell,9.)))+h*40.))*(1.-.9*bank)*ss(-.10,.25,s.y)*(.35+.65*uMoon);
  // the light round the moon lies in the moon's own plane: a ring for whoever looks down, a low shine for whoever stands before the stage
  vec3 P=cam+d*cam.y/max(-d.y,.002); float ring=max(length(P.xz/vec2(1.,uStretch))/${RADIUS.toFixed(2)}-.985,0.); c+=(vec3(1.,.86,.66)*.20*exp(-ring*17.)+vec3(.46,.50,.72)*.060*exp(-ring*3.))*uMoon;
  c*=mix(.50,1.,ss(.04,.56,v.y)); gl_FragColor=vec4((c+(h3(vec3(gl_FragCoord.xy,1.))-.5)*.0012)*uOpen,uOpen); }`

// The stage: pale stone with the seas of the moon on it from the first second. Under the lamp one sees a floor; from high above it is the full moon.
export const STAGE_VERT = /* glsl */`uniform float uStretch,uMoon; varying vec3 vP,vQ;
void main(){ float a=position.y*6.2831853,r=min(position.x/.9,1.),low=step(.95,position.x); vec2 q=vec2(cos(a),sin(a))*r; vQ=vec3(q,low);
  vP=vec3(q.x*${RADIUS.toFixed(2)},-.11*low*(1.-uMoon),q.y*${RADIUS.toFixed(2)}*uStretch); gl_Position=projectionMatrix*viewMatrix*vec4(vP*2.2,1.); }`
export const STAGE_FRAG = SUMS + HER + /* glsl */`uniform sampler2D uPuff; uniform vec3 uAt; uniform float uMoon,uWarm,uFlare,uCommonLight; varying vec3 vP,vQ;
void main(){ vec2 q=vQ.xy; float r=length(q),z=sqrt(max(1.-r*r,0.)); vec2 b=q*(1.+.22*r*r*r); // the land is drawn together towards the edge, as on a ball
  vec4 t=texture2D(uPuff,b*.55+.13),f=texture2D(uPuff,b*1.9+.4); float m1=n3(vec3(b*1.7+3.1,.5)),m2=n3(vec3(b*4.1+t.a*.8+7.,2.5)),m3=n3(vec3(b*15.+1.,5.5));
  float sea=ss(.38,.68,m1*.66+m2*.34),stone=mix(1.,.56,sea)*(.80+.20*m3+.16*(f.r-.5)*(1.-.6*sea));
  for(int i=0;i<7;i++){ float k=float(i); vec2 at=vec2(h3(vec3(k,1.,4.)),h3(vec3(k,8.,2.)))*1.7-.85; float R=.030+.045*h3(vec3(k,3.,9.)),l=length(b-at)/R; stone*=1.+.10*exp(-sq((l-1.)*2.6))-.10*(1.-ss(.2,1.1,l)); stone+=.09*exp(-l*.5)*(1.-sea); } // round old wounds, and the pale dust about them
  vec2 d=vP.xz-uAt.xz; float under=exp(-dot(d,d)/(uFlare*uFlare*.80)),pool=exp(-r*r*2.1),lip=exp(-max(1.-r,0.)*46.);
  vec3 lamp1=vec3(1.,.62,.33)*.50*pool*(1.-.80*under)*uWarm+vec3(.012,.022,.062);
  vec3 floor1=vec3(.92,.85,.82)*stone*lamp1+vec3(.34,.20,.13)*lip*.22*uWarm;
  vec3 white=mix(vec3(1.,.85,.62),vec3(.70,.72,.90),.45*sea+.30*(1.-z))*stone*.58*(.30+.70*sqrt(z))*(1.-.60*under)*(.84+.16*dot(q,vec2(-.5,.8)));
  vec3 c=mix(floor1,white,uMoon); c*=1.-.80*vQ.z*(1.-uMoon); c+=her(vP*2.2,vec3(0.,1.,0.))*.30*stone; gl_FragColor=vec4(c*uCommonLight,1.); }`

// Light on the dancer: the lamp from above, a little blue from the night, and later the white ground that shines up and the rose of the hands
const LIGHT = /* glsl */`uniform float uMoon,uWarm;
vec3 lit(vec3 n){ float w=sat(dot(n,vec3(-.330,.840,.430))*.74+.26); vec3 c=vec3(1.,.72,.44)*1.25*w*w*uWarm+vec3(.06,.10,.26)*(.20+.16*n.y);
  return c+uMoon*(vec3(1.,.84,.74)*.80*sq(sat(dot(n,vec3(-.38,.72,.58))*.66+.34))+vec3(1.,.88,.72)*.22*sat(.35-.65*n.y)); }
`
// The skirt hangs from the waist in folds and swings with its own weight. position.x from waist to hem, .y round
export const SKIRT_VERT = SUMS + /* glsl */`uniform vec3 uAt,uTwist,uSwing; uniform float uFlare,uFly,uTime,uLift; varying vec3 vP,vN; varying float vS,vFold;
float fold(float s,float a){ float w=a+.35*sin(a*2.+.7)+.16*s*sin(a*3.+uTime*.5); return .46*cos(w*11.)+.30*cos(w*17.+1.3+s*1.6)+.24*cos(w*6.-.8*s+2.); }
vec3 skirt(float s,float t){ float a=t*6.2831853,pleat=fold(s,a),r=mix(.100,uFlare,pow(max(s,0.),mix(1.55,1.06,uFly)))*(1.+.17*pleat*s*(.6+.4*s));
  float turn=mix(mix(uTwist.x,uTwist.y,ss(0.,.5,s)),uTwist.z,ss(.35,1.,s))+a,hem=mix(.030,.36,uFly);
  float y=mix(1.0,hem,pow(max(s,0.),mix(1.,1.3,uFly)))+uLift*(1.-s)+(.014+.085*uFly)*s*s*sin(a*3.+uTime*1.1)+.05*uFly*s*s*s*sin(a*5.-uTime*1.5);
  return vec3(cos(turn)*r,y,-sin(turn)*r)+uAt*vec3(1.,0.,1.)+uSwing*s*s; }
void main(){ float s=position.x,t=position.y; vec3 o[3]; for(int i=0;i<3;i++) o[i]=skirt(s+(i==2?.015:0.),t+(i==1?.003:0.));
  vec3 p=o[0],n=cross(o[2]-p,o[1]-p); vN=n/max(length(n),1e-9); vP=p; vS=s; vFold=.5+.5*fold(s,t*6.2831853); gl_Position=projectionMatrix*viewMatrix*vec4(p*2.2,1.); }`
export const SKIRT_FRAG = SUMS + HER + LIGHT + /* glsl */`uniform float uCommonLight; varying vec3 vP,vN; varying float vS,vFold;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition/2.2-vP); float back=dot(N,V)<0.?1.:0.; if(back>.5)N=-N; float f=sat(dot(N,V)),deep=mix(1.,.10+.90*sq(ss(.05,.92,vFold)),ss(.03,.35,vS));
  vec3 l=lit(N),H=normalize(V+vec3(-.33,.84,.43)); float shine=pow(sat(dot(N,H)),14.),on=uWarm+uMoon;
  vec3 c=vec3(.400,.0060,.0160)*l*deep;                                              // silk, dark in its folds
  c+=vec3(.80,.050,.026)*(.04+.13*ss(.25,1.,vS))*sq(vFold)*on*(.35+.65*l.r);          // the light goes through where it is one fold thin
  c+=vec3(1.,.34,.20)*shine*.20*deep*on+vec3(1.,.24,.10)*.13*sq(1.-f)*on*(.3+.7*deep); // a shine along the folds, and a warm edge
  c+=vec3(1.,.40,.18)*.20*ss(.965,1.,vS)*on*(.3+.7*vFold); c*=1.-.72*back; c+=her(vP*2.2,N)*vec3(.30,.02,.03); gl_FragColor=vec4(c*uCommonLight,1.); }`

// The body: five soft tubes, each along four points: trunk, neck and head, knot of hair, two arms. position: along, round, which tube
export const BODY_VERT = SUMS + /* glsl */`uniform vec3 uBone[20]; uniform vec3 uFront; varying vec3 vP,vN; varying vec3 vS;
float thick(float k,float s){
  if(k<.5)return mix(mix(.102,.074,ss(0.,.42,s)),mix(.108,.042,ss(.74,1.,s)),ss(.40,.74,s));
  if(k<1.5){float e=(s-.66)/.34;return max(sqrt(max(1.-e*e,0.))*mix(.046,.077,ss(.38,.80,s)),mix(.040,.026,ss(0.,.30,s))*(1.-ss(.45,.72,s)));}
  if(k<2.5)return sqrt(max(1.-sq(2.*s-1.),0.))*.060;
  return (mix(.046,.033,ss(0.,.55,s))-.016*ss(.55,.84,s)+.009*ss(.84,.91,s)*(1.-ss(.91,1.,s)))*sqrt(max(1.-sq(max(s-.90,0.)/.10),0.)); }
void main(){ float s=position.x,m=1.-s,a=position.y*6.2831853,k=position.z; int i=int(k+.5)*4; vec3 A=uBone[i],B=uBone[i+1],C=uBone[i+2],D=uBone[i+3];
  vec3 p=A*m*m*m+B*3.*m*m*s+C*3.*m*s*s+D*s*s*s,T=(B-A)*m*m+(C-B)*2.*m*s+(D-C)*s*s; T/=max(length(T),1e-4);
  vec3 S=cross(T,uFront); S/=max(length(S),1e-3); vec3 F=cross(S,T),out1=S*cos(a)+F*sin(a)*(k<.5?.74:1.);
  p+=out1*thick(k,s); vN=normalize(S*cos(a)+F*sin(a)+T*1e-3); vP=p; vS=vec3(s,k,sin(a)); gl_Position=projectionMatrix*viewMatrix*vec4(p*2.2,1.); }`
export const BODY_FRAG = SUMS + HER + LIGHT + /* glsl */`uniform float uCommonLight; varying vec3 vP,vN; varying vec3 vS;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition/2.2-vP); float s=vS.x,k=vS.y,thin=sq(1.-sat(dot(N,V)));
  vec3 skin=vec3(.62,.36,.27),hair=vec3(.022,.012,.020),red=vec3(.40,.006,.016),tone=skin;
  if(k<.5)tone=mix(red,skin,ss(.76,.79,s)); else if(k<1.5)tone=mix(skin,hair,max(ss(.78,.84,s),ss(.44,.52,s)*(1.-ss(.20,.45,vS.z)))); else if(k<2.5)tone=hair;
  vec3 c=tone*lit(N)*.80+vec3(.70,.28,.14)*.16*thin*(uWarm+uMoon*.7)+her(vP*2.2,N)*tone*.7; gl_FragColor=vec4(c*uCommonLight,1.); }`

// The threads. what: where on the dancer, which fingertip, a number of its own, 0 to 3 of the strands. uFall: seconds since the hands let go: then each comes loose in its time, and sinks as one long shining line
export const LINE_VERT = SUMS + /* glsl */`attribute vec4 what; uniform vec3 uAnchor[5],uTip[10]; uniform float uTime,uFall,uPixel; varying float vA,vX,vOwn,vLate,vFat,vY,vMore,vYw;
float after(){ return mod(what.y,5.)*.26+floor(what.y/5.)*.14+what.z*.25; } // one finger after the other
vec3 way(float s){ vec3 A=uAnchor[int(what.x+.5)],B=uTip[int(what.y+.5)],p=mix(A,B,s); float h=what.z,g=h*6.2831853+what.w*1.7,bow=s*(1.-s);
  p.x+=.22*bow*sin(s*4.+uTime*.55+h*20.); p.z+=.22*bow*sin(s*3.-uTime*.45+h*30.); p+=vec3(cos(g),0.,sin(g))*.66*bow*step(.5,what.w);
  float t=max(uFall-after(),0.),loose=ss(0.,4.6,t),own=fract(h*17.37+what.w*.31),side=(own-.5)*7.0; // from the fan into a slow rain: upright in the picture, each in its own place
  vec3 down=vec3(0.,-.4695,.8829),hang=vec3(side*2.2,4.4,1.32)+vec3(0.,.4695,-.8829)*(s-.35)*(9.24+5.28*fract(h*9.1)); 
  p=mix(p,hang,loose); p+=down*(2.09*(t-(1.-exp(-t*.9))/.9)*(.75+.6*fract(h*5.3))); float y=dot(p,-down)/2.2; // all of them in one slow wind
  p.x+=(.75*sin(y*.75+p.x*.16+uTime*.42)+.29*sin(y*1.7-p.x*.23-uTime*.55))*ss(0.,2.4,t); return p; }
void main(){ float s=position.x; vec3 o[2]; for(int i=0;i<2;i++) o[i]=way(s+float(i)*.01); vec3 p=o[0],e=cameraPosition-p; float d=max(length(e),.01); vec3 S=cross(o[1]-o[0],e); S/=max(length(S),1e-6);
  float real=.0143,w=max(real,uPixel*d*.75); vFat=mix(.16,1.,real/w); vA=s; vX=position.y*2.-1.; vOwn=what.z; vLate=max(uFall-after(),0.); vY=dot(p,vec3(0.,.4695,-.8829))/2.2; vMore=step(1.5,what.w);
  vYw=p.y; gl_Position=projectionMatrix*viewMatrix*vec4(p+S*vX*w,1.); }`
export const LINE_FRAG = SUMS + /* glsl */`uniform float uClimb,uOn,uRun,uRunGlow,uMoon,uOwn,uShow; varying float vA,vX,vOwn,vLate,vFat,vY,vMore,vYw;
void main(){ float round1=sat(1.-vX*vX),on=1.-ss(uClimb-.14,uClimb+.01,vA),late=ss(.2,1.6,vLate);
  vec3 c=vec3(1.,.74,.48)*(.42*exp(-max(vY-.6,0.)*.60)+.012)*(.55+.6*vOwn);
  c=mix(c,mix(vec3(1.,.90,.74),vec3(1.,.66,.46),vA)*(.46+.34*vOwn),on);
  c+=vec3(1.,.80,.56)*(exp(-sq((vA-uClimb)/.05))*1.9+exp(-sq((vA-uRun)/.055))*uRunGlow);
  float ends=mix(1.,ss(0.,.22,vA)*(1.-ss(.70,1.,vA)),late),low=mix(1.,ss(-4.6,-1.4,vY),late); c=mix(c,vec3(1.,.76,.50)*(.16+.80*sq(fract(vOwn*7.7)))*(.60+.40*sin(vA*7.-vLate*1.8+vOwn*40.)),late);
  gl_FragColor=vec4(c*round1*ends*low*uOn*vFat*mix(1.,uMoon,vMore)*mix(1.,ss(21.,17.,vYw),(1.-uOwn)*(1.-uShow)),0.); } // before the moment the threads end in the dark over the roof, unseen from outside`

// The theatre she stands in, in metres: a small old opera house alone in the dark. A gilt arch with the red curtain drawn apart, two fluted columns under a round gable with lamps along its edge, a hall with lit windows
// all round it, a slate dome with a lantern on top, and below it a gilt bowl: nothing of it ends in a cut. The gate is the curtain's opening, 5.2 m across between the folds and 9 m high under the valance, its middle at [0, 5.5, 29.2].
// It thins into the dark as the eye climbs to the hands (uTheatre), and on the way back it stands again, hanging on their threads. The roof and the front are only there for whoever is outside (uRoof): the eye draws back through them.
export const ROOF = 31.6, HANG = [[-8.6, 20.6, 30], [8.6, 20.6, 30], [-9.5, 20.4, 3], [9.5, 20.4, 3], [0, 31, 11.6]] // its highest point, and where the threads hold it
export const THEATRE_VERT = /* glsl */`uniform float uTime; attribute float aKind; attribute vec2 aUV; varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
void main(){ vec3 p=position; if(aKind>1.5&&aKind<3.5) p.z+=sin(uTime*.7+aUV.x*9.+aUV.y*2.)*.05*aUV.y; vP=p; vN=normal; vUV=aUV; vKind=aKind; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const THEATRE_FRAG = SUMS + HER + /* glsl */`uniform float uMoon,uWarm,uTheatre,uGlow,uRoof,uAbove,uBare,uDusk; varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
void main(){ float k=floor(vKind+.5),a=uTheatre; if(a<.004||uRoof<.5&&(vP.z>26.||vP.y>14.9))discard; if(uBare>.5){ gl_FragColor=vec4(0.); return; } // only its depths are asked for
  vec3 P=vP,N=normalize(vN),V=normalize(cameraPosition-P),dx=dFdx(P),dy=dFdy(P); if(dot(N,V)<0.)N=-N; float fine=ss(.16,.02,length(dx)+length(dy)),w=uWarm*1.3; vec2 q=vUV;
  // what stands out of its surface, in metres, what it is made of, what shines by itself
  float h=0.,gold=0.,lit=ss(uDusk,uDusk*.55,length(P-vec3(0.,6.,31.))); // round the curtain the lamps still burn; what is further away than uDusk lies in the dusk, and is only dark stone with lit windows
  vec3 A=vec3(.36,.205,.195),E=vec3(0.);
  if(k==9.){ gold=1.; if(lit>0.){ float p=floor(q.y),v=q.y-p-.5; if(p==1.){ float f=.5+.5*sin(6.2832*(q.x/.80+abs(v)*1.35)); h=.11*sqrt(f+.02)*ss(.02,.16,abs(v)); } else if(p==2.){ float f=fract(q.x/.36)*2.-1.; h=.07*sqrt(max(1.-f*f,0.)); } else if(p==3.) { vec2 c=vec2((fract(q.x/.95)-.5)*.95,v*.85); float l=length(c); h=.10*ss(.40,.26,l*(1.16+.16*cos(6.*atan(c.y,c.x))))-.06*ss(.15,.08,abs(l-.10)*3.); } } } // gilt: plain, leaves, beads, roses
  else if(k<.5){ vec2 c=vec2((fract(q.x/5.)-.5)*5.,q.y-7.6); float d=max(c.y<0.?abs(c.x)-1.05:length(c)-1.05,-5.2-c.y),in1=ss(.03,-.03,d); // a wall with tall lit windows
    gold=ss(.40,.34,d)*(1.-in1); h=gold*.12-.05*ss(.06,.0,abs(fract(q.y/1.3)-.5)-.44)*step(q.y,1.5)*fine; A*=.86+.14*sin(q.y*.9);
    float bars=ss(.05,.09,abs(c.x))*ss(.05,.09,abs(fract(c.y/1.55+.5)-.5)*1.55),drape=.55+.45*sin(c.x*14.)*ss(.35,1.,abs(c.x)); E=vec3(1.,.43,.12)*(in1*(.12+.88*bars)*(.20+.55*ss(-5.,1.,c.y))*drape+.10*exp(-max(d,0.)*1.1)*(1.-in1))*w; }
  else if(k==1.){ vec2 c=vec2(fract(q.x)-.5,q.y-.24); float rib=ss(.465,.48,abs(c.x)),e=length(c*vec2(4.6,8.5)); vec2 t=vec2(q.x*7.,q.y*17.); t.x+=.5*mod(floor(t.y),2.); vec2 g=fract(t); // slates between gilt ribs, and round windows
    float slate=(1.-g.y)*ss(0.,.10,min(g.x,1.-g.x)),eye1=step(q.y,.9)*ss(1.02,.94,e); gold=max(rib,ss(1.55,1.48,e)*(1.-eye1)*step(q.y,.9)); A=vec3(.055,.105,.135)*(.72+.5*h3(vec3(floor(t),3.)))*mix(.8,.55+.5*slate,fine); h=gold*.14+slate*.05*fine*(1.-gold)*(1.-eye1); E=vec3(1.,.52,.19)*eye1*.62*w*(1.-.7*ss(.10,.05,min(abs(c.x)*4.6,abs(c.y)*8.5))); }
  else if(k==8.){ float r=length(q),t=atan(q.y,q.x); // in the gable a gilt moon among rays
    float m=ss(.330,.320,length(q-vec2(0.,.44)))*(1.-ss(.275,.265,length(q-vec2(.15,.53)))); float ray=ss(.42,.47,r)*ss(.93,.88,r)*ss(-.1,.25,sin(t*26.)); gold=max(m,ray*.75); h=m*.25+ray*.10; A=vec3(.035,.055,.16); }
  else if(k==11.) A=vec3(.44,.34,.30);
  h*=lit; if(lit>0.&&(h!=0.||k==9.||k==1.||k==8.||k<.5)){ vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); N=normalize(abs(det)*N-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*mix(.35,1.,fine)+1e-9); }
  // the lamps: a lantern on each side of the curtain, the light that falls out of it, the row along the gable. Above them the night, and later the hands
  vec3 dif=vec3(.10,.12,.20)*(.30+.85*sat(dot(N,vec3(-.47,.57,.67))))+vec3(.30,.15,.17)*uAbove*sq(.5+.5*N.y)+vec3(.085,.115,.235)*(1.-lit)*(.35+.65*sat(dot(N,vec3(-.47,.57,.67)))),R=reflect(-V,N),shine=vec3(0.),warm=vec3(1.,.60,.28)*w*lit;
  if(lit>0.&&(k<1.5||k>7.5))for(int i=0;i<3;i++){ float j=float(i); vec3 d=(i==0?vec3(P.x<0.?-7.5:7.5,7.3,30.9):i==1?vec3(0.,3.,34.):vec3(0.,18.,35.))-P; float r=dot(d,d),s=1./(1.+r*(i==0?.14:i==1?.030:.045)); d*=inversesqrt(r+1e-4); dif+=warm*(i==0?2.6:i==1?.80:1.1)*s*sat(dot(N,d)*.85+.15); if(gold>0.)shine+=warm*(i==0?4.5:2.6)*s*pow(sat(dot(R,d)),i==0?26.:12.); }
  vec3 c=A*dif;
  if(lit<=0.)c=mix(c,vec3(1.,.66,.27)*(dif*.17+vec3(.030,.040,.085)),gold); else if(gold>0.){ float f=sq(1.-sat(dot(N,V))); vec3 mirror=mix(vec3(.030,.014,.012),vec3(.30,.19,.13),ss(-.35,.25,R.y)*ss(.95,.15,R.y))+vec3(.16,.19,.32)*ss(.45,.95,R.y)+vec3(.40,.19,.17)*uAbove*ss(.1,.9,R.y);
  c=mix(c,vec3(1.,.66,.27)*(dif*.17+shine*.75+mix(vec3(.030,.040,.085),mirror*(.50+1.1*f),lit)),gold); } // stone and walls shine in no mirror
  c+=E;
  if(k>1.5&&k<3.5){ float fold=.5+.5*sin(vUV.x*22.+sin(vUV.y*3.)*1.2),deep=.18+.82*fold*fold; // red velvet in heavy folds, gold at the hem, footlamps below
    c=vec3(.34,.012,.030)*deep*(.35+.85*uWarm)+vec3(.55,.05,.03)*pow(max(fold,0.),6.)*.5*uWarm; c+=vec3(.45,.26,.07)*ss(.10,.02,vUV.y)*(.4+.6*fold); c+=vec3(.30,.13,.04)*ss(.55,.0,vUV.y)*uWarm; c*=.55+.45*sat(dot(N,V)); }
  else if(k==4.){ vec2 g=vec2((fract(P.z/4.2)-.5)*4.2,(fract((P.y-1.)/4.4)-.5)*4.4); float d=g.y<.6?abs(g.x)-1.35:length(g-vec2(0.,.6))-1.35,in1=ss(.05,-.05,d),rail=ss(-.75,-.85,g.y); // two rows of boxes along the hall, a little lamp in each
    c=vec3(.16,.014,.030)*(.5+.5*uWarm); c=mix(c,vec3(.34,.10,.045)*(.25+.9*exp(-length(g-vec2(0.,1.2))*1.3))*uWarm,in1*(1.-rail)); c+=vec3(.55,.30,.09)*(ss(.16,.06,abs(d-.12))*(1.-rail)+rail*ss(.9,.2,abs(fract(P.z*1.9)-.5)*2.)*.6)*(.3+.7*uWarm)*ss(1.,2.,P.y); }
  else if(k==5.){ float boards=.8+.2*sin(P.x*6.28); c=mix(vec3(.075,.045,.030)*boards,vec3(.16,.020,.030),ss(2.9,2.4,abs(P.x))*step(5.6,P.z)); c*=.30+.70*ss(15.,5.,P.z); c+=vec3(.35,.18,.06)*exp(-sq((P.z-5.3)/2.3)-sq(P.x/5.))*uWarm; } // boards, and the carpet to the stage
  else if(k==6.){ float fold=.5+.5*sin(P.x*2.3+sin(P.y*.55)*1.1),hill=4.5+.9*sin(P.x*.42+1.)+.45*sin(P.x*.95),low=2.5+.8*sin(P.x*.6-1.)+.25*sin(P.x*1.7); // the painted cloth behind the dancer: folds, two rows of hills, a painted moon
    c=mix(vec3(.060,.030,.110),vec3(.026,.018,.085),ss(4.,10.,P.y))*(.50+.75*fold*fold); c+=vec3(.16,.055,.060)*exp(-max(P.y-hill,0.)*.55)*(.5+.5*fold);
    float far1=ss(hill+.05,hill-.05,P.y),near1=ss(low+.05,low-.05,P.y); c=mix(c,vec3(.016,.050,.066)*(.55+.65*fold),far1); c=mix(c,vec3(.010,.026,.032)*(.55+.65*fold),near1);
    c+=vec3(.46,.38,.26)*ss(1.20,1.12,length(P.xy-vec2(3.3,8.)))*(.65+.45*fold)+vec3(.30,.16,.05)*(ss(.09,.03,abs(P.y-hill))+ss(.07,.02,abs(P.y-low))*.6)*.7;
    c+=vec3(.14,.065,.055)*exp(-sq(length((P.xy-vec2(0.,1.5))/vec2(5.5,4.5))))*uWarm; }
  else if(k==7.) c=vec3(1.45,.80,.34)*uGlow*(.55+.45*sat(dot(N,V)));
  else if(k==12.){ float b=abs(fract(q.x)-.5),in1=ss(.36,.33,b+max(q.y-.7,0.)*1.1)*step(.06,q.y); c=mix(c,vec3(1.35,.72,.28)*uGlow*(.45+.5*ss(1.,.2,q.y))*ss(.015,.04,b),in1); } // the lit lantern on the dome
  c+=her(P,N)*mix(A,vec3(.55,.34,.14),gold)*(k>1.5&&k<3.5?vec3(.75,.11,.17):vec3(1.)); gl_FragColor=vec4(c*a,a); }`

/** The theatre's shape, made in pieces. Kinds: 0 walls with windows, 1 slates, 2 curtains, 3 valance, 4 the hall's sides, 5 its floor, 6 painted cloth, 7 lamps, 8 gable, 9 gilt (aUV.y: which carving + how far across it), 11 stone, 12 the lantern on the dome. */
export function* theatre(THREE) {
  const at = [], no = [], kind = [], uv = [], ix = [], PI = Math.PI, len = (a, b) => Math.hypot(a, b) || 1
  const point = (p, n, k, u, v) => { at.push(p[0], p[1], p[2]); no.push(n[0], n[1], n[2]); kind.push(k); uv.push(u, v) }
  const net1 = (o, nx, ny) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = o + i * (ny + 1) + j, b = a + ny + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } }
  /** A curved sheet: f(u, v) gives its places, and its direction is measured there. */
  const sheet = (nx, ny, f, k, w = (u, v) => [u, v], from = 0, to = nx) => { const o = at.length / 3, e = 1e-3
    for (let i = from; i <= to; i++) for (let j = 0; j <= ny; j++) { const u = i / nx, v = j / ny, a = f(u + e, v), b = f(u - e, v), c = f(u, v + e), d = f(u, v - e), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n); point(f(u, v), l > 1e-12 ? n.map(q => q / l) : [0, 1, 0], k, ...w(u, v)) } net1(o, to - from, ny) }
  const slow = function* (nx, ny, f, k, w) { for (let i = 0; i < nx; i += 16) { sheet(nx, ny, f, k, w, i, Math.min(nx, i + 16)); yield "a sheet" } }
  const flat = (a, b, c, d, k, w) => sheet(1, 1, (u, v) => [0, 1, 2].map(i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v), k, w)
  const block = (x0, y0, z0, x1, y1, z1, k, p = 0) => { const w = (u, v) => [u * 2, p + .05 + v * .9]; flat([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k, w); flat([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], k, w); for (const x of [x0, x1]) flat([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], k, w); for (const y of [y0, y1]) flat([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], k, w) }
  // A moulding: runs of a cut, each [carving, [[out, high], ...]], drawn along a path. Round paths have one direction at each place, straight ones turn at a mitre.
  const arc = (p, q, b, n = 8) => Array.from({length: n + 1}, (_, i) => { const t = i / n, s = Math.sin(t * PI) * b, l = len(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / l * s, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / l * s] })
  const mould = (path, cut, M, round = false, closed = false, k0 = 9) => { const m = path.length, side = []; for (let i = 0; i < m - (closed ? 0 : 1); i++) { const a = path[i], b = path[(i + 1) % m], l = len(b[0] - a[0], b[1] - a[1]); side.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]) }
    const mitre = i => { const a = side[closed ? (i + side.length - 1) % side.length : Math.max(0, i - 1)], b = side[closed ? i % side.length : Math.min(side.length - 1, i)], x = a[0] + b[0], y = a[1] + b[1], s = 2 / (x * x + y * y || 1); return [x * s, y * s] }
    for (const [p, line, k = k0] of cut) { let way = 0; for (let i = 0; i < side.length; i++) { const o = at.length / 3, n = line.length - 1
      for (const e of [0, 1]) { const c = path[(i + e) % m], t = mitre(i + e), s = round ? t.map(x => x / len(...t)) : side[i]
        line.forEach(([out, high], j) => { const A = line[Math.max(0, j - 1)], B = line[Math.min(n, j + 1)], l = len(B[0] - A[0], B[1] - A[1]), no1 = -(B[1] - A[1]) / l, nh = (B[0] - A[0]) / l; point(M(c[0] + t[0] * out, c[1] + t[1] * out, high), M(s[0] * no1, s[1] * no1, nh), k, way + e * side[i][2], p + .02 + j / n * .96) }) }
      net1(o, 1, n); way += side[i][2] } } }
  const turned = (x, z, line, k = 9, p = 0, n = 20) => sheet(n, line.length - 1, (u, v) => { const j = Math.min(line.length - 1, Math.max(0, v * (line.length - 1))), i = Math.min(line.length - 2, Math.floor(j)), f = j - i, r = line[i][0] * (1 - f) + line[i + 1][0] * f; return [x + Math.cos(u * 2 * PI) * r, line[i][1] * (1 - f) + line[i + 1][1] * f, z + Math.sin(u * 2 * PI) * r] }, k, (u, v) => [u * 8, p + .02 + .96 * v])
  const F = 29.2, B = -6, W = 14.5, TOP = 15, FLOOR = -.24, MID = (F + B) / 2, plan = (x, y, h) => [x, h, y]
  // the walls
  const wall = (a, b, u0, u1, y0 = -2.2, y1 = TOP) => flat([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 0, (u, v) => [u0 + (u1 - u0) * u, y0 + (y1 - y0) * v])
  wall([-W, F], [-11, F], .75, 4.25); wall([11, F], [W, F], .75, 4.25); wall([-11, F], [-4.5, F], 0, 0); wall([4.5, F], [11, F], 0, 0); wall([-4.5, F], [4.5, F], 0, 0, 11.6, TOP); wall([-4.5, F], [4.5, F], 0, 0, -2.2, 0)
  for (const s of [-W, W]) wall([s, F], [s, B], 0, 35); wall([-W, B], [W, B], -2, 27); flat([-W, TOP, B], [W, TOP, B], [W, TOP, F], [-W, TOP, F], 11)
  for (const s of [-1, 1]) flat([s * 13.7, FLOOR, F - 1], [s * 13.7, FLOOR, B + .9], [s * 13.7, TOP, B + .9], [s * 13.7, TOP, F - 1], 4)
  flat([-13.7, FLOOR, F], [13.7, FLOOR, F], [13.7, FLOOR, B + .9], [-13.7, FLOOR, B + .9], 5); flat([-13.7, -1, B + .9], [13.7, -1, B + .9], [13.7, 16, B + .9], [-13.7, 16, B + .9], 6); yield "the walls"
  const house = [[-W, F], [W, F], [W, B], [-W, B]]
  mould(house, [[0, arc([0, 13.1], [0, 13.5], -.2), 9], [0, [[.1, 13.5], [.1, 14.2]], 11], [0, arc([.1, 14.2], [.75, 14.7], .14), 11], [2, arc([.75, 14.65], [.75, 15.05], -.2)], [0, [[.75, 15.05], [0, 15.2]], 11]], plan, false, true); yield "the cornice"
  mould(house, [[0, arc([0, -.7], [0, -.3], -.16), 11], [0, [[0, -.7], [.35, -.9], [.35, -2.2]], 11]], plan, false, true)
  for (const [x, z] of [...[-W, -11, 11, W].map(x => [x, F]), ...[-1, 1].flatMap(s => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [s * W, F - i * 5])), ...[-8, -3, 2, 7].map(x => [x + .5, B])]) { block(x - .42, -1, z - .42, x + .42, 12.7, z + .42, 11); block(x - .55, 12.5, z - .55, x + .55, 13.15, z + .55, 9); if (x > 0) yield "a pilaster" } yield "the pilasters"
  // the gilt arch round the curtain
  { const p = [[-4.5, 0]]; for (let i = 0; i <= 12; i++) { const a = PI - i / 12 * PI / 2; p.push([-1.3 + Math.cos(a) * 3.2, 8.3 + Math.sin(a) * 3.2]) } for (let i = 0; i <= 12; i++) { const a = PI / 2 - i / 12 * PI / 2; p.push([1.3 + Math.cos(a) * 3.2, 8.3 + Math.sin(a) * 3.2]) } p.push([4.5, 0])
    mould(p, [[0, [[0, F - 1.1], [0, F + .22]]], [2, arc([0, F + .22], [.28, F + .22], .15)], [0, arc([.28, F + .26], [.52, F + .42], -.06)], [1, arc([.52, F + .40], [1.22, F + .40], .42, 12)], [0, arc([1.22, F + .42], [1.45, F + .20], -.06)], [2, arc([1.45, F + .2], [1.7, F + .2], .13)], [0, [[1.7, F + .2], [1.7, F]]]], (x, y, h) => [x, y, h], true) } yield "the gilt arch"
  for (const s of [-1, 1]) { block(s * 5.35 - .98, -.3, F - .1, s * 5.35 + .98, 1.3, F + 1, 9, 3); block(s * 5.35 - 1.08, 1.3, F - .1, s * 5.35 + 1.08, 1.5, F + 1.1, 9) }
  // two fluted columns, what they carry, and the round gable with its lamps
  for (const s of [-1, 1]) { const x = s * 9, z = F + 1.25; block(x - 1, -2.2, z - 1, x + 1, -.2, z + 1, 11); turned(x, z, [[.98, -.2], [1.02, 0], [.98, .22], [.80, .3], [.86, .42], [.84, .58], [.72, .64]], 9, 0, 28)
    yield* slow(96, 6, (u, v) => { const c = Math.cos(u * 2 * PI * 20), r = (.72 - .11 * v * v) * (1 - .10 * Math.max(0, c) ** .6); return [x + Math.cos(u * 2 * PI) * r, .64 + 11.1 * v, z + Math.sin(u * 2 * PI) * r] }, 11); yield "a column"
    turned(x, z, [[.66, 11.7], [.72, 11.85], [.64, 12], [.68, 12.3], [.80, 12.7], [1.05, 13.05]], 9, 3, 28); block(x - 1.1, 13.05, z - 1.1, x + 1.1, 13.3, z + 1.1, 9) }
  const porch = [[-10.3, F], [-10.3, F + 2.3], [10.3, F + 2.3], [10.3, F]], FRONT = F + 2.3
  mould(porch, [[0, [[0, 13.3], [0, 13.5]]], [3, [[0, 13.5], [0, 14.35]]], [2, arc([.05, 14.35], [.05, 14.65], -.15)], [0, arc([.05, 14.65], [.6, 14.95], .12)], [0, [[.6, 14.95], [.6, 15.2], [-.6, 15.2]]]], plan); flat([-10.3, 13.3, F], [10.3, 13.3, F], [10.3, 13.3, FRONT], [-10.3, 13.3, FRONT], 11); flat([-10.3, 15.19, F], [10.3, 15.19, F], [10.3, 15.19, FRONT], [-10.3, 15.19, FRONT], 11)
  const gable = (r, n = 32) => Array.from({length: n + 1}, (_, i) => { const a = PI - i / n * PI; return [Math.cos(a) * 10.1 * r, 15.2 + Math.sin(a) * 6.1 * r] })
  mould(gable(.86), [[0, [[0, FRONT - .5], [0, FRONT - .1]]], [2, arc([0, FRONT - .1], [.24, FRONT - .1], .13)], [0, arc([.24, FRONT], [.95, FRONT], -.14)], [1, arc([.95, FRONT - .05], [1.55, FRONT - .05], .34, 10)], [0, [[1.55, FRONT - .05], [1.6, FRONT - .3], [1.6, F - 5]], 11]], (x, y, h) => [x, y, h], true); yield "the gable"
  sheet(40, 4, (u, v) => [Math.cos(u * PI) * 8.8 * v, 15.2 + Math.sin(u * PI) * 5.3 * v, FRONT - .45], 8, (u, v) => [Math.cos(u * PI) * v, Math.sin(u * PI) * v * .9])
  const ball = (x, y, z, r, k = 7, n = 8) => sheet(n, 5, (u, v) => [x + Math.cos(u * 2 * PI) * Math.sin(v * PI) * r, y + Math.cos(v * PI) * r, z + Math.sin(u * 2 * PI) * Math.sin(v * PI) * r], k)
  for (const [x, y] of gable(.86, 20)) { const l = len(x, (y - 15.2) * 1.6); ball(x + x / l * .6, y + (y - 15.2) * 1.6 / l * .6 + .12, FRONT + .02, .21) } yield "the lamps of the gable"
  // the dome over the hall, its lantern and its point
  yield* slow(96, 14, (u, v) => { const a = u * 2 * PI, f = Math.min(1, Math.max(0, v)) * 1.38, e = .42 + .58 * Math.min(1, Math.max(0, v) * 1.15), power = x => Math.sign(x) * Math.abs(x) ** e, r = Math.cos(f) ** .85; return [power(Math.cos(a)) * 14.7 * r, 15.15 + Math.sin(f) * 8.6, MID + power(Math.sin(a)) * 17.9 * r] }, 1, (u, v) => [u * 24 + .5, v]); yield "the dome"
  const C = MID; turned(0, C, [[4.6, 22.6], [4.7, 23], [4.2, 23.3], [3, 23.5], [2.9, 23.9]], 9, 0, 32); sheet(40, 2, (u, v) => [Math.cos(u * 2 * PI) * 2.6, 23.9 + 3.1 * v, C + Math.sin(u * 2 * PI) * 2.6], 12, (u, v) => [u * 8, v]); turned(0, C, [[2.6, 26.9], [3.1, 27.1], [3.2, 27.4], [2.8, 27.6]], 9, 0, 32)
  sheet(32, 8, (u, v) => { const f = v * PI / 2; return [Math.cos(u * 2 * PI) * 2.75 * Math.cos(f), 27.5 + Math.sin(f) * 2.3, C + Math.sin(u * 2 * PI) * 2.75 * Math.cos(f)] }, 1, (u, v) => [u * 8 + .5, 1 + v * .4]); turned(0, C, [[.5, 29.6], [.25, 30], [.55, 30.3], [.55, 30.6], [.2, 30.9], [.08, 31.2], [0, ROOF]], 9, 0, 16); yield "the lantern"
  // the steps, and the bowl that carries the house
  for (let i = 0; i < 5; i++) { const x = 10.9 - i * .75, z = 6.1 - i * .75, y = -2.2 + .4 * (i + 1), p = (u, r = 1) => [Math.cos(u * PI) * x * r, Math.sin(u * PI) * z * r + F]; sheet(36, 1, (u, v) => { const [a, b] = p(u); return [a, y - .4 + .4 * v, b] }, 11); sheet(36, 1, (u, v) => { const [a, b] = p(u, 1 - v); return [a, y, b] }, 11) } yield "the steps"
  const oval = (u, r) => { const a = u * 2 * PI, power = x => Math.sign(x) * Math.abs(x) ** (.55 + .45 * (1 - r)); return [power(Math.cos(a)) * 16.8 * r, 13.6 + power(Math.sin(a)) * 22.2 * r] }, belt = (r, y0, y1, out, p, n = 96, m = 6) => slow(n, m, (u, v) => { const [x, z] = oval(u, r + Math.sin(Math.min(1, Math.max(0, v)) * PI) * out); return [x, y0 + (y1 - y0) * v, z] }, 9, (u, v) => [u * 126, p + .02 + .96 * v])
  yield* slow(64, 3, (u, v) => { const [x, z] = oval(u, Math.max(1e-3, v)); return [x, -2.2, z] }, 11);
  yield* belt(1, -2.2, -2.7, .012, 2); yield* belt(.985, -2.7, -3.3, -.012, 0); yield* belt(.985, -3.3, -4.1, .022, 1); yield "the edge of the bowl"
  for (let part = 0; part < 4; part++) { yield* slow(64, 14, (u, v) => { const t = Math.min(1, Math.max(0, v)), b = Math.max(0, Math.sin(t * PI)) ** .6, r = (.97 * Math.cos(t * PI / 2) ** .75 + .05) * (1 - .035 * b * Math.abs(Math.cos((u + part) * PI * 12)) ** 3), [x, z] = oval((u + part) / 4, r); return [x, -4.1 - 5.4 * Math.sin(t * PI / 2), z] }, 9, () => [0, .5]); yield "the bowl" }
  turned(0, 13.6, [[1.6, -9.3], [1.9, -9.8], [1.1, -10.3], [1.3, -10.8], [.9, -11.5], [.25, -12], [0, -12.6]], 9, 0, 24)
  const cloth = (x0, x1, y0, y1, k, scallop = 0) => slow(64, 14, (u, v) => { const fold = Math.sin(u * 44 + v * 2.2); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v - scallop * (1 - v) * (.5 + .5 * Math.sin(u * 25)), F - .55 + fold * .38 * (.35 + .65 * (1 - v)) + Math.abs(u - .5) * .5 - .25] }, k)
  yield* cloth(-5.4, -2.6, FLOOR, 12.4, 2); yield "a curtain"; yield* cloth(2.6, 5.4, FLOOR, 12.4, 2); yield "a curtain"; yield* cloth(-5.4, 5.4, 9.7, 12.6, 3, .55); yield "the valance"
  for (let i = 0; i < 9; i++) ball(-3.6 + i * .9, FLOOR + .22, 5.3, .17) // footlamps at the foot of the stage
  for (const s of [-1, 1]) { const x = s * 7.5, z = F + 1.3; turned(x, z, [[.05, 13.3], [.05, 8.9]], 9, 0, 6); turned(x, z, [[0, 9], [.18, 8.75], [.25, 8.5], [.85, 8.15], [.85, 8]], 9, 0, 12); turned(x, z, [[.60, 8.05], [.70, 7.6], [.62, 6.6], [.42, 6.2]], 7, 0, 12); turned(x, z, [[.55, 6.35], [.60, 6.2], [.25, 5.95], [.12, 5.7], [0, 5.5]], 9, 0, 12) } // a lantern on each side hangs from the porch
  yield "the lamps"
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [["position", at, 3], ["normal", no, 3], ["aKind", kind, 1], ["aUV", uv, 2]]) { g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); yield "the theatre's " + name }
  // What is in front comes first, half a metre at a time: from the gate the front then hides the house behind it before that is lit
  const far = Float32Array.from({length: ix.length / 3}, (_, t) => Math.floor((at[ix[t * 3] * 3 + 2] + at[ix[t * 3 + 1] * 3 + 2] + at[ix[t * 3 + 2] * 3 + 2]) / 1.5)); yield "how far back each piece is"
  const rows = new Map(); far.forEach((z, t) => { if (!rows.has(z)) rows.set(z, []); rows.get(z).push(t) }); yield "the rows"
  const sorted = []; for (const z of [...rows.keys()].sort((a, b) => b - a)) for (const t of rows.get(z)) sorted.push(ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]); yield "front to back"
  g.setIndex(sorted); return g
}
