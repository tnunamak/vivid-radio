// Read-only. May be piped to node - /data on the station. Emit aggregate counts only.
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');

function lines(text) {
  return (text||'').split('\n').flatMap(line=>{
    if (/^\s*\[.*\]\s*$/.test(line)) return [];
    const words=line.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
    return words.length>=3 ? [words.join(' ')] : [];
  });
}

function record(meta,evidence) {
  if (!meta?.lyrics?.trim()) return 'missingLyrics';
  if (/^\s*\[instrumental\]\s*$/i.test(meta.lyrics)) return 'instrumental';
  if (!evidence?.plan?.proposedIdeas?.length) return 'noRecordedIdeas';
  const {model,duration,seed,sha256}=evidence.submitted||{};
  const body={model,tags:meta.caption,lyrics:meta.lyrics,duration,seed};
  if (meta.id!==evidence.trackId || meta.studioVersion!==evidence.studioVersion ||
      createHash('sha256').update(JSON.stringify(body)).digest('hex')!==sha256) return 'unverified';
  return trace(meta,evidence.plan);
}

function trace(meta,{pitch,proposedIdeas}) {
  const ideas=proposedIdeas.map(p=>new Set(lines(p.hook)));
  return {version:meta.studioVersion,ideas,chosen:Number.isInteger(pitch)?ideas[pitch-1]:undefined,
    written:lines(meta.lyrics),anchors:new Set((meta.timings||[]).filter(t=>t.measured===true).flatMap(t=>lines(t.text)))};
}

function summarize(records) {
  const groups={};
  for (const row of records) {
    const {ideas,chosen,written,anchors}=row;
    const hit=set=>written.some(line=>set.has(line));
    const eligible=ideas.filter(set=>set.size);
    const counts={songs:1,threeIdeas:+(ideas.length===3),eligibleAny:+!!eligible.length,
      anyHit:+eligible.some(hit),declared:+!!chosen,eligibleChosen:+!!chosen?.size,
      chosenHit:0,chosenRepeated:0,chosenAnchored:0,otherComparisons:0,otherHits:0};
    if (chosen?.size) {
      const matches=written.filter(line=>chosen.has(line));
      counts.chosenHit=+!!matches.length;
      counts.chosenRepeated=+(new Set(matches).size<matches.length);
      counts.chosenAnchored=+matches.some(line=>anchors.has(line));
      for (const other of records) if (row!==other && other.chosen?.size) {
        counts.otherComparisons++;
        counts.otherHits+=+hit(other.chosen);
      }
    }
    for (const name of ['all',/^jam-[a-f0-9]{16}$/.test(row.version)?row.version:'unknown']) {
      const group=groups[name]??={};
      for (const [k,v] of Object.entries(counts)) group[k]=(group[k]||0)+v;
    }
  }
  return groups;
}

function audit(root) {
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const state=read(join(root,'state.json'));
  const aired=new Set(Object.keys(state.lastAir||{}).filter(id=>state.lastAir[id]!=null));
  for (const h of state.history) if (h.airedAt!=null) aired.add(h.id);
  if (state.current?.startedAt!=null) aired.add(state.current.id);
  const rows=[],excluded={};
  for (const id of aired) {
    let row='missingRecord';
    if (/^[a-f0-9]+$/.test(id)) {
      const dir=['tracks','library','shared'].map(d=>join(root,d,id)).find(d=>existsSync(join(d,'meta.json')));
      if (dir) {
        const meta=read(join(dir,'meta.json')),file=join(dir,'studio.json');
        row=meta.id===id?record(meta,existsSync(file)?read(file):null):'unverified';
      }
    }
    if (typeof row==='string') excluded[row]=(excluded[row]||0)+1;
    else rows.push(row);
  }
  return {aired:aired.size,excluded,groups:summarize(rows)};
}
function rehearsal(file) {
  const rows=JSON.parse(readFileSync(file,'utf8'))['new-full'];
  if (!rows?.length || new Set(rows.map(r=>r.id)).size!==rows.length) throw Error('Missing or duplicate trials');
  return Object.fromEntries(['draft','final'].map(stage=>[stage,summarize(rows.map(r=>
    trace(r[stage],{pitch:r[stage].intent?.pitch,proposedIdeas:r.final.proposedIdeas}))).all]));
}
module.exports={audit,record,summarize,rehearsal,trace};
if (require.main===module || process.argv[1]==='-') console.log(JSON.stringify(process.argv[2]==="--rehearsal"?rehearsal(process.argv[3]):audit(process.argv[2])));
