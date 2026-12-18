const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {lines} = require('./range_player.cjs');

function element(tag){
  return {
    tag,children:[],dataset:{},attrs:{},append(x){this.children.push(x)},
    replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},
    removeAttribute(k){delete this[k]},pause(){this.playing=false},
    play(){this.playing=true;return Promise.resolve()}
  };
}

test('only later occurrences of nonempty lines are marked',()=>{
  assert.deepEqual(lines('Hey!\n\nHEY\n\nthere'),[
    ['Hey!',false],['',false],['HEY',true],['',false],['there',false]
  ]);
});

test('each switch keeps the other choices and a missing take cannot play stale audio',()=>{
  const html = fs.readFileSync(path.join(__dirname,'range_player.html'),'utf8');
  const nodes = Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m=>[m[1],element()]));
  const document = {getElementById:id=>nodes[id],body:element(),createElement:element};
  const sessions = [0,1].map(i=>[0,1,2,3].map(j=>({title:'Song '+i,
    lines:lines('<b>'+i+j+'</b>\nHey\nhey'),audio:i&&j===3?null:'test'+i+j})));
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0].replace('/*SESSION*/',JSON.stringify(sessions)),{document});
  assert.equal(nodes.audio.playing,false);
  for(let i=0;i<2;i++)for(let j=0;j<4;j++){
    const choices={tracks:i,writers:j>>1,directions:j%2};
    for(const [id,n] of Object.entries(choices))nodes[id].children[n].onclick();
    for(const [id,n] of Object.entries(choices))assert.equal(nodes[id].children[n].attrs['aria-pressed'],'true');
    assert.equal(nodes.lyrics.children[0].textContent,'<b>'+i+j+'</b>\n');
    assert.equal(nodes.lyrics.children[2].tag,'strong');
    const ok=!!sessions[i][j].audio;
    assert.equal(nodes.audio.playing,ok);
    assert.equal(nodes.audio.src,ok?'data:audio/mpeg;base64,test'+i+j:undefined);
    assert.equal(nodes.audio.hidden,!ok);
  }
});
