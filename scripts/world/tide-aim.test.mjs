import test from "node:test";
import assert from "node:assert/strict";
import {cycleStar,describeAim} from "../../public/tide-aim.mjs";

const me={x:0,y:0};
const star=(id,x,y,taken=false)=>({id,x,y,taken});
const mark=(x,y,step)=>({x,y,step});
const board=(plankton=[],other={})=>({position:me,plankton,bumpers:[],currents:[],...other});

test("clockwise and counterclockwise selection wrap around the visual board, not input order",()=>{
  const view=board([star(2,0,-.5),star(0,0,.5),star(3,-.5,0),star(1,.5,0)]);
  assert.equal(cycleStar(view,null).id,0);
  assert.equal(cycleStar(view,null,-1).id,3);
  assert.equal(cycleStar(view,0).id,1);
  assert.equal(cycleStar(view,1).id,2);
  assert.equal(cycleStar(view,3).id,0);
  assert.equal(cycleStar(view,0,-1).id,3);
  const moved={...view,position:{x:.1,y:-.25}};
  assert.equal(cycleStar(moved,0).id,1);
  assert.deepEqual(view.plankton.map(p=>p.id),[2,0,3,1]);
});

test("a caught star keeps its place if retained, otherwise selection restarts deterministically",()=>{
  const ids=[star(0,0,.41),star(1,.52,.05,true),star(2,-.6,-.23)];
  const view=board(ids);
  assert.equal(cycleStar(view,1).id,2);
  assert.equal(cycleStar(view,1,-1).id,0);
  assert.equal(cycleStar(board([ids[2],ids[0]]),1).id,0);
  assert.equal(cycleStar(board([ids[1]]),1),null);
  assert.equal(cycleStar(board([star(4,0,0),null,{id:7,x:Infinity,y:.2}]),4),null);
});

test("labels use a player-relative clock while returned heading is the ordinary Y-up unit aim",()=>{
  const position={x:-.14,y:-.08};
  const view=board([star(3,.19,.11)],{position});
  const shot=cycleStar(view,null);
  assert.equal(shot.label,"2 o’clock, nearby");
  assert.ok(Math.abs(Math.hypot(shot.x,shot.y)-1)<1e-12);
  assert.equal(shot.angle,Math.atan2(.11-position.y,.19-position.x));
  assert.ok(shot.x>0&&shot.y>0);
  assert.equal(cycleStar(board([star("north",0,.35)]),null).label,"12 o’clock, nearby");
});

test("obstacle/current labels require a finite direct segment intersection",()=>{
  const plankton=[star(0,.72,0)], obstacle={x:.34,y:.129,radius:.07};
  const view=board(plankton,{bumpers:[obstacle]});
  assert.match(cycleStar(view,null).label,/bumper on direct line/);
  view.bumpers=[{...obstacle,x:.93},{...obstacle,y:.18}];
  assert.doesNotMatch(cycleStar(view,null).label,/bumper/);
  view.currents=[{x:.44,y:.11,radius:.20,swirl:1}];
  assert.match(cycleStar(view,null).label,/counterclockwise current/);
  view.currents[0].swirl=-1;
  assert.match(cycleStar(view,null).label,/; clockwise current/);
  view.currents[0].swirl=0;
  assert.doesNotMatch(cycleStar(view,null).label,/current/);
  view.currents[0].swirl=1;
  view.bumpers=[obstacle];
  assert.match(cycleStar(view,null).label,/bumper and current on direct line/);
});

test("semantic preview uses unique surviving engine captures and never promises a real catch",()=>{
  const view=board([star(0,.35,.21),star(1,.39,.23,true),star(2,.6,.34)]);
  const label=describeAim(view,{points:[mark(0,0,0),mark(.12,.068,1)],captures:[0,0,1,2,9],truncated:true});
  assert.equal(label,"Heads 2 o’clock. 2 stars in preview. Partial preview.");
  assert.equal(describeAim(view,{points:[mark(0,0,0),mark(.1,0,1)],captures:[]}),
    "Heads 3 o’clock. No stars in preview.");
  assert.equal(describeAim(view,{}),"No aim preview.");
});

test("a curve without a reported impact is not called a bank",()=>{
  const turn={points:[mark(.83,0,0),mark(.93,0,3),mark(.86,.02,6)],captures:[]};
  assert.doesNotMatch(describeAim(board([]),turn),/bank|rebound/);
});

test("the screen reader reports the first collision in the actual visible prediction",async()=>{
  const {tideChallenge}=await import("../../public/tide-round.mjs");
  const seen=new Set();
  for(const i of [0,1,3,8]){
    const {pool}=tideChallenge(i);
    for(let j=0;j<24;j++){
      const angle=j*Math.PI/12;
      const p=pool.preview(angle,.88), actual=pool.fork();
      const label=describeAim(pool.snapshot(),p);
      actual.shoot(angle,.88);
      const impact=actual.step(1.4).find(e=>["shell","bumper"].includes(e.type));
      if(impact){
        seen.add(impact.type);
        assert.match(label,impact.type==="shell"?/Wall bank/:/Bumper rebound/);
      } else assert.doesNotMatch(label,/bank|rebound/);
    }
  }
  assert.deepEqual([...seen].sort(),["bumper","shell"]);
});
