/* ------------------------------------------------------------ the abyss:
   camera view intent. Holds yaw, pitch, distance and pan, their orbit
   velocities, and the settle-back flag. The caller decides what a gesture
   or a steering input means and passes in plain numbers; this module only
   applies the transforms. No DOM or global state. */
function createLook() {
  const TAU = Math.PI * 2;
  const clamped = (v, min, max) => Math.min(max, Math.max(min, v));
  const wrapAngle = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

  let yaw = 0, pitch = 0, camDist = 12, panX = 0, panY = 0;
  let yawVel = 0, pitchVel = 0;
  let settling = false;

  return {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get camDist() { return camDist; },
    get panX() { return panX; },
    get panY() { return panY; },

    /* back to the default view; the settling flag is left as it is */
    reset() {
      yaw = pitch = yawVel = pitchVel = panX = panY = 0;
      camDist = 12;
    },

    /* stop orbit inertia only */
    stop() {
      yawVel = pitchVel = 0;
    },

    /* deltaPixels is already normalized to pixels by the caller */
    wheel(deltaPixels) {
      camDist = clamped(camDist * Math.exp(clamped(deltaPixels, -300, 300) * .0013), 3.2, 46);
    },

    /* one-pointer orbit: change angles and remember the velocity */
    drag(dx, dy) {
      yaw -= dx * 0.005;
      pitch += dy * 0.004;
      yawVel = -dx * 0.005;
      pitchVel = dy * 0.004;
      pitch = wrapAngle(pitch);
    },

    /* two-pointer zoom and pan. Zoom only when both distances are positive. */
    pinch(previousDistance, newDistance, dx, dy) {
      if (previousDistance > 0 && newDistance > 0)
        camDist = Math.max(3.2, Math.min(46, camDist * (previousDistance / newDistance)));
      const k = camDist * 0.0016;
      panX = Math.max(-24, Math.min(24, panX - dx * k));
      panY = Math.max(-24, Math.min(24, panY + dy * k));
    },

    /* turning is the signed keyboard or stick input */
    turn(turning, dt) {
      if (turning) yaw += turning * dt * 1.95;
    },

    /* resumed: the idle guide just took over (caller runs its own resume).
       busy: any input is active. Eases the view back to the default
       once input has been quiet. */
    handback(resumed, busy, dt) {
      if (resumed) settling = true;
      if (busy) settling = false;
      if (settling) {
        const k = 1 - Math.exp(-dt * .9);
        yaw = wrapAngle(yaw);
        yaw -= yaw * k; pitch -= pitch * k; panX -= panX * k; panY -= panY * k;
        if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(panX) + Math.abs(panY) < .004) {
          yaw = pitch = panX = panY = 0;
          settling = false;
        }
      }
    },

    /* steeringOrFree: steering by hand or free swimming, which cancels inertia.
       hasPointers: a pointer is down. reduced: reduced motion is on.
       Otherwise the view keeps gliding and the velocity decays. */
    coast(steeringOrFree, hasPointers, reduced, dt) {
      if (steeringOrFree) yawVel = pitchVel = 0;
      if (!hasPointers && !reduced) {
        yaw += yawVel * dt * 60;
        pitch += pitchVel * dt * 60;
        pitch = wrapAngle(pitch);
        const decay = Math.pow(.94, dt * 60);
        yawVel *= decay;
        pitchVel *= decay;
      }
    },

    snapshot() {
      return { yaw, pitch, camDist, panX, panY, yawVel, pitchVel, settling };
    },

    restore(copy) {
      yaw = copy.yaw;
      pitch = copy.pitch;
      camDist = copy.camDist;
      panX = copy.panX;
      panY = copy.panY;
      yawVel = copy.yawVel;
      pitchVel = copy.pitchVel;
      settling = copy.settling;
    },
  };
}
