// chain geometry analysis. The chain path currently:
// M401.28 669.94 L578.11 693.86 A34 34 0 0 1 570.34 693.68 L398.08 669.87 A14 14 0 1 1 401.28 669.94 Z
// The lower run is the tangent (401.28,669.94)-(578.11,693.86). The top tangent (579.66,626.32)->(401.92,642.13) is MISSING.
// Chainring R=34 at (575,660); cog r=14 at (400,656).
const C1 = [575, 660], C0 = [400, 656], R = 34, r = 14;
function tangents() {
  const d = [C1[0] - C0[0], C1[1] - C0[1]]; const L = Math.hypot(...d); const k = (R - r) / L;
  const u = [d[0] / L, d[1] / L], p = [-u[1], u[0]]; const t = Math.sqrt(1 - k * k);
  return [[k * u[0] + t * p[0], k * u[1] + t * p[1]], [k * u[0] - t * p[0], k * u[1] - t * p[1]]];
}
const ns = tangents();
for (const n of ns) {
  const A1 = [C1[0] + R * n[0], C1[1] + R * n[1]], A0 = [C0[0] + r * n[0], C0[1] + r * n[1]];
  console.log("normal", n[1] > 0 ? "lower" : "upper", "ring", A1.map(v => v.toFixed(2)), "cog", A0.map(v => v.toFixed(2)));
}
// Proper closed chain: upper run cog->ring, arc around the front (right) of the ring from upper to lower tangent,
// lower run ring->cog, arc around the back (left) of the cog from lower tangent to upper tangent.
const up = ns.find(n => n[1] < 0), lo = ns.find(n => n[1] > 0);
const U0 = [C0[0] + r * up[0], C0[1] + r * up[1]], U1 = [C1[0] + R * up[0], C1[1] + R * up[1]];
const L1 = [C1[0] + R * lo[0], C1[1] + R * lo[1]], L0 = [C0[0] + r * lo[0], C0[1] + r * lo[1]];
const f = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
console.log(`M${f(U0)} L${f(U1)} A${R} ${R} 0 0 1 ${f(L1)} L${f(L0)} A${r} ${r} 0 0 1 ${f(U0)} Z`);
// arc sweep flags: ring front arc from upper tangent to lower tangent goes clockwise (sweep=1) if going right side;
// cog back arc from lower tangent to upper tangent, around the left, clockwise as seen => sweep=1.
// lengths
const per = 2 * Math.sqrt(175 * 175 - 20 * 20);
console.log("tangent run length", per.toFixed(1));
