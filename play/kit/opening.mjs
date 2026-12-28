// The clock of the first picture of a game, which writes its name. It costs no time: the match, or the first lesson,
// is ready beneath it, and the first touch, whenever it comes, goes there and lets the name leave. So this only
// watches the touches and takes none.
// seen  () => has the name been in a picture yet? A touch before that cannot send away a name that nobody saw.
export function opening(seen = () => true) {
  let shown = 0, left = null; // Seconds of it that were seen, and how many when it was touched.
  // Also a button sends it away, and before it is heard there.
  for (const type of ["pointerdown", "click"]) document.addEventListener(type, e => { if (seen() && (type !== "click" || e.target.closest("button"))) left ??= shown; }, true);
  return {
    get shown() { return shown; },
    get left() { return left; },
    // How long it has been leaving, or null while nobody has touched it.
    get gone() { return left === null ? null : shown - left; },
    pass(dt) { shown += dt; },
    // It leaves by itself, as if it had been touched after so many seconds.
    leave(at = shown) { left ??= at; },
  };
}
