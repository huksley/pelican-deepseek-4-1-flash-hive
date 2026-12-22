#!/usr/bin/env node
// tools/build.mjs — assemble the three parts into one illustration and ship a page around it.
//
//   node tools/build.mjs            -> writes pelican-on-a-bicycle.svg and index.html (repo root)
//   node tools/build.mjs --check    -> same, then exits non-zero if a contract id is missing
//
// Part resolution: hivesrc/<name>.svg when it exists, otherwise hivesrc/placeholder-<name>.svg.
// The script prints which file every part came from.

import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "hivesrc");
const PARTS = ["environment", "bicycle", "pelican"]; // z-order, back to front
const OUT_SVG = path.join(ROOT, "pelican-on-a-bicycle.svg");
const OUT_HTML = path.join(ROOT, "index.html");
const placeholderFor = (name) => `placeholder-${name}.svg`;

// Contract: viewBox 0 0 1200 900, ground line y = 760.
const VIEWBOX = "0 0 1200 900";
const VIEW_W = 1200;
const VIEW_H = 900;

/** ids the page shell animates — the static SVG must carry all of them. */
const CONTRACT_IDS = [
  "bike-wheels", "bike-crank", "bike-chain",
  "pel-bob", "pel-wing", "pel-head", "pel-leg-near", "pel-leg-far", "pel-eye",
  "env-clouds", "env-sun", "env-scroll", "env-gulls",
];

// ---------------------------------------------------------------- helpers

/**
 * Pull the single top-level <g>…</g> out of a part file (the contract allows
 * only that). Comments / XML declaration are dropped; anything before <g> or
 * after its matching </g> is ignored with a warning, so a part that wraps its
 * art in <svg> still contributes its <g>.
 */
function extractGroup(raw, file) {
  const src = raw
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const open = src.search(/<g[\s>]/i);
  if (open < 0) throw new Error(`${file}: no <g> element found`);
  const re = /<g(?=[\s>])|<\/g\s*>/gi;
  re.lastIndex = open;
  let depth = 0, end = -1, m;
  while ((m = re.exec(src))) {
    if (m[0].startsWith("</")) depth--; else depth++;
    if (depth === 0) { end = m.index + m[0].length; break; }
  }
  if (end < 0) throw new Error(`${file}: unbalanced <g> element`);
  const stray = (src.slice(0, open) + src.slice(end)).replace(/\s+/g, " ").trim();
  return { group: src.slice(open, end).trim(), stray };
}

/** id of the root group of a part. */
function rootId(group) {
  const m = group.match(/^<g\b[^>]*?\bid\s*=\s*["']([^"']+)["']/i);
  return m ? m[1] : null;
}

/** count of every id in a markup string, in document order. */
function countIds(markup) {
  const seen = new Map();
  for (const m of markup.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) seen.set(m[1], (seen.get(m[1]) ?? 0) + 1);
  return seen;
}

async function loadPart(name) {
  const real = path.join(SRC, `${name}.svg`);
  const fallback = path.join(SRC, placeholderFor(name));
  const from = existsSync(real) ? real : fallback;
  if (!existsSync(from)) {
    throw new Error(`missing part: neither hivesrc/${name}.svg nor hivesrc/${placeholderFor(name)} exists`);
  }
  const { group, stray } = extractGroup(await readFile(from, "utf8"), path.relative(ROOT, from));
  return { name, file: path.relative(ROOT, from), placeholder: from === fallback, group, stray };
}

// ---------------------------------------------------------------- parts

const parts = [];
for (const name of PARTS) parts.push(await loadPart(name));

console.log("parts (z-order, back to front):");
for (const p of parts) {
  console.log(`  ${p.name.padEnd(11)} <- ${p.file}${p.placeholder ? "  (placeholder)" : ""}`);
  const warn = [];
  if (rootId(p.group) !== p.name) warn.push(`root <g> id is ${rootId(p.group) ?? "missing"}, expected "${p.name}"`);
  if (p.stray) warn.push(`text outside the root <g> ignored: ${JSON.stringify(p.stray.slice(0, 80))}`);
  for (const w of warn) console.warn(`  ! ${p.name}: ${w}`);
}

const partMarkup = parts.map((p) => p.group).join("\n");

// ---------------------------------------------------------------- static SVG

const staticSvg = `<svg xmlns="http://www.w3.org/2000/svg" id="pelican-on-a-bicycle" viewBox="${VIEWBOX}" width="${VIEW_W}" height="${VIEW_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="pab-title pab-desc">
<title id="pab-title">A pelican riding a bicycle</title>
<desc id="pab-desc">A brown pelican pedals a red bicycle along a late-afternoon seaside road.</desc>
${partMarkup}
</svg>
`;
await writeFile(OUT_SVG, staticSvg);

// ---------------------------------------------------------------- page

const shell = await readFile(path.join(SRC, "shell.html"), "utf8");
let html = shell.replace(/<!--\s*PART:(\w+)\s*-->/g, (whole, name) => {
  if (name === "svg") return staticSvg;
  const p = parts.find((x) => x.name === name);
  if (p) return p.group;
  console.warn(`  ! shell: unknown marker ${whole}`);
  return whole;
});

// The app layer: src/app.css into <!--APP_CSS--> and src/app.js into <!--APP_JS-->.
const appCss = await readFile(path.join(ROOT, "src", "app.css"), "utf8").catch(() => "");
const appJs = await readFile(path.join(ROOT, "src", "app.js"), "utf8").catch(() => "");
if (appCss) html = html.replace("<!--APP_CSS-->", () => `<style id="app-css">\n${appCss}</style>`);
if (appJs) {
  html = html.replace("<!--APP_JS-->", () => `<script id="app-js">\n${appJs}</script>`);
  html = html.replace("<html ", '<html data-app-layer="1" ', 1);
}

// The <template> holds a second copy of the illustration for the "Save SVG" link.
// Namespace its ids so the live page keeps unique ids.
html = html.replace(/<template id="pab-static">[\s\S]*?<\/template>/, (tpl) =>
  tpl.replace(/\sid\s*=\s*"([^"]+)"/g, (m, id) => (id === "pab-static" ? m : ` id="tpl-${id}"`))
           .replace(/\bid\s*=\s*'([^']+)'/g, (m, id) => (id === "pab-static" ? m : ` id="tpl-${id}"`))
);
await writeFile(OUT_HTML, html);

// ---------------------------------------------------------------- report

const staticIds = countIds(partMarkup);
const pageIds = countIds(html);
const missingStatic = CONTRACT_IDS.filter((id) => !staticIds.has(id));
const missingPage = CONTRACT_IDS.filter((id) => !pageIds.has(id));
const dupPage = [...pageIds].filter(([, n]) => n > 1).map(([id, n]) => `${id}×${n}`);
const dupStatic = [...staticIds].filter(([, n]) => n > 1).map(([id, n]) => `${id}×${n}`);

console.log(`
wrote ${path.relative(ROOT, OUT_SVG)}  ${staticSvg.length} bytes · viewBox "${VIEWBOX}" · ${staticIds.size} ids
wrote ${path.relative(ROOT, OUT_HTML)}  ${html.length} bytes`);
if (missingStatic.length) console.error(`! static SVG lacks contract ids: ${missingStatic.join(", ")}`);
if (missingPage.length) console.error(`! page lacks contract ids: ${missingPage.join(", ")}`);
if (dupStatic.length) console.warn(`! duplicate ids in the static SVG: ${dupStatic.join(", ")}`);
if (dupPage.length) console.warn(`! duplicate ids in the page: ${dupPage.join(", ")}`);

if (process.argv.includes("--check") && (missingStatic.length || missingPage.length)) process.exit(1);
