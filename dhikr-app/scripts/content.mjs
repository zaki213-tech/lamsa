// Loads public/content.js (browser file) inside Node.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = process.env.DHIKR_ROOT
  ? path.resolve(process.env.DHIKR_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadContent() {
  const self = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "public/content.js"), "utf8"), { self });
  // Unique adhkar by id, with the lists each one appears in.
  const byId = new Map();
  for (const [list, items] of Object.entries(self.ADHKAR))
    for (const d of items) {
      const e = byId.get(d.id) || { ...d, lists: [] };
      if (e.text !== d.text) throw new Error(`id ${d.id} is used for two different texts`);
      e.lists.push(self.TITLES[list]);
      byId.set(d.id, e);
    }
  return { ...self, byId };
}
