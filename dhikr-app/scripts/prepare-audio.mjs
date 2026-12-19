// Optional: your OWN recordings replace the dataset audio for any dhikr.
//
//   1. Put raw files in dhikr-app/recordings/, named by id (see RECORDING-SHEET.md): h1-03.m4a, h95-01.wav …
//   2. npm run audio
//
// Each file is trimmed, volume-levelled and converted to mono MP3 64 kbps in public/audio/<id>.mp3.
// (npm run adhkar leaves these ids alone.)  Options: --force (re-encode even if up to date)
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadContent } from "./content.mjs";
import { requireFfmpeg, encode, writeList } from "./audio-lib.mjs";

const RAW = path.join(ROOT, "recordings");
const OUT = path.join(ROOT, "public/audio");
const force = process.argv.includes("--force");
const { byId } = loadContent();

requireFfmpeg();
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

let made = 0;
const unknown = [];
for (const name of fs.readdirSync(RAW).sort()) {
  if (name.startsWith(".")) continue;
  const id = path.parse(name).name;
  if (!byId.has(id)) { unknown.push(name); continue; }
  const src = path.join(RAW, name), dst = path.join(OUT, id + ".mp3");
  if (!force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) continue;
  encode(src, dst);
  console.log("  ✓", id, "←", name);
  made++;
}

const { files, unknown: strays } = writeList(OUT, new Set(byId.keys()));
unknown.push(...strays.map(n => "public/audio/" + n));
const missing = [...byId.keys()].filter(id => !files.some(f => f.id === id));
const totalKb = files.reduce((s, f) => s + f.kb, 0);
console.log(`\n${made} own recordings converted · ${files.length}/${byId.size} adhkar have audio · ${(totalKb / 1024).toFixed(1)} MB offline`);
if (missing.length) console.log("Still phone voice:", missing.join(", "));
if (unknown.length) console.log("⚠ Ignored (name is not an id in content.js):", unknown.join(", "));
