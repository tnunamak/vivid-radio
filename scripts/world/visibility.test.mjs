import test from "node:test"
import assert from "node:assert/strict"
import {measureVisibility, THRESHOLD} from "./visibility.mjs"

// Builds an RGBA8 frame. `paint(x, y)` returns [r, g, b, a] for each pixel.
function frame(width, height, paint = () => [0, 0, 0, 255]) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels.set(paint(x, y), (y * width + x) * 4)
    }
  }
  return pixels
}

// Returns a frame that differs from `base` at the listed pixel coordinates by `delta` on red.
function withChanges(base, width, changed, delta) {
  const copy = new Uint8ClampedArray(base)
  for (const [x, y] of changed) copy[(y * width + x) * 4] += delta
  return copy
}

test("identical frames report nothing visible", () => {
  const reference = frame(4, 3, (x, y) => [x * 40, y * 80, 7, 255])
  assert.deepEqual(measureVisibility(reference, new Uint8ClampedArray(reference), 4, 3), {
    pixels: 0,
    coverage: 0,
    center: null,
    bounds: null,
  })
})

test("threshold counts a channel difference of 24 and ignores 23", () => {
  const reference = frame(2, 1)
  const at23 = frame(2, 1, (x) => (x === 0 ? [23, 0, 0, 255] : [0, 0, 0, 255]))
  assert.equal(measureVisibility(reference, at23, 2, 1).pixels, 0)

  const at24 = frame(2, 1, (x) => (x === 0 ? [0, 24, 0, 255] : [0, 0, 0, 255]))
  const result = measureVisibility(reference, at24, 2, 1)
  assert.equal(result.pixels, 1)
  assert.equal(THRESHOLD, 24)
})

test("threshold uses the largest RGB channel, not the sum", () => {
  const reference = frame(1, 1)
  // Each channel differs by 15: below the threshold per channel, even though the sum is 45.
  const composite = frame(1, 1, () => [15, 15, 15, 255])
  assert.equal(measureVisibility(reference, composite, 1, 1).pixels, 0)
})

test("alpha changes alone are ignored", () => {
  const reference = frame(3, 2, () => [90, 90, 90, 255])
  const composite = frame(3, 2, () => [90, 90, 90, 0])
  assert.equal(measureVisibility(reference, composite, 3, 2).pixels, 0)
})

test("bounds and center cover whole changed pixels at a corner", () => {
  const width = 4
  const height = 3
  const reference = frame(width, height)
  const composite = withChanges(reference, width, [[3, 2]], 200)

  const result = measureVisibility(reference, composite, width, height)
  assert.equal(result.pixels, 1)
  assert.equal(result.coverage, 1 / 12)
  assert.deepEqual(result.bounds, [0.75, 2 / 3, 1, 1])
  assert.deepEqual(result.center, [3.5 / 4, 2.5 / 3])
})

test("bounds span two opposite corners and center is their mean", () => {
  const width = 4
  const height = 3
  const reference = frame(width, height)
  const composite = withChanges(reference, width, [[0, 0], [3, 2]], 200)

  const result = measureVisibility(reference, composite, width, height)
  assert.equal(result.pixels, 2)
  assert.equal(result.coverage, 2 / 12)
  assert.deepEqual(result.bounds, [0, 0, 1, 1])
  assert.deepEqual(result.center, [0.5, 0.5])
})

test("a one-pixel frame that changes is fully covered", () => {
  const reference = frame(1, 1)
  const composite = frame(1, 1, () => [255, 0, 0, 255])
  assert.deepEqual(measureVisibility(reference, composite, 1, 1), {
    pixels: 1,
    coverage: 1,
    center: [0.5, 0.5],
    bounds: [0, 0, 1, 1],
  })
})

test("malformed dimensions are rejected", () => {
  const buffer = new Uint8ClampedArray(4)
  for (const bad of [0, -1, 1.5, NaN, Infinity, "2", null]) {
    assert.throws(() => measureVisibility(buffer, buffer, bad, 1), RangeError)
    assert.throws(() => measureVisibility(buffer, buffer, 1, bad), RangeError)
  }
})

test("malformed arrays are rejected", () => {
  const buffer = new Uint8ClampedArray(4)
  assert.throws(() => measureVisibility(buffer, new Uint8ClampedArray(8), 1, 1), RangeError)
  assert.throws(() => measureVisibility(buffer, [0, 0, 0, 0], 1, 1), TypeError)
  assert.throws(() => measureVisibility(new Float32Array(1), buffer, 1, 1), TypeError)
  assert.throws(() => measureVisibility(null, buffer, 1, 1), TypeError)
})
