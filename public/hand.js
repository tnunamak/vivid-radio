// Coordinates are client pixels; timestamps are milliseconds supplied by the caller.
// The reader owns recognition, not selection, motion, or rendering.
const HOLD_MS = 390, HOLD_FORGIVENESS_MS = 40, SPEED_WINDOW_MS = 80, MAX_SPEED = 2400, REACH_PX = 24;
const slop = pointer => pointer === 'touch' ? 10 : 4;
const samplePoint = ({x,y,t}) => ({x,y,t});
const isPoint = ({x,y,t}) => Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(t);
const touchKinds = new Set(['touch','mouse','pen']);

function record(track, sample) {
  const current = track.at(-1);
  if (sample.t < current.t) return false;
  if (sample.t === current.t) track.pop();
  track.push(samplePoint(sample));
  // Save the sample on each side of the look-back boundary for interpolation.
  while (track.length > 2 && track[1].t <= sample.t - SPEED_WINDOW_MS) track.shift();
  return true;
}

function pointAt(track, time) {
  const end = track.at(-1), first = track[0];
  if (time >= end.t) return end;
  if (time <= first.t) return first;
  const j = track.findIndex(point => point.t >= time);
  const a = track[j-1], b = track[j], u = (time-a.t)/(b.t-a.t);
  return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};
}

function capped(x, y) {
  const scale = Math.min(1, MAX_SPEED/(Math.hypot(x,y)||1));
  return {vx:x*scale,vy:y*scale};
}
function pair(a,b) {
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
function pairAt(a,b,time) {
  return pair(pointAt(a.track,time),pointAt(b.track,time));
}

// A direct ray hit never loses to the touch allowance. Candidates are screen-space bell centres.
export function nearestCreature(direct, candidates, {pointer,x,y}) {
  if (direct!=null) return direct;
  if (pointer!=='touch' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  let nearest=null, distance=REACH_PX;
  for (const candidate of candidates) {
    const d=Math.hypot(candidate.x-x,candidate.y-y);
    if (d<distance || d===distance && nearest===null) {nearest=candidate;distance=d;}
  }
  return nearest;
}

export function createHand() {
  const points=new Map();
  let pinch=null;
  const act = (kind,p,t,extra={}) => ({kind,pointer:p.pointer,pointerId:p.id,x:p.x,y:p.y,t,...extra});
  function complete(p,act) {
    if (!p.answered) {p.answered=true;act.outcome=true;}
    return act;
  }
  function decision(p,t,acts,release=false) {
    if (p.mode!=='press' || t<p.from.t) return;
    const progress=Math.min(1,(t-p.from.t)/HOLD_MS);
    if (progress>=1 || release && t-p.from.t>=HOLD_MS-HOLD_FORGIVENESS_MS) {
      p.mode='hold';
      acts.push(complete(p,act('hold',p,t,{progress:1})));
    } else if (progress!==p.progress) {
      p.progress=progress;
      acts.push(act('hold-progress',p,t,{progress}));
    }
  }
  function reset(t) {
    const acts=[...points.values()].map(p=>complete(p,act('cancel',p,t)));
    points.clear();pinch=null;
    return acts;
  }

  function dragRates(p,t) {
    const start=Math.max(p.from.t,t-SPEED_WINDOW_MS), dt=(t-start)/1000;
    if (dt<=0) return {vx:0,vy:0};
    const a=pointAt(p.track,start);
    return capped((p.x-a.x)/dt,(p.y-a.y)/dt);
  }
  function pinchRates(current,t) {
    const start=Math.max(pinch.started,t-SPEED_WINDOW_MS), dt=(t-start)/1000;
    if (dt<=0) return {vx:0,vy:0,zoomVelocity:0};
    const old=pairAt(pinch.a,pinch.b,start);
    return {...capped((current.x-old.x)/dt,(current.y-old.y)/dt),
      zoomVelocity:Math.log(current.distance/old.distance)/dt};
  }
  function move(p,s,acts) {
    if (!record(p.track,s)) return;
    const dx=s.x-p.x,dy=s.y-p.y;
    p.x=s.x;p.y=s.y;
    if (pinch) {
      const next=pair(pinch.a,pinch.b), prev=pinch.last;
      const dx=next.x-prev.x,dy=next.y-prev.y,scale=next.distance/prev.distance;
      pinch.last=next;
      if (dx||dy||scale!==1) acts.push(act('pinch',p,s.t,
        {...pinchRates(next,s.t),x:next.x,y:next.y,dx,dy,scale}));
      return;
    }
    let mx=dx,my=dy;
    if (p.mode==='press') {
      const x=p.x-p.from.x,y=p.y-p.from.y;
      p.farthest=Math.max(p.farthest,Math.hypot(x,y));
      if (p.farthest<slop(p.pointer)) return;
      p.mode=p.stick?'stick':'drag';mx=x;my=y;
    }
    if (p.mode==='stick') {
      if (mx||my) acts.push(complete(p,act('stick',p,s.t,{startX:p.from.x,startY:p.from.y,dx:mx,dy:my})));
    } else if (p.mode==='drag'||p.mode==='hold') {
      if (mx||my) acts.push(complete(p,act('drag',p,s.t,{dx:mx,dy:my,...dragRates(p,s.t)})));
    }
  }

  function sample(s) {
    if (!Number.isFinite(s?.t)) return [];
    const acts=[];
    if (s.kind==='reset'||s.kind==='cancel'&&s.pointerId==null) return reset(s.t);
    if (s.kind==='tick') {
      if (!pinch && points.size===1) decision(points.values().next().value,s.t,acts);
      return acts;
    }
    if (s.kind==='wheel') return !Number.isFinite(s.dy)?[]:
      [{kind:'wheel',pointer:s.pointer??'mouse',x:s.x??null,y:s.y??null,t:s.t,dy:s.dy}];
    if (s.kind==='key') return typeof s.key!=='string'||typeof s.down!=='boolean'||
      s.down&&(s.ctrlKey||s.altKey||s.metaKey)?[]:
      [{kind:'key',pointer:'key',x:null,y:null,t:s.t,key:s.key,down:s.down}];
    const id=s.pointerId,p=points.get(id);
    if (s.kind==='down') {
      if (id==null||p||points.size>=2||!isPoint(s)||!touchKinds.has(s.pointer)) return acts;
      const first=points.values().next().value;
      const from=samplePoint(s), next={...from,id,pointer:s.pointer,from,track:[from],
        farthest:0,progress:0,mode:first?.mode==='stick'?'drag':'press',stick:!first&&s.pointer==='touch'&&s.stick===true};
      points.set(id,next);
      acts.push(act('press',next,s.t));
      if (first && first.mode!=='stick') {
        first.mode=next.mode='pinch';
        const position=pair(first,next);
        pinch={a:first,b:next,started:s.t,last:position};
        const outcomes=[first,next].filter(p=>!p.answered)
          .map(p=>complete(p,act('pinch',p,s.t)));
        acts.push(act('pinch-start',next,s.t,{x:position.x,y:position.y,outcomes}));
      }
      return acts;
    }
    if (!p) return acts;
    if (s.kind==='cancel') return reset(s.t);
    if (!isPoint(s)||s.t<p.track.at(-1).t) return acts;
    if (s.kind==='move') {
      move(p,s,acts);
      return acts;
    }
    if (s.kind!=='up') return acts;
    move(p,s,acts); // The release carries its final coordinates even if the device omitted a move.
    if (pinch) {
      const position=pair(pinch.a,pinch.b);
      acts.push(act('release',p,s.t,{gesture:'pinch',x:position.x,y:position.y,...pinchRates(position,s.t)}));
      points.delete(id);pinch=null;
      const other=points.values().next().value;
      other.mode='drag';
      const from={x:other.x,y:other.y,t:s.t};
      other.from=from;other.track=[from]; // No tap, hold, or inherited one-finger delta on hand-off.
      acts.push(act('rebase',other,s.t));
      return acts;
    }
    if (p.mode==='press' && s.t-p.from.t>=HOLD_MS-HOLD_FORGIVENESS_MS) decision(p,s.t,acts,true);
    if (p.mode==='press') acts.push(complete(p,act('tap',p,s.t,{x:p.from.x,y:p.from.y})));
    const release=act('release',p,s.t,{gesture:p.mode==='press'?'tap':p.mode,...(p.mode==='drag'?dragRates(p,s.t):{})});
    acts.push(complete(p,release));
    points.delete(id);
    return acts;
  }

  return {sample,get active(){return points.size;}};
}
