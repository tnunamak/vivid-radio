---
name: verify-timeline-protocol
description: Verify Jellyfish Jam's shared timeline, idle tick, archive/media recovery, render reservation or the studio's break when editing those paths in server.js or maintenance.js.
---

# Verify the Jellyfish Jam timeline

The station should stay on a shared duration-based clock, keep media that its on-air, queued or retained history entries still reference, and fill the tank without reserving more than its free space. A break leaves listeners out of sync, unable to replay a track, or listening to silence despite usable audio.

From the repository root, run this with Node 24 and npm available:

```sh
bash .agents/skills/verify-timeline-protocol/run.sh
```

The launcher runs `npx -y everystate@0.4.2 Spec.tla` in temporary test directories, checks the actual `server.js` functions in an in-memory VM, and removes a deliberately broken scratch copy. It does not start the station, contact generation services, use credentials, or edit the checkout. Read each TLA+ result with the /statechart skill.

## Coverage and sync

Synced to `server.js`: Git blob `be3ac6c6b554cf6473656545a24e9ae63b6bcdfc`, SHA-256 `fa68579f…5b04` (the digest the harness prints as `PIN MATCH`). At that digest:

- `advanceTimeline`, `nextUp`, `reservePicks`, `dropUnplayableQueue` and the history trim (551–772): an expired track is archived only when a successor exists, with the queue head first. Reserve songs with two or more hearts qualify for an encore after six other airings, ranked by heart count. The tuning ranks remaining candidates by musical fit, with no boost for the last six airings. Ties favor never-aired songs, then least recently aired. Duplicate captions with the same tags wait behind distinct recordings. History trim moves unreferenced recordings into the library. With no successor the current track loops at its shared offset. The refill (`refillTank`) is gone; its job moved into `nextUp`.
- The 10-second media recovery tick (773): a vanished current is dropped without archiving and replaced through the same path. It is not gated by presence, unlike the 1-second tick (1461).
- `hasListeners`, `holdIdleClock`, `markPresent` (534–549) and the boot pair `holdIdleClock(...); advanceTimeline();` (1424): time with nobody tuned in is not spent from the song, once, on return and on boot. The TLA+ model represents only the 90-second window as two discrete units; the hold arithmetic is checked on the real functions.
- The break (`maintenance.js`, `breakPicks`, `rest`): `Break.tla` models two copies of the station on one disk, two callers, a lease that ends by itself, a crash and a request that outlives its sender. "Clear" must be true until the lease ends. Its broken variants are no record (`norecord`), no second look at the switch (`onelook`), a lost request that is forgotten (`forget`) and a second owner who takes the switch (`steal`). The source check admits nothing during a break; `maintenance.test.js` runs the real station through one, with a kill and a restart.
- The line of waiting requests (`line.js`): `Line.tla` has requests that always fail among good ones, a studio that goes away and comes back, and a restart. As long as the studio works in the end, each waiting request is made or its listener is told. An outage never ends a request. Its broken variants keep the failed request first (`stays`), count without a finished song as proof (`countall`) and leave a bad request alone without the station's own songs (`nofree`). `line.test.js` runs the same cases on the code.
- `finishTrack`'s publish and `engineLoop`'s admission/release (998–1034): a published track counts once toward the tank bound; the real admission test (`queue + inFlight >= queueTarget`) is conservatively stricter until `finally` decrements `inFlight`.
- The finite model has four track IDs, two worker loops, two queue slots, a one-entry history cap and five clock values. The successor is chosen nondeterministically among playable archive songs, which over-approximates the ranking; the extracted source checks free play, switching requests, Persian terms, preview and playback agreement, and missing media and station.test.js covers encore priority. It does not prove browser synchronization, file durability, HTTP/admin handlers (`/api/skip` is outside both checks), render fidelity, real timing or cross-process behavior.

## Read the result

A passing launcher means the bounded core model passes, the negative controls fail (`trim`, `reservation`, `idle`, `refill-rank` the four of `Break.tla` and the three of `Line.tla`), the exact-source check returns no findings, and both scratch copies fail with their own finding: removing the history-trim guard yields `SOURCE_TRIM_REMOVES_REFERENCED_MEDIA`; removing `holdIdleClock` from `markPresent` yields `SOURCE_IDLE_TIME_EATS_SONG`. `RecoverPlayable` guards the recovery tick: `refill-rank` (pick newest metadata, then find no audio) leaves the station silent although an older song is playable. An added finding or missing expected finding breaks the launcher; do not make the rule weaker to get green.

For a proposed change, first check whether it edits any mapped code or changes an assumption, then inspect the first counterexample with the source. A failure on the extracted source is an implementation finding. A trace that needs an impossible source ordering is a model issue: correct the mapping and keep the original property. The harness fails with `Code mapping changed` when an extracted function or line moves; update the extraction and the model together. Move the sync digest forward only after reviewing the new code and rerunning the positive and negative controls.

## Known limits of the checks

- The extra draft is text only. It cannot publish or reserve a render. The source harness models the render reservation. The blocked-recording test in `station.test.js` checks the separate draft during a retune.

- Expiry and skip retain the successor chosen while the current song is still on air. Archiving the song cannot change that choice.
