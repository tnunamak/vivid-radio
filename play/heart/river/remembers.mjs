import{Math}from"../../kit/maths.mjs"
import{HZ,random,reaches,crossing,swing,falls}from"./rules.mjs"
// What the two rivals of an evening believe about this player: how often a strike makes them let go, 0 never to 1 always. One number, which both share and which goes from match to match.
// Whoever expects the line to be held strikes at the line. Whoever expects to be let go at strikes at the drop: into the open water, to where the heart falls. Both are strikes of the rules (rules.mjs, drops): the same coil, the same leap, the same price for a miss.
// For the drop it waits below the heart, and it takes the side to which the heart swings. From there the way is long, and it lies clearly elsewhere than the line.
// So no single habit wins: let go of a strike at the line, hold on under a strike at the drop. And the sign always says which of the two it is, for it points to the place.
// START: what they believe of somebody they do not know. RATE: how far one strike moves the belief. After four strikes against it a third of it is left.
export const START=.25,RATE=.25,LOW=.1,HIGH=.85
// They watch from this evening on; the evenings before it, and every match with a lesson, are played as if nobody remembered.
export const FROM=3
// Seconds. A rival that remembers winds up before it strikes: WIND before the coil of the rules begins, so .58 before the leap, and up to SURE longer the surer it is of you. GROWS: until the sign is whole.
// EASY: how much longer than that the first strike at the drop on the first evening shows itself. ANSWER: until when after the start of a strike letting go counts as an answer to it.
export const WIND=.25,SURE=.2,GROWS=.12,EASY=.25,ANSWER=.76
// A strike at the drop. FAR: how far off the drop must be. APART: the least angle, in degrees, between it and the line as the rival sees them; below LEAST, while its sign still grows, it gives the strike up. Once the sign is whole the strike comes, wherever the two places have moved. PATIENT: so long the rival waits for its moment.
// DEEP: how low it waits. CLEAR: when the angle falls below this while it winds up, it swims up towards the heart, RISES for each degree and HIGHEST at most, for from nearby the two places lie farther apart.
export const FAR=150,APART=45,LEAST=40,PATIENT=4,DEEP=556,CLEAR=60,RISES=6,HIGHEST=120
// Once in a match one rival fools the other, before the player's eyes: it breaks its strikes off until the other one holds on, and then it strikes in earnest. So whoever looks on sees what makes a thread tight. Nothing of it is played for show: it is what the player can do too, by the same rules and for the same prize.
// STUBBORN: after so many seconds without a feint it gives up. HELD: so long the other one must have had the heart. EARLY, SPAN: when in its coil it breaks off, as parts of the coil.
export const STUBBORN=40,HELD=.35,EARLY=.65,SPAN=.25
/** How many of its strikes at the player go to the drop. */
export const share=believes=>LOW+(HIGH-LOW)*believes
/** A belief as the phone keeps it and a recording holds it: in hundredths. Null for what is none. A recording without this number is played as if nobody remembered. */
export const kept=b=>typeof b==="number"&&b>=0&&b<=1?Math.round(b*100)/100:null
/** Which rules a match with a memory was played by. 2: the strike at the drop is a strike (rules.mjs, drops). 3: a rival counts the feints at it, for each swimmer apart, and after two it holds on (hands.mjs, GRIPS). 4: one count for all who strike at it, and the rivals can fool each other. Count up when anything here or there changes what such a match does. A match without a memory has no number, for nothing has changed in it.
 *  OLDEST: from this number on they can still be played, so that a recording is shown as it was. New matches always go by RULES. */
export const RULES=4,OLDEST=2
/** What a recording adds to its tune, {evening, teach}: nothing if nobody remembers. */
export const intoTune=(b,rules=RULES)=>b===null?{}:{believes:b,rules}
/** The belief a recorded match began with, null for none. One played by rules that are gone cannot be shown again, and says so. */
export function fromTune({believes,rules}={}){
  if(believes===undefined&&rules===undefined)return null
  if(!Number.isInteger(rules)||rules<OLDEST||rules>RULES||believes===null||kept(believes)!==believes)throw Error(`a match with a memory by rules ${rules}, and these are ${OLDEST} to ${RULES}`)
  return believes
}
/** What a new match starts with, asked at its first touch, when it is settled whether it is recorded: null means that nobody remembers.
 *  note: what the phone keeps. stamp: the number the phone has now (kit/consent.mjs) if this match is recorded, null if not. A recorded one knows only what was learnt in recorded ones under the same number.
 *  Otherwise they do not know the player there: what nobody was told of would come out, or two numbers could be seen to be one phone. */
export function startOf({evening,teach=0,stamp=null,note}){
  if(evening<FROM||teach)return null
  const b=kept(note?.believes);return b===null||stamp!==null&&note.stamp!==stamp?START:b
}
/** The phone's note. keep: its memory (kit/keep.mjs). stamp: the number under which the match was recorded, null if it was not, or not to its end. It is read at the start of a match and written at its end, and of two pages the one that writes later counts. */
export const noteIn=(keep,at="river-belief")=>({read:()=>keep.get(at),write:(believes,stamp=null)=>keep.set(at,{believes:kept(believes),stamp})})
/** The memory during one match. s: the match (match.mjs) before its first step. It takes the hands of both rivals: when one strikes, and whether it means it, is settled here from then on.
 *  The seed, the evening, the belief at its start and the rules decide everything, so a recording needs no more than those. */
export function remember(s,believes,rules=RULES){
  const r=random(s.seed*31+509),plans=[0,1,2].map(()=>({on:false,drop:false,phase:"",from:0,asked:0,wind:0,first:false,feint:0,x:0,y:0,px:0,py:0,side:1})),was=s.players.map(p=>p.strike),C=s.k.coil*HZ
  let b=believes,on=-1,opened=s.openings,seen=s.tick,easy=s.evening===FROM
  // Only with these does a match know strikes at the drop. Every other match stays what it was, to the last digit.
  for(const p of s.players){p.drop=0;p.from=-1;p.n=0}
  const learn=letGo=>{b+=((letGo?1:0)-b)*RATE;on=-1}
  // It goes by what the player did, and not by how the strike ended: a stolen heart was held on to.
  function saw(){
    if(seen===s.tick)return;seen=s.tick;const holds=s.heart.tower===0
    if(on>=0){
      // An opening takes the heart out of every hand. That says nothing about the player.
      if(s.openings>opened)on=-1
      else if(s.heart.tower<0)learn(true)
      else if(!holds||s.tick-on>ANSWER*HZ)learn(false)
    }
    for(let i=1;i<3;i++){const p=plans[i],at=s.players[i].strike;if(at>=0&&was[i]<0&&on<0){if(holds)on=s.tick;else if(s.players[i].drop&&s.players[i].from===0)learn(true)}was[i]=at}
    opened=s.openings
  }
  const toLine=(q,out)=>{const h=s.heart,p=s.players[h.tower],u=crossing(s);out.dx=p.x+u*(h.x-p.x)-q.x;out.dy=p.y+u*(h.y-p.y)-q.y},line={dx:0,dy:0}
  // Where the drop is, and where to wait for it.
  const post=p=>{const h=s.heart;falls(s,p.side,s.k.leap,p);p.px=h.x;p.py=DEEP}
  const apart=(q,p)=>{toLine(q,line);const x=p.x-q.x,y=p.y-q.y;return Math.abs(Math.atan2(line.dx*y-line.dy*x,line.dx*x+line.dy*y))*180/Math.PI}
  // Whoever lets the water carry it glides on for a sixth of a second.
  const swims=(q,p,out)=>{const x=p.px-q.x-q.vx/s.k.grip,y=p.py-q.y-q.vy/s.k.grip,d=Math.hypot(x,y);out.down=d>25;out.dx=out.down?x/d:0;out.dy=out.down?y/d:0}
  // It never lies in wait together with the other one, or nobody could say to which side the heart falls.
  const fits=(q,p)=>apart(q,p)>=APART&&Math.hypot(p.x-q.x,p.y-q.y)>=FAR&&!plans.some(o=>o!==p&&o.drop&&o.phase&&o.phase!=="waits")
  // The one who fools the other: nobody yet (0), rival 1 or 2, or it is over (-1). until: when it gives up.
  let sly=0,until=0
  const other=i=>hands[2-i]
  // It strikes whenever it can reach the line, but never while the player strikes too: that is the player's moment.
  function tries(i){
    const h=s.heart,q=s.players[i];if(sly>0&&s.tick>until)sly=-1
    return sly===i&&h.tower===3-i&&s.tick-h.since>HELD*HZ&&q.strike<0&&!q.tired&&!q.tumble&&s.players[0].strike<0&&(toLine(q,line),reaches(s,i,line.dx,line.dy))
  }
  // Whether a strike of rival i at the other one is a feint: when to break it off, 0 for never.
  function feints(i){
    if(rules<4||s.heart.tower!==3-i||sly&&sly!==i)return 0
    if(other(i).grips(i)){if(sly)sly=-1;return 0}
    sly=i;until=s.tick+STUBBORN*HZ;return Math.round(C*(EARLY+SPAN*r()))
  }
  // The rival's own hand still says where to swim and when to strike.
  function through(hand,i){
    const p=plans[i],out={down:false,dx:0,dy:0,strike:false},stop=()=>{if(p.first&&(p.phase==="waits"||p.phase==="wind"))easy=true;p.on=p.drop=p.first=false;p.phase=""}
    const wind=()=>{p.phase="wind";p.from=s.tick;p.wind=Math.round((WIND+SURE*Math.abs(2*b-1)+(p.first?EASY:0))*HZ)}
    return now=>{
      saw();const a=hand(now),q=s.players[i],h=s.heart,strikes=tries(i)||a.strike
      out.down=a.down;out.dx=a.dx;out.dy=a.dy;out.strike=false;out.drop=0
      if(q.strike>=0){
        p.phase="leap"
        if(p.feint&&h.tower===3-i&&q.strike>=p.feint&&q.strike<C){p.feint=0;out.down=out.strike=true;out.dx=q.x-q.ax;out.dy=q.y-q.ay;return out}
        if(!p.drop)return out
        p.x=q.ax;p.y=q.ay;return out
      }
      const mine=h.tower===0
      if(p.on&&(p.phase==="leap"||h.tower<0||p.drop&&!mine||h.tower===i||q.tumble||q.tired))stop()
      if(!p.on){
        // While one winds up for the easy one the other one waits.
        if(!strikes||plans.some(o=>o.on&&o.first))return out
        p.asked=s.tick;p.first=easy&&mine;p.drop=mine&&(r()<share(b)||p.first);p.on=true;p.feint=feints(i);if(p.first)easy=false
        if(p.drop)p.phase="waits";else wind()
      }
      if(p.drop){
        if(p.phase==="waits")p.side=swing(s)<0?-1:1
        post(p);if(p.phase!=="waits")p.py-=Math.max(0,Math.min(HIGHEST,(CLEAR-apart(q,p))*RISES));swims(q,p,out);if(p.phase==="waits"){if(fits(q,p))wind();else if(s.tick-p.asked>PATIENT*HZ)stop();return out}
        // From just before its sign is whole it lies in wait (rules.mjs, drops), and nothing but the loss of the heart ends that: a sign that is not kept would teach nobody anything.
        if(s.tick-p.from>=GROWS*HZ-3)out.drop=p.side;else if(apart(q,p)<LEAST){stop();return out}
        if(s.tick-p.from>=p.wind){p.phase="coil";out.strike=true}
        return out
      }
      if(s.tick-p.from<p.wind)return out
      // Now it strikes at the line where it is by now. If the line has swum out of reach meanwhile, nothing comes of it.
      toLine(q,out);if(!reaches(s,i,out.dx,out.dy)){stop();return out}
      p.phase="coil";out.down=out.strike=true;return out
    }
  }
  const hands=[...s.hands];hands.forEach((hand,n)=>{hand.wary=rules>2?rules:0;s.hands[n]=through(hand,n+1)})
  const signs=(p,i)=>p.on&&s.heart.tower>=0&&(!p.drop||s.heart.tower===0)&&(p.phase==="wind"||p.phase==="coil"||p.phase==="leap"&&s.players[i].strike>=0&&s.players[i].strike<C)
  return{
    /** The belief at the start and the rules, for the recording. */
    began:believes,rules,
    /** The belief now. */
    get believes(){saw();return b},
    /** For the picture: how much of rival i's sign is there, from 0, nothing, to 1 for a strike at the line, or to -1 for one at the drop. It ends when the leap begins, or when the strike is given up; one at the drop only while its sign grows. */
    tells(i){const p=plans[i];if(!signs(p,i))return 0;const t=Math.min(1,(s.tick-p.from+1)/(GROWS*HZ));return p.drop?-t:t},
    /** For the picture: whether rival i, when it has the heart, will hold on to it under the player's next strike. */
    holds:i=>hands[i-1].grips(0),
    /** For the picture: how many feints rival i has seen through by now, 0 to GRIPS, whether it has the heart or not. */
    fooled:i=>hands[i-1].fooled(0),
    /** The place in the picture that a strike at the drop is after, now. */
    drop:i=>plans[i]}
}
