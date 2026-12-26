// The one shader that draws every ingredient. It knows no form and no pattern: it adds up circles from one picture of numbers (kit-make.js)
// and lays on a skin from two others. So a new ingredient asks the card for no new shader, which on a phone would stop the picture for a
// quarter of a second. A place for an ingredient (a slot) takes its memory once; what comes later is written into it a strip at a time.
import * as THREE from "/vendor/three-160.module.js"
import {MOST, ROWS, SHEET} from "./kit-make.js"
import {forms} from "./life-sight.js"

const {WIDE, POSES, CIRCLES, TURNS, FACE} = SHEET, STRIP = 1 << 17 // at most so many bytes go to the card with one picture
const VERT = /* glsl */`
attribute vec4 aAt,iPos,iDir,iMove; uniform highp sampler2D uBody; uniform int uCircles;
varying vec3 vP,vN; varying vec4 vA; varying vec2 vS;
#if defined(CORNERS)&&!defined(CASTS)
varying vec3 vPlain,vRich,vWet,vGlow,vAir; varying vec2 vInk;
#endif
vec3 from(int pose,int row){ int i=gl_VertexID; return texelFetch(uBody,ivec2(i%${WIDE},(i/${WIDE}*${POSES}+pose)*${ROWS}+row),0).xyz; }
vec3 loop(int pose,int first,int circles){ vec3 p=from(pose,first); for(int h=1;h<=circles;h++){ float a=iMove.x*float(h); p+=from(pose,first+2*h-1)*cos(a)+from(pose,first+2*h)*sin(a); } return p; }
void main(){
  float x=clamp(iMove.y,0.,1.)*2.; int k=x<1.?0:1; float f=x-float(k); vec3 q=loop(k,0,uCircles),n=loop(k,${1 + 2 * CIRCLES},min(uCircles,${TURNS}));
  if(f>0.){ q=mix(q,loop(k+1,0,uCircles),f); n=mix(n,loop(k+1,${1 + 2 * CIRCLES},min(uCircles,${TURNS})),f); } n/=max(length(n),1e-5);
  vec3 F=iDir.xyz,R=normalize(cross(F,vec3(0.,1.,0.))+vec3(1e-5,0.,0.)),U=cross(R,F); float c=cos(iDir.w),s=sin(iDir.w); vec3 U2=U*c+R*s,R2=R*c-U*s;
  vP=iPos.xyz+(F*q.x+U2*q.y+R2*q.z)*iPos.w; vN=F*n.x+U2*n.y+R2*n.z; vA=aAt; vS=iMove.zw; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
#if defined(CORNERS)&&!defined(CASTS)
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3)*.9999; if(dot(N,V)<0.) N=-N; Lit l=seaLit(N,V,vP,aAt.w,1.); vPlain=l.plain; vRich=l.rich; vWet=l.wet; vGlow=l.glow; vInk=vec2(l.ink,l.sung); vAir=seaScatter(-V);
#endif
}`
const FRAG = /* glsl */`
#ifdef CORNERS
varying vec3 vPlain,vRich,vWet,vGlow,vAir; varying vec2 vInk;
#endif
varying vec3 vP,vN; varying vec4 vA; varying vec2 vS; uniform highp sampler2DArray uColour,uLight; uniform vec3 uInks[18]; uniform float uRows,uGlow,uBeat,uFar;
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3)*.9999; if(dot(N,V)<0.) N=-N; float z=floor(vA.z+.5),many=floor(z/16.)+1.,s=vA.y*many,nth=clamp(floor(s),0.,many-1.); // a long part has several squares in a row, and is read as one
  vec2 sx=dFdx(vec2(s,vA.x)),sy=dFdy(vec2(s,vA.x)); vec3 at=vec3(s-nth,vA.x,mod(z,16.)+nth); vec4 a=textureGrad(uColour,at,sx,sy),b=textureGrad(uLight,at,sx,sy); a*=a; b*=b; // they are kept as roots, so that the dark has steps enough
  int row=int(min(floor(vS.x*uRows),uRows-1.))*3; vec3 body=uInks[row],hot=uInks[row+1],gem=uInks[row+2],col,dye=(body*a.r+hot*a.g+gem*a.b)*1.5;
  float clear=a.a,rim=pow(max(1.-abs(dot(N,V)),0.),2.5),L=distance(vP,cameraPosition); vec3 rd=-V;
#ifdef CORNERS
  vec3 air=vAir; col=seaDyed(Lit(vPlain,vRich,vWet,vGlow,vInk.x,vInk.y),dye);
#else
  vec3 air=seaScatter(rd); col=seaLight(dye,N,V,vP,vA.w,1.);
#endif
  vec3 r=reflect(rd,N); float up=max(dot(r,uSun),0.); col+=b.a*(.25+.75*rim)*(seaScatter(r)*.35+uSunColor*(pow(up,24.)*.5));
  col=mix(col,air*.85+dye*.22,clear*(1.-rim));
  float now=.42+.75*uGlow+uBeat*BEAT; col+=(hot*b.r*2.6+gem*b.g*2.6+mix(hot,gem,.5)*rim*.16)*now*mix(1.,.6,uPale)*vS.y;
  col=seaFog(col,mix(cameraPosition,vP,.8)); col=mix(col,air,smoothstep(uFar*.72,uFar,L)); if(any(isnan(col))||any(isinf(col))) col=air; gl_FragColor=vec4(clamp(col,0.,60.),1.);
}`

export function createSlot(ctx) {
  const {renderer, water, quality} = ctx, gl = renderer.getContext(), song = /vec4 songAt\(/.test(water.glsl), T = [], blank = [new THREE.DataTexture(new Uint8Array(4), 1, 1), new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1)]; for (const t of blank) t.needsUpdate = true
  const own = {uBody: {value: blank[0]}, uColour: {value: blank[1]}, uLight: {value: blank[1]}, uCircles: {value: 0}, uInks: {value: Array.from({length: 18}, () => new THREE.Vector3())}, uRows: {value: 1}, uGlow: {value: 0}, uBeat: {value: 0}, uFar: {value: 72}}
  const material = new THREE.ShaderMaterial({side: THREE.DoubleSide, defines: quality.detail > .8 ? {} : {CORNERS: 1}, uniforms: {...water.uniforms, ...own}, vertexShader: water.glsl + VERT, fragmentShader: water.glsl + FRAG.replace("BEAT", song ? "songAt(b.b*1.5).x" : "uKick")})
  const at = new THREE.BufferAttribute(new Float32Array(MOST.points * 4), 4); at.setUsage(THREE.DynamicDrawUsage)
  const geos = [0, 1, 2].map(() => { const g = new THREE.InstancedBufferGeometry(), I = new THREE.BufferAttribute(new Uint16Array(MOST.points * 6), 1); I.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aAt", at); g.setAttribute("position", at); g.setIndex(I); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); return g })
  const crowd = forms(geos, material, MOST.company, quality.detail > .8 ? [210, 60] : [260, 80])
  // Memory on the card without anything in it. three is told that these are its textures and asks no more.
  const room = (kind, levels, format, ...size) => { const t = gl.createTexture(), flat = size.length === 2, target = flat ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY; renderer.state.bindTexture(target, t); flat ? gl.texStorage2D(target, levels, format, ...size) : gl.texStorage3D(target, levels, format, ...size)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, levels > 1 ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, k, v)
    const X = levels > 1 && gl.getExtension("EXT_texture_filter_anisotropic"); if (X) gl.texParameterf(target, X.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    const mine = flat ? new THREE.DataTexture(null, ...size) : new THREE.DataArrayTexture(null, ...size); renderer.properties.get(mine).__webglTexture = t; own[kind].value = mine; T.push([kind, t, target]); return t }
  let face = 0
  const write = (kind, put) => { const [, t, target] = T.find(x => x[0] === kind); renderer.state.bindTexture(target, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); put(target) }
  return {
    object: crowd.object, own, crowd, material,
    /** Everything the card needs of a dish, in pieces small enough to go with one picture each. */
    *fill(d, b) {
      if (!T.length) { room("uBody", 1, gl.RGBA16F, WIDE, Math.ceil(MOST.points / WIDE) * POSES * ROWS); yield }
      if (face !== b.face) { face = b.face; for (const k of ["uColour", "uLight"]) { const i = T.findIndex(x => x[0] === k); if (i >= 0) { gl.deleteTexture(T[i][1]); T.splice(i, 1) } room(k, Math.log2(face) + 1, gl.RGBA8, face, face, MOST.tiles * (FACE / face) ** 2); yield } } // four large ones or sixteen small ones, in the same memory
      const rows = b.blocks * POSES * ROWS, strip = Math.floor(STRIP / (WIDE * 8)); for (let y = 0; y < rows; y += strip) { const h = Math.min(strip, rows - y); write("uBody", target => gl.texSubImage2D(target, 0, 0, y, WIDE, h, gl.RGBA, gl.HALF_FLOAT, b.body, y * WIDE * 4)); yield }
      for (let l = 0; l * 2 < b.levels.length; l++) { const s = face >> l, each = s * s * 4, few = Math.max(1, Math.floor(STRIP / each)); for (const [i, kind] of ["uColour", "uLight"].entries()) for (let z = 0; z < b.tiles; z += few) { const n = Math.min(few, b.tiles - z), cut = Math.min(s, Math.floor(STRIP / (s * 4))); for (let y = 0; y < s; y += cut) { write(kind, target => gl.texSubImage3D(target, l, 0, y, z, s, cut, n, gl.RGBA, gl.UNSIGNED_BYTE, b.levels[l * 2 + i], z * each + y * s * 4)); if (s * cut * 4 * n > STRIP / 4) yield } } }
      const send = (a, data) => { a.array.set(data); a.clearUpdateRanges?.(); a.addUpdateRange?.(0, data.length); a.needsUpdate = true }; send(at, b.at); yield
      geos.forEach((g, i) => { send(g.index, b.index[i]); g.setDrawRange(0, b.index[i].length) }); own.uCircles.value = b.moved > 1e-4 ? CIRCLES : 0
      d.colours.flat().forEach((c, i) => { const v = own.uInks.value[i]; [1, 3, 5].forEach((q, k) => v.setComponent(k, (parseInt(c.slice(q, q + 2), 16) / 255) ** 2.2)); if (i % 3) v.multiplyScalar(1.15) }); own.uRows.value = d.colours.length
    },
    dispose() { for (const [, t] of T) gl.deleteTexture(t); for (const t of blank) t.dispose(); crowd.dispose() },
  }
}
