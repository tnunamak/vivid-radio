"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const os = require("node:os");
const {setImmediate:flush} = require("node:timers/promises");
const {interpret, interpretPrivate, program, compose} = require("../../director");
const {searchReferences} = require("../../reference-search");
const {createStations} = require("../../private-stations");

// The server starts listening on import. Evaluate just its production functions
// with fixture I/O, and stop at the serialized POST, before any audio exists.
const source = fs.readFileSync(require.resolve("../../server"),"utf8");
const functions = ["writeSong","privateTake","finishTrack","calling","askRecorder"].map(name => {
  const start = source.indexOf("\nasync function "+name+"(");
  const end = source.indexOf("\n}",start);
  assert.ok(start >= 0 && end > start, name);
  return source.slice(start,end+2);
});
const serverCode = [
  ...functions, ...["usesFlash","recordingDuration","asked","wanted","renderSong"].map(name =>
    source.match(new RegExp("^const "+name+" = .*;$","m"))[0]),
  "({writeSong, privateTake, finishTrack})",
].join("\n");

const noop = () => {};
const voice = "Dry alto bending the end of each short phrase.";
const lead = "Close, low singing behind a brushed snare. Let the bass leave a beat open for the final syllable.";
const draft = {title:"Three Blue Plates", caption:lead, tags:["display only"], lyrics:"[Verse]\nWe have three blue plates\n[End]"};
const reading = brief => ({routes:[{brief,voice:"sung",vocalDirection:voice}], essentials:brief});

async function capture({note, initial, refined, rows=[], write=draft, verdict, privateRoom=false, flash=false,
                        at=10, previous=[], pitch={pitches:[]}}) {
  const tuning = {at,text:note,influence:35};
  const trace = {terms:[], research:[], readings:[], edits:[]};
  const stop = Error("offline boundary");
  const signal = new AbortController().signal;
  const server = vm.runInNewContext(serverCode, {
    CONFIG:{musicModel:"fixture",gatewayBase:"offline:",songLenMin:155,songLenMax:155,endingHeadroom:25},
    state:{directive:tuning,owed:[],queue:[],history:previous,likes:{}}, trackInfo:id => previous.find(t => t.id === id),
    styleIndex:{songs:[{artist:"Unrelated",title:"Drills",tags:["arena rock"]}]},
    Math:Object.assign(Object.create(Math),{random:() => 0}), performance,
    findListener:noop, journal:{append:noop,premiseFor:noop}, setStage:noop, saveState:noop,
    rendererProfile:() => flash ? {workflow:"audio.generate.ace-music-v1-flash"} : undefined,
    crypto:{randomBytes:n => Buffer.from([42,0,0,0].slice(0,n))},
    optionalCover:noop, emit:noop, writeAhead:noop, within:noop,
    recordingLane:{run:(_,action) => action()}, writers:{route:() => ({local:true})},
    interpret, interpretPrivate, compose,
    researchMusic:async (queries,topics) => {
      trace.research.push({queries,topics});
      return [];
    },
    searchReferences:(queries,cancel) => searchReferences(queries,cancel,async url => {
      trace.terms.push(url.searchParams.get("term"));
      return Response.json({results:rows});
    }),
    program(songs,recent,request,guest,random,options) {
      trace.sound = options.sound;
      return trace.plan = program(songs,recent,request,guest,random,options);
    },
    chatJSONFast:async (_,system,user) => {
      trace.pitch = JSON.parse(user);
      return pitch;
    },
    chatJSON:async (_,system,user) => {
      const body = JSON.parse(user.split("\n")[0]);
      if (body.request) {
        trace.readings.push(body);
        return body.catalog ? refined : initial;
      }
      if (body.draft) {
        trace.edits.push(body);
        return trace.edits.length === 1 && verdict ? verdict : {decision:"keep"};
      }
      trace.writer = body;
      return write;
    },
    serviceDown:() => false,
    maintenance:{away:() => null,part:(_,action) => action()},
    gateway:async (url,init) => {
      trace.post = {url, method:init.method, body:JSON.parse(init.body)};
      throw stop;
    },
  });
  await assert.rejects(async () => {
    if (privateRoom)
      return server.privateTake({station:tuning,recent:previous,signal,stage:noop,stillWanted:() => true,acceptSound:noop,ready:() => 0,shedArtwork:() => false});
    const song = await server.writeSong({local:true},tuning,155,signal);
    return server.finishTrack(tuning,song,"attempt",signal);
  }, err => err === stop);
  assert.equal(trace.post.url,"offline:/v1/audio/generate");
  assert.equal(trace.post.method,"POST");
  return trace;
}

test("a named reference outside the collection reaches refinement, and an explicit override reaches the POST", async () => {
  const note = "Vale Quartet, but a fast waltz, no vocals";
  const artist = "Vale Quartet";
  const initial = {...reading("Initial guess"),lookups:[{artist}]};
  const rows = [{artistName:artist,artistId:4,trackName:"The Islet",primaryGenreName:"Folk"}];
  const caption = "A clarinet carries a darting waltz in three. Upright bass leans hard on one, then brushes flick on two and three.";
  const t = await capture({note,initial,rows,refined:reading("Triple time with a darting clarinet"),
    write:{...draft,caption,lyrics:"[Instrumental]"}});
  assert.deepEqual(t.terms,[artist]);
  assert.equal(t.readings[1].catalog[0].genre,"Folk");
  assert.equal(t.writer.requestedSound,"Triple time with a darting clarinet");
  assert.equal(t.writer.listener,note);
  assert.equal(t.writer.anchor,undefined);
  assert.equal(t.writer.instrumental,true);
  assert.equal(t.writer.vocalDirection,undefined);
  assert.equal(t.pitch,undefined);
  assert.deepEqual(t.post.body,{model:"fixture",tags:caption,lyrics:"[Instrumental]",duration:180});
});

test("private named requests use the reader alone even when a public credit would be available", async () => {
  const note = "Vale Quartet on my way home";
  const artist = "Vale Quartet";
  const initial = {...reading("A soft voice over four plucked strings"),lookups:[{artist}]};
  const rows = [{artistName:artist,artistId:4,trackName:"The Islet",primaryGenreName:"Folk"}];
  const t = await capture({note,initial,rows,privateRoom:true,flash:true});
  assert.deepEqual(t.terms,[]);
  assert.deepEqual(t.research,[]);
  assert.equal(t.readings.length,1);
  assert.equal(t.plan.references,undefined);
  assert.equal(t.writer.requestedSound,initial.routes[0].brief);
  assert.equal(t.writer.listener,note);
  assert.equal(t.writer.catalogGenres,undefined);
  assert.equal(t.plan.performanceSeconds,180);
  assert.deepEqual(t.post.body,{model:"fixture",tags:lead,lyrics:draft.lyrics,duration:180,seed:42});
});

test("ambiguous happy Imogen H. stays a listener reference without a catalog identity", async () => {
  const note = "happy song Imogen H.";
  const initial = {...reading("Bright layered voices skip against clipped chords"),emotionalAim:"happy",
    lookups:[{artist:"Imogen H."}],influences:["Imogen H."]};
  const rows = [1,2].map(artistId => ({artistName:"Imogen H.",artistId,trackName:"Another Tide"}));
  const t = await capture({note,initial,rows});
  assert.deepEqual(t.terms,["Imogen H."]);
  assert.equal(t.readings.length,1);
  assert.equal(t.sound.records,undefined);
  for (const context of [t.pitch,t.writer,t.edits[0].brief]) {
    assert.equal(context.listener,note);
    assert.equal(context.requestedFeeling,"happy");
    assert.equal(context.catalogGenres,undefined);
  }
  assert.equal(t.post.body.tags,lead);
});

test("a matched credit for an expanded name does not verify what the listener meant", async () => {
  const note = "happy song Imogen H.";
  const initial = {...reading("Layered voices"),lookups:[{artist:"Imogen H."},{artist:"Imogen Heap"}]};
  const rows = [{artistName:"Imogen Heap",artistId:4,trackName:"Synthetic Credit",primaryGenreName:"Electronic"}];
  const refined = {...reading("Buoyant vocal harmonies over a skipping beat"),emotionalAim:"happy"};
  const t = await capture({note,initial,rows,refined});
  assert.deepEqual(t.terms,["Imogen H.","Imogen Heap"]);
  assert.equal(t.readings[1].request,note);
  assert.deepEqual(t.plan.references,[{artist:"Imogen Heap",title:"Synthetic Credit"}]);
  assert.equal(t.writer.listener,note);
  assert.equal(t.writer.requestedFeeling,"happy");
  assert.equal(t.post.body.tags,lead);
});

test("a failed lookup preserves the original request and cannot manufacture catalog evidence", async () => {
  const note = "Radio Fen 203, clear as glass";
  const initial = {...reading("Spare chiming keys under a dry lead"),lookups:[{artist:"Radio Fen 203"}]};
  const t = await capture({note,initial});
  assert.deepEqual(t.terms,["Radio Fen 203"]);
  assert.equal(t.plan.references,undefined);
  assert.equal(t.writer.listener,note);
  assert.equal(t.writer.requestedSound,initial.routes[0].brief);
  assert.equal(t.post.body.lyrics,draft.lyrics);
});

test("a hybrid gives phrasing and drums different jobs and sends only the edited lyric", async () => {
  const note = "Willie Nelson vibes but hip hop";
  const artist = "Willie Nelson";
  const rows = [{artistName:artist,artistId:1,trackName:"Fixture Credit",primaryGenreName:"Country"}];
  const initial = {...reading("Loose voice"),lookups:[{artist}]};
  const refined = reading("Behind-the-beat country phrasing over dry hip-hop drums");
  const caption = "Low conversational country phrases slide past the bar. Dry hip-hop kicks and cut-up snares hold a stubborn grid under them.";
  const verdict = {decision:"revise",focus:"lyrics",edits:[{line:2,to:"Two on the shelf and one in the sink"}]};
  const t = await capture({note,rows,initial,refined,write:{...draft,caption},verdict});
  assert.deepEqual(t.writer.catalogGenres,[{artist,genres:["Country"]}]);
  assert.equal(t.writer.requestedSound,refined.routes[0].brief);
  assert.equal(t.writer.listenerWordsForThisTurn,undefined);
  assert.equal(t.edits.length,2);
  assert.deepEqual(t.post.body,{model:"fixture",duration:180,tags:caption,
    lyrics:"[Verse]\nTwo on the shelf and one in the sink\n[End]"});
});

test("a feeling, listening context and an explicit subject remain distinguishable through both writing paths", async () => {
  // A supplied editor asks for a literal detail only in the third song.
  // This checks what reaches review and dispatch, without grading a reader.
  const lastShift = "My last shift ends, I hand you the keys";
  for (const [note,line] of [
    ["I feel sad"], ["Soft songs for my last shift"], ["Soft songs about my last shift",lastShift],
  ]) {
    const initial = {...reading("A slow, patient pulse"), emotionalAim:"Tender company"};
    for (const privateRoom of [false,true]) {
      const verdict = line && {decision:"revise",focus:"lyrics",edits:[{line:2,to:line}]};
      const t = await capture({note,initial,privateRoom,verdict});
      assert.deepEqual(t.terms,[]);
      assert.ok(t.research.every(call => !call.queries.length && !call.topics.length));
      for (const context of [t.pitch,t.writer,t.edits[0].brief]) {
        assert.equal(context.listener,note);
        assert.equal(context.requestedFeeling,initial.emotionalAim);
      }
      const lyrics = line ? "[Verse]\n"+line+"\n[End]" : draft.lyrics;
      assert.deepEqual(t.post.body,{model:"fixture",duration:180,tags:lead,lyrics});
    }
  }
});

test("one selected route can yield opposite instructions about who plays the melody", async () => {
  const note = "Flute and cello trade the melody over a held organ chord in every chorus";
  const initial = reading("One held chord under a lead passed between flute and cello");
  const exchange = "An organ holds a single chord. In every chorus the flute plays half a rising tune and the cello completes the ascent.";
  const unison = "An organ holds a single chord. In every chorus flute and cello double the entire melody together in octaves.";
  const a = await capture({note,initial,privateRoom:true,write:{...draft,caption:exchange}});
  const b = await capture({note,initial,privateRoom:true,write:{...draft,caption:unison}});
  assert.equal(a.plan.route,b.plan.route);
  assert.equal(a.plan.ordered,undefined);
  assert.equal(a.writer.listenerWordsForThisTurn,undefined);
  assert.equal(a.post.body.tags,exchange);
  assert.equal(b.post.body.tags,unison);
  assert.equal(a.post.body.lyrics,b.post.body.lyrics);
});

test("private return preserves the selected music through a misleading pitch and an editor repair", async () => {
  const distinctViewpoints = "A different witness in each song";
  const note = "Alternate night choirs and hand drums across songs. "+distinctViewpoints+".";
  const a = {turn:"night choirs",brief:"Layered harmonies",voice:"sung"};
  const b = {turn:"hand drums",brief:"A bare palm beat",voice:"sung"};
  const songOrder = {scope:"songs",rule:"alternate",cue:"Alternate",turns:[a.turn,b.turn],start:"either"};
  const initial = {essentials:"Voices and rhythm",routes:[a,b,{brief:"An optional duet",voice:"sung"}],songOrder,distinctViewpoints};
  const previous = [b,a].map(({brief},i) => ({id:String(i),route:brief,directive:note,tuningAt:10,
    lyrics:"[Verse]\nOld line "+i,caption:"Old sound",intent:{premise:"Earlier viewpoint "+i}}));
  const pitch = {pitches:[{hook:"New line"}], returnFocus:"Solo snare cadence"};
  const caption = "Unaccompanied night choir opening on a low hum. The line passes up through the voices in overlapping thirds.";
  const write = {...draft,caption,intent:{premise:"The night porter counts plates"}};
  const verdict = {decision:"revise",focus:"lyrics",edits:[{line:2,to:"I close the kitchen and count to three"}]};
  const t = await capture({note,initial,previous,pitch,privateRoom:true,write,verdict});
  assert.equal(t.plan.ordered,true);
  assert.equal(t.plan.route,a.brief);
  assert.equal(t.pitch.requestedSound,a.brief);
  assert.deepEqual(t.pitch.recentPremises,previous.map(t => t.intent.premise));
  assert.equal(t.writer.recentPremises,undefined);
  assert.equal(t.writer.listenerWordsForThisTurn,a.turn);
  assert.equal(t.writer.requestedSound,a.brief);
  assert.equal(t.writer.viewpoint,undefined);
  assert.equal(t.edits.length,2);
  for (const edit of t.edits) {
    assert.equal(edit.brief.requestedSound,a.brief);
    assert.deepEqual(edit.viewpoint,{request:distinctViewpoints,earlier:t.pitch.recentPremises,proposed:write.intent.premise});
  }
  assert.deepEqual(t.post.body,{model:"fixture",duration:180,tags:caption,
    lyrics:"[Verse]\nI close the kitchen and count to three\n[End]"});
});

test("an open slot between required songs can use a new arrangement on its return", async () => {
  const note = "Choir every second song. Surprise me in between.";
  const routes = [{turn:"Choir",brief:"Slow layered voices",voice:"sung"},
    {brief:"A muted two-step beat",voice:"sung"}];
  const songOrder = {scope:"songs",rule:"alternate",cue:"every second song",turns:[null,"Choir"],start:"listed"};
  const initial = {essentials:"Voices and rhythm",routes,songOrder};
  const previous = routes.map(({brief:route},i) => ({route,tuningAt:10,directive:note,caption:"Old sound",lyrics:"Old "+i}));
  const pitch = {pitches:[{hook:"New"}],returnFocus:"A quiet plucked triplet against a long pause"};
  const caption = "Plucked strings pick out three quick notes and leave two long beats of silence for the voice to answer.";
  const t = await capture({note,initial,previous,pitch,privateRoom:true,write:{...draft,caption}});
  assert.equal(t.plan.turn,undefined);
  assert.equal(t.pitch.requestedSound,routes[1].brief);
  assert.equal(t.writer.requestedSound,pitch.returnFocus);
  assert.equal(t.edits[0].brief.requestedSound,pitch.returnFocus);
  assert.equal(t.post.body.tags,caption);
});

test("a narrator needs words on the second side unless the listener asks for a wordless interlude", async () => {
  const cue = "Let a different neighbour tell each song";
  const opening = "Alternate sax and finger snaps, starting with sax. "+cue+".";
  const quiet = "Make the finger snaps an instrumental interlude";
  const sax = {turn:"sax",brief:"A bouncing baritone figure",voice:"sung"};
  const snaps = {turn:"finger snaps",brief:"A close snapping pulse over low strings",voice:"instrumental"};
  const songOrder = {scope:"songs",rule:"alternate",cue:"Alternate",turns:[sax.turn,snaps.turn],start:"listed"};
  for (const interlude of [false,true]) {
    const note = interlude ? opening+" "+quiet+"." : opening;
    const previous = [{route:sax.brief,tuningAt:10,directive:note,intent:{premise:"The family on the ground floor"}}];
    const routes = [sax,interlude ? {...snaps,wordlessByRequest:quiet} : snaps];
    const initial = {essentials:"One block through different eyes",routes,songOrder,distinctViewpoints:{cue}};
    const lyrics = interlude ? "[Instrumental]" : "[Verse]\nI saw your van from seven floors above\n[End]";
    const caption = "Fingers click in pairs over a slow string pulse, then leave a full beat open before the next reply.";
    const t = await capture({note,initial,previous,privateRoom:true,write:{...draft,caption,lyrics}});
    assert.equal(t.plan.turn,snaps.turn);
    assert.equal(t.plan.voice,interlude ? "instrumental" : "sung");
    assert.equal(!!t.pitch,!interlude);
    assert.equal(t.edits[0].viewpoint?.request,interlude ? undefined : cue);
    assert.deepEqual(t.post.body,{model:"fixture",duration:180,tags:caption,lyrics});
  }
});

test("private dispatch retries the unspent side across restart and resets on a same-clock retune", async t => {
  const note = "Tape loops first, brass bands every second track. A new narrator each song.";
  const songOrder = {scope:"songs",rule:"alternate",cue:"every second track",turns:["tape loops","brass bands"],start:"listed"};
  const routes = [
    {turn:"brass bands",brief:"Countermelodies around a parade beat",voice:"sung"},
    {turn:"tape loops",brief:"Detuned echoes drift out of time",voice:"sung"},
    {brief:"Marching feet on a broken loop",voice:"sung"},
  ];
  const initial = {essentials:"One station",routes,songOrder,distinctViewpoints:"A new narrator each song"};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"jam-turns-"));
  const attempts = [];
  let station;
  t.after(() => {
    station?.close();
    fs.rmSync(dir,{recursive:true,force:true});
  });
  function open() {
    station?.close();
    station = createStations({dir,limit:1,now:() => 1000000,
      async produce({station:current,recent,dir:trackDir}) {
        const i = attempts.length + 1;
        const write = {...draft,title:"Take "+i,lyrics:"[Verse]\nI count to "+i,intent:{premise:"Witness "+i}};
        const result = await capture({note:current.text,at:current.at,initial,previous:recent,privateRoom:true,write});
        attempts.push(result);
        if (i === 2) throw Error("Rejected fixture");
        // Only the queue's placeholder lives on disk. No renderer runs.
        fs.writeFileSync(path.join(trackDir,"audio.mp3"),"fixture");
        return {title:write.title, duration:150, lyrics:result.post.body.lyrics, caption:result.post.body.tags,
          route:result.plan.route, sound:result.sound, intent:write.intent};
      },
    });
  }
  open();
  const {id} = station.create({kind:"station",text:note});
  station.presence(id);
  await flush();
  station.presence(id);
  await flush();
  assert.equal(station.snapshot().stations[0].stage,"retrying");
  for (let i=0; i<2; i++) {
    open();
    // The second visit has heard the first song, so one more is wanted.
    const played = i ? station.snapshot().stations[0].upNext.slice(0,1).map(t => ({id:t.id,station:id})) : [];
    station.presence(id,"owner",{heard:played});
    await flush();
  }
  station.retune(id,{text:note});
  await flush();
  // Fill both positions in the fresh buffer even when the queue's own
  // refill timer has not yet fired. The fixed clock prevents a third.
  station.presence(id);
  await flush();
  const [a,b] = songOrder.turns;
  assert.deepEqual(attempts.map(r => r.plan.turn),[a,b,b,a,a,b]);
  assert.deepEqual(attempts.map(r => r.readings.length),[1,0,0,0,1,0]);
  assert.deepEqual(attempts.map(r => r.pitch.recentPremises),[
    [], ["Witness 1"], ["Witness 1"], ["Witness 3","Witness 1"], [], ["Witness 5"],
  ]);
  assert.deepEqual(attempts[3].edits[0].viewpoint.earlier,["Witness 3","Witness 1"]);
  assert.equal(attempts[4].edits[0].viewpoint,undefined);
});
