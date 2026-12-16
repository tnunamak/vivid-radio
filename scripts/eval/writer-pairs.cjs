// Freeze the intended comparison before inference. No gateway or adapter assumptions.
const {createHash}=require('node:crypto');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {join}=require('node:path');
const {makeBallot,cleanLyrics}=require('../lyric-ballot.cjs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const text=x=>typeof x==='string' && x.trim().length>0;

function plan(input) {
  const {model,adapter,prompt,sampling,briefs}=input;
  if (![model,adapter,prompt].every(text) || !sampling || typeof sampling!=='object' ||
      Array.isArray(sampling) || !Number.isSafeInteger(sampling.max_tokens) || sampling.max_tokens<1 ||
      !Number.isFinite(sampling.temperature) || sampling.temperature<0 ||
      !Array.isArray(briefs) || !briefs.length) throw Error('Incomplete writer plan');
  const ids=new Set(), requests=new Set();
  return briefs.flatMap(({id,request,seed},i)=>{
    if (!text(id)||!text(request)||!Number.isSafeInteger(seed)||ids.has(id.trim())||requests.has(request.trim()))
      throw Error('Invalid or repeated brief');
    ids.add(id.trim());
    requests.add(request.trim());
    const arms=i%2?['candidate','control']:['control','candidate'];
    return arms.map(writer=>{
      const job={id,request,model,prompt,sampling,seed,adapter:writer==='control'?null:adapter};
      return {...job,jobId:hash(job),writer};
    });
  });
}

function pairs(jobs,results) {
  if (!Array.isArray(results)||results.length!==jobs.length) throw Error('Report every attempt, including failures');
  const byId=new Map(results.map(r=>[r.jobId,r]));
  const ballot=[], failures=[];
  for (let i=0;i<jobs.length;i+=2) {
    const {id,request}=jobs[i];
    const choices=[], failed=[];
    for (const {jobId,writer} of jobs.slice(i,i+2)) {
      const r=byId.get(jobId);
      if (!r) throw Error('Missing, duplicate or mismatched job');
      if (text(r.error) && r.title===undefined && r.lyrics===undefined) failed.push(writer);
      else if (r.error===undefined && text(r.title) && text(r.lyrics) && cleanLyrics(r.lyrics))
        choices.push({writer,title:r.title,lyrics:r.lyrics});
      else throw Error('Supply a song or an explicit failure');
    }
    if (failed.length) failures.push({id,failed});
    else ballot.push({id,request,choices});
  }
  return {ballot,failures};
}

if (require.main===module) {
  const [mode,file,...rest]=process.argv.slice(2);
  const read=f=>JSON.parse(readFileSync(f,'utf8'));
  const jobs=plan(read(file));
  if (mode==='plan') console.log(JSON.stringify({digest:hash(jobs),jobs},null,2));
  else if (mode==='ballot' && rest.length===3) {
    const [digest,results,dir]=rest;
    if (hash(jobs)!==digest) throw Error('Changed plan');
    const {ballot,failures}=pairs(jobs,read(results));
    const {blind,key}=ballot.length?makeBallot(ballot):{blind:[],key:[]};
    mkdirSync(dir,{mode:0o700});
    for (const [name,data] of Object.entries({blind,key,report:{digest,attempts:jobs.length,pairs:blind.length,failures}}))
      writeFileSync(join(dir,name+'.json'),JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
    console.log(JSON.stringify({pairs:blind.length,failedPairs:failures.length}));
  } else throw Error('Use plan PLAN or ballot PLAN DIGEST RESULTS NEW_DIR');
}
module.exports={plan,pairs};
