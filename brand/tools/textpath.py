"""Shape Arabic text with HarfBuzz and return it as an SVG path (no font needed to display it)."""
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def text_path(font_file, text, size):
    """Return (svg_d, (xmin, ymin, xmax, ymax)) in px, baseline at y=0, y pointing down."""
    blob = hb.Blob.from_file_path(font_file)
    face = hb.Face(blob); font = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {})
    tt = TTFont(font_file); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    scale = size / tt["head"].unitsPerEm
    svg = SVGPathPen(gs); bounds = BoundsPen(gs)
    x = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        t = (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale)
        gs[name].draw(TransformPen(svg, t)); gs[name].draw(TransformPen(bounds, t))
        x += pos.x_advance
    return svg.getCommands(), bounds.bounds
