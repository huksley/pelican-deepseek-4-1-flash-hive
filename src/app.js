// src/app.js — the game loop that turns the illustration into a little ride.
//
// The illustration's own motion (wheels, crank, pedalling legs, bobbing, wings, sea, clouds,
// gulls, scrolling road) is pure CSS keyframes driven by one custom property, --speed
// (seconds per wheel revolution). This module adds the app layer on top:
//
//   • a requestAnimationFrame loop that keeps distance / speed / time, and eases the ride in
//     and out (the bike leans forward as you speed up, the pelican leans into the wind);
//   • collectible fish that hop out of the sea and arc over the road: ride into one and the
//     pelican snaffles it (the beak-and-pouch bite is a CSS class, the counter is the HUD);
//   • a small HUD: distance, speed, fish eaten, and a best-distance record in localStorage;
//   • keyboard: R ride/pause, F flap, B bell, arrows to pedal harder/softer, 1–3 preset speeds.
//
// Everything here is dependency-free and works from a file:// URL too (only index.html +
// this file + app.css are needed; the SVG is inline in index.html).

const $ = (sel, root = document) => root.querySelector(sel);
const svg = $("#pelican-on-a-bicycle");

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
  // world "metres" per second at speed 1x: one wheel revolution ≈ 2.1 m of road.
  mpsAt1x: 3.4,
  distPerRev: 2.1,
  cadence: 1.0,
  // how hard the lean grows with speed, and how fast it eases
  leanAt: 2.6,          // degrees of frame/rider lean at 1x
  leanEase: 3.2,        // 1/s
  accel: 5.5,           // speed multiplier ramp (per second)
  fishRadius: 46,       // svg units: catch radius
  fishEvery: [1.4, 3.2],// seconds between fish (random, scaled by speed)
};

const state = {
  riding: false,
  speedX: 1,            // the slider value (0..3)
  curX: 0,              // eased current speed multiplier
  dist: 0,
  best: 0,
  t0: 0,
  last: 0,
  fishTimer: 1.2,
  inFlight: [],          // active fish in flight
  eaten: 0,              // fish eaten this session
  shake: 0,
  bell: 0,
};

let reduce = matchMedia("(prefers-reduced-motion: reduce)");
const BASE_SECONDS = 0.62;

/* ---------------------------------------------------------------- storage */

try { state.best = Number(localStorage.getItem("pab.best") || 0) || 0; } catch {}

function saveBest() {
  if (state.dist > state.best) {
    state.best = state.dist;
    try { localStorage.setItem("pab.best", String(Math.floor(state.best))); } catch {}
  }
}

/* ---------------------------------------------------------------- the illustration's clock */

/** Apply the current eased speed multiplier to the CSS animations (--speed in seconds). */
function applyClock(x) {
  if (!svg) return;
  const v = Math.max(0, Math.min(4, x));
  const secs = v < 0.02 ? BASE_SECONDS : BASE_SECONDS / v;
  svg.style.setProperty("--speed", secs.toFixed(4) + "s");
  if (els.speedVal) els.speedVal.textContent = state.speedX.toFixed(1) + "×";
}

function applyRiding(on) {
  if (!svg) return;
  svg.classList.toggle("riding", on);
  if (els.ride) {
    els.ride.setAttribute("aria-pressed", String(on));
    const g = els.ride.querySelector(".glyph"), l = els.ride.querySelector(".label");
    if (g) g.textContent = on ? "❚❚" : "▶";
    if (l) l.textContent = on ? "Pause" : "Ride";
  }
  document.body.classList.toggle("is-riding", on);
}

/* ---------------------------------------------------------------- lean */

/** The whole bike + rider tilts forward (rotate about the rear tyre contact) with speed. */
let leanNode = null;
function applyLean(x) {
  if (!svg) return;
  if (!leanNode) {
    // a wrapper group we create once, around the three parts — the SVG root stays untouched
    leanNode = svg.querySelector("#app-lean");
    if (!leanNode) {
      leanNode = document.createElementNS("http://www.w3.org/2000/svg", "g");
      leanNode.setAttribute("id", "app-lean");
      const parts = ["environment", "bicycle", "pelican"].map((id) => svg.querySelector("#" + id)).filter(Boolean);
      // the lean belongs to the RIDER and the bike, not the horizon: move bicycle + pelican only
      for (const p of parts.slice(1)) leanNode.appendChild(p);
      svg.appendChild(leanNode);
    }
  }
  const deg = -PHYS.leanAt * (x - 1) * 0.55;     // fast = lean in, slow = sit up a little
  leanNode.style.transformOrigin = "400px 760px"; // rear tyre contact patch
  leanNode.style.transform = `rotate(${deg.toFixed(3)}deg)`;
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

// the catch point: the pelican's pouch, in svg user units
const POUCH = { x: 800, y: 320 };

function spawnFish() {
  if (!els.fx) return;
  const el = document.createElement("div");
  el.className = "fish";
  // each hop is a little different: mirror, tilt and size the fish
  el.style.setProperty("--w", (0.85 + Math.random() * 0.4).toFixed(2));
  el.style.setProperty("--tilt", (-28 + Math.random() * 18).toFixed(1) + "deg");
  el.innerHTML = FISH_SVG;
  els.fx.appendChild(el);

  // hop out of the sea (left of the road), arc across the road, dip back into the sea
  const fromLeft = Math.random() < 0.5;
  const startX = fromLeft ? -12 : 112;           // % of stage width — fully off-stage at the ends
  const endX = fromLeft ? 112 : -12;
  const peakY = 30 + Math.random() * 14;         // % from top (peak of the arc)
  const dur = (1.9 + Math.random() * 1.1) / Math.max(0.6, state.curX); // seconds to cross

  const f = {
    el,
    t: 0,
    dur,
    startX, endX, peakY,
    // svg-space path for collision: y in % of the 900-unit viewBox
    caught: false,
  };
  state.inFlight.push(f);
  return f;
}

function fishPos(f) {
  // progress 0..1; x is linear, y is a parabola peaking at peakY at mid-flight
  const p = Math.min(1, f.t / f.dur);
  const x = f.startX + (f.endX - f.startX) * p;          // % of stage width (1200 units)
  const y = 100 - (100 - f.peakY) * Math.sin(Math.PI * p) - (100 - 54) * 0; // % from top of the 900 viewBox
  return { x, y, p };
}

function renderFish(f) {
  const { x, y, p } = fishPos(f);
  const flip = f.endX < f.startX;
  const tilt = parseFloat(f.el.style.getPropertyValue("--tilt")) || -20;
  f.el.style.left = x + "%";
  f.el.style.top = y + "%";
  const turn = Math.cos(Math.PI * p) * tilt;      // nose up on the way out, down on the way in
  f.el.style.transform = `translate(-50%, -50%) rotate(${((flip ? 180 : 0) + turn).toFixed(1)}deg) scale(${(0.72 + 0.5 * Math.sin(Math.PI * p)).toFixed(3)})`;
  f.el.style.opacity = p < 0.1 ? String(Math.max(0, (p - 0.02) / 0.08)) : p > 0.9 ? String(Math.max(0, (0.98 - p) / 0.08)) : "1";
  f.el.style.visibility = p < 0.02 || p > 0.98 ? "hidden" : "visible";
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
}

/* ---------------------------------------------------------------- loop */

let ticker = 0;

function frame() {
  const now = performance.now();
  if (!state.last) state.last = now;
  const dt = Math.min(0.05, (now - state.last) / 1000);
  state.last = now;
  if (!state.riding || reduce.matches) { return; }

  // ease the speed multiplier toward the slider (the "accelerate" feel)
  const target = Math.max(0, state.speedX);
  const k = 1 - Math.exp(-PHYS.accel * dt);
  state.curX += (target - state.curX) * k;
  applyClock(state.curX);
  applyLean(state.curX);

  // distance
  const revsPerSec = state.curX / BASE_SECONDS;
  state.dist += revsPerSec * PHYS.distPerRev * dt;
  if (state.dist > state.best) { state.best = state.dist; saveBest(); }

  // fish
  state.fishTimer -= dt;
  if (state.fishTimer <= 0) {
    state.fishTimer = (PHYS.fishEvery[0] + Math.random() * (PHYS.fishEvery[1] - PHYS.fishEvery[0])) / Math.max(0.7, state.curX);
    if (state.inFlight.length < 4) spawnFish();
  }
  for (const f of state.inFlight) {
    f.t += dt;
    renderFish(f);
    if (!f.caught && f.t > f.dur * 0.12 && f.t < f.dur * 0.88) {
      const { x, y } = fishPos(f);
      // pouch position in % of the stage
      const px = (POUCH.x / 1200) * 100, py = (POUCH.y / 900) * 100;
      const dx = (x - px) * 12, dy = (y - py) * 9;   // to svg units
      if (Math.hypot(dx, dy) < PHYS.fishRadius) catchFish(f);
    }
    if (f.t > f.dur) { f.el.remove(); state.inFlight = state.inFlight.filter((x) => x !== f); }
  }

  updateHud();
}

/* ---------------------------------------------------------------- controls */

function setRiding(on) {
  if (reduce.matches) on = false;
  state.riding = !!on;
  if (state.riding && state.speedX < 0.05) { state.speedX = 1; if (els.speed) els.speed.value = "1"; }
  if (state.riding) { state.curX = Math.max(0.35, state.curX || 0); applyClock(state.curX); }
  applyRiding(state.riding);
  if (state.riding && !ticker) ticker = setInterval(frame, 16);
  state.last = 0;
}

function setSpeed(x) {
  state.speedX = Math.max(0, Math.min(3, x));
  if (els.speed) els.speed.value = String(state.speedX);
  if (els.speedVal) els.speedVal.textContent = state.speedX.toFixed(1) + "×";
  if (els.speed) els.speed.setAttribute("aria-valuetext", state.speedX.toFixed(1) + " times");
  if (!state.riding) { applyClock(state.speedX || 1); }
}

function ringBell() {
  const g = svg && svg.querySelector("#bike-bell");
  if (g) {
    g.classList.remove("ringing");
    void g.getBoundingClientRect();
    g.classList.add("ringing");
    setTimeout(() => g.classList.remove("ringing"), 700);
  }
  state.bell = 1;
  if (els.bell) bumpHud(els.bell);
  // a little shake of the handlebar to sell it
  const h = svg && svg.querySelector("#bike-bars");
  if (h) { h.classList.remove("ringing"); void h.getBoundingClientRect(); h.classList.add("ringing"); setTimeout(() => h.classList.remove("ringing"), 420); }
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

function flap() {
  const b = els.flap;
  if (b) b.click();
}

function wire() {
  if (els.ride) els.ride.addEventListener("click", () => setRiding(!state.riding));
  if (els.speed) els.speed.addEventListener("input", () => setSpeed(parseFloat(els.speed.value) || 0));
  if (els.flap) els.flap.addEventListener("click", () => { if (state.riding) flap(); });
  if (els.bell) els.bell.addEventListener("click", ringBell);

  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (k === "r") setRiding(!state.riding);
    else if (k === "f") flap();
    else if (k === "b") ringBell();
    else if (k === "arrowright" || k === "arrowup") { setSpeed(state.speedX + 0.25); e.preventDefault(); }
    else if (k === "arrowleft" || k === "arrowdown") { setSpeed(state.speedX - 0.25); e.preventDefault(); }
  });

  reduce.addEventListener("change", () => { if (reduce.matches) setRiding(false); });
}

function boot() {
  wire();
  setSpeed(1);
  applyRiding(false);
  applyClock(1);
  updateHud();
  if (els.hudBest) els.hudBest.textContent = fmtDist(state.best);
  ticker = setInterval(frame, 16);
  document.documentElement.dataset.app = "1";
}

if (svg) {
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", boot);
  else boot();
}
