// Compare both changes against the same reference on the same eligible requests.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {report}=require('./studio-order.cjs');

function paired(rows) {
  const groups=new Map();
  for (const row of rows) {
    if (!groups.has(row.id)) groups.set(row.id,new Map());
    const group=groups.get(row.id);
    if (group.has(row.arm) || !['original','rotated','resampled'].includes(row.arm))
      throw Error('Unexpected arm');
    group.set(row.arm,row);
  }
  const counts={requests:groups.size,incomplete:0,failed:0,unattributed:0,both:0,neither:0,orderOnly:0,seedOnly:0};
  for (const group of groups.values()) {
    if (group.size!==3) { counts.incomplete++; continue; }
    const a=group.get('original'),b=group.get('rotated'),c=group.get('resampled');
    if (a.seed!==b.seed || a.seed===c.seed || a.order.join()!==c.order.join() ||
        a.order.join()===b.order.join()) throw Error('Mismatched treatment');
    if ([a,b,c].some(r=>!r.final || r.reviewProblem)) { counts.failed++; continue; }
    const hooks=r=>r.order.map((id,i)=>[id,r.ideas[i].hook]).sort().map(p=>p[1]);
    if ([b,c].some(r=>JSON.stringify(hooks(r))!==JSON.stringify(hooks(a)))) throw Error('Changed hooks');
    const {rotated,resampled}=report([a,b,c]);
    const x=rotated.vsOriginal,y=resampled.vsOriginal;
    if (!x.comparable || !y.comparable) { counts.unattributed++; continue; }
    counts[x.switched?(y.switched?'both':'orderOnly'):(y.switched?'seedOnly':'neither')]++;
  }
  return counts;
}
module.exports={paired};
if(require.main===module) {
  const file=join(process.argv[2],'studio-order-01','rows.jsonl');
  console.log(JSON.stringify(paired(readFileSync(file,'utf8').trim().split('\n').map(JSON.parse))));
}
