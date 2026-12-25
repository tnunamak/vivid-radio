// Fixed local steps. Long stalls discard old time, never run a backlog.
// Music follows the actual audio position independently of local travel.
function createWorldClock() {
  const hz = 60, limit = 4;
  let last = NaN, fraction = .25, outputDelay = 0;
  return {
    reset() { last = NaN; fraction = .25; outputDelay = 0; },
    /** @param {number} frameTime @param {number|undefined} recordedTime @param {boolean} playing
     * @param {number} steps @param {number} index @param {number} dt */
    audioTime(frameTime,recordedTime,playing,steps,index,dt) {
      return stepAudioTime(frameTime,recordedTime,playing,steps,index,dt,outputDelay);
    },
    /** @param {typeof import("../world/heard.mjs").heardDelay|undefined} filter
     * @param {{baseLatency?:number,outputLatency?:number}|null|undefined} context
     * @param {number} elapsedMs @param {boolean} external */
    observeOutput(filter,context,elapsedMs,external) {
      const latency=context?.outputLatency;
      // A casting receiver or recorded laboratory clock does not share this audio context.
      outputDelay=external||!filter||!Number.isFinite(latency)||!(/** @type {number} */(latency)>0)
        ?0:filter(outputDelay,context?.baseLatency,latency,elapsedMs/1000);
    },
    /** @param {number} nowMs */
    advance(nowMs) {
      if (!Number.isFinite(nowMs)) throw RangeError("Invalid frame time");
      if (!(last <= nowMs)) {
        last = nowMs;
        fraction = .25;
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
 * @param {number} steps @param {number} index @param {number} dt @param {number} [delay] */
function stepAudioTime(frameTime,recordedTime,playing,steps,index,dt,delay=0) {
  const local=(playing ? frameTime-(steps-1-index)*dt : frameTime);
  // Do not rewrite legacy no-offset time or the exact position on a tape.
  return recordedTime ?? (delay>0?Math.max(0,local-delay):local);
}

/**
 * @typedef {{kick:number, low:number, pres:number, air:number}} Bands
 * @typedef {{beat:boolean, kick:number, snare:number, swell:number}} Hits
 */

// Legacy landmarks used to detect their pulse on visible ticks only. Each
// fallback drive owns that projection, rather than keeping it in the body.
/** @param {string} kind */
function fallbackPulse(kind) {
  const drive={source:"live.pulse",count:0,fresh:false,since:Infinity,until:Infinity,strength:0};
  const state={previous:0,last:kind==="palace"?-1e9:kind==="orrery"?-1000:-Infinity,count:0,strength:0};
  /** @type {{count:number,since:number,strength:number,level:number|undefined}} */
  const answer={count:0,since:Infinity,strength:0,level:undefined};
  /** @param {number} time */
  function sample(time) {
    const strength=drive.strength;
    if(kind==="cetacean"||kind==="pollinator") {
      answer.level=strength;
      return answer;
    }
    const rose=kind==="palace"?strength>.5&&state.previous<=.5:strength>=.5&&state.previous<.5;
    if(rose&&(kind==="arbor"||time-state.last>.35)) {
      state.count++;
      state.strength=kind==="arbor"?1:strength;
      state.last=time;
    }
    state.previous=strength;
    answer.count=state.count;answer.strength=state.strength;
    answer.since=Math.max(0,time-state.last)*1000;
    return answer;
  }
  Object.defineProperty(sample,"legacyState",{value:state});
  Object.defineProperty(drive,"sample",{value:sample});
  return drive;
}

// The score table owns its frame as soon as it loads. Copy values, not
// objects, so a table step cannot change the fallback's cycles.
/** @param {Record<string,any>} next @param {Record<string,any>} previous
 * @param {(target:any,source:any)=>void} [carryLandmark] */
function carryBootDrives(next,previous,carryLandmark) {
  for(const id of Object.keys(next)){
    const source=previous[id], target=next[id];
    if(id==="stroke"||!source)continue;
    const cycles=target.cycles;
    Object.assign(target,source);
    if(cycles){
      target.cycles=cycles;
      for(let i=0;i<cycles.length;i++)Object.assign(cycles[i],source.cycles?.[i]);
    }
    carryLandmark?.(target,source);
  }
}

// Direction is calculated after steering and flight input. Carry only its
// previous fixed tick, and only within the same uninterrupted recording.
function createPatchCue() {
  const cue={gather:0,release:0,hush:0,peak:0};
  let recording="", present=false;
  return {
    /** @param {string} id @param {import("../world/patch.mts").Cue|null} value */
    save(id,value) {
      recording=id;present=value!==null;
      if(value!==null){
        cue.gather=value.gather;cue.release=value.release;cue.hush=value.hush;cue.peak=value.peak;
      }
    },
    /** @param {string} id @param {import("../world/patch.mts").LiveSignals} live */
    read(id,live) {
      return present&&id===recording&&!live.reset&&live.playing&&!live.reduced?cue:null;
    }
  };
}

// The analyser scratch space is mutable. Only this producer reads it.
// Keep the filtered continuous signals separate from one-tick impulses.
function createMusicFrame() {
  let key="", position=-1, bass=0, mid=0, air=0, energy=0;
  let typical=.8, lastAttack=-10, accent=0;
  let level=0, prior=0, warm=0, armed=false, lastDrop=-10, count=0, relayCount=0;
  // The late-loaded score layer may be unavailable. This bridge preserves
  // only the old live inputs until a table can replace them.
  const edge={source:"live.beat",count:0,fresh:false,since:Infinity,until:Infinity,strength:0};
  // Private scratch: neither a field of the public frame nor a copy it can leak.
  const live={time:0,reset:false,playing:false,reduced:false,beat:false,count:0,accent:0,level:0,relay:false,relayCount:0,bass:0,mid:0,air:0,energy:0,pulse:0,kick:0,snare:0,swell:0};
  const pulses=["palace","orrery","arbor","cetacean","pollinator"].map(fallbackPulse);
  const pace={source:"live.bass",known:true,value:0};
  const relayDrive={source:"live.drop",count:0,fresh:false,since:Infinity,until:Infinity,strength:0};
  const fallback={stroke:{source:null,lock:0,tempo:0,land:0,pull:0,spread:"unison",count:0,
    cycles:["tap","two-taps","bar","two-bars"].map(id=>({id,phase:0,period:0,taps:0}))},front:edge,palace:pulses[0],orrery:pulses[1],
    arbor:pulses[2],cetacean:pulses[3],pollinator:pulses[4],pace,"swimmers.relay":relayDrive,
    // Prepared-only links and the lift modulator rest until the table loads.
    "shoal.breath":{source:null,lock:0,tempo:0,land:0,pull:0,spread:"unison",count:0,
      cycles:["tap","two-taps","bar","two-bars"].map(id=>({id,phase:0,period:0,taps:0}))},
    "motes.stir":{source:null,known:false,value:0},"lead.height":{source:null,known:false,value:0},
    "migration.spacing":{source:null,known:false,value:0},"rest.duck":{source:null,known:false,value:0},
    "orchard.sap":{source:null,known:false,value:0},
    "soloist.arrive":{source:null,part:null,count:0,fresh:false,since:Infinity,until:Infinity,strength:0},
    "soloist.swell":{source:null,known:false,value:0},"company.presence":{source:null,known:false,value:1},
    "place.turn":{source:null,count:0,fresh:false,since:Infinity,until:Infinity,strength:0},
    "company.rise":{source:null,count:0,fresh:false,since:Infinity,until:Infinity,strength:0},
    "company.heartbeat":{source:null,known:false,value:0},
    "water.arrival":{source:null,count:0,fresh:false,since:Infinity,until:Infinity,strength:0},
    "water.draw":{source:null,known:false,value:0},"water.register":{source:null,known:false,value:.5},
    "company.drive":{source:null,known:false,value:.5},"company.tone":{source:null,known:false,value:.5}};
  // Deliberately static: these live readings are available before import
  // settles. Orchard release rests until a table can supply it.
  /** @type {[string,string,string][]} */
  const bootLevels = [["anemone.voice","mid","mid"],
    ["bloom.vocalIntake","mid","mid"],
    ["bloom.lowIntake","bass","bass"],
    ["choir.low","bass","bass"],
    ["choir.voice","mid","mid"],
    ["jellyfish.songTexture","texture","texture"],
    ["jellyfish.bellSwell","swell","swell"],
    ["jellyfish.bellBeat","accent","accent"],
    ["jellyfish.slowLevel","slow","level"],
    ["swimmers.cruise","mid","mid"],
    ["voyage.waterVoice","mid","mid"],
    ["voyage.waterAir","air","air"],
    ["voyage.wakeLow","bass","bass"],
    ["voyage.wakeVoice","mid","mid"],
    ["voyage.wakeAir","air","air"],
    ["voyage.wakeAccent","wakeAccent","accent"],
    ["voyage.outpostCharge","energy","energy"],
    ["voyage.wakeKick","kick","kick"],
    ["voyage.wakeSwell","swell","swell"],
    ["pilot.contactBass","bass","bass"],
    ["chase.framing","energy","energy"],
    ["dome.energy","slow","level"],
    ["flock.flow","bass","bass"],
    ["migration.finBend","swell","swell"],
    ["migration.glowAccent","snare","snare"],
    ["orchard.flight","bass","bass"],
    ["orchard.travel","bass","bass"],
    ["orchard.glow","bass","bass"],
    ["orchard.air","air","air"],
    ["weather.energy","energy","energy"],
    ["weather.low","bass","bass"],
    ["weather.color","mid","mid"],
    ["weather.air","air","air"],
    ["palace.turbulence","bass","bass"],
    ["palace.color","mid","mid"],
    ["palace.sparkle","air","air"],
    ["palace.brightness","energy","energy"],
    ["orrery.turbulence","bass","bass"],
    ["orrery.color","mid","mid"],
    ["orrery.sparkle","air","air"],
    ["orrery.brightness","energy","energy"],
    ["arbor.turbulence","bass","bass"],
    ["arbor.color","mid","mid"],
    ["arbor.sparkle","air","air"],
    ["arbor.brightness","energy","energy"],
    ["cetacean.turbulence","bass","bass"],
    ["cetacean.color","mid","mid"],
    ["cetacean.sparkle","air","air"],
    ["cetacean.brightness","energy","energy"],
    ["pollinator.turbulence","bass","bass"],
    ["pollinator.color","mid","mid"],
    ["pollinator.sparkle","air","air"],
    ["pollinator.brightness","energy","energy"]];
  const bootSlots=bootLevels.map(([name,source,key])=>{
    const slot={source:"live."+source,known:true,value:0};
    /** @type {Record<string,any>} */ (fallback)[name]=slot;
    return {key,slot};
  });
  /** @param {number} value @param {number} target @param {number} dt */
  function smooth(value,target,dt) {
    return value+(Math.min(1,target)-value)*(1-Math.exp(-dt*(target>value?5:1.65)));
  }
  /** @param {string} track @param {number} time @param {number} dt
   * @param {boolean} playing @param {boolean} reduced
   * @param {Bands} bands @param {Hits} hits
   * @param {object|((live:import("../world/patch.mts").LiveSignals)=>object|null)|null} drives Reused drive data or the tick binder.
   * @param {string} recording */
  function sample(track,time,dt,playing,reduced,bands,hits,drives=null,recording="") {
    const reset=track!==key || position<0 || time<position || time-position>.4;
    if (reset) {
      key=track;
      bass=mid=air=energy=level=prior=warm=count=relayCount=0;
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
    const relay=drop||(beat&&kick>.78);
    if(relay)relayCount++;
    live.time=time;live.reset=reset;live.playing=playing;live.reduced=reduced;
    live.beat=beat;live.count=count;live.accent=accent;live.level=level;
    live.relay=relay;live.relayCount=relayCount;
    live.bass=bass;live.mid=mid;live.air=air;live.energy=energy;
    live.pulse=beat?1:kick*.8;live.kick=kick;
    live.snare=active?(hits.snare??0):0;live.swell=active?(hits.swell??0):0;
    const frame={track,time,playing,drives:typeof drives==="function"?drives(live):drives,recording,reset,reduced};
    if(!frame.drives) {
      edge.count=live.count;edge.fresh=live.beat;
      edge.since=live.beat?0:Infinity;
      edge.strength=live.accent;pace.value=live.bass;
      for(let i=0;i<pulses.length;i++) {
        const pulse=/** @type {ReturnType<typeof fallbackPulse>} */(pulses[i]);
        pulse.count=live.count;pulse.fresh=live.beat;
        pulse.since=edge.since;pulse.strength=live.pulse;
      }
      relayDrive.count=live.relayCount;relayDrive.fresh=live.relay;relayDrive.since=live.relay?0:Infinity;relayDrive.strength=Number(live.relay);
      const texture=live.reduced?0:Math.min(1,live.mid*1.8+live.air*.6);
      for(const {key,slot} of bootSlots)slot.value=key==="texture"?texture:live[/** @type {"bass"|"mid"|"air"|"energy"|"pulse"|"kick"|"swell"|"snare"|"accent"|"level"} */ (key)];
      frame.drives=fallback;
    }
    return Object.freeze(frame);
  }
  return Object.assign(sample,{observedBeatCount:()=>count});
}
