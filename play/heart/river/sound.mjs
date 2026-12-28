// What a match in the river sounds like, under the song that is heard. It stands before the game (bridge.mjs, visit.mjs), has its calls, and reads only its view.
//
//   const game=withSound(createVisit({cuesFrom,line}),{context,volume,bands})
//   context: ()=>the small AudioContext the page of the radio already has for its own answers (index.html, effectsContext), or null. The music never enters it.
//   volume:  ()=>0 to 1, how loud the radio is here: 0 when it is muted, and when it sounds somewhere else.
//   bands:   ()=>how loud the song is, two rows a second (sheet.bands of its score), or null while nobody knows.
//
// The music must not notice a match. So no second machine is opened and none is closed: what plays is one branch on the page's own, which is there from the first touch of a match to its end.
// Heard is only what helps: the clicks while somebody aims at you, the crack of the leap, your save, and the heart that is won or lost. All else is silent, your own aim too, for the clicks always mean danger.
const RATE=48000,PIECE=1500,PEAK=4
const rnd=seed=>{let n=seed|0;return()=>{let t=n=n+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2147483648-1}}
const mix=(a,b,u)=>a+(b-a)*u,glide=(a,b,u)=>a*(b/a)**Math.max(0,Math.min(1,u))
// Noise in a band that moves: f its middle in Hz, w how wide, g how strong. No pitch that stays, for the sea does not know the key of a song.
function*noise(a,seed,f,w,g,from=0,to=a.length/RATE){
  const r=rnd(seed);let l=0,b=0,c=0
  for(let i=Math.round(from*RATE),e=Math.min(a.length,Math.round(to*RATE)),n=0;i<e;i++,n++){const t=n/RATE;if(n%16===0)c=2*Math.sin(Math.PI*Math.min(.16,f(t)/RATE));const h=r()-l-w*b;b+=c*h;l+=c*b;a[i]+=b*w*g(t);if(n%PIECE===PIECE-1)yield}
  yield
}
const click=(a,seed,at,f,long,g,w=.7)=>noise(a,seed,()=>f,w,t=>g*Math.min(1,t/.0008)*Math.exp(-t/long),at,at+long*7)
function*bubble(a,at,f0,f1,long,g){let p=0;for(let i=Math.round(at*RATE),n=0;n<long*RATE&&i<a.length;i++,n++){const u=n/(long*RATE);p+=2*Math.PI*glide(f0,f1,u)/RATE;a[i]+=g*Math.sin(p)*Math.min(1,u*12)*(1-u)**1.5}yield}
// Every sound: how long, what brings its strongest tenth of a second above 400 Hz to 1, how many dB it stands over the song's loudness (the clicks: over the song's highest band, see room), and how it is made.
const COIL=.33,LEAP=.31
export const SOUNDS={
  // A line pulled tight: clicks that come ever faster and higher until the leap. After that they hold, for time runs slower in a first match. They lie around 5 to 6 kHz, where songs leave the most room.
  coil:[1,4.897,38,function*(a){const tick=(t,f,long,g)=>bubble(a,t,f*1.12,f*.92,long,g);yield*tick(0,5000,.014,1);let t=.052;while(t<.95){const u=Math.min(1,t/COIL);yield*tick(t,glide(5000,6500,u),.01,mix(.8,1,u)*Math.max(0,Math.min(1,(.95-t)/.4)));t+=1/mix(17,52,u)}}],
  // Now: one bright crack, then the rush past, ending where the line is crossed.
  leap:[LEAP+.03,7.613,-2,function*(a){yield*click(a,31,0,4800,.006,2.4,1.2);yield*click(a,32,0,2200,.009,1.2,1);yield*noise(a,33,t=>glide(5200,1500,t/LEAP),.5,t=>.5*Math.min(1,t/.02)*mix(.6,1,t/LEAP)*(t>LEAP?Math.exp(-(t-LEAP)/.008):1))}],
  // They shoot past into the water, and bubbles go up.
  save:[.34,4.905,-1,function*(a){yield*noise(a,41,t=>glide(5200,2600,t/.2),.9,t=>1.1*Math.min(1,t/.001)*Math.exp(-t/.045));yield*bubble(a,.03,800,1700,.05,.55);yield*bubble(a,.095,1100,2500,.05,.5);yield*bubble(a,.155,1500,3600,.055,.45)}],
  // The line snaps. Up and bright when the heart is yours now, down and dull when it is gone.
  took:[.26,6.388,1,function*(a){yield*click(a,51,0,5200,.006,2.6,1.2);yield*click(a,52,.003,2500,.012,1.3,1);yield*noise(a,53,t=>glide(2200,6400,t/.16),.5,t=>.55*Math.min(1,t/.03)*Math.exp(-Math.max(0,t-.08)/.045),.02)}],
  lost:[.32,4.819,0,function*(a){yield*click(a,51,0,5200,.006,2.6,1.2);yield*click(a,52,.003,2500,.012,1.3,1);yield*noise(a,55,t=>glide(5000,900,t/.24),.5,t=>.8*Math.min(1,t/.02)*Math.exp(-Math.max(0,t-.09)/.06),.02)}],
}
// The strongest are rounded off, so that no sound has to be turned down for one click, and the end is drawn to nothing.
function*finish(a,k){for(let i=0;i<a.length;i++){a[i]=PEAK*Math.tanh(a[i]*k/PEAK)*Math.min(1,(a.length-1-i)/240);if(i%(3*PIECE)===3*PIECE-1)yield}}
/** All sounds as plain numbers, a small piece with every step. into: where each is put when it is done. */
export function*pieces(into){for(const[name,[long,k,,make]]of Object.entries(SOUNDS)){const a=new Float32Array(Math.round(long*RATE));yield*make(a);yield*finish(a,k);into[name]=a;yield}}
// Made once for all matches of a page.
const made={},work=pieces(made)
/** One small piece of the work. For calm water only. Says whether all is done. */
export const prepare=()=>!!work.next().done

/** How loud the song is at a second of it, in dB as the sounds count it: the softest of the half seconds around, so that no sound stands alone where the song stops. */
export function loudness(bands,at){
  if(!bands?.length)return UNKNOWN
  const dB=v=>10**((v*100/255-100)/10),power=i=>{const b=bands[i];return b?dB(b[1])*4+dB(b[2])*188+dB(b[3])*427:1e-9},i=Math.floor(at*2)
  const loud=10*Math.log10(Math.min((power(i-2)+power(i-1)+power(i))/3,power(i),power(i+1))+1e-9)+1
  return Number.isFinite(loud)?Math.max(SOFT,Math.min(LOUDEST,loud)):UNKNOWN
}
/** How much the song covers where the clicks lie, in dB: its highest band (4 to 9 kHz), the louder of the half seconds they sound in. They are the one sound that must never be missed. */
export function room(bands,at){
  if(!bands?.length)return -75
  const dB=t=>(bands[Math.floor(t*2)]?.[3]??0)*100/255-100,loud=Math.max(dB(at),dB(at+COIL))
  return Number.isFinite(loud)?Math.max(-80,Math.min(FULL,loud)):-75
}
// Never softer than SOFT, never louder than LOUDEST: about one song in five goes past it for a moment, and there the sounds stay a little further under it, for louder they would be crushed by LIMIT. A song that nobody knows counts as a soft one.
// FULL: there the clicks alone reach nine tenths of LIMIT, so that it never bends them.
const SOFT=-46,LOUDEST=-18,FULL=-54.8,UNKNOWN=-36,FADE=.008,RINGS=1.2
// Whatever sounds at once, all of it together never goes above half of what the phone can play.
const LIMIT=Float32Array.of(-.5,-.5,0,.5,.5)

export function withSound(game,{context,volume,bands=()=>null}){
  const{view}=game
  // branch: ours on the page's machine, only while a match runs, with all that hangs on it. fading: the one before, for the moment in which it falls silent. sign: the clicks. act: what sounded last beside them.
  let branch=null,fading=null,loud=0,broken=false,sign=null,act=null
  const silent=f=>{if(!broken)try{f()}catch{broken=true;close(true)}},each=(...all)=>{for(const f of all)try{f()}catch{/* the others all the same */}}
  const heard=()=>{const v=volume();return v>0?Math.min(1,v):0}
  function open(){
    loud=heard();if(!loud)return;const ac=context();if(!ac||ac.state==="closed")return
    const copies={};for(const name in made){const b=copies[name]=ac.createBuffer(1,made[name].length,RATE);b.copyToChannel(made[name],0)}
    const limit=ac.createWaveShaper(),out=ac.createGain();branch={ac,copies,limit,out,live:new Set()};limit.curve=LIMIT;out.gain.value=loud;limit.connect(out);out.connect(ac.destination)
  }
  // Away from the machine first, so that it is silent whatever happens then.
  function drop(b){if(!b)return;if(fading===b)fading=null;each(()=>b.out.disconnect(),()=>b.limit.disconnect());for(const v of b.live)free(b,v)}
  function free(b,v){v.src.onended=null;b.live.delete(v);if(sign===v)sign=null;if(act===v)act=null;each(()=>v.src.stop(),()=>v.src.disconnect(),()=>v.own.disconnect())}
  /** now: silent at once. Else what sounds fades, and a clock takes the branch away, for a machine that falls asleep never says that a sound has ended. */
  function close(now=false){
    if(now)drop(fading);const b=branch;if(!b)return
    if(!now&&b.live.size&&b.ac.state==="running"){for(const v of b.live)cut(v);drop(fading);fading=b;setTimeout(drop,30,b)}else drop(b)
    branch=sign=act=null
  }
  function play(name,song){
    const{ac,copies,limit,live}=branch
    // A machine that rests would play it whenever it wakes.
    if(ac.state!=="running"||!copies[name])return null
    const b=branch,g=10**((song+SOUNDS[name][2])/20),v={src:ac.createBufferSource(),own:ac.createGain(),g,ends:false};live.add(v)
    v.src.buffer=copies[name];v.own.gain.value=g;v.src.connect(v.own);v.own.connect(limit);v.src.onended=()=>free(b,v);v.src.start();return v
  }
  // From one loudness to another without a click.
  const ramp=(gain,from,to)=>{const t=branch.ac.currentTime;gain.cancelScheduledValues(t);gain.setValueAtTime(from,t);gain.linearRampToValueAtTime(to,t+FADE);return t+FADE}
  function cut(v){if(v&&!v.ends){v.ends=true;v.src.stop(ramp(v.own.gain,v.g,0))}return null}
  // One sign and one sound beside it, and a new one ends the old: after a save that is robbed at once one hears the snap, not both.
  const acts=(name,song)=>{act=cut(act);act=play(name,song)}
  const aimed=()=>view.phase==="playing"&&view.heart.holder===0&&(view.swimmers[1].mode==="coil"||view.swimmers[2].mode==="coil")
  function sounds(radio){
    if(view.phase==="asking"||view.phase==="ready"){close();prepare();return}
    if(view.phase==="off"||view.phase==="over"&&view.over>RINGS){close();return}
    if(!branch)return
    const now=radio.playing?heard():0;if(!now)for(const v of branch.live)free(branch,v);if(now!==loud){ramp(branch.out.gain,loud,now);loud=now}
    if(!loud)return
    for(let j=0;j<view.count;j++){const{kind,who,from}=view.events[j]
      const name=from===0?kind==="strike"?"coil":kind==="leap"?"leap":kind==="theft"?"lost":null:who===0?kind==="save"?"save":kind==="theft"?"took":null:null
      if(!name)continue;const song=(name==="coil"?room:loudness)(bands(),radio.at)
      // Two who aim at once are one danger: the clicks go on, and each leap has its crack.
      if(name==="coil")sign??=play(name,song);else acts(name,song)}
    if(sign&&!aimed())sign=cut(sign)
  }
  const page=globalThis.document,hidden=()=>{if(page.hidden)close(true)}
  page?.addEventListener?.("visibilitychange",hidden)
  return Object.create(game,{
    begin:{value(...how){silent(()=>close());return game.begin(...how)}},
    touch:{value(letter,x,y,event){
      const took=game.touch(letter,x,y,event)
      if(took&&letter!=="m")silent(()=>{if(!branch)open();if(branch&&branch.ac.state!=="running")branch.ac.resume()?.catch(()=>{})})
      return took
    }},
    picture:{value(now,radio,shore){const v=game.picture(now,radio,shore);silent(()=>sounds(radio));return v}},
    stop:{value(){game.stop();silent(()=>close())}},
    /** For good: silent at once and for ever, the page is let go, then the game's own. */
    dispose:{value(){broken=true;each(()=>close(true),()=>page?.removeEventListener?.("visibilitychange",hidden));game.dispose?.()}},
  })
}
