# NeoDreams logo — the ONE generator for every logo file and the code constants (D-82, brand-locked).
# Change the logo only here, then re-run: it rewrites brand/logo/*, web + mobile icons and
# web/src/lib/brandMark.ts + mobile/src/lib/brandMark.ts so every surface stays identical.
#   python3 brand/logo/build_logo.py        (needs: pip install cairosvg pillow fonttools)
import os, sys, json, io
import cairosvg
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sq import smooth_rect

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts') + '/'   # Manrope + Fraunces (SIL OFL)

# ---- LOCKED TOKENS -------------------------------------------------------------------------
PINE, PINE_950, MINT, MINT_D, PAPER = '#0B2F2A', '#07211D', '#4ECCAE', '#2FBC9B', '#FAF8F3'
RAMP_DARK = ['#2C7E6C', '#3FA991', '#4ECCAE']    # mint at 50 / 78 / 100 % over pine, baked to solid hex
RAMP_LIGHT = ['#91A19F', '#4F6966', '#0B2F2A']   # pine at 45 / 72 / 100 % over white, baked to solid hex
SPARK_DARK, SPARK_LIGHT = MINT, MINT_D
TILE_RADIUS, SMOOTHING = 22.37, 0.6              # iOS-style continuous corner (22.37 % of the side, 60 % smoothing)
HAIRLINE = 'rgba(255,255,255,0.12)'              # tile edge when the tile sits on a pine background

# Geometry on a 100 x 100 grid. Bars 14 wide, 7.5 apart, heights 24 / 36 / 48 (steps of 12) on a baseline
# at y 83, corner radius 4 (continuous). Spark 17 wide, 4.5 above the tall bar. The whole mark is moved
# 1.5 left and 1 up from the geometric centre (optical centring: the right side carries more weight).
BARS = [(20, 59, 14, 24), (41.5, 47, 14, 36), (63, 35, 14, 48)]
BAR_R = 4
SPARK = 'M70 13.5Q71.4 20.6 78.5 22Q71.4 23.4 70 30.5Q68.6 23.4 61.5 22Q68.6 20.6 70 13.5Z'
TILE = smooth_rect(0, 0, 100, 100, TILE_RADIUS, SMOOTHING)
BAR_PATHS = [smooth_rect(x, y, w, h, BAR_R, SMOOTHING) for x, y, w, h in BARS]
FAV = dict(scale=1.18, dx=round(50 - 48.5 * 1.18, 3), dy=round(51 - 59 * 1.18, 3))   # favicon: no spark, bars enlarged

def mark(ramp, spark, sparkle=True, tf=''):
    g = ('<g transform="%s">' % tf) if tf else '<g>'
    g += ''.join(f'<path d="{d}" fill="{c}"/>' for d, c in zip(BAR_PATHS, ramp))
    if sparkle: g += f'<path d="{SPARK}" fill="{spark}"/>'
    return g + '</g>'
def tile(bg=PINE, hairline=False):
    t = f'<path d="{TILE}" fill="{bg}"/>' + mark(RAMP_DARK, SPARK_DARK)
    if hairline: t += f'<path d="{TILE}" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1"/>'
    return t
def fav_tile():
    return f'<path d="{TILE}" fill="{PINE}"/>' + mark(RAMP_DARK, SPARK_DARK, False, f'translate({FAV["dx"]} {FAV["dy"]}) scale({FAV["scale"]})')
def full_bleed(scale, bg=PINE, sparkle=True):   # square, OS applies its own mask (iOS, Android, maskable PWA)
    s = scale; tf = f'translate({50 - 49.25 * s:.3f} {50 - 48.25 * s:.3f}) scale({s})'
    return f'<rect width="100" height="100" fill="{bg}"/>' + mark(RAMP_DARK, SPARK_DARK, sparkle, tf)
def silhouette(scale, color='#FFFFFF'):
    s = scale; tf = f'translate({50 - 49.25 * s:.3f} {50 - 48.25 * s:.3f}) scale({s})'
    return mark([color] * 3, color, True, tf)
def svg(body, w=100, h=100, vb=None):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb or f"0 0 {w} {h}"}">{body}</svg>'

# ---- wordmark as outlines (Manrope 800 "Neo" + Fraunces Italic "Dreams") --------------------
def text_path(fontfile, text, size, x, y, tracking=0):
    f = TTFont(FONTS + fontfile); gs = f.getGlyphSet(); cmap = f.getBestCmap(); s = size / f['head'].unitsPerEm
    out = ''; cx = x
    for ch in text:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs); gs[g].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        out += pen.getCommands(); cx += gs[g].width * s + tracking
    return out, cx
def wordmark(x, y, size, neo, dreams):
    p1, x2 = text_path('PWManrope800.ttf', 'Neo', size, x, y, -size * 0.02)
    p2, x3 = text_path('PWFrauncesItalic500.ttf', 'Dreams', size * 1.04, x2 + size * 0.04, y)
    return f'<path d="{p1}" fill="{neo}"/><path d="{p2}" fill="{dreams}"/>', x3

def png(svgtxt, path, w, h=None, mode=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = cairosvg.svg2png(bytestring=svgtxt.encode(), output_width=w, output_height=h or w)
    im = Image.open(io.BytesIO(data))
    if mode: im = im.convert(mode)
    ext = path.rsplit('.', 1)[1]
    im.save(path, 'WEBP' if ext == 'webp' else 'PNG', **({'quality': 95} if ext == 'webp' else {}))
    return im

# ---- 1. brand/logo -------------------------------------------------------------------------
out = f'{ROOT}/brand/logo'; os.makedirs(out, exist_ok=True)
for old in os.listdir(out):
    if old.endswith(('.svg', '.png')): os.remove(f'{out}/{old}')
files = {
    'neodreams-mark.svg': svg(tile()),
    'neodreams-mark-on-pine.svg': svg(tile(hairline=True)),
    'neodreams-mark-on-dark.svg': svg(mark(RAMP_DARK, SPARK_DARK)),
    'neodreams-mark-on-light.svg': svg(mark(RAMP_LIGHT, SPARK_LIGHT)),
    'neodreams-mark-mono-black.svg': svg(mark(['#000000'] * 3, '#000000')),
    'neodreams-mark-mono-white.svg': svg(mark(['#FFFFFF'] * 3, '#FFFFFF')),
    'neodreams-favicon.svg': svg(fav_tile()),
}
H = 100
wm, endx = wordmark(122, 66, 46, PINE, PINE); W = int(endx + 8)
import re as _re
LOCK_NEO, LOCK_DREAMS = _re.findall(r'd="([^"]+)"', wm)
def _round(d): return _re.sub(r'-?\d+\.\d+', lambda m: f'{float(m.group()):.2f}'.rstrip('0').rstrip('.'), d)
LOCK_NEO, LOCK_DREAMS = _round(LOCK_NEO), _round(LOCK_DREAMS)
files['neodreams-lockup-light.svg'] = svg(tile() + wm, W, H)
wm2, _ = wordmark(122, 66, 46, '#FFFFFF', MINT)
files['neodreams-lockup-dark.svg'] = svg(tile(hairline=True) + wm2, W, H)
for n, s in files.items(): open(f'{out}/{n}', 'w').write(s)
png(svg(full_bleed(1.0)), f'{out}/neodreams-app-icon-1024.png', 1024, mode='RGB')
png(files['neodreams-mark.svg'], f'{out}/neodreams-icon-512.png', 512)
png(files['neodreams-mark.svg'], f'{out}/neodreams-icon-192.png', 192)
png(svg(full_bleed(1.0)), f'{out}/apple-touch-icon-180.png', 180, mode='RGB')
png(files['neodreams-mark.svg'], f'{out}/favicon-32.png', 32)
png(files['neodreams-favicon.svg'], f'{out}/favicon-16.png', 16)
png(files['neodreams-mark-on-light.svg'], f'{out}/neodreams-mark-on-light-1024.png', 1024)
png(files['neodreams-mark-mono-black.svg'], f'{out}/neodreams-mark-mono-black-1024.png', 1024)
png(files['neodreams-lockup-light.svg'], f'{out}/neodreams-lockup-light.png', W * 6, H * 6)
png(files['neodreams-lockup-dark.svg'], f'{out}/neodreams-lockup-dark.png', W * 6, H * 6)

# ---- 2. web: favicon, apple icon, PWA icons ------------------------------------------------
web = f'{ROOT}/web'
open(f'{web}/src/app/icon.svg', 'w').write(files['neodreams-mark.svg'])   # browser tab: full mark with the spark
png(svg(full_bleed(1.0)), f'{web}/src/app/apple-icon.png', 180, mode='RGB')
ico = [Image.open(io.BytesIO(cairosvg.svg2png(bytestring=(files['neodreams-mark.svg'] if s >= 20 else files['neodreams-favicon.svg']).encode(), output_width=s, output_height=s))) for s in (48, 32, 16)]
ico[0].save(f'{web}/src/app/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
for s in (48, 72, 96, 128, 192, 256, 512):
    png(files['neodreams-mark.svg'], f'{web}/public/icons/icon-{s}.png', s)
    if os.path.isdir(f'{web}/icons'): png(files['neodreams-mark.svg'], f'{web}/icons/icon-{s}.webp', s)
png(svg(full_bleed(0.8)), f'{web}/public/icons/maskable-512.png', 512, mode='RGB')
png(svg(full_bleed(0.8)), f'{web}/public/icons/maskable-192.png', 192, mode='RGB')
png(svg(files['neodreams-lockup-light.svg'].split('>', 1)[1].rsplit('</svg>', 1)[0], W, H), f'{web}/public/brand/neodreams-lockup-light.png', W * 4, H * 4)
png(files['neodreams-mark.svg'], f'{web}/public/brand/neodreams-mark-96.png', 96)   # email header

# ---- 3. mobile: app icon, Android adaptive + mono, notification, splash ---------------------
mob = f'{ROOT}/mobile/assets'
png(svg(full_bleed(1.0)), f'{mob}/icon.png', 1024, mode='RGB')
AD = 0.64   # Android adaptive icons: keep the mark inside the 66/108 safe circle
png(svg(mark(RAMP_DARK, SPARK_DARK, True, f'translate({50 - 49.25 * AD:.3f} {50 - 48.25 * AD:.3f}) scale({AD})')), f'{mob}/adaptive-icon.png', 1024, mode='RGBA')
png(svg(f'<rect width="100" height="100" fill="{PINE}"/>'), f'{mob}/adaptive-bg.png', 1024, mode='RGB')
png(svg(silhouette(0.64)), f'{mob}/adaptive-mono.png', 1024, mode='LA')
png(svg(silhouette(0.92)), f'{mob}/notification-icon.png', 96, mode='RGBA')
png(svg(tile(hairline=True)), f'{mob}/splash-icon.png', 512, mode='RGBA')

# ---- 4. code constants (generated — never hand-edit) ---------------------------------------
tokens = {
    'colors': {'pine': PINE, 'pine950': PINE_950, 'mint': MINT, 'mintDeep': MINT_D, 'paper': PAPER},
    'ramp': {'dark': RAMP_DARK, 'light': RAMP_LIGHT}, 'spark': {'dark': SPARK_DARK, 'light': SPARK_LIGHT},
    'tile': TILE, 'bars': BAR_PATHS, 'sparkPath': SPARK, 'favicon': FAV, 'hairline': HAIRLINE,
    'tileRadiusPct': TILE_RADIUS, 'cornerSmoothing': SMOOTHING,
    # Lockup = tile (0..100) + outlined wordmark, exactly like neodreams-lockup-*.svg. viewBox 0 0 width 100.
    'lockup': {'width': W, 'height': H, 'neo': LOCK_NEO, 'dreams': LOCK_DREAMS},
}
json.dump(tokens, open(f'{ROOT}/brand/brand-tokens.json', 'w'), indent=2)
ts = ('// GENERATED by brand/logo/build_logo.py — DO NOT EDIT BY HAND (brand rule D-82).\n'
      '// The NeoDreams logo: exact paths and colours. Every surface must draw the logo from these constants.\n'
      f'export const BRAND_MARK = {json.dumps(tokens, indent=2)} as const;\n')
for p in (f'{web}/src/lib/brandMark.ts', f'{ROOT}/mobile/src/lib/brandMark.ts'): open(p, 'w').write(ts)

# ---- 5. root files: logo + LinkedIn profile picture -----------------------------------------
open(f'{ROOT}/NeoDreams-Logo.svg', 'w').write(files['neodreams-lockup-light.svg'])
png(files['neodreams-lockup-light.svg'], f'{ROOT}/NeoDreams-Logo.png', W * 6, H * 6)
dp = svg(full_bleed(0.62), 100, 100)
open(f'{ROOT}/NeoDreams-Profile-Logo.svg', 'w').write(dp)
png(dp, f'{ROOT}/NeoDreams-Profile-Logo.png', 1024, mode='RGB')

# ---- 6. preview sheet ----------------------------------------------------------------------
def place(body, x, y, s): return f'<g transform="translate({x},{y}) scale({s})">{body}</g>'
SW, SH = 1500, 980
sh = f'<rect width="{SW}" height="{SH}" fill="{PAPER}"/>'
lab = lambda x, y, t: text_path('PWManrope600.ttf', t, 15, x, y)[0]
sh += place(tile(), 60, 60, 3.0)
grid = f'<path d="{TILE}" fill="#ffffff" stroke="#d9d4c7" stroke-width="0.4"/>'
for v in [20, 34, 41.5, 55.5, 63, 77]: grid += f'<line x1="{v}" y1="8" x2="{v}" y2="92" stroke="#e86f5a" stroke-width="0.25" stroke-dasharray="1 1"/>'
for v in [13.5, 22, 30.5, 35, 47, 59, 83]: grid += f'<line x1="8" y1="{v}" x2="92" y2="{v}" stroke="#4a8fd9" stroke-width="0.25" stroke-dasharray="1 1"/>'
grid += '<line x1="50" y1="4" x2="50" y2="96" stroke="#999" stroke-width="0.2"/><line x1="4" y1="50" x2="96" y2="50" stroke="#999" stroke-width="0.2"/>'
grid += mark(RAMP_LIGHT, SPARK_LIGHT)
sh += place(grid, 420, 60, 3.0)
sm = lambda bg: f'<path d="{TILE}" fill="{bg}"/>'
sh += place(sm('#ffffff') + mark(RAMP_LIGHT, SPARK_LIGHT), 780, 60, 1.4)
sh += place(tile(hairline=True), 940, 60, 1.4)
sh += place(sm('#ffffff') + mark(['#000'] * 3, '#000'), 1100, 60, 1.4)
sh += place(sm('#111') + mark(['#fff'] * 3, '#fff'), 1260, 60, 1.4)
x = 780
for sz in [64, 48, 32, 24, 16]:
    sh += place(tile() if sz >= 20 else fav_tile(), x, 250, sz / 100); x += sz + 26
sh += place(files['neodreams-lockup-light.svg'].split('>', 1)[1].rsplit('</svg>', 1)[0], 60, 420, 2.2)
sh += f'<rect x="60" y="680" width="{int(W * 2.2)}" height="240" rx="24" fill="{PINE}"/>'
sh += place(files['neodreams-lockup-dark.svg'].split('>', 1)[1].rsplit('</svg>', 1)[0], 60, 690, 2.2)
sh += f'<rect x="1180" y="420" width="250" height="500" rx="40" fill="#1b1b1b"/><rect x="1192" y="432" width="226" height="476" rx="30" fill="#2a3b55"/>'
for i, (ix, iy) in enumerate([(1215, 470), (1290, 470), (1365, 470), (1215, 560), (1290, 560)]):
    sh += place(f'<path d="{TILE}" fill="{["#e9e4da", "#f3b24a", "#5b8def", "#e86f5a", "#9b7be0"][i]}" opacity="0.55"/>', ix, iy, 0.52)
sh += place(tile(), 1365, 560, 0.52)
labels = lab(60, 40, 'Primary mark') + lab(420, 40, 'Construction · continuous corners')
labels += lab(780, 40, 'Light · on pine · one-colour (trademark filing)')
labels += lab(780, 235, 'Sizes: 64 · 48 · 32 · 24 · 16 px (spark dropped only below 20 px)')
labels += lab(60, 405, 'Horizontal lockup') + lab(1180, 405, 'App icon')
sh += f'<path d="{labels}" fill="#5b5a55"/>'
cairosvg.svg2png(bytestring=svg(sh, SW, SH).encode(), write_to=f'{out}/neodreams-logo-sheet.png', output_width=SW, output_height=SH)
print('ok', W)
