import{HZ,leaping,reaches,crossing,current,inside}from"./rules.mjs"
// What somebody learns, inside a match and by doing it: one thing at a time, when it is needed for the first time. Time slows down for it, or waits for the finger.
// teach 1, the first match: hold the heart, let go under a leap, strike. Whoever loses the heart too soon learns to strike first and to let go afterwards. teach 2, some evenings later: break one's own strike off.
export const HOLD=0,SAVE=1,CATCH=2,ASK=3,STRIKE=4,READY=10,BREAK=11,FALL=12,DONE=20
// at: what is being learned. n: steps since then. free: for how many steps nobody has held the heart, whatever the song did meanwhile. who: the rival it is about. tries: how often it went wrong. saves: how many strikes had been escaped before this one. kept, took: whether one has let go in time, and struck and got it.
export const lessonOf=teach=>({at:teach===1?HOLD:teach===2?READY:DONE,n:0,free:0,who:0,tries:0,saves:0,kept:false,took:false})
const to=(l,at,who=l.who)=>{l.at=at;l.n=0;l.who=who},FREEZE=.5,ALONE=2.5
// Nobody holds the heart: after so many seconds the words say it to a finger that is down too, and after so many a rival comes for it in a first match. Somebody holds it and wins nothing: after so many the first strike comes all the same.
const LOST=3,COMES=6,EMPTY=8,free=s=>s.heart.tower<0?(s.tick-s.heart.since)/HZ:0
/** For so many steps nothing happens and no ring comes: then the picture says what helps, in every match. */
export const STILL=4*HZ
/** For so long time waits for the finger, in steps, before it creeps on; and for so long when it has done so once. */
export const PATIENT=12*HZ,AGAIN=3*HZ
const off=a=>{a.down=false;a.dx=0;a.dy=0;a.strike=false}
// A rival that leaves the free heart alone for a while: it swims out of its way.
function shy(s,i,a){const p=s.players[i],x=p.x-s.heart.x,y=p.y-s.heart.y;off(a);if(x*x+y*y<150*150){a.down=true;a.dx=x>0?1:-1;a.dy=y>0?.4:-.4}}
const far=(s,i)=>{const x=s.players[i].x-s.heart.x,y=s.players[i].y-s.heart.y;return x*x+y*y}
// It comes for the free heart, slowly, so that one sees how it is done and may still be there first.
function fetch(s,i,a){const p=s.players[i],h=s.heart;p.tired=Math.max(p.tired,2);a.down=true;a.dx=h.x-p.x;a.dy=h.y-p.y;a.strike=false}
// A tower that holds on, whatever comes. It is tired: slow, and it only follows the bright current, so a first strike lands.
const calm=(s,i,a)=>{const p=s.players[i];p.tired=Math.max(p.tired,2);a.down=true;a.dx=(current(s,p.y-60)-p.x)*1.2;a.dy=p.y>300?-60:p.y<220?40:-10;a.strike=false}
const toLine=(s,i,a)=>{const h=s.heart,p=s.players[h.tower],q=s.players[i],u=crossing(s);a.down=true;a.dx=p.x+u*(h.x-p.x)-q.x;a.dy=p.y+u*(h.y-p.y)-q.y}
// In a lesson a leap follows the line, so it does what the words promise.
const home=(s,i)=>{const p=s.players[i];toLine(s,i,aim);const d=Math.sqrt(aim.dx*aim.dx+aim.dy*aim.dy)||1,more=1+40/d,left=Math.max(.04,s.k.coil+s.k.leap+.04-p.strike/HZ);p.vx=aim.dx*more/left;p.vy=aim.dy*more/left}
const busy=s=>s.players[1].strike>=0||s.players[2].strike>=0
// Changes what the two rivals are about to do, before the rules take the step. all: the three inputs.
export function guide(s,all){
  const l=s.lesson;if(l.at===DONE)return
  const h=s.heart,me=s.players[0],a=all[1],b=all[2];l.n++;l.free=h.tower<0?l.free+1:0
  if(l.at===HOLD){
    a.strike=b.strike=false
    // A rival has it: then striking is the next thing to learn.
    if(h.tower>0)to(l,CATCH)
    if(h.tower<0){shy(s,1,a);shy(s,2,b);if(l.free<COMES*HZ)l.who=0;else{l.who||=far(s,1)<=far(s,2)?1:2;fetch(s,l.who,all[l.who])}}
    // There is something to lose: now the first strike comes, from one who has some way to go.
    if(h.tower===0&&me.down&&all[0].down&&(h.loose>=(l.tries?3:10)||s.tick-h.since>EMPTY*HZ))for(let i=1;i<3;i++){const o=all[i];toLine(s,i,aim);if(aim.dx*aim.dx+aim.dy*aim.dy>80*80&&reaches(s,i,aim.dx,aim.dy)){o.down=o.strike=true;o.dx=aim.dx;o.dy=aim.dy;to(l,SAVE,i);l.saves=s.saves;break}}
  }else if(l.at===SAVE){
    a.strike=b.strike=false;const p=s.players[l.who]
    // Sometimes the heart is caught again in the very step in which it was saved.
    if(s.saves>l.saves||h.tower<0){if(s.saves>l.saves){l.kept=true;to(l,l.took?DONE:CATCH)}else{l.tries++;to(l,HOLD)}if(h.tower<0){shy(s,1,a);shy(s,2,b)}}
    else if(h.tower!==0||p.strike<0)to(l,HOLD)
    else if(leaping(s,l.who))home(s,l.who)
  }else if(l.at===CATCH){
    // One has struck and got it, with help or without.
    if(h.tower===0){l.took||=s.spark?.i===0;if(!l.kept)to(l,HOLD);else if(l.took)to(l,DONE);if(l.at!==CATCH)return}
    if(h.tower<0&&l.n<ALONE*HZ&&l.free<ALONE*HZ){shy(s,1,a);shy(s,2,b)}
    // A rival has it, and one could swipe at it now.
    if(h.tower>0&&h.loose>=3&&l.n>0&&!busy(s)&&!a.strike&&!b.strike&&s.tick-h.since>HZ/2){toLine(s,0,aim);if(reaches(s,0,aim.dx,aim.dy)&&!(s.mercy&&low(s,l)))to(l,ASK,h.tower)}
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
// Many flick straight up whatever they are told. So the words wait for a line that is not below, but not for ever: the third rival that could be asked about is, wherever its line is.
const low=(s,l)=>{if(aim.dy<=0)return false;if(l.last!==s.heart.since){l.last=s.heart.since;l.low++}return l.low<3}
/** How fast time goes, 1 as usual. At 0 it waits until the finger lets go; waits: for how many steps of the clock already. After a while time creeps on, and the strike lands. */
export function pace(s,waits=0){
  const l=s.lesson,k=s.k
  if(l.at===SAVE&&s.heart.tower===0){const v=s.players[l.who].strike/HZ;return v<k.coil?.45:v<k.coil+k.leap*FREEZE?.35:waits>PATIENT?.06:0}
  if(l.at===ASK)return .3
  if(l.at===BREAK){const v=s.players[0].strike/HZ;return v>k.coil*.35&&v<k.coil?.14:1}
  return 1
}
/** What the picture says now: at most three words, and what the finger beside them does. dx, dy: which way it swipes. line: the words mean the line of whoever holds the heart, so it is lit. */
// quiet: for how many steps nothing has happened.
export function says(s,out,quiet=0){
  const l=s.lesson,h=s.heart,p=s.players[0];out.text="";out.hand="";out.dx=0;out.dy=0;out.line=false
  if(l.at===HOLD){if(h.tower<0)lost(s,out,0);else if(!p.down)hold(out);else if(h.tower===0&&Math.abs(p.x-current(s,p.y))>s.k.lane+10)light(s,out)}
  else if(l.at===SAVE){if(leaping(s,l.who)){out.text="Let go!";out.hand="lift"}else if(l.tries){out.text="Wait …";out.hand="hold"}}
  else if(l.at===CATCH){if(h.tower<0)lost(s,out,.25)}
  else if(l.at===ASK&&h.tower===l.who)strike(s,out)
  else if(l.at===BREAK&&pace(s)<1){out.text="Swipe back!";out.hand="swipe";const x=p.x-p.ax,y=p.y-p.ay,d=Math.sqrt(x*x+y*y)||1;out.dx=x/d;out.dy=y/d}
  // This is only said; it changes nothing in the match.
  if(!out.text&&quiet>STILL){if(h.tower<0)lost(s,out,0);else if(h.tower===0){if(inside(s))hold(out);else light(s,out)}else{strike(s,out);if(!reaches(s,0,aim.dx,aim.dy)){out.text="Swim closer!";out.hand="drag"}}}
  return out
}
const hold=out=>{out.text="Hold on!";out.hand="hold"},light=(s,out)=>{const p=s.players[0];out.text="Into the light!";out.hand="drag";out.dx=current(s,p.y)>p.x?1:-1}
function strike(s,out){toLine(s,0,aim);out.text="Swipe at it!";out.hand="swipe";out.line=true;const d=Math.sqrt(aim.dx*aim.dx+aim.dy*aim.dy)||1;out.dx=aim.dx/d;out.dy=aim.dy/d}
function lost(s,out,after){
  const p=s.players[0],h=s.heart,t=free(s);if(t<=(p.down?LOST:after))return
  out.text="Catch it!";if(!p.down){out.hand="hold";return}
  const x=h.x-p.x,y=h.y-p.y,d=Math.sqrt(x*x+y*y)||1;out.hand="drag";out.dx=x/d;out.dy=y/d
}
