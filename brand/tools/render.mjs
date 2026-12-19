// Renders brand SVGs to PNG (print/social) and installs the app icons into dhikr-app/public.
// Run after build_brand.py:  node brand/tools/render.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const BRAND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.resolve(BRAND, "../dhikr-app/public");
fs.mkdirSync(path.join(BRAND, "png"), { recursive: true });

const jobs = [
  // [svg, output png, width, height]
  ["lamsa-icon.svg", "png/lamsa-icon-1024.png", 1024, 1024],
  ["lamsa-logo-dark.svg", "png/lamsa-logo-dark.png", 1800, 940],
  ["lamsa-logo-light.svg", "png/lamsa-logo-light.png", 1800, 940],
  ["lamsa-logo-transparent-gold.svg", "png/lamsa-logo-transparent-gold.png", 1800, 940],
  ["lamsa-logo-transparent-green.svg", "png/lamsa-logo-transparent-green.png", 1800, 940],
  ["lamsa-mark-gold.svg", "png/lamsa-mark-gold.png", 0, 1000],
  ["lamsa-mark-green.svg", "png/lamsa-mark-green.png", 0, 1000],
  // App icons
  ["lamsa-icon.svg", APP + "/icon-192.png", 192, 192],
  ["lamsa-icon.svg", APP + "/icon-512.png", 512, 512],
  ["lamsa-icon-maskable.svg", APP + "/icon-maskable-512.png", 512, 512],
  ["lamsa-icon-square.svg", APP + "/apple-touch-icon.png", 180, 180],
];
const b = await chromium.launch();
for (const [src, out, w0, h] of jobs) {
  const svg = fs.readFileSync(path.join(BRAND, src), "utf8");
  const [, vw, vh] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  const w = w0 || Math.round(h * vw / vh);
  const transparent = !/<rect /.test(svg);
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" style="width:${w}px;height:${h}px;display:block"></body></html>`);
  await p.screenshot({ path: path.isAbsolute(out) ? out : path.join(BRAND, out), omitBackground: transparent });
  await p.close();
  console.log("  ✓", path.relative(path.resolve(BRAND, ".."), path.isAbsolute(out) ? out : path.join(BRAND, out)));
}
await b.close();
