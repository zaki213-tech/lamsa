"""Builds the folded packaging card (bi-fold) as print-ready HTML; card_pdf.mjs then makes the PDF.

Run:  python3 brand/tools/build_card.py && node brand/tools/card_pdf.mjs
Needs: uharfbuzz, fontTools (logo as vector paths), qrcode (pip install qrcode).

Sheet: A5 landscape, open 210 x 148 mm, folded in the middle -> closed 105 x 148 mm (A6).
+ 3 mm bleed on every edge (PDF page 216 x 154 mm). Page 1 = outside, page 2 = inside.
Arabic booklet: the closed card opens to the left.
  outside:  [ cover (logo, slogan, drawn keychain, NFC, 3 features) | back (dua) ]
  inside:   [ thank-you + keychain + QR app | how to use + QR video + contact via the app ]
Design copies the reference mock-up the user chose (Arabic only, as in the reference); no car in
the title and no web address printed, as the user asked.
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
HOLE = (52.5, 33, 3)                     # in the keychain panel: x, y, radius (mm), under the thank-you title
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
        w, h = r * 2.1, r * 1.5
        b = (f'<rect x="{c - w / 2 - .8}" y="{c - h / 2 - .8}" width="{w + 1.6}" height="{h + 1.6}" rx="{h * .4}" fill="#fff"/>'
             f'<rect x="{c - w / 2}" y="{c - h / 2}" width="{w}" height="{h}" rx="{h * .32}" fill="#e02b2b"/>'
             f'<path d="M{c - r * .3},{c - r * .42} L{c + r * .48},{c} L{c - r * .3},{c + r * .42} Z" fill="#fff"/>')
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
# Design: a faithful copy of the reference mock-up the user chose (Arabic only, as in the reference).
# Only two changes, asked by the user: no car in the title (the keychain is for any place) and no web
# address printed (QR codes only).

def full(fill):
    return f'<rect x="{-BLEED}" y="{-BLEED}" width="{PW + 2 * BLEED}" height="{PH + 2 * BLEED}" fill="{fill}"/>'

def gold_arcs(cx, cy, R=27, a=40):
    """A pair of gold arcs left and right of the keychain, like the reference."""
    sx, cxy = R * math.sin(math.radians(a)), R * math.cos(math.radians(a))
    return "".join(f'<path d="M{cx + sgn * sx:.2f},{cy - cxy:.2f} A{R},{R} 0 0 {sweep} {cx + sgn * sx:.2f},{cy + cxy:.2f}" '
                   f'fill="none" stroke="{GOLD}" stroke-width="1.5" stroke-linecap="round"/>' for sgn, sweep in ((-1, 0), (1, 1)))

def tag_drawing(cx, cy, s=31, cord_top=None):
    """The keychain: green rounded square with the gold logo and a white cord."""
    x, y = cx - s / 2, cy - s / 2
    ct = cord_top if cord_top is not None else y - 8
    defs = (f'<linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{GREEN2}"/>'
            f'<stop offset="1" stop-color="{GREEN}"/></linearGradient>')
    body = (f'<path d="M{cx},{ct} C{cx - 5},{ct + 4} {cx - 4},{y + 2} {cx - 1.2},{y + 4.5} M{cx},{ct} C{cx + 5},{ct + 4} {cx + 4},{y + 2} {cx + 1.2},{y + 4.5}" '
            f'fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'
            f'<rect x="{x + .8}" y="{y + 1.5}" width="{s}" height="{s}" rx="6" fill="#000" opacity=".2"/>'
            f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="6" fill="url(#tg)"/>'
            f'<ellipse cx="{cx}" cy="{y + 4.5}" rx="2.2" ry="1.3" fill="{CREAM}"/>')
    return defs, body

def cover():
    top = 38   # the green header ends with a gold curve that dips in the middle, as in the reference
    arch = f"M{-BLEED},{top} Q{PW / 2},{top + 18} {PW + BLEED},{top}"
    tdefs, tag = tag_drawing(PW / 2, 69, cord_top=top + 3)
    deco = svg_panel(full(CREAM) + pattern(GOLD, .12)
                     + f'<path d="M{-BLEED},{-BLEED} H{PW + BLEED} V{top} Q{PW / 2},{top + 18} {-BLEED},{top} Z" fill="{GREEN}"/>'
                     + f'<path d="{arch}" fill="none" stroke="{GOLD}" stroke-width="2.2"/>'
                     + tag
                     + gold_arcs(PW / 2, 72, 22, 40) + swoosh_bottom(GREEN, GOLD, 13), tdefs)
    feats = [("tap", "بلمسة واحدة"), ("clock", "تشغيل تلقائي<br>حسب الوقت"), ("head", "أذكار الصباح<br>والمساء")]
    feats = "".join(f'<li>{ico(i, 7, GREEN)}<b>{a}</b></li>' for i, a in feats)
    return f'''<div class="panel cover">{deco}
      <div class="tagmark">{icon_svg(13, GOLD)}</div>
      <div class="in">
        <div class="mark">{icon_svg(17, GOLD)}</div>
        <p class="slogan">أذكارك في كل مكان</p>
        <p class="tagline" lang="en">Adhkar • Quran • Peace</p>
        <h1 class="title">العلاقة الذكية</h1>
        <span class="nfc">NFC</span>
        <ul class="feats">{feats}</ul>
      </div></div>'''

def back():
    deco = svg_panel(full(CREAM) + pattern(GOLD, .12) + swoosh_bottom(GREEN, GOLD, 13))
    x, y, r = HOLE
    return f'''<div class="panel back">{deco}
      <svg class="deco" viewBox="0 0 {PW} {PH}" width="{PW}mm" height="{PH}mm" style="left:0;top:0">
        <circle cx="{PW - x}" cy="{y}" r="{r}" fill="none" stroke="{GREEN}" stroke-width=".25" opacity=".5"/></svg>
      <div class="in">
        <div class="mark">{icon_svg(22, GREEN)}</div>
        <p class="dua">لا تنسونا من صالح دعائكم</p>
      </div></div>'''

def keychain_panel():
    x, y, r = HOLE
    cy = y + 33
    deco = svg_panel(full(CREAM) + pattern(GOLD, .12)
                     + f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{GOLD}" stroke-width=".3"/>'
                     + skyline(GOLD, .45))
    return f'''<div class="panel keys">{deco}
      <div class="in">
        <p class="thanks">شكراً لاختيارك<br>منتجنا</p>
        <div class="heart">{ico("heart", 4.5, GOLD)}</div>
        <div class="qrbox">
          <p class="qrcap">امسح الرمز للوصول إلى<br>موقعنا الإلكتروني</p>
          <div class="qr">{qr_svg(URL_APP, 25)}</div>
        </div>
      </div></div>'''

def howto_panel():
    deco = svg_panel(full(GREEN) + pattern(GOLD, .06) + swoosh_bottom(GREEN2, GOLD, 10))
    steps = [("play", "1", "اضغط على أيقونة التشغيل<br>أو استمع تلقائياً حسب الوقت"),
             ("head", "2", "استمتع بأذكار الصباح<br>والمساء والقرآن الكريم")]
    steps = "".join(f'<li><span class="ic">{ico(ic, 6.5, GOLD)}</span><div class="box"><span class="n">{n}</span><b>{t}</b></div></li>'
                    for ic, n, t in steps)
    return f'''<div class="panel howto">{deco}
      <div class="in">
        <h2 class="pill">طريقة الاستعمال</h2>
        <p class="lead">بكل سهولة، فقط قرّب هاتفك من العلاقة<br>وسيبدأ المشغّل تلقائياً.</p>
        <ol>{steps}</ol>
        <h2 class="pill">شاهد الفيديو التوضيحي</h2>
        <p class="vcap">امسح رمز QR لمشاهدة فيديو<br>تفصيلي لطريقة الاستخدام</p>
        <div class="qr">{qr_svg(URL_VIDEO, 26, badge=True)}</div>
        <p class="help">لأي استفسار أو مشكلة يمكنك التواصل معنا<br>عبر التطبيق: زر «اتصل بنا»</p>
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
[lang=en] {{ direction: ltr }}
.fold {{ position: absolute; top: 0; width: 0; height: {BLEED - .5}mm; border-left: .2mm solid #888 }}
.fold.b {{ top: auto; bottom: 0 }}
.pill {{ display: inline-block; background: linear-gradient(145deg, {GOLD2}, {GOLD}); color: {GREEN}; border-radius: 99mm; padding: 1.3mm 6.5mm; font: 700 12pt "El Messiri", serif }}
/* cover */
.cover .in {{ padding-top: 5mm }}
.cover .slogan {{ color: {GOLD2}; font: 700 15pt/1.2 "El Messiri", serif; margin-top: 1.5mm }}
.cover .tagline {{ color: {CREAM}; font: 500 7.5pt "Tajawal", sans-serif; letter-spacing: .2mm; margin-top: .6mm; opacity: .95 }}
.cover .tagmark {{ position: absolute; left: {BLEED + PW / 2}mm; top: {BLEED + 69 + 1.5}mm; transform: translate(-50%, -50%) }}
.cover .title {{ margin-top: 53mm; color: {GREEN}; font: 700 17pt "El Messiri", serif }}
.cover .nfc {{ margin-top: 1.2mm; background: linear-gradient(145deg, {GOLD2}, {GOLD}); color: {GREEN}; border-radius: 99mm; padding: .6mm 5mm; font: 800 10pt "Tajawal", sans-serif; letter-spacing: .3mm }}
.cover .feats {{ list-style: none; display: flex; width: 90mm; margin-top: 5mm }}
.cover .feats li {{ flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1mm; line-height: 1.25 }}
.cover .feats li + li {{ border-right: .35mm solid {GOLD} }}
.cover .feats b {{ font-size: 8pt; color: {GREEN} }}
/* back */
.back .in {{ justify-content: center; padding-bottom: 18mm; gap: 4mm }}
.back .dua {{ color: {GREEN}; font: 600 11pt "El Messiri", serif }}
/* keychain panel */
.keys .in {{ padding-top: 7mm }}
.keys .thanks {{ color: {GREEN}; font: 700 14pt/1.2 "El Messiri", serif }}
.keys .heart {{ margin-top: 1mm }}
.keys .qrbox {{ position: absolute; top: 89mm; width: 100%; display: flex; flex-direction: column; align-items: center }}
.keys .qrcap {{ color: {GREEN}; font-size: 8.5pt; font-weight: 700; line-height: 1.35; margin-bottom: 2mm }}
.qr svg {{ display: block; border-radius: 2.2mm; box-shadow: 0 0 0 .7mm {GOLD} }}
/* how-to panel */
.howto .in {{ padding: 7mm 6mm 0; color: {CREAM} }}
.howto .lead {{ font-size: 8.4pt; font-weight: 700; line-height: 1.45; margin-top: 3mm }}
.howto ol {{ list-style: none; width: 100%; margin: 3.5mm 0 4mm; display: flex; flex-direction: column; gap: 2.6mm }}
.howto li {{ display: flex; align-items: center; gap: 2.5mm }}
.howto li .ic {{ flex: none; width: 9mm; height: 9mm; border-radius: 50%; border: .35mm solid {GOLD}; display: grid; place-items: center }}
.howto li .box {{ flex: 1; display: flex; align-items: center; gap: 2.5mm; background: {CREAM}; border-radius: 3mm; padding: 2mm 3mm; text-align: right }}
.howto li .n {{ flex: none; width: 5.5mm; height: 5.5mm; border-radius: 50%; background: {GOLD}; color: {GREEN}; font-size: 8pt; font-weight: 800; display: grid; place-items: center }}
.howto li b {{ font-size: 8pt; line-height: 1.4; color: {GREEN} }}
.howto .vcap {{ font-size: 8.2pt; font-weight: 700; line-height: 1.4; margin: 2.6mm 0 2.6mm }}
.howto .help {{ font-size: 7pt; line-height: 1.45; color: {GOLD2}; margin-top: 3.5mm }}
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
