import{HZ}from"./rules.mjs"
// A match out of what the radio knows of a song. The data may have holes: some songs have a beat every three seconds, or none for a quarter of a minute,
// and some let go every ten seconds, or once in two minutes. The match must not show it.
// song: {secs, beats: [seconds], cues: [{t, size 0..1}], level: [how loud, one number a second; may be left out]}. The first and third come from public/sea/cues.js.
// APART, LONGEST: so far apart are two openings, in seconds. SOON: none comes earlier in a match. SHORTEST, LAST, WANT: how long a match lasts.
const APART=18,LONGEST=45,SOON=9,SHORTEST=80,LAST=140,WANT=110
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
/** The whole song as a match hears it: every beat, and every moment in which the heart opens. It comes from the song alone, so whoever plays to this song meets the same ones, whenever they began.
 *  song: as above. Back come beats, a set of steps, and openings, [step, size] in their order. */
export function planOf(song){
  const{secs}=song,level=song.level??[],T=pulseOf(song.beats),beats=steady(song.beats.filter(t=>t>0&&t<secs).map(t=>[t,T]),T,secs+LAST).map(t=>Math.round(t*HZ)),kept=[]
  // The song's own, the great ones first. None is near its ends, for the songs before and after have theirs.
  for(const c of song.cues.filter(c=>c.t>=APART/2&&c.t<=secs-APART/2).sort((a,b)=>b.size-a.size||a.t-b.t))if(kept.every(k=>Math.abs(k.t-c.t)>=APART))kept.push(c)
  // Nobody waits long for an opening: where the song has none, there is one where it grows most.
  for(;;){
    kept.sort((a,b)=>a.t-b.t);let a,b;const i=[...kept,null].findIndex((k,n)=>{const was=kept[n-1];a=was?was.t+APART:APART/2;b=k?k.t-APART:secs-APART/2;return b>=a&&!(k&&was&&k.t-was.t<=LONGEST)});if(i<0)break
    kept.push({t:rise(level,a,b),size:.6,ours:true})}
  // An opening that the song did not bring itself comes on a beat.
  return{beats:new Set(beats),openings:kept.map(c=>{const t=Math.round(c.t*HZ);return[c.ours?beats.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a):t,c.size]})}
}
/** The rest of a match, from any moment of a song on. A match changes nothing in the plan of the song; it only chooses with which opening it ends. age: how long the match has lasted, open: how long ago the heart opened last. So a match can go on in the next song.
 *  calm: in so many seconds of the match nothing opens, because somebody is learning something else. most: it must end within so many seconds from now, with an opening of the song if one comes late enough.
 *  Times are the song's own, in steps of the rules. An end after the end of the song means: not in this one. */
export function matchFrom({beats,openings},from=0,{age=0,open=age,calm=0,most=Infinity}={}){
  const at=s=>(from+s)*HZ,near=([t,size])=>size-Math.abs(t/HZ-from+age-WANT)/60,soon=at(Math.max(2,SOON-open,calm-age)),after=openings.filter(([t])=>t>=soon)
  // It ends after about two minutes, with a great opening rather than a small one.
  const to=Math.min(LAST-age,most),last=after.filter(([t])=>t>=at(Math.min(SHORTEST-age,most*2/3))&&t<=at(to)).reduce((a,b)=>a&&near(a)>=near(b)?a:b,null)??[Math.round(at(Math.max(2,to))),.6],end=last[0]
  return{beats,openings:new Map([...after.filter(([t])=>t<end),last]),end}
}
