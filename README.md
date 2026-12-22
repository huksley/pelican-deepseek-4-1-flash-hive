# A pelican riding a bicycle — the animated web app

A hand-built vector illustration of an American white pelican pedalling a vintage red bicycle
along a golden-hour coast road, as a small interactive web app: no frameworks, no dependencies,
one page.

![pelican on a bicycle](pelican-on-a-bicycle.svg)

## Run it

```sh
npm start            # -> http://localhost:8080/  (or: node tools/serve.mjs 44913)
npm run build        # regenerate index.html + pelican-on-a-bicycle.svg
npm run check        # build + verify the contract ids
npm test             # behavioural smoke test in headless Chrome (needs $CHROME)
```

`index.html` is self-contained — double-click it from disk or serve it; either way works.
Everything is inline (SVG, CSS, JS); the only runtime files are `index.html` itself.

## What it does

- **Ride / Pause** (`R`) — the pelican pedals: wheels spin, the crank turns, the legs follow
  the pedals (two-bone IK re-solved every crank angle, soles flat on the platforms), the body
  bobs, the wing breathes, the sea shimmers, clouds drift, gulls glide, road + verge scroll.
- **Speed** — the slider (or ← →) 0–3×; the bike eases in and leans into the wind as it speeds up.
- **HUD** (over the scene): distance · best (saved in `localStorage`) · speed in km/h · fish eaten.
- **Fish** — they hop out of the sea and arc across the road; ride into one and the pelican
  snaps it out of the air (the beak-and-pouch bite, the fish streaks into the pouch, the count bumps).
- **Flap!** (`F`) — one full wing beat: the folded wing swaps for an extended wing layer that
  lifts and beats, with a burst of feathers and spray.
- **Bell** (`B`) — the cockpit bell rings and wobbles, the bar knocks, a toast says so.
- **Click the beak** — the pouch opens and a fish flops out (the original easter egg).
- **Save SVG** — downloads the static vector file (`pelican-on-a-bicycle.svg`).
- `prefers-reduced-motion` stops everything; the page stays readable.

## Files

| file | what it is |
|---|---|
| `index.html` | the built app (generated — do not edit by hand) |
| `pelican-on-a-bicycle.svg` | the illustration as one static standalone SVG (1200×900, no script) |
| `src/app.js` | the app layer: game loop, lean, fish, HUD, bell/bite feedback, keyboard |
| `src/app.css` | the app layer's styles (HUD, fish, feedback animations) |
| `hivesrc/shell.html` | page shell, all illustration CSS keyframes, leg solver, controls, fish gag |
| `hivesrc/pelican.svg` | the bird (S-curve neck, gular pouch, folded wing, hand on the bar, webbed feet, hidden extended-wing layer) |
| `hivesrc/bicycle.svg` | the bike (diamond frame, chrome lugs, 32-spoke wheels, drivetrain, spring saddle, basket, cables, bell) |
| `hivesrc/environment.svg` | sky, sun, sea, headland + lighthouse, road, scrolling verge |
| `hivesrc/CONTRACT.md` | the geometry/palette contract every part is built against |
| `tools/build.mjs` | stitches parts + shell + app into `index.html` and the static SVG; `--check` verifies ids |
| `tools/serve.mjs` | tiny zero-dependency static server for `npm start` |
| `tools/shot.sh` | headless-Chrome screenshot helper used for visual checks |
| `tools/smoke.mjs` | behavioural smoke test: drives Ride / slider-0 / R / F (one beat) / Flap / Bell / fish catch in headless Chrome and asserts on the DOM |

## How it was made

Queen + bees: a fixed contract of coordinates (`hivesrc/CONTRACT.md`) let four agents draw the
pelican, the bicycle, the environment and the page shell independently; the queen merged them,
rebuilt the Flap beat as a two-layer wing, made the road scroll seamless, built the telescoping
leg rig, then added the app layer (`src/`) on top.
