# Composing surreal worlds through relationships

A listener who flew through the Orchard called it calm and coherent, but every grove felt like the same grove, and it was less strange and less exciting than the sea. This note describes an experiment that does not change what the listener sees yet. It is a small authoring contract that plans a scene before drawing it: what is the one focus, what is small inside what is large, which way things fall, where the light and its shadow go, and how much of the frame stays empty. Two seeds of one mood should differ in structure, and four moods should differ in feeling.

**Status: experimental, outside the live path.** Only tests import it. [world/composition.mts](../world/composition.mts) is strict, browser-independent TypeScript. [The tests](../scripts/world/composition.test.mjs) run in `npm run world:test` and need no renderer. The plan is not a picture. No test here says that any scene looks good.

## Why this shape

The Orchard varies position, scale and colour of one repeated form. The sea feels richer because forms stand in relationships: a bell holds a star, a city's gravity points at its own arc. [The production direction](world.md) already names these ("pair the familiar with an impossible physical law"), but only as prose. A relationship transfers between scenes. A motif does not. So the contract stores relationships and their limits, and leaves every form to the renderer.

I expect it to work as a gate because the plan is pure data and every rule reads that data alone. This checks the meaning of typed plans. Untrusted model output would first need schema validation. While building it, the first 10,000 plans exposed two faults: the composer gave a very large focus a shadow receiver outside its own size class, and the validator wrongly called opposite gravity directions "indistinct". Both are fixed. The evidence is in the tests below, not in this paragraph.

## What a plan contains

`compose(seed, identity, dials)` returns a frozen, JSON-safe plan. `validate(plan)` returns the broken rules, or an empty list.

| Part | Meaning | Rules enforced (examples) |
| --- | --- | --- |
| Kinds | Abstract classes: `mote`, `drifter`, `body`, `monolith`, `vault`, `plane`. Each has a scale class and may be hollow. Scale is log10 of size, where 0 is the viewer. | A form may leave its class only as a declared, bounded **scale inversion**. |
| One focus | The single element that holds attention. | Exactly one. Its weight is at least 1.35 times any other. Attention shares plus negative space add up to one. |
| Scale witness | A familiar-sized element on the focus's plane. | Required. Never itself strange. |
| Containment | The focus sits inside a hollow host, possibly a smaller one. | Only hollow kinds contain. Overflow is declared, bounded per identity and needs an open aperture. |
| Gravity | Up to two fields with an axis and a strength. | Each must move a bound swarm. Not along the view axis. Two fields must differ by 60 degrees or more. A `fall` swarm needs one. |
| Light | Direction, key level, contrast, softness, horizon. | Never frontal and flat. Key, contrast and softness stay in the identity's range. A bright field has no horizon. |
| Shadow receiver | The surface that catches the focus's shadow. | On the shadow ray within 20 degrees. Big enough. Shadow contrast above zero and inside the identity's range. |
| Negative space | Fraction of the frame left empty, and where. | The focus sits off centre, opposite the void, and faces into it. |
| Swarms | A varied count, each with a kind, behaviour, speed and depth. | No two share behaviour and kind. At least one answers to the focus, the light or gravity. At least three separate depth planes overall. |

Behaviours (`drift`, `stream`, `orbit`, `scatter`, `cluster`, `fall`) are names a renderer must interpret. They are not simulated here.

## Emotional identities and continuous inputs

The only hand-authored art is the table of ranges in `IDENTITIES`: `hush` (calm, nearest the Orchard), `bright-play` (high-key, infinite white, playful), `grand-night` (vast, low-key, nocturnal) and `strange-dusk` (impossible containment, two gravities). Each stores ranges and weights, never a named object. A seed picks inside the ranges. Three dials in 0..1, `strangeness`, `grandeur` and `energy`, move the choice continuously. For example, strangeness raises the scale inversion and the chance of containment, grandeur grows the focus, and energy adds swarms and fills the frame. Each feature has its own seeded stream, so a dial moves only what it names.

## Evidence (60 tests, about 1.4 s)

- **Determinism.** Same inputs give the same plan, in any call order, with `Math.random` and `Date.now` made to throw.
- **No impossible plan escapes.** 6,000 composed plans (4 identities, 300 seeds, 5 dial corners) pass all rules.
- **Negative controls.** All 50 rules have a case that breaks a real plan in exactly one way and requires that rule to fire. A "flat copy-paste" plan (no witness, no receiver, frontal light, full frame, centred focus, twin uncoupled swarms, one depth) trips at least eight rules at once. The same plan under another identity's name is refused.
- **Variety.** Within each identity, at least 60% of 300 seeds have distinct structure and no structure exceeds 5%. A control that repeats one seed 300 times fails the same check.
- **Separation.** A classifier reads the identity back from the plan at 99% or better. The control, in which every identity shares one palette, falls to chance.
- **Identity checks.** The white is always seamless, soft, lit from above and keeps a shadow. The night is dark, hard and sometimes backlit.
- **Continuous inputs.** Inversion rises with strangeness. Empty space falls with energy. Focus grows with grandeur for every seed. Swarm count never falls as energy rises.
- **Locality.** Changing a dial leaves the light unchanged. Changing strangeness or grandeur leaves the swarms unchanged. Changing energy leaves the focus unchanged.

These tests prove that plans are self-consistent, varied and separable. They do not prove that the rules produce a scene people find surreal, exciting or beautiful.

## Not implemented

- No renderer reads a plan. No form, material, shader or camera exists for it.
- Shadows are only planned. Whether a receiver actually shows the shadow, at what cost, on mobile, is **unproven**.
- Close detail is out of scope. [The release criterion in the world guide](world.md#close-up-quality-is-a-release-criterion) still applies to anything drawn from a plan.
- Behaviours and gravity have no simulation. Depths, attention weights and "planes" are declared numbers, not measured from rendered pixels.
- No mapping from the musical score to the dials exists. The ranges in `IDENTITIES` are hypotheses with no listener evidence.
- Rule thresholds (1.35 dominance, 60 degrees, 20 degrees, 0.2 decades per plane) are my choices, not measured.
- No schema migration. A plan carries `version: 1` and nothing reads older versions.
- It generates one scene's plan, not a route through many regions, and not a transition between two plans.

## How to wire it next

1. **Adapter, per world.** Write one small function per renderer that maps each kind to that world's forms (sea: bell, wing, city. Orchard: trunk, glider, fruit) and reads the plan's light, receiver and negative space. Keep it outside `composition.mts`.
2. **Lab first.** Add an opt-in flag next to `ORCHARD=1` that calls `compose(seed, identity, dials)` from the lab seed and writes the plan JSON into the run report. Check that two lab seeds give two different plans and the same seed gives the same frames.
3. **Dials from the score.** Try one tentative mapping from the prepared arc (level to `energy`, harmonic change to `strangeness`, build to `grandeur`) and hold the rest still. Judge it against a shifted-time control as in [the passage trials](passage.md).
4. **Orchard layout.** Let a plan choose which of the existing three forms is the focus and where the light, receiver and void go, before touching tree geometry. Keep `site()` for placement.
5. **Keep a switch.** The sea and today's Orchard remain the default. A plan is opt-in per URL until step 6 passes.
6. **Judge, then decide.** See below. Only then ask whether a plan may ship.

## Mandatory paired visual judgment

No wiring ships on test results alone. Before any plan reaches a listener:

- **Pair A: richer sea against a composed scene.** Same recording, start, camera path, viewport, tier and seed. Is the composed scene at least as surprising as the sea, and not merely different?
- **Pair B: calmer Orchard against a composed scene.** Same inputs. Does `hush` read as the Orchard's equal in calm, and does a second seed read as a second place?
- **Pair C: the plan against itself with its relationships removed** (same light, palette and objects, but no inversion, containment or gravity). If reviewers cannot tell, the relationships are not doing the work.
- **Blind, randomised labels, one question each:** which is more surreal, which is more exciting, which is a copy of the other. A preference for the louder or brighter shot says little.
- **Per identity:** the white must stay readable and not wash out. The night must hold real darkness behind player text and keep its shadow readable.
- **Shadow gate.** Look at the receiver from the side and from behind with the shadow on and off. A shadow that pops, swims or vanishes at a close pass fails.
- **Close-up pass.** A slow pass at arm's length from the side and from behind at low and high detail, in portrait and landscape, muted and with a real song.
- **A negative outcome is a result.** If a pair fails, revise the ranges or the rules, not the test.

## Compare the existing worlds

Run `npm run world:pair -- MASTER auto 12 390x844 2 17` with a local audio file.
The result puts the sea on the left and Orchard on the right. It verifies matching audio, start, viewport, quality, seed, frame rate and inputs. Each world has its own geography and camera path. Keep this baseline for future comparisons. The command does not render the experimental plan.

The separate silhouette check ignores all lighting and secondary movement. At default settings each identity must produce at least two focal kinds that each occur in at least 10% of 300 seeds. This provisional floor catches one repeated subject. Only the rendered comparison can show whether two kinds actually look different.

## Run it

```sh
npm run world:test                              # builds, then runs every world test
npm run world:build --silent && node --test scripts/world/composition.test.mjs
```
