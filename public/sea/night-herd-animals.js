// The beasts as flesh, once, on the processor: round tapering limbs and a trunk, melted into one smooth skin, each point of it bound to the bones it lies on.
// Head at +x, feet at y = 0, height at the withers about 1. Only the left half is written down; the right half is its mirror.
// A part: [bone, x, y, z, r, x, y, z, r, how wide across (1 = round), how far it melts into the rest]
export const BONES = ["rear", "mid", "front", "neck", "nape", "head", "tail", "tuft", "arm", "fore", "shin", "hoof", "thigh", "gaskin", "shank", "toe"], B = Object.fromEntries(BONES.map((b, i) => [b, i]))
export const COUNT = 24 // eight in the middle, eight for the left legs, eight for the right ones
const tine = (...p) => p
export const KINDS = {
  stag: {
    joints: {rear: [-.28, .84], mid: [-.05, .80], front: [.20, .80], neck: [.33, .86], nape: [.50, 1.12], head: [.60, 1.345], tail: [-.47, .90], tuft: [-.52, .80], arm: [.25, .93], elbow: [.275, .60], knee: [.30, .335], fetlock: [.298, .118], tip: [.345, .0], hip: [-.33, .80], stifle: [-.215, .60], hock: [-.455, .405], hfetlock: [-.445, .118], htip: [-.395, .0]},
    gait: {stance: .62, step: .60, lift: .105, sink: .028, nod: .055, bob: .012}, cell: .0155,
    parts: [
      ["rear", -.33, .815, 0, .150, -.08, .785, 0, .150, .74, .05], ["mid", -.08, .785, 0, .150, .16, .765, 0, .182, .78, .06], ["front", .16, .765, 0, .182, .335, .765, 0, .150, .84, .07],
      ["rear", -.40, .855, 0, .085, -.12, .885, 0, .060, .8, .07], ["front", .04, .895, 0, .045, .25, .945, 0, .052, .55, .08],
      ["neck", .31, .86, 0, .155, .45, 1.035, 0, .122, .64, .09], ["nape", .45, 1.035, 0, .122, .545, 1.20, 0, .084, .66, .08], ["nape", .545, 1.20, 0, .078, .585, 1.33, 0, .056, .7, .05], ["neck", .40, .80, 0, .075, .535, 1.06, 0, .055, .6, .09],
      ["head", .585, 1.355, 0, .052, .665, 1.335, 0, .060, .76, .04], ["head", .665, 1.325, 0, .058, .845, 1.205, 0, .037, .68, .05], ["head", .845, 1.205, 0, .037, .868, 1.185, 0, .034, .85, .02], ["head", .62, 1.29, 0, .056, .74, 1.215, 0, .036, .6, .05],
      ["head", .575, 1.385, .045, .017, .505, 1.43, .125, .024, 1, .02], ["head", .505, 1.43, .125, .024, .465, 1.455, .175, .005, 1, .01],
      ["tail", -.465, .90, 0, .035, -.515, .82, 0, .030, .7, .03], ["tuft", -.515, .82, 0, .030, -.525, .755, 0, .010, .7, .02],
      ["arm", .23, .90, .060, .050, .375, .715, .082, .062, .7, .09], ["arm", .375, .715, .082, .060, .285, .61, .084, .056, .8, .07],
      ["fore", .28, .615, .085, .058, .295, .46, .080, .034, .8, .05], ["fore", .295, .46, .080, .034, .302, .345, .078, .0245, .9, .03], ["fore", .305, .34, .078, .0265, .303, .325, .078, .0265, .95, .012],
      ["shin", .301, .32, .078, .0215, .297, .13, .078, .0165, .95, .012], ["shin", .297, .122, .078, .0215, .297, .116, .078, .0215, .95, .012], ["hoof", .298, .115, .078, .0175, .328, .052, .078, .0165, .95, .01], ["hoof", .326, .046, .078, .0195, .343, .020, .078, .0235, .85, .008],
      ["thigh", -.33, .79, .075, .122, -.24, .635, .090, .078, .62, .09], ["thigh", -.415, .79, .070, .072, -.36, .62, .085, .048, .62, .06],
      ["gaskin", -.245, .635, .092, .066, -.36, .50, .088, .040, .7, .05], ["gaskin", -.36, .50, .088, .040, -.44, .415, .084, .0265, .8, .04], ["gaskin", -.475, .435, .084, .0125, -.455, .40, .084, .024, .9, .02],
      ["shank", -.455, .40, .084, .0265, -.450, .30, .084, .0205, .9, .015], ["shank", -.450, .30, .084, .0205, -.445, .13, .084, .0175, .9, .012], ["shank", -.445, .122, .084, .0225, -.445, .116, .084, .0225, .95, .012], ["toe", -.445, .115, .084, .0180, -.413, .052, .084, .0170, .95, .01], ["toe", -.415, .046, .084, .0200, -.397, .020, .084, .0240, .85, .008]],
    // antlers: a line of points with a thickness, on the head
    horns: [tine([.605, 1.385, .030, .021], [.560, 1.475, .085, .0185], [.470, 1.600, .175, .0175], [.440, 1.740, .245, .0165], [.490, 1.880, .262, .0145], [.590, 1.985, .228, .003]),
      tine([.598, 1.405, .040, .015], [.680, 1.440, .085, .0125], [.770, 1.500, .110, .010], [.815, 1.580, .112, .002]), tine([.520, 1.530, .125, .0145], [.600, 1.570, .190, .0115], [.675, 1.645, .215, .009], [.700, 1.715, .212, .002]),
      tine([.445, 1.690, .220, .0145], [.535, 1.735, .275, .0115], [.610, 1.805, .292, .009], [.630, 1.870, .288, .002]), tine([.470, 1.840, .262, .0135], [.420, 1.930, .285, .010], [.395, 2.020, .275, .002]), tine([.515, 1.915, .255, .0120], [.505, 2.010, .225, .009], [.520, 2.080, .195, .002])],
    // the constellation: points, and the lines between them
    stars: [["head", .845, 1.225, 0], ["head", .645, 1.35, .03], ["neck", .37, .95, 0], ["front", .22, .97, 0], ["rear", -.36, .92, 0], ["fore", .295, .60, .09], ["shin", .30, .335, .08], ["hoof", .335, .03, .08], ["gaskin", -.24, .61, .10], ["shank", -.455, .40, .085], ["toe", -.405, .03, .085], ["head", .440, 1.74, .245], ["head", .590, 1.985, .228], ["head", .770, 1.50, .11], ["shin", .30, .335, -.08], ["hoof", .335, .03, -.08], ["shank", -.455, .40, -.085], ["toe", -.405, .03, -.085], ["head", .440, 1.74, -.245], ["head", .590, 1.985, -.228]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [4, 8], [8, 9], [9, 10], [1, 11], [11, 12], [1, 13], [5, 14], [14, 15], [8, 16], [16, 17], [1, 18], [18, 19], [5, 8]]},
  horse: {
    joints: {rear: [-.28, .82], mid: [-.05, .79], front: [.20, .78], neck: [.34, .84], nape: [.54, 1.10], head: [.70, 1.28], tail: [-.49, .90], tuft: [-.57, .66], arm: [.25, .92], elbow: [.285, .58], knee: [.305, .315], fetlock: [.303, .122], tip: [.362, .0], hip: [-.34, .78], stifle: [-.225, .58], hock: [-.475, .385], hfetlock: [-.468, .125], htip: [-.405, .0]},
    gait: {stance: .62, step: .62, lift: .10, sink: .026, nod: .05, bob: .012}, cell: .0165,
    parts: [
      ["rear", -.34, .785, 0, .175, -.06, .765, 0, .172, .80, .05], ["mid", -.06, .765, 0, .172, .18, .735, 0, .205, .80, .06], ["front", .18, .735, 0, .205, .345, .735, 0, .165, .82, .07],
      ["rear", -.40, .85, 0, .095, -.12, .865, 0, .070, .9, .08], ["front", .04, .885, 0, .050, .27, .935, 0, .058, .55, .08],
      ["neck", .33, .83, 0, .165, .49, 1.02, 0, .128, .56, .09], ["nape", .49, 1.02, 0, .128, .61, 1.17, 0, .094, .56, .08], ["nape", .61, 1.17, 0, .094, .695, 1.285, 0, .064, .62, .06], ["nape", .44, 1.08, 0, .060, .625, 1.265, 0, .040, .45, .09],
      ["head", .70, 1.285, 0, .058, .785, 1.20, 0, .066, .70, .04], ["head", .785, 1.20, 0, .062, .915, 1.015, 0, .042, .66, .05], ["head", .915, 1.015, 0, .042, .935, .975, 0, .040, .80, .02], ["head", .725, 1.185, 0, .066, .82, 1.07, 0, .040, .60, .05],
      ["head", .688, 1.335, .034, .018, .712, 1.430, .046, .005, .8, .02],
      ["tail", -.485, .90, 0, .036, -.575, .78, 0, .050, .75, .04], ["tail", -.575, .78, 0, .050, -.60, .58, 0, .062, .7, .04], ["tuft", -.60, .58, 0, .062, -.615, .40, 0, .050, .6, .04], ["tuft", -.615, .40, 0, .050, -.66, .235, 0, .008, .6, .04],
      ["arm", .22, .89, .070, .060, .40, .70, .090, .070, .7, .09], ["arm", .40, .70, .090, .068, .295, .59, .096, .064, .8, .07],
      ["fore", .29, .60, .096, .066, .302, .44, .090, .042, .85, .05], ["fore", .302, .44, .090, .042, .306, .33, .088, .032, .9, .03], ["fore", .309, .32, .088, .0345, .308, .305, .088, .0340, .95, .015],
      ["shin", .306, .30, .088, .0280, .302, .135, .088, .0230, .9, .015], ["shin", .300, .126, .088, .0300, .300, .118, .088, .0300, .95, .015], ["hoof", .302, .12, .088, .0250, .335, .060, .088, .0250, .95, .012], ["hoof", .336, .050, .088, .0320, .348, .022, .088, .0400, .85, .010],
      ["thigh", -.34, .77, .085, .145, -.24, .605, .100, .090, .62, .09], ["thigh", -.435, .77, .075, .085, -.375, .58, .090, .060, .62, .07],
      ["gaskin", -.255, .61, .098, .082, -.375, .48, .092, .054, .7, .05], ["gaskin", -.375, .48, .092, .054, -.46, .395, .088, .0360, .8, .04], ["gaskin", -.505, .418, .088, .0160, -.48, .375, .088, .032, .9, .025],
      ["shank", -.477, .38, .088, .0350, -.472, .28, .088, .0270, .85, .02], ["shank", -.472, .28, .088, .0270, -.468, .14, .088, .0245, .9, .015], ["shank", -.470, .130, .088, .0315, -.470, .122, .088, .0315, .95, .015], ["toe", -.468, .122, .088, .0260, -.432, .060, .088, .0255, .95, .012], ["toe", -.430, .050, .088, .0320, -.418, .022, .088, .0400, .85, .010]],
    // the mane: locks along the crest that fall to both sides and a little back
    hair: () => Array.from({length: 30}, (_, i) => { const t = i / 29, along = (a, b) => a + (b - a) * t, x = along(.36, .715), y = along(.985, 1.345) + .035 * Math.sin(t * Math.PI) - .01, h = k => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s) }, l = .17 + .09 * Math.sin(t * Math.PI) + .05 * h(1), s = i % 3 ? 1 : -1, b = -.07 - .07 * h(2)
      return [t < .35 ? ["neck", "nape", t / .7] : t < .85 ? ["nape", "nape", 0] : ["head", "nape", .5], [[x, y, .002, .013], [x - .03 + b * .2, y + .005, .034, .016], [x - .05 + b * .6, y - l * .45, .070, .014], [x - .05 + b, y - l, .078 + .02 * h(3), .002]], [s]] }),
    stars: [["head", .925, 1.0, 0], ["head", .72, 1.27, .03], ["nape", .50, 1.10, 0], ["front", .26, .96, 0], ["rear", -.34, .93, 0], ["fore", .30, .60, .1], ["shin", .306, .315, .09], ["hoof", .345, .03, .09], ["gaskin", -.25, .60, .1], ["shank", -.476, .385, .09], ["toe", -.42, .03, .09], ["tuft", -.60, .55, 0], ["tuft", -.65, .26, 0], ["shin", .306, .315, -.09], ["hoof", .345, .03, -.09], ["shank", -.476, .385, -.09], ["toe", -.42, .03, -.09]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [4, 8], [8, 9], [9, 10], [4, 11], [11, 12], [5, 13], [13, 14], [8, 15], [15, 16], [5, 8]]},
  bull: {
    joints: {rear: [-.42, .78], mid: [-.10, .74], front: [.20, .74], neck: [.42, .84], nape: [.60, .90], head: [.74, .93], tail: [-.66, .90], tuft: [-.72, .55], arm: [.28, .92], elbow: [.30, .50], knee: [.325, .275], fetlock: [.322, .112], tip: [.385, .0], hip: [-.46, .76], stifle: [-.33, .52], hock: [-.585, .345], hfetlock: [-.572, .112], htip: [-.505, .0]},
    gait: {stance: .66, step: .56, lift: .085, sink: .026, nod: .05, bob: .012}, cell: .0185,
    parts: [
      ["rear", -.47, .765, 0, .190, -.14, .715, 0, .208, .80, .06], ["mid", -.14, .715, 0, .208, .16, .700, 0, .245, .78, .06], ["front", .16, .700, 0, .245, .36, .735, 0, .200, .80, .08],
      ["rear", -.57, .865, 0, .080, -.20, .855, 0, .080, .9, .09], ["front", .06, .90, 0, .075, .34, 1.005, 0, .090, .62, .12],
      ["neck", .36, .83, 0, .205, .57, .895, 0, .165, .66, .12], ["nape", .57, .895, 0, .165, .71, .935, 0, .125, .72, .09], ["neck", .40, .58, 0, .065, .64, .76, 0, .050, .42, .14],
      ["head", .72, .965, 0, .096, .82, .905, 0, .088, .92, .06], ["head", .82, .905, 0, .082, .975, .705, 0, .058, .84, .06], ["head", .975, .705, 0, .060, .992, .672, 0, .056, 1.0, .03], ["head", .74, .865, 0, .080, .88, .73, 0, .050, .68, .06],
      ["head", .715, .965, .085, .026, .665, .935, .215, .030, .9, .03], ["head", .665, .935, .215, .030, .645, .905, .275, .006, .9, .02],
      ["tail", -.655, .905, 0, .034, -.715, .76, 0, .022, 1, .04], ["tail", -.715, .76, 0, .022, -.725, .55, 0, .018, 1, .03], ["tuft", -.725, .55, 0, .018, -.725, .42, 0, .020, 1, .02], ["tuft", -.725, .42, 0, .022, -.725, .32, 0, .034, .9, .03], ["tuft", -.725, .32, 0, .034, -.735, .20, 0, .006, .9, .02],
      ["arm", .26, .90, .090, .085, .44, .64, .120, .088, .7, .11], ["arm", .44, .64, .120, .082, .315, .51, .125, .080, .85, .08],
      ["fore", .31, .525, .125, .086, .325, .39, .118, .056, .85, .05], ["fore", .325, .39, .118, .056, .330, .29, .116, .042, .9, .03], ["fore", .332, .28, .116, .0445, .331, .265, .116, .0440, .95, .02],
      ["shin", .328, .26, .116, .0360, .323, .125, .116, .0330, .9, .02], ["shin", .320, .116, .116, .0385, .320, .108, .116, .0385, .95, .02], ["hoof", .322, .11, .116, .0345, .350, .060, .116, .0345, .95, .015], ["hoof", .350, .050, .116, .0420, .360, .025, .116, .0480, .9, .012],
      ["thigh", -.46, .75, .100, .165, -.345, .555, .125, .110, .64, .10], ["thigh", -.565, .76, .085, .100, -.49, .53, .110, .075, .64, .09],
      ["gaskin", -.365, .555, .122, .098, -.49, .43, .116, .064, .72, .06], ["gaskin", -.49, .43, .116, .064, -.570, .355, .113, .046, .8, .04], ["gaskin", -.618, .378, .113, .021, -.592, .335, .113, .042, .9, .03],
      ["shank", -.588, .340, .113, .0440, -.580, .25, .113, .0360, .85, .02], ["shank", -.580, .25, .113, .0360, -.572, .125, .113, .0330, .9, .02], ["shank", -.574, .116, .113, .0390, -.574, .108, .113, .0390, .95, .02], ["toe", -.572, .11, .113, .0345, -.540, .060, .113, .0345, .95, .015], ["toe", -.540, .050, .113, .0420, -.530, .025, .113, .0480, .9, .012]],
    horns: [[[.735, 1.025, .060, .036], [.735, 1.055, .165, .034], [.765, 1.090, .270, .029], [.830, 1.165, .325, .022], [.865, 1.275, .305, .013], [.850, 1.365, .265, .002]]],
    stars: [["head", .985, .69, 0], ["head", .80, .93, .07], ["head", .852, 1.35, .268], ["neck", .42, 1.02, 0], ["rear", -.52, .93, 0], ["fore", .32, .52, .13], ["shin", .33, .275, .12], ["hoof", .355, .03, .12], ["gaskin", -.35, .55, .13], ["shank", -.586, .345, .115], ["toe", -.53, .03, .115], ["tuft", -.725, .33, 0], ["head", .80, .93, -.07], ["head", .852, 1.35, -.268], ["shin", .33, .275, -.12], ["hoof", .355, .03, -.12], ["shank", -.586, .345, -.115], ["toe", -.53, .03, -.115]],
    lines: [[0, 1], [1, 2], [0, 12], [12, 13], [1, 3], [12, 3], [3, 4], [3, 5], [5, 6], [6, 7], [4, 8], [8, 9], [9, 10], [4, 11], [5, 14], [14, 15], [8, 16], [16, 17]]},
  bear: {
    joints: {rear: [-.40, .68], mid: [-.08, .68], front: [.22, .68], neck: [.44, .76], nape: [.58, .79], head: [.69, .81], tail: [-.66, .74], tuft: [-.70, .70], arm: [.28, .84], elbow: [.29, .42], knee: [.335, .155], fetlock: [.345, .068], tip: [.47, .0], hip: [-.44, .68], stifle: [-.33, .41], hock: [-.50, .165], hfetlock: [-.47, .060], htip: [-.315, .0]},
    gait: {stance: .66, step: .52, lift: .085, sink: .030, nod: .05, bob: .014}, cell: .0190,
    parts: [
      ["rear", -.45, .66, 0, .215, -.14, .655, 0, .225, .84, .07], ["mid", -.14, .655, 0, .225, .16, .640, 0, .232, .84, .07], ["front", .16, .640, 0, .232, .38, .665, 0, .190, .82, .09],
      ["front", .12, .80, 0, .105, .32, .845, 0, .105, .80, .14], ["rear", -.50, .74, 0, .135, -.20, .745, 0, .125, .9, .12],
      ["neck", .36, .735, 0, .190, .56, .775, 0, .150, .80, .12], ["nape", .56, .775, 0, .150, .68, .805, 0, .122, .90, .09],
      ["head", .68, .815, 0, .118, .76, .805, 0, .104, 1.0, .07], ["head", .76, .785, 0, .078, .915, .705, 0, .046, .86, .07], ["head", .915, .705, 0, .046, .930, .695, 0, .040, .95, .03], ["head", .72, .745, 0, .070, .87, .690, 0, .036, .80, .05],
      ["head", .655, .895, .095, .040, .645, .925, .110, .034, .9, .025],
      ["tail", -.655, .74, 0, .045, -.70, .69, 0, .025, 1, .05],
      ["arm", .27, .80, .110, .105, .36, .58, .140, .105, .72, .12], ["arm", .36, .58, .140, .100, .30, .44, .145, .098, .85, .08],
      ["fore", .30, .44, .145, .098, .325, .28, .140, .076, .9, .06], ["fore", .325, .28, .140, .076, .340, .15, .138, .064, .95, .04],
      ["shin", .340, .15, .138, .064, .350, .075, .138, .062, 1.05, .03], ["hoof", .350, .065, .138, .058, .425, .045, .138, .046, 1.25, .03], ["hoof", .425, .045, .138, .046, .455, .035, .138, .036, 1.45, .02],
      ["thigh", -.45, .67, .115, .190, -.345, .44, .140, .125, .68, .12], ["thigh", -.53, .64, .100, .130, -.47, .42, .130, .095, .70, .10],
      ["gaskin", -.36, .43, .140, .118, -.46, .27, .136, .078, .82, .06], ["gaskin", -.46, .27, .136, .078, -.505, .155, .134, .062, .92, .04],
      ["shank", -.505, .15, .134, .062, -.485, .070, .134, .058, 1.05, .03], ["toe", -.49, .060, .134, .056, -.375, .045, .134, .048, 1.25, .03], ["toe", -.375, .045, .134, .048, -.335, .035, .134, .038, 1.45, .02]],
    stars: [["head", .925, .70, 0], ["head", .70, .90, .05], ["neck", .42, .92, 0], ["front", .22, .95, 0], ["rear", -.46, .87, 0], ["fore", .31, .43, .16], ["hoof", .43, .05, .14], ["gaskin", -.36, .43, .16], ["toe", -.35, .05, .135], ["tail", -.70, .69, 0], ["hoof", .43, .05, -.14], ["toe", -.35, .05, -.135]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [3, 5], [5, 6], [4, 7], [7, 8], [5, 10], [7, 11], [0, 2]]},
  swan: {
    joints: {rear: [-.20, 0], mid: [0, 0], front: [.14, .01], neck: [.27, .03], nape: [.50, .07], head: [.76, .10], tail: [-.34, .01], tuft: [-.44, .0]}, cell: .0135,
    parts: [["mid", -.22, 0, 0, .085, .05, 0, 0, .125, 1.05, .06], ["front", .05, 0, 0, .125, .20, .015, 0, .095, 1, .06], ["neck", .20, .015, 0, .080, .36, .045, 0, .043, 1, .07], ["neck", .36, .045, 0, .043, .50, .070, 0, .034, 1, .04], ["nape", .50, .070, 0, .034, .66, .092, 0, .030, 1, .03], ["nape", .66, .092, 0, .030, .76, .102, 0, .031, 1, .03],
      ["head", .76, .104, 0, .036, .805, .104, 0, .036, .9, .03], ["head", .805, .100, 0, .027, .905, .080, 0, .0135, .9, .02], ["tail", -.22, 0, 0, .080, -.38, .012, 0, .030, 1.9, .05], ["tuft", -.38, .012, 0, .030, -.50, .016, 0, .006, 3.4, .03]],
    stars: [["head", .85, .10, 0], ["neck", .30, .05, 0], ["mid", -.02, .09, 0], ["tuft", -.46, .02, 0]], lines: [[0, 1], [1, 2], [2, 3]]},
  // somebody small in a long coat, looking to +x; the left arm and the right arm have bones of their own
  keeper: {
    joints: {rear: [0, .50], mid: [0, .62], front: [0, .74], neck: [.005, .83], nape: [.01, .86], head: [.01, .87], tail: [-.03, .30], tuft: [-.06, .12], arm: [0, .775], fore: [.0, .60], shin: [0, .44], thigh: [0, .48], gaskin: [.02, .26], shank: [0, .06]}, cell: .0200,
    parts: [["front", 0, .775, .045, .050, 0, .77, 0, .058, 1, .03], ["front", 0, .76, 0, .072, 0, .62, 0, .066, 1.15, .04], ["mid", 0, .62, 0, .066, -.005, .50, 0, .080, 1.15, .04], ["rear", -.005, .50, 0, .080, -.015, .32, 0, .105, 1.1, .03], ["tail", -.015, .32, 0, .105, -.03, .155, 0, .128, 1.1, .02],
      ["head", .008, .845, 0, .030, .012, .90, 0, .052, .9, .02], ["head", .012, .93, 0, .054, .0, .965, 0, .030, 1, .01], ["head", -.055, .935, 0, .016, .082, .93, 0, .016, 2.6, .012], ["neck", -.01, .835, 0, .045, .02, .835, 0, .045, 1.1, .01], ["neck", -.04, .83, 0, .025, -.13, .74, 0, .024, 1.3, .03], ["neck", -.13, .74, 0, .024, -.20, .60, 0, .018, 1.3, .02],
      ["arm", 0, .775, .085, .036, 0, .62, .092, .032, 1, .02], ["fore", 0, .61, .092, .032, 0, .46, .092, .028, 1, .012], ["shin", 0, .44, .092, .020, 0, .425, .092, .020, 1, .01],
      ["gaskin", 0, .22, .045, .034, .0, .05, .045, .028, 1, .01], ["shank", .0, .025, .045, .024, .065, .018, .045, .022, 1, .01]], stars: [], lines: []}
}
// a part as plain numbers, and behind them what is the same for every place: its first end and its way in z as the cone measures it, and its length squared
const plain = ([bone, ...p]) => { const q = new Float64Array(16); q[0] = B[bone]; q.set(p, 1); q[11] = q[3] / q[9]; q[12] = q[5] - q[1]; q[13] = q[6] - q[2]; q[14] = q[7] / q[9] - q[11]; q[15] = q[12] * q[12] + q[13] * q[13] + q[14] * q[14]; return q }
// distance to one part; z already folded to the left side
function cone(q, x, y, z) { z = z / q[9]; const bx = q[12], by = q[13], bz = q[14], px = x - q[1], py = y - q[2], pz = z - q[11], l = q[15]; let t = l > 1e-9 ? (px * bx + py * by + pz * bz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (q[4] + (q[8] - q[4]) * t) }
function field(parts, x, y, z) { z = z < 0 ? -z : z; let d = 9; for (let i = 0; i < parts.length; i++) { const e = cone(parts[i], x, y, z), k = parts[i][10], h = k - Math.abs(d - e); d = (d < e ? d : e) - (h > 0 ? h * h * h / (6 * k * k) : 0) } return d }
const isLeg = b => b >= 8
// bone number as the shader knows it: the right legs come after the left ones
const numbered = (b, right) => isLeg(b) && right ? b + 8 : b

/** The skin of one beast as plain arrays. It pauses after every small piece of work, so that no picture waits for a whole beast. */
export function* flesh(kind, coarse = 1) {
  const K = KINDS[kind], h = K.cell * coarse, parts = K.parts.map(plain), lo = [9, 9], hi = [-9, -9, 0]
  for (const p of parts) for (const o of [1, 5]) { const r = p[o + 3] + .03; lo[0] = Math.min(lo[0], p[o] - r); lo[1] = Math.min(lo[1], p[o + 1] - r); hi[0] = Math.max(hi[0], p[o] + r); hi[1] = Math.max(hi[1], p[o + 1] + r); hi[2] = Math.max(hi[2], p[o + 2] + r) }
  const S = 6, nx = Math.ceil((hi[0] - lo[0]) / h / S), ny = Math.ceil((hi[1] - lo[1]) / h / S), nz = Math.ceil(hi[2] / h / S), X = nx * S + 2, Y = ny * S + 2, Z = nz * S + 2, key = (i, j, k) => (k * Y + j) * X + i
  const cells = new Int32Array(X * Y * Z), slots = new Int32Array(X * Y * Z) /* both: 1 + the place in its list, 0 is nothing */, corners = [], value = [], P = [], near = [], R = h * S * .87, val = new Float32Array((S + 1) ** 3), FAR = 99, H = S / 2, sign = new Int8Array(8), known = new Int8Array(val.length)
  for (let c = 0, scanned = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
    if (++scanned % 16 === 0) yield "cubes"; const cx = lo[0] + (a + .5) * S * h, cy = lo[1] + (b + .5) * S * h, cz = (c + .5) * S * h; if (Math.abs(field(parts, cx, cy, cz)) > R * 1.7 + .01) continue; yield "cubes"
    const some = parts.filter(p => cone(p, cx, cy, cz) < R * 3 + .09); let at = 0
    // An eighth of the cube that the skin cannot pass needs no distances, only its side: 1 outside, -1 inside. Its corners keep their place in the list where another cube may ask for them.
    for (let o = 0; o < 8; o++) { const d = field(some, cx + ((o & 1) - .5) * H * h, cy + ((o >> 1 & 1) - .5) * H * h, cz + ((o >> 2) - .5) * H * h); sign[o] = Math.abs(d) > R * .85 + .01 ? d < 0 ? -1 : 1 : 0 }
    for (const open of [false, true]) for (let o = 0; o < 8; o++) if (open === !sign[o]) for (let k = 0; k <= H; k++) for (let j = 0; j <= H; j++) for (let i = 0; i <= H; i++) known[((k + (o >> 2) * H) * (S + 1) + j + (o >> 1 & 1) * H) * (S + 1) + i + (o & 1) * H] = sign[o]
    for (let k = 0; k <= S; k++) for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const id = key(a * S + i, b * S + j, c * S + k); const far = known[at] * FAR; let n = slots[id]; if (!n && (!far || !i || !j || !k || i === S || j === S || k === S)) { corners.push(id); n = slots[id] = value.push(far || FAR) } if (!far && Math.abs(value[n - 1]) === FAR) value[n - 1] = field(some, lo[0] + (a * S + i) * h, lo[1] + (b * S + j) * h, (c * S + k) * h); val[at++] = far || value[n - 1] }
    const V = (i, j, k) => val[(k * (S + 1) + j) * (S + 1) + i]
    for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { if (sign[(k < H ? 0 : 4) + (j < H ? 0 : 2) + (i < H ? 0 : 1)]) continue
      const m = (k * (S + 1) + j) * (S + 1) + i, out = val[m] < 0, J1 = S + 1, K1 = J1 * J1; if (val[m + 1] < 0 === out && val[m + J1] < 0 === out && val[m + J1 + 1] < 0 === out && val[m + K1] < 0 === out && val[m + K1 + 1] < 0 === out && val[m + K1 + J1] < 0 === out && val[m + K1 + J1 + 1] < 0 === out) continue // the skin does not pass here
      let n = 0, sx = 0, sy = 0, sz = 0; const edge = (x0, y0, z0, x1, y1, z1) => { const p = V(i + x0, j + y0, k + z0), q = V(i + x1, j + y1, k + z1); if (p < 0 === q < 0) return; const t = p / (p - q); n++; sx += x0 + (x1 - x0) * t; sy += y0 + (y1 - y0) * t; sz += z0 + (z1 - z0) * t }
      for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { edge(0, u, v, 1, u, v); edge(u, 0, v, u, 1, v); edge(u, v, 0, u, v, 1) }
      if (!n) continue
      cells[key(a * S + i, b * S + j, c * S + k)] = P.length / 3 + 1; P.push(lo[0] + (a * S + i + sx / n) * h, lo[1] + (b * S + j + sy / n) * h, (c * S + k + sz / n) * h); near.push(some) } }
  const half = P.length / 3, N = [], J = [], W = [], R0 = [], e = h * .25, w = new Float32Array(16), top = [0, 0, 0, 0]
  for (let v = 0; v < half; v++) { if (v % 30 === 0) yield "skin"; let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx, gy, gz; const some = near[v]
    for (let t = 0; t < 3; t++) { const f = t < 2 ? field(some, x, y, z) : 0; gx = (field(some, x + e, y, z) - field(some, x - e, y, z)) / 2 / e; gy = (field(some, x, y + e, z) - field(some, x, y - e, z)) / 2 / e; gz = (field(some, x, y, z + e) - field(some, x, y, z - e)) / 2 / e; if (t === 2) break; const g = gx * gx + gy * gy + gz * gz || 1, m = Math.max(-h * .6, Math.min(h * .6, f)) / g; x -= gx * m; y -= gy * m; z -= gz * m }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; const l = Math.hypot(gx, gy, gz) || 1; N.push(gx / l, gy / l, gz / l)
    let thick = 0, all = 0
    w.fill(0); const side = Math.min(1, Math.max(0, z / .05)); for (const p of some) { const o = cone(p, x, y, z), d = Math.max(0, o) + .014; const near = 1 / (d * d * d); w[p[0]] += (isLeg(p[0]) ? side : 1) * near; thick += near * (p[4] + p[8]) / 2 * Math.min(1, p[9] + .1); all += near } thick /= all
    let sum = 0, had = 0; for (let n = 0; n < 4; n++) { let b = -1; for (let i = 0; i < 16; i++) if (!(had >> i & 1) && (b < 0 || w[i] > w[b])) b = i; had |= 1 << b; top[n] = b; sum += w[b] } for (let n = 0; n < 4; n++) { J.push(top[n]); W.push(w[top[n]] / sum) } R0.push(thick) }
  yield "skin"
  for (let v = 0; v < half; v++) { if (v % 200 === 199) yield "other half"; R0.push(R0[v]); P.push(P[v * 3], P[v * 3 + 1], -P[v * 3 + 2]); N.push(N[v * 3], N[v * 3 + 1], -N[v * 3 + 2]); for (let k = 0; k < 4; k++) { J.push(numbered(J[v * 4 + k], true)); W.push(W[v * 4 + k]) } }
  yield "other half"; const I = [], find = (i, j, k) => { const v = cells[key(i, j, k < 0 ? -1 - k : k)] - 1; return v < 0 ? -1 : k < 0 ? v + half : v }, quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d) }
  let turn = 0; const mirror = v => v < 0 ? v : v < half ? v + half : v - half
  for (let n = 0; n < corners.length; n++) { if (++turn % 500 === 0) yield "faces"; const id = corners[n], v = value[n], k = Math.floor(id / X / Y), j = Math.floor(id / X) % Y, i = id % X
    const crosses = o => { const n = slots[o]; return n > 0 && v < 0 !== value[n - 1] < 0 }, go = (up, a, b, c, d) => { quad(a, b, c, d, v >= 0); if (k > 0 || up) quad(mirror(a), mirror(b), mirror(c), mirror(d), v < 0) }
    if (j && crosses(key(i + 1, j, k))) go(false, find(i, j - 1, k - 1), find(i, j, k - 1), find(i, j, k), find(i, j - 1, k))
    if (i && crosses(key(i, j + 1, k))) go(false, find(i - 1, j, k - 1), find(i - 1, j, k), find(i, j, k), find(i, j, k - 1))
    if (i && j && crosses(key(i, j, k + 1))) go(true, find(i - 1, j - 1, k), find(i, j - 1, k), find(i, j, k), find(i - 1, j, k)) }
  // horns and antlers: thin tubes, smooth between their points
  const spline = (p, t) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)) }
  yield "faces"; const round = coarse > 1.3 ? 5 : 6
  for (const [bones, line, sides] of [...(K.horns ?? []).map(l => [null, l, [1, -1]]), ...(K.hair?.() ?? [])]) for (const s of sides) { yield "horns"; const n = (line.length - 1) * (coarse > 1.3 ? 3 : 5), from = P.length / 3
    for (let i = 0; i <= n; i++) { const t = i / n, p = spline(line, t), q = spline(line, Math.min(1, t + .01)), o = spline(line, Math.max(0, t - .01)); let d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; const l = Math.hypot(...d); d = d.map(v => v / l); let u = [-d[1], d[0], 0]; const m = Math.hypot(...u) || 1; u = u.map(v => v / m); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
      for (let k = 0; k < round; k++) { const a = k / round * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), nn = [0, 1, 2].map(v => u[v] * c + w[v] * e), r = Math.max(.0015, p[3]); P.push(p[0] + nn[0] * r, p[1] + nn[1] * r, (p[2] + nn[2] * r) * s); N.push(nn[0], nn[1], nn[2] * s); R0.push(r); bones ? J.push(B[bones[0]], B[bones[1]], 0, 0) : J.push(B.head, 0, 0, 0); bones ? W.push(1 - bones[2], bones[2], 0, 0) : W.push(1, 0, 0, 0) } }
    for (let i = 0; i < n; i++) for (let k = 0; k < round; k++) { const a = from + i * round + k, b = from + i * round + (k + 1) % round, c = a + round, d = b + round; s > 0 ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d) } }
  yield; const typed = function* (Kind, a, weight = false) { const out = new Kind(a.length); for(let i=0;i<a.length;i++){out[i]=weight?Math.round(a[i]*255):a[i];if(i%4096===4095)yield "typed skin"}return out }
  const position=yield* typed(Float32Array,P), normal=yield* typed(Float32Array,N), thick=yield* typed(Float32Array,R0), bone=yield* typed(Uint8Array,J), weight=yield* typed(Uint8Array,W,true), index=yield* typed(Uint32Array,I)
  return {position, normal, thick, bone, weight, index}
}
