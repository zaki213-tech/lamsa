"""Builds the A5 packaging card (front + back) as print-ready HTML, then card_pdf.mjs makes the PDF.

Run:  python3 brand/tools/build_card.py && node brand/tools/card_pdf.mjs
Needs: uharfbuzz, fontTools (logo as vector paths), qrcode (pip install qrcode).

Card: A5 portrait 148 x 210 mm, printed both sides, + 3 mm bleed on every edge (page 154 x 216 mm).
A round hole (6 mm) at the top centre: the keychain's cord passes through it. The tag sits on the
front just under the hole; the cord loop goes behind, down the empty gutter between the two
columns on the back.
"""
import os, sys
import qrcode
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textpath import text_path

HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.dirname(HERE)
ROOT = os.path.dirname(BRAND)
FONT = os.path.join(BRAND, "fonts", "ElMessiri.ttf")
FONTS_CSS = "file://" + os.path.join(ROOT, "dhikr-app", "public", "fonts", "fonts.css")
OUT = os.path.join(BRAND, "print", "card")

GOLD, GOLD2, GREEN, GREEN2, CREAM, INK = "#d8b36a", "#e9cf94", "#0f2a24", "#16443a", "#f6f1e6", "#13302a"
W, H, BLEED = 148, 210, 3
HOLE = (74, 12, 3)                      # x, y, radius (mm, from the trim's top-left)
URL_GUIDE = "https://lamsatok.netlify.app/guide.html"
URL_APP = "https://lamsatok.netlify.app/?src=qr"

# ---------- logo (vector) ----------
def mark(text, size, radii, a0, a1, wave_w, color):
    import math
    d, (x0, y0, x1, y1) = text_path(FONT, text, size)
    sx, sy = x1 - size * 0.064, y0 + size * 0.056
    arcs, pts = [], []
    for r in radii:
        R = r * size
        p = lambda a: (sx + R * math.cos(math.radians(a)), sy + R * math.sin(math.radians(a)))
        (ax, ay), (bx, by) = p(a0), p(a1)
        arcs.append(f"M{ax:.2f},{ay:.2f} A{R:.2f},{R:.2f} 0 0 1 {bx:.2f},{by:.2f}")
        pts += [p(a0 + (a1 - a0) * i / 20) for i in range(21)]
    pad = wave_w / 2
    bb = (min([x0] + [x - pad for x, _ in pts]), min([y0] + [y - pad for _, y in pts]),
          max([x1] + [x + pad for x, _ in pts]), max([y1] + [y + pad for _, y in pts]))
    frag = f'<path d="{d}" fill="{color}"/>' + "".join(
        f'<path d="{a}" fill="none" stroke="{color}" stroke-width="{wave_w}" stroke-linecap="round"/>' for a in arcs)
    return frag, bb

def tracked(text, size, spacing, color):
    parts, x, ymin, ymax = [], 0, 0, 0
    for ch in text:
        d, (a, b, c, e) = text_path(FONT, ch, size)
        parts.append((d, x - a)); x += (c - a) + spacing; ymin = min(ymin, b); ymax = max(ymax, e)
    total = x - spacing
    frag = "".join(f'<path d="{d}" fill="{color}" transform="translate({dx:.2f},0)"/>' for d, dx in parts)
    return frag, (0, ymin, total, ymax)

def logo_svg(width_mm, color):
    """Wordmark «لمسة» with waves + LAMSA under it, `width_mm` wide."""
    wf, (x0, y0, x1, y1) = mark("لمسة", 150, (0.24, 0.41, 0.58), 205, 245, 11, color)
    lf, (a0, b0, a1, b1) = tracked("LAMSA", 30, 14, color)
    ww, gap = x1 - x0, 22
    lx = x0 + (ww - (a1 - a0)) / 2
    ly = y1 + gap - b0
    h = (ly + b1) - y0
    vb = f"{x0:.1f} {y0:.1f} {ww:.1f} {h:.1f}"
    return (f'<svg viewBox="{vb}" width="{width_mm}mm" height="{width_mm * h / ww:.2f}mm">{wf}'
            f'<g opacity=".85" transform="translate({lx:.2f},{ly:.2f})">{lf}</g></svg>')

def icon_svg(size_mm, color):
    f, (x0, y0, x1, y1) = mark("لم", 250, (0.20, 0.344, 0.488), 200, 250, 14, color)
    w, h = x1 - x0, y1 - y0
    return f'<svg viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}" height="{size_mm}mm" width="{size_mm * w / h:.2f}mm">{f}</svg>'

# ---------- QR (vector) ----------
def qr_svg(url, size_mm, color=GREEN):
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0)
    q.add_data(url); q.make(fit=True)
    m = q.get_matrix(); n = len(m)
    d = "".join(f"M{x},{y}h1v1h-1z" for y, row in enumerate(m) for x, v in enumerate(row) if v)
    return (f'<svg viewBox="-2 -2 {n + 4} {n + 4}" width="{size_mm}mm" height="{size_mm}mm" shape-rendering="crispEdges">'
            f'<rect x="-2" y="-2" width="{n + 4}" height="{n + 4}" fill="#fff"/><path d="{d}" fill="{color}"/></svg>')

# ---------- line icons (24 x 24) ----------
ICONS = {
    "hang":  '<path d="M4 5h16"/><path d="M12 5v4"/><path d="M12 9c-3 3-3 6 0 7 3-1 3-4 0-7"/><rect x="9" y="15" width="6" height="6" rx="1.5"/>',
    "tap":   '<rect x="7" y="7" width="9" height="15" rx="2"/><path d="M15 4.5a5 5 0 0 1 4.5 4.5"/><path d="M14.5 1.5a8 8 0 0 1 8 8"/><path d="M10.5 19h2"/>',
    "play":  '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>',
    "sun":   '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    "book":  '<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "bell":  '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
}
def ico(name, size_mm, color):
    return (f'<svg viewBox="0 0 24 24" width="{size_mm}mm" height="{size_mm}mm" fill="none" stroke="{color}" '
            f'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="color:{color}">{ICONS[name]}</svg>')

def waves_svg():
    """Soft gold rings around where the tag hangs (front)."""
    cx, cy = 74, 47
    rings = "".join(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{GOLD}" stroke-width="{w}" opacity="{o}"/>'
                    for r, w, o in ((23, .45, .5), (27, .35, .32), (31, .3, .18)))
    glow = (f'<radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="{GOLD}" stop-opacity=".22"/>'
            f'<stop offset="1" stop-color="{GOLD}" stop-opacity="0"/></radialGradient>')
    return (f'<svg class="abs" viewBox="0 0 {W} {H}" width="{W}mm" height="{H}mm"><defs>{glow}</defs>'
            f'<circle cx="{cx}" cy="{cy}" r="24" fill="url(#g)"/>{rings}</svg>')

def hole_svg(color):
    x, y, r = HOLE
    return (f'<svg class="abs" viewBox="0 0 {W} {H}" width="{W}mm" height="{H}mm">'
            f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{color}" stroke-width=".3"/></svg>')

# ---------- pages ----------
STEPS = [
    ("hang", "علّقها", "في مرآة السيارة، أو في المطبخ، أو في أي مكان في البيت.",
             "Accrochez-le", "au rétroviseur, dans la cuisine ou à la maison."),
    ("tap", "قرّب هاتفك", "من جهة الشعار: أعلى الهاتف للآيفون، وظهره للأندرويد.",
            "Approchez le téléphone", "côté logo : le haut de l’iPhone, le dos d’un Android."),
    ("play", "استمع", "تنطلق أذكار الوقت وحدها: الصباح، المساء، أو أذكار وأدعية.",
             "Écoutez", "les adhkar du moment démarrent seuls : matin, soir, ou duas."),
]
PHONES_AR = [("أندرويد", "فعّل NFC من الإعدادات."), ("آيفون XS وأحدث", "يقرأ تلقائياً."),
             ("آيفون 7 حتى X", "مركز التحكم ← قارئ NFC."), ("بدون NFC", "امسح رمز «التطبيق».")]
PHONES_FR = [("Android", "activez le NFC (Paramètres)."), ("iPhone XS et +", "lecture automatique."),
             ("iPhone 7 à X", "Centre de contrôle → NFC."), ("Sans NFC", "scannez le QR « Application ».")]

def step_col(lang):
    ar = lang == "ar"
    out = []
    for i, (ic, t_ar, d_ar, t_fr, d_fr) in enumerate(STEPS, 1):
        t, d = (t_ar, d_ar) if ar else (t_fr, d_fr)
        out.append(f'<div class="step"><div class="num">{i}</div>{ico(ic, 7, GREEN)}'
                   f'<div><b>{t}</b><span>{d}</span></div></div>')
    return "".join(out)

def phones(lang):
    rows = PHONES_AR if lang == "ar" else PHONES_FR
    return "".join(f'<li><b>{a}:</b> {b}</li>' if lang == "ar" else f'<li><b>{a} :</b> {b}</li>' for a, b in rows)

def build():
    front = f'''
<section class="page front">
  <div class="trim">
    {waves_svg()}
    {hole_svg(GOLD)}
    <div class="tapcap"><span lang="ar">قرّب هاتفك من العلاقة</span><span lang="fr">Approchez votre téléphone</span></div>
    <div class="logo">{logo_svg(58, GOLD)}</div>
    <p class="slogan" lang="ar">رفيقك في ذكرك، أينما كنت</p>
    <p class="slogan-fr" lang="fr">Votre compagnon de dhikr, où que vous soyez</p>
    <div class="feats">
      <div>{ico("sun", 8, GOLD)}<b>أذكار الصباح والمساء</b><span>Adhkar du matin et du soir</span></div>
      <div>{ico("book", 8, GOLD)}<b>القرآن الكريم</b><span>Le Saint Coran</span></div>
      <div>{ico("clock", 8, GOLD)}<b>مواقيت الصلاة</b><span>Heures de prière</span></div>
    </div>
    <p class="kind"><span lang="ar">علاقة الأذكار الذكية</span> · <span lang="fr">Porte-clés NFC de dhikr</span></p>
  </div>
</section>'''
    back = f'''
<section class="page back">
  <div class="trim">
    {hole_svg(GREEN)}
    <div class="col ar" lang="ar" dir="rtl">
      <h2>{icon_svg(7, GREEN)} طريقة الاستعمال</h2>
      {step_col("ar")}
      <h3>هاتفك</h3><ul>{phones("ar")}</ul>
    </div>
    <div class="col fr" lang="fr" dir="ltr">
      <h2>Mode d’emploi</h2>
      {step_col("fr")}
      <h3>Votre téléphone</h3><ul>{phones("fr")}</ul>
    </div>
    <div class="qr right">{qr_svg(URL_GUIDE, 26)}<b lang="ar">طريقة الاستعمال</b><span lang="fr">Mode d’emploi détaillé</span></div>
    <div class="qr left">{qr_svg(URL_APP, 26)}<b lang="ar">التطبيق</b><span lang="fr">Application</span><i>lamsatok.netlify.app</i></div>
    <div class="tips ar" lang="ar" dir="rtl"><h3>نصائح</h3><ul class="dots">
      <li>أضفها إلى الشاشة الرئيسية وفعّل التنبيهات {ico("bell", 3.4, GREEN)} لأوقات الصلاة والأذكار.</li>
      <li>تعمل بدون إنترنت بعد أول فتح.</li>
      <li>أبعد العلاقة عن المعدن والشمس المباشرة.</li>
      <li>ملاحظة أو مشكل؟ زر ✉ «اتصل بنا» في التطبيق.</li></ul></div>
    <div class="tips fr" lang="fr" dir="ltr"><h3>Conseils</h3><ul class="dots">
      <li>Ajoutez Lamsa à l’écran d’accueil et activez les notifications {ico("bell", 3.4, GREEN)}.</li>
      <li>Fonctionne hors ligne après la 1<sup>re</sup> ouverture.</li>
      <li>Loin du métal et du soleil direct.</li>
      <li>Un souci ? Bouton ✉ « Nous contacter » dans l’app.</li></ul></div>
    <p class="dua">لا تنسونا من صالح دعائكم</p>
  </div>
</section>'''
    css = f'''
@import url("{FONTS_CSS}");
@page {{ size: {W + 2 * BLEED}mm {H + 2 * BLEED}mm; margin: 0 }}
* {{ box-sizing: border-box; margin: 0; padding: 0 }}
body {{ font-family: "Tajawal", sans-serif; color: {INK}; -webkit-print-color-adjust: exact; print-color-adjust: exact }}
.page {{ width: {W + 2 * BLEED}mm; height: {H + 2 * BLEED}mm; position: relative; overflow: hidden; page-break-after: always }}
.trim {{ position: absolute; left: {BLEED}mm; top: {BLEED}mm; width: {W}mm; height: {H}mm }}
.abs {{ position: absolute; left: 0; top: 0 }}
[lang=fr] {{ font-family: "Tajawal", sans-serif }}
/* front */
.front {{ background: radial-gradient(120% 80% at 50% 18%, {GREEN2} 0%, {GREEN} 60%) }}
.front .tapcap {{ position: absolute; top: 82mm; width: 100%; text-align: center; display: flex; flex-direction: column; gap: .6mm }}
.front .tapcap span[lang=ar] {{ color: {GOLD}; font: 600 11pt "El Messiri", serif }}
.front .tapcap span[lang=fr] {{ color: {GOLD2}; font-size: 7.5pt; opacity: .85; letter-spacing: .2mm }}
.front .logo {{ position: absolute; top: 98mm; width: 100%; display: flex; justify-content: center }}
.front .slogan {{ position: absolute; top: 148mm; width: 100%; text-align: center; color: {CREAM}; font: 600 14pt "El Messiri", serif }}
.front .slogan-fr {{ position: absolute; top: 157.5mm; width: 100%; text-align: center; color: {CREAM}; opacity: .75; font-size: 8pt; font-style: italic }}
.front .feats {{ position: absolute; top: 172mm; left: 10mm; right: 10mm; display: flex; justify-content: space-between; direction: rtl }}
.front .feats div {{ width: 40mm; display: flex; flex-direction: column; align-items: center; gap: 1mm; text-align: center }}
.front .feats b {{ color: {CREAM}; font-size: 8.5pt; font-weight: 700 }}
.front .feats span {{ color: {CREAM}; opacity: .65; font-size: 6.5pt }}
.front .kind {{ position: absolute; bottom: 6mm; width: 100%; text-align: center; color: {GOLD}; opacity: .8; font-size: 7pt; letter-spacing: .15mm }}
/* back */
.back {{ background: {CREAM} }}
.back .col {{ position: absolute; top: 10mm; width: 59mm; font-size: 8pt; line-height: 1.45 }}
.back .col.ar {{ right: 8mm; font-size: 8.6pt }}
.back .col.fr {{ left: 8mm }}
.back h2 {{ font: 600 13pt "El Messiri", serif; color: {GREEN}; display: flex; align-items: center; gap: 2mm; height: 9mm; margin-bottom: 3mm; border-bottom: .3mm solid {GOLD}; padding-bottom: 1.5mm }}
.back .fr h2 {{ font-family: "El Messiri", serif }}
.back .step {{ display: flex; gap: 2mm; align-items: flex-start; margin-bottom: 3.2mm; min-height: 13mm }}
.back .step .num {{ flex: none; width: 5mm; height: 5mm; border-radius: 50%; background: {GOLD}; color: #fff; font-size: 7pt; font-weight: 700; display: grid; place-items: center; margin-top: .6mm }}
.back .step svg {{ flex: none; margin-top: .2mm }}
.back .step b {{ display: block; color: {GREEN}; font-size: 1.1em }}
.back .step span {{ display: block; color: #33463f }}
.back h3 {{ font: 600 10pt "El Messiri", serif; color: {GREEN}; margin: 1mm 0 1.5mm }}
.back ul {{ list-style: none; background: #fff; border: .25mm solid #e3dac6; border-radius: 3mm; padding: 2mm 3mm }}
.back li {{ margin: .5mm 0; color: #33463f }}
.back li b {{ color: {GREEN} }}
.back .qr {{ position: absolute; top: 112mm; width: 59mm; display: flex; flex-direction: column; align-items: center; text-align: center; gap: .6mm }}
.back .qr svg {{ border-radius: 2mm; box-shadow: 0 0 0 .3mm {GOLD} }}
.back .qr b {{ color: {GREEN}; font: 600 10pt "El Messiri", serif; margin-top: 1mm }}
.back .qr span {{ font-size: 7.5pt; color: #33463f }}
.back .qr i {{ font-style: normal; font-size: 7pt; color: {GREEN}; letter-spacing: .1mm }}
.back .qr.right {{ right: 8mm }}
.back .qr.left {{ left: 8mm }}
.back .tips {{ position: absolute; top: 160mm; width: 59mm; font-size: 7.4pt; line-height: 1.4; color: #33463f }}
.back .tips.ar {{ right: 8mm; font-size: 7.9pt }}
.back .tips.fr {{ left: 8mm }}
.back .tips h3 {{ margin: 0 0 1mm }}
.back ul.dots {{ background: none; border: none; padding: 0 }}
.back ul.dots li {{ position: relative; padding-inline-start: 3mm; margin: .6mm 0 }}
.back ul.dots li::before {{ content: ""; position: absolute; inset-inline-start: 0; top: 1.6mm; width: 1.2mm; height: 1.2mm; border-radius: 50%; background: {GOLD} }}
.back ul.dots svg {{ vertical-align: -0.7mm }}
.back .dua {{ position: absolute; bottom: 5mm; left: 8mm; right: 8mm; text-align: center; color: {GREEN}; font: 600 9pt "El Messiri", serif; border-top: .25mm solid #e3dac6; padding-top: 1.5mm; margin: 0 }}
'''
    html = f'<!doctype html><html lang="ar"><head><meta charset="utf-8"><style>{css}</style></head><body>{front}{back}</body></html>'
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, "lamsa-card.html"), "w", encoding="utf-8").write(html)
    print("written", os.path.join(OUT, "lamsa-card.html"))

if __name__ == "__main__":
    build()
