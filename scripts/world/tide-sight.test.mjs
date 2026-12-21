import test from "node:test";
import assert from "node:assert/strict";
import {createTideSight} from "../../public/tide-sight.mjs";

function setup({webgl2=true,material={transparent:true,side:2,forceSinglePass:true}}={}){
  const log=[],active=new Map(), listeners=new Map();
  let avail=false,result=true,lost=false,serial=0;
  const gl={
    ANY_SAMPLES_PASSED:1,ANY_SAMPLES_PASSED_CONSERVATIVE:2,CURRENT_QUERY:3,
    QUERY_RESULT_AVAILABLE:4,QUERY_RESULT:5,
    createQuery(){log.push("create");return {serial:++serial};},
    deleteQuery(q){log.push("delete:"+q.serial);},
    getQuery(t,p){assert.equal(p,3);return active.get(t)??null;},
    beginQuery(t,q){assert.equal(active.size,0);active.set(t,q);log.push("begin:"+q.serial);},
    endQuery(t){assert.ok(active.has(t));log.push("end:"+active.get(t).serial);active.delete(t);},
    getQueryParameter(_q,p){
      log.push(p===4?"available":"result");
      if(p===4)return avail;
      assert.ok(avail,"must not request an unavailable result");
      return result;
    },
    isContextLost:()=>lost,
  };
  const surface={
    addEventListener(type,fn){listeners.set(type,fn);},
    removeEventListener(type,fn){assert.equal(listeners.get(type),fn);listeners.delete(type);},
  };
  const renderer={capabilities:{isWebGL2:webgl2},getContext:()=>gl,domElement:surface};
  const originalBefore=function(r){assert.equal(this,mesh);assert.equal(r,renderer);log.push("prior before");};
  const originalAfter=function(r){assert.equal(this,mesh);assert.equal(r,renderer);log.push("prior after");};
  const mesh={isMesh:true,material,visible:true,onBeforeRender:originalBefore,onAfterRender:originalAfter};
  const sight=createTideSight(renderer,mesh);
  const draw=()=>{mesh.onBeforeRender(renderer);log.push("draw");mesh.onAfterRender(renderer);};
  return {renderer,mesh,sight,log,active,listeners,draw,originalBefore,originalAfter,
    permit(v,value=true){avail=v;result=value;},
    lose(){lost=true;active.clear();listeners.get("webglcontextlost")?.();},
    restore(){lost=false;listeners.get("webglcontextrestored")?.();},
  };
}
function begun(s){return s.log.filter(v=>v.startsWith("begin:"));}
test("only the draw is bracketed; unavailable results are not read or replaced",()=>{
  const s=setup();
  assert.equal(s.sight.visible(0),false);
  s.draw();
  assert.deepEqual(s.log,["prior before","create","begin:1","draw","end:1","prior after"]);
  for(const time of [16,33,124,126]){
    assert.equal(s.sight.visible(time),false);
    s.draw();
  }
  assert.equal(s.log.includes("result"),false);
  assert.deepEqual(begun(s),["begin:1"]);
  s.permit(true);
  assert.equal(s.sight.visible(141),true);
  s.draw();
  assert.deepEqual(begun(s),["begin:1","begin:1"]);
  assert.equal(s.log.filter(x=>x==="create").length,1);
  s.permit(true,false);
  assert.equal(s.sight.visible(157),false);
  s.draw();
  assert.equal(begun(s).length,2);
});
test("availability is polled but start stays at or under eight queries per second",()=>{
  const s=setup();s.permit(true);
  for(let t=0;t<1000;t+=10){s.sight.visible(t);s.draw();}
  assert.equal(begun(s).length,8);
  assert.ok(s.log.filter(x=>x==="create").length===1);
});
test("app queries at either occlusion target remain untouched",()=>{
  for(const target of [1,2]){
    const s=setup();
    const foreign={serial:77};
    s.active.set(target,foreign);
    assert.equal(s.sight.visible(0),false);s.draw();
    assert.equal(s.active.get(target),foreign);
    assert.deepEqual(begun(s),[]);
    assert.ok(!s.log.includes("end:77"));
    s.active.clear();s.sight.visible(125);s.draw();
    assert.deepEqual(begun(s),["begin:1"]);
  }
});
test("hidden, no-draw and late-result paths never keep a stale true hint",()=>{
  const s=setup();
  s.sight.visible(0);s.draw();s.permit(true);
  assert.equal(s.sight.visible(16),true);s.draw();
  s.mesh.parent={visible:false};
  assert.equal(s.sight.visible(30),false);
  s.mesh.parent.visible=true;
  assert.equal(s.sight.visible(46),false);
  s.sight.visible(140);s.draw();
  assert.equal(s.sight.visible(156),true);
  // No central pearl draw on this frame.
  assert.equal(s.sight.visible(172),false);
  const late=setup();
  late.sight.visible(0);late.draw();late.permit(true);
  assert.equal(late.sight.visible(410),false);
});
test("a render abandoned before after-hook is retired, never announced",()=>{
  const s=setup();s.sight.visible(0);
  s.mesh.onBeforeRender(s.renderer);
  assert.equal(s.active.size,1);
  s.permit(false);
  assert.equal(s.sight.visible(12),false);
  assert.equal(s.active.size,0);
  s.permit(true);
  assert.equal(s.sight.visible(28),false);
  assert.ok(s.log.includes("end:1"));
});
test("context loss forgets query handles; dispose restores hooks and deletes only live owned resource",()=>{
  const s=setup();
  s.sight.visible(0);s.draw();
  s.lose();
  assert.equal(s.sight.visible(16),false);s.draw();
  s.restore();
  s.sight.visible(21);s.draw();
  assert.deepEqual(begun(s),["begin:1","begin:2"]);
  s.sight.dispose();s.sight.dispose();
  assert.equal(s.sight.visible(22),false);
  assert.equal(s.listeners.size,0);
  assert.equal(s.mesh.onBeforeRender,s.originalBefore);
  assert.equal(s.mesh.onAfterRender,s.originalAfter);
  assert.equal(s.log.includes("delete:1"),false);
  assert.deepEqual(s.log.filter(x=>x.startsWith("delete:")),["delete:2"]);
});
test("WebGL1 and multipass materials fail closed without installing hooks",()=>{
  for(const options of [{webgl2:false},{material:{transparent:true,side:2}},{material:{transparent:true,depthTest:false}}]){
    const s=setup(options);
    assert.equal(s.mesh.onBeforeRender,s.originalBefore);
    assert.equal(s.sight.visible(12),false);
    assert.equal(s.listeners.size,0);
  }
});
test("disposal does not overwrite a later-installed wrapper",()=>{
  const s=setup();
  const mine=s.mesh.onBeforeRender;
  function later(renderer){return mine.call(this,renderer);}
  s.mesh.onBeforeRender=later;
  s.sight.dispose();
  assert.equal(s.mesh.onBeforeRender,later);
  s.draw();
  assert.deepEqual(s.log,["prior before","draw","prior after"]);
});
