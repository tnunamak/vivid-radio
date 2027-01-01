// The burning mountain of cloud (public/sea/night-nebula.js): its song, and the work it does before it is wanted. What one sees is judged by eye.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {create, createFire, OPENS} from "../public/sea/night-nebula.js"
const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, AT = 20
const music = t => ({low: .4, gather: t < AT ? ramp(AT - 4, AT - .4, t) : 0, build: t < AT ? ramp(AT - 12, AT, t) : 0, release: t >= AT ? Math.max(0, 1 - (t - AT) / 1.2) : 0, after: t < AT ? 0 : 1 - ramp(AT + 10, AT + 16, t)})
const song = (end = 50, m = music) => { const f = createFire(), rows = []; for (let n = 0; n < end * 60; n++) { f.step(1 / 60, m(n / 60)); rows.push({t: n / 60, open: f.open, fire: f.fire, breath: f.breath, ember: f.ember}) } return rows }
const at = (rows, t) => rows[Math.round(t * 60)]

test("it stays shut and grows dark before the great moment, opens in four to eight seconds, and then cools without closing", () => {
  const rows = song(); assert.ok(rows.filter(r => r.t < AT).every(r => r.open === 0)); assert.ok(at(rows, AT - .2).breath > .8); assert.ok(at(rows, AT - .2).fire < at(rows, 5).fire / 2)
  const full = rows.find(r => r.open >= OPENS.at(-1) * .95).t - AT; assert.ok(full > 4 && full < 8, `open after ${full.toFixed(1)} s`)
  assert.ok(rows.every((r, i) => !i || r.open >= rows[i - 1].open)); assert.ok(at(rows, AT + 6).fire > .85); assert.ok(at(rows, 48).fire < .6); assert.ok(at(rows, 48).ember > .5)
})

test("a song without a great moment never opens it, and a release that stutters cannot make it flash", () => {
  assert.ok(song(50, t => ({...music(t), release: 0, after: 0})).every(r => r.open === 0))
  const rows = song(50, t => ({...music(t), release: t > AT && Math.floor(t * 6) % 2 ? 1 : 0, after: t > AT && Math.floor(t * 5) % 2 ? 1 : 0})); let turns = 0, way = 1, peak = rows[0].fire
  for (const {fire} of rows) { if ((fire - peak) * way > 0) peak = fire; else if (Math.abs(fire - peak) > .1) { turns++; way = -way; peak = fire } } assert.ok(turns <= 3, `${turns} turns of the light`)
})

test("every line of every state is worked out once, a few at a time, and in time for the great moment", () => {
  const painted = new Map(); let target = null, now = 0, most = 0
  const renderer = {autoClear: true, setRenderTarget(t) { target = t }, render() { if (!target?.isWebGLMultipleRenderTargets) return; const {x, y, z, w} = target.scissor; assert.equal(x, 0); assert.equal(z, target.width); const rows = painted.get(target) ?? painted.set(target, new Uint8Array(target.height)).get(target); for (let i = y; i < y + w; i++) rows[i]++; now += z * w }}
  let s = 7; const world = create({THREE, renderer, quality: {name: "phone"}, random: () => (s = s * 16807 % 2147483647) / 2147483647, seed: 4, width: 412, height: 892}); let pictures = 0
  const draw = steps => { for (let i = 0; i < steps; i++) world.step({dt: 1 / 60, music: {}}); now = 0; world.draw(); if (pictures++) most = Math.max(most, now) }
  for (let i = 0; i < 40; i++) draw(30); for (let i = 0; i < 60 * 15 && world.left; i++) draw(1) // twenty seconds far off, when it is drawn twice a second, and then each picture
  assert.equal(world.left, 0); assert.equal(painted.size, 10); for (const rows of painted.values()) assert.ok(rows.every(n => n === 1)); assert.ok(most < 30e3, `${most} dots in one picture`); assert.equal(renderer.autoClear, true); world.dispose()
})
