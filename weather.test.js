const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const THREE = require("three");

function load() {
  const window = {};
  vm.runInNewContext(fs.readFileSync("public/weather.js", "utf8"), {window}, {filename: "public/weather.js"});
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
