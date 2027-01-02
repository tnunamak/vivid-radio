// A picture in a picture without end. Every place is a room with real depth, and its picture hangs at depth 1; the eye flies straight at the one point
// that all the pictures share. Every place in sight is a rectangle of its own, and so is every frame (night-droste.js, where): a pixel never asks which place it belongs to.
// Four shaders for the five places and the gold: one for all of them held a phone for most of a second while it was built.
import {STAIRS, THEATRE, WALL} from "./night-droste-rooms.js"
import {BIRCHES, CLOUDS} from "./night-droste-scenes.js"

export const GROW = .38, FALL_Y = .38 // how large the next picture is in its place, and the height of the point we fall toward
// uRight, uUp, uMiddle: where the rectangle lies on the picture (x, y), and which piece of its place's wall that is (z, w). uTo: the picture on the screen
export const VERT = `varying vec4 vAt;uniform mat4 uTo;uniform vec4 uRight,uUp,uMiddle;void main(){vAt=uMiddle+position.x*uRight+position.y*uUp;gl_Position=uTo*vec4(vAt.xy,0.,1.);}`

const HELP = `
varying vec4 vAt;
uniform float uT,uKick,uLow,uA,uPx,uSeed,uHere,uLev,uKind,uCam,uInside,uMost,uFine,uLamp,uTurn,uAlpha,uPane,uReturn;
uniform vec2 uHalf,uTiny; uniform vec3 uTint,uLight;
const float G=${GROW}; const vec2 F=vec2(0.,${FALL_Y}); const vec2 P=F*(1.-G); const float FW=.05;
vec2 W; float cam,px,lev; // the point of the picture's wall behind this pixel, how far into the room we are (0..1), a pixel's width there, which place
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 a=fract(vec4(i.x,i.x+1.,i.y,i.y+1.)*.1031).xyxy,b=fract(vec4(i.x,i.x+1.,i.y,i.y+1.)*.1031).zzww,d=a*(a+b+66.66)+b*(a+33.33); a=fract((a+b+2.*d)*(a+d)); a.xy=mix(a.xz,a.yw,f.x); return mix(a.x,a.y,f.y); } // h2 at the four corners, reckoned together
vec2 ray; float broad; // how far this pixel's ray goes sideways for a step into the depth, and how much wider it gets
vec2 at(float z){ return F+ray*(z-cam); }          // where this pixel's ray meets the plane at depth z
float wide(float z){ return broad*(z-cam); }              // a pixel's width there
float here(float z){ return smoothstep(.03,.17,z-cam); }        // what comes very close melts away
float fine(float f,float w){ return 1.-smoothstep(.22,.55,f*w); } // a pattern of f turns a unit is left out where it is finer than the pixels
float cut(float d,float w){ return clamp(.5-.5*d/w,0.,1.); }
float box(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); }
const vec3 AMBER=vec3(1.,.50,.17);
// A phone builds all that a shader calls once for every call, and writes out a loop that it can count. In a loop with this in front it does neither: n rounds, and it cannot know that.
#define ROUNDS(n) if(float(i)>float(n)-.5+uPx) break;
`
const WALKER = `
// The one who walks through all of them: a hooded coat and a small lantern. q from the feet, s the height, side the hand, turn 1 looks at us
void walker(inout vec3 col,vec2 q,float s,float side,float turn,float w){
  q/=s; w/=s; float go=(1.-turn)*sin(uT*3.1); q.y-=.012*abs(go);
  vec2 lamp=vec2(side*(.33+.03*sin(uT*1.55)),.40+.16*turn); float far=length(q-lamp);
  float near=exp(-far*far*3.4)+.22*exp(-far*1.5); col=col*(1.+AMBER*13.*near)+AMBER*(.11*near+.20*exp(-far*far*30.));
  float y=clamp((q.y-.10)/.62,0.,1.), coat=max(abs(q.x)-mix(.20,.075,y*y*.6+y*.4),max(.10-q.y,q.y-.74));
  float hood=length((q-vec2(0.,.80))*vec2(1.15,.9))-.10; hood=min(hood,max(abs(q.x+.45*side*(q.y-.86))-.030,abs(q.y-.91)-.08));
  float legs=max(abs(abs(q.x)-.05+.5*go*sign(q.x)*(.14-q.y))-.030,abs(q.y-.06)-.09), arm=seg(q,vec2(side*.07,.62),lamp+vec2(0.,.10))-.028;
  float body=min(min(coat,hood),min(legs,arm)), rim=exp(-max(-body,0.)*22.)*smoothstep(-.25,.35,q.x*side+.1)*exp(-far*1.2);
  col=mix(col,vec3(.006,.006,.010)+AMBER*rim*.55,cut(body,max(w,.008)));
  float face=length((q-vec2(.012*side,.795))*vec2(1.25,1.))-.062; col=mix(col,vec3(.75,.42,.22)*(.55+.45*smoothstep(-.06,.06,q.x*side)),cut(face,max(w,.01))*turn);
  float eyes=length(vec2(abs(q.x-.012*side)-.024,q.y-.80))-.009; col=mix(col,vec3(.02,.01,.01),cut(eyes,max(w,.004))*turn);
  float cage=box(q-lamp,vec2(.035,.05)); col=mix(col,vec3(3.2,1.75,.62)*(1.+.25*uKick),cut(cage,max(w,.012)));
}
`
// Where they stand in a place, if anywhere. They are drawn once, after the place, by whatever shader: a phone builds all that a shader calls once for every call
const STAND = `
vec2 whoAt; float whoTall=0.,whoSide,whoTurn,whoPx,whoHere;
void stand(vec2 q,float s,float side,float turn,float w,float there){ whoAt=q; whoTall=s; whoSide=side; whoTurn=turn; whoPx=w; whoHere=there; }
`
const GOLD = `
// Old gold, cut straight and joined at the corners. d: from the picture's edge outward, 0..FW. light: where the place's light comes from, and its colour
vec3 gold(vec2 q,float d,vec3 light,vec3 tint){
  vec2 over=abs(q)-uHalf; bool flat_=over.y>over.x; vec2 n2=flat_?vec2(0.,sign(q.y)):vec2(sign(q.x),0.); float along=flat_?q.x:q.y,t=clamp(d/FW,0.,1.);
  // the moulding from inside out: a thin lip, a deep hollow, a round with leaves cut in it, an outer step
  float slope=t<.10?-2.2:t<.16?1.6:t<.52?mix(-1.7,1.5,smoothstep(.16,.52,t)):t<.84?-1.8*cos((t-.52)/.32*3.1416)*-1.:t<.90?1.4:-2.4;
  float leaf=along/FW*1.35, f=fine(27.,px), cutleaf=smoothstep(.50,.58,t)*(1.-smoothstep(.78,.86,t));
  float turnT=(t-.68)*6.; float vein=sin(leaf*6.2832+abs(turnT)*2.2)*cutleaf*f;
  float bead=(1.-smoothstep(.13,.16,abs(t-.13)))*f; vec3 n=normalize(vec3(n2*-slope*.62+(flat_?vec2(1.,0.):vec2(0.,1.))*vein*.75+.0,1.));
  vec3 k; for(int i=0;i<32;i++){ ROUNDS(3) k=vec3(k.yz,noise(i==0?q*190.:i==1?q*190.+40.:q*23.)); } n.xy+=(k.xy-.5)*.16*fine(190.,px);
  float lit=max(dot(n,light),0.), up=.5+.5*n.y; vec3 h=normalize(light+vec3(-q*.8,1.)); float shine=pow(max(dot(normalize(n),h),0.),26.);
  vec3 c=vec3(.62,.34,.085)*(.035+.07*up+.62*lit*lit)*tint+vec3(1.3,.84,.34)*shine*.85*tint;
  c*=.62+.38*smoothstep(-.9,.6,vein+1.-cutleaf); c*=.55+.45*smoothstep(0.,.10,abs(t-.34)+.02); c*=1.-.25*k.z;
  return c*smoothstep(0.,.07,t);
}`
export const LAMPS = [[1.25, 1.06, .85, 0, .75, .62], [.62, .72, .95, -.35, .5, .75], [1.2, .82, .55, 0, -.62, .72], [1, .82, .86, .3, .62, .7], [1.05, .86, .62, -.55, .35, .75]] // the colour and the way of the light in each place
// What is there, then what the whole picture does with it
const main = (pick, paint, alpha = "1.") => `
void main(){
  W=vAt.zw; px=uFine; lev=uLev; cam=uCam; ray=(W-F)/(1.-cam); broad=px/(1.-cam); float kind=uKind; vec2 from=W-P,over=abs(from)-uHalf; float d=max(over.x,over.y),edge=max(d,0.);
  ${pick}
  ${paint}
  // dark toward the picture's own edge, so that the gold around it shines; inside the place this is gone
  vec2 rim=vec2(uHalf.x/G,1.)-abs(W); float lip=min(rim.x,rim.y); if(lev>uHere+.5) col*=mix(smoothstep(-.02,.30,lip)*.85+.15*smoothstep(-.01,.03,lip),smoothstep(-.005,.05,lip),uInside);
  // calm and dark low down, where our companion swims
  col*=1.-.62*(1.-smoothstep(-1.,.05,vAt.y))*(1.-.35*uTurn);
  float a=(${alpha})*uAlpha;col=min(col,vec3(uMost));gl_FragColor=vec4((max(col,0.)+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))+uT))-.5)*.0016)*a,a);
}`
const PLACE = {wall: [0, WALL], birches: [1, BIRCHES], theatre: [2, THEATRE], clouds: [3, CLOUDS], stairs: [4, STAIRS]}
const only = `if(edge<=FW-px) discard;` // the gold covers it, or the next place lies there
const ROSE = `if(uPane>.5&&uReturn>.001&&lev>=uHere+4.){ // in the final little picture, the companion herself swims away
    vec2 j=W-vec2(.15*uTiny.x,-.19+.11*uTiny.y+.035*sin(uT*.75));float w=max(px,.012),bell=cut((length((j-vec2(0.,.035))/vec2(.145,.095))-1.)*.095,w)*smoothstep(-.055,w,j.y);
    float arms=(1.-smoothstep(.0,.05+w,abs(j.x)))*smoothstep(-.17,-.10,j.y)*(1.-smoothstep(-.03,.0,j.y)); col+=vec3(1.,.34,.54)*(.95*bell+.35*arms+.34*exp(-dot(j,j)/(.025+w*w)))*uReturn; }`
const paint = names => `${names.map((n, i) => `${i < names.length - 1 ? `if(abs(kind-${PLACE[n][0]}.)<.5) ` : ""}col=${n}();`).join(" else ")} if(whoTall>0.){ vec3 with=col; walker(with,whoAt,whoTall,whoSide,whoTurn,whoPx); col=mix(col,with,whoHere); }
  ${names[0] === "clouds" ? "" : "float shade=box(from-vec2(0.,-.035),uHalf+FW); col*=1.-.72*exp(-max(shade,0.)*26.);"} ${names[0] === "wall" ? ROSE : ""}`
const bodies = names => HELP + WALKER + STAND + names.map(n => PLACE[n][1]).join("")
// Three looks at the gold, for its edges; in a loop, for the same reason
const gilt = `
  for(int i=0;i<3;i++){ vec2 off=i==0?vec2(0.):i==1?px*vec2(.3,-.1):-(px*vec2(.3,-.1)); col+=gold(from+off,i==0?edge:i==1?max(edge-px*.55,0.):edge+px*.55,uLight,uTint); } col/=3.;`
/** The places, in the order in which they are painted. The theatre's also paints, where uGold is one, the frames of all places, which are laid over them. */
export const KINDS = [0, 1, 3, 2, 0] // which shader paints the wall, the birches, the theatre, the clouds, the stairs; GILDED is the last
export const FRAGS = [...[["wall", "stairs"], ["birches"], ["clouds"]].map(names => bodies(names) + main(only, "vec3 col; " + paint(names)))]
export const GILDED = bodies(["theatre"]) + GOLD + "uniform float uGold;" + main(`if(uGold>.5){ if(d>=FW+px*1.5||d<=0.&&px<=.16) discard; } else ${only}`, `vec3 col=vec3(0.); if(uGold>.5){ ${gilt} } else { ${paint(["theatre"])} }`, "uGold>.5?1.-smoothstep(FW-px,FW+px,edge):1.")
