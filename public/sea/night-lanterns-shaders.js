// Shaders for the lanterns world: the place, the paper, the flight law.
export const worldVert = `varying vec3 vP; varying vec3 vN;
    void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
export const haze = `uniform float uRose;
    vec3 haze(vec3 c, vec3 p){ float d = distance(cameraPosition, p);
      vec3 air = vec3(.008, .016, .036) + vec3(.055, .020, .014) * uRose;
      return mix(c, air, (1. - exp(-d * .0021)) * .62); }`


export const flight = `uniform float uTime, uBreath, uRise, uLeave, uKick;
    float hash1(float n){ return fract(sin(n) * 43758.5453); }
    vec3 fly(vec3 base, vec3 endp, vec4 prm, vec2 misc, out float glow, out float ri){
      ri = smoothstep(prm.x, prm.x + .34, uRise);
      float ph = mod(prm.y, 6.2831853), band = floor(prm.y / 6.2831853);
      float e = ri * ri * (3. - 2. * ri);
      vec3 p;
      p.xz = mix(base.xz, endp.xz, smoothstep(.08, 1., e));
      p.y = mix(base.y, endp.y, pow(e, .72));
      float curve = sin(e * 3.14159265);
      float bend = (5. + 7. * hash1(band * 3.7)) * (hash1(band * 9.1) > .5 ? 1. : -1.);
      p.x += curve * bend + e * (2.2 * sin(uTime * .14 + band * 1.7) + .5 * sin(uTime * .31 + ph));
      p.z += curve * 3. * sin(band * 2.3);
      p.y += e * (1.1 * sin(uTime * .23 + ph) + .45 * sin(uTime * .47 + ph * 1.7))
           + (1. - e) * .12 * sin(uTime * .5 + ph);
      float late = step(.94, hash1(ph * 12.9898));
      p.y += uLeave * (late > .5 ? 58. : 30.);
      p.x += uLeave * 9.;
      float lit = max(smoothstep(misc.x - .04, misc.x + .04, uBreath),
                      smoothstep(prm.x - .14, prm.x + .03, uRise));
      float flick = .94 + .06 * sin(uTime * 1.7 + ph + sin(uTime * 2.9 + ph * 2.));
      glow = lit * flick * mix(1., late > .5 ? 1. : .10, uLeave) * (1. + .10 * uKick);
      return p;
    }`

export const paperFrag = `varying vec3 vP; varying vec3 vN; varying vec3 vQ;
    varying vec2 vUV; varying float vG; varying float vA;
    uniform float uTime; ` + haze + `
    void main(){ if (vG < .004) discard;
      float s = vUV.y, a = vUV.x * 6.2831853;
      vec3 V = normalize(cameraPosition - vP);
      float flick = .93 + .07 * sin(uTime * 2.3 + vA + 1.3 * sin(uTime * 3.7 + vA * 2.));
      vec3 flamePos = vec3(.05 * sin(uTime * 3.1 + vA), -.52, .05 * cos(uTime * 2.7 + vA));
      vec3 d = vQ - flamePos;
      float heat = exp(-dot(d, d) * 2.6);
      // Bright at the flame, amber rising to deep red at the crown.
      vec3 col = mix(vec3(1.9, .72, .16), vec3(.60, .125, .033), smoothstep(.25, 1., s));
      col = mix(col, vec3(3.4, 1.9, .75), heat * .75);
      float ribs = .82 + .18 * cos(a * 10. + .3 * sin(s * 7. + vA));
      float crumple = .92 + .08 * sin(a * 3. + s * 11. + vA) * sin(a * 5. - s * 7.);
      float fiber = .97 + .03 * sin(a * 47. + s * 23.);
      float edge = pow(1. - abs(dot(normalize(vN), V)), 2.);
      float mouth = 1. - .82 * (1. - smoothstep(0., .055, s));
      float cap = 1. - .55 * smoothstep(.94, 1., s);
      vec3 c = col * (.16 + .95 * heat + .35 * (1. - .68 * smoothstep(.15, 1., s)))
             * ribs * crumple * fiber * mouth * cap;
      c += vec3(1.2, .45, .12) * edge * .16;
      c *= vG * flick;
      if (!gl_FrontFacing) c *= .55;
      gl_FragColor = vec4(haze(c, vP), 1.); }`

export const bodyVert = `attribute vec3 aBase; attribute vec3 aEnd;
    attribute vec4 aParam; attribute vec2 aMisc;
    varying vec3 vP; varying vec3 vN; varying vec3 vQ;
    varying vec2 vUV; varying float vG; varying float vA;
    ` + flight + `
    void main(){ float glow; float ri;
      vec3 c = fly(aBase, aEnd, aParam, aMisc, glow, ri);
      float ph = mod(aParam.y, 6.2831853);
      float ang = ph + uTime * aMisc.y + ri * 1.4;
      float ca = cos(ang), sa = sin(ang);
      vec3 q = position * aParam.w;
      q = vec3(ca * q.x + sa * q.z, q.y, -sa * q.x + ca * q.z);
      float tilt = .10 * sin(uTime * .4 + ph) + .06 * sin(uTime * .23 + ph * 2.);
      float ct = cos(tilt), st = sin(tilt);
      q.xy = vec2(ct * q.x - st * q.y, st * q.x + ct * q.y);
      vec3 p = c + q;
      vP = p; vQ = position; vUV = uv; vG = glow; vA = ph;
      vN = normalize(vec3(ca * normal.x + sa * normal.z, normal.y, -sa * normal.x + ca * normal.z));
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`

export const flameFrag = `varying vec3 vP; varying vec3 vN; varying vec3 vQ;
    varying vec2 vUV; varying float vG; varying float vA; uniform float uTime;
    void main(){ if (vG < .004) discard;
      float tip = clamp((vQ.y + .70) * 1.85, 0., 1.);
      float pulse = .94 + .06 * sin(uTime * 3.4 + vA + sin(uTime * 5.1 + vA));
      vec3 c = mix(vec3(4.6, 2.5, .85), vec3(2.0, .48, .07), tip);
      gl_FragColor = vec4(c * vG * pulse, 1.); }`
