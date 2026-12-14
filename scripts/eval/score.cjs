const { hash } = require("./audio.cjs");
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const text = (x) => typeof x === "string" && x.trim().length > 0;
const unique = (xs) => new Set(xs).size === xs.length;
function validate(plan) {
  check(["development", "holdout", "reference"].includes(plan.phase), "Unknown phase");
  check(
    text(plan.name) &&
      Array.isArray(plan.arms) &&
      plan.arms.length === 2 &&
      plan.arms.every(text) &&
      unique(plan.arms),
    "Name two distinct arms",
  );
  check(
    Number.isInteger(plan.minSeconds) &&
      plan.minSeconds >= 10 &&
      Number.isInteger(plan.listenerTarget) &&
      plan.listenerTarget > 0,
    "Invalid exposure or panel size",
  );
  const bs = plan.briefs;
  check(
    Array.isArray(bs) &&
      bs.length &&
      bs.every((b) => /^[a-z0-9-]+$/.test(b.id) && text(b.id) && text(b.request) && text(b.genre)),
    "Invalid brief",
  );
  check(
    unique(bs.map((b) => b.id)) &&
      unique(bs.map((b) => b.request.trim().toLowerCase().replace(/\s+/g, " "))),
    "Repeated request or ID",
  );
  for (const b of bs)
    if (b.prediction !== undefined) {
      check(
        Array.isArray(b.prediction) &&
          b.prediction.length === 2 &&
          b.prediction.every((x) => plan.arms.includes(x) || x === "abstain"),
        "Supply two decoded predictions from reversed orders",
      );
    }
  return hash(JSON.stringify(plan));
}
// Two-sided paired sign test over independent, decisive BRIEFS, conditional on this panel.
function signP(a, b) {
  const n = a + b;
  if (!n) return null;
  let log = 0,
    p = 0;
  for (let i = 0; i <= Math.min(a, b); i++) {
    if (i) log += Math.log((n - i + 1) / i);
    p += Math.exp(log - n * Math.LN2);
  }
  return +Math.min(1, 2 * p).toPrecision(5);
}
// Exact 95% binomial interval for arm two among decisive requests.
// Invert P(X >= k) using log terms, including the 0/n and n/n endpoints.
function interval(a, b) {
  const n = a + b;
  if (!n) return null;
  function lower(k) {
    if (!k) return 0;
    let lo = 0,
      hi = 1;
    for (let step = 0; step < 45; step++) {
      const p = (lo + hi) / 2;
      let log = n * Math.log(p),
        tail = 0;
      for (let i = n; i >= k; i--) {
        tail += Math.exp(log);
        log += Math.log(i / (n - i + 1)) + Math.log1p(-p) - Math.log(p);
      }
      if (tail < 0.025) lo = p;
      else hi = p;
    }
    return lo;
  }
  return [+lower(b).toFixed(5), +(1 - lower(a)).toFixed(5)];
}
function score(key, ballots) {
  const { plan, study, pairs } = key;
  check(
    validate(plan) === key.freeze && study === hash(JSON.stringify([key.freeze, pairs])),
    "Study key changed",
  );
  const seen = new Set(),
    excluded = {},
    results = pairs.map((pair, i) => ({
      ...plan.briefs[i],
      generationFailure: pair.failure ?? null,
      votes: [0, 0],
      both: 0,
      neither: 0,
      issues: [{}, {}],
      heard: [[], []],
    }));
  let first = 0,
    second = 0;
  for (const ballot of ballots) {
    check(
      ballot.study === study && text(ballot.listener) && !seen.has(ballot.listener),
      "Wrong study or repeat listener",
    );
    seen.add(ballot.listener);
    check(Array.isArray(ballot.responses) && unique(ballot.responses.map((v) => v.id)), "Repeated vote");
    for (const v of ballot.responses) {
      const i = results.findIndex((b) => b.id === v.id),
        r = results[i];
      check(r && pairs[i].tracks, "Unknown or unavailable pair");
      const ids = pairs[i].tracks.map((t) => t.recording);
      check(
        Array.isArray(v.order) &&
          v.order.length === 2 &&
          unique(v.order) &&
          v.order.every((id) => ids.includes(id)),
        "Bad recording ID",
      );
      check(
        ["A", "B", "both", "neither"].includes(v.choice) && typeof v.familiar === "boolean",
        "Bad choice or familiarity",
      );
      const arms = v.order.map((id) => ids.indexOf(id));
      check(
        Array.isArray(v.seconds) &&
          v.seconds.length === 2 &&
          v.seconds.every(
            (s, j) => Number.isFinite(s) && s >= 0 && s <= pairs[i].tracks[arms[j]].duration + 1,
          ),
        "Bad exposure",
      );
      const reason = v.familiar
        ? "familiar"
        : v.seconds.some((s) => s < plan.minSeconds)
          ? "short"
          : null;
      if (reason) {
        excluded[reason] = (excluded[reason] || 0) + 1;
        continue;
      }
      for (const [j, arm] of arms.entries()) {
        const issue = v.issues?.[j];
        check(
          ["none", "request", "words", "voice", "sound", "ending", "repetition", "other"].includes(
            issue,
          ),
          "Bad issue",
        );
        r.issues[arm][issue] = (r.issues[arm][issue] || 0) + 1;
        r.heard[arm].push(Math.min(1, v.seconds[j] / pairs[i].tracks[arm].duration));
      }
      if (v.choice === "A" || v.choice === "B") {
        const slot = v.choice === "A" ? 0 : 1;
        r.votes[arms[slot]]++;
        if (slot === 0) first++;
        else second++;
      } else r[v.choice]++;
    }
  }
  const wins = [0, 0],
    genres = new Map();
  let tied = 0,
    missing = 0,
    both = 0,
    neither = 0;
  const calibration = { stable: 0, unstableOrAbstaining: 0, compared: 0, agreed: 0 };
  const preference = [0, 0];
  for (const r of results) {
    const [a, b] = r.votes;
    r.n = a + b + r.both + r.neither;
    both += r.both;
    neither += r.neither;
    const g = genres.get(r.genre) ?? { wins: [0, 0], tied: 0, missing: 0 };
    genres.set(r.genre, g);
    if (r.n < plan.listenerTarget) {
      r.outcome = "underfilled";
      missing++;
      g.missing++;
    } else if (Math.max(a, b) <= r.n / 2) {
      r.outcome = "tie";
      tied++;
      g.tied++;
    } else {
      const w = Number(b > a);
      r.outcome = plan.arms[w];
      wins[w]++;
      g.wins[w]++;
    }
    if (r.n) {
      preference[0] += (a + r.both) / r.n;
      preference[1] += (b + r.both) / r.n;
    }
    if (r.prediction) {
      const [first, second] = r.prediction;
      if (first !== second || first === "abstain") calibration.unstableOrAbstaining++;
      else {
        calibration.stable++;
        if (r.n >= plan.listenerTarget && Math.max(a, b) > r.n / 2) {
          calibration.compared++;
          if (first === r.outcome) calibration.agreed++;
        }
      }
    }
    r.playedFraction = r.heard.map((xs) =>
      xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(3) : null,
    );
    delete r.heard;
  }
  const filled = results.filter((r) => r.n > 0).length;
  const replayShare = preference.map((x) => (filled ? +(x / filled).toFixed(3) : null));
  const atTarget = results.every((r) => r.n === plan.listenerTarget);
  const p = plan.phase === "holdout" && atTarget ? signP(...wins) : null;
  const status = !ballots.length
    ? "NO LISTENER DATA"
    : missing
      ? "INCOMPLETE"
      : plan.phase !== "holdout" || !atTarget
        ? "DESCRIPTIVE ONLY"
        : p === null || p >= 0.05
          ? "INCONCLUSIVE"
          : "PANEL PREFERENCE: " + plan.arms[Number(wins[1] > wins[0])];
  return {
    study,
    status,
    phase: plan.phase,
    arms: plan.arms,
    listeners: seen.size,
    calibration,
    replayShare,
    excluded,
    positionChoices: [first, second],
    both,
    neither,
    wins,
    tied,
    missing,
    pairedSignP: p,
    secondArmDecisiveShare95: p === null ? null : interval(...wins),
    byGenre: Object.fromEntries(genres),
    results,
  };
}
module.exports = { score, validate, signP, interval };
