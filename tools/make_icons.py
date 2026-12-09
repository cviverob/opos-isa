"""Genera iconos PWA y pantallas de arranque iOS desde src/config.ts.

Uso: ~/work/venv/bin/python -I tools/make_icons.py
Lee themeColor/backgroundColor/logoEmoji/shortName de src/config.ts.
Si existe una fuente emoji (variable EMOJI_FONT, p. ej. NotoColorEmoji.ttf) se
usa para dibujar el emoji; si no, se dibuja un logo vectorial (cruz médica con
latido) que no depende de fuentes. Salida: public/icons/*.png y public/splash/*.png
"""
import os, re, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
cfg = (ROOT / "src/config.ts").read_text(encoding="utf-8")

def get(key):
    m = re.search(rf"{key}:\s*'([^']*)'", cfg)
    if not m:
        sys.exit(f"config.ts: falta {key}")
    return m.group(1)

THEME, BG, EMOJI, NAME = get("themeColor"), get("backgroundColor"), get("logoEmoji"), get("shortName")

def rgb(h):
    h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

S = 4  # supersampling

def gradient(size):
    top, bot = mix(rgb(THEME), (255, 255, 255), 0.18), mix(rgb(THEME), (0, 0, 0), 0.25)
    col = Image.new("RGB", (1, size))
    for y in range(size):
        col.putpixel((0, y), mix(top, bot, y / (size - 1)))
    return col.resize((size, size))

def glyph(size, scale):
    """Logo blanco centrado; `scale` = fracción del lado que ocupa."""
    big = size * S
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    font_path = os.environ.get("EMOJI_FONT")
    if font_path and os.path.exists(font_path):
        f = ImageFont.truetype(font_path, 109)
        tmp = Image.new("RGBA", (136, 128), (0, 0, 0, 0))
        ImageDraw.Draw(tmp).text((0, 0), EMOJI, font=f, embedded_color=True)
        box = tmp.getbbox() or (0, 0, 136, 128)
        tmp = tmp.crop(box)
        k = big * scale / max(tmp.size)
        tmp = tmp.resize((round(tmp.width * k), round(tmp.height * k)), Image.LANCZOS)
        img.paste(tmp, ((big - tmp.width) // 2, (big - tmp.height) // 2), tmp)
        return img.resize((size, size), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    w = big * scale
    cx = cy = big / 2
    arm = w * 0.24            # semiancho del brazo de la cruz
    r = w * 0.08
    white = (255, 255, 255, 255)
    d.rounded_rectangle([cx - arm, cy - w / 2, cx + arm, cy + w / 2], r, fill=white)
    d.rounded_rectangle([cx - w / 2, cy - arm, cx + w / 2, cy + arm], r, fill=white)
    # latido en el centro, color del tema
    t = rgb(THEME) + (255,)
    pts = [(-0.40, 0.0), (-0.18, 0.0), (-0.09, -0.20), (0.04, 0.22), (0.13, -0.05), (0.18, 0.0), (0.40, 0.0)]
    pts = [(cx + px * w, cy + py * w) for px, py in pts]
    d.line(pts, fill=t, width=round(w * 0.055), joint="curve")
    for p in (pts[0], pts[-1]):
        d.ellipse([p[0] - w * 0.0275, p[1] - w * 0.0275, p[0] + w * 0.0275, p[1] + w * 0.0275], fill=t)
    return img.resize((size, size), Image.LANCZOS)

def icon(size, scale, rounded=False):
    base = gradient(size).convert("RGBA")
    base.alpha_composite(glyph(size, scale))
    return base

def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(path, optimize=True)
    print("ok", path.relative_to(ROOT), img.size)

icons = ROOT / "public/icons"
save(icon(180, 0.58), icons / "apple-touch-icon.png")   # iOS aplica su propia máscara
save(icon(192, 0.58), icons / "icon-192.png")
save(icon(512, 0.58), icons / "icon-512.png")
save(icon(512, 0.42), icons / "icon-maskable-512.png")  # zona segura 80 %

# Pantallas de arranque iOS (portrait, px físicos)
SPLASH = [(1170,2532),(1179,2556),(1284,2778),(1290,2796),(1125,2436),(828,1792),
          (1242,2688),(750,1334),(1242,2208),(1668,2388),(1620,2160),(2048,2732),
          (1640,2360),(1206,2622),(1320,2868)]
try:
    font_path = next(p for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                                 "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"] if os.path.exists(p))
except StopIteration:
    font_path = None
for w, h in SPLASH:
    side = round(min(w, h) * 0.30)
    img = Image.new("RGB", (w, h), rgb(BG))
    logo = icon(side, 0.58)
    mask = Image.new("L", (side, side), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, side - 1, side - 1], side * 0.22, fill=255)
    img.paste(logo.convert("RGB"), ((w - side) // 2, round(h * 0.42 - side / 2)), mask)
    if font_path:
        f = ImageFont.truetype(font_path, round(min(w, h) * 0.07))
        d = ImageDraw.Draw(img)
        tw = d.textlength(NAME, font=f)
        d.text(((w - tw) / 2, h * 0.42 + side / 2 + min(w, h) * 0.06), NAME, font=f, fill=rgb(THEME))
    save(img, ROOT / f"public/splash/splash-{w}x{h}.png")
