import assert from "node:assert/strict"
import test from "node:test"
import {THREE} from "./made.mjs"
import {Software, Weigh, operations, spearman} from "./weigh.mjs"
const plate = (name,z,width,x=0) => {const m=new THREE.Mesh(new THREE.PlaneGeometry(width,2),new THREE.ShaderMaterial({vertexShader:"void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"void main(){gl_FragColor=vec4(1.);}"}));m.name=name;m.position.set(x,0,z);return m}
test("three plates pass the same depth buffer in both orders",async()=>{
  const chip=new Software(16,16)
  try{const info=await chip.ready();assert.match(info.renderer,/llvmpipe|softpipe|swiftshader|software/i)
    const meter=new Weigh(chip,{width:16,height:16,fullWidth:16,fullHeight:16}),scene=new THREE.Scene(),eye=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);eye.position.z=5;eye.lookAt(0,0,0)
    const far=plate("far",0,2),middle=plate("middle",1,2),near=plate("near",2,1,-.5);scene.add(far,middle,near)
    far.renderOrder=0;middle.renderOrder=1;near.renderOrder=2
    assert.deepEqual((await meter.picture(scene,eye)).map(d=>[d.id,d.dots,d.error]),[["far",256,undefined],["middle",256,undefined],["near",128,undefined]])
    near.renderOrder=0;middle.renderOrder=1;far.renderOrder=2
    assert.deepEqual((await meter.picture(scene,eye)).map(d=>[d.id,d.dots,d.error]),[["near",128,undefined],["middle",128,undefined],["far",0,undefined]])
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  }finally{chip.close()}
})
test("the software chip runs displaced vertices, discard and depth flags",async()=>{
  const chip=new Software(16,16)
  try{await chip.ready();const meter=new Weigh(chip,{width:16,height:16,fullWidth:16,fullHeight:16}),scene=new THREE.Scene(),eye=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);eye.position.z=5;eye.lookAt(0,0,0)
    const near=plate("displaced",2,1,-.5);near.material.vertexShader="varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(1.,0.,0.),1.);}"
    near.material.fragmentShader="varying vec2 q;void main(){if(q.x<.5)discard;gl_FragColor=vec4(1.);}"
    const far=plate("far",0,2);near.renderOrder=0;far.renderOrder=1;scene.add(near,far)
    const rows=await meter.picture(scene,eye);assert.deepEqual(rows.map(d=>[d.id,d.dots,d.fallback,d.error]),[["displaced",64,false,undefined],["far",192,false,undefined]])
    near.material.depthWrite=false;assert.deepEqual((await meter.picture(scene,eye)).map(d=>d.dots),[64,256])
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  }finally{chip.close()}
})
test("rank ties are averaged and shader weight ignores comments",()=>{assert.equal(spearman([1,2,3],[3,2,1]),-1);assert.equal(spearman([1,1,2],[1,1,2]),1);assert.equal(operations("/* texture2D(x,y) */ 1.+2."),operations("1.+2."));assert.ok(operations("texture2D(t,q)")>operations("a+b"))})

test("instanced transforms and sidedness are actual vertex draws",async()=>{
  const chip=new Software(16,16)
  try{await chip.ready();const meter=new Weigh(chip,{width:16,height:16,fullWidth:16,fullHeight:16}),scene=new THREE.Scene(),eye=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);eye.position.z=5;eye.lookAt(0,0,0)
    const g=new THREE.PlaneGeometry(1,2),mat=new THREE.ShaderMaterial({vertexShader:"void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",fragmentShader:"void main(){gl_FragColor=vec4(1.);}"})
    const panels=new THREE.InstancedMesh(g,mat,2);panels.name="panels";panels.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-.5,0,0));panels.setMatrixAt(1,new THREE.Matrix4().makeTranslation(.5,0,0));panels.frustumCulled=false;scene.add(panels)
    const back=plate("backface",1,2);back.material.side=THREE.BackSide;back.renderOrder=1;scene.add(back)
    assert.deepEqual((await meter.picture(scene,eye)).map(d=>[d.id,d.dots,d.error]),[["panels",256,undefined],["backface",0,undefined]])
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  }finally{chip.close()}
})
