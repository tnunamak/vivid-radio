"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {program, interpret, interpretPrivate} = require("../../director");
const {routePool} = require("../../rotation");

// A fixture supplies the reading. The production programmer makes every
// selection. Credit a route by its actual brief and quoted turn.
const note = "Take turns between brass bands and tape loops, one track each.";
const order = {scope:"songs", rule:"alternate", cue:"Take turns", turns:["brass bands","tape loops"], start:"either"};
const routes = [
  {turn:"brass bands", brief:"Countermelodies around a parade beat", voice:"instrumental"},
  {turn:"tape loops", brief:"Detuned echoes drift out of time", voice:"sung"},
  {brief:"Marching feet on a broken loop", voice:"either"},
  {brief:"Low reed choir, no pulse", voice:"instrumental"},
  {brief:"Dusty drones and field sounds", voice:"either"},
];

function run(request, pool, constraint, draw, count=8) {
  const sound = {essentials:"One station", routes:pool, songOrder:constraint};
  const history = [];
  for (let i=0; i<count; i++)
    history.unshift(program([],history.slice(0,8),request,[],draw,{at:4,sound,influence:0}));
  return history.reverse();
}

test("the same two quoted turns can need first coverage or recurring alternation", async () => {
  const reply = async () => ({essentials:"Alternate the two sides on successive songs",routes,songOrder:order});
  const sound = await interpret(note, [], reply);
  const baseline = run(note, sound.routes, sound.songOrder, () => 0, 6);
  assert.deepEqual(baseline.map(p => p.turn), [...order.turns, undefined, undefined, undefined, order.turns[0]]);
  const privateSound = await interpretPrivate(note,reply);
  assert.deepEqual(sound.routes,privateSound.routes);
  const guarded = run(note, privateSound.routes, privateSound.songOrder, () => 0, 6);
  assert.deepEqual(guarded.map(p => p.turn), [...order.turns, ...order.turns, ...order.turns]);
  assert.deepEqual(guarded.map(p => p.instrumental), [true,false,true,false,true,false]);
});

test("every joining pair sees both requested sides across draws, pool orders and history truncation", () => {
  for (let seed=1; seed<=24; seed++) {
    let state = seed;
    const draw = () => (state = state * 16807 % 2147483647) / 2147483647;
    const pool = routes.slice(0, 2 + seed % 4);
    if (seed % 2) pool.reverse();
    const runOrder = run(note, pool, order, draw, 32).map(p => p.turn);
    for (let i=1; i<runOrder.length; i++)
      assert.deepEqual(new Set(runOrder.slice(i-1,i+1)), new Set(order.turns));
  }
  assert.equal(run(note, routes, order, () => .999)[0].turn, order.turns[1]);
});

test("a fixed second slot does not hard-code the other half of an open request", () => {
  const request = "Tape loops every second song. Surprise me in the gaps.";
  const ordered = {...order, start:"listed", cue:"every second song", turns:[null,"tape loops"]};
  const pool = routes.slice(1);
  for (const draw of [() => 0, () => .999]) {
    const plans = run(request, pool, ordered, draw, 18);
    const gaps = plans.filter((_,i) => i % 2 === 0);
    assert.deepEqual(new Set(gaps.map(p => p.route)), new Set(pool.slice(1).map(r => r.brief)));
    assert.ok(plans.every((p,i) => p.turn === (i % 2 ? "tape loops" : undefined)));
  }
});

test("no recurring rule for simultaneous parts, a gradual handoff, a negation or suggestions", () => {
  for (const [request, scope, rule, cue] of [
    ["Brass bands and tape loops, both simultaneously", "songs", "together", "both simultaneously"],
    ["Brass bands gradually dissolve into tape loops across the set", "songs", "gradual", "gradually"],
    ["Suggestions only — brass bands or tape loops", "songs", "suggest", "Suggestions only"],
    ["Do not alternate brass bands and tape loops", "songs", "avoid", "alternate"],
    ["Brass bands and tape loops alternate the melody each verse", "sections", "alternate", "alternate"],
    ["Brass bands and tape loops trade lines over a single groove", "parts", "alternate", "trade lines"],
    ["Brass bands against tape loops, hit the bell every second", "time", "alternate", "every second"],
  ]) {
    const reading = {...order, scope, rule, cue};
    const pool = routePool(request, routes, [routes[0].brief], reading);
    assert.equal(pool.status, "free");
    assert.equal(pool.routes, routes);
    assert.deepEqual(run(request, routes, reading, () => .9), run(request, routes, undefined, () => .9));
  }
});

test("a partial, invented, overlapping, or unbound reading cannot suppress a route", () => {
  for (const [request, pool, reading] of [
    [note, routes, {...order, cue:"alternate"}],
    [note, routes, {...order, cue:""}],
    [note, routes, {...order, cue:"brass bands"}],
    [note, routes, {...order, start:"unknown"}],
    [note, routes, {...order, turns:["brass bands"]}],
    [note, routes, {...order, turns:["brass bands","BRASS BANDS"]}],
    [note+" More brass bands.", routes, {...order, turns:["brass bands","BRASS BANDS"]}],
    [note, routes, {...order, turns:["brass bands",{}]}],
    [note, routes, {...order, turns:[null,null]}],
    [note, routes.slice(0,1), {...order, turns:[null,"brass bands"]}],
    [note, routes.slice(1), order],
    [note, [routes[0], {...routes[1], turn:"another sound"}], order],
    [note, [...routes,{brief:"Unaccounted third side",turn:"one track"}], order],
    ["Take turns between brass bands and mixtape loops", routes, order],
    ["Take turns with brass bands", [routes[0],{brief:"B",turn:"bands"}],
      {...order, turns:["brass bands","bands"]}],
  ]) {
    assert.deepEqual(routePool(request, pool, [], reading), {routes:pool, status:"unresolved"});
  }
});

test("the private reader can retain exact contrasts across languages, punctuation and unfamiliar sounds", async () => {
  for (const [request, cue, turns] of [
    ["Alterna cada tema: cristal frotado y golpes de talón.", "Alterna cada tema", ["cristal frotado", "golpes de talón"]],
    ["حلقه‌های نوار و نی لبک، یکی در میان", "یکی در میان", ["حلقه‌های نوار","نی لبک"]],
    ["民謡とジャズを交互に", "交互に", ["民謡","ジャズ"]],
    ["每首交替民谣和爵士", "每首交替", ["民谣","爵士"]],
    ["Alternate drum and bass with bass", "Alternate", ["drum and bass","bass"]],
    ["A+B (live) / .w.a.v. / repeat the pair", "repeat the pair", ["A+B (live)",".w.a.v."]],
  ]) {
    const sound = await interpretPrivate(request,async () => ({
      essentials:"Two sound worlds",
      routes:[{brief:"side 2",voice:"sung",turn:turns[1]}, routes[2], {brief:"side 1",voice:"sung",turn:turns[0]}],
      songOrder:{...order, cue, turns, start:"listed"},
    }));
    const result = run(request, sound.routes, sound.songOrder, () => 0, 6);
    assert.deepEqual(result.map(p => p.turn), [...turns,...turns,...turns]);
  }
});
