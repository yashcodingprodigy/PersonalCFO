#!/usr/bin/env python3
"""NeoDreams Glyphs — our own brand "emoji" set (D-91).

One style, fixed for the brand:
  * 32 x 32 grid, ink outline 2 px, round caps and joins
  * the colour body is printed 1.25 px down-right of the ink ("off-register print") — the signature
  * one accent per glyph from the glyph palette (mango, coral, sky, mint, lilac, rose), optional second accent
  * ink = brand Ink #1A2421 on light, Paper #F7F5F0 on dark

Run from the project root:  python3 brand/glyphs/build_glyphs.py
Writes brand/glyphs/svg/*.svg (light + dark), brand/glyphs/glyph-sheet.png, and the code module
web/src/lib/glyphs.ts + mobile/src/lib/glyphs.ts (identical). Never hand-edit the generated files.
"""
import json, math, os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'brand', 'glyphs')

INK = {'light': '#1A2421', 'dark': '#F7F5F0'}
PALETTE = {
    'mango': '#FFB547',
    'coral': '#FF7A5C',
    'sky':   '#5AB0FF',
    'mint':  '#4ECCAE',
    'lilac': '#A58BFF',
    'rose':  '#FF6B8B',
}
OFFSET = 1.25
STROKE = 2

# ---------- geometry helpers (everything becomes a path "d") ----------
def f(n):
    s = f'{n:.2f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s

def rect(x, y, w, h, r=0):
    r = min(r, w / 2, h / 2)
    if r <= 0:
        return f'M{f(x)} {f(y)}H{f(x+w)}V{f(y+h)}H{f(x)}Z'
    return (f'M{f(x+r)} {f(y)}H{f(x+w-r)}A{f(r)} {f(r)} 0 0 1 {f(x+w)} {f(y+r)}V{f(y+h-r)}'
            f'A{f(r)} {f(r)} 0 0 1 {f(x+w-r)} {f(y+h)}H{f(x+r)}A{f(r)} {f(r)} 0 0 1 {f(x)} {f(y+h-r)}'
            f'V{f(y+r)}A{f(r)} {f(r)} 0 0 1 {f(x+r)} {f(y)}Z')

def circle(cx, cy, r):
    return ellipse(cx, cy, r, r)

def ellipse(cx, cy, rx, ry):
    return (f'M{f(cx-rx)} {f(cy)}A{f(rx)} {f(ry)} 0 1 0 {f(cx+rx)} {f(cy)}'
            f'A{f(rx)} {f(ry)} 0 1 0 {f(cx-rx)} {f(cy)}Z')

def star(cx, cy, R, r, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        rad = R if i % 2 == 0 else r
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts) + 'Z'

def spark(cx, cy, R, pinch=0.28):
    """The brand's four-point spark (same family as the logo spark)."""
    k = R * pinch
    return (f'M{f(cx)} {f(cy-R)}C{f(cx+k*0.35)} {f(cy-k)} {f(cx+k)} {f(cy-k*0.35)} {f(cx+R)} {f(cy)}'
            f'C{f(cx+k)} {f(cy+k*0.35)} {f(cx+k*0.35)} {f(cy+k)} {f(cx)} {f(cy+R)}'
            f'C{f(cx-k*0.35)} {f(cy+k)} {f(cx-k)} {f(cy+k*0.35)} {f(cx-R)} {f(cy)}'
            f'C{f(cx-k)} {f(cy-k*0.35)} {f(cx-k*0.35)} {f(cy-k)} {f(cx)} {f(cy-R)}Z')

def poly(*pts, closed=True):
    d = 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts)
    return d + ('Z' if closed else '')

def mirror(d_fn, *args):
    return d_fn(*args)

# A glyph: a = main accent; b = bodies [(d, accent?)], l = ink lines, d = ink dots (filled),
# h = highlighter strokes (accent, wide, off-register) for line-only drawings, s = solid accent (no ink, no offset)
G = {}
def glyph(name, a, b=(), l=(), d=(), h=(), s=()):
    G[name] = {'a': a,
               'b': [x if isinstance(x, tuple) else (x, None) for x in b],
               'l': list(l), 'd': list(d), 'h': list(h), 's': [x if isinstance(x, tuple) else (x, None) for x in s]}

# ---------- the set ----------
glyph('sparkle', 'mango', b=[spark(14.5, 17, 11)], s=[(spark(25.5, 6.5, 4), 'coral')])
glyph('party', 'coral',
      b=[poly((4.5, 28), (10.5, 12.5), (20, 22))],
      l=['M15 9.5c1.5-2 1.2-4 3-5.5', 'M22.5 17c2-1.2 4-1 5.5-2.8', 'M20 11.5l3.5-3.5'],
      s=[(circle(24.5, 5.5, 1.6), 'sky'), (circle(27, 11.5, 1.4), 'mango'), (spark(13, 4.5, 2.6), 'lilac')])
glyph('trophy', 'mango',
      b=['M10 4.5H22V12A6 6 0 0 1 10 12Z', rect(10, 23.5, 12, 4.5, 1.5)],
      l=['M10 7.5H6.5A3.2 3.2 0 0 0 10 13.4', 'M22 7.5H25.5A3.2 3.2 0 0 1 22 13.4', 'M16 18V23.5'])
glyph('ticket', 'lilac',
      b=['M4 9H28V13.5A2.5 2.5 0 0 0 28 18.5V23H4V18.5A2.5 2.5 0 0 0 4 13.5Z'],
      l=['M20.5 10.5v2', 'M20.5 15v2', 'M20.5 19.5v2', 'M8.5 14H15', 'M8.5 18H13'])
glyph('check', 'mint', b=[circle(16, 16, 11.5)], l=['M10.8 16.5l3.6 3.6L21.5 12.5'])
glyph('doc', 'sky', b=['M8 4H19L25 10V28H8Z'], l=['M19 4V10H25', 'M11.5 16H21', 'M11.5 20H21', 'M11.5 24H17'])
glyph('receipt', 'mango', b=['M8 4H24V28L21.3 26L18.7 28L16 26L13.3 28L10.7 26L8 28Z'],
      l=['M12 10H20', 'M12 14H20', 'M12 18H17'])
glyph('shield', 'sky', b=['M16 4L26 8V15C26 21.5 21.5 26 16 28C10.5 26 6 21.5 6 15V8Z'], l=['M11.8 16l3 3l5.5-6'])
glyph('gift', 'rose', b=[rect(6, 14, 20, 14, 2), rect(4, 9.5, 24, 5, 1.5)],
      l=['M16 9.5V28', 'M16 9.5C13 9.5 10 8.5 10.5 6C11 4 14.5 5 16 9.5C17.5 5 21 4 21.5 6C22 8.5 19 9.5 16 9.5Z'])
glyph('lock', 'mango', b=[rect(7, 14, 18, 14, 3)], l=['M11 14V10A5 5 0 0 1 21 10V14', 'M16 21v3'], d=[circle(16, 20.2, 1.8)])
glyph('unlock', 'mint', b=[rect(7, 14, 18, 14, 3)], l=['M11 14V10A5 5 0 0 1 20.5 7.8', 'M16 21v3'], d=[circle(16, 20.2, 1.8)])
glyph('clip', 'sky', l=['M20 9L11.5 17.5A3 3 0 0 0 15.7 21.7L24 13.4A5.5 5.5 0 0 0 16.2 5.6L8 13.9A8 8 0 0 0 19.3 25.2L25 19.5'],
      h=['M20 9L11.5 17.5A3 3 0 0 0 15.7 21.7L24 13.4A5.5 5.5 0 0 0 16.2 5.6L8 13.9A8 8 0 0 0 19.3 25.2L25 19.5'])
glyph('box', 'mango', b=['M5 10L16 5L27 10V22L16 27L5 22Z'], l=['M5 10L16 15L27 10', 'M16 15V27', 'M10.5 7.5L21.5 12.5'])
glyph('warning', 'mango', b=['M16 4.5L28.5 26.5H3.5Z'], l=['M16 12V18'], d=[circle(16, 22.2, 1.5)])
glyph('home', 'coral', b=['M6.5 14L16 6L25.5 14V27H6.5Z'], l=['M3.5 16L16 5L28.5 16', 'M13 27V21.5A3 3 0 0 1 19 21.5V27'])
glyph('plane', 'sky', b=['M16 3.5C17.4 3.5 18.2 4.8 18.2 6.5V12.5L28 18.5V21.5L18.2 18.5V24L21.5 26.5V28.5L16 27L10.5 28.5V26.5L13.8 24V18.5L4 21.5V18.5L13.8 12.5V6.5C13.8 4.8 14.6 3.5 16 3.5Z'])
glyph('star', 'mango', b=[star(16, 16.5, 12, 5.4)])
glyph('chartUp', 'mint', b=[rect(6, 19, 5, 8.5, 1.2), rect(13.5, 15, 5, 12.5, 1.2), rect(21, 11, 5, 16.5, 1.2)],
      l=['M5 13.5L11.5 7.5L15.5 10L25.5 3.5', 'M21 3.5H25.5V8'])
glyph('chartDown', 'coral', b=[rect(6, 15, 5, 12.5, 1.2), rect(13.5, 19, 5, 8.5, 1.2), rect(21, 23, 5, 4.5, 1.2)],
      l=['M5 5L11.5 11L15.5 8.5L25.5 15.5', 'M25.5 11V15.5H21'])
glyph('sprout', 'mint', b=['M16 17C10 18 6.5 14 6 8.5C11.5 8.5 15.5 11.5 16 17Z', 'M16 14C16.5 8.5 20 5 26 4.5C26 10.5 22 14 16 14Z'],
      l=['M16 28V14', 'M9 28H23'])
glyph('coffee', 'coral', b=['M6 12H22V20A6 6 0 0 1 16 26H12A6 6 0 0 1 6 20Z'],
      l=['M22 14H24A3 3 0 0 1 24 20H22', 'M11 4.5c-1 1.5 1 2.5 0 4', 'M16 4.5c-1 1.5 1 2.5 0 4', 'M4.5 29H23.5'])
glyph('coin', 'mango', b=[circle(16, 16, 11.5)],
      l=['M12.3 10.8H19.7', 'M12.3 14.3H19.7', 'M14 10.8C18.2 10.8 18.2 17.8 14 17.8H12.3L18.3 22.3'])
glyph('moneyBag', 'mango', b=['M12 9.5C7 12.5 5 17 5 21C5 25.5 8.5 28 16 28C23.5 28 27 25.5 27 21C27 17 25 12.5 20 9.5Z'],
      l=['M12 9.5L10 4.5H22L20 9.5', 'M13 15.5H19', 'M13 18.3H19', 'M14.3 15.5C17.5 15.5 17.5 21 14.3 21H13L17.5 24.3'])
glyph('cash', 'mint', b=[rect(3, 9, 26, 14, 2.5)], l=[circle(16, 16, 3.5)], d=[circle(7.5, 16, 1.3), circle(24.5, 16, 1.3)])
glyph('wave', 'mango',
      b=['M9 18V9A1.8 1.8 0 0 1 12.6 9V15V6.5A1.8 1.8 0 0 1 16.2 6.5V15V7.5A1.8 1.8 0 0 1 19.8 7.5V15.5V10A1.8 1.8 0 0 1 23.4 10V20A8 8 0 0 1 15.4 28H15A7 7 0 0 1 9 24.6L5.2 18.6A2 2 0 0 1 8.3 16.1Z'],
      l=['M26 4.5c1.5.8 2.5 2 2.8 3.5', 'M4.5 9c-.3-1.5.3-3 1.5-4'])
glyph('heart', 'rose', b=['M16 27C8 21.5 4 17 4 11.8C4 8.3 6.7 5.5 10 5.5C12.6 5.5 14.8 7 16 9.2C17.2 7 19.4 5.5 22 5.5C25.3 5.5 28 8.3 28 11.8C28 17 24 21.5 16 27Z'])
glyph('health', 'rose', b=[rect(5, 5, 22, 22, 6)], l=['M16 10.5V21.5', 'M10.5 16H21.5'])
glyph('lifebuoy', 'coral', b=[circle(16, 16, 11.5)], l=[circle(16, 16, 5), 'M7.9 7.9L12.5 12.5', 'M24.1 7.9L19.5 12.5', 'M7.9 24.1L12.5 19.5', 'M24.1 24.1L19.5 19.5'])
glyph('laptop', 'sky', b=[rect(6, 7, 20, 14, 2), 'M3.5 23.5H28.5L27 26.5H5Z'])
glyph('chat', 'mint', b=['M6 6H26A2.5 2.5 0 0 1 28.5 8.5V20A2.5 2.5 0 0 1 26 22.5H14L8 27.5V22.5H6A2.5 2.5 0 0 1 3.5 20V8.5A2.5 2.5 0 0 1 6 6Z'],
      d=[circle(11, 14.3, 1.5), circle(16, 14.3, 1.5), circle(21, 14.3, 1.5)])
glyph('gradCap', 'lilac', b=['M16 6L30 12.5L16 19L2 12.5Z'], l=['M8 15.5V21.5C8 23.7 11.6 25.5 16 25.5S24 23.7 24 21.5V15.5', 'M27 13.5V21'])
glyph('bell', 'mango', b=['M8 22V14A8 8 0 0 1 24 14V22L26 24.5H6Z'], l=['M13.5 27.5A2.8 2.8 0 0 0 18.5 27.5', 'M16 4V6'])
glyph('bars', 'sky', b=[rect(7, 16, 4.5, 11, 1.2), rect(13.75, 8.5, 4.5, 18.5, 1.2), rect(20.5, 12.5, 4.5, 14.5, 1.2)], l=['M4.5 27.5H27.5'])
glyph('bank', 'sky', b=['M16 4L28 10H4Z', rect(4, 23, 24, 4.5, 1)], l=['M8 13V20.5', 'M13.3 13V20.5', 'M18.7 13V20.5', 'M24 13V20.5'])
glyph('card', 'lilac', b=[rect(3, 7, 26, 18, 3)], l=['M3 12.5H29', 'M7 20H13'])
glyph('calculator', 'sky', b=[rect(7, 3, 18, 26, 3)], l=[rect(10.5, 6.5, 11, 5, 1)],
      d=[circle(x, y, 1.3) for y in (16.5, 20.5, 24.5) for x in (12, 16, 20)])
glyph('bike', 'coral', b=['M11 16.5Q13 11.5 18 11.5H21L24 16.5Z'], l=[circle(8, 22, 4.5), circle(24, 22, 4.5), 'M8 22L11.5 16.5', 'M24 22L21 11.5L23.5 8.5H26.5'])
glyph('car', 'coral', b=['M4 20V16L7.5 9.5A2 2 0 0 1 9.3 8.5H22.7A2 2 0 0 1 24.5 9.5L28 16V20A1.5 1.5 0 0 1 26.5 21.5H5.5A1.5 1.5 0 0 1 4 20Z'],
      l=['M8 15.5L10 11H22L24 15.5'], d=[circle(9.5, 22.5, 3), circle(22.5, 22.5, 3)])
glyph('brain', 'rose',
      b=['M16 6C13 4 8.5 5 8 8.5C5 9 4 12.5 5.5 15C3.8 17.5 5 21.5 8 22C8.5 25.5 13 27 16 25Z',
         'M16 6C19 4 23.5 5 24 8.5C27 9 28 12.5 26.5 15C28.2 17.5 27 21.5 24 22C23.5 25.5 19 27 16 25Z'],
      l=['M10.5 12C12 12 13 13 13 14.5', 'M10.5 19.5C12 18.5 13.5 18.7 14 20', 'M21.5 12C20 12 19 13 19 14.5', 'M21.5 19.5C20 18.5 18.5 18.7 18 20'])
glyph('fire', 'coral', b=['M16 3.5C17 8.5 23.5 11 23.5 18.5A7.5 7.5 0 0 1 8.5 18.5C8.5 14.5 10.5 12 12.5 10.5C12.5 13 13.5 14.5 15 15C14.5 11 15 7 16 3.5Z'],
      s=[('M16 26A3.3 3.3 0 0 1 12.7 22.7C12.7 20.4 14.6 19.2 15.6 17.6C16.6 19.2 19.3 20.4 19.3 22.7A3.3 3.3 0 0 1 16 26Z', 'mango')])
glyph('flag', 'coral', b=['M7 5H24L20.5 10.5L24 16H7Z'], l=['M7 29V4'])
glyph('globe', 'sky', b=[circle(16, 16, 11.5)], l=[ellipse(16, 16, 5, 11.5), 'M4.5 16H27.5', 'M6.5 10H25.5', 'M6.5 22H25.5'])
glyph('folder', 'mango', b=['M4 8A2 2 0 0 1 6 6H12.5L15.5 9H26A2 2 0 0 1 28 11V25A2 2 0 0 1 26 27H6A2 2 0 0 1 4 25Z'], l=['M4 13H28'])
glyph('building', 'sky', b=[rect(7, 4, 18, 24, 2)], l=['M11.5 9H13.5', 'M18.5 9H20.5', 'M11.5 13.5H13.5', 'M18.5 13.5H20.5', 'M11.5 18H13.5', 'M18.5 18H20.5', 'M14 28V23H18V28'])
glyph('link', 'mint', l=['M13.5 18.5L18.5 13.5', 'M17 9.5L19.5 7A4.6 4.6 0 0 1 26 13.5L23.5 16', 'M15 22.5L12.5 25A4.6 4.6 0 0 1 6 18.5L8.5 16'],
      h=['M17 9.5L19.5 7A4.6 4.6 0 0 1 26 13.5L23.5 16', 'M15 22.5L12.5 25A4.6 4.6 0 0 1 6 18.5L8.5 16'])
glyph('compass', 'sky', b=[circle(16, 16, 11.5)], s=[('M20.5 11.5L18 18L11.5 20.5L14 14Z', 'coral')], l=['M20.5 11.5L18 18L11.5 20.5L14 14Z'])
glyph('clipboard', 'lilac', b=[rect(6, 6, 20, 22, 2.5), rect(11, 3.5, 10, 5, 1.5)], l=['M10.5 15H21.5', 'M10.5 19.5H21.5', 'M10.5 24H17'])
glyph('mail', 'sky', b=[rect(3.5, 7, 25, 18, 2.5)], l=['M4.5 8.5L16 17L27.5 8.5'])
glyph('user', 'lilac', b=[circle(16, 10.5, 5), 'M6 27.5A10 10 0 0 1 26 27.5Z'])
glyph('people', 'lilac', b=[circle(11.5, 11, 4.2), 'M3 27A8.5 8.5 0 0 1 20 27Z', (circle(22, 9.5, 3.6), 'mint'), ('M19.5 18.4A7.4 7.4 0 0 1 29.5 25H22', 'mint')])
glyph('bolt', 'mango', b=['M18 3L7 18H15L13 29L25 13H17Z'])
glyph('medal', 'mango', b=[circle(16, 20, 8)], l=['M11 3.5L14.2 12.6', 'M21 3.5L17.8 12.6', star(16, 20.3, 3.6, 1.6)])
glyph('hourglass', 'sky', b=['M9 5H23C23 10 19.5 12.5 16 16C12.5 12.5 9 10 9 5Z', 'M9 27H23C23 22 19.5 19.5 16 16C12.5 19.5 9 22 9 27Z'], l=['M7 4H25', 'M7 28H25'])
glyph('clock', 'sky', b=[circle(16, 16, 11.5)], l=['M16 10V16.5L20 19'])
glyph('calendar', 'coral', b=[rect(4, 6.5, 24, 21.5, 3)], l=['M4 12.5H28', 'M10.5 4V9', 'M21.5 4V9'], d=[circle(x, y, 1.3) for y in (18, 23) for x in (10.5, 16, 21.5)])
glyph('phone', 'lilac', b=[rect(9, 3, 14, 26, 3.5)], l=['M14 25.5H18'])
glyph('ring', 'lilac', b=['M12.5 7.5L14.5 4.5H17.5L19.5 7.5L16 11.5Z'], l=[circle(16, 20, 8)])
glyph('backpack', 'coral', b=['M8 13A8 8 0 0 1 24 13V26A2 2 0 0 1 22 28H10A2 2 0 0 1 8 26Z'], l=[rect(11, 18, 10, 6, 1.5), 'M13 5.5A3 3 0 0 1 19 5.5'])
glyph('sunrise', 'mango', b=['M8 21A8 8 0 0 1 24 21Z'], l=['M16 5V8', 'M7 10L9 12', 'M25 10L23 12', 'M3.5 21H28.5', 'M8 25.5H24'])
glyph('mic', 'mint', b=[rect(11.5, 3.5, 9, 15, 4.5)], l=['M7.5 14A8.5 8.5 0 0 0 24.5 14', 'M16 22.5V28', 'M12 28H20'])
glyph('target', 'coral', b=[circle(15, 17, 11)], l=[circle(15, 17, 6), 'M15 17L26 6', 'M22 5.5H26.5V10'], d=[circle(15, 17, 2.2)])
glyph('rocket', 'lilac', b=['M16 3.5C21 7 22.5 12 21.5 20H10.5C9.5 12 11 7 16 3.5Z'],
      l=[circle(16, 12, 2.5), 'M10.5 15.5L6.5 20V23.5L10.5 21', 'M21.5 15.5L25.5 20V23.5L21.5 21'],
      s=[('M13.5 22.5L16 28.5L18.5 22.5Z', 'coral')])
glyph('eye', 'sky', b=['M3 16C6.5 9.5 11 7 16 7C21 7 25.5 9.5 29 16C25.5 22.5 21 25 16 25C11 25 6.5 22.5 3 16Z'], d=[circle(16, 16, 4)])
glyph('idCard', 'sky', b=[rect(3, 6, 26, 20, 3)], l=[circle(11, 14, 3), 'M6.5 21.5A4.5 4.5 0 0 1 15.5 21.5', 'M19 12H25', 'M19 16.5H25', 'M19 21H23'])
glyph('upload', 'mint', b=['M4 18H11L13 21H19L21 18H28V26A2 2 0 0 1 26 28H6A2 2 0 0 1 4 26Z'], l=['M16 15V4', 'M11 9L16 4L21 9'])
glyph('download', 'mint', b=['M4 18H11L13 21H19L21 18H28V26A2 2 0 0 1 26 28H6A2 2 0 0 1 4 26Z'], l=['M16 4V15', 'M11 10L16 15L21 10'])
glyph('trash', 'coral', b=['M7.5 9H24.5L23 27A2 2 0 0 1 21 28.8H11A2 2 0 0 1 9 27Z'], l=['M5 9H27', 'M12.5 9V5.5H19.5V9', 'M13.5 14V23', 'M18.5 14V23'])
glyph('pencil', 'mango', b=['M21 4.5L27.5 11L12 26.5L4.5 27.5L5.5 20Z'], l=['M18 7.5L24.5 14'])
glyph('suitcase', 'coral', b=[rect(4, 10, 24, 17, 3)], l=['M11.5 10V6.5A1.5 1.5 0 0 1 13 5H19A1.5 1.5 0 0 1 20.5 6.5V10', 'M10 10V27', 'M22 10V27'])
glyph('books', 'lilac', b=[rect(5, 6, 6, 22, 1.5), (rect(12, 9, 6, 19, 1.5), 'mango'), ('M19.5 9.5L24.5 8.2L28.8 26L23.8 27.3Z', 'sky')])
glyph('headphones', 'lilac', b=[rect(4, 18, 6, 9.5, 2), rect(22, 18, 6, 9.5, 2)], l=['M6 19V16A10 10 0 0 1 26 16V19'])
glyph('smile', 'mango', b=[circle(16, 16, 11.5)], l=['M11 19A6 6 0 0 0 21 19'], d=[circle(12, 13.5, 1.5), circle(20, 13.5, 1.5)])
glyph('piggy', 'rose', b=['M7 14C7 9.5 11.5 7 17 7C22.5 7 27 10 27 15.5C27 18.5 25.5 20.5 23.5 22V26H20V23.5H14V26H10.5V22C8.5 20.7 7.2 19 7 17H4.5V13.5H7Z'],
      l=['M14 10.5H19'], d=[circle(22, 13.5, 1.2)])
glyph('crown', 'mango', b=['M5 11L10.5 16L16 7L21.5 16L27 11L25 25H7Z'], d=[circle(16, 20, 1.6)])
glyph('pin', 'coral', b=['M16 28.5C16 28.5 25 20 25 13A9 9 0 0 0 7 13C7 20 16 28.5 16 28.5Z'], l=[circle(16, 13, 3.2)])
glyph('umbrella', 'sky', b=['M3.5 16A12.5 12.5 0 0 1 28.5 16Z'], l=['M16 16V25.5A2.5 2.5 0 0 1 11 25.5', 'M16 3.5V5'])
glyph('swap', 'mint', l=['M6 11H25L20.5 6.5', 'M26 21H7L11.5 25.5'], h=['M6 11H25', 'M26 21H7'])
glyph('plug', 'mint', b=['M10 11H22V16A6 6 0 0 1 10 16Z'], l=['M13 11V5', 'M19 11V5', 'M16 22V28'])
glyph('basket', 'mango', b=['M5 13H27L24.5 26.5A2 2 0 0 1 22.5 28H9.5A2 2 0 0 1 7.5 26.5Z'], l=['M10 13L14 5', 'M22 13L18 5', 'M12 17.5V23', 'M16 17.5V23', 'M20 17.5V23'])
glyph('pie', 'sky', b=['M15 6.5A11 11 0 1 0 26 17.5H15Z', ('M18 3.5A11 11 0 0 1 29 14.5H18Z', 'mango')])
glyph('scale', 'lilac', b=['M2.5 18H11.5A4.5 4.5 0 0 1 2.5 18Z', 'M20.5 18H29.5A4.5 4.5 0 0 1 20.5 18Z'],
      l=['M16 4V27', 'M10 27H22', 'M5 9H27', 'M7 9L3 18', 'M7 9L11 18', 'M25 9L21 18', 'M25 9L29 18'])
glyph('gold', 'mango', b=['M8 13H24L28 25H4Z'], l=['M11.5 17H20.5'], s=[(spark(25, 6.5, 3.6), 'mango')])
glyph('leaf', 'mint', b=['M6 26C6 14 13 6 27 5C27 18 19 26 6 26Z'], l=['M6 26L18 14'])
glyph('seedling', 'mint', b=['M16 20C10.5 20 7 16.5 7 11C12.5 11 16 14.5 16 20Z', ('M16 17C16 11.5 19.5 8 25 8C25 13.5 21.5 17 16 17Z', 'mint')], l=['M16 28V17'])
glyph('mountain', 'sky', b=['M3 27L12 10L17 18L20.5 13L29 27Z'], l=['M9.8 14.2L12 16L14.3 14.3'], s=[(spark(23, 6, 3.4), 'mango')])
glyph('fort', 'lilac', b=['M5 12H9V9H13V12H19V9H23V12H27V28H5Z'], l=['M13 28V22A3 3 0 0 1 19 22V28'])
glyph('peak', 'mint', b=['M3 27L13 9L19 19L22 14.5L29 27Z'], l=['M13 9V3', 'M13 3.5H19L17.5 5.5L19 7.5H13'])
glyph('scissors', 'coral', l=[circle(8, 9, 3.5), circle(8, 23, 3.5), 'M11 11L27 23', 'M11 21L27 9'], h=[circle(8, 9, 3.5), circle(8, 23, 3.5)])
glyph('search', 'sky', b=[circle(14, 14, 9)], l=['M20.5 20.5L27.5 27.5'])
glyph('settings', 'sky', b=[star(16, 16, 12, 9.2, n=8, rot=-90)], l=[circle(16, 16, 4)])
glyph('hand', 'mint', b=['M4 18H9L15 15.5C16.5 15 18 16 17.5 17.5L17 18.5H22L27 15.5C28.3 14.8 29.5 16.3 28.6 17.4L23.5 23.5C22.8 24.4 21.7 25 20.5 25H9L4 27Z'],
      s=[(circle(17, 8.5, 4.2), 'mango')])

# ---------- writers ----------
def svg_for(name, tone='light', size=32):
    g = G[name]; ink = INK[tone]
    o = OFFSET
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 32 32" fill="none">']
    for dd in g['h']:
        out.append(f'<path d="{dd}" transform="translate({o} {o})" stroke="{PALETTE[g["a"]]}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>')
    for dd, c in g['s']:
        out.append(f'<path d="{dd}" fill="{PALETTE[c or g["a"]]}"/>')
    for dd, c in g['b']:
        out.append(f'<path d="{dd}" transform="translate({o} {o})" fill="{PALETTE[c or g["a"]]}"/>')
        out.append(f'<path d="{dd}" stroke="{ink}" stroke-width="{STROKE}" stroke-linecap="round" stroke-linejoin="round"/>')
    for dd in g['l']:
        out.append(f'<path d="{dd}" stroke="{ink}" stroke-width="{STROKE}" stroke-linecap="round" stroke-linejoin="round"/>')
    for dd in g['d']:
        out.append(f'<path d="{dd}" fill="{ink}"/>')
    out.append('</svg>')
    return ''.join(out)

def write_files():
    os.makedirs(os.path.join(OUT, 'svg', 'light'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'svg', 'dark'), exist_ok=True)
    for n in G:
        for tone in ('light', 'dark'):
            open(os.path.join(OUT, 'svg', tone, f'{n}.svg'), 'w').write(svg_for(n, tone))
    data = {n: {k: v for k, v in g.items() if v} for n, g in G.items()}
    for n, g in data.items():
        if 'b' in g: g['b'] = [[d, c] if c else [d] for d, c in g['b']]
        if 's' in g: g['s'] = [[d, c] if c else [d] for d, c in g['s']]
    ts = ('// GENERATED by brand/glyphs/build_glyphs.py — do not edit by hand (brand rule D-91, see brand/BRAND.md §8).\n'
          '// NeoDreams Glyphs: our own emoji set. Draw them only with <Glyph name="…" /> (web components/Glyph.tsx,\n'
          '// mobile src/components/Glyph.tsx). Never use OS emoji in the UI.\n'
          f'export const GLYPH_INK = {json.dumps(INK)} as const;\n'
          f'export const GLYPH_PALETTE = {json.dumps(PALETTE)} as const;\n'
          'export type GlyphAccent = keyof typeof GLYPH_PALETTE;\n'
          f'export const GLYPH_OFFSET = {OFFSET};\nexport const GLYPH_STROKE = {STROKE};\n'
          'export interface GlyphDef { a: GlyphAccent; b?: [string, GlyphAccent?][]; l?: string[]; d?: string[]; h?: string[]; s?: [string, GlyphAccent?][] }\n'
          f'export const GLYPHS = {json.dumps(data, separators=(",", ":"))} as unknown as Record<GlyphName, GlyphDef>;\n'
          f'export type GlyphName = {" | ".join(repr(n).replace(chr(39), chr(34)) for n in G)};\n'
          f'export const GLYPH_NAMES = Object.keys(GLYPHS) as GlyphName[];\n')
    for p in ('web/src/lib/glyphs.ts', 'mobile/src/lib/glyphs.ts'):
        open(os.path.join(ROOT, p), 'w').write(ts)

def sheet():
    try:
        import cairosvg
    except ImportError:
        return
    names = list(G); cols = 12; cell = 96; rows = math.ceil(len(names) / cols)
    W = cols * cell; H = rows * cell * 2 + 80
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><rect width="{W}" height="{H/2}" fill="#FAF8F3"/>'
             f'<rect y="{H/2}" width="{W}" height="{H/2}" fill="#0B2F2A"/>']
    for half, tone in ((0, 'light'), (1, 'dark')):
        for i, n in enumerate(names):
            x = (i % cols) * cell + 16; y = half * H / 2 + (i // cols) * cell + 12
            inner = svg_for(n, tone, 64).replace('<svg ', f'<svg x="{x}" y="{y}" ', 1)
            parts.append(inner)
            parts.append(f'<text x="{x+32}" y="{y+80}" font-family="Helvetica" font-size="10" text-anchor="middle" fill="{"#1A2421" if tone=="light" else "#F7F5F0"}">{n}</text>')
    parts.append('</svg>')
    cairosvg.svg2png(bytestring=''.join(parts).encode(), write_to=os.path.join(OUT, 'glyph-sheet.png'))

if __name__ == '__main__':
    write_files(); sheet()
    print(f'{len(G)} glyphs written')
