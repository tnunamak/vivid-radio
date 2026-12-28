// The measuring page plays recorded pictures on somebody's phone. It must never give the card a job that the system would answer with a reset.
import test from "node:test"
import assert from "node:assert/strict"
import {player} from "./sea-gpu/measure/player.js"

test("each drawing of the carving goes alone: nothing else is asked of the card until it is over", async () => {
  const text = name => `uniform int ${name}; void main(){}`, said = [], gl = {createShader: k => ({k}), createProgram: () => ({}), useProgram() {}, drawArrays: (_, first) => said.push("draw " + first), shaderSource() {}, attachShader() {}}
  const list = [["createShader", [1, 0x8b30], "ii"], ["shaderSource", [1, text("uRays")], "os"], ["createProgram", [2], "i"], ["attachShader", [2, 1], "oo"], ["createShader", [3, 0x8b30], "ii"], ["shaderSource", [3, text("uOther")], "os"], ["createProgram", [4], "i"], ["attachShader", [4, 3], "oo"]]
  const draw = (program, n) => list.push(["useProgram", [program], "o"], ["drawArrays", [4, n, 3], "iii"]); draw(4, 1); draw(2, 2); list.push(["drawArrays", [4, 3, 3], "iii"]); draw(4, 4); draw(2, 5)
  const card = async after => { said.push(after ? "wait" : "("); await new Promise(done => setTimeout(done, 1)); said.push(after ? "over" : "free") }
  const p = player(gl, {list, marks: [0, list.length, list.length]}); await p.programs(async () => {}); await p.rest(async () => {}, card)
  const alone = n => ["(", "free", "draw " + n, "wait", "over"]; assert.deepEqual(said, ["draw 1", ...alone(2), ...alone(3), "draw 4", ...alone(5)])
})
