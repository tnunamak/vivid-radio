import{HZ,leaping,reaches,crossing,current}from"./rules.mjs"
// What somebody learns, inside a match and by doing it: one thing at a time, when it is needed for the first time. Time slows down for it, or waits for the finger.
// teach 1, the first match: hold the heart, let go under a leap, strike. teach 2, some evenings later: break one's own strike off.
export const HOLD=0,SAVE=1,CATCH=2,ASK=3,STRIKE=4,READY=10,BREAK=11,FALL=12,DONE=20
// at: what is being learned. n: steps since then. who: the rival it is about. tries: how often it went wrong. saves: how many strikes had been escaped before this one.
export const lessonOf=teach=>({at:teach===1?HOLD:teach===2?READY:DONE,n:0,who:0,tries:0,saves:0})
const to=(l,at,who=l.who)=>{l.at=at;l.n=0;l.who=who},FREEZE=.5,ALONE=2.5
/** For so long time waits for the finger, in steps, before it creeps on; and for so long when it has done so once. */
export const PATIENT=12*HZ,AGAIN=3*HZ
const off=a=>{a.down=false;a.dx=0;a.dy=0;a.strike=false}
// A rival that leaves the free heart alone for a while: it swims out of its way.
function shy(s,i,a){const p=s.players[i],x=p.x-s.heart.x,y=p.y-s.heart.y;off(a);if(x*x+y*y<150*150){a.down=true;a.dx=x>0?1:-1;a.dy=y>0?.4:-.4}}
// A tower that holds on, whatever comes. It is tired: slow, and it only follows the bright current, so a first strike lands.
const calm=(s,i,a)=>{const p=s.players[i];p.tired=Math.max(p.tired,2);a.down=true;a.dx=(current(s,p.y-60)-p.x)*1.2;a.dy=p.y>300?-60:p.y<220?40:-10;a.strike=false}
const toLine=(s,i,a)=>{const h=s.heart,p=s.players[h.tower],q=s.players[i],u=crossing(s);a.down=true;a.dx=p.x+u*(h.x-p.x)-q.x;a.dy=p.y+u*(h.y-p.y)-q.y}
// In a lesson a leap follows the line, so it does what the words promise.
const home=(s,i)=>{const p=s.players[i];toLine(s,i,aim);const d=Math.sqrt(aim.dx*aim.dx+aim.dy*aim.dy)||1,more=1+40/d,left=Math.max(.04,s.k.coil+s.k.leap+.04-p.strike/HZ);p.vx=aim.dx*more/left;p.vy=aim.dy*more/left}
const busy=s=>s.players[1].strike>=0||s.players[2].strike>=0
// Changes what the two rivals are about to do, before the rules take the step. all: the three inputs.
export function guide(s,all){
  const l=s.lesson;if(l.at===DONE)return
  const h=s.heart,me=s.players[0],a=all[1],b=all[2];l.n++
  if(l.at===HOLD){
    a.strike=b.strike=false;if(h.tower<0){shy(s,1,a);shy(s,2,b)}
    // There is something to lose: now the first strike comes, from one who has some way to go.
    if(h.tower===0&&me.down&&all[0].down&&h.loose>=(l.tries?3:10))for(let i=1;i<3;i++){const o=all[i];toLine(s,i,o);if(o.dx*o.dx+o.dy*o.dy>80*80&&reaches(s,i,o.dx,o.dy)){o.strike=true;to(l,SAVE,i);l.saves=s.saves;break}}
  }else if(l.at===SAVE){
    a.strike=b.strike=false;const p=s.players[l.who]
    // Sometimes the heart is caught again in the very step in which it was saved.
    if(s.saves>l.saves||h.tower<0){if(s.saves>l.saves)to(l,CATCH);else{l.tries++;to(l,HOLD)}if(h.tower<0){shy(s,1,a);shy(s,2,b)}}
    else if(h.tower!==0||p.strike<0)to(l,HOLD)
    else if(leaping(s,l.who))home(s,l.who)
  }else if(l.at===CATCH){
    // One has struck and got it, with help or without.
    if(h.tower===0&&s.spark?.i===0){to(l,DONE);return}
    if(h.tower<0&&l.n<ALONE*HZ){shy(s,1,a);shy(s,2,b)}
    // A rival has it, and one could swipe at it now.
    if(h.tower>0&&h.loose>=3&&l.n>0&&!busy(s)&&!a.strike&&!b.strike&&s.tick-h.since>HZ/2){toLine(s,0,aim);if(reaches(s,0,aim.dx,aim.dy))to(l,ASK,h.tower)}
  }
  if(l.at===ASK||l.at===STRIKE){
    a.strike=b.strike=false
    if(h.tower!==l.who)to(l,CATCH)
    else{calm(s,l.who,all[l.who])
      if(l.at===ASK&&me.strike>=0)to(l,STRIKE)
      else if(l.at===STRIKE&&leaping(s,0))home(s,0)
      else if(l.at===STRIKE&&me.strike<0&&l.n>2)to(l,CATCH)
      // Nobody has to. The match goes on, and it asks again some seconds later.
      else if(l.at===ASK&&l.n>.9*HZ){to(l,CATCH);l.n=-5*HZ}}
  }else if(l.at===READY){if(me.strike>=0&&h.tower>0&&!busy(s))to(l,BREAK,h.tower)
  }
  if(l.at===BREAK){
    a.strike=b.strike=false
    if(me.tired&&h.tower===l.who)to(l,FALL)
    else if(h.tower!==l.who||me.strike<0){l.tries++;to(l,l.tries<4?READY:DONE)}
    else calm(s,l.who,all[l.who])
  }
  // The rival falls for it: it lets go, although no leap comes.
  if(l.at===FALL){a.strike=b.strike=false;if(l.n<.15*HZ)calm(s,l.who,all[l.who]);else if(h.tower===l.who)off(all[l.who]);else{shy(s,1,a);shy(s,2,b)}if(l.n>1.8*HZ||h.tower===0)to(l,DONE)}
}
const aim={dx:0,dy:0}
/** How fast time goes, 1 as usual. At 0 it waits until the finger lets go; waits: for how many steps of the clock already. After a while time creeps on, and the strike lands. */
export function pace(s,waits=0){
  const l=s.lesson,k=s.k
  if(l.at===SAVE&&s.heart.tower===0){const v=s.players[l.who].strike/HZ;return v<k.coil?.45:v<k.coil+k.leap*FREEZE?.35:waits>PATIENT?.06:0}
  if(l.at===ASK)return .3
  if(l.at===BREAK){const v=s.players[0].strike/HZ;return v>k.coil*.35&&v<k.coil?.14:1}
  return 1
}
/** What the picture says now: at most three words, and what the finger beside them does. dx, dy: which way it swipes. */
export function says(s,out){
  const l=s.lesson,h=s.heart,p=s.players[0];out.text="";out.hand="";out.dx=0;out.dy=0
  if(l.at===HOLD){if(!p.down){out.text=h.tower===0?"Hold on!":"Catch it!";out.hand="hold"}else if(h.tower===0&&Math.abs(p.x-current(s,p.y))>s.k.lane+10){out.text="Into the light!";out.hand="drag";out.dx=current(s,p.y)>p.x?1:-1}}
  else if(l.at===SAVE){if(leaping(s,l.who)){out.text="Let go!";out.hand="lift"}else if(l.tries){out.text="Wait …";out.hand="hold"}}
  else if(l.at===CATCH){if(h.tower<0&&!p.down&&l.n>.25*HZ){out.text="Catch it!";out.hand="hold"}}
  else if(l.at===ASK&&h.tower===l.who){toLine(s,0,aim);out.text="Swipe at it!";out.hand="swipe";const d=Math.sqrt(aim.dx*aim.dx+aim.dy*aim.dy)||1;out.dx=aim.dx/d;out.dy=aim.dy/d}
  else if(l.at===BREAK&&pace(s)<1){out.text="Swipe back!";out.hand="swipe";const x=p.x-p.ax,y=p.y-p.ay,d=Math.sqrt(x*x+y*y)||1;out.dx=x/d;out.dy=y/d}
  return out
}
