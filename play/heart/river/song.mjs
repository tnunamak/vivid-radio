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
/** What the radio knows of a song, as a match needs it, read a piece at a time so that no picture has to wait. rows: one for each sixtieth of a second, as the sea reads them;
 *  cuesFrom: public/sea/cues.js. Call what comes back until it gives the song; rows that are broken never do. */
export function reader(rows,cuesFrom,piece=3000){
  const beats=[],level=[];let n=0,sum=0
  return()=>{
    if(n>=rows.length)return{secs:rows.length/60,beats,level,cues:cuesFrom(rows)}
    for(const to=Math.min(rows.length,n+piece);n<to;n++){const r=rows[n];if(!r)return null;if(r.beat)beats.push(n/60);sum+=r.level??0;if(n%60===59){level.push(sum/60);sum=0}}
    return null
  }
}
/** The rest of a match, from any moment of a song on. age: how long the match has lasted, open: how long ago the song opened last. So a match can go on in the next song.
 *  Times come back as the song's own, in steps of the rules. A time after the end of the song means: not in this one. */
export function matchFrom(song,from=0,{age=0,open=age}={}){
  const cues=song.cues.map(c=>({...c,t:c.t-from})),level=song.level??[],there=song.secs-from,soon=Math.max(2,APART-open)
  const grown=(a,b)=>({t:rise(level,a+from,Math.min(b,there-4)>a?Math.min(b,there-4)+from:b+from)-from,size:.6,ours:true})
  // The match ends with an opening of the song after about two minutes, or where the song grows most then.
  const fit=c=>c.size-Math.abs(c.t+age-WANT)/60,first=Math.max(soon,SHORTEST-age),late=Math.max(soon,100-age),last=cues.filter(c=>c.t>=first&&c.t<=LAST-age).sort((a,b)=>fit(b)-fit(a))[0]??grown(late,Math.max(late+4,120-age))
  const kept=[last];for(const c of cues.filter(c=>c.t>=soon&&c.t<=last.t-APART).sort((a,b)=>b.size-a.size))if(kept.every(k=>Math.abs(k.t-c.t)>=APART))kept.push(c)
  // Nobody waits longer than this for an opening.
  for(;;){
    kept.sort((a,b)=>a.t-b.t);let a,b;const i=kept.findIndex((k,n)=>{const was=kept[n-1]?.t??-open;a=Math.max(2,was+APART);b=k.t-APART;return k.t-was>LONGEST&&b>=a});if(i<0)break
    const m=(a+b)/2,w=Math.min(9,(b-a)/2);kept.push(grown(m-w,m+w))}
  const T=pulseOf(song.beats),to=last.t+1,beats=steady(song.beats.map(t=>[t-from,T]).filter(([t])=>t>0&&t<to),T,to).map(t=>Math.round((t+from)*HZ))
  // An opening that the song did not bring itself comes on a beat.
  const openings=kept.map(c=>{const t=Math.round((c.t+from)*HZ);return[c.ours?beats.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a):t,c.size]})
  return{beats:new Set(beats),openings:new Map(openings),end:openings.at(-1)[0]}
}
