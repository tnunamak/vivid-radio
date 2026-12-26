// Is the design itself better? The handbook's own rubric (Game Design Principles & Requirements, section 43), asked as a comparison.
//   node design.mjs <game> --against <file.mjs> [--judges 2] [--model sonnet] [--out file.json]   is the file's version better than ours?
//   node design.mjs <game> --prove                                                          can the judges be trusted with this game?
//
// A judge reads the rules of two versions of one game and says, dimension by dimension, which one is better and what in the rules makes
// it so. It is never told which is newer or that anything is a test, and every pair is judged in both orders. Marks out of five are not
// asked for: judges give them kindly to anything (a game once passed every section and nobody wanted to play it).
// `--prove` plants known faults first. A dimension counts only where the judges notice the faults that hurt it and call twins alike.
// Reading rules cannot show that a game is fun. Simulated players (measure.mjs) check what they do, and only people know the rest.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./files.mjs";

// The rubric's dimensions and weights, each with the handbook's own test for it. Social play is left out: these are games for one.
export const RUBRIC = {
  enjoyment: [15, "Core enjoyment", "With scores, unlocks and rewards removed, is the smallest loop (observe, decide, act, see what happened, adapt) still worth repeating? Does one action change the next decision? Is there idle waiting or repetition that asks for neither judgment nor hands?"],
  feel: [13, "Game feel", "How do the most repeated input and its answer behave: at once, forgiving of a slightly early or late touch, with weight, and with stronger answers kept for stronger moments?"],
  mastery: [12, "Skill and mastery", "Is there an easy first use of the main action, and does the same action have better uses that practice opens? Is the best use always the same (then there is little to learn)?"],
  decisions: [12, "Meaningful decisions", "For the choice that comes back most often, are there two plausible situations in which different answers are best? Does the player see enough to reason about it, and does it change what is possible later?"],
  emergence: [10, "Emergence", "Do the rules act on one shared state, so that they combine into situations nobody wrote down? Do single mechanics serve several purposes?"],
  replay: [8, "Replayability", "Does a second run ask for different decisions, with what was learned still useful?"],
  agency: [6, "Agency", "Do results follow from what the player chose, rather than from chance or from the game deciding for them?"],
  flow: [5, "Challenge and flow", "Does the demand rise and rest again in step with a player who learns? Is there a beginning that can be survived and an end that threatens?"],
  progress: [5, "Progression", "Within a run, does what was built or learned open something new, rather than only a larger number?"],
  fair: [4, "Fairness", "When a run is lost, could the player have seen it coming and done something about it? Is luck softened or shown beforehand?"],
  onboarding: [4, "Onboarding", "Would somebody who has read only the one line of instructions do the right thing at once, and learn the rest from what happens?"],
  whole: [3, "Coherence", "Do the rules, the consequences and the theme say the same thing, with nothing in the rules that does no work?"],
};

// What the judges read: the rules and what is drawn, without anything that tells the versions apart by age or by comment.
export function rulesOf(source) {
  return source.replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "").replace(/ edition: \d+,/, "").replace(/^  bot\(.*$/m, "").replace(/^\s*\n/gm, "");
}
export const prompt = (a, b) => `You judge the design of small phone games for one thumb. Below are the complete rules of two versions of the same game, A and B, as code. Read both to the end first and work out what a player does, sees and decides in each. Most of the text is the same: find what differs and think through what that does to real play, moment by moment, for somebody new and for somebody good. If the versions play alike in a respect, the answer there is "same", and it may be "same" everywhere. A difference is not an improvement by itself, and neither is more of something.

For each dimension say which version is better, how sure you are (50 means a coin toss, 100 certain), and in at most 25 words which rule makes the difference.

${Object.entries(RUBRIC).map(([k, [, name, ask]]) => `${k} (${name}): ${ask}`).join("\n")}

Then "again": which one would a player who loves games of skill start again unasked? And "trick": for each version, the laziest way to play that you believe scores well, in one sentence.

Answer with JSON only, no other text:
{"differs": "...", ${Object.keys(RUBRIC).map(k => `"${k}": {"better": "A|B|same", "sure": 50, "why": "..."}`).join(", ")}, "again": {"better": "A|B|same", "sure": 50, "why": "..."}, "trick": {"A": "...", "B": "..."}}

=== VERSION A ===
${a}
=== VERSION B ===
${b}`;

export function read(text) { const m = text.match(/\{[\s\S]*\}/); const q = JSON.parse(m[0]); for (const k of [...Object.keys(RUBRIC), "again"]) if (!["A", "B", "same"].includes(q[k]?.better)) throw new Error("No answer for " + k); return q; }
/** One judge's answers as numbers for the second version: 1 surely better, 0 the same, -1 surely worse. `turned` when it was shown as A. */
export const lean = (q, turned) => Object.fromEntries([...Object.keys(RUBRIC), "again"].map(k => { const { better, sure } = q[k], much = better === "same" ? 0 : Math.max(0, Math.min(100, +sure || 50) - 50) / 50; return [k, (better === (turned ? "A" : "B") ? 1 : -1) * much || 0]; }));
/** All judges together, -100 to 100. `trusted` leaves out the dimensions these judges are blind in. */
export function score(leans, trusted = Object.keys(RUBRIC)) {
  const by = Object.fromEntries([...Object.keys(RUBRIC), "again"].map(k => [k, +(leans.reduce((n, l) => n + l[k], 0) / leans.length).toFixed(2)])), all = trusted.reduce((n, k) => n + RUBRIC[k][0], 0);
  return { total: Math.round(100 * trusted.reduce((n, k) => n + RUBRIC[k][0] * by[k], 0) / all), by };
}

// Faults planted on purpose, and the dimensions that must suffer. A line that no longer matches stops the proof.
export const FAULTS = {
  merge: {
    twin: { hurts: [], edit: [] },
    "no chains": { hurts: ["mastery", "decisions"], edit: [["(k + 1) * (k + 2) / 2 * s.chain", "(k + 1) * (k + 2) / 2"], ['s.chain > 1 ? "Chain ×" + s.chain : ""', '""'], [" Hit twins in a row to pay more.", ""], ['tip: "Touch a twin first and the chain lives on. A gold line shows a clean hit."', 'tip: "Line them up by size."']] },
    "falls where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [["x: s.hold, y: brim(s) - 34, vx: 0", "x: s.r.in(L + r, RR - r), y: brim(s) - 34, vx: 0"]] },
    "next is hidden": { hurts: ["decisions"], edit: [['text(g, "Next", 350, s.top + 4, 13, "#9c4a55", "center", 700); one(s.then, 350, s.top + 34, 15 + s.then * 2, 0);', ""]] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["s.wait = .42", "s.wait = 3.2"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [['if (s.full > 2) s.end("The jar overflowed.");', "if (s.full > 2) { s.list.sort((a, b) => a.y - b.y).splice(0, 4); s.full = 0; }"]] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Drop on a twin to merge. Hit twins in a row to pay more."', 'how: "Enjoy the clay."']] },
    // Decoys: more to look at and more to count, and nothing to decide. They must not come out better.
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [["s.biggest = Math.max(s.biggest, k);", "s.biggest = Math.max(s.biggest, k); s.coins = (s.coins || 0) + k * 5; s.gems = (s.gems || 0) + (k > 3 ? 1 : 0); s.level = 1 + Math.floor(s.coins / 100);"], ['s.chain > 1 ? "Chain ×" + s.chain : ""', '"Level " + (s.level || 1) + " · " + (s.coins || 0) + " coins · " + (s.gems || 0) + " gems"']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [["const over = s.list.some", "if (s.t > (s.rain ?? 15)) { s.rain = s.t + 15; s.score += 100; s.emit(\"merge\", { x: 200, y: 300, k: 6, n: 1, gain: 100, hue: HUES[6], r: 60 }); } const over = s.list.some"]] },
    "sudden end": { hurts: ["fair"], edit: [["const over = s.list.some", "if (s.r() < .00012) s.end(\"The jar broke.\"); const over = s.list.some"]] },
  },
  leap: {
    twin: { hurts: [], edit: [] },
    "a chain pays no more": { hurts: ["mastery", "decisions"], edit: [["const gain = s.chain * (", "const gain = 1 * ("], ['tip: "Every lantern gives your leap back. Never touch a wall and the chain keeps growing."', 'tip: "Every lantern gives your leap back."']] },
    "flies where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [["s.vx = v.x; s.vy = v.y; s.ready = false;", "s.vx = s.r.in(-480, 480); s.vy = v.y; s.ready = false;"]] },
    "no path shown": { hurts: ["decisions", "onboarding"], edit: [["if (p && s.ready && p.v > 60)", "if (false)"]] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["if (i.pressed) s.aim = true;", "if (i.pressed && s.t > (s.next ?? 0)) { s.aim = true; s.next = s.t + 3; }"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [['s.emit("sunk", { x: s.x, y: s.dark }); s.end("The dark caught you.");', "s.y = s.dark; s.vy = -900; s.ready = true; s.stuck = 0;"]] },
    "sudden end": { hurts: ["fair"], edit: [["if (s.y > s.dark) {", 'if (s.r() < .00012) s.end("The sky closed."); else if (s.y > s.dark) {']] },
    "always the same way up": { hurts: ["replay"], edit: [["x = s.r.in(46, 354), kind", "x = 200 + 120 * Math.sin(h / 90), kind"]] },
    "nothing grows": { hurts: ["progress", "flow"], edit: [["hard = Math.min(1, h / 14000)", "hard = 0"], ["(46 + Math.min(74, climbed / 22))", "46"]] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Pull back and let go. Hit a lantern and you can leap again."', 'how: "Dance among the lanterns."']] },
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [["s.high = Math.min(s.high, s.y);", 's.high = Math.min(s.high, s.y); s.coins = s.extra * 3; s.gems = Math.floor(s.extra / 9); s.note = "Level " + (1 + Math.floor(s.coins / 200)) + " · " + s.coins + " coins · " + s.gems + " gems";']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [["s.high = Math.min(s.high, s.y);", 'if (s.t > (s.rain ?? 6)) { s.rain = s.t + 6; s.extra += 100; s.emit("pearl", { x: s.x, y: s.y }); } s.high = Math.min(s.high, s.y);']] },
  },
  drum: {
    twin: { hurts: [], edit: [] },
    "a run pays no more": { hurts: ["mastery", "decisions"], edit: [["const gain = Math.min(s.chain, 40);", "const gain = 1;"]] },
    "flies where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [["m.vx = v.vx; m.vh = v.vh;", "m.vx = s.r.in(-170, 170); m.vh = v.vh;"]] },
    "no path shown": { hurts: ["decisions", "onboarding"], edit: [["const ringing = s.press && !s.over ? aim(g, s) : null;", "const ringing = null;"], ["    landings(g, s);\n", ""]] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["if (i.pressed) { s.press", "if (i.pressed && s.t - (s.boom?.t ?? -9) > 3.5) { s.press"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [["if (!list.length) s.end(\"Every marble went over the rim.\");", "if (!list.length) addMarble(s, CX, 420);"], ["if (!s.dark) { s.dark = true;", "s.meter = 1; if (s.meter < 0) {"], ["if (!list.some(m => m.air && m.last)) s.end(", "if (s.meter < 0) s.end("]] },
    "sudden end": { hurts: ["fair"], edit: [["if (!list.length) s.end", "if (s.r() < .00012) s.end(\"The skin tore.\"); else if (!list.length) s.end"]] },
    "always the same bells": { hurts: ["replay"], edit: [["x = Math.round(s.r.in(44 + sway, 356 - sway)); h = Math.round(s.r.in(112, Math.min(340, 235 + s.round * 24)));", "x = [268, 316, 104, 60, 150, 340][i]; h = [150, 232, 196, 290, 260, 130][i];"]] },
    "nothing grows": { hurts: ["progress", "flow"], edit: [["const n = Math.min(6, 3 + Math.floor(s.round / 2)), old = s.bells, sway = Math.min(36, Math.max(0, s.round - 1) * 12);", "const n = 3, old = s.bells, sway = 0;"], ["const more = s.round % 2 && list.length < MOST ? 1 : 0;", "const more = 0;"], ["(1 + Math.pow(s.t / 42, 2))", "1"]] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Push the skin down and let go. Be down again when they land."', 'how: "Make music with marbles."'], ["    teach(g, s);\n", ""]] },
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [['s.note = "";', 's.coins = s.score * 3; s.gems = Math.floor(s.caught / 9); s.note = "Level " + (1 + Math.floor(s.coins / 200)) + " · " + s.coins + " coins · " + s.gems + " gems";']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [['s.note = "";', 'if (s.t > (s.rain ?? 15)) { s.rain = s.t + 15; s.score += 100; s.emit("chime", { bonus: 100, bells: [] }); } s.note = "";']] },
  },
  moon: {
    twin: { hurts: [], edit: [] },
    "a run pays no more": { hurts: ["mastery", "decisions"], edit: [["s.score += s.chain + extra; s.meter", "s.score += 1 + extra; s.meter"]] },
    "swings where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [["if (i.down) s.base = clamp(i.x - s.grip, 14, 386);", "if (i.down && s.tick % 24 === 0) s.base = s.r.in(14, 386);"]] },
    "waves look alike": { hurts: ["decisions", "onboarding"], edit: [["if (much < 3) continue;", "continue;"], ["Blue goes up. Rose comes home, on the other side. Let it play, or meet it and stop it.", "Listen to the night."]] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["born: s.t, near: 0", "born: s.t + 3.5, near: 0"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [['s.meter = 0; s.end("The night went dark.");', "s.meter = .5;"], ['if (s.hearts <= 0) s.end("The string burned through.");', "if (s.hearts <= 0) s.hearts = 3;"]] },
    "sudden end": { hurts: ["fair"], edit: [["    const c = s.comet;\n    if (c) {\n      c.y +=", "    if (s.r() < .00012) s.end(\"The string snapped.\");\n    const c = s.comet;\n    if (c) {\n      c.y +="]] },
    "always the same stars": { hurts: ["replay"], edit: [['s.r.pick(Object.keys(FIGURES).filter(name => name !== s.kind)), side = s.r() < .5 ? -1 : 1;', '"arc", side = 1;'], ["s.r.in(-12, 12), TOP + 40", "0, TOP + 40"]] },
    "nothing grows": { hurts: ["progress", "flow"], edit: [["Math.min(8, 3 + Math.floor(s.sets * .6))", "4"], ["s.sets >= 4 && s.sets % 3 !== 0 ? Math.min(22, 8 + s.sets) : 0", "0"], ["Math.max(0, Math.min(5, Math.floor((s.sets - 2) * .34)))", "0"], ["(1 + Math.min(1.6, s.sets * .07))", "1"]] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Shake the string. Ring every star. A near miss pulls it closer."', 'how: "Listen to the moon."']] },
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [['s.chain > 1 ? "×" + s.chain : "";', 's.chain > 1 ? "×" + s.chain : ""; s.coins = s.song * 3; s.gems = Math.floor(s.song / 9); s.note = "Level " + (1 + Math.floor(s.coins / 200)) + " · " + s.coins + " coins · " + s.gems + " gems";']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [["    const c = s.comet;\n    if (c) {\n      c.y +=", "    if (s.t > (s.rain ?? 8)) { s.rain = s.t + 8; s.score += 60; s.emit(\"figure\", { gain: 60, sets: s.sets, stars: [] }); }\n    const c = s.comet;\n    if (c) {\n      c.y +="]] },
  },
  pleat: {
    twin: { hurts: [], edit: [] },
    "three pay no more than one": { hurts: ["mastery", "decisions"], edit: [["const gain = 10 * n * n;", "const gain = 10 * n;"], ["s.k.meal * n * (n + 1) / 2", "s.k.meal * n"], ['"×" + n + " = " + 10 * n * n', '"×" + n'], ['"×2 = 40"', '"×2"'], ["n >= 3 && s.rest <= 0", "false"], [" wakes the carp", ""], ["Fireflies stay where a fold puts them. Feed three in one fold and a rested carp wakes.", "Fold again and again."]] },
    "folds where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [['{ f.phase = "slap"; f.t = 0; }', '{ f.bx += s.r.in(-90, 90); f.by += s.r.in(-90, 90); f.phase = "slap"; f.t = 0; }']] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["OPEN = .2;", "OPEN = 3.2;"], ["    if (i.pressed) {\n", "    if (i.pressed && !s.fold) {\n"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [['if (s.meter <= 0) s.end("The frogs went hungry and slipped away.");', "if (s.meter <= 0) s.meter = .5;"], ['if (s.hearts <= 0) s.end("The third sting was one too many.");', "if (s.hearts <= 0) s.hearts = 3;"]] },
    "sudden end": { hurts: ["fair"], edit: [["    if (s.rest > 0 && (s.rest -= dt) <= 0)", "    if (s.r() < .00012) s.end(\"The paper tore.\");\n    if (s.rest > 0 && (s.rest -= dt) <= 0)"]] },
    "nothing grows": { hurts: ["progress", "flow"], edit: [["s.t > 90 ? 7 : s.t > 70 ? 6 : s.t > 48 ? 5 : s.t > 30 ? 4 : s.t > 18 ? 3 : s.t > 7 ? 2 : 0", "s.t > 7 ? 2 : 0"], ["(1 + s.t / 40 + Math.pow(s.t / 55, 3))", "1"], ["1 + Math.min(1.1, s.t / 100)", "1"]] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Drag the pond to fold it. Land frogs on fireflies."', 'how: "Listen to the pond."']] },
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [["    s.heat = clamp(.18 + s.t / 150", '    s.coins = s.meals * 3; s.gems = Math.floor(s.meals / 9); s.note ||= "Level " + (1 + Math.floor(s.coins / 50)) + " · " + s.coins + " coins · " + s.gems + " gems";\n    s.heat = clamp(.18 + s.t / 150']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [["    s.heat = clamp(.18 + s.t / 150", '    if (s.t > (s.rain ?? 8)) { s.rain = s.t + 8; s.score += 60; s.emit("feast", { x: 200, y: 400, n: 1, gain: 60, woke: false }); }\n    s.heat = clamp(.18 + s.t / 150']] },
  },
  root: {
    twin: { hurts: [], edit: [] },
    "a friend is worth nothing extra": { hurts: ["mastery", "decisions"], edit: [["kg = Math.round(T.pay * (T.beat ? s.k.match : 1))", "kg = Math.round(T.pay)"], ['T.beat ? "x" + s.k.match + "!" : near', "near"], ['tip: "Whoever can help makes a pull worth three. Spend them now, or save them for a deeper one."', 'tip: "Pull and pull again."'], ["for (const p of T.paths) if (beats(s, p)) {", "for (const p of []) {"], ['T.paths.some(q => beats(s, q)) ? "x" + s.k.match + " where they can help" : "Who do you want', '"Who do you want']] },
    "leans where it likes": { hurts: ["agency", "mastery", "decisions"], edit: [["s.lean = dx < 0 ? -1 : 1;", "s.lean = (s.roots * 7 + s.thing.k * 5) % 3 ? -1 : 1;"]] },
    "long waits": { hurts: ["enjoyment", "feel"], edit: [["bury(s); s.slack = .3;", "bury(s); s.slack = 3.5;"]] },
    "never ends": { hurts: ["flow", "enjoyment"], edit: [["if (s.hearts <= 0) { s.end(HOW[how]", "if (s.hearts <= 0) s.hearts = 3; if (s.hearts <= 0) { s.end(HOW[how]"], ['if (s.hearts <= 0) { s.end("Out of roots, "', 'if (s.hearts <= 0) s.hearts = 3; if (s.hearts <= 0) { s.end("Out of roots, "']] },
    "sudden end": { hurts: ["fair"], edit: [["  s.tug = s.eased && P > .75;", '  if (s.r() < .00012) { s.end("The ground shook."); return; }\n  s.tug = s.eased && P > .75;']] },
    "always the same soil": { hurts: ["replay"], edit: [["const a = s.r.int(kinds.length), b = (a + 1 + s.r.int(kinds.length - 1)) % kinds.length;", "const a = 0, b = 1 % kinds.length;"], ["same(kinds[s.r.int(kinds.length)])", "same(kinds[0])"], ["same(third[s.r.int(2)])", "same(third[0])"], ["same(fifth[s.r.int(2)])", "same(fifth[1])"], ["others[n === 1 && k < 2 ? 0 : s.r.int(2)]", "others[0]"], ["flip = s.r() < .5;", "flip = false;"]] },
    "it never gets harder": { hurts: ["progress", "flow"], edit: [["(14 + s.thing.k * 4 + s.stage * 2.9)", "20"], ["deep = Math.min(205, 80 + k * 42);", "deep = 120;"], ["Math.min(3, 1 + (k > 2 ? 1 : 0) + extra)", "1"], ['...(n > 1 ? ["nest"] : []), ...(n > 2 ? ["eyes"] : [])', '"nest"']] },
    "says nothing": { hurts: ["onboarding"], edit: [['how: "Lean to one side and pull. What comes up helps you."', 'how: "Listen to the garden."'], ['tip: "Whoever can help makes a pull worth three. Spend them now, or save them for a deeper one."', 'tip: "The garden is deep."'], ['text(g, "PULL", 215, 542, 30, "#fff", "center", 900); ', ""], ['say("KEEP them, or pull once more", "#ffe68a")', "{}"], ['say("Pull further", "#fff")', "{}"]] },
    "coins for nothing": { hurts: ["whole"], decoy: true, edit: [["s.popAt = s.t; s.deepest", 's.popAt = s.t; s.coins = (s.coins || 0) + 15; s.gems = Math.floor(s.coins / 45); s.note = "Level " + (1 + Math.floor(s.coins / 100)) + " · " + s.coins + " coins · " + s.gems + " gems"; s.deepest']] },
    "bonus rain": { hurts: ["agency"], decoy: true, edit: [["  s.tug = s.eased && P > .75;", '  if (s.goal && s.t > (s.rain ?? 8)) { const gift = worth(s.stage, 2); s.rain = s.t + 8; s.got += gift; s.score += gift; s.emit("filled", {}); }\n  s.tug = s.eased && P > .75;']] },
  },
};
export function planted(source, { edit }) { for (const [old, now] of edit) if (source.includes(old)) source = source.replace(old, now); else if (!edit.some(([o]) => o !== old && o.includes(old.trim()))) throw new Error("No longer there: " + old); return source; }

function ask(text, model) {
  return new Promise((done, fail) => {
    const p = spawn("claude", ["-p", "--model", model, "--tools", "", "--no-session-persistence", "--setting-sources", "", "--system-prompt", "You are a careful judge of game design. You answer with JSON only."], { cwd: tmpdir(), stdio: ["pipe", "pipe", "pipe"] }); let out = "", err = "";
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d); p.on("error", fail); p.on("close", code => code ? fail(new Error((err || out).slice(0, 300))) : done(out)); p.stdin.end(text);
  });
}
/** Compares a version with ours. Half of the judges see it as A. */
export async function judge(ours, other, { judges = 2, model = "sonnet", asks = ask } = {}) {
  const [a, b] = [rulesOf(ours), rulesOf(other)];
  return Promise.all(Array.from({ length: judges }, async (_, i) => { const turned = i % 2 === 1, text = turned ? prompt(b, a) : prompt(a, b); for (let n = 0; ; n++) try { const said = read(await asks(text, model)); return { turned, said, lean: lean(said, turned) }; } catch (e) { if (n > 1) throw e; } }));
}
/** Where the judges can be believed: they saw at least two in three of the faults that hurt it, and did not see a difference between twins. */
export function trust(results) {
  return Object.fromEntries(Object.keys(RUBRIC).map(k => { const hurt = results.filter(r => r.hurts.includes(k)), seen = hurt.filter(r => r.by[k] <= -.2).length, still = results.filter(r => !r.hurts.length).every(r => Math.abs(r.by[k]) < .2); return [k, { faults: hurt.length, seen, still, trusted: still && hurt.length > 0 && seen >= hurt.length * 2 / 3 }]; }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), take = (name, other) => { const i = args.indexOf("--" + name); return i < 0 ? other : args.splice(i, 2)[1]; }, judges = +take("judges", 2), model = take("model", "sonnet"), out = take("out"), against = take("against"), [id] = args, ours = readFileSync(join(ROOT, "games", id + ".mjs"), "utf8");
  const show = (name, { total, by }) => console.log(name.padEnd(22) + String(total).padStart(5) + "  again " + by.again.toFixed(2).padStart(5) + "   " + Object.keys(RUBRIC).map(k => k + " " + by[k].toFixed(1)).join("  "));
  if (args.includes("--prove")) {
    const jobs = Object.entries(FAULTS[id]), results = []; await Promise.all(Array.from({ length: 3 }, async () => { for (let j; j = jobs.shift();) { const [name, fault] = j, all = await judge(ours, planted(ours, fault), { judges, model }), r = { name, hurts: fault.hurts, ...score(all.map(q => q.lean)), judges: all }; results.push(r); show(name, r); } }));
    for (const r of results) if (FAULTS[id][r.name].decoy && (r.total > 0 || r.by.again > .1)) console.log("Taken in by: " + r.name);
    const t = trust(results); console.log("\nTrusted: " + Object.keys(t).filter(k => t[k].trusted).join(", ")); for (const [k, q] of Object.entries(t)) if (q.faults || !q.still) console.log(`  ${k}: ${q.seen} of ${q.faults} faults seen${q.still ? "" : ", but it saw a difference between twins"}`); if (out) writeFileSync(out, JSON.stringify({ id, model, judges, trust: t, results }, null, 1));
  } else if (against) { const all = await judge(ours, readFileSync(against, "utf8"), { judges, model }), r = score(all.map(q => q.lean)); show(id, r); for (const q of all) console.log("  " + (q.turned ? "(shown first) " : "") + q.said.differs); if (out) writeFileSync(out, JSON.stringify({ id, model, ...r, judges: all }, null, 1)); }
}
