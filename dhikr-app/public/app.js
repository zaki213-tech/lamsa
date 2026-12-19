/* ================= الإعدادات ================= */
const APP_NAME = "لمسة";
// القارئ: مشاري العفاسي (mp3quran.net). لتغيير القارئ غيّر الرابط فقط.
const QURAN_SERVER = "https://server8.mp3quran.net/afs/";
const RECITER = "مشاري العفاسي";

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
const NOW_LBL = {morning:"صباح الخير — حان وقت", evening:"مساء الخير — حان وقت", random:"في أي وقت"};
function renderNow(){
  const m = timeMode();
  $("#nowLbl").textContent = NOW_LBL[m];
  $("#nowTitle").textContent = TITLES[m];
}

function show(id){ ["home","dhikr","quran"].forEach(s => $("#"+s).classList.toggle("hidden", s!==id)); window.scrollTo(0,0); }
function setIcons(){ $("#dPlay").textContent = $("#qPlay").textContent = playing ? "❚❚" : "▶"; }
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
  qi = 0; rep = 0; $("#dTitle").textContent = TITLES[m]; show("dhikr"); render(); start();
}
function render(){
  const d = queue[qi];
  $("#dText").textContent = d.text;
  $("#dNote").textContent = d.note ? "في المساء: " + d.note : "";
  $("#dNote").classList.toggle("hidden", !d.note);
  $("#dMeta").textContent = [d.n>1 ? `التكرار ${rep+1} / ${d.n}` : "", `${qi+1} من ${queue.length}`].filter(Boolean).join(" · ");
}
function next(){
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
if (self.CREDITS){
  const a = document.createElement("a");
  a.href = CREDITS.url; a.target = "_blank"; a.rel = "noopener";
  a.textContent = `${CREDITS.book} · بصوت ${CREDITS.reader}`;
  $("#credits").append("التسجيلات: ", a);
}

function setDhikrMediaSession(){
  if (!("mediaSession" in navigator) || !dMode) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: TITLES[dMode], artist: APP_NAME, album: APP_NAME,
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
  $("#suras").innerHTML = SURAS.map((s,i)=>({s,i:i+1})).filter(x=>x.s.includes(f))
    .map(x=>`<div class="sura${x.i===curSura?' on':''}" data-i="${x.i}"><span>سورة ${x.s}</span><span class="n">${x.i}</span></div>`).join("");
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
  $("#qNow").innerHTML = `سورة ${SURAS[i-1]}<small>${RECITER}</small>`;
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
player.addEventListener("timeupdate", () => {
  if (!curSura || Date.now() - lastSave < 4000) return;
  lastSave = Date.now(); store.set("last", {sura:curSura, t:player.currentTime});
});
player.addEventListener("pause", () => { if (curSura) store.set("last", {sura:curSura, t:player.currentTime}); });

// أزرار شاشة القفل وبلوتوث السيارة
function setMediaSession(i){
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: "سورة " + SURAS[i-1], artist: RECITER, album: APP_NAME,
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
  $("#contName").textContent = "سورة " + SURAS[last.sura-1];
  $("#contTime").textContent = last.t > 5 ? "من " + fmt(last.t) : "";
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
document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => { stopAll(); show("home"); renderNow(); renderContinue(); });

/* ---- التثبيت (PWA) ---- */
const visits = (store.get("visits")||0) + 1; store.set("visits", visits);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
let deferred = null;
function maybeShowInstall(){
  if (standalone || store.get("installDismissed") || visits < 2) return;
  if (isIOS) $("#installTxt").innerHTML = "ثبّت «لمسة»: اضغط زر المشاركة <b>⎋</b> ثم «إضافة إلى الشاشة الرئيسية»";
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

renderNow(); renderContinue(); maybeShowInstall(); loadAudioList();
speechSynthesis.getVoices();
