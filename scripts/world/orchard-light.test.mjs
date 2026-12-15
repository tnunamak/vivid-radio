import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {createHash} from "node:crypto"
import * as THREE from "three"

// Lighting must not move wood or leaves. The tree's light is a baked
// `shade` attribute (xyz: direction to the dominant occluder, scaled by how
// much sky it hides; w: depth under the canopy) plus a fragment shader that
// reads `orchardKey` and `orchardMood`. No GPU is needed to check the data.
const window={}
runInNewContext(readFileSync("public/orchard-tree.js","utf8"),{window})
const forms=[0,1,2]

function mulberry(seed){
  let a=seed,draws=0
  const random=()=>{
    draws++;a=(a+0x6D2B79F5)|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return((t^t>>>14)>>>0)/4294967296
  }
  random.draws=()=>draws
  return random
}
const build=form=>{
  const random=mulberry(11+form*3571)
  return {tree:window.orchardTree(THREE,random,form),random}
}
// Everything that makes the form, and nothing the lighting adds.
function geometryDigest({levels,sun,bud,hull}){
  const h=createHash("sha256")
  for(const k of ["position","normal","ink"])h.update(Buffer.from(levels[2].attributes[k].array.buffer))
  for(const l of levels){h.update(Buffer.from(l.index.array.buffer));h.update(String(l.drawRange.count))}
  h.update(JSON.stringify([sun,bud,hull]))
  return h.digest("hex").slice(0,24)
}
// Digests and random draw count of the tree before lighting was added.
const BEFORE=[["1ca9abfd0f64fa3eee2bf699",6838],["f146af67723042a620ba0499",6838],["7b40dc21cf7a591370751093",6838]]

// The bar every baked shade must clear. Returns the measurements.
function measureShade(geometry){
  const {position,ink,shade}=geometry.attributes
  assert.equal(shade.itemSize,4)
  assert.equal(shade.count,position.count)
  const leaf={cover:[],depth:[],low:[],high:[]},wood={cover:[]}
  let top=-Infinity,bottom=Infinity
  for(let i=0;i<position.count;i++)if(ink.array[i*4]===2){top=Math.max(top,position.array[i*3+1]);bottom=Math.min(bottom,position.array[i*3+1])}
  const mid=(top+bottom)/2
  for(let i=0;i<position.count;i++){
    const [x,y,z,w]=[0,1,2,3].map(k=>shade.array[i*4+k])
    for(const v of [x,y,z,w])assert.ok(Number.isFinite(v),"finite at "+i)
    const cover=Math.hypot(x,y,z)
    assert.ok(cover<=1+1e-5,"cover is a share at "+i)
    assert.ok(w>=-1e-6&&w<=1+1e-6,"depth is a share at "+i)
    const kind=ink.array[i*4]
    if(kind>=3)assert.equal(cover+w,0,"the fruit carries no baked shade")
    else if(kind===2){
      leaf.cover.push(cover);leaf.depth.push(w)
      ;(position.array[i*3+1]>mid?leaf.high:leaf.low).push(w)
    }else wood.cover.push(cover)
  }
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
  const spread=a=>{const s=[...a].sort((p,q)=>p-q);return s[Math.floor(s.length*.9)]-s[Math.floor(s.length*.1)]}
  const m={leafSpread:spread(leaf.cover),woodSpread:spread(wood.cover),
    depthSpread:spread(leaf.depth),canopyGradient:mean(leaf.low)-mean(leaf.high)}
  assert.ok(m.leafSpread>=.15,"leaves differ in cover: "+m.leafSpread)
  assert.ok(m.woodSpread>=.3,"wood differs in cover: "+m.woodSpread)
  assert.ok(m.depthSpread>=.3,"leaves differ in canopy depth: "+m.depthSpread)
  assert.ok(m.canopyGradient>=.1,"lower leaves sit deeper than upper: "+m.canopyGradient)
  return m
}

test("lighting leaves every vertex, index, level, hull and random draw as it was",()=>{
  forms.forEach(form=>{
    const {tree,random}=build(form)
    assert.equal(geometryDigest(tree),BEFORE[form][0],"form "+form+" geometry changed")
    assert.equal(random.draws(),BEFORE[form][1],"form "+form+" draws a different random stream")
    assert.equal(tree.levels.length,3)
    assert.equal(tree.levels[2].attributes.position.count,28407)
  })
})

test("baked shade is deterministic, bounded and shared by every level",()=>{
  for(const form of forms){
    const a=build(form).tree,b=build(form).tree
    assert.deepEqual([...a.levels[2].attributes.shade.array],[...b.levels[2].attributes.shade.array])
    for(const level of a.levels)assert.equal(level.attributes.shade,a.levels[0].attributes.shade)
    measureShade(a.levels[2])
  }
})

test("shade tells the canopy from open air; a flat shade is refused",()=>{
  const {tree}=build(1)
  measureShade(tree.levels[2])
  // Negative controls: a tree with no baked shade, and one with every point
  // equally covered, must both fail the bar the real tree clears.
  const flat=tree.levels[2].clone()
  flat.setAttribute("shade",new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.shade.array.length),4))
  assert.throws(()=>measureShade(flat),/differ in cover/)
  const even=tree.levels[2].clone(),buf=new Float32Array(even.attributes.shade.array.length)
  for(let i=0;i<buf.length;i+=4)if(even.attributes.ink.array[i]<3){buf[i+1]=.5;buf[i+3]=.5}
  even.setAttribute("shade",new THREE.Float32BufferAttribute(buf,4))
  assert.throws(()=>measureShade(even),/differ in cover/)
})

test("the material takes the key and mood, with calm defaults inside range",()=>{
  const clock={value:new THREE.Vector4()},sap={value:new THREE.Vector4()}
  const material=window.orchardBark(THREE,clock,sap)
  const {orchardKey,orchardMood}=material.uniforms
  assert.ok(Math.abs(orchardKey.value.length()-1)<1e-9,"the key is a unit direction")
  assert.ok(orchardKey.value.y>0,"the default key shines from above")
  assert.ok(orchardMood.value.toArray().every(v=>v>=0&&v<=1),"mood is 0..1")
  // Both are declared where they are read, so a caller's value reaches the
  // pixels; the bake reaches the fragment through the same varying.
  for(const name of ["orchardKey","orchardMood"]){
    assert.ok(material.fragmentShader.includes("uniform")&&material.fragmentShader.includes(name),name+" in fragment")
  }
  assert.match(material.vertexShader,/attribute vec4 shade;/)
  assert.match(material.vertexShader,/occ=shade/)
  assert.match(material.fragmentShader,/varying vec4 mark,occ;/)
  // The fruit keeps its own path: the key and shade never reach it.
  assert.match(material.fragmentShader,/float strength=mark\.x>3\.5\?sap\.y:sap\.z;/)
})
