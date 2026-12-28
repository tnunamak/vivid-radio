import test from "node:test"
import assert from "node:assert/strict"
import{planOf,matchFrom,pulseOf}from"./song.mjs"
import{HZ}from"./rules.mjs"
// Made-up songs, each with a fault that the radio's own data can have.
const every=(T,from,to)=>Array.from({length:Math.floor((to-from)/T)},(_,i)=>from+i*T),at=(...t)=>t.map(t=>({t,size:.7}))
const good={secs:180,beats:every(.54,.5,180),cues:at(35,70,105,140)}
const songs={good,"no beat at all":{secs:180,beats:[],cues:at(40,90)},"a beat every three seconds":{secs:200,beats:every(3.1,2,200),cues:at(50,110)},"very fast beats":{secs:170,beats:every(.21,0,170),cues:at(30,60,90)},
  "a hole of sixteen seconds":{secs:180,beats:[...every(.6,0,50),...every(.6,66,180)],cues:at(35,70,105)},"crooked beats":{secs:180,beats:every(.55,1,180).map((t,i)=>t+(i%3)*.17),cues:at(25,95)},
  "never lets go":{secs:200,beats:every(.5,0,200),cues:[],level:every(1,0,200).map(t=>t>62?.9:.2)},"lets go all the time":{secs:180,beats:every(.5,0,180),cues:at(...every(6,1,180))},"lets go at once, then not for long":{secs:220,beats:every(.7,0,220),cues:at(1,2.5,155)},"its greatest moment just too late":{secs:200,beats:every(.5,0,200),cues:[[30,.7],[60,.5],[100,.05],[145,1]].map(([t,size])=>({t,size}))},"a short one":{secs:41,beats:every(.5,0,41),cues:at(20)}}
const seconds=(m,from=0)=>({beats:[...m.beats].map(t=>t/HZ-from),opens:[...m.openings.keys()].map(t=>t/HZ-from),end:m.end/HZ-from}),gaps=a=>a.slice(1).map((t,i)=>t-a[i])
// A whole match as somebody hears it: each song until it ends, then the next one, which nobody knew before. joints: when the songs changed.
function whole(song,from,next){
  const out={beats:[],opens:[],sizes:[],joints:[]};let age=0
  for(let s=song,at=from;;s=next,at=0){
    const m=matchFrom(planOf(s),at,{age,open:age-(out.opens.at(-1)??0)}),{beats,opens,end}=seconds(m,at),there=s.secs-at,here=t=>t<=there
    out.beats.push(...beats.filter(here).map(t=>t+age));out.opens.push(...opens.filter(here).map(t=>t+age));out.sizes.push(...m.openings.values());if(here(end))return{...out,end:end+age}
    age+=there;out.joints.push(age);if(age>400)assert.fail("no end")}
}
for(const[name,song]of Object.entries(songs))test(`a match from a song with ${name} looks like any other, wherever it begins`,()=>{
  for(const part of[0,.13,.5,.81,.995])for(const next of[good,songs["no beat at all"],songs["a beat every three seconds"],songs["a short one"]]){
    const{beats,opens,sizes,end,joints}=whole(song,song.secs*part,next),say=`from ${part}, next ${next.beats.length}`
    // Where one song follows the other there may be a longer breath, or a shorter one, which match.mjs leaves out.
    const all=[0,...beats,end].map((t,i,a)=>[t-a[i-1],joints.some(j=>j>=a[i-1]&&j<=t)]).slice(1),g=all.filter(([,joint])=>!joint).map(([t])=>t)
    assert.ok(Math.max(...g)<1.3,`${say}: ${Math.max(...g)} s without a beat`);assert.ok(Math.min(...g.slice(1,-1))>.3,`${say}: beats ${Math.min(...g.slice(1,-1))} s apart`);assert.ok(all.every(([t])=>t<2),say)
    assert.ok(end>=79.9&&end<=140.1,`${say}: ends at ${end}`);assert.equal(opens.at(-1),end)
    const o=gaps([0,...opens]);assert.ok(o[0]>8.9&&Math.min(...o.slice(1))>17.2,`${say}: ${opens}`);assert.ok(Math.max(...o)<55,`${say}: ${opens}`);assert.ok(sizes.every(s=>s>0&&s<=1))
  }
})
test("a good song is played as it is: its own beats and openings, from any moment on",()=>{
  for(const from of[0,10]){const{beats,opens,end}=seconds(matchFrom(planOf(good),from),from),own=good.beats.map(t=>t-from).filter(t=>t>.4&&t<end+1)
    for(const t of own)assert.ok(beats.some(b=>Math.abs(b-t)<.005),`${t}`);assert.ok(beats.filter(t=>t>.4&&t<end+1).length<=own.length+2)
    for(const c of good.cues)if(c.t-from<end)assert.ok(opens.some(t=>Math.abs(c.t-from-t)<.005),`${opens}`)}
})
// Two who listen to the same radio began at different moments. What the song gives them must be the same.
test("whoever plays to a song meets the same beats and openings, whenever they began; a match only chooses its end",()=>{
  let shared=0;for(const song of Object.values(songs)){const plan=planOf(song),at=[0,.07,.13,.31,.5,.77].map(p=>p*song.secs).map(from=>({from,...matchFrom(plan,from)}));assert.deepEqual(planOf(structuredClone(song)),plan)
    for(const a of at)for(const b of at){const late=(Math.max(a.from,b.from)+9)*HZ,end=Math.min(a.end,b.end,song.secs*HZ),both=m=>[...m.openings].filter(([t])=>t>late&&t<end);assert.deepEqual(both(a),both(b),`from ${a.from} and ${b.from}`);assert.deepEqual([...a.beats],[...b.beats]);if(a!==b)shared+=both(a).length}}
  assert.ok(shared>100,`${shared}`)
})
test("the match runs on into the next song and opens where that one lets go",()=>{
  const next={secs:200,beats:every(.7,.2,200),cues:at(50)},{beats,opens,end}=whole(good,120,next);assert.equal(end,110);assert.ok(opens.includes(20));assert.ok(beats.filter(t=>t>62).every(t=>Math.abs((t-60.2)/.7-Math.round((t-60.2)/.7))<.02))
})
test("an opening of the match's own comes where the song grows most",()=>{
  const{beats,opens}=seconds(matchFrom(planOf(songs["never lets go"]),0));assert.ok(opens.some(t=>Math.abs(t-63)<=2),`${opens}`);assert.ok(opens.every(t=>beats.includes(t)))
})
test("a slow or a hasty beat is halved or doubled to a pulse a hand can play to",()=>{
  for(const T of[.12+.05,.3,.54,1.1,3.1]){const p=pulseOf(every(T,0,60));assert.ok(p>=.45&&p<.9);const n=Math.log2(p/T);assert.ok(Math.abs(n-Math.round(n))<1e-6)}assert.ok(pulseOf([])>.45)
})
