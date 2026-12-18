// Verify the takes before embedding audio. A failed draft stays visible.
const fs = require('node:fs');
const path = require('node:path');
const {prepare,hash,evidence} = require('../eval/audio.cjs');
const {normWords} = require('../../lyric-alignment.js');
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));

function reader(root,arm) {
  const dir = path.join(root,'drafts');
  const stamp = read(path.join(dir,arm+'.json'));
  const plan = path.join(dir,'plan.json');
  if (stamp.plan!==hash(fs.readFileSync(plan))) throw Error('Changed sampling plan');
  const jobs = read(plan).jobs;
  const rows = fs.readFileSync(path.join(dir,arm+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  return i=>{
    const draft = rows[i];
    const prefix = path.join(root,'takes',i+'-'+arm);
    const spec = read(prefix+'.json');
    if (!draft || draft.digest!==stamp.adapter || draft.prompt!==jobs[i][0] ||
        draft.seed!==jobs[i][1] || draft.arm!==arm || spec.arm!==arm || spec.prompt!==draft.prompt)
      throw Error('Wrong draft '+prefix);
    if (!spec.request) return {arm,title:spec.title,words:draft.text||'',missing:true};
    const file = prefix+'.flac';
    const stampAudio = read(prefix+'.receipt');
    const transcript = read(prefix+'.asr');
    const {lyrics,...settings} = spec.request;
    const words = draft.text.trim().split('\n\n').map(s=>s.trim()).filter(Boolean).join('\n\n');
    if (stampAudio.file!==hash(fs.readFileSync(file)) || stampAudio.file!==transcript.file ||
        stampAudio.request!==hash(fs.readFileSync(prefix+'.json')) || stampAudio.model!==settings.model ||
        draft.finish!=='stop' || lyrics.replace(/^\[(Verse|Chorus)\]\n/gm,'')!==words)
      throw Error('Audio evidence mismatch '+prefix);
    return {arm,file,settings,words,transcript:transcript.text,title:spec.title};
  };
}

function lines(text) {
  const parts = text.split('\n');
  const keys = parts.map(s=>normWords(s).join(' '));
  return parts.map((s,i)=>[s,!!keys[i] && keys.indexOf(keys[i])<i]);
}

function build(root) {
  const arms = ['guided','prior'].map(arm=>reader(root,arm));
  const report = [];
  const sessions = [0,4].map(i=>{
    const group = arms.flatMap(load=>[load(i),load(i+1)]);
    const ok = group.filter(t=>!t.missing);
    if (new Set(ok.map(t=>JSON.stringify(t.settings))).size!==1) throw Error('Different directions');
    const normalized = prepare(ok.map(t=>t.file));
    return group.map((t,j)=>{
      const item = {title:t.title,lines:lines(t.words)};
      if (t.missing) return item;
      const {mp3,stats} = normalized.shift();
      if (stats.duration<160 || stats.duration>187 || stats.peak>0) throw Error('Inspect audio '+t.file);
      report.push({subject:i,arm:t.arm,direction:j%2,...stats,words:evidence(t.words,t.transcript)});
      return {...item,audio:mp3.toString('base64')};
    });
  });
  if (new Set(report.map(r=>r.pcm)).size!==report.length) throw Error('Duplicate recording');
  const shell = fs.readFileSync(path.join(__dirname,'range_player.html'),'utf8');
  const data = JSON.stringify(sessions).replaceAll('<','\\u003c');
  fs.writeFileSync(path.join(root,'Listen.html'),shell.replace('/*SESSION*/',()=>data),{mode:0o600});
  fs.writeFileSync(path.join(root,'audio-report.json'),JSON.stringify(report,null,2),{mode:0o600});
  console.table(report.map(({subject,arm,direction,duration,lufs,words})=>
    ({subject,arm,direction,duration,lufs,coverage:words?.orderedCoverage})));
}

if (require.main===module) build(path.resolve(process.argv[2],'range-01'));
module.exports={lines};
