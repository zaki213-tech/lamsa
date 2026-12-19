/* لغات واجهة «لمسة»: العربية، الفرنسية، الإنجليزية.
 * نصوص الأذكار والقرآن تبقى بالعربية دائماً؛ هنا فقط نصوص الواجهة. */
(function(){
  const T = {
    ar: {
      _dir: "rtl", _locale: "ar-DZ", _name: "العربية", _short: "ع",
      slogan: "لمسة واحدة.. ويبدأ الذكر",
      greetMorning: "صباح الخير", greetEvening: "مساء الخير", greetOther: "السلام عليكم",
      timeFor: "حان وقت", anyTime: "في أي وقت",
      count: "{n} ذكراً", byReader: "بصوت {r}",
      title_morning: "أذكار الصباح", title_evening: "أذكار المساء", title_random: "أذكار وأدعية", quran: "القرآن الكريم",
      suras: "114 سورة", choose: "اختر",
      nextPrayer: "الصلاة القادمة",
      fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
      chooseCity: "اختر مدينتك", useLocation: "استعمل موقعي الحالي", locating: "جارٍ تحديد موقعك…",
      locFailed: "تعذّر تحديد الموقع — اختر مدينتك", myLocation: "موقعي الحالي",
      cont: "متابعة", from: "من {t}", sura: "سورة {s}", chooseSura: "اختر سورة", search: "ابحث عن سورة…",
      stats: "إحصائياتي", last7: "آخر 7 أيام", sToday: "ذكر اليوم", sQuran: "دقيقة قرآن اليوم", sStreak: "أيام متتالية",
      install: "ثبّت «لمسة» على هاتفك ليعمل حتى بدون إنترنت", installBtn: "تثبيت",
      installIOS: "ثبّت «لمسة»: اضغط زر المشاركة <b>⎋</b> ثم «إضافة إلى الشاشة الرئيسية»",
      offline: "بدون إنترنت — الأذكار تعمل، القرآن يحتاج اتصالاً",
      repeat: "التكرار {a} / {b}", of: "{a} من {b}", evening: "في المساء:",
      credits: "التسجيلات:", creditsBy: "{book} · بصوت {reader}",
      back: "رجوع", close: "إغلاق", play: "تشغيل", playPause: "تشغيل أو إيقاف", prev: "الذكر السابق", next: "الذكر التالي",
      language: "اللغة", reciter: "مشاري العفاسي",
    },
    fr: {
      _dir: "ltr", _locale: "fr-DZ", _name: "Français", _short: "FR",
      slogan: "Une touche… et le dhikr commence",
      greetMorning: "Bonjour", greetEvening: "Bonsoir", greetOther: "As-salamu alaykum",
      timeFor: "C’est l’heure des", anyTime: "À tout moment",
      count: "{n} adhkar", byReader: "voix de {r}",
      title_morning: "Adhkar du matin", title_evening: "Adhkar du soir", title_random: "Adhkar et invocations", quran: "Le Saint Coran",
      suras: "114 sourates", choose: "Choisir",
      nextPrayer: "Prochaine prière",
      fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha",
      chooseCity: "Choisissez votre ville", useLocation: "Utiliser ma position", locating: "Localisation…",
      locFailed: "Position introuvable — choisissez votre ville", myLocation: "Ma position",
      cont: "Reprendre", from: "à {t}", sura: "Sourate {s}", chooseSura: "Choisissez une sourate", search: "Rechercher une sourate…",
      stats: "Mes statistiques", last7: "7 derniers jours", sToday: "adhkar aujourd’hui", sQuran: "min de Coran aujourd’hui", sStreak: "jours d’affilée",
      install: "Installez « Lamsa » sur votre téléphone pour l’utiliser même hors ligne", installBtn: "Installer",
      installIOS: "Installer « Lamsa » : touchez Partager <b>⎋</b> puis « Sur l’écran d’accueil »",
      offline: "Hors ligne — les adhkar fonctionnent, le Coran demande une connexion",
      repeat: "Répétition {a} / {b}", of: "{a} sur {b}", evening: "Le soir :",
      credits: "Enregistrements :", creditsBy: "Hisn al-Muslim · voix de Hamad Al-Duraihem",
      back: "Retour", close: "Fermer", play: "Lecture", playPause: "Lecture ou pause", prev: "Dhikr précédent", next: "Dhikr suivant",
      language: "Langue", reciter: "Mishary Alafasy",
    },
    en: {
      _dir: "ltr", _locale: "en-GB", _name: "English", _short: "EN",
      slogan: "One touch… and the dhikr begins",
      greetMorning: "Good morning", greetEvening: "Good evening", greetOther: "As-salamu alaykum",
      timeFor: "Time for", anyTime: "Any time",
      count: "{n} adhkar", byReader: "read by {r}",
      title_morning: "Morning adhkar", title_evening: "Evening adhkar", title_random: "Adhkar & duas", quran: "The Holy Quran",
      suras: "114 surahs", choose: "Choose",
      nextPrayer: "Next prayer",
      fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha",
      chooseCity: "Choose your city", useLocation: "Use my location", locating: "Finding your location…",
      locFailed: "Couldn’t find your location — choose your city", myLocation: "My location",
      cont: "Continue", from: "at {t}", sura: "Surah {s}", chooseSura: "Choose a surah", search: "Search for a surah…",
      stats: "My stats", last7: "Last 7 days", sToday: "adhkar today", sQuran: "Quran minutes today", sStreak: "days in a row",
      install: "Install “Lamsa” on your phone to use it even offline", installBtn: "Install",
      installIOS: "Install “Lamsa”: tap Share <b>⎋</b>, then “Add to Home Screen”",
      offline: "Offline — adhkar work, the Quran needs a connection",
      repeat: "Repeat {a} / {b}", of: "{a} of {b}", evening: "In the evening:",
      credits: "Recordings:", creditsBy: "Hisn al-Muslim · read by Hamad Al-Duraihem",
      back: "Back", close: "Close", play: "Play", playPause: "Play or pause", prev: "Previous dhikr", next: "Next dhikr",
      language: "Language", reciter: "Mishary Alafasy",
    },
  };

  // أسماء المدن والسور بالحروف اللاتينية (للفرنسية والإنجليزية).
  const CITY_LATIN = ["Alger", "Oran", "Constantine", "Annaba", "Chlef", "Blida", "Sétif", "Batna", "Béjaïa", "Tizi Ouzou",
    "Tlemcen", "Mostaganem", "Sidi Bel Abbès", "Tiaret", "Aïn Defla", "Médéa", "Jijel", "Biskra", "Laghouat", "Ghardaïa",
    "El Oued", "Ouargla", "Béchar", "Tamanrasset"];
  const SURA_LATIN = ["Al-Fatiha","Al-Baqara","Al Imran","An-Nisa","Al-Ma'ida","Al-An'am","Al-A'raf","Al-Anfal","At-Tawba","Yunus",
    "Hud","Yusuf","Ar-Ra'd","Ibrahim","Al-Hijr","An-Nahl","Al-Isra","Al-Kahf","Maryam","Ta-Ha",
    "Al-Anbiya","Al-Hajj","Al-Mu'minun","An-Nur","Al-Furqan","Ash-Shu'ara","An-Naml","Al-Qasas","Al-Ankabut","Ar-Rum",
    "Luqman","As-Sajda","Al-Ahzab","Saba","Fatir","Ya-Sin","As-Saffat","Sad","Az-Zumar","Ghafir",
    "Fussilat","Ash-Shura","Az-Zukhruf","Ad-Dukhan","Al-Jathiya","Al-Ahqaf","Muhammad","Al-Fath","Al-Hujurat","Qaf",
    "Adh-Dhariyat","At-Tur","An-Najm","Al-Qamar","Ar-Rahman","Al-Waqi'a","Al-Hadid","Al-Mujadila","Al-Hashr","Al-Mumtahana",
    "As-Saff","Al-Jumu'a","Al-Munafiqun","At-Taghabun","At-Talaq","At-Tahrim","Al-Mulk","Al-Qalam","Al-Haqqa","Al-Ma'arij",
    "Nuh","Al-Jinn","Al-Muzzammil","Al-Muddaththir","Al-Qiyama","Al-Insan","Al-Mursalat","An-Naba","An-Nazi'at","Abasa",
    "At-Takwir","Al-Infitar","Al-Mutaffifin","Al-Inshiqaq","Al-Buruj","At-Tariq","Al-A'la","Al-Ghashiya","Al-Fajr","Al-Balad",
    "Ash-Shams","Al-Layl","Ad-Duha","Ash-Sharh","At-Tin","Al-Alaq","Al-Qadr","Al-Bayyina","Az-Zalzala","Al-Adiyat",
    "Al-Qari'a","At-Takathur","Al-Asr","Al-Humaza","Al-Fil","Quraysh","Al-Ma'un","Al-Kawthar","Al-Kafirun","An-Nasr",
    "Al-Masad","Al-Ikhlas","Al-Falaq","An-Nas"];

  let lang = "ar";
  try { const s = JSON.parse(localStorage.getItem("lang")); if (T[s]) lang = s; } catch {}

  /** Translate key, filling {placeholders}. Falls back to Arabic. */
  function t(key, vars = {}){
    const s = (T[lang][key] ?? T.ar[key] ?? key);
    return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
  }
  /** Apply the language to the static page: <html lang/dir>, [data-t], [data-t-aria], [data-t-ph]. */
  function apply(){
    document.documentElement.lang = lang;
    document.documentElement.dir = T[lang]._dir;
    document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
    document.querySelectorAll("[data-t-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.tAria)));
    document.querySelectorAll("[data-t-ph]").forEach(el => el.setAttribute("placeholder", t(el.dataset.tPh)));
  }

  self.I18N = {
    T, t, apply, SURA_LATIN, CITY_LATIN,
    get lang(){ return lang; },
    set(l){ if (!T[l]) return; lang = l; try { localStorage.setItem("lang", JSON.stringify(l)); } catch {} apply(); },
    locale: () => T[lang]._locale,
  };
  self.t = t;
})();
