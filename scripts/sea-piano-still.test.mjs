import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {createPiano} from "../public/sea/dream-piano.js"

test("reduced motion leaves the keys fixed and still plays their lights",()=>{
  const box=createPiano({THREE,water:{glsl:"",uniforms:{}},quality:{detail:.55},reduced:true},{})
  const camera=new THREE.PerspectiveCamera(50,.55,.05,220);camera.position.set(0,4,20);camera.lookAt(0,0,0);camera.updateMatrixWorld();box.object.updateMatrixWorld()
  let bright=0
  try{for(let n=0;n<420;n++){const music={level:.8,hitKick:n===20||n===135?1:0,hitSnare:n===62||n===177?1:0,hitSwell:0,gather:n>220&&n<300?.5:0,release:n===300?1:0,low:.4,pres:.3,air:.3,harmonic:.5,hush:0,intimacy:.2}
    box.step({dt:1/60,life:.5,music,camera});assert.ok(box.play.press.every(x=>x===0));bright=Math.max(bright,...box.play.energy)
  }assert.ok(bright>.1)}finally{box.dispose()}
})
