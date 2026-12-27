import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {preprocess, lift, covered, filled} from "../public/sea/gpu/lift.js"
import {translateWith} from "../public/sea/gpu/translate.js"

const vertex = body => "#version 300 es\n" + body
const fragment = body => "#version 300 es\nprecision highp float;\n" + body
const plainV = vertex("void main(){gl_Position=vec4(0.);}")
const plainF = fragment("out vec4 paint; void main(){paint=vec4(1.);}")
const tight = s => s.replace(/\s+/g,"")
// Check a concrete translated expression, and show a wrong expression would fail the same check.
function says(text, expected, wrong) {
  const actual = tight(text), phrase = tight(expected)
  assert.ok(actual.includes(phrase), "missing " + expected + "\n" + text)
  const broken = actual.replaceAll(phrase,tight(wrong))
  assert.throws(() => assert.ok(broken.includes(phrase)),{code:"ERR_ASSERTION"})
}
function same(actual,expected,broken) {
  assert.deepEqual(actual,expected)
  assert.throws(()=>assert.deepEqual(broken,expected),{code:"ERR_ASSERTION"})
}

test("argument macros and nested conditional branches expand just the live tokens", () => {
  const text = vertex([
    "#define A 3",
    "#define TWICE(x) ((x)+(x))",
    "#define COMBINE(x,y) ((x)*(y))",
    "#if defined(A) && A == 3",
    "  #if defined(OTHER)",
    "    BAD_INNER",
    "  #elif A > 2",
    "    float answer=COMBINE(TWICE(2),3);",
    "  #else",
    "    BAD_ALTERNATE",
    "  #endif",
    "#elif defined A",
    "  BAD_OUTER",
    "#else",
    "  BAD_ELSE",
    "#endif",
    "#ifndef OTHER",
    "  float extra=1.;",
    "#endif"
  ].join("\n"))
  const expected = "float answer = ( ( ( ( 2 ) + ( 2 ) ) ) * ( 3 ) ) ; float extra = 1. ;".split(" ")
  same(preprocess(text),expected,preprocess(text.replace("#elif A > 2","#elif A > 3")))
  same(preprocess(text.replace("#elif A > 2","#elif A > 3")),["BAD_ALTERNATE","float","extra","=","1.",";"],expected)
  same(preprocess(text.replace("A == 3","A == 4")),["BAD_OUTER","float","extra","=","1.",";"],expected)
  assert.throws(()=>preprocess("#define SUM(x,y) ((x)+(y))\nSUM(1)"),/takes 2/)
})

test("one std140 block has hand-calculated offsets and matrix and array strides", () => {
  const v = vertex([
    "uniform float f;","uniform vec2 v2;","uniform vec3 v3;","uniform mat3 m3;","uniform mat4 m4;",
    "uniform float fa[3];","uniform vec3 a3[2];","uniform vec4 a4[2];",
    "void main(){gl_Position=m4*vec4(m3*(v3+a3[1]),1.)+a4[0]+vec4(v2,fa[2],f);}"
  ].join("\n"))
  const f = fragment("uniform float f; out vec4 paint; void main(){paint=vec4(f);}")
  const r = lift(v,f)
  // vec4 gpu_ uses 0..15. mat3 = 3 padded columns (48), mat4 = 4 (64).
  // Arrays of 3 floats, 2 vec3, 2 vec4 each take 16 bytes per element.
  // vec3 at 240 takes 12 bytes; next vec2 aligns to 256, ends 264.
  // float follows at 264, ending 268, and the block rounds up to 272.
  const expected = [
    ["m3","mat3",0,16,0],["m4","mat4",0,64,0],["fa","float",3,128,16],
    ["a3","vec3",2,176,16],["a4","vec4",2,208,16],["v3","vec3",0,240,0],
    ["v2","vec2",0,256,0],["f","float",0,264,0]
  ]
  const actual = r.uniforms.map(u=>[u.name,u.type,u.count,u.at,u.stride])
  same(actual,expected,actual.map((u,i)=>i===3?[...u.slice(0,3),164,12]:u))
  same(r.bytes,272,268)
  for (const stage of [r.vertex,r.fragment]) {
    same((stage.match(/layout\(std140,set=0,binding=0\) uniform Values_/g)||[]).length,1,2)
    assert.equal((stage.match(/\bfloat f;/g)||[]).length,1)
    says(stage,"vec4 gpu_; mat3 m3; mat4 m4; vec4 fa[3]; vec4 a3[2]; vec4 a4[2]; vec3 v3; vec2 v2; float f;","vec4 gpu_; mat3 m3; mat4 m4; float fa[3]; vec3 a3[2]; vec4 a4[2]; vec3 v3; vec2 v2; float f;")
  }
  says(r.vertex,"fa[2].x","fa[2]")
  says(r.vertex,"a3[1].xyz","a3[1]")
  assert.throws(()=>lift(v,f.replace("uniform float f","uniform vec2 f")),/stages disagree about f/)
})

test("sampler arguments split at definitions and at every live call; unreachable texture is discarded", () => {
  const make = [
    "uniform sampler2D src;","uniform sampler2D unused;",
    "vec4 readIt(sampler2D image, vec2 uv){return texture(image,uv);}",
    "vec4 relay(sampler2D picture){return readIt(picture,vec2(0.));}",
    "vec4 neverCalled(){return texture(unused,vec2(0.));}"
  ].join("\n")
  const r=lift(vertex(make+"void main(){gl_Position=relay(src);}"),fragment(make+"out vec4 paint; void main(){paint=relay(src)+readIt(src,vec2(1.));}"))
  same(r.samplers,[{name:"src",type:"sampler2D",vertex:true,fragment:true,texture:1,sampler:2}],[...r.samplers,{name:"unused"}])
  for (const stage of [r.vertex,r.fragment]) {
    says(stage,"layout(set=0,binding=1) uniform texture2D src_t; layout(set=0,binding=2) uniform sampler src_s;","uniform sampler2D src;")
    says(stage,"vec4 readIt(texture2D image_t,sampler image_s,vec2 uv)","vec4 readIt(sampler2D image,vec2 uv)")
    says(stage,"vec4 relay(texture2D picture_t,sampler picture_s)","vec4 relay(sampler2D picture)")
    says(stage,"readIt(picture_t,picture_s,vec2(0.))","readIt(picture_t,vec2(0.))")
    says(stage,"relay(src_t,src_s)","relay(src_t)")
    assert.doesNotMatch(stage,/unused|neverCalled/)
    assert.throws(()=>assert.doesNotMatch(stage+"uniform sampler2D unused;",/unused|neverCalled/),{code:"ERR_ASSERTION"})
  }
  says(r.fragment,"readIt(src_t,src_s,vec2(1.))","readIt(src_t,vec2(1.))")
  says(r.vertex,"textureLod(sampler2D(image_t,image_s),uv,0.)","texture(sampler2D(image_t,image_s),uv)")
  says(r.fragment,"texture(sampler2D(image_t,image_s),uv)","textureLod(sampler2D(image_t,image_s),uv,0.)")
})

test("a value with the name of a function does not bring that function, nor what it reads", () => { // three.js holds an empty value for what no program reads
  const text = call => fragment(`uniform mat3 turn; uniform float k; out vec4 o; vec3 land(vec3 n){return n*turn;} void main(){float land=k; o=vec4(${call});}`)
  const names = call => lift(plainV, text(call)).uniforms.map(u => u.name).sort()
  same(names("land"), ["k"], ["k", "turn"])
  const called = fragment("uniform mat3 turn; out vec4 o; vec3 land(vec3 n){return n*turn;} void main(){o=vec4(land(vec3(1.)),1.);}"); same(lift(plainV, called).uniforms.map(u => u.name), ["turn"], [])
})
test("local shadow names stay local and a bool uniform is stored as int and read as bool", () => {
  const v=vertex([
    "uniform float scale;","uniform bool ready;","void main(){",
    "  float before=scale;",
    "  { float scale=2.; before+=scale; }",
    "  gl_Position=vec4(before+scale);",
    "  if(ready) gl_Position.x+=1.;","}"
  ].join("\n"))
  const r=lift(v,plainF)
  says(r.vertex,"float scale; int ready;","float scale; bool ready;")
  says(r.vertex,"float before=scale; {float scale_l=2.; before+=scale_l;}","float before=scale_l; {float scale=2.; before+=scale;}")
  says(r.vertex,"gl_Position=vec4(before+scale);","gl_Position=vec4(before+scale_l);")
  says(r.vertex,"if((ready!=0))","if(ready)")
  same(r.uniforms.map(u=>[u.name,u.type]),[["scale","float"],["ready","bool"]],[["scale_l","float"],["ready","int"]])
})

test("matrix varyings occupy one location per column and flat integer keeps its own location", () => {
  const v=vertex("out mat3 basis; flat out int tag; flat out float level; void main(){basis=mat3(1.); tag=3; level=.5; gl_Position=vec4(1.);}")
  const f=fragment("in mat3 basis; flat in int tag; flat in float level; out vec4 paint; void main(){paint=vec4(basis[1],float(tag)+level);}")
  const r=lift(v,f)
  for (let i=0;i<3;i++) {
    says(r.vertex,"layout(location="+i+") out vec3 basis_"+i+";","layout(location=7) out vec3 basis_"+i+";")
    says(r.fragment,"layout(location="+i+") in vec3 basis_"+i+";","layout(location=7) in vec3 basis_"+i+";")
    says(r.vertex,"basis_"+i+"=basis["+i+"];","basis_"+i+"=basis[0]*0.;")
    says(r.fragment,"basis["+i+"]=basis_"+i+";","basis["+i+"]=vec3(0.);")
  }
  says(r.vertex,"layout(location=3) flat out int tag;","layout(location=3) out int tag;")
  says(r.fragment,"layout(location=3) flat in int tag;","layout(location=3) in int tag;")
  says(r.vertex,"layout(location=4) flat out float level;","layout(location=4) out float level;")
  says(r.fragment,"layout(location=4) flat in float level;","layout(location=4) in float level;")
  same(r.outputs,[{name:"paint",at:0,type:"vec4"}],[{name:"paint",at:3,type:"vec4"}])
})

test("fragment coordinates and derivatives turn with the target; vector isnan checks bits", () => {
  const r=lift(plainV,fragment([
    "out vec4 paint;","void main(){","  bvec3 bad=isnan(vec3(gl_FragCoord.x));",
    "  paint=vec4(gl_FragCoord.y,dFdy(gl_FragCoord.y),float(any(bad)),1.);","}"
  ].join("\n")))
  says(r.fragment,"gpuCoord_=vec4(gl_FragCoord.x,gpu_.x>0.?gl_FragCoord.y:gpu_.y-gl_FragCoord.y,gl_FragCoord.zw);","gpuCoord_=gl_FragCoord;")
  says(r.fragment,"(gpu_.x*dFdy(gpuCoord_.y))","dFdy(gl_FragCoord.y)")
  says(r.fragment,"bvec3 isnan_(vec3 x){return greaterThan(floatBitsToUint(x)&uvec3(0x7fffffffu),uvec3(0x7f800000u));}","bvec3 isnan_(vec3 x){return bvec3(false);}")
  says(r.fragment,"bvec3 bad=isnan_(vec3(gpuCoord_.x));","bvec3 bad=isnan(vec3(gl_FragCoord.x));")
  says(r.vertex,"gl_Position.y*=-gpu_.x;gl_Position.z=(gl_Position.z+gl_Position.w)*.5;","gl_Position.y*=gpu_.x;")
})

test("point size selects square expansion and carries point coordinates to fragment", () => {
  const r=lift(vertex("void main(){gl_PointSize=4.; gl_Position=vec4(float(gl_VertexID));}"),fragment("out vec4 paint; void main(){paint=vec4(gl_PointCoord,0.,1.);}"))
  same(r.points,true,false)
  same(lift(plainV,plainF).points,false,true)
  says(r.vertex,"gl_PointSize_w=4.;","gl_PointSize=4.;")
  says(r.vertex,"gl_Position.xy+=(gpuCorner_*2.-1.)*gl_PointSize_w/gpu_.zw*gl_Position.w;","gl_Position.xy+=vec2(0.);")
  says(r.vertex,"float(int(gl_InstanceIndex))","float(int(gl_VertexIndex))")
  says(r.fragment,"layout(location=0) in vec2 gl_PointCoord_w;","layout(location=0) in vec2 wrong;")
  says(r.fragment,"paint=vec4(gl_PointCoord_w,0.,1.);","paint=vec4(gl_PointCoord,0.,1.);")
})

test("coverage adds a mask and computes four samples from the returned colour", () => {
  const wgsl=["struct FragmentOutput {","    @location(0) color: vec4<f32>,","}","fn main() -> FragmentOutput { return FragmentOutput(color); }"].join("\n")
  const r=covered(wgsl)
  says(r,"@builtin(sample_mask) cover_: u32,","@location(1) cover_: u32,")
  says(r,"return FragmentOutput((1u << u32(clamp(color.w, 0., 1.) * 4. + .5)) - 1u, color);","return FragmentOutput(0u, color);")
  assert.throws(()=>covered("fn main() {}"),/no place for the coverage/)
})
test("coverage rejects a text with only the output struct and no constructor", () => {
  assert.throws(()=>covered("struct FragmentOutput { @location(0) color: vec4<f32>, }\nfn main() -> FragmentOutput { let value = FragmentOutput(vec4<f32>(1.)); return value; }"),/no place for the coverage/)
})

test("missing vertex locations become typed constants, other inputs survive", () => {
  const wgsl="@vertex\nfn main(@location(0) a: vec3<f32>, @location(1) b: f32, @location(2) c: f32) -> VertexOutput { return VertexOutput(a,b,c); }"
  const r=filled(wgsl,{0:[1,2,3,4],2:[9,0,0,0]})
  says(r,"fn main(@location(1) b: f32) -> VertexOutput","fn main(@location(0) a: vec3<f32>, @location(1) b: f32) -> VertexOutput")
  says(r,"let a = vec3<f32>(1, 2, 3);","let a = vec3<f32>(1, 2, 3, 4);")
  says(r,"let c = f32(9);","let c = f32(0);")
  says(r,"return VertexOutput(a,b,c);","return VertexOutput(a,0.,c);")
  assert.throws(()=>filled(wgsl,{7:[1,2,3,4]}),/no place for a missing attribute/)
})

const translator = async () => translateWith((await WebAssembly.instantiate(readFileSync(new URL("../public/sea/gpu/translate.wasm", import.meta.url)), {})).instance.exports)
test("the shipped translator writes both stages, and says why when it cannot", async () => {
  const translate = await translator()
  const {parts, code} = translate(vertex("in vec3 position; uniform mat4 m; out vec2 v; void main(){v=position.xy; gl_Position=m*vec4(position,1.);}"), fragment("in vec2 v; uniform sampler2D t; out vec4 paint; void main(){paint=texture(t,v);}"))
  assert.match(code.vertex, /@vertex/); assert.match(code.fragment, /textureSample\(t_t, t_s/); assert.deepEqual(parts.samplers.map(s => s.name), ["t"])
  for (const text of Object.values(code)) assert.ok(text.startsWith("diagnostic(off, derivative_uniformity);"))
  assert.throws(() => translate(plainV, fragment("out vec4 paint; void main(){paint=nothing;}")), /translate: .*nothing/s)
})
test("a whole array of uniforms is never read at once, because that hangs one phone's chip", async () => {
  const translate = await translator(), text = how => fragment("uniform vec4 row[3]; out vec4 paint; vec4 sum(vec4 a[3]){return a[0]+a[2];} void main(){paint=" + how + ";}")
  assert.doesNotThrow(() => translate(plainV, text("row[1]")))
  assert.throws(() => translate(plainV, text("sum(row)")), /a whole array is read at once: row/)
})
test("values that many programs share stay in a buffer of their own, and are not among a program's own values", async () => {
  const block = "layout(std140) uniform shared_ {mediump vec3 tone[4]; vec4 last;};", v = vertex(block + "void main(){gl_Position=last;}"), f = body => fragment(block + "uniform float k; uniform sampler2D a; out vec4 paint; vec3 sum(vec3 a[4]){return a[0]+a[2];} void main(){" + body + "}"), one = lift(v, f("vec3 last=tone[int(k)]; paint=vec4(last,1.)+texture(a,vec2(k));"))
  same(one.uniforms.map(u => u.name), ["k"], ["k", "tone"]); same(one.blocks, [{name: "shared_", binding: 3, bytes: 80, vertex: true, fragment: true, arrays: ["tone"]}], [])
  says(one.vertex, "layout(std140,set=0,binding=3) uniform shared_ {vec3 tone[4]; vec4 last;};", "binding=4"); says(one.fragment, "vec3 last_l=tone[int(k)]", "vec3 last=tone")
  assert.equal(lift(plainV, f("paint=vec4(k)+texture(a,vec2(0.));")).blocks.length, 0, "one that nobody reads is not asked for")
  const translate = await translator(); assert.match(translate(v, f("paint=vec4(tone[int(k)],1.);")).code.fragment, /@binding\(1\)[^;]*uniform> \w+: shared_|uniform>/); assert.throws(() => translate(v, f("paint=vec4(sum(tone),1.);")), /a whole array is read at once: tone/)
  assert.throws(() => lift(v, fragment("layout(std140) uniform shared_ {vec3 tone[5]; vec4 last;}; out vec4 paint; void main(){paint=last;}")), /disagree about shared_/); assert.throws(() => lift(plainV, fragment("layout(std140) uniform b_ {float x[3];}; out vec4 paint; void main(){paint=vec4(x[1]);}")), /float in a block/)
})
