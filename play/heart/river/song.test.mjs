import test from "node:test"
import assert from "node:assert/strict"
import{matchFrom,pulseOf}from"./song.mjs"
import{HZ}from"./rules.mjs"
// Made-up songs, each with a fault that the radio's own data can have.
const every=(T,from,to)=>Array.from({length:Math.floor((to-from)/T)},(_,i)=>from+i*T),at=(...t)=>t.map(t=>({t,size:.7}))
const good={secs:180,beats:every(.54,.5,180),cues:at(35,70,105,140)}
const songs={good,"no beat at all":{secs:180,beats:[],cues:at(40,90)},"a beat every three seconds":{secs:200,beats:every(3.1,2,200),cues:at(50,110)},"very fast beats":{secs:170,beats:every(.21,0,170),cues:at(30,60,90)},
  "a hole of sixteen seconds":{secs:180,beats:[...every(.6,0,50),...every(.6,66,180)],cues:at(35,70,105)},"crooked beats":{secs:180,beats:every(.55,1,180).map((t,i)=>t+(i%3)*.17),cues:at(25,95)},
  "never lets go":{secs:200,beats:every(.5,0,200),cues:[],level:every(1,0,200).map(t=>t>62?.9:.2)},"lets go all the time":{secs:180,beats:every(.5,0,180),cues:at(...every(6,1,180))},"lets go at once, then not for long":{secs:220,beats:every(.7,0,220),cues:at(1,2.5,155)},"a short one":{secs:41,beats:every(.5,0,41),cues:at(20)}}
const seconds=m=>({beats:[...m.beats].map(t=>t/HZ),opens:[...m.openings.keys()].map(t=>t/HZ),end:m.end/HZ}),gaps=a=>a.slice(1).map((t,i)=>t-a[i])
for(const[name,song]of Object.entries(songs))test(`a match from a song with ${name} looks like any other, wherever it begins`,()=>{
  for(const part of[0,.13,.5,.81,.995])for(const next of[null,good,songs["no beat at all"],songs["a beat every three seconds"]]){
    const m=matchFrom(song,song.secs*part,next),{beats,opens,end}=seconds(m),say=`from ${part}, next ${next?.beats.length}`
    const g=gaps([0,...beats,end]);assert.ok(Math.max(...g)<1.3,`${say}: ${Math.max(...g)} s without a beat`);assert.ok(Math.min(...g.slice(1,-1))>.3,`${say}: beats ${Math.min(...g.slice(1,-1))} s apart`)
    assert.ok(end>=80&&end<=140,`${say}: ends at ${end}`);assert.equal(opens.at(-1),end)
    const o=gaps([0,...opens]);assert.ok(Math.min(...o)>17.2,`${say}: ${opens}`);assert.ok(Math.max(...o)<45.8,`${say}: ${opens}`);assert.ok([...m.openings].every(([t,s])=>s>0&&s<=1&&(m.beats.has(t)||song.cues.concat(next?.cues??[]).length)))
  }
})
test("a good song is played as it is: its own beats and openings, from any moment on",()=>{
  for(const from of[0,10]){const{beats,opens,end}=seconds(matchFrom(good,from)),own=good.beats.map(t=>t-from).filter(t=>t>.4&&t<end+1)
    for(const t of own)assert.ok(beats.some(b=>Math.abs(b-t)<.005),`${t}`);assert.ok(beats.length<=own.length+2)
    for(const t of opens)assert.ok(good.cues.some(c=>Math.abs(c.t-from-t)<.005),`${opens}`)}
})
test("the match runs on into the next song and opens where that one lets go",()=>{
  const next={secs:200,beats:every(.7,.2,200),cues:at(50)},{beats,opens,end}=seconds(matchFrom(good,120,next));assert.equal(end,110);assert.ok(opens.includes(20));assert.ok(beats.filter(t=>t>62).every(t=>Math.abs((t-60.2)/.7-Math.round((t-60.2)/.7))<.02))
})
test("an opening of the match's own comes where the song grows most",()=>{
  const{beats,opens}=seconds(matchFrom(songs["never lets go"],0));assert.ok(opens.some(t=>Math.abs(t-63)<=2),`${opens}`);assert.ok(opens.every(t=>beats.includes(t)))
})
test("a slow or a hasty beat is halved or doubled to a pulse a hand can play to",()=>{
  for(const T of[.12+.05,.3,.54,1.1,3.1]){const p=pulseOf(every(T,0,60));assert.ok(p>=.45&&p<.9);const n=Math.log2(p/T);assert.ok(Math.abs(n-Math.round(n))<1e-6)}assert.ok(pulseOf([])>.45)
})
