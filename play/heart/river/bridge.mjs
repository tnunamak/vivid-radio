import{HZ}from"./rules.mjs"
import{reader,planOf,matchFrom}from"./song.mjs"
import{play,after,lessonFor,warm}from"./match.mjs"
import{createView}from"./view.mjs"
// Between the running radio, the finger and whoever draws: a match to the song that is heard. It knows no page and no three.js, and a picture makes nothing new.
//
//   const bridge=createBridge({cuesFrom})             cuesFrom: public/sea/cues.js
//   bridge.begin({seed,evening,learned},water.match)  asks the sea for calm water, then waits for the first touch
//   bridge.picture(now,radio,t)                       as often as you like; now: the real clock in seconds, performance.now()/1000, and not one that rests with the picture; t: the sea's
//   bridge.touch("d"|"m"|"u"|"c",x,y,event)           the finger, in the picture of the rules, 400 wide and 760 high
//   bridge.stop()                                     at any moment, and twice does no harm
//   bridge.view                                       what to draw, always the same object
//
// radio: {id, rows, at, playing}: which recording, what the sea hears of it (null until it is known), the sound's own place in seconds, and whether it should be heard.
// Rows that are still those of the recording before, that are empty or that are broken count as not known yet.
// water.match: {ask({seconds,room}), ready, ends, give()}; ask says false if there is no more; ends is in the seconds of t. It is one loan: ask() while it runs only asks for longer, and one give() ends it, however often it was asked.
//
// The sound's place comes in jumps, on some phones only four times a second. So the heart runs on for up to AHEAD seconds until it comes. It follows it smoothly while it is less than NEAR off, and goes to it at once when it is farther.
// While the sound stalls the heart is silent, and the swimmers swim on; after QUIET seconds they wait too, and after GONE seconds the water is given back, whatever the match is doing. These seconds are real ones, also when the page slept.
// A match may run on into the next song, and what the radio knows of that one comes over the net: four or five seconds are nothing special, and the page itself gives up after ten. So long (UNKNOWN) the swimmers swim on without a beat, and only then the match ends.
// LEARNS: in a first match the heart opens no earlier. Otherwise it could open while time waits for somebody to let go, and they would see it leave although they held on. It waits for the next opening of the song, which stays as it is.
const NEAR=.12,AHEAD=.3,BACK=.35,FAR=1.5,QUIET=1,GONE=20,UNKNOWN=10,SHORE=4,LEARNS=18
export function createBridge({cuesFrom}){
  const shown=createView(),{view,show,take,stream}=shown
  let m=null,sea=null,room,career={evening:1,learned:0},plan=null,owner=null,last=null,t=0
  // The sound: heard is where the listener is in the song.
  let id,rows=null,song=null,read=null,found=null,was=-1,heard=0,quiet=0,unknown=0,closed=false,stale=null,whose
  const running=()=>view.phase==="playing"||view.phase==="held"
  function planned(){
    const at={age:m.time/HZ,open:m.open/HZ,calm:m.s.teach===1?LEARNS:0};plan=matchFrom(song,heard,at);m.follow(plan,heard);closed=false
    const seconds=m.left/HZ+SHORE;if(!sea||sea.ends>=t+seconds||sea.ask({seconds,room})!==false)return
    // The sea has no more: the match ends in the water that it has.
    at.most=sea.ends-t-SHORE;plan=matchFrom(song,heard,at);m.follow(plan,heard)
  }
  // The match ends with the next beat, as if the song had opened there: the calm water is running out, or nobody knows this song.
  function close(){
    closed=true;const from=heard*HZ;let end=Math.floor(from)+1;if(plan)for(const b of plan.beats)if(b>from){if(b<from+2*HZ)end=b;break}
    m.follow({beats:plan?.beats??new Set(),openings:new Map([[end,.6]]),end},heard)
  }
  function listen(dt,real,radio){
    const known=Number.isFinite(radio.at),at=known?radio.at:Math.max(0,was),{playing}=radio,moved=playing&&known&&at!==was;was=at;quiet=moved?0:quiet+real
    if(radio.id!==id){if(rows){stale=rows;whose=id}id=radio.id;rows=song=read=found=plan=null;heard=at;unknown=0;closed=false;if(running())m.follow(null,at)}
    else if(!moved)heard=playing?Math.max(heard,Math.min(heard+dt,at+AHEAD)):heard
    else{const off=at-heard-dt
      if(off>NEAR||off<-BACK){const far=Math.abs(off)>FAR;heard=at;if(running()){if(closed)close();else if(song&&far)planned();else m.jump(at)}}
      // A little too early: the heart waits for the sound, for it must not beat the same beat twice.
      else if(off>=-NEAR)heard+=Math.max(0,dt+off*Math.min(1,4*dt))}
    // A song is read in some pictures, for all at once would be seen. Before a match the choice of an end is only practice, so that the first touch is quick.
    const now=radio.rows?.length&&(radio.rows!==stale||id===whose)?radio.rows:null
    if(now!==rows){rows=now;read=rows?reader(rows,cuesFrom):null;found=null;if(!rows)song=null}
    else if(read){found=read();if(found)read=null}
    else if(found){song=planOf(found);found=null;if(running())planned();else matchFrom(song,heard)}
    unknown=song?0:quiet<QUIET?unknown+dt:unknown
  }
  const bridge={view,stream,
    /** The match itself, for whoever records it: {s, log, tune()}. */
    get match(){return m},
    /** Where the player stands: {evening, learned}. It moves on with the end of a match. */
    get career(){return career},
    begin({seed,evening=career.evening,learned=career.learned,room:free,seconds},water=null){
      if(sea&&sea!==water)bridge.stop();else if(running())m.leave()
      sea=water;room=free;career={evening,learned};m=play({seed,evening,teach:lessonFor(career)});plan=null;closed=false;owner=null;last=null;quiet=Math.min(quiet,QUIET);shown.follow(m)
      view.phase="asking";sea?.ask({seconds,room});show(0)
    },
    /** Says whether the match took it. One finger steers; another one beside it, and its lifting, count for nothing. event: a browser's PointerEvent, or anything with its pointerId and isPrimary. */
    touch(letter,x,y,event){
      const finger=event?.pointerId??1
      // The first finger on the glass is always a new one, even if nobody said that the last one has gone.
      if(letter==="d"){if(owner!==null&&owner!==finger&&!event?.isPrimary)return false;if(view.phase!=="ready"&&!running())return false;owner=finger}
      else{if(finger!==owner)return false;if(letter!=="m")owner=null}
      if(view.phase==="ready"){view.phase="playing";planned()}else if(!running())return false
      m.send(letter,x,y);return true
    },
    picture(now,radio,shore=now){
      const real=last===null?0:Math.max(0,now-last),dt=Math.min(.25,real);last=now;t=shore;view.count=0;listen(dt,real,radio);if(!m||view.phase==="off")return view
      if(quiet>GONE){bridge.stop();return view}
      const calm=warm()
      if(view.phase==="asking"||view.phase==="ready")view.phase=calm&&song&&quiet<QUIET&&(!sea||sea.ready)?"ready":"asking"
      else if(running()){
        view.phase=quiet>QUIET?"held":"playing"
        if(!closed&&(unknown>UNKNOWN||sea&&t>sea.ends-SHORE))close()
        if(view.phase==="playing")m.run(dt,heard,take)
        if(m.s.over){view.phase="over";shown.end();career=after(career,m.s)}
      }else view.over+=dt
      show(dt);return view
    },
    /** The match is over now, whatever it is doing, and the sea has its water back. */
    stop(){
      if(running()){m.leave();shown.end();career=after(career,m.s)}
      view.phase="off";view.count=0;owner=null;const water=sea;sea=null;water?.give()
    },
  }
  return bridge
}
