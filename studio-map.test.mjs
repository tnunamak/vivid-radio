import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stages,states,returns} from './public/studio/pipeline.mjs';

test('each server status has exactly one home on the studio map',()=>{
  const server=readFileSync('server.js','utf8');
  const live=[...new Set([...server.matchAll(/setStage\(\s*["']([^"']+)["']/g)].map(m=>m[1]))];
  const mapped=[...Object.keys(states),...stages.flatMap(s=>s.aliases||[])];
  assert.deepEqual(mapped.sort(),live.sort());
  assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);
  for (const s of stages) {
    if (s.parallel) assert.ok(stages.slice(0,stages.indexOf(s)).some(t=>t.id===s.parallel && !t.parallel));
    assert.doesNotThrow(()=>s.trace({}, {index:-1}));
  }
});
test('unmatched lyrics and missing evidence stay distinct',()=>{
  const timing=stages.find(s=>s.id==='time');
  assert.equal(timing.trace({timings:[{measured:false},{measured:true},{}]})[0][1],'1 of 3 lines matched');
  assert.equal(timing.trace({})[0][1],null);
  assert.equal(timing.trace({lyrics:'[Instrumental]'})[0][1],'Instrumental');
});

test('the map forks for artwork and never invents a cover status',()=>{
  const art=stages.find(s=>s.id==='cover');
  assert.equal(art.parallel,'record');
  assert.equal(art.aliases,undefined);
  assert.match(readFileSync('server.js','utf8'),/Promise\.all\(\[recordingLane\.run\(cancel,[\s\S]*?return timed\("recordMs", \(\) => renderSong\(request, cancel\)\);\s*}\), timed\("coverMs", \(\) => makeCover\(song, cancel\)\)\]\)/);
});
test('a repeated line can have unmatched returns, including in other scripts',()=>{
  const rows=[{text:'آره',measured:true,start:0},{text:'آره',measured:false,start:20},{text:'Another'},{text:'آره',measured:true,start:35.2}];
  assert.deepEqual(returns(rows),[{text:'آره',starts:[0,null,35.2]}]);
  assert.deepEqual(returns(null),[]);
});

import {audition} from './public/studio/audition.mjs';
test('a comparison is private, bounded and interrupted by changing the selection',async()=>{
  const audio=Object.assign(new EventTarget(),{play:async()=>{},pause(){this.paused=true},getAttribute(){return this.src}});
  const player=audition(audio);
  const button={textContent:'Compare',setAttribute(){}},status={};
  const play=()=>player.play('0123456789abcdef',[1,42],button,status);
  play();
  assert.equal(audio.src,'/audio/0123456789abcdef?replay=1');
  assert.equal(audio.currentTime,0);
  audio.currentTime=7;
  audio.dispatchEvent(new Event('timeupdate'));
  assert.equal(audio.currentTime,40);
  audio.currentTime=48;
  audio.dispatchEvent(new Event('timeupdate'));
  assert.equal(button.textContent,'Compare');
  assert.ok(audio.paused);
  play();play();
  assert.equal(button.textContent,'Compare');
  play();player.stop();
  audio.currentTime=8;
  audio.dispatchEvent(new Event('timeupdate'));
  assert.equal(audio.currentTime,8);
  audio.play=async()=>{throw Error()};
  play();
  await Promise.resolve();
  assert.match(status.textContent,/Could not play/);
});

test('studio shows final line matches separately from a failed sketch and old tracks',()=>{
 const trace=stages.find(s=>s.id==='write').trace;
 const value=t=>Object.fromEntries(trace(t))['Lyric sketch'];
 assert.equal(value({}),null);
 assert.match(value({lyricSketch:{status:'timeout'}}),/Regular writer only/);
 assert.match(value({lyricSketch:{model:'jam-songwriter',status:'offered',matched:0}}),/0 distinct/);
});
