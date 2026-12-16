const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");

const valid = id => typeof id==="string" && /^[a-f0-9]{16}$/.test(id);
function owner(listener) {
  return typeof listener==="string" && /^[a-z0-9-]{16,64}$/i.test(listener)
    ? createHash("sha256").update(listener).digest("hex") : null;
}

// Only the active broadcast needs a short history. The library indexes
// compact search fields and reads complete lyrics only for the requested page.
function installCatalog(app,dir,getState,trackInfo,recordDirectory,save) {
  const index=new Map();
  let lastScan=-Infinity;
  function refresh() {
    if(Date.now()-lastScan<15000 && (!getState().current || index.has(getState().current.id)))return;
    lastScan=Date.now();
    for(const folder of ["library","tracks","shared"]){
      const base=path.join(dir,folder);
      if(!fs.existsSync(base))continue;
      for(const id of fs.readdirSync(base)){
        if(!valid(id)||index.has(id))continue;
        const t=trackInfo(id);
        if(!t?.file || !fs.existsSync(path.join(recordDirectory(id),t.file)))continue;
        const text=[t.title,t.tags,t.caption,...(t.templates||[]).map(r=>r.artist)].join(" ").toLowerCase();
        index.set(id,{id,text,studioVersion:t.studioVersion || "legacy",created:Date.parse(t.createdAt)||fs.statSync(path.join(recordDirectory(id),"meta.json")).mtimeMs});
      }
    }
  }
  function mine(listener){
    const key=owner(listener);
    return key ? getState().hearts?.[key] || [] : [];
  }
  app.get("/api/library",(req,res)=>{
    const s=getState(),q=String(req.query.q||"").trim().toLowerCase().slice(0,200);
    const sort=req.query.sort, liked=new Set(mine(req.get("X-Jam-Listener")));
    const offset=Math.max(0,parseInt(req.query.offset,10)||0);
    const limit=Math.max(1,Math.min(50,parseInt(req.query.limit,10)||30));
    refresh();
    const aired=new Map();
    for(const h of s.history)if(!aired.has(h.id))aired.set(h.id,h.airedAt);
    const rows=[];
    for(const {id,text,created,studioVersion} of index.values()){
      if(req.query.studioVersion && req.query.studioVersion !== studioVersion)continue;
      if(!text.includes(q) || (sort==="liked" ? !liked.has(id) : id===s.current?.id || s.queue.includes(id)))continue;
      rows.push({id,likeCount:s.likes[id]||0,liked:liked.has(id),airedAt:aired.get(id)||s.lastAir?.[id]||created});
    }
    rows.sort((a,b)=>(sort==="popular" && b.likeCount-a.likeCount)||b.airedAt-a.airedAt||a.id.localeCompare(b.id));
    const tracks=rows.slice(offset,offset+limit).flatMap(row=>{
      const t=trackInfo(row.id);
      return t ? [{...t,...row}] : [];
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
  return {mine};
}
module.exports={installCatalog};
