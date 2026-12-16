const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,pairs}=require('./writer-pairs.cjs');
const {makeBallot}=require('../lyric-ballot.cjs');
const input={model:'pinned-base',adapter:'private-adapter',prompt:'private-system',
  sampling:{temperature:0.8,max_tokens:1500},briefs:[{id:'a',request:'quiet',seed:1},{id:'b',request:'loud',seed:2}]};
const jobs=plan(input);
const results=jobs.map(({jobId,writer})=>({jobId,title:writer,lyrics:'[Verse]\nOne line'}));
test('rotate order, vary only the adapter and blind the reader',()=>{
  assert.deepEqual(jobs.map(j=>j.adapter),[null,input.adapter,input.adapter,null]);
  for (let i of [0,2]) {
    const strip=({adapter,jobId,writer,...rest})=>rest;
    assert.deepEqual(strip(jobs[i]),strip(jobs[i+1]));
  }
  const {ballot}=pairs(jobs,results.slice().reverse());
  assert.equal(ballot.length,2);
  assert.doesNotMatch(JSON.stringify(makeBallot(ballot).blind),/private|candidate|control|pinned-base/);
});
test('failures stay in the denominator without leaking error text',()=>{
  const {failures,ballot}=pairs(jobs,[{jobId:jobs[0].jobId,error:'private failure'},...results.slice(1)]);
  assert.deepEqual(failures,[{id:'a',failed:['control']}]);
  assert.equal(ballot.length,1);
});
test('reject cherry picking, stale settings, duplicate and empty material',()=>{
  assert.throws(()=>pairs(jobs,results.slice(1)));
  assert.throws(()=>pairs(jobs,[results[1],...results.slice(1)]));
  assert.throws(()=>pairs(plan({...input,model:'other'}),results));
  assert.throws(()=>pairs(jobs,[{...results[0],lyrics:'[End]'},...results.slice(1)]));
  assert.throws(()=>plan({...input,briefs:[input.briefs[0],input.briefs[0]]}));
});
