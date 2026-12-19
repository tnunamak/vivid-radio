// A reference is a sound prompt, never a transcript or a substitute request.
// The recording caption may include a quoted hook, a title or stage directions.
// Only emit known musical descriptors and a stated tempo. Match longer phrases
// first so a slow jam and a slow song needn't have the same identity.
const terms = `
slow jam|contemporary r&b|r&b|neo soul|soul|gospel|blues|folk|indie folk|americana|country|bluegrass|singer songwriter
rock|hard rock|indie rock|punk|post punk|metal|shoegaze|grunge|alternative rock|psychedelic rock|garage rock|dream pop|indie pop|synth pop|pop|k pop|j pop|city pop
hip hop|rap|trap|drill|boom bap|funk|electro funk|disco|boogie|jazz|bebop|swing|fusion|bossa nova|samba|salsa|bolero|cumbia|tango|bachata
electronic|electronica|house|deep house|organic house|techno|melodic techno|electro|drum and bass|breakbeat|broken beat|garage|dubstep|ambient|trance|idm|downtempo|trip hop|lo fi
afrobeat|afrobeats|amapiano|highlife|reggae|reggaeton|dancehall|dub|ska|flamenco|qawwali|ghazal|hindustani|carnatic|classical|opera|orchestral|baroque|chamber music|ballad
piano|upright piano|electric piano|rhodes|organ|synth|synthesizer|pad|arpeggio|arpeggiator|acoustic guitar|electric guitar|guitar|pedal steel|banjo|mandolin|harp|sitar|oud|kora
bass|synth bass|upright bass|bass guitar|bassline|sub bass|drums|kick|brushes|snare|handclaps|drum machine|percussion|tabla|congas|shaker|brass|trumpet|saxophone|sax|flute|oboe|clarinet|violin|fiddle|cello|strings
four on the floor|half time|shuffle|backbeat|waltz|syncopated|swung|polyrhythm|galloping|fast tempo|mid tempo|slow tempo|staccato|legato|fingerpicked|pizzicato|strummed|plucked|distorted|reverb|acoustic|electric
wordless|instrumental|falsetto|alto|baritone|tenor|soprano|choir|choral|duet|spoken word|whispered|chant|call and response|harmony|a cappella|male vocal|female vocal
atmospheric|sparse|minimal|lush|percussive|hypnotic|ethereal|melancholic|anthemic|meditative|driving|euphoric|intimate
`.trim().split(/[|\n]/);
const vocabulary = new Set(terms);
const width = Math.max(...terms.map(term => term.split(" ").length));

function describe({tags, family, caption}) {
  const sounds = new Set();
  let bpm;
  const fields = [family, ...(Array.isArray(tags) ? tags.slice(0,12) : [tags]), caption];
  for (const field of fields) {
    if (typeof field !== "string") continue;
    for (const clause of field.slice(0,1600).toLowerCase().split(/[.,;:!?\n]/)) {
      const words = clause.replace(/r\s*&\s*b/g, "r&b").replace(/[^\p{L}\p{N}&]+/gu," ").trim().split(" ");
      for (let i = 0; i < words.length; i++) {
        if (/^(no|not|without|avoid|exclude|never|except|instead|don|omit)$/.test(words[i])) break;
        const tempo = words[i].match(/^(\d{2,3})(bpm)?$/);
        if (tempo && (tempo[2] || words[i+1]==="bpm") && +tempo[1]>=40 && +tempo[1]<=240)
          bpm ??= +tempo[1];
        for (let n = Math.min(width, words.length-i); n > 0; n--) {
          const phrase = words.slice(i,i+n).join(" ");
          const term = vocabulary.has(phrase) ? phrase : phrase.replace(/s$/,"");
          if (!vocabulary.has(term)) continue;
          sounds.add(term);
          i += n-1;
          break;
        }
      }
    }
  }
  if (!sounds.size && !bpm) return null;
  return {sounds:[...sounds].slice(0,10), ...(bpm ? {bpm} : {})};
}

// Keep real combinations intact. Cover frequent traits first, then traits
// missing from the examples already chosen. A playlist is not one giant chord.
function soundSeed(recordings) {
  const rows = recordings.map(describe);
  if (!rows.length || rows.some(row => !row)) return null;
  const remaining = new Map();
  const features = rows.map(row => row.bpm ? [...row.sounds, row.bpm] : row.sounds);
  for (const traits of features)
    for (const trait of traits) remaining.set(trait, (remaining.get(trait) || 0) + 1);
  const examples = [];
  while (remaining.size && examples.length < 6) {
    const weights = features.map(row => row.reduce((s,x) => s + (remaining.get(x) || 0),0));
    const i = weights.indexOf(Math.max(...weights));
    examples.push(rows[i]);
    for (const trait of features[i]) remaining.delete(trait);
  }
  return {recordings:rows.length, examples};
}

module.exports = {soundSeed};
