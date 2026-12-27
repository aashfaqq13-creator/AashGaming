// Shared rules for "Can I run it?". Used by the checker in the browser and by the
// game pages when the site is built, so both always give the same answer.
globalThis.AGSpec = {
  brand: n => /GeForce/.test(n) ? 'nvidia' : /Radeon|^AMD/.test(n) ? 'amd' : /^Intel/.test(n) ? 'intel' : '',
  // Cards with ray tracing hardware (a few games refuse to start without it)
  hasRt: n => /RTX|Radeon RX [679]\d{3}|Arc|680M|780M/.test(n),
  // The score needed: compare with the listed parts of the same brand when there are any,
  // otherwise with the lowest listed part. parts: [{name, score}]
  bar(parts, brand) {
    const same = parts.filter(p => this.brand(p.name) === brand);
    const use = same.length ? same : parts;
    return use.length ? Math.min(...use.map(p => p.score)) : null;
  },
};
