#!/usr/bin/env python3
"""NeoDreams game animations as Lottie JSON (D-91) — made by us, in the glyph palette, tiny files.

  levelup.json   level cleared: ring burst + flying sparks + star pop (plays once, ~1.2 s)
  confetti.json  golden card / world cleared: confetti rain (plays once, ~1.6 s)
  coin.json      spinning coin for XP / rewards (loops)

Run from the project root:  python3 brand/lottie/build_lottie.py .
Writes brand/lottie/*.json, web/public/lottie/*.json, mobile/assets/lottie/*.json. Never hand-edit the outputs.
"""
import json, math, os, random, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
PAL = {'mango': '#FFB547', 'coral': '#FF7A5C', 'sky': '#5AB0FF', 'mint': '#4ECCAE', 'lilac': '#A58BFF', 'rose': '#FF6B8B',
       'ink': '#1A2421', 'gold': '#F5B83D', 'golddeep': '#C98A1E', 'white': '#FFFFFF'}
EASE_OUT = {'o': {'x': [0.32], 'y': [0.72]}, 'i': {'x': [0.0], 'y': [1.0]}}   # brand curve (0.32, 0.72, 0, 1)
EASE_IO = {'o': {'x': [0.45], 'y': [0]}, 'i': {'x': [0.55], 'y': [1]}}

def rgb(h, a=1):
    h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [a]

def static(v): return {'a': 0, 'k': v}

def anim(*frames, ease=EASE_OUT):
    """frames: (t, value). value is a list."""
    ks = []
    for i, (t, v) in enumerate(frames):
        k = {'t': t, 's': v if isinstance(v, list) else [v]}
        if i < len(frames) - 1:
            k.update({'o': ease['o'], 'i': ease['i']})
        ks.append(k)
    return {'a': 1, 'k': ks}

def tr(): return {'ty': 'tr', 'p': static([0, 0]), 'a': static([0, 0]), 's': static([100, 100]), 'r': static(0), 'o': static(100)}

def fill(c, a=100): return {'ty': 'fl', 'c': static(rgb(c)), 'o': static(a), 'r': 1}

def stroke(c, w): return {'ty': 'st', 'c': static(rgb(c)), 'o': static(100), 'w': static(w), 'lc': 2, 'lj': 2}

def ellipse(w, h=None): return {'ty': 'el', 'p': static([0, 0]), 's': static([w, h or w])}

def rect(w, h, r=0): return {'ty': 'rc', 'p': static([0, 0]), 's': static([w, h]), 'r': static(r)}

def path(verts, ins=None, outs=None, closed=True):
    n = len(verts)
    return {'ty': 'sh', 'ks': static({'v': verts, 'i': ins or [[0, 0]] * n, 'o': outs or [[0, 0]] * n, 'c': closed})}

def spark_path(R, pinch=0.28):
    k = R * pinch   # inner corner radius: smaller = sharper spark
    pts, ins, outs = [], [], []
    for a in range(4):
        ang = math.radians(-90 + a * 90)
        tip = [R * math.cos(ang), R * math.sin(ang)]
        pts.append(tip); ins.append([0, 0]); outs.append([0, 0])
        mid = math.radians(-45 + a * 90)
        pts.append([k * math.cos(mid), k * math.sin(mid)]); ins.append([0, 0]); outs.append([0, 0])
    return path(pts, ins, outs)

def star_path(R, r, n=5):
    pts = []
    for i in range(n * 2):
        rad = R if i % 2 == 0 else r
        a = math.radians(-90 + i * 180 / n)
        pts.append([rad * math.cos(a), rad * math.sin(a)])
    return path(pts)

def group(*items): return {'ty': 'gr', 'it': list(items) + [tr()]}

def layer(ind, name, shapes, p, s=None, r=None, o=None, ip=0, op=600):
    return {'ddd': 0, 'ind': ind, 'ty': 4, 'nm': name, 'sr': 1, 'ao': 0, 'bm': 0, 'st': 0, 'ip': ip, 'op': op,
            'ks': {'o': o or static(100), 'r': r or static(0), 'p': p if isinstance(p, dict) else static(p + [0]),
                   'a': static([0, 0, 0]), 's': s or static([100, 100, 100])},
            'shapes': shapes}

def comp(name, w, h, op, layers, fr=60):
    # Lottie draws the first layer on top
    return {'v': '5.7.4', 'fr': fr, 'ip': 0, 'op': op, 'w': w, 'h': h, 'nm': name, 'ddd': 0, 'assets': [], 'layers': layers}

# ---------- levelup ----------
def levelup():
    W = H = 400; cx = cy = 200; L = []; ind = 1
    # centre star pop (top)
    L.append(layer(ind, 'star', [group(star_path(46, 20), fill(PAL['mango'])), group(star_path(46, 20), stroke(PAL['ink'], 6))],
                   [cx, cy], s=anim((6, [0, 0, 100]), (22, [125, 125, 100]), (32, [100, 100, 100]), (56, [100, 100, 100]), (72, [0, 0, 100])),
                   r=anim((6, -40), (32, 0)), op=75)); ind += 1
    # flying sparks
    cols = ['mint', 'coral', 'sky', 'lilac', 'mango', 'rose', 'mint', 'coral']
    for i in range(8):
        a = math.radians(i * 45 + 22.5); d = 150
        L.append(layer(ind, f'spark{i}', [group(spark_path(16), fill(PAL[cols[i]]))],
                       anim((4, [cx, cy, 0]), (40, [cx + d * math.cos(a), cy + d * math.sin(a), 0])),
                       s=anim((4, [40, 40, 100]), (18, [120, 120, 100]), (44, [0, 0, 100])),
                       r=anim((4, 0), (44, 180)), op=75)); ind += 1
    # small coins
    for i in range(6):
        a = math.radians(i * 60); d = 110
        L.append(layer(ind, f'coin{i}', [group(ellipse(18), fill(PAL['gold'])), group(ellipse(18), stroke(PAL['golddeep'], 3))],
                       anim((10, [cx, cy, 0]), (46, [cx + d * math.cos(a), cy + d * math.sin(a) - 20, 0])),
                       o=anim((10, 100), (40, 100), (56, 0)), op=75)); ind += 1
    # ring
    L.append(layer(ind, 'ring', [group(ellipse(100), stroke(PAL['mint'], 10))], [cx, cy],
                   s=anim((0, [20, 20, 100]), (34, [300, 300, 100])), o=anim((0, 100), (34, 0)), op=75)); ind += 1
    L.append(layer(ind, 'ring2', [group(ellipse(100), stroke(PAL['mango'], 6))], [cx, cy],
                   s=anim((8, [20, 20, 100]), (44, [250, 250, 100])), o=anim((8, 100), (44, 0)), op=75)); ind += 1
    return comp('NeoDreams level up', W, H, 75, L)

# ---------- confetti ----------
def confetti():
    W, H = 400, 600; L = []; random.seed(7); cols = ['mango', 'coral', 'sky', 'mint', 'lilac', 'rose']
    for i in range(30):
        x = 20 + (i * 47) % 360 + random.uniform(-8, 8)
        delay = random.randint(0, 18); dur = random.randint(60, 82)
        shape = group(rect(10, 16, 2) if i % 3 else ellipse(11), fill(PAL[cols[i % 6]]))
        if i % 5 == 0: shape = group(spark_path(10), fill(PAL[cols[(i + 2) % 6]]))
        drift = random.uniform(-50, 50)
        L.append(layer(i + 1, f'bit{i}', [shape],
                       anim((delay, [x, -20, 0]), (delay + dur, [x + drift, H + 30, 0]), ease={'o': {'x': [0.2], 'y': [0.4]}, 'i': {'x': [0.6], 'y': [1]}}),
                       r=anim((delay, random.randint(0, 90)), (delay + dur, random.randint(360, 720)), ease=EASE_IO),
                       s=anim((delay, [100, 100, 100]), (delay + dur / 2, [100, -100 if i % 2 else 100, 100]), (delay + dur, [100, 100, 100]), ease=EASE_IO),
                       op=100))
    return comp('NeoDreams confetti', W, H, 100, L)

# ---------- coin ----------
def coin():
    W = H = 200; L = []
    body = [group(spark_path(26), fill(PAL['white'])),
            group(ellipse(110), stroke(PAL['golddeep'], 8)),
            group(ellipse(110), fill(PAL['gold']))]
    L.append(layer(1, 'coin', body, [100, 100],
                   s=anim((0, [100, 100, 100]), (30, [8, 100, 100]), (60, [100, 100, 100]), ease=EASE_IO), op=60))
    L.append(layer(2, 'shadow', [group(ellipse(90, 14), fill(PAL['ink'], 15))], [100, 172],
                   s=anim((0, [100, 100, 100]), (30, [30, 100, 100]), (60, [100, 100, 100]), ease=EASE_IO), op=60))
    return comp('NeoDreams coin', W, H, 60, L)

if __name__ == '__main__':
    outs = {'levelup': levelup(), 'confetti': confetti(), 'coin': coin()}
    for d in ('brand/lottie', 'web/public/lottie', 'mobile/assets/lottie'):
        os.makedirs(os.path.join(ROOT, d), exist_ok=True)
        for n, c in outs.items():
            json.dump(c, open(os.path.join(ROOT, d, f'{n}.json'), 'w'), separators=(',', ':'))
    for n in outs:
        print(n, os.path.getsize(os.path.join(ROOT, 'brand/lottie', f'{n}.json')), 'bytes')
