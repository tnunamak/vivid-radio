// THE LEADED SEA. The same place, the same moment, but all of it is a window: many-sided pieces of glass in lead, with the light behind them.
// Like the drawing (ink.js) it is made in the last pass from the finished picture and its depth, so whatever joins the sea has a glass self at once, and
// portal.js opens the frame it runs out of. The rare worlds share one rarity: together they come no oftener than the drawing alone did, by turns.
//
// The drums play it: on a kick the leads swell in one stroke and some pieces flare, others each time; on a snare the panes bulge towards the lamp; loud, the
// colours deepen; and at the song's big moment, or after PAGE beats, the window is cut anew from the lead outwards, with the solder still glowing at the edge.
// It reads the depth five times, the picture once and the dive's lens once for each dot (seven reads); the drawing reads ten times.
// The head and the controller are rare.js, shared with the woven sea; what is here is the panes and the light.
import {rareHead, createRare} from "./rare.js"

// The windows. lead = what holds the pieces, glow = how much light stands behind them, deep = how far their colour is pushed, milk = how much of it is white
export const GLASSES = [
  {name: "glass-own", lead: [.022, .018, .035], glow: 1.05, deep: .45},
  {name: "glass-gold", lead: [.86, .52, .13], glow: .62, deep: .8, rare: 30, odds: .12},
  {name: "glass-milk", lead: [.15, .10, .26], glow: .74, deep: .35, milk: .55, rare: 40, odds: .10},
]

export const glassGLSL = /* glsl */`
${rareHead("Glass", "glass", "uniform vec3 uLeadCol; uniform vec3 uGlassKind; uniform float uGlassSnare;")}
// Panes are the cells round points strewn through the world: a form cuts them into many-sided pieces that lie on it and stay there when
// the camera moves. site = the middle of the piece, id = its own number, seam = how far the nearest lead is, in pieces.
struct Pane{vec3 site,lean; float id,seam;};
Pane paned(vec3 Q,float size,float cut){
  vec3 x=Q/size,b=floor(x-.5),s1=vec3(0.),s2=vec3(0.); float d1=9.,d2=9.,id=0.;
  for(int i=0;i<8;i++){vec3 c=b+vec3(i&1,(i>>1)&1,i>>2),h=gh3(c+cut*17.),r=c+.5+(h-.5)*.86-x; float q=dot(r,r); if(q<d1){d2=d1;s2=s1;d1=q;s1=r;id=h.x*7.31+h.y;}else if(q<d2){d2=q;s2=r;}}
  vec3 to=normalize(s2-s1+1e-5); return Pane((x+s1)*size,to,fract(id*5.17),dot(.5*(s1+s2),to)); }
vec3 leaded(vec2 v,vec3 c,vec3 halo,float d,vec3 W,float mine){
  vec2 e=uGlassPx*mix(1.7,.85,smoothstep(6.,70.,d));
  float zr=glassDeep(v+vec2(e.x,0.)),zl=glassDeep(v-vec2(e.x,0.)),zu=glassDeep(v+vec2(0.,e.y)),zd=glassDeep(v-vec2(0.,e.y));
  vec3 P=glassAt(v,d),X=abs(zr-d)<abs(d-zl)?glassAt(v+vec2(e.x,0.),zr)-P:P-glassAt(v-vec2(e.x,0.),zl),U=abs(zu-d)<abs(d-zd)?glassAt(v+vec2(0.,e.y),zu)-P:P-glassAt(v-vec2(0.,e.y),zd),n=normalize(cross(X,U)+vec3(0.,0.,1e-9));
  float face=clamp(abs(n.z),.15,1.),solid=1.-smoothstep(150.,190.,d),rough=gshows==2?2.5:1.,line=smoothstep(.016*rough,.05*rough,max(abs(zr+zl-2.*d),abs(zu+zd-2.*d))/d*face)*solid*(1.-.65*mine);
  bool fall=gshows==2,sky=d>170.; float grow=fall?uFall.x*uFall.y:1.,one=min(d,170.)*uView.y*2.*uGlassPx.y*grow;
  vec3 Q=fall?(uFallAt+uFallM*P*uFall.x)*uFall.y:mine>.5?uEyeM*(P-uLead):sky?uEyeM*normalize(P)*170.:W;
  // The next cut runs out from the lead: behind its edge the pieces are new, on it the lead still glows.
  float edge=uGlassPage.w>0.?uGlassPage.w-distance(W,uGlassPage.xyz)+5.*gn3(W*.13):99.,cut=uGlassTick.y-(edge<0.?1.:0.),hot=uGlassPage.w>0.?exp(-abs(edge)*.35):0.;
  // A piece is as large at any distance. Coming nearer it breaks into smaller ones: their leads grow in it and take its colour over, one by one, before its own lead goes.
  float o=log2(one*mix(46.,30.,step(.5,mine))),k=floor(o),soon=1.-smoothstep(.05,.45,o-k),size=exp2(k+1.); Pane p=paned(Q,size,cut+k*3.+3.); float wide=.042+.060*uGlassBeat,aa=one/size*.9,seam;
  vec3 N=(fall?uFallM:uEyeM)*n; p.seam/=glassalong(p.lean,N); float old=wide*(1.-smoothstep(.55,1.,soon)); seam=(1.-smoothstep(old-aa,old+aa,p.seam))*(1.-smoothstep(.8,1.,soon));
  if(soon>0.){Pane q=paned(Q,size*.5,cut+k*3.); q.seam/=glassalong(q.lean,N); float w=wide*smoothstep(0.,.6,soon),a2=aa*2.; seam=max(seam,(1.-smoothstep(w-a2,w+a2,q.seam))*smoothstep(0.,.3,soon)); if(gh(vec3(q.id*91.,k,3.))<soon){p.site=q.site;p.id=q.id;p.seam=q.seam;p.lean=q.lean;}}
  // One piece has one colour: that of the picture at its middle, if the same form is there.
  vec3 back=mine>.5?uLead:-uEyeAt*uEyeM,m=p.site*uEyeM+back; vec2 at=m.xy/max(-m.z,.05)/uView*.5+.5; vec3 hue=c; float same=0.;
  if(!fall&&!sky&&m.z<-.05){at=clamp(at,uGlassPx,1.-uGlassPx); float z=glassDeep(at); same=1.-smoothstep(size*.8,size*2.2,abs(z+m.z)); vec3 h=textureLod(a,at,0.).rgb; h/=dot(h,vec3(.3,.55,.15))+.30; hue=mix(c,h,.86*same);}
  float top=max(hue.r,max(hue.g,hue.b)),low=min(hue.r,min(hue.g,hue.b)),l=clamp(dot(hue,vec3(.3,.55,.15)),0.,1.),own=gh(vec3(p.id*77.,3.,8.)),turn=gh(vec3(p.id*31.,uGlassTick.x,5.));
  vec3 dye=hue/max(top,.04); dye=mix(vec3(dot(dye,vec3(.33))),dye,1.+uGlassKind.y*(.5+.5*uGlassLoud)); dye=clamp(mix(dye,dye.gbr,.16*smoothstep(.72,1.,own)),0.,1.); dye=mix(dye,dye*dye,.55); dye=mix(dye,vec3(1.),uGlassKind.z*(.45+.4*own));
  // Light behind it: every piece a little different, brighter to its middle, with the streaks of blown glass. On the beat some pieces, others each time, flare up.
  float streak=gn3(Q/size*vec3(2.1,.7,2.1)*3.+p.id*40.),lamp=uGlassKind.x*(1.+.45*mine)*(.16+1.18*pow(l,.55))*mix(.72,1.22,own)*(1.04-.30*uGlassLoud+(.50*uGlassLoud-.06)*smoothstep(0.,.42,p.seam))*(.86+.28*streak),flare=smoothstep(.66,.72,turn)*uGlassBeat;
  float puff=uGlassSnare; // on a snare every pane stands out of its lead like a cushion, lit from above and dark below
  float bevel=(1.-smoothstep(wide,wide+.03+.20*uGlassLoud+.22*puff,p.seam))*dot(p.lean*uEyeM,normalize(vec3(-.5,.75,.4)));
  vec3 lit=dye*lamp*(1.+.9*flare)+mix(dye,vec3(1.),.5)*(max(bevel,0.)*(.18+.20*uGlassLoud+.55*puff)*(.25+l)+.16*flare)+dye*min(dot(halo,vec3(.4)),1.)*.4; lit*=1.+min(bevel,0.)*(.45+.45*puff);
  float shut=clamp(max(seam,line),0.,1.)*(fall?smoothstep(.30,.42,uBall.z):1.); vec3 lead=uLeadCol*(.7+.9*max(bevel,0.)+.5*streak)+dye*.10*l+vec3(1.,.72,.36)*hot*.9;
  // Behind the brightest pieces there is more light than a screen has: it bends to the full, and keeps its colour, instead of being cut off as white.
  vec3 out_=mix(lit,lead,shut)+dye*hot*.25; return out_/(1.+max(max(out_.r,max(out_.g,out_.b))-1.,0.)*.5); }
vec3 glassed(vec2 v,vec3 c,vec3 halo,float d,float mine){
  gshows=gshowing(); vec3 P=glassAt(v,d),W=uEyeAt+uEyeM*P; float D=length(P),L=uGlassGate>.5?gateHit(uEyeM*P/D):-1.,way=uGlassFrom.w>0.?(uGlassFrom.w-distance(W,uGlassFrom.xyz)*(.88+.24*gn3(W*.10)))/(.4+uGlassFrom.w*.03):-1.,kk=max(L>=0.&&D>L?1.:0.,smoothstep(0.,1.,way)),m=mix(uGlassWorld,1.-uGlassWorld,kk)*uGlassAll;
  if(m<=0.)return c; vec3 to=leaded(v,c,halo,d,W,mine); float rim=way>0.&&way<1.?4.*way*(1.-way):0.; return mix(mix(c,to,m),uLeadCol,rim*.55*uGlassAll); }
`

export function createGlass(ctx, gate) {
  return createRare(ctx, gate, {p: "Glass", drums: true, swell: [.75, .15, .12, .5, .5], /* the last two: seconds between two snares and between two kicks it answers, for no whole picture may flicker */ /* the leads cover the whole picture: thick and thin again at once, it only blinked dark */ glsl: glassGLSL, call: "c=glassed(v,c,near,d,own);", rows: GLASSES, salt: "glass",
    notes: ctrl => ["glass", ctrl.pane.name],
    extra: THREE => ({uLeadCol: {value: new THREE.Vector3(.03, .028, .045)}, uGlassKind: {value: new THREE.Vector3(1, .55, 0)}, uGlassSnare: {value: 0}}),
    choose: (u, row) => { u.uLeadCol.value.set(...row.lead); u.uGlassKind.value.set(row.glow, row.deep, row.milk ?? 0) }})
}
