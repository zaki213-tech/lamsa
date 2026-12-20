// Runs every minute: sends the prayer / adhkar notifications that became due since the last run.
import { store } from "../lib/store.mjs";
import { vapid } from "../lib/config.mjs";
import { dueEvents } from "../lib/schedule.mjs";
import { sendPush } from "../lib/webpush.mjs";

export async function tick(now = new Date(), { fetchImpl = fetch } = {}) {
  const keys = vapid();
  if (!keys.privateKey) throw new Error("VAPID_PRIVATE_KEY is not set");
  const s = await store();
  const last = await s.get("meta/last-run", { type: "json" });
  // Never look back more than 5 minutes (a missed run should not send old notifications).
  const from = new Date(Math.max(last?.at ?? 0, +now - 5 * 60e3)), to = now;
  const { blobs } = await s.list({ prefix: "s/" });
  let sent = 0, gone = 0, failed = 0;
  for (let i = 0; i < blobs.length; i += 25) {
    await Promise.all(blobs.slice(i, i + 25).map(async ({ key }) => {
      const sub = await s.get(key, { type: "json" });
      if (!sub) return;
      for (const e of dueEvents(sub, from, to)) {
        try {
          const st = await sendPush(sub, { title: e.title, body: e.body, url: e.url, tag: e.tag, lang: sub.lang }, keys, { fetchImpl });
          if (st === 404 || st === 410) { await s.delete(key); gone++; return; }
          if (st >= 200 && st < 300) sent++; else failed++;
        } catch { failed++; }
      }
    }));
  }
  await s.setJSON("meta/last-run", { at: +to });
  return { subscribers: blobs.length, sent, gone, failed };
}

export default async () => {
  const r = await tick();
  console.log(JSON.stringify(r));
};

export const config = { schedule: "* * * * *" };
