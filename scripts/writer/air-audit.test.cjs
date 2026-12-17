const test=require('node:test');
const assert=require('node:assert/strict');
const {record,summarize}=require('./air-audit.cjs');
const {renderDigest}=require('../../studio-evidence');

function fixture(hook='Stay a little',pitch=1) {
  const meta={id:'abc',caption:'demo',lyrics:'[Verse 1]\nStay a little!\nStay a little',
    timings:[{text:'Stay a little',measured:false}],studioVersion:'jam-123456789abcdef0'};
  const submitted={model:'m',duration:30,seed:2};
  submitted.sha256=renderDigest({...submitted,tags:meta.caption,lyrics:meta.lyrics});
  const evidence={submitted,trackId:meta.id,studioVersion:meta.studioVersion,
    plan:{pitch,proposedIdeas:[{hook},{hook:'Just two'}]}};
  return {meta,evidence};
}

test('recognition and lyric reuse have separate denominators',()=>{
  const {meta,evidence}=fixture();
  const first=record(meta,evidence);
  meta.timings[0].measured=true;
  const second=record(meta,evidence);
  evidence.plan.pitch=0;
  const third=record(meta,evidence);
  const {all}=summarize([first,second,third]);
  assert.equal(all.anyHit,3);
  assert.equal(all.chosenHit,2);
  assert.equal(all.chosenAnchored,1);
  assert.equal(all.chosenRepeated,2);
  assert.equal(all.otherHits,2);
  assert.equal(all.otherComparisons,2);
  assert.equal(JSON.stringify(all).includes('Stay'),false);
});

test('never attribute an edited master, missing evidence, or a two-word coincidence',()=>{
  const {meta,evidence}=fixture('a little');
  assert.equal(summarize([record(meta,evidence)]).all.eligibleChosen,0);
  assert.equal(record(meta,null),'noRecordedIdeas');
  meta.lyrics+=' changed';
  assert.equal(record(meta,evidence),'unverified');
});

test('stdin can run the audit directly or import it without executing the CLI',()=>{
  const {execFileSync}=require('node:child_process');
  const {readFileSync}=require('node:fs');
  const path=require.resolve('./air-audit.cjs');
  const run=input=>execFileSync(process.execPath,['-'],{input,encoding:'utf8'});
  assert.equal(run('require('+JSON.stringify(path)+')'),'');
  const source=readFileSync(path,'utf8');
  const body='process.argv[2]="--rehearsal"; process.argv[3]="fixture";'+
    'require("node:fs").readFileSync=()=>JSON.stringify({"new-full":[]});';
  assert.throws(()=>execFileSync(process.execPath,['-'],{input:body+source,stdio:'pipe'}),
    /Missing or duplicate trials/);
});
