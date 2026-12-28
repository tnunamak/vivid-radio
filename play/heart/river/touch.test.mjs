import test from "node:test"
import assert from "node:assert/strict"
import{createView}from"./view.mjs"
import{createPicture}from"./picture.mjs"
import{play}from"./match.mjs"
import{createThumb}from"./thumb.mjs"
import{HZ}from"./rules.mjs"
test("a strike that lands is a touch first and then a verdict; for one player both come in the same picture",()=>{
  let blows=0;for(const seed of[1,2,3]){
    const m=play({seed,evening:4,teach:0,beats:new Set(Array.from({length:200},(_,i)=>72*(i+1))),openings:new Map([35,70,110].map(t=>[t*HZ,.7])),end:110*HZ}),thumb=createThumb("person",seed*7),{view,take,show,follow}=createView();follow(m);view.phase="playing"
    m.send("d",200,660);while(!m.s.over){view.count=0;thumb.look(m,1/60);thumb.step(m);thumb.step(m);m.run(1/60,undefined,take);show(1/60);let open=null
      for(let j=0;j<view.count;j++){const e=view.events[j];if(e.kind==="touch"){assert.equal(open,null);open=e}if(e.kind==="theft"){blows++;assert.ok(open,"a theft without a touch before it");for(const k of["who","from","n","x","y","at","ago"])assert.equal(e[k],open[k],k);open=null}}
      assert.equal(open,null,"a touch without a verdict")}
  }
  assert.ok(blows>6,`${blows}`)
})
// With other people the verdict may take a while. What is drawn until then must be true whatever it is.
test("a verdict that comes later: until then there is only light, no number, no colour of a thief and no torn line",()=>{
  const THIEF="#6fd6ce",WHITE="#fff"
  for(const verdict of["theft","save"])for(const wait of[0,7,12]){
    const{view:v}=createView();v.phase="playing";v.swimmers.forEach((p,i)=>{p.x=60+100*i;p.y=500});v.scores[0]=20;v.scores[1]=5;v.heart.x=200;v.heart.y=300;v.heart.holder=0;v.heart.stake=9
    let rings=0,stain=0,torn=0,said=[];const pen={},g=new Proxy({},{get:(_,n)=>(...a)=>{if(n==="arc")pen.arc=a;if(n==="stroke"&&pen.arc&&pen.strokeStyle===WHITE&&pen.arc[0]===123&&pen.arc[1]===234)rings++;if(n==="fill"&&pen.fillStyle===THIEF&&!pen.arc)stain++;if(n==="moveTo")pen.from=a;if(n==="stroke"&&pen.lineWidth===6&&(pen.from+""==="60,500"||pen.from+""==="200,300"))torn++;if(n==="fillText")said.push(String(a[0]));if(n==="beginPath")pen.arc=pen.from=null},set:(_,n,x)=>{pen[n]=x;return true}})
    const p=createPicture(v,()=>200),one=(...events)=>{v.count=0;for(const kind of events)Object.assign(v.events[v.count++],{kind,who:kind==="save"?0:1,from:kind==="save"?-1:0,n:9,x:123,y:234});p.run(1/60);rings=stain=torn=0;said=[];p.draw(g);return{rings,stain,torn,flies:said.includes("+9"),scores:p.scores}},still=one()
    assert.deepEqual([still.rings,still.torn,still.flies],[0,0,false])
    for(let n=0;n<wait;n++){const a=one(...(n?[]:["touch"]));assert.equal(a.rings,1,"no light at the touch");assert.deepEqual({...a,rings:0},still,`${n} pictures after the touch, before the ${verdict}`)}
    const b=one(...(wait?[]:["touch"]),verdict);assert.equal(b.rings,1);assert.equal(b.flies,true);assert.equal(b.torn,verdict==="theft"?2:0);assert.equal(b.stain,still.stain+(verdict==="theft"?1:0))
  }
})
