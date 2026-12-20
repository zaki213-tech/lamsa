/* البحث في القرآن بالكلمات أو بجزء من آية — يعمل على الهاتف بدون إنترنت بعد أول تحميل.
   النص: المصحف بالرسم العثماني (مجمع الملك فهد، عبر quranenc.com / حزمة quran-json).
   نوحّد الكتابة حتى يتطابق ما يكتبه الناس (بالإملاء العادي) مع الرسم العثماني:
   نحذف التشكيل وعلامات الوقف، ونوحّد الهمزات والياء والتاء المربوطة، ونحذف الألف كلياً
   (لأن الرسم العثماني يكتب كثيراً من الألفات خنجرية: ٱلۡكِتَٰبِ، ٱلصَّلَوٰةَ، ذَٰلِكَ). */
(function(){
  function norm(s){
    return s
      .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, "")   // التشكيل وعلامات الوقف
      .replace(/وٰ/g, "")                      // ٱلصَّلَوٰة ← الصلاة، ٱلسَّمَٰوَٰت ← السماوات
      .replace(/\u0670/g, "")                 // الألف الخنجرية
      .replace(/[إأآٱا]/g, "")                 // كل الألفات تُحذف
      .replace(/ؤ/g, "و").replace(/[ئى]/g, "ي").replace(/ء/g, "").replace(/ة/g, "ه")
      .replace(/[^\u0621-\u064A\s]/g, " ")     // أي شيء غير الحروف العربية
      .replace(/\s+/g, " ").trim();
  }
  // السوابق بعد التوحيد (الألف محذوفة: "وال" ← "ول"، "بال" ← "بل")
  const PREFIX = new Set(["", "و", "ف", "ب", "ل", "ك", "س", "ول", "فل", "بل", "كل", "لل", "وب", "فب", "وك", "وس", "فس", "ولل", "فلل", "وبل", "فبل", "وكل"]);
  // المسافة بين كلمتين (حرف واحد ناقص/زائد/مختلف مقبول للكلمات الطويلة)
  function near(a, b){
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length){
      if (a[i] === b[j]){ i++; j++; continue; }
      if (++d > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return d + (a.length - i) + (b.length - j) <= 1;
  }
  // مدى تطابق كلمة مكتوبة مع كلمة من الآية: 1 تام، 0.8 بداية/جزء، 0.6 خطأ حرف واحد
  function wordScore(q, w){
    if (q === w) return 1;
    // جزء من كلمة: فقط بعد سوابق عربية (و، ف، ب، ل، ك، ال...) — حتى لا تطابق "الموت" كلمة "السموات"
    const at = w.indexOf(q);
    if (q.length >= 2 && at >= 0 && PREFIX.has(w.slice(0, at)) && w.length - at - q.length <= 4) return q.length >= 3 ? 0.85 : 0.5;
    if (w.length >= 3 && q.includes(w) && q.length - w.length <= 2) return 0.7;   // "والله" مع "الله"
    if (q.length >= 4 && near(q, w)) return 0.6;
    return 0;
  }

  let index = null;   // [{s, a, text, words}]
  function build(quran){
    index = [];
    quran.forEach((ayat, si) => ayat.forEach((text, ai) => { const n = norm(text); index.push({ s: si + 1, a: ai + 1, text, words: n.split(" "), joined: n }); }));
    return index.length;
  }

  // يقيس كلمات البحث على مجموعة كلمات (آية أو آيتين متتاليتين)
  function scoreWords(qw, words){
    let total = 0, pos = -1, inOrder = 0, best = [];
    for (const q of qw){
      let s = 0, at = -1;
      for (let k = 0; k < words.length; k++){
        const v = wordScore(q, words[k]);
        if (v > s || (v === s && v > 0 && at < pos && k > pos)){ s = v; at = k; }
        if (s === 1 && at > pos) break;
      }
      total += s; best.push(at);
      if (s > 0 && at > pos){ inOrder++; pos = at; }
    }
    // كلمات متتالية في الآية كما كُتبت (جملة)
    let run = 0, maxRun = 0;
    for (let k = 1; k < best.length; k++){ run = best[k] >= 0 && best[k] === best[k-1] + 1 ? run + 1 : 0; maxRun = Math.max(maxRun, run); }
    return { cover: total / qw.length, inOrder: inOrder / qw.length, phrase: qw.length > 1 ? maxRun / (qw.length - 1) : 1 };
  }

  function search(query, limit = 20){
    if (!index) return [];
    const qw = norm(query).split(" ").filter(w => w.length > 1 || query.trim().length <= 2);
    if (!qw.length || qw.join("").length < 3) return [];
    const res = [], keys = qw.filter(w => w.length >= 3);
    for (let i = 0; i < index.length; i++){
      const it = index[i], nx = index[i+1];
      // فرز سريع: يجب أن تظهر كلمة واحدة على الأقل في الآية أو التي تليها
      if (keys.length && !keys.some(k => it.joined.includes(k) || (nx && nx.s === it.s && nx.joined.includes(k)))) continue;
      let r = scoreWords(qw, it.words), span = false;
      // جزء من آية والتي تليها (الناس تتذكر نهاية آية وبداية التي بعدها)
      if (r.cover < 1 && qw.length >= 3){
        if (nx && nx.s === it.s){
          const r2 = scoreWords(qw, it.words.concat(nx.words));
          if (r2.cover > r.cover + 0.15){ r = r2; span = true; }
        }
      }
      if (r.cover < 0.6) continue;
      const score = r.cover * 60 + r.inOrder * 20 + r.phrase * 20 - (span ? 8 : 0) - it.words.length * 0.02;
      res.push({ s: it.s, a: it.a, text: it.text, span, score: Math.round(score * 10) / 10 });
    }
    // آيتان متتاليتان: إن كانت الآية الثانية وحدها تطابق جيداً، لا حاجة لنتيجة "آية + التي تليها"
    const at = new Map(res.map(r => [r.s + ":" + r.a, r]));
    const out = res.filter(r => !(r.span && (at.get(r.s + ":" + (r.a + 1))?.score ?? -1) >= r.score));
    out.sort((x, y) => y.score - x.score);
    return out.slice(0, limit);
  }

  // أي كلمات الآية تطابق البحث (لتلوينها في النتيجة)
  function highlight(text, query){
    const qw = norm(query).split(" ").filter(Boolean);
    return text.split(" ").map(w => {
      const n = norm(w);
      return { w, hit: !!n && qw.some(q => wordScore(q, n) >= 0.6) };
    });
  }

  self.QuranSearch = { norm, build, search, highlight, get ready(){ return !!index; } };
})();
