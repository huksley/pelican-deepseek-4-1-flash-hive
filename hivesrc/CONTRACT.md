# Contract — "A pelican riding a bicycle"

Everyone builds a piece of ONE vector illustration. The parts must fit together
pixel-perfectly, so the geometry below is fixed. Work in the shared coordinate
system of the final SVG (`viewBox="0 0 1200 900"`). Ground line is `y = 760`.

## Files (ownership)

| file | owner | role |
|---|---|---|
| `hivesrc/pelican.svg` | pelican bee | `<g id="pelican">…</g>` — the bird |
| `hivesrc/bicycle.svg` | bicycle bee | `<g id="bicycle">…</g>` — the bike |
| `hivesrc/environment.svg` | environment bee | `<g id="environment">…</g>` — sky, sea, sun, clouds, road, foreground |
| `hivesrc/shell.html` | shell bee | page shell, animation CSS, controls, click-to-flap; `tools/build.mjs` renders `index.html` and `pelican-on-a-bicycle.svg` from the three parts |

Each part file is **only** a single `<g …>…</g>` element (no `<svg>` wrapper, no `<defs>`
at top level — put any gradients/filters inside your `<g>`; prefix ids with your part
name to avoid collisions). Static SVG 1.1 only (no JS, no external refs). All art must
render fully in Chrome.

## The rider (fixed anchors the parts must meet)

The bird faces **right**. Wheels sit on the ground line `y = 760`.

Bicycle contact points:
- **Rear wheel** centre `(400, 660)`, **front wheel** centre `(800, 660)`, radius `100` (tyre outer 100).
- **Bottom bracket** (crank axle) `(575, 660)`, chainring radius `34`, crank arm length `62`.
- **Seat / saddle** top at `(505, 505)` — saddle nose at x≈560, saddle back at x≈450.
- **Handlebar** grips at `(735, 425)` — brake hoods/crossbar near `(740, 420)`.
- **Pedals**: crank 170° phase. Near-side pedal (at the rider's right/viewer-facing side) centre `(571, 586)` at t=0, rotates clockwise around `(575, 660)` with radius 62. Far-side pedal is 180° opposite. Pedal platform is 46 wide × 10 tall.

Pelican contact points (bird sits on saddle, leans forward):
- **Body** ellipsoid centre `(500, 440)`, length ≈ 300 (tail at `(340, 410)`, chest front at `(640, 400)`), height ≈ 170.
- **Neck** rises from chest `(630, 380)` in an S-curve to head centre `(720, 250)`.
- **Head** centre `(720, 250)`, radius ≈ 45. Eye at `(735, 240)`.
- **Beak / pouch**: from `(755, 255)` pointing forward-right and slightly down to the tip at `(905, 300)`; the gular pouch hangs from the lower mandible down to about `y = 350` at x≈820.
- **Wing** (the viewer-facing one) folds along the body from shoulder `(560, 390)` back to tip `(400, 430)`; primary feathers droop onto the saddle back. It also reaches forward: a wing "hand" grips the handlebar at `(735, 425)` — draw the leading edge of the wing from the shoulder to the grip so the bird visibly holds the bars.
- **Legs**: two feathered thighs from belly `(530, 500)` to knee `(600, 560)`; orange webbed feet. Near-side foot rests on / pushes the near pedal `(571, 586)`; far-side leg (darker) reaches the far pedal (opposite side of the crank). Legs should be drawn as stroke paths with hip/knee/ankle joints so they can be animated (see below).
- **Tail** short fan at `(350, 415)`.

## Animation hooks (the shell animates these with CSS)

Mark moving groups with these ids (inside your part) so the shell can drive them:
- bicycle: `id="bike-wheels"` (group of both wheels) — spins; `id="bike-crank"` (crank arms + pedals + chainring) — rotates about `(575,660)`; `id="bike-chain"`.
- pelican: `id="pel-bob"` (whole body/neck/head group that bobs on the saddle), `id="pel-wing"` (the viewer-facing wing, pivots at the shoulder `(560,390)`), `id="pel-head"` (head+beak, pivots at neck top), `id="pel-leg-near"`, `id="pel-leg-far"`, `id="pel-eye"`.
- environment: `id="env-clouds"`, `id="env-sun"`, `id="env-scroll"` (road stripes / foreground that scrolls), `id="env-gulls"`.
Use `transform-box: fill-box; transform-origin: center;`-safe structure or set explicit `style="transform-origin:560px 390px"` in the shell CSS — that is shell bee's job; you only supply the ids and a sensible geometric centre.

## Palette (cohesive, late-afternoon seaside)

- sky top `#1e4f8f` → horizon `#ffb877` (warm gradient), sun `#fff1c9`/`#ffd166`
- sea `#1b6f8a` → `#0d3b4f`, highlights `#7fdbee`
- road `#4a4a55`, kerb/foreground `#2f2f38`, road stripes `#f4e7c5`
- pelican: plumage white `#f7f4ec`, warm shadow `#d9d2c3`, deep shadow `#a89f8e`; wing primaries near-black `#2b2b33`; beak/pouch `#f6a623` → `#e8772e`, pouch membrane `#ffc46b`; eye `#111`, eye-ring `#ff9d3c`; legs/feet `#f28c28`
- bicycle frame `#c0392b` (deep red) with chrome `#cfd6dd` / `#8a96a3`, tyres `#1c1c20`, spokes `#e6e9ee`, saddle/bar tape `#5a3a2a`, chain `#9aa3ab`

## Checks

`node tools/build.mjs` must succeed and `tools/shot.sh <file> out.png 1200x900` must produce a
PNG you then LOOK AT with `view_image` and critique honestly. (Shell bee writes `tools/build.mjs`;
before it exists, preview your own part with a throwaway HTML file in `$TMPDIR`.)
