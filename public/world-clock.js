// Fixed local steps. Long stalls discard old time, never run a backlog.
// Music follows the actual audio position independently of local travel.
function createWorldClock() {
  const hz = 60, limit = 4;
  let last = NaN, fraction = 0;
  return {
    reset() { last = NaN; fraction = 0; },
    audioTime:stepAudioTime,
    /** @param {number} nowMs */
    advance(nowMs) {
      if (!Number.isFinite(nowMs)) throw RangeError("Invalid frame time");
      if (!(last <= nowMs)) {
        last = nowMs;
        fraction = 0;
        return { steps:1, dt:0, elapsed:0, dropped:0 };
      }
      const elapsed = nowMs-last;
      last = nowMs;
      fraction += elapsed*hz/1000;
      const due = Math.floor(fraction+1e-8);
      fraction -= due;
      return { steps:Math.min(limit,due), dt:1/hz, elapsed, dropped:Math.max(0,due-limit) };
    }
  };
}

// Preserve the tape's exact audio time. Only a live catch-up step needs
// backdating from the newest audio sample, and a pause must not rewind it.
/** @param {number} frameTime @param {number|undefined} recordedTime @param {boolean} playing
 * @param {number} steps @param {number} index @param {number} dt */
function stepAudioTime(frameTime,recordedTime,playing,steps,index,dt) {
  return recordedTime ?? (playing ? frameTime-(steps-1-index)*dt : frameTime);
}

/**
 * @typedef {{kick:number, low:number, pres:number, air:number}} Bands
 * @typedef {{beat:boolean, kick:number, snare:number, shimmer:number, swell:number}} Hits
 */

// The analyser scratch space is mutable. Only this producer reads it.
// Keep the filtered continuous signals separate from one-tick impulses.
function createMusicFrame() {
  let key="", position=-1, bass=0, mid=0, air=0, energy=0;
  let typical=.8, lastAttack=-10, accent=0;
  let level=0, prior=0, warm=0, armed=false, lastDrop=-10, count=0;
  // The late-loaded score layer may be unavailable. This bridge preserves
  // only the old live inputs until a table can replace them.
  const edge={source:"live.beat",count:0,fresh:false,since:Infinity,until:Infinity,strength:0};
  const pulse={source:"live.pulse",count:0,fresh:false,since:Infinity,until:Infinity,strength:0};
  const pace={source:"live.bass",known:true,value:0};
  const fallback={stroke:{source:null,lock:0,count:0},front:edge,palace:pulse,orrery:pulse,
    arbor:pulse,cetacean:pulse,pollinator:pulse,pace};
  /** @param {number} value @param {number} target @param {number} dt */
  function smooth(value,target,dt) {
    return value+(Math.min(1,target)-value)*(1-Math.exp(-dt*(target>value?5:1.65)));
  }
  /** @param {string} track @param {number} time @param {number} dt
   * @param {boolean} playing @param {boolean} reduced
   * @param {Bands} bands @param {Hits} hits
   * @param {object|((live:import("../world/patch.mts").LiveSignals)=>object|null)|null} drives Reused drive data or the tick binder.
   * @param {string} recording */
  return function sample(track,time,dt,playing,reduced,bands,hits,drives=null,recording="") {
    const reset=track!==key || position<0 || time<position || time-position>.4;
    if (reset) {
      key=track;
      bass=mid=air=energy=level=prior=warm=count=0;
      lastDrop=-10;
      typical=.8;lastAttack=-10;accent=0;
      armed=false;
    }
    position=time;
    const active=playing && !reduced;
    const kick=active?hits.kick:0;
    const beat=active && hits.beat;
    // Separate the beat clock from its visual weight. Repeated, equally
    // loud attacks recede. An unusual hit or a return after space opens up.
    // Sample once at the edge, then decay even if the FFT holds its peak.
    if(!active){accent=0;lastAttack=-10;typical=.8;}
    accent*=Math.exp(-dt*5.5);
    if (beat) {
      count++;
      const gap=time-lastAttack;
      const space=Math.min(1,Math.max(0,(gap-.36)/.96));
      const contrast=Math.min(1,Math.max(0,(kick-typical)*5));
      const gain=kick*(.16+.46*contrast+.38*space);
      accent=Math.max(accent,gain);
      typical+=(kick-typical)*.23;
      lastAttack=time;
    }
    const low=playing?bands.kick:0;
    const loud=playing?(low+bands.low+bands.air)/3:0;
    warm=active ? warm+dt : 0;
    level+=(loud-level)*(1-Math.exp(-dt*1.1));
    if (loud<Math.max(.115,level+.04)) armed=true;
    const drop=active && warm>.7 && armed && time-lastDrop>3.8 &&
      loud>Math.max(.235,level+.115) && loud-prior>.027 && low>.24;
    if (drop) {lastDrop=time;armed=false;}
    prior=loud;
    bass=smooth(bass,active?low:0,dt);
    mid=smooth(mid,active?bands.pres:0,dt);
    air=smooth(air,active?bands.air:0,dt);
    energy=smooth(energy,active?level:0,dt);
    const frame={track,time,playing,drives:typeof drives==="function"?null:drives,recording,reset,beat,count,accent,drop,level,bass,mid,air,energy,
      pulse:beat?1:kick*.8,kick,snare:active?hits.snare:0,
      shimmer:active?hits.shimmer:0,swell:active?hits.swell:0};
    if(typeof drives==="function")frame.drives=drives(frame);
    if(!frame.drives) {
      edge.count=pulse.count=count;edge.fresh=pulse.fresh=beat;
      edge.since=pulse.since=beat?0:Infinity;
      edge.strength=accent;pulse.strength=frame.pulse;pace.value=bass;
      frame.drives=fallback;
    }
    return Object.freeze(frame);
  };
}
