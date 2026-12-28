import test from "node:test"
import assert from "node:assert/strict"
import{HZ,leaping}from"./rules.mjs"
import{matchFrom}from"./song.mjs"
import{play,after}from"./match.mjs"
import{says,pace,DONE}from"./first.mjs"
import{createThumb}from"./thumb.mjs"
const song=matchFrom({secs:200,beats:Array.from({length:330},(_,i)=>1+i*.6),cues:[35,70,105].map(t=>({t,size:.7}))})
// The same thumb in many first matches. each(m, seconds) sees every picture, before(m) every step.
function first(seed,{teach=1,style="person",reads=.7,each=()=>{},before=()=>{}}={}){
  const m=play({seed,evening:teach===2?3:1,teach,...song}),th=createThumb(style,seed*7,{reads});m.send("d",200,660);for(let n=0;!m.s.over&&n<60*120;n++){th.look(m,1/60);m.run(1/60,undefined,go=>{th.step(m);before(m);return go()});each(m,n/60)}return m
}
const words=(seed,more)=>{const out=[];first(seed,{...more,each(m,t){const{text}=says(m.s,{});if(text&&text!==out.at(-1)?.[0]||!text&&out.at(-1)?.[0])out.push([text,t])}});return out.filter(w=>w[0])}
test("the first strike comes when there is something to lose, waits for the lift, and keeps the rings",()=>{
  for(let seed=1;seed<=12;seed++){let struck=null,saved=null;const m=first(seed,{style:"waits",before(m){const s=m.s;if(struck===null&&s.players.some((p,i)=>i&&p.strike>=0)){struck=s.heart.loose;assert.ok(struck>=10,`${struck} at stake`)}if(s.lesson.at===2&&saved===null)saved=[s.saves,s.cuts]}});assert.ok(struck!==null);assert.deepEqual(saved,[1,0])}
})
test("somebody who never lifts sees time stand still, until the song opens; nothing is lost",()=>{
  for(let seed=1;seed<=6;seed++){let still=0;const m=first(seed,{style:"greedy",reads:0,each(m,t){if(t<34&&pace(m.s)===0){still++;assert.equal(m.s.cuts,0);assert.equal(says(m.s,{}).text,"Let go!")}}});assert.ok(still>60*25);assert.equal(m.s.cuts,0);assert.ok(m.s.score[0]>0);assert.ok(m.s.over)}
})
test("the first strike of one's own lands, always; each thing is said until it is learned and then never again",()=>{
  let asked=0;for(const style of["person","waits"])for(let seed=1;seed<=25;seed++){let on=false,done=false;const m=first(seed,{style,before(m){const{at}=m.s.lesson;if(at===4)on=true;else if(on){on=false;if(m.s.heart.tower>=0){asked++;assert.equal(m.s.heart.tower,0,`${style} ${seed}`)}}},each(m){if(done)assert.equal(says(m.s,{}).text,"");done||=m.s.lesson.at===DONE}});assert.ok(done,`${style} ${seed}`);assert.equal(after({evening:1,learned:0},m.s).learned,1)}
  assert.ok(asked>=25,`${asked}`)
})
test("one thing at a time, in at most three words: let go first, then strike",()=>{
  let soon=0;for(let seed=1;seed<=20;seed++){const w=words(seed),texts=w.map(x=>x[0]);for(const t of texts)assert.ok(t.split(" ").length<=3,t);assert.equal(texts.filter(t=>t==="Let go!").length,1);const go=texts.indexOf("Let go!"),at=texts.indexOf("Swipe at it!");assert.ok(at<0||go<at);soon+=w[go][1]<9}
  assert.ok(soon>=18,`${soon}`)
})
test("the first feint: time slows in the first strike, a swipe back breaks it off and the rival lets go",()=>{
  for(let seed=1;seed<=15;seed++){let slow=0,fell=null;const m=first(seed,{teach:2,before(m){const s=m.s;if(s.lesson.at===12){fell??=[s.lesson.who,s.cuts];if(s.lesson.n>.3*HZ&&s.heart.tower===fell[0])assert.fail("held on")}},each(m){if(pace(m.s)<1){slow++;assert.equal(says(m.s,{}).text,"Swipe back!")}}});assert.ok(slow>10);assert.ok(fell,`${seed}`);assert.equal(m.s.lesson.at,DONE);assert.equal(after({evening:3,learned:1},m.s).learned,2)}
})
test("without a lesson time never slows and nothing is said",()=>{first(3,{teach:0,each(m){assert.equal(pace(m.s),1);assert.equal(says(m.s,{}).text,"")}})})
