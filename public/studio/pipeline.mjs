// One ordered map drives both the diagram and the song ledger.
// Only aliases represent live telemetry. Other steps describe the architecture.
export const stages = [
  {id:'request', group:'Listen', name:'Request', makes:'Listener note',
    how:'A listener can name records, describe a feeling or ask for a change. Without a request the station programs freely.',
    trace:t=>[['Listener note',t.directive]]},
  {id:'read', group:'Listen', name:'Read', makes:'Sound palette', aliases:['interpreting'],
    how:'The director interprets the note once per tuning. On the live station it can check public references and credits. A private station can start from the musical tags and production notes of selected recordings. The listener’s words take priority. These clues describe the intended sound.',
    trace:t=>[['Musical reading',t.reading],['Reference credits',t.references?.map(r=>[r.artist,r.title].filter(Boolean).join(' — ')).join(' · ')]]},
  {id:'direct', group:'Listen', name:'Direct', makes:'One direction',
    how:'The programmer gives sounds quoted from the request a turn before optional combinations. A blend requested in every song stays together. In a private station, two sounds the listener explicitly asks to alternate can take turns for the full run. On a return it can keep the musical idea and change the arrangement.',
    trace:t=>[['Selected direction',t.route],['Vocal role',t.vocalRole]]},
  {id:'write', group:'Make', name:'Write', makes:'Edited song', aliases:['writing'],
    how:'The regular writer tries three hooks. One starts freely. Two explore a different motive or moment, if it fits. A second songwriter can suggest a stanza for a local vocal draft when enabled. The studio remembers recent ideas from this tuning. Each private station remembers its own completed songs. The writer can use a hook or start again. At its highest effort, the local writer sets aside about half the reply for the song itself. An editor checks the draft before recording. When a private station calls for different narrators, the studio can choose who has something at stake before writing. The editor reads the lyrics without seeing that choice and can point to lines that reveal the speaker.',
    trace:t=>[['Writer model',t.writerModel],['Lyric sketch',t.lyricSketch?.status==='offered' ?
      t.lyricSketch.model+' · '+t.lyricSketch.matched+' distinct lines also in the final lyrics' :
      t.lyricSketch ? 'Regular writer only · '+t.lyricSketch.status : null],['Written lyrics',t.lyrics]]},
  {id:'record', group:'Make', name:'Record', makes:'Raw take', aliases:['rendering','waiting'],

    how:'The music model turns lyrics and a caption into audio. Cover art can run in parallel, and the writer can prepare one extra draft even as the queue fills. That draft waits for an open slot before recording. These instructions describe intent. The performance may differ.',
    trace:t=>[['Vocal direction',t.vocalDirection],['Recording caption',t.caption]]},
  {id:'cover', group:'Make', name:'Cover art', makes:'Optional image', parallel:'record',
    how:'As recording starts, the illustrator gets a subject, palette and technique. Mastering starts on audio arrival without waiting for the image. Late artwork joins its own song, even after playback starts.',
    trace:t=>[['Art direction',[t.art?.subject,t.art?.style,t.art?.palette].filter(Boolean).join(' · ')]]},
  {id:'master', group:'Make', name:'Master', makes:'Final audio', aliases:['mastering'],
    how:'The studio sets gain and prepares the playback file while preserving shifts between quiet and loud passages. It checks duration, signal level and silence before accepting a master.',
    trace:()=>[]},
  {id:'time', group:'Make', name:'Time lyrics', makes:'Synced lines', aliases:['transcribing'],
    how:'After mastering, the studio transcribes six seconds at a time, with two clips in flight. Qwen listens first, with a backup if it fails. Line times within each clip are approximate. A slow phrase can span adjacent clips when nearly all the words agree. It follows the words in order so each return of a chorus can light up at its own time. For Persian songs, a confirmed phrase lets the studio check longer lines for spelling and spacing differences. Dim lines give reading context. Only matched lines get a live highlight.',
    trace:t=>[['Line timing',t.timings?.length ? t.timings.filter(l=>l.measured).length+' of '+t.timings.length+' lines matched' : /^\[instrumental\]$/i.test(t.lyrics?.trim())?'Instrumental':null],
      ['Persian phrase matches',t.timings?.filter(l=>l.match==='persian-phrase').length || null],
      ['Original transcription',timingReport(t.timingStats)],
      ['Later repair',t.repairStats ? t.repairStats.added+' lines added · '+timingReport(t.repairStats) : null]]},
  {id:'pulse', group:'Make', name:'Find the beat', makes:'Optional beat map', parallel:'master',
    how:'After the master is ready, the station asks the beat finder for beats and bar starts. Older recordings are checked in the background. Playback never waits for a beat map.',
    trace:()=>[]},
  {id:'queue', group:'Air', name:'Queue', makes:'Play order',
    how:'Fresh songs go first. The studio fills gaps with archive backups, weighing encore votes, tuning and recent airplay.',
    trace:(t,p)=>[['In queue',p.index>0?(t.reserve?'Archive backup':'Fresh')+' · position '+p.index:null]]},
  {id:'broadcast', group:'Air', name:'Broadcast', makes:'Shared clock',
    how:'Listeners share one playhead. After 90 seconds without listeners the clock holds. Viewing this page keeps the station asleep if nobody is listening.',
    trace:(t,p)=>[['Airplay',p.index===0?(t.firstAir===true?'On air · first play':t.firstAir===false?'On air · repeat':'On air'):p.index>0?'Up in '+p.index:p.recent?'Recently played':null]]}
];

export const states = {idle:'The queue is full.',paused:'Waiting for listeners.',starting:'Choosing the next song.',retrying:'Trying again.',resting:'The studio is taking a break.'};

// Commit IDs identify changes. Studio fingerprints identify audio producers and cannot be sorted.
function timingReport(stats) {
  if (!stats?.primary) return null;
  return [stats.primaryWindows+' clips from '+stats.primary, stats.fallbackWindows+' from backup',
    stats.failedWindows+' missing', (stats.elapsedMs/1000).toFixed(1)+'s'].join(' · ');
}

export const notes = [
  ['Air','A break for the studio','When the studio rests, the station plays on from every public recording, and a song that aired lately waits its turn. Requests are kept and made afterwards, in order.'],
  ['Writing','Room for the song','The local writer could run out of room halfway through a song. At its highest effort it now limits planning when reading the request, writing the song and checking the words.'],
  ['Writing','The regular writer','The station now starts with the optional lyric sketch off. Older recordings keep their original writing credits.'],
  ['The sea','Swimming with the beat','The station saves a beat map against the finished master when it can find one. Nothing changes in the recording itself.'],
  ['Writing','Hosted shifts','During a hosted shift, the public writer uses OpenRouter with zero data retention required. Private stations keep using the local gateway.'],
  ['Artwork','Audio first','A slow cover no longer delays the next song.'],
  ['Studio capacity','Shared recorder','Recordings take turns. The writer, artwork and finishing work can continue while the recorder is busy.'],
  ['Tuning','More like this','Select recordings in a private room. The studio carries musical cues into the next request, leaving the original stories behind. A new note can change the sound.'],
  ['Writing','Through different eyes','When a listener asks for a new perspective in every song, the studio asks what this person can change. If the draft repeats the last point of view, the editor can ask for a new speaker and hook together.'],
  ['Writing','Taking turns','A private station can alternate two requested sounds even when the instruction names both in one phrase. Only completed songs advance the order. If the listener asks for a different witness each time, the editor checks the sung words against the earlier stories.'],
  ['Writing','Private station memory','When a sound comes around again, the writer can see the last arrangement and the ideas from earlier songs in this tuning. Rejected takes never enter that history.'],
  ['Rotation 02','First turns','Requested alternatives play before optional variations and crossovers.'],
  ['Range 01','A second songwriter','An optional lyric specialist drafts alongside the pitch session. The song trace shows exact line matches after editing.'],
  ['c3c0bb7','A different reason to sing','The studio remembers recent song ideas and tries different points of view before writing.'],
  ['86c2b69','Holding a slow line','Long sung phrases can continue across adjacent audio clips.'],
  ['42f8f99','Reading Persian lyrics','Longer phrases can survive spacing and spelling differences using the same audio clips.'],
  ['8a07fa9','Keeping a draft ready','The writer can work ahead while the last recording slot fills.'],
  ['6a378d6','Following the words','A second recognizer can cover failed clips. Repairs keep existing highlights in place.'],
  ['987f392','Reading along','The player shows surrounding lyrics in softer type. Only confirmed lines light up.'],
  ['99e4008','Returning to a sound','The writer can revisit an idea without inheriting the last arrangement.'],
  ['af4ca08','Directing the voice','Songs can carry their own vocal direction, from tone to phrasing.'],
  ['23e0da4','Keeping the quiet','Mastering preserves quiet entrances and returns.']
];

// Repeated written lines are a useful way to audition a return. An alignment
// locates words approximately. It cannot verify a melody or a missing vocal.
export function returns(lines=[]) {
  const groups = new Map();
  for (const line of lines || []) {
    const text = line.text?.trim();
    if (!text) continue;
    const key = text.normalize('NFC').toLowerCase().replace(/\s+/gu,' ');
    if (!groups.has(key)) groups.set(key,{text,starts:[]});
    groups.get(key).starts.push(line.measured && Number.isFinite(line.start) && line.start>=0 ? line.start : null);
  }
  return [...groups.values()].filter(g=>g.starts.length>1);
}
