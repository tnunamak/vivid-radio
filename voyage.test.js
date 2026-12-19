const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const THREE = require("three");

const modules = ["travelling-light", "weather", "orrery", "palace", "pollinator", "arbor", "cetacean", "shoal", "flock", "bloom", "anemone", "migration", "choir", "crossing", "pilot", "tides", "voyage"];
function load(window, name) {
  window.window = window;
  const filename = "public/" + name + ".js";
  vm.runInNewContext(fs.readFileSync(filename, "utf8"), window, {filename});
}

const clocks=vm.createContext({});
vm.runInContext(fs.readFileSync("public/world-clock.js","utf8"),clocks);
vm.runInContext(fs.readFileSync("public/swimmers.js","utf8"),clocks);
const silence={beat:false,kick:0,snare:0,swell:0};

function flight() {
  const window = {};
  for (const name of modules) load(window, name);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, .48, .1, 240);
  camera.position.z = 12;
  const world = window.createVoyage(THREE, scene);
  // Simulate a player who steers toward the view. Production supplies
  // its own aim from input, independent of any camera easing.
  world.pilot.aim=camera.quaternion;
  let t = 0;
  const sample=clocks.createMusicFrame();
  const quiet = {kick:0,pres:0,air:0};
  function step({dt=1/30, steer=false, bands=quiet, wave=-10, intent}={}) {
    t += dt;
    world.update(t,dt,camera,sample("a",t,dt,true,false,{low:0,...bands},silence),wave,steer,2,intent);
  }
  return {scene,camera,world,step,sample};
}

test("offline shell includes every world script before it is needed", () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const sw = fs.readFileSync("public/sw.js", "utf8");
  assert.ok(!html.includes("/passage-school.js") && !sw.includes("/passage-school.js"),
    "The rehearsal school must stay out of the listener download");
  const build = html.indexOf("mountWorld(");
  for (const landmark of ["pollinator", "arbor", "cetacean"]) {
    assert.ok(html.indexOf('"/travelling-light.js"') < html.indexOf('"/' + landmark + '.js'), landmark + " needs the shared light rule first");
  }
  const rendererVersion = html.match(/"\/world[.]js[?]v=(\d+)"/)?.[1];
  assert.ok(rendererVersion && html.includes(`"/voyage.js?v=${rendererVersion}"`),
    "Renderer and flight must advance together across a cached upgrade");
  assert.ok(html.indexOf("/section-timeline.js") < html.indexOf("/weather.js"),
    "Weather must load the section timeline first");
  for (const name of [...modules,"section-timeline","weather","rhythm","world-clock","swimmers","jellyfish","orchard-sky","orchard-tree","orchard-life","orchard","world"]) {
    const path = html.match(new RegExp(`"/${name}[.]js(?:[?]v=[0-9]+)?"`))?.[0];
    assert.ok(path, name);
    assert.ok(html.includes(path) && html.indexOf(path) < build, path);
    assert.ok(sw.includes(path), path);
  }
});

test("a changed script reaches a returning listener on the next load; the stored copy serves only without the network", async () => {
  const origin = "https://station.test", handlers = {}, stored = new Map();
  const reply = (body, ok = true) => ({ok, status: ok ? 200 : 502, body, clone() { return this; }});
  let network;
  vm.runInNewContext(fs.readFileSync("public/sw.js", "utf8"), {
    URL, location: {origin}, fetch: req => network(req),
    self: {addEventListener: (name, fn) => { handlers[name] = fn; }},
    caches: {
      open: async () => ({put: async (req, res) => { stored.set(req.url, res); }}),
      match: async req => stored.get(typeof req === "string" ? origin + req : req.url),
    },
  });
  const ask = path => {
    let answer = null;
    handlers.fetch({request: {method: "GET", url: origin + path}, respondWith: reply => { answer = reply; }});
    return answer;
  };
  const script = "/world.js?v=1";
  stored.set(origin + script, reply("stored"));
  network = async () => reply("changed");
  assert.equal((await ask(script)).body, "changed", "the same address must deliver the changed script");
  await new Promise(setImmediate);
  assert.equal(stored.get(origin + script).body, "changed", "the stored copy follows the network");
  network = async () => { throw new TypeError("offline"); };
  assert.equal((await ask(script)).body, "changed", "no network: the stored copy");
  network = async () => reply("bad gateway", false);
  assert.equal((await ask(script)).body, "changed", "a failing server: the stored copy");
  await new Promise(setImmediate);
  assert.equal(stored.get(origin + script).body, "changed", "a failure is never stored");
  assert.equal((await ask("/never-stored.js")).ok, false, "with no stored copy the failure shows");
  for (const live of ["/api/state", "/audio/0123456789abcdef", "/s/room", "/studio/score.html"])
    assert.equal(ask(live), null, live + " stays with the network alone");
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
  assert.ok(world.music.drives["voyage.wakeLow"].value>.8 && !world.music.drives["voyage.waterVoice"].value && !world.music.drives["voyage.waterAir"].value);
  const audio=uniforms.score.value.image.data;
  assert.ok(audio[0]>180 && audio[1]===0 && audio[2]===0);
  step({wave:.4});
  const here=world.origin.clone();
  for(let i=0;i<12;i++)step({wave:.4,bands:{kick:0,pres:1,air:.6}});
  assert.ok(audio[1]>audio[0] && audio[2]>0 && audio[12*4]>100);
  assert.ok(uniforms.front.value>3);
  assert.ok(uniforms.source.value.clone().add(world.origin).distanceTo(here)<1e-6);
});

test("coasting preserves a chosen heading until the listener recenters", () => {
  const {world,step,camera}=flight();
  camera.lookAt(camera.position.clone().add(new THREE.Vector3(1,0,0)));
  for(let i=0;i<45;i++)step({steer:true});
  const start=world.origin.clone();
  camera.lookAt(0,0,0);
  for(let i=0;i<120;i++) step();
  assert.ok(world.origin.x-start.x>10);
  assert.ok(Math.abs(world.origin.z-start.z)<1);
  world.resumeTour();
  for(let i=0;i<120;i++) step();
  assert.ok(world.origin.z-start.z < -8);
});

test("the guided route threads the opening in the first city across different tempos",()=>{
  for(const kick of [0,.55,1]){
    const {world,step,scene}=flight();
    const city=scene.getObjectByName("passage");
    for(let i=0;i<900;i++){
      step({bands:{kick,pres:.3,air:.1}});
      if(world.origin.z<=-67) break;
    }
    assert.ok(Math.abs(city.position.z)<.2);
    assert.ok(Math.hypot(city.position.x,city.position.y)<1.2);
  }
});

test("hover stops travel while music and animals continue, then restores the course",()=>{
  const {world,step}=flight();
  step({steer:true});
  world.toggleHover();
  for(let i=0;i<100;i++)step();
  const start=world.origin.clone(),phase=world.glide;
  for(let i=0;i<60;i++) step({bands:{kick:.75,pres:.6,air:.4}});
  assert.ok(world.origin.distanceTo(start)<.001);
  assert.ok(world.glide>phase+2);
  world.toggleHover();
  for(let i=0;i<60;i++)step();
  assert.ok(world.origin.z<start.z-4);
});

test("returning across districts restores the skyline and its musical growth in the same buffers",()=>{
  const {world,scene,camera,step}=flight();
  const towers=scene.children.find(o=>o.geometry?.attributes.site);
  const {site,life}=towers.geometry.attributes;
  const read=()=>Array.from(site.array.slice(0,4*towers.geometry.instanceCount/site.meshPerAttribute));
  camera.position.set(-12,0,0);camera.lookAt(0,0,0);
  world.origin.set(29,0,0);
  step({dt:0});
  const first=read();
  assert.ok(first.length>0);
  step({steer:true});
  world.toggleHover();
  for(let i=0;i<90;i++)step({bands:{kick:1,pres:.6,air:.4}});
  const grown=Array.from(life.array.slice(0,first.length/4));
  assert.ok(grown.some(v=>v>.1));
  for(let i=0;i<150;i++){
    world.origin.set(i*59,i*-25,i*37);
    step({dt:0});
    assert.ok(towers.geometry.instanceCount<=site.count*site.meshPerAttribute);
    assert.equal(towers.geometry.attributes.site.array,site.array);
  }
  world.origin.set(29,0,0);
  step({dt:0});
  assert.deepEqual(read(),first);
  assert.deepEqual(Array.from(life.array.slice(0,grown.length)),grown);
});

test("turning away culls the city without losing its world position",()=>{
  const {scene,camera,step}=flight();
  step({dt:0});
  const city=scene.getObjectByName("passage");
  assert.ok(city.visible);
  const start=city.position.clone();
  camera.lookAt(0,0,20);
  step({dt:0});
  assert.equal(city.visible,false);
  camera.lookAt(0,0,0);
  step({dt:0});
  assert.ok(city.visible && city.position.equals(start));
});

test("the six-axis flight draws less geometry on the low tier without changing course",()=>{
  function profile(tier){
    const {world,scene,camera,sample}=flight();
    let triangles=0;
    const count=o=>{
      if(!o.isMesh)return;
      const g=o.geometry;
      triangles+=(g.index||g.attributes.position).count/3*(g.instanceCount??o.count??1);
    };
    for(let i=0;i<750;i++){
      if(i%125===0){
        camera.position.set(0,0,0).setComponent(Math.floor(i/250),i%250===0?15:-15);
        camera.lookAt(0,0,0);
      }
      world.update(i/25,.04,camera,sample("a",i/25,.04,true,false,{kick:.3,low:.55,pres:.45,air:.2},silence),-10,true,tier);
      scene.traverseVisible(count);
    }
    return {mean:Math.round(triangles/750),end:world.origin};
  }
  const high=profile(2),low=profile(0);
  assert.deepEqual(high.end,low.end);
  assert.ok(low.mean<high.mean*.95);
  assert.ok(high.mean<350000,'check for lost culling, mean triangles '+high.mean);
});

test("the moth and whale can be picked and piloted across sectors without duplicating their rigs", () => {
  for (const [index,x,y,z] of [[0,1,6.2,-85],[1,0,8,-166]]) {
    const {scene,world,camera,step}=flight();
    world.origin.set(x,y,z);
    step();
    scene.updateMatrixWorld(true);
    const animal=world.mounts[index], node=animal.j.group;
    const center=node.children[0].getWorldPosition(new THREE.Vector3());
    const ray=new THREE.Raycaster(camera.position,center.sub(camera.position).normalize());
    assert.equal(world.pickAnimal(ray,1),null);
    assert.ok(world.pickAnimal(ray,Infinity)===animal,animal.label);
    world.mountAnimal(animal);
    world.pilot.axis.set(1,0,0);
    world.pilot.sprint=true;
    const count=scene.children.length;
    for(let n=0;n<500;n++){
      step();
      assert.ok(node.visible && node.position.length()<30);
      assert.ok(node.quaternion.toArray().every(Number.isFinite));
    }
    assert.ok(world.origin.x>224);
    assert.equal(scene.children.length,count);
    world.pilot.axis.set(0,1,0);
    for(let n=0;n<60;n++)step();
    assert.ok(world.velocity.y>10);
    world.mountAnimal(null);
    for(let n=0;n<200;n++)step();
    assert.equal(animal.departure,0);
    assert.equal(world.pilot.mount,null);
  }
});

test("only the rider inherits travel and the crown turns into the velocity vector",()=>{
  const window={};load(window,"shoal");
  const animals=[0,1,2].map(i=>({j:{group:new THREE.Group()}}));
  const [a,b,c]=animals.map(item=>item.j);
  b.group.position.set(4,3,-8); c.group.position.set(-6,1,-3);
  const school=window.createShoal(THREE,animals,clocks.createSwimmers);
  const origin=new THREE.Vector3(),velocity=new THREE.Vector3(0,0,-9);
  let t=0;
  function step(j) {
    t+=1/60;
    school.prepare(j,origin,1/60);
    origin.addScaledVector(velocity,1/60);
    school.update(origin,velocity,j,t,1/60,{mid:.4},()=>.6);
  }
  const position=j=>j.group.position.clone().add(origin);
  const aligned=j=>new THREE.Vector3(0,1,0).applyQuaternion(j.group.quaternion).dot(velocity.clone().normalize());
  step(a);
  const start=position(b);
  for(let i=0;i<60;i++)step(a);
  assert.ok(position(b).distanceTo(start)<3);
  assert.ok(position(a).z<-8.9 && aligned(a)>.999);
  velocity.set(8,0,0);
  const released=position(a);
  for(let i=0;i<100;i++)step(b);
  assert.ok(aligned(b)>.999 && b.group.position.length()<.1);
  assert.ok(position(a).distanceTo(released)<5);
  assert.ok(position(b).x>15);
});

test("manual flight glances off the sun and the bore of the city remains open",()=>{
  const {world,step}=flight();
  world.origin.set(3.6,10.4,-18);
  world.pilot.axis.set(0,0,-1);
  let contact=0;
  for(let n=0;n<75;n++){
    step();
    contact=Math.max(contact,world.pilot.contact);
    assert.ok(world.origin.z>=-22.01);
  }
  assert.ok(contact>.5);
  world.origin.set(-2.7,1,-41);
  for(let n=0;n<175;n++)step();
  assert.ok(world.origin.z<-90);
});

test("successive beat fronts spread independently and remain at the place of impact",()=>{
  const {world,scene,camera,sample}=flight();
  const u=scene.children.find(m=>m.material?.uniforms?.fronts).material.uniforms;
  for(let i=0;i<22;i++){
    const beat=i===0||i===15;
    world.update(i/30,1/30,camera,sample("a",i/30,1/30,true,false,{kick:.1,low:.5,pres:.2,air:.3},{beat,kick:beat?1:0,snare:.6,swell:.25}),-10,false,2);
    if(i===0)assert.equal(world.music.drives.front.fresh,true);
  }
  const fronts=u.fronts.value.filter(f=>f.w>0);
  assert.equal(fronts.length,2);
  assert.ok(fronts[0].w-fronts[1].w>8);
  assert.ok(Math.abs(fronts[0].z+world.origin.z)<.12);
  assert.equal(world.music.drives["migration.glowAccent"].value,.6);
  assert.equal(world.music.drives.front.fresh,false);
});

test("escort rays share the school’s poses across the opening encounter and a tier change",()=>{
  const {scene,world,step,camera}=flight();
  const flock=scene.children.find(mesh=>mesh.geometry?.attributes.spine);
  const {spine,course}=flock.geometry.attributes;
  const {escorts,bearings}=flock.material.uniforms;
  assert.equal(spine.meshPerAttribute*spine.count,2160);
  assert.equal(course.meshPerAttribute,spine.meshPerAttribute);
  let closest=Infinity, bank=0;
  for(let i=0;i<300;i++){
    step({dt:1/60});
    for(const [j,ray] of escorts.value.entries()){
      const k=spine.array.findIndex((x,index)=>index%4===0 && x===ray.x &&
        spine.array[index+1]===ray.y && spine.array[index+2]===ray.z);
      assert.ok(k>=0);
      assert.deepEqual(bearings.value[j].toArray(),Array.from(course.array.slice(k,k+4)));
      closest=Math.min(closest,Math.hypot(ray.x,ray.y,ray.z));
      bank=Math.max(bank,bearings.value[j].w);
    }
  }
  assert.ok(closest<5 && bank>.1,"the guide must pass a reacting ray");
  world.update(5,0,camera,world.music,-10,false,0);
  assert.equal(flock.geometry.instanceCount,1440);
  assert.equal(flock.geometry.attributes.spine,spine);
  assert.ok(bearings.value.every(v=>v.w===0));
});

test("turning the camera and hiding a drawn solid cannot steer the rider through it",()=>{
  const {world,camera,scene,step}=flight();
  world.origin.set(3.6,10.4,-18);
  world.pilot.aim=new THREE.Quaternion();
  camera.lookAt(100,30,100);
  const sun=scene.getObjectByName("eclipse"), local=sun.worldToLocal.bind(sun);
  let draws=0;
  sun.worldToLocal=point=>{
    draws++;
    sun.visible=false;
    sun.position.set(300,300,300);
    return local(point);
  };
  for(let i=0;i<40 && !world.pilot.contact;i++)step({steer:true});
  assert.ok(draws>0);
  assert.equal(world.origin.z,-22);
  assert.equal(world.origin.x,3.6);
  assert.ok(world.pilot.contact>.5);
});

test("passage shade follows both physical mouths and clears on distance or seek", () => {
  const {scene,camera,world,step}=flight();
  const u=world.shadow.uniforms;
  const city=scene.getObjectByName("passage");
  const intent={passage:{shade:.75}};
  step();
  camera.position.copy(city.position);
  step({intent});
  assert.equal(u.shadeDepth.value,.75);
  assert.equal(world.audienceLight,.55);
  for(const [mouth,z] of [[u.mouthA,12],[u.mouthB,-12]]){
    const local=city.worldToLocal(mouth.value.clone());
    assert.ok(local.distanceTo(new THREE.Vector3(0,0,z))<1e-6);
  }
  assert.equal(u.shadeRadius.value,14*city.scale.x);
  step();
  assert.equal(u.shadeDepth.value,0);
  assert.equal(world.audienceLight,1);
  camera.position.z+=1000;
  step({intent});
  assert.equal(u.shadeDepth.value,0);
  assert.equal(world.audienceLight,1);
});

test("a beat travels to neighbours without returning to the pilot or leaving a frozen wave",()=>{
  const {world,scene,sample,camera}=flight();
  const field=scene.children.find(m=>m.material?.uniforms?.fronts).material.uniforms;
  const run=(t,reduced=false)=>world.update(t,reduced?0:1/60,camera,
    sample("a",t,1/60,true,reduced,{kick:.6,low:.6,pres:.1,air:.1},
      t===0?{...silence,beat:true,kick:1}:silence),-10,false,2);
  run(0);
  const amplitude=world.music.drives.front.strength;
  for(let i=1;i<=9;i++)run(i/60);
  const f=field.fronts.value.find(x=>x.w>0);
  const there=new THREE.Vector3(f.x+f.w-.001,f.y,f.z);
  assert.ok(world.pressureAt(there)>amplitude*.8);
  assert.equal(world.pressureAt(there,true),0);
  assert.ok(field.front.value<0);
  run(10/60,true);
  assert.equal(world.pressureAt(there),0);
  run(11/60);
  assert.equal(world.pressureAt(there),0);
});

test("a surfacing whale is selectable and control wins through the departure",()=>{
  const {world,scene,camera,step}=flight();
  const animal=world.mounts[1], node=animal.j.group;
  const flow={id:"crest",visitor:true,age:0,weight:.65,attack:.8,variation:.72,
    brilliance:.3,prominence:1,gather:0,release:1,strength:1,presence:1,sails:0,vault:1};
  const intent={migration:flow};
  step({intent});
  scene.updateMatrixWorld(true);
  assert.ok(node.visible);
  const delta=node.children[0].getWorldPosition(new THREE.Vector3()).sub(camera.position);
  assert.equal(world.pickAnimal(new THREE.Raycaster(camera.position,delta.normalize()),Infinity),animal);
  world.mountAnimal(animal);
  world.pilot.axis.set(1,0,0);
  for(let n=1;n<=180;n++){
    flow.age=n/30;
    step({intent:flow.age<4.8?intent:undefined});
    assert.equal(world.pilot.mount,animal);
    assert.ok(node.visible && node.position.length()<30 && node.scale.x>.1);
  }
});

test("staging shares light, leaves a ridden animal lit and never changes its pose",()=>{
  const {world,camera,step}=flight();
  const [moth,whale]=world.mounts;
  step();
  const target=new THREE.Group();
  const lamp=whale.body;
  lamp.active=true;
  lamp.node.position.set(0,0,-8);
  lamp.node.scale.setScalar(1);
  moth.body.active=true;
  moth.body.node.position.set(0,0,30);
  moth.body.node.scale.setScalar(1);
  const origin=world.origin.clone(),pose=lamp.node.position.clone();
  world.compose(camera,target,null);
  const alone=lamp.exposure.value;
  moth.body.node.position.set(1,0,-8);
  world.compose(camera,target,null);
  assert.ok(lamp.exposure.value<alone);
  const shared=lamp.exposure.value;
  // A frame the song does not fill gives the other bodies less of the light.
  world.compose(camera,target,null,.4);
  assert.ok(lamp.exposure.value<shared);
  world.compose(camera,lamp.node,null,.4);
  assert.equal(lamp.exposure.value,1);
  world.compose(camera,target,null);
  assert.equal(lamp.exposure.value,shared);
  assert.deepEqual(lamp.node.position,pose);
  assert.deepEqual(world.origin,origin);
});

test("light from a passing landmark falls off and leaves no stale reflection",()=>{
  const {world}=flight();
  const direction=new THREE.Vector3(),tint=new THREE.Vector3();
  const sample=x=>world.incident(new THREE.Vector3(x,0,0),direction,tint);
  world.lamps[0].set(5,0,0,1);
  sample(0);
  assert.ok(direction.x>.99 && tint.x>tint.z);
  const close=tint.x;
  sample(50);
  assert.ok(direction.x<-.99 && tint.x<close*.1);
  world.lamps[0].w=0;
  sample(0);
  assert.equal(direction.length()+tint.length(),0);
});

test("the Sea makes room for the migration before the release peak", () => {
  const {world,step}=flight();
  const migration={id:"synthetic/4000",family:"vault",visitor:false,variation:.4,age:-1.4,
    attack:.4,weight:.5,brilliance:.3,prominence:1,gather:.5,release:0,strength:1,
    presence:.6,sails:0,vault:1};
  step();
  assert.equal(world.audienceLight,1);
  // A zero release isolates this change from the preexisting release dimmer.
  step({intent:{migration}});
  assert.equal(world.audienceLight,.64);
  step({intent:{migration},dt:0});
  assert.equal(world.audienceLight,1);
  step();
  assert.equal(world.audienceLight,1);
});
