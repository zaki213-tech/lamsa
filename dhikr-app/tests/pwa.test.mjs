// End-to-end tests for the PWA. Run: npm test
// Needs Playwright + Chromium (npm install && npx playwright install chromium).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { createServer } from "../scripts/serve.mjs";
import fs from "node:fs";
import os from "node:os";
import vm from "node:vm";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = createServer().listen(0);
const URL0 = `http://localhost:${server.address().port}/`;

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ✓", name); }
  catch (e) { failed++; console.log("  ✗", name, "\n    ", process.env.DBG ? e.message : e.message.split("\n")[0]); }
}

const browser = await chromium.launch();
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(e.message));
  page.on("console", m => m.type() === "error" && page.errors.push(m.text()));
  // Quran audio is external: intercept it so tests don't need the internet.
  page.quranRequests = [];
  await ctx.route("https://*.mp3quran.net/**", r => { page.quranRequests.push(r.request().url()); r.fulfill({ status: 200, contentType: "audio/mpeg", body: "" }); });
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", e => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
  });
  return { ctx, page };
}

console.log("dhikr-app PWA tests\n");

await test("hosting headers from _headers are applied", async () => {
  const sw = await fetch(URL0 + "sw.js");
  assert.equal(sw.headers.get("cache-control"), "no-cache");
  const man = await fetch(URL0 + "manifest.webmanifest");
  assert.match(man.headers.get("content-type"), /manifest\+json/);
  const home = await fetch(URL0);
  assert.match(home.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal((await fetch(URL0 + "_headers")).status, 404);
});

await test("manifest is installable and every icon exists", async () => {
  const m = await (await fetch(URL0 + "manifest.webmanifest")).json();
  for (const k of ["name", "short_name", "start_url", "display", "icons"]) assert.ok(m[k], "missing " + k);
  assert.equal(m.display, "standalone");
  assert.ok(m.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
  for (const i of m.icons) assert.equal((await fetch(URL0 + i.src)).status, 200, i.src);
});

await test("home loads with no JS errors and no CSP violations", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  assert.ok(await page.textContent("#nowTitle"));
  assert.deepEqual(page.errors, []);
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await ctx.close();
});

for (const [hour, title] of [[7, "أذكار الصباح"], [17, "أذكار المساء"], [1, "أذكار وأدعية"]]) {
  await test(`time-based dhikr at ${hour}:00 → ${title}`, async () => {
    const { ctx, page } = await newPage();
    await page.clock.setFixedTime(new Date(2026, 0, 10, hour, 0));
    await page.goto(URL0);
    assert.equal(await page.textContent("#nowTitle"), title);
    await page.click("#nowPlay");
    assert.equal(await page.textContent("#dTitle"), title);
    assert.ok((await page.textContent("#dText")).length > 5);
    await ctx.close();
  });
}

await test("each dhikr button opens its list, back returns home", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  for (const g of ["morning", "evening", "random"]) {
    await page.click(`[data-go=${g}]`);
    assert.ok(await page.isVisible("#dhikr"));
    assert.match(await page.textContent("#dMeta"), /من/);
    await page.click("#dhikr [data-back]");
    assert.ok(await page.isVisible("#home"));
  }
  await ctx.close();
});

await test("Quran: 114 surahs, search, plays the right file, remembers it", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.click("[data-go=quran]");
  assert.equal(await page.locator(".sura").count(), 114);
  await page.fill("#q", "الكهف");
  assert.equal(await page.locator(".sura").count(), 1);
  await page.click(".sura");
  assert.equal(await page.evaluate(() => document.querySelector("#player").src), "https://server8.mp3quran.net/afs/018.mp3");
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.last))).sura, 18);
  await page.click("#quran [data-back]");
  assert.ok(await page.isVisible("#cont"));
  assert.match(await page.textContent("#cont"), /الكهف/);
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await ctx.close();
});

await test("service worker installs and the app works fully offline", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), "SW not controlling page");
  await ctx.setOffline(true);
  await page.reload();
  assert.ok(await page.isVisible("#offline"), "offline banner not shown");
  await page.click("[data-go=morning]");
  assert.ok((await page.textContent("#dText")).length > 5);
  // A URL with a query string (e.g. a future NFC link) must also open offline.
  await page.goto(URL0 + "?src=nfc");
  assert.ok(await page.textContent("#nowTitle"));
  assert.deepEqual(page.errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
  await ctx.close();
});

await test("weak network (connected but nothing arrives): the NFC link opens from the phone within seconds", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // The page request hangs, like mobile data with no real signal.
  await ctx.route(u => u.pathname === "/" && u.search === "?src=nfc", () => {});
  const t0 = Date.now();
  await page.goto(URL0 + "?src=nfc", { timeout: 8000 });
  await page.waitForSelector("#dhikr:not(.hidden)", { timeout: 8000 });
  assert.ok(Date.now() - t0 < 7000, "took " + (Date.now() - t0) + " ms");
  await ctx.close();
});

await test("Chrome reports the app as installable", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await ctx.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors, []);
  await ctx.close();
});

await test("install hint shows on the 2nd visit (iPhone)", async () => {
  const { ctx, page } = await newPage({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1" });
  await page.goto(URL0);
  assert.ok(await page.isHidden("#install"));
  await page.reload();
  assert.ok(await page.isVisible("#install"));
  await page.click("#installX");
  await page.reload();
  assert.ok(await page.isHidden("#install"), "should stay hidden after dismiss");
  await ctx.close();
});

await test("dhikr screen: next/previous buttons, evening note, credits line", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.click("[data-go=evening]");
  const first = await page.textContent("#dText");
  await page.click("#dNext");
  assert.notEqual(await page.textContent("#dText"), first);
  assert.match(await page.textContent("#dMeta"), /^.*2 من \d+/);
  await page.click("#dPrev");
  assert.equal(await page.textContent("#dText"), first);
  const iNote = await page.evaluate(() => ADHKAR.evening.findIndex((d, i) => d.note && !ADHKAR.evening[i + 1]?.note));
  assert.ok(iNote >= 0, "evening list should carry at least one note");
  await page.evaluate(i => { qi = i; render(); }, iNote);
  assert.ok(await page.isVisible("#dNote"));
  assert.match(await page.textContent("#dNote"), /^في المساء: /);
  await page.click("#dNext");
  assert.ok(await page.isHidden("#dNote"));
  assert.match(await page.textContent("#credits"), /حصن المسلم.*حمد الدريهم/);
  await ctx.close();
});

await test("prayer times: 5 prayers, next one highlighted with countdown, city choice is kept", async () => {
  const { ctx, page } = await newPage({ timezoneId: "Africa/Algiers" });
  await page.clock.setFixedTime(new Date("2026-12-19T13:30:00+01:00"));
  await page.goto(URL0);
  assert.equal(await page.locator("#pRow .pr").count(), 5);
  assert.match(await page.textContent("#pNext"), /^العصر · 15:1\d$/);   // Algiers, 19 Dec: Asr ≈ 15:16
  assert.match(await page.textContent("#pLeft"), /^01:[34]\d:\d\d$/);
  assert.match(await page.textContent("#pRow .pr.next"), /العصر/);
  assert.match(await page.textContent("#pRow"), /الظهر12:4\d/);
  await page.click("#pCity");
  await page.click("#cities [data-c='4']");                                // الشلف (further west: later times)
  assert.ok(await page.isHidden("#citySheet"));
  assert.equal(await page.textContent("#pCityName"), "الشلف");
  assert.match(await page.textContent("#pRow"), /الظهر12:5\d/);
  await page.reload();
  assert.equal(await page.textContent("#pCityName"), "الشلف");
  await ctx.close();
});

await test("my stats: adhkar heard today, 7-day bars, streak", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  assert.equal(await page.textContent("#sToday"), "0");
  assert.equal(await page.locator("#sBars .bar7").count(), 7);
  await page.evaluate(() => {
    const st = {}, d = new Date(); d.setDate(d.getDate() - 1);
    st[dayKey(d)] = { d: 5, q: 0 };
    store.set("stats", st);
    track("d", 3); track("q", 125); renderStats();
  });
  assert.equal(await page.textContent("#sToday"), "3");
  assert.equal(await page.textContent("#sQuran"), "2");
  assert.equal(await page.textContent("#sStreak"), "2");
  assert.equal(await page.textContent("#sBars .bar7.today em"), "3");
  await ctx.close();
});

/* ---------- Adhkar audio ---------- */
// A throwaway copy of the app with 2 fake "recordings" (tones padded with silence), run through the real pipeline.
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "dhikr-test-"));
fs.cpSync(path.join(APP, "public"), path.join(TMP, "public"), { recursive: true });
fs.rmSync(path.join(TMP, "public/audio"), { recursive: true, force: true });
fs.mkdirSync(path.join(TMP, "recordings"));
const tone = (file, sec) => execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", `sine=f=440:d=${sec}`,
  "-af", "adelay=1000,apad=pad_dur=1", "-ac", "2", path.join(TMP, "recordings", file)]);
// Pick test items from the real content: A (first), B (no recording → phone voice),
// R (first item said 3 times, after B) and C (the item after R: listed, but its file is missing).
const content = { self: {} }; vm.runInNewContext(fs.readFileSync(path.join(APP, "public/content.js"), "utf8"), content);
const M = content.self.ADHKAR.morning;
const iR = M.findIndex((d, i) => i >= 2 && d.n === 3);
const A = M[0].id, B = M[1].id, R = M[iR].id, C = M[iR + 1].id;
tone(A + ".wav", 1.5);  // 1 s silence + 1.5 s voice + 1 s silence
tone(R + ".m4a", 0.8);  // must be said 3 times
tone("zz99.wav", 0.5);  // not an id: must be ignored
const prep = execFileSync("node", [path.join(APP, "scripts/prepare-audio.mjs")], { env: { ...process.env, DHIKR_ROOT: TMP } }).toString();
const list = JSON.parse(fs.readFileSync(path.join(TMP, "public/audio/list.json")));
// C is listed but its file is missing: the app must fall back to the phone voice.
fs.writeFileSync(path.join(TMP, "public/audio/list.json"), JSON.stringify({ files: [...list.files, { id: C, v: "gone" }] }));
const audioServer = createServer(path.join(TMP, "public")).listen(0);
const AU = `http://localhost:${audioServer.address().port}/`;

await test("recordings: trimmed, levelled, mono 64k MP3, listed with version", async () => {
  assert.deepEqual(list.files.map(f => f.id).sort(), [A, R].sort());
  const a = list.files.find(f => f.id === A);
  assert.ok(a.sec > 1.3 && a.sec < 2.2, `silence not trimmed: ${a.sec}s`);
  assert.match(a.v, /^[0-9a-f]{8}$/);
  const info = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=channels,bit_rate", "-of", "csv=p=0",
    path.join(TMP, "public/audio", A + ".mp3")]).toString().trim();
  assert.equal(info, "1,64000");
  assert.match(prep, /Ignored.*zz99/);
});

await test("dhikr with a recording plays the MP3, then the next one uses phone voice", async () => {
  const { ctx, page } = await newPage();
  await page.goto(AU);
  await page.waitForFunction(id => audioReady.has(id), A);
  await page.click("[data-go=morning]");
  await page.waitForFunction(id => !document.querySelector("#player").paused && document.querySelector("#player").src.includes(id + ".mp3?v="), A, { timeout: 5000 });
  const textB = await page.evaluate(() => ADHKAR.morning[1].text);
  await page.waitForFunction(t => document.querySelector("#dText").textContent === t, textB, { timeout: 8000 });
  assert.ok(await page.evaluate(() => usingTTS), "B has no recording: should use phone voice");
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await ctx.close();
});

await test("repeat count replays the recording n times; missing file falls back to phone voice", async () => {
  const { ctx, page } = await newPage();
  await page.goto(AU);
  await page.waitForFunction(id => audioReady.has(id), R);
  await page.click("[data-go=morning]");
  await page.evaluate(i => {
    window.__plays = 0; document.querySelector("#player").addEventListener("playing", () => window.__plays++);
    qi = i; rep = 0; render(); sayCurrent();           // R, n = 3
  }, iR);
  assert.match(await page.textContent("#dMeta"), /1 \/ 3/);
  const textC = await page.evaluate(i => ADHKAR.morning[i + 1].text, iR);
  await page.waitForFunction(t => document.querySelector("#dText").textContent === t, textC, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__plays), 3);
  await page.waitForFunction(id => !audioReady.has(id) && usingTTS, C, { timeout: 5000 });
  await ctx.close();
});

await test("pause keeps the position; play continues from there", async () => {
  const { ctx, page } = await newPage();
  await page.goto(AU);
  await page.waitForFunction(id => audioReady.has(id), A);
  await page.click("[data-go=morning]");
  await page.waitForFunction(() => document.querySelector("#player").currentTime > 0.5, null, { timeout: 5000 });
  await page.click("#dPlay");
  const t = await page.evaluate(() => document.querySelector("#player").currentTime);
  assert.ok(await page.evaluate(() => document.querySelector("#player").paused));
  await page.waitForTimeout(400);
  await page.click("#dPlay");
  await page.waitForFunction(() => !document.querySelector("#player").paused);
  assert.ok(await page.evaluate(() => document.querySelector("#player").currentTime) >= t - 0.05, "restarted from 0 instead of resuming");
  await ctx.close();
});

await test("recordings are saved on the phone and play offline (with seeking)", async () => {
  const { ctx, page } = await newPage();
  await page.goto(AU);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => (await (await caches.open("dhikr-audio")).keys()).length === 3, null, { timeout: 8000, polling: 300 });
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  await page.click("[data-go=morning]");
  await page.waitForFunction(id => !document.querySelector("#player").paused && document.querySelector("#player").src.includes(id + ".mp3"), A, { timeout: 5000 });
  const r = await page.evaluate(async id => {
    const res = await fetch(audioUrl(id), { headers: { Range: "bytes=100-199" } });
    return [res.status, (await res.arrayBuffer()).byteLength, res.headers.get("content-range")];
  }, A);
  assert.equal(r[0], 206); assert.equal(r[1], 100); assert.match(r[2], /^bytes 100-199\//);
  await ctx.close();
});

await test("location is asked once: a later visit without permission keeps the saved city and does not ask again", async () => {
  const { ctx, page } = await newPage();
  // Like Safari on iPhone: the permission is back to "prompt" on every visit.
  await page.addInitScript(() => {
    window.__asks = 0;
    navigator.permissions.query = async () => ({ state: "prompt" });
    navigator.geolocation.getCurrentPosition = ok => { window.__asks++; ok({ coords: { latitude: 36.17, longitude: 1.34 } }); };
  });
  await page.goto(URL0);   // first visit: asked once
  await page.waitForFunction(() => document.querySelector("#pCityName").textContent === "الشلف", null, { polling: 200 });
  assert.equal(await page.evaluate(() => window.__asks), 1);
  await page.goto(URL0 + "?src=nfc");   // tag tapped again: no new question, same city
  await page.waitForSelector("#dhikr:not(.hidden)");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.equal(await page.evaluate(() => window.__asks), 0);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("city")).ci), 4);
  await ctx.close();
});

await test("Quran: download a surah, it plays offline from the phone (with seeking), and can be deleted", async () => {
  const { ctx, page } = await newPage();
  const mp3 = Buffer.alloc(300000, 7);
  await ctx.route("https://cdn.mp3quran.net/**", r => r.fulfill({ status: 200, contentType: "audio/mpeg", headers: { "Access-Control-Allow-Origin": "*" }, body: mp3 }));
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.click("[data-go=quran]");
  await page.click('[data-dl="36"]');
  await page.waitForSelector('[data-dl="36"].done', { timeout: 10000 });
  assert.match(await page.textContent("#dlInfo"), /1 سورة/);
  await ctx.setOffline(true);
  await page.reload();
  await page.click("[data-go=quran]");
  await page.waitForSelector('[data-dl="36"].done');
  assert.ok(await page.isVisible('.sura.off[data-i="2"]'), "not-downloaded surahs are dimmed offline");
  await page.click('.sura[data-i="36"] span');
  assert.match(await page.evaluate(() => document.querySelector("#player").src), /quran-audio\/036\.mp3$/);
  const r = await page.evaluate(async () => {
    const res = await fetch("quran-audio/036.mp3", { headers: { Range: "bytes=1000-1099" } });
    return [res.status, (await res.arrayBuffer()).byteLength, res.headers.get("content-range")];
  });
  assert.deepEqual(r, [206, 100, "bytes 1000-1099/300000"]);
  // a surah that isn't downloaded says it needs the internet
  let msg = "";
  page.once("dialog", d => { msg = d.message(); d.accept(); });
  await page.click('.sura[data-i="2"] span');
  assert.match(msg, /غير محمّلة/);
  page.once("dialog", d => d.accept());
  await page.click('[data-dl="36"]');
  await page.waitForSelector('[data-dl="36"]:not(.done)');
  assert.ok(await page.isHidden("#dlInfo"));
  await ctx.close();
});

await test("GPS: prayer times, clock and city follow the phone's location; a chosen city overrides it", async () => {
  const { ctx, page } = await newPage({ timezoneId: "Africa/Algiers", permissions: ["geolocation"], geolocation: { latitude: 36.17, longitude: 1.34 } });
  await page.clock.setFixedTime(new Date("2026-12-19T13:30:00+01:00"));
  await page.goto(URL0);
  await page.waitForFunction(() => document.querySelector("#pCity").classList.contains("auto"), null, { polling: 200 });
  assert.equal(await page.textContent("#pCityName"), "الشلف");
  assert.match(await page.textContent("#pRow"), /الظهر12:5\d/);   // Chlef, not Algiers (12:4x)
  assert.equal(await page.textContent("#clock"), "13:30");
  assert.equal(await page.textContent(".slogan"), "رفيقك في ذكرك، أينما كنت");
  // far from any listed city → "my location"
  await ctx.setGeolocation({ latitude: 30.0, longitude: 5.0 });
  await page.click("#pCity"); await page.click("#cityLoc");
  await page.waitForFunction(() => document.querySelector("#pCityName").textContent === "موقعي الحالي", null, { polling: 200 });
  // choosing a city switches GPS off, and stays after reload
  await page.click("#pCity"); await page.click("#cities [data-c='0']");
  await page.reload();
  assert.equal(await page.textContent("#pCityName"), "الجزائر العاصمة");
  assert.equal(await page.evaluate(() => document.querySelector("#pCity").classList.contains("auto")), false);
  await ctx.close();
});

await test("Quran search: by name (any spelling or number) and by verse words", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.click("[data-go=quran]");
  for (const [q, n] of [["ياسين", "36"], ["36", "36"], ["اخلاص", "112"], ["تبارك", "67"], ["kahf", "18"]]) {
    await page.fill("#q", q);
    assert.deepEqual(await page.$$eval(".sura .n", e => e.map(x => x.textContent)), [n], q);
  }
  await page.click("#tabAyah");
  assert.equal(await page.inputValue("#q"), "");
  await page.fill("#q", "ان مع العسر يسرا");
  await page.waitForSelector("#ayat .ayah");
  assert.match(await page.textContent("#ayat .ayah .ref"), /الشرح · الآية 5/);
  assert.ok(await page.locator("#ayat .ayah >> nth=0 >> mark").count() >= 3);
  await page.fill("#q", "انا اعطيناك الكوتر");   // typo: ت instead of ث
  await page.waitForFunction(() => /الكوثر/.test(document.querySelector("#ayat .ayah .ref")?.textContent || ""));
  await page.click("#ayat .ayah");
  assert.equal(await page.evaluate(() => document.querySelector("#player").src), "https://server8.mp3quran.net/afs/108.mp3");
  await page.fill("#q", "كلمات غير موجودة اطلاقا");
  await page.waitForFunction(() => /لم نجد/.test(document.querySelector("#ayat").textContent));
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await ctx.close();
});

await test("adhkar & duas: 58 adhkar, each verified in Bukhari or Muslim with its number shown", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  const r = await page.evaluate(() => [ADHKAR.random.length, ADHKAR.random.filter(x => x.ref && (x.ref.b.length || x.ref.m.length)).length]);
  assert.deepEqual(r, [58, 58]);
  await page.click("[data-go=random]");
  for (let i = 0; i < 3; i++) {
    assert.ok(await page.isVisible("#dRef"));
    assert.match(await page.textContent("#dRef"), /^(رواه البخاري|رواه مسلم|متفق عليه: البخاري) \(?[\d ،a-z-]+/);
    await page.click("#dNext");
  }
  // the sleep dhikr with al-Ikhlas and al-Mu'awwidhat: Bukhari 5017, repeated 3 times by the app
  const s = await page.evaluate(() => ADHKAR.random.find(x => x.id === "h2-01"));
  assert.deepEqual([s.n, s.ref.b[0]], [3, "5017"]);
  await ctx.close();
});

await test("notifications: turn on (prayers only), saved with time zone and place, turn off", async () => {
  const { ctx, page } = await newPage({ timezoneId: "Africa/Algiers" });
  const calls = [];
  await ctx.route("**/api/push", r => { calls.push({ method: r.request().method(), body: JSON.parse(r.request().postData() || "{}") }); r.fulfill({ status: 200, contentType: "application/json", body: "{\"ok\":true}" }); });
  await page.addInitScript(() => {
    // headless Chromium has no push service: simulate the phone's subscription
    let sub = null;
    Notification.requestPermission = async () => "granted";
    PushManager.prototype.getSubscription = async () => sub;
    PushManager.prototype.subscribe = async () => (sub = {
      endpoint: "https://fcm.googleapis.com/fcm/send/test", toJSON(){ return { endpoint: this.endpoint, keys: { p256dh: "BAAA", auth: "AAAA" } }; },
      unsubscribe: async () => { sub = null; return true; } });
  });
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.click("#notifBtn");
  await page.click("label.sw:has(#nAdhkar)");
  await page.click("#notifGo");
  await page.waitForFunction(() => document.querySelector("#notifBtn").classList.contains("on"));
  assert.equal(calls.length, 1);
  const b = calls[0].body;
  assert.deepEqual([calls[0].method, b.prayers, b.adhkar, b.tz, b.lang, b.lat], ["POST", true, false, "Africa/Algiers", "ar", 36.7538]);
  assert.equal(b.subscription.endpoint, "https://fcm.googleapis.com/fcm/send/test");
  assert.match(await page.textContent("#notifMsg"), /مفعّلة/);
  // a city far away → the server is told the new place
  await page.click("#notifX"); await page.click("#pCity"); await page.click("#cities [data-c='10']");
  await page.waitForTimeout(300);
  assert.equal(calls.length, 2); assert.equal(calls[1].body.lat, 34.8783);
  await page.click("#notifBtn"); await page.click("#notifOffBtn");
  await page.waitForFunction(() => !document.querySelector("#notifBtn").classList.contains("on"));
  assert.equal(calls.at(-1).method, "DELETE");
  assert.deepEqual(page.errors, []);
  await ctx.close();
});

await test("opening from a notification (?go=morning) shows the morning adhkar", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0 + "?go=morning");
  await page.waitForSelector("#dhikr:not(.hidden)");
  assert.equal(await page.textContent("#dTitle"), "أذكار الصباح");
  assert.equal(new URL(page.url()).search, "");
  await ctx.close();
});

await test("NFC tag (?src=nfc): the adhkar of the time start by themselves", async () => {
  // a phone that allows sound without a tap (e.g. the app installed on Android)
  const free = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await free.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  page.errors = []; page.on("pageerror", e => page.errors.push(e.message));
  await page.goto(URL0 + "?src=nfc");
  await page.waitForSelector("#dhikr:not(.hidden)");
  assert.equal(await page.textContent("#dTitle"), await page.evaluate(() => title(timeMode())));
  assert.equal(new URL(page.url()).search, "");
  // the recording plays (not the phone's voice), with no tap
  await page.waitForFunction(() => !document.querySelector("#player").paused && /\/audio\/.+\.mp3/.test(document.querySelector("#player").src), null, { polling: 200, timeout: 8000 });
  assert.ok(await page.evaluate(() => document.body.classList.contains("playing")));
  assert.ok(await page.isHidden("#tapPlay"));
  // reload does not start it again
  await page.reload();
  assert.ok(await page.isVisible("#home"));
  assert.deepEqual(page.errors, []);
  await free.close();
});

await test("NFC tag where the browser blocks sound (iPhone): one tap anywhere starts it", async () => {
  const strict = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
  const ctx = await strict.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(URL0 + "?src=nfc");
  await page.waitForSelector("#tapPlay:not(.hidden)", { timeout: 8000 });
  assert.equal((await page.textContent("#tapPlay")).trim(), "اضغط للاستماع");
  await page.waitForTimeout(400);   // fade-in
  await page.screenshot({ path: path.join(os.tmpdir(), "lamsa-nfc-tap.png") });
  await page.mouse.click(195, 650);
  await page.waitForFunction(() => !document.querySelector("#player").paused, null, { polling: 200, timeout: 8000 });
  assert.ok(await page.isHidden("#tapPlay"));
  assert.deepEqual(errors, []);
  await strict.close();
});

await test("contact us: button next to language, blurred window, sends name/email/message, shows errors", async () => {
  const { ctx, page } = await newPage();
  const posts = [];
  let reply = { status: 200, body: { ok: true } };
  await ctx.route("**/api/contact", r => { posts.push(r.request().postDataJSON()); r.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) }); });
  await page.goto(URL0);
  // the button sits right next to the language button
  const [sup, lang] = [await page.locator("#supportBtn").boundingBox(), await page.locator("#langBtn").boundingBox()];
  assert.ok(Math.abs(sup.y - lang.y) < 2 && Math.abs(sup.x + sup.width - lang.x) < 20 || Math.abs(lang.x + lang.width - sup.x) < 20);
  await page.click("#supportBtn");
  assert.ok(await page.isVisible("#contactSheet"));
  assert.match(await page.$eval("#contactSheet", e => getComputedStyle(e).backdropFilter), /blur/);
  assert.equal(await page.textContent("#cTitle"), "اتصل بنا");
  // checks in the app before sending
  await page.click("#cSend");
  assert.equal(await page.textContent("#cMsg"), "اكتب اسمك.");
  await page.fill("#cName", "سارة"); await page.fill("#cEmail", "sara@"); await page.click("#cSend");
  assert.equal(await page.textContent("#cMsg"), "البريد الإلكتروني غير صحيح.");
  await page.fill("#cEmail", "sara@example.com"); await page.fill("#cText", "صوت الأذكار يتوقف عند قفل الشاشة");
  assert.equal(await page.textContent("#cCount"), "صوت الأذكار يتوقف عند قفل الشاشة".length + " / 2000");
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(os.tmpdir(), "lamsa-contact.png") });
  await page.click("#cSend");
  await page.waitForFunction(() => document.querySelector("#cMsg").classList.contains("ok"));
  assert.deepEqual(posts[0], { name: "سارة", email: "sara@example.com", message: "صوت الأذكار يتوقف عند قفل الشاشة", website: "" });
  assert.equal(await page.inputValue("#cText"), "");   // form cleared after sending
  // server says too many → clear message
  reply = { status: 429, body: { error: "limit" } };
  await page.fill("#cName", "سارة"); await page.fill("#cEmail", "sara@example.com"); await page.fill("#cText", "رسالة ثانية للتجربة");
  await page.click("#cSend");
  await page.waitForFunction(() => document.querySelector("#cMsg").classList.contains("err"));
  assert.equal(await page.textContent("#cMsg"), "أرسلت عدة رسائل. حاول بعد قليل.");
  // closes by tapping outside
  await page.mouse.click(5, 5);
  assert.ok(await page.isHidden("#contactSheet"));
  assert.deepEqual(page.errors.filter(e => !/status of 429/.test(e)), []);   // the 429 was on purpose
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await ctx.close();
});

await test("language: Arabic / Français / English", async () => {
  const { ctx, page } = await newPage();
  await page.goto(URL0);
  await page.click("#langBtn");
  await page.click("#langs [data-lang=fr]");
  assert.equal(await page.getAttribute("html", "lang"), "fr");
  assert.equal(await page.getAttribute("html", "dir"), "ltr");
  assert.equal(await page.textContent("[data-go=morning] b"), "Adhkar du matin");
  assert.equal(await page.textContent("#langCode"), "FR");
  await page.reload();
  assert.equal(await page.getAttribute("html", "dir"), "ltr");
  await page.click("[data-go=quran]");
  assert.match(await page.textContent("#suras .sura"), /Al-Fatiha/i);
  await page.fill("#q", "ya-s");
  assert.match(await page.textContent("#suras"), /Ya-?Sin/i);
  await page.click("#quran .back");
  await page.click("#langBtn"); await page.click("#langs [data-lang=en]");
  assert.match(await page.textContent("#pNext"), /^(Fajr|Dhuhr|Asr|Maghrib|Isha) · \d\d:\d\d$/);
  await page.click("#langBtn"); await page.click("#langs [data-lang=ar]");
  assert.equal(await page.getAttribute("html", "dir"), "rtl");
  await ctx.close();
});

audioServer.close();
fs.rmSync(TMP, { recursive: true, force: true });

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
