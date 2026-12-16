import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stages,states} from './public/studio/pipeline.mjs';

test('each server status has exactly one home on the studio map',()=>{
  const server=readFileSync('server.js','utf8');
  const live=[...new Set([...server.matchAll(/setStage\(\s*["']([^"']+)["']/g)].map(m=>m[1]))];
  const mapped=[...Object.keys(states),...stages.flatMap(s=>s.aliases||[])];
  assert.deepEqual(mapped.sort(),live.sort());
  assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);
  for (const s of stages) {
    for (const b of s.branches||[]) assert.ok(stages.some(t=>t.id===b.to));
    assert.doesNotThrow(()=>s.trace({}, {index:-1}));
  }
});
test('unmatched lyrics and missing evidence stay distinct',()=>{
  const timing=stages.find(s=>s.id==='time');
  assert.equal(timing.trace({timings:[{measured:false},{measured:true},{}]})[0][1],'1 of 3 lines matched');
  assert.equal(timing.trace({})[0][1],null);
  assert.equal(timing.trace({lyrics:'[Instrumental]'})[0][1],'Instrumental');
});
