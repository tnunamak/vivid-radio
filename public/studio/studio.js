import {audition} from './audition.mjs';
const player=audition(new Audio());
window.addEventListener('pagehide',()=>player.stop());
import {stages,states,notes,returns} from './pipeline.mjs';

const $ = id => document.getElementById(id);
function add(parent, tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}
function cover(parent,t) {
  if (!t?.cover || !/^[0-9a-f]{16}$/.test(t.id)) return;
  const img = add(parent,'img');
  img.alt = '';
  img.src = '/cover/'+t.id;
  img.onerror = () => img.remove();
}
const line = $('line');
line.style.setProperty('--n',stages.filter(s=>!s.parallel).length);
for (const [i,s] of stages.entries()) {
  const node = add(s.parallel?$('node-'+s.parallel):line,'div',null,s.parallel?'fork':'node');
  node.id = 'node-'+s.id;
  if (!s.parallel && s.group !== stages[i-1]?.group) add(node,'span',s.group,'movement');
  const link = add(node,'a');
  link.href = '#'+s.id;
  add(link,'span',s.name);
  add(link,'small',s.makes);
  if (s.id==='queue') add(node,'div',null,'beads').id='beads';
  const row = add($('ledger'),'article');
  row.id = s.id;
  const label = add(row,'a',(s.parallel?'↳  ':String(stages.slice(0,i+1).filter(v=>!v.parallel).length).padStart(2,'0')+'  ')+s.name);
  label.href = '#'+s.id;
  const content = add(row,'div');
  add(content,'p',s.how,'how');
  add(content,'div').id = 'data-'+s.id;
  row.onmouseenter = () => node.classList.add('lit');
  row.onmouseleave = () => node.classList.remove('lit');
}
for (const [rev,title,copy] of notes) {
  const row = add($('changes'),'article');
  add(row,'code',rev);
  const body = add(row,'div');
  add(body,'strong',title);
  add(body,'p',copy,'how');
}

let data, received, stale = false, busy = false;
const songId = () => new URL(location.href).searchParams.get('song');
function select(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('song',id);
  else url.searchParams.delete('song');
  history.replaceState(null,'',url);
  trace();
}
$('songs').onchange = e => select(e.target.value);
function update(key,value,fn) {
  const el = $(key), sig = JSON.stringify(value);
  if (el.signature===sig) return;
  el.signature=sig;
  el.replaceChildren();
  fn(el);
}
function trace() {
  const {current,queue,history:past} = data;
  const songs = [current,...queue,...past];
  const id = songId();
  const index = id ? songs.findIndex(t=>t?.id===id) : 0;
  const t = songs[index];
  const place = i => i===0?'On air':i<=queue.length?'Up next '+i:'History';
  const options = new Map([['','Follow live']]);
  songs.forEach((item,i)=>{
    if (item && !options.has(item.id)) options.set(item.id,place(i)+' · '+item.title);
  });
  if (id && !t) options.set(id,'Outside recent rotation');
  update('songs',[...options],el=>{
    for (const [value,title] of options) add(el,'option',title).value=value;
    el.disabled=false;
  });
  $('songs').value=id||'';
  $('place').textContent = 'Song trace'+(t?' / '+place(index):'');
  $('title').textContent = t?.title || (id?'Song outside recent rotation':'No song on air');
  $('version').textContent = t?'Produced by '+(t.studioVersion || 'an unversioned studio'):'Select another song to inspect its details.';
  for (const s of stages) {
    const pairs = t?s.trace(t,{index:index>queue.length?-1:index,recent:index>queue.length}):[];
    update('data-'+s.id,[t?.id,pairs,t?.cover,s.id==='time'?t?.timings:null],el=>{
      if (s.id==='time') player.stop();
      if (s.id==='cover' && t?.cover) cover(el,t);
      for (const [label,value] of pairs) {
        if (!value) continue;
        if (label==='Written lyrics' || label==='Reference credits') {
          const d = add(el,'details');
          add(d,'summary',label);
          add(d,'p',value,'artifact');
        } else {
          add(el,'small',label,'label');
          add(el,'p',value,'artifact');
        }
      }
      if (s.id==='time' && t) {
        const groups=returns(t.timings);
        if (!groups.length) return;
        const d=add(el,'details');
        const playable = g=>g.starts.filter(Number.isFinite);
        groups.sort((a,b)=>playable(b).length-playable(a).length);
        add(d,'summary','Hear repeated lines · '+groups.length);
        add(d,'p','Each clip starts up to two seconds early. A dash means no timing match. Pause the radio in any other tab first.','how');
        const status=add(d,'p','','how');
        status.setAttribute('role','status');
        d.ontoggle=()=>{ if (!d.open && d.isConnected) player.stop(); };
        for (const g of groups) {
          add(d,'p',g.text,'artifact');
          const buttons=add(d,'div',null,'clips');
          function clip(label,starts) {
            const button=add(buttons,'button',label);
            button.setAttribute('aria-pressed','false');
            button.onclick=()=>player.play(t.id,starts,button,status);
          }
          for (const n of g.starts) {
            if (n===null) add(buttons,'span','—');
            else clip('▶ '+Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'),[n]);
          }
          const starts=playable(g);
          if (starts.length>1) clip('Compare first & last',[starts[0],starts.at(-1)]);
        }
      }
    });
  }
  for (const b of document.querySelectorAll('[data-song]')) b.setAttribute('aria-pressed',String(b.dataset.song===t?.id));
}
function tick() {
  if (!data || stale) return;
  const {since,stage} = data.studio;
  const seconds = Math.max(0,Math.floor((data.serverNow+performance.now()-received-since)/1000));
  $('activity').textContent = 'Studio / '+stage+(since && stage!=='idle' && stage!=='paused'?' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'');
}
function render() {
  const {studio:s,current,queue} = data, p=s.production;
  const active = stages.find(v=>v.aliases?.includes(s.stage));
  $('sync').textContent='Connected';
  $('sync').title='Last update '+new Date(data.serverNow).toLocaleTimeString();
  $('headline').textContent = states[s.stage] || (s.detail || s.stage).replace(/^./,c=>c.toUpperCase());
  $('detail').textContent = s.stage==='retrying'||s.stage==='resting'?s.detail:p.writingAhead?(s.stage==='idle'?'Finishing one draft for the next open slot.':s.stage==='writing'?'Finishing the draft for this recording.':'Writing the next song in parallel.'):p.draftReady?'The next draft is ready.':s.stage==='paused'?'Production is paused.':s.stage==='idle'?'Recording resumes when a space opens.':'';
  tick();
  for (const stage of stages) {
    const el = $('node-'+stage.id);
    el.classList.toggle('working',active===stage);
    $(stage.id).classList.toggle('active',active===stage);
    el.classList.toggle('ready',stage.id==='queue' && s.stage==='idle');
  }
  $('draft').textContent = p.writingAhead?'Writing now':p.draftReady?'Draft ready':'On standby';
  $('draft').classList.toggle('hot',p.writingAhead);
  $('playout').textContent = !current?'Waiting':s.stage==='paused'?'On hold':'On air';
  line.classList.toggle('paused',s.stage==='paused');
  update('air',[current?.id,s.stage==='paused'],el=>{
    if (!current) return;
    const b=add(el,'button');
    b.dataset.song=current.id;
    b.setAttribute('aria-label','Trace '+current.title);
    b.onclick=()=>select(current.id);
    cover(b,current);
    const text=add(b,'span');
    add(text,'small',s.stage==='paused'?'Held on':'On air','label');
    add(text,'strong',current.title);
  });
  update('beads',queue.map(t=>[t.id,t.reserve]),el=>{
    for (const t of queue) {
      const b=add(el,'button',null,t.reserve?'backup':'fresh');
      b.title=(t.reserve?'Backup':'Fresh')+' · '+t.title;
      b.setAttribute('aria-label',b.title);
      b.dataset.song=t.id;
      b.onclick=()=>select(t.id);
      cover(b,t);
    }
  });
  const facts=$('facts');
  facts.replaceChildren();
  add(facts,'span',s.ready+' / '+s.target+' fresh','fresh');
  add(facts,'span',s.backfill+' backup'+(s.backfill===1?'':'s'));
  add(facts,'span',p.ratio==null?'Warming up':p.ratio.toFixed(2)+'× playback speed');
  add(facts,'span',p.completed+' made · '+p.rejected+' rejected · '+p.failed+' failed since startup');
  add(facts,'span',s.studioVersion);
  trace();
}
async function refresh() {
  if (busy || document.hidden) return;
  busy=true;
  try {
    const res=await fetch('/api/state?preview=1',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error();
    const next=await res.json();
    if (!next.studio?.production || !Array.isArray(next.queue) || !Array.isArray(next.history)) throw Error();
    data=next;
    received=performance.now();
    stale=false;
    render();
  } catch {
    stale=true;
    $('sync').textContent=data?'Last snapshot · retrying':'Offline · retrying';
  } finally { busy=false; }
}
document.addEventListener('visibilitychange',refresh);
setInterval(refresh,15000);
setInterval(tick,1000);
refresh();

const compact = matchMedia('(max-width:950px)');
function placeQueue() {
  $(compact.matches?'queue':'node-queue').append($('beads'));
}
compact.addEventListener('change',placeQueue);
placeQueue();
