import{HZ}from"./rules.mjs"
// A match out of what the radio knows of a song. The data may have holes: some songs have a beat every three seconds, or none for a quarter of a minute,
// and some let go every ten seconds, or once in two minutes. The match must not show it.
// song: {secs, beats: [seconds], cues: [{t, size 0..1}], level: [how loud, one number a second; may be left out]}. The first and third come from public/sea/cues.js.
const APART=18,LONGEST=45,SHORTEST=80,LAST=140,WANT=110
/** How long the heart waits between two beats: the usual step of the song, doubled or halved until a hand can play to it. */
export function pulseOf(beats){
  const gaps=beats.slice(1).map((t,i)=>t-beats[i]).filter(g=>g>.15).sort((a,b)=>a-b);let T=gaps[gaps.length>>1]??.6
  while(T<.45)T*=2;while(T>=.9)T/=2;return T
}
// The song's own beats, but none too close to the last. Between two that lie far apart the heart beats at even steps, so it is never out of time with the song.
// beats: [second, usual step then]; after the last one the heart goes on in step T.
function steady(beats,T,to){
  const out=[];let last=0
  for(const[t,step]of beats){const n=Math.max(1,Math.round((t-last)/step));if(t-last<.7*step)continue;for(let i=1;i<=n;i++)out.push(last+(t-last)*i/n);last=t}
  while(last+T<to)out.push(last+=T);return out
}
// Where a song grows most between two moments; the middle, when nobody knows how loud it is.
function rise(level,a,b){
  let best=(a+b)/2,most=.02;for(let t=Math.ceil(a);t<=b;t++){const mean=(p,q)=>{const x=level.slice(Math.max(0,p),q);return x.length?x.reduce((s,v)=>s+v,0)/x.length:0},d=mean(t,t+4)-mean(t-4,t);if(d>most){most=d;best=t}}
  return best
}
/** A match that begins at any moment of a song and may run on into the next one, if that is known already. Times come back in steps of the rules. */
export function matchFrom(song,from=0,next=null){
  const all=(key,at)=>[...(song[key]??[]).filter(x=>at(x)<song.secs),...(next?.[key]??[]).map(x=>typeof x==="number"?x+song.secs:{...x,t:x.t+song.secs})]
  const cues=all("cues",c=>c.t).map(c=>({...c,t:c.t-from})),level=[...(song.level??[]),...(next?.level??[])],there=song.secs+(next?.secs??0)-from
  const grown=(a,b)=>({t:rise(level,a+from,Math.min(b,there-4)>a?Math.min(b,there-4)+from:b+from)-from,size:.6,ours:true})
  // The match ends with an opening of the song after about two minutes, or where the song grows most then.
  const fit=c=>c.size-Math.abs(c.t-WANT)/60,last=cues.filter(c=>c.t>=SHORTEST&&c.t<=LAST).sort((a,b)=>fit(b)-fit(a))[0]??grown(100,120)
  const kept=[last];for(const c of cues.filter(c=>c.t>=APART&&c.t<=last.t-APART).sort((a,b)=>b.size-a.size))if(kept.every(k=>Math.abs(k.t-c.t)>=APART))kept.push(c)
  // Nobody waits longer than this for an opening.
  for(;;){kept.sort((a,b)=>a.t-b.t);const i=kept.findIndex((k,n)=>k.t-(kept[n-1]?.t??0)>LONGEST);if(i<0)break;const a=kept[i-1]?.t??0,b=kept[i].t,m=(a+b)/2,w=Math.max(0,(b-a)/2-APART);kept.push(grown(m-Math.min(w,9),m+Math.min(w,9)))}
  const T=pulseOf(song.beats),late=next?.beats.length?pulseOf(next.beats):T,to=last.t+1,known=[...song.beats.filter(t=>t<song.secs).map(t=>[t-from,T]),...(next?.beats??[]).map(t=>[t+song.secs-from,late])].filter(([t])=>t>0&&t<to)
  const beats=steady(known,late,to).map(t=>Math.round(t*HZ))
  // An opening that the song did not bring itself comes on a beat.
  const openings=kept.map(c=>{const t=Math.round(c.t*HZ);return[c.ours?beats.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a):t,c.size]})
  return{beats:new Set(beats),openings:new Map(openings),end:openings.at(-1)[0]}
}
