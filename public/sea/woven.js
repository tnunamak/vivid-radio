// THE WOVEN SEA. The same place, the same moment, but all of it is cloth: thick threads over and under each other, lying along the forms,
// gold where the light was, loose ends standing off at the edges. Like the drawing (ink.js) and the glass (glass.js) it is made in the last
// pass from the finished picture and its depth, so whatever joins the sea has a woven self at once, and portal.js opens the frame it runs
// out of. The rare worlds share one rarity: together they come no oftener than the drawing alone did, and by turns, longest unseen first.
//
// The drums play it: on a kick the threads are pulled tight in one stroke and some of them, others each time, catch the light; loud, and for a
// moment on a snare, the weave opens and light comes through the gaps; and at the song's big moment, or after PAGE beats, another weave (plain, twill, satin, knitted loops) runs
// out from the lead, with the new threads still bright at its edge.
// It reads the depth five times, the picture once and the dive's lens once for each dot (seven reads); the drawing reads ten times.
// The head and the controller are rare.js, shared with the glass; what is here is the threads. The threads stand fifteen to forty-two
// dots apart, on the lead ten to twenty-six; however loud the song opens the weave (but for the moment of a snare), a thread stays over eight dots wide, on the lead over five.
import {rareHead, createRare} from "./rare.js"

// The cloths. shade = what shows between the threads, thick = how much of the pitch one thread fills, gold = how much of the light is
// spun into gold thread, deep = how far a thread's colour is pushed, wool = how much of it is undyed
export const WEAVES = [
  {name: "woven-own", shade: [.07, .05, .12], thick: .88, gold: .55, deep: .45},
  {name: "woven-gold", shade: [.10, .05, .16], thick: .84, gold: 1, deep: .7, rare: 30, odds: .12},
  {name: "woven-wool", shade: [.30, .26, .38], thick: .94, gold: 0, deep: .2, wool: .62, rare: 40, odds: .10},
]

export const wovenGLSL = /* glsl */`
${rareHead("Woven", "woven", "uniform vec3 uThreadCol; uniform vec4 uWovenKind;")}
// Threads run in two families of planes through the world, so they lie on the forms and stay there when the camera moves. Three turned
// axes give three cloth panels: the pair that the form does not face is the panel it wears, and where the pair changes the cloth is sewn.
const vec3 WA=vec3(.829,.359,.429),WB=vec3(.460,0.,-.888),WC=vec3(-.319,.933,-.165);
vec3 cloth(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine){
  vec2 e=uWovenPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=wovenDeep(v+vec2(e.x,0.)),zl=wovenDeep(v-vec2(e.x,0.)),zu=wovenDeep(v+vec2(0.,e.y)),zd=wovenDeep(v-vec2(0.,e.y));
  vec3 P=wovenAt(v,d),X=abs(zr-d)<abs(d-zl)?wovenAt(v+vec2(e.x,0.),zr)-P:P-wovenAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?wovenAt(v+vec2(0.,e.y),zu)-P:P-wovenAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float face=clamp(abs(n.z),.15,1.),solid=1.-smoothstep(150.,190.,d),rough=wshows==2?2.5:1.,line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.65*mine);
  bool fall=wshows==2,sky=d>170.; float grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uWovenPx.y*grow;
  vec3 Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):sky?uEyeM*normalize(P)*170.:W;
  vec3 N=(fall?uFallM:uEyeM)*n;
  // The next weave runs out from the lead: behind its edge the cloth is new, on it the threads are still bright from the loom.
  float edge=uWovenPage.w>0.?uWovenPage.w-distance(W,uWovenPage.xyz)+5.*wn3(W*.13):99.,cut=uWovenTick.y-(edge<0.?1.:0.),hot=uWovenPage.w>0.?exp(-abs(edge)*.35):0.;
  float kind=mod(cut,4.);
  // A thread is as wide at any distance. Coming nearer the cloth is woven finer: patch by patch the small threads take the place of
  // the large ones, so that nothing changes everywhere at once. pitch is in metres; on the screen it stands fifteen to forty-two dots apart, on the lead ten to twenty-six.
  float o=log2(one*mix(21.,13.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(.05,.45,o-k),pitch=exp2(k+1.);
  vec3 T=WA,B=WB; float fa=abs(dot(N,WA)),fb=abs(dot(N,WB)),fc=abs(dot(N,WC));
  if(fa>=fb&&fa>=fc){T=WB;B=WC;}else if(fb>=fc){T=WC;B=WA;}
  vec2 uv=vec2(dot(Q,T),dot(Q,B));
  if(soon>0.&&smoothstep(.22,.78,wn3(Q/(pitch*5.)+k*3.1))<soon)pitch*=.5;
  vec2 g=uv/pitch,iu=floor(g),fu=fract(g)-.5;
  // Which family is on top here is the weave: plain over-and-under, twill on the diagonal, satin in long floats, knitted loops.
  float par=mod(iu.x+iu.y,2.),over=par;
  if(kind>.5&&kind<1.5)over=step(2.,mod(iu.x-iu.y,4.));
  else if(kind>1.5&&kind<2.5)over=step(4.,mod(iu.x+3.*iu.y,5.));
  else if(kind>2.5){fu.x+=.16*sin((fu.y+.5)*6.283);fu.y+=.16*sin((fu.x+.5)*6.283);}
  // On the beat the threads are pulled tight and stand flatter and wider; loud, the weave opens so the light comes through.
  float thick=clamp(uWovenKind.x*(1.+.45*uWovenBeat-.34*uWovenLoud),.40,.96);
  // How wide a thread looks depends on how it cuts the form: measured along the form, all are equally wide.
  float aaT=clamp(one/(pitch*wovenalong(B,N)),.02,.30),aaB=clamp(one/(pitch*wovenalong(T,N)),.02,.30);
  float warp=1.-smoothstep(thick*.5-aaT,thick*.5+aaT,abs(fu.x)),weft=1.-smoothstep(thick*.5-aaB,thick*.5+aaB,abs(fu.y));
  float top=mix(weft,warp,over),under=mix(warp,weft,over);
  float r=clamp((over>.5?fu.x:fu.y)/max(thick*.5,.01),-1.,1.),round_=sqrt(max(1.-r*r,0.));
  float bow=over>.5?fu.y:fu.x,arch=1.-1.5*bow*bow; // it comes up, passes over, and goes down again
  float along_=over>.5?g.y:g.x,fibre=.92+.08*sin(along_*44.+wh(vec3(iu,cut))*6.28);
  // One length of thread has one colour: that of the picture at its middle, if the same form is there.
  vec3 mid=Q+T*((iu.x+.5)*pitch-uv.x)+B*((iu.y+.5)*pitch-uv.y);
  vec3 back=mine>.5?uLead:-uEyeAt*uEyeM,m=mid*uEyeM+back; vec2 at=m.xy/max(-m.z,.05)/uView*.5+.5; vec3 hue=c; float same=0.;
  if(!fall&&!sky&&m.z<-.05){at=clamp(at,uWovenPx,1.-uWovenPx); float z=wovenDeep(at); same=1.-smoothstep(pitch*.8,pitch*2.2,abs(z+m.z)); vec3 h=textureLod(a,at,0.).rgb; h/=dot(h,vec3(.3,.55,.15))+.30; hue=mix(c,h,.86*same);}
  float topc=max(hue.r,max(hue.g,hue.b)),l=clamp(dot(hue,vec3(.3,.55,.15)),0.,1.),own=wh(vec3(iu,cut*3.+over)),turn=wh(vec3(iu*3.1+over,uWovenTick.x));
  vec3 dye=hue/max(topc,.04); dye=mix(vec3(dot(dye,vec3(.33))),dye,1.+uWovenKind.z*(.5+.5*uWovenLoud)); dye=clamp(mix(dye,dye.gbr,.18*smoothstep(.72,1.,own)),0.,1.); dye=mix(dye,dye*dye,.60);
  // Where the light was, the thread is gold; some patches are edged with it. In the golden cloth every
  // thread of one family is gold, and in wool most of the dye is gone.
  float motif=wn3(Q/(pitch*7.)+cut*11.),rim=smoothstep(.70,.73,motif)*(1.-smoothstep(.75,.78,motif))*step(.01,uWovenKind.y);
  float gold=smoothstep(.42,.80,l)*uWovenKind.y*smoothstep(.25,.60,own);
  dye=mix(dye,vec3(1.,.72,.30),clamp(gold*.85+rim*.6+over*.9*step(.9,uWovenKind.y),0.,1.)); dye=mix(dye,vec3(1.,.95,.86),uWovenKind.w*(.7+.4*own));
  // A round thread, lit from one side, with its twist; on the beat some lengths, others each time, catch the light.
  float flare=smoothstep(.66,.72,turn)*uWovenBeat;
  vec3 lit=dye*(.26+.92*round_)*arch*fibre*(.40+.95*pow(l,.55))*(1.-.32*uWovenBeat+.35*flare)+dye*min(dot(halo,vec3(.4)),1.)*.35;
  vec3 below=mix(dye,vec3(dot(dye,vec3(.33))),.25)*(.34+.34*round_);
  // Between the threads: shade when it is quiet, and the light of the sea itself when loudness has opened the weave.
  vec3 gap=mix(uThreadCol*(.8+.6*l),c*.95+vec3(1.,.90,.72)*.18,clamp(uWovenLoud*.72-.10,0.,1.));
  vec3 out_=mix(gap,below,under*(1.-top)); out_=mix(out_,lit,top);
  // Loose ends stand off where a form ends: dashes of the thread's own colour along the edge, not a line drawn round it.
  float dash=step(.45,fract((g.x+g.y)*1.5+own)),fringe=line*dash*(fall?smoothstep(.30,.42,uBall.z):1.);
  out_=mix(out_,lit*1.25+vec3(1.,.72,.30)*gold*.4,clamp(fringe,0.,1.)*.8);
  out_+=dye*hot*.30;
  // Behind the brightest gold there is more light than a screen has: it bends to the full, and keeps its colour, instead of being cut off as white.
  return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 wovened(vec2 v,vec3 c,vec3 halo,float d,float mine){
  wshows=wshowing(); vec3 P=wovenAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uWovenGate>.5?gateHit(uEyeM*P/D):-1.,way=uWovenFrom.w>0.?(uWovenFrom.w-distance(W,uWovenFrom.xyz)*(.88+.24*wn3(W*.10)))/(.4+uWovenFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uWovenWorld,1.-uWovenWorld,kk)*uWovenAll;
  if(m<=0.)return c; vec3 to=cloth(v,c,halo,d,W,mine); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uThreadCol,rim*.55*uWovenAll); }
`

export function createWoven(ctx, gate) {
  return createRare(ctx, gate, {p: "Woven", drums: true, glsl: wovenGLSL, call: "c=wovened(v,c,near,d,own);", rows: WEAVES, salt: "woven",
    notes: ctrl => ["woven", ctrl.pane.name],
    extra: THREE => ({uThreadCol: {value: new THREE.Vector3(.13, .10, .20)}, uWovenKind: {value: new THREE.Vector4(.88, .5, .45, 0)}}),
    choose: (u, row) => { u.uThreadCol.value.set(...row.shade); u.uWovenKind.value.set(row.thick, row.gold, row.deep, row.wool ?? 0) }})
}
