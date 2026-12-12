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
| 4 | Things not placed with intent | IN FLIGHT | muse: transport centered, archive bottom-left, console lantern bottom-right, lens owns top-right |
| 5 | "Weird constellation thing, not sure what it is" | SHIPPED (constellation gone; ARCHIVE entry + labeled Wake river with time rail, cover jellies, show-earlier, empty state) | muse: constellation deleted; replaced by labeled `ARCHIVE · N aired` entry (bottom-left) opening **the Wake**: labeled river-of-jellies in the console drawer, time rail + cover-faced jellies, tap = replay |
| 6 | Camera stuck at top/bottom of the jellyfish; free 360° all around | SHIPPED (unclamped pitch + tangent up-vector) | dot: orbit through both poles — unclamped pitch with continuous unit up-vector (pitch tangent), no horizon snap, double-tap recentre |
| 7 | Everything else previously discussed | see §2 | — |
| 8 | Use dot and muse | SHIPPED (workflow) | both now have repo grants and are implementers, not consultants |
| 9 | pstack create-verification skill | IN FLIGHT | dot job: project-local formal-verification skill for the timeline protocol (TLA+ or bounded-JS fallback), scratch-break proof, findings |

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

## 3. Known risk classes not yet squashed (from the bug-hunt briefs)

- presence-gate flapping freezing an on-air track (dot witness #1) — fix shipped in
  `10d1bce` for the trim; the gate itself still freezes advanceTimeline between ticks = verify
- sleep timer vs track change interaction = OPEN
- like idempotency / offline taps = OPEN
- service-worker cache traps on new asset filenames (paintings!) = OPEN — bump SW version with the kit
- drift re-seek loops on Cast = OPEN
- localStorage edge cases (private mode) = OPEN

## 4. Merge order for this round

1. dot branch `round/dot-visualizer` (server untouched; index.html world code)
2. muse branch `round/muse-ui-kit` (index.html chrome + public/img/*)
3. me: resolve, bump sw.js version, impeccable re-run, phone screenshot verify, deploy, PRD round 12
## 5. Thread handoff (2026-06-25)

This work started in a waspflow-cwd thread, which broke the fleet's worker-checkout
binding (the ACP adapter pins checkouts from the delegating thread's workspace).
vivid-radio is now its own registered project and the radio work continues in the
successor thread; worker jobs dispatched from there bind the right repo. Everything
in this repo (ROADMAP, PRD, designs, scripts) is the single source of truth for the
handoff.
