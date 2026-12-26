import { sculpt } from "./sculpt.mjs";
import { vertex, fragment, depth } from "./skin.mjs";
import { currents, sea, surface, lens } from "./water.mjs";
import { bones } from "./motion.mjs";
import { LONG } from "./body.mjs";
import { spray } from "./spray.mjs";
import { reef } from "./reef.mjs";

function link(gl,vert,frag,pending) {
  const id=gl.createProgram(), shaders=[];
  for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,src); gl.compileShader(shader);
    shaders.push(shader);
    gl.attachShader(id,shader); gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  pending.push({id,shaders});
  const keys={};
  const loc=k=>k in keys ? keys[k] : (keys[k]=gl.getUniformLocation(id,k));
  return {
    use(m,s) {
      gl.useProgram(id);
      const a=s.sun;
      gl.uniform1f(loc("time"),m.time);
      gl.uniform1f(loc("tier"),m.tier||0);
      gl.uniform4f(loc("camera"),m.x,m.y,2/m.size,2*m.width/(m.height*m.size));
      const c=Math.cos(m.tilt), r=Math.sin(m.tilt);
      gl.uniform4f(loc("axis"),c,r,-r,c);
      gl.uniform4f(loc("sun"),a.x,a.y,a.z,a.wake);
      gl.uniform1i(loc("waves"),2);
    },
    loc,
  };
}

export function paint(gl,{waves,parallel}={}) {
  const pending=[];
  const program=(context,v,f)=>link(context,v,f,pending);
  // Start all links before checking any status. On a parallel compiler
  // the picture behind the canvas keeps moving while we wait.
  function ready() {
    if(parallel && pending.some(p=>!gl.getProgramParameter(p.id,parallel.COMPLETION_STATUS_KHR)))return false;
    for(const {id,shaders} of pending) {
      if(!gl.getProgramParameter(id,gl.LINK_STATUS)) {
        const messages=shaders.map(s=>gl.getShaderInfoLog(s)).join(" ");
        throw Error(gl.getProgramInfoLog(id)+" "+messages);
      }
    }
    pending.length=0;
    return true;
  }
  const draw=program(gl,vertex,fragment), shadow=program(gl,vertex,depth);
  const water=program(gl,surface,sea), glass=program(gl,surface,lens);
  const VAO=gl.createVertexArray(), skin=gl.createBuffer(), triangles=gl.createBuffer();
  gl.bindVertexArray(VAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,skin);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
  let start=0;
  for(const [i,count] of [3,3,4,2].entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,count,gl.FLOAT,false,48,start);
    start+=4*count;
  }
  gl.bindVertexArray(null);
  const target=gl.TEXTURE_2D;
  function texture(unit,filter,format,w,h,type,raw,wrap=gl.CLAMP_TO_EDGE) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap);
    gl.texImage2D(target,0,format,w,h,0,format===gl.DEPTH_COMPONENT24 ? gl.DEPTH_COMPONENT : gl.RGBA,type,raw);
  }
  texture(0,gl.NEAREST,gl.RGBA32F,LONG+1,3,gl.FLOAT,null);
  texture(2,gl.LINEAR,gl.RGBA8,256,256,gl.UNSIGNED_BYTE,waves??currents(),gl.REPEAT);
  gl.generateMipmap(target);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);

  const SW=640,SH=896, caster=gl.createFramebuffer(), map=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(target,map);
  gl.texImage2D(target,0,gl.DEPTH_COMPONENT24,SW,SH,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(target,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,caster);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,target,map,0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error("No depth texture");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const flecks=spray(gl,program), garden=reef(gl,program);

  const back=gl.createFramebuffer(), distant=gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(target,distant);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,back);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,distant,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const pulses=new Float32Array(16);
  let width,height,bw,bh,seed,count,tier;
  function background(m,s,model) {
    if(width!==gl.canvas.width || height!==gl.canvas.height || tier!==m.tier) {
      tier=m.tier;
      width=gl.canvas.width; height=gl.canvas.height;
      gl.activeTexture(gl.TEXTURE3);
      const scale=Math.min(m.quality?.sea??.66,Math.sqrt((m.quality?.area??374000)/(width*height)));
      bw=Math.max(2,Math.round(width*scale)); bh=Math.max(2,Math.round(height*scale));
      gl.texImage2D(target,0,gl.RGBA8,bw,bh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,back);
    gl.viewport(0,0,bw,bh);
    water.use(m,s);
    gl.uniform3f(water.loc("tide"),(s.seed&255)/255,((s.seed>>8)&255)/255,((s.seed>>16)&255)/255);
    const knot=s.finish||s.knot?.b;
    gl.uniform4f(water.loc("glint"),knot?.x||0,knot?.y||0,0,m.flash);
    gl.drawArrays(gl.TRIANGLES,0,3);
    garden(m,s,model?.reef);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,width,height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    glass.use(m,s);
    for(let i=0;i<4;i++) {
      const q=m.bursts.at(-i-1), k=i*4;
      if(!q) {pulses[k+2]=2;continue;}
      pulses[k]=q.x; pulses[k+1]=q.y; pulses[k+2]=m.time-q.at;
      pulses[k+3]=q.kind==="knot" ? 2 : .88;
    }
    gl.uniform4fv(glass.loc("ripples[0]"),pulses);
    gl.uniform1i(glass.loc("distanceMap"),3);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
  function animal(m,s,pass) {
    const {loc}=pass, b=s.animal, p=b.p[0], h=s.finish ? s.sun : s.hunt.look;
    pass.use(m,s);
    gl.uniform1f(loc("links"),b.p.length-1);
    gl.uniform1i(loc("spine"),0); gl.uniform1i(loc("shadows"),1);
    gl.uniform1i(loc("lightPass"),+(pass===shadow));
    gl.uniform3f(loc("aim"),h.x-p.x,h.y-p.y,h.z-p.z);
    const eye=s.hunt.cast ?? h;
    gl.uniform4f(loc("focus"),eye.x-p.x,eye.y-p.y,(eye.z??s.sun.z)-p.z,eye.z??s.sun.z);
    const q=m.iris;
    gl.uniform3f(loc("eyeLight"),(q.x-m.x)/(1-q.z*.052),(q.y-m.y)/(1-q.z*.052),q.z);
    gl.uniform1f(loc("gulp"),m.gulp);
    gl.uniform4f(loc("face"),m.bite,m.blink,s.grab?.closed ?? s.brain.jaw,m.cheek);
    gl.uniform4f(loc("urge"),m.turn,b.radius/.263,m.charge,s.brain.caution);
    gl.uniform4f(loc("route"),m.rim?.i ?? -90,m.signal,m.thread,s.tight/48);
    const cast=s.hunt.cast;
    gl.uniform1f(loc("deep"),b.under ? 1 : cast && !cast.committed ? cast.low : 0);
    gl.uniform3f(loc("scars"),m.marks[0] ?? -4,m.marks[1] ?? -4,m.marks[2] ?? -4);
    gl.bindVertexArray(VAO);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
  }
  function render(m,s,model) {
    if(s.seed!==seed) {
      seed=s.seed;
      const {vertices,indices}=model?.body ?? sculpt(seed); count=indices.length;
      gl.bindVertexArray(VAO);
      gl.bindBuffer(gl.ARRAY_BUFFER,skin);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(target,0,0,0,LONG+1,3,gl.RGBA,gl.FLOAT,bones(m,s));
    if((m.tier??0)<3) {
      gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER,caster);
      gl.viewport(0,0,SW,SH); gl.clear(gl.DEPTH_BUFFER_BIT);
      animal(m,s,shadow);
    }
    background(m,s,model);
    animal(m,s,draw);
    flecks(m,s);
  }
  if(!parallel)ready();
  render.ready=ready;
  return render;
}
