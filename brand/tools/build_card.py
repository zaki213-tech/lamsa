"""Builds the folded packaging card (bi-fold) as print-ready HTML; card_pdf.mjs then makes the PDF.

Run:  python3 brand/tools/build_card.py && node brand/tools/card_pdf.mjs
Needs: uharfbuzz, fontTools (logo as vector paths), qrcode (pip install qrcode).

Sheet: A5 landscape, open 210 x 148 mm, folded in the middle -> closed 105 x 148 mm (A6).
+ 3 mm bleed on every edge (PDF page 216 x 154 mm). Page 1 = outside, page 2 = inside.
Arabic booklet: the closed card opens to the left.
  outside:  [ cover (logo, slogan, drawn keychain, NFC, 3 features) | back (dua) ]
  inside:   [ thank-you + keychain + QR app | how to use + QR video + contact via the app ]
Design follows the reference mock-up the user chose (cream / green / gold), in Arabic + French.
The real keychain sits on the inside-left panel; its cord passes through a 6 mm hole under the
thank-you title of that panel (the hole goes through the back panel only, never through the cover) and the tag is held
with a removable glue dot.
No web address is printed: only QR codes. The video QR points to /video on the site, a redirect
(public/_redirects) that can be changed to the Drive video without reprinting.
"""
import os, sys, math
import qrcode
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textpath import text_path

HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.dirname(HERE)
ROOT = os.path.dirname(BRAND)
FONT = os.path.join(BRAND, "fonts", "ElMessiri.ttf")
FONTS_CSS = "file://" + os.path.join(ROOT, "dhikr-app", "public", "fonts", "fonts.css")
OUT = os.path.join(BRAND, "print", "card")

GOLD, GOLD2, GREEN, GREEN2, CREAM, INK = "#d8b36a", "#ecd39a", "#0f2a24", "#17473c", "#f6f1e6", "#13302a"
PW, PH, BLEED = 105, 148, 3            # one panel (closed card); the sheet is 2 panels wide
HOLE = (52.5, 30, 3)                     # in the keychain panel: x, y, radius (mm), under the thank-you title
URL_APP = "https://lamsatok.netlify.app/?src=qr"
URL_VIDEO = "https://lamsatok.netlify.app/video"
SLOGAN_AR, SLOGAN_FR = "رفيقك في ذكرك، أينما كنت", "Votre compagnon de dhikr, où que vous soyez"
MOSQUE = "M0 70V52h8V30l3-6 3 6v22h10V44c0-12 14-18 18-28 4 10 18 16 18 28v8h4V36c0-9 9-14 12-21 3 7 12 12 12 21v16h10V30l3-6 3 6v22h8v18z"

# ---------- logo (vector, from the brand font) ----------
def mark(text, size, radii, a0, a1, wave_w, color):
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
    frag = "".join(f'<path d="{d}" fill="{color}" transform="translate({dx:.2f},0)"/>' for d, dx in parts)
    return frag, (0, ymin, x - spacing, ymax)

def logo_svg(width_mm, color, latin=True):
    wf, (x0, y0, x1, y1) = mark("لمسة", 150, (0.24, 0.41, 0.58), 205, 245, 11, color)
    ww = x1 - x0
    if not latin:
        h = y1 - y0
        return f'<svg viewBox="{x0:.1f} {y0:.1f} {ww:.1f} {h:.1f}" width="{width_mm}mm" height="{width_mm * h / ww:.2f}mm">{wf}</svg>'
    lf, (a0, b0, a1, b1) = tracked("LAMSA", 30, 14, color)
    lx, ly = x0 + (ww - (a1 - a0)) / 2, y1 + 22 - b0
    h = (ly + b1) - y0
    return (f'<svg viewBox="{x0:.1f} {y0:.1f} {ww:.1f} {h:.1f}" width="{width_mm}mm" height="{width_mm * h / ww:.2f}mm">{wf}'
            f'<g opacity=".85" transform="translate({lx:.2f},{ly:.2f})">{lf}</g></svg>')

def icon_svg(height_mm, color):
    f, (x0, y0, x1, y1) = mark("لم", 250, (0.20, 0.344, 0.488), 200, 250, 14, color)
    w, h = x1 - x0, y1 - y0
    return f'<svg viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}" height="{height_mm}mm" width="{height_mm * w / h:.2f}mm">{f}</svg>'

# ---------- QR (vector) ----------
def qr_svg(url, size_mm, color=GREEN, badge=False):
    """Vector QR. badge=True puts a small play button in the middle (level H, so it still scans)."""
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H if badge else qrcode.constants.ERROR_CORRECT_M, border=0)
    q.add_data(url); q.make(fit=True)
    m = q.get_matrix(); n = len(m)
    d = "".join(f"M{x},{y}h1v1h-1z" for y, row in enumerate(m) for x, v in enumerate(row) if v)
    b = ""
    if badge:
        c, r = n / 2, n * .09
        b = (f'<circle cx="{c}" cy="{c}" r="{r + .9}" fill="#fff"/><circle cx="{c}" cy="{c}" r="{r}" fill="{GOLD}"/>'
             f'<path d="M{c - r * .32},{c - r * .45} L{c + r * .5},{c} L{c - r * .32},{c + r * .45} Z" fill="{GREEN}"/>')
    return (f'<svg viewBox="-2 -2 {n + 4} {n + 4}" width="{size_mm}mm" height="{size_mm}mm" shape-rendering="crispEdges">'
            f'<rect x="-2" y="-2" width="{n + 4}" height="{n + 4}" fill="#fff"/><path d="{d}" fill="{color}"/>'
            f'<g shape-rendering="geometricPrecision">{b}</g></svg>')

# ---------- small line icons (24 x 24) ----------
ICONS = {
    "hang":  '<path d="M4 5h16"/><path d="M12 5v4"/><path d="M12 9c-3 3-3 6 0 7 3-1 3-4 0-7"/><rect x="9" y="15" width="6" height="6" rx="1.5"/>',
    "tap":   '<rect x="7" y="7" width="9" height="15" rx="2"/><path d="M15 4.5a5 5 0 0 1 4.5 4.5"/><path d="M14.5 1.5a8 8 0 0 1 8 8"/><path d="M10.5 19h2"/>',
    "play":  '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>',
    "video": '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10l5-3v10l-5-3z"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    "head":  '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="7" rx="1.8"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.8"/>',
    "heart": '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor"/>',
}
def ico(name, size_mm, color):
    return (f'<svg viewBox="0 0 24 24" width="{size_mm}mm" height="{size_mm}mm" fill="none" stroke="{color}" '
            f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="color:{color};flex:none">{ICONS[name]}</svg>')

# ---------- decorations (each in panel mm, drawn over the panel incl. bleed) ----------
def svg_panel(body, defs=""):
    return (f'<svg class="deco" viewBox="{-BLEED} {-BLEED} {PW + 2 * BLEED} {PH + 2 * BLEED}" '
            f'width="{PW + 2 * BLEED}mm" height="{PH + 2 * BLEED}mm"><defs>{defs}</defs>{body}</svg>')

def swoosh_bottom(fill, gold, h=26):
    """Gold-edged wave across the bottom of a panel, like the reference."""
    y = PH - h
    wave = f"M{-BLEED},{y + 8} C{PW * .3},{y - 6} {PW * .65},{y + 16} {PW + BLEED},{y + 2}"
    return (f'<path d="{wave} V{PH + BLEED} H{-BLEED} Z" fill="{fill}"/>'
            f'<path d="{wave}" fill="none" stroke="{gold}" stroke-width="1.1"/>')

def skyline(color, opacity, y=PH + 1, scale=.17):
    """Row of small mosques along the bottom (from the app's mosque icon)."""
    out, x = [], -2
    for i, s in enumerate((1, .75, 1.15, .8, 1, .7, 1.1, .85, 1, .75, 1.1, .9)):
        k = scale * s
        out.append(f'<path d="{MOSQUE}" transform="translate({x:.1f},{y - 70 * k:.1f}) scale({k:.3f})" fill="{color}"/>')
        x += 120 * k - 3
    return f'<g opacity="{opacity}">{"".join(out)}</g>'

def pattern(color, opacity):
    """Light eight-point stars, a quiet Islamic-geometry texture."""
    star = lambda cx, cy, r: (f'<rect x="{cx - r}" y="{cy - r}" width="{2 * r}" height="{2 * r}" />'
                              f'<rect x="{cx - r}" y="{cy - r}" width="{2 * r}" height="{2 * r}" transform="rotate(45 {cx} {cy})"/>')
    cells = "".join(star(x, y, 3.2) for y in range(-2, PH + 6, 14) for x in range(((y // 14) % 2) * 7 - 2, PW + 6, 14))
    return f'<g fill="none" stroke="{color}" stroke-width=".25" opacity="{opacity}">{cells}</g>'

# ---------- panels ----------
# Design: cream panels with green and gold, like the reference mock-up the user chose.
COVER_AR, COVER_FR, COVER_TAG = "أذكارك في كل مكان", "Vos adhkar, partout", "ADHKAR • CORAN • SÉRÉNITÉ"
TITLE_AR, TITLE_FR = "العلّاقة الذكية للأذكار", "Le porte-clés intelligent des adhkar"

def full(fill):
    return f'<rect x="{-BLEED}" y="{-BLEED}" width="{PW + 2 * BLEED}" height="{PH + 2 * BLEED}" fill="{fill}"/>'

def gold_arcs(cx, cy, radii=((31, 38, 1.1, .9), (36, 42, .6, .5))):
    """Two pairs of gold arcs left and right of a point (frames the keychain)."""
    out = []
    for R, a, w, o in radii:
        sx, cxy = R * math.sin(math.radians(a)), R * math.cos(math.radians(a))
        for sgn, sweep in ((-1, 0), (1, 1)):
            out.append(f'<path d="M{cx + sgn * sx:.2f},{cy - cxy:.2f} A{R},{R} 0 0 {sweep} {cx + sgn * sx:.2f},{cy + cxy:.2f}" '
                       f'fill="none" stroke="{GOLD}" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>')
    return "".join(out)

def glow(id_, cx, cy, r):
    return (f'<radialGradient id="{id_}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="{GOLD}" stop-opacity=".25"/>'
            f'<stop offset="1" stop-color="{GOLD}" stop-opacity="0"/></radialGradient>'), f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{id_})"/>'

def header_swoosh(y):
    """Gold sweep under the cover's header, like the reference."""
    return (f'<path d="M{-BLEED},{y + 6} C{PW * .3},{y - 4} {PW * .7},{y - 4} {PW + BLEED},{y + 6}" fill="none" stroke="{GOLD}" stroke-width="1.6" stroke-linecap="round"/>'
            f'<path d="M{-BLEED},{y + 9} C{PW * .3},{y - 1} {PW * .7},{y - 1} {PW + BLEED},{y + 9}" fill="none" stroke="{GOLD}" stroke-width=".5" opacity=".6"/>')

def tag_drawing(cx, cy, s=30):
    """The keychain as a drawing (green rounded square, gold logo, white cord)."""
    x, y = cx - s / 2, cy - s / 2
    return (f'<linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{GREEN2}"/><stop offset="1" stop-color="{GREEN}"/></linearGradient>',
            f'<path d="M{cx - 4},{y - 7} C{cx - 4},{y - 2} {cx - 2},{y + 1} {cx},{y + 4} C{cx + 2},{y + 1} {cx + 4},{y - 2} {cx + 4},{y - 7}" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>'
            f'<rect x="{x + .6}" y="{y + 1.2}" width="{s}" height="{s}" rx="6" fill="#000" opacity=".18"/>'
            f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="6" fill="url(#tg)"/>'
            f'<rect x="{x + .7}" y="{y + .7}" width="{s - 1.4}" height="{s - 1.4}" rx="5.4" fill="none" stroke="{GOLD}" stroke-width=".3" opacity=".5"/>'
            f'<circle cx="{cx}" cy="{y + 3.6}" r="1.4" fill="{CREAM}"/>')

def cover():
    tdefs, tag = tag_drawing(PW / 2, 66)
    gdefs, g = glow("cg", PW / 2, 66, 28)
    deco = svg_panel(full(CREAM) + pattern(GOLD, .13) + header_swoosh(44) + g + gold_arcs(PW / 2, 66, ((24, 40, 1.1, .9), (28.5, 44, .6, .5)))
                     + tag + swoosh_bottom(GREEN, GOLD, 15), tdefs + gdefs)
    feats = [("tap", "بلمسة واحدة", "D’un simple geste"), ("clock", "تشغيل حسب الوقت", "Selon l’heure"),
             ("head", "أذكار وقرآن كريم", "Adhkar et Coran")]
    feats = "".join(f'<li>{ico(i, 7, GREEN)}<b lang="ar">{a}</b><i lang="fr">{f}</i></li>' for i, a, f in feats)
    return f'''<div class="panel cover">{deco}
      <div class="tagmark">{icon_svg(12, GOLD)}</div>
      <div class="in">
        <div class="mark">{icon_svg(17, GOLD)}</div>
        <p class="slogan" lang="ar">{COVER_AR}</p>
        <p class="slogan-fr" lang="fr">{COVER_FR}</p>
        <p class="tagline" lang="fr">{COVER_TAG}</p>
        <h1 class="title"><span lang="ar">{TITLE_AR}</span><small lang="fr">{TITLE_FR}</small></h1>
        <span class="nfc">NFC</span>
        <ul class="feats">{feats}</ul>
      </div></div>'''

def back():
    deco = svg_panel(full(CREAM) + pattern(GOLD, .13) + skyline(GOLD, .4) + swoosh_bottom(GREEN, GOLD, 16))
    x, y, r = HOLE
    return f'''<div class="panel back">{deco}
      <svg class="deco" viewBox="0 0 {PW} {PH}" width="{PW}mm" height="{PH}mm" style="left:0;top:0">
        <circle cx="{PW - x}" cy="{y}" r="{r}" fill="none" stroke="{GREEN}" stroke-width=".25" opacity=".5"/></svg>
      <div class="in">
        <div class="mark">{icon_svg(22, GREEN)}</div>
        <p class="dua" lang="ar">لا تنسونا من صالح دعائكم</p>
        <p class="dua-fr" lang="fr">N’oubliez pas de faire des invocations pour nous</p>
      </div></div>'''

def keychain_panel():
    x, y, r = HOLE
    cy = y + 30   # centre of the tag area (the tag hangs from the hole)
    gdefs, g = glow("kg", x, cy, 30)
    deco = svg_panel(full(CREAM) + pattern(GOLD, .13) + g + gold_arcs(x, cy)
                     + f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{GOLD}" stroke-width=".3"/>'
                     + skyline(GOLD, .4), gdefs)
    return f'''<div class="panel keys">{deco}
      <div class="in">
        <p class="thanks" lang="ar">شكراً لاختيارك منتجنا</p>
        <p class="thanks-fr" lang="fr">Merci d’avoir choisi notre produit</p>
        <div class="heart">{ico("heart", 4, GOLD)}</div>
        <div class="qrbox">
          <p class="qrcap"><b lang="ar">امسح الرمز لفتح التطبيق</b><span lang="fr">Scannez pour ouvrir l’application</span></p>
          <div class="qr">{qr_svg(URL_APP, 24)}</div>
        </div>
      </div></div>'''

STEPS = [
    ("hang", "علّقها حيث تريد: المفاتيح، البيت، المكتب…", "Accrochez-la où vous voulez : clés, maison, bureau…"),
    ("tap", "قرّب هاتفك من العلاقة (جهة الشعار)", "Approchez le téléphone du logo"),
    ("play", "تنطلق أذكار الوقت تلقائياً، ومعها القرآن الكريم", "Les adhkar du moment démarrent seuls, et le Coran"),
]
def howto_panel():
    deco = svg_panel(full(GREEN) + pattern(GOLD, .07) + swoosh_bottom(GREEN2, GOLD, 12))
    steps = "".join(f'<li>{ico(ic, 6, GOLD)}<div><b lang="ar">{ar}</b><i lang="fr">{fr}</i></div><span class="n">{i}</span></li>'
                    for i, (ic, ar, fr) in enumerate(STEPS, 1))
    return f'''<div class="panel howto">{deco}
      <div class="in">
        <h2 class="pill"><span lang="ar">طريقة الاستعمال</span><small lang="fr">Mode d’emploi</small></h2>
        <p class="lead" lang="ar">بكل سهولة: قرّب هاتفك من العلاقة، وتبدأ الأذكار وحدها.</p>
        <p class="lead-fr" lang="fr">Tout simplement : approchez votre téléphone, les adhkar démarrent seuls.</p>
        <ol>{steps}</ol>
        <p class="note" lang="ar"><b>أندرويد:</b> فعّل NFC · <b>آيفون XS وأحدث:</b> تلقائي · <b>بدون NFC:</b> امسح رمز التطبيق</p>
        <p class="note fr" lang="fr">Android : activez le NFC · iPhone XS et + : automatique · Sans NFC : QR de l’application</p>
        <h2 class="pill small">{ico("video", 5, GREEN)}<span lang="ar">شاهد الفيديو التوضيحي</span></h2>
        <div class="vid">
          <div class="qr">{qr_svg(URL_VIDEO, 24)}</div>
          <p class="qrcap"><b lang="ar">امسح الرمز لمشاهدة الفيديو بالتفصيل</b><span lang="fr">Scannez pour voir la vidéo détaillée</span></p>
        </div>
        <p class="help"><span lang="ar">لأي استفسار أو مشكلة: افتح التطبيق واضغط على «اتصل بنا»</span><span lang="fr">Une question ? Dans l’application : « Nous contacter »</span></p>
      </div></div>'''

def build():
    css = f'''
@import url("{FONTS_CSS}");
@page {{ size: {2 * PW + 2 * BLEED}mm {PH + 2 * BLEED}mm; margin: 0 }}
* {{ box-sizing: border-box; margin: 0; padding: 0 }}
body {{ font-family: "Tajawal", sans-serif; color: {INK}; -webkit-print-color-adjust: exact; print-color-adjust: exact }}
.sheet {{ width: {2 * PW + 2 * BLEED}mm; height: {PH + 2 * BLEED}mm; position: relative; overflow: hidden; page-break-after: always; direction: ltr }}
.panel {{ position: absolute; top: 0; width: {PW + 2 * BLEED}mm; height: {PH + 2 * BLEED}mm; overflow: hidden }}
.panel.l {{ left: 0 }} .panel.r {{ left: {PW}mm }}
/* each panel bleeds 3 mm past the fold too; the right one is drawn on top, so the fold is exact */
.panel.l {{ clip-path: inset(0 {BLEED}mm 0 0) }} .panel.r {{ clip-path: inset(0 0 0 {BLEED}mm) }}
.deco {{ position: absolute; left: 0; top: 0 }}
.panel > svg.deco[style] {{ left: {BLEED}mm !important; top: {BLEED}mm !important }}
.in {{ position: absolute; left: {BLEED}mm; top: {BLEED}mm; width: {PW}mm; height: {PH}mm; display: flex; flex-direction: column; align-items: center; text-align: center; direction: rtl }}
[lang=fr] {{ direction: ltr }}
.fold {{ position: absolute; top: 0; width: 0; height: {BLEED - .5}mm; border-left: .2mm solid #888 }}
.fold.b {{ top: auto; bottom: 0 }}
/* cover */
.cover .in {{ padding-top: 8mm }}
.cover .slogan {{ color: {GREEN}; font: 600 15pt/1.25 "El Messiri", serif; margin-top: 2.5mm }}
.cover .slogan-fr {{ color: #5b6d66; font-size: 7.4pt; font-style: italic }}
.cover .tagline {{ color: #a7843f; font-size: 5.8pt; letter-spacing: .5mm; font-weight: 700; margin-top: 1mm }}
.cover .tagmark {{ position: absolute; left: {BLEED + PW / 2}mm; top: {BLEED + 66 + 1}mm; transform: translate(-50%, -50%) }}
.cover .title {{ margin-top: 53mm; display: flex; flex-direction: column; line-height: 1.2 }}
.cover .title span {{ color: {GREEN}; font: 700 13.5pt "El Messiri", serif }}
.cover .title small {{ color: #5b6d66; font: 400 6.6pt "Tajawal", sans-serif }}
.cover .nfc {{ margin-top: 1.6mm; background: linear-gradient(145deg, {GOLD2}, {GOLD}); color: {GREEN}; border-radius: 99mm; padding: .5mm 4mm; font: 700 8pt "Tajawal", sans-serif; letter-spacing: .4mm }}
.cover .feats {{ list-style: none; display: flex; width: 92mm; margin-top: 6.5mm }}
.cover .feats li {{ flex: 1; display: flex; flex-direction: column; align-items: center; gap: .6mm; padding: 0 1.5mm; line-height: 1.2 }}
.cover .feats li + li {{ border-right: .3mm solid rgba(216,179,106,.7) }}
.cover .feats b {{ font-size: 7.6pt; color: {GREEN} }}
.cover .feats i {{ font-style: normal; font-size: 5.8pt; color: #5b6d66 }}
/* back */
.back .in {{ justify-content: center; padding-bottom: 18mm; gap: 3mm }}
.back .mark {{ opacity: .9 }}
.back .dua {{ color: {GREEN}; font: 600 11pt "El Messiri", serif }}
.back .dua-fr {{ color: #5b6d66; font-size: 6.2pt; font-style: italic; margin-top: -2mm }}
/* keychain panel */
.keys .in {{ padding-top: 7mm }}
.keys .thanks {{ color: {GREEN}; font: 600 13.5pt/1.25 "El Messiri", serif }}
.keys .thanks-fr {{ color: #5b6d66; font-size: 6.6pt; font-style: italic }}
.keys .heart {{ margin-top: 1mm }}
.keys .qrbox {{ position: absolute; top: 94mm; width: 100%; display: flex; flex-direction: column; align-items: center }}
.qr svg {{ display: block; border-radius: 2.2mm; box-shadow: 0 0 0 .5mm {GOLD} }}
.qrcap {{ display: flex; flex-direction: column; line-height: 1.3 }}
.keys .qrcap {{ margin-bottom: 2mm }}
.keys .qrcap b {{ color: {GREEN}; font-size: 8pt }}
.keys .qrcap span {{ color: #5b6d66; font-size: 6.4pt }}
/* how-to panel */
.howto .in {{ padding: 7mm 6.5mm 0; color: {CREAM} }}
.pill {{ display: inline-flex; align-items: center; gap: 2mm; background: linear-gradient(145deg, {GOLD2}, {GOLD}); color: {GREEN}; border-radius: 99mm; padding: 1.4mm 6mm; font: 600 12pt "El Messiri", serif }}
.pill small {{ font: 700 6.5pt "Tajawal", sans-serif; opacity: .75 }}
.pill.small {{ font-size: 10pt; padding: 1.1mm 4.5mm; margin-top: 3.4mm }}
.howto .lead {{ font-size: 7.6pt; font-weight: 700; margin-top: 2.6mm; line-height: 1.35 }}
.howto .lead-fr {{ font-size: 5.8pt; color: {GOLD2}; opacity: .85 }}
.howto ol {{ list-style: none; width: 100%; margin-top: 2.6mm; display: flex; flex-direction: column; gap: 1.8mm }}
.howto li {{ display: flex; align-items: center; gap: 2.2mm; background: rgba(255,255,255,.07); border: .25mm solid rgba(216,179,106,.35); border-radius: 3mm; padding: 1.6mm 2.4mm; text-align: right }}
.howto li .n {{ flex: none; width: 5mm; height: 5mm; border-radius: 50%; background: {GOLD}; color: {GREEN}; font-size: 7.5pt; font-weight: 700; display: grid; place-items: center; margin-right: auto }}
.howto li div {{ display: flex; flex-direction: column; line-height: 1.3; flex: 1 }}
.howto li b {{ font-size: 8pt; font-weight: 700; color: {CREAM} }}
.howto li i {{ font-style: normal; font-size: 5.9pt; color: {GOLD2}; opacity: .85; text-align: right }}
.howto .note {{ font-size: 5.9pt; line-height: 1.4; color: {CREAM}; opacity: .85; margin-top: 2.2mm }}
.howto .note b {{ color: {GOLD2} }}
.howto .note.fr {{ margin-top: .3mm; font-size: 5.3pt; opacity: .7 }}
.howto .vid {{ display: flex; align-items: center; gap: 3.5mm; margin-top: 3mm; width: 100% }}
.howto .vid .qrcap {{ text-align: right; flex: 1 }}
.howto .qrcap b {{ color: {CREAM}; font-size: 7.8pt }}
.howto .qrcap span {{ color: {GOLD2}; font-size: 6pt; opacity: .85 }}
.howto .help {{ display: flex; flex-direction: column; margin-top: 4.5mm; font-size: 6.2pt; line-height: 1.35; color: {GOLD2} }}
.howto .help [lang=fr] {{ font-size: 5.4pt; opacity: .8 }}
'''
    fold = f'<i class="fold" style="left:{PW + BLEED}mm"></i><i class="fold b" style="left:{PW + BLEED}mm"></i>'
    # outside: cover on the left, back on the right (Arabic booklet). inside: keychain left, how-to right.
    def wrap(cls, side, html):
        return html.replace(f'<div class="panel {cls}">', f'<div class="panel {cls} {side}">', 1)
    outside = f'<section class="sheet">{wrap("cover", "l", cover())}{wrap("back", "r", back())}{fold}</section>'
    inside = f'<section class="sheet">{wrap("keys", "l", keychain_panel())}{wrap("howto", "r", howto_panel())}{fold}</section>'
    html = f'<!doctype html><html lang="ar"><head><meta charset="utf-8"><style>{css}</style></head><body>{outside}{inside}</body></html>'
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, "lamsa-card.html"), "w", encoding="utf-8").write(html)
    print("written", os.path.join(OUT, "lamsa-card.html"))


if __name__ == "__main__":
    build()
