---
name: verify-timeline-protocol
description: Verify Jellyfish Jam's shared timeline, idle tick, archive/media recovery, or render reservation when editing those paths in server.js.
---

# Verify the Jellyfish Jam timeline

The station should stay on a shared duration-based clock, keep media that its on-air, queued or retained history entries still reference, and fill the tank without reserving more than its free space. A break leaves listeners out of sync, unable to replay a track, or listening to silence despite usable audio.

From the repository root, run this with Node 24 and npm available:

```sh
bash .agents/skills/verify-timeline-protocol/run.sh
```

The launcher runs `npx -y everystate@0.4.2 Spec.tla` in temporary test directories, checks the actual `server.js` functions in an in-memory VM, and removes a deliberately broken scratch copy. It does not start the station, contact generation services, use credentials, or edit the checkout. Read each TLA+ result with the /statechart skill.

## Coverage and sync

Synced to commit `68709e53ef1a3cac74c30b4f398f16700ea2e2fd`. At that pin, `server.js` Git blob `1d0dbc5616d2d2dca5be5f56df3136ff567ea318`:

- `advanceTimeline`, including the history trim (658–702), treats a synchronous advance as one transition. A real-duration switch archives one track and starts the queue head at the shared now; with an empty queue it loops the current track.
- `trackOnDisk`, `refillTank`, and the 10-second media recovery tick (708–750) distinguish metadata from playable audio: the refill ranks candidates by mtime and airs the newest that has playable audio. The unguarded recovery tick is not the presence-gated 1-second tick.
- `generateTrack`'s publication and `engineLoop`'s admission/release (750–830) distinguish publishing from releasing the reservation. A published track counts once toward the invariant; the actual admission comparison is conservatively stricter until `finally` releases it.
- `hasListeners`/state read (845–849), boot catch-up (1013–1017), and presence timer (1048) split an idle timer from explicit state reads and boot. The model represents the 90-second window with two discrete units; the source harness uses the actual function.
- The finite model has four track IDs, two worker loops, two queue slots, a one-entry history cap, and five clock values. It scopes itself to one process, synchronous path decisions, and modeled storage events. It does not prove browser synchronization, file durability, HTTP/admin handlers, render fidelity, real timing or cross-process behavior.

## Read the result

A passing launcher means the bounded core model passes, the negative controls fail, and the exact-source check returns no findings. `RecoverNewestPlayable` was red against the 9ffe443 pin (newest metadata whose media vanished blocked replay of a playable older track); the refill now ranks candidates by mtime and airs the newest that has playable audio, so the baseline is green and `Bug = "refill-rank"` reproduces the old rank-then-validate behavior as the negative control. An added finding or missing expected finding breaks the launcher; do not make the rule weaker to get green. The scratch history-guard failure must disappear when the scratch copy is discarded.

For a proposed change, first check whether it edits any mapped code or changes an assumption, then inspect the first counterexample with the source. A failure on the extracted source is an implementation finding. A trace that needs an impossible source ordering is a model issue: correct the mapping and keep the original property. If a fix eliminates the known refill finding, update the refill transition, the expected baseline result and the exact-source assertion together. Move the sync commit and source digest forward only after reviewing the new code and rerunning the positive and negative controls.