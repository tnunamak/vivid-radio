const test=require('node:test');
const assert=require('node:assert/strict');
const {trials,report,sample}=require('./studio-order.cjs');
const pitches=['Keep the light','Find my coat','Carry me home'].map(hook=>({hook}));
const jobs=trials([{seed:123,note:'Country',pitches}]);

test('changing position alone is not a change in hook identity',()=>{
  const rows=jobs.map(t=>({...t,ideas:t.pitches,reviewProblem:false,
    final:{lyrics:t.arm==='resampled'?'Find my coat':'Keep the light'}}));
  assert.deepEqual(report(rows).rotated.vsOriginal,{comparable:1,switched:0,unknown:0});
  assert.equal(report(rows).resampled.vsOriginal.switched,1);
  rows[1].final.lyrics+='\nFind my coat';
  assert.equal(report(rows).rotated.vsOriginal.unknown,1);
  assert.equal(jobs[0].seed,jobs[1].seed);
  assert.notEqual(jobs[0].seed,jobs[2].seed);
});

test('actual director carries the rotated pitch and editor through the private trial',async t=>{
  const draft={title:'Coat',caption:'Dry guitar over a slow steady bass and brushes. One close, conversational sung lead with no doubles.',
    lyrics:'Find my coat\nAll the way back home\n'.repeat(8),intent:{pitch:1},tags:['country']};
  let n=0;
  t.mock.method(global,'fetch',async (url,options)=>{
    assert.ok(url.startsWith('http://127.0.0.1:5051/'));
    const req=JSON.parse(options.body);
    assert.equal(req.seed,123+n);
    const content=JSON.stringify(n++?{decision:'keep'}:draft);
    return {ok:true,json:async()=>({model:'m',choices:[{message:{content},finish_reason:'stop'}]})};
  });
  const r=await sample(jobs[1],'m');
  assert.deepEqual(r.calls.map(c=>c.role),['write','review']);
  assert.equal(r.ideas[0].hook,'Find my coat');
  assert.equal(r.final.lyrics,r.draft.lyrics.trim());
});

test('compare only matching triples with clear hooks in all three songs',()=>{
  const {paired}=require('./paired-order.cjs');
  const rows=jobs.map(t=>({...t,ideas:t.pitches,final:{lyrics:t.pitches[0].hook}}));
  assert.equal(paired(rows).orderOnly,1);
  assert.equal(paired(rows.slice(0,2)).incomplete,1);
  assert.throws(()=>paired([...rows,rows[0]]));
  rows[2].final.lyrics='A completely new idea';
  assert.equal(paired(rows).unattributed,1);
  rows[2].reviewProblem=true;
  assert.equal(paired(rows).failed,1);
});
