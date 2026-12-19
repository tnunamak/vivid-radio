"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {replay} = require("./replay.cjs");

test("a changed producer still allows a document audit, never a claim of reproducing its calls", async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"jam-replay-"));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const save = (name,obj) => {
    const bytes = JSON.stringify(obj);
    fs.writeFileSync(path.join(dir,name+".json"),bytes,{mode:0o600});
    return createHash("sha256").update(bytes).digest("hex");
  };
  const note = "Alternate reeds and wires. Start with reeds.";
  const order = {scope:"songs",rule:"alternate",turns:["reeds","wires"],cue:"Alternate",start:"listed"};
  const routes = [
    {brief:"Free reed melody",turn:"reeds",voice:"sung"},
    {brief:"Taut bass strings",turn:"wires",voice:"sung"},
    {brief:"A loose duet",voice:"sung"},
  ];
  const plan = save("plan",{note,sequence:41,audioModel:"fixture",seconds:150,old:"older",
    hashes:{"private-stations.js":"newer"}});
  save("sound",{essentials:"Breadth",routes});
  save("completed",{plan,i:4,branches:["before","after"]});
  const tracks = {}, history = [];
  for (const [i,side] of [0,1,2,0].entries()) {
    const slot = i + 1;
    const returning = slot === 4;
    const {brief,turn} = routes[side];
    const route = {route:brief,turn,tuningAt:10};
    for (const branch of returning ? ["before","after"] : ["common"]) {
      const name = branch+"-"+slot;
      const song = {...route,caption:"Caption "+name,lyrics:"Lyric "+name};
      const request = {model:"fixture",tags:song.caption,lyrics:song.lyrics,duration:150,seed:slot};
      const producer = "fixture-"+branch;
      const sourceQueue = branch === "before" ? "older" : "newer";
      const source = save(name,{note,slot,branch,returning,route,song,plan,history,request,producer,sourceQueue});
      tracks[name] = {file:name+".json",producer,source,request};
    }
    history.unshift({route:brief,note});
  }
  save("masters",{plan,tracks});
  const report = await replay(dir,order);
  assert.ok(report.originalCalls.skippedForChangedFiles.includes("director.js"));
  assert.deepEqual(report.recorded.selected,[1,2,"other",1]);
  assert.deepEqual(report.hypotheticalSelectionsOnly.selected,[1,2,1,2]);
  assert.deepEqual(report.changedReturnFields,["tags","lyrics"]);
  assert.deepEqual(report.takes.map(t => t.state),Array(5).fill("prepared"));
  assert.doesNotMatch(JSON.stringify(report),/reeds|wires|Caption |Lyric /);
  const unsupported = await replay(dir,{...order,cue:"every track"});
  assert.equal(unsupported.hypotheticalSelectionsOnly,null);
  tracks["after-4"].request.tags = "Substituted";
  save("masters",{plan,tracks});
  await assert.rejects(replay(dir,order),/manifest/);
});
