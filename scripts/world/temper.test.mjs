import assert from "node:assert/strict"
import test from "node:test"
import {reader} from "../../runtime/world/core/reading.mjs"
import {blank,DEFAULT,LEGACY,SOURCES,play} from "../../runtime/world/core/patch.mjs"
import {cast} from "../../runtime/world/core/cast.mjs"
import {temper} from "../../runtime/world/core/temper.mjs"

const durationMs=60000, recording="a".repeat(64), slices=durationMs/500
// A song near the middle of the library on every measure.
const song=({beat=556,low=1.62,mid=2.49,bright=84,onset=84,bass=139,register=71,level=200}={})=>{
  const spread=perSecond=>Array.from({length:Math.round(perSecond*durationMs/1000)},(_,i)=>Math.floor(i*1000/perSecond))
  const beats=Array.from({length:Math.floor(durationMs/beat)},(_,i)=>Math.round(i*beat))
  const strong=at=>({at,strength:at.map(()=>200)})
  return {version:1,recording,durationMs,lifts:[],arc:Array.from({length:slices},()=>[level,bright,60,onset]),
    tone:Array.from({length:slices},()=>[bass,register]),
    pulse:{beats,bars:beats.flatMap((_,i)=>i%4===0?[i]:[])},hits:{low:strong(spread(low)),mid:strong(spread(mid))}}
}

test("a typical song sits in the middle and each measure moves its own side",()=>{
  const middle=temper(song())
  assert.ok(Math.abs(middle.drive-.5)<.04&&Math.abs(middle.tone-.5)<.04,JSON.stringify(middle))
  // More hits, sharper onsets and a faster beat drive harder. None of them changes the tone.
  for(const harder of [{low:2.6},{mid:3.8},{onset:120},{beat:400}]){
    const moved=temper(song(harder))
    assert.ok(moved.drive>middle.drive+.03,JSON.stringify(harder))
    assert.equal(moved.tone,middle.tone)
  }
  // A brighter top and a higher register lighten the tone. More bass darkens it. None of them changes the drive.
  for(const [change,sign] of [[{bright:140},1],[{register:100},1],[{bass:190},-1]]){
    const moved=temper(song(change))
    assert.ok(sign*(moved.tone-middle.tone)>.04,JSON.stringify(change))
    assert.equal(moved.drive,middle.drive)
  }
  // The far ends stay inside the range and apart from each other.
  const calm=temper(song({beat:980,low:.5,mid:.9,onset:50,bright:30,register:50,bass:190}))
  const fierce=temper(song({beat:400,low:2.8,mid:4,onset:130,bright:150,register:105,bass:90}))
  assert.ok(calm.drive<.15&&calm.tone<.15&&fierce.drive>.85&&fierce.tone>.85,JSON.stringify([calm,fierce]))
})

test("a score that cannot say leaves the character unknown",()=>{
  const {arc,...bare}=song()
  assert.deepEqual(temper(bare),{drive:null,tone:null})
  assert.deepEqual(temper(song({level:5})),{drive:null,tone:null})
  // One measure of drive is not enough to place a song. Brightness alone still gives a tone.
  const {pulse,hits,tone,...thin}=song()
  const read=temper(thin)
  assert.equal(read.drive,null)
  assert.ok(Math.abs(read.tone-.5)<.04)
})

test("a wandering beat, a silent tail and a missing measure do not push a song to an edge",()=>{
  const middle=temper(song()), none={at:[],strength:[]}
  // Beat gaps that wander give no tempo. The song stays where its other measures put it.
  const wandering=song()
  wandering.pulse.beats=Array.from({length:120},(_,i)=>i*500+(i%2?180:0))
  assert.ok(Math.abs(temper(wandering).drive-middle.drive)<.04,JSON.stringify(temper(wandering)))
  // A handful of beats is not a tempo either.
  const few=song()
  few.pulse.beats=[0,300,600,900,1200]
  assert.ok(Math.abs(temper(few).drive-middle.drive)<.04,JSON.stringify(temper(few)))
  // A minute of silence after the song changes nothing about the song.
  const whole=song(), silent=Array.from({length:slices},()=>[0,0,0,0])
  const tailed={...whole,durationMs:2*durationMs,arc:[...whole.arc,...silent],tone:[...whole.tone,...silent.map(()=>[0,0])]}
  assert.deepEqual(temper(tailed),middle)
  // A score with no hit and no beat did not look for them. With a beat, no hits is a calm song.
  assert.equal(temper({...song(),pulse:{beats:[],bars:[]},hits:{low:none,mid:none}}).drive,null)
  assert.ok(temper({...song(),hits:{low:none,mid:none}}).drive<.25)
  // One bright measure alone moves the tone a third as far as three that agree.
  const {tone,...top}=song({bright:140}), alone=temper(top).tone
  assert.ok(alone>.6&&alone<.72,String(alone))
  // However extreme, one measure alone cannot carry the song to an edge.
  const {tone:dropped,...glare}=song({bright:255})
  assert.ok(temper(glare).tone<.8,String(temper(glare).tone))
})

test("beats with long holes, hits in a silent tail and a wrong length do not change a song's character",()=>{
  const middle=temper(song())
  // Fast runs of beats with long holes between them are not a fast song.
  const holes=song(), beats=[]
  for(let i=0,t=0;i<90;i++){beats.push(t);t+=i%3===2?2500:300}
  holes.pulse.beats=beats
  assert.ok(Math.abs(temper(holes).drive-middle.drive)<.01,JSON.stringify(temper(holes)))
  // Hits found in the silence after a song say nothing about the song.
  const whole=song(), silent=Array.from({length:slices},()=>[0,0,0,0]), noise=Array.from({length:600},(_,i)=>durationMs+i*100)
  const tailed={...whole,durationMs:2*durationMs,arc:[...whole.arc,...silent],tone:[...whole.tone,...silent.map(()=>[0,0])],
    hits:{low:{at:[...whole.hits.low.at,...noise],strength:[...whole.hits.low.strength,...noise.map(()=>200)]},mid:whole.hits.mid}}
  assert.deepEqual(temper(tailed),middle)
  // A length that disagrees with the measured slices does not thin the hits.
  assert.deepEqual(temper({...song(),durationMs:2*durationMs}),middle)
})

test("the character reaches the picture through the table and stays at rest when it is not linked",()=>{
  assert.deepEqual([SOURCES["song.drive"].part,SOURCES["song.drive"].rung,SOURCES["song.tone"].part,SOURCES["song.tone"].rung],["song","song","song","song"])
  const sheet=song({beat:400,low:2.8,mid:4,onset:130,bright:30,register:50,bass:190}), want=temper(sheet)
  const live=ms=>({time:ms/1000,playing:true,reset:ms===0,beat:false,count:0,pulse:0,bass:.4,mid:.3,air:.2,energy:.4,kick:0,level:.25})
  for(const [patch,linked] of [[DEFAULT,true],[LEGACY,false]]){
    const step=play(patch), frame=blank(), read=reader(sheet), observe=cast(sheet)
    for(let t=0;t<8000;t+=1000/60)step(read(t),live(t),1/60,frame,null,null,observe(t,read(t)))
    if(linked){
      assert.equal(frame["company.drive"].source,"song.drive")
      assert.ok(Math.abs(frame["company.drive"].value-want.drive)<.02&&Math.abs(frame["company.tone"].value-want.tone)<.02,
        JSON.stringify([frame["company.drive"],frame["company.tone"],want]))
    }else{
      assert.equal(frame["company.drive"].source,null)
      assert.equal(frame["company.drive"].value,.5)
      assert.equal(frame["company.tone"].value,.5)
    }
  }
})
