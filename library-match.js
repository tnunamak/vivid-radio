const { soundSeed } = require("./sound-seed");
const STOP_WORDS = new Set(["the","and","with","over","into","from","that","this","song","music","only","more","like","very"]);
function metaWords(value) {
  const text = Array.isArray(value) ? value.join(" ")
    : String(value || "");
  return new Set(text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w)));
}
function overlap(a, b) {
  let hits = 0;
  for (const w of a) if (b.has(w)) hits++;
  return hits;
}
// An exact loop is the same caption and tag set airing again, whatever the id.
function metaSignature(meta) {
  if (!meta) return null;
  const caption = String(meta.caption || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const tags = [...metaWords(meta.tags)].sort().join(" ");
  return caption ? caption + "|" + tags : null; // tags alone are not an exact loop
}
// The same arrangement described in almost the same words.
function alike(a, b) {
  const x = metaWords(a?.caption), y = metaWords(b?.caption);
  if (x.size < 6 || y.size < 6) return false;
  const common = overlap(x, y);
  return common / (x.size + y.size - common) >= .82;
}
function tuningScore(meta, profile) {
  if (!meta || !profile) return 0;
  let score = 0;
  if (profile.at && meta.tuningAt === profile.at) score += 100;
  else if (String(meta.directive || "").toLowerCase().trim() === profile.text) score += 60;
  else score += Math.min(16, 4 * overlap(metaWords(meta.directive), profile.tagWords));
  if (meta.family && profile.families.has(meta.family)) score += 20;
  if (meta.referenceFamily && profile.families.has(meta.referenceFamily)) score += 20;
  score += Math.min(40, 10 * overlap(metaWords(meta.tags), profile.tagWords));
  score += Math.min(24, 4 * overlap(metaWords(meta.caption), profile.captionWords));
  return score;
}

// How alike two recordings sound: the styles, instruments and feel they share,
// where a rare one says more than a common one. In the library measured on
// 2026-12-22, half of all pairs score under .1 and close relatives score over .5.
const describe = track => soundSeed([track])?.examples[0].sounds || [];
function likeness(rows) {
  const counts = new Map();
  for (const row of rows) for (const sound of row.sounds) counts.set(sound,(counts.get(sound)||0)+1);
  const weight = sound => (.1 + Math.log((rows.length+1)/((counts.get(sound)||0)+1)))**2;
  const size = sounds => sounds.reduce((sum,sound)=>sum+weight(sound),0);
  for (const row of rows) row.size = size(row.sounds);
  return (sounds,row) => size(sounds.filter(sound=>row.sounds.includes(sound)))/Math.sqrt(size(sounds)*row.size || 1);
}

// Reserve uses its original overlap. Personal stations require coverage of the
// requested sound, not merely the presence of one globally common word.
const filler = new Set(["feel","want","some","something","for","vibe","vibes","mix","please","make","play","hear","give","need","would","could","can","get"]);
const words = value => new Set([...metaWords(value)].filter(word => !filler.has(word)));
const norm = value => String(value || "").toLowerCase().normalize("NFKD")
  .replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const creditRows = track => [track.templates, track.references]
  .flatMap(rows => Array.isArray(rows) ? rows : []).filter(Boolean);

function indexLibrary(tracks) {
  const counts = new Map(), artists = new Map();
  const rows = tracks.map(track => {
    const weights = new Map();
    const add = (value, weight) => {
      for (const word of words(value)) weights.set(word,Math.max(weight,weights.get(word) || 0));
    };
    for (const credit of creditRows(track)) {
      add([credit.artist,credit.title],4);
      const artist = norm(credit.artist);
      if (artist) artists.set(artist,words(artist));
    }
    add(track.tags,3); add(track.family,3); add(track.directive,2.5);
    add(track.referenceFamily,2); add(track.caption,1); add(track.reading,1);
    for (const word of weights.keys()) counts.set(word,(counts.get(word) || 0)+1);
    return {track,weights,sounds:describe(track),signature:metaSignature(track),artists:new Set(creditRows(track).map(c=>norm(c.artist)))};
  });
  const similar = likeness(rows);
  const idf = word => 1 + Math.log((rows.length+1)/((counts.get(word)||0)+1));
  function query(value) {
    const normalized = norm(value);
    const tokens = words(normalized);
    // A deliberately named group of artists is an OR over whole credit
    // phrases, not a bag of names that each song must partially satisfy.
    const named = [...artists].filter(([phrase,tokens]) => tokens.size && (" "+normalized+" ").includes(" "+phrase+" "))
      .map(([phrase])=>phrase).sort((a,b)=>b.length-a.length)
      .filter((phrase,i,all)=>!all.slice(0,i).some(other=>(" "+other+" ").includes(" "+phrase+" ")));
    const remainder = words(named.reduce((rest,phrase)=>rest.replaceAll(" "+phrase+" "," "), " "+normalized+" "));
    return {tokens,named,remainder};
  }
  function coverage(weights,tokens) {
    let hits=0, available=0;
    for (const token of tokens) {
      const weight=idf(token);
      available+=4*weight;
      hits+=(weights.get(token)||0)*weight;
    }
    return available ? hits/available : 0;
  }
  // wide: every recording, nearest first, instead of only those that suit.
  return ({text,seed,sound},wide) => {
    const {tokens,named,remainder}=query(text);
    // A saved station comes from a file, so its cues may be damaged.
    const cues = (Array.isArray(seed?.examples) ? seed.examples : []).map(example=>
      [...new Set(Array.isArray(example?.sounds) ? example.sounds.filter(sound=>typeof sound==="string") : [])]);
    const description = words([sound?.tags,sound?.essentials,sound?.influences,sound?.emotionalAim]);
    const intended = describe({tags:sound?.tags,caption:[sound?.essentials].flat().filter(Boolean).join(". ")});
    return rows.flatMap(row=>{
      const wordsScore = named.length
        ? (named.some(artist=>row.artists.has(artist)) ? (remainder.size ? .75+.25*coverage(row.weights,remainder) : 1) : 0)
        : coverage(row.weights,tokens);
      // A chosen song always has relatives to play beside it. Words may ask for
      // something the library lacks, so a song must come closer to stand in, and
      // one or two sounds are too little to go on.
      const seedScore = Math.max(0,...cues.map(sounds=>similar(sounds,row)));
      const soundScore = Math.max(coverage(row.weights,description),intended.length >= 3 ? similar(intended,row) : 0);
      const score = Math.max(wordsScore >= .4 ? wordsScore : 0,
        soundScore >= .45 ? soundScore : 0, seedScore >= .3 ? seedScore : 0);
      if (wide) return [{track:row.track,score:Math.max(wordsScore,soundScore,seedScore),signature:row.signature}];
      return score ? [{track:row.track,score,signature:row.signature}] : [];
    }).sort((a,b)=>b.score-a.score || a.track.id.localeCompare(b.track.id));
  };
}

module.exports={metaWords,metaSignature,alike,tuningScore,indexLibrary};
