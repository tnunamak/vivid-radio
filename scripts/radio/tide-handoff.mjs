// Opt in on the integration checkout: node scripts/radio/tide-handoff.mjs [images]
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const {browser,page,errors}=await openLab({width:320,height:568,seed:17,images:process.argv[2]});
let cdp, touching=false;
const finger=(id,x,y)=>({id,x,y,radiusX:2,radiusY:2,force:.5});
async function send(type,touchPoints){
  await cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
  touching=touchPoints.length>0;
}
try{
  page.setDefaultTimeout(8000);
  cdp=await page.context().newCDPSession(page);
  await page.locator("#tune").tap();
  await page.waitForFunction(()=>{
    const a=document.querySelector("audio");return a&&!a.paused&&!a.muted&&a.currentTime>.15;
  },null,{timeout:12000});
  await page.locator("#playAlong").tap();
  const pool=page.locator("#tidepool[open]"), water=pool.locator("#tide-water");
  await water.waitFor();
  if(!/\bpower\b/i.test(await pool.innerText())){
    await pool.locator("[data-help]").tap();
    const guide=page.locator("#tide-guide");
    await guide.waitFor();
    assert.match(await guide.innerText(),/\bpower\b/i,"neither ready tip nor guide names power");
    const done=guide.getByRole("button",{name:/^(back|close|done|got it)$/i}).first();
    if(await done.isVisible())await done.tap();
    else await page.keyboard.press("Escape"); // no keyboard gameplay
    await guide.waitFor({state:"hidden"});
    assert.ok(await pool.isVisible(),"leaving the guide closed the pool");
  }
  const probe=await water.evaluateHandle(el=>{
    const downs=[];
    el.addEventListener("pointerdown",e=>{if(e.isTrusted&&e.pointerType==="touch")downs.push(e.pointerId);});
    return {read:()=>({
      game:window.__jam?.tidepool?.game??null,
      shots:JSON.parse(localStorage.getItem("tide-log:v1")||"null")?.active?.shots??[],
      downs:[...downs],
    })};
  });
  const read=()=>probe.evaluate(p=>p.read());
  await page.waitForFunction(()=>window.__jam?.tidepool?.game?.phase==="aim");
  const start=await read(), at=start.game.position;
  assert.equal(start.game.strokes,0,"expected the fresh seed-17 pool");
  const dist=s=>Math.hypot(s.x-at.x,s.y-at.y);
  const star=start.game.plankton.filter(s=>!s.taken&&dist(s)>.001).sort((a,b)=>dist(a)-dist(b)||a.id-b.id)[0];
  assert.ok(star,"no aimable initial star");
  const d=dist(star), x=(star.x-at.x)/d, y=(star.y-at.y)/d;
  const box=await water.boundingBox();
  assert.ok(box&&Math.abs(box.width-box.height)<1,"CSS pool is not square");
  const cx=box.x+box.width/2,cy=box.y+box.height/2,r=.46*box.width,pull=.21*r;
  const point=(id,t)=>finger(id,cx-x*pull*t,cy+y*pull*t);
  await send("touchStart",[point(1,0)]);
  for(const t of [.34,.67,1]){
    await page.waitForTimeout(32);
    await send("touchMove",[point(1,t)]);
  }
  const aiming=await water.boundingBox();
  assert.equal(aiming.y,box.y,"the cost preview must not move the board under a held finger");
  assert.equal(aiming.x,box.x);
  assert.match(await page.locator("#tide-tip").innerText(),/Power/);
  await send("touchEnd",[]);
  await page.waitForFunction(()=>{
    const g=window.__jam?.tidepool?.game;
    const saved=JSON.parse(localStorage.getItem("tide-log:v1")||"null");
    return g&&g.strokes>=1&&g.phase!=="glide"&&saved?.active?.shots?.length>=1;
  },null,{timeout:12000});
  const settled=await read(), shot=settled.shots[0];
  assert.ok(settled.downs.length>start.downs.length,"first shot was not trusted touch on the canvas");
  assert.equal(settled.game.strokes,1,"one pull must launch once");
  assert.equal(settled.shots.length,1,"one pull must persist exactly one shot");
  assert.ok(Math.hypot(shot.x-x,shot.y-y)<=.035,
    "persisted shot did not point toward intended star: "+JSON.stringify({shot,x,y}));
  assert.ok(shot.power>.08&&shot.power<.55,"this was a tap, full pull or near-zero shot: "+shot.power);
  assert.equal(settled.game.phase,"aim","fixture did not leave a second shot available");

  // Establish a real pull before adding the second contact. Both touch IDs
  // are active in the CDP dispatch; end them without a new one-finger tap.
  await send("touchStart",[point(1,0)]);
  await send("touchMove",[point(1,1)]);
  await page.waitForTimeout(100);
  const second=finger(2,cx+r*.36,cy-r*.29);
  await send("touchStart",[point(1,1),second]);
  await send("touchMove",[point(1,1),{...second,x:second.x+7}]);
  await page.waitForTimeout(80);
  await send("touchEnd",[]);
  await page.waitForTimeout(420);
  const after=await read();
  assert.ok(new Set(after.downs.slice(settled.downs.length)).size>=2,
    "both interrupting contacts must reach the native control");
  assert.equal(after.game.strokes,settled.game.strokes,"second finger leaked a shot");
  assert.equal(after.game.remaining,settled.game.remaining,"canceled pull spent glow");
  assert.equal(after.game.phase,"aim","canceled pull entered glide");
  assert.deepEqual(after.shots,settled.shots,"canceled pull changed persisted shots");
  assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
  console.log("PASS tide-handoff",JSON.stringify({intended:[x,y],shot,canceled:true,remaining:after.game.remaining}));
}finally{
  try{if(touching)await send("touchCancel",[]);}
  finally{await browser.close();}
}
