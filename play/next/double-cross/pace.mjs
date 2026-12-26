// Fewer dots for a phone that can't keep up, but only for that phone. Long
// gaps between pictures are not enough: many phones show thirty a second to
// save the battery and draw each in a moment. So ask the graphics card as
// well whether it was still busy a short while after it got its picture.
export const SLOW = 1 / 45, LONG = 1.2, VOTES = 8;

export function createPace() {
  let slow = 0, busy = 0, asked = 0;
  return {
    // True when it is worth asking the card about the next picture.
    note(gap) {
      if (gap > .25) return false; // Was somewhere else.
      slow = Math.max(0, Math.min(9, slow + (gap > SLOW ? gap : -gap * .7)));
      if (!slow) busy = asked = 0;
      return slow > .3;
    },
    answer(done) { asked++; if (!done) busy++; },
    // True once, when there is proof enough. Then it all starts anew.
    drop() {
      if (slow < LONG || asked < VOTES) return false;
      const yes = busy > asked * .7;
      slow = busy = asked = 0;
      return yes;
    },
  };
}
