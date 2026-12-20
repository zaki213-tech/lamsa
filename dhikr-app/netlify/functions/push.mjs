// POST /api/push   { subscription, lat, lng, tz, lang, prayers, adhkar }  → save (or update) this phone
// DELETE /api/push { endpoint }                                             → forget this phone
// Location is rounded to 0.1° (about 10 km): enough for prayer times, nothing more precise is kept.
import crypto from "node:crypto";
import { store } from "../lib/store.mjs";
import { PUSH_HOSTS } from "../lib/config.mjs";
import { validTimeZone } from "../lib/schedule.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const keyOf = endpoint => "s/" + crypto.createHash("sha256").update(endpoint).digest("hex");

function validEndpoint(e) {
  try { const u = new URL(e); return u.protocol === "https:" && PUSH_HOSTS.some(r => r.test(u.hostname)) && e.length < 1000; } catch { return false; }
}

export default async function handler(req) {
  if (!["POST", "DELETE"].includes(req.method)) return json(405, { error: "method" });
  const raw = await req.text();
  if (raw.length > 4096) return json(413, { error: "too large" });
  let b; try { b = JSON.parse(raw); } catch { return json(400, { error: "json" }); }
  const s = await store();

  if (req.method === "DELETE") {
    if (!validEndpoint(b.endpoint)) return json(400, { error: "endpoint" });
    await s.delete(keyOf(b.endpoint));
    return json(200, { ok: true });
  }

  const sub = b.subscription || {};
  const k = sub.keys || {};
  if (!validEndpoint(sub.endpoint) || typeof k.p256dh !== "string" || typeof k.auth !== "string" || k.p256dh.length > 200 || k.auth.length > 50)
    return json(400, { error: "subscription" });
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!(Math.abs(lat) <= 66) || !(Math.abs(lng) <= 180)) return json(400, { error: "location" });   // beyond 66° the sun method fails
  if (typeof b.tz !== "string" || !validTimeZone(b.tz)) return json(400, { error: "tz" });
  const rec = {
    endpoint: sub.endpoint, keys: { p256dh: k.p256dh, auth: k.auth },
    lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10, tz: b.tz,
    lang: ["ar", "fr", "en"].includes(b.lang) ? b.lang : "ar",
    prayers: b.prayers !== false, adhkar: b.adhkar !== false, updated: Date.now(),
  };
  if (!rec.prayers && !rec.adhkar) { await s.delete(keyOf(rec.endpoint)); return json(200, { ok: true, removed: true }); }
  await s.setJSON(keyOf(rec.endpoint), rec);
  return json(200, { ok: true });
}

export const config = { path: "/api/push" };
