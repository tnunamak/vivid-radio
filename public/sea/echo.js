// THE ECHO SEA. The same place, the same moment, but nothing is lit: it is only heard. Every beat sends a shell of light out from the lead, and
// where it passes, the forms flare up as fine glowing lines that follow their shape, in the form's own colour, and slowly sink again. So the last
// few beats stand in the picture at once, one behind the other, on their way out through the reef. Like the drawing (ink.js), the glass
// (glass.js), the cloth (woven.js) and the paper (paper.js) it is made in the last pass from the finished picture and its depth, so whatever joins
// the sea has an echo at once, and portal.js opens the frame it runs out of. The rare worlds share one rarity, by turns, longest unseen first.
//
// The song is all there is to see by: a heartbeat sends a broad shell and a snare a thin quick one; how loud it is says how far and how bright they
// go; as a shell passes, the lines swing like strings; each carries through the open water the figure that its sound would draw in sand;
// a release fills the whole place with light. In quiet music those figures are filled with colour like soap skin and the forms keep more of their
// own. Silence is the darkest: one last shell stands round the lead and glows slowly until there is sound again. Every PAGE beats, or at a
// release, another way to echo runs out from the lead: rings, rising sheets, long waves, stars.
// It must not flash. A shell's light runs at least RUNS metres a second, so two broad shells born t seconds and d metres apart reach every place in
// the world at least t - d / RUNS apart, whatever the song and the ride do; none is born before that is GAP (some half a second, and still a third
// for a lens that rushes against them at 20 m/s, faster than anybody can swim). One arrival is one rise. Nothing else can make a rise of a tenth between
// two arrivals: a release fills the place at FILLS a second, the soap skins come at SKINS, and thin shells only draw lines. So a fast heart
// sends a broad shell as often as it may, and a thin one for every other beat.
// It reads the depth five times, the picture once and the dive's lens once for each dot (seven reads), as the glass does.
// The head and the controller are rare.js; what is here is the ring of beats and the lines.
import {rareHead, createRare} from "./rare.js"

// The nights. night = the dark between the lines, first and second = the two lights the shells take by turns, deep = how far a form's own colour is pushed
export const ECHOES = [
  {name: "echo-own", night: [.012, .016, .085], first: [1, .42, .30], second: [.20, .80, 1], deep: .9},
  {name: "echo-ember", night: [.060, .008, .050], first: [1, .62, .14], second: [1, .20, .46], deep: .7, rare: 30, odds: .12},
  {name: "echo-jade", night: [.003, .034, .052], first: [.42, 1, .46], second: [.56, .40, 1], deep: 1.1, rare: 40, odds: .10},
]
// How many shells are seen at once, how close two broad ones may follow each other at any place (s), how close a thin one may follow anything and how strong it is: more, and its lines alone would light a part of the picture by a tenth
export const SHELLS = 6, GAP = .52, RUNS = 36, FILLS = .6, SKINS = .8, THIN = .20, THREAD = .36, FORMS = [5, 9, 7, 6, 11, 8, 10] // FORMS: how finely a shell's figure is drawn, by turns
const QUIET = .15, REST = .62 // below this level there is no song; and the age at which the shell of a silence stands, some twenty-eight metres wide
export const radiusAt = age => 1.2 + RUNS * age + 12 * age * age // metres from where it began. It gains speed, so the far ones do not crowd in the distance

export const echoGLSL = /* glsl */`
${rareHead("Echo", "echo", `uniform mediump vec3 uEchoNight,uEchoOne,uEchoTwo; uniform vec3 uEchoWas,uEchoIs; uniform vec4 uEchoAt[${SHELLS}],uEchoHow[${SHELLS}]; uniform float uEchoDeep,uEchoFill,uEchoHush,uEchoRest; uniform vec3 uEchoSlide; uniform vec3 uEchoSpin;`)}
const float FAST=7.; // dots: where the figure on a bubble races outwards it is drawn as softly as a line that slides by
// What the lines are drawn along: a height that is fixed in the world, and which way it rises. All of it is smooth, so a line lies on the form and stays there.
vec4 heard(vec3 q,float kind,vec3 from){
  vec3 a=q*.115+vec3(0.,1.7,4.1),b=q.yzx*.29+vec3(2.2,.4,1.); float s=sin(a.x+1.3*sin(a.y)),z=sin(a.z+b.x);
  if(kind<.5){vec3 d=q-from; float r=length(d)+1e-3; return vec4(r,d/r);}
  if(kind<1.5)return vec4(q.y+1.5*sin(q.x*.21)+1.5*sin(q.z*.17+1.),.315*cos(q.x*.21),1.,.255*cos(q.z*.17+1.));
  vec3 g=vec3(.50,.62,-.60); return vec4(dot(q,g)+3.2*sin(q.x*.23+q.y*.11)+2.2*sin(q.z*.31-q.y*.19+2.),g+3.2*cos(q.x*.23+q.y*.11)*vec3(.23,.11,0.)+2.2*cos(q.z*.31-q.y*.19+2.)*vec3(0.,-.19,.31));
}
// One line, x dots from its middle: a core three dots wide and the glow around it. What slides across the picture is drawn as a camera would,
// wider and fainter by some two times as far as it went since the last picture (gone, in dots), or thin bright lines would blink in every turn of the ride.
float strung(float x,float core,float gone){return (1.-smoothstep(core,core+1.7+gone,x))*(core+.85)/(core+.85+gone*.5)+.40*exp(-x*.30)/(1.+gone*.35);}
// Points strewn through the world, each a small sun with the ring that a drop makes when the shell goes by. x = dots to the nearest light.
float strewn(vec3 q,float size,float one,float grown,float since,float gone,out vec3 mid){
  vec3 i=floor(q/size),h=eh3(i+3.7); mid=(i+.5+(h-.5)*.34)*size; float r=distance(q,mid),sun=size*(.03+.13*h.x*h.x)*grown,ring=size*.32*min(since,1.);
  return max(strung(max(r-sun,0.)/one,.9,gone)*step(.001,grown),strung(abs(r-ring)/one,.7,gone)*(1.-smoothstep(.35,1.,since))*step(.02,since)*grown*(1.-smoothstep(size*.30,size*.33,r))); }
mediump vec3 dyed(mediump vec3 h,mediump float l){mediump float top=max(h.r,max(h.g,h.b)),low=min(h.r,min(h.g,h.b)); mediump vec3 k=h/max(top,.04); k=clamp(mix(vec3(dot(k,vec3(.33))),k,1.+uEchoDeep),0.,1.); return mix(mix(uEchoTwo,uEchoOne,l),k,smoothstep(.06,.34,(top-low)/max(top,.04)));}
vec3 echoing(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine,float star){
  vec2 e=uEchoPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=echoDeep(v+vec2(e.x,0.)),zl=echoDeep(v-vec2(e.x,0.)),zu=echoDeep(v+vec2(0.,e.y)),zd=echoDeep(v-vec2(0.,e.y));
  vec3 P=echoAt(v,d),X=abs(zr-d)<abs(d-zl)?echoAt(v+vec2(e.x,0.),zr)-P:P-echoAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?echoAt(v+vec2(0.,e.y),zu)-P:P-echoAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float solid=1.-smoothstep(150.,190.,d),rough=eshows==2?2.5:1.,D=length(P); bool fall=eshows==2,sky=D>170.; vec3 dir=uEyeM*P/D; if(sky)n=-P/D;
  float face=clamp(abs(n.z),.12,1.),line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.5*mine),grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uEchoPx.y*grow;
  // The open distance is a wall of water a hundred and seventy metres off, so nothing breaks where the last forms end.
  vec3 F=sky?uEyeAt+dir*170.:W,Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):F,N=(fall?uFallM:uEyeM)*n;
  float edge=uEchoPage.w>0.?uEchoPage.w-distance(F,uEchoPage.xyz)+4.*sin(F.x*.21+2.*sin(F.z*.13))*sin(F.y*.17+F.z*.11):99.,cut=uEchoTick.y-(edge<0.?1.:0.),hot=uEchoPage.w>0.?(1.-smoothstep(0.,14.+uEchoPage.w*.3,abs(edge)))*min(uEchoPage.w*.035,1.):0.,kind=mod(cut,4.);
  // hot = the rim of the page. It is as wide as it runs in .6 s (rare.js: 24 + w / 2 metres a second), so it rises softly at every place, also for a lens that comes to meet it.
  // What the lead falls into in a dive (fall) is not reached by the shells of the place it leaves: they go out as it lands, and all of the picture would go dark at once.
  // The shells. On each stands the light of its beat, and behind it that light sinks. since = how lately the last one went by.
  vec3 slid=mine>.5||sky?vec3(0.):uEchoSlide+cross(uEchoSpin,W-uEyeAt); slid-=N*dot(N,slid); mediump float lit=0.,crest=0.,shake=0.,since=9.; mediump vec3 tint=vec3(0.),film=vec3(0.),plate=vec3(0.);
  float slow=mix(.3,1.,uEchoHush),first=.8*(1.-uEchoHush),fade=mix(.024,.011,uEchoHush),wide=uView.y*2.*uEchoPx.y; mediump float bold=mix(.52,.85,uEchoHush);
  for(int i=0;i<${SHELLS};i++){ vec4 a=uEchoAt[i],h=uEchoHow[i]; if(h.x<=0.)continue;
    float r=distance(F,a.xyz),s=a.w-r; mediump vec3 hue=h.w>0.?uEchoOne:uEchoTwo; float code=floor(abs(h.w)),form=mod(code,16.),skinned=floor(code/16.)/63.; mediump float left=max(1.-r*h.z*.36,0.),k=clamp(s/(h.y*(1.+r*.03)),-9.,9.),top=max(1.-k*k*.30,0.),tail=0.; left*=fall?0.:left*h.x; top*=top;
    if(s>0.){tail=exp(-s/(15.+r*.16)); since=min(since,s/(18.+r*.24));}
    mediump float broad=h.y>2.?left:0.; lit+=broad*max(tail,top); crest+=broad*top; tint+=hue*left*top; shake+=left*max(tail*tail,top)*sin(s*.36);
    // In the open water the two newest carry the figure that its sound would draw in sand. It grows slower than the light runs, or nobody could see it. It is seen from inside, where the look leaves it, and at its birth from outside as a ring.
    if((fract(abs(h.w))>.004||skinned>0.)&&!fall){ vec3 y=uEyeAt-a.xyz; float ball=first+a.w*slow,b=dot(y,dir),q=max(dot(y,y)-b*b,0.),w=ball*ball-q,L=w>0.?sqrt(w)-b:-1.,thin=min(h.x*1.25,1.)*exp(-ball*fade)*fract(abs(h.w));
      if(L>0.&&L<min(D,170.)){ vec3 g=(y+dir*L)/ball*form,sg=sin(g),cg=cos(g); float race=min(.9*slow*sqrt(q)/(ball*L*wide),FAST),f=sg.x*cg.y+sg.y*cg.z+sg.z*cg.x; vec3 up=vec3(cg.x*cg.y-sg.z*sg.x,cg.y*cg.z-sg.x*sg.y,cg.z*cg.x-sg.y*sg.z); float dots=abs(f)/max(length(up),.25)*ball/(form*L*wide); film+=hue*thin*(strung(dots,1.,race)*bold+(h.y>2.?.035:0.)); plate+=mix(uEchoOne,uEchoTwo,smoothstep(-.8,.8,f))*skinned*smoothstep(3.,24.,L); }
      if(dot(y,y)>ball*ball&&b<0.&&-b<D+ball){ float z=(sqrt(q)-ball)/(-b*wide); film+=hue*thin*(z<0.?exp(z*.03):exp(-z*.25))*.30; } }
  }
  lit=1.-exp(-lit*1.35); crest=min(crest,1.2);
  // Three to six lines to the thumb at any distance. Coming nearer, new ones grow in between and none ever moves.
  float o=log2(one*mix(mix(19.,30.,smoothstep(110.,170.,D)),13.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(0.,.9,o-k),size=exp2(k+1.),fresh=1.-smoothstep(.0,1.6,since),core=.7+1.1*max(crest,uEchoFill*.7),drawn; vec3 at;
  if(kind<2.5){
    vec4 f=heard(mine>.5?Q*6.:Q,kind,mine>.5?vec3(0.,9.,0.):cut<uEchoTick.y?uEchoWas:uEchoIs); if(mine>.5)f.x/=6.;
    vec3 up=f.yzw-N*dot(N,f.yzw); float steep=max(length(up),.22);
    // As a shell goes by, the lines swing like strings: slowly enough for a picture to follow, and the same on both sides of the change to finer ones.
    float wave=dot(Q,vec3(.71,.33,-.62))*1.05/size; f.x+=one*3.*clamp(shake,-1.,1.)*mix(sin(wave),sin(2.*wave),soon);
    float gone=min(abs(dot(slid,up))/(one*steep)*2.+1.3*min(abs(shake),1.),14.),t=f.x/size,h=t*2.,to=(floor(h+.5)-h)*size*.5,per=size/(one*steep),gaps=per*face,mean=min(1.,5.5/gaps*(1.+soon));
    drawn=mix(max(strung(abs(fract(t+.5)-.5)*per,core,gone),strung(abs(fract(t)-.5)*per,core,gone)*soon),mean,1.-smoothstep(4.,9.,gaps)); at=Q+up/steep*clamp(to/steep,-40.*one,40.*one);
  } else { vec3 m1,m2; float gone=min(length(slid)/one*.7,8.),s1=strewn(Q,size*1.5,one,smoothstep(0.,.45,1.-soon),since*1.6,gone,m1),s2=strewn(Q,size*.75,one,smoothstep(0.,.45,soon),since*1.6,gone,m2); drawn=max(s1,s2)*1.55; at=s1>s2?m1:m2; }
  vec3 back=mine>.5?uLead:-uEyeAt*uEyeM,m=at*uEyeM+back,hue=c; vec2 w=m.xy/max(-m.z,.05)/uView*.5+.5;
  if(!fall&&m.z<-.05){w=clamp(w,uEchoPx,1.-uEchoPx); float z=echoDeep(w),same=sky?step(150.,z):1.-smoothstep(one*30.,one*90.,abs(z+m.z)); vec3 s=textureLod(a,w,0.).rgb; s/=dot(s,vec3(.3,.55,.15))+.30; hue=mix(c,s,.94*same);}
  // A line has the colour at its own middle, the body under it the colour of each dot, so no pattern of the lines shows in the body.
  mediump float l=clamp(dot(c,vec3(.3,.55,.15)),0.,1.); mediump vec3 dye=dyed(hue,l),skin=dyed(c,l);
  // Fresh light has the form's own colour; as it sinks it cools into the night's.
  mediump vec3 cold=uEchoNight/max(max(uEchoNight.r,uEchoNight.g),uEchoNight.b),old=mix(cold*(.15+.45*l)+dye*.45,dye,clamp(max(lit*1.3,uEchoFill),0.,1.));
  mediump float rim=1.-face; rim*=rim; mediump float quiet=.34+.04*uEchoLoud+.60*uEchoFill,power=max(quiet,lit);
  mediump vec3 out_=uEchoNight*(1.25+1.5*l)*(.85+.35*dir.y)+skin*l*(.38-.08*uEchoLoud+.16*star);
  out_+=skin*(.06+.95*l*(1.-.55*l)+.14*rim)*((.70*lit+.42*crest)+.40*uEchoFill)*(sky?.75:1.);
  out_+=(old*(.75+.5*l)+.10*lit)*drawn*power*(sky?.85:1.15)*(1.-.72*mine);
  out_+=tint*(crest*(.12+.12*rim)+.7*drawn)*(1.-.75*mine);
  out_=mix(out_,(old*.8+.2*lit)*(.22+power)+tint*.6,line*.8);
  // In quiet music the figures are filled like soap skin, and the forms keep more of their own light.
  out_+=(film+plate*.33*uEchoHush)*(1.-.7*mine)+skin*sqrt(l)*(.30+.18*rim)*uEchoHush;
  out_=mix(out_,c*(.86+.25*uEchoBeat)+tint*drawn*.3,fall?0.:mine*.72);
  out_+=dye*min(dot(halo,vec3(.4)),1.)*.30+mix(uEchoOne,uEchoTwo,.5)*hot*(.05+.25*drawn);
  return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 echoed(vec2 v,vec3 c,vec3 halo,float d,float mine,float star){
  eshows=eshowing(); vec3 P=echoAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uEchoGate>.5?gateHit(uEyeM*P/D):-1.,way=uEchoFrom.w>0.?(uEchoFrom.w-distance(W,uEchoFrom.xyz)*(.88+.24*en3(W*.10)))/(.4+uEchoFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uEchoWorld,1.-uEchoWorld,kk)*uEchoAll;
  if(m<=0.)return c; vec3 to=echoing(v,c,halo,d,W,mine,star)*uEchoRest; float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uEchoOne,rim*.55*uEchoAll); }
`

export function createEcho(ctx, gate) {
  const {water} = ctx, calm = ctx.reduced ? .3 : 1
  let clear = null
  const ctrl = createRare(ctx, gate, {p: "Echo", glsl: echoGLSL, call: "c=echoed(v,c,near,d,own,star);", rows: ECHOES, salt: "echo",
    notes: ctrl => ["echo", ctrl.pane.name],
    extra: THREE => ({uEchoNight: {value: new THREE.Vector3(...ECHOES[0].night)}, uEchoOne: {value: new THREE.Vector3(...ECHOES[0].first)}, uEchoTwo: {value: new THREE.Vector3(...ECHOES[0].second)}, uEchoDeep: {value: ECHOES[0].deep}, uEchoFill: {value: 0}, uEchoHush: {value: 0}, uEchoRest: {value: 1}, uEchoSlide: {value: new THREE.Vector3()}, uEchoSpin: {value: new THREE.Vector3()},
      uEchoWas: {value: new THREE.Vector3()}, uEchoIs: {value: new THREE.Vector3()}, uEchoAt: {value: Array.from({length: SHELLS}, () => new THREE.Vector4())}, uEchoHow: {value: Array.from({length: SHELLS}, () => new THREE.Vector4())}}),
    choose: (u, row) => { u.uEchoNight.value.set(...row.night); u.uEchoOne.value.set(...row.first); u.uEchoTwo.value.set(...row.second); u.uEchoDeep.value = row.deep
      const from = water.uniforms?.uHeroPos.value; if (from) { u.uEchoWas.value.copy(from); u.uEchoIs.value.copy(from) }; clear?.(true) }}) // the first rings lie round the place where the lead is when the frame is made
  // The ring: the newest shell first. at = where it began and how far it is, how = strength now, width, how soon it tires, and in one number
  // which light it has (the sign), which figure it carries (the whole part, below 16), how clearly (the rest), and how much of the soap skin it holds (sixteens, of 63).
  const u = ctrl.uniforms, at = u.uEchoAt.value, how = u.uEchoHow.value, was = u.uEyeM.value.clone(), from = u.uEyeAt.value.clone(), slide = from.clone(), ring = at.map(() => ({age: -1, power: 0, left: 0, film: 0, form: 5, light: 1, glow: 1, broad: false, skin: 0})), last = from.clone(), {step, leapt, draw} = ctrl
  let count = null, since = 9, any = 9, turn = 0, pages = 0, snare = false, held = 0, goal = 0, stand = null, seen = false, there = false, whirl = 0 // since = age of the last broad shell, last = where it began, there = it is still in this place
  const send = (P, power, wide, reach) => { const broad = wide > 2; if (broad) { since = 0; there = true; last.copy(P) } ring.unshift(ring.pop()); at.unshift(at.pop()); how.unshift(how.pop()); Object.assign(ring[0], {age: 0, power: power * calm, left: 1, film: .99, glow: 1, broad, skin: 0, form: FORMS[turn % FORMS.length], light: turn++ % 2 ? -1 : 1}); at[0].set(P.x, P.y, P.z, radiusAt(0)); how[0].set(0, wide, 1 / reach, 0); any = 0 }
  const may = P => since - (there ? last.distanceTo(P) / RUNS : 0) >= GAP * (ctrl.run ? 1.5 : 1) // less often while the world itself floods over the forms
  // The shells go with the place, and after that no light comes for a moment, or many dives would flash. A new visit (all) begins with nothing of the last one:
  // no light, no count of beats. Only which figure, which light and which way to echo are next goes on, so that two visits do not begin alike.
  clear = all => { for (const [i, r] of ring.entries()) { r.age = -1; r.skin = 0; how[i].x = how[i].w = 0 } count = stand = null; since = 0; there = false; any = 9; held = 0; snare = seen = false
    if (all) { goal = u.uEchoFill.value = u.uEchoHush.value = u.uEchoBeat.value = 0; u.uEchoLoud.value = .5 } }
  ctrl.shells = ring
  ctrl.leapt = () => { leapt(); clear() } // a dive has taken the lead elsewhere: those shells are not in this place
  ctrl.step = (frame, turned) => {
    const {dt, music, lead} = frame, P = lead.position, heart = water.heart, loud = Math.min(1, Math.max(0, water.loud ?? music.level)); step(frame, turned)
    if (ctrl.pages !== pages) { pages = ctrl.pages; u.uEchoWas.value.copy(u.uEchoIs.value); u.uEchoIs.value.set(P.x, P.y, P.z) }
    since += dt; any += dt; held = (music.level ?? 0) < QUIET && !music.beat ? held + dt : 0
    // In silence the last shell stands round the lead and glows slowly, until there is sound again: then it goes on its way.
    const mute = held > .6; whirl *= Math.exp(-dt)
    // Whoever whirls the view round and round sees bright and dark forms rush by: the light sinks with the way the lens has turned within the last second or so,
    // and with how fast the nearest form went by (the way it swam, against how far off that is), and comes back slowly.
    const rest = 1 - .75 * Math.min(1, Math.max(0, (whirl - 3) / 3)); u.uEchoRest.value += (rest - u.uEchoRest.value) * Math.min(1, dt * (rest < u.uEchoRest.value ? 12 : 1.5))
    if (!mute) stand = null; else if (!stand && may(P)) { send(P, .8, 3.2, 90); stand = ring[0] }
    for (const [i, r] of ring.entries()) { if (r.age < 0) continue; r.age += r === stand ? dt * Math.min(1, Math.max(0, (REST - r.age) * 5)) : dt; r.glow += ((r === stand ? .72 + .28 * Math.cos(held * 1.1) : 1) - r.glow) * Math.min(1, dt * 3)
      if (r === stand) { const k = Math.min(1, dt * .9); at[i].x += (P.x - at[i].x) * k; at[i].y += (P.y - at[i].y) * k; at[i].z += (P.z - at[i].z) * k; last.copy(at[i]); since = r.age } }
    const beat = heart ? count !== null && heart.count !== count : music.beat; if (heart) count = heart.count
    if (mute) { /* a heart without a song sends nothing */ } else if (beat && may(P)) send(P, (.6 + .4 * (heart?.power ?? music.kick)) * (.75 + .4 * loud), 2.6, 62 + 62 * loud)
    else if ((beat || music.hitSnare > .4 && !snare) && any >= THIN) send(P, THREAD * (beat ? 1 : music.hitSnare) * (.5 + .5 * loud), .9, 26 + 60 * loud)
    snare = music.hitSnare > .4
    // The last two places together have time to empty before the next shell needs one. The newest broad one takes the soap skin over from the older ones, slowly.
    let room = 1, newest = true
    for (const [i, r] of ring.entries()) { if (r.age < 0) continue; at[i].w = radiusAt(r.age); if (i > SHELLS - 3) r.left = Math.max(0, r.left - dt / THIN); if (i > 1) r.film = Math.max(0, r.film - dt / THIN); if (r.broad) { r.skin = Math.min(room, r.left, r.skin + (newest ? dt * SKINS : 0)); room -= r.skin; newest = false } how[i].x = r.power * r.glow * r.left * Math.min(1, r.age / .06); how[i].w = r.light * (r.form + 16 * Math.floor(r.skin * 63) + r.film); if (!r.left || at[i].w > 420) { r.age = -1; how[i].x = 0 } }
    // A release rises evenly to its height, however sudden or often it comes, and stays a while.
    goal = Math.max(goal - dt * .3, Math.max(0, (water.burst ?? music.release) - .25) / .75 * calm); u.uEchoFill.value += Math.min(dt * FILLS, (goal - u.uEchoFill.value) * Math.min(1, dt * 5))
    const hush = Math.min(1, Math.max(0, 1 - 1.7 * u.uEchoLoud.value / calm /* rare.js makes it less with reduced motion, but the song is as loud */)) * (1 - u.uEchoFill.value) * (mute ? .38 : 1); u.uEchoHush.value += (hush - u.uEchoHush.value) * Math.min(1, dt * 1.2)
  }
  // How far the lens went since the last picture: where a point that is now p away from the lens was then is slide + spin x p away. So little a turn is one vector.
  ctrl.draw = gated => { was.copy(u.uEyeM.value); from.copy(u.uEyeAt.value); draw(gated); const a = u.uEyeM.value.elements, b = was.elements, turn = (i, j) => b[i] * a[j] + b[3 + i] * a[3 + j] + b[6 + i] * a[6 + j], spin = u.uEchoSpin.value.set(turn(1, 2) - turn(2, 1), turn(2, 0) - turn(0, 2), turn(0, 1) - turn(1, 0)).multiplyScalar(.5)
    slide.subVectors(u.uEyeAt.value, from); const far = slide.length(), E = u.uEyeAt.value; if (seen) whirl += Math.min(.6, Math.max(spin.length(), far > 2 ? 0 : 1.7 * far / Math.max(1, water.clear?.(E.x, E.y, E.z) ?? 60))); if (!seen || far > 2) { slide.set(0, 0, 0); spin.set(0, 0, 0) } u.uEchoSlide.value.copy(slide); seen = gated || ctrl.on }
  return ctrl
}
