const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const vm = require("node:vm");

const html = readFileSync("public/index.html", "utf8");
const panels = readFileSync("public/listener.js", "utf8");
const crowd = readFileSync("public/crowd.js", "utf8");
function between(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}

test("the public player keeps one shared request and exposes listening independently of it", () => {
  const player = between('<section class="player"', "</section>");
  const request = between('<section data-view="request"', "</section>");
  const settings = between('<section data-view="options"', "</section>");
  for (const name of ["volume","castBtn","playBtn","likeBtn","modeChip","lyricsBtn","npTitle"])
    assert.ok(player.includes('id="' + name + '"'), "Missing direct control " + name);
  assert.match(player, /id="volume"[^>]*value="90"/);
  assert.doesNotMatch(player + settings, /<form\b/);
  assert.doesNotMatch(html + crowd, /id="(?:nudge|quickForm)"|\$\("(?:nudge|quickQ)"\)/);
  assert.match(request, /id="retuneForm"[\s\S]+id="catalogMode"/);
  assert.match(request, /id="listenerForm"/);
  assert.match(between('<section class="welcome"', "</section>"), /<\/button>\s*<a [^>]*href="\/downloads\.html"/);
  assert.match(html, /src="\/downloads\.js"[\s\S]*src="\/collection\.js"[\s\S]*src="\/library\.js"[\s\S]*src="\/listener\.js"/);
  assert.doesNotMatch(html, /renderConstell\b|id="constell"|the Wake/);
  assert.match(html, /window\.jamReplay=/);
  assert.match(html, /window\.jamLibrary\?\.render\(state\)/);
});

function draft() {
  const controls = new Map(), posts = [];
  const $ = id => {
    if (!controls.has(id)) controls.set(id, {
      value:"", textContent:"", addEventListener() {}, focus() {}, setAttribute() {},
      setCustomValidity(message) { this.invalid = message; },
      querySelector() { return $("submit"); },
    });
    return controls.get(id);
  };
  const context = {
    $, LS:{set() {}}, fetchState() {},
    fetch:async (url, init) => {
      posts.push({url, body:JSON.parse(init.body)});
      return {ok:true, json:async () => ({ok:true, songs:3, count:3})};
    },
  };
  vm.runInNewContext(
    between("function setCatalog(", "function renderQueue(") +
    between('$("listenerForm").onsubmit', "/* ------------------------------------------------------------ media session"),
    context,
  );
  const send = name => $(name).onsubmit({preventDefault() {}, currentTarget:$(name)});
  return {context, $, posts, send};
}

test("a reference or suggestion extends an editable draft and never tunes by itself", async () => {
  const {context, $, posts, send} = draft();
  $("byInput").value = "  Mae  ";
  $("influence").value = "60";
  $("directiveInput").value = "Felt piano";
  $("retuneStatus").textContent = "Request received";
  $("quickMsg").textContent = "No matches";
  context.draftRequest("Soft brass");
  context.draftRequest("Soft brass");
  assert.equal($("directiveInput").value, "Felt piano\nSoft brass");
  assert.equal(posts.length, 0);
  assert.equal($("retuneStatus").textContent, "");
  assert.equal($("quickMsg").textContent, "");
  const sent = send("retuneForm");
  $("directiveInput").value = "A different sound";
  await sent;
  assert.deepEqual(posts, [{url:"/api/retune", body:{text:"Felt piano\nSoft brass", by:"Mae", reset:false, influence:60}}]);
  assert.equal($("directiveInput").value, "A different sound");
});

test("catalog and list import keep different effects even when a request is already drafted", async () => {
  const {context, $, posts, send} = draft();
  $("directiveInput").value = "x".repeat(150);
  context.setCatalog(true);
  assert.match($("directiveInput").invalid, /120/);
  context.setCatalog(false);
  assert.equal($("directiveInput").invalid, "");
  $("listenerName").value = "Night train";
  $("listenerInput").value = "Orchestra – Winter";
  await send("listenerForm");
  assert.deepEqual(posts, [{url:"/api/listeners", body:{name:"Night train", input:"Orchestra – Winter"}}]);
  assert.equal($("directiveInput").value.length, 150);
  $("directiveInput").value = "One, Two";
  $("influence").value = "0";
  context.setCatalog(true);
  await send("retuneForm");
  assert.deepEqual(posts[1], {url:"/api/taste-quick", body:{q:"One, Two", influence:0, by:""}});
  assert.equal(posts.length, 2);
  assert.equal($("catalogMode").checked, false);
  assert.equal($("directiveInput").maxLength, 300);
});

function listener({rehearsal=false, access=204, mode="live", online=true, canStart=true}={}) {
  const nodes = new Map(), fetches = [], saves = [], seeds = [];
  const document = {documentElement:{hasAttribute:() => rehearsal}, querySelectorAll:() => []};
  function $(id) {
    if (!nodes.has(id)) nodes.set(id, Object.assign(new EventTarget(), {
      id, isConnected:true, hidden:true, textContent:"", dataset:{}, classList:{toggle() {}},
      setAttribute(key,value) { this[key] = value; },
      contains:el => el?.parent === id, getClientRects:() => [1], focus() { document.activeElement = this; },
      querySelectorAll:() => [], querySelector:() => null,
    }));
    return nodes.get(id);
  }
  const state = {current:{id:"a", title:"First", lyrics:"First line"},history:[]};
  const window = Object.assign(new EventTarget(), {
    jamLibrary:{render() {}, actions:t => saves.push(t), canStartStation:() => canStart, startStation:t => seeds.push(t)},
  });
  const audio = Object.assign($("audio"), {volume:.9, muted:false});
  vm.runInNewContext(panels, {
    window, document, $, audio, state, openDetailId:null, currentTrack:() => state.current,
    updateLyrics() {}, fmtDur:String, queueMicrotask, mode, joined:true, REDUCED:true,
    navigator:{onLine:online}, pollState:() => fetches.push("station preview"),
    MutationObserver:class { observe() {} },
    fetch:async url => { fetches.push(url); return {status:access}; },
  });
  return {window, document, $, state, saves, seeds, fetches, panel:window.jamPanels.panel,
    song:t => window.jamPanels.song(t, () => {})};
}

test("a change on air never redirects Save or Start a station to the next recording", async () => {
  const {window, $, state, saves, seeds, song} = listener();
  const first = state.current;
  await Promise.resolve();
  song(first);
  assert.equal($("wordsBtn").hidden, false);
  assert.equal($("sheetMore").hidden, false);
  state.history = [first];
  state.current = {id:"b", title:"Second", lyrics:"[Instrumental]"};
  window.dispatchEvent(new Event("jam:station-state"));
  await Promise.resolve();
  assert.equal($("jumpSong").hidden, false);
  assert.match($("jumpSong").textContent, /Second/);
  assert.equal($("oops").hidden, true);
  $("sheetSave").onclick();
  assert.deepEqual(saves, [first]);
  assert.equal($("console").dataset.view, "history");
  song(first);
  $("sheetMore").onclick();
  assert.deepEqual(seeds, [first]);
  song(state.current);
  assert.equal($("wordsBtn").hidden, true);
});

test("an unpaired browser is still offered Start a station when the library allows it", async () => {
  const {state, $, song, seeds} = listener({access:200});
  await Promise.resolve();
  song(state.current);
  assert.equal($("myStations").hidden, true);
  assert.equal($("sheetMore").hidden, false);
  $("sheetMore").onclick();
  assert.deepEqual(seeds, [state.current]);
});

test("a song opened in Station returns to its caller and Settings closes to its own button", () => {
  const {document, $, state, panel, song} = listener();
  panel(true);
  $("console").scrollTop = 152;
  $("onAir").parent = "console";
  $("onAir").focus();
  song(state.current);
  assert.equal($("console").hidden, true);
  $("sheetClose").onclick();
  assert.equal($("console").hidden, false);
  assert.equal($("console").scrollTop, 152);
  assert.equal(document.activeElement, $("onAir"));
  $("requestBtn").scrollIntoView = () => {};
  panel(true, false, "request");
  $("console").scrollTop = 470;
  $("panelBack").onclick();
  assert.equal(document.activeElement, $("requestBtn"));
  assert.equal($("console").scrollTop, 152);
  panel(true, false, "options");
  panel(false, true);
  assert.equal(document.activeElement, $("options"));
});

test("unpaired and sealed listeners can save and read a song without a private-room prompt", async () => {
  for (const rehearsal of [false,true]) {
    const {state, $, song, fetches} = listener({rehearsal,access:200,canStart:false});
    await Promise.resolve();
    song(state.current);
    assert.equal($("myStations").hidden, true);
    assert.equal($("sheetMore").hidden, true, "the library decides who may start a station");
    assert.equal($("sheetSave").hidden, false);
    assert.deepEqual(fetches, rehearsal ? [] : ["/api/private/access"]);
  }
});

test("returning to Library keeps the tapped result in place when replay adds a status line", () => {
  const {document, $, panel} = listener();
  const drawer = $("console"), row = $("result"), history = $("history");
  $("panelName").parentElement = {offsetHeight:64};
  drawer.getBoundingClientRect = () => ({top:50, height:430});
  row.parent = "console";
  let contentOffset = 750;
  row.getBoundingClientRect = () => ({top:contentOffset - drawer.scrollTop, height:44});
  history.closest = () => row;
  panel(true, false, "history");
  drawer.scrollTop = 510;
  const place = row.getBoundingClientRect().top;
  history.dispatchEvent(new Event("click"));
  panel(false);
  drawer.scrollTop = 0;
  contentOffset += 32;
  panel(true, false, "history");
  assert.equal(document.activeElement, row);
  assert.equal(row.getBoundingClientRect().top, place);
  row.isConnected = false;
  panel(false);
  panel(true, false, "history");
  assert.equal(document.activeElement, $("panelName"));
  assert.equal(drawer.scrollTop, 0);
});

test("one Enter on a TV enters the scene and the next reveals the player", () => {
  const tune = new EventTarget(), window = new EventTarget();
  tune.focus = () => {};
  tune.style = {};
  let immersed = false;
  const document = {
    body:{classList:{contains:() => immersed}}, documentElement:{},
    querySelector:() => ({lastChild:{textContent:""}}),
  };
  const context = {
    window, document, $:() => tune, shared:false, tvPage:true, joined:false,
    setImmersive(on) { immersed = on; }, resumePlayback() {},
  };
  vm.runInNewContext(between('$("tune").onclick =', '\nif (shared) {'), context);
  tune.click = () => tune.onclick();
  const enter = () => Object.assign(new Event("keydown", {cancelable:true}), {key:"Enter"});
  const first = enter();
  tune.dispatchEvent(first);
  window.dispatchEvent(first);
  assert.equal(context.joined, true);
  assert.equal(immersed, true);
  window.dispatchEvent(Object.assign(enter(), {repeat:true}));
  assert.equal(immersed, true);
  window.dispatchEvent(enter());
  assert.equal(immersed, false);
});

test("missing Library artwork falls back once, even when the local icon cannot load", () => {
  for (const rehearsal of [false, true]) {
    const {$} = listener({rehearsal});
    const art = $("history");
    art.matches = selector => selector === ".lib-art";
    art.getAttribute = name => art[name];
    art.src = "/cover/0123456789abcdef";
    art.hidden = false;
    art.dispatchEvent(new Event("error"));
    if (rehearsal) {
      assert.equal(art.src, "/cover/0123456789abcdef");
    } else {
      assert.equal(art.src, "/icon-192.png");
      assert.equal(art.hidden, false);
      art.dispatchEvent(new Event("error"));
    }
    assert.equal(art.hidden, true);
  }
});

test("live studio progress belongs to its own request and cannot overwrite the editor receipt", async () => {
  const {$, send, context} = draft();
  const poll = between("const rs = state.retuneStatus;", "// Shared references stay stable");
  const d = {at:370};
  const state = {queue:[], retuneStatus:{at:370, shaping:true}};
  const refresh = () => vm.runInNewContext(poll, {state, d, $});
  refresh();
  assert.match($("activeRequest").textContent, /writing/);
  assert.equal($("retuneStatus").textContent, "");
  $("directiveInput").value = "Old piano in a quiet room";
  await send("retuneForm");
  assert.match($("retuneStatus").textContent, /received/i);
  d.at = 390;
  refresh();
  assert.equal($("activeRequest").textContent, "");
  assert.match($("retuneStatus").textContent, /received/i);
  state.retuneStatus.at = 390;
  state.queue.push({title:"Across the bay", tuningAt:390});
  context.editingRequest();
  refresh();
  assert.match($("activeRequest").textContent, /Across the bay/);
  assert.equal($("retuneStatus").textContent, "");
});

test("opening Station during replay asks for one fresh preview without starting the shared station", () => {
  const {panel, fetches} = listener({mode:"archive"});
  panel(true, false, "history");
  assert.deepEqual(fetches, ["/api/private/access"]);
  panel(true);
  assert.deepEqual(fetches, ["/api/private/access", "station preview"]);
  for (const setup of [{mode:"live"}, {mode:"archive", online:false}]) {
    const p = listener(setup);
    p.panel(true);
    assert.deepEqual(p.fetches, ["/api/private/access"]);
  }
  const ui = {mode:"archive", state:{serverNow:125}, fmtTime:t => "time " + t};
  vm.runInNewContext(between("function stationAiring()", "function render(state)"), ui);
  assert.equal(ui.stationAiring(), "On air at time 125");
  ui.mode = "live";
  assert.equal(ui.stationAiring(), "On air");
});

test("reduced motion omits the physical game while leaving listening available", () => {
  const css = readFileSync("public/player.css", "utf8");
  const reduced = css.match(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/);
  assert.ok(reduced, "No reduced motion rules");
  assert.match(reduced[1], /(?:^|})\s*#playAlong\s*\{\s*display:\s*none\s*;?\s*\}/);
});
