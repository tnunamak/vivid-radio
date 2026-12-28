// Tells a visit in plain words. Two lists are kept apart on purpose. `facts` happened, and can
// be watched again. `guesses` are what it may have been like, each with its reason, and none
// of them has been checked with the person who played.
import { played } from "./gather.mjs";
import { guessed, sums } from "./river-told.mjs";
import { at, smooth } from "./study.mjs";

const PLACES = { home: "the list", choose: "the two-version choice", title: "its first page", play: "the game", pause: "the pause page", over: "the result page", stage: "the game" };
// What a first match, which teaches the game and is not recorded, has to tell (kit/lesson.mjs).
const LESSON = { begin: "The first match began", hand: "The hand showed the move", wrong: "Tried, and was told \"$\"", step: "Did the first half, \"$\"", right: "Did it: \"$\"", skip: "Skipped the first match", done: "The rival woke", idea: "Was told a new idea, \"$\"" };

export const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); return (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") : Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0"); };
export const span = s => s < 10 ? (Math.round(s * 10) / 10) + " s" : s < 90 ? Math.round(s) + " s" : s < 5400 ? (Math.round(s / 6) / 10) + " min" : (Math.round(s / 360) / 10) + " h";
const times = n => n === 1 ? "once" : n === 2 ? "twice" : n + " times", some = (n, one) => n + " " + one + (n === 1 ? "" : "s"), count = list => list.reduce((all, k) => ({ ...all, [k]: (all[k] ?? 0) + 1 }), {});

// studies[i] belongs to visit.runs[i]. `before` is what this phone had scored in earlier visits.
export function story(visit, studies) {
  const NAMES = visit.events.find(e => e.kind === "visit")?.sea ? { ...PLACES, home: "the sea" } : PLACES; // Whoever plays in the sea has seen no list.
  const facts = [], guesses = [], say = (t, kind, text, data) => facts.push({ t: Math.round(t), kind, text, ...data }), guess = (t, text, because, run) => guesses.push({ t: Math.round(t), text, because, ...(run != null && { match: run + 1 }) });
  const { events, runs } = visit, best = {}, name = i => studies[i]?.name ?? runs[i].game, open = events.find(e => e.kind === "visit"), hz = events.find(e => e.kind === "rate")?.hz, bare = open?.page === "next"; // A page with no list opens straight into a game.
  const titles = Object.fromEntries(runs.map((r, i) => [r.game, studies[i]?.name ?? r.game]));
  if (open) say(0, "visit", (open.opened > 1 ? "Visit " + open.opened + " from this phone. " : "First visit from this phone. ") + open.w + "×" + open.h + " screen" + (hz ? " at " + hz + " pictures a second" : "") + (open.installed ? ", opened from the home screen" : "") + (open.calm ? ", with reduced motion" : "") + (open.lens !== false ? "" : ", without the glow (no WebGL2)") + ".");
  if (visit.old) say(0, "visit", "These plays are from before visits were recorded, so what happened between them is not known.");
  let since = 0, seen = "home", dead = [], rough = 0, alike = 0;
  for (const e of events) {
    if (e.kind === "do") {
      if (e.refused) say(e.t, "refused", "Tapped \"" + e.name + "\" and it was refused.");
      else if (e.name === "open" || e.name === "next") say(e.t, "open", "Opened " + (titles[e.game] ?? e.game ?? "one of the two versions") + (e.name === "next" ? " with Next game" : "") + (bare ? "." : " after " + span((e.t - since) / 1000) + " on " + NAMES[seen] + (e.seen != null ? ", having seen " + Math.round(e.seen * 100) + "% of it" : "") + "."));
      else if (e.name === "rate") say(e.t, "rate", "Said it felt: " + ({ hooked: "Hooked", fine: "Fine", no: "Not for me" })[e.feel] + ".");
      else if (e.name === "prefer") say(e.t, "prefer", "Chose " + (e.game ?? e.side) + " as the one to play again.");
      else if (e.name === "mute") say(e.t, "sound", "Tapped the sound button.");
      else if (e.name === "home" && e.screen === "home" && !runs.some(r => r.end?.how === "home" && Math.abs(r.end.t - e.t) < 50)) say(e.t, "home", "Went back to " + NAMES.home + ".");
      if (e.screen !== seen) { seen = e.screen; since = e.t; }
    } else if (e.kind === "hidden") say(e.t, "away", "Left the page or locked the phone.", { away: true });
    else if (e.kind === "shown") { const gone = events.findLast(q => q.kind === "hidden" && q.t <= e.t); say(e.t, "back", "Came back after " + span((e.t - (gone?.t ?? e.t)) / 1000) + "."); }
    else if (e.kind === "lesson") { const text = LESSON[e.what]; if (text) say(e.t, "lesson", text.replace("$", e.why ?? "") + (e.what === "right" ? e.alone ? ", without the hand" : ", after the hand showed it" : "") + (e.ms === undefined ? " in " : " (" + (e.ms / 1000).toFixed(1) + " s into the first match of ") + (titles[e.game] ?? e.game) + (e.ms === undefined ? "." : ").")); }
    else if (e.kind === "drawn" && e.ms >= 0) say(e.t, "drawn", (titles[e.game] ?? e.game) + " showed its first picture after " + span(e.ms / 1000) + ".");
    else if (e.kind === "idle") dead.push({ ...e, where: String(e.where) });
    else if (e.kind === "fault") say(e.t, "fault", "The page failed: " + e.what + " (" + e.where + ").");
    else if (e.kind === "sound" && !["running", "muted", "paused"].includes(e.state)) say(e.t, "sound", "The sound was on but the phone was not playing it (" + e.state + ").");
  }
  for (const [where, n] of Object.entries(count(dead.map(e => e.where)))) { const first = dead.find(e => e.where === where); say(first.t, "idle", where === "second finger" ? "Put a second finger down " + times(n) + ". Only the first is listened to." : "Tapped " + times(n) + " where there was nothing to tap, on " + (NAMES[where] ?? where) + ".", { n }); if (n >= 3 && where !== "second finger") guess(first.t, "Something on " + (NAMES[where] ?? where) + " looked like a button and was not.", n + " taps there hit nothing."); }

  // A match stands still while the page is away or paused, and what came after that was seen after it. So the time goes round these.
  const gone = run => [...events.filter(e => e.kind === "hidden").map(e => [e.t, events.find(q => q.kind === "shown" && q.t >= e.t)?.t]), ...run.pauses.map(p => [p.t, p.back])].filter(([, back]) => back !== undefined).sort((a, b) => a[0] - b[0]);
  const after = (run, from, ms) => { let t = from + ms, seen = from; for (const [away, back] of gone(run)) if (back > seen && t > away) { t += back - Math.max(away, seen); seen = back; } return t; };
  runs.forEach((run, i) => {
    const q = studies[i], next = runs[i + 1], end = run.end, stop = end?.t ?? run.times.at(-1)?.[0] ?? run.t, where = tick => { const [from, had] = run.times.findLast(([, k]) => k <= tick) ?? [run.t, run.tick ?? 0]; return Math.min(stop - 1, after(run, from, (tick - had) / .12)); }, label = "Match " + (i + 1) + ", " + name(i), did = (t, kind, text, data) => say(t, kind, text, { match: i + 1, ...data });
    did(run.t, "start", label + (run.version ? " (version " + run.version + ")" : "") + (run.level ? ", level " + (run.level + 1) : "") + (run.carried ? ", carried on from " + span(run.tick / 120) + " in" : "") + (run.plays != null && !run.carried ? run.plays <= 1 ? ". Their first time" : ". Time " + run.plays : "") + "." + (q.says ? " Played " + q.says + "." : ""));
    if (q.sure === "lost") did(run.t, "lost", q.why + (end ? " It lasted " + span(run.ticks / 120) + " and scored " + end.score + "." : ""));
    else if (q.next) {
      if (q.sure === "differs") did(run.t, "unsure", "Played again, it does not end as it did, so the details below may be wrong."); if (!q.whole) did(run.t, "unsure", "Part of the finger never arrived, so what follows the gap may be wrong.");
      // The match in the sea has three in it, and a ring on nearly every beat. So what they did is told, and not each count.
      if (q.river) { for (const e of q.river.events) did(where(e.at * 120), e.kind, e.text + ", at " + span(e.at) + "."); }
      else for (const p of q.points) did(where(p.at * 120), "points", p.mine + " to " + p.theirs + " at " + span(p.at) + ".");
      did(stop - 1, "touches", "Touched it " + times(q.taps) + ", with the finger down for " + span(q.held) + " of " + span(q.seconds) + ".");
      const stood = " at " + span(q.seconds) + ", with " + (q.river ? q.river.stood : q.score + " to " + q.rival) + "."; if (!end) did(stop, "cut off", "The visit stops here" + stood); else if (end.quit) did(end.t, "quit", ({ start: "Started over", open: "Went to another game", ceased: "Another station came on, so it was no longer recorded," }[end.how] ?? "Left") + stood); else did(end.t, "ended", "Ended after " + span(q.seconds) + ". " + (q.river?.won ? q.river.won + ": " + q.river.stood + "." : "\"" + (end.why ?? q.why) + "\""));
      if (q.river) for (const text of sums(q.river)) did(end?.t ?? stop, "sum", text);
      if (q.river) for (const [text, because] of guessed(q.river, q.seconds, !!end?.quit && end.how !== "ceased")) guess(end?.t ?? stop, text, because, i);
    } else {
      if (q.sure === "differs") did(run.t, "unsure", "Played again, it does not end as it did, so the details below may be wrong.");
      if (!q.whole) did(run.t, "unsure", "Part of the finger never arrived, so what follows the gap may be wrong.");
      if (q.touched != null && q.touched - (run.tick ?? 0) / 120 > 2.5) { const wait = q.touched - (run.tick ?? 0) / 120; did(where(q.touched * 120), "slow start", "First touch after " + span(wait) + "."); if (wait > 5) guess(run.t, "Did not see at once what to do in " + name(i) + ".", "The first touch took " + span(wait) + ".", i); }
      if (q.touched == null) did(run.t, "untouched", "Never touched it.");
      else if (q.scored != null) did(where(q.scored * 120), "first points", "First points " + span(Math.max(0, q.scored - q.touched)) + " after the first touch."); else did(stop - 1, "no points", "Never scored.");
      if (q.scored != null && q.scored - q.touched > 10 && !run.carried) guess(run.t, "The start of " + name(i) + " was hard to read.", "It took " + span(q.scored - q.touched) + " of touching to score at all.", i);
      for (const g of q.gaps.filter(g => !g.asked).slice(0, 2)) did(where(g.at * 120), "hesitated", "Took the finger off for " + span(g.long) + " at " + span(g.at) + (g.last ? ", and never put it back." : "."));
      for (const c of q.choices) did(where(c.at * 120), "chose", "Chose " + c.chose + (c.over.length ? " over " + c.over.join(", ") : "") + " in " + span(c.took) + ".");
      if (q.best && q.best.at !== q.scored) did(where(q.best.at * 120), "best moment", "Biggest gain: +" + q.best.gain + " at " + span(q.best.at) + ".");
      for (const l of q.losses) did(where(l.at * 120), "heart", "Down to " + some(l.left, "heart") + " at " + span(l.at) + (l.by ? " (\"" + l.by + "\")" : "") + ".");
      for (const p of run.pauses) did(p.t, "paused", "Paused at " + span(p.tick / 120) + (p.back ? " for " + span((p.back - p.t) / 1000) : "") + ".");
      if (q.idle.length) { did(where(q.idle[0].at * 120), "no effect", some(q.idle.length, "touch") .replace("touchs", "touches") + " of " + q.taps + " changed nothing at all" + (q.idle.length < 5 ? ", at " + q.idle.map(t => span(t.at)).join(", ") : "") + ".", { n: q.idle.length }); if (q.idle.length >= 4 && q.idle.length > q.taps * .2) guess(where(q.idle[0].at * 120), "Expected " + name(i) + " to answer when it did not.", q.idle.length + " of " + q.taps + " touches did nothing.", i); }
      const was = run.best ?? best[run.game] ?? 0, score = end?.score ?? q.score, record = was ? score === was ? " The same as their best." : score > was ? " A new best; it was " + was + "." : " " + Math.round(score / was * 100) + "% of their best, " + was + "." : "", toward = q.goal && q.got != null && !q.won ? " At " + Math.round(q.got) + " of the " + Math.round(q.goal) + " this stage asks." : "", stage = q.stage > 0 && !q.won ? " Stage " + q.stage + "." : "";
      if (end && !end.quit) {
        did(end.t, "ended", (q.won ? "Won" : "Ended") + " after " + span(q.seconds) + " with " + score + ". \"" + (end.why ?? q.why) + "\"" + stage + toward + record); if (was && score > was) guess(end.t, "A good moment.", "It beat their best.", i); else if (was && score > was * .85) guess(end.t, "So close that another go was tempting.", "It came to " + Math.round(score / was * 100) + "% of their best.", i);
        if (!q.won) {
          const signs = [q.losses.length > 1 && "on the last heart for " + span(q.losses.at(-1).at - q.losses.at(-2).at), q.red > .3 && "the bar was red for " + span(q.red)].filter(Boolean); did(end.t, "warning", signs.length ? "What the screen showed before the end: " + signs.join(", ") + "." : "The screen gave no warning that we know how to look for: no last heart and no red bar.");
          if (q.avoidable != null) guess(end.t, "The end could still have been put off as late as " + span(q.avoidable) + " before it came.", "A simulated player that took over then was still alive 3 s later.", i); else if (q.tried >= 4) guess(end.t, "The run was lost some time before it ended.", "A simulated player that took over " + span(q.tried) + " before the end did not survive it.", i);
          if (!signs.length && (q.avoidable ?? 9) > 2) guess(end.t, "The end may have come as a surprise.", "Nothing on the screen warned of it.", i);
        }
      } else if (end) {
        did(end.t, "quit", ({ start: "Started over", home: "Left for the list", next: "Went to the next game", open: "Opened another game", choose: "Had enough of this version", ceased: "Another station came on, so it was no longer recorded," }[end.how] ?? "Left") + " at " + span(q.seconds) + " with " + score + (q.most ? " and " + some(q.hearts, "heart") + " left" : "") + "." + (q.waits && !["start", "choose"].includes(end.how) ? " The run waits for them." : "") + stage + toward + record);
        if (end.how === "ceased") { /* they played on */ } else if (q.sinceLoss != null && q.sinceLoss < 4 && !q.losses.at(-1).spent) guess(end.t, "Quit out of annoyance with a mistake.", "They left " + span(q.sinceLoss) + " after losing a heart.", i); else if (q.dry > 8 && q.seconds > 10) guess(end.t, "Had lost the thread, or interest.", "Nothing had scored for " + span(q.dry) + ".", i);
      } else did(stop, "cut off", "The visit stops here, " + span(q.seconds) + " in with " + q.score + (q.most ? " and " + some(q.hearts, "heart") + " left" : "") + "." + stage + toward);
    }
    best[run.game] = Math.max(best[run.game] ?? 0, run.best ?? 0, end?.score ?? 0);
    if (run.frames.length) {
      const f = smooth(run), felt = [];
      if (f.stalls.length) felt.push("the picture froze " + times(f.stalls.length) + ", up to " + Math.max(...f.stalls.map(q => q.ms)) + " ms (at " + f.stalls.slice(0, 3).map(q => span(q.at)).join(", ") + ")"); if (f.frames > 120 && f.slow / f.frames > .02) felt.push(Math.round(f.slow / f.frames * 100) + "% of the pictures were slow"); if (f.touches > 10 && f.late / f.touches > .05) felt.push(Math.round(f.late / f.touches * 100) + "% of touches took over 50 ms to show"); if (f.soft) felt.push("the picture was made less sharp to keep up");
      if (felt.length) { rough++; did(stop, "rough", "Technical: " + felt.join("; ") + "."); }
    } else if (run.jolts > 5 || run.fps < 50) { rough++; did(stop, "rough", "Technical: " + run.fps + " pictures a second, " + run.jolts + " hitches."); }
    // Losing one way over and over is something they have not found out how to stop.
    alike = end && !end.quit && !q.won && runs[i - 1]?.game === run.game && runs[i - 1].end && !runs[i - 1].end.quit && runs[i - 1].end.why === end.why ? alike + 1 : 0; if (alike === 2) guess(end.t, "Had not found out how to stop " + name(i) + " from ending this way.", "Three runs in a row ended with \"" + end.why + "\"", i);
    if (visit.old && next && next.t - stop > 60e3) say(stop, "gap", "Nothing is known of the next " + span((next.t - stop) / 1000) + ".");
    if (end && next) { const gap = (next.t - end.t) / 1000, same = next.game === run.game; if (same && !next.carried && played(next)) { did(next.t, "again", "Played it again after " + span(Math.max(0, gap)) + "."); if (gap < 5 && !end.quit) guess(next.t, "Wanted another go at " + name(i) + ".", "The next run began " + span(Math.max(0, gap)) + " after the last one ended.", i); } }
  });
  // Many short runs thrown away in a row are one thing and not many.
  for (let i = 0; i < runs.length; i++) { let n = 0; while (runs[i + n]?.end?.quit && runs[i + n].game === runs[i].game && runs[i + n].ticks < 7200) n++; if (n >= 3) guess(runs[i].t, "Kept starting " + name(i) + " over because it was not going as they hoped, or was not clear.", n + " runs in a row were dropped within a minute.", i); i += Math.max(0, n - 1); }
  if (runs.length && !rough && runs.some(r => r.frames.length || r.fps)) say(visit.last, "smooth", "Technical: every match ran smoothly" + (visit.old ? ", as far as the old records can tell." : "."));
  const last = events.at(-1), left = events.findLast(e => e.kind === "do" || e.kind === "hidden"); if (last) say(visit.last, "last", "Last seen on " + (NAMES[seen] ?? seen) + (left?.kind === "hidden" ? ", when the page went away" : "") + ", " + span(visit.last / 1000) + " after arriving.");
  for (const [a, b] of visit.missing) say(visit.last, "missing", "Not recorded: " + some(b - a + 1, "piece") + " of this visit never arrived.");
  const order = list => list.map((q, i) => [q, i]).sort(([a, i], [b, j]) => a.t - b.t || i - j).map(([q]) => q);
  return { visit: visit.visit, phone: visit.phone, began: new Date(visit.began).toISOString(), seconds: Math.round(visit.last / 1000), facts: order(facts), guesses: order(guesses) };
}
export const words = q => ["Visit " + q.visit + (q.phone ? " from phone " + q.phone.slice(0, 6) : "") + ", " + q.began.replace("T", " ").slice(0, 16) + " UTC, " + span(q.seconds), "", "What happened", ...q.facts.map(f => clock(f.t).padStart(6) + "  " + f.text), "", "What it may have been like (guesses, not checked with anybody)", ...q.guesses.length ? q.guesses.map(g => clock(g.t).padStart(6) + "  " + g.text + " Because: " + g.because) : ["        Nothing stands out."]].join("\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "?"); // Anybody can send a visit, and a terminal obeys some letters.
