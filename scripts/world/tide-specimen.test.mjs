import test from "node:test";
import assert from "node:assert/strict";
import {tideSpecimen} from "../../public/tide-specimen.mjs";

const number="-?[0-9]+(?:\\.[0-9]+)?";
function attr(tag,key) {
  const match=tag.match(new RegExp("\\b"+key+'="([^"]*)"'));
  return match?.[1];
}
function check(svg) {
  assert.ok(svg.length<7800);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false">'));
  assert.ok(svg.endsWith("</svg>"));
  const items=svg.slice(svg.indexOf(">")+1,-6);
  const tags=items.match(/<(?:ellipse|path) [^<>]+\/>/g)??[];
  assert.equal(tags.join(""),items,"fixed, self-closing illustration primitives");
  assert.ok(tags.length>=18);
  for(const tag of tags){
    assert.doesNotMatch(tag,/\s(?:id|href|style|class|on[a-z]+)=|url\(/i);
    const color=attr(tag,"fill");
    assert.match(color,/^(?:none|#[0-9a-f]{6})$/);
    if(tag.startsWith("<path")){
      const d=attr(tag,"d");
      assert.match(d,/^M[MCQSZ0-9.\s-]+$/);
      const vals=d.match(new RegExp(number,"g")).map(Number);
      assert.equal(vals.length%2,0);
      const pad=Number(attr(tag,"stroke-width")??0)/2;
      assert.ok(vals.every(x=>x>=2+pad&&x<=94-pad),"path hull and stroke fit the transparent crop");
    }else{
      const x=Number(attr(tag,"cx")),y=Number(attr(tag,"cy")),rx=Number(attr(tag,"rx")),ry=Number(attr(tag,"ry"));
      assert.ok(rx>0&&ry>0);
      assert.ok(x-rx>=2&&x+rx<=94&&y-ry>=2&&y+ry<=94);
    }
  }
  return tags;
}

test("geometry and safe markup stay bounded across varied integer and external seeds",()=>{
  for(let i=-120;i<240;i++) check(tideSpecimen(i));
  for(const seed of ['"><script>alert(1)</script>',"<image href='https://example.com'>",Infinity,NaN,null,{}]){
    const svg=tideSpecimen(seed);
    check(svg);
    assert.doesNotMatch(svg,/<script|<image|https:\/\/example\.com|alert\(1\)/);
  }
});

test("family differences survive removing pigment; every family spans independent palettes",()=>{
  const families=new Map(), outlines=new Set();
  for(let seed=0;seed<180;seed++){
    const svg=tideSpecimen(seed);
    const shell=svg.match(/<path [^>]+stroke-width="2\.35"[^>]*\/>/)?.[0];
    assert.ok(shell);
    const d=attr(shell,"d"), pigment=attr(shell,"fill");
    const folds=(d.match(/Q/g)??[]).length;
    if(!families.has(folds))families.set(folds,new Set());
    families.get(folds).add(pigment);
    outlines.add(d);
  }
  assert.deepEqual([...families.keys()].sort((a,b)=>a-b),[4,5,6,8]);
  assert.ok([...families.values()].every(colors=>colors.size===4));
  assert.ok(outlines.size>160);
});

test("same seed reproduces the exact archival miniature independent of request order",()=>{
  for(const seed of [0,-92,2**32-1,"garden/13","garden/14"]){
    const a=tideSpecimen(seed);
    for(let i=0;i<20;i++)tideSpecimen(i+380);
    assert.equal(tideSpecimen(seed),a);
  }
  assert.notEqual(tideSpecimen("garden/13"),tideSpecimen("garden/14"));
});
