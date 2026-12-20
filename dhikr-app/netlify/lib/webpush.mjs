// Web Push with Node's own crypto only (no package): message encryption RFC 8291 (aes128gcm)
// and server identification VAPID RFC 8292 (ES256 JWT).
import crypto from "node:crypto";

export const b64u = buf => Buffer.from(buf).toString("base64url");
export const unb64u = s => Buffer.from(s, "base64url");

/** VAPID keys: public = 65-byte uncompressed P-256 point, private = 32-byte d (both base64url). */
export function generateVapidKeys() {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  return { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(ecdh.getPrivateKey()) };
}

function privateKeyObject(publicKey, privateKey) {
  const pub = unb64u(publicKey);
  return crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", d: privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: "jwk",
  });
}

/** Authorization header value for one push service. */
export function vapidAuth(endpoint, { publicKey, privateKey, subject }, now = Date.now()) {
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign("sha256", Buffer.from(`${header}.${claims}`), { key: privateKeyObject(publicKey, privateKey), dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${publicKey}`;
}

/** Encrypts a payload for one subscription (keys.p256dh, keys.auth). Returns the request body. */
export function encrypt(payload, keys, { salt = crypto.randomBytes(16), ecdh = null } = {}) {
  const uaPublic = unb64u(keys.p256dh), auth = unb64u(keys.auth);
  if (uaPublic.length !== 65 || auth.length !== 16) throw new Error("bad subscription keys");
  if (!ecdh) { ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys(); }
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]), 32));
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const head = Buffer.alloc(21);
  salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPublic, body]);
}

/** Sends one notification. Returns the push service's HTTP status (404/410 = subscription is gone). */
export async function sendPush(sub, payload, vapid, { ttl = 3600, fetchImpl = fetch } = {}) {
  const res = await fetchImpl(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: vapidAuth(sub.endpoint, vapid),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: "high",
    },
    body: encrypt(JSON.stringify(payload), sub.keys),
  });
  return res.status;
}
