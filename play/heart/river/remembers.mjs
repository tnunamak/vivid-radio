import{HZ,random,reaches,crossing}from"./rules.mjs"
// What the two rivals of an evening believe about this player: how often a strike makes them let go, 0 never to 1 always. One number, which both share and which goes from match to match.
// Whoever expects to be let go at fakes; whoever expects the line to be held strikes. So no single habit wins, and the habit can be used to fool them.
// START: what they believe of somebody they do not know. RATE: how far one strike moves the belief. After four strikes against it a third of it is left.
export const START=.25,RATE=.25,LOW=.1,HIGH=.85
// They watch from this evening on; the evenings before it, and every match with a lesson, are played as if nobody remembered.
export const FROM=3
// Seconds. A rival that remembers winds up before it strikes, and its body tells from then on what it will be: WIND before the strike begins, so .58 before the leap. GROWS: until the body tells it in full.
// EASY: how long it winds up for the first fake of the first evening, which is there to be seen through. ANSWER: until when after the start of a strike letting go counts as an answer to it.
export const WIND=.25,GROWS=.36,EASY=.5,ANSWER=.76
/** How many of its strikes a rival fakes. */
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
  const r=random(s.seed*31+509),plans=[0,1,2].map(()=>({on:false,fake:false,from:0,wind:0,breaks:0,struck:false,first:false})),was=s.players.map(p=>p.strike)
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
    for(let i=1;i<3;i++){const at=s.players[i].strike;if(at>=0&&was[i]<0&&holds&&on<0)on=s.tick;was[i]=at}
    opened=s.openings
  }
  const toLine=(q,out)=>{const h=s.heart,p=s.players[h.tower],u=crossing(s);out.dx=p.x+u*(h.x-p.x)-q.x;out.dy=p.y+u*(h.y-p.y)-q.y}
  // The rival's own hand still says where to swim and when to strike.
  function through(hand,i){
    const p=plans[i],out={down:false,dx:0,dy:0,strike:false},drop=()=>{p.on=false;if(p.first&&!p.struck)easy=true}
    return now=>{
      saw();const a=hand(now),q=s.players[i],h=s.heart,strikes=a.strike
      out.down=a.down;out.dx=a.dx;out.dy=a.dy;out.strike=false
      if(q.strike>=0){
        if(p.fake&&q.strike>=p.breaks&&q.strike<s.k.coil*HZ){out.down=out.strike=true;out.dx=q.x-q.ax;out.dy=q.y-q.ay}
        return out
      }
      if(p.on&&(p.struck||h.tower<0||p.first&&h.tower>0||h.tower===i||q.tumble||q.tired))drop()
      if(!p.on){
        // While one winds up for the easy fake the other one waits.
        if(!strikes||plans.some(o=>o.on&&o.first))return out
        const first=easy&&h.tower===0;p.on=true;p.struck=false;p.from=s.tick;if(first)easy=false;p.wind=Math.round((first?EASY:WIND)*HZ);p.first=first;p.fake=r()<share(b)||first;p.breaks=Math.round(s.k.coil*HZ*(.65+.3*r()))
      }
      if(s.tick-p.from<p.wind)return out
      // Now it strikes at the line where it is by now. If the line has swum out of reach meanwhile, nothing comes of it.
      toLine(q,out);if(!reaches(s,i,out.dx,out.dy)){drop();return out}
      p.struck=out.down=out.strike=true;return out
    }
  }
  s.hands.forEach((hand,n)=>{s.hands[n]=through(hand,n+1)})
  return{
    /** The belief now. */
    get believes(){saw();return b},
    /** For the picture: what the body of rival i tells, from 0, nothing, to 1, a strike that it means, or -1, a fake. It grows, and it never lies. */
    tells(i){const p=plans[i],k=s.players[i].strike;if(!p.on||k>=s.k.coil*HZ||p.struck&&k<0)return 0;const t=Math.min(1,(s.tick-p.from)/(GROWS*HZ));return p.fake?-t:t}}
}
