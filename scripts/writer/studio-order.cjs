// Run the director locally with frozen workshop ideas, no station or audio calls.
const fs=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const {program,compose,DraftRejected}=require('../../director');
const {trace,summarize}=require('./air-audit.cjs');
const digest=x=>createHash('sha256').update(x).digest('hex');
const source='8e6793f0bf78bc5d7d7c17fb3779031828623cc56a83d45491f5205157ba4fb9';

function trials(jobs) {
  return jobs.flatMap((job,i)=>{
    const shift=1+i%2;
    const arms=['original','rotated','resampled'];
    return arms.map((_,k)=>{
      const arm=arms[(k+i)%3];
      const order=[0,1,2].map(n=>arm==='rotated'?(n+shift)%3:n);
      return {id:job.seed,arm,order,seed:job.seed+(arm==='resampled'?10000:0),
        note:job.note,pitches:order.map(n=>job.pitches[n])};
    });
  });
}

function match(record) {
  const hits=record.ideas.map(set=>new Set(record.written.filter(l=>set.has(l))).size);
  const best=Math.max(...hits);
  if (best && hits.filter(x=>x===best).length===1) return hits.indexOf(best);
}

function report(rows) {
  const summary={};
  for (const arm of ['original','rotated','resampled']) {
    const group=rows.filter(r=>r.arm===arm);
    const stats=summary[arm]={attempts:group.length,failed:0,reviewProblems:0,edited:0};
    for (const stage of ['draft','final']) {
      const records=[];
      for (const r of group) {
        if (stage==='final') {
          stats.failed+=+!r.final;
          stats.reviewProblems+=+r.reviewProblem;
          stats.edited+=+(!!r.final && r.draft?.lyrics?.trim()!==r.final.lyrics);
        }
        if (typeof r[stage]?.lyrics==='string')
          records.push(trace(r[stage],{pitch:r[stage].intent?.pitch,proposedIdeas:r.ideas}));
      }
      const counts=summarize(records).all;
      if (counts) delete counts.chosenAnchored; // No audio exists for these drafts.
      stats[stage]=counts;
    }
    if (arm==='original') continue;
    const pairs={comparable:0,switched:0,unknown:0};
    for (const r of group) {
      const baseline=rows.find(b=>b.arm==='original' && b.id===r.id);
      const identity=x=>x?.final && x.order[match(trace(x.final,{proposedIdeas:x.ideas}))];
      const a=identity(baseline),b=identity(r);
      if (a==null || b==null) pairs.unknown++;
      else { pairs.comparable++; pairs.switched+=+(a!==b); }
    }
    stats.vsOriginal=pairs;
  }
  return summary;
}

async function sample(t,model) {
  const plan=program([],[],t.note,[],()=>.4,{influence:0});
  const row={id:t.id,arm:t.arm,seed:t.seed,order:t.order,calls:[],reviewProblem:false};
  const call=role=>async(system,user,max_tokens)=>{
    const request={model:'current',messages:[{role:'system',content:system},{role:'user',content:user}],
      max_tokens,stream:false,reasoning_effort:'none',temperature:.85,top_p:.93,
      seed:t.seed+row.calls.length,cache_prompt:false};
    const start=Date.now();
    const response=await fetch('http://127.0.0.1:5051/v1/chat/completions',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(90000)});
    if (!response.ok) throw Error('Local writer unavailable');
    const result=await response.json();
    if (result.model!==model) throw Error('Changed local model');
    const c=result.choices[0];
    row.calls.push({role,request:digest(JSON.stringify(request)),finish:c.finish_reason,ms:Date.now()-start});
    if (role==='write' && !row.ideas)
      row.ideas=JSON.parse(user.slice(user.lastIndexOf('\n')+1)).pitches;
    try {
      const parsed=JSON.parse(c.message.content.match(/\{[\s\S]*\}/)?.[0]||'');
      if (role==='write' && !row.draft) row.draft=parsed;
      return parsed;
    } catch(e) {
      if (role==='review') row.reviewProblem=true;
      throw e;
    }
  };
  let transport;
  const review=async(...args)=>{
    try {return await call('review')(...args);}
    catch(e) {if (!(e instanceof SyntaxError)) transport=e; throw e;}
  };
  try {
    row.final=await compose(plan,t.note,[],180,async()=>({pitches:t.pitches}),call('write'),review);
  } catch(e) {
    if (!(e instanceof SyntaxError || e instanceof DraftRejected)) throw e;
    row.failure=e.constructor.name;
  }
  if (transport) throw transport;
  return row;
}

async function main(root,mode) {
  process.umask(0o077);
  const input=fs.readFileSync(join(root,'workshop-01/plan.json'));
  if (digest(input)!==source) throw Error('Changed pitch sheets');
  const tasks=trials(JSON.parse(input).jobs);
  const dir=join(root,'studio-order-01'),path=join(dir,'rows.jsonl');
  const rows=fs.existsSync(path)?fs.readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
  if (rows.some((r,i)=>!tasks[i] || ['id','seed','arm','order'].some(k=>JSON.stringify(r[k])!==JSON.stringify(tasks[i][k]))))
    throw Error('Unexpected partial run');
  if (mode==='--run') {
    const models=await (await fetch('http://127.0.0.1:5051/v1/models')).json();
    const model=models.data[0].id;
    if (models.data.length!==1 || !model.includes('Qwen4-35B-A3B-UD-IQ4_XS')) throw Error('Wrong writer');
    fs.mkdirSync(dir,{recursive:true});
    const manifest=join(dir,'plan.json');
    const config=JSON.stringify({source,model,code:[__filename,require.resolve('../../director'),require.resolve('./air-audit.cjs')].map(f=>digest(fs.readFileSync(f)))});
    if (!fs.existsSync(manifest)) fs.writeFileSync(manifest,config,{flag:'wx'});
    if (fs.readFileSync(manifest,'utf8')!==config) throw Error('Changed experiment');
    for (const t of tasks.slice(rows.length)) {
      const r=await sample(t,model);
      fs.appendFileSync(path,JSON.stringify(r)+'\n');
      rows.push(r);
      console.log(rows.length,r.calls.length,!!r.final);
    }
  }
  console.log(JSON.stringify(report(rows)));
}
module.exports={trials,match,report,sample};
if (require.main===module) main(process.argv[2],process.argv[3]).catch(e=>{console.error(e.name,e.message.slice(0,80));process.exitCode=1;});
