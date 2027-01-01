// Painted animals as smooth distance fields: small heads, heavy bodies, fine
// legs, in the line of the cave painters. One function draws horse, aurochs
// and deer; the caller gives pigment, light and rock grain.
export const NOISE_GLSL = `
float chash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(chash(i),chash(i+vec2(1.,0.)),f.x),mix(chash(i+vec2(0.,1.)),chash(i+vec2(1.,1.)),f.x),f.y);}
float cfbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*cnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
float cseg(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;
 float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.);return length(pa-ba*h)-r;}
float cell(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return (length(q)-1.)*min(r.x,r.y);}
`
// animal(p, kind, phase, gallop, breathe, look, ear)
// p in a unit square, animal facing +x, feet near y=-.42, back near y=.22.
// kind 0 horse, 1 aurochs, 2 deer. phase is the gallop cycle, gallop its
// amount (0 standing), breathe a slow chest swell, look turns the head back
// over the shoulder, ear flicks one ear. Returns signed distance.
export const ANIMAL_GLSL = `
float animal(vec2 p,float kind,float phase,float gallop,float breathe,float look,float ear){
 float horse=1.-step(.5,kind),deer=step(1.5,kind),auro=1.-horse-deer;
 float swell=1.+.035*breathe;
 // heavy body, shoulder and haunch as two masses, belly sagging between
 float d=cell(p,vec2(-.02,.06),vec2(.34,.165*swell));
 d=min(d,cell(p,vec2(.20,.09),vec2(.17,.175*swell+auro*.05)));
 d=min(d,cell(p,vec2(-.26,.08),vec2(.16,.165*swell)));
 d=min(d,cell(p,vec2(-.02,-.03),vec2(.27,.13*swell)));           // belly
 d=min(d,cseg(p,vec2(-.34,.16),vec2(.26,.20+auro*.07),.075));    // back line
 // neck and small head; aurochs carries its head low and forward
 vec2 neckA=mix(vec2(.28,.14),vec2(.30,.02),auro);
 vec2 neckB=mix(vec2(.44,.30),vec2(.47,.10),auro);
 neckB=mix(neckB,vec2(.43,.34),deer*.6);
 float neckR=mix(.085,.13,auro)*mix(1.,.72,deer);
 // head turned back: rotate the head's own space about the neck top
 float la=look*2.35,lc=cos(la),ls=sin(la);
 vec2 hp=neckB+mat2(lc,-ls,ls,lc)*(p-neckB);
 d=min(d,cseg(p,neckA,neckB,neckR));
 d=min(d,cseg(p,neckA+vec2(-.05,.02),neckB+vec2(-.07,.03),neckR*.8)); // crest
 float head=cell(hp,neckB+vec2(.075,.035),vec2(.105,.058));
 head=min(head,cseg(hp,neckB+vec2(.02,.05),neckB+vec2(.17,-.015),.040)); // face
 head=min(head,cell(hp,neckB+vec2(.175,-.025),vec2(.045,.038)));        // muzzle
 head=min(head,cseg(hp,neckB+vec2(-.01,.07),neckB+vec2(-.035,.16+ear*.03),.020)); // ear
 d=min(d,head);
 // mane: a dark ridge swept down the crest (horse and deer)
 d=min(d,cseg(p,neckB+vec2(-.075,.06),neckA+vec2(-.10,.10),(horse+deer)*.045));
 // aurochs horns: two great curves up and in; deer antlers branch
 if(auro>.5){
  d=min(d,cseg(hp,neckB+vec2(-.02,.09),neckB+vec2(-.10,.24),.026));
  d=min(d,cseg(hp,neckB+vec2(-.10,.24),neckB+vec2(.02,.34),.020));
  d=min(d,cseg(hp,neckB+vec2(.05,.08),neckB+vec2(.02,.26),.024));
  d=min(d,cseg(hp,neckB+vec2(.02,.26),neckB+vec2(.13,.33),.018));
 }
 if(deer>.5){
  d=min(d,cseg(hp,neckB+vec2(-.02,.10),neckB+vec2(-.13,.30),.018));
  d=min(d,cseg(hp,neckB+vec2(-.07,.20),neckB+vec2(-.17,.26),.013));
  d=min(d,cseg(hp,neckB+vec2(-.11,.27),neckB+vec2(-.10,.38),.012));
  d=min(d,cseg(hp,neckB+vec2(.03,.10),neckB+vec2(-.04,.32),.017));
  d=min(d,cseg(hp,neckB+vec2(-.01,.22),neckB+vec2(-.10,.30),.012));
 }
 // tail: horse a long fall, aurochs a rope with a tuft, deer a short flag
 float sway=.03*sin(phase*6.2831+1.3)*gallop;
 d=min(d,cseg(p,vec2(-.40,.17),vec2(-.47+sway,-.10),mix(.030,.016,auro)));
 d=min(d,cseg(p,vec2(-.47+sway,-.10),vec2(-.45+sway*1.6,-.30),mix(.038,.020,auro)*(1.-deer*.55)));
 d=min(d,cell(p,vec2(-.45+sway*1.6,-.33),vec2(.035,.07)*(auro+.4)));
 // legs: fine, two joints each. Standing straight at gallop 0; at full
 // gallop front and hind pairs gather and stretch against each other.
 for(int i=0;i<4;i++){
  float fi=float(i);
  float front=step(1.5,fi),farLeg=mod(fi,2.);
  float hipX=mix(-.27,.24,front)+(farLeg-.5)*.055;
  vec2 hip=vec2(hipX,-.05);
  float ph=phase*6.2831+front*3.1416+farLeg*.55;
  float reach=sin(ph)*gallop,lift=max(0.,cos(ph))*gallop;
  float bend=(.5+.5*sin(ph+1.9))*gallop;
  vec2 knee=hip+vec2(mix(-.015,.015,front)+reach*.17,-.19+lift*.10);
  vec2 foot=knee+vec2(mix(.02,-.02,front)+reach*.13-bend*.10,-.18+lift*.13+bend*.05);
  float legR=mix(.034,.027,farLeg)*mix(1.,.8,deer)*mix(1.,1.25,auro);
  float leg=cseg(p,hip,knee,legR);
  leg=min(leg,cseg(p,knee,foot,legR*.68));
  leg=min(leg,cell(p,foot+vec2(.018,-.008),vec2(.032,.016)));   // hoof
  // upper leg muscle where it leaves the body
  leg=min(leg,cell(p,hip+vec2(mix(-.02,.02,front),.03),vec2(.075,.11)));
  d=min(d,leg);
 }
 return d;
}
// A hand, blown in red: palm and five fingers, for the wall by the lamp.
float handPrint(vec2 p){
 float d=cell(p,vec2(0.,-.06),vec2(.30,.34));
 d=min(d,cseg(p,vec2(-.20,.14),vec2(-.30,.52),.085));
 d=min(d,cseg(p,vec2(-.07,.20),vec2(-.09,.66),.090));
 d=min(d,cseg(p,vec2(.07,.20),vec2(.10,.70),.090));
 d=min(d,cseg(p,vec2(.20,.15),vec2(.29,.55),.082));
 d=min(d,cseg(p,vec2(.26,-.10),vec2(.52,.10),.095));
 return d;
}
`
