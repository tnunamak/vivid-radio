import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {card, SILENCE, songOf} from "./sea-calm-kit.mjs"
const {createSea}=await import("../public/sea/sea.js")
test("a new song resets its own age without resetting the sea",()=>{
  const sea=createSea({canvas:card(),width:412,height:860,quality:"phone",seed:7,plan:songOf(40,7),only:[]})
  try {
    for(let i=0;i<60;i++)sea.step(SILENCE)
    assert.equal(sea.frame.songAge,sea.frame.t)
    const old=sea.frame.t
    sea.next(songOf(40,8),[])
    assert.equal(sea.frame.songAge,0)
    sea.step(SILENCE)
    assert.ok(sea.frame.t>old)
    assert.ok(Math.abs(sea.frame.songAge-1/60)<1e-10)
  }finally{sea.dispose()}
})
test("swarm cannot be called by the first burst on a later song",()=>{
  const sea=createSea({canvas:card(),width:412,height:860,quality:"phone",seed:7,plan:songOf(40,7),only:["life"]})
  try {
    let life
    sea.scene.traverse(o=>{if(o.userData?.life)life=o.userData.life})
    assert.ok(life)
    const school=life[0]
    for(let i=0;i<960;i++){sea.water.burst=0;sea.step(SILENCE)}
    assert.ok(sea.frame.t>15)
    assert.equal(school.on,false)
    sea.next(songOf(40,8),[])
    sea.water.burst=.9;sea.step({...SILENCE,release:.9})
    assert.equal(school.on,false)
    // World age is much older, but the same gate opens after 15 active song seconds.
    for(let i=0;i<910;i++){sea.water.burst=.9;sea.step({...SILENCE,release:.9})}
    assert.equal(school.on,true)
  }finally{sea.dispose()}
})

test("swarm trigger uses the song-age condition in the real casting code",()=>{
  const source=readFileSync(new URL("../public/sea/life.js",import.meta.url),"utf8")
  const condition=source.match(/cast\.swarm = off \? 0 : (.*?) \? 11 :/)[1]
  const call=new Function("b","t","bold","frame","return "+condition)
  assert.equal(call(.9,180,0,{songAge:.2}),false)
  assert.equal(call(.9,196,0,{songAge:16}),true)
  assert.equal(call(.1,196,0,{songAge:16}),false)
})
test("the director describes the opening as a visit opening, not every song",()=>{
  const text=readFileSync(new URL("../public/sea/director.js",import.meta.url),"utf8")
  assert.match(text,/The first song of a visit begins with one of five moves; later songs are swum to/)
  assert.doesNotMatch(text,/Every song begins with one of five moves/)
})
test("no arch of the song's building stands there suddenly beside the lens, and far ones still answer the kick at once", async () => {
  const {N} = await import("../public/sea/song-form.js"); let near = 0, far = 0
  for (const seed of [3, 7, 11]) { const plan = songOf(70, seed), sea = createSea({canvas: card(), width: 412, height: 860, quality: "phone", seed, plan, only: ["song"]}); sea.water.clear ??= () => 60
    try { let score; sea.scene.traverse(o => { score ??= o.material?.uniforms?.uScore?.value.image.data }); assert.ok(score); const was = new Float32Array(N), who = new Float32Array(N * 3)
      for (const row of plan) { sea.step(row); const c = sea.camera.position
        for (let i = 0; i < N; i++) { const at = [0, 1, 2].map(k => score[i * 4 + k]), size = Math.max(score[(N * 2 + i) * 4], score[(N * 2 + i) * 4 + 1]), same = Math.hypot(...at.map((x, k) => x - who[i * 3 + k])) < .5, d = Math.hypot(at[0] - c.x, at[1] - c.y, at[2] - c.z)
          if (same && size > was[i]) { const v = (size - was[i]) / Math.max(d, 9); if (d < 30) near = Math.max(near, v); else far = Math.max(far, v) } was[i] = size; who.set(at, i * 3) } }
    } finally { sea.dispose() } }
  assert.ok(near < .15, `near the lens an arch grows by ${near.toFixed(3)} of its distance in one step`); assert.ok(far > .02, `far off they still spring open: ${far.toFixed(3)}`)
})
