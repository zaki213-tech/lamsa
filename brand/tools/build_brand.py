"""Builds every Lamsa brand file from the font + these settings.  Run: python3 brand/tools/build_brand.py
Outputs: brand/*.svg (masters) and brand/png/*.png are rendered by brand/tools/render.mjs afterwards."""
import math, os
from textpath import text_path

HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.dirname(HERE)
FONT = os.path.join(BRAND, "fonts", "ElMessiri.ttf")

GOLD, GREEN, CREAM = "#d8b36a", "#0f2a24", "#f6f1e6"
NAME_AR, NAME_LAT = "لمسة", "LAMSA"
SLOGAN = "لمسة واحدة.. ويبدأ الذكر"

def arc_d(cx, cy, r, a0, a1):
    p = lambda a: (cx + r*math.cos(math.radians(a)), cy + r*math.sin(math.radians(a)))
    (x0, y0), (x1, y1) = p(a0), p(a1)
    pts = [p(a0 + (a1-a0)*i/20) for i in range(21)]
    return f"M{x0:.1f},{y0:.1f} A{r},{r} 0 0 1 {x1:.1f},{y1:.1f}", pts

def mark(text, size, wave_radii, wave_from, wave_to, wave_w, color):
    """Glyphs + tap waves from the top of the lam. Returns (svg_fragment, bbox)."""
    d, (x0, y0, x1, y1) = text_path(FONT, text, size)
    sx, sy = x1 - size*0.064, y0 + size*0.056       # top of the lam's stem
    arcs, pts = [], []
    for r in wave_radii:
        a, p = arc_d(sx, sy, r*size, wave_from, wave_to); arcs.append(a); pts += p
    pad = wave_w / 2
    bx0 = min([x0] + [x - pad for x, _ in pts]); by0 = min([y0] + [y - pad for _, y in pts])
    bx1 = max([x1] + [x + pad for x, _ in pts]); by1 = max([y1] + [y + pad for _, y in pts])
    frag = (f'<path d="{d}" fill="{color}"/>' +
            "".join(f'<path d="{a}" fill="none" stroke="{color}" stroke-width="{wave_w}" stroke-linecap="round"/>' for a in arcs))
    return frag, (bx0, by0, bx1, by1)

def place(frag, bbox, cx, cy, scale=1):
    x0, y0, x1, y1 = bbox
    return f'<g transform="translate({cx:.1f},{cy:.1f}) scale({scale}) translate({-(x0+x1)/2:.1f},{-(y0+y1)/2:.1f})">{frag}</g>'

def svg(w, h, body, bg=None, rx=0):
    rect = f'<rect width="{w}" height="{h}" rx="{rx}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{rect}{body}</svg>\n'

def write(name, content):
    open(os.path.join(BRAND, name), "w", encoding="utf-8").write(content)

ICON = lambda color: mark("لم", 250, (0.20, 0.344, 0.488), 200, 250, 14, color)
WORD = lambda color: mark(NAME_AR, 150, (0.24, 0.41, 0.58), 205, 245, 11, color)

# --- Icon (D) ---
f, b = ICON(GOLD)
write("lamsa-icon.svg", svg(512, 512, place(f, b, 256, 256, 0.95), GREEN, 112))          # app icon, rounded square
write("lamsa-icon-maskable.svg", svg(512, 512, place(f, b, 256, 256, 0.72), GREEN))      # Android adaptive (safe zone)
write("lamsa-icon-square.svg", svg(512, 512, place(f, b, 256, 256, 0.95), GREEN))        # iOS (no rounding: iOS rounds itself)
write("lamsa-mark-gold.svg", svg(int(b[2]-b[0]), int(b[3]-b[1]), place(f, b, (b[2]-b[0])/2, (b[3]-b[1])/2)))
f2, b2 = ICON(GREEN)
write("lamsa-mark-green.svg", svg(int(b2[2]-b2[0]), int(b2[3]-b2[1]), place(f2, b2, (b2[2]-b2[0])/2, (b2[3]-b2[1])/2)))

# --- Wordmark (E) + Latin name + slogan ---
def tracked(text, size, spacing, fg, cx, top, opacity):
    """Latin text with letter-spacing, centred on cx, top edge at `top`."""
    parts, x, ymin = [], 0, 0
    for ch in text:
        d, (a, b, c, e) = text_path(FONT, ch, size)
        parts.append((d, x - a)); x += (c - a) + spacing; ymin = min(ymin, b)
    total = x - spacing
    return "".join(f'<path d="{d}" fill="{fg}" opacity="{opacity}" transform="translate({cx - total/2 + dx:.1f},{top - ymin:.1f})"/>' for d, dx in parts)

def lockup(fg, bg, slogan=True):
    wf, wb = WORD(fg)
    W, H = 900, (470 if slogan else 360)
    body = place(wf, wb, W/2, 150, 1.4)
    body += tracked(NAME_LAT, 42, 20, fg, W/2, 300, 0.8)
    if slogan:
        sd, sb = text_path(FONT, SLOGAN, 38)
        sw = sb[2]-sb[0]
        body += f'<path d="{sd}" fill="{fg}" opacity="0.9" transform="translate({W/2 - sw/2 - sb[0]:.1f},{395 - sb[1]:.1f})"/>'
    return svg(W, H, body, bg)
write("lamsa-logo-dark.svg", lockup(GOLD, GREEN))
write("lamsa-logo-light.svg", lockup(GREEN, CREAM))
write("lamsa-logo-transparent-gold.svg", lockup(GOLD, None))
write("lamsa-logo-transparent-green.svg", lockup(GREEN, None))
# Compact wordmark for the app header (no slogan, transparent)
wf, wb = WORD(GOLD)
write("lamsa-wordmark-gold.svg", svg(int(wb[2]-wb[0]) + 4, int(wb[3]-wb[1]) + 4, place(wf, wb, (wb[2]-wb[0])/2 + 2, (wb[3]-wb[1])/2 + 2)))
print("SVG masters written to", BRAND)
