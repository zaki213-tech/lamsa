// Tests for the support form server (netlify/functions/contact.mjs). Run: npm test
import assert from "node:assert/strict";
import fs from "node:fs";
import { setStore } from "../netlify/lib/store.mjs";
import { handler } from "../netlify/functions/contact.mjs";

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ✓", name); }
  catch (e) { failed++; console.log("  ✗", name, "\n    ", e.message.split("\n")[0]); }
}
function memoryStore() {
  const m = new Map();
  return { m, async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; }, async setJSON(k, v) { m.set(k, JSON.stringify(v)); }, async delete(k) { m.delete(k); } };
}
const SITE = "https://lamsatok.netlify.app";
const req = (body, { origin = SITE, method = "POST", raw } = {}) => new Request(SITE + "/api/contact", {
  method, headers: origin ? { origin, "content-type": "application/json" } : {}, body: method === "GET" ? undefined : raw ?? JSON.stringify(body) });
const good = { name: "أحمد", email: "ahmed@example.com", message: "الزر لا يعمل في صفحة القرآن", website: "" };
const ctx = (ip = "1.2.3.4") => ({ ip });

console.log("support form tests\n");

await test("sends the message to the inbox from the environment, Reply-To is the user", async () => {
  setStore(memoryStore(), "contact");
  process.env.CONTACT_TO = "inbox@test.invalid"; process.env.RESEND_API_KEY = "re_test_key";
  const sent = [];
  const r = await handler(req(good), ctx(), { fetchImpl: async (url, o) => { sent.push({ url, o }); return { ok: true, status: 200 }; } });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.resend.com/emails");
  assert.equal(sent[0].o.headers.authorization, "Bearer re_test_key");
  const b = JSON.parse(sent[0].o.body);
  assert.deepEqual(b.to, ["inbox@test.invalid"]);
  assert.equal(b.reply_to, "ahmed@example.com");
  assert.match(b.subject, /أحمد/);
  assert.match(b.text, /الزر لا يعمل/);
  assert.equal(b.html, undefined);   // plain text only: nothing the user types can become HTML
});

await test("rejects bad input, other sites and other methods; honeypot sends nothing", async () => {
  setStore(memoryStore(), "contact");
  let calls = 0; const fetchImpl = async () => (calls++, { ok: true });
  const run = (b, o) => handler(req(b, o), ctx(), { fetchImpl });
  assert.equal((await run({ ...good, name: " " })).status, 400);
  assert.equal((await run({ ...good, email: "not-an-email" })).status, 400);
  assert.equal((await run({ ...good, email: "a@b.c\nBcc: x@y.z" })).status, 400);
  assert.equal((await run({ ...good, message: "hi" })).status, 400);
  assert.equal((await run({ ...good, message: "x".repeat(2001) })).status, 400);
  assert.equal((await run(good, { origin: "https://evil.example" })).status, 403);
  assert.equal((await run(good, { origin: null })).status, 403);
  assert.equal((await run(null, { raw: "{" })).status, 400);
  assert.equal((await run(null, { raw: "x".repeat(9000) })).status, 413);
  assert.equal((await handler(req(null, { method: "GET" }), ctx(), { fetchImpl })).status, 405);
  const bot = await run({ ...good, website: "http://spam" });
  assert.equal(bot.status, 200);
  assert.equal(calls, 0);
});

await test("limits: 3 an hour from one address, others still can send; not configured → 503", async () => {
  const s = memoryStore(); setStore(s, "contact");
  const fetchImpl = async () => ({ ok: true });
  const now = Date.parse("2026-12-21T10:00:00Z");
  for (let i = 0; i < 3; i++) assert.equal((await handler(req(good), ctx(), { fetchImpl, now: now + i })).status, 200);
  assert.equal((await handler(req(good), ctx(), { fetchImpl, now: now + 10 })).status, 429);
  assert.equal((await handler(req(good), ctx("5.6.7.8"), { fetchImpl, now: now + 11 })).status, 200);
  assert.equal((await handler(req(good), ctx(), { fetchImpl, now: now + 2 * 36e5 })).status, 200);   // an hour later
  // the address is not stored, only a hash
  assert.ok([...s.m.keys()].every(k => !k.includes("1.2.3.4")));
  // a failed send does not count and says so
  assert.equal((await handler(req(good), ctx("9.9.9.9"), { fetchImpl: async () => ({ ok: false, status: 422 }) })).status, 502);
  delete process.env.RESEND_API_KEY;
  assert.equal((await handler(req(good), ctx("8.8.8.8"), { fetchImpl })).status, 503);
});

await test("the inbox address and the key are not in the app or the server code", async () => {
  for (const f of ["netlify/functions/contact.mjs", "public/app.js", "public/index.html", "public/i18n.js"]) {
    const src = fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.doesNotMatch(src, /@gmail\.com|re_[A-Za-z0-9]{10,}/, f);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
