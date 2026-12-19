"use strict";

// node scripts/tuning-audit/challenge.cjs
// Descriptive counterexamples, separate from the regression tests. A supplied
// reader deliberately makes the same claim on both sides of each contrast.
// A failure shows what COULD slip through. It says nothing about frequency.
const {interpretPrivate, program, compose} = require("../../director");
const {inspectTurns} = require("./audit.cjs");

const turns = ["finger snaps", "reed choir"];
const routes = [
  {turn:turns[0],brief:"Clicks mark the offbeat",voice:"sung"},
  {turn:turns[1],brief:"Long interlocking breaths",voice:"sung"},
  {brief:"An open variation",voice:"sung"},
];

const orders = [
  ["Finger snaps, then reed choir. Repeat the pair from the top.", "Repeat the pair", "listed", true],
  ["Keep switching back and forth between finger snaps and reed choir, a song apiece.", "back and forth", "either", true],
  ["Without changing key alternate finger snaps and reed choir across tracks.", "alternate", "either", true],
  ["Do not alternate finger snaps and reed choir. I want the blend in every song.", "alternate", "either", false],
  ["Finger snaps every second over a motionless reed choir chord.", "every second", "listed", false],
  ["Finger snaps every second beat, over a held reed choir chord.", "every second beat", "listed", false],
  ["In each intro let finger snaps and reed choir trade the pulse, then bring them together.", "trade the pulse", "either", false],
  ["Start with finger snaps and gradually move toward reed choir over the next hour.", "gradually move", "listed", false],
  ["Write a song called 'Back and Forth' for finger snaps over a reed choir drone.", "Back and Forth", "either", false],
  ["Yesterday I wanted to alternate finger snaps and reed choir. Today blend them.", "alternate", "either", false],
  ["Finger snaps, reed choir, any sound really. Try these if you like.", "Try these", "either", false],
  ["Finger snaps and reed choir in every song.", "alternate tracks", "either", false],
  ["Finger snaps and reed choir in a nonalternating drone.", "alternating", "either", false],
];

const viewpoints = [
  ["Songs about a missing kite. A different witness each song.", "A different witness each song", true],
  ["No different witness each song, please. Stay with the child.", "different witness each song", false],
  ["A different singer each song, always the same character.", "different singer each song", false],
  ["The same pair of siblings each song, a new point of view each verse.", "a new point of view each verse", false],
  ["I lost my keys at the clinic. Help me breathe.", "I lost my keys", false],
  ["I feel sad", "I feel sad", false],
  ["Let one child tell the whole story.", "change narrator each song", false],
];

async function challenge() {
  const results = [];
  for (const [note,cue,start,expected] of orders) {
    const songOrder = {scope:"songs",rule:"alternate",turns,cue,start};
    const sound = await interpretPrivate(note, async () => ({essentials:"Clicks and reeds",routes,songOrder}));
    const recent = [];
    for (let i=0; i<6; i++)
      recent.unshift(program([],recent,note,[],() => 0,{at:1,sound,influence:0}));
    const trace = inspectTurns(songOrder,sound.routes,recent.reverse());
    const actual = recent.every(p => p.ordered);
    const mismatch = actual !== expected || expected && !!(trace.missedPairs.length || trace.wrongPosition.length);
    results.push({note,cue,claim:"program enforces alternating songs",expected,actual,selected:trace.selected,mismatch});
  }
  for (const [note,cue,expected] of viewpoints) {
    const sound = await interpretPrivate(note, async () => ({
      essentials:"One motif",routes:[{brief:"A bare melody",voice:"either"}],distinctViewpoints:cue,
    }));
    const previous = [{tuningAt:1,directive:note,route:"A bare melody",intent:{premise:"A child looks up"}}];
    const plan = program([],previous,note,[],() => 0,{at:1,sound,influence:0});
    let review;
    await compose(plan,note,previous,155,null, async () => ({
      title:"Overhead", tags:["folk"], lyrics:"[Verse]\nMy kite goes up again\n[End]",
      caption:"A single quiet voice sings close to the microphone, stretching the last phrase out into silence.",
    }),async (_,payload) => { review = JSON.parse(payload); return {decision:"keep"}; });
    const actual = !!review.viewpoint;
    results.push({note,cue,claim:"editor receives a viewpoint check",expected,actual,
      proposedVoice:"either",selectedVoice:plan.voice,mismatch:actual !== expected});
  }
  return results;
}

if (require.main === module) challenge().then(results => {
  console.log(JSON.stringify({
    evidence:"Synthetic readings supplied to the private director. Mismatches show what can reach programming or review. Reader accuracy and audible results remain unmeasured.",
    examples:results.filter(row => row.mismatch),
    controls:results.filter(row => !row.mismatch),
  },null,2));
});
module.exports = {challenge};
