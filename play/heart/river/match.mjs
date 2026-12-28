import{Math}from"../../kit/maths.mjs"
import{begin,step as swim,loose,HZ}from"./rules.mjs"
import{createHand,CAREER}from"./hands.mjs"
import{lessonOf,guide,pace,ASK,STRIKE,DONE,PATIENT,AGAIN}from"./first.mjs"
import{remember,intoTune,fromTune}from"./remembers.mjs"
// One whole match as the seed, the evening and one log decide it. The log holds the finger, and also what the song gave: a recording knows no song.
// Its rows are those of kit/tape.mjs: [tick, letter, x, y], places in the picture in tenths. d, m, u and c are the finger. w is the song: a beat, at the finger's last place
// because that is shortest to write, or one of these far outside the picture, with the size of the opening in hundredths as y.
const OPENS=-5000,LAST=-6000,GONE=-7000
// The finger drags from where it landed: this far for full speed. A swipe is this long within so many steps, and it is good for so many more.
export const SWIPE=45
const STICK=42,WITHIN=12,GOOD=18
// mercy: 1 if the first swipe somebody is asked for may be far off (first.mjs). Matches recorded before there was such a thing say nothing of it, and their state is as it was.
/** believes, rules: only of a match whose rivals remember the player (remembers.mjs). One by older rules is played by those, as far as they are still here; any other is refused. */
export function start(seed,{evening=1,teach=0,mercy=0,believes,rules}={}){
  const b=fromTune({believes,rules}),s=begin(seed,{},0);evening=Math.max(1,Math.min(CAREER.length,evening))
  Object.assign(s,{evening,teach,score:[0,0,0],winner:-1,league:3,over:false,left:0,lesson:lessonOf(teach),finger:{down:false,x:0,y:0,ox:0,oy:0,dx:0,dy:0,sx:0,sy:0,until:-1,xs:new Float64Array(WITHIN),ys:new Float64Array(WITHIN)}})
  if(mercy&&teach===1){s.mercy=1;s.eased=false;s.lesson.low=0;s.lesson.last=-1}
  // Not part of what a match is marked by: a hand is known by its seed.
  Object.defineProperty(s,"hands",{value:CAREER[evening-1].map((name,i)=>createHand(name,seed*31+(i+1)*77,i+1))});if(b!==null)recall(s,b,rules);return s
}
// Not part of the mark either: what they believed at the start is in the tune.
function recall(s,b,rules){Object.defineProperty(s,"memory",{value:remember(s,b,rules)})}
const event={beat:false,opening:null},me={down:false,dx:0,dy:0,strike:false},all=[me,null,null]
// Takes every move, and at most one press or lift in a step; what is left of due waits for the next.
function feel(s,due){
  const f=s.finger;let n=0,held=f.down
  while(n<due.length){const[letter,x,y]=due[n++]
    if(letter==="d"){f.down=held=true;f.x=f.ox=x;f.y=f.oy=y;f.dx=f.dy=0;f.until=-1;f.xs.fill(x);f.ys.fill(y);break}
    if(f.down){f.x=x;f.y=y;let u=(x-f.ox)/STICK,v=(y-f.oy)/STICK;const d=Math.hypot(u,v);if(d>1){u/=d;v/=d;f.ox=x-u*STICK;f.oy=y-v*STICK}f.dx=u;f.dy=v}
    if(letter!=="m"){f.down=false;break}}
  if(n){for(let j=n;j<due.length;j++)due[j-n]=due[j];due.length-=n}
  // A flick ends with a lift, so the step that lifts still looks at the way before it.
  const i=s.tick%WITHIN;if(held){const x=f.x-f.xs[i],y=f.y-f.ys[i];if(Math.hypot(x,y)>SWIPE){f.sx=x;f.sy=y;f.until=s.tick+GOOD;f.xs.fill(f.x);f.ys.fill(f.y)}else{f.xs[i]=f.x;f.ys[i]=f.y}}
  me.down=f.down;me.strike=f.until>=s.tick;me.dx=me.strike?f.sx:f.down?f.dx:0;me.dy=me.strike?f.sy:f.down?f.dy:0
}
/** One step. due: rows [letter, x, y] of now; the step takes them out. Returns what an opening gave, or null. */
export function step(s,due){
  if(s.over)return null
  let w=0,last=false,gone=false;event.beat=false;event.opening=null
  for(let j=0;j<due.length;j++){const r=due[j];if(r[0]!=="w")due[w++]=r;else if(r[1]===GONE)gone=true;else if(r[1]===OPENS||r[1]===LAST){event.opening=r[2]/100;last=r[1]===LAST}else event.beat=true}
  due.length=w;feel(s,due);all[1]=s.hands[0](s);all[2]=s.hands[1](s);guide(s,all)
  // The first strike goes on whatever the rest of a long swipe does: nobody has learned yet that a swipe back breaks it off.
  if(s.mercy){s.eased=s.lesson.at===ASK;if(s.lesson.at===STRIKE)me.strike=false}
  const o=swim(s,all,event),f=s.finger,q=s.score;if(!f.down||s.players[0].strike>=0)f.until=-1
  // What counts for good: all rings but those at stake.
  for(let i=0;i<3;i++)q[i]=s.flowers[i]+s.rings[i]-loose(s,i)
  if(last||gone){s.over=true;s.left=+gone;s.winner=q[0]>=q[1]&&q[0]>=q[2]?0:q[1]>=q[2]?1:2}
  return o
}
/** For the list of recorded games (next/games.mjs): how a match is told of, played again and seen again. */
export const recorded={name:"River",folder:"../heart/river",height:760,picture:"again.mjs",load:()=>import("./match.mjs"),says:({evening,teach}={})=>"on evening "+evening+(teach?", with lesson "+teach:""),tune:({s})=>({evening:s.evening,teach:s.teach,...s.mercy&&{mercy:1},...intoTune(s.memory?.began??null,s.memory?.rules)}),begin:(rules,seed,tune)=>{const s=rules.start(seed,tune);return{s,step:due=>rules.step(s,due)}}}

/** What the next match teaches. career: {evening, learned}, where learned is the last lesson somebody has finished. */
export const lessonFor=({evening,learned})=>learned<1?1:evening>2&&learned<2?2:0
/** Where somebody stands after a match. A win leads on to the next evening, one with twice as many as the second best over it to the one after. Who left early stays. */
export function after({learned},s){
  const[a,b,c]=s.score,best=Math.max(b,c,1);if(s.teach&&s.lesson.at===DONE)learned=Math.max(learned,s.teach)
  return{evening:s.left?s.evening:Math.min(CAREER.length,s.evening+(a>=2*best?2:s.winner===0?1:0)),learned}
}

const tenth=v=>Math.round(Math.max(-2000,Math.min(3000,v))*10)/10+0,STILL=.12,NOTHING={beats:new Set(),openings:new Map(),end:-1}
/** A match while somebody plays it, to a song. The match has a clock of its own, the picture's; beats and openings fall by the song's, which may jump, stop or become another song's.
 *  The song never waits for the match, which may be slower for a moment. beats, openings and end come from song.mjs; without them there is no song yet.
 *  tape: the log of a match that is to be seen again. It holds the finger and the song, so nothing else is heard then. How long time waited for a finger is not in it, so that is always a second. */
export function play({seed,evening,teach,believes,rules,tape=null,mercy=tape?0:1,...plan}){
  const s=start(seed,{evening,teach,mercy,believes,rules}),log=[],due=[],go=()=>step(s,due);let{beats,openings,end}={...NOTHING,...plan}
  // tick, time: the match's clock, in whole steps and exactly. song, place: the song's in the same way. part: how much of the next step has gone by. waits: how long time has waited for the finger, from waited on.
  let tick=0,time=0,song=0,place=0,part=0,still=0,waits=0,waited=0,beaten=-1e9,opened=0,beat=false,opens=null,last=false,given=-1,next=Infinity,x=0,y=0,moved=false,row=0
  const write=(letter,x,y)=>{log.push([s.tick,letter,x,y]);due.push([letter,x,y])},settle=()=>{if(moved){moved=false;write("m",x,y)}},open=t=>{opens=openings.get(t);last=t===end;given=t;seek()}
  // What the tape has for this step. Its next opening is so many steps of the match away.
  const comes=()=>{for(let i=row;i<tape.length&&tape[i][0]<=s.tick;i++){const[,letter,x]=tape[i];if(letter==="u"||letter==="c"||letter==="w"&&x<=OPENS)return true}return false}
  const feed=()=>{for(;row<tape.length&&tape[row][0]<=s.tick;row++){const r=tape[row];log.push(r);due.push(r.slice(1));if(r[1]==="w"){if(r[2]>OPENS)beaten=tick;else{opened=tick;next=-1}}}if(next<0)seek()}
  // The next opening after the song's place. An opening comes once, also when the sound goes back over it.
  const seek=()=>{next=Infinity;if(tape){for(let i=row;i<tape.length;i++){const[t,letter,x]=tape[i];if(letter==="w"&&x<=OPENS&&x>GONE){next=t;break}}}else for(const t of openings.keys())if(t>song&&t>given&&t<next)next=t}
  seek()
  return{s,log,tune:()=>recorded.tune({s}),
    /** From here on the rivals remember. Only before the first step, for only at the first touch is it settled what they may know. */
    recall(b){if(s.tick||s.memory)throw Error("this match has begun");recall(s,b)},
    /** The song's place, in steps. */
    get clock(){return song},
    /** How long the match has lasted, in steps of the clock: exactly, up to the step it is at, since the last beat, and since the last opening. */
    get time(){return time},get age(){return tick},get since(){return time-beaten},get open(){return time-opened},
    /** How far the song is from the next opening and from the last, in steps. */
    get next(){return next-(tape?s.tick:place)},get left(){return end-place},
    /** How much of the next step has gone by, 0 to 1: for a picture between two steps. */
    get between(){return Math.min(1,part+(still>0?0:(time-tick)*pace(s,waits)))},
    /** The finger: d, m, u or c, at a place in the picture. Of all its moves within one step only the last is felt, and written down. */
    send(letter,a,b){if(tape||s.over||letter==="m"&&!log.length)return;x=tenth(a);y=tenth(b);if(letter==="m"){moved=true;return}settle();write(letter,x,y)},
    /** The match goes on with other beats and openings from a place in a song on, in seconds; without any until the next song is known. */
    follow(plan,at=0){({beats,openings,end}=plan??NOTHING);song=Math.floor(at*HZ);place=at*HZ;given=-1;seek()},
    /** The sound is somewhere else in the same song. Beats that nobody heard do not count, but an opening is never lost. */
    jump(at){place=at*HZ;const to=Math.floor(place);while(next<=to)open(next);song=to;seek()},
    /** Time passes, seconds of it. now: where the song is then, if somebody knows it better. Nothing happens before the first touch. take: plays one step by calling what it is given. */
    run(secs,now=place/HZ+secs,take=play=>play()){
      if(!tape&&!log.length||s.over)return
      time+=secs*HZ;place=now*HZ
      // After a long pause the match goes on where it was, but the song has moved.
      const from=time-.1*HZ
      while(tick+1<=time&&!s.over){
        tick++;const here=tape?-1:place-(time-tick)+1e-6;while(song+1<=here){song++;if(beats.has(song)&&tick-beaten>HZ/4){beat=true;beaten=tick}if(song===next)open(song)}
        const v=pace(s,waits);if(v>=.1)waits=waited;else if(++waits>PATIENT)waited=PATIENT-AGAIN
        if(still>0)still--;else if(tick>from)part+=v
        // Time that waits for the finger waits no longer when it lifts.
        const lift=v<.1&&(tape?waits>HZ&&comes():due.some(r=>r[0]==="u"||r[0]==="c"))
        if(opens===null&&part<1&&!lift)continue
        part=Math.max(0,part-1);if(tape)feed();settle();if(beat){write("w",x,y);beat=false}if(opens!==null){write("w",last?LAST:OPENS,Math.round(opens*100));opens=null;opened=tick}
        // A robbery holds the picture for a moment.
        const cuts=s.cuts;take(go);if(s.cuts>cuts)still=Math.round(STILL*HZ)
      }
    },
    /** The match ends now: somebody taps it away, the page is hidden, the song is gone. */
    leave(){if(log.length&&!s.over){settle();write("w",GONE,0);go()}},
  }
}
// The first pictures of a match are the slow ones, because the phone has not met the rules yet. So it plays a match that nobody sees, a few steps at a time, while somebody still looks at the sea.
let cold=null,steps=0
/** Call it in pictures before a match, until it says true. It begins with one step a picture, for the very first ones take longest. */
export function warm(){
  if(steps>=2400)return true
  if(!cold){cold={s:start(5,{evening:7}),due:[["d",200,600]]};return false}
  for(let n=steps<10?1:steps<100?5:24;n>0;n--){steps++;if(steps%60===0)cold.due.push(["w",0,0]);if(steps%7===0)cold.due.push(["m",200+steps%90,600-steps%70]);step(cold.s,cold.due)}
  if(steps>=2400)cold=null;return false
}
