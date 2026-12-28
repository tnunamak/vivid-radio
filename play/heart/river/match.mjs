import{Math}from"../../kit/maths.mjs"
import{begin,step as swim,loose,HZ}from"./rules.mjs"
import{createHand,CAREER}from"./hands.mjs"
import{lessonOf,guide,pace,DONE}from"./first.mjs"
// One whole match as the seed, the evening and one log decide it. The log holds the finger, and also what the song gave: a recording knows no song.
// Its rows are those of kit/tape.mjs: [tick, letter, x, y], places in the picture in tenths. d, m, u and c are the finger. w is the song: a beat, at the finger's last place
// because that is shortest to write, or one of these far outside the picture, with the size of the opening in hundredths as y.
const OPENS=-5000,LAST=-6000,GONE=-7000
// The finger drags from where it landed: this far for full speed. A swipe is this long within so many steps, and it is good for so many more.
const STICK=42,SWIPE=45,WITHIN=12,GOOD=18
export function start(seed,{evening=1,teach=0}={}){
  const s=begin(seed,{},0);evening=Math.max(1,Math.min(CAREER.length,evening))
  Object.assign(s,{evening,teach,score:[0,0,0],winner:-1,league:3,over:false,left:0,lesson:lessonOf(teach),finger:{down:false,x:0,y:0,ox:0,oy:0,dx:0,dy:0,sx:0,sy:0,until:-1,xs:new Float64Array(WITHIN),ys:new Float64Array(WITHIN)}})
  // Not part of what a match is marked by: a hand is known by its seed.
  Object.defineProperty(s,"hands",{value:CAREER[evening-1].map((name,i)=>createHand(name,seed*31+(i+1)*77,i+1))});return s
}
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
  const o=swim(s,all,event),f=s.finger,q=s.score;if(!f.down||s.players[0].strike>=0)f.until=-1
  // What counts for good: all rings but those at stake.
  for(let i=0;i<3;i++)q[i]=s.flowers[i]+s.rings[i]-loose(s,i)
  if(last||gone){s.over=true;s.left=+gone;s.winner=q[0]>=q[1]&&q[0]>=q[2]?0:q[1]>=q[2]?1:2}
  return o
}
/** For the list of recorded games (next/games.mjs): how a match is played again. */
export const recorded={tune:({s})=>({evening:s.evening,teach:s.teach}),begin:(rules,seed,tune)=>{const s=rules.start(seed,tune);return{s,step:due=>rules.step(s,due)}}}

/** What the next match teaches. career: {evening, learned}, where learned is the last lesson somebody has finished. */
export const lessonFor=({evening,learned})=>learned<1?1:evening>2&&learned<2?2:0
/** Where somebody stands after a match. A win leads on to the next evening, one with twice as many as the second best over it to the one after. Who left early stays. */
export function after({learned},s){
  const[a,b,c]=s.score,best=Math.max(b,c,1);if(s.teach&&s.lesson.at===DONE)learned=Math.max(learned,s.teach)
  return{evening:s.left?s.evening:Math.min(CAREER.length,s.evening+(a>=2*best?2:s.winner===0?1:0)),learned}
}

const tenth=v=>Math.round(Math.max(-2000,Math.min(3000,v))*10)/10,STILL=.12
/** A match while somebody plays it, to a song. beats, openings and end come from song.mjs. The song never waits; the match may be slower for a moment, so the song's own clock says when a beat falls. */
export function play({seed,evening,teach,beats,openings,end}){
  const s=start(seed,{evening,teach}),log=[],due=[],go=()=>step(s,due);let song=0,beaten=-1e9,clock=0,part=0,still=0,beat=false,x=0,y=0
  const write=(letter,x,y)=>{log.push([s.tick,letter,x,y]);due.push([letter,x,y])}
  return{s,log,tune:()=>recorded.tune({s}),
    /** The song's place in this match, in steps. */
    get clock(){return song},
    /** Steps since the last beat of the song. */
    get since(){return song-beaten},
    /** The finger: d, m, u or c, at a place in the picture. */
    send(letter,a,b){if(s.over||letter==="m"&&!log.length)return;x=tenth(a);y=tenth(b);write(letter,x,y)},
    /** Time passes, seconds of it. now: the song's clock since the match began, if somebody knows it better. Nothing happens before the first touch. take: plays one step by calling what it is given. */
    run(secs,now=clock/HZ+secs,take=play=>play()){
      if(!log.length||s.over)return;clock=now*HZ
      // After a long pause the match goes on where it was, but the song has moved.
      const from=clock-.1*HZ
      while(song+1<=clock&&!s.over){
        song++;if(beats.has(song)){beat=true;beaten=song}const opening=openings.get(song)
        if(still>0)still--;else if(song>from)part+=pace(s)
        const lift=part<1&&pace(s)===0&&due.some(r=>r[0]==="u"||r[0]==="c")
        if(opening===undefined&&part<1&&!lift)continue
        part=Math.max(0,part-1);if(beat){write("w",x,y);beat=false}if(opening!==undefined)write("w",song===end?LAST:OPENS,Math.round(opening*100))
        // A robbery holds the picture for a moment.
        const cuts=s.cuts;take(go);if(s.cuts>cuts)still=Math.round(STILL*HZ)
      }
    },
    /** The match ends now: somebody taps it away, the page is hidden, the song is gone. */
    leave(){if(log.length&&!s.over){write("w",GONE,0);go()}},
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
