const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const window={};
vm.runInNewContext(fs.readFileSync("public/rhythm.js","utf8"),{window});
function input(){
  const data=new Float32Array(1024).fill(-Infinity);
  const node={context:{sampleRate:48000},fftSize:2048,frequencyBinCount:1024,
    getFloatFrequencyData(out){out.set(data);}};
  const meter=window.createRhythm();
  return {data, sample:(t,dt=1/60,on=true,id="a")=>meter.update(node,t,dt,on,id)};
}
for(const fps of [24,30,60,120]){
  test("alternating kicks and offbeat treble at "+fps+" fps",()=>{
    const {sample,data}=input();
    const beats=[];
    for(let frame=0;frame<fps*9;frame++){
      const t=frame/fps;
      data.fill(-Infinity);
      const kick=t>=.5 && t% .5<.095;
      const hat=t% .5>=.25 && t% .5<.33;
      if(kick)data.fill(t<4?-22:-46,1,6);
      if(hat){data.fill(-55,1,6);data.fill(-24,190,370);}
      const state=sample(t,1/fps);
      if(state.beat)beats.push(t);
      assert.equal(Object.hasOwn(state,"shimmer"),false);
    }
    assert.deepEqual(beats,Array.from({length:17},(_,i)=>(i+1)*.5));
  });
}
test("sustained tones, silence, seeks, pauses and song changes cannot invent beats",()=>{
  const {sample,data}=input();
  data.fill(-23,1,76);
  for(let i=0;i<120;i++)assert.equal(sample(i/60).beat,false);
  assert.ok(sample(2).swell>.4);
  data.fill(-Infinity);
  sample(2.1);
  data.fill(-18);
  for(const s of [[55],[1],[1.1,.01,false],[1.2],[1.3,.01,true,"b"]]){
    const e=sample(...s);
    assert.equal(e.beat,false);
    assert.equal(e.kick,0);
  }
});
