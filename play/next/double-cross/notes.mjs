// What Double Cross sounds like. The page plays it, and tests can read it.
// loud: how much stronger than the shared sound. Most of what is heard here is a light touch on a string, and beside
// the other games a whole match was ten decibels too soft. More than 2 presses its loudest cuts and catches into the
// ceiling so hard that they sound rough.
export const MADE = { material: "string", loud: 2 };
// Somebody swam over the other's line, and it held. Over yours it is a string and lower: a second pluck in the moment
// of your own turn would be left out.
export const crossed = by => by ? ["string", 5, .1] : ["pluck", 12, .06];
// A line is cut: two notes that rise when it was Red's, and the same two falling when it was yours.
export const cut = by => ["chord", by ? [0, -5] : [-5, 0], .17, .09];
