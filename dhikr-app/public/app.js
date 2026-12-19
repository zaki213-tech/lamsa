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

// ذكر الوقت
function timeMode(){
  const h = new Date().getHours();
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
  $("#greet").textContent = t(h >= 4 && h < 12 ? "greetMorning" : h >= 12 && h < 18 ? "greetEvening" : "greetOther");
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
  $("#pCityName").textContent = cityName(s.c);
  $("#pNext").textContent = `${s.name} · ${hm(s.at)}`;
  const left = Math.max(0, Math.floor((s.at - Date.now()) / 1000));
  $("#pLeft").textContent = `${two(Math.floor(left/3600))}:${two(Math.floor(left%3600/60))}:${two(left%60)}`;
  $("#pRow").innerHTML = PRAYERS.map(([k,n,ic]) =>
    `<div class="pr${k===s.next?" next":""}"><svg class="i"><use href="#${ic}"/></svg><span>${t(k)}</span><b>${hm(s.today[k])}</b></div>`).join("");
}
setInterval(() => { if (!$("#home").classList.contains("hidden")) renderPrayer(); }, 1000);

// اسم المدينة حسب اللغة (المدينة المحفوظة تُعرف بإحداثياتها)
function cityName(c){
  const i = PrayerTimes.CITIES.findIndex(x => x.lat === c.lat && x.lng === c.lng);
  if (i < 0) return t("myLocation");
  return LAT() ? I18N.CITY_LATIN[i] : PrayerTimes.CITIES[i].name;
}
function openCities(){
  const cur = city();
  $("#cities").innerHTML = PrayerTimes.CITIES.map((c,i) => `<button data-c="${i}" class="${c.lat===cur.lat&&c.lng===cur.lng?"on":""}">${cityName(c)}</button>`).join("");
  $("#citySheet").classList.remove("hidden");
}
const closeCities = () => $("#citySheet").classList.add("hidden");
$("#pCity").onclick = openCities;
$("#cityX").onclick = closeCities;
$("#citySheet").onclick = e => { if (e.target.id === "citySheet") closeCities(); };
$("#cities").onclick = e => {
  const b = e.target.closest("[data-c]"); if (!b) return;
  store.set("city", PrayerTimes.CITIES[+b.dataset.c]); closeCities(); renderPrayer();
};
$("#cityLoc").onclick = () => {
  if (!navigator.geolocation) return;
  $("#cityLocTxt").textContent = t("locating");
  navigator.geolocation.getCurrentPosition(p => {
    store.set("city", {name:"موقعي الحالي", lat:p.coords.latitude, lng:p.coords.longitude});
    $("#cityLocTxt").textContent = t("useLocation"); closeCities(); renderPrayer();
  }, () => { $("#cityLocTxt").textContent = t("locFailed"); }, {timeout:10000, maximumAge:3600000});
};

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
function stopAll(){ token++; player.pause(); speechSynthesis.cancel(); playing=false; setIcons(); }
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
    player.play().catch(e => { if (e.name === "NotAllowedError"){ playing = false; setIcons(); } else fallback(); });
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
  speechSynthesis.speak(u);
}
function start(){ playing = true; setIcons(); sayCurrent(); }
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
function drawSuras(f=""){
  const q = f.toLowerCase();
  $("#suras").innerHTML = SURAS.map((s,i)=>({s,i:i+1})).filter(x=>x.s.includes(f) || I18N.SURA_LATIN[x.i-1].toLowerCase().includes(q))
    .map(x=>`<div class="sura${x.i===curSura?' on':''}" data-i="${x.i}"><span>${suraLabel(x.i)}</span><span class="n">${x.i}</span></div>`).join("");
}
$("#q").oninput = e => drawSuras(e.target.value.trim());
$("#suras").onclick = e => { const el = e.target.closest(".sura"); if (el) playSura(+el.dataset.i); };

function playSura(i, at=0){
  speechSynthesis.cancel(); curSura = i;
  player.src = QURAN_SERVER + pad(i) + ".mp3";
  token++; usingTTS = false; player.onerror = null;
  player.onended = () => { if (i < 114) playSura(i+1); };
  if (at) player.addEventListener("loadedmetadata", () => { player.currentTime = at; }, {once:true});
  player.play().catch(()=>{});
  playing = true; setIcons();
  renderQNow();
  drawSuras($("#q").value.trim());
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
const isQuran = () => !!curSura && player.src.startsWith(QURAN_SERVER);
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
$("#cont").onclick = () => { const l = store.get("last"); drawSuras(); show("quran"); playSura(l.sura, l.t||0); };

/* ---- التنقل ---- */
$("#nowPlay").onclick = () => openDhikr(timeMode());
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => {
  const g = b.dataset.go;
  if (g==="quran"){ stopAll(); drawSuras(); show("quran"); }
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

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js"));

function renderQNow(){
  if (!curSura) return void ($("#qNow").textContent = t("chooseSura"));
  $("#qNow").replaceChildren(suraLabel(curSura), Object.assign(document.createElement("small"), {textContent: RECITER()}));
}

/* ---- اللغة: العربية / Français / English ---- */
function renderLang(){
  I18N.apply();
  $("#langCode").textContent = I18N.T[I18N.lang]._short;
  document.querySelectorAll("#langs [data-lang]").forEach(b => b.classList.toggle("on", b.dataset.lang === I18N.lang));
  renderNow(); renderPrayer(); renderStats(); renderContinue(); renderCredits(); renderQNow();
  if (!$("#quran").classList.contains("hidden")) drawSuras($("#q").value.trim());
  if (!$("#dhikr").classList.contains("hidden") && dMode){ $("#dTitle").textContent = title(dMode); render(); }
  if (isIOS && !$("#install").classList.contains("hidden")) $("#installTxt").innerHTML = t("installIOS");
}
$("#langBtn").onclick = () => $("#langSheet").classList.remove("hidden");
$("#langX").onclick = () => $("#langSheet").classList.add("hidden");
$("#langSheet").onclick = e => { if (e.target.id === "langSheet") $("#langSheet").classList.add("hidden"); };
$("#langs").onclick = e => {
  const b = e.target.closest("[data-lang]"); if (!b) return;
  I18N.set(b.dataset.lang); $("#langSheet").classList.add("hidden"); renderLang();
};

renderLang(); maybeShowInstall(); loadAudioList();
speechSynthesis.getVoices();
