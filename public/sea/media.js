// The colours of each medium, for whoever needs them without the rest of the water: the first drawing of a page is made by a worker that has no three.js (sketch.js).
//
// The numbers of each medium: awake, then asleep where they differ. This table is the whole of its art direction.
export const ROWS = ["deep", "mid", "bright", "nightDeep", "nightMid", "nightBright", "sun", "moon", "absorb", "sunAbsorb", "low", "high", "beam", "air", "far", "wall", "crest", "heart"] // heart = the other hue, that waits in the depth behind the holes
export const MEDIA = {
  night: {deep: [.001, .005, .034], mid: [.006, .085, .215], bright: [.17, .92, 1.08], nightDeep: [.003, .005, .026], nightMid: [.010, .040, .135], nightBright: [.10, .33, .66],
    sun: [2.5, 2.05, 1.5], moon: [.50, .66, 1.02], absorb: [.050, .018, .012], sunAbsorb: [.016, .010, .009], low: [.05, .10, .20], high: [.16, .46, .60], beam: [1.5, 2.1, 1.75],
    air: [.030, 1., .16], far: [1., 1., 0.], wall: [.07, .22, .34], crest: [.17, .98, .80], heart: [.80, .24, 1.10]},              // air = haze per metre, how sharply it closes in, how much light ripples
  white: {deep: [.62, .70, .92], mid: [1.12, 1.14, 1.24], bright: [2.3, 2.2, 2.1], nightDeep: [.62, .42, 1.12], nightMid: [.94, .76, 1.14], nightBright: [1.90, 1.62, 1.60], // hushed, it is a white room at dawn, never a grey one
    sun: [1.55, 1.38, 1.15], moon: [1.06, .94, 1.00], absorb: [.004, .003, .002], sunAbsorb: [.004, .004, .004], low: [.44, .42, .54], high: [.58, .60, .64], beam: [.35, .30, .20],
    air: [.026, 1.55, .10], far: [.9, .25, 1.], wall: [.98, 1.00, 1.12], crest: [1.42, 1.33, 1.28], heart: [1.10, .74, .70]}, // far = how much is painted there, how dark its dark quarters are, how pale the medium is. wall and crest = what the far is made of, in shade and in light
  gold: {deep: [.055, .009, .062], mid: [.46, .105, .190], bright: [1.75, .98, .46], nightDeep: [.022, .006, .030], nightMid: [.085, .024, .060], nightBright: [.60, .29, .24],
    sun: [2.6, 1.75, 1.05], moon: [.92, .60, .62], absorb: [.012, .020, .030], sunAbsorb: [.006, .010, .016], low: [.20, .05, .17], high: [.55, .28, .24], beam: [2.0, 1.15, .45],
    air: [.030, 1.15, .14], far: [1., .9, .12], wall: [.52, .13, .34], crest: [1.30, .74, .24], heart: [1.05, .14, .62]},
  violet: {deep: [.005, .002, .021], mid: [.070, .012, .200], bright: [1.25, .46, 1.55], nightDeep: [.004, .002, .018], nightMid: [.026, .006, .080], nightBright: [.34, .12, .62],
    sun: [1.95, 1.45, 2.5], moon: [.62, .48, 1.10], absorb: [.022, .036, .012], sunAbsorb: [.010, .014, .006], low: [.09, .03, .24], high: [.34, .16, .72], beam: [1.7, .7, 2.7],
    air: [.027, 1.1, .16], far: [1., 1.1, 0.], wall: [.30, .10, .50], crest: [.66, .52, 1.30], heart: [1.50, .66, .34]},
}
// The dark is not always blue. A song has one of these four nights: water.dark = 0 blue and jade, 1 plum and ember, 2 ink and
// rose, 3 moss and gold. Each has a dark body, a light of its own on the crests, and a third hue in the depth.
export const DARKS = [MEDIA.night,
  {...MEDIA.night, deep: [.022, .003, .022], mid: [.150, .020, .100], bright: [1.40, .52, .24], nightDeep: [.015, .003, .017], nightMid: [.070, .013, .055], nightBright: [.52, .17, .16],
    sun: [2.15, 1.85, 2.0], moon: [.82, .62, .80], absorb: [.013, .026, .020], low: [.15, .04, .15], high: [.46, .20, .34], beam: [2.1, 1.0, .50], wall: [.24, .05, .21], crest: [.66, .11, .70], heart: [1.60, .44, .07]},
  {...MEDIA.night, deep: [.004, .004, .011], mid: [.036, .032, .060], bright: [1.35, .50, .72], nightDeep: [.003, .003, .009], nightMid: [.022, .019, .040], nightBright: [.34, .24, .36],
    sun: [2.1, 2.0, 2.05], moon: [.70, .68, .76], absorb: [.020, .024, .018], low: [.07, .05, .10], high: [.34, .29, .40], beam: [2.0, 1.15, 1.35], wall: [.085, .075, .125], crest: [.47, .47, .60], heart: [1.40, .24, .42]},
  {...MEDIA.night, deep: [.008, .011, .003], mid: [.066, .076, .014], bright: [1.45, 1.05, .30], nightDeep: [.006, .008, .003], nightMid: [.036, .040, .010], nightBright: [.38, .31, .10],
    sun: [2.1, 2.1, 1.55], moon: [.72, .76, .54], absorb: [.016, .014, .030], low: [.10, .08, .04], high: [.38, .37, .15], beam: [2.1, 1.55, .55], wall: [.13, .15, .035], crest: [.27, .74, .16], heart: [1.55, .62, .07]}]
