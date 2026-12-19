/* Camera view intent. Gesture positions are applied immediately; released
   velocities are per second. No DOM, clock or global state. */
function createLook() {
  const TAU = Math.PI * 2;
  const clamped = (v, min, max) => Math.min(max, Math.max(min, v));
  const wrapAngle = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const yawPerPixel = .005, pitchPerPixel = .004, panPerPixelAtDistance = .0016;
  const minDist = 3.2, maxDist = 46, maxPan = 24;
  const logMin = Math.log(minDist), logMax = Math.log(maxDist);
  const wheelPerPixel = .0013, wheelEaseRate = 12;
  // Keep the previous nominal 60 Hz feel, expressed once as a continuous rate.
  const coastRate = -60 * Math.log(.94), coastSeconds = 2.5;
  const maxLogZoomSpeed = 4; // guard the release near coincident fingers; never smooth the held lens

  let yaw = 0, pitch = 0, camDist = 12, panX = 0, panY = 0;
  let yawVel = 0, pitchVel = 0, panXVel = 0, panYVel = 0, zoomVel = 0, coastLeft = 0;
  let pinchAnchor = null, wheelTarget = null, settling = false;

  function stopCoast() {
    yawVel = pitchVel = panXVel = panYVel = zoomVel = coastLeft = 0;
  }

  function takeover() {
    stopCoast();
    pinchAnchor = wheelTarget = null;
    settling = false;
  }

  return {
    get gliding() { return coastLeft>0 || wheelTarget!==null || settling; },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get camDist() { return camDist; },
    get panX() { return panX; },
    get panY() { return panY; },

    /* Back to the default view; the settling flag is left as it is. */
    reset() {
      yaw = pitch = panX = panY = 0;
      camDist = 12;
      stopCoast();
      pinchAnchor = wheelTarget = null;
    },

    stop: stopCoast,
    takeover,

    /* Wheel is a step in log distance. Accumulate its pixels before easing. */
    wheel(deltaPixels) {
      if (!Number.isFinite(deltaPixels)) return;
      wheelTarget = clamped((wheelTarget ?? Math.log(camDist)) + deltaPixels * wheelPerPixel, logMin, logMax);
      pinchAnchor = null;
      zoomVel = 0;
      settling = false;
    },

    /* One pointer writes the view exactly on the drag sample; it never infers speed. */
    drag(dx, dy) {
      takeover();
      yaw -= dx * yawPerPixel;
      pitch = wrapAngle(pitch + dy * pitchPerPixel);
    },

    releaseDrag(vx, vy) {
      // A surviving finger lifted without moving must not eat a pinch release.
      yawVel = -vx * yawPerPixel;
      pitchVel = vy * pitchPerPixel;
      if (yawVel || pitchVel) coastLeft = coastSeconds;
    },

    /* Use the zoom at pickup for the whole midpoint translation. Scaling
       each step by the changing lens would make the path depend on which
       finger moved first, even when their final midpoint/spacing agree. */
    pinch(previousDistance, newDistance, dx, dy) {
      stopCoast();
      wheelTarget = null;
      settling = false;
      const anchor = pinchAnchor ??= { distance: camDist, x: panX, y: panY, logSpacing: 0, dx: 0, dy: 0 };
      if (previousDistance > 0 && newDistance > 0)
        anchor.logSpacing += Math.log(newDistance) - Math.log(previousDistance);
      anchor.dx += dx;
      anchor.dy += dy;
      const scale = anchor.distance * panPerPixelAtDistance;
      camDist = clamped(anchor.distance * Math.exp(-anchor.logSpacing), minDist, maxDist);
      panX = clamped(anchor.x - anchor.dx * scale, -maxPan, maxPan);
      panY = clamped(anchor.y + anchor.dy * scale, -maxPan, maxPan);
    },

    releasePinch(vx, vy, logSpacingPerSecond) {
      const scale = (pinchAnchor?.distance ?? camDist) * panPerPixelAtDistance;
      pinchAnchor = null;
      panXVel = -vx * scale;
      panYVel = vy * scale;
      zoomVel = -clamped(logSpacingPerSecond, -maxLogZoomSpeed, maxLogZoomSpeed);
      if (panXVel || panYVel || zoomVel) coastLeft = coastSeconds;
    },

    turn(turning, dt) {
      if (turning) {
        stopCoast();
        settling = false;
        yaw += turning * dt * 1.95;
      }
    },

    /* The idle guide eases back only until the next input. */
    handback(resumed, busy, dt) {
      if (resumed) settling = true;
      if (busy) settling = false;
      if (settling) {
        const k = -Math.expm1(-dt * .9);
        yaw = wrapAngle(yaw);
        yaw -= yaw * k; pitch -= pitch * k; panX -= panX * k; panY -= panY * k;
        if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(panX) + Math.abs(panY) < .004) {
          yaw = pitch = panX = panY = 0;
          settling = false;
        }
      }
    },

    /* Free flight is not steering. Integrate velocity under the exponential
       analytically, not as the starting speed sampled once for this frame. */
    coast(steering, hasPointers, reduced, dt) {
      if (steering || reduced) stopCoast();
      if (hasPointers || !(dt > 0) || !Number.isFinite(dt)) return;
      if (coastLeft > 0) {
        const elapsed = Math.min(coastLeft, dt);
        const travel = -Math.expm1(-coastRate * elapsed) / coastRate;
        const decay = Math.exp(-coastRate * elapsed);
        yaw += yawVel * travel;
        pitch = wrapAngle(pitch + pitchVel * travel);
        const x = panX + panXVel * travel, y = panY + panYVel * travel;
        panX = clamped(x, -maxPan, maxPan);
        panY = clamped(y, -maxPan, maxPan);
        const logDistance = Math.log(camDist) + zoomVel * travel;
        if (zoomVel) camDist = clamped(Math.exp(clamped(logDistance, logMin, logMax)), minDist, maxDist);
        yawVel *= decay;
        pitchVel *= decay;
        panXVel = x === panX ? panXVel * decay : 0;
        panYVel = y === panY ? panYVel * decay : 0;
        zoomVel = logDistance >= logMin && logDistance <= logMax ? zoomVel * decay : 0;
        coastLeft -= elapsed;
        if (coastLeft === 0) stopCoast();
      }
      if (wheelTarget !== null) {
        const current = Math.log(camDist);
        const next = wheelTarget + (current - wheelTarget) * Math.exp(-wheelEaseRate * dt);
        const arrived = reduced || Math.abs(wheelTarget - next) < 1e-9;
        camDist = clamped(Math.exp(arrived ? wheelTarget : next), minDist, maxDist);
        if (arrived) wheelTarget = null;
      }
    },

    snapshot() {
      return { yaw, pitch, camDist, panX, panY, yawVel, pitchVel, panXVel, panYVel, zoomVel, coastLeft, pinchAnchor: pinchAnchor && { ...pinchAnchor }, wheelTarget, settling };
    },

    restore(copy) {
      yaw = copy.yaw; pitch = copy.pitch; camDist = copy.camDist; panX = copy.panX; panY = copy.panY;
      const legacy = copy.coastLeft === undefined;
      yawVel = copy.yawVel * (legacy ? 60 : 1); pitchVel = copy.pitchVel * (legacy ? 60 : 1);
      panXVel = copy.panXVel ?? 0; panYVel = copy.panYVel ?? 0; zoomVel = copy.zoomVel ?? 0;
      coastLeft = copy.coastLeft ?? ((yawVel || pitchVel) ? coastSeconds : 0);
      pinchAnchor = copy.pinchAnchor ? { ...copy.pinchAnchor } : null; wheelTarget = copy.wheelTarget ?? null; settling = copy.settling;
    },
  };
}
