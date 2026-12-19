# لمسة · Lamsa — brand kit

**Slogan:** لمسة واحدة.. ويبدأ الذكر

## Colours
| Name | Hex | Use |
|---|---|---|
| Deep green | `#0f2a24` | backgrounds, text on light |
| Gold | `#d8b36a` | logo, buttons, accents |
| Cream | `#f6f1e6` | light backgrounds, packaging |

## Font
**El Messiri** (bold) for the logo and titles. It is free under the SIL Open Font License 1.1, so commercial use and logos are allowed. The file is in `fonts/`.

The logo files are **vector paths**, so they display correctly even where the font isn't installed. That includes printers and phone apps.

## Files
| File | Use |
|---|---|
| `lamsa-logo-dark.svg` / `png/lamsa-logo-dark.png` | Main logo on green (ads, social posts) |
| `lamsa-logo-light.svg` / `png/lamsa-logo-light.png` | Main logo on cream (packaging, cards) |
| `lamsa-logo-transparent-*.svg/.png` | Logo with no background, to place on photos or products |
| `lamsa-icon.svg` / `png/lamsa-icon-1024.png` | App icon, profile picture (Instagram, Facebook, TikTok) |
| `lamsa-mark-gold.svg` / `lamsa-mark-green.svg` | Small mark «لم» with waves, e.g. engraving or printing on the keychain itself |
| `lamsa-wordmark-gold.svg` | Name only (used in the app header) |

For printers, send the **SVG** files: they scale to any size without blur. Send PNGs for social media.

## Regenerate after a change
Edit the colours, slogan or sizes in `tools/build_brand.py`, then run:

```bash
python3 brand/tools/build_brand.py && node brand/tools/render.mjs
```

The first command needs `pip install fonttools uharfbuzz`. The second also updates the app icons in `dhikr-app/public/`.

## Still to check before printing
- **Trademark:** search INAPI (Algeria's industrial property office) for «لمسة» / «Lamsa» in class 9 (apps) and class 26/14 (accessories). Then register it if it's free.
- **Domain:** check `lamsa.dz`, `lamsa.app` and similar names, and the matching social media handles.
