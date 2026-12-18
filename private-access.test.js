const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {spawn,execFileSync} = require('node:child_process');
const {setTimeout:delay} = require('node:timers/promises');
const {invite} = require('./private-access');
const {createRenderLane} = require('./render-lane');

test('one recorder, FIFO with cancelled waiters and failed renders releasing the lane',async()=>{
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
  const gateway = require('node:http').createServer(async(req,res)=>{
    for await (const chunk of req) void chunk;
    if(req.url.endsWith('/audio/generate')){ renders++;return res.end(source); }
    const song={title:'Indigo',intent:{effect:'An intimate trio'},caption:'A plucked violin line gives way to a rumbling bass and a high, surprisingly fragile solo.',tags:['club'],lyrics:'[Instrumental]'};
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(song)}}],data:[{b64_json:'YWJj'}]}));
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
  assert.equal((await api('?admin=1')).status,403);
  const room=()=>fetch(url+'/studio/listen.html?admin=1',{headers:{cookie},redirect:'manual'});
  assert.equal((await room()).status,302);
  assert.equal((await api('/access')).status,200);
  const token=invite(path.join(root,'owner'));
  const pair=await api('/unlock','POST',{token});
  assert.equal(pair.status,204);
  const issued=pair.headers.get('set-cookie');
  for(const part of ['Secure','HttpOnly','SameSite=Strict','Path=/']) assert.ok(issued.includes(part));
  cookie=issued.split(';')[0];
  assert.equal((await api('/access')).status,204);
  assert.equal((await room()).status,200);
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
  const media='/'+id+'/audio/'+track;
  const range=await api(media,'GET',null,{range:'bytes=0-63'});
  assert.equal(range.status,206);
  assert.equal((await range.arrayBuffer()).byteLength,64);
  assert.match(range.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(url+'/api/private'+media)).status,403);
  assert.equal((await fetch(url+'/audio/'+track)).status,404);
  const shared=await (await fetch(url+'/api/state?preview=1')).json();
  assert.equal(shared.directive.text,'');
  assert.equal(shared.current,null);
  assert.doesNotMatch(JSON.stringify(shared),/marmalade|Indigo/);
  assert.equal((await api('/'+id,'DELETE')).status,204);
  assert.equal((await api(media)).status,404);
  assert.equal((await api('/lock','POST')).status,204);
  assert.equal((await api()).status,403);
});
