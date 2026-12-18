// Private harness. Use the actual compose/editor path, with a fixed sound in each pair.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {program,compose,DraftRejected} = require('../../director');
const {route,sketch} = require('../../writer-route');
const file = path.join(__dirname,'principal_holdout.json');
const hash = x => createHash('sha256').update(x).digest('hex');
const source = fs.readFileSync(file);
if(hash(source)!=='aaf9aff1a1745993b000477d2c6a5427c0731b080806e4b0a6d9d05754b09f98') throw Error('Changed holdout');
const cases=JSON.parse(source);
const dir=path.resolve(process.argv[2],'principal-audio-01');
const mode=process.argv[3];
const base=process.env.AZIZAM_BASE_URL;
if(new URL(base).hostname!=='127.0.0.1'||!['studio','principal'].includes(mode)) throw Error('Local gateway required');
const writer=route({gatewayBase:new URL(base).origin,apiKey:process.env.AZIZAM_API_KEY});
const save=(f,data)=>fs.writeFileSync(f,JSON.stringify(data),{flag:'wx',mode:0o600});

async function sample(i, note, caption, supplied) {
  const plan=program([],[],note,[],()=>.4,{influence:0});
  Object.assign(plan,{voice:'sung',instrumental:false,direction:caption,performanceSeconds:180});
  const row={i,note,caption,mode,calls:[],revisions:[],supplied,started:Date.now()};
  const call=role=>async(system,user,maxTokens)=>{
    const body={model:role==='pitch'?'fast':'default',stream:false,
      messages:[{role:'system',content:system},{role:'user',content:user}]};
    if(role!=='pitch')body.max_tokens=maxTokens||2500;
    const start=Date.now();
    const result=await writer.request(body,AbortSignal.timeout(90000));
    if(!result.ok)throw Error('Writing status '+result.status);
    const reply=await result.json();
    const c=reply.choices[0];
    const entry={role,model:reply.model,ms:Date.now()-start,finish:c.finish_reason,
      input:hash(JSON.stringify(body)),output:c.message.content};
    row.calls.push(entry);
    return JSON.parse(entry.output.match(/\{[\s\S]*\}/)?.[0]||'');
  };
  const write=async(...args)=>{
    if(supplied && !row.draft){
      row.draft={title:'Take '+(i+1),lyrics:supplied,caption,tags:[caption.split(',')[0]]};
    } else {
      const draft=await call('write')(...args);
      draft.caption=caption;
      if(!row.draft)row.draft=draft;
      return draft;
    }
    return row.draft;
  };
  try {
    row.final=await compose(plan,note,[],180,supplied?null:call('pitch'),write,call('review'),
      msg=>row.revisions.push(msg),{random:()=>.4,sketch:supplied?undefined:context=>sketch(writer,context)});
  } catch(err) {
    if(!(err instanceof DraftRejected || err instanceof SyntaxError))throw err;
    row.rejected=err.constructor.name;
  }
  row.seconds=(Date.now()-row.started)/1000;
  return row;
}

async function main(){
  process.umask(0o077);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const supplied=mode==='principal'?JSON.parse(fs.readFileSync(path.join(dir,'sections.json'))):null;
  const fingerprint=hash(JSON.stringify([hash(source),hash(fs.readFileSync(__filename)),
    ...['../../director','../../writer-route'].map(f=>hash(fs.readFileSync(require.resolve(f)))),supplied]));
  for(const [i,[note,caption]] of cases.entries()){
    const dest=path.join(dir,mode+i+'.json');
    if(fs.existsSync(dest)){
      if(JSON.parse(fs.readFileSync(dest)).fingerprint!==fingerprint)throw Error('Changed study');
      continue;
    }
    const r=supplied&&!supplied[i]?{i,mode,note,caption,rejected:'assembly'}:
      await sample(i,note,caption,supplied?.[i]);
    save(dest,{fingerprint,...r});
    console.log(mode,i,r.seconds,r.rejected||'complete',r.revisions?.length);
  }
}
main().catch(err=>{console.error(err.name,err.message);process.exitCode=1;});
