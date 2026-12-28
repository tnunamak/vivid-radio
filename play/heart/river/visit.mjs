import{keep}from"../../kit/keep.mjs"
import{consentOf,words}from"../../kit/consent.mjs"
import{saved,whole}from"../../kit/progress.mjs"
import{createDesk}from"../../next/desk.mjs"
import{GAMES}from"../../next/games.mjs"
import{CAREER}from"./hands.mjs"
import{recorded}from"./match.mjs"
import{createBridge}from"./bridge.mjs"
import{startOf,noteIn}from"./remembers.mjs"
// Somebody plays in the page of the radio. This stands before the bridge and has its calls, and adds what the page of the games does for the others:
// it remembers where the player stands, records the matches, and says so beforehand, with the switch. The recorder, the switch and the phone's memory are those of that page, and what is chosen here holds there.
//
//   const visit=createVisit({cuesFrom,line})   line: an empty element over the water, which gets a sentence and a button and is hidden while a match runs
//                                              readable: ()=>is what stands over the water to be seen at all? The page may look for calm water before anybody sees a match
//                                              sound: {context,volume} as for withSound (sound.mjs), so that a recording says whether the match could be heard; nothing if it has no sounds
//                                              station: ()=>which station is heard: "" for what everybody can hear, a name for a listener's own, null if nobody knows
//                                              remembers: true if the rivals of later evenings remember the player from match to match (remembers.mjs); off until the page draws their sign
//   visit.memory                               the memory of the match that runs, for that sign, or null
//   visit.begin({room,seconds},water.match)    somebody enters, or wants another match, for which the page asks for so much calm water
//   visit.touch, picture, stop, view, stream   as on the bridge
//   visit.unread                               seconds the line must still stand before the first match of a visit would be recorded; 0 for later ones, and if nothing is recorded anyway. The page makes the way in last so long
//
// Nothing is recorded that nobody was told of: a match counts only if the line could be read for READS seconds before its first touch. Before that the recorder begins nothing: whoever plays at once, or leaves again, leaves no trace.
// A recording holds the song's beats, so it tells which song was heard. A song made for one listener points to them, so on their own station nothing is recorded before they say yes (consent.mjs, own).
const READS=3
/** What the phone remembers. All of it only grows, so of two answers the greater holds. best: the most rings in one whole match. */
export const read=it=>({evening:whole(it?.evening,1,CAREER.length,1),learned:whole(it?.learned,0,2,0),best:whole(it?.best,0,9999,0)}),both=(a,b)=>({evening:Math.max(a.evening,b.evening),learned:Math.max(a.learned,b.learned),best:Math.max(a.best,b.best)})
GAMES.river??=recorded
// As on the page of the games (next/page.mjs).
const HERE=new URL("../../",import.meta.url)
const browser=()=>import("../../kit/recorder.mjs").then(({createRecorder})=>hears=>createRecorder({...hears,keep,shelf:(()=>{try{return localStorage}catch{return null}})(),
  rules:fetch(new URL("stamp.json",HERE),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(q=>q?.rules,()=>null),
  about:()=>({page:"next",sea:true,w:innerWidth,h:innerHeight,ratio:Math.round((devicePixelRatio||1)*100)/100,touch:navigator.maxTouchPoints>0,installed:matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,calm:matchMedia("(prefers-reduced-motion: reduce)").matches}),
  post:(text,late,signal)=>{const to=new URL("api/trace"+(late?"?late":""),HERE).href;return fetch(to,{method:"POST",headers:{"content-type":"application/json"},body:text,keepalive:text.length<6e4,credentials:"omit",referrerPolicy:"no-referrer",signal}).then(r=>r.status)}}))
/** load: gives a function that makes the recorder, which gets how to ask about the sound. */
export function createVisit({cuesFrom,line=null,sound=null,readable=()=>true,station=()=>null,remembers=false,load=browser}){
  const bridge=createBridge({cuesFrom}),{view}=bridge,consent=consentOf(keep),memory=saved("river",1,read,both),note=noteIn(keep),desk=createDesk({keep}),page=()=>bridge.match
  const waits=()=>view.phase==="asking"||view.phase==="ready",runs=()=>view.phase==="playing"||view.phase==="held"
  // make, recorder: how to make one, and the one there is. joined: it hears of this match. seen: how long the line could be read.
  let make=null,asked=false,later=false,failed=false,recorder=null,joined=false,refused=false,at=null,stamp=null,career=read(),water=null,room,long,last=null,seen=0,text=null,button=null,touched=null
  // The sound as the recorder asks for it. It only looks: the machine is the one that the sounds have opened at the last touch, and none is ever asked for before.
  let machine=null,plays=false,into=0,noted=null
  const muted=()=>!!sound&&!(sound.volume()>0),hears={muted,may:()=>may()&&joined,sound:()=>[plays?machine?.state??"none":"paused",machine?.currentTime??0]}
  // By itself the recorder looks every few seconds. How a match begins and each change of that it is told at once; a phone needs a moment to wake its sound.
  function listen(dt){
    if((into+=dt)<.5||!joined)return;const state=muted()?"muted":hears.sound()[0];if(state!==noted){noted=state;recorder.listen()}
  }
  const personal=()=>at!=="",may=()=>!personal()||consent.own,join=()=>{if(recorder&&!joined&&!refused&&seen>=READS&&may()){joined=true;desk.join(recorder)}}
  // From now on this match is not told of.
  function part(){if(joined&&runs())recorder.cease();joined=false;desk.part();if(runs())refused=true}
  // Which station is heard now, before the match hears its song. Another one ends the recording of a match, and the line may say something else there, so it is read anew.
  function where(){const now=station();if(now!==at){at=now;seen=0;if(runs())part()}if(!may())part();else join()}
  function say(){
    const[now,label]=words(consent,personal());if(text.textContent===now)return
    text.textContent=now;button.textContent=label;seen=0
  }
  function tell(dt){
    if(!line)return;const on=(waits()||view.phase==="over")&&readable()
    if(on&&make&&!recorder&&may())try{recorder=make(hears)}catch{make=null;failed=true}
    // The time before it was there does not count, nor does a long picture, in which nobody could read.
    const shows=on&&!!(recorder||make&&!may());if(!shows||line.hidden)seen=0;else seen+=Math.min(.25,dt)
    if(line.hidden===shows)line.hidden=!shows;if(shows)say();join()
  }
  // Recording was switched, here or on another page. What was won in private is seen in private only, so the match that waits may be another one now. Says whether it is.
  function switched(){
    if(!waits()||consent.stamp()===stamp)return false
    desk.look(page());stamp=consent.stamp();const was=career;career=memory.load();if(career.evening===was.evening&&career.learned===was.learned)return false
    bridge.begin({seed:page().s.seed,...career,room,seconds:long},water);desk.look(page());return true
  }
  function flip(){const what=button.textContent,on=what!=="Turn off";desk.look(page());if(what==="Record them")consent.allow();else(recorder??consent).turn(on);desk.look(page());switched();where();tell(0);say();if(on)seen=READS}
  // A busy phone may lift the finger and never send the click, so the lift counts, and the click only if no finger was there before it.
  function furnish(){
    text=document.createElement("span");button=document.createElement("button");button.type="button";line.replaceChildren(text,button);line.hidden=true
    let down=null,lifted=-1e9;const on=(type,f)=>button.addEventListener(type,e=>{e.stopPropagation();f(e)})
    on("pointerdown",e=>{down=e.pointerId});on("pointermove",()=>{});on("pointercancel",()=>{down=null});on("pointerup",e=>{if(down!==e.pointerId)return;down=null;lifted=e.timeStamp;flip()});on("click",e=>{if(!(e.detail>0&&e.timeStamp-lifted<3000))flip()})
  }
  // Is this match recorded, from its first touch until now? It must hold at both ends: what is learnt after a recording has ended, or after somebody has turned it off, never goes into a recorded match.
  const told=()=>joined&&consent.good(touched)&&station()===at&&may()
  function recall(){touched=consent.stamp();if(!remembers)return;const m=page(),b=startOf({evening:m.s.evening,teach:m.s.teach,stamp:told()?touched:null,note:note.read()});if(b!==null)m.recall(b)}
  function settle(){const{s}=page();if(s.memory)note.write(s.memory.believes,told()?touched:null);career=memory.save(both(memory.latest(),{...bridge.career,best:s.left?0:s.score[0]}))}
  function left(){if(!desk.game)return;desk.home(page());recorder?.flush();joined=false;desk.part();tell(0)}
  const visit={view,stream:bridge.stream,
    /** The match itself: {s, log, tune()}. */
    get match(){return bridge.match},
    get memory(){return runs()?page().s.memory??null:null},
    /** Where the player stands: {evening, learned, best}. */
    get career(){return career},
    get unread(){return !line||later||failed||!waits()||!consent.on||!may()?0:Math.max(0,READS-seen)},
    begin({room:free,seconds,seed=crypto.getRandomValues(new Uint32Array(1))[0]>>>1}={},sea=null){
      if(runs())visit.stop();water=sea;room=free;long=seconds;later=!!desk.game;stamp=consent.stamp();career=memory.load();at=station();bridge.begin({seed,...career,room,seconds},water)
      if(line&&!asked){asked=true;furnish();load().then(it=>{make=it},()=>{failed=true})}
      // The recorder comes only when the line was read, and hears then what this visit has been so far. The match before, which may be one that is not told of, is gone by then.
      desk.look(page());refused=joined=false;machine=null;desk.wait();if(may())join();else part();if(!desk.game){desk.open("river",page());desk.look(page())}
    },
    touch(letter,x,y,event){
      where();if(switched())return false
      const first=letter==="d"&&view.phase==="ready";if(!bridge.touch(letter,x,y,event))return false
      if(letter==="d"&&!machine&&!muted())machine=sound?.context()??null // as the sounds do: they open at a touch and only if they can be heard then
      if(first){into=0;noted=null;if(!joined||seen<READS){refused=true;joined=false;desk.part()}else keep.set("notice",true);recall();desk.look(page());tell(0)}
      return true
    },
    picture(now,radio,shore=now){
      const dt=last===null?0:Math.max(0,now-last);last=now;if(!desk.game)return bridge.picture(now,radio,shore)
      where();switched();plays=radio.playing;const was=runs();bridge.picture(now,radio,shore);if(was&&!runs())settle()
      if(view.phase==="off")left();else{desk.look(page(),dt*1000);tell(dt);if(runs())listen(dt)}
      return view
    },
    stop(){const was=runs();bridge.stop();if(was)settle();left()},
    /** The page is done with it for good. */
    dispose(){try{visit.stop()}finally{for(const[on,name,f]of ears)on?.removeEventListener?.(name,f)}},
  }
  // A hidden page ends the visit, and every picture of a visit asks the phone what holds now. After a visit something may still be on its way, so news of a switch elsewhere is heard, as on the page of the games. Outside of a visit the page of the radio tells nothing, and its own faults are not the game's.
  const ears=[],hear=(on,name,f)=>{if(!on?.addEventListener)return;on.addEventListener(name,f);ears.push([on,name,f])}
  const agree=()=>{const look=()=>{if(desk.game)desk.look(page())};look();recorder?.turn(null,true);look()};hear(globalThis,"storage",agree);hear(globalThis,"pageshow",agree);hear(globalThis,"pagehide",()=>visit.stop());hear(globalThis,"error",e=>{if(desk.game&&joined&&e.filename?.startsWith(HERE.href))recorder?.fault(e.message,(e.filename??"").split("/").pop()+":"+e.lineno)})
  hear(globalThis.document,"visibilitychange",()=>{if(document.hidden)visit.stop()})
  return visit
}
