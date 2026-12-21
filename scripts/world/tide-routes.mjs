// Compare policies on the numbered pools people actually play. Every shot
// uses the shipped collision code. A search is a witness, not a human score.
import {pathToFileURL} from "node:url";
import {tideChallenge,pull} from "../../public/tide-round.mjs";

const circle = Math.PI*2;
const near = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
const left = s => s.plankton.filter(l=>!l.taken);
const direction = (p,l) => Math.atan2(l.y-p.y,l.x-p.x);
const unit = (angle,power) => ({x:+Math.cos(angle).toFixed(6),y:+Math.sin(angle).toFixed(6),power});
function randomFor(i){
  let r = (i+2743)>>>0;
  return ()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
}
export const styles=["north","random","nearest","hard","soft","direct","preview","strong","planned"];
export function choose(pool,style,random,remaining=Infinity) {
  const s=pool.snapshot(),p=s.position;
  const lamps=left(s).sort((a,b)=>near(a,p)-near(b,p));
  if(style==="north") return unit(Math.PI*.5,1);
  if(style==="random") return unit(random()*circle,Math.round(random()*100)/100);
  const angles=lamps.map(l=>direction(p,l));
  if(style==="nearest"||style==="hard"||style==="soft") {
    return unit(angles[0],style==="hard"?1:style==="soft"?.24:.64);
  }
  // Direct may select the best of the remaining taps, using only the
  // initial visible path. Preview also pulls at three different strengths.
  // Strong and planned see the ending, and may additionally bank in
  // 24 other directions. Only planned gets to vary its power.
  if(!["direct","preview"].includes(style))for(let j=0;j<24;j++) angles.push(j*circle/24);
  const powers=style==="strong"?[1]:style==="direct"?[.64]:[.32,.64,1];
  let best, value=-Infinity;
  for(const a of angles) for(const power of powers) {
    const draw=pull(power,remaining);
    const shot=unit(a,draw.power);
    let score;
    if(style==="direct"||style==="preview") score=pool.preview(shot,draw.power).captures.length;
    else {
      const trial=pool.fork();
      trial.shoot(shot,draw.power); trial.settle();
      const end=trial.snapshot(), distances=left(end).map(l=>near(l,end.position));
      const cost=distances.length? .75*Math.min(...distances)+.25*distances.reduce((x,y)=>x+y,0)/distances.length : 0;
      score=10*end.result.captured-cost - draw.cost*.013;
    }
    if(score>value){ best=shot; value=score; }
  }
  return best;
}

export function route(index,style,max=12,seed=index) {
  const {pool,limit} = tideChallenge(index);
  const random=randomFor(seed), tape=[];
  let remaining=limit;
  while(remaining>0 && !pool.result().complete && tape.length<max){
    const shot=choose(pool,style,random,remaining);
    const draw=pull(shot.power,remaining);
    shot.power=draw.power;
    remaining-=draw.cost;
    pool.shoot(shot,shot.power);
    const events=pool.settle();
    const sequence=events.filter(e=>["shell","bumper","capture"].includes(e.type)).map(e=>e.type[0]);
    const capture=sequence.filter(e=>e==="c").length;
    tape.push({...shot,capture,path:sequence.join("")});
  }
  return {index,limit,remaining,style,...pool.result(),tape};
}

export function compare(indices,strategies=styles) {
  const runs=indices.map(i=>strategies.map(s=>route(i,s)));
  return {runs, results:strategies.map((style,k)=>{
    const a=runs.map(batch=>batch[k]);
    return {style, clears:a.filter(e=>e.complete).length,
      N:a.length, under:a.filter(e=>e.complete&&e.remaining>=73).length,
      solved:a.filter(e=>e.complete).length,
      shots:a.map(e=>e.complete?e.strokes:null),
      bank:a.filter(e=>e.tape.some(s=>/[sb]c/.test(s.path))).length};
  })};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [first="0",count="12",subset=styles.join(",")]=process.argv.slice(2);
  const span=Number(count);
  if(!Number.isSafeInteger(span)||span<1||span>1000||!Number.isSafeInteger(+first)||+first<0)
    throw Error("Expected first zero-based pool, count 1 to 1000, optional comma-separated strategies");
  const requested=subset.split(",");
  if(requested.some(s=>!styles.includes(s))) throw Error("Choose from "+styles.join(", "));
  const result=compare(Array.from({length:span},(_,i)=>+first+i),requested);
  console.log(JSON.stringify(result));
}
