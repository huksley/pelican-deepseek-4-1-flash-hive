// compute exact external tangents of chainring R=34 at (575,660) and cog r=14 at (400,656),
// with the chain wrapping the rear cog (right side, far from ring) and the front of the ring.
const R = 34, r = 14, C1 = [575, 660], C0 = [400, 656];
function tangents(C1, R, C0, r) {
  // tangent lines touching both circles on the same side. n = unit normal; n.(C1-C0) = R - r
  const d = [C1[0] - C0[0], C1[1] - C0[1]]; const L = Math.hypot(...d); const k = (R - r) / L;
  // n = k*u +- sqrt(1-k^2)*perp(u)
  const u = [d[0] / L, d[1] / L], p = [-u[1], u[0]];
  const t = Math.sqrt(1 - k * k);
  return [[k * u[0] + t * p[0], k * u[1] + t * p[1]], [k * u[0] - t * p[0], k * u[1] - t * p[1]]];
}
const ns = tangents(C1, R, C0, r);
for (const n of ns) {
  const A1 = [C1[0] + R * n[0], C1[1] + R * n[1]]; const A0 = [C0[0] + r * n[0], C0[1] + r * n[1]];
  console.log("n", n.map(v => v.toFixed(4)), "on ring", A1.map(v => v.toFixed(2)), "on cog", A0.map(v => v.toFixed(2)));
}
