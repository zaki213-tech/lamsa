// Service worker: يحفظ التطبيق على الهاتف ليعمل بدون إنترنت.
// غيّر رقم النسخة عند كل تحديث للكود ليصل التحديث لكل الهواتف.
// (تسجيلات الأذكار لا تحتاج تغيير الرقم: app.js يحفظها في ذاكرة "dhikr-audio" حسب audio/list.json)
const CACHE = "dhikr-v15";
const AUDIO_CACHE = "dhikr-audio";
const DATA_CACHE = "dhikr-data";   // نص المصحف للبحث بالآية (يُحمَّل عند أول بحث ويبقى على الهاتف)
const SHELL = [
  "./",
  "./index.html",
  "./content.js",
  "./app.js",
  "./prayer.js", "./i18n.js", "./quran-search.js", "./guide.html",
  "./fonts/fonts.css",
  "./fonts/tajawal-400-arabic.woff2",
  "./fonts/tajawal-400-latin.woff2",
  "./fonts/tajawal-700-arabic.woff2",
  "./fonts/tajawal-700-latin.woff2",
  "./fonts/amiri-400-arabic.woff2",
  "./fonts/elmessiri-600-arabic.woff2",
  "./fonts/elmessiri-600-latin.woff2",
  "./logo.svg",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== AUDIO_CACHE && k !== DATA_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// المشغّل يطلب أجزاء من الملف (Range) عند التقديم/الاستئناف؛ نجيبه من الملف المحفوظ.
async function rangeResponse(full, rangeHeader) {
  const buf = await full.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
  let start = m && m[1] ? +m[1] : 0;
  let end = m && m[2] ? +m[2] : buf.byteLength - 1;
  if (m && !m[1] && m[2]) { start = buf.byteLength - +m[2]; end = buf.byteLength - 1; }
  end = Math.min(end, buf.byteLength - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": full.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes"
    }
  });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  // صوت القرآن (موقع خارجي) يمر مباشرة للإنترنت
  if (req.method !== "GET" || url.origin !== location.origin) return;

  // قائمة التسجيلات: app.js يجلبها ويحفظها بنفسه
  if (url.pathname.endsWith("/audio/list.json")) return;

  // تسجيلات الأذكار: من الهاتف إن كانت محفوظة، وإلا من الإنترنت
  if (url.pathname.endsWith(".mp3")) {
    e.respondWith(
      caches.match(req.url, { cacheName: AUDIO_CACHE }).then(hit => {
        if (!hit) return fetch(req);
        const range = req.headers.get("range");
        return range ? rangeResponse(hit, range) : hit;
      })
    );
    return;
  }

  // نص المصحف: اسم الملف فيه رقم نسخة، فلا يتغير أبداً — من الهاتف أولاً
  if (url.pathname.endsWith("/quran-text.v1.json")) {
    e.respondWith(caches.open(DATA_CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.status === 200) c.put(req, res.clone());
      return res;
    }))));
    return;
  }

  // الصفحة: من الإنترنت إن وصلت في 3 ثوانٍ (للحصول على آخر نسخة)، وإلا من الهاتف فوراً.
  // بدون المهلة، شبكة ضعيفة (بدون إنترنت فعلي) تُبقي الصفحة بيضاء طويلاً كأن التطبيق يحتاج الإنترنت.
  if (req.mode === "navigate") {
    const isGuide = url.pathname.endsWith("/guide.html");
    const saved = () => caches.match(isGuide ? "./guide.html" : "./index.html");
    const net = fetch(req).then(res => {
      if (res.ok && res.type === "basic" && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(isGuide ? "./guide.html" : "./index.html", copy)); }
      return res;
    });
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fromPhone = () => saved().then(hit => { if (hit && !done) { done = true; resolve(hit); } return hit; });
      const timer = setTimeout(fromPhone, 3000);
      net.then(res => { if (!done) { done = true; clearTimeout(timer); resolve(res); } })
         .catch(() => { clearTimeout(timer); fromPhone().then(hit => { if (!hit && !done) { done = true; resolve(Response.error()); } }); });
    }));
    e.waitUntil(net.catch(() => {}));   // التحديث يكمل في الخلفية للمرة القادمة
    return;
  }

  // باقي الملفات: من الذاكرة أولاً مع تحديث في الخلفية
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit || Response.error());
      return hit || net;
    })
  );
});

// إشعارات الصلاة والأذكار (يرسلها الخادم: netlify/functions/push-tick.mjs)
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "لمسة", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png",
    lang: d.lang || "ar", dir: d.lang === "ar" || !d.lang ? "rtl" : "ltr",
    tag: d.tag || "lamsa", renotify: true, data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) return w.focus().then(c => c.navigate ? c.navigate(url) : c);
    return self.clients.openWindow(url);
  }));
});
