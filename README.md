# A pelican riding a bicycle

A hand-built vector illustration of an American white pelican pedalling a vintage
red bicycle along a golden-hour coast road — the one prompt every LLM is judged on,
taken as far as it can go.

![pelican on a bicycle](pelican-on-a-bicycle.svg)

## What's here

| file | what it is |
|---|---|
| `index.html` | the interactive scene: animated ride (wheels, crank, legs, bobbing, wing, sea shimmer, clouds, gulls, scrolling road), speed slider, pause, **Flap!** (a real extended-wing beat + feather burst), click the **beak** for a fish, Save SVG |
| `pelican-on-a-bicycle.svg` | the same illustration as one static standalone SVG (1200×900, no script) |
| `hivesrc/pelican.svg` | the bird: S-curve neck, gular pouch, folded wing with dark primaries, hand gripping the bar, webbed feet on the pedals, plus a hidden extended-wing layer for the Flap beat |
| `hivesrc/bicycle.svg` | the bike: diamond frame, chrome lugs, 32-spoke wheels, drivetrain, spring saddle, basket, cables |
| `hivesrc/environment.svg` | sky gradient, sun, shimmering sea, headland with lighthouse, road, scrolling verge and tufts |
| `hivesrc/shell.html` | page shell, all CSS keyframes, controls, fish gag |
| `tools/build.mjs` | stitches the parts into `index.html` + `pelican-on-a-bicycle.svg`; `--check` verifies contract ids and duplicates |
| `tools/shot.sh` | headless-Chrome screenshot helper used for visual checks |
| `hivesrc/CONTRACT.md` | the geometry/palette contract every part is built against |

## Build

```sh
node tools/build.mjs      # regenerate index.html and pelican-on-a-bicycle.svg
node tools/build.mjs --check
```

Open `index.html` in a browser (double-click; no server needed). Everything is inline,
no external assets, no JS dependencies.

## Interaction

- **Ride / Pause** (or `R`) toggles the CSS animations. Speed slider scales every
  animation duration through a single `--speed` custom property (0× parks the bike).
- **Flap!** (or `F`) — the folded wing is swapped for an extended wing layer that beats
  about the shoulder, with a burst of feathers.
- **Click the beak** — the pouch opens and a fish flops out and back.
- **Save SVG** — downloads the static vector file.
- `prefers-reduced-motion` stops everything.

## How it was made

Queen + bees: a fixed contract of coordinates (`CONTRACT.md`) let four agents draw the
pelican, the bicycle, the environment and the page shell independently; the queen
merged them, rebuilt the Flap beat as a two-layer wing, made the road scroll seamless,
and made the legs and the crank keep time.
