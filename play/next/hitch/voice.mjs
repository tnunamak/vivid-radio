// The light rings like wet glass. The animal has a slower pulse
// with a second reed beating against it. No audio files, no microphone.
import { noise, struck } from "../../kit/room.mjs";
import { clamp, mix } from "../../kit/run.mjs";
const { PI, sin, min, exp } = Math;
const rate=44100;
let bank;

function level(a) {
  let top=.001;
  for(const x of a)top=Math.max(top,Math.abs(x));
  for(let i=0;i<a.length;i++)a[i]/=top;
  return a;
}

// A column of air rings at more than one frequency. Its wider end
// opens and shuts as the animal calls. Only the source pulses in time.
function cavity(bandwidth) {
  const d=exp(-PI*bandwidth/rate);
  let x=0, y=0;
  return (f,v)=>{
    const a=2*PI*f/rate;
    const value=2*d*Math.cos(a)*x-d*d*y+(1-d)*Math.sin(a)*v;
    y=x; x=value; return value;
  };
}

function breath() {
  const out=new Float32Array(Math.round(1.51*rate)), r=noise(321);
  const lung=cavity(91), mouth=cavity(162), hiss=cavity(353);
  let turn=0, air=0, shiver=0, row=0, rasp=1;
  for(let i=0;i<out.length;i++) {
    const u=i/out.length, t=i/rate;
    air+=.19*(r()-air);
    shiver+=.006*(r()-shiver);
    const open=sin(PI*u)**.64;
    const f=47+105*exp(-u*7)+49*sin(PI*open*.68)+3*sin(27*t)+2.4*sin(46*t);
    turn+=(f/rate)*(1+.34*shiver+.061*sin(t*12.6));
    if(turn>=1) { turn-=1; row++; rasp=.81+.18*r(); }
    const glottis=exp(-turn*(8+7*open))*((row&1)?.68:1.25)*rasp;
    const throat=.61*glottis+.48*air*(.39+glottis*1.7)
      +.047*sin(2*PI*turn)+.068*sin(PI*(turn+(row&1)));
    const a=lung(187+145*open+24*sin(t*8.1),throat);
    const b=mouth(470+178*open+56*sin(t*11),throat);
    const c=hiss(796+871*(1-u),air*(.31+glottis));
    const source=.83*a+.81*b+.57*c+.037*air;
    const heave=.61+.27*sin(t*12.79-.1)+.12*sin(t*19.9+1.22);
    out[i]=Math.tanh(5.1*source)*open**1.36*heave;
  }
  // It swells so slowly that nobody would hear its first moments. Begin
  // after them, from nothing, so that the call comes with what it tells.
  const heard=out.slice(Math.round(.04*rate)), rise=Math.round(.003*rate);
  for(let i=0;i<rise;i++) heard[i]*=i/rise;
  return level(heard);
}

// Air bubbles chirp as they rise. The small ones at the end of a
// splash start higher and ring out more quickly than the first gulp.
function bubbles() {
  const out=new Float32Array(Math.floor(rate*.59)),r=noise(6976);
  for(let k=0;k<36;k++){
    const u=k/36, at=Math.floor((.007+.37*u*u+.015*r())*rate);
    const f=305+1103*u*u+321*(r()+1);
    const tail=.024+(.035+.026*r())*(1-u);
    const gain=(1+.54*r())*(1-.43*u);
    let phase=0;
    const n=Math.min(out.length-at,Math.floor(tail*rate*3.6));
    for(let i=0;i<n;i++) {
      const t=i/rate;
      phase+=2*PI*f*(1+.25*t/(.009+t))/rate;
      if(at+i>=0)out[at+i]+=gain*min(1,t/.003)*exp(-t*2.9/tail)*sin(phase);
    }
  }
  let spray=0,foam=0;
  for(let i=0;i<out.length;i++) {
    spray+=.25*(r()-spray);foam+=.05*(spray-foam);
    const t=i/rate;
    out[i]+=(spray+.9*foam)*1.85*min(1,t/.027)*exp(-7.3*t);
    out[i]*=min(1,(out.length-i)/40);
  }
  return level(out);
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
      throat:breath(), splash:bubbles(),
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
      hit("splash",t,1.39,.139,x,1.86);
      hit("glass",t,1.49,.138,x,1.63);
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
        hit("glass",t,1.04,.155,x,.52);
        hit("splash",t,.914,.31,x,.72);
        if(s.roundTick<4)hit("throat",t,.89*body,.38,cheek);
      } else if(kind==="lift") {
        lastLift=.75+high*.16+.36*pace+.18*a.lift;
        hit("glass",t,lastLift,.12+.083*pace,x,lastLift*1.32);
        hit("splash",t,1.33,.116+.102*pace,x,1.91);
      } else if(kind==="spit") {
        hit("splash",t,.69,.25,cheek,1.43);
        hit("throat",t,.68,.46,cheek,.36);
      } else if(kind==="break") {
        hit("splash",t,.97,.14,x,1.61);
      } else if(kind==="ready") {
        hit("throat",t,.91*body,.49,cheek);
      } else if(kind==="strike") {
        hit("bone",t,.75*body,.206,cheek,.56);
        hit("splash",t,.49*body,.26,cheek,.71);
      } else if(kind==="cast") {
        hit("throat",t,.65*body,.32,cheek,.74*body);
      } else if(kind==="grab") {
        hit("bone",t,1.55,.55,cheek);
        hit("bone",t+.018,.72,.38,cheek,.5);
        hit("throat",t,.79*body,.53,cheek,.62);
      } else if(kind==="slip") {
        const exit=clamp(x+a.vx*.14,-1,1);
        hit("splash",t,.71,.37,exit,1.28);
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
        hit("splash",t,.41,.306,cheek,.73);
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

function device() {
  return new (globalThis.AudioContext || globalThis.webkitAudioContext)({latencyHint:"interactive"});
}

export function voice({context,open=device}={}) {
  let ac=context, active=true, sound, failed=false, pressed=false;
  function ready() {
    if(!active || failed) return false;
    try {
      ac ??= open();
      // A very early press may come while suspension is still pending.
      if(!context && (!pressed || ac.state!=="running")) ac.resume().catch(()=>{});
      pressed=true;
      // An early press unlocks the context while the worker finishes.
      // Only the offline instrument prepares its own samples here.
      if(!bank && !context)return false;
      if(!sound) sound=instrument(ac);
      return true;
    } catch { failed=true; return false; }
  }
  return {
    ready,
    // Opening the device can take longer than three pictures.
    // Leave the output disconnected and asleep until a gesture.
    prime() {
      if(ac || failed || !active)return;
      try {
        ac=open();
        ac.suspend().catch(()=>{});
      } catch { /* Some browsers require a press even to open the device. */ }
    },
    load(samples) {prepare(samples); if(pressed) ready();},
    heard:()=>[ac?.state ?? "none",ac?.currentTime ?? 0],
    on(value) {
      active=value;
      sound?.volume(value);
      if(!ac || context || !pressed)return;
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
