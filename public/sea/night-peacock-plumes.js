// The plumes of the peacock: one instanced curved strip per feather, seven
// rows deep. Folded, each plume rises far behind and drapes over the top of
// the picture to hang down the upper half like a closed curtain. Open, the
// same strip straightens into a ray of a fan far larger than the frame,
// plume after plume from the middle outward, eyes lighting row by row.
// Barbs are drawn in the fragment shader as fine diagonal lines that fade
// into their own average with distance, and the colour is a thin-film
// interference term from the angle between view, barb and light, so it is
// never paint: it changes as the camera and the lamp move.

const VERT = /* glsl */ `
attribute vec4 aData;
attribute vec4 aData2;
uniform float uT, uOpen, uGather, uAfter, uKick, uWave, uSpread;
varying float vS, vAcross, vRow, vRand, vEye, vAng, vShiver;
varying vec3 vWorld, vNorm;
float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
void main() {
  float s = position.x;
  float across = position.y;
  float angN = aData.x;
  float row = aData.y;
  float rnd = aData.z;
  float lenS = aData.w;
  float rowF = row / 6.0;
  // Opening travels from the middle outward; the front rows come last.
  float delay = abs(angN) * 0.42 + row * 0.035;
  float e = ease((uOpen * 1.25 - delay) / 0.62);
  float eyeDelay = 0.30 + abs(angN) * 0.38 + row * 0.045;
  vEye = ease((uOpen * 1.30 - eyeDelay) / 0.35);
  float len = mix(38.0, 27.0, rowF) * lenS;
  vec3 pivot = vec3(0.0, -13.5, -40.0 + row * 1.1);
  float ang = angN * uSpread * mix(1.08, 0.88, rowF);
  vec2 dir = vec2(sin(ang), cos(ang));
  vec2 perp = vec2(cos(ang), -sin(ang));
  // Vane width: a bare shaft for the first half, then the feather proper,
  // widest round the eye, tapering to the tip.
  float vane = smoothstep(0.48, 0.78, s) * (1.0 - smoothstep(0.96, 1.0, s) * 0.75);
  float eyeOff = (s - 0.86) / 0.09;
  float eyeBulge = exp(-eyeOff * eyeOff);
  float halfW = mix(0.10, 1.05, vane) * (0.80 + 0.35 * lenS) * (1.0 + 0.35 * eyeBulge);
  // The open ray, cupped slightly toward the viewer and bowed back.
  vec3 openPos = pivot + vec3(dir * (len * s), 0.0) + vec3(perp * (across * halfW), 0.0);
  openPos.z += -sin(s * 3.14159) * 2.2 - s * s * s * 2.5 + across * across * 0.55;
  // The folded drape: rise far behind, bend over the top, hang in front.
  float rise = ease(s / 0.46);
  float hang = ease((s - 0.58) / 0.42);
  float fx = angN * mix(1.6, 8.6, ease((s - 0.30) / 0.32)) + sin(rnd * 40.0 + s * 3.0) * 0.18 * s;
  float fy = mix(-13.5, 15.5 - row * 0.55, rise) - hang * hang * (11.0 + 4.0 * rnd + row * 0.5);
  float fz = mix(-46.0, -31.5 + row * 0.85, ease((s - 0.25) / 0.37)) + across * across * 0.4;
  vec2 fPerp = vec2(1.0, angN * 0.25);
  vec3 foldPos = vec3(fx, fy, fz) + vec3(fPerp * (across * halfW * 0.62), 0.0);
  vec3 pos = mix(foldPos, openPos, e);
  // The sweep lifts and comes toward us as it opens, then settles back.
  pos.y += sin(e * 3.14159) * 1.6 * s;
  pos.z += sin(e * 3.14159) * 2.4 * s;
  // Slow sway, a shiver running up the curtain while the song breathes in,
  // a small nudge on the kick, and a colour-wave ripple once open.
  float sway = (0.05 + 0.30 * uGather + 0.16 * uAfter) * s * s;
  pos.x += sin(uT * 0.7 + rnd * 37.0 + s * 4.5) * sway * 0.35;
  pos.z += sin(uT * 0.55 + rnd * 51.0 + s * 3.2) * sway;
  float front = fract(uT * 0.22 + rnd * 0.15);
  float shOff = (s - front) * 5.0;
  vShiver = exp(-shOff * shOff) * uGather;
  pos.z += vShiver * 0.35 * s + uKick * 0.22 * s * s;
  pos.y += uKick * 0.08 * s;
  pos.z += sin(abs(angN) * 9.0 - uWave + row * 1.3) * 0.14 * uAfter * s;
  vec3 nOpen = normalize(vec3(perp * (across * 0.85), 1.0) + vec3(0.0, 0.18 * (s - 0.5), 0.0));
  vec3 nFold = normalize(vec3(across * 0.7, 0.10, 1.0));
  vNorm = normalize(mix(nFold, nOpen, e));
  vS = s; vAcross = across; vRow = row; vRand = rnd; vAng = angN;
  vWorld = pos;
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}`

const FRAG = /* glsl */ `
uniform float uT, uOpen, uGather, uAfter, uWave, uLampPow;
uniform vec3 uLampPos;
varying float vS, vAcross, vRow, vRand, vEye, vAng, vShiver;
varying vec3 vWorld, vNorm;
vec3 filmColour(float phase) {
  vec3 c = 0.5 + 0.5 * cos(6.28318 * (phase * vec3(0.32, 0.42, 0.55) + vec3(0.0, 0.18, 0.42)));
  return mix(vec3(0.02, 0.35, 0.30), c, 0.55);
}
void main() {
  float edge = abs(vAcross);
  // A feathery edge: the silhouette notches where barbs end, more near the tip.
  float notch = 0.06 * sin(vS * 300.0 + vRand * 80.0) * smoothstep(0.6, 1.0, edge);
  if (edge + notch > 1.0) discard;
  // Barbs: fine diagonal lines running out from the shaft. Their contrast
  // fades into the average as they shrink below a pixel, so nothing flickers.
  float bp = vS * 260.0 - edge * 22.0 + vRand * 40.0;
  float barbRaw = pow(0.5 + 0.5 * sin(bp * 6.28318), 6.0);
  float barb = mix(barbRaw, 0.32, clamp(fwidth(bp) * 0.55, 0.0, 1.0));
  vec3 n = normalize(vNorm);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  // Thin film: the hue is set by the viewing angle across the barbs.
  float ct = clamp(dot(viewDir, normalize(n + vec3(barb - 0.32) * 0.35)), 0.0, 1.0);
  float phase = (1.0 - ct) * 5.5 + vRand * 2.2 + vS * 1.4;
  vec3 film = filmColour(phase);
  vec3 keyDir = normalize(vec3(-0.4, 0.8, 0.45));
  float diff = max(dot(n, keyDir), 0.0);
  // Deep bottle green and black, stroked with bronze where the low light
  // catches the barbs. Readable in the quiet, never bright.
  vec3 col = mix(vec3(0.004, 0.016, 0.010), vec3(0.010, 0.045, 0.028), vS);
  col += film * (0.03 + 0.20 * barb) * (0.35 + 0.65 * diff) * (0.5 + 0.9 * uAfter);
  col += vec3(0.16, 0.09, 0.03) * barb * diff * 0.55 * (1.0 - uAfter * 0.4);
  // The lamp: round it the black burns turquoise, emerald, violet, copper,
  // and the hue walks as the lamp-bearer steps along the shaft.
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampAtt = uLampPow / (1.0 + lampDist * lampDist * 0.09);
  float lampFace = max(dot(n, toLamp / max(lampDist, 0.001)), 0.0);
  vec3 lampFilm = filmColour(phase + lampDist * 0.10);
  col += lampFilm * lampAtt * (0.35 + 1.5 * barb) * (0.3 + 0.7 * lampFace);
  col += vec3(0.9, 0.55, 0.22) * lampAtt * 0.18 * barb;
  // The eye: midnight heart, turquoise ring, bronze-gold ring, green edge.
  // In the heart, a small deep landscape with a tiny sun.
  float es = (vS - 0.86) / 0.11;
  float ea = vAcross / 0.95;
  float r = length(vec2(ea * 0.82, es));
  vec3 eyeCol = vec3(0.010, 0.10, 0.045);
  eyeCol = mix(eyeCol, vec3(0.30, 0.18, 0.045), 1.0 - smoothstep(0.62, 0.74, r));
  eyeCol = mix(eyeCol, vec3(0.015, 0.34, 0.32), 1.0 - smoothstep(0.42, 0.54, r));
  eyeCol = mix(eyeCol, vec3(0.004, 0.020, 0.14), 1.0 - smoothstep(0.26, 0.36, r));
  float hill = 1.0 - smoothstep(-0.02, 0.10, es + 0.10 * sin(ea * 4.0 + vRand * 9.0));
  eyeCol = mix(eyeCol, vec3(0.010, 0.16, 0.10), hill * (1.0 - smoothstep(0.20, 0.30, r)) * 0.8);
  float sunOff = length(vec2(ea - 0.16, es - 0.13)) / 0.07;
  float sun = exp(-sunOff * sunOff);
  eyeCol += vec3(1.4, 0.85, 0.35) * sun * vEye;
  eyeCol *= 0.55 + 0.65 * barb;
  float eyeMask = 1.0 - smoothstep(0.92, 1.02, r);
  // Before the opening an eye is only guessed between the folds, unless the
  // lamp passes and wakes it for a moment.
  float eyeStrength = clamp(max(vEye, 0.05 + 0.30 * lampAtt), 0.0, 1.0);
  col = mix(col, eyeCol * (0.25 + 0.95 * vEye) + film * 0.08, eyeMask * eyeStrength * 0.92);
  // Waves of colour run outward through the open fan with the low notes.
  float wave = pow(0.5 + 0.5 * sin(abs(vAng) * 10.0 - uWave + vRow * 1.35), 3.0);
  col += vec3(0.02, 0.30, 0.26) * wave * uAfter * 0.22 * (0.4 + 0.6 * barb);
  col += vec3(0.30, 0.18, 0.04) * pow(wave, 3.0) * uAfter * 0.10;
  // Dust glitter on the shiver, and the bronze shaft itself.
  col += vec3(0.5, 0.42, 0.2) * vShiver * barb * 0.35;
  float vane = smoothstep(0.48, 0.78, vS);
  float shaft = 1.0 - smoothstep(mix(0.45, 0.04, vane), mix(0.65, 0.12, vane), edge);
  col = mix(col, vec3(0.20, 0.13, 0.05) * (0.5 + barb) + film * 0.10, shaft * 0.85);
  // Haze: far plumes sink into bottle-green dark, never into grey.
  float fogF = 1.0 - exp(-dist * 0.008);
  col = mix(col, vec3(0.004, 0.014, 0.018), fogF * 0.55);
  gl_FragColor = vec4(col, 1.0);
}`

export function createPlumes({THREE, u, random, detail}) {
  const SEG = 26, COLS = 5
  const counts = [34, 32, 30, 28, 26, 24, 22]
  let total = 0
  const rows = counts.map(c => { const n = Math.max(8, Math.round(c * detail)); total += n; return n })
  const pos = new Float32Array((SEG + 1) * COLS * 3)
  const index = []
  let k = 0
  for (let i = 0; i <= SEG; i++) for (let j = 0; j < COLS; j++) {
    pos[k++] = i / SEG; pos[k++] = j / (COLS - 1) * 2 - 1; pos[k++] = 0
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < COLS - 1; j++) {
    const a = i * COLS + j, b = a + COLS
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const data = new Float32Array(total * 4)
  const data2 = new Float32Array(total * 4)
  let n = 0
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < rows[row]; i++) {
      const angN = rows[row] === 1 ? 0 : (i / (rows[row] - 1)) * 2 - 1
      // Jitter the fan so it is grown, not combed; keep the middle plume.
      const jitter = (random() - 0.5) * 0.5 / rows[row]
      data[n * 4] = Math.max(-1, Math.min(1, angN + jitter))
      data[n * 4 + 1] = row
      data[n * 4 + 2] = random()
      data[n * 4 + 3] = 0.92 + random() * 0.16 - Math.abs(angN) * 0.10
      data2[n * 4] = random(); data2[n * 4 + 1] = random()
      data2[n * 4 + 2] = random(); data2[n * 4 + 3] = random()
      n++
    }
  }
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  geo.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4))
  geo.setAttribute("aData2", new THREE.InstancedBufferAttribute(data2, 4))
  geo.setIndex(index)
  geo.instanceCount = total
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide})
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return {mesh, geo, mat, count: total}
}
