// Which notifications are due for one subscriber between two moments.
// Prayer times use the same calculation as the app (public/prayer.js), in the subscriber's own time zone.
import "./self-shim.mjs";
import "../../public/prayer.js";

const { PrayerTimes } = globalThis.self;

// Morning adhkar: 20 min after Fajr (after the prayer). Evening adhkar: 20 min after Asr.
export const ADHKAR_DELAY_MIN = 20;

const TEXT = {
  ar: {
    prayer: n => `حان الآن وقت صلاة ${n}`, prayerBody: "لمسة: رفيقك في ذكرك، أينما كنت",
    names: { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" },
    morning: "حان وقت أذكار الصباح", evening: "حان وقت أذكار المساء", adhkarBody: "اضغط للاستماع بصوت الشيخ حمد الدريهم",
  },
  fr: {
    prayer: n => `C'est l'heure de la prière ${n}`, prayerBody: "Lamsa : votre compagnon de dhikr, où que vous soyez",
    names: { fajr: "du Fajr", dhuhr: "du Dhuhr", asr: "de l'Asr", maghrib: "du Maghrib", isha: "de l'Isha" },
    morning: "C'est l'heure des adhkar du matin", evening: "C'est l'heure des adhkar du soir", adhkarBody: "Touchez pour écouter",
  },
  en: {
    prayer: n => `It's time for ${n} prayer`, prayerBody: "Lamsa: your dhikr companion, wherever you are",
    names: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
    morning: "Time for the morning adhkar", evening: "Time for the evening adhkar", adhkarBody: "Tap to listen",
  },
};

/** UTC offset (hours) of an IANA time zone at a moment, and the local calendar day there. */
export function zoned(at, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "numeric", day: "numeric", timeZoneName: "longOffset",
  }).formatToParts(at).map(p => [p.type, p.value]));
  const m = /GMT(?:([+-])(\d\d):(\d\d))?/.exec(parts.timeZoneName);
  const offset = m && m[1] ? (m[1] === "-" ? -1 : 1) * (+m[2] + m[3] / 60) : 0;
  return { y: +parts.year, m: +parts.month, d: +parts.day, offset };
}

export const validTimeZone = tz => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } };

/** All events of one local day, as real instants. */
function dayEvents(sub, y, m, d) {
  const { offset } = zoned(new Date(Date.UTC(y, m - 1, d, 12)), sub.tz);
  // prayer.js builds dates with the runtime's local fields; on the server (UTC) they are the user's wall clock.
  const local = PrayerTimes.times(new Date(y, m - 1, d, 12), sub.lat, sub.lng, offset);
  const real = dt => new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate(), dt.getHours(), dt.getMinutes()) - offset * 3600e3);
  const L = TEXT[sub.lang] || TEXT.ar, day = `${y}-${m}-${d}`, ev = [];
  if (sub.prayers) for (const k of ["fajr", "dhuhr", "asr", "maghrib", "isha"])
    ev.push({ key: `${day}:${k}`, at: real(local[k]), title: L.prayer(L.names[k]), body: L.prayerBody, url: "./", tag: "prayer" });
  if (sub.adhkar) {
    ev.push({ key: `${day}:morning`, at: new Date(+real(local.fajr) + ADHKAR_DELAY_MIN * 60e3), title: L.morning, body: L.adhkarBody, url: "./?go=morning", tag: "adhkar" });
    ev.push({ key: `${day}:evening`, at: new Date(+real(local.asr) + ADHKAR_DELAY_MIN * 60e3), title: L.evening, body: L.adhkarBody, url: "./?go=evening", tag: "adhkar" });
  }
  return ev;
}

/** Events with from < at <= to (the subscriber's local days that this window touches). */
export function dueEvents(sub, from, to) {
  const days = new Map();
  for (const t of [from, to]) { const z = zoned(t, sub.tz); days.set(`${z.y}-${z.m}-${z.d}`, z); }
  return [...days.values()].flatMap(z => dayEvents(sub, z.y, z.m, z.d)).filter(e => e.at > from && e.at <= to);
}
