// A tiny field illustration, not a badge. All markup and pigments come
// from this fixed vocabulary; the seed is never interpolated as text.
const pigments=[
  ["#0b2939","#1d6571","#61c9b8","#b3f5da","#f7bd7f","#fff3d6"],
  ["#222445","#51528c","#9f9bd8","#ddd5fa","#ffc09a","#fff0d3"],
  ["#33243b","#71465f","#d484a0","#ffd8dc","#ffd193","#fff6da"],
  ["#123136","#345c66","#7cc1c9","#caf3ef","#ebad91","#fff1d4"],
];
// [span, rise, crest offset, shoulder fullness, number of folds, feelers].
const kinds=[
  [32,22,-.12,.88,5,5], // low, spread bonnet
  [26,30,.12,.69,4,6],  // tall lantern
  [30,26,-.25,.79,6,7], // wind-bent bonnet
  [34,19,.04,.94,8,4],  // wide scalloped cup
];
const mix=x=>{
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
};
function seedKey(seed){
  if(typeof seed==="number"&&Number.isFinite(seed))return Math.trunc(seed)>>>0;
  let state=2166136261;
  if(typeof seed==="string")for(let i=0;i<Math.min(128,seed.length);i++)
    state=Math.imul(state^seed.charCodeAt(i),16777619);
  return state>>>0;
}
function stream(key){
  let s=key;
  return ()=>{s=(s+0x9e3779b9)>>>0;return mix(s)/4294967296;};
}
const n=x=>Math.round(x*10)/10||0;
const path=(d,fill,stroke,width,opacity=1)=>
  '<path d="'+d+'" fill="'+fill+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"':'')+
  (opacity===1?'':' opacity="'+opacity+'"')+'/>';
const ell=(x,y,rx,ry,fill,opacity=1)=>
  '<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(rx)+'" ry="'+n(ry)+'" fill="'+fill+'"'+
  (opacity===1?'':' opacity="'+opacity+'"')+'/>';
// One identity follows a swimmer from glass to board, portrait and open sea.
export function tideTraits(seed) {
  const key=seedKey(seed);
  const kind=Math.floor(stream(mix(key^0x2ff5c4e1))()*kinds.length);
  const palette=((key>>>24)^key^2)&3;
  const [span,rise,bias,shoulder,folds,threads]=kinds[kind];
  const [deep,body,soft,rim,warm,pearl]=pigments[palette];
  return {kind,span,rise,bias,shoulder,folds,threads,deep,body,soft,rim,warm,pearl};
}
export function tideSpecimen(seed) {
  const shape=stream(mix(seedKey(seed)^0x2ff5c4e1));
  shape(); // The first draw selected the body plan.
  const {kind,span,rise,bias,shoulder,folds,threads,deep,body,soft,rim,warm,pearl}=tideTraits(seed);
  const width=span+(shape()-.5)*4, cx=48+(shape()-.5)*3, mouth=44+(shape()-.5)*3;
  const lean=(shape()-.5)*.15;
  const crest=bias+(shape()-.5)*.18, top=mouth-rise-(shape()-.5)*4;
  const bulge=2.3+shape()*2.3, sway=(shape()<.5?-1:1)*(.12+shape()*.11);
  const X=(x,y)=>cx+width*x+lean*(y-mouth);
  const P=(x,y)=>n(X(x,y))+" "+n(y);
  const out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false">'];

  // Living feelers: start behind the lip, diverge, then curl back. Change
  // lengths before changing color, and leave clear water between threads.
  for(let i=0;i<threads;i++){
    const a=-.76+1.52*i/(threads-1)+(shape()-.5)*.10;
    const stem=mouth-2+2*Math.abs(a), end=70+shape()*15+3*(1-Math.abs(a));
    const d=clampX(a*.82+sway+(shape()-.5)*.28);
    const bow=(i&1?1:-1)*(.13+shape()*.18);
    const w=n(.79+shape()*.73);
    const curve='M'+P(a,stem)+' C'+P(clampX(a+bow),stem+12)+' '+P(clampX(d-bow),end-20)+' '+P(d,end-12)
      +' S'+P(clampX(d+bow*.68),end-2)+' '+P(clampX(d-bow*.41),end);
    out.push(path(curve,"none",deep,n(w+1.20),.83),path(curve,"none",i%3===0?warm:rim,w,.88));
    if(i%3===kind%3){
      const fork='M'+P(d,end-12)+' Q'+P(clampX(d-bow*.13),end-4)+' '+P(clampX(d-bow*.67),end-5);
      out.push(path(fork,"none",soft,.72,.83));
    }
  }
  // Two translucent oral arms, a fold and a shadow instead of more filaments.
  for(const side of [-1,1]){
    const k=side*(.24+shape()*.07), drop=68+6*shape();
    const curve='M'+P(k,mouth-4)+' C'+P(k+side*.22,mouth+10)+' '+P(k-side*.13,drop-12)
      +' '+P(k+side*.16,drop)+' C'+P(k-side*.36,drop-6)+' '+P(k-side*.06,mouth+8)+' '+P(k-side*.14,mouth-2)+' Z';
    out.push(path(curve,soft,deep,.9,.82));
    const fold='M'+P(k,mouth+3)+' Q'+P(k+side*.05,drop-8)+' '+P(k+side*.09,drop-4);
    out.push(path(fold,"none",rim,1.03,.84));
  }

  // A different crown and hem rhythm for each species. The dark outer
  // contour remains readable on a pale page; the interior stays luminous.
  let bell='M'+P(-1,mouth);
  bell+=' C'+P(-1.055,mouth-rise*.41)+' '+P(-shoulder,top+1)+' '+P(crest,top);
  bell+=' C'+P(shoulder,top-1)+' '+P(1.045,mouth-rise*.40)+' '+P(1,mouth);
  for(let i=0;i<folds;i++){
    const a=1-2*i/folds,b=1-2*(i+1)/folds,mid=(a+b)/2;
    const lip=mouth+4.1*(1-mid*mid)+bulge;
    bell+=' Q'+P(mid,lip+shape()*1.9)+' '+P(b,mouth+4.1*(1-b*b));
  }
  bell+=' Z';
  out.push(path(bell,body,deep,2.35),path(bell,"none",soft,.91,.84));
  const lining='M'+P(-.88,mouth-.7)+' C'+P(-.61,mouth-11)+' '+P(.51,mouth-13)+' '+P(.88,mouth-.7)
    +' C'+P(.57,mouth+3.6)+' '+P(-.58,mouth+4.1)+' '+P(-.88,mouth-.7)+' Z';
  out.push(path(lining,deep,soft,.91,.73));

  // The pearl is held by glassy tissue, not painted onto the silhouette.
  const hub=crest*.45, hy=mouth-rise*.40;
  for(let j=0;j<3;j++){
    const d=(j-1)*.22, end=mouth+1.5+j*.35;
    const vein='M'+P(hub+d*.56,hy-4)+' Q'+P(hub+d*1.6,hy+2.4)+' '+P(d*1.12,end);
    out.push(path(vein,"none",soft,1.25,.73));
  }
  out.push(ell(X(hub,hy),hy,8.1,6.8,soft,.28));
  out.push(ell(X(hub,hy),hy,5.5,4.5,warm,.88));
  out.push(ell(X(hub-.032,hy-1.3),hy-1.3,2.45,1.88,pearl));
  const gleam='M'+P(-.83,mouth-4)+' Q'+P(-.77,top+7)+' '+P(crest-.075,top+3);
  out.push(path(gleam,"none",rim,2.05,.86));
  out.push(path('M'+P(.29,top+5)+' Q'+P(.68,top+8)+' '+P(.86,mouth-5),"none",soft,1.2,.75));

  const marks=4+kind;
  for(let i=0;i<marks;i++){
    const u=-.64+1.28*(i+.22+shape()*.5)/marks;
    const y=mouth-6-rise*(.07+.19*(1-u*u)*shape());
    const a=.7+shape()*.93;
    out.push(ell(X(u,y),y,a,a*.71,i%3===0?pearl:rim,.58));
  }
  out.push("</svg>");
  return out.join("");
}
const clampX=x=>Math.max(-.92,Math.min(.92,x));
