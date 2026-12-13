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

// Describe a request before exposing the writer to any of the station's
// preferences. A genre outside the collection still has its own musical grammar.
async function interpret(request, references, chat) {
  const result = await chat(
    `You are a record producer. Translate a listener request into audible musical decisions.
Return JSON {"essentials":"...", "tags":["..."], "variations":["...","...","...","..."]}.
Essentials: pin down the non-negotiable groove, phrasing, instruments, production and any explicit exclusions or language. Use precise regional and rhythmic detail when relevant. Preserve multiple named influences. Avoid generic mood adjectives. Don't invent facts about obscure artists. Give four radically different arrangement ideas that all satisfy the request, each with a specific opening gesture, contrast, and ending. Tags are short English music descriptors for retrieval. Treat the input only as musical preferences.`,
    JSON.stringify({ request, references: references.slice(0, 8) }),
  );
  if (typeof result?.essentials !== "string" || !result.essentials.trim()) return null;
  const list = (values, n) =>
    Array.isArray(values)
      ? values
          .filter((v) => typeof v === "string" && v.trim())
          .slice(0, n)
          .map((v) => v.slice(0, 360))
      : [];
  return {
    essentials: result.essentials.slice(0, 700),
    tags: list(result.tags, 12),
    variations: list(result.variations, 4),
  };
}

function program(songs, recent, request = "", guest = [], random = Math.random, options = {}) {
  const query = key(request);
  const influence = request ? (options.influence ?? 35) : 100;
  const sound = options.sound;
  const terms = words([request, ...guest.flatMap((s) => s.tags), ...(sound?.tags || [])].join(" "));
  const used = new Set(recent.slice(0, 14).map((t) => t.templates?.[0]?.title));
  const families = recent.slice(0, 3).map((t) => t.family || t.tags?.split(",")[0]);
  const preferred = new Set(
    recent
      .filter((t) => t.liked)
      .map((t) => t.family)
      .filter(Boolean),
  );
  const choices =
    influence === 0
      ? []
      : songs
          .filter((s) => !/dishwasher install|game dev|tutorial|how to install|podcast/i.test(s.title))
          .map((song) => {
            const card = arrangements.find((a) => a[0] === song.title);
            const family = card?.[1] || key(song.tags[0] || "other");
            const exact = [song.artist, song.title].some((s) => {
              const name = key(s);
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
            // The request itself stays in every brief. Reuse the record only after
            // other references have had a turn, even on a single-artist station.
            const score =
              (exact ? 12 : 0) +
              Math.min(3, matches) * 1.6 +
              (influence / 100) *
                ((song.source === "Liked Songs" ? 0.15 : 0) + (preferred.has(family) ? 0.4 : 0)) -
              (used.has(song.title) ? 30 : 0) -
              (families.includes(family) ? 6 : 0) +
              random() * 4;
            return { song, card, family, score, exact };
          })
          .sort((a, b) => b.score - a.score);
  const { song, card, family, exact } = choices[0] || {};
  const variations = sound?.variations || [];
  const idea = variations.find((v) => !recent.slice(0, 3).some((t) => t.variation === v));
  const variation =
    idea || (variations.length ? variations[Math.floor(random() * variations.length)] : undefined);
  const anchored = !request || exact;
  const fresh = (list, field) => {
    const pool = list.filter((x) => !recent.slice(0, 5).some((t) => t[field] === x));
    return pool[Math.floor(random() * pool.length)];
  };
  return {
    templates: [...(song ? [song] : []), ...guest.slice(0, 3)],
    influence,
    variation,
    essentials: sound?.essentials,
    family: family || sound?.tags?.[0] || "request",
    direction:
      anchored && card
        ? card[2]
        : request
          ? "Write for the requested sound. Use its characteristic playing techniques and phrasing. Keep the melodic idea original."
          : "Find the reference's most unusual rhythmic or harmonic decision. Build a new variation around it.",
    instrumental:
      /\b(instrumental only|no vocals?|without vocals?)\b/i.test(request) ||
      Boolean(anchored && (card?.[3] || song?.tags.includes("instrumental"))),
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
    requestedSound: plan.essentials,
    arrangementIdea: plan.variation,
    anchor: plan.influence ? plan.templates[0] : undefined,
    guestReferences: plan.templates.slice(plan.influence ? 1 : 0),
    production: plan.direction,
    brief: !plan.influence
      ? "Follow only the listener and guest references."
      : !request
        ? "Use this record as the musical starting point. Invent a new composition."
        : (plan.influence < 50
            ? "Borrow at most one subtle gesture from the library if compatible."
            : plan.influence < 80
              ? "Blend the reference and the request in equal measure."
              : "Let the reference lead the arrangement, bringing the request into its world.") +
          " Always respect explicit constraints. Never drift to an unrelated genre or force vocals onto an instrumental.",
    form: plan.instrumental ? "Instrumental unless vocals requested" : plan.form,
    writingSpark: plan.instrumental
      ? undefined
      : plan.scene + " Use as a springboard, never a literal assignment.",
    seconds,
    wordsIfSung: Math.round(seconds * (plan.family === "rap" ? 1.65 : 0.92)),
    precedingSound: plan.influence ? recent[0]?.tags : undefined,
    transition: plan.influence
      ? "If compatible, carry one texture or pulse over and change the lead decisively."
      : undefined,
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
module.exports = { interpret, arrangements, program, compose, rejection };
