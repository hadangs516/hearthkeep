/* Hearthkeep — the two engines behind the console.
   1) cooling(): a lumped-capacitance model of a house losing heat, used to
      predict when the indoor temperature reaches a threshold after the heat
      stops. 2) score(): weighted readiness across the audit. */

const ENGINE = (() => {
  function applies(item, profile) {
    if (!item.condition) return true;
    if (item.condition === "always") return true;
    // Audit items use the singular ("infant"); the profile stores the count as "infants".
    const key = { infant: "infants" }[item.condition] || item.condition;
    return Boolean(profile[key]);
  }

  // ---- heat loss ----------------------------------------------------------
  // T(t) = Tout + (T0 - Tout) * exp(-t / tau)
  // tau = effective thermal time constant of the building envelope, in hours.
  function indoorAt(hours, t0, tout, tau) {
    return tout + (t0 - tout) * Math.exp(-hours / tau);
  }

  // Hours until the indoor temperature reaches `target`.
  // Returns Infinity when the house cannot cool that far (target below outdoor).
  function hoursTo(target, t0, tout, tau) {
    if (target <= tout) return Infinity;
    if (t0 <= target) return 0;
    return tau * Math.log((t0 - tout) / (target - tout));
  }

  function cooling(opts) {
    const t0 = opts.indoor ?? 20;
    const tout = opts.outdoor;
    const tau = opts.tau;
    const comfort = hoursTo(16, t0, tout, tau);   // below this, layered clothing is needed
    const cold = hoursTo(10, t0, tout, tau);      // vulnerable people should not stay
    const freeze = hoursTo(0, t0, tout, tau);     // pipes at real risk
    return { comfort, cold, freeze, t0, tout, tau };
  }

  // ---- readiness ----------------------------------------------------------
  function score(profile, checked) {
    const cats = [];
    let total = 0, earned = 0;
    for (const cat of AUDIT) {
      let cw = 0, ce = 0, done = 0, n = 0;
      for (const item of cat.items) {
        if (!applies(item, profile)) continue;
        cw += item.w;
        n += 1;
        if (checked[item.id]) { ce += item.w; done += 1; }
      }
      if (!cw) continue;
      const ratio = ce / cw;
      cats.push({ id: cat.id, label: cat.label, ratio, done, n, weight: cat.weight });
      total += cat.weight;
      earned += cat.weight * ratio;
    }
    const pct = total ? Math.round((earned / total) * 100) : 0;
    const weakest = cats.slice().sort((a, b) => a.ratio - b.ratio)[0] || null;
    return { pct, cats, weakest };
  }

  function fmtHours(h) {
    if (!isFinite(h)) return "—";
    if (h < 1) return `${Math.round(h * 60)} min`;
    if (h < 48) return `${h.toFixed(1).replace(/\.0$/, "")} h`;
    return `${Math.round(h / 24)} days`;
  }

  return { cooling, hoursTo, indoorAt, score, fmtHours, applies };
})();
