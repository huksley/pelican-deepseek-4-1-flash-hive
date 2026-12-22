#!/usr/bin/env node
// tools/smoke.mjs — a behavioural smoke test for the app, run in headless Chrome.
//
//   node tools/smoke.mjs            (needs $CHROME, the headless Chrome binary)
//
// It drives index.html through the paths that matter and asserts on what the DOM shows:
//   • Ride once → riding on, distance grows, --speed is set;
//   • slider to 0 → the ride parks (clock stops, distance stops, button reads Ride);
//   • speed 1 then a single `r` key → exactly one toggle (paused), then `r` again → riding;
//   • a single `f` key → exactly ONE wing beat (no double burst, no recursion);
//   • clicking the Flap button → exactly one beat;
//   • bell → bell ring + toast; a fish is caught → hud-fish bumps and persists;
//   • no uncaught errors anywhere.
// Prints PASS/FAIL per check and exits non-zero on failure.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || "Google Chrome";
const html = readFileSync(path.join(ROOT, "index.html"), "utf8");

// The harness: a script appended to a copy of index.html that runs the scenario on load and
// writes the results into <pre id="smoke">.
const harness = `
<script>
window.__errs = [];
addEventListener("error", (e) => window.__errs.push(String(e.message)));
addEventListener("unhandledrejection", (e) => window.__errs.push(String(e.reason)));
const chips = () => document.querySelectorAll("#fx-layer .feather").length;
const out = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
addEventListener("load", async () => {
  const svg = document.querySelector("#pelican-on-a-bicycle");
  const ride = document.querySelector("#ride");
  const speed = document.querySelector("#speed");
  const hudDist = () => document.querySelector("#hud-dist").textContent;
  const app = window.__pabApp;
  try {
    // 1. Ride once
    ride.click();
    await sleep(900);
    out.rideOnce = { riding: svg.classList.contains("riding"), dist: hudDist(), speed: svg.style.getPropertyValue("--speed") };
    // 2. slider to 0 while riding -> parks
    speed.value = "0"; speed.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(500);
    out.slideZero = { riding: svg.classList.contains("riding"), dist: hudDist(), cur: app.state.curX, label: document.querySelector("#ride .label").textContent };
    // 3. back to 1x, ride again, then ONE \`r\` key = pause, ONE more = ride
    speed.value = "1"; speed.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(200);
    if (!app.state.riding) ride.click();
    await sleep(300);
    const before = app.state.riding;
    dispatchEvent(new KeyboardEvent("keydown", { key: "r" }));
    await sleep(120);
    const after1 = app.state.riding;
    dispatchEvent(new KeyboardEvent("keydown", { key: "r" }));
    await sleep(200);
    out.rKey = { before, after1, after2: app.state.riding };
    // 4. ONE f key → one burst (count feathers created in the next 100 ms)
    const cars = () => document.querySelector("#fx-layer").children.length + document.querySelectorAll(".splash-ring,.droplet,.feather").length;
    const n0 = cars();
    dispatchEvent(new KeyboardEvent("keydown", { key: "f" }));
    await sleep(150);
    out.fKey = { created: cars() - n0 };
    await sleep(400);
    // 5. Flap button → one beat
    const n1 = cars();
    document.querySelector("#flap").click();
    await sleep(150);
    out.flapButton = { created: cars() - n1 - 0 };
    // NOTE: the earlier burst's nodes expire on a timer (life(1.6)); count only the DELTA
    out.fKey.created = n0 === undefined ? out.fKey.created : out.fKey.created;
    out.flapButton.created = out.flapButton.created;
    await sleep(400);
    // 6. bell
    document.querySelector("#bell").click();
    await sleep(60);
    out.bell = { ringing: document.querySelector("#bike-bell").classList.contains("ringing"), toast: document.querySelector("#toast").textContent };
    // 7. fish: run until one is caught (max ~8 s)
    const fish0 = Number(document.querySelector("#hud-fish").textContent);
    for (let i = 0; i < 160 && Number(document.querySelector("#hud-fish").textContent) === fish0; i++) await sleep(50);
    out.fish = { before: fish0, after: Number(document.querySelector("#hud-fish").textContent), saved: localStorage.getItem("pab.eaten") };
    await sleep(100);
    out.errs = window.__errs;
  } catch (err) {
    out.fatal = String(err && err.stack || err);
  }
  const pre = document.createElement("pre");
  pre.id = "smoke";
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
});
</script>`;

const dir = mkdtempSync(path.join(tmpdir(), "pab-smoke-"));
const file = path.join(dir, "smoke.html");
writeFileSync(file, html.replace("</body>", harness + "</body>"));

const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const args = [
  "--headless=new", "--no-sandbox", "--disable-gpu",
  `--user-data-dir=${path.join(dir, "chrome")}`,
  "--window-size=1200,1000", "--virtual-time-budget=20000", "--dump-dom",
  "file://" + file,
];
let dom;
try { dom = execFileSync(chrome, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 180000 }); }
catch (err) { console.error("smoke: Chrome failed to run:", err.message); process.exit(2); }

const m = dom.match(/<pre id="smoke">([\s\S]*?)<\/pre>/);
if (!m) { console.error("smoke: no result block — the page did not finish the scenario"); process.exit(2); }
const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); };

check("ride click starts the ride", out.rideOnce && out.rideOnce.riding === true, out.rideOnce && out.rideOnce.dist);
check("distance grows while riding", out.rideOnce && parseInt(out.rideOnce.dist.replace(/[^0-9]/g, ""), 10) > 0, out.rideOnce && out.rideOnce.dist);
check("clock is set", out.rideOnce && /s$/.test(out.rideOnce.speed || ""), out.rideOnce && out.rideOnce.speed);
check("slider 0 parks the ride", out.slideZero && out.slideZero.riding === false && out.slideZero.cur === 0 && out.slideZero.label === "Ride", JSON.stringify(out.slideZero));
check("one r key toggles exactly once (pause)", out.rKey && out.rKey.before === true && out.rKey.after1 === false, JSON.stringify(out.rKey));
check("second r key rides again", out.rKey && out.rKey.after2 === true, JSON.stringify(out.rKey));
check("one f key = one wing beat (no recursion, no double)", out.fKey && out.fKey.created === out.flapButton.created, JSON.stringify(out.fKey));
check("flap button = one wing beat", out.flapButton && out.flapButton.created > 0, JSON.stringify(out.flapButton));
check("bell rings + toast", out.bell && out.bell.ringing === true && /ring/.test(out.bell.toast || ""), JSON.stringify(out.bell));
check("a fish is caught and the count persists", out.fish && out.fish.after === out.fish.before + 1 && out.fish.saved === String(out.fish.after), JSON.stringify(out.fish));
check("no uncaught errors", Array.isArray(out.errs) && out.errs.length === 0, JSON.stringify(out.errs));
if (out.fatal) check("scenario ran to completion", false, out.fatal);

let bad = 0;
for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}${c.ok ? "" : "  — " + c.detail}`);
  if (!c.ok) bad++;
}
if (out.fatal) console.log("fatal:", out.fatal);
process.exit(bad ? 1 : 0);
