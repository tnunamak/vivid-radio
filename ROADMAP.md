# Jellyfish Jam — consolidated ledger

One place for every open promise, who owns it, and where it stands. Updated at the
end of every working session. If an item is missing here, it was either shipped or
explicitly dropped — see PRD.md rounds for the history.

Legend: **SHIPPED** (live on jellyfishjam.vivid.fish) · **IN FLIGHT** (worker or me,
unmerged) · **OPEN** (not started) · **DROPPED** (decided against, reason given).

## 1. Tim's feedback, round 12 (2026-06-25)

| # | Ask | Status | Owner / where |
|---|-----|--------|---------------|
| 1 | Jellyfish synced to the beat; visualizer a HUGE thing | SHIPPED (9c15b10; dot cross-check pending) | dot branch `round/dot-visualizer`: 2048-FFT bands (kick 35–130 Hz, low-mid, presence, air), flux beat detection w/ 220 ms refractory, whole-school synchronous 30% contraction, pooled beat rings from the lead, band-driven snow/shimmer |
| 2 | Custom image-generated buttons, beautiful, stylized, consistent | SHIPPED (9 assets keyed to alpha, live 200; muse branch cross-check pending) | muse branch `round/muse-ui-kit`: 13 painted assets from one prompt family (brass-and-glass jukebox hardware in the station's water), CSS states, HTML labels |
| 3 | Clutter audit — strip chrome that takes space without value | SHIPPED (corners, VU, dots, heading dots, ghost boxes gone) | both: corners, VU, 3 status dots → one LIVE word, ticker demoted, panel dots, ghost boxes, counters → console footer; constellation retired (see #5) |
| 4 | Things not placed with intent | SHIPPED (rounds 14–15) | transport centered in the thumb zone, archive bottom-left, console lantern bottom-right, lens chip owns top-right; verified on live 430×932 screenshots |
| 5 | "Weird constellation thing, not sure what it is" | SHIPPED (constellation gone; ARCHIVE entry + labeled Wake river with time rail, cover jellies, show-earlier, empty state) | muse: constellation deleted; replaced by labeled `ARCHIVE · N aired` entry (bottom-left) opening **the Wake**: labeled river-of-jellies in the console drawer, time rail + cover-faced jellies, tap = replay |
| 6 | Camera stuck at top/bottom of the jellyfish; free 360° all around | SHIPPED (unclamped pitch + tangent up-vector) | dot: orbit through both poles — unclamped pitch with continuous unit up-vector (pitch tangent), no horizon snap, double-tap recentre |
| 7 | Everything else previously discussed | see §2 | — |
| 8 | Use dot and muse | SHIPPED (workflow) | both now have repo grants and are implementers, not consultants |
| 9 | pstack create-verification skill | SHIPPED | dot delivered the skill + TLA+ model + source harness (7bc0516); its one finding — refillTank ranking newest metadata and blocking playable older audio — is fixed (68709e5) and the launcher is green with the old behavior kept as the `refill-rank` negative control. Two bridge bounces first: `authority_claim` false-positive on "one free slot" (dalan submission-policy.mjs:232, logged as a defect by Lead) and undeclared `~/.agents` instruction paths (contract inlined instead). |

## 2. Carried-over promises (PRD rounds 2–11, condensed)

- Real radio truth: server owns timeline; listeners align; songs persist; archive playable. **SHIPPED**
- Likes with visible counts. **SHIPPED**
- PWA: installable, background playback, OS media controls. **SHIPPED**
- Real song lengths 2:30–4:00 varied, resolved endings, fade as backstop. **SHIPPED**
- Listener taste pipeline (scrape-only): Spotify username / playlist / YouTube link / song list. **SHIPPED** (Spotify = low priority polish)
- Full details + lyrics for every track; karaoke line while playing. **SHIPPED** (STT retry + retiming sweep fixed truncation)
- Idle efficiency: no gateway spend when nobody listens; never silent for a new listener. **SHIPPED** (presence gate + refillTank + watchdog)
- Cover art: original, per-track, uniquely art-directed. **SHIPPED**
- Cast + sleep timer + spacebar. **SHIPPED** (cast receiver-constant fix; custom Web Receiver at /cast = OPEN, researched in research-cast.md)
- THE ABYSS: stylized 3D school, impossible place, 4 lens pipelines, world-first chrome. **SHIPPED** (this round rebuilds its chrome + beat response)
- Mobile-game camera controls. **SHIPPED** base; pole-crossing = §1 #6
- Impeccable house-style audit. **SHIPPED** (5 accepted exceptions); re-run after this round's UI changes = OPEN
- divan corpus entry for the cast research. **SHIPPED** (landed as bdc8992 in divan-personal)
- dalan verdicts for worker rounds. **SHIPPED** for the spec rounds (dot-spec `applied`, muse-spec `accepted`); verdicts for the implementation rounds land after the merge

## 3. Risk classes — squashed (round 13, 2026-06-25) + round 14 chrome pass

- round 14 (Tim's screenshot): brand tile + wordmark gone on phones; the now-playing plate is
  bare text over the world (text-shadow, no glass, no hairline); the status word rides the
  shard and shortens to "● LIVE"/"● ENCORE" on phones; the console shrinks to its lantern so
  the thumb zone keeps one clear row. Verified at 430×932.
- round 15: the phone plate was still a hard dark rectangle — the base gradient survived the
  chrome pass. Now a radial shadow pool that fades to zero before its edges: legibility without
  a box. Ticker lifted above the archive row (it collided with it); the like count stacks under
  the heart disc instead of floating beside it. Verified at 430×932.

- presence-gate freeze between ticks — **VERIFIED benign**: `/api/state` and `/api/skip`
  both run `advanceTimeline()` on a fresh clock before answering, so the freeze is only
  observable by nobody, and catch-up is synchronous with a listener's join. Closed.
- sleep timer vs track change — **FIXED**: a `slept` flag keeps a slept station asleep
  across track changes on both paths (`alignLive` auto-play and cast `autoplay`);
  explicit play (button / cast remote / media session) wakes it.
- like idempotency / offline taps — **FIXED**: a like is remembered only when it lands
  (pre-reply double-tap guard, revert + honest toast on failure, server-returned count
  is truth, localStorage persists landed likes only).
- service-worker cache traps on new asset filenames — **CLOSED** in 49d0950 (sw v7;
  the procedural kit added no new asset filenames).
- drift re-seek loops on Cast — **FIXED**: bounded receiver drift correction (one
  reload-at-server-position per 30 s when the receiver plays and drifts >4 s), and a
  track change while casting no longer doubles the audio — the phone stays a remote.
- localStorage private-mode edges — **CLOSED**: every LS access is try/catch; a corrupt
  `jj.liked` value is guarded to an array.

## 4. Merge order for this round — DONE

1. dot branch `round/dot-visualizer` — merged (c5329c3 on main)
2. muse branch `round/muse-ui-kit` — merged (c5329c3 on main)
3. me: sw v7 bumped + procedural kit (49d0950), PRD round 12 written, deployed.
   Remainder: phone screenshot verify DONE (rounds 14–15); impeccable re-run IN FLIGHT
   (dual-agent critique: design review + detector/browser evidence, round 15 chrome).
## 5. Thread handoff (2026-06-25)

This work started in a waspflow-cwd thread, which broke the fleet's worker-checkout
binding (the ACP adapter pins checkouts from the delegating thread's workspace).
vivid-radio is now its own registered project and the radio work continues in the
successor thread; worker jobs dispatched from there bind the right repo. Everything
in this repo (ROADMAP, PRD, designs, scripts) is the single source of truth for the
handoff.
