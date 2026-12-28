// THE ECHO SEA. The same place, the same moment, but nothing is lit: it is only heard. Every beat sends a shell of light out from the lead, and
// where it passes, the forms flare up as fine glowing lines that follow their shape, in the form's own colour, and slowly sink again. So the last
// few beats stand in the picture at once, one behind the other, on their way out through the reef. Like the drawing (ink.js), the glass
// (glass.js), the cloth (woven.js) and the paper (paper.js) it is made in the last pass from the finished picture and its depth, so whatever joins
// the sea has an echo at once, and portal.js opens the frame it runs out of. The rare worlds share one rarity, by turns, longest unseen first.
//
// The song is all there is to see by: a heartbeat sends a broad shell and a snare a thin quick one; how loud it is says how far and how bright they
// go; as a shell passes, the lines tremble like strings; each carries through the open water the figure that its sound would draw in sand;
// a release fills the whole place with light; and in silence it sinks until little but the living glows. Every PAGE beats, or at a release,
// another way to echo runs out from the lead: rings, rising sheets, long waves, stars.
// It reads the depth five times, the picture once and the dive's lens once for each dot (seven reads), as the glass does.
// The head and the controller are rare.js; what is here is the ring of beats and the lines.
import {rareHead, createRare} from "./rare.js"

// The nights. night = the dark between the lines, first and second = the two lights the shells take by turns, deep = how far a form's own colour is pushed
export const ECHOES = [
  {name: "echo-own", night: [.012, .016, .085], first: [1, .42, .30], second: [.20, .80, 1], deep: .9},
  {name: "echo-ember", night: [.060, .008, .050], first: [1, .62, .14], second: [1, .20, .46], deep: .7, rare: 30, odds: .12},
  {name: "echo-jade", night: [.003, .034, .052], first: [.42, 1, .46], second: [.56, .40, 1], deep: 1.1, rare: 40, odds: .10},
]
// How many shells are seen at once, how close two broad ones may follow each other (s), and how close a thin one may follow anything
export const SHELLS = 6, GAP = .36, THIN = .20, FORMS = [5, 9, 7, 6, 11, 8, 10] // FORMS: how finely a shell's figure is drawn, by turns
export const radiusAt = age => 1.2 + 36 * age + 12 * age * age // metres from where it began. It gains speed, so the far ones do not crowd in the distance

export const echoGLSL = /* glsl */`
${rareHead("Echo", "echo", `uniform vec3 uEchoNight,uEchoOne,uEchoTwo,uEchoWas,uEchoIs; uniform vec4 uEchoAt[${SHELLS}],uEchoHow[${SHELLS}]; uniform float uEchoDeep,uEchoFill;`)}
// What the lines are drawn along: a height that is fixed in the world, and which way it rises. All of it is smooth, so a line lies on the form and stays there.
vec4 heard(vec3 q,float kind,vec3 from){
  vec3 a=q*.115+vec3(0.,1.7,4.1),b=q.yzx*.29+vec3(2.2,.4,1.); float s=sin(a.x+1.3*sin(a.y)),z=sin(a.z+b.x);
  if(kind<.5){vec3 d=q-from; float r=length(d)+1e-3; return vec4(r,d/r);}
  if(kind<1.5)return vec4(q.y+1.5*sin(q.x*.21)+1.5*sin(q.z*.17+1.),.315*cos(q.x*.21),1.,.255*cos(q.z*.17+1.));
  vec3 g=vec3(.50,.62,-.60); return vec4(dot(q,g)+3.2*sin(q.x*.23+q.y*.11)+2.2*sin(q.z*.31-q.y*.19+2.),g+3.2*cos(q.x*.23+q.y*.11)*vec3(.23,.11,0.)+2.2*cos(q.z*.31-q.y*.19+2.)*vec3(0.,-.19,.31));
}
// One line, x dots from its middle: a core three dots wide and the glow around it.
float strung(float x,float core){return (1.-smoothstep(core,core+1.7,x))+.40*exp(-x*.30);}
// Points strewn through the world, each a small sun with the ring that a drop makes when the shell goes by. x = dots to the nearest light.
float strewn(vec3 q,float size,float one,float grown,float since,out vec3 mid){
  vec3 i=floor(q/size),h=eh3(i+3.7); mid=(i+.5+(h-.5)*.34)*size; float r=distance(q,mid),sun=size*(.03+.13*h.x*h.x)*grown,ring=size*.32*min(since,1.);
  return max(strung(max(r-sun,0.)/one,.9)*step(.001,grown),strung(abs(r-ring)/one,.7)*(1.-smoothstep(.35,1.,since))*step(.02,since)*grown*(1.-smoothstep(size*.30,size*.33,r))); }
mediump vec3 dyed(mediump vec3 h,mediump float l){mediump float top=max(h.r,max(h.g,h.b)),low=min(h.r,min(h.g,h.b)); mediump vec3 k=h/max(top,.04); k=clamp(mix(vec3(dot(k,vec3(.33))),k,1.+uEchoDeep),0.,1.); return mix(mix(uEchoTwo,uEchoOne,l),k,smoothstep(.06,.34,(top-low)/max(top,.04)));}
vec3 echoing(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine,float star){
  vec2 e=uEchoPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=echoDeep(v+vec2(e.x,0.)),zl=echoDeep(v-vec2(e.x,0.)),zu=echoDeep(v+vec2(0.,e.y)),zd=echoDeep(v-vec2(0.,e.y));
  vec3 P=echoAt(v,d),X=abs(zr-d)<abs(d-zl)?echoAt(v+vec2(e.x,0.),zr)-P:P-echoAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?echoAt(v+vec2(0.,e.y),zu)-P:P-echoAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float solid=1.-smoothstep(150.,190.,d),rough=eshows==2?2.5:1.,D=length(P); bool fall=eshows==2,sky=D>170.; vec3 dir=uEyeM*P/D; if(sky)n=-P/D;
  float face=clamp(abs(n.z),.12,1.),line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.5*mine),grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uEchoPx.y*grow;
  // The open distance is a wall of water a hundred and seventy metres off, so nothing breaks where the last forms end.
  vec3 F=sky?uEyeAt+dir*170.:W,Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):F,N=(fall?uFallM:uEyeM)*n;
  float edge=uEchoPage.w>0.?uEchoPage.w-distance(F,uEchoPage.xyz)+4.*sin(F.x*.21+2.*sin(F.z*.13))*sin(F.y*.17+F.z*.11):99.,cut=uEchoTick.y-(edge<0.?1.:0.),hot=uEchoPage.w>0.?exp(-abs(edge)*.35):0.,kind=mod(cut,4.);
  // The shells. On each stands the light of its beat, and behind it that light sinks. since = how lately the last one went by.
  mediump float lit=0.,crest=0.,shake=0.,since=9.; mediump vec3 tint=vec3(0.),film=vec3(0.);
  for(int i=0;i<${SHELLS};i++){ vec4 a=uEchoAt[i],h=uEchoHow[i]; if(h.x<=0.)continue;
    float r=distance(F,a.xyz),s=a.w-r; mediump vec3 hue=h.w>0.?uEchoOne:uEchoTwo; float form=floor(abs(h.w)); mediump float left=max(1.-r*h.z*.36,0.),k=clamp(s/(h.y*(1.+r*.03)),-9.,9.),top=max(1.-k*k*.30,0.),tail=0.; left*=left*h.x; top*=top;
    if(s>0.){tail=exp(-s/(15.+r*.16)); since=min(since,s/(18.+r*.24));}
    lit+=left*max(tail,top); crest+=left*top; tint+=hue*left*top; shake+=left*max(tail*tail,top)*sin(s*1.7);
    // In the open water the two newest carry the figure that its sound would draw in sand. It is seen from inside, where the look leaves it, and at its birth from outside as a ring.
    if(fract(abs(h.w))>.004&&!fall){ vec3 y=uEyeAt-a.xyz; float b=dot(y,dir),q=max(dot(y,y)-b*b,0.),w=a.w*a.w-q,L=w>0.?sqrt(w)-b:-1.,thin=min(h.x*1.25,1.)*exp(-a.w*.024)*fract(abs(h.w));
      if(L>0.&&L<min(D,170.)){ vec3 g=(y+dir*L)/a.w*form,sg=sin(g),cg=cos(g); float f=sg.x*cg.y+sg.y*cg.z+sg.z*cg.x; vec3 up=vec3(cg.x*cg.y-sg.z*sg.x,cg.y*cg.z-sg.x*sg.y,cg.z*cg.x-sg.y*sg.z); float dots=abs(f)/max(length(up),.25)*a.w/(form*L*uView.y*2.*uEchoPx.y); film+=hue*thin*(strung(dots,1.)*.42+.035); }
      if(dot(y,y)>a.w*a.w&&b<0.&&-b<D+a.w){ float z=(sqrt(q)-a.w)/(-b*uView.y*2.*uEchoPx.y); film+=hue*thin*(z<0.?exp(z*.05)*.45:exp(-z*.7)*.45); } }
  }
  lit=1.-exp(-lit*1.35); crest=min(crest,1.2);
  // Three to six lines to the thumb at any distance. Coming nearer, new ones grow in between and none ever moves.
  float o=log2(one*mix(sky?30.:19.,13.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(0.,.9,o-k),size=exp2(k+1.),fresh=1.-smoothstep(.0,1.6,since),core=.7+1.1*max(crest,uEchoFill*.7),drawn; vec3 at;
  if(kind<2.5){
    vec4 f=heard(mine>.5?Q*6.:Q,kind,mine>.5?vec3(0.,9.,0.):cut<uEchoTick.y?uEchoWas:uEchoIs); if(mine>.5)f.x/=6.;
    vec3 up=f.yzw-N*dot(N,f.yzw); float steep=max(length(up),.22);
    // As a shell goes by, the lines tremble like strings.
    f.x+=size*.17*clamp(shake,-1.,1.)*sin(dot(Q,vec3(.71,.33,-.62))*2.1/max(size,.3)*.5);
    float t=f.x/size,h=t*2.,to=(floor(h+.5)-h)*size*.5,per=size/(one*steep),gaps=per*face,mean=min(1.,5.5/gaps*(1.+soon));
    drawn=mix(max(strung(abs(fract(t+.5)-.5)*per,core),strung(abs(fract(t)-.5)*per,core)*soon),mean,1.-smoothstep(4.,9.,gaps)); at=Q+up/steep*clamp(to/steep,-40.*one,40.*one);
  } else { vec3 m1,m2; float s1=strewn(Q,size*1.5,one,smoothstep(0.,.45,1.-soon),since*1.6,m1),s2=strewn(Q,size*.75,one,smoothstep(0.,.45,soon),since*1.6,m2); drawn=max(s1,s2)*1.55; at=s1>s2?m1:m2; }
  vec3 back=mine>.5?uLead:-uEyeAt*uEyeM,m=at*uEyeM+back,hue=c; vec2 w=m.xy/max(-m.z,.05)/uView*.5+.5;
  if(!fall&&m.z<-.05){w=clamp(w,uEchoPx,1.-uEchoPx); float z=echoDeep(w),same=sky?step(150.,z):1.-smoothstep(one*30.,one*90.,abs(z+m.z)); vec3 s=textureLod(a,w,0.).rgb; s/=dot(s,vec3(.3,.55,.15))+.30; hue=mix(c,s,.94*same);}
  // A line has the colour at its own middle, the body under it the colour of each dot, so no pattern of the lines shows in the body.
  mediump float l=clamp(dot(c,vec3(.3,.55,.15)),0.,1.); mediump vec3 dye=dyed(hue,l),skin=dyed(c,l);
  // Fresh light has the form's own colour; as it sinks it cools into the night's.
  mediump vec3 cold=uEchoNight/max(max(uEchoNight.r,uEchoNight.g),uEchoNight.b),old=mix(cold*(.15+.45*l)+dye*.45,dye,clamp(max(lit*1.3,uEchoFill),0.,1.));
  mediump float rim=1.-face; rim*=rim; mediump float quiet=.34+.04*uEchoLoud+.60*uEchoFill,power=max(quiet,lit);
  mediump vec3 out_=uEchoNight*(1.25+1.5*l)*(.85+.35*dir.y)+skin*l*(.38-.08*uEchoLoud+.16*star);
  out_+=skin*(.06+.95*l*(1.-.55*l)+.14*rim)*(.70*lit+.42*crest+.40*uEchoFill)*(sky?.75:1.);
  out_+=(old*(.75+.5*l)+.10*lit)*drawn*power*(sky?.85:1.15)*(1.-.72*mine);
  out_+=tint*(crest*(.12+.12*rim)+drawn)*(1.-.75*mine);
  out_=mix(out_,(old*.8+.2*lit)*(.22+power)+tint*.6,line*.8);
  out_+=film*(1.-.7*mine);
  out_=mix(out_,c*(.86+.25*uEchoBeat)+tint*drawn*.3,fall?0.:mine*.72);
  out_+=dye*min(dot(halo,vec3(.4)),1.)*.30+mix(uEchoOne,uEchoTwo,.5)*hot*(.10+.5*drawn);
  return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 echoed(vec2 v,vec3 c,vec3 halo,float d,float mine,float star){
  eshows=eshowing(); vec3 P=echoAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uEchoGate>.5?gateHit(uEyeM*P/D):-1.,way=uEchoFrom.w>0.?(uEchoFrom.w-distance(W,uEchoFrom.xyz)*(.88+.24*en3(W*.10)))/(.4+uEchoFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uEchoWorld,1.-uEchoWorld,kk)*uEchoAll;
  if(m<=0.)return c; vec3 to=echoing(v,c,halo,d,W,mine,star); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uEchoOne,rim*.55*uEchoAll); }
`

export function createEcho(ctx, gate) {
  const {water} = ctx, calm = ctx.reduced ? .3 : 1
  const ctrl = createRare(ctx, gate, {p: "Echo", glsl: echoGLSL, call: "c=echoed(v,c,near,d,own,star);", rows: ECHOES, salt: "echo",
    notes: ctrl => ["echo", ctrl.pane.name],
    extra: THREE => ({uEchoNight: {value: new THREE.Vector3(...ECHOES[0].night)}, uEchoOne: {value: new THREE.Vector3(...ECHOES[0].first)}, uEchoTwo: {value: new THREE.Vector3(...ECHOES[0].second)}, uEchoDeep: {value: ECHOES[0].deep}, uEchoFill: {value: 0},
      uEchoWas: {value: new THREE.Vector3()}, uEchoIs: {value: new THREE.Vector3()}, uEchoAt: {value: Array.from({length: SHELLS}, () => new THREE.Vector4())}, uEchoHow: {value: Array.from({length: SHELLS}, () => new THREE.Vector4())}}),
    choose: (u, row) => { u.uEchoNight.value.set(...row.night); u.uEchoOne.value.set(...row.first); u.uEchoTwo.value.set(...row.second); u.uEchoDeep.value = row.deep
      const from = water.uniforms?.uHeroPos.value; if (from) { u.uEchoWas.value.copy(from); u.uEchoIs.value.copy(from) } }}) // the first rings lie round the place where the lead is when the frame is made
  // The ring: the newest shell first. at = where it began and how far it is, how = strength now, width, how soon it tires, and in one number
  // which light it has (the sign), which figure it carries (the whole part) and how clearly (the rest).
  const u = ctrl.uniforms, at = u.uEchoAt.value, how = u.uEchoHow.value, ring = at.map(() => ({age: -1, power: 0, left: 0, film: 0, form: 5, light: 1})), {step, leapt} = ctrl
  let count = null, broad = 9, any = 9, turn = 0, pages = 0, snare = false
  const send = (P, power, wide, reach) => { ring.unshift(ring.pop()); at.unshift(at.pop()); how.unshift(how.pop()); Object.assign(ring[0], {age: 0, power: power * calm, left: 1, film: .99, form: FORMS[turn % FORMS.length], light: turn++ % 2 ? -1 : 1}); at[0].set(P.x, P.y, P.z, radiusAt(0)); how[0].set(0, wide, 1 / reach, 0); any = 0 }
  const still = () => { for (const [i, r] of ring.entries()) { r.age = -1; how[i].x = 0 } }
  ctrl.shells = ring
  ctrl.leapt = () => { leapt(); still() } // a dive has taken the lead elsewhere: those shells are not in this place
  ctrl.step = (frame, turned) => {
    const {dt, music, lead} = frame, P = lead.position, heart = water.heart, loud = Math.min(1, Math.max(0, water.loud ?? music.level)); step(frame, turned)
    if (ctrl.pages !== pages) { pages = ctrl.pages; u.uEchoWas.value.copy(u.uEchoIs.value); u.uEchoIs.value.set(P.x, P.y, P.z) }
    broad += dt; any += dt; for (const r of ring) if (r.age >= 0) r.age += dt
    const beat = heart ? count !== null && heart.count !== count : music.beat; if (heart) count = heart.count
    if (beat && broad >= GAP) { broad = 0; send(P, (.6 + .4 * (heart?.power ?? music.kick)) * (.75 + .4 * loud), 2.6, 62 + 62 * loud) }
    else if (music.hitSnare > .4 && !snare && any >= THIN) send(P, .55 * music.hitSnare * (.5 + .5 * loud), .9, 26 + 60 * loud)
    snare = music.hitSnare > .4
    // A broad one may come right after a thin one, but never three so close: so the last two places together have time to empty before the next shell needs one.
    for (const [i, r] of ring.entries()) { if (r.age < 0) continue; at[i].w = radiusAt(r.age); if (i > SHELLS - 3) r.left = Math.max(0, r.left - dt / THIN); if (i > 1) r.film = Math.max(0, r.film - dt / THIN); how[i].x = r.power * r.left * Math.min(1, r.age / .06); how[i].w = r.light * (r.form + r.film); if (!r.left || at[i].w > 420) { r.age = -1; how[i].x = 0 } }
    u.uEchoFill.value += (Math.max(0, (water.burst ?? music.release) - .25) / .75 * calm - u.uEchoFill.value) * Math.min(1, dt * 5)
  }
  return ctrl
}
