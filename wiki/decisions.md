# Decisions

Each choice we made, in the order we made it. A decision is never edited, removed or renumbered. To reverse one, add a decision at the end and mark the earlier one superseded. Add a decision only for a choice the owner made or approved. A proposal is not a decision.

## 1. One stream for everyone

Decided 2026-12-12 · Stands

The station plays one song at a time and every listener hears the same position in it. A shared moment is what makes it radio. A playlist would not give us that.

> "I want everybody to get one stream. Everybody should be hearing the same thing at the same time. [...] it needs to be continuous and live" — Tim, 2026-12-12

## 2. The station makes everything it plays

Decided 2026-12-12 · Stands

No song comes from a library of existing music. The station keeps what it makes, and may play its own recordings again.

> "everything needs to be generated on the fly [...] We should save the songs that we create and there should be a history and you should be able to play the history." — Tim, 2026-12-12

## 3. A browser is a listener

Decided 2026-12-12 · Stands

There are no accounts. A browser names itself with a random identity and keeps it. Anyone with the link is in. The cost is that a listener who changes device is a stranger to the station.

## 4. The game comes later

Decided 2026-12-12 · Superseded by [16](#16-three-ways-to-be-here-listen-watch-play)

The world began as something to look at. It was built so that it could grow into a playable world, and that growth was put off.

> "it would be great if the pipeline for the jellyfish visual could eventually be expanded into like a whole playable world, even with input or control from the user almost like it could become a game. Actually it could even become a game where the music is just one feature of the whole game but that's not where we're starting." — Tim, 2026-12-12

## 5. The station is not about its owner's taste

Decided 2026-12-13 · Stands

The owner's collection is a starting bias and nothing more. The station must be able to serve a request far from that collection as well as one near it.

> "this app is not about my taste that just happens to be a default bias for now, it's an app that's meant to truly appeal to everyone like Spotify does, at least, in terms of the highest levels of quality and taste." — Tim, 2026-12-13

## 6. A skip is a vote

Decided 2026-12-14 · Stands

A skip ends the song for everyone, so the room decides it. The votes needed grow with the number of listeners present. A listener who is alone skips at once.

> "what happens if you get a bunch of skips when you are a single listener, you shouldn't have to vote to skip. You should be able to skip." — Tim, 2026-12-14

## 7. The studio rests when nobody is listening

Decided 2026-12-14 · Stands

The studio makes songs for listeners who are present. With nobody tuned in it stops, and it starts again when someone arrives.

> "we don't want the stream to keep going when nobody's here" — Tim, 2026-12-14

## 8. A listener shows a flag only by choice

Decided 2026-12-14 · Stands

A tester asked for a map of where listeners are. We chose against a map. A listener may choose a country flag, and it appears in the room and on their reactions. Other listeners belong inside the world, not on a chart beside it.

> "I don't know if I want to see a map I want to see like the visual experience that we've created" — Tim, 2026-12-14

## 9. Prepare shared musical decisions from the recording

Decided 2026-12-14 · Stands

The station masters a whole recording before it airs. So the world can know the music ahead of the playhead. We score the master once, and the score decides the events that every listener meets. That code runs without a browser, so a passage can be rehearsed and tested. The web player and its renderer stay. New work replaces one responsibility at a time, with a result we can see and a way to turn it off.

## 10. Build no machinery before something needs it

Decided 2026-12-14 · Stands

We deferred a general physics engine, an entity framework, a visual editor and synchronized multiplayer. None was needed for the encounters we were building. Each waits for a named effect that cannot be made without it, or a measured limit. A different renderer or language waits for the same proof.

## 11. The sea is the default world

Decided 2026-12-15 · Stands

The sea is our reference for surprise and spectacle. The Orchard is our reference for calm and intent. Both are kept. A new default must beat both, judged in motion against a real song.

## 12. The world stays one world through a song change

Decided 2026-12-15 · Stands

A new song changes light, motion, scale and relationships together. It does not swap the scene for props that match a genre. If a model ever proposes art direction, it proposes bounded data. The engine in the browser must be able to check that data, replay it and draw it without the model.

## 13. Quality first, then cost and speed

Decided 2026-12-16 · Stands

We raise the quality of the music until it stops rising. Only then do we make it cheaper and faster.

> "I want to hit sort of the quality plateau, and after that we will optimize for cost and speed." — Tim, 2026-12-16

## 14. Learn taste from human work

Decided 2026-12-17 · Stands

The station learns what is good from music people already choose and from listeners. The owner does not grade each result. A method that needs the owner's ear at every step cannot grow past the owner.

> "if our process depends on my taste and expertise rather than learning that from human data, we probably won't get very far" — Tim, 2026-12-17

## 15. The owner's private stations stand apart

Decided 2026-12-18 · Superseded by [19](#19-any-listener-can-have-a-private-room)

The owner can run private stations and make single songs from one paired browser. Their requests, history and recordings stay out of the public station. Nobody else can join one. Public and private work take turns in the same studio. This is an exception to [one stream for everyone](#1-one-stream-for-everyone) and it is for the owner alone.

## 16. Three ways to be here: listen, watch, play

Decided 2026-12-18 · Stands

The station serves three kinds of attention. Everyone listens. Some also watch a world that is bound to the music. Some also play a game in that world, alone or with the other people on the station.

This opens the design of the game. It does not choose one. Whether play may change what the room hears is an open question, and no decision forbids it.

> "(1) listen to good music (applies to everyone) [...] (2) listen and watch amazing visuals based on the music [...] (3) play a really fun game, by themselves, or with other people who join the station" — Tim, 2026-12-18

## 17. The picture answers to rules of perception

Decided 2026-12-18 · Stands

Every link between the music and the picture answers to [the rules of sight and sound](perception.md). The rules come from research on how people bind a sound to a sight, and from what the makers of music-driven pictures say works. An independent review checked them against that research before they were adopted. Where a rule is a bet, the station's own songs settle it.

> "Let's maximize the impact of audiovisual perception in Jellyfish Jam, this is extremely important" — Tim, 2026-12-18

## 18. Let attacks move the sea, not flash it

Decided 2026-12-18 · Stands

The picture has one route from the song to each body: a named link in the patch table. Drum attacks no longer flash the fins, choir or dome. A live pitch guess no longer rolls the camera or changes a jellyfish’s hue. The decision applies to both the prepared and live tables. The slow light and audience glow stay.

## 19. Any listener can have a private room

Decided 2026-12-19 · Stands

Each browser can open its own private room when its listener confirms a station. A room's requests, history and recordings stay out of the public station and out of every other room. Nobody joins another browser's room, and a room never reads the owner's collection. The owner's paired collection stays apart and takes precedence in the browser that holds it. Public and private work still take turns in the same studio. This remains an exception to [one stream for everyone](#1-one-stream-for-everyone). The owner published it in the signed release dd278a8, whose message reads:

> "They can also make playlists, download public recordings for offline listening and start a private station from a sound they like." — release dd278a8, 2026-12-19

## 20. Stations are part of the player and share the studio

Decided 2026-12-21 · Stands

A personal station plays in the main player, open to every listener, with no separate page or access link. There is no fixed number of stations. The studio shares new songs between everyone listening, and the library fills the rest with songs that suit each station and that its listener has not heard. A room's requests and recordings stay private, as [decision 19](#19-any-listener-can-have-a-private-room) says.

> "I don't want it admin gated get it into the product in the very most ideally designed way as if Spotify or apple or YouTube were building this in their own self hosted product variant or something, and make it properly adaptive." — Tim, 2026-12-21

## 21. The game is a match for the last light

Decided 2026-12-21 · Stands

The game is a battle royale built on one physical verb: hold to whirl, let go to throw, press at the last moment to catch. It replaces the tidepool puzzle, which was turn-based and shallow. A match is short, ends with one winner and starts again at once. Rivals are played by the computer until enough people play together, and the game always says so. The game has its own picture and its own rules, apart from the world, so either can fail without the other. It never touches the song.

The first seconds hold a choice, not an errand. The first line used to send you to fetch a gift, and a player in ten met nobody for twenty seconds. Now one rival opens on you in plain view, then leaves you alone unless you strike back.

A match has to be won by a hit. When the closing dark decided the last places, the best move was to eat and wait, so the end is charged instead. No trick that needs no thought may beat fair play. [A script](../scripts/last-light/tricks.mjs) plays such tricks with human hands and says how they place. Nothing a player earns makes them stronger. Gifts that throw have to pay as well as gifts that protect, and every gift is [played out in a test](../last-light.test.mjs), because one of them once did nothing for a whole release while its numbers looked right.

> "make it some kind of battle royale extremely engaging and, like rocket League, a mix of fast snap decision making/athletic mental computations and careful strategy. Forget everything that has already been done [...] Needs to be beautiful and deep yet simple and easy to learn for very basic starters." — Tim, 2026-12-21

## 22. Find the beat beside transcription

Decided 2026-12-18 · Stands

A listener joining halfway through a song should see the same pulse as someone who heard the opening. The simpler tracker missed the beat on part of the listening set. The more accurate tracker needed a model runtime. Run it on the gateway beside transcription and [keep the result with the recording](system.md#who-owns-what). The station can use the beat times without hosting a model, and the world can use the same score if the tracker changes.

## 23. Every visit to the phone games is recorded, without names

Decided 2026-12-24 · Stands

A person who plays should not have to explain what it was like. The page records what they did, how the phone kept up and how they left, and a tool tells it back. Pictures are not recorded. A match is a seed and a finger, so the rules can draw it again exactly, for far less than a video would cost the phone. In a game that is played to the radio's song, the recording also holds the beats and openings of the song that played, for the match needs them, so the song can be worked out from it. Recording is on from the start, because the runs worth most are the ones people leave, and nobody turns something on before leaving. In return it never names a person, says so on the page, and stops completely with one tap.

What a person felt is not in the record. The tool may guess at it, with a reason, and must never write a guess down as a fact.

> "you should have full replay recording and replays and telemetry and everything! I shouldn't need to say a word for you to perfectly understand what I experienced or any other player." — Tim, 2026-12-24

## 24. The radio plays through a break of the studio

Decided 2026-12-24 · Stands

Work on the graphics cards used to wait until nobody was listening. It does not wait any more. The station plays from the songs it has made, requests are kept for afterwards, and everything that needs no cards goes on. See [how a break works](system.md#when-the-studio-takes-a-break).

Left out: a list of several holders, because two jobs would want the same cards; a stop that throws a song away, because the gateway may go on with it; and any notice across the page.

> "no there is a library get a perfectly designed feature for maintenance that uses the library and whatever it can" — Tim, 2026-12-24

## 25. The new sea notes how fast its pictures appear

Decided 2026-12-25 · Stands

A phone that stutters should not need its owner to describe it. While the new sea is open, the page sends how long its pictures took, how large they were, the size of the screen and the name of the graphics chip, and for a stop the short names of the shaders that were being built, which stand for our own public text. It goes where [visits to the phone games](#23-every-visit-to-the-phone-games-is-recorded-without-names) go, under a new random number for every visit, so two visits cannot be joined. It sends no name, no song and nothing anybody typed. The page says so under "Looking around", and one tap there stops it on that device. Nothing leaves before that tap is within reach, so a visitor who never presses Listen sends nothing.

Since 2026-12-28 it also says when the parts of [a match in the sea](#28-a-match-in-the-sea-may-tell-more-than-the-sea-does) join it, when ten seconds of that are over, that they could not join or broke off, that their files did not come, or that a device draws too slowly to get them. Otherwise nobody could tell whether they make a phone stutter. It never says that a heart came or was left alone, that somebody plays, or that they turned the games off: that is what a person does, not how fast pictures come. Its silence can still make one guess. A report without a word about the match can mean that somebody turned the games off, and one in which the match joins late that they turned them on again. It can as well mean a television, a visit that ended before, or files that did not come. How fast they come during a match is in the recording of that match, for whoever agreed to it.

Left out: a number that stays with the device, which the games keep, because pace needs no history; and pictures of the screen.

## 26. Games open inside the sea, and a game is never copied into it

Decided 2026-12-25 · Stands

On trial at `/?sea=play`. The sea should lead into the games, and some play should happen in the sea itself. An opening shows a picture of the real game, and going in changes nothing on the screen but how much of it that picture fills. The real page starts under it once the sea has come to rest. Until 2026-12-27 the page itself ran behind a hole in the sea; then two living pictures shared one phone, and the sea had to be drawn twice, which was too much to give to everybody. The opening comes to the listener. When it waited where the sea had room, it stood 80 metres away and was in the picture about a tenth of the time. Play in the sea has no score to read: whoever meets the song's lights draws them along on a string, and the string bursts when the song lets go. It is seen from behind, because the sea's own lens films from the side, where nine lights in ten were out of the picture.

Left out: games drawn again as part of the sea, because each would then exist twice and be worse there; an opening for whoever only listens more often than every few minutes, or near a song's great moment, which belongs to the sea; a cut or a fade to a page of games, because the way in is the point; and games that start for whoever only watches.

> "The visual experience you can like navigate into a game which totally changes the scene. A more even more integrated way would be that the game is like actually in the scene or part of the scene somehow. Don't compromise significantly on anything to be able to do that" — Tim, 2026-12-25

## 27. A new thing for the sea is written as data, never as a shader

Decided 2026-12-25 · Stands

Creatures, places, effects and skins can be added to the new sea without a release of its engine, and a language model may write them. Each is [one file](../public/kit/peel.json): lines of plain arithmetic that give the form, the way of moving, the skin and the company, and fields that say where it lives, whom it goes with and how rare it is. [One reader](../public/sea/kit-words.js) turns the lines into numbers beside the page, and [one shader](../public/sea/kit-draw.js) draws every ingredient from those numbers. [The judge](../public/sea/kit-check.js) refuses what cannot be drawn, what the music does not move and what is a copy, and says what to change. The trial of the language was six things written in it by hand: three the sea already had and three that did not exist. None needed a way round it.

Left out: shader text from outside, because its cost and its end cannot be known before it runs and each one makes a phone wait; a tree of nodes, because it says the same as arithmetic at several times the length; and plain settings of forms we built, because a setting can only give what we thought of.

> "Maybe we can even make it easy in the future for LLMs to incrementally or dynamically generate new worlds or ingredients for worlds or visual effects or all kinds of things!" — Tim, 2026-12-25

## 28. A match in the sea may tell more than the sea does

Decided 2026-12-27 · Stands

A river match is played to the song that is heard, so its recording tells which song that was. On a listener's own station the song may have been made for them alone. There nothing is recorded before they tap "Record them", and turning recording off takes that yes back.

A recorded match carries the phone's number, as [every phone game](#23-every-visit-to-the-phone-games-is-recorded-without-names) does. So visits with a river match can be joined to each other, and the hour and the screen may join them to what [the sea notes](#25-the-new-sea-notes-how-fast-its-pictures-appear) of the same visit. For whoever plays there, this limits what decision 25 says about visits that cannot be joined. For whoever only listens it stands unchanged.

## 29. Somebody who does not want to play is left alone for good

Decided 2026-12-28 · Stands

The heart that invites to a match in the sea comes to everybody, so there must be an end to it. It comes five times at most to somebody who has never played: in their first song, then after one, three, seven and fifteen more. After the fifth it turns "Games in the sea" off by itself, in the settings where the listener finds it and can turn it on again. Whoever has begun a match even once is still invited, seldom at the worst.

With the switch off, and on a television, the radio is what it was before there was a match: nothing more is loaded, the sea is asked for nothing, and the phone keeps one word, that it is off.

Left out: a question on the screen, because asking somebody whether they want to be asked is one more interruption; and a rest that only grows longer, because it never ends.
