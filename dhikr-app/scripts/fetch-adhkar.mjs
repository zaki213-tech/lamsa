// Builds the app's adhkar (texts + audio) automatically from an open dataset:
// Hisn al-Muslim, read by Hamad Al-Duraihem — github.com/rn0x/adhkar-json (pinned commit in adhkar.config.json).
//
//   npm run adhkar          (needs internet the first time + ffmpeg)
//
// For each selected dhikr it: downloads the recording, cuts the spoken instruction at the end
// ("ثلاث مرات"… — the app repeats by itself) at the verified points in adhkar.config.json "cuts", trims/levels/compresses it into public/audio/<id>.mp3,
// and writes public/content.js (text, repeat count, notes) so text and audio always match.
// A file in recordings/<id>.* (your own recording) wins over the dataset for that id.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requireFfmpeg, encode, duration, writeList } from "./audio-lib.mjs";
import { loadSahihain, findRef } from "./verify-hadith.mjs";

const ROOT = process.env.DHIKR_ROOT ? path.resolve(process.env.DHIKR_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ---------- text rules (exported for tests) ---------- */
const stripMarks = s => s.replace(/[\u064B-\u0652\u0670\u0640]/g, "");
const NUMBERS = [[/مائة|مئة|مايه/, 100], [/عشر/, 10], [/سبع/, 7], [/أربع|اربع/, 4], [/ثلاث/, 3], [/مرتين|مرتان/, 2]];

/** Parses one dataset item into { text, n, note, when, spokenInstruction }. */
export function parseItem(raw, datasetCount) {
  let t = raw.trim();
  // Notes like [وإذا أمسى قال: …] (other brackets are textual variants and stay in the text).
  const notes = [];
  t = t.replace(/\[\s*(و\s*إذا[^\]]*)\]/g, (_, n) => { notes.push(n.trim()); return ""; }).trim();
  // Instruction in parentheses after the dhikr: ((…)) (ثلاث مرات إذا أصبح), also after a Quran
  // bracket ﴾ and with an alternative: (عشر مرات)، أو (مرة واحدة عند الكسل).
  let instruction = null;
  const m = t.match(/(\)\)|﴾)\s*(\([^()]*\)(?:[^()]{0,12}\([^()]*\))?)\s*\.?\s*$/);
  if (m && /مر|أصبح|أمسى|اليوم/.test(stripMarks(m[2]))) {
    instruction = m[2].replace(/[()]/g, "").replace(/\s+/g, " ").trim();
    t = t.slice(0, m.index + m[1].length);
  }
  t = t.replace(/\(\(|\)\)/g, "").replace(/^\((.*)\)\.?$/s, "$1").replace(/\*/g, "").replace(/\s+([،,.])/g, "$1").replace(/\s{2,}/g, " ").trim().replace(/[.]$/, "");
  let n = datasetCount || 1;
  if (instruction) for (const [re, v] of NUMBERS) if (re.test(stripMarks(instruction))) { n = v; break; }
  const plain = stripMarks(instruction || "");
  const when = /إذا أمسى/.test(plain) ? "evening" : /إذا أصبح/.test(plain) ? "morning" : null;
  return { text: t, n, note: notes.join(" — ") || null, when, spokenInstruction: !!instruction };
}

const idOf = (cat, item) => `h${cat}-${String(item).padStart(2, "0")}`;

async function download(url, dst) {
  if (fs.existsSync(dst) && fs.statSync(dst).size > 0) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, Buffer.from(await res.arrayBuffer()));
}

async function main() {
  requireFfmpeg();
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "adhkar.config.json"), "utf8"));
  const { repo, commit } = cfg.source;
  const RAW = `https://raw.githubusercontent.com/${repo}/${commit}`;
  const CACHE = path.join(ROOT, ".cache", "adhkar", commit);
  const OUT = path.join(ROOT, "public", "audio");
  fs.mkdirSync(OUT, { recursive: true });

  console.log(`Source: ${repo}@${commit.slice(0, 7)}`);
  await download(`${RAW}/adhkar.json`, path.join(CACHE, "adhkar.json"));
  const data = JSON.parse(fs.readFileSync(path.join(CACHE, "adhkar.json"), "utf8"));
  const cats = new Map(data.map(c => [c.id, c]));

  // Resolve the config into lists of items.
  const pick = ref => {
    const [c, i] = ref.split(":");
    const cat = cats.get(+c); if (!cat) throw new Error(`category ${c} not found`);
    const items = i === "*" ? cat.array : [cat.array.find(x => x.id === +i)];
    if (items.some(x => !x)) throw new Error(`item ${ref} not found`);
    return items.map(x => ({ cat: cat.id, catName: cat.category, ...x }));
  };
  const unique = new Map(), lists = {};
  for (const [key, list] of Object.entries(cfg.lists)) {
    lists[key] = [];
    for (const ref of list.items) for (const x of pick(ref)) {
      const id = idOf(x.cat, x.id);
      const parsed = unique.get(id)?.parsed || parseItem(x.text, x.count);
      if (list.skipWhen && parsed.when === list.skipWhen) continue;   // e.g. "إذا أمسى" items stay out of the morning list
      unique.set(id, { ...x, id, parsed });
      lists[key].push({ id, n: parsed.n, text: parsed.text, ...(key === "evening" && parsed.note ? { note: parsed.note } : {}) });
    }
  }

  // Hadith check: each dhikr with phrases in "verify" gets its Bukhari / Muslim number.
  // A list marked sahihainOnly is only built if every dhikr in it is found in Bukhari or Muslim.
  const refs = {};
  if (cfg.hadith && cfg.verify) {
    const hadith = await loadSahihain(ROOT, cfg.hadith);
    console.log(`Hadith: ${cfg.hadith.repo}@${cfg.hadith.commit.slice(0, 7)} — ${hadith.length} hadith (${cfg.hadith.books.join(", ")})`);
    for (const [ref, phrases] of Object.entries(cfg.verify)) {
      const r = findRef(hadith, phrases);
      if (r) refs[idOf(...ref.split(":"))] = r;
    }
  }
  const missing = [];
  for (const [key, list] of Object.entries(cfg.lists)) {
    for (const x of lists[key]) if (refs[x.id]) x.ref = refs[x.id];
    if (list.sahihainOnly) for (const x of lists[key]) if (!x.ref) missing.push(`${key}: ${x.id}`);
  }
  if (missing.length) throw new Error(`not found in Bukhari or Muslim (fix the phrase in "verify" or remove the dhikr):\n  ${missing.join("\n  ")}`);

  // Audio.
  const own = new Set(fs.existsSync(path.join(ROOT, "recordings")) ? fs.readdirSync(path.join(ROOT, "recordings")).map(f => path.parse(f).name) : []);
  const report = [];
  for (const x of unique.values()) {
    const dst = path.join(OUT, x.id + ".mp3");
    if (own.has(x.id)) { report.push(`  • ${x.id} your own recording (skipped)`); continue; }
    const src = path.join(CACHE, "audio", path.basename(x.audio));
    await download(`${RAW}${x.audio}`, src);
    const cut = cfg.cuts?.[x.id] ?? null;   // verified cut points only — never guessed
    encode(src, dst, cut);
    const before = duration(src), after = duration(dst);
    report.push(`  ✓ ${x.id} ${before.toFixed(1)}s → ${after.toFixed(1)}s` +
      (cut ? `  (instruction cut at ${cut}s)` : x.parsed.spokenInstruction ? "  ⚠ spoken instruction kept: add a cut in adhkar.config.json" : ""));
  }
  // Remove generated files that are no longer selected.
  for (const f of fs.readdirSync(OUT)) if (f.endsWith(".mp3") && !unique.has(f.slice(0, -4))) fs.rmSync(path.join(OUT, f));

  // content.js
  const TITLES = Object.fromEntries(Object.entries(cfg.lists).map(([k, v]) => [k, v.title]));
  const js = `/* GENERATED by \`npm run adhkar\` from ${repo}@${commit.slice(0, 7)} — do not edit by hand.
 * To change which adhkar appear, edit adhkar.config.json and run the command again.
 * id = audio/<id>.mp3 (recited once; the app repeats it n times). */
self.ADHKAR = ${JSON.stringify(lists, null, 1)};
self.TITLES = ${JSON.stringify(TITLES)};
self.AUDIO_DIR = "audio/";
self.CREDITS = ${JSON.stringify({ book: cfg.source.book, reader: cfg.source.reader, url: `https://github.com/${repo}` })};
self.HADITH_SOURCE = ${JSON.stringify(cfg.hadith ? { name: "sunnah.com", url: `https://github.com/${cfg.hadith.repo}` } : null)};
`;
  fs.writeFileSync(path.join(ROOT, "public", "content.js"), js);

  const { files } = writeList(OUT, new Set(unique.keys()));
  console.log(report.join("\n"));
  const mb = files.reduce((s, f) => s + f.kb, 0) / 1024;
  console.log(`\n${Object.entries(lists).map(([k, v]) => `${k}: ${v.length} (${v.filter(x => x.ref).length} with Bukhari/Muslim ref)`).join(" · ")} · ${files.length} recordings · ${mb.toFixed(1)} MB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exit(1); });
