const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {indexLibrary} = require("./library-match");

const valid = id => typeof id==="string" && /^[a-f0-9]{16}$/.test(id);
function owner(listener) {
  return typeof listener==="string" && /^[a-z0-9-]{16,64}$/i.test(listener)
    ? createHash("sha256").update(listener).digest("hex") : null;
}

// The live start and newest-first history take precedence over older broadcasts
// saved when a recording left rotation. A retune can also save an unheard song.
function broadcastLookup({ current, queue, history, lastAir }) {
  const recent = new Map();
  const queuedOrSaved = new Set(queue);
  if (Number.isFinite(current?.startedAt)) recent.set(current.id, current.startedAt);
  for (const entry of history) {
    if (entry.savedBeforeAir === true) queuedOrSaved.add(entry.id);
    if (Number.isFinite(entry.airedAt) && !recent.has(entry.id))
      recent.set(entry.id, entry.airedAt);
  }
  return id => {
    const at = recent.get(id) ?? lastAir?.[id];
    if (Number.isFinite(at)) return at;
    // Null means unplayed. Omit the date when legacy history cannot tell us.
    return queuedOrSaved.has(id) ? null : undefined;
  };
}

// Only the active broadcast needs a short history. The library indexes
// compact search fields and reads complete lyrics only for the requested page.
const onDisk = {
  size(folder,file){ try { return fs.statSync(path.join(folder,file)).size; } catch { return null; } },
  ready:(folder,file)=>fs.existsSync(path.join(folder,file)),
};
function installCatalog(app,dir,getState,trackInfo,recordDirectory,save,audio=onDisk) {
  const index=new Map();
  let lastScan=-Infinity, privateMatch=null;
  // A saved reference can outlive an archive entry. Check the same public
  // media as the catalog, even when the search index is still warm.
  function recording(id) {
    if (!valid(id)) return null;
    const t=trackInfo(id);
    return t?.file && audio.size(recordDirectory(id),t.file)!==null ? t : null;
  }
  function refresh() {
    if(Date.now()-lastScan<15000 && (!getState().current || index.has(getState().current.id)))return;
    lastScan=Date.now();
    const present=new Set();
    for(const folder of ["library","tracks","shared"]){
      const base=path.join(dir,folder);
      if(!fs.existsSync(base))continue;
      for(const id of fs.readdirSync(base)){
        if(!valid(id))continue;
        present.add(id);
        if(index.has(id))continue;
        const t=recording(id);
        if(!t)continue;
        const credits = [t.templates, t.references].flatMap(items =>
          Array.isArray(items) ? items.flatMap(r => [r?.artist, r?.title]) : []);
        const text = [t.title, t.tags, t.caption, t.libraryTags, t.libraryCatalogGenre, ...credits]
          .join(" ").toLowerCase();
        const created = Date.parse(t.createdAt);
        const sortFallback = Number.isFinite(created) ? created
          : fs.statSync(path.join(recordDirectory(id), "meta.json")).mtimeMs;
        const {title,durationSec,cover,tags,caption,reading,family,referenceFamily,directive,tuningAt,templates,references,file}=t;
        const song={id,title,durationSec,cover,tags,caption,reading,family,referenceFamily,directive,tuningAt,templates,references,file};
        index.set(id, { id, text, studioVersion: t.studioVersion || "legacy", sortFallback, song });
        privateMatch=null;
      }
    }
    for(const id of index.keys()) if(!present.has(id)) {index.delete(id);privateMatch=null;}
  }
  const songs = () => { refresh(); return [...index.values()].map(row => row.song); };
  function match(profile, wide) {
    refresh();
    privateMatch ||= indexLibrary([...index.values()].map(row=>row.song).filter(song=>
      typeof song.title==="string" && Number.isFinite(song.durationSec) && song.durationSec>0));
    return privateMatch(profile, wide);
  }
  const playable = track => audio.ready(recordDirectory(track.id),track.file);
  // The public file's size lets the Library estimate a download honestly.
  const bytes = (id,t) => audio.size(recordDirectory(id),t.file);
  function mine(listener){
    const key=owner(listener);
    return key ? getState().hearts?.[key] || [] : [];
  }
  app.get("/api/library",(req,res)=>{
    const s=getState(),q=String(req.query.q||"").trim().toLowerCase().slice(0,200);
    const sort=req.query.sort, liked=new Set(mine(req.get("X-Jam-Listener")));
    const broadcastAt = broadcastLookup(s);
    const details = id => ({ id, likeCount: s.likes[id] || 0, liked: liked.has(id), airedAt: broadcastAt(id) });

    // An explicit recording choice survives changes to Recent, the live song
    // and the queue. Read the public recording directly, including fresh files
    // not in the search index yet. Missing audio leaves a gap for the caller.
    if (req.query.ids !== undefined) {
      const ids = typeof req.query.ids === "string" ? req.query.ids.split(",") : [];
      if (!ids.length || ids.length > 50 || !ids.every(valid) || new Set(ids).size !== ids.length)
        return res.status(400).json({ error: "Invalid recording list" });
      const tracks = ids.flatMap(id => {
        const t = recording(id);
        if (t?.id !== id) return [];
        return [{ ...t, ...details(id), bytes: bytes(id, t) }];
      });
      return res.set("Cache-Control","private, no-store").json({ total: tracks.length, tracks });
    }
    const offset=Math.max(0,parseInt(req.query.offset,10)||0);
    const limit=Math.max(1,Math.min(50,parseInt(req.query.limit,10)||30));
    refresh();
    const rows = [];
    for (const { id, text, sortFallback, studioVersion } of index.values()) {
      if (req.query.studioVersion && req.query.studioVersion !== studioVersion) continue;
      if (!text.includes(q)) continue;
      const visible = sort === "liked" ? liked.has(id) : id !== s.current?.id && !s.queue.includes(id);
      if (!visible) continue;
      const row = details(id);
      row.sortAt = row.airedAt ?? sortFallback;
      rows.push(row);
    }
    rows.sort((a, b) => (sort === "popular" && b.likeCount - a.likeCount)
      || b.sortAt - a.sortAt || a.id.localeCompare(b.id));
    const tracks = rows.slice(offset, offset + limit).flatMap(({ sortAt, ...row }) => {
      const t = trackInfo(row.id);
      return t ? [{ ...t, ...row, bytes: bytes(row.id, t) }] : [];
    });
    res.set("Cache-Control","private, no-store").json({total:rows.length,tracks});
  });
  // Older browsers saved track IDs locally, with only totals on the server.
  // Link a previously counted heart once without increasing the public score.
  app.post("/api/library/import",(req,res)=>{
    const key=owner(req.get("X-Jam-Listener")),ids=req.body?.ids;
    if(!key || !Array.isArray(ids) || ids.length>200 || !ids.every(valid))
      return res.status(400).json({error:"Invalid saved songs"});
    const s=getState(),hearts=s.hearts ||= {},list=new Set(hearts[key]||[]);
    const unclaimed=new Map(ids.map(id=>[id,s.likes[id]||0]));
    for(const saved of Object.values(hearts))for(const id of saved)
      if(unclaimed.has(id))unclaimed.set(id,unclaimed.get(id)-1);
    for(const [id,count] of unclaimed)if(count>0 && trackInfo(id))list.add(id);
    if(list.size>(hearts[key]?.length||0)){hearts[key]=[...list];save();}
    res.json({liked:[...list]});
  });
  app.post("/api/likes",(req,res)=>{
    const s=getState(),key=owner(req.get("X-Jam-Listener") || req.body?.listener);
    const {id,liked=true}=req.body||{};
    if(!key || typeof liked!=="boolean")return res.status(400).json({error:"Missing listener or like choice"});
    if(!valid(id) || !trackInfo(id))return res.status(404).json({error:"Unknown track"});
    const hearts=s.hearts ||= {};
    const list=hearts[key]||[];
    if(liked!==list.includes(id)){
      if(liked)hearts[key]=[id,...list];
      else hearts[key]=list.filter(x=>x!==id);
      s.likes[id]=Math.max(0,(s.likes[id]||0)+(liked?1:-1));
      save();
    }
    res.json({likes:s.likes[id]||0,liked});
  });
  return {mine,recording,songs,match,playable};
}
module.exports={installCatalog};
