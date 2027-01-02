// Cost in dots, not corners. Run: node scripts/night/weigh.mjs [world...]
import {spawn} from "node:child_process"
import {createHash} from "node:crypto"
import {createInterface} from "node:readline"
import {existsSync, readFileSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {join} from "node:path"
import {HERE, THREE, make, paper, worldOf} from "./made.mjs"

const MESA = "/usr/share/glvnd/egl_vendor.d/50_mesa.json" // drawn by software only: with a real card in the computer its own driver would answer first

// A real software GLES3 chip, with the same depth buffer for every draw of a picture.
// It receives only vertex data and shader text, never a site or a song.
const driver = String.raw`
import ctypes as C, json, sys, os, base64
P=C.c_void_p; I=C.c_int; U=C.c_uint; F=C.c_float; B=C.c_ubyte
e=C.CDLL("libEGL.so.1"); g=C.CDLL("libGLESv2.so.2")
def fn(l,n,r,*a):
    f=getattr(l,n); f.restype=r; f.argtypes=a; return f
def G(n,r=None,*a): return fn(g,"gl"+n,r,*a)
def E(n,r,*a): return fn(e,"egl"+n,r,*a)
d=E("GetDisplay",P,P)(None); major=I(); minor=I()
if not E("Initialize",I,P,C.POINTER(I),C.POINTER(I))(d,C.byref(major),C.byref(minor)): raise RuntimeError("no surfaceless EGL")
assert E("BindAPI",I,I)(0x30a0)
attrs=(I*15)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
conf=P(); n=I()
assert E("ChooseConfig",I,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,attrs,C.byref(conf),1,C.byref(n)) and n.value
W,H=map(int,sys.argv[1:3])
surf=E("CreatePbufferSurface",P,P,P,C.POINTER(I))(d,conf,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=E("CreateContext",P,P,P,P,C.POINTER(I))(d,conf,None,(I*3)(0x3098,3,0x3038))
assert surf and ctx and E("MakeCurrent",I,P,P,P,P)(d,surf,surf,ctx)
getstr=G("GetString",C.c_char_p,U)
renderer=getstr(0x1f01).decode()
if not any(s in renderer.lower() for s in ("llvmpipe","softpipe","swiftshader","software")): raise RuntimeError("not software: "+renderer)
print(json.dumps({"renderer":renderer,"version":getstr(0x1f02).decode()}),flush=True)
createShader=G("CreateShader",U,U); source=G("ShaderSource",None,U,I,C.POINTER(C.c_char_p),C.POINTER(I))
compileShader=G("CompileShader",None,U); shaderiv=G("GetShaderiv",None,U,U,C.POINTER(I)); shaderlog=G("GetShaderInfoLog",None,U,I,C.POINTER(I),P)
createProgram=G("CreateProgram",U); attach=G("AttachShader",None,U,U); link=G("LinkProgram",None,U); programiv=G("GetProgramiv",None,U,U,C.POINTER(I)); programlog=G("GetProgramInfoLog",None,U,I,C.POINTER(I),P)
activeUniform=G("GetActiveUniform",None,U,U,I,C.POINTER(I),C.POINTER(I),C.POINTER(U),P)
uniformLoc=G("GetUniformLocation",I,U,C.c_char_p); attribLoc=G("GetAttribLocation",I,U,C.c_char_p); use=G("UseProgram",None,U)
def compiled(kind,text):
    s=createShader(kind); v=C.c_char_p(text.encode()); source(s,1,C.byref(v),None);compileShader(s)
    ok=I();shaderiv(s,0x8b81,C.byref(ok))
    if not ok.value:
        b=C.create_string_buffer(4096);shaderlog(s,4096,None,b);raise RuntimeError(b.value.decode(errors="replace"))
    return s
def linked(v,f):
    p=createProgram();vs=compiled(0x8b31,v);fs=compiled(0x8b30,f); attach(p,vs);attach(p,fs);link(p);ok=I();programiv(p,0x8b82,C.byref(ok))
    if not ok.value:
        b=C.create_string_buffer(4096);programlog(p,4096,None,b);raise RuntimeError(b.value.decode(errors="replace"))
    G("DeleteShader",None,U)(vs);G("DeleteShader",None,U)(fs)
    n=I();programiv(p,0x8b86,C.byref(n));fields=[]
    for i in range(n.value):
        b=C.create_string_buffer(1024);size=I();typ=U();activeUniform(p,i,1024,None,C.byref(size),C.byref(typ),b)
        name=b.value.decode(); location=uniformLoc(p,b.value); fields.append((name.removesuffix("[0]"),location,typ.value,size.value))
    return p,fields
programs={}; buffers={}; textures={}
genBuf=G("GenBuffers",None,I,C.POINTER(U)); bindBuf=G("BindBuffer",None,U,U); dataBuf=G("BufferData",None,U,C.c_ssize_t,P,U)
enableAttr=G("EnableVertexAttribArray",None,U); disableAttr=G("DisableVertexAttribArray",None,U); attrPointer=G("VertexAttribPointer",None,U,I,U,B,I,P); divisor=G("VertexAttribDivisor",None,U,U); attr4=G("VertexAttrib4f",None,U,F,F,F,F)
genTex=G("GenTextures",None,I,C.POINTER(U));bindTex=G("BindTexture",None,U,U); activeTex=G("ActiveTexture",None,U);texparam=G("TexParameteri",None,U,U,I);texImage=G("TexImage2D",None,U,I,I,I,I,I,U,U,P)
G("PixelStorei",None,U,I)(0xcf5,1)
# The sized texture formats used by these worlds. Other pictures are unknown.
TEX={
 (1023,1009):(0x8058,0x1908,0x1401),(1023,1015):(0x8814,0x1908,0x1406),(1023,1016):(0x881a,0x1908,0x140b),
 (1028,1009):(0x8229,0x1903,0x1401),(1028,1015):(0x822e,0x1903,0x1406),(1028,1016):(0x822d,0x1903,0x140b),
 (1030,1009):(0x822b,0x8227,0x1401),(1030,1015):(0x8230,0x8227,0x1406),(1030,1016):(0x822f,0x8227,0x140b)}
def texture(t):
    fmt=TEX.get((t["format"],t["type"]))
    if not fmt: return
    id=t["id"];name=textures.get(id)
    if name is None:
        v=U();genTex(1,C.byref(v));name=v.value;textures[id]=name
    bindTex(0xde1,name)
    a=base64.b64decode(t["data"])
    texImage(0xde1,0,fmt[0],t["w"],t["h"],0,fmt[1],fmt[2],C.cast(C.c_char_p(a),P))
    for k,value in ((0x2801,t["min"]),(0x2800,t["mag"])):
        texparam(0xde1,k,0x2600 if value==1003 else 0x2601)
    for k,value in ((0x2802,t["s"]),(0x2803,t["t"])):
        texparam(0xde1,k,{1000:0x2901,1001:0x812f,1002:0x8370}.get(value,0x812f))
    if G("GetError",U)(): textures.pop(id,None)
def buffer(b):
    id=b["id"];v=buffers.get(id)
    if v is None:
        n=U();genBuf(1,C.byref(n));v=n.value;buffers[id]=v
    raw=base64.b64decode(b["data"]);bindBuf(0x8892,v);dataBuf(0x8892,len(raw),C.cast(C.c_char_p(raw),P),0x88e4)
floatTypes={0x1406:1,0x8b50:2,0x8b51:3,0x8b52:4}
intTypes={0x1404:1,0x8b53:2,0x8b54:3,0x8b55:4,0x8b56:1,0x8b57:2,0x8b58:3,0x8b59:4}
matTypes={0x8b5a:2,0x8b5b:3,0x8b5c:4}
setFloat={n:G("Uniform"+str(n)+"fv",None,I,I,C.POINTER(F)) for n in range(1,5)}
setInt={n:G("Uniform"+str(n)+"iv",None,I,I,C.POINTER(I)) for n in range(1,5)}
setMat={n:G("UniformMatrix"+str(n)+"fv",None,I,I,B,C.POINTER(F)) for n in range(2,5)}
def uniforms(fields,values):
    unit=0
    for name,loc,typ,count in fields:
        v=values.get(name)
        if typ==0x8b5e:
            if not isinstance(v,dict) or v.get("tex") not in textures: return "texture "+name
            activeTex(0x84c0+unit);bindTex(0xde1,textures[v["tex"]]);setInt[1](loc,1,(I*1)(unit));unit+=1
            continue
        if v is None: continue
        if not isinstance(v,list): v=[v]
        try:
            if typ in floatTypes:
                z=floatTypes[typ];setFloat[z](loc,min(count,len(v)//z),(F*len(v))(*v))
            elif typ in intTypes:
                z=intTypes[typ];setInt[z](loc,min(count,len(v)//z),(I*len(v))(*[int(x) for x in v]))
            elif typ in matTypes:
                z=matTypes[typ];setMat[z](loc,min(count,len(v)//(z*z)),0,(F*len(v))(*v))
            else: return "uniform type "+hex(typ)+" "+name
        except (TypeError,ValueError,OverflowError): return "uniform "+name
    return None
enable=G("Enable",None,U); disable=G("Disable",None,U); depthMask=G("DepthMask",None,B);depthFunc=G("DepthFunc",None,U);frontFace=G("FrontFace",None,U);cull=G("CullFace",None,U)
clear=G("Clear",None,U);G("ClearColor",None,F,F,F,F)(0,0,0,0);G("ClearDepthf",None,F)(1)
G("Viewport",None,I,I,I,I)(0,0,W,H);G("BlendFunc",None,U,U)(1,1);enable(0xbe2);disable(0xbd0)
drawA=G("DrawArrays",None,U,I,I);drawE=G("DrawElements",None,U,I,U,P);drawAI=G("DrawArraysInstanced",None,U,I,I,I);drawEI=G("DrawElementsInstanced",None,U,I,U,P,I)
pixels=(B*(W*H*4))();read=G("ReadPixels",None,I,I,I,I,U,U,P)
enabled=set()
def setup(p,attrs):
    global enabled
    for x in enabled: disableAttr(x);divisor(x,0)
    enabled=set()
    for name,a in attrs.items():
        loc=attribLoc(p,name.encode())
        if loc<0:continue
        if "buf" not in a:
            v=(a["value"]+[0,0,0,1])[:4];attr4(loc,*v);continue
        if a["buf"] not in buffers: return "buffer "+name
        bindBuf(0x8892,buffers[a["buf"]])
        size=a["size"];steps=4 if size==16 else 1
        for j in range(steps):
            l=loc+j;enableAttr(l);enabled.add(l)
            attrPointer(l,4 if steps==4 else size,a["type"],a["norm"],a["stride"],P(a["off"]+j*16))
            divisor(l,a["div"])
    return None
def draw(q):
    alternatives=programs[q["p"]];selected=None;why=""
    for i,entry in enumerate(alternatives):
        if isinstance(entry,str):why=entry;continue
        p,fields=entry;use(p);err=uniforms(fields,q["u"])
        if err:why=err;continue
        err=setup(p,q["a"])
        if err:why=err;continue
        selected=i;break
    if selected is None:return {"error":why[:200]}
    if selected and q.get("needsDepth"):return {"error":"fragment depth unavailable"}
    if q["test"]:enable(0xb71);depthFunc([0x200,0x207,0x201,0x203,0x202,0x206,0x204,0x205][q["depth"]])
    else:disable(0xb71)
    depthMask(q["write"]);frontFace(0x900 if q["flip"] else 0x901)
    clear(0x4000)
    sides=[1,0] if q["side"]==2 and q["two"] else [q["side"]]
    for side in sides:
        if side==2:disable(0xb44)
        else:enable(0xb44);cull(0x404 if side==1 else 0x405)
        if q["index"]:
            a=q["index"];bindBuf(0x8893,buffers[a["buf"]])
            offset=P(q["start"]*a["bytes"])
            if q["instances"]!=1:drawEI(q["mode"],q["n"],a["type"],offset,q["instances"])
            else:drawE(q["mode"],q["n"],a["type"],offset)
        elif q["instances"]!=1:drawAI(q["mode"],q["start"],q["n"],q["instances"])
        else:drawA(q["mode"],q["start"],q["n"])
    read(0,0,W,H,0x1908,0x1401,pixels)
    reds=pixels[::4];error=G("GetError",U)()
    if q["clear"]:depthMask(1);clear(0x100)
    if error:return {"error":"GL "+hex(error)}
    return {"dots":sum(reds),"saturated":reds.count(255),"fallback":bool(selected)}
for line in sys.stdin:
    try:
        m=json.loads(line)
        if m.get("quit"):break
        for b in m.get("buffers",[]):buffer(b)
        for t in m.get("textures",[]):texture(t)
        for p in m.get("programs",[]):
            variants=[p["exact"],p["simple"]] if p["exact"] else [p["simple"]]
            entries=[]
            for f in variants:
                try:entries.append(linked(p["vertex"],f))
                except Exception as err:entries.append(str(err))
            programs[p["id"]]=entries
        depthMask(1);clear(0x4100)
        result=[]
        for q in m["draws"]:
            try:result.append(draw(q))
            except Exception as err:result.append({"error":str(err)[:200]})
        print(json.dumps({"rows":result}),flush=True)
    except Exception as err:print(json.dumps({"error":str(err)}),flush=True)
`
export class Software {
  constructor(width = 103, height = 223) {
    this.child = spawn("python3", ["-u", "-c", driver, width, height], {env: {...process.env, ...(existsSync(MESA) ? {__EGL_VENDOR_LIBRARY_FILENAMES: MESA} : {}), LIBGL_ALWAYS_SOFTWARE: "1", EGL_PLATFORM: "surfaceless", MESA_SHADER_CACHE_DISABLE: "true"}, stdio: ["pipe", "pipe", "inherit"]})
    this.child.on("error", e => { this.error = e })
    this.lines = createInterface({input: this.child.stdout})[Symbol.asyncIterator]()
  }
  async receive() { const r = await this.lines.next(); if (r.done) throw this.error ?? Error("software card stopped"); const info = JSON.parse(r.value); if (info.error) throw Error(info.error); return info }
  async ready() { return this.info = await this.receive() }
  async picture(message) { await new Promise((yes, no) => this.child.stdin.write(JSON.stringify(message)+"\n", e => e ? no(e) : yes())); return (await this.receive()).rows }
  close() { this.child.stdin.end('{"quit":true}\n') }
}
const comments = s => s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
export function operations(source) {
  const s = comments(source), weighted = [...s.matchAll(/\b(texture(?:2D|Cube|Lod|Proj)?|texelFetch|sin|cos|tan|atan|asin|acos|pow|exp|log|sqrt|normalize|length|inverse)\s*\(/g)].reduce((n, m) => n + (/^(texture|texel)/.test(m[1]) ? 8 : 4), 0)
  return 1 + weighted + (s.match(/(?:\+|-|\*|\/|%|<|>|==|!=|\b(?:dot|cross|mix|smoothstep|step|min|max|clamp|abs|fract|mod|floor|ceil|fwidth)\s*\()/g)?.length ?? 0)
}
const expand = s => s.replace(/^[ \t]*#include +<([\w\d_]+)>/gm, (_, name) => {
  if (typeof THREE.ShaderChunk[name] !== "string") throw Error("unknown shader chunk " + name)
  return expand(THREE.ShaderChunk[name])
})
const decl = (s,type,name) => new RegExp("\\b(?:attribute|in|uniform)\\s+(?:(?:highp|mediump|lowp)\\s+)?\\w+\\s+[^;]*\\b"+name+"\\s*(?:;|,|\\[)").test(s) ? "" : type+" "+name+";\n"
const definitions = o => Object.entries(o ?? {}).filter(([,v]) => v !== false).map(([k,v])=>"#define "+k+" "+(v===true?1:v)+"\n").join("")
const prefix = "#version 300 es\nprecision highp float;\nprecision highp int;\n#define texture2D texture\n#define textureCube texture\n#define texture2DProj textureProj\n#define texture2DLodEXT textureLod\n#define varying "
function shaderText(m,o,scale){
  let vert=m.vertexShader,frag=m.fragmentShader,approximation=false
  if(!m.isShaderMaterial){if(o.isSkinnedMesh||o.morphTargetInfluences)throw Error("built-in skin/morph");vert="void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";frag="void main(){gl_FragColor=vec4(1.);}";approximation=true}
  const clean=s=>expand(s).replace(/^\s*#version[^\n]*\n/gm,"").replace(/^\s*#extension[^\n]*\n/gm,"")
  vert=clean(vert);frag=clean(frag);const defs=definitions(m.defines)+(o.geometry?.attributes?.color?"#define USE_COLOR 1\n":"")+(o.isInstancedMesh?"#define USE_INSTANCING 1\n":"")+(o.instanceColor?"#define USE_INSTANCING_COLOR 1\n":"")
  const shared=[["uniform mat4","modelMatrix"],["uniform mat4","modelViewMatrix"],["uniform mat4","projectionMatrix"],["uniform mat4","viewMatrix"],["uniform mat3","normalMatrix"],["uniform vec3","cameraPosition"],["uniform bool","isOrthographic"]]
  let v=prefix+"out\n#define attribute in\n"+defs+shared.map(([t,n])=>decl(vert,t,n)).join("")+[["in vec3","position"],["in vec3","normal"],["in vec2","uv"],["in vec2","uv1"],["in vec2","uv2"]].map(([t,n])=>decl(vert,t,n)).join("")
  if(o.geometry?.attributes?.color)v+=decl(vert,o.geometry.attributes.color.itemSize===4?"in vec4":"in vec3","color");if(o.isInstancedMesh)v+=decl(vert,"in mat4","instanceMatrix");if(o.instanceColor)v+=decl(vert,"in vec3","instanceColor")
  if(/\bgl_PointSize\b/.test(vert))vert=vert.replace(/\bvoid\s+main\s*\(/,"void weighVertex(")+"\nvoid main(){weighVertex();gl_PointSize=max(1.,gl_PointSize*"+scale.toFixed(8)+");}"
  v+=vert
  const simple="#version 300 es\nprecision highp float;\nout vec4 weighColour;\nvoid main(){weighColour=vec4(1./255.,0.,0.,1./255.);}"
  const hasDiscard=/\bdiscard\b|\bgl_FragDepth\b/.test(comments(frag))
  let exact=null
  if(hasDiscard){
    let f=prefix+"in\n#define gl_FragColor weighColour\n#define gl_FragDepthEXT gl_FragDepth\n"+defs+shared.map(([t,n])=>decl(frag,t,n)).join("")+"out vec4 weighColour;\n"
    f+=frag.replace(/\bvoid\s+main\s*\(/,"void weighFragment(")+"\nvoid main(){weighFragment();weighColour=vec4(1./255.,0.,0.,1./255.);}"
    exact=f
  }
  return {vertex:v,exact,simple,weight:operations(frag),approximation,hasDiscard,needsDepth:/\bgl_FragDepth\b/.test(comments(frag))}
}
const arrType=a=>({Float32Array:0x1406,Uint8Array:0x1401,Uint8ClampedArray:0x1401,Int8Array:0x1400,Uint16Array:0x1403,Int16Array:0x1402,Uint32Array:0x1405,Int32Array:0x1404})[a.constructor.name]
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString("base64")
const sortOpaque=(a,b)=>a.group-b.group||a.order-b.order||a.m.id-b.m.id||a.z-b.z||a.o.id-b.o.id
const sortTransparent=(a,b)=>a.group-b.group||a.order-b.order||b.z-a.z||a.o.id-b.o.id
const label=o=>{const path=[];for(let x=o;x.parent;x=x.parent)path.unshift(x.parent.children.indexOf(x));return o.name||o.type+"@"+path.join(".")+(o.material?.name?"/"+o.material.name:"")}
export function ordered(scene,camera){
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
  const opaque=[],transparent=[],frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),point=new THREE.Vector3()
  function visit(o,group){
    if(!o.visible)return
    if(o.isGroup)group=o.renderOrder
    if(o.geometry&&o.material&&(o.layers.test(camera.layers))&&(!o.frustumCulled||o.isSprite||frustum.intersectsObject(o))){
      const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();point.copy(g.boundingSphere?.center??o.position).applyMatrix4(o.matrixWorld).project(camera);const z=Number.isFinite(point.z)?point.z:0
      const add=(m,part)=>{if(m?.visible&&m.opacity!==0)(m.transparent?transparent:opaque).push({o,m,part,group,order:o.renderOrder,z})}
      if(Array.isArray(o.material)){for(const p of g.groups)add(o.material[p.materialIndex],p)}else add(o.material,null)
    }
    for(const x of o.children)visit(x,group)
  }
  visit(scene,0);return [...opaque.sort(sortOpaque),...transparent.sort(sortTransparent)]
}
export class Weigh {
  constructor(card,{width=103,height=223,fullWidth=824,fullHeight=1784}={}){
    this.card=card;this.width=width;this.height=height;this.fullWidth=fullWidth;this.fullHeight=fullHeight;this.programs=new Map();this.buffers=new WeakMap();this.textures=new WeakMap();this.next=1;this.mv=new THREE.Matrix4();this.normal=new THREE.Matrix3();this.eye=new THREE.Vector3()
  }
  attribute(a,packet){
    const b=a.isInterleavedBufferAttribute?a.data:a,raw=b.array,type=arrType(raw)
    if(!type)throw Error("attribute type "+raw.constructor.name)
    let keep=this.buffers.get(b);if(!keep){keep={id:this.next++,version:-1};this.buffers.set(b,keep)}
    if(keep.version!==b.version){packet.buffers.push({id:keep.id,data:bytes(raw)});keep.version=b.version}
    const stride=(a.isInterleavedBufferAttribute?b.stride:a.itemSize)*raw.BYTES_PER_ELEMENT
    return {buf:keep.id,type,size:a.itemSize,norm:!!a.normalized,stride,off:(a.isInterleavedBufferAttribute?a.offset:0)*raw.BYTES_PER_ELEMENT,div:b.isInstancedBuffer||b.isInstancedInterleavedBuffer||a.isInstancedBufferAttribute?b.meshPerAttribute??a.meshPerAttribute??1:0,bytes:raw.BYTES_PER_ELEMENT}
  }
  uniform(v,packet){
    if(v?.isTexture){
      if(!v.isDataTexture||!v.image?.data||!ArrayBuffer.isView(v.image.data))return {tex:-1}
      let k=this.textures.get(v);if(!k){k={id:this.next++,version:-1};this.textures.set(v,k)}
      if(k.version!==v.version){packet.textures.push({id:k.id,data:bytes(v.image.data),w:v.image.width,h:v.image.height,format:v.format,type:v.type,min:v.minFilter,mag:v.magFilter,s:v.wrapS,t:v.wrapT});k.version=v.version}return {tex:k.id}
    }
    if(typeof v==="number"||typeof v==="boolean")return Number(v)
    if(ArrayBuffer.isView(v))return [...v]
    if(Array.isArray(v))return v.flatMap(x=>typeof x==="number"?[x]:x?.toArray?.()??[])
    if(v?.toArray)return v.toArray()
    return null
  }
  program(m,o,packet){
    const spec=shaderText(m,o,this.height/this.fullHeight),key=createHash("sha1").update(spec.vertex).update(spec.exact??m.fragmentShader??spec.simple).update(String(m.side)).update(String(m.transparent)).digest("hex").slice(0,10)
    if(!this.programs.has(key)){this.programs.set(key,spec);packet.programs.push({id:key,...spec})}
    return key
  }
  async picture(scene,camera,renderer=null){
    const packet={programs:[],buffers:[],textures:[],draws:[]},all=[],rows=[]
    for(const {o,m,part} of ordered(scene,camera)){
      const id=label(o),row={id,program:null,draws:1};all.push(row)
      try{
        o.onBeforeRender?.(renderer,scene,camera,o.geometry,m,part)
        const p=this.program(m,o,packet);row.program=p
        const g=o.geometry,a={},values={};for(const [name,attr] of Object.entries(g.attributes))a[name]=this.attribute(attr,packet)
        if(o.isInstancedMesh){a.instanceMatrix=this.attribute(o.instanceMatrix,packet);a.instanceMatrix.div=1;if(o.instanceColor){a.instanceColor=this.attribute(o.instanceColor,packet);a.instanceColor.div=1}}
        for(const [name,value] of Object.entries(m.defaultAttributeValues??{}))if(!(name in a))a[name]={value}
        for(const [name,u] of Object.entries(m.uniforms??{}))values[name]=this.uniform(u.value,packet)
        this.mv.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld);this.normal.getNormalMatrix(this.mv);this.eye.setFromMatrixPosition(camera.matrixWorld)
        Object.assign(values,{modelMatrix:o.matrixWorld.toArray(),modelViewMatrix:this.mv.toArray(),normalMatrix:this.normal.toArray(),viewMatrix:camera.matrixWorldInverse.toArray(),projectionMatrix:camera.projectionMatrix.toArray(),cameraPosition:this.eye.toArray(),isOrthographic:+!!camera.isOrthographic})
        const ix=g.index?this.attribute(g.index,packet):null,cap=g.index?.count??g.attributes.position.count,start=Math.max(g.drawRange.start,part?.start??0),end=Math.min(cap,g.drawRange.start+g.drawRange.count,part?part.start+part.count:Infinity),n=Math.max(0,end-start)
        if(!n){row.dots=0;continue}
        const instances=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?Math.min(g.instanceCount,...Object.values(g.attributes).filter(a=>a.isInstancedBufferAttribute||a.data?.isInstancedInterleavedBuffer).map(a=>a.count*(a.meshPerAttribute??a.data?.meshPerAttribute??1))):1
        if(!Number.isFinite(instances)){throw Error("no instance count")}
        if(!instances){row.dots=0;continue}
        if(!o.isMesh&&!o.isPoints&&!o.isLine)throw Error("object type "+o.type)
        const mode=o.isPoints?0:o.isLineSegments?1:o.isLineLoop?2:o.isLine?3:4
        const clear=String(o.onAfterRender).includes("clearDepth")
        packet.draws.push({p,a,u:values,index:ix,start,n,instances,mode,side:m.side,two:m.transparent&&!m.forceSinglePass,depth:m.depthFunc,test:m.depthTest,write:m.depthWrite,flip:o.matrixWorld.determinant()<0,clear,needsDepth:this.programs.get(p).needsDepth});rows.push(row)
      }catch(e){row.error=String(e.message).slice(0,180)}
    }
    const result=await this.card.picture(packet)
    for(let i=0;i<rows.length;i++)Object.assign(rows[i],result[i])
    return all
  }
}
const smooth=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)}
// Same numerical envelope as night-stage-guest; no audio is read or made.
export function figures(at,n){const t=n/60,gather=t<at?smooth(at-4,at-.4,t):0,after=t<at?0:1-smooth(at+10,at+16,t);return {kick:0,low:.3+.4*after,air:.3+.3*after,pres:.3+.3*after,beat:n%36===0,hitKick:0,hitSnare:0,hitSwell:t>=at?Math.exp(at-t):0,build:t<at?smooth(at-12,at,t):0,after,level:.4+.45*after,intimacy:.3,harmonic:.55,spark:.2+.4*after,airy:.5,gather,release:t>=at?Math.max(0,1-(t-at)/1.2):0,hush:0}}
// The stage's local place lens: gate at +z, STOP=12, WIDEN=36, IN=4.5,
// OUT=7. The sea's free swim is not reproduced; this makes a straight visit
// with its same times, and gives the world its own chance to move the lens.
export async function visit(name,{root=HERE,half=.5,width=103,height=223,seed=17}={}){
  const card=new Software(width,height);let world
  try{
    await card.ready();const module=await worldOf(root,name),renderer=paper(),at=37.5,plan=Array.from({length:90*60},(_,n)=>figures(at,n))
    world=make(module,renderer,{seed,width:824,height:1784,quality:{name:"phone",detail:.55},plan}).world
    const meter=new Weigh(card,{width,height}),eye=world.eye,place=world.place,gate=new THREE.Vector3(...(place?.gate??[0,0,0])),raw=eye.clone(),lead=new THREE.Vector3(),aim=new THREE.Vector3(),travel=new THREE.Vector3(),saved=eye.clone(),start=eye.clone()
    if(place)place.stay=true
    const frames=[],frameEvery=Math.max(1,Math.round(half*60)),release=Math.round(at*60),begin=release-30*60,end=release+31*60,leaveAt=15
    for(let n=0;n<=end;n++){
      const t=(n-release)/60,music=plan[n]??figures(at,n);world.step({t:n/60,dt:1/60,n,age:n/60,music})
      if(t<-30)continue
      let own=1,open=1,scale=1
      if(place){
        saved.copy(eye);saved.updateMatrixWorld()
        if(t< -10.5){const distance=12+112*(1-smooth(-30,-10.5,t));raw.position.copy(gate).add(travel.set(0,0,distance));raw.lookAt(gate);own=0;open=smooth(36,12,distance)}
        else if(t< -6){own=smooth(-10.5,-6,t);raw.position.copy(gate).add(travel.set(0,0,12));raw.lookAt(gate);raw.position.lerp(saved.position,own);raw.quaternion.slerp(saved.quaternion,own)}
        else if(t>=leaveAt){if(t===leaveAt)start.copy(eye);const g=t-leaveAt;own=1-smooth(0,7,g);open=1-smooth(.3,6,g);raw.position.copy(start.position).add(travel.set(3*g,.2*g,6*g));raw.quaternion.copy(start.quaternion);raw.position.lerp(saved.position,own);raw.quaternion.slerp(saved.quaternion,own)}
        else raw.copy(saved)
        if(own<1){eye.position.copy(raw.position);eye.quaternion.copy(raw.quaternion);eye.updateMatrixWorld();lead.copy(gate);place.see(eye,own,open,lead)}
      }else if(t<-10.5||t>leaveAt){scale=.7}
      if(n>=begin&&(n-begin)%frameEvery===0){renderer.log.length=0;world.draw?.();const extra=renderer.log.filter(x=>/^draws /.test(x)).reduce((a,x)=>a+Number(x.split(" ")[1]),0);const rows=await meter.picture(world.scene,eye,renderer);for(let i=0;i<extra;i++)rows.push({id:"offscreen pass",error:"offscreen pass not placed"});if(world.front)world.front.traverseVisible(o=>{if(o.geometry&&o.material)rows.push({id:label(o),error:"front in sea lens not placed"})});frames.push({second:t,scale,rows});renderer.log.length=0}
      if(place){eye.copy(saved);eye.updateMatrixWorld();place.see(eye,1,1)}
    }
    return {name,renderer:card.info.renderer,frames,programs:[...meter.programs].map(([id,p])=>({id,weight:p.weight,approximation:p.approximation,hasDiscard:p.hasDiscard})),customDraw:!!world.draw,front:!!world.front}
  }finally{world?.dispose?.();card.close()}
}
export function summarize(visit,row){
  const errors=new Map(),weights=new Map(visit.programs.map(p=>[p.id,p.weight])),sum=[...weights.values()].reduce((a,b)=>a+b,0)||1,unit=(row?.sum??sum)/sum,frames=visit.frames.map(f=>{
    let cost=0,missing=0,uncertain=0,top=null
    for(const d of f.rows){if(d.error||d.dots===undefined){missing++;const why=d.error??"unplaced";errors.set(why,(errors.get(why)??0)+1);continue}if(d.fallback||d.saturated)uncertain++;const weight=weights.get(d.program)??1,score=d.dots*weight*unit*f.scale*f.scale;cost+=score;if(!top||score>top.cost)top={id:d.id,program:d.program,cost:score,dots:d.dots}}
    return {second:f.second,cost,missing,uncertain,draws:f.rows.length,top}
  })
  const dearest=frames.reduce((a,b)=>b.cost>a.cost?b:a,frames[0]),out=frames.filter(f=>f.second>=15),mean=out.reduce((a,b)=>a+b.cost,0)/Math.max(1,out.length),draws=frames.reduce((a,b)=>a+b.draws,0),missing=frames.reduce((a,b)=>a+b.missing,0),uncertain=frames.reduce((a,b)=>a+b.uncertain,0)
  const stretches=[],average=frames.reduce((a,b)=>a+b.cost,0)/Math.max(1,frames.length);for(let i=0;i<frames.length;){if(frames[i].cost<1.5*average){i++;continue}let j=i+1;while(j<frames.length&&frames[j].cost>=1.5*average)j++;if(j-i>=3){const one=frames.slice(i,j),cost=one.reduce((a,b)=>a+b.cost,0)/one.length,peak=one.reduce((a,b)=>b.cost>a.cost?b:a);stretches.push({name:visit.name,from:one[0].second,to:one.at(-1).second,cost,draw:peak.top,ratio:cost/Math.max(1,average)})}i=j}
  return {name:visit.name,renderer:visit.renderer,mean,peak:dearest,draws,missing,uncertain,programs:visit.programs.length,predictedLongest:Math.max(0,...weights.values())*unit,measuredLongest:row?.longest,customDraw:visit.customDraw,front:visit.front,errors:Object.fromEntries(errors),stretches:stretches.sort((a,b)=>b.cost-a.cost).slice(0,8),frames}
}
export function spearman(xs,ys){
  const ranks=a=>a.map(v=>{let less=0,equal=0;for(const q of a){less+=+(q<v);equal+=+(q===v)}return less+(equal+1)/2}),x=ranks(xs),y=ranks(ys),mean=a=>a.reduce((s,v)=>s+v,0)/a.length,ax=mean(x),ay=mean(y);let cov=0,xx=0,yy=0
  for(let i=0;i<x.length;i++){const a=x[i]-ax,b=y[i]-ay;cov+=a*b;xx+=a*a;yy+=b*b}return xx>0&&yy>0?cov/Math.sqrt(xx*yy):null
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const weights=JSON.parse(readFileSync(join(HERE,"scripts/night/shaders.json"),"utf8")),names=process.argv.slice(2).filter(x=>!x.startsWith("--")),results=[],truth={train:22,rain:21,orrery:17,frost:18,cello:20,organ:18,herd:15,meadow:16,globe:18,giantshadow:11,cage:15,watch:19}
  for(const name of names.length?names:Object.keys(weights))try{const r=summarize(await visit(name),weights[name]);results.push(r);console.log(JSON.stringify({type:"world",...r}))}catch(e){console.log(JSON.stringify({type:"error",name,error:e.message}))}
  const compared=results.filter(r=>truth[r.name]!==undefined&&r.draws>0&&r.missing/r.draws<.25),tops=results.flatMap(r=>r.stretches).sort((a,b)=>b.cost-a.cost),distinct=[]
  for(const s of tops)if(!distinct.some(a=>a.name===s.name&&a.from<=s.to&&s.from<=a.to)){distinct.push(s);if(distinct.length===5)break}
  console.log(JSON.stringify({type:"summary",compared:compared.map(r=>r.name),correlation:compared.length>2?spearman(compared.map(r=>r.mean),compared.map(r=>truth[r.name])):null,stretches:distinct}))
}
