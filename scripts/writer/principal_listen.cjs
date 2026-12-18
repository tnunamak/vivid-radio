// Offline audition. The source audio and private comparison stay on disk.
const fs=require('node:fs');
const {join}=require('node:path');
const {prepare,hash,evidence}=require('../eval/audio.cjs');
const {normWords}=require('../../lyric-alignment');
const dir=join(process.argv[2],'principal-audio-01');
const read=f=>JSON.parse(fs.readFileSync(f));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const arms=['principal','studio'];
const study=read(join(dir,'drafts/plan.json'));
const writer='Studio Qwen4 base · IQ4_XS';
process.umask(0o077);
function count(text,hook){
  const w=normWords(text), target=normWords(hook);
  if(!target.length) return 0;
  return w.filter((_,k)=>target.every((t,j)=>w[k+j]===t)).length;
}
function take(i,a){
  const stem=join(dir,'takes',i+'-'+a);
  const rowFile=join(dir,a+i+'.json');
  const row=read(rowFile);
  if(hash(fs.readFileSync(rowFile))!==study[a][i])throw Error('Row changed');
  if(!fs.existsSync(stem+'.asr'))return;
  const receipt=read(stem+'.receipt'),asr=read(stem+'.asr'),file=stem+'.flac';
  const request=read(stem+'.json').request;
  if(hash(fs.readFileSync(file))!==receipt.file||receipt.file!==asr.file||
    hash(fs.readFileSync(stem+'.json'))!==receipt.request||request.lyrics!==row.final.lyrics)throw Error('Take mismatch');
  const words=request.lyrics.replace(/\[[^\]]*\]/g,'').trim();
  const hook=words.split(/\n\s*\n/)[0].split('\n').slice(0,4).join(' ');
  return {row,file,request,coverage:evidence(request.lyrics,asr.text)?.orderedCoverage,
    returns:i>=4?[count(words,hook),count(asr.text,hook)]:null};
}
let out='',stats=[];
for(let i=0;i<6;i++){
  const order=[...arms];
  if(parseInt(hash('principal-01-'+i)[0],16)%2)order.reverse();
  const takes=order.map(a=>take(i,a));
  if(takes.some(t=>!t)){out+='<section>Request '+(i+1)+' · No verified pair available</section>';continue;}
  const [x,y]=takes.map(t=>t.request);
  for(const k of ['tags','model','duration','seed'])if(x[k]!==y[k])throw Error('Unmatched '+k);
  const pair=prepare(takes.map(t=>t.file));
  out+='<section><small>Side 0'+(i+1)+'</small><h2>'+esc(takes[0].row.note)+'</h2><article>';
  for(const [k,t] of takes.entries()){
    const {row,coverage,returns}=t;
    const side='AB'[k],name=(i+1)+side+'.mp3';
    fs.writeFileSync(join(dir,name),pair[k].mp3);
    const src='data:audio/mpeg;base64,'+pair[k].mp3.toString('base64');
    const credit=row.mode==='studio'?'Studio with optional stanza':'Full draft · '+writer;
    const changed=row.draft.lyrics.trim()!==row.final.lyrics.trim();
    const stanza=row.final.stanza?.status;
    const rewrite=row.calls.some(c=>c.role==='write') && (row.mode==='principal'||row.calls.filter(c=>c.role==='write').length>1);
    const refrain=t.request.lyrics.match(/\[(?:Chorus|Hook)(?: \d+)?\]\s*([^\n\[]+)/i);
    const opening=refrain?.[1]?.trim() || t.request.lyrics.replace(/\[[^\]]*\]/g,'').trim().split('\n')[0];
    const sources=[['first draft',row.draft.lyrics],['specialist stanza',row.final.stanza?.lines?.join('\n')],['pitch',row.final.proposedIdeas?.map(p=>p.hook).join('\n')]];
    const matches=sources.filter(([,s])=>s && count(s,opening)>0).map(([label])=>label);
    const provenance=(refrain?'First chorus line':'Opening line')+' “'+esc(opening)+'” appears in '+(matches.join(' and ')||'the final version only')+'. ';
    stats.push({i,side,arm:row.mode,changed,coverage,returns,rewrite,stanza,matches,...pair[k].stats});
    out+='<div><small>Take '+side+'</small><audio controls preload="none" src="'+src+'"></audio>'+
      '<details><summary>Read final lyrics</summary><pre>'+esc(row.final.lyrics)+'</pre></details>'+
      '<details><summary>Reveal writer and edits</summary><b>'+esc(credit)+'</b><p>'+
      (rewrite?'Editor requested a new draft.':changed?'Editor changed the draft.':'Words retained.')+' '+provenance+(stanza?'Optional stanza · '+esc(stanza)+'. ':'')+(coverage==null?'No transcript estimate.':Math.round(100*coverage)+'% of written words matched in sequence.')+
      (returns?' Complete opening matches, written / recognized · '+returns.join(' / '):'')+
      '</p><pre>'+esc(row.draft.lyrics)+'</pre></details></div>';
  }
  out+='</article></section>';
}
const html=fs.readFileSync(join(process.argv[2],'principal-01/Read.html'),'utf8').split('<title>')[0]+
  '<title>Two takes · Jellyfish Jam</title><body><small>Jellyfish Jam &nbsp; / &nbsp; Private audition</small><h1>Two takes</h1>'+
  '<p>The same request, backing description, recording seed and volume target. Same base model, different writing processes. One path can use help from a trained songwriter. The reveal shows when that help arrived. The model improvises a new performance each time. A missing transcript match can be a recognition error.</p>'+
  out+'</body></html>';
fs.writeFileSync(join(dir,'Listen.html'),html);
fs.writeFileSync(join(dir,'audio-report.json'),JSON.stringify(stats,null,2));
console.log(stats.map(({i,arm,changed,coverage,returns,duration})=>({i,arm,changed,coverage,returns,duration})));
