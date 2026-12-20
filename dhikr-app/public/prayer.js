/* مواقيت الصلاة — تُحسب على الهاتف مباشرة، بدون إنترنت ولا خدمة خارجية.
 * طريقة وزارة الشؤون الدينية الجزائرية: الفجر 18°، العشاء 17°، العصر شافعي، المغرب = الغروب + 3 دقائق.
 * الخوارزمية: معادلات موقع الشمس المعروفة (PrayTimes / U.S. Naval Observatory). */
(function(){
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
  const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(x)), atan2 = (y, x) => deg(Math.atan2(y, x));
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  const METHOD = { fajr: 18, isha: 17, maghribMin: 3, asrFactor: 1 };

  function julian(y, m, d){
    if (m <= 2){ y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sun(jd){
    const D = jd - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    const e = 23.439 - 0.00000036 * D;
    const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
  }

  /** Times for a date (local calendar day) at lat/lng. Returns Date objects in the phone's time zone.
   *  tzHours (optional, used by the notification server): the user's UTC offset; the returned Dates
   *  then hold the user's wall-clock time in the runtime's time zone (the server subtracts the offset). */
  function times(date, lat, lng, tzHours){
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    const tz = tzHours ?? -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60;
    const jd = julian(y, m, d) - lng / (15 * 24);
    const noonAt = t => fix(12 - sun(jd + t).eqt, 24);
    const angleTime = (angle, t, before) => {
      const { decl } = sun(jd + t), noon = noonAt(t);
      const T = acos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
      return noon + (before ? -T : T);
    };
    const asrTime = t => {
      const { decl } = sun(jd + t);
      const angle = -deg(Math.atan(1 / (METHOD.asrFactor + tan(Math.abs(lat - decl)))));
      return angleTime(angle, t, false);
    };
    // Two passes: the first gives approximate times, the second refines the sun position at each time.
    let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
    for (let i = 0; i < 2; i++){
      const p = k => t[k] / 24;
      t = {
        fajr: angleTime(METHOD.fajr, p("fajr"), true),
        sunrise: angleTime(0.833, p("sunrise"), true),
        dhuhr: noonAt(p("dhuhr")),
        asr: asrTime(p("asr")),
        sunset: angleTime(0.833, p("sunset"), false),
        isha: angleTime(METHOD.isha, p("isha"), false),
      };
    }
    const at = h => {
      const local = h + tz - lng / 15, min = Math.round(local * 60);
      return new Date(y, m - 1, d, 0, min);
    };
    return {
      fajr: at(t.fajr), sunrise: at(t.sunrise), dhuhr: at(t.dhuhr + 1 / 60),
      asr: at(t.asr), maghrib: at(t.sunset + METHOD.maghribMin / 60), isha: at(t.isha),
    };
  }

  // مدن جزائرية (خط العرض، خط الطول). المستخدم يختار مدينته أو يستعمل موقعه.
  const CITIES = [
    ["الجزائر العاصمة", 36.7538, 3.0588], ["وهران", 35.6971, -0.6308], ["قسنطينة", 36.365, 6.6147],
    ["عنابة", 36.9, 7.7667], ["الشلف", 36.1653, 1.3345], ["البليدة", 36.47, 2.83], ["سطيف", 36.19, 5.41],
    ["باتنة", 35.5559, 6.1741], ["بجاية", 36.75, 5.0667], ["تيزي وزو", 36.7169, 4.0497],
    ["تلمسان", 34.8783, -1.315], ["مستغانم", 35.9311, 0.0892], ["سيدي بلعباس", 35.19, -0.63],
    ["تيارت", 35.37, 1.32], ["عين الدفلى", 36.25, 1.97], ["المدية", 36.2675, 2.75], ["جيجل", 36.82, 5.77],
    ["بسكرة", 34.85, 5.7333], ["الأغواط", 33.8, 2.8667], ["غرداية", 32.49, 3.67], ["الوادي", 33.37, 6.86],
    ["ورقلة", 31.95, 5.3167], ["بشار", 31.6167, -2.2167], ["تمنراست", 22.785, 5.5228],
  ].map(([name, lat, lng]) => ({ name, lat, lng }));

  self.PrayerTimes = { times, CITIES, METHOD };
})();
