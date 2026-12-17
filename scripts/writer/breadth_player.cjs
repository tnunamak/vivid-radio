// Create a private, self-contained listening room. No data leaves the browser.
const fs = require('node:fs');
const path = require('node:path');
const {prepare,hash,evidence} = require('../eval/audio.cjs');
const root = path.resolve(process.argv[2], 'breadth-01');
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const arms = ['base','first','repeat','fresh'];
const report = [];
const sessions = [0,12,24].map((i,j) => {
  const sources = arms.map(arm => {
    const prefix = path.join(root,'takes',i+'-'+arm);
    const spec = read(prefix+'.json');
    if (spec.arm!==arm || !spec.request) throw Error('Missing take '+prefix);
    const file = prefix+'.flac';
    const stamp = read(prefix+'.receipt');
    const transcript = read(prefix+'.asr');
    const draft = JSON.parse(fs.readFileSync(path.join(root,'drafts',arm+'.jsonl'),'utf8').split('\n')[i]);
    const request = spec.request;
    if (stamp.file!==hash(fs.readFileSync(file)) || stamp.file!==transcript.file ||
        stamp.request!==hash(fs.readFileSync(prefix+'.json')) || stamp.model!==request.model ||
        draft.prompt!==spec.prompt || draft.arm!==arm || draft.finish!=='stop' ||
        request.lyrics.replace(/^\[(Verse|Chorus)\]\n/gm,'').trim()!==draft.text.trim().split('\n\n').map(s=>s.trim()).filter(Boolean).join('\n\n'))
      throw Error('Recording provenance mismatch '+prefix);
    const {lyrics,...settings} = request;
    return {file,spec,transcript,settings,words:draft.text.trim()};
  });
  if (new Set(sources.map(s=>JSON.stringify([s.settings,s.spec.prompt]))).size!==1)
    throw Error('Different music directions within request');
  const audio = prepare(sources.map(s=>s.file));
  const takes = audio.map(({mp3,stats},k)=>{
    const {spec,words,transcript} = sources[k];
    if (stats.duration<165 || stats.duration>182 || stats.peak>0)
      throw Error('Check duration or level '+sources[k].file);
    report.push({i,arm:arms[k],...stats,words:evidence(spec.request.lyrics,transcript.text)});
    return {arm:arms[k],words,audio:mp3.toString('base64')};
  });
  // Fixed order within a request, rotate the first writer between requests.
  return {title:sources[0].spec.title,prompt:sources[0].spec.prompt,
    takes:[2,0,3,1].map(n=>takes[(n+j)%4])};
});
if (new Set(report.map(r=>r.pcm)).size!==report.length) throw Error('Duplicate audio');
const shell = fs.readFileSync(path.join(__dirname,'breadth_player.html'),'utf8');
const data = JSON.stringify(sessions).replaceAll('<','\\u003c');
fs.writeFileSync(path.join(root,'Listen.html'),shell.replace('/*SESSION*/',()=>data),{mode:0o600});
fs.writeFileSync(path.join(root,'audio-report.json'),JSON.stringify(report,null,2),{mode:0o600});
console.table(report.map(({i,arm,duration,lufs,peak,longestQuietSeconds,words})=>
  ({i,arm,duration,lufs,peak,longestQuietSeconds,matched:words?.orderedCoverage})));
