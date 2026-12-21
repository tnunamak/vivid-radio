// Tide Pool: a one-thumb, turn-based living billiards rule. DOM-free.
// Playfield: x right, y up, centre (0,0), shell radius 1. A translucent
// jelly rests where its last glide stopped; pull (aim) and release (shoot)
// darts it along the chosen line. It caroms off the shell, curls around
// soft bumper creatures and through current vortices, gathering luminous
// plankton. There is no clock, beat, autoplay or penalty for waiting:
// state changes only on shoot() and step(). Deterministic fixed-step
// physics is shared verbatim by preview(), shoot() and step().
export const TIDE_POOL = Object.freeze({
  radius: 1, jellyRadius: 0.07, captureRadius: 0.115,
  fixedDt: 1 / 240, previewSeconds: 1.4, maxGlideSeconds: 12,
  damping: 0.62, shellRestitution: 0.88, bumperRestitution: 0.92,
  minSpeed: 0.35, maxSpeed: 2.35, restSpeed: 0.045,
});
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const len = (x, y) => Math.hypot(x, y);

function parseShot(direction, strength) {
  let x, y;
  if (typeof direction === "number") { x = Math.cos(direction); y = Math.sin(direction); }
  else if (direction && Number.isFinite(direction.x) && Number.isFinite(direction.y)) { x = direction.x; y = direction.y; }
  else throw new TypeError("direction must be an angle (radians) or {x,y}");
  const m = len(x, y);
  if (!(m > 1e-9) || !Number.isFinite(strength)) throw new RangeError("direction must be non-zero and strength finite");
  return { x: x / m, y: y / m, strength: clamp(strength, 0, 1) };
}
const speedFor = s => TIDE_POOL.minSpeed + (TIDE_POOL.maxSpeed - TIDE_POOL.minSpeed) * Math.pow(s, 1.15);

// An immutable garden can have many independent swims. A fork owns its
// exact velocity, residual fixed-step time, captures and current crossings.
export function createTidePool(garden) {
  return swim(garden,{pos:{...garden.start},vel:{x:0,y:0},step:0,
    inCurrent:new Set(),taken:new Set(),phase:"aim",strokes:0,glideSteps:0,accumulator:0});
}

function swim(layout,st) {
  const events=[];
  function copy() {
    return {...st,pos:{...st.pos},vel:{...st.vel},taken:new Set(st.taken),inCurrent:new Set(st.inCurrent)};
  }
  function finished(state) {
    return state.taken.size===layout.plankton.length;
  }
  function atRest(state) {
    return len(state.vel.x,state.vel.y)<=TIDE_POOL.restSpeed ||
      state.glideSteps*TIDE_POOL.fixedDt>=TIDE_POOL.maxGlideSeconds;
  }
  // A guide and a real swim use this same contact sequence.
  function integrate(st) {
    const dt = TIDE_POOL.fixedDt, ev = [];
    for (const c of layout.currents) {
      const dx = st.pos.x - c.x, dy = st.pos.y - c.y, d = len(dx, dy);
      if (d < c.radius && d > 1e-9) {
        const fall = 1 - d / c.radius, tx = (-dy / d) * c.swirl, ty = (dx / d) * c.swirl;
        st.vel.x += (tx * c.strength * fall - (dx / d) * 0.25 * fall) * dt;
        st.vel.y += (ty * c.strength * fall - (dy / d) * 0.25 * fall) * dt;
        if (!st.inCurrent.has(c.id)) ev.push({ type: "current", id: c.id, step: st.step });
        st.inCurrent.add(c.id);
      } else st.inCurrent.delete(c.id);
    }
    st.pos.x += st.vel.x * dt; st.pos.y += st.vel.y * dt;
    const damp = Math.exp(-TIDE_POOL.damping * dt); st.vel.x *= damp; st.vel.y *= damp;
    for (const b of layout.bumpers) {
      const dx = st.pos.x - b.x, dy = st.pos.y - b.y, min = b.radius + TIDE_POOL.jellyRadius, d = len(dx, dy);
      if (d < min) {
        const nx = d > 1e-9 ? dx / d : 1, ny = d > 1e-9 ? dy / d : 0;
        st.pos.x = b.x + nx * min; st.pos.y = b.y + ny * min;
        const vn = st.vel.x * nx + st.vel.y * ny;
        if (vn < 0) {
          st.vel.x -= (1 + TIDE_POOL.bumperRestitution) * vn * nx;
          st.vel.y -= (1 + TIDE_POOL.bumperRestitution) * vn * ny;
          st.vel.x += -ny * b.curl * 0.1; st.vel.y += nx * b.curl * 0.1; // soft creature curls it onward
          ev.push({ type: "bumper", id: b.id, step: st.step });
        }
      }
    }
    const d0 = len(st.pos.x, st.pos.y), maxR = TIDE_POOL.radius - TIDE_POOL.jellyRadius;
    if (d0 > maxR) {
      const nx = st.pos.x / d0, ny = st.pos.y / d0;
      st.pos.x = nx * maxR; st.pos.y = ny * maxR;
      const vn = st.vel.x * nx + st.vel.y * ny;
      if (vn > 0) {
        st.vel.x -= (1 + TIDE_POOL.shellRestitution) * vn * nx;
        st.vel.y -= (1 + TIDE_POOL.shellRestitution) * vn * ny;
        ev.push({ type: "shell", step: st.step });
      }
    }
    for (const p of layout.plankton) {
      if (!st.taken.has(p.id) && len(st.pos.x - p.x, st.pos.y - p.y) <= TIDE_POOL.captureRadius) {
        st.taken.add(p.id);
        ev.push({ type: "capture", id: p.id, step: st.step });
      }
    }
    st.step++;
    st.glideSteps++;
    return ev;
  }
  function launch(state,direction,strength) {
    const shot=parseShot(direction,strength), speed=speedFor(shot.strength);
    state.vel={x:shot.x*speed,y:shot.y*speed};
    state.glideSteps=0;
    return shot;
  }
  function point(state) {
    return {...state.pos,step:state.step};
  }
  function preview(direction,strength) {
    if(st.phase!=="aim")return {ok:false,reason:st.phase,points:[],captures:[],truncated:false};
    const path=copy();
    launch(path,direction,strength);
    const maxSteps=Math.round(TIDE_POOL.previewSeconds/TIDE_POOL.fixedDt);
    const points=[point(path)], captures=[];
    let firstBank=null;
    while(path.glideSteps<maxSteps && !atRest(path) && !finished(path)) {
      const hits=integrate(path);
      for(const e of hits) {
        if(e.type==="capture")captures.push(e.id);
        if(e.type==="shell"||e.type==="bumper")firstBank??=e.type;
      }
      // A sample on contact keeps the dashed path outside solid obstacles.
      if(hits.length || path.glideSteps%12===0)points.push(point(path));
    }
    if(points.at(-1).step!==path.step)points.push(point(path));
    return {ok:true,points,captures,firstBank,truncated:!atRest(path)&&!finished(path)};
  }
  function shoot(direction,strength) {
    if(st.phase!=="aim")return {ok:false,reason:st.phase};
    const shot=launch(st,direction,strength);
    st.phase="glide";
    st.strokes++;
    const event={type:"shot",stroke:st.strokes,direction:{x:shot.x,y:shot.y},strength:shot.strength,step:st.step};
    events.push(event);
    return {ok:true,...event};
  }
  function fixedStep() {
    const hits=integrate(st);
    const done=finished(st);
    if(done||atRest(st)) {
      st.vel={x:0,y:0};
      st.phase=done?"complete":"aim";
      hits.push({type:done?"complete":"rest",stroke:st.strokes,...point(st)});
    }
    events.push(...hits);
    return hits;
  }
  function step(seconds=TIDE_POOL.fixedDt) {
    if(!Number.isFinite(seconds)||seconds<0)throw new RangeError("Expected elapsed seconds");
    if(st.phase!=="glide")return [];
    st.accumulator+=seconds;
    const out=[];
    while(st.phase==="glide" && st.accumulator>=TIDE_POOL.fixedDt-1e-9) {
      st.accumulator-=TIDE_POOL.fixedDt;
      out.push(...fixedStep());
    }
    if(st.phase!=="glide" || Math.abs(st.accumulator)<1e-9)st.accumulator=0;
    return out;
  }
  function result() {
    return {complete:finished(st),captured:st.taken.size,total:layout.plankton.length,strokes:st.strokes};
  }
  function snapshot() {
    return {seed:layout.seed,difficulty:layout.difficulty,phase:st.phase,strokes:st.strokes,
      step:st.step,position:{...st.pos},velocity:{...st.vel},
      plankton:layout.plankton.map(p=>({...p,taken:st.taken.has(p.id)})),
      bumpers:layout.bumpers.map(b=>({...b})),currents:layout.currents.map(c=>({...c})),result:result()};
  }
  return {snapshot,preview,shoot,step,result,settle:()=>step(TIDE_POOL.maxGlideSeconds+1),
    drainEvents:()=>events.splice(0),fork:()=>swim(layout,copy())};
}
