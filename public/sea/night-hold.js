// Keep one far place's last two pictures. Everything used by plan/commit is allocated here, never in a picture.
// It is moved as a plane through the place, parallel to the eye that took the kept picture. Matrices map current NDC to kept NDC.
export const HOLD_PLACES = true // false: the stage takes its original direct path, and the sheet samples gl_FragCoord/uSize
export const HOLD_NEAR = 45, HOLD_ERROR = .7, HOLD_MAX = .100, HOLD_MARGIN = .06
export const HOLD_WIDE = 1.08 // the kept picture sees so much more than the lens, with as many dots for each degree: of a place that goes on beyond the picture's edge nothing is missing as the lens turns
const EPS = 1e-8
export function createHold(THREE) {
  const V = () => new THREE.Vector3(), M = () => new THREE.Matrix3(), rect = () => new THREE.Vector4()
  const records = Array.from({length:2}, () => ({view:new THREE.Matrix4(), projection:new THREE.Matrix4(), corners:new Float64Array(24), gate:V(), rect:rect(), d:0, wide:1, t:0, w:0,h:0,tw:0,th:0, key:null}))
  const relative = new THREE.Matrix4(), inverse = M(), candidate = M(), oldCandidate = M(), eyeBefore = new THREE.Matrix4(), projectionBefore = new THREE.Matrix4()
  const now = V(), past = V(), point = V(), ray = V(), shifted = V(), projected = V()
  let kept=0,bare=false,front=0,back=0,current=-1, old=-1, blend=0, error=0, shift=0, edge=false, valid=false, wantTime=0, wantW=0,wantH=0,wantTW=0,wantTH=0,wantKey=null, canBlend=false, wasBlending=false
  const out={fresh:true, reason:"empty", slot:0, oldSlot:-1, mix:1, warp:M(), oldWarp:M(), rect:rect(), oldRect:rect(), cut:[0,0,1,1], error:0, shift:0, previousError:0,
    /** This picture cannot be kept, and neither will the next one be. */
    live(){out.reset();bare=true},
    reset() { current=old=-1;blend=kept=0;bare=false;out.oldSlot=-1;out.mix=1;out.fresh=true;out.reason="empty";out.warp.identity();out.oldWarp.identity() },
    widen,
    /** A world can borrow and then move its own eye in see(). Such a picture is not an impostor of the sea lens. */
    beforeEye(eye){eyeBefore.copy(eye.matrixWorld);projectionBefore.copy(eye.projectionMatrix)},
    sameEye(eye){for(let i=0;i<16;i++)if(Math.abs(eyeBefore.elements[i]-eye.matrixWorld.elements[i])>EPS||Math.abs(projectionBefore.elements[i]-eye.projectionMatrix.elements[i])>EPS)return false;return true},
    /** bounds are clipped NDC (the same bounds used by the direct sheet). size is in physical dots; tw/th in render-target texels. */
    plan(camera,corners,gate,bounds,t,w,h,tw,th,still,key,allowed=true,draw=bounds) {
      wantTime=t;wantW=w;wantH=h;wantTW=tw;wantTH=th;wantKey=key;out.previousError=out.error=out.shift=0;out.oldSlot=-1;out.mix=1;canBlend=false;wasBlending=old>=0
      if(!allowed || !camera.isPerspectiveCamera || camera.position.distanceTo(gate)<=HOLD_NEAR || !Number.isFinite(t) || !bounds){out.reset();out.reason="direct";return out}
      const r=current<0?null:records[current], limit=Number.isFinite(still)?Math.max(0,Math.min(HOLD_MAX,still)):HOLD_MAX
      let cause="empty"
      if(r && r.key===key && r.w===w && r.h===h && r.tw===tw && r.th===th && t>=r.t && sameCorners(r,corners,gate)){
        inspect(r,camera,corners,gate,bounds,w,h,candidate)
        out.error=error;out.shift=shift
        if(!valid)cause="geometry"
        else if(edge)cause="edge"
        else if(error>HOLD_ERROR)cause="parallax"
        else if(t-r.t+EPS>=limit)cause="age"
        else cause=""
        // A large motion when the old picture is still usable: three-picture dissolve; never borrow pixels outside its scissor.
        canBlend=kept>0&&limit>0&&valid&&!edge&&shift>1&&error<=HOLD_ERROR*1.5&&!wasBlending
        if(!cause){kept++;out.fresh=false;out.reason="held";out.slot=current;out.warp.copy(candidate);out.rect.copy(r.rect);showOld(camera,corners,gate,bounds,w,h);return out}
      } else if(r) {cause=r.key!==key?"place":r.w!==w||r.h!==h||r.tw!==tw||r.th!==th?"size":t<r.t?"clock":"box";current=old=-1;blend=0}
      // One that was not shown a second time gets no reserve round it and is not blended: it is drawn as if nothing were kept, and costs no more. As soon as only the edge is missing it gets its reserve again.
      const spare=!(bare||r&&kept===0&&(cause!=="edge"&&cause!=="age"||error>HOLD_ERROR))
      out.fresh=true;out.reason=cause;out.slot=current===0?1:0;out.warp.identity();padding(spare?draw:bounds,tw,th,spare?HOLD_MARGIN:0,spare?1:draw===bounds?1:HOLD_WIDE);return out
    },
    /** Commit only after a successful draw, and not if its world changes the borrowed eye or box. */
    commit(camera,corners,gate,bounds,wide=1){const prior=current,r=records[out.slot];r.view.copy(camera.matrixWorldInverse);r.projection.copy(camera.projectionMatrix);widen(r.projection,wide);r.gate.copy(gate);r.d=depth(corners,r.view);r.wide=wide;r.t=wantTime;r.key=wantKey;r.w=wantW;r.h=wantH;r.tw=wantTW;r.th=wantTH
      for(let i=0;i<8;i++){const p=corners[i],k=3*i;r.corners[k]=p.x;r.corners[k+1]=p.y;r.corners[k+2]=p.z}
      r.rect.set(out.cut[0]/r.tw,out.cut[1]/r.th,(out.cut[0]+out.cut[2])/r.tw,(out.cut[1]+out.cut[3])/r.th)
      current=out.slot;kept=0;bare=false;out.rect.copy(r.rect);if(wide===1||!map(r,camera,out.warp))out.warp.identity();out.error=0;old=canBlend?prior:-1;blend=0;showOld(camera,corners,gate,bounds,r.w,r.h);return out},
  }
  // How far off it is at the most within the picture: looked at along the corners of what is seen of it, at the depth of its front and of its back. A corner of its box far outside the picture shows nobody anything.
  function seen(r,camera,bounds,w,h){const p=camera.projectionMatrix.elements;let most=0;for(let i=0;i<8;i++){const x=bounds[i&1?2:0],y=bounds[i&2?3:1],z=i&4?back:front
      past.set((x+p[8])/p[0]*z,(y+p[9])/p[5]*z,-z).applyMatrix4(camera.matrixWorld).applyMatrix4(r.view);if(past.z>=-.5)return Infinity;past.applyMatrix4(r.projection);if(!apply(inverse,past.x,past.y,projected))return Infinity
      most=Math.max(most,Math.hypot((projected.x-x)*w*.5,(projected.y-y)*h*.5))}return most}
  // The plane it is held by: midway between its front and its back as the lens counts depth, so that both are equally little wrong
  function depth(corners,view){let near=1e9,far=0;for(let i=0;i<8;i++){const z=Math.max(.5,-point.copy(corners[i]).applyMatrix4(view).z);near=Math.min(near,z);far=Math.max(far,z)}return 2/(1/near+1/far)}
  function widen(m,by){const e=m.elements;for(let i=0;i<16;i+=4){e[i]/=by;e[i+1]/=by}return m}
  function sameCorners(r, corners,gate){if(r.gate.distanceToSquared(gate)>EPS)return false;for(let i=0;i<8;i++){const p=corners[i],k=3*i;if(Math.abs(p.x-r.corners[k])>1e-4||Math.abs(p.y-r.corners[k+1])>1e-4||Math.abs(p.z-r.corners[k+2])>1e-4)return false}return true}
  function padding(b,w,h,margin,by){const dx=(b[2]-b[0])*margin,dy=(b[3]-b[1])*margin,more=margin?2:1,l=Math.max(0,Math.floor(((b[0]-dx)/by+1)*.5*w)-more),b0=Math.max(0,Math.floor(((b[1]-dy)/by+1)*.5*h)-more),r=Math.min(w,Math.ceil(((b[2]+dx)/by+1)*.5*w)+more),t=Math.min(h,Math.ceil(((b[3]+dy)/by+1)*.5*h)+more);out.cut[0]=l;out.cut[1]=b0;out.cut[2]=Math.max(1,r-l);out.cut[3]=Math.max(1,t-b0)}
  // In kept camera coordinates: O is the current eye, r is a current ray. At z=-d, P*r.z=O*r.z+(-d-O.z)*r.
  // Multiplying by the kept projection and dividing by d*r.z gives each column of the projective map.
  function map(r,camera,m){const p=camera.projectionMatrix.elements, q=r.projection.elements;relative.multiplyMatrices(r.view,camera.matrixWorld);const e=relative.elements,d=r.d,k=-d-e[14]
    if(!(d>.5)||!Number.isFinite(k)||Math.abs(p[0])<EPS||Math.abs(p[5])<EPS)return false
    for(let j=0;j<3;j++){ray.set(j===0?1/p[0]:j===2?p[8]/p[0]:0,j===1?1/p[5]:j===2?p[9]/p[5]:0,j===2?-1:0)
      shifted.set(e[0]*ray.x+e[4]*ray.y+e[8]*ray.z,e[1]*ray.x+e[5]*ray.y+e[9]*ray.z,e[2]*ray.x+e[6]*ray.y+e[10]*ray.z)
      const w=d*shifted.z,at=3*j;m.elements[at]=q[0]*(e[12]*shifted.z+k*shifted.x)-q[8]*w;m.elements[at+1]=q[5]*(e[13]*shifted.z+k*shifted.y)-q[9]*w;m.elements[at+2]=w}
    const det=m.determinant();if(!Number.isFinite(det)||Math.abs(det)<EPS)return false
    // The projective map is homogeneous; normalize to keep all GPU coefficients near one.
    const by=m.elements[8];if(Math.abs(by)<EPS)return false;for(let i=0;i<9;i++)m.elements[i]/=by;return true}
  function apply(m,x,y,to){const e=m.elements,z=e[2]*x+e[5]*y+e[8];if(!Number.isFinite(z)||z<=EPS)return false;to.set((e[0]*x+e[3]*y+e[6])/z,(e[1]*x+e[4]*y+e[7])/z,z);return Number.isFinite(to.x)&&Number.isFinite(to.y)}
  function inspect(r,camera,corners,gate,bounds,w,h,m){error=shift=0;front=1e9;back=0;valid=edge=false;if(!map(r,camera,m))return;inverse.copy(m).invert();if(inverse.elements[8]<0)inverse.multiplyScalar(-1)
    for(let i=0;i<9;i++){const p=i===8?gate:corners[i];now.copy(p).applyMatrix4(camera.matrixWorldInverse);past.copy(p).applyMatrix4(r.view);if(now.z>=-.5||past.z>=-.5){return}if(i<8){front=Math.min(front,-now.z);back=Math.max(back,-now.z)}now.applyMatrix4(camera.projectionMatrix);past.applyMatrix4(r.projection)
      if(!apply(inverse,past.x,past.y,projected))return;error=Math.max(error,Math.hypot((projected.x-now.x)*w*.5,(projected.y-now.y)*h*.5));shift=Math.max(shift,Math.hypot((past.x*r.wide-now.x)*w*.5,(past.y*r.wide-now.y)*h*.5))}
    if(bounds[0]<=-1||bounds[1]<=-1||bounds[2]>=1||bounds[3]>=1)error=Math.min(error,seen(r,camera,bounds,w,h))
    // Bilinear lookup must stay within the centre of the last written texels: outside is unwritten, not a place.
    for(let i=0;i<4;i++){if(!apply(m,bounds[i&1?2:0],bounds[i&2?3:1],projected)){return}const x=.5*projected.x+.5,y=.5*projected.y+.5;const hx=.5/r.tw,hy=.5/r.th;if(x<r.rect.x+(r.rect.x>0?hx:0)-EPS||x>r.rect.z-(r.rect.z<1?hx:0)+EPS||y<r.rect.y+(r.rect.y>0?hy:0)-EPS||y>r.rect.w-(r.rect.w<1?hy:0)+EPS)edge=true}
    valid=Number.isFinite(error)&&Number.isFinite(shift)}
  function showOld(camera,corners,gate,bounds,w,h){out.oldSlot=-1;out.mix=1;out.previousError=0;if(old<0)return
    inspect(records[old],camera,corners,gate,bounds,w,h,oldCandidate)
    const next=blend+1,weight=next/3;if(!valid||edge||next>=3||(1-weight)*error+weight*out.error>HOLD_ERROR+EPS){old=-1;blend=0;return}
    blend=next;out.oldSlot=old;out.oldWarp.copy(oldCandidate);out.oldRect.copy(records[old].rect);out.mix=weight;out.previousError=error}
  return out
}
