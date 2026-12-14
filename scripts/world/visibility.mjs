// Measures how much of the screen one subject contributes.
//
// Both inputs are RGBA8 pixel buffers of the same size, read from canvas with a
// top-left origin: `reference` is the frame with the subject hidden, `composite`
// is the matching frame with the subject shown. A pixel counts as changed when its
// largest absolute RGB difference is at least THRESHOLD. Alpha is ignored.
//
// This is an observation for artists about screen contribution. It is not a score
// for beauty.

export const THRESHOLD = 24

export function measureVisibility(reference, composite, width, height) {
  checkDimension(width, "width")
  checkDimension(height, "height")
  const length = width * height * 4
  checkPixels(reference, length, "reference")
  checkPixels(composite, length, "composite")

  let pixels = 0
  let sumX = 0
  let sumY = 0
  let left = width
  let top = height
  let right = -1
  let bottom = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const difference = Math.max(
        Math.abs(reference[i] - composite[i]),
        Math.abs(reference[i + 1] - composite[i + 1]),
        Math.abs(reference[i + 2] - composite[i + 2]),
      )
      if (difference < THRESHOLD) continue
      pixels++
      sumX += x
      sumY += y
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }

  if (pixels === 0) return {pixels: 0, coverage: 0, center: null, bounds: null}

  return {
    pixels,
    coverage: pixels / (width * height),
    // Mean of pixel centers (x + 0.5), normalized to 0..1.
    center: [(sumX / pixels + 0.5) / width, (sumY / pixels + 0.5) / height],
    // Edges of whole changed pixels, normalized to 0..1.
    bounds: [left / width, top / height, (right + 1) / width, (bottom + 1) / height],
  }
}

function checkDimension(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer, got ${value}`)
  }
}

function checkPixels(pixels, length, name) {
  if (!(pixels instanceof Uint8Array) && !(pixels instanceof Uint8ClampedArray)) {
    throw new TypeError(`${name} must be a Uint8Array or Uint8ClampedArray`)
  }
  if (pixels.length !== length) {
    throw new RangeError(`${name} must hold ${length} bytes (RGBA8), got ${pixels.length}`)
  }
}
