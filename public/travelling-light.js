/* A surface keeps two travelling fronts, never a queue. Both can finish:
   neither is moved or dimmed to make room for a third event. */
window.createTravellingLight = function (duration) {
  const RISE_MS = 45; // A brief soft start, rather than a new bright spot in one frame.
  const LAND_FRACTION = .15; // The original fade at the far end of each crossing.
  const slot = () => ({ age: Infinity, peak: 0, position: 1, strength: 0 });
  const marks = { front: slot(), behind: slot() };
  const { front, behind } = marks;
  let lastClock, lastCount, lastAge;
  const light = mark => {
    mark.position = Math.min(1, mark.age / duration);
    mark.strength = mark.peak * Math.min(1, mark.age / RISE_MS, (1 - mark.position) / LAND_FRACTION);
  };
  const clear = () => {
    front.age = behind.age = Infinity;
    front.peak = behind.peak = 0;
    lastCount = lastClock = lastAge = undefined;
  };
  function update(event, frame, time) {
    const hit = event?.eventCount == null ? (event?.sample?.(time) ?? event) : event;
    const age = hit?.eventAge ?? hit?.since;
    const count = hit?.eventCount ?? hit?.count;
    const now = Number.isFinite(frame?.time) ? frame.time : time;
    if (frame?.reset || frame?.reduced || !(count > 0 && Number.isFinite(age) && age >= 0)) {
      clear();
    } else {
      if ((lastCount !== undefined && count < lastCount) || now < lastClock ||
          (count === lastCount && age < lastAge)) clear();
      const same = count === lastCount;
      // The drive age is authoritative between events. At the boundary use
      // elapsed recording time; render-clock fallback is for legacy callers.
      const elapsed = frame?.playing === false ? 0 : same ? age - lastAge :
        lastClock === undefined ? 0 : Math.max(0, (now - lastClock) * 1000);
      front.age += elapsed;
      behind.age += elapsed;
      if (!same && age < duration && behind.age >= duration) {
        behind.age = front.age;
        behind.peak = front.peak;
        front.age = age;
        front.peak = Math.min(1, Math.max(0, Number(hit.eventStrength ?? hit.strength) || 0));
      }
      lastClock = now;
      lastCount = count;
      lastAge = age;
    }
    light(front);
    light(behind);
    return marks;
  }
  return update;
};
