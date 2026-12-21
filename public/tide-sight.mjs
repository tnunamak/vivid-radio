// Hint-only GPU evidence. No extra draw, depth override, wait or readback.
const EVERY_MS=125, FRESH_MS=350;
const unsupported=()=>({visible:()=>false,dispose(){}});
const single=mesh=>{
  const material=mesh.material;
  return mesh.isMesh===true&&material&&!Array.isArray(material)&&
    material.transparent===true&&material.depthTest!==false&&material.colorWrite!==false&&
    !(material.transmission>0)&&(material.side!==2||material.forceSinglePass===true);
};
function shown(node){
  for(let object=node;object;object=object.parent)if(object.visible===false)return false;
  return true;
}

export function createTideSight(renderer,mesh) {
  if(!renderer?.capabilities?.isWebGL2||!mesh||!single(mesh))return unsupported();
  const gl=renderer.getContext?.();
  if(!gl||["createQuery","getQuery","beginQuery","endQuery","getQueryParameter","deleteQuery",
    "isContextLost"].some(name=>typeof gl[name]!=="function")||gl.ANY_SAMPLES_PASSED===undefined)
    return unsupported();
  const target=gl.ANY_SAMPLES_PASSED, conservative=gl.ANY_SAMPLES_PASSED_CONSERVATIVE;
  const surface=renderer.domElement;
  const previousBefore=mesh.onBeforeRender, previousAfter=mesh.onAfterRender;
  let query=null, active=null, pending=null, stopped=false, suspended=false, armed=false;
  let frame=-Infinity, drawn=-Infinity, lastAttempt=-Infinity, positive=-Infinity, epoch=0;
  function invalidate() {positive=-Infinity;epoch++;}
  function forget(){
    query=active=pending=null;armed=false;
    frame=drawn=lastAttempt=-Infinity;
    invalidate();
  }
  function contextLost(){suspended=true;forget();}
  function contextRestored(){suspended=false;forget();}
  function available(){
    if(stopped||suspended)return false;
    if(gl.isContextLost()){forget();return false;}
    return true;
  }
  function close(record) {
    if(!active)return;
    const sample=active;
    // A prior/app hook may have changed the binding. Never end its query.
    // 'active' is kept if inspecting the binding throws so the next frame
    // can retry cleanup; a failed closure never becomes a positive sample.
    if(gl.getQuery(target,gl.CURRENT_QUERY)===sample.query){
      gl.endQuery(target);
      pending=record?sample:{...sample,epoch:-1};
    }
    active=null;
  }
  function before() {
    const value=previousBefore?.apply(this,arguments);
    if(arguments[0]!==renderer||stopped||!single(mesh)||!shown(mesh))return value;
    drawn=frame;
    if(!armed)return value;
    armed=false;
    lastAttempt=frame;
    try {
      if(!available()||active||pending)return value;
      if(gl.getQuery(target,gl.CURRENT_QUERY)||
        conservative!==undefined&&conservative!==target&&gl.getQuery(conservative,gl.CURRENT_QUERY))
        return value;
      query??=gl.createQuery();
      if(!query)return value;
      gl.beginQuery(target,query);
      active={query,at:frame,epoch};
    }catch {invalidate();}
    return value;
  }
  function after() {
    try {
      if(active&&arguments[0]===renderer&&available())close(true);
    }catch {invalidate();}
    return previousAfter?.apply(this,arguments);
  }
  mesh.onBeforeRender=before;
  mesh.onAfterRender=after;
  surface?.addEventListener?.("webglcontextlost",contextLost);
  surface?.addEventListener?.("webglcontextrestored",contextRestored);

  function visible(nowMs) {
    if(!Number.isFinite(nowMs)||stopped)return false;
    try {
      if(!available())return false;
      if(active){invalidate();close(false);}
      if(nowMs<frame){invalidate();lastAttempt=-Infinity;}
      if(nowMs!==frame&&drawn!==frame)invalidate(); // It did not draw last frame.
      const live=single(mesh)&&shown(mesh);
      if(!live)invalidate();
      frame=nowMs;
      if(pending&&gl.getQueryParameter(pending.query,gl.QUERY_RESULT_AVAILABLE)){
        const result=gl.getQueryParameter(pending.query,gl.QUERY_RESULT);
        const current=live&&pending.epoch===epoch&&nowMs>=pending.at&&nowMs-pending.at<=FRESH_MS;
        positive=current&&result?pending.at:-Infinity;
        pending=null;
      }
      armed=live&&!pending&&nowMs-lastAttempt>=EVERY_MS;
      return live&&nowMs-positive<=FRESH_MS;
    }catch{
      invalidate();armed=false;
      return false;
    }
  }

  function dispose(){
    if(stopped)return;
    stopped=true;armed=false;
    if(mesh.onBeforeRender===before)mesh.onBeforeRender=previousBefore;
    if(mesh.onAfterRender===after)mesh.onAfterRender=previousAfter;
    surface?.removeEventListener?.("webglcontextlost",contextLost);
    surface?.removeEventListener?.("webglcontextrestored",contextRestored);
    try {
      if(!suspended&&!gl.isContextLost()){
        close(false);
        if(query)gl.deleteQuery(query);
      }
    }catch { /* A lost/stale context cannot supply a usable hint. */ }
    forget();
  }
  return {visible,dispose};
}
