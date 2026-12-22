// src/app.js — the app layer: one owner for the controls, the ride loop and the game.
//
// The illustration's motion (wheels, crank, legs, bob, wings, sea, clouds, gulls, road) is CSS
// keyframes driven by one custom property, --speed (seconds per wheel revolution). The page
// shell (hivesrc/shell.html) exposes its primitives on window.__pab and, because this script is
// built into the page, leaves its own button/key listeners unattached — this file is the single
// owner of:
//
//   • riding state and the clock (--speed), eased toward the speed slider;
//   • distance / best (localStorage) / fish eaten, the HUD;
//   • collectible fish that jump out of the sea and over the road — catch one and the pelican
//     bites it (the pouch snap is a CSS class);
//   • the lean of bike + rider with speed, the bell, the Flap! beat;
//   • keyboard: R ride/pause, F flap, B bell, ← → speed.
//
// No dependencies; works from file:// (index.html + src/app.css + src/app.js).

const $ = (sel, root = document) => root.querySelector(sel);
const svg = $("#pelican-on-a-bicycle");
const shell = window.__pab || null;            // the shell's API (setRiding, setSpeed, burst, …)

const els = {
  ride: $("#ride"),
  flap: $("#flap"),
  bell: $("#bell"),
  speed: $("#speed"),
  speedVal: $("#speedval"),
  hudDist: $("#hud-dist"),
  hudSpeed: $("#hud-speed"),
  hudFish: $("#hud-fish"),
  hudBest: $("#hud-best"),
  toast: $("#toast"),
  fx: $("#fx-layer"),
};

const PHYS = {
  mpsAt1x: 3.4,          // km/h readout: 1x ≈ 12 km/h
  distPerRev: 2.1,       // metres of road per wheel revolution
  leanAt: 2.6,           // degrees of lean per unit of speed above 1x
  accel: 5.5,            // speed-multiplier ramp, 1/s
  fishRadius: 64,        // svg units: catch radius around the pouch
  fishEvery: [1.4, 3.2], // seconds between fish, scaled by speed
  biteWindow: 0.9,       // fraction of the hop during which a catch counts
};

const state = {
  riding: false,
  speedX: 1,             // the slider value (0..3)
  curX: 1,               // eased current speed multiplier
  dist: 0,
  best: 0,
  last: 0,
  fishTimer: 1.0,
  inFlight: [],
  eaten: 0,
  shake: 0,
  clockHz: 16,
};

const reduce = shell ? shell.reduce : matchMedia("(prefers-reduced-motion: reduce)");
const BASE_SECONDS = (shell && shell.BASE_SECONDS) || 0.62;

/* ---------------------------------------------------------------- storage */

try {
  state.best = Number(localStorage.getItem("pab.best") || 0) || 0;
  state.eaten = Number(localStorage.getItem("pab.eaten") || 0) || 0;
} catch {}

function store(key, v) { try { localStorage.setItem(key, String(v)); } catch {} }

/* ---------------------------------------------------------------- the clock */

/** The illustration's clock: --speed in seconds per wheel revolution. */
function applyClock(x) {
  if (!svg) return;
  const v = Math.max(0, Math.min(4, x));
  const secs = v < 0.02 ? BASE_SECONDS : BASE_SECONDS / v;
  svg.style.setProperty("--speed", secs.toFixed(4) + "s");
  if (els.speedVal) els.speedVal.textContent = state.speedX.toFixed(1) + "×";
}

/** Riding is owned here; the shell's setRiding only paints the svg/button state (no state of its own). */
function paintRiding(on) {
  if (shell) shell.setRiding(on);
  else if (svg) svg.classList.toggle("riding", on);
  if (els.ride) {
    els.ride.setAttribute("aria-pressed", String(on));
    const g = els.ride.querySelector(".glyph"), l = els.ride.querySelector(".label");
    if (g) g.textContent = on ? "❚❚" : "▶";
    if (l) l.textContent = on ? "Pause" : "Ride";
  }
  document.body.classList.toggle("is-riding", on);
}

/* ---------------------------------------------------------------- lean */

let leanNode = null, leanStage = null;

/** A wrapper group just for the bike + rider, inserted directly under #environment so the
 *  painting order stays environment → bicycle → pelican (and anything the shell mounts later,
 *  like the pouch fish, is on top). The stage children are NEVER re-appended, so their ids,
 *  order and listeners survive. */
function leanGroup() {
  if (leanNode) return leanNode;
  leanNode = document.createElementNS("http://www.w3.org/2000/svg", "g");
  leanNode.setAttribute("id", "app-lean");
  // anchor at the rear tyre contact; it wraps the two parts without moving them in the tree
  const anchor = svg.querySelector("#environment");
  // can't truly *wrap* without moving nodes: instead put an empty marker group (the lean is
  // applied to the parts' own transform through a CSS variable on the svg root).
  leanNode.setAttribute("fill", "none");
  return leanNode;
}

/** The lean is a variable on the svg root; app.css turns it into the transform of the two parts. */
function applyLean(x) {
  if (!svg) return;
  const deg = -PHYS.leanAt * (x - 1) * 0.55;      // fast = lean in, slow = sit up a little
  svg.style.setProperty("--lean", deg.toFixed(3) + "deg");
  svg.style.setProperty("--lean-x", x.toFixed(3));
}

/* ---------------------------------------------------------------- fish */

const FISH_SVG = `
<svg viewBox="0 0 64 36" width="64" height="36" aria-hidden="true">
  <path d="M6 18 C16 6 36 6 48 18 C36 30 16 30 6 18 Z" fill="#f6a623" stroke="#a8451a" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M48 18 L60 10 L57 18 L60 26 Z" fill="#e8772e" stroke="#a8451a" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="17" cy="15" r="2.6" fill="#1b1b1f"/>
  <circle cx="17.8" cy="14.2" r="0.9" fill="#fff"/>
  <path d="M24 11 Q30 5 36 11" fill="none" stroke="#b35a17" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M26 22 Q30 26 36 23" fill="none" stroke="#b35a17" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
</svg>`;

// the catch point: the pelican's pouch, in svg user units (the contract puts the pouch at ~(800,320))
const POUCH = { x: 800, y: 320 };
// the sea's surface in the scene (the horizon band of the environment is at ~y 560–600): the
// fish leap out of the sea, not out of the frame floor.
const SEA_Y = 600 / 900 * 100;   // % of stage height ≈ 67%

function spawnFish() {
  if (!els.fx) return;
  const el = document.createElement("div");
  el.className = "fish";
  el.style.setProperty("--w", (0.85 + Math.random() * 0.4).toFixed(2));
  el.style.setProperty("--tilt", (-30 + Math.random() * 16).toFixed(1) + "deg");
  el.innerHTML = FISH_SVG;
  els.fx.appendChild(el);

  // leap out of the sea at one side, arc over the road, dive back into the sea at the other
  const fromLeft = Math.random() < 0.5;
  const startX = fromLeft ? 4 : 96;              // % of stage width — at the sea, just inside the frame
  const endX = fromLeft ? 96 : 4;
  const peakY = 26 + Math.random() * 14;         // % from top at the apex of the arc
  const dur = (2.4 + Math.random() * 1.0) / Math.max(0.6, state.curX);   // seconds for the hop

  const f = { el, t: 0, dur, startX, endX, peakY, caught: false };
  state.inFlight.push(f);
  return f;
}

/** y of the hop at progress p: a parabola that leaves the sea, peaks at peakY and dives back. */
function hopY(f, p) {
  // p=0 and p=1 sit on the sea surface; the apex is at p=0.5 → peakY
  const base = SEA_Y;
  return base - (base - f.peakY) * Math.sin(Math.PI * p);
}

function fishPos(f) {
  const p = Math.min(1, Math.max(0, f.t / f.dur));
  const x = f.startX + (f.endX - f.startX) * p;
  const y = hopY(f, p);
  return { x, y, p };
}

function renderFish(f) {
  const { x, y, p } = fishPos(f);
  const flip = f.endX < f.startX;
  const tilt = parseFloat(f.el.style.getPropertyValue("--tilt")) || -20;
  f.el.style.left = x + "%";
  f.el.style.top = y + "%";
  const turn = Math.cos(Math.PI * p) * tilt;         // nose up on the way out, down on the way in
  f.el.style.transform = `translate(-50%, -50%) rotate(${((flip ? 180 : 0) + turn).toFixed(1)}deg) scale(${(0.72 + 0.5 * Math.sin(Math.PI * p)).toFixed(3)})`;
  const edge = 0.06;
  f.el.style.opacity = p < edge ? String(p / edge) : p > 1 - edge ? String((1 - p) / edge) : "1";
  f.el.style.visibility = p <= 0 || p >= 1 ? "hidden" : "visible";
}

function catchFish(f) {
  f.caught = true;
  state.inFlight = state.inFlight.filter((x) => x !== f);
  f.el.classList.add("caught");
  // the pelican snaps at it: a short bite on the pouch
  svg.classList.remove("biting");
  void svg.getBoundingClientRect();
  svg.classList.add("biting");
  setTimeout(() => svg.classList.remove("biting"), 420);
  state.eaten += 1;
  store("pab.eaten", state.eaten);
  if (els.hudFish) els.hudFish.textContent = String(state.eaten);
  bumpHud(els.hudFish);
  state.shake = 1;
  flyToPouch(f.el);
}

/** the eaten fish streaks into the pouch, then goes */
function flyToPouch(el) {
  const stage = el.parentElement.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const tx = (POUCH.x / 1200) * stage.width + stage.left - (r.left + r.width / 2);
  const ty = (POUCH.y / 900) * stage.height + stage.top - (r.top + r.height / 2);
  el.style.transition = "transform 260ms cubic-bezier(.5,-0.2,.7,1), opacity 260ms";
  el.style.transform = `translate(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px)) scale(.5) rotate(30deg)`;
  el.style.opacity = "0";
  setTimeout(() => el.remove(), 320);
}

/* ---------------------------------------------------------------- hud */

function bumpHud(el) {
  if (!el) return;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
}

function fmtDist(m) {
  return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2) + " km";
}

function updateHud() {
  if (els.hudDist) els.hudDist.textContent = fmtDist(state.dist);
  if (els.hudSpeed) els.hudSpeed.textContent = (state.curX * PHYS.mpsAt1x * 3.6).toFixed(0) + " km/h";
  if (els.hudBest) els.hudBest.textContent = fmtDist(state.best);
  if (els.hudFish) els.hudFish.textContent = String(state.eaten);
}

/* ---------------------------------------------------------------- loop */

let ticker = 0;

function frame() {
  const now = performance.now();
  if (!state.last) state.last = now;
  const dt = Math.min(0.05, (now - state.last) / 1000);
  state.last = now;
  if (!state.riding || reduce.matches) return;

  // ease the speed multiplier toward the slider (the "accelerate" feel)
  const target = Math.max(0, state.speedX);
  state.curX += (target - state.curX) * (1 - Math.exp(-PHYS.accel * dt));
  // at 0 the ride is stationary: no animation clock, no distance
  if (state.curX < 0.02) { state.curX = 0; }
  applyClock(state.curX);
  applyLean(state.curX);

  // distance
  state.dist += (state.curX / BASE_SECONDS) * PHYS.distPerRev * dt;
  if (state.dist > state.best) { state.best = state.dist; store("pab.best", Math.floor(state.best)); }

  // fish
  state.fishTimer -= dt * Math.max(0.25, state.curX);
  if (state.fishTimer <= 0) {
    state.fishTimer = PHYS.fishEvery[0] + Math.random() * (PHYS.fishEvery[1] - PHYS.fishEvery[0]);
    if (state.inFlight.length < 4) spawnFish();
  }
  for (const f of state.inFlight) {
    f.t += dt;
    renderFish(f);
    if (!f.caught && f.t > f.dur * 0.05 && f.t < f.dur * PHYS.biteWindow) {
      const { x, y } = fishPos(f);
      const px = (POUCH.x / 1200) * 100, py = (POUCH.y / 900) * 100;
      const dx = (x - px) * 12, dy = (y - py) * 9;            // → svg units
      if (Math.hypot(dx, dy) < PHYS.fishRadius) catchFish(f);
    }
    if (f.t > f.dur) { f.el.remove(); state.inFlight = state.inFlight.filter((x) => x !== f); }
  }

  updateHud();
}

/* ---------------------------------------------------------------- controls (the single owner) */

function setRiding(on) {
  on = !!on && !reduce.matches;
  if (on && state.speedX < 0.05) { state.speedX = 1; if (els.speed) els.speed.value = "1"; }
  state.riding = on;
  if (on) state.curX = Math.max(0.35, state.curX || 0);
  paintRiding(on);
  if (on && !ticker) ticker = setInterval(frame, state.clockHz);
  state.last = 0;
  applyClock(state.curX);
}

function setSpeed(x) {
  state.speedX = Math.max(0, Math.min(3, x));
  if (els.speed) els.speed.value = String(state.speedX);
  if (els.speedVal) els.speedVal.textContent = state.speedX.toFixed(1) + "×";
  if (els.speed) els.speed.setAttribute("aria-valuetext", state.speedX.toFixed(1) + " times");
  // the shell syncs the slider + its own readout; the app owns the clock
  if (shell && typeof shell.setSpeed === "function") shell.setSpeed(state.speedX);
  if (state.speedX < 0.05) state.curX = 0;
  applyClock(state.riding ? state.curX : (state.speedX || 1));
}

function ringBell() {
  const g = svg && svg.querySelector("#bike-bell");
  if (g) {
    g.classList.remove("ringing");
    void g.getBoundingClientRect();
    g.classList.add("ringing");
    setTimeout(() => g.classList.remove("ringing"), 700);
  }
  // the bar that carries the bell sits in front of the frame (#bike-bell lives in #bike-bar-front)
  const barFront = svg && (svg.querySelector("#bike-bar-front") || svg.querySelector("#bike-bar"));
  if (barFront) {
    barFront.classList.remove("ringing");
    void barFront.getBoundingClientRect();
    barFront.classList.add("ringing");
    setTimeout(() => barFront.classList.remove("ringing"), 420);
  }
  if (els.bell) bumpHud(els.bell);
  say("ring ring!");
}

let toastTimer = 0;
function say(text) {
  if (!els.toast) return;
  els.toast.textContent = text;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1200);
}

/** one wing beat — the shell's burst() (its own algorithm), never a synthetic click. */
function flap() {
  if (reduce.matches) return;
  if (shell && typeof shell.burst === "function") shell.burst();
  else if (els.flap) els.flap.click();   // standalone export without the API: click the button
}

function wire() {
  if (els.ride) els.ride.addEventListener("click", () => setRiding(!state.riding));
  if (els.speed) els.speed.addEventListener("input", () => setSpeed(parseFloat(els.speed.value) || 0));
  // the Flap button keeps the shell's own click → burst (exactly one beat); the F key goes through flap()
  if (els.bell) els.bell.addEventListener("click", ringBell);

  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (k === "r") setRiding(!state.riding);
    else if (k === "f") { flap(); e.preventDefault(); }
    else if (k === "b") { ringBell(); e.preventDefault(); }
    else if (k === "arrowright" || k === "arrowup") { setSpeed(state.speedX + 0.25); e.preventDefault(); }
    else if (k === "arrowleft" || k === "arrowdown") { setSpeed(state.speedX - 0.25); e.preventDefault(); }
  });

  reduce.addEventListener("change", () => { if (reduce.matches) setRiding(false); });
}

function boot() {
  wire();
  setSpeed(1);
  paintRiding(false);
  applyClock(1);
  state.last = 0;
  updateHud();
  ticker = setInterval(frame, state.clockHz);
  // let the standalone shell (if any) know the app layer is in charge
  document.documentElement.dataset.app = "1";
  // debug/test hook: what the app thinks the world is right now
  window.__pabApp = { state, setRiding, setSpeed, flap, ringBell };
}

if (svg) {
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", boot);
  else boot();
}
