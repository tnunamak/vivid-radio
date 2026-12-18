/* Weather: one song-specific treatment of the whole world.

   The station already knows each track's tags, caption, title and lyrics, and
   the page measures its spectrum. This module turns both into a mood (somber
   to bright), an arousal, a palette, a light direction and lens settings, then
   eases all of it so a track change is a slow dissolve, never a cut or pulse.
   No network, no model: word lists, tempo text, lyric sections and the
   measured band dynamics are the whole input.

   Everything the shaders need travels in a few shared uniforms:
     uWxA  (bright 0..1, arousal 0..1, amount 0..1, lift -1..1)
     uWxB  (sun direction xyz, sun intensity)
     uWxC  (clock, track change 0..1, phrase breath, haze)
     uWxD  (sun screen uv xy, sun visibility, shaft strength)
     uWxE  (vignette, grain, lens curve, bloom)
     uWxKey, uWxShade  (key light and shadow colours)
   `glsl.declare` declares them, `glsl.sky` re-lights the dome, and
   `glsl.lens` + `glsl.grade` grade the final image. */
(function (window) {
  "use strict";
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const ease = (cur, target, tau, dt) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

  /* ---------- reading a song ---------- */

  const TAG_BRIGHT = /upbeat|happy|joy|euphor|anthem|sunny|bright|danc|disco|funk|pop\b|tropical|house|summer|celebrat|uplift|major|gospel|bounc|playful|groov|party|triumph|hopeful|cheer|festive|ecstatic|swing|reggae|ska|bossa|sparkl/g;
  const TAG_DARK = /sad|melanchol|somber|sombre|dark|haunt|mourn|minor|dirge|funeral|lament|bleak|brood|doom|goth|lonel|sorrow|grief|weary|worn|bitter|ominous|eerie|slow-burn|noir|requiem|desolate|ache|aching|heartbreak|wistful|longing/g;
  const WORD_BRIGHT = new Set(("sun sunny sunshine sunlight shine shining shines bright golden gold glow glowing glory dance dancing dances smile smiling laugh laughing joy happy happiness alive free freedom fly flying soar rise rising morning dawn summer spring sky heaven love loved lovely beautiful dream dreams light together home hope hopeful sweet kiss warm celebrate party tonight forever wonderful wings gold paradise radiant blossom bloom").split(" "));
  const WORD_DARK = new Set(("night dark darkness shadow shadows cry crying cried tears tear alone lonely lost gone goodbye ghost ghosts cold winter rain storm hurt hurts pain broken break broke die dying dead death grave bury sorrow sorry blue empty fade fading ashes ash drown drowning scar scars bleed bleeding fear afraid hollow grey gray bitter regret leave left leaving silence silent quiet hate hell cage lie lies lied waste wasted ruin ruins").split(" "));
  const LIVELY = /driv|pound|explos|anthem|distort|heavy|energetic|fast|danc|four-on-the-floor|big drum|soar|shout|stomp|upbeat|punchy|aggressive|frantic|roar|crowd|banger/g;
  const CALM = /quiet|hush|whisper|brush|sparse|intimate|slow|gentle|lullab|ambient|alone|soft|tender|sigh|delicate|minimal|lull|drone|floating/g;
  const WARM = /acoustic|folk|country|soul|blues|jazz|guitar|vinyl|analog|warm|gospel|brass|steel|banjo|fiddle|organ|tape|bossa|motown|latin|rock/g;
  const COOL = /synth|electronic|ambient|house|techno|cinematic|glass|digital|ice|icy|trance|vapor|chill|future|space|ethereal|dream|shoegaze|idm|glitch/g;
  const GRIT = /metal|punk|distort|noise|grunge|heavy|raw|lo-fi|lofi|fuzz|industrial|djent|scream|gritty|garage/g;

  const count = (text, re) => (text.match(re) || []).length;
  const words = (text) => text.toLowerCase().match(/[a-z']+/g) || [];
  const lexical = (text, brightRe, darkRe) => {
    const b = count(text, brightRe), d = count(text, darkRe);
    return (b - d) / (b + d + 2);
  };
  const wordScore = (list) => {
    let b = 0, d = 0;
    for (const w of list) { if (WORD_BRIGHT.has(w)) b++; else if (WORD_DARK.has(w)) d++; }
    return (b - d) / (b + d + 3);
  };

  function hash01(text) {
    let n = 2166136261;
    for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
    return (n >>> 0) / 4294967295;
  }

  function textOf(value) {
    return Array.isArray(value) ? value.join(" ") : String(value == null ? "" : value);
  }

  function sectionKind(name) {
    const n = name.toLowerCase();
    if (/chorus|hook|refrain/.test(n)) return "chorus";
    if (/bridge|breakdown|drop|solo|middle/.test(n)) return "bridge";
    if (/outro|coda|end/.test(n)) return "outro";
    if (/intro/.test(n)) return "intro";
    return "verse";
  }
  const SECTION_LIFT = { intro: -.35, verse: 0, chorus: .8, bridge: -.2, outro: -.45 };

  /* Lyrics headers like [Verse 1] and [Chorus] give a timeline: each
     section lasts in proportion to its lines. Choruses open the light and
     bridges and outros close it; each section also tints by its own words. */
  function sectionsOf(lyrics) {
    const lines = String(lyrics || "").split("\n");
    const out = [];
    let current = null;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const header = line.match(/^\[(.+)\]$/);
      if (header) { current = { kind: sectionKind(header[1]), text: [], lines: 0 }; out.push(current); continue; }
      if (!current) { current = { kind: "verse", text: [], lines: 0 }; out.push(current); }
      current.text.push(line); current.lines++;
    }
    const total = out.reduce((n, s) => n + Math.max(1, s.lines), 0) || 1;
    let at = .06;
    return out.map((s) => {
      const span = .89 * Math.max(1, s.lines) / total;
      const part = { kind: s.kind, start: at, end: at + span, lift: SECTION_LIFT[s.kind], valence: wordScore(words(s.text.join(" "))) * 2.2 };
      at += span;
      return part;
    });
  }

  /* The pure reading of one track. Unknown tracks read as middling, never
     as an error. */
  function profile(track) {
    const tags = textOf(track && track.tags).toLowerCase();
    const caption = textOf(track && track.caption).toLowerCase();
    const title = textOf(track && track.title).toLowerCase();
    const lyrics = textOf(track && track.lyrics);
    const bpmText = (caption + " " + tags).match(/(\d{2,3})\s*bpm/);
    const bpm = bpmText ? clamp(+bpmText[1], 40, 220) : 0;
    const seed = hash01(title + "|" + textOf(track && track.id) + "|" + tags);

    const tagS = lexical(tags, TAG_BRIGHT, TAG_DARK);
    const capS = lexical(caption, TAG_BRIGHT, TAG_DARK);
    const titleS = wordScore(words(title));
    const lyricS = wordScore(words(lyrics));
    const mode = /minor/.test(tags + caption) ? -.45 : /major/.test(tags + caption) ? .35 : 0;
    const tempoV = bpm ? .25 * clamp((bpm - 96) / 50, -1, 1) : 0;
    const valence = clamp(1.7 * (.95 * tagS + .6 * capS + .35 * titleS + .8 * lyricS + mode + tempoV), -1, 1);

    const cues = clamp(.14 * count(caption + " " + tags, LIVELY), 0, .35) - clamp(.12 * count(caption + " " + tags, CALM), 0, .3);
    const arousal = clamp(.2 + .7 * (bpm ? clamp((bpm - 55) / 90, 0, 1) : .45) + cues, 0, 1);
    const warmSignal = count(tags + " " + caption, WARM) - count(tags + " " + caption, COOL);
    const warmth = clamp(.5 + .2 * warmSignal + (seed - .5) * .16, 0, 1);
    const grit = clamp(.4 * count(tags + " " + caption, GRIT), 0, 1);
    const sections = sectionsOf(lyrics);
    return { valence, arousal, warmth, grit, seed, bpm, sections };
  }

  function sectionAt(sections, progress) {
    if (!sections.length || !(progress >= 0)) return { lift: 0, valence: 0 };
    const p = clamp(progress, 0, 1);
    let i = sections.findIndex((s) => p < s.end);
    if (i < 0) i = sections.length - 1;
    const s = sections[i], next = sections[i + 1] || s;
    // The light starts to open before a chorus does and falls back
    // across its last stretch: a phrase, not a switch.
    const along = clamp((p - s.start) / Math.max(1e-4, s.end - s.start), 0, 1);
    const k = smooth(.7, 1, along);
    return { lift: mix(s.lift, next.lift, k), valence: mix(s.valence, next.valence, k) };
  }

  function keyOf(track) {
    return track ? [track.id || "", track.startedAt || 0, track.title || ""].join("/") : "";
  }

  /* ---------- palette ---------- */

  function rgbToHsl(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hslToRgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    const f = (n) => {
      const k = (n + h * 12) % 12;
      return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [f(0), f(8), f(4)];
  }
  const mixRgb = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

  /* A key light and its shadow colour. Somber: ember dusk when the song is
     warm, steel moonlight when it is cool. Bright: gold or glacial white.
     The shadow colour sits across the wheel from the key so the grade reads
     as one lit scene. */
  function palette(bright, warmth, turn, arousal) {
    const somber = mixRgb([.55, .64, 1], [1, .5, .3], warmth);
    const day = mixRgb([.62, .9, 1], [1, .8, .48], warmth);
    const base = mixRgb(somber, day, bright);
    const [h, s, l] = rgbToHsl(base[0], base[1], base[2]);
    const key = hslToRgb(h + turn, clamp(s * (.9 + .25 * arousal), 0, 1), l);
    // Blend hues along the short way round the wheel so no mix passes a seam.
    const across = h + turn + .5, toward = .72 - across;
    const shadeHue = across + (toward - Math.round(toward)) * (1 - bright) * .7;
    const shade = hslToRgb(shadeHue, mix(.62, .5, bright), mix(.16, .3, bright));
    return { key, shade };
  }

  /* ---------- the state machine ---------- */

  const LONG_SWELL_SECONDS = 13.1;
  const SHORT_SWELL_SECONDS = 7.3; // Not harmonics; the peaks drift past one another.

  function createWeather(THREE) {
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
    const uniforms = {
      uWxA: { value: V4(.5, .4, 0, 0) },
      uWxB: { value: V4(0, .3, -1, 0) },
      uWxC: { value: V4(0, 0, 0, 0) },
      uWxD: { value: V4(.5, .5, 0, 0) },
      uWxE: { value: V4(.3, .02, 0, 0) },
      uWxKey: { value: V3(1, .8, .5) },
      uWxShade: { value: V3(.1, .1, .3) },
    };
    const neutral = { valence: 0, arousal: .4, warmth: .5, grit: 0, seed: .5, bpm: 0, sections: [] };
    const S = {
      key: null, prof: neutral, had: false, age: 0, change: 0,
      bright: .5, arousal: .4, warmth: .5, turn: 0, grit: 0, amount: 0, lift: 0,
      fastE: 0, slowE: 0, cent: .35, live: 0, breath: 0,
      az: 0, el: .2, placed: false, sec: { lift: 0, valence: 0 },
    };
    const sunDir = V3(0, .3, -1);
    const fogBase = { r: .047, g: .11, b: .188, density: .013 };

    function update(frame) {
      const dt = clamp(+frame.dt || 0, 0, .25), t = +frame.t || 0;
      const reduced = !!frame.reduced, playing = !!frame.playing;
      const drives = frame.music?.drives;
      const track = frame.track || null;

      const key = keyOf(track);
      if (key !== S.key) {
        if (S.had && track) S.change = 1;
        S.key = key; S.prof = track ? profile(track) : neutral;
        S.age = 0; S.had = S.had || !!track;
        S.slowE = S.fastE;
      }
      const slow = reduced ? 1.5 : 1;
      if (playing) S.age += dt;
      S.change *= Math.exp(-dt / 2.4);

      // What the speakers are doing. Slow averages only: the light follows
      // sections and phrases, never single beats.
      const e = clamp(+drives?.["weather.energy"]?.value || 0, 0, 1);
      const low = +drives?.["weather.low"]?.value || 0, color = +drives?.["weather.color"]?.value || 0;
      const air = +drives?.["weather.air"]?.value || 0;
      const centroid = (color * .55 + air) / (low + color + air + .04);
      S.live = ease(S.live, playing ? 1 : 0, 3, dt);
      if (playing) {
        S.fastE = ease(S.fastE, e, 1.4, dt);
        S.slowE = ease(S.slowE, e, 14, dt);
        S.cent = ease(S.cent, centroid, 12, dt);
      }
      const known = smooth(6, 30, S.age) * S.live;
      const swell = clamp((S.fastE - S.slowE) * 4, -1, 1) * known;
      const liveTone = clamp((S.cent - .38) * 1.6, -.35, .35) * smooth(.04, .18, S.slowE) * known;
      const liveArousal = clamp(S.slowE * 2.4, 0, 1);

      const progress = frame.progress;
      const sec = sectionAt(S.prof.sections, progress);
      const wantAmount = track ? 1 : 0;
      const val = clamp(S.prof.valence + liveTone + sec.valence * .35, -1, 1);
      const wantBright = smooth(.06, .94, .5 + .5 * val * 1.35);
      const wantArousal = mix(S.prof.arousal, liveArousal, .4 * known);
      const wantLift = clamp(sec.lift * .6 + swell * .5, -1, 1);

      const first = !S.placed;
      const tau = 2.6 * slow;
      S.amount = ease(S.amount, wantAmount, 2.2 * slow, dt);
      S.bright = first ? wantBright : ease(S.bright, wantBright, tau, dt);
      S.arousal = first ? wantArousal : ease(S.arousal, wantArousal, tau, dt);
      S.warmth = first ? S.prof.warmth : ease(S.warmth, S.prof.warmth, tau, dt);
      S.turn = first ? (S.prof.seed - .5) * .14 : ease(S.turn, (S.prof.seed - .5) * .14, tau, dt);
      S.grit = ease(S.grit, S.prof.grit, tau, dt);
      S.lift = ease(S.lift, wantLift, 1.7 * slow, dt);

      // Atmosphere, not meter: unrelated slow cycles follow the world clock.
      const wantBreath = reduced ? 0 : .045 * Math.sin(Math.PI * 2 * t / LONG_SWELL_SECONDS) * (.4 + S.arousal)
        + .015 * Math.sin(Math.PI * 2 * t / SHORT_SWELL_SECONDS);
      S.breath = ease(S.breath, wantBreath, .45, dt);

      // The sun keeps to the side of the view a little behind the camera's
      // turning, a different one for each song.
      const camera = frame.camera;
      let fwdAz = 0, fwdEl = 0;
      if (camera && camera.matrixWorld) {
        camera.updateMatrixWorld();
        const w = camera.matrixWorld.elements;
        fwdAz = Math.atan2(-w[8], w[10]);
        fwdEl = Math.asin(clamp(-w[9], -1, 1));
      }
      const side = (S.prof.seed < .5 ? -1 : 1) * (.3 + .55 * (1 - S.bright) + .25 * Math.abs(S.prof.seed - .5));
      const wantAz = fwdAz + side;
      const wantEl = clamp(fwdEl + mix(.04, .3, S.bright) + .06 * S.lift, -.05, 1.15);
      if (first) { S.az = wantAz; S.el = wantEl; S.placed = true; }
      else {
        S.az += wrap(wantAz - S.az) * (1 - Math.exp(-dt / (9 * slow)));
        S.el = ease(S.el, wantEl, 5, dt);
      }
      const ce = Math.cos(S.el);
      sunDir.set(Math.sin(S.az) * ce, Math.sin(S.el), -Math.cos(S.az) * ce);

      const br = S.bright, ar = S.arousal, amt = S.amount;
      const { key: keyRgb, shade } = palette(br, S.warmth, S.turn, ar);
      const intensity = clamp(.55 + .35 * br + .3 * S.lift + S.breath, .2, 1.4);
      const haze = mix(.75, .25, br);

      // Project the sun onto the screen so the grade can cast shafts and
      // shadows away from it.
      let su = .5, sv = .5, vis = 0;
      if (camera && camera.matrixWorldInverse && camera.projectionMatrix) {
        const mi = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements;
        const vx = mi[0] * sunDir.x + mi[4] * sunDir.y + mi[8] * sunDir.z;
        const vy = mi[1] * sunDir.x + mi[5] * sunDir.y + mi[9] * sunDir.z;
        const vz = mi[2] * sunDir.x + mi[6] * sunDir.y + mi[10] * sunDir.z;
        if (vz < -1e-3) {
          const nx = p[0] * vx / -vz, ny = p[5] * vy / -vz;
          su = nx * .5 + .5; sv = ny * .5 + .5;
          vis = smooth(.02, .2, -vz) * (1 - smooth(1.05, 2.3, Math.max(Math.abs(nx), Math.abs(ny))));
        }
      }
      const quality = frame.tier == null ? 2 : frame.tier;
      const shaft = quality < 1 ? 0 : (.5 + .3 * br + .3 * Math.max(0, S.lift)) * (.7 + .3 * intensity);

      uniforms.uWxA.value.set(br, ar, amt, S.lift);
      uniforms.uWxB.value.set(sunDir.x, sunDir.y, sunDir.z, intensity);
      uniforms.uWxC.value.set(t, reduced ? 0 : S.change, S.breath, haze);
      uniforms.uWxD.value.set(su, sv, vis * amt, shaft);
      uniforms.uWxE.value.set(mix(.6, .24, br) * (1 + .2 * (1 - ar)), mix(.026, .008, br) + .03 * S.grit,
        mix(.09, -.05, br), br * .5 + .2 * Math.max(0, S.lift));
      uniforms.uWxKey.value.set(keyRgb[0], keyRgb[1], keyRgb[2]);
      uniforms.uWxShade.value.set(shade[0], shade[1], shade[2]);

      const fog = frame.scene && frame.scene.fog;
      if (fog && fog.color && "density" in fog) {
        const mood = {
          r: shade[0] * (.14 + .14 * br) + keyRgb[0] * .035 * br,
          g: shade[1] * (.14 + .14 * br) + keyRgb[1] * .035 * br,
          b: shade[2] * (.14 + .14 * br) + keyRgb[2] * .035 * br,
          density: mix(.0175, .0105, br),
        };
        fog.color.setRGB(mix(fogBase.r, mood.r, amt), mix(fogBase.g, mood.g, amt), mix(fogBase.b, mood.b, amt));
        fog.density = mix(fogBase.density, mood.density, amt);
      }
      return S;
    }

    const api = { uniforms, update, state: S, sunDir, profile, glsl: window.vividWeather.glsl };
    window.vividWeather.active = api; // for inspection from tests and the console
    return api;
  }

  /* ---------- shaders ---------- */

  const declare = `
    uniform vec4 uWxA, uWxB, uWxC, uWxD, uWxE;
    uniform vec3 uWxKey, uWxShade;
    float wxLum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
    float wxHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float wxNoise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(wxHash(i),wxHash(i+vec2(1,0)),f.x),mix(wxHash(i+vec2(0,1)),wxHash(i+vec2(1,1)),f.x),f.y);}
  `;

  /* The sky keeps its structure (its luminance) and takes the song's colours;
     a sun or moon with a corona and crepuscular rays stands where the grade
     will cast shadows from. */
  const sky = `
    vec3 wxSky(vec3 col, vec3 d, float t){
      float amt=uWxA.z;
      if(amt<.002) return col;
      float br=uWxA.x, lift=uWxA.w, power=uWxB.w;
      vec3 L=normalize(uWxB.xyz);
      float c=dot(d,L);
      float y=wxLum(col);
      vec3 pal=mix(uWxShade*2.4,uWxKey*1.15,smoothstep(.02,.5,y));
      vec3 sky=mix(col,y*pal*1.55+col*.22,.62);
      sky*=mix(.62,1.18,br)*(1.+.08*lift);
      // The vault above leans into the shadow colour at dusk and opens to the key by day.
      sky+=mix(uWxShade*.55,uWxKey*.2+uWxShade*.35,br)*smoothstep(.15,1.,d.y)*(.1+.14*br);
      // Low light along the horizon, strongest on the sun's side.
      float side=pow(max(.5+.5*dot(normalize(d.xz+vec2(1e-4)),normalize(L.xz+vec2(1e-4))),0.),3.);
      sky+=uWxKey*exp(-abs(d.y+.04)*6.)*side*power*mix(.5,.32,br);
      // Disc, corona and rays that fan from it and drift slowly.
      float disc=smoothstep(.9991,.9998,c);
      float corona=pow(max(c,0.),40.)*.7+pow(max(c,0.),8.)*.16;
      vec3 e1=normalize(cross(L,vec3(0.,1.,.001)));
      vec3 e2=cross(L,e1);
      float ang=atan(dot(d,e2),dot(d,e1));
      vec2 u=vec2(cos(ang),sin(ang));
      float rays=wxNoise(u*3.1+vec2(uWxC.x*.012,3.))*.6+wxNoise(u*7.7+vec2(9.,uWxC.x*.009))*.4;
      rays=smoothstep(.3,.9,rays)*exp(-(1.-c)*5.)*max(c,0.);
      sky+=uWxKey*power*(1.3*disc+corona+.55*rays);
      return mix(col,sky,amt);
    }
  `;

  /* A faint change of lens before the look, so the whole frame bends with
     the song: pinched and close when somber, open when bright. */
  const lens = `
    vec2 wxLens(vec2 uv){
      float k=uWxE.z*uWxA.z;
      vec2 z=uv-.5;
      return clamp(uv+z*dot(z,z)*k,vec2(.001),vec2(.999));
    }
  `;

  /* Grade, shafts and shadows. Both are marched in screen space toward the
     sun: light that survives the march forms shafts through the gaps between
     the swimmers, and anything brighter than a dark pixel nearer the sun
     throws a soft shadow of the shadow colour behind it. Tone changes are
     multiplicative so blacks stay black. */
  const grade = `
    vec3 wxGrade(vec3 col0, vec2 uv){
      float amt=uWxA.z;
      if(amt<.002) return col0;
      float br=uWxA.x, ar=uWxA.y, lift=uWxA.w;
      vec3 col=col0;
      float y=wxLum(col);
      float vis=uWxD.z;
      float shaft=0., shadow=0.;
      if(vis>.01 && uWxD.w>.01){
        vec2 asp=vec2(uRes.x/uRes.y,1.);
        vec2 toS=uWxD.xy-uv;
        float len=max(length(toS*asp),.001);
        float jit=wxHash(uv*uRes);
        vec2 stp=toS*min(1.,.55/len)/12.;
        vec2 p=uv+stp*jit;
        float trans=1., acc=0., ahead=0.;
        for(int i=0;i<12;i++){
          p+=stp;
          vec3 s=texture2D(uTex,clamp(p,vec2(.001),vec2(.999))).rgb;
          float l=wxLum(s);
          float near=exp(-length((p-uWxD.xy)*asp)*7.);
          acc+=near*trans*smoothstep(.5,.9,l);
          trans*=1.-.09*smoothstep(.1,.5,l)*(1.-near);
          if(i<6) ahead=max(ahead,smoothstep(.04,.38,l-y)*(1.-float(i)*.1));
        }
        shaft=acc/12.*2.2;
        shadow=ahead*(1.-smoothstep(.25,.6,y));
      }
      // Soft cast shadows in the shadow colour, deeper by day when the sun is hard.
      vec3 shade=uWxShade*3.2;
      col=mix(col,col*shade,shadow*mix(.38,.58,br)*vis*uWxD.w);
      // Exposure, mid-tone weight and saturation: dusk sinks and holds colour in the dark, day opens.
      col*=mix(.9,1.08,br)*(1.+uWxC.z-.07*uWxC.y);
      col=pow(max(col,vec3(0.)),vec3(mix(1.07,.95,br)));
      vec3 curve=clamp(col,0.,1.); curve=curve*curve*(3.-2.*curve);
      col=mix(col,curve+max(col-1.,0.),mix(.32,.2,br)+.1*uWxE.y*8.);
      float yy=wxLum(col);
      col=mix(vec3(yy),col,mix(.82,1.16,br)*(1.+.05*ar));
      col=mix(col,col*(vec3(1.)+(uWxKey-.5)*.9),.35*smoothstep(.15,.8,yy));
      col+=uWxShade*(1.-smoothstep(0.,.3,yy))*(.04+.04*br);
      col+=uWxKey*shaft*uWxD.w*vis*mix(.55,.8,br);
      col+=texture2D(radiance,uv,3.1).rgb*uWxKey*uWxE.w*.5;
      vec2 z=uv-.5;
      float edge=smoothstep(.04,.5,dot(z,z));
      col*=1.-uWxE.x*edge;
      col=mix(col,col*(vec3(1.)+uWxShade*.9),edge*.35*(1.-br));
      col+=(wxHash(floor(uv*uRes)+7.)-.5)*uWxE.y;
      return mix(col0,max(col,vec3(0.)),amt);
    }
  `;

  const glsl = { declare, sky, lens, grade };
  /* Which light yields. A staged encounter (the palace passage or the orrery
     eclipse) owns the foreground for its 7.2 s window, age -2.4..4.8 s around
     the musical attack. Audience accents (reaction petals, the room-wave dome
     lift) compete with it, so the caller multiplies them by (1 - k*attention).
     Stateless: both inputs are the cue the director already derived from audio
     time, so a seek lands on the right value and nothing lingers. No input from
     the camera, no screen-wide term. Off (0) with no cue and under reduced
     motion. Passage cues carry their own envelope in `shade`; an eclipse cue is
     the raw {age, strength} and gets the same envelope here. Migration carries
     its own presence. Overlapping
     cues combine as a probabilistic OR, so the result never passes 1. */
  const cueEnvelope = (age, strength) => {
    if (!Number.isFinite(age) || !Number.isFinite(strength)) return 0;
    return smooth(-2.4, -.9, age) * smooth(4.8, 3.4, age) * Math.sqrt(clamp(strength, 0, 1));
  };
  function attention(passage, eclipse, reduced, migration) {
    if (reduced) return 0;
    const p = passage && Number.isFinite(passage.shade) ? clamp(passage.shade, 0, 1) : 0;
    const e = eclipse ? cueEnvelope(eclipse.age, eclipse.strength) : 0;
    const m = Number.isFinite(migration?.presence) ? clamp(migration.presence, 0, 1) : 0;
    return 1 - (1 - p) * (1 - e) * (1 - m);
  }

  window.vividWeather = { profile, sectionAt, sectionsOf, palette, keyOf, glsl, attention };
  window.createWeather = createWeather;
})(window);
