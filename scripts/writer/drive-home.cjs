// Private listening run. Keep the first three accepted songs, including every failed attempt.
const fs = require('node:fs');
const path = require('node:path');
const {interpret,program,compose,DraftRejected} = require('../../director');
const note = "English songs for the drive home after my best friend gets engaged. I'm genuinely happy for her and a little jealous. Sometimes I want to dance, sometimes I want something really tender and quiet, sometimes I want loud angry guitars.";
const original = path.resolve(process.argv[2], 'drive-home-03');
const contextual = process.argv[3]==='--context';
const dir = contextual ? path.resolve(process.argv[2], 'drive-home-04') : original;
const base='http://127.0.0.1:5051/v1/';
process.umask(0o077);
fs.mkdirSync(dir,{recursive:true});
async function once(name,run){
  const file=path.join(dir,name+'.json');
  if(fs.existsSync(file)) return JSON.parse(fs.readFileSync(file));
  const value=await run();
  fs.writeFileSync(file,JSON.stringify(value,null,2),{flag:'wx'});
  return value;
}
async function main(){
  const model=(await (await fetch(base+'models')).json()).data[0].id;
  if(!model.includes('Qwen4-35B-A3B-UD-IQ4_XS')) throw Error('Unexpected local writer');
  let seq=0, attempt=0;
  async function chat(system,user,max_tokens=2500){
    const body={model:'current',temperature:.85,top_p:.93,reasoning_effort:'none',stream:false,
      seed:7160+seq,max_tokens,messages:[{role:'system',content:system},{role:'user',content:user}]};
    const rec=await once((contextual?'take'+attempt+'-':'')+'call'+seq++,async()=>{
      const r=await fetch(base+'chat/completions',{method:'POST',body:JSON.stringify(body),
        headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(180000)});
      if(!r.ok) throw Error('Local writer '+r.status);
      return {model,body,choice:(await r.json()).choices[0]};
    });
    if(rec.model!==model||JSON.stringify(body)!==JSON.stringify(rec.body)) throw Error('Input changed');
    return JSON.parse(rec.choice.message.content.match(/\{[\s\S]*\}/)?.[0]||'');
  }
  // Intervention for this one known request only. Keep the real note in the receipt.
  // The writer sees the feeling without being given a plot.
  const writingNote = contextual ? note.replace(" after my best friend gets engaged","").replace("happy for her","happy for someone") : note;
  const sound=contextual ? JSON.parse(fs.readFileSync(path.join(original,'attempt0.json'))).sound
    : await interpret(note,[],chat);
  if (contextual) {
    sound.emotionalAim="Genuine happiness mixed with a little jealousy";
    seq=1;
  }
  if(!sound?.routes?.length)throw Error('No interpretation');
  const recent=[];
  let seed=790;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<6 && recent.length<3;i++){
    attempt=i;
    const plan=program([],recent,writingNote,[],random,{sound,influence:0,at:1});
    if (contextual) {
      const prior=JSON.parse(fs.readFileSync(path.join(original,'attempt'+i+'.json')));
      if(prior.note!==note || prior.plan.route!==plan.route) throw Error('Different musical turn');
      seq=prior.firstCall ?? [1,5,13][i];
    }
    const firstCall=seq;
    plan.performanceSeconds=165;
    const edits=[];
    const record={note,...(contextual?{writingNote,firstCall}:{}),sound,plan,edits};
    try {
      record.song=await compose(plan,writingNote,recent,165,chat,chat,chat,e=>edits.push(e),{random});
      recent.unshift({...record.song,directive:writingNote,tuningAt:1});
      record.index=recent.length;
    } catch(e){
      if(!(e instanceof DraftRejected || e instanceof SyntaxError))throw e;
      record.failure=e.name;
    }
    const existing=await once('attempt'+i,()=>record);
    if(JSON.stringify(existing)!==JSON.stringify(record))throw Error('Attempt changed');
    console.log(i,record.failure||record.song.title,plan.route,edits.length);
  }
  if(recent.length!==3) throw Error('Did not fill three songs');
}
main().catch(e=>{console.error(e);process.exitCode=1});
