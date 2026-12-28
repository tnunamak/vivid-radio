/** What the page looks like while somebody is away from the radio, in a game or in a match: it carries the class atDoor, the radio's own words and buttons are gone, for the eye and for keys, and the sea has the whole picture. */
export const AWAY = `body.atDoor{--lift:0px}@media (prefers-reduced-motion:no-preference){body.glides #abyss{transition:top .9s cubic-bezier(.4,0,.2,1)}}body.atDoor :is(.shell,.welcome,#rising){visibility:hidden}`
let turn = 0
/** Somebody sets out from the radio, or is home again. The sea glides to its new place on both ways, and at no other time: when the radio hides or shows itself, nothing here has a part in it. */
export function setOut({body}, away) {
  const mine = ++turn; body.classList.add("glides"); if (away) return body.classList.add("atDoor")
  body.classList.remove("atDoor"); setTimeout(() => { if (mine === turn) body.classList.remove("glides") }, 1000)
}

/** The phone's own Back leads to the sea and never off the page: one step in the history from the moment somebody sets out until they are home. */
export function createTrail(history) {
  const here = () => history.state?.door === 1; let going = false // a step back that was asked for and has not been taken yet
  const trail = {
    set() { if (!here()) history.pushState({door: 1}, "") },
    clear() { if (here() && !going) { going = true; history.back() } },
    /** The history moved. Was it somebody who wants out? */
    moved() { const ours = going; going = false; return !ours && !here() },
    /** After every move: one step while somebody is away, none once they are home. */
    fit(away) { away ? trail.set() : trail.clear() },
  }
  trail.clear(); return trail // the page was loaded again inside a game: nobody is in one now
}

/** The one step in the page's history, for all that somebody can be in on this page: a game behind an opening (doors.js) or a match in the sea (river-host.js). It belongs to one of them at a time. */
export function createBack(page) {
  const trail = createTrail(page.history); let who = null, leaves = null
  const moved = () => { if (trail.moved()) leaves?.(); trail.fit(!!who) }; page.addEventListener("popstate", moved)
  return {
    /** Somebody has set out. leave(): they pressed Back. Whoever was away before has lost the step to them. */
    set(owner, leave) { who = owner; leaves = leave; trail.set() },
    /** They are home. Nobody gives back a step that is not theirs. */
    clear(owner) { if (who !== owner) return; who = leaves = null; trail.clear() },
    dispose() { page.removeEventListener("popstate", moved); who = leaves = null; trail.clear() },
  }
}
