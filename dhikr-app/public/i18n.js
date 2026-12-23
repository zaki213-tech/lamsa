/* لغات واجهة «لمسة»: العربية، الفرنسية، الإنجليزية.
 * نصوص الأذكار والقرآن تبقى بالعربية دائماً؛ هنا فقط نصوص الواجهة. */
(function(){
  const T = {
    ar: {
      _dir: "rtl", _locale: "ar-DZ", _name: "العربية", _short: "ع",
      slogan: "رفيقك في ذكرك، أينما كنت",
      remaining: "متبقٍ", autoLoc: "تحديد تلقائي بالموقع (GPS)", locAuto: "حسب موقعك", near: "قرب {c}",
      locDenied: "لم يُسمح بالموقع — اختر مدينتك أو فعّل الموقع",
      tabSura: "بالاسم", tabAyah: "بالآية أو الكلمات",
      ayahPh: "اكتب ما تتذكره من الآية…", ayahHint: "اكتب كلمات من الآية ولو بدون تشكيل، مثلاً: إن مع العسر يسرا",
      ayahLoading: "جارٍ تحميل نص المصحف…", ayahFailed: "تعذّر تحميل نص المصحف — تحقق من الإنترنت",
      ayahNone: "لم نجد آية مطابقة — جرّب كلمات أخرى", ayahAt: "سورة {s} · الآية {a}", ayahSpan: "الآيتان {a} و{b}",
      ayahPlay: "استمع إلى السورة", quranText: "نص المصحف: مجمع الملك فهد (quranenc.com)",
      greetMorning: "صباح الخير", greetEvening: "مساء الخير", greetOther: "السلام عليكم",
      timeFor: "حان وقت", anyTime: "في أي وقت",
      count: "{n} ذكراً", byReader: "بصوت {r}",
      title_morning: "أذكار الصباح", title_evening: "أذكار المساء", title_random: "أذكار وأدعية", quran: "القرآن الكريم",
      suras: "114 سورة", choose: "اختر",
      nextPrayer: "الصلاة القادمة",
      fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
      chooseCity: "اختر مدينتك", useLocation: "استعمل موقعي الحالي", locating: "جارٍ تحديد موقعك…",
      locFailed: "تعذّر تحديد الموقع — اختر مدينتك", myLocation: "موقعي الحالي",
      cont: "متابعة", from: "من {t}", sura: "سورة {s}", chooseSura: "اختر سورة", search: "اسم السورة أو رقمها…",
      stats: "إحصائياتي", last7: "آخر 7 أيام", sToday: "ذكر اليوم", sQuran: "دقيقة قرآن اليوم", sStreak: "أيام متتالية",
      install: "ثبّت «لمسة» على هاتفك ليعمل حتى بدون إنترنت", installBtn: "تثبيت",
      installIOS: "ثبّت «لمسة»: اضغط زر المشاركة <b>⎋</b> ثم «إضافة إلى الشاشة الرئيسية»",
      offline: "بدون إنترنت — الأذكار والسور المحمّلة تعمل",
      dlBtn: "تحميل السورة للاستماع بدون إنترنت", dlDone: "محفوظة على الهاتف — اضغط للحذف",
      dlAsk: "حذف «{s}» من الهاتف؟", dlFail: "تعذّر تحميل «{s}». تحقق من الإنترنت أو من مساحة الهاتف.",
      dlInfo: "محفوظ على الهاتف للاستماع بدون إنترنت: {n} سورة ({mb} م.ب)", dlNeedNet: "هذه السورة غير محمّلة على الهاتف، وتحتاج الإنترنت. حمّلها بزر ⬇ لتسمعها بدون إنترنت.",
      repeat: "التكرار {a} / {b}", of: "{a} من {b}", evening: "في المساء:",
      credits: "التسجيلات:", creditsBy: "{book} · بصوت {reader}",
      back: "رجوع", close: "إغلاق", play: "تشغيل", playPause: "تشغيل أو إيقاف", tapToListen: "اضغط للاستماع", prev: "الذكر السابق", next: "الذكر التالي",
      refB: "رواه البخاري ({b})", refM: "رواه مسلم ({m})", refBM: "متفق عليه: البخاري ({b}) ومسلم ({m})",
      notif: "التنبيهات", notifTitle: "التنبيهات", notifPrayers: "عند دخول وقت كل صلاة", notifAdhkar: "أذكار الصباح والمساء",
      notifHint: "تصلك الإشعارات حتى والتطبيق مغلق: عند الأذان، وبعد الفجر والعصر بـ20 دقيقة لأذكار الصباح والمساء.",
      notifOn: "تفعيل التنبيهات", notifSave: "حفظ", notifOff: "إيقاف التنبيهات", notifActive: "التنبيهات مفعّلة ✓",
      notifStopped: "أوقفنا التنبيهات", notifDenied: "لم يُسمح بالإشعارات — فعّلها من إعدادات الهاتف لهذا الموقع",
      notifIOS: "على الآيفون: ثبّت «لمسة» على الشاشة الرئيسية أولاً (زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»)، ثم افتحها من هناك",
      notifUnsupported: "هذا المتصفح لا يدعم الإشعارات", notifError: "تعذّر التفعيل — تحقق من الإنترنت وحاول مجدداً",
      contact: "اتصل بنا", contactTitle: "اتصل بنا", contactHint: "لاحظت خطأ أو عندك اقتراح؟ اكتب لنا وسنرد عليك على بريدك.", cName: "الاسم", cEmail: "بريدك الإلكتروني", cMessage: "الرسالة", cSend: "إرسال", cSending: "جارٍ الإرسال…", cSent: "وصلتنا رسالتك، شكراً لك! سنرد عليك قريباً إن شاء الله.", cErrName: "اكتب اسمك.", cErrEmail: "البريد الإلكتروني غير صحيح.", cErrMessage: "اكتب رسالتك (5 أحرف على الأقل).", cErrLimit: "أرسلت عدة رسائل. حاول بعد قليل.", cErrUnavailable: "الخدمة غير متوفرة الآن. حاول لاحقاً.", cErrOffline: "لا يوجد اتصال بالإنترنت.", cErrSend: "لم تُرسل الرسالة. حاول مرة أخرى.", cPrivacy: "نستعمل بريدك فقط للرد عليك، ولا نحفظه.",
      notifPrivacy: "لحساب المواقيت نحفظ موقعاً تقريبياً فقط (حوالي 10 كم) مع لغة التطبيق. الإيقاف يحذفها.",
      language: "اللغة", reciter: "مشاري العفاسي",
    },
    fr: {
      _dir: "ltr", _locale: "fr-DZ", _name: "Français", _short: "FR",
      slogan: "Votre compagnon de dhikr, où que vous soyez",
      remaining: "Reste", autoLoc: "Position automatique (GPS)", locAuto: "selon votre position", near: "près de {c}",
      locDenied: "Position refusée — choisissez votre ville ou activez la localisation",
      tabSura: "Par nom", tabAyah: "Par verset ou mots",
      ayahPh: "Écrivez ce dont vous vous souvenez (en arabe)…", ayahHint: "Écrivez quelques mots du verset en arabe, même sans voyelles. Ex. : إن مع العسر يسرا",
      ayahLoading: "Chargement du texte du Coran…", ayahFailed: "Impossible de charger le texte — vérifiez Internet",
      ayahNone: "Aucun verset trouvé — essayez d'autres mots", ayahAt: "Sourate {s} · verset {a}", ayahSpan: "versets {a} et {b}",
      ayahPlay: "Écouter la sourate", quranText: "Texte du Coran : Complexe du Roi Fahd (quranenc.com)",
      greetMorning: "Bonjour", greetEvening: "Bonsoir", greetOther: "As-salamu alaykum",
      timeFor: "C’est l’heure des", anyTime: "À tout moment",
      count: "{n} adhkar", byReader: "voix de {r}",
      title_morning: "Adhkar du matin", title_evening: "Adhkar du soir", title_random: "Adhkar et invocations", quran: "Le Saint Coran",
      suras: "114 sourates", choose: "Choisir",
      nextPrayer: "Prochaine prière",
      fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha",
      chooseCity: "Choisissez votre ville", useLocation: "Utiliser ma position", locating: "Localisation…",
      locFailed: "Position introuvable — choisissez votre ville", myLocation: "Ma position",
      cont: "Reprendre", from: "à {t}", sura: "Sourate {s}", chooseSura: "Choisissez une sourate", search: "Nom ou numéro de sourate…",
      stats: "Mes statistiques", last7: "7 derniers jours", sToday: "adhkar aujourd’hui", sQuran: "min de Coran aujourd’hui", sStreak: "jours d’affilée",
      install: "Installez « Lamsa » sur votre téléphone pour l’utiliser même hors ligne", installBtn: "Installer",
      installIOS: "Installer « Lamsa » : touchez Partager <b>⎋</b> puis « Sur l’écran d’accueil »",
      offline: "Hors ligne — les adhkar et les sourates téléchargées fonctionnent",
      dlBtn: "Télécharger la sourate pour l’écouter hors ligne", dlDone: "Enregistrée sur le téléphone — appuyez pour supprimer",
      dlAsk: "Supprimer « {s} » du téléphone ?", dlFail: "Impossible de télécharger « {s} ». Vérifiez la connexion ou l’espace du téléphone.",
      dlInfo: "Sur le téléphone, pour écouter hors ligne : {n} sourate(s) ({mb} Mo)", dlNeedNet: "Cette sourate n’est pas téléchargée et demande une connexion. Téléchargez-la avec ⬇ pour l’écouter hors ligne.",
      repeat: "Répétition {a} / {b}", of: "{a} sur {b}", evening: "Le soir :",
      credits: "Enregistrements :", creditsBy: "Hisn al-Muslim · voix de Hamad Al-Duraihem",
      back: "Retour", close: "Fermer", play: "Lecture", playPause: "Lecture ou pause", tapToListen: "Touchez pour écouter", prev: "Dhikr précédent", next: "Dhikr suivant",
      refB: "Rapporté par al-Bukhari ({b})", refM: "Rapporté par Muslim ({m})", refBM: "Unanime : al-Bukhari ({b}) et Muslim ({m})",
      notif: "Notifications", notifTitle: "Notifications", notifPrayers: "À l'heure de chaque prière", notifAdhkar: "Adhkar du matin et du soir",
      notifHint: "Même application fermée : à l'adhan, puis 20 min après le Fajr et l'Asr pour les adhkar du matin et du soir.",
      notifOn: "Activer les notifications", notifSave: "Enregistrer", notifOff: "Désactiver", notifActive: "Notifications activées ✓",
      notifStopped: "Notifications désactivées", notifDenied: "Notifications refusées — autorisez-les pour ce site dans les réglages du téléphone",
      notifIOS: "Sur iPhone : ajoutez d'abord Lamsa à l'écran d'accueil (Partager → « Sur l'écran d'accueil »), puis ouvrez-la depuis là",
      notifUnsupported: "Ce navigateur ne prend pas en charge les notifications", notifError: "Échec — vérifiez Internet et réessayez",
      contact: "Nous contacter", contactTitle: "Nous contacter", contactHint: "Vous avez vu une erreur ou une idée ? Écrivez-nous, nous vous répondrons par e-mail.", cName: "Nom", cEmail: "Votre e-mail", cMessage: "Message", cSend: "Envoyer", cSending: "Envoi…", cSent: "Message reçu, merci ! Nous vous répondrons bientôt.", cErrName: "Écrivez votre nom.", cErrEmail: "Adresse e-mail invalide.", cErrMessage: "Écrivez votre message (5 caractères minimum).", cErrLimit: "Trop de messages. Réessayez plus tard.", cErrUnavailable: "Service indisponible pour le moment. Réessayez plus tard.", cErrOffline: "Pas de connexion Internet.", cErrSend: "Le message n’a pas été envoyé. Réessayez.", cPrivacy: "Votre e-mail sert uniquement à vous répondre ; il n’est pas conservé.",
      notifPrivacy: "Pour calculer les horaires, nous gardons seulement une position approximative (≈ 10 km) et la langue. Désactiver les supprime.",
      language: "Langue", reciter: "Mishary Alafasy",
    },
    en: {
      _dir: "ltr", _locale: "en-GB", _name: "English", _short: "EN",
      slogan: "Your dhikr companion, wherever you are",
      remaining: "Left", autoLoc: "Automatic location (GPS)", locAuto: "from your location", near: "near {c}",
      locDenied: "Location not allowed — choose your city or turn location on",
      tabSura: "By name", tabAyah: "By verse or words",
      ayahPh: "Type what you remember (in Arabic)…", ayahHint: "Type a few words of the verse in Arabic, even without vowels. E.g. إن مع العسر يسرا",
      ayahLoading: "Loading the Quran text…", ayahFailed: "Could not load the text — check your internet",
      ayahNone: "No matching verse — try other words", ayahAt: "Surah {s} · verse {a}", ayahSpan: "verses {a} and {b}",
      ayahPlay: "Listen to the surah", quranText: "Quran text: King Fahd Complex (quranenc.com)",
      greetMorning: "Good morning", greetEvening: "Good evening", greetOther: "As-salamu alaykum",
      timeFor: "Time for", anyTime: "Any time",
      count: "{n} adhkar", byReader: "read by {r}",
      title_morning: "Morning adhkar", title_evening: "Evening adhkar", title_random: "Adhkar & duas", quran: "The Holy Quran",
      suras: "114 surahs", choose: "Choose",
      nextPrayer: "Next prayer",
      fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha",
      chooseCity: "Choose your city", useLocation: "Use my location", locating: "Finding your location…",
      locFailed: "Couldn’t find your location — choose your city", myLocation: "My location",
      cont: "Continue", from: "at {t}", sura: "Surah {s}", chooseSura: "Choose a surah", search: "Surah name or number…",
      stats: "My stats", last7: "Last 7 days", sToday: "adhkar today", sQuran: "Quran minutes today", sStreak: "days in a row",
      install: "Install “Lamsa” on your phone to use it even offline", installBtn: "Install",
      installIOS: "Install “Lamsa”: tap Share <b>⎋</b>, then “Add to Home Screen”",
      offline: "Offline — adhkar and downloaded surahs work",
      dlBtn: "Download the surah to listen offline", dlDone: "Saved on the phone — tap to delete",
      dlAsk: "Delete “{s}” from the phone?", dlFail: "Couldn’t download “{s}”. Check the connection or the phone’s storage.",
      dlInfo: "On the phone, for offline listening: {n} surah(s) ({mb} MB)", dlNeedNet: "This surah isn’t downloaded and needs a connection. Download it with ⬇ to listen offline.",
      repeat: "Repeat {a} / {b}", of: "{a} of {b}", evening: "In the evening:",
      credits: "Recordings:", creditsBy: "Hisn al-Muslim · read by Hamad Al-Duraihem",
      back: "Back", close: "Close", play: "Play", playPause: "Play or pause", tapToListen: "Tap to listen", prev: "Previous dhikr", next: "Next dhikr",
      refB: "Narrated by al-Bukhari ({b})", refM: "Narrated by Muslim ({m})", refBM: "Agreed upon: al-Bukhari ({b}) and Muslim ({m})",
      notif: "Notifications", notifTitle: "Notifications", notifPrayers: "When each prayer time starts", notifAdhkar: "Morning and evening adhkar",
      notifHint: "Even when the app is closed: at the adhan, and 20 min after Fajr and Asr for the morning and evening adhkar.",
      notifOn: "Turn on notifications", notifSave: "Save", notifOff: "Turn off", notifActive: "Notifications are on ✓",
      notifStopped: "Notifications turned off", notifDenied: "Notifications blocked — allow them for this site in your phone settings",
      notifIOS: "On iPhone: first add Lamsa to the Home Screen (Share → “Add to Home Screen”), then open it from there",
      notifUnsupported: "This browser does not support notifications", notifError: "Could not turn on — check your internet and try again",
      contact: "Contact us", contactTitle: "Contact us", contactHint: "Found a bug or have an idea? Write to us and we will reply by email.", cName: "Name", cEmail: "Your email", cMessage: "Message", cSend: "Send", cSending: "Sending…", cSent: "Message received, thank you! We will reply soon.", cErrName: "Please write your name.", cErrEmail: "That email address is not valid.", cErrMessage: "Please write your message (at least 5 characters).", cErrLimit: "Too many messages. Please try again later.", cErrUnavailable: "The service is not available right now. Please try later.", cErrOffline: "No internet connection.", cErrSend: "The message was not sent. Please try again.", cPrivacy: "Your email is used only to reply to you; it is not kept.",
      notifPrivacy: "To work out the times we keep only an approximate location (≈ 10 km) and the app language. Turning off deletes them.",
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
