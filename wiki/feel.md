# Hand and answer

How the world answers a person who acts on it. [Sight and sound](perception.md) says how the music reaches a person. These rules say what makes an act feel like the person's own.

Each rule gives the rule, a question that settles an argument about a change, and the evidence in a quotation block with its strength. Most of the studies used action games, drawing tablets and lab tasks, not a calm world on a phone. The makers quoted made games that are praised for how they feel. The sources are in the research corpus under the topic `game-feel`.

A rule states the standard, not the state of the code. The first four rules can be checked by a test that plays a recorded input. Whether the result is pleasant can only be judged by watching a person use it, in silence.

## The next frame

When a person acts, the picture changes on the next frame. The answer starts when the finger goes down, not when it lifts. A held or gliding view can draw between simulation steps; a resting view does not. A thing that is held stays under the hand: smooth what follows the held thing, never the held thing. A small delay that stays the same is better than a delay that changes.

Ask: play a recorded press. Is the first changed frame the next one? Does a held thing sit under the finger at every frame?

Check it: [`handleHand`](../public/world.js) and the [press effect tape](../scripts/world/hand-world.test.mjs).

> Evidence. People noticed delay while dragging on a touch screen at 2.4 to 11.4 ms, 6 ms on average, and while tapping at about 24 to 69 ms (Ng 2012; Jota 2013; Deber 2015; read through later papers). Dragging got worse above about 25 ms. For a button on a phone, sight felt simultaneous with the press from 30 to 85 ms, sound from 20 to 70 ms and touch from 5 to 50 ms (Kaaresoja 2014). Delay that switched among 0, 33 and 66 ms harmed flow in a shooting game, and the authors advise that games "should prioritize constant latency, even if that entails artificially adding latency" (Halbhuber 2022, 264 people). A second study found no loss of performance from 50 ms of added variation (Schmid 2023, 28 people). A web page cannot show a change sooner than its next frame. Strength: several lab studies on touch screens, most read at second hand. None used a web page.

## The same at every speed

Motion is a function of the time that has passed, never of the number of frames drawn. One act gives one motion on a slow phone and on a fast screen. After a stall the picture catches up without a jump.

Ask: play one recorded input at three frame rates, and once more across a stall. Is the path the same each time?

Check it: [`createLook`](../public/look.js) and the [timed view tape](../scripts/world/look-time.test.mjs).

> Evidence. A smoothing step applied once per frame settles in 0.728 s on a screen that draws 60 frames a second and in 0.182 s on one that draws 240 (arithmetic). A step computed from the time that has passed closes the same share of the gap in the same time on both. Games that step a simulation by frame time get "a slightly different 'feel' depending on framerate" (Fiedler, read through summaries). Strength: mathematics and standard practice.

## Every motion can be taken back

Nothing the hand starts locks the hand out. A motion in flight can be caught, turned or reversed. It continues from where it is, at the speed it has. When the hand lets go, the thing keeps the hand's speed and settles.

Ask: reverse an act a quarter, a half and three quarters of the way through. Does the position or the speed jump? Was the new input taken on that frame?

Check it: [`takeover`](../public/look.js) and the [coast and handback tape](../scripts/world/look-time.test.mjs).

> Evidence. The makers of one phone system: "Animations must be redirectable mid-flight and must never block input", and a released thing carries the finger's speed into its rest (Apple 2018, read through summaries). An animator on the wind-up before a move: "Too long and the move will feel unresponsive, removing agency from the player" (Cooper 2019). Strength: makers of shipped systems. No study isolates it.

## What the person meant

Where an act is judged on its timing or its aim, judge the intent. A press that comes a little early is kept. One that comes a little late is forgiven. A touch near a thing lands on it. The first point decides a tap, and a nearly finished hold does not turn into a tap on release. An act made in time with the music counts for the nearest beat. The picture answers on the next frame, and the sound of the act may wait for the beat.

Ask: for each judged act, how early, how late and how far off can it be and still count? Does a test hold that window?

Check it: [`nearestCreature`](../public/hand.js) and the [reach and tap tape](../scripts/world/hand.test.mjs).

> Evidence. One platform game forgives a jump for 0.1 s after the ledge and nudges a near miss of a corner by 4 px. Its maker lists ten such aids and says "I don't think we invented any of these" (Thorson 2020; constants from the published source, read through summaries). One rhythm game counts an input for the nearest beat, up to half a beat early or late (community record). The maker of another: "The magic that happened is quantization. Even if a player wasn't great at matching their interactions with the beat, quantization would synch the rhythms of play and make you feel good" (Mizuguchi 2016). A third scores the breadth of the swing and not its timing. People notice a change in the delay of the sound of their own act at 27 to 77 ms, depending on the delay already present (Schmid 2024, 37 people). Strength: makers of shipped games. No study isolates any one window. No study tests snapping to the beat against felt control.

## Say it twice, in proportion

An act that matters is confirmed in two channels on the same frame, and one of them is sound. The size of the answer follows the weight of the act and whether it succeeded. No answer may hide its cause. A pending room reaction can show a local spark, but it only reports success after a room confirmation. Past a moderate amount, more answer makes play worse. This world is calm. The tools of action games, the shake, the freeze and the flash, do not belong in it. Use easing, a sound in time and a small second motion.

Ask: does each act have its sight and its sound on one frame? Is the largest answer kept for the largest act? Can a viewer still see what caused it?

The [answer table](../public/answer.js) and its [test](../scripts/world/answer.test.mjs) keep the sound and touch in proportion.

> Evidence. One action game in four versions, from no added feedback to extreme: "both None and Extreme amounts of juiciness lead to significantly decreased play time, significantly decreased player experience, significantly decreased intrinsic motivation, and significantly decreased performance relative to both Medium and High" (Kao 2020, 3,018 people). In a second study, louder feedback lowered the feeling of competence, and feedback tied to success helped (Kao 2024, 1,699 people, registered in advance). Added effects reliably made two games look better and only sometimes made players feel more able (Hicks 2019, 72 people). A maker calls sound "the most cost effective thing you can add" and shows two discs that seem to bounce only when a sound plays at their contact (Purho 2012). Strength: one large study and one registered study for the amount. Both used action games. That the calm versions carry over is an inference from what makers of calm games do.

## The toy first

Moving through the world is pleasant with no goal. Tune the motion alone, in an empty place, before anything is built on it. A goal is added only to a motion that is already good without one. The camera serves the hand. It follows where the person is going, waits after the person moves it, and does not cut.

Ask: with every goal removed, is a minute of steering still pleasant? Does the camera ever fight the hand?

> Evidence. "We wanted to make a game where just moving Mario around was fun", tuned in "a room made of simple lego-like blocks" before any level (Miyamoto 1996). "In psychology, in order to realize the Flow state you have to feel like you're in control" (Chen 2006). One swimming game rests the diver at neutral buoyancy and lets it pitch through complete loops, after its makers studied flight (Nava 2015). "You should make sure that your toy is fun to play with before you design a game around it" (Schell, read at second hand). The camera designer of one such game calls a camera that follows the player "the hardest kind of camera to design" and lists fifty ways it fails (Nesky 2014). Strength: makers of shipped games. None of it is measured.
