"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {inspectTurns, submission} = require("./audit.cjs");

const expected = {turns:["reed","wire"],start:"either"};
const routes = [
  {brief:"Breath shapes the melody", turn:"reed"},
  {brief:"Vibrating metal carries the tune", turn:"wire"},
  {brief:"Two melodies overlap"},
];
const plans = routes.map(({brief:route,turn}) => ({route,turn}));

test("recognizing both names cannot excuse a wrong sequence or a mislabeled plan", () => {
  const [a,b,extra] = plans;
  assert.deepEqual(inspectTurns(expected,routes,[b,a,extra,a,a,b]), {
    missing:[], selected:[2,1,"other",1,1,2], missedPairs:[[2,3],[3,4],[4,5]], wrongPosition:[],
  });
  const partial = inspectTurns(expected,[routes[0],routes[2]],[a,{...extra,turn:"wire"}]);
  assert.deepEqual(partial.missing,[2]);
  assert.deepEqual(partial.selected,[1,"unknown"]);
  assert.deepEqual(partial.missedPairs,[[1,2]]);
});

test("every joining pair can be right while the requested starting side is wrong", () => {
  const [a,b] = plans;
  const observed = inspectTurns({...expected,start:"listed"},routes,[b,a,b]);
  assert.deepEqual(observed.missedPairs,[]);
  assert.deepEqual(observed.wrongPosition,[
    {slot:1,expected:1,actual:2}, {slot:2,expected:2,actual:1}, {slot:3,expected:1,actual:2},
  ]);
});

test("an open gap can use any other route, never an unrecognized selection", () => {
  const [a,b,extra] = plans;
  const order = {turns:[null," REED "],start:"listed"};
  const observed = inspectTurns(order,routes,[b,a,extra,a,{route:"missing"}]);
  assert.deepEqual(observed.selected,["other",2,"other",2,"unknown"]);
  assert.deepEqual(observed.missedPairs,[[4,5]]);
  assert.deepEqual(observed.wrongPosition,[{slot:5,expected:"other",actual:"unknown"}]);
  for (const turns of [[null,null], ["reed"," REED "], ["reed",""], ["reed"]])
    assert.throws(() => inspectTurns({...order,turns},routes,plans), /slot/);
});

function fixture() {
  const request = {model:"fixture",duration:150,seed:25,tags:"Free reeds behind a palm-muted guitar",lyrics:"[Instrumental]"};
  const song = {caption:request.tags,lyrics:request.lyrics,tags:"display tags"};
  const source = {sha:"a".repeat(64),value:{producer:"version-a",song,request}};
  const track = {source:source.sha,producer:"version-a",request:{...request}};
  const manifest = "b".repeat(64);
  const attempt = {sha:"c".repeat(64),value:{input:manifest,request:source.sha,at:8}};
  const receipt = {input:manifest,request:source.sha,attempt:attempt.sha,ended:10,
    flac:{sha:"d".repeat(64)},mp3:{sha:"e".repeat(64)}};
  return [track,source,manifest,attempt,receipt];
}

test("a prepared body, an attempt and a receipt are different evidence, none establishes sound", () => {
  const args = fixture();
  for (const [i,state] of ["prepared","attempt","receipt"].entries()) {
    const result = submission(...args.slice(0,3+i));
    assert.equal(result.state,state);
    assert.equal(result.heard,null);
    assert.match(result.requestDigest,/^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(result).includes(args[1].value.song.caption));
  }
});

test("substituted text, display tags, a different producer or the wrong receipt cannot pass", () => {
  for (const corrupt of [
    ([track]) => { track.producer = "version-b"; },
    ([track]) => { track.request.seed++; },
    ([track,source]) => { track.request.seed = source.value.request.seed = "25"; },
    ([track,source]) => { track.request.listener = source.value.request.listener = "Private"; },
    ([,source]) => { source.value.song.lyrics = "New refrain"; },
    ([,source]) => { source.value.song.caption = source.value.song.tags; },
    ([,source]) => { source.sha = "f".repeat(64); },
    (args) => { args[3] = undefined; },
    ([,,,attempt]) => { attempt.value.request = "f".repeat(64); },
    ([,,,attempt]) => { attempt.value.at = 11; },
    ([,,,,receipt]) => { receipt.attempt = "f".repeat(64); },
    ([,,,,receipt]) => { delete receipt.flac; },
    ([,,,,receipt]) => { delete receipt.ended; },
    ([,,,,receipt]) => { receipt.mp3.sha = "short"; },
    ([,,,,receipt]) => { delete receipt.input; },
  ]) {
    const args = fixture();
    corrupt(args);
    assert.throws(() => submission(...args), /manifest|attempt/);
  }
});
