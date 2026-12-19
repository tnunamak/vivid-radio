const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const THREE = require("three");

function load() {
  const window = {};
  const context = vm.createContext({window});
  for (const file of ["public/section-timeline.js", "public/weather.js"])
    vm.runInContext(fs.readFileSync(file, "utf8"), context, {filename: file});
  return window;
}
const songs = Object.fromEntries(fs.readdirSync("songs").filter((f) => f.endsWith(".json"))
  .map((f) => [f.replace(/\.json$/, ""), {id: f, ...JSON.parse(fs.readFileSync("songs/" + f, "utf8"))}]));

const happy = {id: "sun", title: "Dancing in the Golden Sun", tags: ["upbeat", "disco", "major key", "summer"],
  caption: "Joyful, bouncy disco at 124 BPM with soaring strings and a driving four-on-the-floor kick.",
  lyrics: "[Verse]\nSunshine on my face, we dance all morning\nLove is in the sky, we fly, we are free\n[Chorus]\nShine, shine, golden light, we smile forever"};
const sad = {id: "rain", title: "Goodbye in the Rain", tags: ["sad", "minor key", "ambient", "ballad"],
  caption: "A mournful, hushed ballad at 58 BPM, alone with a quiet piano. Whispered vocal.",
  lyrics: "[Verse]\nI cry alone in the dark, you are gone\nCold rain on the grave, tears and ashes\n[Chorus]\nGoodbye, goodbye, empty and broken"};

function rig(window) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1c30, .013);
  const camera = new THREE.PerspectiveCamera(58, .5, .1, 240);
  camera.position.set(0, 2, 12);
  camera.lookAt(0, 1, 0);
  const world = window.createWeather(THREE);
  // The weather reads named drives, as the music frame supplies them.
  const music = {bass: .4, mid: .3, air: .2, energy: .4, pulse: .2,
    get drives() {
      return {"weather.energy": {value: this.energy}, "weather.low": {value: this.bass},
        "weather.color": {value: this.mid}, "weather.air": {value: this.air}};
    }};
  let t = 0;
  const run = (track, seconds, extra = {}) => {
    for (let i = 0; i < seconds * 30; i++) {
      t += 1 / 30;
      world.update({track, t, dt: 1 / 30, playing: true, reduced: false, music, camera, scene, tier: 2, time: t, ...extra});
    }
  };
  return {world, run, scene, camera, music};
}

test("reads bright and somber songs apart from real station metadata", () => {
  const {profile} = load().vividWeather;
  const a = profile(happy), b = profile(sad);
  assert.ok(a.valence > .5, "bright valence " + a.valence);
  assert.ok(b.valence < -.5, "somber valence " + b.valence);
  assert.ok(a.arousal > b.arousal + .3);
  for (const song of Object.values(songs)) {
    const p = profile(song);
    assert.ok(p.valence >= -1 && p.valence <= 1 && p.arousal >= 0 && p.arousal <= 1, song.title);
  }
  assert.ok(profile(songs["leave-the-light-off"]).valence < 0, "the worn alt-country ballad leans somber");
  assert.equal(profile(null).valence, 0);
});

test("lyric sections open the light into a chorus and close it for the outro", () => {
  const {sectionsOf, sectionAt} = load().vividWeather;
  const sections = sectionsOf("[Verse 1]\na\nb\nc\nd\n[Chorus]\ne\nf\ng\nh\n[Outro]\ni\nj");
  assert.deepEqual([...sections.map((s) => s.kind)], ["verse", "chorus", "outro"]);
  assert.ok(sectionAt(sections, sections[1].start + .01).lift > sectionAt(sections, sections[0].start + .01).lift);
  assert.ok(sectionAt(sections, sections[0].end - .005).lift > sectionAt(sections, sections[0].start + .01).lift,
    "light rises before the chorus arrives");
  assert.ok(sectionAt(sections, .97).lift < 0);
  assert.equal(sectionAt(sections, undefined).lift, 0);
});

test("a bright song and a somber one grade the world differently", () => {
  const window = load();
  const r1 = rig(window), r2 = rig(window);
  r1.run(happy, 14); r2.run(sad, 14);
  const a = r1.world.uniforms, b = r2.world.uniforms;
  assert.ok(a.uWxA.value.x > .8 && b.uWxA.value.x < .2, "bright " + a.uWxA.value.x + " vs " + b.uWxA.value.x);
  assert.ok(a.uWxB.value.w > b.uWxB.value.w, "sun is stronger in a bright song");
  assert.ok(a.uWxB.value.y > b.uWxB.value.y, "sun stands higher in a bright song");
  assert.ok(a.uWxE.value.x < b.uWxE.value.x, "somber songs close the lens in");
  assert.ok(r1.scene.fog.density < r2.scene.fog.density, "somber air is thicker");
  assert.notDeepEqual(a.uWxKey.value.toArray(), b.uWxKey.value.toArray());
});

test("key and shade colours stay in range for every combination", () => {
  const {palette} = load().vividWeather;
  for (const bright of [0, .5, 1]) for (const warmth of [0, .5, 1]) for (const arousal of [0, 1]) for (const turn of [-.07, 0, .07]) {
    const {key, shade} = palette(bright, warmth, turn, arousal);
    for (const c of [...key, ...shade]) assert.ok(c >= 0 && c <= 1 && Number.isFinite(c));
  }
});

test("a track change dissolves slowly and never jumps from one frame to the next", () => {
  const window = load();
  const {world, run} = rig(window);
  run(sad, 20);
  const watched = ["uWxA", "uWxB", "uWxD", "uWxE", "uWxKey", "uWxShade"];
  const flatten = () => watched.flatMap((n) => world.uniforms[n].value.toArray());
  let before = flatten(), worst = 0;
  for (let i = 0; i < 12 * 30; i++) {
    run(happy, 1 / 30);
    const now = flatten();
    worst = Math.max(worst, ...now.map((v, k) => Math.abs(v - before[k])));
    before = now;
  }
  assert.ok(worst < .02, "largest single-frame step " + worst);
  assert.ok(world.uniforms.uWxA.value.x > .7, "arrived on the bright grade");
  const start = rig(window);
  start.run(sad, 20);
  start.run(happy, 1 / 30);
  assert.ok(start.world.uniforms.uWxA.value.x < .2, "the first frame of the new song has not jumped");
  assert.ok(start.world.uniforms.uWxC.value.y > .9, "the change envelope opens");
});

test("loud choruses lift the light without per-beat pulses", () => {
  const window = load();
  const {world, run, music} = rig(window);
  run(sad, 40);
  const quiet = world.uniforms.uWxA.value.w;
  music.energy = .9;
  run(sad, 4);
  assert.ok(world.uniforms.uWxA.value.w > quiet + .05, "swell raises the lift");
  let low = 1, high = -1;
  for (let i = 0; i < 60; i++) {
    music.pulse = i % 2 ? 0 : 1;
    run(sad, 1 / 30);
    const v = world.uniforms.uWxB.value.w;
    low = Math.min(low, v); high = Math.max(high, v);
  }
  assert.ok(high - low < .05, "a 15 Hz pulse train moves the light by " + (high - low));
});

test("reduced motion holds the phrase still and drops the dissolve bump", () => {
  const window = load();
  const {world, run} = rig(window);
  run(happy, 10, {reduced: true});
  const seen = new Set();
  for (let i = 0; i < 90; i++) { run(happy, 1 / 30, {reduced: true}); seen.add(world.uniforms.uWxC.value.z.toFixed(5)); }
  assert.equal([...seen].join(), "0.00000");
  run(sad, 1 / 30, {reduced: true});
  assert.equal(world.uniforms.uWxC.value.y, 0);
});

test("no track means no grade, and the sun follows the camera into view", () => {
  const window = load();
  const {world, run, camera} = rig(window);
  run(null, 5);
  assert.equal(world.uniforms.uWxA.value.z, 0);
  run(happy, 15);
  assert.ok(world.uniforms.uWxA.value.z > .99);
  const d = world.uniforms.uWxD.value;
  assert.ok(d.z > .5, "sun in front of the camera has screen presence " + d.z);
  assert.ok(d.x > -1 && d.x < 2 && d.y > -1 && d.y < 2);
  camera.position.set(0, 2, -12); camera.lookAt(0, 1, 0);
  run(happy, 40);
  assert.ok(world.uniforms.uWxD.value.z > .5, "the sun swings round to meet a turned view");
});

test("every shader snippet is balanced and names only shared uniforms", () => {
  const {glsl} = load().vividWeather;
  for (const [name, code] of Object.entries(glsl)) {
    for (const [open, close] of ["{}", "()"]) {
      assert.equal(code.split(open).length, code.split(close).length, name + " " + open + close);
    }
  }
  assert.match(glsl.sky, /vec3 wxSky\(vec3 col, vec3 d, float t\)/);
  assert.match(glsl.grade, /vec3 wxGrade\(vec3 col0, vec2 uv\)/);
});

test("attention: audience accents yield to a staged cue and recover on its envelope", () => {
  const {attention} = load().vividWeather;
  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  // Same shape world/direction.mts gives a passage cue.
  const passage = (age, s) => ({shade: ease((age + 2.4) / 1.5) * ease((4.8 - age) / 1.4) * Math.sqrt(s)});
  // No cue or reduced motion: audience light is untouched.
  assert.equal(attention(null, null, false), 0);
  assert.equal(attention(passage(1, 1), {age: 1, strength: 1}, true), 0);
  // The instant that conflicts: passage at age 1 s with a group reaction at its peak.
  assert.equal(attention(passage(1, 1), null, false), 1);
  assert.ok(Math.abs(attention(null, {age: 1, strength: 1}, false) - 1) < 1e-9);
  // Quiet and weak cues yield less, but still some.
  assert.equal(attention(null, {age: 1, strength: 0}, false), 0);
  const weak = attention(null, {age: 1, strength: .1}, false);
  assert.ok(weak > 0 && weak < attention(null, {age: 1, strength: .5}, false));
  // Edges: nothing at either end of the window, continuous across it.
  for (const age of [-2.4, -3, 4.8, 5, 100]) assert.equal(attention(null, {age, strength: 1}, false), 0);
  let prev = 0;
  for (let age = -2.5; age <= 4.9; age += .02) {
    const v = attention(null, {age, strength: 1}, false);
    assert.ok(v >= 0 && v <= 1);
    assert.ok(Math.abs(v - prev) < .06, "no jump at age " + age.toFixed(2));
    prev = v;
  }
  // Seek: depends only on the cue, so jumping out of a window leaves no residue.
  assert.equal(attention(null, {age: 1, strength: 1}, false) > .9, true);
  assert.equal(attention(null, null, false), 0);
  // Overlap saturates and never exceeds 1; one source alone is the floor.
  const both = attention(passage(-1, .5), {age: -1, strength: .5}, false);
  assert.ok(both >= attention(passage(-1, .5), null, false) && both <= 1);
  // Bad input degrades to no yielding, never NaN.
  assert.equal(attention({shade: NaN}, {age: NaN, strength: 1}, false), 0);
  assert.equal(attention(undefined, {age: 1, strength: 2}, false), 1);
});

test("ambient weather swells keep their periods if the caption guesses a tempo", () => {
  const window = load();
  const timed = {id:"test", title:"A sea", caption:"68 BPM"};
  const plain = {...timed, caption:""};
  assert.equal(window.vividWeather.profile(timed).bpm,68);
  assert.equal(window.vividWeather.profile(plain).bpm,0);
  // Arousal can alter amplitude. Both periods are recovered from the actual
  // uniform with arousal held constant separately in each rig by a long warmup.
  for (const track of [timed,plain]) {
    const r = rig(window);
    r.run(track,60,{t:0,time:0});
    for(const t of [1.83,3.65,6.55,9.13,13.1]){
      r.run(track,10,{t,time:317});
      const arousal = r.world.uniforms.uWxA.value.y;
      const want = .045 * Math.sin(2*Math.PI*t/13.1) * (.4+arousal) + .015 * Math.sin(2*Math.PI*t/7.3);
      assert.ok(Math.abs(r.world.uniforms.uWxC.value.z-want)<5e-5, `${track.caption} at ${t}: got ${r.world.uniforms.uWxC.value.z}, wanted ${want}`);
    }
  }
});

test("migration presence makes room in the audience light but never in reduced motion", () => {
  const {attention} = load().vividWeather;
  assert.equal(attention(null,null,false,{presence:.6}),.6);
  assert.equal(attention(null,null,false,{presence:0}),0);
  assert.equal(attention(null,null,false,{presence:NaN}),0);
  assert.equal(attention(null,null,true,{presence:1}),0);
  assert.equal(attention({shade:.5},null,false,{presence:.6}),.8);
});

test("all four songs keep each old estimate start when no body line is measured", () => {
  const {profile} = load().vividWeather;
  assert.equal(Object.keys(songs).length, 4);
  for (const song of Object.values(songs)) {
    const groups = [];
    let current;
    for (const line of song.lyrics.split("\n").map(raw => raw.trim()).filter(Boolean)) {
      if (/^\[.+\]$/.test(line)) { groups.push(0); current = groups.length - 1; }
      else { if (current === undefined) { groups.push(0); current = 0; } groups[current]++; }
    }
    const weights = groups.map(n => Math.max(1, n));
    const total = weights.reduce((n, value) => n + value, 0);
    let at = .06;
    const expected = weights.map(n => { const start = at; at += .89*n/total; return start; });
    assert.deepEqual(Array.from(profile(song).sections, s => s.start), expected, song.title);
  }
});

test("section names are deliberate and a chorus keeps exactly its first look", () => {
  const {sectionsOf} = load().vividWeather;
  const lyrics = "[Unknown]\nnight\n[Intro]\nnight\n[Verse 1]\nnight\n[Odd note]\nsun\n[Pre-Chorus 2]\nlift\n" +
    "[Chorus]\ngolden sunshine\n[Final Chorus-3]\nnight shadows\n[Hook]\ncry\n[Bridge]\nrain\n" +
    "[Break]\n[Instrumental Break]\n[Instrumental]\n[Drop]\n[Chops]\n[End]";
  const sections=sectionsOf(lyrics);
  assert.deepEqual(Array.from(sections,s=>s.kind),
    ["verse","intro","verse","verse","pre-chorus","chorus","chorus","chorus","bridge","break","break","break","break","break","outro"]);
  assert.deepEqual(Array.from(sections.slice(5,8),s=>[s.lift,s.valence]), Array.from({length:3},()=>[.8, .4 * 2.2]));
  for (const [kind,lift] of [["intro",-.35],["verse",0],["chorus",.8],["bridge",-.2],["outro",-.45]])
    assert.equal(sections.find(s=>s.kind===kind).lift,lift);
  assert.ok(sections[4].lift > sections[2].lift && sections[4].lift < sections[5].lift);
  assert.notEqual(sections[9].lift,sections[2].lift);
  assert.deepEqual(Array.from(sectionsOf("[Instrumental]"),s=>[s.start,s.end,s.lift,s.valence]),[[.06,.95,0,0]]);
});

test("only exact measured body lines anchor; other starts keep their local line proportions", () => {
  const {sectionsOf}= require("./public/section-timeline.js");
  const lyrics="[Intro]\na\nb\n[Verse 1]\nc\nd\n[Pre-Chorus]\ne\n[Chorus]\nf\ng\n[Outro]\nh";
  const timings=Array.from("abcdefgh",(text,i)=>({text,measured:[0,2,4,5,6].includes(i),start:[10,11,20,22,18,60,65,70][i]}));
  const sections=sectionsOf(lyrics,{timings,durationSec:100});
  assert.deepEqual(sections.map(s=>s.start).filter((_,i)=>i!==2&&i!==4),[.1,.2,.6]);
  assert.ok(Math.abs(sections[2].start-(.2+.4*2/3))<1e-12,"rejected backwards measurement uses local proportions");
  assert.ok(Math.abs(sections[4].start-(.6+.35*2/3))<1e-12,"unmeasured tail uses the old endpoint");
  const unordered=[...timings];[unordered[0],unordered[1]]=[unordered[1],unordered[0]];
  assert.deepEqual(sectionsOf(lyrics,{timings:unordered,durationSec:100}),sectionsOf(lyrics));
  assert.deepEqual(sectionsOf(lyrics,{timings:timings.map(t=>({...t,measured:false})),durationSec:100,
    cues:{lifts:[{atMs:20000}],bars:[0,2000]}}),sectionsOf(lyrics));
});

test("a valid lift leads, otherwise only the previous trusted nearby bar may move an anchor", () => {
  const {sectionsOf}=require("./public/section-timeline.js");
  const lyrics="[Verse]\na\n[Chorus]\nb\n[Break]\n[Bridge]\nc";
  const timings=[{text:"a",measured:true,start:10},{text:"b",measured:true,start:30},{text:"c",measured:true,start:40}];
  const run=cues=>sectionsOf(lyrics,{timings,durationSec:100,cues}).map(s=>s.start);
  assert.deepEqual(run({lifts:[{atMs:27999},{atMs:28000},{atMs:36000},{atMs:36001}],bars:[28000,29000,31000]}).slice(0,2),[.1,.28]);
  // 36s is within the lift window, but would cross the unanchored break at 35s.
  assert.deepEqual(run({lifts:[{atMs:36000}],bars:[24000,28000,32000]}),[.1,.28,.35,.4]);
  assert.deepEqual(run({lifts:[{atMs:36000}],bars:[21000,23000,25000]}),[.1,.3,.35,.4]);
  assert.equal(run({lifts:[{atMs:37999},{atMs:38001}]}).at(-1),.38001,
    "the following measured anchor independently uses its own early window");
});

test("one recording keeps its section targets at a different airing and does not rebuild every frame", () => {
  const win=load(), {profile}=win.vividWeather;
  const a={...happy,durationSec:100,timings:[{text:"Sunshine on my face, we dance all morning",measured:true,start:12},
    {text:"Love is in the sky, we fly, we are free",measured:false,start:null},{text:"Shine, shine, golden light, we smile forever",measured:true,start:52}]};
  const cues={lifts:[{atMs:50000}],bars:[]};
  assert.deepEqual(profile(a,cues).sections,profile({...a,startedAt:12345,index:81},cues).sections);
  const {world,run}=rig(win);
  run(a,1,{progress:.5});
  const old=world.state.prof.sections, age=world.state.age;
  run(a,1,{progress:.5,sectionCues:cues});
  const prepared=world.state.prof.sections;
  assert.notEqual(prepared,old);
  assert.equal(prepared[1].start,.5);
  assert.equal(world.state.change,0);
  assert.ok(world.state.age>age);
  run(a,1,{progress:.5,sectionCues:cues});
  assert.equal(world.state.prof.sections,prepared);
});

test("dense and sparse full song forms follow measured starts with local proportional estimates", () => {
  const {sectionsOf}=require("./public/section-timeline.js");
  const dense=[["Intro",null],["Instrumental",null],["Verse 1",36],["Pre-Chorus",60],["Chorus",81],
    ["Verse 2",108],["Pre-Chorus",138],["Chorus",153.6],["Bridge",180],["Final Chorus",204],["End",null]];
  const sparse=[["Verse",12],["Pre-Chorus",null],["Chorus",null],["Verse",88],["Pre-Chorus",104.4],
    ["Chorus",null],["Bridge",null],["Chorus",164],["Outro",null],["End",null]];
  for (const [form,duration] of [[dense,255],[sparse,212]]) {
    const lyrics=form.map(([kind],i)=>"["+kind+"]\nfixture line "+i).join("\n");
    const timings=form.map(([,start],i)=>({text:"fixture line "+i,measured:start!==null,start}));
    const timeline=sectionsOf(lyrics,{timings,durationSec:duration});
    const measured=form.flatMap(([,start],i)=>start===null?[]:[[i,start]]);
    assert.equal(timeline.length,form.length);
    assert.equal(timeline.at(-1).end, .95);
    for (const [i,start] of measured) assert.equal(timeline[i].start,start/duration);
    for (let i=1;i<timeline.length;i++) {
      assert.equal(timeline[i-1].end,timeline[i].start);
      assert.ok(timeline[i-1].start<timeline[i].start);
    }
    if(form===dense) assert.ok(Math.abs(timeline[1].start-(.06+(36/255-.06)/2))<1e-12);
    else assert.ok(Math.abs(timeline[1].start-(12+(88-12)/3)/212)<1e-12);
    const snapped=sectionsOf(lyrics,{timings,durationSec:duration,cues:{lifts:[{atMs:(measured[1][1]+3)*1000}]}});
    const snappedIndex=measured[1][0];
    assert.equal(snapped[snappedIndex].start,(measured[1][1]+3)/duration);
    for (let i=0;i<timeline.length;i++) if(i!==snappedIndex) assert.equal(snapped[i].start,timeline[i].start);
    const late=sectionsOf(lyrics,{timings,durationSec:duration,cues:{lifts:[{atMs:(measured[1][1]+7)*1000}]}});
    assert.deepEqual(late,timeline);
  }
});

test("a measured line after an unmeasured first line cannot anchor or snap its section", () => {
  const {sectionsOf}=require("./public/section-timeline.js");
  const lyrics="[Verse]\na\n[Pre-Chorus]\nb\nc\n[Chorus]\nd";
  const timings=[{text:"a",measured:true,start:10},{text:"b",measured:false,start:20},
    {text:"c",measured:true,start:45},{text:"d",measured:true,start:60}];
  const result=sectionsOf(lyrics,{timings,durationSec:100,cues:{lifts:[{atMs:46000}],bars:[42000,44000,46000,48000]}});
  assert.equal(result[0].start,.1);
  assert.equal(result[2].start,.6);
  assert.ok(Math.abs(result[1].start-(.1 + .5/3))<1e-12,"estimated first-line start must not move to a later measured line or cue");
});
