const test = require("node:test");
const assert = require("node:assert/strict");
const {chooseGain,masterAudio} = require("./mastering");
const {measureArc} = require("./scripts/eval/arc.cjs");
const {decode} = require("./recording-score");
const fs = require("node:fs"), path = require("node:path");

test("fixed gain respects both peak headroom and station loudness", () => {
  const gain = (input_i,input_tp) => chooseGain({input_i,input_tp});
  assert.equal(gain("-12","-1"),-2);
  assert.equal(gain("-16","-6"),2);
  assert.equal(gain("-14","1"),-2.5);
  assert.equal(gain("-18","0"),null);
  assert.equal(gain("-40","-30"),null);
  assert.equal(gain("-inf","-inf"),null);
  assert.equal(gain(undefined,1),null);
});

test("a quiet opening and return survive the production encoder", async t => {
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"jam-level-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const input=path.join(dir,"test.flac"), output=path.join(dir,"test.mp3");
  require("node:child_process").execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=0.4*sin(440*2*PI*t)*if(between(t\\,7\\,13)\\,1\\,0.1):s=44100:d=20",input]);
  const before=measureArc(await decode(input));
  assert.ok(before.contrastDb > 19);
  const mode=await masterAudio(input,output,"afade=t=out:st=19:d=1");
  assert.equal(mode.mode,"fixed");
  const after=measureArc(await decode(output));
  assert.ok(Math.abs(before.riseDb-after.riseDb)<0.2);
  assert.ok(Math.abs(before.fallDb-after.fallDb)<0.2);
});
