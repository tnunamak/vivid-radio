import{Math}from"../../kit/maths.mjs"
import{HZ,random,reaches,crossing}from"./rules.mjs"
// What the two rivals of an evening believe about this player: how often a strike makes them let go, 0 never to 1 always. One number, which both share and which goes from match to match.
// Whoever expects the line to be held strikes at the line. Whoever expects to be let go at strikes at the drop: it dashes to where the heart falls on its side of the line. That one is no strike of the rules: it swims there. The heart swings on after the sign, so let go of it falls to that side only about half of the time; hardly ever does it come back to me.
// So no single habit wins: let go of a strike at the line, hold on under a strike at the drop. And the sign always says which of the two it is, for it points to the place.
// START: what they believe of somebody they do not know. RATE: how far one strike moves the belief. After four strikes against it a third of it is left.
export const START=.25,RATE=.25,LOW=.1,HIGH=.85
// They watch from this evening on; the evenings before it, and every match with a lesson, are played as if nobody remembered.
export const FROM=3
// Seconds. A rival that remembers winds up before it strikes: WIND before the coil of the rules begins, so .58 before the leap, and up to SURE longer the surer it is of you. GROWS: until the sign is whole.
// EASY: how much longer than that the first strike at the drop on the first evening shows itself. ANSWER: until when after the start of a strike letting go counts as an answer to it.
export const WIND=.25,SURE=.2,GROWS=.12,EASY=.25,ANSWER=.76
// A strike at the drop. APART: the least angle, in degrees, between the two places as the rival sees them; below it the rival does not choose the drop. LEAST: when it falls below that during the sign, the rival gives the strike up. AWAY: from how high above the place it dashes. PATIENT: so many seconds it waits for a heart that swings its way. DASH, SPENT: how long it dashes at most, and how long it hangs there afterwards.
export const APART=50,LEAST=35,AWAY=105,PATIENT=1.2,DASH=.5,SPENT=.6
/** Where the heart would be a third of a second after letting go, into out. The rules throw it across its line (rules.mjs, step). side: 1 or -1, that way. */
export function fallsTo(px,py,hx,hy,side,out){
  const x=hx-px,y=hy-py,d=Math.hypot(x,y)||1,far=600*(1-Math.exp(-.56))/1.6*side;let a=hx+y/d*far
  if(a<10)a=10+(10-a)*.7;if(a>390)a=390-(a-390)*.7;out.x=a;out.y=Math.max(70,Math.min(545,hy-x/d*far));return out
}
/** To which side the heart swings round the one who tows it, and how fast: above 0 it would fall to the right. */
export const swing=s=>{const p=s.players[s.heart.tower],h=s.heart,x=h.x-p.x,y=h.y-p.y;return((h.vx-p.vx)*y-(h.vy-p.vy)*x)/(Math.hypot(x,y)||1)}
/** How many of its strikes at the player go to the drop. */
export const share=believes=>LOW+(HIGH-LOW)*believes
/** A belief as the phone keeps it and a recording holds it: in hundredths. Null for what is none. A recording without this number is played as if nobody remembered. */
export const kept=b=>typeof b==="number"&&b>=0&&b<=1?Math.round(b*100)/100:null
/** What a new match starts with, asked at its first touch, when it is settled whether it is recorded: null means that nobody remembers.
 *  note: what the phone keeps. told: is this match recorded? What was learnt in a match that was not never goes into one that is: there they do not know the player. */
export function startOf({evening,teach=0,told=false,note}){
  if(evening<FROM||teach)return null
  const b=kept(note?.believes);return b===null||told&&note.told!==true?START:b
}
/** The phone's note. keep: its memory (kit/keep.mjs). It is read at the start of a match and written at its end, and of two pages the one that writes later counts. */
export const noteIn=(keep,at="river-belief")=>({read:()=>keep.get(at),write:(believes,told)=>keep.set(at,{believes:kept(believes),told:told===true})})
/** The memory during one match. s: the match (match.mjs) before its first step. It takes the hands of both rivals: when one strikes, and whether it means it, is settled here from then on.
 *  The seed, the evening and the belief at its start decide everything, so a recording needs no more than those. */
export function remember(s,believes){
  const r=random(s.seed*31+509),plans=[0,1,2].map(()=>({on:false,drop:false,phase:"",from:0,wind:0,since:0,first:false,x:0,y:0,side:1})),was=s.players.map(p=>p.strike),C=s.k.coil*HZ
  let b=believes,on=-1,opened=s.openings,seen=s.tick,easy=s.evening===FROM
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
    for(let i=1;i<3;i++){const p=plans[i],at=p.phase==="coil"||p.phase==="dash"?s.tick-p.since:s.players[i].strike;if(at>=0&&was[i]<0&&holds&&on<0)on=s.tick;was[i]=at}
    opened=s.openings
  }
  const toLine=(q,out)=>{const h=s.heart,p=s.players[h.tower],u=crossing(s);out.dx=p.x+u*(h.x-p.x)-q.x;out.dy=p.y+u*(h.y-p.y)-q.y},line={dx:0,dy:0},to=(q,p,out)=>{const x=p.x-q.x,y=p.y-q.y,d=Math.hypot(x,y)||1;out.down=true;out.dx=x/d;out.dy=y/d;return d}
  const falls=p=>{const h=s.heart,q=s.players[h.tower];fallsTo(q.x,q.y,h.x,h.y,p.side,p)}
  // The heart swings to this rival's side, and from here the drop lies clearly elsewhere than the line.
  const apart=(q,p)=>{falls(p);toLine(q,line);const x=p.x-q.x,y=p.y-q.y;return Math.abs(Math.atan2(line.dx*y-line.dy*x,line.dx*x+line.dy*y))*180/Math.PI}
  function fits(q,p){
    const h=s.heart,me=s.players[h.tower];p.side=q.x<(me.x+h.x)/2?-1:1;return swing(s)*p.side>0&&apart(q,p)>=APART
  }
  // The rival's own hand still says where to swim and when to strike.
  function through(hand,i){
    const p=plans[i],out={down:false,dx:0,dy:0,strike:false},phase=name=>{p.phase=name;p.since=s.tick},stop=()=>{if(p.first&&p.phase==="wind")easy=true;p.on=p.drop=p.first=false;p.phase=""}
    const wind=()=>{phase("wind");p.from=s.tick;p.wind=Math.round((WIND+SURE*Math.abs(2*b-1)+(p.first?EASY:0))*HZ)}
    return now=>{
      saw();const a=hand(now),q=s.players[i],h=s.heart,strikes=a.strike
      out.down=a.down;out.dx=a.dx;out.dy=a.dy;out.strike=false
      if(q.strike>=0){p.phase="leap";return out}
      const mine=h.tower===0,gone=p.phase==="dash"||p.phase==="spent"
      if(p.on&&!gone&&(p.phase==="leap"||h.tower<0||p.drop&&!mine||h.tower===i||q.tumble||q.tired))stop()
      if(!p.on){
        // While one winds up for the easy one the other one waits.
        if(!strikes||plans.some(o=>o.on&&o.first))return out
        p.first=easy&&mine;p.drop=mine&&(r()<share(b)||p.first);p.on=true;if(p.first)easy=false
        if(p.drop)phase("waits");else wind()
      }
      if(p.phase==="waits"){if(fits(q,p))wind();else{if(s.tick-p.since>PATIENT*HZ){if(p.first)easy=true;stop()}return out}}
      if(p.drop){
        if(p.phase==="wind"||p.phase==="coil"){
          // It draws back above the place it is after, from where that and the line lie apart. The place follows the heart up to the dash, as the aim of a strike at the line does.
          if(apart(q,p)<LEAST){stop();return out}
          // Whoever lets the water carry it glides on for a sixth of a second.
          const x=p.x-q.x-q.vx/s.k.grip,y=Math.max(75,p.y-AWAY)-q.y-q.vy/s.k.grip,d=Math.hypot(x,y);out.down=d>25;out.dx=out.down?x/d:0;out.dy=out.down?y/d:0
          if(p.phase==="wind"&&s.tick-p.from>=p.wind)phase("coil");else if(p.phase==="coil"&&s.tick-p.since>=C)phase("dash")
        }
        if(p.phase==="dash"&&(to(q,p,out)<14||s.tick-p.since>DASH*HZ))phase("spent")
        if(p.phase==="spent"){if(h.tower<0||s.tick-p.since>SPENT*HZ){stop();out.down=a.down;out.dx=a.dx;out.dy=a.dy}else{out.down=false;out.dx=out.dy=0}}
        return out
      }
      if(s.tick-p.from<p.wind)return out
      // Now it strikes at the line where it is by now. If the line has swum out of reach meanwhile, nothing comes of it.
      toLine(q,out);if(!reaches(s,i,out.dx,out.dy)){stop();return out}
      p.phase="coil";out.down=out.strike=true;return out
    }
  }
  s.hands.forEach((hand,n)=>{s.hands[n]=through(hand,n+1)})
  const signs=(p,i)=>p.on&&s.heart.tower>=0&&(!p.drop||s.heart.tower===0)&&(p.phase==="wind"||p.phase==="coil"||p.phase==="leap"&&s.players[i].strike>=0&&s.players[i].strike<C)
  return{
    /** The belief now. */
    get believes(){saw();return b},
    /** For the picture: how much of rival i's sign is there, from 0, nothing, to 1 for a strike at the line, or to -1 for one at the drop. It ends when the leap or the dash begins, and it never lies. */
    tells(i){const p=plans[i];if(!signs(p,i))return 0;const t=Math.min(1,(s.tick-p.from+1)/(GROWS*HZ));return p.drop?-t:t},
    /** The place in the picture that a strike at the drop is after, now. */
    drop:i=>plans[i],
    /** For the picture: what rival i does in a strike at the drop: "wind", "coil", "dash", "spent", or "". */
    does:i=>plans[i].drop&&plans[i].phase!=="waits"?plans[i].phase:""}
}
