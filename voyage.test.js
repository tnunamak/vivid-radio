const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const THREE = require("three");

const modules = ["orrery", "palace", "pollinator", "arbor", "cetacean", "voyage"];
function load(window, name) {
  const filename = "public/" + name + ".js";
  vm.runInNewContext(fs.readFileSync(filename, "utf8"), {window}, {filename});
}

function flight() {
  const window = {};
  for (const name of modules) load(window, name);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, .48, .1, 240);
  camera.position.z = 12;
  const world = window.createVoyage(THREE, scene);
  let t = 0;
  const quiet = {kick:0,pres:0,air:0};
  function step({dt=1/30, steer=false, bands=quiet, wave=-10}={}) {
    t += dt;
    world.update(t,dt,camera,bands,bands.kick,bands.kick,wave,steer,2);
  }
  return {scene,camera,world,step};
}

test("offline shell includes every world script before it is needed", () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const sw = fs.readFileSync("public/sw.js", "utf8");
  const build = html.indexOf("createVoyage(THREE");
  for (const name of modules) {
    const path = '"/' + name + (name === "voyage" ? '.js?v=12"' : '.js"');
    assert.ok(html.includes(path) && html.indexOf(path) < build, path);
    assert.ok(sw.includes(path), path);
  }
});

test("the journey crosses sectors without unbounded scene growth or invalid transforms", () => {
  const {scene,world,step} = flight();
  const objects = () => { let count=0; scene.traverse(()=>count++); return count; };
  const before=objects();
  const prev=new THREE.Vector3();
  for(let frame=0; frame<6000; frame++){
    prev.copy(world.origin);
    step();
    assert.ok(world.origin.distanceTo(prev)<.11);
    if(frame%30)continue;
    scene.updateMatrixWorld(true);
    scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    assert.equal(objects(), before);
  }
  assert.ok(world.origin.z < -500);
});

test("hold flight follows the camera through all six directions and freezes with zero dt", () => {
  const {world,step,camera}=flight();
  for(const axis of ["x","y","z"])for(const sign of [-1,1]){
    const target=camera.position.clone();
    target[axis]+=sign;
    camera.lookAt(target);
    const start=world.origin.clone();
    for(let i=0;i<100;i++)step({steer:true});
    assert.ok(sign*(world.origin[axis]-start[axis])>20,axis);
  }
  const frozen=world.origin.clone();
  for(let i=0;i<15;i++)step({dt:0,steer:true});
  assert.deepEqual(world.origin,frozen);
});

test("frequency bands leave distinct traces and an impulse stays at its point of origin", () => {
  const {scene,world,step}=flight();
  const uniforms=scene.children.find(m=>m.material?.uniforms?.score).material.uniforms;
  for(let i=0;i<12;i++)step({bands:{kick:1,pres:0,air:0}});
  assert.ok(world.music.bass>.8 && !world.music.mid && !world.music.air);
  const audio=uniforms.score.value.image.data;
  assert.ok(audio[0]>180 && audio[1]===0 && audio[2]===0);
  step({wave:.4});
  const here=world.origin.clone();
  for(let i=0;i<12;i++)step({wave:.4,bands:{kick:0,pres:1,air:.6}});
  assert.ok(audio[1]>audio[0] && audio[2]>0 && audio[12*4]>100);
  assert.ok(uniforms.front.value>3);
  assert.ok(uniforms.source.value.clone().add(world.origin).distanceTo(here)<1e-6);
});
