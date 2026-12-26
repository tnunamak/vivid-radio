// The light rings like wet glass. The animal has a slower pulse
// with a second reed beating against it. No audio files, no microphone.
import { noise, struck } from "../../kit/room.mjs";
import { clamp, mix } from "../../kit/run.mjs";
const { PI, sin, min, exp } = Math;
const rate=44100;
let bank;

function breath() {
  const out=new Float32Array(Math.round(1.32*rate)), r=noise(321);
  let throat=0, chest=0, air=0;
  for(let i=0;i<out.length;i++) {
    const u=i/out.length, t=i/rate;
    const f=65+77*exp(-u*6)+39*sin(PI*u)+5*sin(t*28)+2.7*sin(t*46);
    const vibrato=.65*sin(2*PI*18*t+u*4);
    throat+=2*PI*f/rate;
    chest+=2*PI*(f*.509+1.84*sin(u*11))/rate;
    air+=.052*(r()-air);
    const call=sin(chest)+.72*sin(throat+vibrato)+.39*sin(throat*2.024+air)
      +.15*sin(throat*3+sin(chest))+.14*sin(throat*4.01+vibrato);
    out[i]=(.27*call+.42*air)*sin(PI*u)**.86*(.81+.19*sin(t*34));
  }
  return out;
}

export function prepare(samples) {
  if(samples)bank=samples;
  if (!bank) {
    const r=noise(214);
    bank={
      glass:struck([[1,1,.83],[2.013,.28,.4],[2.647,.32,.29],[4.18,.061,.12]],523.25,1.04,
        {knock:.07,soft:.004,drop:.14}),
      bone:struck([[1,1,.34],[1.91,.81,.21],[3.117,.66,.12],[6.26,.35,.062]],137,.45,
        {knock:.76,soft:.001,drop:.78}),
      throat:breath(),
      water:Float32Array.from({length:rate*2},()=>r()),
    };
  }
  return bank;
}

function instrument(ac) {
  const output=ac.createGain(), bus=ac.createDynamicsCompressor();
  output.gain.value=.78;
  bus.threshold.value=-15; bus.knee.value=9; bus.ratio.value=3.2;
  bus.attack.value=.005; bus.release.value=.18;
  bus.connect(output).connect(ac.destination);
  const echo=ac.createDelay(.42), soft=ac.createBiquadFilter(), tail=ac.createGain();
  soft.type="lowpass"; soft.frequency.value=1870;
  echo.delayTime.value=.222; tail.gain.value=.23;
  echo.connect(soft).connect(tail).connect(bus); tail.connect(echo);
  const lanes=Array.from({length:7},(_,i)=>{
    const pan=ac.createStereoPanner(); pan.pan.value=(i-3)*.264;
    pan.connect(bus); pan.connect(echo);
    return pan;
  });
  const buffers={};
  for(const [name,data] of Object.entries(prepare())) {
    const q=ac.createBuffer(1,data.length,rate);
    q.copyToChannel(data,0);buffers[name]=q;
  }
  const live=new Set();
  function hit(what,at,pitch,gain,place=0,endPitch=pitch) {
    const sound=ac.createBufferSource(), level=ac.createGain();
    sound.buffer=buffers[what];
    sound.playbackRate.setValueAtTime(pitch,at);
    if(endPitch!==pitch) sound.playbackRate.exponentialRampToValueAtTime(endPitch,at+.24);
    level.gain.value=gain;
    sound.connect(level).connect(lanes[clamp(Math.round(3+place*3),0,6)]);
    live.add(sound);
    sound.onended=()=>{ live.delete(sound); sound.disconnect(); level.disconnect(); };
    sound.start(at);
  }
  function continuous(water) {
    const from=water ? ac.createBufferSource() : ac.createOscillator();
    const level=ac.createGain(), lane=ac.createStereoPanner();
    let hz;
    if(water) {
      const filter=ac.createBiquadFilter(); filter.type="bandpass"; filter.Q.value=.73;
      from.buffer=buffers.water; from.loop=true; from.connect(filter).connect(level);
      hz=filter.frequency;
    } else {
      from.type="sine"; from.connect(level); hz=from.frequency;
    }
    level.gain.value=0;level.connect(lane).connect(bus);from.start();
    return (t,f,g,x)=>{
      level.gain.setTargetAtTime(g,t,.036);
      hz.setTargetAtTime(f,t,.053);
      lane.pan.setTargetAtTime(clamp(x,-.84,.84),t,.037);
    };
  }
  const howl=continuous(true), line=continuous(false), depths=continuous(false);
  let pulse=-2, touched=-2, lastLift=1, chirped=false;
  function silence(t) {
    howl(t,190,0,0); line(t,229,0,0); depths(t,76,0,0);
  }
  function play(s,m,t=ac.currentTime) {
    const a=s.sun, b=s.animal, h=b.p[0], gripped=!!s.grab;
    const aim=p=>clamp(((p.x-m.x)*Math.cos(m.tilt)-(p.y-m.y)*sin(m.tilt))*2/m.size,-1,1);
    const x=aim(a), cheek=aim(h), pace=min(1,a.speed/8);
    const swim=min(1,b.speed/9), high=clamp(.5+a.z*.36,0,1), strain=b.squeeze;
    const body=.315/b.radius;
    // Every four ticks, glide to the next partial. The mouth is audible
    // on the side of the screen it is about to enter.
    if(s.tick%4===0) {
      const near=1/(1+.076*((a.x-h.x)**2+(a.y-h.y)**2));
      const level=s.phase==="hunt" ? 1 : .32;
      howl(t,158+558*swim+560*a.wake+263*pace,
        level*(.041+.15*swim*near+.12*a.wake),mix(cheek,x,.32));
      depths(t,(74+12*strain+7*m.charge+4*sin(m.time*3.3))*body,
        level*(.036*m.charge+.051*strain+.027*near),cheek);
      line(t,246.94*2**(.83*high+pace*.29+(b.under ? -.52 : .55)*m.signal),
        level*(gripped ? .005 : .021*pace+.017*a.wake+.031*m.signal),x);
      if(s.phase==="hunt" && strain>.69 && t-pulse>.33 && b.strain>3) {
        pulse=t;
        const cross=s.knot?.b;
        hit("bone",t,.56+.16*strain,cross ? .13 : .062,aim(cross ?? h));
      }
    }
    if(m.gate?.lift&&!chirped) {
      hit("glass",t,1.49,.145,x,1.63);
      hit("glass",t+.056,1.995,.073,x);
    }
    if(m.gate?.plunge&&!chirped) {
      hit("glass",t,1.49,.145,x,.99);
      hit("glass",t+.056,.745,.091,x,.52);
    }
    chirped=!!(m.gate?.lift || m.gate?.plunge);
    for(const {kind,power} of s.events) {
      if(kind==="dive" && t-touched>.079) {
        touched=t;
        hit("glass",t,1.04,.204,x,.52);
        if(s.roundTick<4)hit("throat",t,.89*body,.38,cheek);
      } else if(kind==="lift") {
        lastLift=.75+high*.16+.36*pace+.18*a.lift;
        hit("glass",t,lastLift,.13+.098*pace,x,lastLift*1.32);
      } else if(kind==="ready") {
        hit("throat",t,.91*body,.49,cheek);
      } else if(kind==="strike") {
        hit("bone",t,.75*body,.246,cheek,.56);
      } else if(kind==="cast") {
        hit("throat",t,.65*body,.32,cheek,.74*body);
      } else if(kind==="grab") {
        hit("bone",t,1.55,.55,cheek);
        hit("bone",t+.018,.72,.38,cheek,.5);
        hit("throat",t,.79*body,.53,cheek,.62);
      } else if(kind==="slip") {
        const exit=clamp(x+a.vx*.14,-1,1);
        hit("glass",t,.75,.25,x,1.5);
        hit("glass",t+.071,1.5,.18,exit);
      } else if(kind==="thread") {
        // The last note the hand sang travels back down the
        // crossing lengths. It can come from behind the light.
        const crossings=[s.knot.a,s.knot.b,s.knot.c];
        if(s.knot.d) crossings.push(s.knot.d);
        for(const [i,c] of crossings.entries()) {
          hit("glass",t+i*.091,lastLift*[1,.75,.5,.375][i],.16-i*.019,aim(c));
        }
      } else if(kind==="heave") {
        hit("throat",t,(.61+power*.42)*body,.47*power,cheek,(.43+power*.28)*body);
        hit("bone",t+.12,.7*body,.14*power,aim(s.finish),.38);
      } else if(kind==="loosen") {
        hit("glass",t,.5,.19,x,1.5);
      } else if(kind==="knot") {
        hit("bone",t,.49,.34,cheek);
        for(const [i,p] of [.5,.75,1.25,1.5,2,2.5].entries())
          hit("glass",t+i*.093,p,.25-i*.024,mix(cheek,x,i/5));
      } else if(kind==="caught") {
        hit("glass",t,.755,.164,cheek,.355);
        hit("throat",t,.946,.49,cheek,1.33);
      } else if(kind==="end") {
        silence(t);
        if(!s.winner) for(const [i,p] of [.75,1,1.5,2,3].entries()) hit("glass",t+i*.14,p,.193-i*.022);
      }
    }
  }
  function reset() {
    const t=ac.currentTime;
    pulse=t-1; touched=t-1; chirped=false; lastLift=1;
    silence(t);
    for(const note of live) note.stop(t+.014);
  }
  function volume(audible) {
    const t=ac.currentTime;
    output.gain.cancelScheduledValues(t);
    output.gain.setTargetAtTime(audible ? .78 : 0,t,.004);
    if(!audible)reset();
  }
  return {play,reset,volume};
}

export function voice({context}={}) {
  let ac=context, active=true, sound, failed=false;
  function ready() {
    if(!active || failed) return false;
    try {
      if(!ac) ac=new (globalThis.AudioContext || globalThis.webkitAudioContext)({latencyHint:"interactive"});
      if(!context && ac.state!=="running") ac.resume().catch(()=>{});
      // An early press unlocks the context while the worker finishes.
      // Only the offline instrument prepares its own samples here.
      if(!bank && !context)return false;
      if(!sound) sound=instrument(ac);
      return true;
    } catch { failed=true; return false; }
  }
  return {
    ready,
    load(samples) {prepare(samples); if(ac) ready();},
    heard:()=>[ac?.state ?? "none",ac?.currentTime ?? 0],
    on(value) {
      active=value;
      sound?.volume(value);
      if(!ac || context)return;
      if(active)ready();
      else if(ac.state==="running")ac.suspend().catch(()=>{});
    },
    close() {
      failed=true;
      if(ac && !context && ac.state!=="closed")ac.close().catch(()=>{});
    },
    reset() {sound?.reset();},
    play(s,m,t) {if(active) sound?.play(s,m,t);},
  };
}
