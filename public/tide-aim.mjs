// Pure semantic presentation. Never simulates a shot, chooses power, or
// sends input. Coordinates are Y-up on the unit disc.
const TAU=2*Math.PI, JELLY=.07;
const finite=Number.isFinite;
const array=a=>Array.isArray(a)?a:[];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const validId=x=>Number.isSafeInteger(x)&&x>=0 || typeof x==="string"&&x.length>0&&x.length<=80;
const valid=p=>!!p&&finite(p.x)&&finite(p.y)&&p.x*p.x+p.y*p.y<=1.0002;
const circle=p=>valid(p)&&finite(p.radius)&&p.radius>0&&p.radius<=1;
const currents=view=>array(view?.currents).filter(c=>circle(c)&&(c.swirl===1||c.swirl===-1));
const solids=view=>array(view?.bumpers).filter(circle);
function segmentGap(p,a,b) {
  const x=b.x-a.x,y=b.y-a.y,divisor=x*x+y*y;
  const k=divisor?Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/divisor)):0;
  return Math.hypot(p.x-a.x-k*x,p.y-a.y-k*y);
}
function clockAngle(x,y){
  const a=Math.atan2(x,y);
  return a<0?a+TAU:a;
}
function face(x,y){
  const hour=Math.round(clockAngle(x,y)*12/TAU)%12||12;
  return hour+" o’clock";
}
function listed(view) {
  const seen=new Set(), stars=[];
  for(const p of array(view?.plankton)){
    if(!valid(p)||!validId(p.id)||seen.has(p.id))continue;
    seen.add(p.id);stars.push(p);
  }
  return stars;
}
function order(a,b) {
  const turn=clockAngle(a.x,a.y)-clockAngle(b.x,b.y);
  if(turn)return turn;
  const radial=a.x*a.x+a.y*a.y-b.x*b.x-b.y*b.y;
  if(radial)return radial;
  if(typeof a.id!==typeof b.id)return typeof a.id==="number"?-1:1;
  return a.id<b.id?-1:a.id>b.id?1:0;
}

export function cycleStar(view,selectedId,direction=1) {
  const me=view?.position;
  if(!valid(me))return null;
  const stars=listed(view).sort(order), n=stars.length;
  if(!n)return null;
  const step=direction<0?-1:1, at=stars.findIndex(s=>s.id===selectedId);
  // A caught record can still act as the clockwise cursor. If removed
  // entirely, restart at twelve o'clock (or the last clockwise item).
  const base=at>=0?at:step===1?-1:0;
  for(let offset=1;offset<=n;offset++){
    const p=stars[(base+step*offset+n)%n];
    if(p.taken)continue;
    const dx=p.x-me.x,dy=p.y-me.y,d=Math.hypot(dx,dy);
    if(d<1e-8)continue;
    const blocked=solids(view).some(b=>segmentGap(b,me,p)<=b.radius+JELLY);
    const flow=new Set(currents(view).filter(c=>segmentGap(c,me,p)<c.radius).map(c=>c.swirl));
    let detail="";
    if(blocked&&flow.size)detail="; bumper and current on direct line";
    else if(blocked)detail="; bumper on direct line";
    else if(flow.size)detail=flow.size===2?"; currents on direct line":
      flow.has(1)?"; counterclockwise current on direct line":"; clockwise current on direct line";
    const range=d<=.55?"nearby":d<=1.10?"midrange":"far";
    return {id:p.id,angle:Math.atan2(dy,dx),x:dx/d,y:dy/d,label:face(dx,dy)+", "+range+detail};
  }
  return null;
}

function trace(preview){
  const runs=[];
  let run=[], last=-1;
  for(const p of array(preview?.points)){
    if(!valid(p)||!Number.isSafeInteger(p.step)||p.step<0||p.step<last){
      if(run.length)runs.push(run);
      run=[];last=-1;continue;
    }
    if(p.step===last)continue;
    run.push(p);last=p.step;
  }
  if(run.length)runs.push(run);
  return runs;
}
function pathDirection(me,runs){
  for(const run of runs){
    // A first engine tick may already be a fraction of a unit from me.
    // Don't manufacture a leading segment before a sampled late trace.
    const first=run[0];
    if(valid(me)&&first.step<=1&&distance(me,first)>.001)
      return face(first.x-me.x,first.y-me.y);
    for(let i=1;i<run.length;i++){
      const a=run[i-1],b=run[i];
      if(distance(a,b)>.001)return face(b.x-a.x,b.y-a.y);
    }
  }
  return null;
}
export function describeAim(view,preview) {
  if(!preview||typeof preview!=="object")return "No aim preview.";
  const runs=trace(preview), heading=pathDirection(view?.position,runs);
  const survivors=new Set(listed(view).filter(p=>!p.taken).map(p=>p.id));
  const counts=array(preview.captures).filter(id=>survivors.has(id));
  const hits=new Set(counts).size, parts=[];
  if(heading)parts.push("Heads "+heading);
  if(hits)parts.push(hits===1?"1 star in preview":hits+" stars in preview");
  else if(Array.isArray(preview.captures)&&(heading||preview.truncated===true))parts.push("No stars in preview");
  if(preview.firstBank==="shell")parts.push("Wall bank");
  if(preview.firstBank==="bumper")parts.push("Bumper rebound");
  if(preview.truncated===true)parts.push("Partial preview");
  return parts.length?parts.join(". ")+".":"No aim preview.";
}
