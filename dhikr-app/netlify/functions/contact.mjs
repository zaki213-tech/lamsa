// POST /api/contact { name, email, message, website }  → emails the message to the support inbox.
//
// The inbox address and the sending key are NOT in this code (the repository is public):
//   CONTACT_TO      the support inbox (Netlify environment variable)
//   RESEND_API_KEY  key of the Resend account that sends the email (Netlify environment variable)
//   CONTACT_FROM    optional sender, default "Lamsa <onboarding@resend.dev>" (needs no domain;
//                   Resend then delivers only to the account's own address, which is CONTACT_TO)
// The user's email is only put in Reply-To so the team can answer; nothing is stored.
// Abuse guards: hidden "website" field (bots fill it), same-site Origin only, size limits,
// 3 messages per hour and 6 per day from one address (kept as a salted hash), 90 a day in all.
import crypto from "node:crypto";
import { store } from "../lib/store.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const LIMITS = { hour: 3, day: 6, all: 90 };
const EMAIL = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
// Keep line breaks and tabs in the message; drop other control and invisible direction characters.
const clean = (v, max, multiline) => String(v ?? "")
  .replace(multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, multiline ? "" : " ")
  .trim().slice(0, max + 1);

export async function handler(req, context = {}, { fetchImpl = fetch, now = Date.now() } = {}) {
  if (req.method !== "POST") return json(405, { error: "method" });
  const origin = req.headers.get("origin");
  try { if (!origin || new URL(origin).host !== new URL(req.url).host) return json(403, { error: "origin" }); }
  catch { return json(403, { error: "origin" }); }
  const raw = await req.text();
  if (raw.length > 8192) return json(413, { error: "too large" });
  let b; try { b = JSON.parse(raw); } catch { return json(400, { error: "json" }); }
  if (!b || typeof b !== "object") return json(400, { error: "json" });
  if (b.website) return json(200, { ok: true });   // honeypot: look successful, send nothing

  const name = clean(b.name, 80), email = clean(b.email, 120), message = clean(b.message, 2000, true);
  if (!name || name.length > 80) return json(400, { error: "name" });
  if (email.length > 120 || !EMAIL.test(email)) return json(400, { error: "email" });
  if (message.length < 5 || message.length > 2000) return json(400, { error: "message" });

  const to = process.env.CONTACT_TO, key = process.env.RESEND_API_KEY;
  if (!to || !key) return json(503, { error: "unavailable" });

  // rate limits (the address itself is never stored, only a salted hash)
  const s = await store("contact");
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const who = "a/" + crypto.createHash("sha256").update((process.env.CONTACT_SALT || key) + "|" + ip).digest("hex").slice(0, 32);
  const day = "d/" + new Date(now).toISOString().slice(0, 10);
  const times = ((await s.get(who, { type: "json" })) || []).filter(t => now - t < 864e5);
  const total = (await s.get(day, { type: "json" })) || 0;
  if (times.filter(t => now - t < 36e5).length >= LIMITS.hour || times.length >= LIMITS.day || total >= LIMITS.all)
    return json(429, { error: "limit" });

  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM || "Lamsa <onboarding@resend.dev>",
      to: [to],
      reply_to: email,
      subject: "لمسة · رسالة من " + name,
      text: `الاسم: ${name}\nالبريد: ${email}\n\n${message}\n\n— أُرسلت من نموذج «اتصل بنا» في تطبيق لمسة`,
    }),
  }).catch(() => null);
  if (!res || !res.ok) {
    console.log(JSON.stringify({ contact: "send failed", status: res?.status ?? "network" }));
    return json(502, { error: "send" });
  }
  await s.setJSON(who, [...times, now]);
  await s.setJSON(day, total + 1);
  return json(200, { ok: true });
}

export default (req, context) => handler(req, context);
export const config = { path: "/api/contact" };
