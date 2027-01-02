// A PLACE SENDS WORD AHEAD. Before she reaches a place, pieces of it come to meet her: petals of the silk flower, moths of the tower of moths, seeds of the pomegranate. One or two some
// eighty seconds before, a handful at sixty, a loose stream at thirty. They come out of the haze from where the place will stand, swim round her, before her and behind her, and when the
// place is there they draw out into a stair of light that winds into its opening, and go in before her. Who has seen them says: the petals came first, and then I saw the flower.
//
// Where each of them is follows from how long it has been on its way, and the vertex shader reckons that; so a thread is simply where its piece was in the last seconds.
// `s` is metres on the way: 0 beside her, uSpan at the place. All is led by water.night.goal (night-stage.js). Without one nothing is drawn.
// The beat moves them (a wing stroke, a push) and never lights them. They have body, not only light, so they also stand against white water.
const FADE = 4, WAVES = [[88, 1], [78, 1], [68, 2], [60, 3], [47, 6], [38, 9], [31, 11], [27, 11]] // seconds for coming into sight; each wave: seconds before she is there, and its share. It sets out with a beat
const LEAD = [33, 22], LATE = [1, 5.5] // seconds before she is there: in which they draw out into the stair, and by when the last are gone
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

// ---- the pieces
const PETAL = 0, WINGS = 1, FEATHER = 2, DROP = 3, STAR = 4, SHEET = 5, KEY = 6, LEAF = 7 // the outlines. Each has a second number, its kind
// How it moves: rocks, turns over in the picture, beats its wings, turns on its long axis
const ROCKS = [.80, 0, 0, 0], FLIES = [.14, 0, .95, 0], QUILL = [.35, 0, 0, .55], TUMBLES = [.2, .32, 0, .42], FLOATS = [.45, .10, .28, 0], HANGS = [.22, .05, 0, .12]
const RED = [1.0, .07, .06], GOLD = [1.0, .55, .14], PAPER = [.95, .78, .55], SNOW = [.72, .88, 1.1], NIGHT = [.05, .07, .22]
/** What each place sends: outline, its kind, movement, half its length in metres, the colour at its foot and at its tip, linear. A name that is not here sends folded paper in its own tint. */
export const PIECES = {
  silk: [PETAL, 0, ROCKS, 1.10, [1.0, .30, .24], [.20, .08, .62]], octa: [PETAL, 0, ROCKS, 1.0, [1.0, .42, .50], [.62, .10, .30]], blossom: [PETAL, 1, ROCKS, .72, [1.0, .36, .44], [1.0, .74, .78]], umbrellas: [PETAL, 0, ROCKS, 1.0, RED, [.75, .03, .10]],
  meadow: [PETAL, 1, ROCKS, .95, [.16, .02, .05], [1.0, .14, .06]], masks: [PETAL, 0, HANGS, .9, [.62, .70, .95], [1.0, .95, .92]], mother: [PETAL, 0, ROCKS, 1.0, [1.0, .50, .28], [.55, .16, .48]],
  moths: [WINGS, 0, FLIES, .95, [.50, .24, .09], [1.0, .66, .30]], starlings: [WINGS, 1, FLIES, .9, NIGHT, [.90, .34, .22]],
  peacock: [FEATHER, 1, QUILL, 1.45, [.10, .26, .10], [.10, .58, .26]], wings: [FEATHER, 0, QUILL, 1.3, [.72, .80, 1.0], [1.0, .98, .95]],
  pomegranate: [DROP, 0, TUMBLES, .66, [1.0, .16, .14], [.72, .012, .05]], ferro: [DROP, 0, HANGS, .8, [.05, .02, .04], [.55, .14, .18]], upside: [DROP, 0, HANGS, .85, [1.0, .82, .55], GOLD], bell: [DROP, 0, HANGS, .8, GOLD, [.52, .20, .07]],
  ink: [DROP, 0, HANGS, .7, [.06, .03, .05], [.70, .10, .07]], rain: [DROP, 0, HANGS, .7, [.72, .84, 1.1], [.25, .36, .75]], leviathan: [DROP, 0, FLOATS, .8, [1.0, .42, .52], [.38, .12, .36]],
  shell: [DROP, 2, ROCKS, .78, [1.0, .70, .42], [.20, .34, .80]], mountain: [DROP, 1, HANGS, .75, [1.0, .62, .22], [.90, .22, .08]], procession: [DROP, 1, HANGS, .7, [1.0, .70, .40], [.44, .28, .85]], moonswing: [DROP, 1, HANGS, .65, [1.0, .96, .86], [.48, .54, .85]],
  hourglass: [DROP, 1, TUMBLES, .34, [1.0, .72, .34], [.80, .34, .10]], sand: [DROP, 1, TUMBLES, .34, [1.0, .74, .44], [.66, .32, .15]], mirage: [DROP, 1, TUMBLES, .34, [1.0, .84, .74], [.80, .46, .40]], eclipse: [DROP, 1, HANGS, .6, [.05, .03, .05], [1.0, .74, .42]], rollcity: [DROP, 1, HANGS, .5, [1.0, .74, .36], [.85, .28, .26]],
  herd: [STAR, 5, HANGS, .75, [1.0, .95, .80], [.34, .52, 1.05]], carousel: [STAR, 5, TUMBLES, .75, [1.0, .88, .62], GOLD], train: [STAR, 5, HANGS, .7, [1.0, .88, .78], [1.0, .42, .52]], globe: [STAR, 6, HANGS, .9, SNOW, [.62, .48, .98]], frost: [STAR, 6, HANGS, .9, [.90, 1.0, 1.05], [.24, .72, .78]], house: [STAR, 6, HANGS, .85, SNOW, [.95, .80, .62]], dandelion: [STAR, 11, FLOATS, .95, [1.0, .95, .82], [.90, .74, .44]],
  organ: [SHEET, 1, FLOATS, 1.0, PAPER, [1.0, .88, .70]], books: [SHEET, 2, FLOATS, .95, PAPER, [1.0, .72, .42]], cello: [SHEET, 1, FLOATS, 1.0, [1.0, .62, .32], PAPER], droste: [SHEET, 3, FLOATS, .9, GOLD, [.95, .72, .40]],
  balloon: [SHEET, 0, FLOATS, 1.05, RED, [.62, .02, .07]], dancer: [SHEET, 0, FLOATS, 1.05, [1.0, .24, .14], [.66, .05, .12]], marionette: [SHEET, 0, FLOATS, .95, RED, [.80, .10, .05]], carpet: [SHEET, 3, FLOATS, .95, [.80, .09, .16], GOLD], loom: [SHEET, 2, FLOATS, .95, [.70, .20, .12], GOLD], mobile: [SHEET, 0, FLOATS, .95, [.80, .90, 1.0], [1.0, 1.0, .98]], kite: [SHEET, 3, FLOATS, .9, [1.0, .32, .14], GOLD],
  musicbox: [KEY, 0, TUMBLES, 1.0, GOLD, [1.0, .72, .32]], orrery: [KEY, 0, TUMBLES, .95, GOLD, [.85, .48, .20]], watch: [KEY, 0, TUMBLES, .8, [1.0, .66, .26], [.95, .20, .16]],
  fern: [LEAF, 1, QUILL, 1.15, [.12, .42, .09], [.58, .92, .28]], tea: [LEAF, 0, ROCKS, .8, [.10, .26, .08], [.50, .66, .24]], cage: [LEAF, 0, ROCKS, .8, [.16, .20, .12], [.86, .80, .44]], giantshadow: [LEAF, 0, ROCKS, .95, [.50, .18, .05], [1.0, .48, .14]],
}
const paper = tint => [SHEET, 4, FLOATS, .9, tint.map(x => x * .55), tint]

const PATH = /* glsl */`
uniform vec3 uFrom,uAxis,uSide,uUp; uniform vec4 uFlow; uniform float uT,uAge,uSpan,uSpeed,uGain,uPx,uWind,uBorn[${WAVES.length + 1}]; uniform vec3 uCross0,uCross1; // where they come into the picture to cross it, and its middle, both from her // uFlow: how far they have drawn out, the hurry of those that are late, the push of the beat, metres before the gate in which they go
attribute vec4 aWho,aSlot; // its wave, seconds after that, strand 0 or 1, a lot; metres ahead of her that it swims in the end, its size, seconds of its way to her, and how near it comes
float ease(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}
float ageOf(){return uAge-uBorn[int(aWho.x+.5)]-aWho.y;}
bool crosses(){return aWho.x>${WAVES.length}.-.5;} // those that go ahead of the lens as it turns to the place
float leads(){return crosses()?0.:ease(0.,1.,uFlow.x*1.4-.4*aWho.w);}
vec3 current(float s){ // the middle of it winds, and it is straight at both its ends. In the end it begins over her
  float w=ease(4.,45.,s)*ease(0.,40.,uSpan-s);
  return uFrom+uAxis*s+uUp*mix(1.2,2.2,uFlow.x)*ease(30.,4.,s)+(uSide*sin(s*.050-uT*.10+1.)+uUp*.6*sin(s*.041+uT*.08+.4))*w*6.*uWind;
}
vec3 pathAt(float age,float lag,out float s){ // lag: where it was so many seconds ago. She swims on meanwhile, so that was further back on the way
  if(crosses()){ float k=(age-lag)/aSlot.z,i=max(1.-k,0.); s=min(aSlot.x,uSpan*.7)*k*k; return uFrom+uCross0*i*i*(1.+.12*aWho.z)+uCross1*2.*i*k+uAxis*s+uUp*(aSlot.w*(.35+.65*i)+1.9*k*k+.4*sin(age*1.9+aWho.w*6.)); } // in from the side that the lens turns away from, over her, and ahead to where the stair begins
  float a=max(age-lag,-2.),J=aSlot.z,lot=aWho.w,x=clamp(a/J,-.1,1.),go=max(a-J*.8,0.),w=leads();
  float loose=mix(uSpan-3.,aSlot.w,1.-pow(1.-x,1.5))+min(go,10.)*ease(0.,9.,go)*(.5+.8*lot)+2.4*sin(go*.28+lot*6.)*ease(0.,6.,go)+uFlow.z*(a<J?-.7:.5);
  s=mix(loose,aSlot.x,w); s+=uFlow.y*max(uSpan-2.-s,0.); float S=max(s-uSpeed*lag*w,mix(-2.5,1.,w));
  float side=aWho.z>.5?1.:-1.,th=lot*6.2832+side*(S*.030+go*.13),r=mix(8.+6.*lot,3.5+2.2*fract(lot*7.3),x); // wide as they come, then round her
  float stair=aWho.z*3.1416+S*.075-uT*.16,near=ease(0.,26.,uSpan-S); // and a stair of light that winds, one behind the other, and is narrow at the gate
  vec2 o=mix(vec2(cos(th),.8*sin(th))*r,vec2(cos(stair),.85*sin(stair))*(1.5+.045*S),w)*mix(.2,1.,near);
  return current(S)+uSide*o.x+uUp*o.y;
}
float seenAt(float age,float s){if(crosses())return ease(0.,.5,age)*ease(1.,.72,age/aSlot.z)*uGain; return ease(0.,${FADE}.,age)*mix(1.,ease(1.,uFlow.w,uSpan-s),max(leads(),uFlow.y))*uGain;}
`
const BODY = PATH + /* glsl */`
uniform vec4 uMove; uniform float uStroke,uLong,uSmall; uniform vec2 uShape; varying vec2 q; varying vec3 vN,vW; varying float vSeen,vLot,vFar,vLead;
void main(){
  q=position.xy*1.04; float age=ageOf(),s,s1,lot=aWho.w,own=fract(lot*13.7); vec3 at=pathAt(age,0.,s),was=pathAt(age,.35,s1); float d=distance(at,cameraPosition),w=leads();
  vSeen=seenAt(age,s)*smoothstep(6.,8.5,d); vLot=own; vLead=w; vFar=smoothstep(45.,125.,d)*(1.-w);
  // It lies as the lens sees it best, its tip where it swims, and moves from there
  vec3 V=(cameraPosition-at)/max(d,.01),f=(at-was)*2.5+uUp*.45; vec3 y=normalize(f-V*dot(f,V)+uUp*.001),x=cross(y,V);
  float beat=uStroke+own*1.1,rock=uMove.x*sin(beat*.5+own*5.),turn=rock+uMove.y*(uT+own*40.)*(own>.5?1.:-1.),tilt=.35+uMove.x*.8*sin(beat*.5+own*5.+1.3),spin=uMove.w*sin(beat*.25+uT*.35+own*20.)*2.2; spin=uMove.w*.6+spin*.55;
  float c=cos(turn),n=sin(turn); vec3 X=x*c+y*n,Y=y*c-x*n,Z=V; vec3 Y1=Y*cos(tilt)+Z*sin(tilt),Z1=Z*cos(tilt)-Y*sin(tilt); vec3 X2=X*cos(spin)+Z1*sin(spin),Z2=Z1*cos(spin)-X*sin(spin);
  float fold=uMove.z*(.42+.58*sin(beat)),cup=uShape.x<.5||uShape.x>6.5?.34:uShape.x>4.5&&uShape.x<5.5?.16:uShape.x>1.5&&uShape.x<2.5?.14:0.,wave=uShape.x>4.5&&uShape.x<5.5?.13*sin(q.y*3.2+beat*.5+own*9.):0.;
  float ax=abs(q.x),sx=q.x<0.?-1.:1.,co=cos(fold),si=sin(fold); vec3 l=vec3(q.x*co,q.y,ax*si+cup*(q.x*q.x*1.3+q.y*q.y*.7)+wave);
  vec3 m=normalize(vec3(-sx*si-2.6*cup*q.x,-1.4*cup*q.y-.416*(wave==0.?0.:cos(q.y*3.2+beat*.5+own*9.)),co));
  float size=uLong*aSlot.y*(1.+.011*d)*mix(1.,uSmall,w); vW=at+(X2*l.x+Y1*l.y+Z2*l.z)*size; vN=X2*m.x+Y1*m.y+Z2*m.z;
  gl_Position=vSeen>.002?projectionMatrix*viewMatrix*vec4(vW,1.):vec4(2.,2.,2.,1.);
}`
const BODY_ = /* glsl */`
precision highp float; uniform vec3 uFoot,uTip,uTint,uHer,uHerGlow; uniform vec2 uShape; uniform float uWhite; varying vec2 q; varying vec3 vN,vW; varying float vSeen,vLot,vFar,vLead;
float band(float x,float w){return smoothstep(w,0.,abs(x));}
void main(){
  int kind=int(uShape.x+.5); float k=uShape.y,x=q.x,y=q.y,X=abs(x),t=clamp(y*.5+.5,0.,1.),r=length(q),d=0.,mark=0.,hue=t,shine=0.,eye=9.; // d: how far inside its outline. mark: -1..1, drawn on it, dark or light
  if(kind==0){ // a petal: a narrow foot, broad above, a notch in the tip
    float b=x-.10*sin(y*1.6+vLot*6.); X=abs(b); d=1.02*pow(t,.70)*pow(1.-t,.36)*(1.+.04*sin(y*7.+vLot*9.+b*3.))-X; d=min(d,.97-y-.30*(.25+.75*k)*exp(-b*b*30.)); mark=(.11*sin(b/(t+.25)*34.)+.10*sin(b/(t+.25)*15.+vLot*9.))*(1.-.6*t)+.30*band(b,.04)*(1.-t); hue=t+.10*X;
  } else if(kind==1){ // wings: two pairs, and a body between them
    float a=atan(y+.05,X),fore=1.06*pow(max(cos((a-.42)*1.75),0.),.85)*(1.+.10*sin(a*3.)),hind=(.70-.16*k)*pow(max(cos((a+.82)*1.9),0.),.6); d=(max(fore,hind)-r)*.55; d=max(d,min(.085-X,.50-abs(y+.04)));
    hue=smoothstep(.25,.95,r); float e=length(vec2(X-.53,y-.27)); mark=band(r-.80*max(fore,hind),.05)*.8-.9*smoothstep(.13,.10,e)+1.6*smoothstep(.07,.04,e)+.22*sin(a*26.)-.9*smoothstep(.10,.06,X)*(1.-k);
  } else if(kind==2){ // a feather: a quill, and barbs that part here and there
    float b=x-.12*sin(y*1.7),B=abs(b),u_=clamp((y+.66)/1.63,0.,1.),lie=y-B*(1.2-.5*k); // the barbs stand off the quill, upwards
    float whole=k>.5?.10+.17*smoothstep(.30,.60,u_):.25*pow(4.*u_*(1.-u_),.45)*(1.15-.4*u_),thin=k>.5?smoothstep(.62,.40,u_):.35*smoothstep(.35,0.,u_); // those of the one with an eye stand apart below it
    float gap=max(smoothstep(.15,.75,sin(lie*(34.-6.*k)+vLot*9.))*thin,smoothstep(.80,.97,sin(lie*9.+vLot*30.))*.7);
    d=whole*smoothstep(0.,.10,u_)*pow(max(1.-pow(u_,7.),0.),.5)*(1.-.10*sin(lie*40.))-B; d=min(d,.06-gap*.10); d=max(d,.020-B); d=min(d,min(y+1.,.97-y)); hue=t; mark=.20*sin(lie*62.)+.8*band(b,.022)*step(y,.35+.6*(1.-k));
    if(k>.5)eye=length(vec2(b*1.55,(y-.52)*1.05));
  } else if(kind==3&&k>1.5){ // a small shell, coiled up, its mouth gold
    float f=mod(atan(y,x)+1.9,6.2832),R=.97*exp(-.155*f),n=floor(max(log(R/max(r,.03)),0.)/.974); d=R-r; float in_=R*exp(-.974*(n+1.)),out_=R*exp(-.974*n),m=(r-in_)/max(out_-in_,.01); f+=6.2832*n;
    hue=smoothstep(.15,1.5,f); mark=-1.5*smoothstep(.16,.0,min(m,1.-m)*(1.+n))*step(.05,r)-.75*smoothstep(.1,.7,sin(f*3.1+m*1.4))*smoothstep(.9,1.6,f); shine=.55*exp(-(m-.62)*(m-.62)*26.)*(.6+.4*smoothstep(2.,0.,f));
  } else if(kind==3){ // a seed, a drop (0), or something round (1)
    d=mix(.60*pow(max(1.-y*y,0.),.5)*(1.-.42*y),sqrt(max(.81-y*y,0.)),k)-X; hue=smoothstep(.05,.9,length(vec2(x+.10,y+.22))); mark=mix(.35*band(x+.10*y-.06,.035)+.25*sin(x*7.+1.)*step(0.,x),0.,k); shine=exp(-dot(q-vec2(-.17,.02),q-vec2(-.17,.02))*38.)*1.1+.5*exp(-dot(q+vec2(0.,.38),q+vec2(0.,.38))*9.);
  } else if(kind==4){ // a star (5), a snow crystal (6), a dandelion's parachute (11)
    float n=k,w=6.2832/n,a=mod(atan(x,y)+w*.5,w)-w*.5; vec2 p=r*vec2(cos(a),abs(sin(a))); hue=r;
    if(k<5.5){ d=(1.-p.x-p.y*3.0)*.30+.02; d=min(d,1.-r); shine=.9*exp(-r*r*9.); }
    else if(k<6.5){ d=min(.052-p.y,.97-p.x); d=max(d,.040-abs(p.y-(p.x-.40)*.85)-step(p.x,.40)-step(.26,p.y)); d=max(d,.036-abs(p.y-(p.x-.68)*.85)-step(p.x,.68)-step(.20,p.y)); d=max(d,(.21-p.x)*.8); mark=.5*band(p.y,.02); }
    else { float up=step(-.1,y); d=max(.034*up-p.y*up-1.+up,min(.030-X,min(-y+.05,y+.92))); d=min(d,.95-r); d=max(d,.085-length(vec2(x*1.9,y+.84))); d=max(d,.085-length(vec2(p.x-.86,p.y))-1.+up); mark=.6; shine=.6*exp(-r*r*14.); }
  } else if(kind==5){ // a sheet: cloth (0), music (1), a page (2), one with a border (3), folded paper (4)
    float e=.04*sin(y*5.+vLot*9.)+(k<.5?.13*sin(y*3.1+vLot*20.+sign(x)):0.),g=.04*sin(x*6.+vLot*5.)+(k<.5?.10*sin(x*4.3+vLot*17.+sign(y)*2.):0.); d=min((k<.5?.60-.16*y:.64)+e-X,(k<.5?.84:.90)+g-abs(y));
    if(k>.5&&k<1.5){ float v=mod(y+.9,.60)-.30,l=band(mod(v+.20,.08)-.04,.016)*step(abs(v),.20)*step(X,.52); vec2 o=vec2(mod(x+.5+.1*floor((y+.9)/.6),.34)-.17,v-.07*sin(floor((x+.5)*3.)*2.+vLot*6.)); mark=-.9*max(l,max(smoothstep(.062,.042,length(o*vec2(.8,1.))),band(o.x-.045,.014)*step(0.,o.y)*step(o.y,.24))*step(X,.50)); }
    else if(k>1.5&&k<2.5)mark=-.6*band(mod(y,.17)-.085,.03)*step(X,.46)*step(abs(y),.72); else if(k>3.5)mark=.55*band(x-y*.5+.1,.03)-.5*smoothstep(0.,.02,x-y*.5+.1); else if(k>2.5)mark=.9*band(min(.64-X,.90-abs(y))-.15,.035)-.5*smoothstep(.30,.26,X+abs(y)*.7); else mark=.42*sin(x*6.+y*2.5+1.6*sin(y*2.6+vLot*9.));
  } else if(kind==6){ // a key
    float R=length(vec2(x,y-.60)); d=min(.36-R,R-.17); d=max(d,min(.075-X,min(.36-y,y+.95))); d=max(d,min(min(x+.02,.38-x),max(min(y+.92,-.74-y),min(y+.62,-.46-y)))); d=max(d,min(.13-X,.05-abs(y-.20))); hue=.5+.5*y; shine=.0; mark=.4*band(x+.02,.03)*step(y,.2);
  } else { // a leaf (0), or a small frond of many (1)
    float u_=t,w=pow(max(sin(3.1416*pow(u_,.85)),0.),.85); d=.46*w-X; if(k>.5){ float c=fract((y-X*.75)*6.5)-.5; d=min(.62*w*(1.05-.5*u_)-X,.40-abs(c)*(.86)-.05); d=max(d*.45,.028-X); } d=max(d,min(.022-X,min(y+1.,.9-y))); mark=.55*band(x,.025)+(k>.5?0.:.25*sin((y-X*.8)*30.));
  }
  float sharp=max(fwidth(d),.004),a=smoothstep(-.2,1.,d/sharp+.3); if(a<.02)discard;
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN); float turned=dot(N,V)<0.?-1.:1.; N*=turned; float face=dot(N,V),key=max(dot(N,normalize(vec3(.30,.86,.28))),0.),her=distance(vW,uHer);
  vec3 c=mix(uFoot,uTip,smoothstep(.05,.95,hue))*(.86+.28*vLot); c=mix(c,c*vec3(.35,.30,.38),clamp(-mark,0.,1.)); c+=mix(c,vec3(1.,.9,.76),.4)*max(mark,0.)*.55;
  if(eye<.5){ c=mix(c,vec3(.95,.52,.10),smoothstep(.37,.33,eye)); c=mix(c,vec3(.02,.62,.66),smoothstep(.27,.23,eye)); c=mix(c,vec3(.02,.03,.24),smoothstep(.15,.11,eye)); } // a peacock's: gold, sea green, and the dark blue in it
  c*=.10+.46*key*key+.30*pow(face,3.); // the lamp is above; thin as they are, something of it comes through
  c+=mix(uFoot,vec3(1.,.95,.88),.45)*shine*(.3+.4*face);
  if(kind==6||kind==3){ vec3 h=normalize(V+vec3(.30,.86,.28)); c+=mix(uTip,vec3(1.,.94,.8),.6)*(kind==6?1.3:.5)*pow(max(dot(N,h),0.),kind==6?14.:22.); } // metal and wet things glint as they turn
  c+=c*uHerGlow*1.4/(1.+her*her*.07); // her own light, as they pass her
  c+=mix(uTint,uFoot,.4)*vLead*.75*exp(-r*r*3.5)*(1.-.7*uWhite); // on the stair each is a small lamp
  c*=mix(.42,1.,smoothstep(0.,.085+.5*sharp,d)); // a darker edge: so its outline stands on light water too
  c*=mix(1.,1.15,uWhite); a*=vSeen*mix(1.,.45,vFar); gl_FragColor=vec4(c*a,a*.96);
}`
const THREAD = PATH + /* glsl */`
varying float vA,vX;
void main(){
  float k=position.y,age=ageOf(),s,s1,lag=k*3.6+.06; vec3 p=pathAt(age,lag,s),b=pathAt(age,lag+.12,s1); vec3 eye=p-cameraPosition; float d=length(eye),size=.55+.22*aWho.w;
  float w=.075*size*(1.-.7*k),least=.9*d/uPx,wide=max(w,least); p+=normalize(cross(p-b+uAxis*.001,eye)+uSide*.0001)*position.x*wide; // never thinner than a dot: fainter instead
  vX=position.x; vA=.65*leads()*seenAt(age-lag*.3,s)*(1.-k)*(1.-k)*min(1.,w/least*1.4)*smoothstep(6.,9.5,d);
  gl_Position=vA>.002?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
}`
const THREAD_ = /* glsl */`precision mediump float; uniform vec3 uTint; uniform float uWhite; varying float vA,vX; void main(){float a=vA*(1.-vX*vX); gl_FragColor=vec4(uTint*a*mix(1.5,.55,uWhite),a*uWhite);}` // light on dark water, a coloured line on white

export function create(ctx) {
  const {THREE, water, camera, random, quality} = ctx, N = Math.round(28 + 40 * quality.amount), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group(), owned = []; object.visible = false
  const M = N + 3, who = new Float32Array(M * 4), slot = new Float32Array(M * 4), all = WAVES.reduce((sum, w) => sum + w[1], 0), upTo = WAVES.map((_, i) => WAVES.slice(0, i + 1).reduce((sum, w) => sum + w[1], 0) / all)
  // The three that cross stand first, then the waves in the order in which they set out: so those that are still to come need not be reckoned at all
  for (let i = 0, last = -1, n = 0; i < N; i++) { const k = i / (N - 1), wave = Math.min(WAVES.length - 1, upTo.findIndex(x => (i + .5) / N <= x)), late = smooth(.15, .6, k); n = wave === last ? n + 1 : 0; last = wave
    who.set([wave, Math.min(n * (wave < 4 ? 1.9 : .55), 5.5), i % 2, (i * .618034 + .06 * random()) % 1], (3 + i) * 4); const ahead = 12 + 80 * k // the last to come do not come all the way: they are the first to go in
    slot.set([ahead, .82 + .36 * random(), 15 - 7 * late, (-2 + 9 * ((i * .754878) % 1)) * (1 - late) + ahead * .8 * late], (3 + i) * 4) }
  for (let i = 0; i < 3; i++) { who.set([WAVES.length, i * .8, i, (.2 + i * .37) % 1], i * 4); slot.set([34 + 5 * i, 1.05 - .1 * i, 4.6 + .4 * i, [.9, -1.1, 2.2][i]], i * 4) } // metres ahead where it ends, size, seconds, how high
  const aWho = new THREE.InstancedBufferAttribute(who, 4), aSlot = new THREE.InstancedBufferAttribute(slot, 4)
  const grid = (nx, ny, y0, many) => { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(-1 + 2 * i / nx, y0 + (1 - y0) * j / ny, 0)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; ix.push(a, a + 1, c, c, a + 1, c + 1) } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = many; g.setAttribute("aWho", aWho); g.setAttribute("aSlot", aSlot); owned.push(g); return g }
  const n = (value = 0) => ({value}), w = water.uniforms, born = new Float32Array(WAVES.length + 1), u = {uFrom: n(V()), uAxis: n(V(0, 0, -1)), uSide: n(V(1)), uUp: n(V(0, 1)), uTint: n(new THREE.Color()), uFoot: n(new THREE.Color()), uTip: n(new THREE.Color()), uHer: w.uHeroPos, uHerGlow: w.uHeroGlow, uWhite: w.uPale,
    uFlow: n(new THREE.Vector4(0, 0, 0, 14)), uMove: n(new THREE.Vector4()), uShape: n(new THREE.Vector2()), uLong: n(1), uSmall: n(11 / N) /* on the stair: the more of them, the smaller */, uStroke: n(), uT: n(), uAge: n(), uSpan: n(120), uSpeed: n(), uGain: n(), uPx: n(900), uWind: n(1), uBorn: n(born), uCross0: n(V()), uCross1: n(V())}
  const add = (geometry, vertexShader, fragmentShader, order) => { const material = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.shadow = false; object.add(mesh); owned.push(material) }
  const threads = grid(1, 22, 0, M), bodies = grid(4, 6, -1, M), out = WAVES.map((_, i) => 3 + Array.from({length: N}, (_, k) => who[(3 + k) * 4]).filter(x => x <= i).length) // how many there are once wave i has set out
  add(threads, THREAD, THREAD_, 41); add(bodies, BODY, BODY_, 42)

  let on = false, gain = 0, late = 1, waves = 0, since = 0, strokes = 0, quiet = 9, push = 0, was = 0; const from = u.uFrom.value, axis = u.uAxis.value, flow = u.uFlow.value, vel = V(), a = V(), b = V(), up = V(0, 1, 0); let crossed = false, side = 1; const stood = V()
  const begin = (goal, lead) => { on = object.visible = true; gain = waves = was = 0; crossed = false; since = 9; born.fill(1e5); u.uAge.value = 0; from.copy(lead.position); vel.copy(lead.velocity); const most = Math.max(...goal.tint); u.uTint.value.setRGB(...goal.tint.map(x => (x / most) ** 1.7))
    const [shape, kind, move, long, foot, tip] = PIECES[water.night.name] ?? paper(goal.tint); u.uShape.value.set(shape, kind); u.uMove.value.set(...move); u.uLong.value = long; u.uFoot.value.setRGB(...foot); u.uTip.value.setRGB(...tip) }
  return {
    object,
    step({t, dt, lead, music}) {
      const goal = water.night?.goal ?? null
      if (!on) { if (!goal || goal.left < 40) return; begin(goal, lead) } // too late to come at all
      gain = clamp(gain + (goal ? dt : -dt) / FADE); if (!goal && gain <= 0) { on = object.visible = false; return }
      // One wing stroke for each beat, and a push that swells and sinks. Without a beat they go on slowly
      quiet += dt; since += dt; const beat = quiet > .34 && (music.beat || music.hitKick > .6); if (beat) { quiet = 0; strokes += Math.PI * 2 } strokes += dt * (quiet > 1.2 ? 2.2 : .25); u.uStroke.value += (strokes - u.uStroke.value) * (1 - Math.exp(-dt * 4)); was += ((quiet < .16 ? 1 : 0) - was) * (1 - Math.exp(-dt * 9)); push += (was - push) * (1 - Math.exp(-dt * 5))
      if (goal && waves < WAVES.length && goal.left < WAVES[waves][0] && since > 2.5 && (beat || goal.left < WAVES[waves][0] - 1.6)) { born[waves++] = u.uAge.value; since = 0 }
      vel.lerp(lead.velocity, 1 - Math.exp(-dt * .8)); from.addScaledVector(vel, dt).lerp(lead.position, 1 - Math.exp(-dt * .9)) // her strokes are not theirs
      if (goal) { a.subVectors(goal.position, from); u.uSpan.value = Math.max(4, a.length()); axis.copy(a).normalize(); u.uSide.value.crossVectors(axis, up).normalize(); u.uUp.value.crossVectors(u.uSide.value, axis); u.uWind.value = smooth(14, 32, goal.left); late = smooth(...LATE, goal.left)
        flow.x = clamp((LEAD[0] - goal.left) / (LEAD[0] - LEAD[1])); flow.y = smooth(12, 3, goal.left) * smooth(30, 60, u.uSpan.value + Math.max(0, goal.left - 3) * -4) } // she is still far off when it is time: they hurry in
      // As soon as it is known where it stands, the lens turns to it, and three pieces cross the picture with it
      if (goal && !crossed) { if (water.night.state !== "approach") stood.copy(goal.position); else { const way = a.subVectors(goal.position, stood).dot(u.uSide.value); if (Math.abs(way) > 3 || goal.left < 24) { crossed = true; if (goal.left > 15) { born[WAVES.length] = u.uAge.value; side = Math.sign(way) || 1 } } } }
      if (crossed) { const m = camera.matrixWorld; b.setFromMatrixColumn(m, 2); a.copy(camera.position).sub(from); u.uCross1.value.copy(a).addScaledVector(b, -17); u.uCross0.value.copy(a).addScaledVector(b, -12); b.setFromMatrixColumn(m, 0); u.uCross0.value.addScaledVector(b, -side * (12 / camera.projectionMatrix.elements[0] + 1.2)); b.setFromMatrixColumn(m, 1); u.uCross1.value.addScaledVector(b, 2.6) }
      u.uSpeed.value = Math.max(0, vel.dot(axis)); flow.z = push; flow.w = clamp(u.uSpeed.value * 3.8, 14, 30); u.uT.value = t; u.uAge.value += dt; u.uGain.value = smooth(0, 1, gain) * late
    },
    draw() { if (!on) return // until they are wanted the counts stay full: the sea draws them once, unseen, to have their shaders ready
      bodies.instanceCount = waves ? out[waves - 1] : crossed ? 3 : 0; threads.instanceCount = flow.x > 0 ? bodies.instanceCount : 0 // a thread is seen only on the stair
      u.uPx.value = (ctx.post.scene?.height ?? 900) * camera.projectionMatrix.elements[5] / 2 },
    dispose() { for (const x of owned) x.dispose(); object.removeFromParent() },
  }
}
