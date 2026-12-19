// Physical state for the nearby school. All coordinates are relative to
// the last floating origin. A drawing decision never removes a neighbour.
/** @typedef {{x:number,y:number,z:number}} Point3 */
/** @typedef {Readonly<import("../world/patch.mjs").DriveFrame>} DriveFrame */
/** @typedef {{drives?:DriveFrame|null,recording?:string,reset?:boolean}} SwimMusic */
const STROKE_TURN=2*Math.PI;
const STROKE_SWITCH_MARGIN=Math.log(1.05);
// jellyStroke peaks at the patch's landing fraction. The drawing reads
// phase minus its own .45-radian lag, so add it back to the target.
/** @param {number} land */
const strokeLandingAngle=land=>STROKE_TURN*land+.45;
/** @param {DriveFrame["shoal.breath"]} [breath] */
function shoalSpacing(breath){
  if(!breath || !(breath.lock>0))return 0;
  const bar=breath.cycles[0];
  return breath.count>0 && bar?.id==="bar" ? .1*breath.lock*(.5+.5*Math.cos(STROKE_TURN*bar.phase)) : 0;
}
/** @param {number} capacity */
function createSwimmers(capacity) {
  const bodies=Array.from({length:capacity},(_,id)=>({
    id, amp:1, age:5, glow:0, seed:id*2.39996, phase:id*2.39996, active:false, radius:1,
    x:0,y:0,z:0,vx:0,vy:0,vz:0, strokeTempo:0, strokePeriod:0,
    strokeCycle:/** @type {DriveFrame["stroke"]["cycles"][number]["id"]|null} */(null),
    strokeRecording:/** @type {string|null} */(null)
  }));
  let rider=-1, quiet=10, relayShade=1, musicRelay=false;
  const relayFade=.18; // A small answer recedes within a beat, without switching off in one frame.
  const offset={x:0,y:0,z:0}, last={x:0,y:0,z:0};
  /** @param {number} id */
  function body(id){
    const b=bodies[id];
    if(!b)throw RangeError("Unknown swimmer");
    return b;
  }
  /** @param {number} id @param {Point3} point @param {number} radius */
  function spawn(id,point,radius){
    const b=body(id);
    if(id===rider)rider=-1;
    Object.assign(b,{active:true,radius,age:5,glow:0,phase:b.seed,strokeCycle:null,strokeTempo:0,strokePeriod:0,strokeRecording:null,x:point.x,y:point.y,z:point.z,
      vx:.7*Math.cos(b.seed),vy:.4*Math.sin(b.seed),vz:-.72});
  }
  /** @param {number} id */
  function retire(id){
    body(id).active=false;
    if(rider===id)rider=-1;
  }
  // Consume the remaining transfer as an origin displacement before flight.
  /** @param {number} selected @param {Point3} origin @param {number} dt */
  function prepare(selected,origin,dt){
    if(selected!==rider){
      if(selected!==-1){
        const b=body(selected);
        if(!b.active)throw Error("Cannot ride an absent swimmer");
        offset.x=b.x;offset.y=b.y;offset.z=b.z;
      }
      rider=selected;
    }
    if(rider<0 || !dt)return;
    const k=1-Math.exp(-dt*3.2);
    const dx=offset.x*k,dy=offset.y*k,dz=offset.z*k;
    origin.x+=dx;origin.y+=dy;origin.z+=dz;
    offset.x-=dx;offset.y-=dy;offset.z-=dz;
  }
  /** @param {number} x @param {number} half */
  function wrap(x,half){return x-2*half*Math.floor(.5+x/(2*half));}
  /** @param {(typeof bodies)[number]} b @param {number} dt @param {SwimMusic} music */
  function swimPhase(b,dt,music){
    const base=1.95+.41/(.3+b.radius), mid=1+.2*(music.drives?.['swimmers.cruise']?.value??0);
    const free=dt*base*mid; // Keep the original arithmetic exactly in rest.
    const stroke=music.drives?.stroke;
    if(stroke?.oneShot!==undefined){
      // Let the current contraction and recovery finish, without starting
      // another cycle. The reader keeps isolated landings out of this span.
      if(stroke.finishCycle&&!music.reset&&b.strokePeriod>0){
        const rest=.45+STROKE_TURN*Math.ceil((b.phase-.45)/STROKE_TURN-1e-10);
        b.phase=Math.min(rest,b.phase+dt*STROKE_TURN/b.strokePeriod);
        if(b.phase<rest)return;
      }
      b.strokePeriod=0;
      const phase=STROKE_TURN*(stroke.oneShot?.phase??0)+.45;
      b.phase+=wrap(phase-b.phase,Math.PI);
      return;
    }
    if(!dt || !stroke || !(stroke.lock>0) || !stroke.count){if(dt)b.strokePeriod=0;b.phase+=free;return;}
    const recording=music.recording??null;
    const newRecording=b.strokeRecording!==recording;
    let cycle=null;
    for(let i=0;i<stroke.count;i++){
      const candidate=stroke.cycles[i];
      if(candidate && candidate.id===b.strokeCycle){cycle=candidate;break;}
    }
    const tempoChanged=stroke.tempo>b.strokeTempo*1.1 || stroke.tempo<b.strokeTempo*.9;
    if(!cycle || newRecording || tempoChanged){
      const frequency=base*mid/STROKE_TURN;
      // A small margin beyond the midpoint keeps an old choice from
      // bouncing to its neighbour when the tap period wobbles.
      if(newRecording)cycle=null;
      let best=cycle?Math.abs(Math.log(frequency*cycle.period))-STROKE_SWITCH_MARGIN:Infinity;
      for(let i=0;i<stroke.count;i++){
        const candidate=stroke.cycles[i];
        if(!candidate || candidate===cycle)continue;
        const distance=Math.abs(Math.log(frequency*candidate.period));
        if(distance<best){cycle=candidate;best=distance;}
      }
      b.strokeCycle=cycle?.id??null;
      b.strokeTempo=stroke.tempo;
      b.strokeRecording=recording;
    }
    if(!cycle){b.phase+=free;return;}
    b.strokePeriod=cycle.period;
    const offset=stroke.spread==="canon" && b.id!==rider ? (b.id%cycle.taps)/cycle.taps : 0;
    const target=STROKE_TURN*(cycle.phase+offset)+strokeLandingAngle(stroke.land);
    b.phase+=free+(dt*STROKE_TURN/cycle.period-free)*stroke.lock;
    b.phase+=wrap(target-b.phase,Math.PI)*(1-Math.exp(-stroke.pull*stroke.lock*dt));
  }
  // A call runs down the school by proximity. A receiver must recover
  // before it can answer again. Propagation is local, even off screen.
  /** @param {number} dt @param {SwimMusic} music
   * @param {boolean} audience */
  function relay(dt,music,audience){
    if(music.reset || !dt){
      for(const b of bodies){b.age=5;b.glow=0;}
      quiet=10;relayShade=1;musicRelay=false;
      if(!dt)return;
    }
    quiet+=dt;
    let first=null, nearest=64;
    for(const b of bodies){
      if(!b.active)continue;
      b.age=Math.min(5,b.age+dt);
      const d=b.x*b.x+b.y*b.y+b.z*b.z;
      if(d<nearest){nearest=d;first=b;}
    }
    const call=music.drives?.["swimmers.relay"];
    const hand=audience && quiet>1.6;
    if(hand || (quiet>9 && call?.fresh && call.strength>0)){
      const source=rider<0 ? first : body(rider);
      if(source){
        source.age=0;quiet=0;musicRelay=!hand;
        relayShade=hand?1:call?.gain??1;
      }
    }
    if(musicRelay)relayShade+=((call?.gain??1)-relayShade)*(-Math.expm1(-dt/relayFade));
    if(quiet>4.5)return;
    for(const target of bodies){
      if(!target.active || target.age<5 || target.id===rider)continue;
      for(const from of bodies){
        if(!from.active || from.age<.12 || from.age>.56)continue;
        const x=target.x-from.x,y=target.y-from.y,z=target.z-from.z;
        const d2=x*x+y*y+z*z;
        if(d2>Math.min(49,((from.age-.12)*17)**2))continue;
        target.age=0;
        const push=2.7*relayShade/Math.max(.5,Math.sqrt(d2));
        target.vx+=x*push;target.vy+=y*push;target.vz+=z*push;
        break;
      }
    }
  }
  /** @param {Point3} origin @param {Point3} velocity @param {number} t
   * @param {number} dt @param {SwimMusic} music @param {(phase:number)=>number} stroke
   * @param {boolean} audience
   * @param {{wave:Point3 & {w:number},power:number,gather:number}|null} current */
  function step(origin,velocity,t,dt,music,stroke,audience=false,current=null){
    const dx=origin.x-last.x,dy=origin.y-last.y,dz=origin.z-last.z;
    last.x=origin.x;last.y=origin.y;last.z=origin.z;
    relay(dt,music,audience);
    const ease=1-Math.exp(-dt*2.2);
    for(const b of bodies){
      if(!b.active)continue;
      b.glow=b.age<1.35?Math.sin(Math.PI*b.age/1.35)**2*relayShade:0;
      swimPhase(b,dt,music);
      if(b.id===rider){
        b.x=offset.x;b.y=offset.y;b.z=offset.z;
        b.vx=velocity.x;b.vy=velocity.y;b.vz=velocity.z;
        continue;
      }
      const a=b.seed+t*.22+.28*Math.sin(t*.37+b.seed*3);
      const thrust=.66+.89*stroke(b.phase)+.65*b.glow;
      b.vx+=(Math.cos(a)*1.32*thrust-b.vx)*ease;
      b.vy+=(.89*Math.sin(.47*t+b.seed)*thrust-b.vy)*ease;
      b.vz+=((-1.15+Math.sin(a)*1.54)*thrust-b.vz)*ease;
      // Move into a current, then ride its expanding edge. A larger bell
      // takes longer to turn. Only the unpiloted animals receive this force.
      if(current && current.power>0){
        const {wave,power,gather}=current;
        const x=b.x-dx-wave.x,y=b.y-dy-wave.y,z=b.z-dz-wave.z;
        const r=Math.hypot(x,y,z), distance=r-wave.w;
        const push=power*13*Math.exp(-.089*distance*distance);
        const impulse=(push-gather*2.2)*dt/(Math.max(1,r)*(.6+.4*b.radius));
        b.vx+=x*impulse;b.vy+=y*impulse;b.vz+=z*impulse;
      }
      const half=17+5*(b.seed%3);
      b.x=wrap(b.x-dx+b.vx*dt,half);
      b.y=wrap(b.y-dy+b.vy*dt,half);
      b.z=wrap(b.z-dz+b.vz*dt,half);
    }
    // Bounded at 34 animals. Only the rider has right of way.
    if(!dt)return;
    const space=shoalSpacing(music.drives?.["shoal.breath"]);
    for(const a of bodies){
      if(!a.active)continue;
      for(let k=0;k<a.id;k++){
        const b=bodies[k];
        if(!b?.active)continue;
        const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,d2=x*x+y*y+z*z;
        const reach=(a.radius+b.radius)*1.24*(1+space);
        if(d2>reach*reach)continue;
        const d=Math.sqrt(d2), force=(reach-d)*Math.min(1,dt*6);
        const fx=d<.001?force:x/d*force,fy=d<.001?0:y/d*force,fz=d<.001?0:z/d*force;
        if(a.id!==rider){a.vx+=fx;a.vy+=fy;a.vz+=fz;}
        if(b.id!==rider){b.vx-=fx;b.vy-=fy;b.vz-=fz;}
      }
    }
  }
  function snapshot(){
    return {version:1,rider,quiet,offset:{...offset},last:{...last},bodies:bodies.map(({strokePeriod,...b})=>({...b,...(strokePeriod>0?{strokePeriod}:{})}))};
  }
  /** @param {ReturnType<typeof snapshot>} state */
  function restore(state){
    if(state.version!==1 || !Number.isFinite(state.quiet) || state.bodies.length!==capacity ||
       !(state.rider===-1 || state.bodies[state.rider]?.active) ||
       state.bodies.some((b,i)=>b.id!==i || b.seed!==body(i).seed || typeof b.active!=="boolean" ||
         b.amp!==1 || !(b.age>=0 && b.age<=5) || !(b.glow>=0 && b.glow<=1) ||
         !(b.radius>0) || ![b.x,b.y,b.z,b.vx,b.vy,b.vz,b.phase,b.radius].every(Number.isFinite)) ||
       ![state.offset,state.last].every(p=>[p.x,p.y,p.z].every(Number.isFinite)))
      throw Error("Invalid swimmer checkpoint");
    rider=state.rider;quiet=state.quiet;
    Object.assign(offset,state.offset);Object.assign(last,state.last);
    state.bodies.forEach((b,i)=>Object.assign(body(i),b,{strokeCycle:b.strokeCycle??null,
      strokeTempo:b.strokeTempo??0,strokePeriod:b.strokePeriod??0,strokeRecording:b.strokeRecording??null}));
  }
  return {body,spawn,retire,prepare,step,snapshot,restore};
}
