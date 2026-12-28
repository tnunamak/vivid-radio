const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {spawn,execFileSync} = require('node:child_process');
const {setTimeout:delay} = require('node:timers/promises');
const {invite, installPrivate} = require('./private-access');
const {createRenderLane} = require('./render-lane');

test('a private room and its draft survive a restart without granting access to another room', async t => {
  const express = require('express');
  const {Readable} = require('node:stream');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'private-restart-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dir = path.join(root,'owner');
  const creates = [];
  function boot(storage) {
    const router = express.Router();
    installPrivate(router, storage, {
      snapshot() {return {stations:[]};},
      create(body,room) {creates.push({body,room}); return {id:'saved'};},
    });
    return (url, cookie='', data, stamp) => new Promise((resolve,reject) => {
      const body = data && Buffer.from(JSON.stringify(data));
      const headers = {cookie, 'x-jam-private':'1','content-type':'application/json'};
      if (stamp) headers['x-jam-room'] = stamp;
      if (body) headers['content-length'] = String(body.length);
      const req = Object.assign(Readable.from(body ? [body] : []), {
        url:'/api/private'+url, method:body?'POST':'GET', headers,
        get:express.request.get, is:express.request.is,
      });
      Object.defineProperty(req,'path',{get(){return this.url.split('?')[0];}});
      const result = {status:200};
      router(req, {
        set(k,v) {if (k==='X-Jam-Room') result.stamp=v; return this;},
        status(code) {result.status=code; return this;},
        cookie(k,v) {result.cookie=k+'='+v; return this;},
        sendStatus(code) {resolve({...result,status:code});},
        json(data) {resolve({...result,data});},
      }, err=>reject(err || Error('No route')));
    });
  }
  const first = boot(dir);
  const browser = (await first('/browser','',{})).cookie;
  const peer = (await first('/browser','',{})).cookie;
  const token = invite(dir);
  const owner = (await first('/unlock','',{token})).cookie;
  const stamp = (await first('/access',browser)).stamp;
  const paired = (await first('',owner)).stamp;
  assert.match(stamp,/^[\w-]{43}$/);
  assert.notEqual(stamp,paired);
  const restarted = boot(dir);
  assert.equal((await restarted('',browser)).stamp,stamp);
  assert.equal((await restarted('/access',owner)).stamp,paired);
  assert.equal((await restarted('/unlock','',{token})).status,403);
  const draft = {kind:'station',text:'Keep the brushes',from:[{track:'song'}]};
  assert.equal((await restarted('','',draft,stamp)).status,412);
  assert.equal((await restarted('',peer,draft,stamp)).status,412);
  assert.equal((await restarted('',browser,draft,paired)).status,412);
  assert.notEqual((await boot(path.join(root,'elsewhere'))('/access',browser)).stamp,stamp);
  assert.equal(creates.length,0);
  assert.equal((await restarted('',browser,draft,stamp)).status,201);
  assert.equal(creates.length,1);
  assert.deepEqual(creates[0].body,draft);
  assert.notEqual(creates[0].room,stamp);
  assert.ok(!browser.includes(stamp));
  const renewed = (await restarted('/unlock','',{token:invite(dir)})).cookie;
  const oldOwner = await restarted('',owner);
  assert.equal(oldOwner.status,200);
  assert.equal(oldOwner.stamp,undefined);
  assert.equal((await boot(dir)('/access',renewed)).stamp,paired);

  const key = path.join(dir,'room-stamp.key');
  assert.equal(fs.statSync(key).mode & 0o777,0o600);
  fs.writeFileSync(key,'short');
  assert.throws(()=>boot(dir),/comparison key/);
  assert.equal(fs.readFileSync(key,'utf8'),'short');
  assert.equal((await restarted('/access',renewed)).stamp,paired);
  assert.equal((await restarted('/access',browser)).stamp,stamp);
});

test('a failed first write does not publish a partial room key or consume an invitation', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'private-key-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  invite(dir);
  const invitation = fs.readFileSync(path.join(dir,'invite.json'));
  const fail = t.mock.method(fs,'writeFileSync',()=>{throw Error('no space');});
  try {
    assert.throws(()=>installPrivate(require('express').Router(),dir,{}),/no space/);
  } finally {
    fail.mock.restore();
  }
  assert.deepEqual(fs.readdirSync(dir),['invite.json']);
  assert.deepEqual(fs.readFileSync(path.join(dir,'invite.json')),invitation);
});

test('one recorder drops cancelled waiters and releases after a failed render',async()=>{
  const lane = createRenderLane();
  const calls = [];
  const start = (n,controller=new AbortController())=>lane.run(controller.signal,async()=>{
    calls.push(n);
    await delay(5);
    assert.equal(calls.at(-1),n);
    if(n===1) throw Error('render failed');
    return n;
  });
  const pending = new AbortController();
  const first = assert.rejects(start(1),/render failed/);
  const drop = assert.rejects(start(2,pending),/abort/i);
  const third = start(3);
  pending.abort();
  await Promise.all([first,drop,third]);
  assert.deepEqual(calls,[1,3]);
  assert.equal(lane.busy,false);
});

test('a paired browser can make a song without affecting the shared station', {timeout:30000}, async t=>{
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'private-station-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const source = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=220:duration=65','-f','flac','pipe:1'],{maxBuffer:4e6});
  let renders = 0;
  const reads=[], recordings=[];
  const gateway = require('node:http').createServer(async(req,res)=>{
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    const body=chunks.length ? JSON.parse(Buffer.concat(chunks)) : {};
    if(req.url.endsWith('/audio/generate')){
      recordings.push(body);
      renders++;
      return res.end(source);
    }
    const song={title:'Indigo',intent:{effect:'An intimate trio'},caption:'A plucked violin line gives way to a rumbling bass and a high, surprisingly fragile solo.',tags:['club'],lyrics:'[Instrumental]'};
    let result=song;
    const text=body.messages?.[1]?.content;
    if (text?.includes('"selectedSound"')) {
      const request=JSON.parse(text);
      reads.push(request);
      if (request.request) result={essentials:'A bass-led instrumental with string swells.',routes:[{brief:'Slow funk for plucked strings.',voice:'instrumental'}]};
      else if(request.draft) result={decision:'keep'};
    }
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}],data:[{b64_json:'YWJj'}]}));
  });
  gateway.listen(0,'127.0.0.1');
  await once(gateway,'listening');
  t.after(()=>gateway.close());
  const child=spawn(process.execPath,['server.js'],{env:{...process.env,DATA_DIR:root,PORT:'0',LLM_MODEL:'fixture',AZIZAM_API_KEY:'fixture',AZIZAM_BASE:'http://127.0.0.1:'+gateway.address().port}});
  let errors='';
  child.stderr.on('data',s=>errors+=s);
  t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,'exit');}});
  const [line]=await once(child.stdout,'data');
  const url='http://127.0.0.1:'+String(line).match(/listening on :(\d+)/)[1];
  let cookie='';
  const api=(p='',method='GET',body={},headers={})=>fetch(url+'/api/private'+p,{method,headers:{cookie,'X-Jam-Private':'1','Content-Type':'application/json',...headers},body:method==='GET'?undefined:JSON.stringify(body)});
  const unopened=await api('?admin=1');
  assert.equal(unopened.status,200);
  assert.equal(unopened.headers.get('set-cookie'),null);
  assert.deepEqual(await unopened.json(),{stations:[],kept:[],studio:{streams:0,freshEvery:1,full:false}});
  const room=()=>fetch(url+'/studio/listen.html?admin=1',{headers:{cookie},redirect:'manual'});
  assert.equal((await room()).status,302);
  assert.equal((await api('/access')).status,200);
  const token=invite(path.join(root,'owner'));
  const pair=await api('/unlock','POST',{token});
  assert.equal(pair.status,204);
  const issued=pair.headers.get('set-cookie');
  for(const part of ['Secure','HttpOnly','SameSite=Strict','Path=/']) assert.ok(issued.includes(part));
  cookie=issued.split(';')[0];
  const access=await api('/access');
  assert.equal(access.status,204);
  const roomStamp=access.headers.get('X-Jam-Room');
  assert.match(roomStamp,/^[\w-]{43}$/);
  assert.ok(!cookie.includes(roomStamp));
  assert.equal((await api()).headers.get('X-Jam-Room'),roomStamp);
  assert.equal((await room()).headers.get('location'),'/#stations');
  assert.equal((await api('/unlock','POST',{token})).status,403);
  const song={kind:'song',name:'Only here',text:'An instrumental about purple marmalade'};
  assert.equal((await api('','POST',song,{'X-Jam-Private':''})).status,403);
  assert.equal((await api('','POST',song,{'Sec-Fetch-Site':'cross-site'})).status,403);
  const {id}=await (await api('','POST',song)).json();
  let station;
  for(let n=0;n<150;n++){
    station=(await (await api()).json()).stations[0];
    if(station.tracks.length || station.stage==='failed') break;
    await delay(100);
  }
  assert.equal(station.tracks.length,1,JSON.stringify(station)+errors);
  assert.equal(renders,1);
  const track=station.tracks[0].id;
  const more={kind:'station',from:[{station:id,track}]};
  const draft={'X-Jam-Room':roomStamp};
  assert.equal((await api('','POST',more)).status,412);
  const made=await api('','POST',more,draft);
  assert.equal(made.status,201);
  const created=await made.json();
  assert.deepEqual(Object.keys(created),['id','station','studio']);
  assert.equal(created.station.id,created.id);
  assert.equal((await api('/'+created.id,'DELETE')).status,204);
  // The public shelf and the private media tree have disjoint lookups.
  assert.equal((await api('','POST',{...more,from:[{track}]},draft)).status,404);
  const saved='a123456789abcdef';
  const dir=path.join(root,'library',saved);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'meta.json'),JSON.stringify({id:saved,tags:'funk, strings',file:'audio.mp3',
    title:'Narrow stairs',lyrics:'The pear turns blue',directive:'Sing about elevators'}));
  const mix={...more,from:[...more.from,{track:saved}],text:'No vocals.'};
  assert.equal((await api('','POST',mix,draft)).status,404);
  fs.writeFileSync(path.join(dir,'audio.mp3'),'test');
  const mixed=await api('','POST',mix,draft);
  assert.equal(mixed.status,201);
  const mixedId=(await mixed.json()).id;
  assert.equal((await api('/'+mixedId,'POST',mix,{'X-Jam-Room':'stale'})).status,412);
  assert.equal(renders,1);
  const presence=await api('/'+mixedId+'/presence','POST');
  assert.equal(presence.status,200);
  assert.equal((await presence.json()).station.id,mixedId);
  for(let n=0;n<60 && renders===1;n++) await delay(50);
  assert.equal(renders,2,errors.slice(-300));
  assert.equal(reads[0].request,mix.text);
  const writer=reads.find(r=>r.listener);
  assert.equal(writer.listener,mix.text);
  assert.equal(writer.requestedSound,'Slow funk for plucked strings.');
  assert.deepEqual(writer.selectedSound,reads[0].selectedSound);
  assert.equal(writer.selectedSound.recordings,2);
  assert.match(JSON.stringify(writer.selectedSound),/violin/);
  assert.match(JSON.stringify(writer.selectedSound),/funk/);
  for (const raw of ['marmalade','Narrow stairs','pear turns blue','elevators',track,saved])
    assert.ok(!JSON.stringify(reads).includes(raw));
  assert.equal(recordings[1].tags,'A plucked violin line gives way to a rumbling bass and a high, surprisingly fragile solo.');
  assert.equal(recordings[1].lyrics,'[Instrumental]');
  assert.equal(recordings[1].selectedSound,undefined);
  assert.equal((await api('/'+mixedId,'DELETE')).status,204);
  fs.rmSync(dir,{recursive:true});
  const media='/'+id+'/audio/'+track;
  const range=await api(media,'GET',null,{range:'bytes=0-63'});
  assert.equal(range.status,206);
  assert.equal((await range.arrayBuffer()).byteLength,64);
  assert.match(range.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(url+'/api/private'+media)).status,403);
  assert.equal((await fetch(url+'/audio/'+track)).status,404);
  // Its beats: for whoever may hear it, and for nobody else.
  const beats='/'+id+'/score/'+track, scored=await api(beats);
  assert.equal(scored.status,200,errors.slice(-300));
  assert.match(scored.headers.get('cache-control'),/no-store/);
  const read=await scored.json();
  assert.equal(read.id,track);
  assert.ok(read.sheet.arc.length>=120 && Math.abs(read.sheet.durationMs-65000)<1500);
  assert.equal((await fetch(url+'/api/private'+beats)).status,403);
  assert.equal((await fetch(url+'/api/score/'+track)).status,404);
  assert.equal((await api('/'+id+'/score/'+'0'.repeat(16))).status,404);
  const shared=await (await fetch(url+'/api/state?preview=1')).json();
  assert.equal(shared.directive.text,'');
  assert.equal(shared.current,null);
  assert.doesNotMatch(JSON.stringify(shared),/marmalade|Indigo/);
  const owner=cookie;
  cookie='';
  const admin=await fetch(url+'/admin',{redirect:'manual'});
  assert.equal(admin.status,302);
  assert.equal(admin.headers.get('location'),'/#stations');
  const start=await api('','POST',{text:'A new browser station'});
  assert.equal(start.status,201);
  cookie=start.headers.get('set-cookie').split(';')[0];
  assert.equal((await room()).status,302);
  const initial=await start.json();
  assert.equal((await (await api()).json()).stations[0].id,initial.id);
  assert.equal((await api('/'+initial.id,'DELETE')).status,204);
  assert.equal((await api(beats)).status,404,'another room never learns the beats');
  const secondStamp=(await api('/access')).headers.get('X-Jam-Room');
  assert.ok(secondStamp && secondStamp !== roomStamp);
  assert.equal((await api('','POST',more,draft)).status,412);
  assert.equal((await api('','POST',more,{'X-Jam-Room':secondStamp})).status,404);
  assert.deepEqual((await (await api()).json()).stations,[]);
  assert.equal((await api(media)).status,404);
  assert.equal((await api('/'+id,'DELETE')).status,404);
  assert.equal((await api('/'+id,'POST',{text:'changed'})).status,404);
  const own=await (await api('','POST',{kind:'station',text:'only here',room:'owner'})).json();
  assert.equal((await api('/browser','POST')).headers.get('set-cookie'),null);
  assert.equal((await (await api()).json()).stations[0].id,own.id);
  assert.equal((await api('/'+own.id,'DELETE')).status,204);
  await api('/lock','POST');
  cookie=owner;
  assert.equal((await api('/'+id,'DELETE')).status,204);
  assert.equal((await api(media)).status,404);
  assert.equal((await api('/lock','POST')).status,204);
  assert.deepEqual((await (await api()).json()).stations,[]);
});

test('the beats of a personal song end with an answer whatever happens while they are read', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'private-beats-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  let there = true, read;
  const app = require('express')();
  installPrivate(app,path.join(root,'owner'),{snapshot:()=>({stations:[]}),file(){if(there==='broken')throw Error('disk');return there?'/a/song':null;}},{score:(...args)=>read(...args)});
  const server = app.listen(0,'127.0.0.1'); await once(server,'listening'); t.after(()=>server.close());
  const url = 'http://127.0.0.1:'+server.address().port+'/api/private', json = {'x-jam-private':'1','content-type':'application/json'};
  const cookie = (await fetch(url+'/browser',{method:'POST',headers:json,body:'{}'})).headers.get('set-cookie').split(';')[0];
  const beats = () => fetch(url+'/a/score/b',{headers:{cookie},signal:AbortSignal.timeout(5000)}), sheet = {arc:[]};
  read = async (key,file)=>{assert.deepEqual([key,file],['a/b','/a/song']);return sheet;};
  assert.deepEqual(await (await beats()).json(),{id:'b',sheet});
  read = async ()=>null; assert.equal((await beats()).status,204);
  read = async ()=>{throw Error('worker');}; assert.equal((await beats()).status,500);
  read = async ()=>{there=false;return sheet;}; assert.equal((await beats()).status,404,'removed while it was read');
  there = true; read = async ()=>{there='broken';return sheet;}; assert.equal((await beats()).status,500);
});
