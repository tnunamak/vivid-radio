// THE PAPER SEA. The same place, the same moment, but all of it is cut from paper: strong flat sheets, one lying on another, each with the
// bright line where the scissors went, its shadow on the sheet below, and a lamp somewhere behind them. Like the drawing (ink.js), the glass
// (glass.js) and the cloth (woven.js) it is made in the last pass from the finished picture and its depth, so whatever joins the sea has a
// paper self at once, and portal.js opens the frame it runs out of. The rare worlds share one rarity, by turns, longest unseen first.
//
// The song is in the lamp: on a beat its light comes out between the sheets and through some of the holes, others each time; loud, the sheets
// stand further apart and throw longer shadows; and every PAGE beats, or at a release, the world is cut anew (scissors, torn, punched, lace)
// from the lead outwards.
// It reads the depth seven times, the picture once and the dive's lens once for each dot (nine reads); the drawing reads ten times.
// The head and the controller are rare.js, shared with glass and cloth; what is here is the sheets.
import {rareHead, createRare} from "./rare.js"

// The papers. rim = the cut edge, lamp = the light behind, deep = how far a sheet's colour is pushed, white = how much of it is undyed, night = how dark it stands before its lamp
export const PAPERSETS = [
  {name: "paper-own", rim: [1, .96, .88], lamp: [1, .74, .34], deep: .55},
  {name: "paper-night", rim: [.62, .66, 1], lamp: [1, .62, .22], deep: .7, night: .62, rare: 30, odds: .12},
  {name: "paper-white", rim: [1, 1, 1], lamp: [1, .50, .42], deep: .5, white: .80, rare: 40, odds: .10},
]

export const paperGLSL = /* glsl */`
${rareHead("Paper", "paper", "uniform vec3 uPaperRim,uPaperLamp; uniform vec3 uPaperKind;")}
// A height strewn through the world, and which way it rises. Scissors go straight and turn: sharp = 1 leaves the corners in.
vec4 sheeted(vec3 x,float sharp){
  vec3 i=floor(x),f=x-i,u=mix(f*f*(3.-2.*f),f,sharp),du=mix(6.*f*(1.-f),vec3(1.),sharp);
  float a=ph(i),b=ph(i+vec3(1,0,0)),c=ph(i+vec3(0,1,0)),d=ph(i+vec3(1,1,0)),e=ph(i+vec3(0,0,1)),g=ph(i+vec3(1,0,1)),h=ph(i+vec3(0,1,1)),k=ph(i+vec3(1,1,1));
  float x0=mix(a,b,u.x),x1=mix(c,d,u.x),x2=mix(e,g,u.x),x3=mix(h,k,u.x),y0=mix(x0,x1,u.y),y1=mix(x2,x3,u.y);
  return vec4(mix(y0,y1,u.z),vec3(mix(mix(b-a,d-c,u.y),mix(g-e,k-h,u.y),u.z),mix(x1-x0,x3-x2,u.z),y1-y0)*du); }
const float SHEETS=9.;
const vec3 PA=vec3(.829,.359,.429),PB=vec3(.460,0.,-.888),PC=vec3(-.319,.933,-.165);
vec3 papered(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine){
  vec2 e=uPaperPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=paperDeep(v+vec2(e.x,0.)),zl=paperDeep(v-vec2(e.x,0.)),zu=paperDeep(v+vec2(0.,e.y)),zd=paperDeep(v-vec2(0.,e.y));
  vec3 P=paperAt(v,d),X=abs(zr-d)<abs(d-zl)?paperAt(v+vec2(e.x,0.),zr)-P:P-paperAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?paperAt(v+vec2(0.,e.y),zu)-P:P-paperAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float face=clamp(abs(n.z),.15,1.),solid=1.-smoothstep(150.,190.,d),rough=pshows==2?2.5:1.,line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.45*mine);
  bool fall=pshows==2,sky=d>170.; float grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uPaperPx.y*grow;
  vec3 Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):sky?uEyeM*normalize(P)*170.:W;
  vec3 N=(fall?uFallM:uEyeM)*n;
  float edge=uPaperPage.w>0.?uPaperPage.w-distance(W,uPaperPage.xyz)+5.*pn3(W*.13):99.,cut=uPaperTick.y-(edge<0.?1.:0.),hot=uPaperPage.w>0.?exp(-abs(edge)*.35):0.,kind=mod(cut,4.);
  bool torn=kind>.5&&kind<1.5,lace=kind>2.5; float sharp=torn||lace?0.:.85;
  // A sheet is as large at any distance: coming nearer, the height turns slowly into one twice as fine, so no edge ever jumps.
  float o=log2(one*mix(150.,84.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(.0,.9,o-k),size=exp2(k+1.);
  vec4 h=sheeted(Q/size+cut*7.3,sharp); h.yzw/=size;
  if(soon>0.){vec4 f=sheeted(Q/size*2.+cut*14.6,sharp); f.yzw/=size*.5; h=mix(h,f,soon);}
  if(torn)h.x+=.011*(pn3(Q/(one*5.))-.5)+.02*(pn3(Q/(one*17.))-.5);
  vec3 T=PA,B=PB; float fa=abs(dot(N,PA)),fb=abs(dot(N,PB)),fc=abs(dot(N,PC)); if(fa>=fb&&fa>=fc){T=PB;B=PC;}else if(fb>=fc){T=PC;B=PA;}
  // The holes stand in rows on the sheet, as large at any distance as the sheets are. Before their rows change to finer ones they close, and the finer ones open: open_ is 0 at the change.
  float pitch=size*mix(.25,.125,step(.45,soon)),open_=smoothstep(.0,.16,abs(soon-.45)); vec2 g=vec2(dot(Q,T),dot(Q,B))/pitch,iu=floor(g),q=fract(g)-.5;
  if(lace)h.x+=.012*open_*sin(g.x*6.283)*sin(g.y*6.283);
  // On the beat the whole pile breathes: every edge moves a little, and comes back.
  float y=h.x*SHEETS+.10*uPaperBeat,b=floor(y),t=y-b; vec3 up=h.yzw*SHEETS; up-=N*dot(N,up); float steep=max(length(up),1e-5),below=t/steep/one,above=(1.-t)/steep/one;
  // One sheet has one colour: that of the picture half way between its two edges, if the same form is there.
  vec3 mid=Q+up/steep*clamp((.5-t)/steep,-46.*one,46.*one),back=mine>.5?uLead:sky?vec3(0.):-uEyeAt*uEyeM,m=mid*uEyeM+back; vec2 at=m.xy/max(-m.z,.05)/uView*.5+.5; vec3 hue=c;
  if(!fall&&m.z<-.05){at=clamp(at,uPaperPx,1.-uPaperPx); float z=paperDeep(at),same=sky?step(170.,z):1.-smoothstep(one*30.,one*90.,abs(z+m.z)); vec3 s=textureLod(a,at,0.).rgb; s/=dot(s,vec3(.3,.55,.15))+.30; hue=mix(c,s,.94*same);}
  float top=max(hue.r,max(hue.g,hue.b)),l=clamp(dot(hue,vec3(.3,.55,.15)),0.,1.),own=ph(vec3(b,cut,mine*3.+1.)),odd=mod(b,2.);
  vec3 dye=hue/max(top,.04); dye=mix(vec3(dot(dye,vec3(.33))),dye,1.+uPaperKind.x*(.5+.5*uPaperLoud)); dye=clamp(mix(dye,dye.gbr,.30*step(.62,own)),0.,1.); dye=mix(dye,dye*dye,.55);
  dye=mix(dye,vec3(1.,.97,.92)*(.86+.14*dye),uPaperKind.y);
  // Matt paper: flat, a step lighter or darker than its neighbours, with a little grain.
  float tone=(.24+1.02*pow(l,.5))*(.66+.40*odd+.22*own)*(1.-uPaperKind.z*.72)*(.96+.08*pn3(Q/(one*2.6))),tall=mix(1.,1.25,uPaperKind.y); vec3 sheet=dye*min(tone*tall,1.08);
  // The lamp: from the left above. The higher sheet and the nearer form throw their shadow away from it, further when the song is loud.
  vec2 rise=(up/steep*(fall?uFallM:uEyeM)).xy; float to=dot(rise,vec2(-.6,.8)),len=(6.+17.*clamp(.5+.7*to,0.,1.))*(.75+1.1*uPaperLoud),dark=exp(-above/len)*(.60+.34*clamp(.5+.7*to,0.,1.));
  vec2 lamp=vec2(-.6,.8)*uPaperPx*(.7+.9*uPaperLoud); float z1=paperDeep(clamp(v+lamp*8.,0.,1.)),z2=paperDeep(clamp(v+lamp*19.,0.,1.)),thrown=(.6*smoothstep(.03,.10,(d-z1)/d)+.4*smoothstep(.03,.10,(d-z2)/d))*(fall?0.:1.);
  dark=1.-(1.-dark)*(1.-.80*thrown);
  vec3 shade=mix(dye*dye*.16+vec3(.02,.012,.05),sheet*.35,.35); vec3 out_=mix(sheet,shade,dark);
  // On the beat its light comes out between the sheets.
  float glow=exp(-above/(len*.55)),beat=uPaperBeat; out_+=uPaperLamp*(dye*.5+.5)*glow*(.10+.20*uPaperKind.z+.85*beat);
  // Holes: drops, moons and stars, only where the whole of one fits on its sheet.
  float who=ph(vec3(iu,b+cut*5.)),turn=ph(vec3(iu*3.1+b,uPaperTick.x)),dots=pitch/one,r=.24*open_,shape;
  if(who<.34)shape=length(q*vec2(1.25,.85)+vec2(0.,.10*q.x*q.x))-r; else if(who<.67)shape=max(length(q)-r*1.1,r*.95-length(q-vec2(.13,.05))); else {float w=atan(q.y,dot(q,q)>1e-8?q.x:1e-4);shape=length(q)-r*(.74+.30*cos(w*5.));}
  shape+=.08*(1.-open_); // closed, not a dot
  float often=kind>1.5&&kind<2.5?.25:lace?.42:.66,room=smoothstep(.30,.38,min(below,above)/dots),hole=(1.-smoothstep(-.6/dots,.9/dots,shape))*room*step(often,ph(vec3(b,cut+9.,2.)))*(1.-line)*(1.-smoothstep(.62,.8,1.-face));
  float inner=1.-smoothstep(0.,.13,-shape),flare=smoothstep(.60,.68,turn)*beat;
  // On a dark sheet the lamp shines through; through a bright one the shaded sheet below is seen, until the beat lights it.
  float bright=smoothstep(.50,.85,dot(sheet,vec3(.3,.55,.15))); vec3 through=mix(uPaperLamp*(.85+.35*own),dye.gbr*dye*.42+vec3(.05,.02,.10),bright)*(1.-.55*inner*step(0.,q.y-q.x))+uPaperLamp*.95*flare;
  out_=mix(out_,through,hole);
  // The cut: the white of the paper's own thickness, wide where it was torn.
  float wide=torn?3.4:1.7,rim=(1.-smoothstep(wide-.7,wide+.9,below))*(1.-.35*clamp(.5+.5*to,0.,1.)),cutline=clamp(max(rim*.85,line),0.,1.)*(fall?smoothstep(.30,.42,uBall.z):1.);
  out_=mix(out_,uPaperRim*(.42+.62*pow(l,.4))+uPaperLamp*.35*beat*glow,cutline*mix(.82,.5,uPaperKind.y));
  out_+=dye*min(dot(halo,vec3(.4)),1.)*.14+uPaperLamp*hot*.35;
  return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 papering(vec2 v,vec3 c,vec3 halo,float d,float mine){
  pshows=pshowing(); vec3 P=paperAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uPaperGate>.5?gateHit(uEyeM*P/D):-1.,way=uPaperFrom.w>0.?(uPaperFrom.w-distance(W,uPaperFrom.xyz)*(.88+.24*pn3(W*.10)))/(.4+uPaperFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uPaperWorld,1.-uPaperWorld,kk)*uPaperAll;
  if(m<=0.)return c; vec3 to=papered(v,c,halo,d,W,mine); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uPaperRim,rim*.55*uPaperAll); }
`

export function createPaper(ctx, gate) {
  const ctrl = createRare(ctx, gate, {p: "Paper", glsl: paperGLSL, call: "c=papering(v,c,near,d,own);", rows: PAPERSETS, salt: "paper",
    notes: ctrl => ["paper", ctrl.pane.name],
    extra: THREE => ({uPaperRim: {value: new THREE.Vector3(1, .96, .88)}, uPaperLamp: {value: new THREE.Vector3(1, .74, .34)}, uPaperKind: {value: new THREE.Vector3(.55, 0, 0)}}),
    choose: (u, row) => { u.uPaperRim.value.set(...row.rim); u.uPaperLamp.value.set(...row.lamp); u.uPaperKind.value.set(row.deep, row.white ?? 0, row.night ?? 0) }})
  // A sheet is cut anew on the song's big moment too, as a page of the drawing is, not only after its count of beats in rare.js.
  // music.release is where water.cues land in the song. Six seconds at least between two sheets, so a release cannot churn them.
  const step = ctrl.step; let clock = 0, lastSheet = -9, wasRelease = 0, wasPage = 0
  ctrl.step = (frame, turned) => { clock += frame.dt; step(frame, turned)
    const P = ctrl.uniforms.uPaperPage.value; if (P.w > 0 && !wasPage) lastSheet = clock; wasPage = P.w
    const release = Number.isFinite(frame.music.release) ? Math.min(1, Math.max(0, frame.music.release)) : 0, big = release > .08 && wasRelease <= .08; wasRelease = release
    if (big && ctrl.world && !ctrl.run && ctrl.age > 4 && !P.w && clock - lastSheet > 6) { lastSheet = clock; ctrl.pages++; ctrl.uniforms.uPaperTick.value.y = ctrl.pages; P.set(frame.lead.position.x, frame.lead.position.y, frame.lead.position.z, .5); wasPage = P.w } }
  return ctrl
}
