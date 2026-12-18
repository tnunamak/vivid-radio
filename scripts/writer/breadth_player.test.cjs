const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function element(){
  return {
    children:[],dataset:{},attrs:{},append(x){this.children.push(x)},
    setAttribute(k,v){this.attrs[k]=v},play(){this.played=true;return Promise.resolve()}
  };
}
test('the offline player traverses all takes, resets at a new prompt and stops at the end',()=>{
  const html = fs.readFileSync(path.join(__dirname,'breadth_player.html'),'utf8');
  const nodes = Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m=>[m[1],element()]));
  const document = {getElementById:id=>nodes[id],body:element(),createElement:element};
  const sessions = [0,1,2].map(i=>({title:'Song '+i,prompt:'Request '+i,
    takes:['base','first','repeat','fresh'].map((arm,j)=>({arm,words:'<b>'+i+j+'</b>',audio:'test'+i+j}))}));
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0].replace('/*SESSION*/',JSON.stringify(sessions)),{document});
  assert.equal(nodes.player.played,undefined);
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    assert.equal(nodes.lyrics.textContent,'<b>'+i+j+'</b>');
    assert.equal(nodes.player.src,'data:audio/mpeg;base64,test'+i+j);
    assert.equal(nodes.tracks.children[j].attrs['aria-pressed'],'true');
    assert.equal(nodes.sides.children[i].attrs['aria-pressed'],'true');
    assert.ok(nodes.credit.textContent);
    nodes.player.onended();
  }
  assert.equal(nodes.request.textContent,'Request 2');
  nodes.sides.children[1].onclick();
  assert.equal(nodes.player.src,'data:audio/mpeg;base64,test10');
  nodes.tracks.children[2].onclick();
  assert.ok(nodes.credit.textContent.includes('Three passes'));
  assert.equal(nodes.player.src,'data:audio/mpeg;base64,test12');
});

test('a two-writer pressing advances across both prompts without a third side',()=>{
  const html=fs.readFileSync(path.join(__dirname,'breadth_player.html'),'utf8');
  const nodes=Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m=>[m[1],element()]));
  const document={getElementById:id=>nodes[id],body:element(),createElement:element};
  const sessions=['Soul','Disco'].map(label=>({title:label,prompt:label,label,
    takes:['base','mixed'].map(arm=>({arm,words:arm,audio:label+arm}))}));
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0].replace('/*SESSION*/',JSON.stringify(sessions)),{document});
  assert.equal(nodes.tracks.children.length,2);
  assert.equal(nodes.sides.children[1].textContent,'Disco');
  for(const side of sessions)for(const t of side.takes){
    assert.equal(nodes.player.src,'data:audio/mpeg;base64,'+t.audio);
    assert.ok(nodes.credit.textContent);
    nodes.player.onended();
  }
  assert.equal(nodes.title.textContent,'Disco');
});
