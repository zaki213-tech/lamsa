// يتحقق أن كل ذكر موجود فعلاً في صحيح البخاري أو صحيح مسلم، ويستخرج رقم الحديث.
// المصدر: نص الصحيحين من sunnah.com عبر github.com/CheeseWithSauce/HadithsJSONFormat (MIT)، بنسخة مثبّتة في adhkar.config.json.
// لكل ذكر عبارة مميزة أو أكثر (في adhkar.config.json → "verify")؛ يجب أن توجد كلها في حديث واحد.
// المقارنة بعد توحيد الكتابة (بدون تشكيل، الهمزات والألفات موحّدة) — نفس دالة البحث في القرآن.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = { self: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, "../public/quran-search.js"), "utf8"), ctx);
const norm = ctx.self.QuranSearch.norm;

/** Loads Bukhari and Muslim (cached in .cache/hadith/<commit>). Downloads the pinned commit once as an archive. */
export async function loadSahihain(root, { repo, commit, books }) {
  const cache = path.join(root, ".cache", "hadith", commit);
  const dirs = books.map(b => path.join(cache, "Sunnah", b));
  if (!dirs.every(d => fs.existsSync(d))) {
    const res = await fetch(`https://codeload.github.com/${repo}/tar.gz/${commit}`);
    if (!res.ok) throw new Error(`${res.status} hadith archive`);
    fs.mkdirSync(cache, { recursive: true });
    const tgz = path.join(cache, "src.tgz");
    fs.writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
    const top = `${repo.split("/")[1]}-${commit}`;
    execFileSync("tar", ["xzf", tgz, "--strip-components=1", ...books.map(b => `${top}/Sunnah/${b}`)], { cwd: cache });
    fs.rmSync(tgz);
  }
  const hadith = [];
  books.forEach((b, i) => {
    const files = fs.readdirSync(dirs[i]).filter(f => f.endsWith(".json")).sort();
    if (!files.length) throw new Error(`no files for ${b}`);
    for (const f of files)
      for (const h of JSON.parse(fs.readFileSync(path.join(dirs[i], f), "utf8").replace(/^\uFEFF/, "")))
        if (h.arabic) hadith.push({ b, no: h.grade.trim().replace(/^Sahih (al-Bukhari|Muslim)\s*/, ""), n: " " + norm(h.arabic) + " " });
  });
  return hadith;
}

/** Returns { b: ["6306"], m: ["2691"] } or null if not found in the same hadith. */
export function findRef(hadith, phrases) {
  const ps = phrases.map(p => " " + norm(p));
  const hits = hadith.filter(h => ps.every(p => h.n.includes(p)));
  const nos = b => [...new Set(hits.filter(h => h.b === b).map(h => h.no))].slice(0, 2);
  const ref = { b: nos("bukhari"), m: nos("muslim") };
  return ref.b.length || ref.m.length ? ref : null;
}
