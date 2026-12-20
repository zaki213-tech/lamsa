// Notification server tests (no network, no Netlify): Web Push encryption as a browser decrypts it,
// VAPID signature, /api/push validation, and the every-minute sender (on time, once, removes dead phones).
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { encrypt, vapidAuth, generateVapidKeys, b64u, unb64u } from "../netlify/lib/webpush.mjs";
import { setStore } from "../netlify/lib/store.mjs";
import { VAPID_PUBLIC_KEY } from "../netlify/lib/config.mjs";
import push, { keyOf } from "../netlify/functions/push.mjs";
import { tick } from "../netlify/functions/push-tick.mjs";

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ✓", name); }
  catch (e) { failed++; console.log("  ✗", name, "\n    ", e.message.split("\n")[0]); }
}
console.log("\nnotification server tests\n");

// A fake phone: its own key pair + auth secret, and the browser-side decryption (RFC 8291).
function fakePhone(host = "fcm.googleapis.com") {
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  const sub = { endpoint: `https://${host}/fcm/send/${crypto.randomBytes(8).toString("hex")}`, keys: { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(auth) } };
  const decrypt = body => {
    const salt = body.subarray(0, 16), idlen = body[20], asPublic = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
    const shared = ecdh.computeSecret(asPublic);
    const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), asPublic]), 32));
    const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
    const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
    const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
    d.setAuthTag(ct.subarray(ct.length - 16));
    const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
    assert.equal(plain[plain.length - 1], 2, "last-record delimiter");
    return JSON.parse(plain.subarray(0, -1).toString());
  };
  return { sub, decrypt };
}

function memoryStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix = "" } = {}) { return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; },
  };
}
const req = (method, body) => new Request("https://x/api/push", { method, body: JSON.stringify(body) });

await test("encryption: a browser can decrypt the message (RFC 8291 aes128gcm)", async () => {
  const { sub, decrypt } = fakePhone();
  const msg = { title: "حان الآن وقت صلاة الظهر", body: "لمسة", url: "./" };
  const body = encrypt(JSON.stringify(msg), sub.keys);
  assert.equal(body.readUInt32BE(16), 4096);
  assert.deepEqual(decrypt(body), msg);
});

await test("VAPID: signed JWT verifies with the public key, audience = push service origin", async () => {
  const keys = { ...generateVapidKeys(), subject: "https://lamsatok.netlify.app" };
  const h = vapidAuth("https://fcm.googleapis.com/fcm/send/abc", keys);
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h);
  assert.equal(k, keys.publicKey);
  const [head, claims, sig] = jwt.split(".");
  const pub = unb64u(keys.publicKey);
  const key = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)) }, format: "jwk" });
  assert.ok(crypto.verify("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" }, unb64u(sig)));
  const c = JSON.parse(unb64u(claims));
  assert.equal(c.aud, "https://fcm.googleapis.com");
  assert.ok(c.exp > Date.now() / 1000 && c.exp <= Date.now() / 1000 + 24 * 3600);
});

await test("/api/push: saves a phone (location rounded to ~10 km), rejects bad input, forgets on DELETE", async () => {
  const s = memoryStore(); setStore(s);
  const { sub } = fakePhone();
  let r = await push(req("POST", { subscription: sub, lat: 36.16531, lng: 1.33452, tz: "Africa/Algiers", lang: "fr", prayers: true, adhkar: false }));
  assert.equal(r.status, 200);
  const rec = await s.get(keyOf(sub.endpoint));
  assert.deepEqual([rec.lat, rec.lng, rec.tz, rec.lang, rec.prayers, rec.adhkar], [36.2, 1.3, "Africa/Algiers", "fr", true, false]);
  // only real push services (the server posts to this URL)
  r = await push(req("POST", { subscription: fakePhone("evil.example.com").sub, lat: 36, lng: 3, tz: "Africa/Algiers" }));
  assert.equal(r.status, 400);
  r = await push(req("POST", { subscription: sub, lat: 36, lng: 3, tz: "Mars/Olympus" }));
  assert.equal(r.status, 400);
  r = await push(req("POST", { subscription: sub, lat: "x", lng: 3, tz: "Africa/Algiers" }));
  assert.equal(r.status, 400);
  r = await push(new Request("https://x/api/push", { method: "POST", body: "x".repeat(5000) }));
  assert.equal(r.status, 413);
  r = await push(req("GET"));
  assert.equal(r.status, 405);
  r = await push(req("DELETE", { endpoint: sub.endpoint }));
  assert.equal(r.status, 200);
  assert.equal(await s.get(keyOf(sub.endpoint)), null);
});

await test("every minute: sends Dhuhr on time in the phone's language, only once, removes phones that are gone", async () => {
  const s = memoryStore(); setStore(s);
  const keys = generateVapidKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey; process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  const a = fakePhone(), b = fakePhone("web.push.apple.com");
  await push(req("POST", { subscription: a.sub, lat: 36.75, lng: 3.06, tz: "Africa/Algiers", lang: "ar" }));
  await push(req("POST", { subscription: b.sub, lat: 36.75, lng: 3.06, tz: "Africa/Algiers", lang: "en", prayers: false, adhkar: true }));
  const posts = [];
  const fetchImpl = async (url, opt) => { posts.push({ url, opt }); return { status: url === b.sub.endpoint && posts.length > 5 ? 410 : 201 }; };

  // Dhuhr in Algiers on 19 Dec 2026 is 12:46.
  await s.setJSON("meta/last-run", { at: +new Date("2026-12-19T12:45:00+01:00") });
  let r = await tick(new Date("2026-12-19T12:46:00+01:00"), { fetchImpl });
  assert.deepEqual([r.sent, posts.length], [1, 1]);
  assert.equal(posts[0].url, a.sub.endpoint);
  assert.equal(posts[0].opt.headers["Content-Encoding"], "aes128gcm");
  assert.match(posts[0].opt.headers.Authorization, /^vapid t=.+, k=/);
  assert.deepEqual(a.decrypt(posts[0].opt.body), { title: "حان الآن وقت صلاة الظهر", body: "لمسة: رفيقك في ذكرك، أينما كنت", url: "./", tag: "prayer", lang: "ar" });

  r = await tick(new Date("2026-12-19T12:47:00+01:00"), { fetchImpl });
  assert.equal(r.sent, 0, "sent twice");

  // Evening adhkar: Asr 15:16 + 20 min = 15:36 → both phones (b only wants adhkar, in English).
  await s.setJSON("meta/last-run", { at: +new Date("2026-12-19T15:35:00+01:00") });
  posts.length = 0;
  r = await tick(new Date("2026-12-19T15:36:00+01:00"), { fetchImpl });
  assert.equal(r.sent, 2);
  const en = posts.find(p => p.url === b.sub.endpoint);
  assert.deepEqual(b.decrypt(en.opt.body), { title: "Time for the evening adhkar", body: "Tap to listen", url: "./?go=evening", tag: "adhkar", lang: "en" });

  // A missed hour does not send old notifications (looks back 5 minutes at most).
  await s.setJSON("meta/last-run", { at: +new Date("2026-12-19T10:00:00+01:00") });
  posts.length = 0;
  r = await tick(new Date("2026-12-19T13:00:00+01:00"), { fetchImpl });
  assert.equal(r.sent, 0);

  // The push service says the phone is gone (410) → it is removed.
  for (let i = 0; i < 6; i++) posts.push({});
  await s.setJSON("meta/last-run", { at: +new Date("2026-12-19T15:35:00+01:00") });
  r = await tick(new Date("2026-12-19T15:36:00+01:00"), { fetchImpl });
  assert.equal(r.gone, 1);
  assert.equal(await s.get(keyOf(b.sub.endpoint)), null);
  assert.ok(await s.get(keyOf(a.sub.endpoint)));
});

await test("the app and the server use the same public key", async () => {
  const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.ok(app.includes(`"${VAPID_PUBLIC_KEY}"`));
  const unb = VAPID_PUBLIC_KEY;
  assert.equal(unb64u(unb).length, 65);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
