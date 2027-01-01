// A single live channel. The renderer calls out to the station, so no port
// on the GPU host needs to be reachable from a TV or the public internet.
const express = require("express");
const {EventEmitter} = require("node:events");

function installTV(app, key = process.env.JAM_TV_KEY) {
  let lastView = 0, updated = 0, sequence = 0;
  const clips = [], events = new EventEmitter(), waiting = new Map();
  const watching = () => Date.now() - lastView < 30000;
  const ready = () => clips.length >= 3 && Date.now() - updated < 8500;
  function wait(res, event, timeout, finish) {
    function clean() {
      clearTimeout(timer);
      events.off(event, done);
      res.off("close", clean);
      waiting.delete(res);
    }
    function done() { clean(); finish(); }
    const timer = setTimeout(done, timeout);
    events.once(event, done);
    res.once("close", clean);
    waiting.set(res, clean);
  }
  // A server that stops must not wait for a television to come on. The front
  // asks the next server the same question.
  function stop() {
    for (const [res, clean] of [...waiting]) { clean(); res.status(503).set("X-Jam-Handoff", "1").end(); }
  }
  app.use("/api/tv", (req,res,next)=>{
    res.set("Cache-Control","no-store");
    if (!key) return res.sendStatus(503);
    if (req.path === "/demand" || req.method === "POST") {
      if (req.get("Authorization") !== "Bearer "+key) return res.sendStatus(403);
    } else {
      res.set("Access-Control-Allow-Origin","*");
      res.set("Access-Control-Allow-Headers","Range, Content-Type");
      res.set("Access-Control-Expose-Headers","Content-Length, Content-Range, Accept-Ranges");
      if(req.method==="OPTIONS") return res.sendStatus(204);
    }
    next();
  });
  app.get("/api/tv/demand", (_req,res)=>{
    const reply=()=>res.json({watching:watching()});
    if(watching() || _req.query.active)reply(); else wait(res,"start",20000,reply);
  });
  app.post("/api/tv/segment",express.raw({type:"video/mp2t",limit:"4mb"}),(req,res)=>{
    const duration=Number(req.query.duration);
    const data=req.body;
    if(!Buffer.isBuffer(data)||data[0]!==0x47||data.length%188||!(duration>0&&duration<=6))
      return res.sendStatus(400);
    if(!watching())return res.sendStatus(410);
    if(req.query.first==="1" || Date.now()-updated>8500)clips.length=0;
    clips.push({id:++sequence,duration,data});
    if(clips.length>10) clips.shift();
    updated=Date.now();
    if(ready())events.emit("ready");
    res.sendStatus(204);
  });
  app.get("/api/tv/live.m3u8", (req,res)=>{
    lastView=Date.now();
    events.emit("start");
    function send(){
      if(!ready())return res.status(503).set("Retry-After","2").end();
      const list=clips.slice(-7);
      res.type("application/vnd.apple.mpegurl").send([
        "#EXTM3U","#EXT-X-VERSION:3","#EXT-X-TARGETDURATION:3",
        "#EXT-X-MEDIA-SEQUENCE:"+list[0].id,
        ...list.flatMap(c=>["#EXTINF:"+c.duration.toFixed(4)+",",c.id+".ts"]),""
      ].join("\n"));
    }
    if(ready()) send(); else if(events.listenerCount("ready")>=10)res.sendStatus(503);
    else wait(res,"ready",22000,send);
  });
  app.get("/api/tv/:id.ts",(req,res)=>{
    const clip=clips.find(c=>c.id===Number(req.params.id));
    if(!clip)return res.sendStatus(404);
    lastView=Date.now();
    res.type("video/mp2t").send(clip.data);
  });
  return {stop};
}
module.exports={installTV};
