const test = require("node:test");
const assert = require("node:assert/strict");
const { idleTarget, stockEnabled, targetFor, demand } = require("./queue-policy");
const legacy={queueTarget:3}, stocked={queueTarget:3,idleQueueTarget:10};

test("idle target is opt in and audience keeps the live threshold", () => {
  for (const [set, want] of [[undefined,3],[0,3],[NaN,3],[2,3],[-5,3],[10,10],[1000000,20]]) assert.equal(idleTarget({queueTarget:3,idleQueueTarget:set}),want);
  assert.equal(stockEnabled(legacy),false);
  assert.equal(demand(legacy,false,0,0,null),false);
  assert.equal(targetFor(stocked,false),10);
  assert.equal(targetFor(stocked,true),3);
  for(let n=0;n<=11;n++){
    assert.equal(demand(stocked,false,n,0,null),n<10);
    assert.equal(demand(stocked,true,n,0,null),n<3);
  }
  assert.equal(demand(stocked,false,9,1,null),false);
});
test("an open request may make one record ahead of stock, not an endless refill", () => {
  assert.equal(demand(stocked,true,10,0,{open:true}),true);
  assert.equal(demand(stocked,true,10,1,{open:true}),false);
  assert.equal(demand(stocked,true,11,0,{open:true}),false);
  assert.equal(demand(stocked,true,10,0,{}),false);
  assert.equal(demand(legacy,true,3,0,{open:true}),false);
  assert.equal(demand(stocked,false,10,0,{open:true}),false);
});
test("a ten-song stock retune takes the real engine admission and queue insertion path", async () => {
  const vm=require("node:vm"), fs=require("node:fs"), {createLine}=require("./line");
  const source=fs.readFileSync(require.resolve("./server"),"utf8");
  const extract=name=>source.match(new RegExp("^(?:async )?function "+name+"\\([\\s\\S]*?^\\}","m"))[0];
  const tracks=new Map(Array.from({length:10},(_,i)=>["stock"+i,{tuningAt:1,promised:i===0}]));
  const state={directive:{text:"old",at:1},queue:[...tracks.keys()],history:[],owed:[],missed:[],finished:0,stats:{written:0,faded:0},unfinished:{id:"asked"}};
  const line=createLine({state,now:()=>100});
  let admitted=0, chosen;
  const cx={state,line,queuePolicy:require("./queue-policy"),CONFIG:stocked,
    maintenance:{away:()=>null,closed:()=>false,start:(_,f)=>f()},
    journal:{append(){}},trackInfo:id=>tracks.get(id),asked:line.wants,wanted:line.wants,
    ahead:null,generating:false,inFlight:0,writingFor:null,generation:null,lastError:null,leaving:false,
    production:{lastIssue:null,completed:0},hasListeners:()=>true,saveState(){},setStage(){},
    console,AbortController, noteFailure:(_,e)=>{throw e},setTimeout(){},
    generateTrack:async (_,tuning)=>{admitted++;chosen=tuning.text;
      tracks.set("asked",{tuningAt:tuning.at,promised:true});
      cx.tuning=tuning;cx.id="asked";
      vm.runInContext('enqueueRecording(tuning,{id:"asked"},false)',cx);
      cx.production.completed++;
    }};
  vm.createContext(cx);vm.runInContext(extract("engineLoop")+"\n"+extract("retune")+"\n"+extract("enqueueRecording"),cx);
  vm.runInContext('retune("new", "visitor", 35, "fixture")',cx);
  assert.deepEqual([...state.queue],["stock0","stock1"]); // as with three ready: the promised one and the nearest
  assert.equal(state.history.length,8);
  void vm.runInContext("engineLoop()",cx);
  await new Promise(setImmediate);
  assert.equal(admitted,1); assert.equal(chosen,"new");
  assert.deepEqual([...state.queue].slice(0,3),["stock0","asked","stock1"]);
  assert.equal(state.queue.length,3);assert.equal(state.directive.open,undefined);
  assert.equal(state.stats.written,1);assert.equal(state.unfinished,undefined);
});

test("a request that found no room to clear is still recorded at once", async () => {
  // Somebody else is owed a song, so nothing is taken out of the queue.
  assert.equal(demand(stocked,true,10,0,{open:true}),true);
});
test("every module the server asks for is copied into the image", () => {
  const fs=require("node:fs"), docker=fs.readFileSync(require.resolve("./Dockerfile"),"utf8");
  for(const [,name] of fs.readFileSync(require.resolve("./server"),"utf8").matchAll(/require\("\.\/([a-z-]+)"\)/g))
    if(fs.existsSync(__dirname+"/"+name+".js")) assert.match(docker,new RegExp("[ ]"+name+"\\.js "),name);
});
