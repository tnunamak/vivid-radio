/* Chase camera: frames a completed pose of the followed swimmer.
   Pure view math. Owns its framing history; reads no world state. */
function createChase(THREE, camera, guideEye) {
  const clamped = (v, min, max) => Math.min(max, Math.max(min, v));
  const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _focus = new THREE.Vector3();
  const camTarget = new THREE.Vector3(), focusGoal = new THREE.Vector3();
  const previousCenter = new THREE.Vector3(), travelDelta = new THREE.Vector3();
  let swimHeading = 0, swimLift = 0, cruiseMix = 1;
  let lastTarget = null;   // identity of the previous target; null = none yet
  const keyOf = subject => subject ?? "lead";

  function update(o) {
    const {dt, t, reduced, first, free, steering, turning, subject, position, size,
      velocity, sight, turn, music, look} = o;
    const {yaw, pitch, panX, panY, camDist} = look;
    const followed = subject !== null && !o.passing;
    const whale = subject === "whale", moth = subject === "moth";
    const riding = whale || moth;

    if (velocity.lengthSq() > .01) {
      const horizontal = Math.hypot(velocity.x, velocity.z);
      if (horizontal > .05) swimHeading = Math.atan2(-velocity.x, -velocity.z);
      swimLift = Math.atan2(velocity.y, horizontal);
    }
    const lean = swimHeading, lift = swimLift;

    const cruiseGoal = free || reduced || followed || o.passing ? 0 : 1;
    cruiseMix = first || reduced || followed ? cruiseGoal : cruiseMix + (cruiseGoal - cruiseMix) * (1 - Math.exp(-dt * 1.4));
    const cruise = cruiseMix;
    const point = sight.point;
    const attention = cruise * sight.weight;
    const angleToSubject = Math.atan2(position.x - point.x, Math.max(6, position.z - point.z));
    const shoulder = riding ? (whale ? .83 : 0) : free ? .09 : .28;
    const hand=o.passing?.lean;
    const ang = yaw + shoulder - (hand?.x??0)*.47 + cruise * (lean * .68 + .30 * Math.sin(turn * .64)) * (1 - attention) + attention * angleToSubject * .9;
    const elevation = pitch - (hand?.y??0)*.28 + (riding ? (moth ? .55 : .38) : .34) + cruise * (.15 * Math.sin(turn * .83) - lift * .48) * (1 - attention)
      + attention * clamped((6 - point.y) * .026, -.18, .14);
    _right.setFromMatrixColumn(camera.matrix, 0); _up.setFromMatrixColumn(camera.matrix, 1);
    const drift = cruise * 1.18 * Math.sin(turn * .64) * Math.min(1, camDist / 12) * (1 - .85 * attention);
    focusGoal.copy(position).addScaledVector(_right, o.passing?0:panX + drift).addScaledVector(_up, o.passing?1.45:panY + (riding ? 1.25 : .62 * size) + cruise * (1.04 + .83 * Math.sin(turn * .83) + attention * .68));
    const ease = first || reduced ? 1 : 1 - Math.exp(-dt * (steering || turning ? 9 : 3.65));
    // Transfer the swimmer's motion exactly. Only ease changes of viewpoint.
    if (keyOf(subject) === lastTarget) {
      travelDelta.subVectors(position, previousCenter);
      _focus.add(travelDelta);
      camera.position.add(travelDelta);
    }
    previousCenter.copy(position);
    lastTarget = keyOf(subject);
    _focus.lerp(focusGoal, ease);
    const framing = riding ? (moth ? 1.85 : 2.15) * Math.max(1, .76 / camera.aspect) : followed ? Math.max(.29, size * .84) : 1.31 + cruise * (.31 * Math.sin(turn * .71) + .12 * Math.sin(turn * 1.61) + .29 * attention) + .055 * (music?.drives?.['chase.framing']?.value ?? 0);
    // Frame a pass around the whole group, even when its new carrier is tiny.
    const distance = o.passing ? o.passing.distance : camDist * framing * Math.max(1, .45 / camera.aspect);
    const horiz = Math.cos(elevation) * distance;
    camTarget.set(focusGoal.x + Math.sin(ang) * horiz, focusGoal.y + Math.sin(elevation) * distance, focusGoal.z + Math.cos(ang) * horiz);
    guideEye(camTarget, cruise * (1 - THREE.MathUtils.smoothstep(Math.abs(yaw) + Math.abs(pitch) + Math.abs(panX) + Math.abs(panY), 0, .42)));
    camera.position.lerp(camTarget, ease);
    camera.up.set(-Math.sin(ang) * Math.sin(elevation), Math.cos(elevation), -Math.cos(ang) * Math.sin(elevation));
    camera.lookAt(_focus);
    if (!reduced && !followed) camera.rotateZ(.047 * Math.sin(t * .27));
    return attention;
  }

  const vec = v => [v.x, v.y, v.z];
  function snapshot() {
    return {
      swimHeading, swimLift, cruiseMix, lastTarget,
      focus: vec(_focus), previousCenter: vec(previousCenter),
      cameraPosition: vec(camera.position), cameraUp: vec(camera.up),
      cameraQuaternion: [camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w]
    };
  }
  function restore(s) {
    swimHeading = s.swimHeading; swimLift = s.swimLift; cruiseMix = s.cruiseMix; lastTarget = s.lastTarget;
    _focus.fromArray(s.focus); previousCenter.fromArray(s.previousCenter);
    camera.position.fromArray(s.cameraPosition); camera.up.fromArray(s.cameraUp);
    camera.quaternion.set(...s.cameraQuaternion);
    camera.updateMatrix();
  }

  return {update, snapshot, restore};
}
