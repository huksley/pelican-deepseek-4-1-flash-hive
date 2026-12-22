#!/usr/bin/env node
// crop.mjs <in.svg|in.html> <out.png> <x> <y> <w> <h> <zoom> [--svg=<file>]
// Renders a zoomed crop (viewBox units).  With in.html the full merged picture is shown (whole page);
// pass --svg=<markup-file> to draw only that part file's markup on a neutral background instead.
// EXTRA_CSS: appended style.  BODY_CLASS: classes for <body>.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const only = (args.find(a => a.startsWith("--svg=")) || "").slice(6);
const [inp, out, x, y, w, h, zoom] = args.filter(a => !a.startsWith("--"));
const X = +x, Y = +y, W = +w, H = +h, Z = +(zoom || 4);
const src = readFileSync(inp, "utf8");
const a = src.indexOf("<svg"), b = src.indexOf("</svg>", a) + 6;
let svg = inp.endsWith(".html") ? src.slice(a, b) : (src.includes("<svg") ? src : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">${src}</svg>`);
const vb = `viewBox="${X} ${Y} ${W} ${H}" width="${W * Z}" height="${H * Z}"`;
svg = svg.replace(/<svg([^>]*?)>/, (m, attrs) => `<svg${attrs.replace(/\s(viewBox|width|height|style)="[^"]*"/g, "")} ${vb} xmlns="http://www.w3.org/2000/svg">`);
if (only) {
  // keep the chosen top-level part(s); "@id" selects a nested <g id="id"> inside the bicycle part
  const keep = only.split(",").map(s => s.trim());
  const body = svg.slice(svg.indexOf(">", svg.indexOf("<svg")) + 1, svg.lastIndexOf("</svg>"));
  const top = [];
  let i = 0;
  while (i < body.length) {
    if (body.startsWith("<g", i) && /[\s>]/.test(body[i + 2] || " ")) {
      const end = body.indexOf(">", i) + 1;
      const id = (body.slice(i, end).match(/\bid="([^"]+)"/) || [])[1];
      // walk to matching close
      let d = 1, j = end;
      while (j < body.length && d > 0) {
        if (body.startsWith("<g", j) && /[\s>]/.test(body[j + 2] || " ")) { d++; j += 2; }
        else if (body.startsWith("</g>", j)) { d--; j += 4; }
        else j++;
      }
      top.push({ id, markup: body.slice(i, j) });
      i = j;
    } else i++;
  }
  const parts = [];
  for (const t of top) {
    if (t.id === "bicycle") { const dm = t.markup.match(/<defs>[\s\S]*?<\/defs>/); if (dm) parts.push(dm[0]); }
    if (keep.includes(t.id)) parts.push(t.markup);
    if (t.id === "bicycle") {
      for (const k of keep.filter(k => k.startsWith("@"))) {
        const open = t.markup.indexOf(`<g id="${k.slice(1)}">`);
        if (open < 0) continue;
        let d = 0, j = open, done = -1;
        while (j < t.markup.length) {
          if (t.markup.startsWith("<g", j) && /[\s>]/.test(t.markup[j + 2] || " ")) { d++; j += 2; }
          else if (t.markup.startsWith("</g>", j)) { d--; j += 4; if (d === 0) { done = j; break; } }
          else j++;
        }
        if (done > 0) parts.push(t.markup.slice(open, done));
      }
    }
  }
  if (keep.includes("bicycle") && keep.some(k => k.startsWith("@")))
    parts.push(""); // sections already inside bicycle
  svg = svg.replace(/(<svg[^>]*>)[\s\S]*(<\/svg>)$/, `$1${parts.join("\n")}$2`);
}
const extra = process.env.EXTRA_CSS || "";
const bc = process.env.BODY_CLASS || "";
const bg = only ? "#7d8a96" : "#6a6a6a";
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:${bg};overflow:hidden}
svg{display:block}
${extra}
</style></head><body class="${bc}">${svg}</body></html>`;
writeFileSync(path.resolve("tmp/_crop.html"), html);
spawnSync(process.env.CHROME, [
  "--headless=new", "--no-sandbox", "--disable-gpu",
  `--user-data-dir=${process.env.TMPDIR}/chrome-crop`,
  "--hide-scrollbars", "--force-device-scale-factor=1",
  `--window-size=${Math.round(W * Z)},${Math.round(H * Z)}`,
  `--virtual-time-budget=1500`,
  `--screenshot=${out}`, `file://${path.resolve("tmp/_crop.html")}`,
], { stdio: "ignore" });
console.log("wrote", out, W * Z + "x" + H * Z, `view ${X} ${Y} ${W} ${H} @${Z}x${only ? " only=" + only : ""}`);
