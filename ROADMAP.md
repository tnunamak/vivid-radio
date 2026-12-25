# Jellyfish Jam — consolidated ledger

One place for every open promise, who owns it, and where it stands. Updated at the
end of every working session. If an item is missing here, it was either shipped or
explicitly dropped — see PRD.md rounds for the history.

Legend: **SHIPPED** (live on jellyfishjam.vivid.fish) · **IN FLIGHT** (worker or me,
unmerged) · **OPEN** (not started) · **DROPPED** (decided against, reason given).

## 0. Standing notes from Tim — every round, no exceptions

These are the owner's own words/asks, kept verbatim in spirit so a successor thread
cannot lose them. Each one is checked against every deploy.

1. **House style is vivid** (tokens in the brand repo), **mobile-first**; the UI gets out of
   the way, the world is the interface. (rounds 14–16 enforced this on every surface.)
2. **All visuals procedural or code-encoded — no bundled art assets.** The custom /cast
   receiver brief carries the same rule.
3. **Copy never claims "playing your library".**
4. **ROADMAP.md and PRD.md updated every round.** This round: round 16 entries below.
5. **Verify visuals with real phone screenshots at 430×932, never assume.** Rounds 13–16
   each ended on a live screenshot; round 16's console fixes were verified the same way.
6. **Real research goes into the divan corpus** (`divan find` before web research, `divan
   new` + `divan land` after). Cast research landed as bdc8992 in divan-personal.
7. **dot and muse are implementers with repo grants — use them for design/verification
   work.** Live now: muse on critique B (the detector + browser-evidence half).
8. **Record fleet verdicts with `dalan.mjs decide <request_id> <verdict>`.** Skill job
   recorded `applied`; no radio job is pending a verdict in the bridge inbox.
9. **Bridge briefs carry no authority/slot claims and only declared repo paths** (or
   inlined content). Two refusals this session were fixed exactly this way.
10. **Bridge complaints go to the Lead thread**, never worked around silently. Done.
11. **"This kills the vibe — look at the UI and get it out of the way without losing
    anything important."** The round 14–16 answer: bare text over the world, one thumb
    row, and every important thing still present (title, LIVE/ENCORE, cover, like + count,
    transport, archive/Wake, ticker, lens, console).
12. **"Don't stop working."** Remaining open work is tracked below, not dropped.
13. **"Never delegate to any other agents except dot and muse."** Every dispatch since
    honors this; the bridge inbox holds no other provider's radio work.
14. **"Research hard, go hard and do not stop ever."** (Tim, after noting the agent had not
    addressed all feedback from this thread and the waspflow thread to a world-class
    standard.) Every owner ask from every thread is swept, verified against the live deploy,
    and closed or explicitly accounted for; research lands in the divan corpus; work does not
    stop at "good enough."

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
- Cast + sleep timer + spacebar. **SHIPPED** (cast receiver-constant fix; custom Web Receiver at /cast = SHIPPED round 18, dot-built; the developer-console registration is Tim's manual step below)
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
- round 19 (impeccable critique B + detector, re-run on the owner machine):
  muse's VM has no impeccable launcher and no live browser, so B arrived degraded — its
  manual scan is the usable half and it named the same a11y gaps critique A did. Those are
  fixed: explicit aria-labels on skip/cast/sleep (sleep keeps its state in both name and
  aria), row like buttons carry a name and pressed state, and the ⓘ detail buttons are named.
  The detector half was re-run here: 23 → 19 findings; the 11px floor is now real (every mono
  micro-label and the ticker/hint sit at 11–12px). The remaining 19 are logged false positives:
  12 broken-image are the procedural data-icon imgs (src assigned from generated canvases at
  runtime), 2 dark-glow are diegetic (the LIVE word and the panel flash are this world's
  bioluminescence), 1 radial-halo is the brass porthole rivets, 1 wide-tracking and 2
  overused-font are the committed instrument-panel mono voice. B's environment blocker stands:
  muse's VM has no impeccable launcher and no live browser — run detect/critique on the owner
  machine or install the skill on the VM before dispatching.
- round 18 (the abyss on the TV): dot's custom Web Receiver landed at /cast — a 1920×1080
  procedural Three.js school with a quiet title/artist block, cover, karaoke line and LIVE
  chip; CAF binds one audio element through Google's mediaElement option; /api/state keeps
  the receiver truthful between cast messages; standalone demo mode renders the world for
  verification without a Chromecast; a primitive still school survives absent WebGL. The
  sender's single CAST_RECEIVER_APP_ID constant now also rides title/artist on the load
  message so the receiver stays truthful when /api/state drops. Verified live at 1920×1080.
  Manual step for Tim: register a Custom Receiver at
  developers.google.com/cast/docs/registration pointing at https://radio.vivid.fish/cast,
  then swap CAST_RECEIVER_APP_ID in public/index.html for the new app id.
- round 17 (impeccable critique A, P1s): the tune veil is a real keyboard control
  (role/tabindex/Enter, focus hands off to Play); the shadow pool is denser at the glyph area
  with a longer falloff and the phone lyric is 12.5px; skip now ends in an explicit result
  ("skipped for everyone — the station moved on") or an honest failure toast; the three
  satellites are 44px; like is announced with a name and pressed state; the lantern carries
  aria-expanded; focus is a two-layer cream/dark ring that survives the watercolor. Verified
  on the live 430×932 build (44×44 boxes, aria states, Enter-tune-in path).
- round 16 (impeccable re-run, first find): `render()` threw `evs is not defined` — a leftover
  from the round-12 cleanup — which silently blanked the studio feed, the tank queue and the
  Wake since round 12. Fixed (`const evs = state.events || []`); the feed now shows 14 real
  events, the tank its queue, the Wake its 22 aired jellies. Also: console submit buttons were
  crushed into 40px circles with labels spilling past the card — they are full-width 44px pills
  on phones (rows stack for thumbs) and auto-width pills on desktop; the lens chip steps aside
  while the console drawer is open. Verified at 430×932 on the live build.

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

## 6. When the studio takes a break — for later (2026-12-25)

Found in the review of the break switch, which is live. None of them loses a song or a request.
How it works today: [When the studio takes a break](wiki/system.md) and [line.js](line.js).

| Weight | What a listener or the owner meets | Status |
|--------|------------------------------------|--------|
| P2 | Two rejected drafts in a row hand a turn to a free-play song although nothing is broken. A rejected draft should be tried again without losing its turn | OPEN |
| P3 | The same words sent again with a new influence setting are ignored while the first request waits | OPEN |
| P3 | When only the live station's writer is away, personal stations also read "The studio is taking a break" | OPEN |
| P3 | The browser chooses the listener's number, so a script can still fill all 100 places in the line | OPEN |
