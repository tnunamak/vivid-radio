import test from "node:test"
import assert from "node:assert/strict"
import{createView}from"./view.mjs"
import{play}from"./match.mjs"
import{createThumb}from"./thumb.mjs"
import{HZ}from"./rules.mjs"
// One match, looked at by several: each has a view of its own. mine: which swimmer each of them is.
function seenBy(mine,seed,each){
  const m=play({seed,evening:4,teach:0,beats:new Set(Array.from({length:200},(_,i)=>72*(i+1))),openings:new Map([35,70,110].map(t=>[t*HZ,.7])),end:110*HZ}),thumb=createThumb("person",seed*7),all=mine.map(i=>{const v=createView();v.follow(m,i);v.view.phase="playing";return v})
  // Every view stands round the same step.
  const take=go=>{let o;const step=all.reduce((f,v)=>()=>{v.take(f);return o},()=>o=go());step()}
  m.send("d",200,660);for(let n=0;n<170*60&&!m.s.over;n++){for(const{view}of all)view.count=0;thumb.look(m,1/60);thumb.step(m);thumb.step(m);m.run(1/60,undefined,take);for(const v of all){if(m.s.over)v.end();v.show(1/60)}each(m.s,all.map(v=>v.view))}
  assert.ok(m.s.over)
}
test("whoever looks is number 0 in the view, whichever swimmer that is; the others follow in their order",()=>{
  const told={};for(const seed of[1,2,3])seenBy([0,1,2],seed,(s,views)=>{
    for(const[me,v]of views.entries()){
      const own=i=>i<0?-1:(i-me+3)%3,{heart:h,line:l}=v
      for(let i=0;i<3;i++){const p=v.swimmers[own(i)],q=views[0].swimmers[i];assert.deepEqual(p,q);assert.equal(p.holds,s.heart.tower===i);assert.equal(v.scores[own(i)],s.score[i])}
      assert.equal(h.holder,own(s.heart.tower));assert.equal(l.from,own(views[0].line.from));assert.equal(l.warn,views[0].line.warn);assert.equal(l.x,views[0].line.x);assert.equal(v.leader,own(views[0].leader));assert.equal(v.winner,s.over?own(s.winner):-1);assert.equal(v.count,views[0].count)
      for(let j=0;j<v.count;j++){const e=v.events[j],o=views[0].events[j];told[e.kind]=true;assert.deepEqual({...e,who:own(o.who),from:own(o.from),colours:[0,1,2].map(i=>o.colours[(i+me)%3])},{...e});assert.deepEqual([e.kind,e.n,e.x,e.y,e.at],[o.kind,o.n,o.x,o.y,o.at])}
    }})
  for(const kind of["strike","leap","theft","save","catch","opening","end"])assert.ok(told[kind],`${kind} never came`)
})
