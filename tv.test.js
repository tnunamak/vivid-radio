const test=require("node:test");
const assert=require("node:assert/strict");
const express=require("express");
const {once}=require("node:events");
const {installTV}=require("./tv");

test("a TV wakes one publisher and receives a sliding, cross-origin playlist",async t=>{
  const app=express();
  installTV(app,"fixture");
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>{server.closeAllConnections();server.close();});
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port+"/api/tv/";
  const headers={Authorization:"Bearer fixture","Content-Type":"video/mp2t"};
  const data=Buffer.alloc(188);data[0]=0x47;
  const publish=()=>fetch(base+"segment?duration=1.52",{method:"POST",headers,body:data});
  assert.equal((await publish()).status,410);
  assert.equal((await fetch(base+"segment",{method:"POST"})).status,403);
  const demand=fetch(base+"demand",{headers});
  const tv=fetch(base+"live.m3u8");
  assert.equal((await (await demand).json()).watching,true);
  for(let n=0;n<3;n++)assert.equal((await publish()).status,204);
  const response=await tv;
  assert.equal(response.headers.get("access-control-allow-origin"),"*");
  assert.match(await response.text(),/1\.ts\n#EXTINF:1\.5200,\n2\.ts\n#EXTINF:1\.5200,\n3\.ts/);
  for(let n=0;n<9;n++)await publish();
  assert.match(await (await fetch(base+"live.m3u8")).text(),/MEDIA-SEQUENCE:6\n/);
  assert.equal((await fetch(base+"1.ts")).status,404);
  assert.deepEqual(Buffer.from(await (await fetch(base+"12.ts")).arrayBuffer()),data);
});

// Supply only sender APIs. Receiver-only constructors must never be used.
test("a failed Cast handoff can retry, and TV keeps a single stream across track changes",async()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const html=fs.readFileSync("public/index.html","utf8");
  const code=html.slice(html.indexOf("const tvPage ="),html.indexOf("let toastTimer"))+
    html.slice(html.indexOf("function readyCast()"),html.indexOf("const SLEEPS"));
  const buttons={},loads=[],listeners=[];
  let current,playback,fail=true,pauses=0,resumes=0;
  let volume=.34,muted=false,onVolume;
  const session={
    getVolume:()=>volume,isMute:()=>muted,
    async setVolume(v){volume=v;onVolume?.();},
    async setMute(v){muted=v;onVolume?.();},
    addEventListener(_,fn){onVolume=fn;},
    removeEventListener(){onVolume=null;},
    getCastDevice:()=>({friendlyName:"Living Room Audio"}),
    getMediaSession:()=>playback,
    async loadMedia(request){
      loads.push(request);
      if(fail)throw Error("receiver rejected");
      playback={playerState:"BUFFERING",media:request.media};
    },
  };
  const ctx={
    setOptions(){},getCurrentSession:()=>current,
    addEventListener(_,fn){listeners.push(fn)},
    async requestSession(){current=session;listeners[0]({sessionState:"start"})},
    endSession(){current=null;listeners[0]({sessionState:"end"})},
  };
  const env={
    location:new URL("https://radio.vivid.fish/"),joined:true,slept:false,wantsAudio:true,mode:"live",
    state:{current:{id:"one",title:"Song",startedAt:0}},serverNow:()=>9000,
    $:id=>buttons[id]??={hidden:true,classList:{toggle(){}},setAttribute(){},style:{}},
    audio:{pause(){pauses++}},alignLive(){resumes++},ensureAnalyser(){},updatePlayBtn(){},jamToast(){},
    console:{warn(){}},AbortSignal,addEventListener(){},setTimeout:(fn,ms)=>{if(ms===250)setTimeout(fn,1)},
    fetch:async()=>({ok:true,text:async()=>"#EXTM3U\n"}),
    chrome:{cast:{AutoJoinPolicy:{},media:{
      MediaInfo:class{constructor(url,type){this.contentId=url;this.contentType=type}},
      LoadRequest:class{constructor(media){this.media=media}},
      GenericMediaMetadata:class{},PlayerState:{PLAYING:"PLAYING"},StreamType:{LIVE:"LIVE"}
    }}},
    cast:{framework:{CastContext:{getInstance:()=>ctx},CastContextEventType:{},SessionEventType:{VOLUME_CHANGED:"volume"},SessionState:{SESSION_STARTED:"start",SESSION_RESUMED:"resume",SESSION_ENDED:"end"},
      RemotePlayer:class{},RemotePlayerController:class{addEventListener(){}},RemotePlayerEventType:{}}},
  };
  env.window=env;
  vm.runInNewContext(code,env);
  const settle=()=>new Promise(r=>setTimeout(r,10));
  buttons.castBtn.onclick();await settle();
  assert.equal(pauses,0);
  assert.equal(current,null);
  buttons.castBtn.onclick();await settle();
  assert.equal(current,null);
  fail=false;
  buttons.castBtn.onclick();await settle();
  assert.equal(pauses,0);
  playback.playerState="PLAYING";await settle();
  assert.equal(pauses,1);
  assert.equal(loads.at(-1).currentTime,9);
  assert.equal(buttons.castRemote.hidden,false);
  assert.equal(buttons.castDevice.textContent,"Living Room Audio");
  assert.equal(Number(buttons.castVolume.value),34);
  buttons.castVolume.value="57";
  buttons.castVolume.oninput();
  await settle();
  assert.equal(volume,.57);
  await buttons.castMute.onclick();
  assert.equal(muted,true);
  volume=.23;onVolume();
  assert.equal(Number(buttons.castVolume.value),23);
  assert.equal(buttons.castLevel.textContent,"23%");
  await buttons.castMute.onclick();
  assert.equal(muted,false);
  const end=ctx.endSession;
  ctx.endSession=()=>{throw Error("unavailable")};
  buttons.stopCast.onclick();
  assert.equal(buttons.castRemote.hidden,false,"keep the remote available if disconnect fails");
  assert.equal(resumes,0);
  ctx.endSession=end;
  buttons.stopCast.onclick();
  assert.equal(resumes,1);
  assert.equal(buttons.castRemote.hidden,true);
  assert.equal(onVolume,null);
  buttons.tvBtn.onclick();await settle();
  playback.playerState="PLAYING";await settle();
  assert.equal(pauses,2);
  assert.equal(loads.at(-1).media.streamType,"LIVE");
  assert.match(loads.at(-1).media.contentId,/live\.m3u8$/);
  assert.equal(loads.at(-1).currentTime,undefined);
  env.state.current.id="two";
  await env.castLoadCurrent(false);
  assert.equal(loads.length,4);
  assert.equal(listeners.length,1);
  buttons.stopCast.onclick();
  assert.equal(resumes,2);
  current=session;
  playback.playerState="PAUSED";
  listeners[0]({sessionState:"resume"});
  await settle();
  assert.equal(buttons.castRemote.hidden,false);
  assert.equal(loads.length,4,"reconnecting must not restart a paused TV");
  buttons.stopCast.onclick();
  assert.equal(current,null);
});
