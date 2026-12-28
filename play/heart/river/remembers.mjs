import{HZ,random,coiled}from"./rules.mjs"
// What the two rivals of an evening believe about this player: how often a strike makes them let go, 0 never to 1 always. One number, which both share and which goes from match to match.
// Whoever expects to be let go at fakes; whoever expects the line to be held strikes. So no single habit wins, and the habit can be used to fool them.
// START: what they believe of somebody they do not know. RATE: how far one strike moves the belief. After four strikes against it a third of it is left.
export const START=.25,RATE=.25,LOW=.1,HIGH=.85
// They watch from this evening on; the evenings before it, and every match with a lesson, are played as if nobody remembered.
export const FROM=3
// Seconds after the start of a strike: from when its body tells a fake from a real one, and until when letting go counts as an answer to it.
export const SIGN=.05,ANSWER=.76
/** How many of its strikes a rival fakes. */
export const share=believes=>LOW+(HIGH-LOW)*believes
/** A belief as the phone keeps it and a recording holds it: in hundredths. Null for what is none. */
export const kept=b=>typeof b==="number"&&b>=0&&b<=1?Math.round(b*100)/100:null
/** What a match starts with: null means that nobody remembers, which is how every recording without this number is played. */
export const startOf=({evening,teach=0,believes})=>evening>=FROM&&!teach?kept(believes):null
/** The memory during one match. s: the match before its first step. The seed and the belief at its start decide everything here, so a recording needs no more than those. */
export function remember(s,believes){
  const r=random(s.seed*31+509),fake=[false,false,false];let b=believes,on=-1,was=s.players.map(p=>p.strike),opened=s.openings
  const learn=letGo=>{b+=((letGo?1:0)-b)*RATE;on=-1}
  return{
    /** The belief now. */
    get believes(){return b},
    /** For a rival's hand, asked once at the moment it strikes: 1 breaks this strike off, 0 goes through with it. */
    feint(i){fake[i]=r()<share(b);return fake[i]?1:0},
    /** For the picture: 1 while the body tells a real strike, -1 while it tells a fake, 0 while there is nothing to tell. */
    tells(i){return coiled(s,i)&&s.players[i].strike>=SIGN*HZ?fake[i]?-1:1:0},
    /** After every step. It goes by what the player did, and not by how the strike ended: a stolen heart was held on to. */
    saw(){
      const holds=s.heart.tower===0
      if(on>=0){
        // An opening takes the heart out of every hand. That says nothing about the player.
        if(s.openings>opened)on=-1
        else if(s.heart.tower<0)learn(true)
        else if(!holds||s.tick-on>ANSWER*HZ)learn(false)
      }
      for(let i=1;i<3;i++){const at=s.players[i].strike;if(at>=0&&was[i]<0&&holds&&on<0)on=s.tick;was[i]=at}
      opened=s.openings
    }}
}
