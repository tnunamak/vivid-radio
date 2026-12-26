// Synthesised once on the audio worker. None of the long decays
// have to be made in response to a touch.
import { BLOWS, COMMON, RATE, even, sung, chamber } from "../../kit/bodies.mjs";
import { noise, struck } from "../../kit/room.mjs";

function splash() {
  const r = noise(41), wave = new Float32Array(Math.round(.63 * RATE));
  let low = 0, mid = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / RATE;
    mid += (r() - mid) * .36;
    low += .085 * (mid - low);
    wave[i] = (mid - low * .72) * Math.exp(-t * 8.3);
  }
  // A few bubbles rise in pitch as they break out through the wash.
  for (let n = 0; n < 24; n++) {
    const at = Math.floor((r() + 1) * .131 * RATE);
    const hz = 740 + r() * 490;
    for (let k = 0; k < .08 * RATE; k++) {
      const t = k / RATE;
      wave[at + k] += .12 * Math.sin(2 * Math.PI * t * hz * (.9 + 1.8 * t)) * Math.exp(-t * 61);
    }
  }
  return even(wave, .003);
}

// One resonator for a touch, one for a body, one for water. The two
// close pitches of the bell beat against one another after the strike.
export const voices = {
  thread: () => sung("string", 1),
  knock: () => BLOWS.thud("clay", 1),
  pearl: () => sung("glass", 2),
  wash: () => COMMON.swish(2),
  depth: () => COMMON.bass(),
  drop: () => sung("water", 1),
  splash,
  bell: () => even(struck([
    [1, 1, 2.25], [1.005, .53, 1.62], [1.5, .34, 1.23], [2.01, .25, .7],
    [2.72, .23, .41], [3.93, .16, .33], [5.37, .05, .18],
  ], 262, 2.38, { knock: .13, soft: .002, drop: .038 }), .001, .094),
};

// A convolver needs an impulse at the device's own sample rate.
// The bow and every struck note work at any rate, even without an echo.
export function room() {
  const air = new Float32Array(RATE), r = noise(76);
  for (let i = 0; i < air.length; i++) air[i] = r();
  const echo = {};
  for (const rate of [44100, 48000]) echo[rate] = [chamber(0, rate), chamber(1, rate)];
  return { air, echo };
}
