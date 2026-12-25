// Private media and listening history never enter the public station or catalog.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { soundSeed } = require("./sound-seed");
const { metaSignature, alike } = require("./library-match");
const { createRenderLane } = require("./render-lane");

const ID = /^[a-f0-9]{16}$/;
const MAX_NAME = 80, MAX_TEXT = 1000, MAX_TRACKS = 24, MAX_SAVED = 200;
const REPEAT_MS = 3*3600_000;
const ACTIVE_MS = 45_000, MAX_HEARD = 3000, MAX_ATTEMPTS = 3;
const RECENT_FIELDS = ["route","tuningAt","sound","family","caption","intent","studioVersion","writerModel","tags"];
const FRESH = {attempts:0,nextDue:0,jobStage:"",fails:0,failedAt:undefined};
const heardKey = (id,station) => (station || "") + "/" + id;
const problem = (status,message) => Object.assign(new Error(message),{status});

const near=(a,b)=>Boolean(a && b && ((a.signature && a.signature===b.signature) || alike(a.track,b.track)));

function programme(privateRows, libraryRows, heard, playing, limit=3, playable=()=>true) {
  const privateNow=privateRows.filter(row=>row.current);
  const unseen=row=>!row.track.heardAt && !heard.has(row.key);
  const oldest=(a,b)=>(heard.get(a.key)??a.track.heardAt??0)-(heard.get(b.key)??b.track.heardAt??0);
  const eligible = [
    ...privateNow.filter(unseen), ...libraryRows.filter(unseen),
    ...privateNow.filter(row=>!unseen(row)).sort(oldest),
    ...libraryRows.filter(row=>!unseen(row)).sort(oldest),
  ].filter(row=>row.key!==playing?.key);
  const result=[], used=new Set(), missing=new Set();
  const available=row=>{
    if(!row.library) return true;
    if(missing.has(row.key)) return false;
    if(playable(row.track)) return true;
    missing.add(row.key);return false;
  };
  // Never the same sound twice in a row if anything else suits, but a similar
  // song nobody has heard still beats a repeat, and either beats silence.
  const pick=rows=>rows.find(row=>(!row.library || !near(row,prior)) && available(row)) || rows.find(available);
  let prior=playing;
  while(result.length<limit) {
    const left=eligible.filter(row=>!used.has(row.key));
    const row=pick(left.filter(unseen)) || pick(left.filter(row=>!unseen(row)));
    if(!row) break;
    used.add(row.key);
    result.push(row);
    prior=row;
  }
  return result;
}

// A saved list that could only be read in part, set aside for a person.
const UNREAD=/^private-stations\.unread-\d+\.json$/;

// The disk is shared with the radio. What it really has left counts, whatever
// this file believes it has used.
function freeOn(folder) {
  const {bavail,bsize}=fs.statfsSync(folder);
  return bavail*bsize;
}

function createStations({dir,produce,publicTrack=()=>null,library=()=>[],playable=()=>true,
  live=()=>false,lane=createRenderLane(),maxBytes=10*1024**3,maxStations=2000,now=Date.now,timers=true,
  spareBytes=5*1024**3,freeBytes=freeOn,
  // A break of the studio: whether a song may start and what listeners are told. And
  // whether a failure may have been the studio's and not this request's.
  mayStart=()=>true,away=()=>null,outage=()=>false}) {
  if(!dir || typeof produce!=="function") throw new TypeError("dir and produce are required");
  const root=path.resolve(dir), mediaRoot=path.join(root,"private-stations");
  const stateFile=path.join(root,"private-stations.json");
  const budget=Number.isFinite(maxBytes) && maxBytes>=0 ? maxBytes : 10*1024**3;
  fs.mkdirSync(mediaRoot,{recursive:true,mode:0o700});
  try { fs.chmodSync(root,0o700); fs.chmodSync(mediaRoot,0o700); } catch {}
  const stations=new Map(), rooms=new Map(), jobs=new Set();
  let serial=0,closed=false,kick=null,used=0,nextTrim=0,intact=!fs.readdirSync(root).some(name=>UNREAD.test(name)),setAside=true,space=null,spaceAt=0;
  function browser(room) {
    if(!rooms.has(room)) rooms.set(room,{heard:new Map(),presence:null,joined:0,station:null,playing:null});
    return rooms.get(room);
  }
  function validTrack(t) {
    return t && ID.test(t.id) && typeof t.title==="string" && Number.isFinite(t.duration) &&
      t.duration>0 && t.duration<=3600 && typeof t.cover==="boolean" && typeof t.lyrics==="string";
  }
  const listed=fs.existsSync(stateFile);
  if(listed) {
    const doc=JSON.parse(fs.readFileSync(stateFile,"utf8"));
    if(doc?.version!==1 || !Array.isArray(doc.stations)) throw Error("Invalid private station state");
    for(const row of doc.stations) {
      if(!row || !ID.test(row.id) || stations.has(row.id) || typeof row.name!=="string" ||
        typeof row.text!=="string" || !["station","song"].includes(row.kind) || !Array.isArray(row.tracks)) {intact=setAside=false;continue;}
      const room=typeof row.room==="string" ? row.room : "owner";
      stations.set(row.id,{id:row.id,room,name:row.name.slice(0,MAX_NAME),text:row.text.slice(0,MAX_TEXT),
        kind:row.kind,seed:row.seed,sound:row.sound,at:Number(row.at)||now(),touched:Number(row.touched)||now(),
        revision:Number(row.revision)||0,tracks:row.tracks.filter(validTrack),job:null,
        attempts:row.kind==="song" && !row.tracks.length ? Number(row.attempts)||0 : 0,
        nextDue:0,jobStage:"",gone:row.gone===true});
      if(stations.get(row.id).tracks.length!==row.tracks.length) intact=setAside=false;
      browser(room);
    }
    for(const row of Array.isArray(doc.heard) ? doc.heard : []) {
      const state=rooms.get(row?.room);
      if(!state || !Array.isArray(row.entries)) continue;
      state.heard=new Map(row.entries.slice(-MAX_HEARD).filter(entry=>Array.isArray(entry) &&
        /^(?:[a-f0-9]{16})?\/[a-f0-9]{16}$/.test(entry[0]) && Number.isFinite(entry[1])));
    }
  }

  // Before media is erased the list must be on disk. Otherwise a power cut
  // could bring back a list of missing songs. Other saves need not wait.
  function save(erasing=false) {
    // Part of the list could not be read. Keep the original beside the new one,
    // so that a person can still find those songs. Until then none are erased.
    if(!setAside) {
      fs.copyFileSync(stateFile,path.join(root,"private-stations.unread-"+now()+".json"));
      setAside=true;
    }
    const tmp=stateFile+"."+process.pid+"."+crypto.randomBytes(5).toString("hex")+".tmp";
    const body=JSON.stringify({version:1,stations:[...stations.values()].map(s=>({
      id:s.id,room:s.room,name:s.name,text:s.text,kind:s.kind,at:s.at,touched:s.touched,
      seed:s.seed,sound:s.sound,revision:s.revision,attempts:s.attempts,nextDue:s.nextDue,...(s.gone?{gone:true}:{}),
      tracks:s.tracks.filter(validTrack),
    })),heard:[...rooms].filter(([,r])=>r.heard.size)
      .map(([room,r])=>({room,entries:[...r.heard]}))});
    try {
      const out=fs.openSync(tmp,"wx",0o600);
      try {fs.writeFileSync(out,body);if(erasing) fs.fsyncSync(out);} finally {fs.closeSync(out);}
      fs.renameSync(tmp,stateFile);
      if(!erasing) return;
      const folder=fs.openSync(root,"r");
      try {fs.fsyncSync(folder);} finally {fs.closeSync(folder);}
    }
    catch(error) {try{fs.rmSync(tmp,{force:true});}catch{}throw error;}
  }

  const stationDir=id=>path.join(mediaRoot,id);
  const trackDir=(id,track)=>path.join(stationDir(id),track);
  const active=(r,t=now())=>r?.presence!=null && t-r.presence<=ACTIVE_MS;
  let finished=0; // personal songs since the start, the proof that the studio works for them
  const programmeId=room=>"private:"+room;
  const owned=(id,room)=>stations.get(id)?.room===room ? stations.get(id) : undefined;
  // A deleted station stays only as the shelf for songs its listener liked.
  const open=s=>s && !s.gone;
  const alive=(s,revision)=>!closed && stations.get(s.id)===s && s.revision===revision;
  const liveFor=(s,t)=>{const r=rooms.get(s.room);return active(r,t) && r.station===s.id;};
  const isUnfinished=s=>open(s) && s.kind==="song" && !s.tracks.length && s.attempts<MAX_ATTEMPTS;
  const isUnheard=(s,t)=>!t.heardAt && !browser(s.room).heard.has(heardKey(t.id,s.id));
  const ready=s=>s.tracks.filter(t=>t.revision===s.revision && isUnheard(s,t)).length;

  function studio(t=now()) {
    const candidates=new Map();
    for(const s of stations.values()) if((s.kind==="station" && liveFor(s,t)) || isUnfinished(s)) {
      const r=rooms.get(s.room), other=candidates.get(s.room);
      // A one-off queued by the same listener uses that listener's turn.
      if(!other || s.kind==="song") candidates.set(s.room,s);
      if(!r) browser(s.room);
    }
    const living=Boolean(live(t)), wanting=candidates.size+Number(living);
    const raw=lane.ratio;
    const ratio=Number.isFinite(raw) && raw>0 ? raw : (raw===0 ? 1/6 : 1.45);
    // Keep a single recovery turn even after an unusually slow sample.
    const size=Math.max(1,Math.floor(6*ratio));
    const served=[...candidates.values()].sort((a,b)=>{
      const joined=s=>active(rooms.get(s.room),t) ? rooms.get(s.room).joined : s.at;
      return joined(a)-joined(b) || a.id.localeCompare(b.id);
    }).slice(0,Math.max(0,size-Number(living)));
    const streams=served.length+Number(living);
    return {served,wanting,candidates,streams,freshEvery:Math.max(1,Math.ceil(streams/ratio))};
  }

  // Room for a new take: inside the budget, with space to spare on the disk.
  function crowded(t=now()) {
    if(space===null || t-spaceAt>=10_000 || t<spaceAt) {
      spaceAt=t;
      try {space=freeBytes(mediaRoot);} catch {space=NaN;}
    }
    // Space that cannot be read is not space.
    return used>budget || !(space>=spareBytes);
  }
  function studioView(room,id,t=now()) {
    const {served,candidates,streams,freshEvery}=studio(t);
    const request=candidates.get(room);
    const rest=away();
    return {streams,freshEvery,...(rest?{away:rest}:{}),full:Boolean(request && (crowded(t) ||
      (id==null || id===request.id || rooms.get(room)?.station===id) && !served.includes(request)))};
  }

  function entry(track,station=null) {
    return {track,key:heardKey(track.id,station?.id),station:station?.id,
      current:station ? track.revision===station.revision : false,
      library:!station,signature:metaSignature(track)};
  }
  function item(row,heard) {
    const t=row.track;
    return {id:t.id,title:t.title,durationSec:t.durationSec??t.duration,cover:Boolean(t.cover),
      ...(t.tags!=null?{tags:t.tags}:{}),...(typeof t.lyrics==="string"?{lyrics:t.lyrics}:{}),
      ...(row.station?{station:row.station,kept:Boolean(t.kept)}:{}),
      fresh:Boolean(row.station && !t.heardAt && !heard.has(row.key))};
  }
  // During a break no new song comes to separate the few that suit a station. Songs
  // heard a while ago count as unheard again, and after those come the nearest others.
  function longRun(s,privateRows,suited,heard,t) {
    const lately=new Map([...heard].filter(([,at])=>at>t-REPEAT_MS));
    const mine=privateRows.map(row=>({...row,track:{...row.track,heardAt:row.track.heardAt>t-REPEAT_MS?row.track.heardAt:undefined}}));
    // A station with nothing of its own yet waits, and the current music goes on.
    if(!mine.length && !suited.length) return [mine,suited,lately];
    const fits=new Set(suited.map(row=>row.key));
    const others=library({text:s.text,seed:s.seed,sound:s.sound},true)
      .map(row=>({...row,key:heardKey(row.track.id),library:true})).filter(row=>!fits.has(row.key));
    const shared=[...suited.filter(row=>!heard.has(row.key)),...suited.filter(row=>heard.has(row.key)),...others];
    return [mine,shared,lately];
  }
  function view(s,t=now()) {
    const r=browser(s.room);
    const privateRows=s.tracks.slice().reverse().map(track=>entry(track,s));
    const publicRows=library({text:s.text,seed:s.seed,sound:s.sound}).map(row=>({
      ...row,key:heardKey(row.track.id),library:true,
    }));
    // Check files only as a track becomes a real candidate, not every metadata
    // file in the catalog. The cached ranking itself contains public data only.
    const played=r.playing;
    const [mine,shared,heard]=away() ? longRun(s,privateRows,publicRows,r.heard,t) : [privateRows,publicRows,r.heard];
    const upNext=programme(mine,shared,heard,active(r,t)?played:null,3,playable).map(row=>item(row,r.heard));
    const stage=s.job?.stage || (s.jobStage==="retrying" && t<s.nextDue ? "retrying" :
      s.attempts>=MAX_ATTEMPTS ? "failed" : s.kind==="song" && s.tracks.length ? "ready" :
        liveFor(s,t) ? (upNext.length?"playing":"waiting") : "resting");
    return {id:s.id,name:s.name,text:s.text,kind:s.kind,stage,
      making:Boolean(s.job) || !upNext.length,
      upNext,tracks:privateRows.map(row=>({...item(row,r.heard),current:row.current})),touched:s.touched};
  }

  function snapshot(room="owner") {
    const t=now(), mine=room==null?[]:[...stations.values()].filter(s=>s.room===room);
    const heard=rooms.get(room)?.heard || new Map();
    return {stations:mine.filter(open).map(s=>view(s,t)),
      kept:mine.flatMap(s=>s.tracks.filter(track=>track.kept).map(track=>entry(track,s)))
        .sort((a,b)=>(b.track.keptAt||0)-(a.track.keptAt||0)).map(row=>item(row,heard)),
      studio:studioView(room,null,t)};
  }

  function removeTrackFiles(s,id) {
    try {fs.rmSync(trackDir(s.id,id),{recursive:true,force:true});} catch {}
    if(!stations.has(s.id)) try {fs.rmSync(stationDir(s.id),{recursive:true,force:true});} catch {}
  }
  function sizeOf(s,track) {
    const dir=trackDir(s.id,track.id);
    try {return fs.readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()).reduce((sum,part)=>
      sum+fs.statSync(path.join(dir,part.name)).size,0);} catch {return 0;}
  }
  function trim() {
    const t=now(), dropped=[], short=spareBytes-(space??Infinity);
    const safe=(s,track)=>!track.kept && !isUnheard(s,track) &&
      !(active(rooms.get(s.room),t) && rooms.get(s.room).playing?.key===heardKey(track.id,s.id));
    const drop=(s,track)=>{s.tracks=s.tracks.filter(x=>x!==track);dropped.push([s,track]);};
    for(const s of stations.values()) while(s.tracks.length>MAX_TRACKS) {
      const victim=s.tracks.find(track=>safe(s,track));
      if(!victim) break;
      drop(s,victim);
    }
    let total=0;
    // Heard songs go first. A guest who has been away for a day then gives up
    // unheard ones, so that abandoned stations cannot stop the studio.
    const idle=(s,track)=>!track.kept && !liveFor(s,t) && !s.job && t-s.touched>86_400_000;
    const victims=[];
    for(const s of stations.values()) for(const track of s.tracks) {
      const bytes=sizeOf(s,track);total+=bytes;
      if(s.room!=="owner" && (safe(s,track) || idle(s,track))) victims.push({s,track,bytes,late:!safe(s,track)});
    }
    victims.sort((a,b)=>a.late-b.late || a.s.touched-b.s.touched || (a.track.createdAt||0)-(b.track.createdAt||0));
    // A disk that others filled gives back only what these songs hold.
    const goal=Math.min(budget,short>0 ? total-short : Infinity);
    for(const {s,track,bytes} of victims) {
      if(total<=goal) break;
      drop(s,track);total-=bytes;
    }
    used=total;
    return dropped;
  }
  function saveTrimmed(lasting=false) {
    const before=used, dropped=trim();
    try {save(lasting || dropped.length>0);}
    catch(error) {
      used=before;
      for(const [s,track] of dropped) {s.tracks.push(track);s.tracks.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));}
      throw error;
    }
    for(const [s,track] of dropped) removeTrackFiles(s,track.id);
  }

  function schedule() {
    if(closed || !timers || kick) return;
    kick=setTimeout(()=>{kick=null;tick();},25);kick.unref?.();
  }
  function tick() {
    if(closed) return;
    const t=now(), view=studio(t);
    for(const job of jobs) {
      // Losing presence or switching to another station withdraws the draft.
      // A quota change is checked before recording; don't interrupt a take for it.
      if(job.s.kind==="station" && !liveFor(job.s,t)) job.controller.abort();
    }
    if(!mayStart()) return;
    // A full disk makes nothing new. Stations go on with songs from the library.
    if(crowded(t)) {
      if(t<nextTrim) return;
      nextTrim=t+60_000;
      try {saveTrimmed();} catch {return;}
      if(crowded(t)) return;
    }
    // Leave the recorder to its current choice; prepare only ahead of private demand.
    while(!lane.privateWaiting && ![...jobs].some(job=>job.stage==="waiting") &&
      [...jobs].filter(job=>!["recording","mastering"].includes(job.stage)).length<3) {
      const eligible=view.served.filter(s=>!s.job && s.attempts<MAX_ATTEMPTS && t>=s.nextDue &&
        (s.kind==="song" ? !s.tracks.length : ready(s)<2));
      const choice=lane.choose(eligible.map(s=>({s,programme:programmeId(s.room),ready:()=>ready(s)})))[0];
      if(!choice) break;
      start(choice.s);
    }
  }

  function start(s) {
    const revision=s.revision, id=crypto.randomBytes(8).toString("hex");
    const dir=trackDir(s.id,id), controller=new AbortController();
    const job={s,controller,stage:"interpreting",coverReady:false};
    s.job=job;jobs.add(job);
    const current=()=>alive(s,revision) && !controller.signal.aborted;
    const stillWanted=()=>current() && studio().served.includes(s);
    Promise.resolve().then(()=>{
      if(!stillWanted()) return null;
      fs.mkdirSync(dir,{recursive:true,mode:0o700});
      return produce({
        station:{id:s.id,text:s.text,kind:s.kind,at:s.at,seed:s.seed,sound:s.sound},
        recent:s.tracks.filter(track=>track.revision===revision).slice(-8).reverse()
          .map(track=>({...track,directive:s.text})),
        dir,id,signal:controller.signal,programme:programmeId(s.room),ready:()=>ready(s),
        stage:value=>{if(current()){job.stage=String(value||"recording").slice(0,80);schedule();}},
        acceptSound:sound=>{if(current()){s.sound=sound;save();}},
        shedArtwork:()=>studio().wanting>=3,
        coverReady:()=>{
          job.coverReady=true;
          if(!current()) return;
          const track=s.tracks.find(track=>track.id===id);
          if(track && !track.cover) {track.cover=true;try{saveTrimmed();}catch{}}
        },
        stillWanted,
      });
    }).then(result=>{
      if(!current() || (s.kind==="station" && !liveFor(s,now())) || result===null) {
        controller.abort();removeTrackFiles(s,id);return;
      }
      const title=typeof result?.title==="string"?result.title.slice(0,160):"";
      const duration=Number(result?.duration);
      if(!title || !Number.isFinite(duration) || duration<=0 || duration>3600 ||
        !fs.existsSync(path.join(dir,"audio.mp3"))) throw Error("Private recording was incomplete");
      const completedAt=now();
      const track={id,title,duration,cover:Boolean(result.cover||job.coverReady||fs.existsSync(path.join(dir,"cover.png"))),
        lyrics:typeof result.lyrics==="string"?result.lyrics.slice(0,80000):"",
        revision,createdAt:completedAt,scheduledStart:completedAt};
      for(const key of RECENT_FIELDS) if(result[key]!==undefined) track[key]=result[key];
      track.tuningAt??=s.at;
      s.tracks.push(track);finished++;Object.assign(s,FRESH);
      saveTrimmed();
    }).catch(error=>{
      const wanted=current();
      controller.abort();removeTrackFiles(s,id);
      if(!wanted) return;
      s.tracks=s.tracks.filter(track=>track.id!==id);
      // Only a finished song proves that the studio works. So a failure that may be the
      // studio's counts when another personal song was finished since the last one.
      const maybe=outage(error);
      if(!maybe || (s.failedAt!=null && s.failedAt!==finished)) s.attempts++;
      s.failedAt=finished;s.fails=(s.fails||0)+1;
      s.nextDue=now()+Math.min(maybe?300_000:30_000,1000*2**s.fails);
      s.jobStage=s.attempts>=MAX_ATTEMPTS?"failed":"retrying";
      try{save();}catch{}
    }).finally(()=>{
      if(s.job===job) s.job=null;
      jobs.delete(job);schedule();
    });
  }

  // A take or a removal cut off by a restart leaves files that no list names.
  // If part of the list could not be read, its files stay for a person to see.
  if(intact && listed) for(const name of fs.readdirSync(mediaRoot)) if(ID.test(name) && !stations.has(name))
    try {fs.rmSync(path.join(mediaRoot,name),{recursive:true,force:true});} catch {}
  for(const s of stations.values()) {
    let names=[];try {names=fs.readdirSync(stationDir(s.id));} catch {}
    for(const id of names) if(intact && ID.test(id) && !s.tracks.some(track=>track.id===id)) removeTrackFiles(s,id);
    for(const track of s.tracks) used+=sizeOf(s,track);
  }

  const heartbeat=timers?setInterval(tick,1000):null;
  heartbeat?.unref?.();

  // Validate the whole selection before looking up media or changing a
  // station. A failed lookup must never change the meaning to "free choice".
  function tuning(input, kind, room) {
    const from = input?.from;
    if (input?.text !== undefined && typeof input.text !== "string") throw problem(400,"Invalid text");
    const text = input?.text?.trim() || (from !== undefined ? "More like this" : "");
    if (!text || text.length > MAX_TEXT) throw problem(400, `text must be 1–${MAX_TEXT} characters`);
    if (from === undefined) return {text};
    if (kind !== "station" || !Array.isArray(from) || !from.length || from.length > 100)
      throw problem(400,"Select 1–100 recordings");
    const seen = new Set();
    for (const ref of from) {
      if (!ref || typeof ref.track !== "string" || !ID.test(ref.track) ||
          (Object.hasOwn(ref,"station") && (typeof ref.station !== "string" || !ID.test(ref.station))) ||
          Object.keys(ref).some(k => k !== "track" && k !== "station")) throw problem(400,"Invalid recording");
      const key = (ref.station || "") + "/" + ref.track;
      if (seen.has(key)) throw problem(400,"Duplicate recording");
      seen.add(key);
    }
    const recordings = from.map(({station,track}) => {
      if (!station) return publicTrack(track);
      if (!file(station,track,"audio",room)) return null;
      return owned(station,room).tracks.find(t=>t.id===track);
    });
    const seed = recordings.every(Boolean) && soundSeed(recordings);
    if (!seed) throw problem(404,"Recording unavailable");
    return {text,seed};
  }

  function savedCount(room) {
    return [...stations.values()].filter(s=>s.room===room)
      .reduce((n,s)=>n+Number(open(s))+s.tracks.filter(track=>track.kept).length,0);
  }

  // Anyone can start a station, so the saved list needs an end. The longest
  // untouched guest station goes first. Nothing kept or playing ever does.
  function makeRoom() {
    if(stations.size<maxStations) return;
    const spare=[...stations.values()].filter(s=>s.room!=="owner" && !liveFor(s,now()) && !s.job &&
      !s.tracks.some(track=>track.kept)).sort((a,b)=>a.touched-b.touched)[0];
    if(!spare) throw problem(429,"The studio cannot hold another station right now.");
    remove(spare.id,spare.room);
  }

  function create(input,room="owner") {
    if(!input || typeof input!=="object" || Array.isArray(input)) throw problem(400,"Check the name and request.");
    const kind=input.kind??"station";
    if(!["station","song"].includes(kind)) throw problem(400,"Choose a station or a song.");
    const name=stationName(input.name);
    const {text,seed}=tuning(input,kind,room);
    if(savedCount(room)>=MAX_SAVED) throw problem(429,"Remove something you saved before adding another station.");
    if(kind==="song" && [...stations.values()].some(s=>s.room===room && s.kind==="song" && !s.tracks.length))
      throw problem(429,"Finish or remove your other song request first.");
    makeRoom();
    const id=crypto.randomBytes(8).toString("hex"), t=now();
    const s={id,room,name:name||(kind==="station"?"Personal station":"Personal song"),
      text,seed,kind,at:t,touched:t,revision:0,attempts:0,nextDue:0,job:null,tracks:[]};
    browser(room);forget();
    stations.set(id,s);
    try {save();} catch(error){stations.delete(id);throw error;}
    tick();
    return {id,station:view(s),studio:studioView(room,id)};
  }

  // A browser with nothing saved is remembered only while there is space.
  function forget() {
    if(rooms.size<=maxStations) return;
    const kept=new Set([...stations.values()].map(s=>s.room));
    for(const [room,r] of rooms) {
      if(rooms.size<=maxStations) return;
      if(!kept.has(room) && !active(r)) rooms.delete(room);
    }
  }

  function getOwned(id,room) {
    const s=ID.test(String(id)) && owned(id,room);
    if(!open(s)) throw problem(404,"This station is not available.");
    return s;
  }

  function stationName(name) {
    if(name===undefined) return "";
    if(typeof name!=="string" || !name.trim() || name.trim().length>MAX_NAME)
      throw problem(400,"Choose a name from 1 to 80 characters.");
    return name.trim();
  }

  function retune(id,input,room="owner") {
    const s=getOwned(id,room);
    const changing=input?.text!==undefined || input?.from!==undefined;
    const name=stationName(input?.name);
    if(!changing && !name) throw problem(400,"Enter a new name or request.");
    const {job,...before}=s;
    if(changing) {
      if(s.kind==="song" && s.tracks.length) throw problem(409,"This song is already finished.");
      const {text,seed}=tuning(input,s.kind,room);
      Object.assign(s,{text,seed,sound:undefined,at:now(),revision:s.revision+1,...FRESH});
    }
    if(name) s.name=name;
    s.touched=now();
    // A change that was not saved did not happen, and its song goes on.
    try {save();} catch(error){Object.assign(s,before);throw error;}
    if(changing) job?.controller.abort();
    tick();
    return {station:view(s),studio:studioView(room,id)};
  }

  function remove(id,room="owner") {
    const s=getOwned(id,room), r=rooms.get(room);
    const before=s.tracks, liked=before.filter(track=>track.kept);
    if(liked.length) {s.gone=true;s.tracks=liked;} else stations.delete(id);
    try {save(true);} catch(error){s.gone=false;s.tracks=before;stations.set(id,s);throw error;}
    s.job?.controller.abort();
    if(r?.station===id) {r.station=null;r.playing=null;r.presence=null;}
    if(liked.length) {for(const track of before) if(!track.kept) removeTrackFiles(s,track.id);}
    else try{fs.rmSync(stationDir(id),{recursive:true,force:true});}catch{}
    tick();
  }

  function selected(ref,room) {
    if(!ref || typeof ref.id!=="string" || !ID.test(ref.id) ||
      (ref.station!==undefined && (typeof ref.station!=="string" || !ID.test(ref.station))))
      throw problem(400,"Choose a recording.");
    if(ref.station) {
      const s=owned(ref.station,room), track=s?.tracks.find(track=>track.id===ref.id);
      return track?entry(track,s):null;
    }
    const track=publicTrack(ref.id);
    return track?entry(track):null;
  }

  function presence(id,room="owner",input={}) {
    const s=ID.test(String(id)) && owned(id,room);
    if(!open(s)) return false;
    const r=browser(room),t=now();
    const playing=input.playing===undefined?undefined:selected(input.playing,room);
    const heard=input.heard===undefined?[]:input.heard;
    if(!Array.isArray(heard) || heard.length>200) throw problem(400,"Send a shorter list of recordings.");
    // A song can be deleted while it plays or before it is reported. That says
    // nothing about this station, which goes on.
    const rows=heard.map(ref=>selected(ref,room));
    const resumed=!liveFor(s,t), joined=!active(r,t);
    if(joined) {r.joined=t;r.playing=null;}
    if(resumed && s.kind==="station") Object.assign(s,FRESH);
    let changed=false;
    const remember=(row,again=false)=>{
      if(!row || (!again && r.heard.has(row.key))) return;
      r.heard.delete(row.key);r.heard.set(row.key,t);changed=true;
      if(row.station) row.track.heardAt=Math.max(1,t);
    };
    for(const row of rows) remember(row);
    remember(playing,Boolean(playing && r.playing?.key!==playing.key));
    while(r.heard.size>MAX_HEARD) r.heard.delete(r.heard.keys().next().value);
    if(r.station!==id) r.playing=null;
    if(playing!==undefined) r.playing=playing;
    r.station=id;r.presence=t;
    if(changed || t-s.touched>=60_000) {s.touched=t;saveTrimmed();}
    tick();
    return {station:view(s),studio:studioView(room,id)};
  }

  function keep(id,input,room="owner") {
    const s=ID.test(String(id)) && owned(id,room);
    if(!s) throw problem(404,"This station is not available.");
    if(typeof input?.track!=="string" || !ID.test(input.track) || typeof input.keep!=="boolean")
      throw problem(400,"Choose whether to keep this recording.");
    const track=s.tracks.find(t=>t.id===input.track);
    if(!track) throw problem(404,"This recording is not available.");
    if(input.keep && !track.kept && savedCount(room)>=MAX_SAVED)
      throw problem(429,"Remove something you saved before keeping another song.");
    if(Boolean(track.kept)===input.keep) return;
    track.kept=input.keep;track.keptAt=input.keep?now():undefined;
    s.touched=now();
    // A liked song must outlast a power cut.
    saveTrimmed(true);
    if(s.gone && !s.tracks.some(track=>track.kept)) {stations.delete(id);save(true);try{fs.rmSync(stationDir(id),{recursive:true,force:true});}catch{}}
  }

  function file(id,track,type,room="owner") {
    if(!ID.test(String(id)) || !ID.test(String(track)) || !["audio","cover"].includes(type)) return null;
    if(!owned(id,room)?.tracks.some(row=>row.id===track)) return null;
    const name=type==="audio"?"audio.mp3":"cover.png", full=path.join(trackDir(id,track),name);
    return fs.existsSync(full)?full:null;
  }

  function close() {
    closed=true;
    clearInterval(heartbeat);clearTimeout(kick);
    for(const {controller} of jobs) controller.abort();
  }
  return {snapshot,create,retune,remove,presence,keep,file,tick,close};
}

module.exports = {createStations,programme};
