import test from "node:test"
import assert from "node:assert/strict"
import{HZ,leaping,crossing}from"./rules.mjs"
import{mark}from"../../kit/session.mjs"
import{planOf,matchFrom}from"./song.mjs"
import{play,after}from"./match.mjs"
import{says,pace,guide,ASK,DONE,STILL}from"./first.mjs"
import{createThumb}from"./thumb.mjs"
import{createView}from"./view.mjs"
// It opens for the first time when the first lesson is long over.
const song=matchFrom(planOf({secs:200,beats:Array.from({length:330},(_,i)=>1+i*.6),cues:[26,70,105].map(t=>({t,size:.7}))}))
// The same thumb in many first matches. each(m, seconds) sees every picture, before(m) every step.
function first(seed,{teach=1,style="person",reads=.7,each=()=>{},before=()=>{}}={}){
  const m=play({seed,evening:teach===2?3:1,teach,...song}),th=createThumb(style,seed*7,{reads});m.send("d",200,660);for(let n=0;!m.s.over&&n<60*120;n++){th.look(m,1/60);m.run(1/60,undefined,go=>{th.step(m);before(m);return go()});each(m,n/60)}return m
}
const words=(seed,more)=>{const out=[];first(seed,{...more,each(m,t){const{text}=says(m.s,{});if(text&&text!==out.at(-1)?.[0]||!text&&out.at(-1)?.[0])out.push([text,t])}});return out.filter(w=>w[0])}
test("the first strike comes when there is something to lose, waits for the lift, and keeps the rings",()=>{
  for(let seed=1;seed<=12;seed++){let struck=null,saved=null;const m=first(seed,{style:"waits",before(m){const s=m.s;if(struck===null&&s.players.some((p,i)=>i&&p.strike>=0)){struck=s.heart.loose;assert.ok(struck>=10,`${struck} at stake`)}if(s.lesson.at===2&&saved===null)saved=[s.saves,s.cuts]}});assert.ok(struck!==null);assert.deepEqual(saved,[1,0])}
})
test("time stands still for somebody who does not lift, but not for ever: after twelve seconds it creeps on, the strike lands, and the match goes on",()=>{
  for(let seed=1;seed<=6;seed++){
    let still=0,creeps=0,later=0,robbed=null,was=-1;const m=first(seed,{style:"greedy",reads:0,each(m,t){if(m.s.cuts===0&&says(m.s,{}).text==="Let go!"){if(m.between===was)still++;else creeps++;was=m.between}else{if(robbed===null&&m.s.cuts)robbed=t;if(m.s.lesson.at===1&&m.between===was)later++;was=m.between}}})
    assert.ok(still>60*11&&still<60*13,`${still}`);assert.ok(creeps>10&&creeps<60*4,`${creeps}`);assert.ok(robbed<20,`${robbed}`);assert.ok(m.s.over)
    // The next time it waits only a moment.
    assert.ok(later>60*2&&later<60*4*m.s.cuts,`${later} with ${m.s.cuts}`)
  }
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

// A finger that knows nothing: moves(m, seconds) is asked before every picture. every(m, seconds) sees each step.
function lost(seed,moves,{every=()=>{},teach=1,plan=song,secs=60}={}){
  const m=play({seed,evening:teach?1:4,teach,...plan});m.send("d",200,660);for(let n=0;!m.s.over&&n<60*secs;n++){moves(m,n/60);m.run(1/60,undefined,go=>{const o=go();every(m,n/60);return o})}return m
}
const lets=t=>Math.abs(t-.15)<.008
const HESITANT={"lifts and never touches again":(m,t)=>{if(lets(t))m.send("u",200,660)},"lifts and then holds still":(m,t)=>{if(lets(t))m.send("u",200,660);if(lets(t-.8))m.send("d",200,660)},"always swims away":(m,t)=>{if(lets(t))m.send("u",200,660);if(lets(t-.8))m.send("d",200,660);if(t>1){const p=m.s.players[0],h=m.s.heart;m.send("m",200+Math.sign(p.x-h.x)*40,660+Math.sign(p.y-h.y)*40)}}}
test("nobody holds the heart in a first match: soon the words say it, to a finger that is down too and with the way there; then a rival comes slowly and takes it",()=>{
  for(const[name,moves]of Object.entries(HESITANT))for(let seed=1;seed<=8;seed++){
    let word=null,took=null,quick=0,was=null;lost(seed,moves,{secs:12,every(m,t){const s=m.s,h=s.heart,w=says(s,{});if(took!==null||t<.2)return
      if(h.tower>0){took=[t,h.tower];return}
      if(w.text){assert.equal(w.text,"Catch it!");if(s.players[0].down||name.includes("never touches"))word??=t;const p=s.players[0];if(p.down){assert.equal(w.hand,"drag");assert.ok(w.dx*(h.x-p.x)+w.dy*(h.y-p.y)>0)}else assert.equal(w.hand,"hold")}
      if(s.lesson.who){const p=s.players[s.lesson.who];was??=t;if(t>was+.5)quick=Math.max(quick,Math.hypot(p.vx,p.vy))}}})
    assert.ok(word!==null&&word<3.3,`${name} ${seed}: a word after ${word}`);assert.ok(took&&took[0]>5&&took[0]<9,`${name} ${seed}: taken after ${took}`);assert.ok(quick<300,`${name} ${seed}: ${quick}`)
  }
})
test("a song that opens meanwhile does not keep the rival away; and later nobody leaves a free heart alone for long",()=>{
  for(let seed=1;seed<=8;seed++){
    let took=null;lost(seed,HESITANT["lifts and never touches again"],{secs:14,plan:{...song,openings:new Map([[4*HZ,.7],...song.openings])},every(m,t){if(m.s.heart.tower>0)took??=t}});assert.ok(took!==null&&took<9,`${seed}: ${took}`)
    let free=0,most=0,up=false;lost(seed,m=>{if(!up&&says(m.s,{}).text==="Let go!"){up=true;m.send("u",200,660)}},{secs:90,every(m){free=up&&m.s.heart.tower<0?free+1:0;most=Math.max(most,free)}});assert.ok(up&&most<5*HZ,`${seed}: ${most/HZ}`)
  }
})
test("whoever is too near the line to strike is not drawn onto it, or both rivals would stay there for good",()=>{
  const{s}=play({seed:1,evening:1,teach:1,...song}),h=s.heart,[me,p,q]=s.players;h.loose=20;me.down=true;p.x=q.x=(me.x+h.x)/2+30;p.y=q.y=(me.y+h.y)/2;q.x-=60
  const all=[{down:true,dx:0,dy:0},{down:true,dx:.3,dy:.4,strike:true},{down:true,dx:-.6,dy:.1,strike:true}];guide(s,all);assert.deepEqual(all.slice(1),[{down:true,dx:.3,dy:.4,strike:false},{down:true,dx:-.6,dy:.1,strike:false}]);assert.equal(s.lesson.at,0)
})
test("whoever lost the heart too soon learns it the other way round: first to strike, then to let go",()=>{
  // Now and then the heart comes free just before them, and they catch it: then it is the usual way round.
  let round=0;for(let seed=1;seed<=20;seed++){
    const m=play({seed,evening:1,teach:1,...song}),th=createThumb("person",seed*7),said=[];m.send("d",200,660);let up=false
    for(let n=0;!m.s.over&&n<60*120;n++){if(n===9)m.send("u",200,660);up||=m.s.heart.tower>0;if(up)th.look(m,1/60);const w=says(m.s,{}).text;if(w&&w!==said.at(-1))said.push(w);m.run(1/60,undefined,go=>{if(up)th.step(m);return go()})}
    assert.ok(said.includes("Let go!"),`${seed}: ${said}`);round+=said.includes("Swipe at it!")&&said.indexOf("Swipe at it!")<said.indexOf("Let go!");assert.equal(m.s.lesson.at,DONE,`${seed}`);assert.equal(after({evening:1,learned:0},m.s).learned,1)
  }
  assert.ok(round>=5,`${round}`)
})
test("the first strike comes too when the song brings no rings",()=>{
  for(let seed=1;seed<=40;seed++)for(const plan of[song,{...song,beats:new Set()}]){
    let first=null,ten=null;const m=lost(seed,(m,t)=>{const p=m.s.players[0];m.send("m",200+42*Math.sign(200-p.x)*.6,660)},{plan,secs:14,every(m,t){if(m.s.heart.loose>=10)ten??=t;if(m.s.players.some((p,i)=>i&&p.strike>=0))first??=t}})
    assert.ok(first!==null&&first<Math.min(10.5,(ten??99)+2.5),`${seed}: ${first}, ten rings after ${ten}`)
  }
})
test("a match that stands still says what helps, on every evening, and not a moment before",()=>{
  const texts={};for(const teach of[0,1])for(let seed=1;seed<=12;seed++){
    const{follow,take,show,view}=createView();let told=0,longest=0,none=0,early=0,holds
    const m=play({seed,evening:4,teach,...song,beats:new Set()});follow(m);view.phase="ready";show(0);assert.equal(view.word.text,"Hold on!");view.phase="playing"
    m.send("d",200,660);for(let n=0;n<60*20&&!m.s.over;n++){view.count=0;m.run(1/60,undefined,take);show(1/60);told=view.count?0:told+1;none=view.word.text||!told?0:none+1;if(none>longest){longest=none;holds=m.s.heart.tower}if(!teach&&view.word.text){texts[view.word.text]=true;if(told<STILL/HZ*60-2)early++}}
    assert.ok(longest<6*60,`${teach} ${seed}: ${longest/60} s, holds ${holds}`);assert.equal(early,0)
  }
  assert.ok(texts["Hold on!"]&&texts["Into the light!"],Object.keys(texts).join())
})

// Somebody who flicks straight up, or some other way off the line, whatever they are told: a second after the words, and long after they are gone.
function flicks(seed,{off=null,after=1,mercy=1}={}){
  const m=play({seed,evening:1,teach:1,mercy,...song}),th=createThumb("person",seed*7),w={},out={asked:0,first:null,took:false,below:0,word:null};let x=200,y=660,on=0,n=-1,dx=0,dy=-1;const{send}=m;m.send=(l,a,b)=>{x=a;y=b;send(l,a,b)};m.send("d",x,y)
  for(let i=0;!m.s.over&&i<60*120&&out.first===null;i++){
    const ask=m.s.lesson.at===ASK;if(ask){if(!on){out.asked++;says(m.s,w);out.below+=w.dy>0;out.word={...w}}on+=1/60}
    if(ask&&on>=after&&n<0){n=0;if(off!==null){says(m.s,w);const c=Math.cos(off),s=Math.sin(off);dx=w.dx*c-w.dy*s;dy=w.dx*s+w.dy*c}}
    if(n>=0){if(n++<6)m.send("m",x+13*dx,y+13*dy);const p=m.s.players[0];if(p.strike>=0&&!out.aim){const h=m.s.heart,q=m.s.players[h.tower],u=crossing(m.s);out.aim=Math.hypot(p.ax-q.x-u*(h.x-q.x),p.ay-q.y-u*(h.y-q.y))}if(n>90)out.first=m.s.lesson.took||m.s.spark?.i===0}else if(!ask){on=0;th.look(m,1/60)}
    m.run(1/60,undefined,go=>{if(n<0&&!ask)th.step(m);return go()})}
  return out
}
test("the first swipe that is asked for counts straight up too, and for slow readers, and goes to the line; one away from it does nothing",()=>{
  let up=0,was=0,slow=0,right=0,away=0,n=0;for(let seed=1;seed<=60;seed++){const u=flicks(seed);if(u.first===null)continue;n++;up+=u.first;was+=!!flicks(seed,{mercy:0}).first;if(u.first)assert.ok(u.aim<90,`it goes to the line: ${u.aim}`);const s=flicks(seed,{off:0,after:2});if(s.first!==null){slow++;right+=s.first}away+=!!flicks(seed,{off:Math.PI}).first}
  assert.ok(n>=25,`${n}`);assert.ok(up>=.6*n&&was<=.45*n,`${up} of ${n} straight up, ${was} before`);assert.ok(right>=.85*slow,`${right} of ${slow} after two seconds`);assert.equal(away,0)
})
test("whoever has not taken the heart yet is asked for it in every first match",()=>{
  for(let seed=1;seed<=60;seed++){const m=play({seed,evening:1,teach:1,...song}),th=createThumb("waits",seed*7,{reads:.7}),word={};let asked=false;m.send("d",200,660)
    for(let i=0;!m.s.over&&i<60*120&&!asked;i++){if(says(m.s,word).hand!=="swipe")th.look(m,1/60);m.run(1/60,undefined,go=>{th.step(m);return go()});asked=m.s.lesson.at===ASK||m.s.lesson.took}
    assert.ok(asked,`${seed}`)}
})
test("matches recorded before the first swipe became easier are played again as they were",()=>{
  for(const[seed,ticks,was]of[[1,12365,"00a862ac"],[2,12379,"e856f208"],[4,12393,"63ed4a21"]]){const m=play({seed,evening:1,teach:1,mercy:0,...song}),th=createThumb("person",seed*7);m.send("d",200,660);for(let n=0;!m.s.over&&n<60*120;n++){th.look(m,1/60);m.run(1/60,undefined,go=>{th.step(m);return go()})}assert.deepEqual([m.s.tick,mark(m.s)],[ticks,was]);assert.deepEqual(m.tune(),{evening:1,teach:1})
    const again=play({seed,evening:1,teach:1,tape:m.log});for(let n=0;!again.s.over&&n<60*140;n++)again.run(1/60);assert.equal(mark(again.s),was)}
})
