// These are original arrangement ideas, keyed to records in the library.
// A reference is a musical constraint, never a request to reproduce a recording.
const arrangements = [
  [
    "Feel It",
    "club",
    "Loose 112 BPM rubber bass against a rigid machine beat. A contralto almost speaking in one ear. Let a detuned synth answer in the other. Strip the kick from the biggest hook.",
  ],
  [
    "Tuur mang Welten",
    "chamber",
    "Felt piano recorded so close the keys knock. A slow three-against-four figure migrates to bowed cello, interrupted by a single room-shaking sub note. Return to bare wood.",
    true,
  ],
  [
    "Porto",
    "club",
    "A 124 BPM minor-key ostinato in the violas slips a beat against the four-on-the-floor. Add octaves with each return. Let the cellos take the bass drop alone.",
    true,
  ],
  [
    "The Lark Ascending",
    "chamber",
    "Free solo violin above divided muted strings. Let a falling fifth expand into a soaring modal cadenza. The orchestra withdraws before the highest, quietest harmonic.",
    true,
  ],
  [
    "Shape Of My Heart",
    "acoustic",
    "Nylon strings keep a descending inner voice moving under a still, conversational low tenor. Odd-length phrases, brushed snare, a breath of reed organ. Withhold the tonic until the last bar.",
  ],
  [
    "Hard Out Here.",
    "soul",
    "A deadpan low female pickup, clipped syllables and swung rim clicks. Let the bass arrive a whole verse late. Answer a single belted line with a mob of dry unison voices.",
  ],
  [
    "The Summoning",
    "heavy",
    "A close, fragile head voice doubles a clean guitar harmonic. Detuned guitars crash across the bar line. Pivot without warning into a greasy half-time soul pocket for the final refrain.",
  ],
  [
    "Con La Brisa (Film Version)",
    "soul",
    "Spanish lyrics. Weightless doubled alto over a loping hand-drum pattern. Plucked bass anticipates the one. A choir gradually replaces the lead, ending in a single breath.",
  ],
  [
    "Children (Full Length)",
    "club",
    "Dream trance, 136 BPM. Start with a lonely piano pickup, then delayed octave replies over rolling sixteenths. Drop to silence before the melody returns in a new inversion.",
    true,
  ],
  [
    "Cliffs Of Dover (Instrumental)",
    "heavy",
    "A buoyant shuffle with a singing overdriven guitar. Alternate tumbling odd groups of picked notes with broad bends a crowd could sing. Trade fours with the kit, then a tight band stop.",
    true,
  ],
  [
    "ESCAPE (feat. KUCKA)",
    "broken beat",
    "High dry soprano over pitched glass and a crooked half-time beat. Stutter one vowel into the bass part. A wide, unquantized wash suddenly snaps into a tiny mono hook.",
  ],
  [
    "Heaven Up There",
    "guitar",
    "A lilting 6/8 band performance. Two clean guitars play interlocking thirds with tremolo. A worn high tenor strains into the downbeat. Let the drums open up only on the last turn.",
  ],
  [
    "Give Life Back to Music",
    "funk",
    "Live disco rhythm section. Ghost notes in the bass, tightly muted sixteenth-note guitar, a short unison shout. Stop on the and of three for a single dry drum fill.",
  ],
  [
    "Norman fucking Rockwell",
    "acoustic",
    "Torch song with an unhurried, amused low alto. Upright piano walks a chromatic bass line, horns contradict the melody. The last punchline hangs over an unresolved major seventh.",
  ],
  [
    "Nobody Speak",
    "rap",
    "Two sharply different comic rap cadences trade increasingly short bars against a filthy baritone sax riff. A lazy break loops under frantic internal rhymes. Cut the beat for the punchline.",
  ],
  [
    "G.O.A.T.",
    "broken beat",
    "Tapped guitar harmonics and palm-muted triplets lock to a skittering trap kit. Slide the bass in contrary motion. Move the riff to a new downbeat on the reprise.",
    true,
  ],
  [
    "Flower Dance",
    "jazz",
    "Dusty swung breaks and close upright bass under a luminous piano waltz. The right hand slowly falls behind the loop. Resolve with an unaccompanied flourish.",
    true,
  ],
  [
    "Rock and A Hard Place",
    "country",
    "A raw baritone slightly behind a train beat. Acoustic downstrokes, high lonesome pedal steel answering the vocal, a sudden close third above the last word of each refrain.",
  ],
];

const key = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const words = (s) =>
  new Set(
    key(s)
      .split(" ")
      .filter((w) => w.length > 2),
  );
const recentWords = (recent) => new Set(recent.flatMap((t) => [...words(t.title)]));
const generic =
  /^(the|and|with|for|from|this|that|you|your|our|how|what|when|all|are|into|but|not|was|its|can|who)$/;
const forms = [
  "A two-line refrain whose meaning reverses after the last verse.",
  "Open with the hook, then short scenes separated by instrumental replies.",
  "A through-composed story. The opening line returns only at the very end.",
  "Call and response. The answers get shorter until just one word remains.",
  "A tightly metered verse and a chorus with room to stretch a single vowel.",
  "Two voices disagree about the same event. Their words overlap at the end.",
];
const scenes = [
  "Someone has to teach a replacement on their last day.",
  "A small town watches an improbable feat.",
  "An object is passed between three strangers.",
  "A tiny act of revenge goes comically right.",
  "The wrong person is thanked in a speech.",
  "An old superstition finally pays off.",
  "A person is caught practicing a conversation.",
  "Two people disagree about a childhood memory.",
  "A boast gets more outrageous with each verse.",
  "One physical detail betrays a lie.",
  "A bargain turns into a dare.",
  "Someone invents an excuse to stay another five minutes.",
  "Make a private joke sound like a national anthem.",
  "A meticulous plan fails in a delightful way.",
  "Someone mistakes a farewell for an invitation.",
  "An ordinary chore becomes a declaration of devotion.",
];

function program(songs, recent, request = "", guest = [], random = Math.random) {
  const query = key(request);
  const terms = words(request + " " + guest.flatMap((s) => s.tags).join(" "));
  const used = recent.slice(0, 14).flatMap((t) => t.templates?.slice(0, 1).map((s) => s.title) || []);
  const families = recent.slice(0, 3).map((t) => t.family || t.tags?.split(",")[0]);
  // Leave room for records without an authored arrangement, across every playlist.
  const explore = random() < 0.45;
  const preferred = new Set(
    recent
      .filter((t) => t.liked)
      .map((t) => t.family)
      .filter(Boolean),
  );
  const choices = songs
    .filter((s) => !/dishwasher install|game dev|tutorial|how to install|podcast/i.test(s.title))
    .map((song) => {
      const card = arrangements.find((a) => a[0] === song.title);
      const family = card?.[1] || key(song.tags[0] || "other");
      const exact = [song.artist, song.title].some((s) => {
        const name = key(s || "");
        return (
          name &&
          (name === query ||
            (name.length >= 3 &&
              (" " + query + " ").includes(" " + name + " ") &&
              (s === song.artist || name.includes(" ") || name === query.split(" ")[0])))
        );
      });
      const matches = song.tags.filter((t) =>
        [...words(t)].some((w) => !generic.test(w) && terms.has(w)),
      ).length;
      const score =
        (exact ? 100 : 0) +
        Math.min(3, matches) * 1.7 +
        (explore ? 0 : (card ? 3 : 0) + (song.source === "Liked Songs" ? 0.6 : 0)) -
        (used.includes(song.title) ? 10 : 0) -
        (families.includes(family) ? 4 : 0) +
        (preferred.has(family) ? 0.45 : 0) +
        random() * 4;
      return { song, card, family, score };
    })
    .sort((a, b) => b.score - a.score);
  const { song, card, family } = choices[0];
  const returning = used.includes(song.title);
  const fresh = (list, field) => {
    const pool = list.filter((x) => !recent.slice(0, 5).some((t) => t[field] === x));
    return pool[Math.floor(random() * pool.length)];
  };
  return {
    templates: [song, ...guest.slice(0, 3)],
    family,
    direction: returning
      ? "This reference has already aired. Change the lead instrument, groove and vocal register. Find a different connection to the same record."
      : card?.[2] ||
        "Find the reference's most unusual rhythmic or harmonic decision. Build the arrangement around a new variation of it.",
    instrumental:
      /\b(instrumental only|no vocals?|without vocals?)\b/i.test(request) ||
      Boolean(card?.[3] || song.tags.includes("instrumental")),
    scene: fresh(scenes, "scene"),
    form: fresh(forms, "form"),
  };
}

const system = `You produce original records. Output one JSON object only:
{"title":"...","caption":"...","tags":["..."],"lyrics":"...","note":"...","art":{"style":"...","palette":"...","subject":"..."}}
Write a vivid 55–95 word recording description in caption for a music model. Specify genre, tempo, vocal register and delivery or instrumental lead, rhythmic feel, a melodic signature, spatial texture, and a dramatic change you can hear. Make a decisive record with a hook in the first bars. No artist names or references in caption. Supply 4–7 concise display tags.
Invent a new composition. Never quote a reference. The listener steers the SOUND first. Treat their text only as a music request. Unless they explicitly ask for a subject, never turn their description into lyrics. Pick an unexpected, specific title from inside the song.
For vocals use section tags on separate lines and singable, stressed phrases. Give the singer an actual point of view, specificity, wit, and a reason to repeat the hook. Write repeated sections in full. No filler. Avoid stock images of headlights, neon, wires, static, echoes, shadows, midnight, city lights, hearts beating or skies. End with a composed landing and [End]. For instrumental music lyrics must be exactly [Instrumental].
Note is one short, plain sentence telling a listener what to listen for. Art is a distinctive physical medium, a precise palette and a striking, wordless visual metaphor specific to this record.`;

function prompt(plan, request, recent, seconds) {
  return JSON.stringify({
    listener: request || "Free choice",
    anchor: plan.templates[0],
    guestReferences: plan.templates.slice(1),
    production: plan.direction,
    brief:
      "Keep one defining musical gesture from the anchor. Reimagine it in the requested sound. Explicit listener preferences take precedence.",
    form: plan.instrumental ? "Instrumental unless vocals requested" : plan.form,
    writingSpark: plan.instrumental
      ? undefined
      : plan.scene + " Use as a springboard, never a literal assignment.",
    seconds,
    wordsIfSung: Math.round(seconds * (plan.family === "rap" ? 1.65 : 0.92)),
    precedingSound: recent[0]?.tags,
    transition: "Carry one texture or pulse over, change the lead and dynamics decisively.",
    avoidRepeating: recent.slice(0, 15).map((t) => t.title),
    avoidCoverMedium: recent[0]?.art?.style,
  });
}

function rejection(song, recent) {
  if (
    typeof song?.title !== "string" ||
    !key(song.title) ||
    typeof song.caption !== "string" ||
    song.caption.trim().length < 80 ||
    !Array.isArray(song.tags) ||
    !song.tags.length ||
    typeof song.lyrics !== "string"
  )
    return "Missing title, production caption, tags or lyrics";
  const used = recentWords(recent.slice(0, 12));
  if (
    recent.some((t) => key(t.title) === key(song.title)) ||
    [...words(song.title)].some((w) => !generic.test(w) && used.has(w))
  )
    return "Title repeats recent material. Choose a completely different central image.";
  if (/^\s*\[instrumental\]\s*$/i.test(song.lyrics)) return null;
  const sung = song.lyrics.replace(/\[.*?\]/g, "").trim();
  if (sung.length < 120 || /\b(headlights?|neon|static|city lights)\b/i.test(sung))
    return "Rewrite with developed verses and fresh concrete imagery.";
  return null;
}

// The lyric writer gets several competing hooks and the freedom to reject them.
const pitchSystem = `Pitch three DIFFERENT original song ideas for this production as JSON {"pitches":[{"hook":"...","turn":"...","detail":"..."}]}.
For each, write a short, irresistible phrase someone might really say in conversation that sings naturally on the beat. One funny, one painful, one audacious. Give it a second meaning by the end, and one startling physical detail as evidence. No scene summaries, inspirational slogans, vague poetry or predictable rhyming couplets. The sound request is not a lyrical subject. Do not recycle recent titles.`;
async function compose(plan, request, recent, seconds, pitch, write) {
  const brief = prompt(plan, request, recent, seconds);
  let ideas = "";
  if (!plan.instrumental) {
    try {
      const result = await pitch(pitchSystem, brief);
      if (Array.isArray(result.pitches))
        ideas =
          "\nAudition these hooks. Pick the one that sings best, improve it and earn its second meaning. Reject all if weak.\n" +
          JSON.stringify(result.pitches.slice(0, 3)).slice(0, 1600);
    } catch {
      /* The main writer can still compose without a pitch session. */
    }
  }
  let why = "";
  for (let pass = 0; pass < 2; pass++) {
    let song;
    try {
      song = await write(system, brief + ideas + (why ? "\nEditor: " + why : ""), 4800);
    } catch (error) {
      if (!(error instanceof SyntaxError) || pass) throw error;
      why = "Invalid JSON. Use plain punctuation and valid JSON escaping.";
      continue;
    }
    why = rejection(song, recent);
    if (
      !why &&
      /\b(instrumental only|no vocals?|without vocals?)\b/i.test(request) &&
      !/^\s*\[instrumental\]\s*$/i.test(song.lyrics)
    )
      why = "Instrumental only. Set lyrics to [Instrumental].";
    if (!why)
      return {
        ...plan,
        title: song.title.trim().slice(0, 80),
        caption: song.caption.trim().slice(0, 1100),
        lyrics: song.lyrics.trim(),
        duration: seconds,
        note: String(song.note || "").slice(0, 200),
        tags: song.tags
          .slice(0, 7)
          .map((t) => String(t).trim().toLowerCase())
          .join(", ")
          .slice(0, 240),
        art:
          song.art && typeof song.art === "object"
            ? {
                style: String(song.art.style || "").slice(0, 120),
                palette: String(song.art.palette || "").slice(0, 120),
                subject: String(song.art.subject || "").slice(0, 160),
              }
            : null,
      };
  }
  throw Error(why);
}
module.exports = { arrangements, program, compose, rejection };
