# NeoDreams logo animation — one generator for every animated format (brand rule D-82 / D-83).
# Reads the locked geometry + colours from brand/brand-tokens.json (written by build_logo.py), so the animation can
# never drift from the logo. Writes Lottie JSON, animated SVG, and MP4 / WebM / GIF renders.
#   python3 brand/logo/animation/build_animation.py        (needs: pip install cairosvg lottie; ffmpeg for video)
import os, re, json, math, subprocess, shutil, tempfile
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
T = json.load(open(os.path.join(ROOT, 'brand', 'brand-tokens.json')))
OUT = HERE
FPS = 60
SC = 10  # Lottie comps are 1000 px tall: logo grid × 10

# ---- THE TIMING (frames @ 60 fps). Web/mobile components use the same numbers in ms (frame × 16.67). ------------
TIMING = {
    'tile': {'fade': (0, 9), 'scale': (0, 12), 'from': 92},
    'bars': {'starts': [9, 14, 19], 'peak': 18, 'end': 26, 'overshoot': 106},
    'spark': {'start': 36, 'peak': 47, 'end': 54, 'peakScale': 115, 'fromRot': -60},
    'twinkle': [(0, 100, 0), (6, 85, 0), (13, 112, 12), (22, 100, 0)],   # (frame offset, scale %, rotation °)
    'introTwinkleAt': 60, 'introEnd': 90,
    'word': {'start': 40, 'end': 66, 'dx': -30},
    'loopLen': 180,
    'loader': {'len': 72, 'stagger': 8, 'down': 12, 'up': 24, 'low': 55, 'spark': 30},
}
EASE_IOS = ([0.32], [0.72], [0.0], [1.0])   # out.x, out.y, in.x, in.y  = cubic-bezier(0.32, 0.72, 0, 1)

# ---- SVG path → cubic segments (handles the commands our generator emits) ----------------------------------
def _arc_to_cubics(x1, y1, rx, ry, phi, fa, fs, x2, y2):
    # SVG F.6.5 endpoint → centre, circles/ellipses without rotation (phi = 0 in our paths)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = dx, dy
    lam = (x1p ** 2) / rx ** 2 + (y1p ** 2) / ry ** 2
    if lam > 1: rx *= math.sqrt(lam); ry *= math.sqrt(lam)
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    co = math.sqrt(max(0, num / den)) * (-1 if fa == fs else 1)
    cxp, cyp = co * rx * y1p / ry, -co * ry * x1p / rx
    cx, cy = cxp + (x1 + x2) / 2, cyp + (y1 + y2) / 2
    ang = lambda ux, uy, vx, vy: math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not fs and dt > 0: dt -= 2 * math.pi
    if fs and dt < 0: dt += 2 * math.pi
    n = max(1, math.ceil(abs(dt) / (math.pi / 2))); d = dt / n; out = []
    for i in range(n):
        a1, a2 = t1 + i * d, t1 + (i + 1) * d; k = 4 / 3 * math.tan((a2 - a1) / 4)
        p1 = (cx + rx * math.cos(a1), cy + ry * math.sin(a1)); p2 = (cx + rx * math.cos(a2), cy + ry * math.sin(a2))
        c1 = (p1[0] - k * rx * math.sin(a1), p1[1] + k * ry * math.cos(a1)); c2 = (p2[0] + k * rx * math.sin(a2), p2[1] - k * ry * math.cos(a2))
        out.append((c1, c2, p2))
    return out

def parse(d):
    toks = re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?', d)
    i = 0; cur = (0, 0); start = (0, 0); subs = []; seg = []; cmd = None
    def num():
        nonlocal i; v = float(toks[i]); i += 1; return v
    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]): cmd = toks[i]; i += 1
        if cmd in 'Mm':
            if seg: subs.append(seg)
            x, y = num(), num()
            cur = (cur[0] + x, cur[1] + y) if cmd == 'm' else (x, y); start = cur; seg = []
            cmd = 'l' if cmd == 'm' else 'L'
        elif cmd in 'Ll':
            x, y = num(), num(); p = (cur[0] + x, cur[1] + y) if cmd == 'l' else (x, y); seg.append((cur, cur, p, p)); cur = p
        elif cmd in 'Hh':
            x = num(); p = (cur[0] + x if cmd == 'h' else x, cur[1]); seg.append((cur, cur, p, p)); cur = p
        elif cmd in 'Vv':
            y = num(); p = (cur[0], cur[1] + y if cmd == 'v' else y); seg.append((cur, cur, p, p)); cur = p
        elif cmd in 'Cc':
            v = [num() for _ in range(6)]
            if cmd == 'c': v = [v[0] + cur[0], v[1] + cur[1], v[2] + cur[0], v[3] + cur[1], v[4] + cur[0], v[5] + cur[1]]
            seg.append((cur, (v[0], v[1]), (v[2], v[3]), (v[4], v[5]))); cur = (v[4], v[5])
        elif cmd in 'Qq':
            v = [num() for _ in range(4)]
            if cmd == 'q': v = [v[0] + cur[0], v[1] + cur[1], v[2] + cur[0], v[3] + cur[1]]
            q, p = (v[0], v[1]), (v[2], v[3])
            c1 = (cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1])); c2 = (p[0] + 2 / 3 * (q[0] - p[0]), p[1] + 2 / 3 * (q[1] - p[1]))
            seg.append((cur, c1, c2, p)); cur = p
        elif cmd in 'Aa':
            rx, ry, phi, fa, fs, x, y = [num() for _ in range(7)]
            p = (cur[0] + x, cur[1] + y) if cmd == 'a' else (x, y)
            for c1, c2, e in _arc_to_cubics(cur[0], cur[1], rx, ry, phi, int(fa), int(fs), p[0], p[1]): seg.append((cur, c1, c2, e)); cur = e
        elif cmd in 'Zz':
            if seg:
                if math.dist(cur, start) > 1e-6: seg.append((cur, cur, start, start))
                subs.append(seg); seg = []
            cur = start
        else: raise ValueError(cmd)
    if seg: subs.append(seg)
    return subs

def lottie_shapes(d, dx=0.0):
    out = []
    for seg in parse(d):
        v, ii, oo = [], [], []
        for k, (p0, c1, c2, p1) in enumerate(seg):
            v.append([(p0[0] + dx) * SC, p0[1] * SC]); oo.append([(c1[0] - p0[0]) * SC, (c1[1] - p0[1]) * SC])
            ii.append([0, 0])
        for k, (p0, c1, c2, p1) in enumerate(seg):
            ii[(k + 1) % len(seg)] = [(c2[0] - p1[0]) * SC, (c2[1] - p1[1]) * SC]
        out.append({'ty': 'sh', 'ks': {'a': 0, 'k': {'i': ii, 'o': oo, 'v': v, 'c': True}}})
    return out

# ---- Lottie helpers --------------------------------------------------------------------------------------
def rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1]
def static(v): return {'a': 0, 'k': v}
def anim(keys):  # keys: [(frame, value-list)]
    ks = []
    for n, (t, s) in enumerate(keys):
        k = {'t': t, 's': s}
        if n < len(keys) - 1:
            dim = len(s); ox, oy, ix, iy = EASE_IOS
            k['o'] = {'x': ox * dim, 'y': oy * dim}; k['i'] = {'x': ix * dim, 'y': iy * dim}
        ks.append(k)
    return {'a': 1, 'k': ks}
def tr(): return {'ty': 'tr', 'p': static([0, 0]), 'a': static([0, 0]), 's': static([100, 100]), 'r': static(0), 'o': static(100), 'sk': static(0), 'sa': static(0)}
def layer(ind, name, shapes, color, op, anchor, p=None, s=None, r=None, o=None):
    return {'ddd': 0, 'ind': ind, 'ty': 4, 'nm': name, 'sr': 1, 'ao': 0, 'ip': 0, 'op': op, 'st': 0, 'bm': 0,
            'ks': {'o': o or static(100), 'r': r or static(0), 'p': p or static(anchor + [0]), 'a': static(anchor + [0]), 's': s or static([100, 100, 100])},
            'shapes': [{'ty': 'gr', 'nm': name, 'it': shapes + [{'ty': 'fl', 'c': static(rgb(color)), 'o': static(100), 'r': 1}, tr()]}]}
def comp(name, w, layers, op):
    return {'v': '5.7.0', 'fr': FPS, 'ip': 0, 'op': op, 'w': w, 'h': 1000, 'nm': name, 'ddd': 0, 'assets': [], 'layers': layers,
            'meta': {'g': 'NeoDreams brand/logo/animation/build_animation.py (D-83)'}}

BAR_BOX = [(20, 59, 14, 24), (41.5, 47, 14, 36), (63, 35, 14, 48)]   # x, y, w, h — matches brand-tokens bars
SPARK_C = [70 * SC, 22 * SC]

def bars_layers(op, mode, start_ind):
    L = []
    for i, (x, y, w, h) in enumerate(BAR_BOX):
        anchor = [(x + w / 2) * SC, (y + h) * SC]
        if mode == 'intro':
            st = TIMING['bars']['starts'][i]; b = TIMING['bars']
            s = anim([(0, [100, 0, 100]), (st, [100, 0, 100]), (st + b['peak'], [100, b['overshoot'], 100]), (st + b['end'], [100, 100, 100])])
        elif mode == 'loader':
            lo = TIMING['loader']; t0 = i * lo['stagger']
            s = anim([(0, [100, 100, 100]), (t0, [100, 100, 100]), (t0 + lo['down'], [100, lo['low'], 100]), (t0 + lo['up'], [100, 100, 100]), (lo['len'], [100, 100, 100])])
        else:
            s = None
        L.append(layer(start_ind + i, f'bar {i + 1}', lottie_shapes(T['bars'][i]), T['ramp']['dark'][i], op, anchor, s=s))
    return L

def spark_layer(op, mode, ind):
    sp = TIMING['spark']; tw = TIMING['twinkle']
    if mode == 'intro':
        at = TIMING['introTwinkleAt']
        sk = [(0, [0, 0, 100]), (sp['start'], [0, 0, 100]), (sp['start'] + sp['peak'] - sp['start'], [sp['peakScale']] * 2 + [100]), (sp['end'], [100, 100, 100])]
        sk += [(at + f, [sc, sc, 100]) for f, sc, _ in tw]
        rk = [(0, [sp['fromRot']]), (sp['start'], [sp['fromRot']]), (sp['peak'], [0])] + [(at + f, [r]) for f, _, r in tw]
        return layer(ind, 'spark', lottie_shapes(T['sparkPath']), T['spark']['dark'], op, SPARK_C, s=anim(sk), r=anim(rk))
    if mode == 'loop':
        return layer(ind, 'spark', lottie_shapes(T['sparkPath']), T['spark']['dark'], op, SPARK_C,
                     s=anim([(f, [sc, sc, 100]) for f, sc, _ in tw] + [(TIMING['loopLen'], [100, 100, 100])]),
                     r=anim([(f, [r]) for f, _, r in tw] + [(TIMING['loopLen'], [0])]))
    lo = TIMING['loader']; a = lo['spark']
    return layer(ind, 'spark', lottie_shapes(T['sparkPath']), T['spark']['dark'], op, SPARK_C,
                 s=anim([(0, [100, 100, 100]), (a, [100, 100, 100]), (a + 10, [125, 125, 100]), (a + 22, [100, 100, 100]), (lo['len'], [100, 100, 100])]),
                 r=anim([(0, [0]), (a, [0]), (a + 10, [15]), (a + 22, [0]), (lo['len'], [0])]))

def tile_layer(op, mode, ind):
    tl = TIMING['tile']
    if mode == 'intro':
        return layer(ind, 'tile', lottie_shapes(T['tile']), T['colors']['pine'], op, [500, 500],
                     o=anim([(tl['fade'][0], [0]), (tl['fade'][1], [100])]),
                     s=anim([(tl['scale'][0], [tl['from']] * 2 + [100]), (tl['scale'][1], [100, 100, 100])]))
    return layer(ind, 'tile', lottie_shapes(T['tile']), T['colors']['pine'], op, [500, 500])

def mark_anim(mode):
    op = {'intro': TIMING['introEnd'], 'loop': TIMING['loopLen'], 'loader': TIMING['loader']['len']}[mode]
    layers = [spark_layer(op, mode, 1)] + bars_layers(op, mode, 2)[::-1] + [tile_layer(op, mode, 5)]   # Lottie: first layer = top
    return comp(f'NeoDreams mark {mode}', 1000, layers, op)

def lockup_anim(dark):
    op = TIMING['introEnd'] + 6; L = T['lockup']; w = TIMING['word']
    text = []
    for n, (key, col) in enumerate([('neo', '#FFFFFF' if dark else T['colors']['pine']), ('dreams', T['colors']['mint'] if dark else T['colors']['pine'])]):
        text.append(layer(10 + n, f'word {key}', lottie_shapes(L[key]), col, op, [0, 0],
                          p=anim([(0, [w['dx'] * SC / 10, 0, 0]), (w['start'] + n * 4, [w['dx'] * SC / 10, 0, 0]), (w['end'] + n * 4, [0, 0, 0])]),
                          o=anim([(0, [0]), (w['start'] + n * 4, [0]), (w['end'] + n * 4, [100])])))
    layers = text + [spark_layer(op, 'intro', 1)] + bars_layers(op, 'intro', 2)[::-1] + [tile_layer(op, 'intro', 5)]
    return comp(f'NeoDreams lockup intro {"dark" if dark else "light"}', L['width'] * SC, layers, op)

files = {
    'neodreams-mark-intro.json': mark_anim('intro'),
    'neodreams-mark-loop.json': mark_anim('loop'),
    'neodreams-loader.json': mark_anim('loader'),
    'neodreams-lockup-intro-dark.json': lockup_anim(True),
    'neodreams-lockup-intro-light.json': lockup_anim(False),
}
for n, a in files.items(): json.dump(a, open(os.path.join(OUT, n), 'w'), separators=(',', ':'))

# ---- Animated SVG (CSS inside the SVG — works in <img>, browsers, Notion, GitHub, Figma import as static) -------
ms = lambda f: round(f * 1000 / FPS)
b = TIMING['bars']; sp = TIMING['spark']
def svg_anim(lockup=False, dark=True, loader=False):
    L = T['lockup']; W = L['width'] if lockup else 100
    css = f'''
.nd-tile{{transform-box:fill-box;transform-origin:50% 50%;animation:nd-tile {ms(12)}ms cubic-bezier(.32,.72,0,1) both}}
.nd-bar{{transform-box:fill-box;transform-origin:50% 100%;animation:nd-bar {ms(b['end'])}ms cubic-bezier(.32,.72,0,1) both}}
.nd-b1{{animation-delay:{ms(b['starts'][0])}ms}}.nd-b2{{animation-delay:{ms(b['starts'][1])}ms}}.nd-b3{{animation-delay:{ms(b['starts'][2])}ms}}
.nd-spark{{transform-box:fill-box;transform-origin:50% 50%;animation:nd-pop {ms(sp['end'] - sp['start'])}ms cubic-bezier(.32,.72,0,1) {ms(sp['start'])}ms both,nd-twinkle 3s cubic-bezier(.32,.72,0,1) {ms(TIMING['introTwinkleAt'])}ms infinite}}
.nd-word{{animation:nd-word {ms(TIMING['word']['end'] - TIMING['word']['start'])}ms cubic-bezier(.32,.72,0,1) {ms(TIMING['word']['start'])}ms both}}
@keyframes nd-tile{{from{{opacity:0;transform:scale(.92)}}to{{opacity:1;transform:none}}}}
@keyframes nd-bar{{0%{{transform:scaleY(0)}}70%{{transform:scaleY(1.06)}}100%{{transform:scaleY(1)}}}}
@keyframes nd-pop{{0%{{transform:scale(0) rotate({sp['fromRot']}deg)}}60%{{transform:scale(1.15) rotate(0)}}100%{{transform:scale(1)}}}}
@keyframes nd-twinkle{{0%{{transform:scale(1) rotate(0)}}4%{{transform:scale(.85)}}8%{{transform:scale(1.12) rotate(12deg)}}13%,100%{{transform:scale(1) rotate(0)}}}}
@keyframes nd-word{{from{{opacity:0;transform:translateX(-3px)}}to{{opacity:1;transform:none}}}}
@media (prefers-reduced-motion:reduce){{.nd-tile,.nd-bar,.nd-spark,.nd-word{{animation:none}}}}'''
    if loader:
        lo = TIMING['loader']; dur = ms(lo['len'])
        css = f'''
.nd-bar{{transform-box:fill-box;transform-origin:50% 100%;animation:nd-load {dur}ms cubic-bezier(.32,.72,0,1) infinite}}
.nd-b2{{animation-delay:{ms(lo['stagger'])}ms}}.nd-b3{{animation-delay:{ms(2 * lo['stagger'])}ms}}
.nd-spark{{transform-box:fill-box;transform-origin:50% 50%;animation:nd-tw {dur}ms cubic-bezier(.32,.72,0,1) infinite}}
@keyframes nd-load{{0%,{round(lo['up'] / lo['len'] * 100)}%,100%{{transform:scaleY(1)}}{round(lo['down'] / lo['len'] * 100)}%{{transform:scaleY({lo['low'] / 100})}}}}
@keyframes nd-tw{{0%,{round(lo['spark'] / lo['len'] * 100)}%,{round((lo['spark'] + 22) / lo['len'] * 100)}%,100%{{transform:scale(1) rotate(0)}}{round((lo['spark'] + 10) / lo['len'] * 100)}%{{transform:scale(1.25) rotate(15deg)}}}}
@media (prefers-reduced-motion:reduce){{.nd-bar,.nd-spark{{animation:none}}}}'''
    body = f'<g class="nd-tile"><path d="{T["tile"]}" fill="{T["colors"]["pine"]}"/>' + (f'<path d="{T["tile"]}" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1"/>' if lockup and dark else '') + '</g>'
    body += ''.join(f'<path class="nd-bar nd-b{i + 1}" d="{d}" fill="{c}"/>' for i, (d, c) in enumerate(zip(T['bars'], T['ramp']['dark'])))
    body += f'<path class="nd-spark" d="{T["sparkPath"]}" fill="{T["spark"]["dark"]}"/>'
    if lockup:
        body += f'<g class="nd-word"><path d="{L["neo"]}" fill="{"#FFFFFF" if dark else T["colors"]["pine"]}"/><path d="{L["dreams"]}" fill="{T["colors"]["mint"] if dark else T["colors"]["pine"]}"/></g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W * 2}" height="200" viewBox="0 0 {W} 100" role="img" aria-label="NeoDreams"><style>{css}</style>{body}</svg>'
open(os.path.join(OUT, 'neodreams-mark-animated.svg'), 'w').write(svg_anim())
open(os.path.join(OUT, 'neodreams-lockup-animated-dark.svg'), 'w').write(svg_anim(True, True))
open(os.path.join(OUT, 'neodreams-lockup-animated-light.svg'), 'w').write(svg_anim(True, False))
open(os.path.join(OUT, 'neodreams-loader.svg'), 'w').write(svg_anim(loader=True))

HAIR = f'<path d="{T["tile"]}" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="0.6"/>'   # tile edge on pine (BRAND.md)

# ---- Video / GIF renders (frames drawn from the same timeline) -------------------------------------------
def bez(t, p1x=.32, p1y=.72, p2x=0, p2y=1):
    lo, hi = 0.0, 1.0
    for _ in range(40):
        m = (lo + hi) / 2; x = 3 * (1 - m) ** 2 * m * p1x + 3 * (1 - m) * m * m * p2x + m ** 3
        lo, hi = (m, hi) if x < t else (lo, m)
    m = (lo + hi) / 2; return 3 * (1 - m) ** 2 * m * p1y + 3 * (1 - m) * m * m * p2y + m ** 3
def kv(keys, f):  # keys [(frame, value)] with iOS ease between
    if f <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if f <= t1: e = bez((f - t0) / (t1 - t0)) if t1 > t0 else 1; return v0 + (v1 - v0) * e
    return keys[-1][1]
def frame_svg(f, mode='intro', lockup=False, dark=True, bg=None, W=None, H=None, hair=None):
    tl = TIMING['tile']; L = T['lockup']; cw = (L['width'] if lockup else 100)
    g = ''
    hairline = HAIR if (hair if hair is not None else bg == T['colors']['pine950']) else ''
    if mode == 'intro':
        o = kv([(tl['fade'][0], 0), (tl['fade'][1], 1)], f); s = kv([(tl['scale'][0], tl['from'] / 100), (tl['scale'][1], 1)], f)
    else: o, s = 1, 1
    g += f'<g opacity="{o:.3f}" transform="translate(50 50) scale({s:.4f}) translate(-50 -50)"><path d="{T["tile"]}" fill="{T["colors"]["pine"]}"/>{hairline}</g>'
    for i, (x, y, w, h) in enumerate(BAR_BOX):
        if mode == 'intro':
            st = TIMING['bars']['starts'][i]; bb = TIMING['bars']
            sy = kv([(st, 0), (st + bb['peak'], bb['overshoot'] / 100), (st + bb['end'], 1)], f)
        elif mode == 'loader':
            lo = TIMING['loader']; t0 = i * lo['stagger']
            sy = kv([(t0, 1), (t0 + lo['down'], lo['low'] / 100), (t0 + lo['up'], 1), (lo['len'], 1)], f)
        else: sy = 1
        by = y + h
        g += f'<g transform="translate(0 {by}) scale(1 {max(sy, 0.0001):.4f}) translate(0 {-by})"><path d="{T["bars"][i]}" fill="{T["ramp"]["dark"][i]}"/></g>'
    sp = TIMING['spark']; tw = TIMING['twinkle']
    if mode == 'intro':
        at = TIMING['introTwinkleAt']
        sc = kv([(sp['start'], 0), (sp['peak'], sp['peakScale'] / 100), (sp['end'], 1)] + [(at + a, b_ / 100) for a, b_, _ in tw], f)
        rot = kv([(sp['start'], sp['fromRot']), (sp['peak'], 0)] + [(at + a, r) for a, _, r in tw], f)
    elif mode == 'loop':
        sc = kv([(a, b_ / 100) for a, b_, _ in tw], f % TIMING['loopLen']); rot = kv([(a, r) for a, _, r in tw], f % TIMING['loopLen'])
    else:
        lo = TIMING['loader']; a = lo['spark']; sc = kv([(a, 1), (a + 10, 1.25), (a + 22, 1)], f); rot = kv([(a, 0), (a + 10, 15), (a + 22, 0)], f)
    g += f'<g transform="translate(70 22) rotate({rot:.2f}) scale({max(sc, 0.0001):.4f}) translate(-70 -22)"><path d="{T["sparkPath"]}" fill="{T["spark"]["dark"]}"/></g>'
    if lockup:
        w = TIMING['word']
        for n, (key, col) in enumerate([('neo', '#FFFFFF' if dark else T['colors']['pine']), ('dreams', T['colors']['mint'] if dark else T['colors']['pine'])]):
            p = kv([(w['start'] + n * 4, 0), (w['end'] + n * 4, 1)], f)
            g += f'<g opacity="{p:.3f}" transform="translate({(1 - p) * w["dx"] / 10:.3f} 0)"><path d="{L[key]}" fill="{col}"/></g>'
    W = W or cw * 10; H = H or 1000
    sc_ = min(W / cw, H / 100) * 0.62; ox = (W - cw * sc_) / 2; oy = (H - 100 * sc_) / 2
    bgr = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}">{bgr}<g transform="translate({ox:.2f} {oy:.2f}) scale({sc_:.4f})">{g}</g></svg>'

def render(name, frames, **kw):
    tmp = tempfile.mkdtemp()
    for f in range(frames):
        cairosvg.svg2png(bytestring=frame_svg(f, **kw).encode(), write_to=f'{tmp}/f{f:04d}.png')
    return tmp

if shutil.which('ffmpeg'):
    R = os.path.join(OUT, 'renders'); os.makedirs(R, exist_ok=True)
    PINE950 = T['colors']['pine950']; hold = 60   # 1 s hold after the intro
    def ff(*a): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *a], check=True)
    # Mark intro: 1080², pine background (MP4) + transparent (WebM, MOV-ready PNG frames)
    tmp = render('mark', TIMING['introEnd'] + hold, W=1080, H=1080, bg=PINE950)
    ff('-framerate', str(FPS), '-i', f'{tmp}/f%04d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', f'{R}/neodreams-mark-intro-1080.mp4')
    ff('-i', f'{R}/neodreams-mark-intro-1080.mp4', '-vf', 'fps=30,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', f'{R}/neodreams-mark-intro.gif')
    tmp = render('mark-a', TIMING['introEnd'] + hold, W=1080, H=1080)
    ff('-framerate', str(FPS), '-i', f'{tmp}/f%04d.png', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24', f'{R}/neodreams-mark-intro-transparent.webm')
    # Lockup intro: 1920×1080 dark + light
    for dark, bg, tag in [(True, PINE950, 'dark'), (False, T['colors']['paper'], 'light')]:
        tmp = render('lock', TIMING['introEnd'] + hold, lockup=True, dark=dark, W=1920, H=1080, bg=bg)
        ff('-framerate', str(FPS), '-i', f'{tmp}/f%04d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', f'{R}/neodreams-lockup-intro-{tag}-1080p.mp4')
    # Story / reel format 1080×1920
    tmp = render('story', TIMING['introEnd'] + hold, lockup=True, dark=True, W=1080, H=1920, bg=PINE950)
    ff('-framerate', str(FPS), '-i', f'{tmp}/f%04d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', f'{R}/neodreams-lockup-intro-story-1080x1920.mp4')
    # Loader GIF (transparent-ish on pine)
    tmp = render('loader', TIMING['loader']['len'], mode='loader', W=400, H=400, bg=PINE950)
    ff('-framerate', str(FPS), '-i', f'{tmp}/f%04d.png', '-vf', 'fps=30,split[a][b];[a]palettegen[p];[b][p]paletteuse', '-loop', '0', f'{R}/neodreams-loader.gif')
print('ok', list(files))
