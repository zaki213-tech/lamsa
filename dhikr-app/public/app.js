/* ================= الإعدادات ================= */
const APP_NAME = "لمسة";
// القارئ: مشاري العفاسي (mp3quran.net). لتغيير القارئ غيّر الرابط فقط.
const QURAN_SERVER = "https://server8.mp3quran.net/afs/";
const RECITER = () => t("reciter");

// المحتوى (الأذكار) في content.js

const SURAS = ["الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر","المسد","الإخلاص","الفلق","الناس"];

/* ================= المنطق ================= */
const $ = s => document.querySelector(s);
const player = $("#player");
const store = {get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}, set:(k,v)=>localStorage.setItem(k,JSON.stringify(v))};
let queue = [], qi = 0, rep = 0, playing = false, curSura = null, lastSave = 0;

// ذكر الوقت — حسب مواقيت الصلاة في مكانك: الصباح من الفجر إلى الظهر، المساء من العصر إلى ساعة بعد العشاء
function timeMode(now = new Date()){
  if (self.PrayerTimes){
    try{
      const c = city(), p = PrayerTimes.times(now, c.lat, c.lng);
      if (now >= p.fajr && now < p.dhuhr) return "morning";
      if (now >= p.asr && now < new Date(+p.isha + 3600e3)) return "evening";
      return "random";
    }catch{}
  }
  const h = now.getHours();
  if (h >= 4 && h < 11) return "morning";
  if (h >= 15 && h < 21) return "evening";
  return "random";
}
const NOW_LBL = {morning:"timeFor", evening:"timeFor", random:"anyTime"};
const title = m => t("title_" + m);
const LAT = () => I18N.lang !== "ar";   // الفرنسية والإنجليزية: أسماء بالحروف اللاتينية
const suraName = i => LAT() ? I18N.SURA_LATIN[i-1] : SURAS[i-1];
const suraLabel = i => t("sura", {s: suraName(i)});
function renderNow(){
  const m = timeMode(), now = new Date(), h = now.getHours();
  $("#nowLbl").textContent = t(NOW_LBL[m]);
  $("#nowTitle").textContent = title(m);
  $("#nowCnt").textContent = `${t("count", {n: ADHKAR[m].length})} · ${t("byReader", {r: LAT() ? "Hamad Al-Duraihem" : (self.CREDITS ? CREDITS.reader : "")})}`;
  $("#greet").textContent = t(m === "morning" || (h >= 4 && h < 11) ? "greetMorning" : h >= 11 && h < 21 ? "greetEvening" : "greetOther");
  const day = new Intl.DateTimeFormat(I18N.locale(), {weekday:"long", day:"numeric", month:"long"}).format(now);
  let hijri = "";
  try{ hijri = new Intl.DateTimeFormat(I18N.lang + "-u-ca-islamic-umalqura-nu-latn", {day:"numeric", month:"long", year:"numeric"}).format(now); }catch{}
  $("#today").textContent = [day, hijri].filter(Boolean).join(" · ");
  document.querySelectorAll("[data-count]").forEach(el => el.textContent = t("count", {n: ADHKAR[el.dataset.count].length}));
}

/* ---- مواقيت الصلاة (تُحسب على الهاتف، انظر prayer.js) ---- */
const PRAYERS = [["fajr","الفجر","i-dawn"],["dhuhr","الظهر","i-sun"],["asr","العصر","i-asr"],["maghrib","المغرب","i-sunset"],["isha","العشاء","i-moon"]];
const hm = d => d.toLocaleTimeString("ar-DZ-u-nu-latn", {hour:"2-digit", minute:"2-digit", hour12:false});
const two = n => String(n).padStart(2,"0");
function city(){ return store.get("city") || PrayerTimes.CITIES[0]; }
function prayerState(now = new Date()){
  const c = city(), today = PrayerTimes.times(now, c.lat, c.lng);
  let next = PRAYERS.find(([k]) => today[k] > now);
  let at = next ? today[next[0]] : null;
  if (!next){   // بعد العشاء: الفجر غداً
    const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    next = PRAYERS[0]; at = PrayerTimes.times(tm, c.lat, c.lng).fajr;
  }
  return { c, today, next: next[0], name: t(next[0]), at };
}
function renderPrayer(){
  if (!self.PrayerTimes) return;
  const s = prayerState();
  const auto = locMode() === "auto" && s.c.gps;
  $("#pCityName").textContent = cityName(s.c);
  $("#pCity").classList.toggle("auto", auto);
  $("#pCityIc").setAttribute("href", auto ? "#i-locate" : "#i-pin");
  $("#pCity").title = auto ? t("locAuto") : "";
  $("#clock").textContent = hm(new Date());
  $("#pNext").textContent = `${s.name} · ${hm(s.at)}`;
  const left = Math.max(0, Math.floor((s.at - Date.now()) / 1000));
  $("#pLeft").textContent = `${two(Math.floor(left/3600))}:${two(Math.floor(left%3600/60))}:${two(left%60)}`;
  $("#pRow").innerHTML = PRAYERS.map(([k,n,ic]) =>
    `<div class="pr${k===s.next?" next":""}"><svg class="i"><use href="#${ic}"/></svg><span>${t(k)}</span><b>${hm(s.today[k])}</b></div>`).join("");
}
setInterval(() => { if (!$("#home").classList.contains("hidden")) renderPrayer(); }, 1000);

/* ---- الموقع: تلقائي بالـGPS (الافتراضي) أو مدينة يختارها المستعمل ---- */
const locMode = () => store.get("locMode") || (store.get("city") ? "manual" : "auto");
const cityLabel = i => LAT() ? I18N.CITY_LATIN[i] : PrayerTimes.CITIES[i].name;
function distKm(a, b, c, d){ const r = Math.PI/180, x = (d-b)*r*Math.cos((a+c)/2*r), y = (c-a)*r; return Math.hypot(x, y) * 6371; }
function nearestCity(lat, lng){   // اسم المدينة إن كان المستعمل داخلها أو قربها (35 كم)
  let bi = -1, bd = Infinity;
  PrayerTimes.CITIES.forEach((c, i) => { const d = distKm(lat, lng, c.lat, c.lng); if (d < bd){ bd = d; bi = i; } });
  return bd <= 35 ? bi : -1;
}
// اسم المدينة حسب اللغة
function cityName(c){
  if (c.gps) return c.ci >= 0 ? cityLabel(c.ci) : t("myLocation");
  const i = PrayerTimes.CITIES.findIndex(x => x.lat === c.lat && x.lng === c.lng);
  return i < 0 ? t("myLocation") : cityLabel(i);
}
let locBusy = false, lastFix = 0;
function locate(fromUser){
  if (!navigator.geolocation || locBusy) return;
  locBusy = true;
  if (fromUser) $("#cityLocTxt").textContent = t("locating");
  navigator.geolocation.getCurrentPosition(p => {
    locBusy = false; lastFix = Date.now();
    const lat = p.coords.latitude, lng = p.coords.longitude;
    store.set("city", {lat, lng, gps:true, ci: nearestCity(lat, lng)});
    store.set("locMode", "auto");
    if (fromUser){ $("#cityLocTxt").textContent = t("autoLoc"); closeCities(); }
    renderPrayer(); renderNow(); notifSync();
  }, err => {
    locBusy = false;
    if (fromUser) $("#cityLocTxt").textContent = t(err.code === 1 ? "locDenied" : "locFailed");
  }, {timeout:15000, maximumAge: fromUser ? 0 : 600000});   // ضغطة المستعمل = موقع جديد
}
// Safari (الآيفون) ينسى إذن الموقع ويعاود يسأل في كل زيارة، والسؤال يقطع الأذكار.
// نسأل مرة واحدة فقط؛ بعدها نحدّث الموقع وحدنا إن كان الإذن ما زال مقبولاً، وإلا نبقى على آخر موقع محفوظ.
async function autoLocate(){
  if (locMode() !== "auto") return;
  let state = "prompt";
  try { state = (await navigator.permissions.query({name: "geolocation"})).state; } catch {}
  const askedBefore = store.get("locAsked") || store.get("city");
  if (state === "granted" || (state === "prompt" && !askedBefore)){ store.set("locAsked", true); locate(false); }
}
// عند فتح التطبيق من جديد (مثلاً بعد التنقل بالسيارة) نحدّث الموقع
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastFix > 600000) autoLocate();
});
function openCities(){
  const cur = city(), manual = locMode() === "manual";
  $("#cityLoc").classList.toggle("on", !manual);
  $("#cityLocTxt").textContent = t("autoLoc");
  $("#cities").innerHTML = PrayerTimes.CITIES.map((c,i) => `<button data-c="${i}" class="${manual&&c.lat===cur.lat&&c.lng===cur.lng?"on":""}">${cityLabel(i)}</button>`).join("");
  $("#citySheet").classList.remove("hidden");
}
const closeCities = () => $("#citySheet").classList.add("hidden");
$("#pCity").onclick = openCities;
$("#cityX").onclick = closeCities;
$("#citySheet").onclick = e => { if (e.target.id === "citySheet") closeCities(); };
$("#cities").onclick = e => {
  const b = e.target.closest("[data-c]"); if (!b) return;
  store.set("city", PrayerTimes.CITIES[+b.dataset.c]); store.set("locMode", "manual");
  closeCities(); renderPrayer(); renderNow(); notifSync();
};
$("#cityLoc").onclick = () => locate(true);

/* ---- إحصائياتي (تُحفظ على الهاتف فقط) ---- */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
function track(field, amount){
  const st = store.get("stats") || {}, k = dayKey();
  st[k] = st[k] || {d:0, q:0}; st[k][field] += amount;
  const keys = Object.keys(st).sort(); while (keys.length > 60) delete st[keys.shift()];   // آخر 60 يوماً
  store.set("stats", st);
}
function renderStats(){
  const st = store.get("stats") || {}, today = st[dayKey()] || {d:0, q:0};
  $("#sToday").textContent = today.d;
  $("#sQuran").textContent = Math.floor(today.q / 60);
  let streak = 0;
  for (let i = 0; ; i++){
    const d = new Date(); d.setDate(d.getDate() - i);
    const v = st[dayKey(d)];
    if (v && (v.d || v.q >= 60)) streak++; else if (i > 0) break;
  }
  $("#sStreak").textContent = streak;
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const vals = days.map(d => (st[dayKey(d)] || {d:0}).d), max = Math.max(10, ...vals);
  const wd = new Intl.DateTimeFormat(I18N.locale(), {weekday:"short"});
  $("#sBars").innerHTML = days.map((d, i) =>
    `<div class="bar7${i===6?" today":""}"><em>${vals[i]||""}</em><i style="height:${Math.round(vals[i]/max*80)+6}%;animation-delay:${i*.05}s"></i>${wd.format(d)}</div>`).join("");
}

function show(id){ ["home","dhikr","quran"].forEach(s => $("#"+s).classList.toggle("hidden", s!==id)); window.scrollTo(0,0); }
function setIcons(){
  document.querySelectorAll("#dPlay use, #qPlay use").forEach(u => u.setAttribute("href", playing ? "#i-pause" : "#i-play"));
  document.body.classList.toggle("playing", playing);
}
function stopAll(){ tapToPlay(false); token++; player.pause(); speechSynthesis.cancel(); playing=false; setIcons(); }
const shuffle = a => a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);

/* ---- الأذكار ---- */
// الملفات الصوتية الموجودة فعلاً (يولّدها: npm run audio). ما ليس فيها يُقرأ بصوت الهاتف.
let audioReady = new Set(), audioVersions = {}, token = 0, usingTTS = false, dMode = null;
const AUDIO_CACHE = "dhikr-audio";
async function loadAudioList(){
  const LIST = new URL(AUDIO_DIR + "list.json", location).href;
  let list;
  try{
    const res = await fetch(LIST, {cache:"no-cache"});
    if (!res.ok) throw 0;
    list = await res.clone().json();
    if ("caches" in window) (await caches.open(AUDIO_CACHE)).put(LIST, res);   // نسخة للعمل بدون إنترنت
  }catch{
    try{ list = await (await caches.match(LIST, {cacheName: AUDIO_CACHE})).json(); }
    catch{ return; }   // لا قائمة = صوت الهاتف فقط
  }
  audioVersions = Object.fromEntries(list.files.map(f => [f.id, f.v]));
  audioReady = new Set(Object.keys(audioVersions));
  syncAudioCache();
}
// ?v= يتغير عند تغيير التسجيل، فيُحمَّل الجديد بدل القديم المحفوظ.
const audioUrl = id => AUDIO_DIR + id + ".mp3?v=" + audioVersions[id];
// يحفظ تسجيلات الأذكار على الهاتف للعمل بدون إنترنت، ويحذف القديم.
async function syncAudioCache(){
  if (!("caches" in window) || !navigator.onLine) return;
  const cache = await caches.open(AUDIO_CACHE);
  const want = new Set(Object.keys(audioVersions).map(id => new URL(audioUrl(id), location).href));
  want.add(new URL(AUDIO_DIR + "list.json", location).href);
  for (const req of await cache.keys()) if (!want.has(req.url)) await cache.delete(req);
  for (const url of want) if (!url.endsWith("list.json") && !(await cache.match(url))) await cache.add(url).catch(()=>{});
}

function openDhikr(m){
  stopAll();
  dMode = m;
  queue = m==="random" ? shuffle(ADHKAR.random) : ADHKAR[m].slice();
  qi = 0; rep = 0; $("#dTitle").textContent = title(m); show("dhikr"); render(); start();
}
function render(){
  const d = queue[qi];
  $("#dText").textContent = d.text;
  $("#dNote").replaceChildren(...(d.note ? [t("evening") + " ", Object.assign(document.createElement("bdi"), {lang:"ar", textContent:d.note})] : []));
  $("#dNote").classList.toggle("hidden", !d.note);
  // مصدر الذكر من الصحيحين (تحقق آلي عند البناء، انظر scripts/verify-hadith.mjs)
  const r = d.ref, nums = a => a.join("، ");
  $("#dRef").classList.toggle("hidden", !r);
  if (r){
    const key = r.b.length && r.m.length ? "refBM" : r.b.length ? "refB" : "refM";
    $("#dRef").innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-book"/></svg>';
    $("#dRef").append(t(key, {b: nums(r.b), m: nums(r.m)}));
  }
  $("#dProg").style.width = ((qi + (rep + 1) / d.n) / queue.length * 100) + "%";
  const tx = $("#dText"); tx.style.animation = "none"; tx.offsetWidth; tx.style.animation = "";   // حركة ظهور النص
  $("#dMeta").textContent = [d.n>1 ? t("repeat", {a: rep+1, b: d.n}) : "", t("of", {a: qi+1, b: queue.length})].filter(Boolean).join(" · ");
}
function next(){
  track("d", 1);   // ذكر اكتمل سماعه
  if (++rep >= queue[qi].n){ rep = 0; qi = (qi+1) % queue.length; }
  render(); if (playing) sayCurrent();
}
function skip(){ rep = 0; qi = (qi+1) % queue.length; render(); if (playing) sayCurrent(); }
function prev(){ rep = 0; qi = (qi-1+queue.length) % queue.length; render(); if (playing) sayCurrent(); }

function sayCurrent(){
  const d = queue[qi], my = ++token;
  speechSynthesis.cancel(); player.pause();
  if (audioReady.has(d.id)){
    usingTTS = false;
    let fellBack = false;
    const fallback = () => { if (fellBack || my !== token) return; fellBack = true; audioReady.delete(d.id); if (playing) tts(d, my); };
    player.onended = () => { if (playing && my === token) setTimeout(() => my === token && next(), 600); };
    player.onerror = fallback;
    player.src = audioUrl(d.id);
    player.play().catch(e => { if (e.name === "NotAllowedError") blocked(my); else fallback(); });
  } else tts(d, my);
  setDhikrMediaSession();
}
function tts(d, my){
  usingTTS = true;
  player.onended = player.onerror = null;
  const u = new SpeechSynthesisUtterance(d.text);
  u.lang = "ar-SA"; u.rate = .85;
  const v = speechSynthesis.getVoices().find(v => v.lang.startsWith("ar")); if (v) u.voice = v;
  u.onend = () => { if (playing && my === token) setTimeout(() => my === token && next(), 900); };
  u.onerror = e => { if (e.error === "not-allowed") blocked(my); };
  speechSynthesis.speak(u);
}
function start(){ playing = true; setIcons(); sayCurrent(); }
// المتصفح منع الصوت قبل أن يلمس المستعمل الشاشة (مثلاً عند الفتح من بطاقة NFC على الآيفون):
// نعرض زراً كبيراً «اضغط للاستماع» يكمل التشغيل بلمسة واحدة.
function blocked(my){
  if (my !== token) return;
  playing = false; setIcons(); tapToPlay(true);
}
function tapToPlay(on){ $("#tapPlay").classList.toggle("hidden", !on); }
$("#tapPlay").onclick = () => { tapToPlay(false); resumeDhikr(); };
function pauseDhikr(){ playing = false; token++; player.pause(); speechSynthesis.cancel(); setIcons(); }
function resumeDhikr(){
  const d = queue[qi];
  playing = true; setIcons();
  // تسجيل متوقف في منتصفه: نكمل من نفس المكان
  if (!usingTTS && player.src.includes(d.id + ".mp3") && player.currentTime > 0 && !player.ended){
    const my = ++token;
    player.onended = () => { if (playing && my === token) setTimeout(() => my === token && next(), 600); };
    player.play().catch(()=>{});
  } else sayCurrent();
}
$("#dPlay").onclick = () => playing ? pauseDhikr() : resumeDhikr();
$("#dNext").onclick = skip;
$("#dPrev").onclick = prev;
function renderCredits(){
  if (!self.CREDITS) return;
  const a = document.createElement("a");
  a.href = CREDITS.url; a.target = "_blank"; a.rel = "noopener";
  a.textContent = t("creditsBy", {book: CREDITS.book, reader: CREDITS.reader});
  $("#credits").replaceChildren(t("credits") + " ", a);
}

function setDhikrMediaSession(){
  if (!("mediaSession" in navigator) || !dMode) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: title(dMode), artist: APP_NAME, album: APP_NAME,
    artwork: [{src:"icon-512.png", sizes:"512x512", type:"image/png"}]
  });
  const ms = navigator.mediaSession;
  ms.setActionHandler("play", resumeDhikr);
  ms.setActionHandler("pause", pauseDhikr);
  ms.setActionHandler("nexttrack", skip);
  ms.setActionHandler("previoustrack", prev);
}

/* ---- القرآن ---- */
const pad = n => String(n).padStart(3,"0");
const fmt = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
// أسماء أخرى معروفة لبعض السور
const ALIAS = {1:"أم الكتاب الفاتحة",9:"براءة",17:"بني إسرائيل",20:"طاها",36:"ياسين",38:"صاد",40:"المؤمن",41:"حم السجدة",47:"القتال",50:"قاف",67:"تبارك",76:"الدهر",78:"عم",94:"الانشراح",111:"تبت اللهب"};
const latinKey = s => s.toLowerCase().replace(/[^a-z]/g, "");
// البحث عن السورة بالاسم (بالعربية أو بالحروف اللاتينية) أو برقمها
function suraMatch(i, f){
  if (!f) return true;
  if (/^\d+$/.test(f)) return i === +f;
  const n = QuranSearch.norm(f).replace(/ /g, "");
  if (n) return QuranSearch.norm(SURAS[i-1] + " " + (ALIAS[i] || "")).replace(/ /g, "").includes(n)
             || QuranSearch.norm(SURAS[i-1]).replace(/ /g, "").includes(n.replace(/^ل/, ""));
  const l = latinKey(f);
  return !!l && latinKey(I18N.SURA_LATIN[i-1]).includes(l);
}
function drawSuras(f=""){
  $("#suras").innerHTML = SURAS.map((s,i)=>({s,i:i+1})).filter(x => suraMatch(x.i, f))
    .map(x=>`<div class="sura${x.i===curSura?' on':''}${!navigator.onLine && !saved.has(x.i)?' off':''}" data-i="${x.i}"><span>${suraLabel(x.i)}</span>${dlBtn(x.i)}<span class="n">${x.i}</span></div>`).join("");
}
/* ---- تحميل السور على الهاتف للاستماع بدون إنترنت ---- */
// تُحفظ في ذاكرة "dhikr-quran" بعنوان من موقعنا (quran-audio/001.mp3)، و sw.js يشغّلها منها.
// التحميل من موقع التسجيلات مباشرة، وإن تعذّر فعبر عنواننا (Netlify يمرّره، انظر _redirects).
const QURAN_CACHE = "dhikr-quran";
const QURAN_CDN = "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/";
const localUrl = i => new URL("quran-audio/" + pad(i) + ".mp3", location).href;
let saved = new Set();
const dlBusy = {};   // رقم السورة → نسبة التحميل
function dlBtn(i){
  const p = dlBusy[i], done = saved.has(i);
  return `<button class="dl${done ? " done" : ""}${p != null ? " busy" : ""}" data-dl="${i}" aria-label="${t(done ? "dlDone" : "dlBtn")}">`
    + (p != null ? p + "%" : `<svg class="i" aria-hidden="true"><use href="#i-${done ? "check" : "down"}"/></svg>`) + "</button>";
}
async function loadSaved(){
  if (!("caches" in window)) return;
  const cache = await caches.open(QURAN_CACHE);
  let mb = 0; const s = new Set();
  for (const r of await cache.keys()){
    const m = /(\d{3})\.mp3$/.exec(r.url); if (!m) continue;
    s.add(+m[1]); mb += (+(await cache.match(r)).headers.get("Content-Length") || 0) / 1048576;
  }
  saved = s;
  $("#dlInfo").textContent = t("dlInfo", {n: s.size, mb: Math.round(mb)});
  $("#dlInfo").classList.toggle("hidden", !s.size);
  if (qMode === "sura" && !$("#quran").classList.contains("hidden")) drawSuras($("#q").value.trim());
}
async function downloadSura(i){
  if (dlBusy[i] != null) return;
  dlBusy[i] = 0; drawSuras($("#q").value.trim());
  const cache = await caches.open(QURAN_CACHE);
  try{
    let res;
    try{ res = await fetch(QURAN_CDN + pad(i) + ".mp3"); if (!res.ok) throw 0; }
    catch{ res = await fetch(localUrl(i)); if (!res.ok) throw 0; }
    const total = +res.headers.get("Content-Length") || 0;
    let got = 0;
    // يُكتب على الهاتف أثناء التحميل (لا يُحمَّل الملف كله في الذاكرة)
    const body = res.body.pipeThrough(new TransformStream({transform(chunk, c){
      got += chunk.length; c.enqueue(chunk);
      const p = total ? Math.min(99, Math.floor(got / total * 100)) : 0;
      if (p !== dlBusy[i]){ dlBusy[i] = p; const b = document.querySelector(`[data-dl="${i}"]`); if (b) b.textContent = p + "%"; }
    }}));
    await cache.put(localUrl(i), new Response(body, {headers: {"Content-Type": "audio/mpeg", ...(total ? {"Content-Length": String(total)} : {})}}));
    if (!got || (total && got !== total)) throw 0;   // تحميل ناقص
  }catch{
    await cache.delete(localUrl(i)).catch(() => {});
    alert(t("dlFail", {s: suraLabel(i)}));
  }
  delete dlBusy[i];
  await loadSaved();
}
async function removeSura(i){
  if (!confirm(t("dlAsk", {s: suraLabel(i)}))) return;
  await (await caches.open(QURAN_CACHE)).delete(localUrl(i));
  await loadSaved();
}
/* ---- البحث بالآية أو الكلمات: «سمعت آيات ولا أعرف السورة» ---- */
let qMode = "sura", quranText = null, qLoading = null, qTimer = 0;
function setQMode(m, focus = true){
  qMode = m;
  [["sura", "#tabSura"], ["ayah", "#tabAyah"]].forEach(([k, id]) => { $(id).classList.toggle("on", k === m); $(id).setAttribute("aria-selected", k === m); });
  $("#suras").classList.toggle("hidden", m !== "sura");
  $("#ayat").classList.toggle("hidden", m !== "ayah");
  const q = $("#q"); q.dataset.tPh = m === "sura" ? "search" : "ayahPh"; q.placeholder = t(q.dataset.tPh);
  q.dir = m === "ayah" ? "rtl" : ""; q.lang = m === "ayah" ? "ar" : "";
  q.value = ""; $("#qClr").classList.add("hidden");
  if (m === "ayah") drawAyat(""); else drawSuras();
  if (focus) q.focus();
}
function loadQuranText(){
  if (!qLoading) qLoading = fetch("quran-text.v1.json")
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => { quranText = d; QuranSearch.build(d); })
    .catch(e => { qLoading = null; throw e; });
  return qLoading;
}
function hint(key){
  const p = document.createElement("p"); p.className = "hint"; p.textContent = t(key);
  $("#ayat").replaceChildren(p);
}
function ayahCard(r, q){
  const el = document.createElement("div");
  el.className = "ayah" + (r.s === curSura ? " on" : ""); el.dataset.s = r.s;
  el.setAttribute("role", "button"); el.tabIndex = 0; el.setAttribute("aria-label", t("ayahPlay"));
  const ref = document.createElement("div"); ref.className = "ref";
  const lbl = document.createElement("span");
  lbl.textContent = r.span ? `${suraLabel(r.s)} · ${t("ayahSpan", {a: r.a, b: r.a + 1})}` : t("ayahAt", {s: suraName(r.s), a: r.a});
  ref.append(lbl); ref.insertAdjacentHTML("beforeend", '<svg class="i" aria-hidden="true"><use href="#i-play"/></svg>');
  const p = document.createElement("p"); p.lang = "ar";
  const addAyah = (text, n) => {
    QuranSearch.highlight(text, q).forEach(({w, hit}, k) => {
      if (k) p.append(" ");
      p.append(hit ? Object.assign(document.createElement("mark"), {textContent: w}) : w);
    });
    p.append(Object.assign(document.createElement("span"), {className: "sep", textContent: `﴿${n}﴾`}));
  };
  addAyah(r.text, r.a);
  if (r.span) { p.append(" "); addAyah(quranText[r.s - 1][r.a], r.a + 1); }
  el.append(ref, p);
  return el;
}
async function drawAyat(raw){
  const q = raw.trim();
  if (!QuranSearch.ready){
    hint("ayahLoading");
    try { await loadQuranText(); } catch { return hint("ayahFailed"); }
    if ($("#q").value.trim() !== q || qMode !== "ayah") return;   // كتب شيئاً آخر أثناء التحميل
  }
  if (QuranSearch.norm(q).replace(/ /g, "").length < 3){
    hint("ayahHint");
    $("#ayat").append(Object.assign(document.createElement("p"), {className: "qcredit", textContent: t("quranText")}));
    return;
  }
  const res = QuranSearch.search(q, 20);
  if (!res.length) return hint("ayahNone");
  $("#ayat").replaceChildren(...res.map(r => ayahCard(r, q)),
    Object.assign(document.createElement("p"), {className: "qcredit", textContent: t("quranText")}));
  $("#ayat").scrollTop = 0;
}
$("#q").oninput = e => {
  const v = e.target.value;
  $("#qClr").classList.toggle("hidden", !v);
  if (qMode === "sura") return drawSuras(v.trim());
  clearTimeout(qTimer); qTimer = setTimeout(() => drawAyat(v), 250);
};
$("#qClr").onclick = e => { e.preventDefault(); $("#q").value = ""; $("#q").dispatchEvent(new Event("input")); $("#q").focus(); };
$("#tabSura").onclick = () => setQMode("sura");
$("#tabAyah").onclick = () => setQMode("ayah");
$("#ayat").onclick = e => { const el = e.target.closest(".ayah"); if (el) playSura(+el.dataset.s); };
$("#ayat").onkeydown = e => { const el = e.target.closest(".ayah"); if (el && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); playSura(+el.dataset.s); } };
function refreshQList(){
  if (qMode === "sura") drawSuras($("#q").value.trim());
  else document.querySelectorAll("#ayat .ayah").forEach(el => el.classList.toggle("on", +el.dataset.s === curSura));
}
function openQuran(){ setQMode(qMode, false); show("quran"); }
$("#suras").onclick = e => {
  const d = e.target.closest("[data-dl]");
  if (d){ const i = +d.dataset.dl; return saved.has(i) ? removeSura(i) : downloadSura(i); }
  const el = e.target.closest(".sura"); if (el) playSura(+el.dataset.i);
};

function playSura(i, at=0){
  if (!saved.has(i) && !navigator.onLine) return alert(t("dlNeedNet"));
  speechSynthesis.cancel(); curSura = i;
  player.src = saved.has(i) ? localUrl(i) : QURAN_SERVER + pad(i) + ".mp3";   // المحمّلة: من الهاتف
  token++; usingTTS = false; player.onerror = null;
  player.onended = () => { if (i < 114) playSura(i+1); };
  if (at) player.addEventListener("loadedmetadata", () => { player.currentTime = at; }, {once:true});
  player.play().catch(()=>{});
  playing = true; setIcons();
  renderQNow();
  refreshQList();
  setMediaSession(i);
  store.set("last", {sura:i, t:at});
}
$("#qPlay").onclick = () => {
  if (!curSura) return playSura(1);
  if (playing){ player.pause(); playing=false; } else { player.play(); playing=true; }
  setIcons();
};
// حفظ موضع الاستماع للمتابعة لاحقاً
let lastT = 0;
const isQuran = () => !!curSura && (player.src.startsWith(QURAN_SERVER) || player.src.includes("/quran-audio/"));
player.addEventListener("timeupdate", () => {
  if (!isQuran()) return;   // تسجيلات الأذكار تمر من نفس المشغّل
  if (!player.paused){ const dt = player.currentTime - lastT; if (dt > 0 && dt < 2) track("q", dt); }
  lastT = player.currentTime;
  if (!curSura || Date.now() - lastSave < 4000) return;
  lastSave = Date.now(); store.set("last", {sura:curSura, t:player.currentTime});
});
player.addEventListener("pause", () => { if (curSura && isQuran()) store.set("last", {sura:curSura, t:player.currentTime}); });

// أزرار شاشة القفل وبلوتوث السيارة
function setMediaSession(i){
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: suraLabel(i), artist: RECITER(), album: APP_NAME,
    artwork: [{src:"icon-512.png", sizes:"512x512", type:"image/png"}]
  });
  const ms = navigator.mediaSession;
  ms.setActionHandler("play", () => { player.play(); playing=true; setIcons(); });
  ms.setActionHandler("pause", () => { player.pause(); playing=false; setIcons(); });
  ms.setActionHandler("nexttrack", () => { if (curSura < 114) playSura(curSura+1); });
  ms.setActionHandler("previoustrack", () => { if (curSura > 1) playSura(curSura-1); });
}

function renderContinue(){
  const last = store.get("last");
  if (!last || !last.sura) return $("#cont").classList.add("hidden");
  $("#contName").textContent = suraLabel(last.sura);
  $("#contTime").textContent = last.t > 5 ? t("from", {t: fmt(last.t)}) : "";
  $("#cont").classList.remove("hidden");
}
$("#cont").onclick = () => { const l = store.get("last"); openQuran(); playSura(l.sura, l.t||0); };

/* ---- التنقل ---- */
$("#nowPlay").onclick = () => openDhikr(timeMode());
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => {
  const g = b.dataset.go;
  if (g==="quran"){ stopAll(); openQuran(); }
  else openDhikr(g);
});
document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => { stopAll(); show("home"); renderNow(); renderContinue(); renderPrayer(); renderStats(); });

/* ---- التثبيت (PWA) ---- */
const visits = (store.get("visits")||0) + 1; store.set("visits", visits);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
let deferred = null;
function maybeShowInstall(){
  if (standalone || store.get("installDismissed") || visits < 2) return;
  if (isIOS) $("#installTxt").innerHTML = t("installIOS");
  else if (!deferred) return;
  else $("#installGo").classList.remove("hidden");
  $("#install").classList.remove("hidden");
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; maybeShowInstall(); });
$("#installGo").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#install").classList.add("hidden"); };
$("#installX").onclick = () => { store.set("installDismissed", true); $("#install").classList.add("hidden"); };

/* ---- بدون إنترنت ---- */
const net = () => $("#offline").classList.toggle("hidden", navigator.onLine);
addEventListener("online", net); addEventListener("offline", net); net();
addEventListener("online", () => refreshQList()); addEventListener("offline", () => refreshQList());
loadSaved();

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js"));

function renderQNow(){
  if (!curSura) return void ($("#qNow").textContent = t("chooseSura"));
  $("#qNow").replaceChildren(suraLabel(curSura), Object.assign(document.createElement("small"), {textContent: RECITER()}));
}

/* ---- التنبيهات (Web Push): وقت الصلاة وأذكار الصباح والمساء ---- */
// المفتاح العام فقط؛ المفتاح الخاص سرّ على الخادم (netlify/functions/lib/config.mjs)
const VAPID_PUBLIC_KEY = "BHGnss2bjpYc0kyKIdtb3JeRnE0AWJDQC5MMba_Vx0RPo7XHdYkAYJmAtWe9yR15aMA1cGcQ0ZiOsOUIjo26A_Q";
const PUSH_API = "/api/push";
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const notif = () => store.get("notif") || {on:false, prayers:true, adhkar:true};
function notifMsg(key){ $("#notifMsg").textContent = key ? t(key) : ""; }
function renderNotif(){
  const n = notif();
  $("#notifBtn").classList.toggle("on", !!n.on);
  $("#nPrayers").checked = n.prayers !== false; $("#nAdhkar").checked = n.adhkar !== false;
  $("#notifGoTxt").textContent = t(n.on ? "notifSave" : "notifOn");
  $("#notifOffBtn")?.remove();
  if (n.on){
    const off = Object.assign(document.createElement("button"), {id:"notifOffBtn", className:"loc off", textContent:t("notifOff")});
    off.onclick = notifOff; $("#notifGo").after(off);
  }
}
const urlKey = k => { const r = atob((k + "=".repeat((4 - k.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function pushSend(sub, prefs){
  const c = city();
  const res = await fetch(PUSH_API, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({
    subscription: sub.toJSON ? sub.toJSON() : sub, lat: c.lat, lng: c.lng,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: I18N.lang, prayers: prefs.prayers, adhkar: prefs.adhkar })});
  if (!res.ok) throw new Error(res.status);
}
async function notifOn(){
  notifMsg("");
  if (!pushSupported()) return notifMsg(isIOS && !standalone ? "notifIOS" : "notifUnsupported");
  const prefs = {prayers: $("#nPrayers").checked, adhkar: $("#nAdhkar").checked};
  if (!prefs.prayers && !prefs.adhkar) return notifOff();
  try{
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return notifMsg("notifDenied");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey: urlKey(VAPID_PUBLIC_KEY)});
    await pushSend(sub, prefs);
    const c = city();
    store.set("notif", {on:true, ...prefs, lat:c.lat, lng:c.lng, lang:I18N.lang});
    renderNotif(); notifMsg("notifActive");
  }catch{ notifMsg("notifError"); }
}
async function notifOff(){
  try{
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub){
      await fetch(PUSH_API, {method:"DELETE", headers:{"content-type":"application/json"}, body: JSON.stringify({endpoint: sub.endpoint})}).catch(()=>{});
      await sub.unsubscribe();
    }
  }catch{}
  store.set("notif", {...notif(), on:false}); renderNotif(); notifMsg("notifStopped");
}
// المكان أو اللغة تغيّرا (أكثر من 10 كم مثلاً)؟ نُخبر الخادم ليحسب المواقيت الصحيحة
async function notifSync(){
  const n = notif(); if (!n.on || !pushSupported()) return;
  const c = city();
  if (distKm(n.lat ?? 0, n.lng ?? 0, c.lat, c.lng) < 10 && n.lang === I18N.lang) return;
  try{
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!sub){ store.set("notif", {...n, on:false}); return renderNotif(); }
    await pushSend(sub, n); store.set("notif", {...n, lat:c.lat, lng:c.lng, lang:I18N.lang});
  }catch{}
}
$("#notifBtn").onclick = () => { notifMsg(""); renderNotif(); $("#notifSheet").classList.remove("hidden"); };
$("#notifX").onclick = () => $("#notifSheet").classList.add("hidden");
$("#notifSheet").onclick = e => { if (e.target.id === "notifSheet") $("#notifSheet").classList.add("hidden"); };
$("#notifGo").onclick = notifOn;

/* ---- اللغة: العربية / Français / English ---- */
function renderLang(){
  I18N.apply();
  $("#langCode").textContent = I18N.T[I18N.lang]._short;
  document.querySelectorAll("#langs [data-lang]").forEach(b => b.classList.toggle("on", b.dataset.lang === I18N.lang));
  renderNow(); renderPrayer(); renderStats(); renderContinue(); renderCredits(); renderQNow();
  renderNotif(); notifSync(); loadSaved();
  if (!$("#quran").classList.contains("hidden")){ if (qMode === "sura") drawSuras($("#q").value.trim()); else drawAyat($("#q").value); }
  if (!$("#dhikr").classList.contains("hidden") && dMode){ $("#dTitle").textContent = title(dMode); render(); }
  if (isIOS && !$("#install").classList.contains("hidden")) $("#installTxt").innerHTML = t("installIOS");
}
/* ---- اتصل بنا: يُرسل إلى خادمنا، والخادم يبعثه إلى بريد الدعم (غير مكتوب في التطبيق) ---- */
const CONTACT_API = "/api/contact";
const cMsg = (key, cls = "") => { const m = $("#cMsg"); m.textContent = key ? t(key) : ""; m.className = "hint " + cls; };
const closeContact = () => $("#contactSheet").classList.add("hidden");
$("#supportBtn").onclick = () => {
  if (!$("#cMsg").classList.contains("err")) cMsg("");
  $("#contactSheet").classList.remove("hidden");
  setTimeout(() => $("#cName").focus(), 50);
};
$("#contactX").onclick = closeContact;
$("#contactSheet").onclick = e => { if (e.target.id === "contactSheet") closeContact(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") closeContact(); });
$("#cText").oninput = () => { $("#cCount").textContent = $("#cText").value.length + " / 2000"; };
$("#contactForm").addEventListener("input", () => { if ($("#cMsg").classList.contains("err")) cMsg(""); });   // the error goes once the user corrects
$("#contactForm").onsubmit = async e => {
  e.preventDefault();
  const name = $("#cName").value.trim(), email = $("#cEmail").value.trim(), message = $("#cText").value.trim();
  if (!name) return cMsg("cErrName", "err"), $("#cName").focus();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return cMsg("cErrEmail", "err"), $("#cEmail").focus();
  if (message.length < 5) return cMsg("cErrMessage", "err"), $("#cText").focus();
  if (!navigator.onLine) return cMsg("cErrOffline", "err");
  const btn = $("#cSend"); btn.disabled = true; $("#cSendTxt").textContent = t("cSending"); cMsg("");
  try{
    const res = await fetch(CONTACT_API, {method:"POST", headers:{"content-type":"application/json"},
      body: JSON.stringify({name, email, message, website: $("#cWebsite").value})});
    if (res.ok){ $("#contactForm").reset(); $("#cCount").textContent = "0 / 2000"; cMsg("cSent", "ok"); }
    else {
      const err = (await res.json().catch(() => ({}))).error;
      cMsg({name:"cErrName", email:"cErrEmail", message:"cErrMessage", limit:"cErrLimit", unavailable:"cErrUnavailable"}[err] || "cErrSend", "err");
    }
  }catch{ cMsg(navigator.onLine ? "cErrSend" : "cErrOffline", "err"); }
  finally{ btn.disabled = false; $("#cSendTxt").textContent = t("cSend"); }
};

$("#langBtn").onclick = () => $("#langSheet").classList.remove("hidden");
$("#langX").onclick = () => $("#langSheet").classList.add("hidden");
$("#langSheet").onclick = e => { if (e.target.id === "langSheet") $("#langSheet").classList.add("hidden"); };
$("#langs").onclick = e => {
  const b = e.target.closest("[data-lang]"); if (!b) return;
  I18N.set(b.dataset.lang); $("#langSheet").classList.add("hidden"); renderLang();
};

renderLang(); maybeShowInstall(); const audioListReady = loadAudioList();
autoLocate();
// نطلب من المتصفح ألا يمسح إعدادات المستعمل (اللغة، المدينة، الإحصائيات) لتبقى في كل زيارة
try { navigator.storage?.persist?.(); } catch {}
// فتح من بطاقة NFC (?src=nfc) أو من رمز QR على ورقة العلبة (?src=qr): تنطلق أذكار الوقت مباشرة، مثل الزر الكبير.
// فتح من إشعار (?go=morning / evening): تُفتح تلك الأذكار.
{ const q = new URLSearchParams(location.search), go = q.get("go");
  const mode = go === "morning" || go === "evening" ? go : ["nfc", "qr"].includes(q.get("src")) ? timeMode() : null;
  if (mode){
    history.replaceState(null, "", location.pathname);   // إعادة تحميل الصفحة لا تعيد التشغيل
    audioListReady.finally(() => openDhikr(mode));     // ننتظر قائمة التسجيلات حتى لا يُقرأ الذكر بصوت الهاتف
  } }   // الساعة ومواقيت الصلاة والأذكار حسب مكان المستعمل
speechSynthesis.getVoices();
