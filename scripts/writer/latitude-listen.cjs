const fs=require('node:fs'),path=require('node:path');
const {prepare,evidence}=require('../eval/audio.cjs');
const out=path.join(process.argv[2],'latitude-01','audition');
const sessions=[];
for(const [i,label,title] of [[0,'Soul','Tender but not sad'],[27,'Disco','The wedding DJ']]){
  const files=(i===0?['base','mixed']:['mixed','base']).map(arm=>({arm,file:path.join(out,i+'-'+arm)}));
  if(!files.some(({file})=>fs.existsSync(file+'.json')))continue;
  const data=files.map(({file})=>JSON.parse(fs.readFileSync(file+'.json')));
  const common=data.map(({note,request:{lyrics,...rest}})=>JSON.stringify([note,rest]));
  if(common[0]!==common[1])throw Error('Different directions');
  const tracks=prepare(files.map(({file})=>file+'.flac'));
  if(tracks[0].stats.pcm===tracks[1].stats.pcm||Math.abs(tracks[0].stats.lufs-tracks[1].stats.lufs)>.6)
    throw Error('Audio mismatch');
  const takes=files.map(({arm,file},n)=>{
    const {mp3,stats}=tracks[n];
    const heard=evidence(data[n].text,fs.readFileSync(file+'.asr','utf8'));
    console.log(label,arm,stats.duration,stats.lufs,stats.peak,stats.longestQuietSeconds,heard?.orderedCoverage);
    return {words:data[n].text,arm,audio:mp3.toString('base64')};
  });
  sessions.push({title,label,prompt:data[0].note,takes});
}
if(!sessions.length)throw Error('No matched takes');
const shell=fs.readFileSync(path.join(__dirname,'breadth_player.html'),'utf8');
fs.writeFileSync(path.join(out,'Listen.html'),shell.replace('/*SESSION*/',()=>JSON.stringify(sessions).replaceAll('<','\\u003c')),
                 {mode:0o600,flag:'wx'});
