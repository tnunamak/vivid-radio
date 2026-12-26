// Rendering alone follows the display clock. A slow frame can shorten
// the view distance but never changes a stroke, a score or a replay.
const tiers = [
  {density:1.50,pixels:872000,sea:.66,area:374000,dust:390,shoal:23},
  {density:1.25,pixels:650000,sea:.58,area:242000,dust:257,shoal:19},
  {density:1.03,pixels:447000,sea:.49,area:140000,dust:166,shoal:15},
  {density:.84,pixels:304000,sea:.41,area:92000,dust:96,shoal:10},
];

export function viewSize(width,height,pixelRatio,tier=0) {
  const mode=tiers[tier];
  const density=Math.min(pixelRatio,mode.density,Math.sqrt(mode.pixels/(width*height)));
  return {width:Math.max(1,Math.round(width*density)),height:Math.max(1,Math.round(height*density))};
}

export function pace() {
  let tier=0, period=0, frames=0, late=0, burden=0, stalls=0;
  const report={tier,fps:0,interval:0,late:0,frames:0,slowest:0};
  function reset() { period=frames=late=burden=stalls=0; }
  function sample(ms) {
    if(!Number.isFinite(ms)||ms<=0||ms>1800) { reset(); return false; }
    report.frames++; report.slowest=Math.max(report.slowest,ms);
    period+=ms; frames++;
    if(ms>21) {
      late++; report.late++;
      if(ms>72)stalls++;
      // Cap the influence of an isolated hitch or an operating-system
      // animation. A sustained run at 30 Hz should move down quickly.
      burden+=Math.min(22,ms-17);
    }
    if(stalls<3 && (period<430 || frames<8))return false;
    report.interval=period/frames; report.fps=1000/report.interval;
    const heavy=stalls>=3 || late>=4 && (burden>=71 || late>frames*.42);
    reset();
    if(!heavy || tier===tiers.length-1)return false;
    tier++; report.tier=tier;
    return true;
  }
  return {sample,reset,report,get tier(){return tier;}, get mode(){return tiers[tier];}};
}
