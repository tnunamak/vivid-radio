const test = require("node:test");
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {alignLines} = require("./lyric-alignment");
const {lyricEvidence, measurePcm, renderDigest, saveEvidence} = require("./studio-evidence");

test("short hooks need a unique continuous phrase in both words and recording", () => {
  const match = (lyrics, text) => alignLines(lyrics,[{start:0,end:4,text}]).map(l=>l.measured);
  assert.deepEqual(match("Stay\nCloser", "stay closer"),[true,true]);
  assert.deepEqual(match("Vuelve\nA mi lado", "vuelve a mi lado"),[true,true]);
  assert.deepEqual(match("Stay", "stay"), [false]);
  assert.deepEqual(match("Stay\nCloser", "stay far closer"),[false,false]);
  assert.deepEqual(match("Stay\nCloser", "stay closer stay closer"),[false,false]);
  assert.deepEqual(match("Stay\nCloser\nStay\nCloser","stay closer"),[false,false,false,false]);
  const gap = alignLines("Stay\nCloser",[{start:0,end:4,text:"stay"},{start:8,end:12,text:"closer"}]);
  assert.ok(gap.every(l=>!l.measured));
});

test("lack of alignment evidence is distinct from observing no matches", () => {
  const lyrics="Stay\nCloser";
  const timings=alignLines(lyrics,[]);
  for (const [meta,status,matched] of [
    [{lyrics:"[Instrumental]"},"instrumental-request",null],
    [{lyrics},"unavailable",null],
    [{lyrics,timings,timingStats:{failed:true}},"failed",null],
    [{lyrics,timings,timingStats:{windows:1,failedWindows:1}},"failed",null],
    [{lyrics,timings,timingStats:{windows:2,failedWindows:1}},"partial",0],
    [{lyrics,timings},"analyzed",0],
  ]) {
    const e=lyricEvidence(meta);
    assert.equal(e.status,status);
    assert.equal(e.matchedLines,matched);
  }
});

test("level measurements come from the master and keep the order of quiet and loud passages",()=>{
  const block = level => {
    const buf=Buffer.alloc(48000);
    for(let i=0;i<buf.length;i+=2) buf.writeInt16LE(level,i);
    return buf;
  };
  const quiet=block(4096), loud=block(16384), zero=block(0);
  const pcm=Buffer.concat([quiet,loud,zero]);
  const a=measurePcm(pcm,true), b=measurePcm(Buffer.concat([loud,quiet,zero]),true);
  assert.equal(a.pcmSha256,createHash("sha256").update(pcm).digest("hex"));
  assert.notEqual(a.pcmSha256,b.pcmSha256);
  assert.deepEqual(a.rmsDbfs3s,[-18.06,-6.02,null]);
  assert.deepEqual(b.rmsDbfs3s,[-6.02,-18.06,null]);
  assert.deepEqual(measurePcm(pcm,false),{duration:9,rms:Math.sqrt((.125**2+.5**2)/3),tail:0,silence:3});
  assert.equal(a.rms,b.rms);
  assert.equal(a.tail,0);
  assert.equal(a.silence,3);
});

test("a changed recording brief invalidates its fingerprint and optional storage can fail",()=>{
  const req={model:"song",tags:"a",lyrics:"x",duration:90};
  for (const field of Object.keys(req))
    assert.notEqual(renderDigest(req),renderDigest({...req,[field]:"other"}));
  assert.equal(saveEvidence(__filename,{id:"fixture",lyrics:"x"},{},req,{},"writer",false),null);
});

test("the offline audit never credits a different recording, lyric or attempt",()=>{
  const {auditRecording}=require("./scripts/eval/recording.cjs");
  const meta={id:"test",attempt:"a",caption:"fast",lyrics:"Speak softly"};
  const pcm=Buffer.alloc(16000*60,16);
  const record={version:1,trackId:meta.id,attempt:meta.attempt,plan:{effect:"silence"},
    submitted:{model:"song",duration:90,sha256:renderDigest({model:"song",duration:90,tags:"fast",lyrics:meta.lyrics})},
    observed:{master:measurePcm(pcm,true)}};
  const fileHash = record.observed.master.fileSha256 = "a".repeat(64);
  assert.equal(auditRecording(meta,pcm,record).evidence,"mismatch");
  assert.equal(auditRecording(meta,pcm,record,fileHash).evidence,"verified");
  assert.equal(auditRecording(meta,pcm,record,fileHash).interiorSpreadDb,0);
  assert.equal(auditRecording(meta,pcm).evidence,"legacy-or-missing");
  assert.equal(auditRecording(meta,pcm).plan,null);
  for(const [other,expected] of [[{lyrics:"Shout"},"submitted"],[{caption:"slow"},"submitted"],[{attempt:"b"},"identity"]]){
    const row=auditRecording({...meta,...other},pcm,record,fileHash);
    assert.deepEqual(row.issues,[expected]);
    assert.equal(row.plan,null);
  }
  const changed=Buffer.from(pcm);
  changed[100]++;
  assert.deepEqual(auditRecording(meta,pcm,record,"b".repeat(64)).issues,["audio"]);
  const decoded = auditRecording(meta,changed,record,fileHash);
  assert.equal(decoded.sameDecode,false);
  assert.equal(decoded.evidence,"verified");
});

test("seed zero is part of the recording identity and old unseeded digests still verify", () => {
  const body = {model:"music", tags:"test", lyrics:"[Instrumental]", duration:180};
  assert.equal(renderDigest(body), createHash("sha256").update(JSON.stringify(body)).digest("hex"));
  assert.notEqual(renderDigest({...body,seed:0}), renderDigest(body));
  assert.notEqual(renderDigest({...body,seed:0}), renderDigest({...body,seed:1}));
});

test("studio identity changes with production code and model selection, never listener data or keys",()=>{
  const {studioVersion}=require("./studio-evidence");
  const read=name=>"source of "+name;
  const options={musicModel:"music",llmModel:"writer"};
  const v=studioVersion(options,read);
  assert.equal(v,studioVersion({...options,apiKey:"secret",queueTarget:3},read));
  assert.notEqual(v,studioVersion({...options,llmModel:"new"},read));
  for(const file of ["director.js","mastering.js","music-research.js","studio-log.js"])
    assert.notEqual(v,studioVersion(options,name=>name===file?"changed":read(name)));
});

test("only the matching written attempt can supply a private premise after restart",t=>{
  const fs=require("node:fs");
  const dir=fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(),"premise-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const {createStudioLog}=require("./studio-log");
  const journal=createStudioLog(dir,"test");
  journal.append("written",{at:1},"abc",{premise:"A shared secret"});
  journal.append("discarded",{at:1},"def",{premise:"Wrong"});
  const saved=createStudioLog(dir,"test");
  assert.equal(saved.premiseFor({tuningAt:1,attempt:"abc"}),"A shared secret");
  assert.equal(saved.premiseFor({tuningAt:2,attempt:"abc"}),undefined);
  assert.equal(saved.premiseFor({tuningAt:1,attempt:"def"}),undefined);
  assert.equal(saved.premiseFor({}),undefined);
  const ideas=[{premise:"A shared secret",hook:"Between us"}];
  const song={intent:{premise:"A different secret",pitch:0},proposedIdeas:ideas};
  saveEvidence(dir,{id:"fixture",lyrics:"Our secret"},song,{lyrics:"Our secret"},{},"writer",false);
  const {plan}=JSON.parse(fs.readFileSync(dir+"/studio.json"));
  assert.deepEqual(plan.proposedIdeas,ideas);
  assert.equal(plan.premise,song.intent.premise);
  assert.equal(plan.pitch,0);
});

test("the station image keeps the optional lyric sketch off and fingerprints the writer in use",()=>{
  const {readFileSync}=require("node:fs");
  const image=readFileSync("Dockerfile","utf8").split(/^FROM /m).at(-1);
  const server=readFileSync("server.js","utf8");
  const config=server.slice(server.indexOf("const CONFIG ="),server.indexOf("const currentShift ="));
  const setting=image.match(/\bJAM_SONGWRITER=(\S+)/)?.[1];
  function producer(env) {
    return require("node:vm").runInNewContext(config+"\n;({config:CONFIG,studioVersion,hostedVersion})",
      {process:{env},path:require("node:path"),__dirname,require});
  }
  const base=producer({JAM_SONGWRITER:setting});
  assert.equal(base.config.lyricSketch,false);
  assert.equal(setting,"off");
  const trial=producer({JAM_SONGWRITER:"on"});
  assert.equal(trial.config.lyricSketch,true);
  assert.equal(base.config.llmModel,trial.config.llmModel);
  assert.equal(base.config.musicModel,trial.config.musicModel);
  assert.notEqual(base.studioVersion,trial.studioVersion);
  assert.equal(base.studioVersion,require("./studio-evidence").studioVersion({...trial.config,lyricSketch:false}));
  assert.equal(producer({JAM_SONGWRITER:"on",LLM_MODEL:"other"}).config.lyricSketch,false);
});
