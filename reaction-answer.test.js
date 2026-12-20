const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const vm=require("node:vm");
const {createRoom}=require("./room");
const current={id:"0123456789abcdef",startedAt:1000,durationSec:180};
const action="a".repeat(32);
const ticks=()=>{let resolve,reject;const promise=new Promise((ok,bad)=>{resolve=ok;reject=bad;});return {promise,resolve,reject};};

function crowdFixture(){
  const own=ticks(),elements=new Map(),events=[],before=new Set(),fades=[];let stream,posted,now=700;
  const element=()=>({hidden:false,dataset:{},children:[],style:{setProperty(){}},classList:{add(){}},
    append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=[...nodes];},
    addEventListener(){},setAttribute(){},contains(){return true;}, remove(){}, animate(keyframes,options){fades.push({keyframes,options});}});
  const $=key=>{if(!elements.has(key))elements.set(key,element());return elements.get(key);};
  const CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};
  const EventSource=class{constructor(){stream=this;} addEventListener(kind,fn){this[kind]=fn;} close(){}};
  const world={EventSource,crypto:{getRandomValues(bytes){bytes.fill(0xaa);return bytes;}},addEventListener(){},
    dispatchEvent(e){events.push(e);}};
  const context=vm.createContext({window:world,$,mode:"live",state:{current,audience:{moments:[]}},currentTrack:()=>current,
    joined:true,listeningLive:()=>true,audio:{addEventListener(){}},listener:"fixture-listener",
    EventSource,CustomEvent,getComputedStyle:()=>({opacity:".72"}),matchMedia:()=>({matches:true}),performance:{now:()=>now+=200},setTimeout(){},
    document:{createElement:element,addEventListener(){}},render(){},jamToast(text){before.add(text);},
    fetch(url,req){assert.equal(url,"/api/reactions");posted=JSON.parse(req.body);return own.promise;}});
  vm.runInContext(fs.readFileSync("public/crowd.js","utf8"),context);
  return {own,events,fades,alerts:before,click:()=> $("reactions").children[0].onclick({detail:1,pointerType:"touch",clientX:4,clientY:6}),
    sparks:()=> $("rising").children.length,response:()=>posted,echo:e=>stream.reaction({data:JSON.stringify(e)})};
}
function event(seq,clientAction){return {seq,clientAction,id:current.id,startedAt:current.startedAt,kind:"heart",second:7,group:false};}
for(const order of ["live first","reply first","reply lost"]){
  test("the person sees one immediate reaction, not two: "+order,async()=>{
    const f=crowdFixture(),done=f.click();
    assert.equal(f.sparks(),1,"visible before any reply");
    assert.deepEqual(f.events.filter(x=>x.type==="jam:act").map(x=>[x.detail.kind,x.detail.ok]),[["press",true]],"only the press is known before a reply");
    assert.equal(f.response().clientAction,action);
    const own=event(1,action),other=event(2,"b".repeat(32));
    if(order==="reply first"){f.own.resolve({ok:true,json:async()=>own});await done;f.echo(own);}
    else if(order==="live first"){f.echo(own);f.own.resolve({ok:true,json:async()=>own});await done;}
    else {f.own.reject(new Error("lost reply"));await done;f.echo(own);assert.equal(f.alerts.size,1);}
    assert.equal(f.sparks(),1,"the own live echo never adds another spark");
    assert.deepEqual(f.events.filter(x=>x.type==="jam:act").map(x=>[x.detail.kind,x.detail.ok]),
      order==="reply lost" ? [["press",true],["refuse",false]] : [["press",true],["react",true]]);
    f.echo(other);f.echo(other);
    assert.equal(f.sparks(),2,"another person choosing the same emoji remains distinct");
  });
}
test("invalid correlation is refused and the room echoes a valid one without a sticky listener identifier",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"vivid-room-action-"));
  const get={},post={},app={get(k,f){get[k]=f;},post(k,f){post[k]=f;}};
  const clock=8000,room=createRoom({app,dir,current:()=>current,trackInfo:()=>current,now:()=>clock});
  const listener="fixture-listener";
  const call=clientAction=>{
    const res={code:200,status(code){this.code=code;return this;},json(body){this.body=body;return this;},sendStatus(code){this.code=code;return this;}};
    post["/api/reactions"]({body:{listener,id:current.id,startedAt:current.startedAt,kind:"heart",clientAction}},res);
    return res;
  };
  try{
    room.touch(listener);
    assert.equal(call("not-a-correlation").code,400);
    const accepted=call(action);
    assert.equal(accepted.code,200);assert.equal(accepted.body.clientAction,action);
    assert.equal(Object.hasOwn(accepted.body,"listener"),false);
    assert.equal(call("b".repeat(32)).body.seq,accepted.body.seq,"old same-slot idempotency remains");
  } finally {room.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test("library and skip reflect a press immediately and restore the last confirmed look on refusal",async()=>{
  const page=fs.readFileSync("public/index.html","utf8"),stop=ticks(),heart=ticks(),elements=new Map(),paints=[];
  const $=id=>{if(!elements.has(id))elements.set(id,{disabled:false,dataset:{},click(){return this.onclick();}});return elements.get(id);};
  const context=vm.createContext({window:{},$,state:{current,queue:["second"],likes:{},myLikes:[]},mode:"live",listeningLive:()=>true,
    liked:new Set(),listener:"fixture-listener",LS:{get(){return true;},set(){}},audio:{muted:false},
    AbortSignal,fetch(url){return url==="/api/skip"?stop.promise:heart.promise;},jamToast(){},fetchState(){},
    render(){paints.push(vm.runInContext("heartShown('track')",context));}});
  const skip=page.slice(page.indexOf("let skipPending=false;"),page.indexOf("/* ------------------------------------------------------------ up next"));
  const likes=page.slice(page.indexOf("const heartPending="),page.indexOf('$("listenerForm").onsubmit'));
  vm.runInContext("const stationActionTimeoutMs=4000;"+skip+likes,context);
  const skipDone=$("skipBtn").onclick();
  assert.equal($("skipBtn").dataset.pressed,"true");assert.equal($("panelSkip").disabled,true);
  stop.resolve({ok:false});await skipDone;
  assert.equal(Object.hasOwn($("skipBtn").dataset,"pressed"),false);assert.equal($("panelSkip").disabled,false);
  const heartDone=context.window.jamHeart({id:"track"},true);
  assert.equal(paints.at(-1),true,"pending like appears immediately");
  heart.resolve({ok:false});assert.equal(await heartDone,false);assert.equal(paints.at(-1),false);
});

for(const refusal of [409,429,"network"])
  test("an unconfirmed reaction fades at its current opacity and refuses once: "+refusal,async()=>{
    const f=crowdFixture(),done=f.click();
    if(refusal==="network")f.own.reject(new Error("offline"));
    else f.own.resolve({ok:false,status:refusal});
    await done;
    assert.equal(f.fades.length,1);
    assert.deepEqual(Array.from(f.fades[0].keyframes,k=>k.opacity),[".72",0]);
    assert.equal(f.fades[0].options.duration,150);
    assert.deepEqual(f.events.map(e=>[e.detail.kind,e.detail.ok]),[["press",true],["refuse",false]]);
  });

test("skip and like time out and restore buttons and a late like cannot overwrite a poll",async()=>{
  const page=fs.readFileSync("public/index.html","utf8"),elements=new Map(),requests=[];
  const $=id=>{if(!elements.has(id))elements.set(id,{disabled:false,dataset:{},click(){return this.onclick();}});return elements.get(id);};
  const context=vm.createContext({window:{},$,state:{serverNow:1,current,queue:["second"],likes:{},myLikes:[]},mode:"live",listeningLive:()=>true,
    liked:new Set(),listener:"fixture-listener",LS:{get(){return true;},set(){}},audio:{muted:false},
    AbortSignal:{timeout:ms=>({ms})},
    fetch(url,req){
      const reply=ticks();
      requests.push({url,req,reply});
      return reply.promise;
    },jamToast(){},fetchState(){},render(){}});
  const skip=page.slice(page.indexOf("let skipPending=false;"),page.indexOf("/* ------------------------------------------------------------ up next"));
  const likes=page.slice(page.indexOf("const heartPending="),page.indexOf('$("listenerForm").onsubmit'));
  vm.runInContext("const stationActionTimeoutMs=4000;"+skip+likes,context);
  const skipping=$("skipBtn").onclick(), liking=context.window.jamHeart({id:"track"},true);
  assert.equal(requests[0].req.signal?.ms,4000);
  assert.equal(requests[1].req.signal?.ms,4000);
  for(const {reply} of requests)reply.reject(new Error("TimeoutError"));
  await skipping;
  assert.equal(await liking,false);
  assert.equal($("panelSkip").disabled,false);
  assert.equal(vm.runInContext("heartShown('track')",context),false);
  const late=context.window.jamHeart({id:"track"},true);
  context.state={...context.state,serverNow:2,likes:{track:17}};
  requests[2].reply.resolve({ok:true,json:async()=>({likes:3})});
  assert.equal(await late,true);
  assert.equal(context.state.likes.track,17);
  assert.equal(vm.runInContext("heartShown('track')",context),true);
});

test("the play control starts as Play and describes live mute and private pause separately",()=>{
  const page=fs.readFileSync("public/index.html","utf8"),elements=new Map();
  assert.match(page,/<button[^>]*id="playBtn"[^>]*title="Play" aria-label="Play"[^>]*>[^]*?<span id="playLabel">Play<\/span>/);
  const $=id=>{if(!elements.has(id))elements.set(id,{setAttribute(k,v){this[k]=v;}});return elements.get(id);};
  const run=vm.createContext({$,castCtrl:null,mode:"live",audio:{paused:false,muted:false},state:{},slept:false,
    joined:true,wantsAudio:true,engine:{state:()=>({observed:"playing",reason:"live"})},publishPlayback(){}});
  const code=page.slice(page.indexOf("function updatePlayBtn()"),page.indexOf("// Freeze the aired order"));
  vm.runInContext(code,run);
  const cases=[["live",false,false,"Mute"],["live",false,true,"Unmute"],["live",true,false,"Play"],
    ["archive",true,false,"Play"],["archive",false,false,"Pause"]];
  for(const [mode,paused,muted,label] of cases){
    run.mode=mode;run.audio={paused,muted};vm.runInContext("updatePlayBtn()",run);
    assert.equal($("playBtn")["aria-label"],label);
    assert.equal($("playLabel").textContent,label);
  }
});
