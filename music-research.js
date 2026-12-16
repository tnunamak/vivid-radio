// Search only the station's configured index. Result URLs are citations, never fetch targets.
const clean = (s, n) => typeof s === "string" ? s.replace(/\s+/gu," ").trim().slice(0,n) : "";
const fold = s => s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const angles = {
  tradition:"music instruments rhythm performance history",
  person:"interview voice speaking style personality",
  clue:"song music interview source",
  sound:"music review sound vocals delivery production",
};

function searches(queries, topics, records) {
  const jobs = new Map();
  function add(subject, angle, title) {
    if (!Object.hasOwn(angles,angle) || typeof subject !== "string" ||
        !/^[\p{L}\p{M}\p{N} .,’'&+!()$-]{2,80}$/u.test(subject) ||
        /\d{6}|\b(?:my|me|our|we|i|email|phone|address|password)\b/i.test(subject) ||
        /\p{L}\.\p{L}{2,}\b/u.test(subject) || subject.trim().split(/\s+/).length>8) return;
    const term = clean(subject,80);
    if(!fold(term)) return;
    const query = angle === "clue" ? term + " " + angles.clue :
      '"' + term + '" ' + (title ? '"' + title + '" BPM' : angles[angle]);
    jobs.set(query,{query,term,angle});
  }
  for(const q of queries.slice(0,3)) add(q?.artist || q?.title,"sound");
  if(Array.isArray(topics)) for(const t of topics.slice(0,3)) add(t?.subject,t?.angle);
  for(const q of queries.slice(0,3)) {
    const row = records.find(r=>typeof q?.artist === "string" && fold(r.artist)===fold(q.artist));
    if(row && /^[\p{L}\p{M}\p{N} .,’'&+!()-]{1,80}$/u.test(row.title))
      add(row.artist,"sound",row.title);
  }
  return [...jobs.values()].slice(0,3);
}

function select(results,{term,angle}) {
  const rows = [], seen = new Set();
  for(const item of results.slice(0,50)) {
    const title = clean(item?.title,120), snippet = clean(item?.content,330);
    if(!title || snippet.length<24 || typeof item.url !== "string" || item.url.length>500) continue;
    let link;
    try { link = new URL(item.url); } catch { continue; }
    if(link.protocol!=="https:" || link.username || link.password || !link.hostname.includes(".")) continue;
    if(angle==="sound" && !fold(title).includes(fold(term))) continue;
    const site = link.hostname.replace(/^www\./,"");
    if(angle==="person" && (!fold(title+" "+snippet).includes(fold(term)) ||
       !/\b(?:speaks?|speaking|talks?|talking|voice|vocal|cadence|speech|delivery|interview|accent|pacing|personality|commentary)\b/i.test(title+" "+snippet))) continue;
    if(angle==="clue") {
      const terms=term.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
      if(!terms.some(t=>fold(title+" "+snippet).includes(fold(t)) && !["song","music","said","likes"].includes(t))) continue;
    }
    if(seen.has(site) || /(^|\.)(amazon|alibaba|grokipedia)\.com$/.test(site)) continue;
    seen.add(site);
    const weight = Number(/\.(edu|ac\.uk|gov)$|^(blog\.oup\.com|metmuseum\.org)$/.test(site)) +
      Number(/\b(?:bpm\s*\d+|\d{2,3}\s*bpm|production|arrangement|vocals?|timbre|falsetto|phrasing|register|instrumentation|melodic|percussion|rhythms?)\b/i.test(snippet)) +
      Number(/^(?:www\.)?(?:beatport\.com|shazam\.com|allmusic\.com|last\.fm|musicbrainz\.org)$/.test(site));
    rows.push({title,url:link.href,snippet,weight});
  }
  return rows.sort((a,b)=>b.weight-a.weight).slice(0,4).map(({weight,...row})=>row);
}

function createResearch({endpoint=process.env.MUSIC_SEARCH_URL || "http://searxng.home/search", search=fetch, now=Date.now}={}) {
  const cache = new Map();
  let budget = 12, refill = now();
  async function run(job,signal) {
    const hit=cache.get(job.query);
    if(hit && hit.until>now()) return hit.rows;
    if(now()-refill>=60000) { budget=12; refill=now(); }
    if(!budget || endpoint==="off") return [];
    budget--;
    try {
      const url=new URL(endpoint);
      url.search=new URLSearchParams({q:job.query,format:"json",language:"en"});
      const timeout=AbortSignal.timeout(5000);
      const res=await search(url,{redirect:"error",signal:signal?AbortSignal.any([signal,timeout]):timeout});
      if(!res.ok) return [];
      const rows=select((await res.json()).results,job);
      if(rows.length) {
        if(cache.size>=128) cache.delete(cache.keys().next().value);
        cache.set(job.query,{rows,until:now()+6*3600000});
      }
      return rows;
    } catch { signal?.throwIfAborted(); return []; }
  }
  return async (queries,topics,records,signal)=>{
    signal?.throwIfAborted();
    const jobs=searches(queries,topics,records);
    const groups=await Promise.all(jobs.map(job=>run(job,signal)));
    const evidence=[], urls=new Set(), titles=new Set();
    for(let i=0;i<4;i++) for(const [j,rows] of groups.entries()){
      const row=rows[i];
      if(!row || urls.has(row.url) || titles.has(fold(row.title))) continue;
      titles.add(fold(row.title));
      urls.add(row.url);
      evidence.push({...row,subject:jobs[j].term,id:evidence.length+1});
    }
    return evidence.slice(0,9);
  };
}
module.exports={createResearch};
