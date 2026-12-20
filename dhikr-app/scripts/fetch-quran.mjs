// يجلب نص القرآن (الرسم العثماني) للبحث بالكلمات والآيات، ويحفظه في public/quran-text.v1.json
// المصدر: حزمة quran-json (github.com/risan/quran-json) — النص من مجمع الملك فهد عبر quranenc.com
// نتحقق من بصمة الحزمة (integrity) ومن عدد السور والآيات قبل الحفظ.
// التشغيل: npm run quran
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PKG = "quran-json", VERSION = "3.1.2";
const OUT = new URL("../public/quran-text.v1.json", import.meta.url);

const meta = await (await fetch(`https://registry.npmjs.org/${PKG}/${VERSION}`)).json();
const tgz = Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer());
const [algo, want] = meta.dist.integrity.split("-");
const got = crypto.createHash(algo).update(tgz).digest("base64");
if (got !== want) throw new Error("integrity check failed");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quran-"));
fs.writeFileSync(path.join(dir, "p.tgz"), tgz);
execFileSync("tar", ["xzf", "p.tgz", "package/dist/quran.json"], { cwd: dir });
const data = JSON.parse(fs.readFileSync(path.join(dir, "package/dist/quran.json"), "utf8"));
fs.rmSync(dir, { recursive: true, force: true });

const quran = data.map(s => s.verses.map(v => v.text.trim()));
const ayat = quran.reduce((n, s) => n + s.length, 0);
if (quran.length !== 114 || ayat !== 6236) throw new Error(`unexpected: ${quran.length} surahs, ${ayat} ayat`);
fs.writeFileSync(OUT, JSON.stringify(quran));
console.log(`✓ ${quran.length} سورة، ${ayat} آية → ${path.basename(OUT.pathname)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
