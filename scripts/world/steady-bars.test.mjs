import assert from "node:assert/strict"
import test from "node:test"
import {reader,steadyBars,tapBeats} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const reports=[
  ["A",376,0,"444444444444444454444444488888444444444444447867587654444444444448844444444444443"],
  ["B",402,0,"444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444"],
  ["C",527,0,"422222262222222244444244444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444"],
  ["D",441,0,"34444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444"],
  ["E",517,3,"4121121121121121121121121121121111111111111111244444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444"],
  ["F",507,2,"44444444444444444444444444444444444444444444444444422444224422224444441334444444444444444444442244442244244224442242444222244222222222222222222222222221"],
  ["G",386,0,"4444444444431443544444444444444444444444444444442222222224224224222222442444444444222222224224444444444444444444"],
  ["H",398,2,"444414444444444131313122134444444444444444444444444444444444444444444444444444444444444444444444444444443"],
  ["I",269,2,"66762333222232223266325576767465776644444444544444444544444444"],
  ["J",489,0,"515143444644444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444443"],
  ["K",390,1,"5443144444444444444444444444444444444444444444444444444444444444444443544444444444444444444444444"],
]
const reported=(first,string)=>[...string].reduce((bars,span)=>(bars.push(bars.at(-1)+Number(span)),bars),[first])
const spans=bars=>bars.slice(1).map((bar,i)=>bar-bars[i]).join("")
const pulse=(bars,count,period=480)=>({bars,beats:Array.from({length:count},(_,i)=>i*period)})
const range=(first,count,step=4)=>Array.from({length:Math.ceil((count-first)/step)},(_,i)=>first+i*step)
const track=p=>score("fixture",p.beats.at(-1)+500,[],undefined,{pulse:p})

test("noisy reported pulses keep a steady meter through the opening and tail",t=>{
  for(const [name,count,first,string] of reports){
    const bars=reported(first,string)
    assert.ok(bars.at(-1)<count,name+" report fits its beat count")
    const fixed=steadyBars(Object.freeze(bars),count)
    assert.ok(fixed.length>=4,name+" has a supported bar")
    assert.ok(fixed[0]<4&&(name==="B"||fixed.at(-1)>=count-4))
    for(let i=1;i<fixed.length;i++)assert.ok(fixed[i]>fixed[i-1]&&fixed[i]<count)
    assert.ok(!/1/.test(spans(fixed)),name+" isolated short markers never make one-beat bars")
    for(const i of fixed.slice(1).filter((bar,index)=>bar-fixed[index]===2)){
      assert.ok([0,4,8,12].every(n=>bars.includes(i+n)),name+" only a supported phase change may have a half-bar join")
    }
    if(name==="B")assert.deepEqual(fixed,bars,"an already steady report stays unchanged, including its tail")
    const p=pulse(bars,count),sheet=track(p),read=reader(sheet)
    assert.deepEqual(fixed,p.beats.flatMap((ms,i)=>read(ms).bar.since===0?[i]:[]),name+" reader reads the corrected grid")
    assert.deepEqual(sheet.pulse.bars,bars,"stored pulse is untouched")
    t.diagnostic(`${name} ${count}/${first} ${string} -> ${fixed[0]} ${spans(fixed)}`)
  }
})

test("three whole spans are necessary and sufficient; taps do not inherit an untrusted phase",()=>{
  assert.deepEqual(steadyBars([1,5,9],24),[])
  const p=pulse([1,5,9],24,250),at=reader(track(p))
  assert.equal(at(1500).bar,null)
  assert.deepEqual(tapBeats(p),p.beats.filter((_,i)=>i%2===0))
  assert.ok(at(1500).tap)
  assert.deepEqual(steadyBars([1,5,9,13],24),[1,5,9,13])
  assert.deepEqual(steadyBars([1,5,9,13,14],24),range(1,24),"repair a noisy tail once the phase is established")
})

test("a sustained shift reanchors where it starts and drops only a too-close outgoing line",()=>{
  assert.deepEqual(steadyBars([0,4,8,12,13,17,21,25],32),[0,4,8,13,17,21,25,29])
  assert.deepEqual(steadyBars([0,4,8,12,14,18,22,26],32),[0,4,8,12,14,18,22,26,30],"half a span is retained")
  const p=pulse([0,4,8,12,13,17,21,25],32,250),at=reader(track(p))
  for(const [i,ordinal] of [[8,2],[13,3],[17,4]]){
    const r=at(p.beats[i])
    assert.equal(r.bar.since,0)
    assert.equal(r.bar.count,ordinal+1)
    assert.equal(r.barOrdinal,ordinal)
    assert.equal(r.inBar,0)
    assert.equal(r.tap.since,0,"taps reanchor on the same corrected downbeat")
  }
  assert.equal(at(p.beats[12]).tap.count,tapBeats(p).filter(ms=>ms<=p.beats[12]).length)
  assert.deepEqual(Object.keys(at(p.beats[13])).sort(),
    "air airLevel bar barOrdinal bass beat carried change density inBar kickLevel lead level lift low lowLevel mid ofBar played presenceLevel register slowRegister spark steady stir tap tempo".split(" ").sort())
  assert.deepEqual(Object.keys(track(p).pulse).sort(),["bars","beats"])
  for(const key of ["kickLevel","lowLevel","presenceLevel","airLevel"])assert.equal(at(p.beats[13])[key],null)
})

test("fills holes and rejects isolated openings and endings, even in a fast tape",()=>{
  const bars=[0,2,3,5,9,13,17,25,29,33,37,39,40,41]
  const p=pulse(bars,45,250)
  assert.deepEqual(steadyBars(bars,45),range(1,45))
  assert.deepEqual(tapBeats(p),p.beats.filter((_,i)=>i%2===1))
  const at=reader(track(p))
  assert.deepEqual([at(21*250).bar.since,at(21*250).barOrdinal,at(21*250).ofBar,at(21*250).inBar],[0,5,4,0])
})

test("regular smaller and larger meters survive without hard-coding four",()=>{
  for(const meter of [3,5,6]){
    const bars=[0,1,...range(2,2+4*meter,meter)]
    const fixed=steadyBars(bars,2+5*meter)
    assert.deepEqual(fixed,range(2,2+5*meter,meter))
    const p=pulse(bars,2+5*meter),at=reader(track(p))
    assert.deepEqual([at(p.beats[2+meter]).inBar,at(p.beats[2+meter]).ofBar],[0,meter])
  }
})
