// Makes the print PDF and PNG previews of the packaging card from lamsa-card.html (see build_card.py).
// Run: node brand/tools/card_pdf.mjs   (uses the Playwright already installed for dhikr-app)
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.join(root, "brand/print/card");
const { chromium } = createRequire(path.join(root, "dhikr-app/package.json"))("playwright");

const b = await chromium.launch();
const p = await b.newPage({ deviceScaleFactor: 2 });
await p.goto("file://" + path.join(out, "lamsa-card.html"));
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: path.join(out, "lamsa-card-A5-folded-print.pdf"), preferCSSPageSize: true, printBackground: true });
// previews (trimmed, without the 3 mm bleed), for checking and for the shop
const mm = 96 / 25.4;
await p.setViewportSize({ width: Math.round(302 * mm), height: Math.round(216 * mm) });
const pages = await p.$$(".sheet");
for (const [i, name] of [[0, "outside"], [1, "inside"]]) {
  const box = await pages[i].boundingBox();
  await p.screenshot({ path: path.join(out, `lamsa-card-${name}.png`), clip: { x: box.x + 3 * mm, y: box.y + 3 * mm, width: 296 * mm, height: 210 * mm }, fullPage: true });
}
await b.close();
console.log("PDF and previews in", out);
