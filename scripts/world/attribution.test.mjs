import test from "node:test"
import assert from "node:assert/strict"
import {attributeLight} from "./attribution.mjs"

function probe(fail) {
  const child = visible => ({
    visible, children:[], isMesh:true, material:{type:"test"},
    traverseVisible(fn){if(this.visible)fn(this)}, traverse(fn){fn(this)}
  })
  const children=[child(true),child(false),child(true)]
  const initial={}, scratch={dispose(){this.disposed=true}}
  let target=initial
  const renderer={
    getRenderTarget:()=>target, setRenderTarget:t=>{target=t},
    render(){if(fail && !children[2].visible)throw Error("draw failed")},
    readRenderTargetPixels(t,x,y,w,h,data){
      assert.equal(t,scratch)
      // The first root masks a brighter background. The last lights a pixel
      // exactly at threshold. A dim pixel must never contribute to the loss.
      data.set([185,185,185,0,184,184,184,255])
      if(!children[0].visible)data.fill(255)
      if(!children[2].visible)data.fill(0)
    }
  }
  globalThis.window={rig:{scene:{children},renderer,rt:{width:2,height:1,clone:()=>scratch}}}
  try {return attributeLight()}
  finally {
    delete globalThis.window
    assert.equal(target,initial)
    assert.equal(scratch.disposed,true)
    assert.deepEqual(children.map(c=>c.visible),[true,false,true])
  }
}

test("only positive loss on initially bright pixels counts",()=>{
  const {bright,ranked}=probe(false)
  assert.equal(bright,1)
  assert.deepEqual(ranked.map(r=>[r.index,r.removed,r.loss]),[[2,1,185/255],[0,0,0]])
})
test("a failed draw leaves the next frame intact",()=>{
  assert.throws(()=>probe(true),/draw failed/)
})
