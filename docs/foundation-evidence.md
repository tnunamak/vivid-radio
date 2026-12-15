# World release evidence · December 14

**Hold.** The candidate is local. No production switch was flipped. Tests ran against player code at `12f340b` and the final test harness at `50aba71`. The player files are identical across those commits. Baseline is `10112ee`. The [release criteria](foundation-release.md) still apply. Device suitability is assumed for development at Tim's request and will be checked together later.

## Results

The owner ran the checks below after integrating the contributions. These are engineering observations. A separate repeat of the entire campaign has not occurred. Local evidence is in `runtime/world/campaign/checks/` and is excluded from git.

| Gate | Observed | Remaining limit |
| --- | --- | --- |
| 1 · Flight | `world:gestures` matched pose, selection, contact, music and mode at common ticks at 15, 30 and 60 Hz. A displaced tap diverged at tick 73. | Two routes, one renderer. |
| 2 · Camera | The same runs compared visible targets within one CSS pixel in portrait and landscape, including pinch cancellation, wheel, rider transfer and a disappearing target. Portrait returned to the guide by second 39. | Does not judge comfort on a phone. |
| 3 · Creatures | Neighbour responses preceded contact. Removing a neighbour or turn changed its expected trace. The real hidden-mesh test and recycled-rig negative control passed. | Independent motion identification is open. |
| 4 · Music | `world:lifecycle` exercised a local fixture in Chrome with a native audio element and no lab host. The two enabled scenes sampled about 5 and 21 ms from media time. Seeking cleared both. Invalid selection kept both off. Missing score, renderer loss and renderer script failure left the audio clock advancing. | Single observations using a synthetic recording. Clock advance cannot prove audible output. |
| 5 · Experiments | Eight matched triplets on two held-out songs, both guided and manual. Every triplet matched decoded audio, camera and movement. School controls also matched the rest of the direction. `review-check.mjs` played three actual movies offline and checked the reset. | Playback automation supplied no votes. |
| 6 · Encounters | `world:passage` rendered both sides and the interior. `world:eclipse -- 10112ee` checked seven views, six draws, baseline rest, seek and low tier. A quiet six-second segment gave matching first, middle and last images with either encounter enabled or disabled. | Blind decisions are missing. The far animal can get lost against the city. Two eclipse cuts contain another lift about eight seconds later. Judge the first response separately. |
| 7 · Authoring | Two separate contributors changed one art file each. Region and contact tests passed. The owner restored the low-tier orbit response. | There is no matched pair of accepted old and new implementations with complete cost data. Payback remains unknown. |
| 8 · Lighting | `world:overlap` removed the audience petals, restored them at full power, then compared the same pose with the directed lighting. Their light contribution fell to about 41% during the eclipse and returned to 100% on the next reaction at both tiers. | This measures the petals before postprocessing. Viewer attention and sustained frame cost remain unverified. |
| 9 · Checkpoints | `world:checkpoints` interrupted a pinch at 2.2 s, reproduced the suffix including pixels, rejected tampering and isolated the effect of a changed reaction. The player rejoined the fixture after an airing change and a same-song jump. | Reconstructs at most 60 seconds from inputs on the same driver. Simulated visibility changes do not reproduce OS suspension. |
| 10 · Devices | `world:endurance` traversed 1,129 units in 60 simulated seconds at tier zero. The final peaks held at 90 geometries, four textures and 54 programs. The evaluator rejects simulated evidence. | Both physical 15-minute runs, sustained input latency, audio continuity and TV hardware are deferred. |

The two automated suites passed 84 and 115 tests. `world:verify` exercised 2,070 rendered frames, including the selected live score loader against the rehearsal and the off path. `world:upgrade` loaded the actual workers in a disposable profile and verified all 30 cached responses byte for byte offline through v29 → v30 → v29. It used a minimal registration page. The player test used the real page with workers blocked.

## Local review and rollback

The offline folder is `runtime/world/campaign/review/`. Keep its sibling private manifest outside any review copy. The kit contains 24 eighteen-second clips at 360 × 640 and 15 fps. Each reviewer describes cause and order before choosing timing and preference. An abstention stays an abstention. Use the original two-of-three rule per case, including an independent human in the panel. Do not tune against this pair.

For a local build, set the root HTML attribute `data-encounter` to `eclipse` or `passage`. Passage also needs the school script loaded before the palace and added to the matching shell cache. Remove the attribute and optional script to roll back and advance the cache version when publishing. The checked-in shell omits both. The player has no public query toggle.

Keep the single push on hold until the outstanding evidence is accepted. No public deployment, live listener intervention or external review invitation was performed.
