import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync,readdirSync} from "node:fs"
import {join,relative} from "node:path"
import ts from "typescript"

const raw=new Set(("beat pulse bass mid air energy level drop count accent kick snare shimmer "+
  "swell pitch pitchHz frequency center centre centroid spectralCenter spectralCentre").split(" "))
const seeds=new Set(["music","musicFrame","liveMusic","audibleMusic"])
const name=n=>n&&((ts.isIdentifier(n)||ts.isStringLiteralLike(n))?n.text:null)
const unwrap=n=>{while(n&&ts.isParenthesizedExpression(n))n=n.expression;return n}
function rawReads(code,file="body.js") {
  const source=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true)
  const nodes=[]
  const walk=n=>{nodes.push(n);ts.forEachChild(n,walk)}
  walk(source)
  const carriers=new Set(seeds)
  const carries=input=>{
    const n=unwrap(input)
    if(!n)return false
    if(ts.isIdentifier(n))return carriers.has(n.text)
    if(ts.isPropertyAccessExpression(n)||ts.isElementAccessExpression(n))
      return seeds.has(name(n.name??n.argumentExpression))
    if(ts.isObjectLiteralExpression(n))
      return n.properties.some(p=>ts.isSpreadAssignment(p)&&carries(p.expression))
    if(ts.isConditionalExpression(n))return carries(n.whenTrue)||carries(n.whenFalse)
    return ts.isCallExpression(n)&&name(n.expression)==="sampleMusic"
  }
  for(let size=-1;size!==carriers.size;) {
    size=carriers.size
    for(const n of nodes) {
      if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&carries(n.initializer))carriers.add(n.name.text)
      if(ts.isParameter(n)&&ts.isIdentifier(n.name)&&/\bMusicFrame\b/.test(n.getFullText(source)))carriers.add(n.name.text)
      if(ts.isBindingElement(n)&&ts.isObjectBindingPattern(n.parent)&&seeds.has(name(n.propertyName??n.name))&&ts.isIdentifier(n.name))carriers.add(n.name.text)
      if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&ts.isIdentifier(n.left)&&carries(n.right))
        carriers.add(n.left.text)
    }
  }
  const seen=[]
  const add=(n,key)=>{if(raw.has(key))seen.push(`${file}:${source.getLineAndCharacterOfPosition(n.getStart(source)).line+1}: ${key}`)}
  for(const n of nodes) {
    if((ts.isPropertyAccessExpression(n)||ts.isElementAccessExpression(n))&&carries(n.expression))
      add(n,name(n.name??n.argumentExpression))
    if(ts.isVariableDeclaration(n)&&ts.isObjectBindingPattern(n.name)&&carries(n.initializer))
      for(const el of n.name.elements)add(el,name(el.propertyName??el.name))
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&carries(n.right)&&ts.isObjectLiteralExpression(unwrap(n.left)))
      for(const el of unwrap(n.left).properties)add(el,name(el.name))
  }
  return seen
}
function* files(dir) {
  for(const entry of readdirSync(dir,{withFileTypes:true})) {
    const path=join(dir,entry.name)
    if(entry.isDirectory())yield* files(path)
    else if(/\.[cm]?js$/.test(path))yield path
  }
}
test("the picture reads musical fields through drives, not the frame or a copied frame",()=>{
  const results=[]
  for(const path of files("public")) {
    // This module alone computes and binds the live frame before sharing it.
    if(relative("public",path)==="world-clock.js")continue
    // The new sea has its own fixed list of inputs, made from the stored score alone. scripts/sea.test.mjs guards it.
    if(relative("public",path).startsWith("sea/"))continue
    results.push(...rawReads(readFileSync(path,"utf8"),path))
  }
  assert.deepEqual(results,[])
})
test("the boundary catches planted reads through a named frame, alias, copy and destructuring",()=>{
  for(const sample of [
    "function update(music) { return music?.bass }",
    "const frame=world.music; const output={...frame}; render(output[\"shimmer\"])",
    "const sound=music; const {energy:shine}=sound",
    "const {music:copy}=world; render(copy.mid)"
  ])assert.equal(rawReads(sample).length,1,sample)
  assert.deepEqual(rawReads("render(music.drives[\"sky.glow\"].value, music.time); paint({bass:1}.bass)"),[])
})
