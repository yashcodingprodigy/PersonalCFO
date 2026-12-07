import os, cairosvg
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
F='/sessions/blissful-gifted-volta/.fonts/'
PINE='#0B2F2A'; MINT='#4ECCAE'; MINT_D='#2FBC9B'; PAPER='#FAF8F3'

# ---- the mark, on a 100x100 grid ----------------------------------------
# left stem 14w x30h, leaning stroke (inset polygon + 8px round-join stroke => r4 corners like the stems),
# right stem 14w x46h, sparkle above the tall stem. Equal 4.5 gaps, optical centre at x=50.
def mark(c1, c2, c3, spark, o=(0.5,0.78,1.0), sparkle=True, scale=1.0, dx=0, dy=0):
    # "C": three rising bars + a sparkle above the tallest. Bars 14 wide, 7.5 apart, heights 24/36/48 on a
    # baseline at y 84, corners r4; sparkle 17 wide, 4.5 above the tall bar. Opacity on each shape.
    g=f'<g transform="translate({dx},{dy}) scale({scale})">'
    g+=f'<rect x="21.5" y="60" width="14" height="24" rx="4" fill="{c1}" opacity="{o[0]}"/>'
    g+=f'<rect x="43" y="48" width="14" height="36" rx="4" fill="{c2}" opacity="{o[1]}"/>'
    g+=f'<rect x="64.5" y="36" width="14" height="48" rx="4" fill="{c3}" opacity="{o[2]}"/>'
    if sparkle:
        g+=f'<path d="M71.5 14.5 Q72.9 21.6 80 23 Q72.9 24.4 71.5 31.5 Q70.1 24.4 63 23 Q70.1 21.6 71.5 14.5 Z" fill="{spark}"/>'
    return g+'</g>'

def tile(bg=PINE, fg=MINT, sparkle=True, o=(0.5,0.78,1.0), r=26):
    return f'<rect width="100" height="100" rx="{r}" fill="{bg}"/>'+mark(fg,fg,fg,fg,o,sparkle)

# favicon: no sparkle, mark enlarged + re-centred so it reads at 16px
def fav_tile(bg=PINE, fg=MINT):
    # content without sparkle spans x19.5-80.5, y52-82 -> scale 1.25 and centre
    s=1.18
    return f'<rect width="100" height="100" rx="24" fill="{bg}"/>'+mark(fg,fg,fg,fg,(0.55,0.8,1.0),False,s,50-50*s,51-60*s)

def svg(body, w=100, h=100, vb=None):
    vb = vb or f'0 0 {w} {h}'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}">{body}</svg>'

# ---- wordmark as outlines (Manrope 800 "Neo" + Fraunces italic "Dreams") --
def text_path(fontfile, text, size, x, y, tracking=0):
    f=TTFont(F+fontfile); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
    s=size/upm; out=''; cx=x
    for ch in text:
        gname=cmap[ord(ch)]
        pen=SVGPathPen(gs); tp=TransformPen(pen,(s,0,0,-s,cx,y)); gs[gname].draw(tp)
        out+=pen.getCommands()
        cx+=gs[gname].width*s+tracking
    return out, cx
def wordmark(x, y, size, neo_fill, dreams_fill):
    p1,x2=text_path('PWManrope800.ttf','Neo',size,x,y,-size*0.02)
    p2,x3=text_path('PWFrauncesItalic500.ttf','Dreams',size*1.04,x2+size*0.04,y)
    return f'<path d="{p1}" fill="{neo_fill}"/><path d="{p2}" fill="{dreams_fill}"/>', x3

out='/sessions/blissful-gifted-volta/mnt/PersonalCFO/brand/logo'
os.makedirs(out,exist_ok=True)
files={}
files['neodreams-mark.svg']=svg(tile())
files['neodreams-mark-on-dark.svg']=svg(mark(MINT,MINT,MINT,MINT))
files['neodreams-mark-on-light.svg']=svg(mark(PINE,PINE,PINE,MINT_D,(0.45,0.72,1.0)))
files['neodreams-mark-mono-black.svg']=svg(mark('#000','#000','#000','#000',(1,1,1)))
files['neodreams-mark-mono-white.svg']=svg(mark('#fff','#fff','#fff','#fff',(1,1,1)))
files['neodreams-favicon.svg']=svg(fav_tile())
# lockups (outlined text)
H=100
wm,endx=wordmark(122,66,46,PINE,PINE)
W=int(endx+8)
files['neodreams-lockup-light.svg']=svg(tile()+wm,W,H)
wm2,_=wordmark(122,66,46,'#FFFFFF',MINT)
files['neodreams-lockup-dark.svg']=svg(tile(bg='#123F38')+wm2,W,H)
for n,s in files.items(): open(f'{out}/{n}','w').write(s)
# PNG exports
def png(svgtxt, name, w, h=None):
    cairosvg.svg2png(bytestring=svgtxt.encode(), write_to=f'{out}/{name}', output_width=w, output_height=h or w)
png(files['neodreams-mark.svg'],'neodreams-app-icon-1024.png',1024)
png(svg(f'<rect width="100" height="100" fill="{PINE}"/>'+mark(MINT,MINT,MINT,MINT)),'neodreams-app-icon-1024-square.png',1024)  # for iOS/Android (OS adds rounding)
png(files['neodreams-mark.svg'],'neodreams-icon-512.png',512)
png(files['neodreams-mark.svg'],'neodreams-icon-192.png',192)
png(files['neodreams-mark.svg'],'apple-touch-icon-180.png',180)
png(files['neodreams-favicon.svg'],'favicon-32.png',32)
png(files['neodreams-favicon.svg'],'favicon-16.png',16)
png(files['neodreams-mark-on-light.svg'],'neodreams-mark-on-light-1024.png',1024)
png(files['neodreams-mark-mono-black.svg'],'neodreams-mark-mono-black-1024.png',1024)
png(files['neodreams-lockup-light.svg'],'neodreams-lockup-light.png',W*6,H*6)
png(files['neodreams-lockup-dark.svg'],'neodreams-lockup-dark.png',W*6,H*6)

# ---- preview sheet ---------------------------------------------------------
def place(body, x, y, s): return f'<g transform="translate({x},{y}) scale({s})">{body}</g>'
SW,SH=1500,980
sheet=f'<rect width="{SW}" height="{SH}" fill="{PAPER}"/>'
lab=lambda x,y,t: text_path('PWManrope600.ttf',t,15,x,y)[0]
labels=''
# hero
sheet+=place(tile(),60,60,3.0)
# construction grid version
grid='<rect width="100" height="100" rx="26" fill="#ffffff" stroke="#d9d4c7" stroke-width="0.4"/>'
for v in [21.5,35.5,43,57,64.5,78.5]: grid+=f'<line x1="{v}" y1="8" x2="{v}" y2="92" stroke="#e86f5a" stroke-width="0.25" stroke-dasharray="1 1"/>'
for v in [14.5,23,31.5,36,48,60,84]: grid+=f'<line x1="8" y1="{v}" x2="92" y2="{v}" stroke="#4a8fd9" stroke-width="0.25" stroke-dasharray="1 1"/>'
grid+=mark(PINE,PINE,PINE,MINT_D,(0.45,0.72,1.0))
sheet+=place(grid,420,60,3.0)
# on light/dark/mono
sheet+=place(f'<rect width="100" height="100" rx="14" fill="#ffffff"/>'+mark(PINE,PINE,PINE,MINT_D,(0.45,0.72,1.0)),780,60,1.4)
sheet+=place(f'<rect width="100" height="100" rx="14" fill="{PINE}"/>'+mark(MINT,MINT,MINT,MINT),940,60,1.4)
sheet+=place(f'<rect width="100" height="100" rx="14" fill="#ffffff"/>'+mark('#000','#000','#000','#000',(1,1,1)),1100,60,1.4)
sheet+=place(f'<rect width="100" height="100" rx="14" fill="#111"/>'+mark('#fff','#fff','#fff','#fff',(1,1,1)),1260,60,1.4)
# sizes row
x=780
for sz in [64,48,32,24,16]:
    body = tile() if sz>=32 else fav_tile()
    sheet+=place(body,x,250,sz/100); x+=sz+26
# lockups
sheet+=place(files['neodreams-lockup-light.svg'].split('>',1)[1].rsplit('</svg>',1)[0],60,420,2.2)
sheet+=f'<rect x="60" y="680" width="{int(W*2.2)}" height="240" rx="24" fill="#0E3530"/>'
sheet+=place(files['neodreams-lockup-dark.svg'].split('>',1)[1].rsplit('</svg>',1)[0],60,690,2.2)
# phone app icon mock
sheet+=f'<rect x="1180" y="420" width="250" height="500" rx="40" fill="#1b1b1b"/><rect x="1192" y="432" width="226" height="476" rx="30" fill="#2a3b55"/>'
for i,(ix,iy) in enumerate([(1215,470),(1290,470),(1365,470),(1215,560),(1290,560)]):
    sheet+=f'<rect x="{ix}" y="{iy}" width="52" height="52" rx="12" fill="{["#e9e4da","#f3b24a","#5b8def","#e86f5a","#9b7be0"][i]}" opacity="0.55"/>'
sheet+=place(tile(r=22),1365,560,0.52)
labels+=lab(60,40,'Primary mark')+lab(420,40,'Construction grid')
labels+=lab(780,40,'Light · dark · one-colour (trademark filing)')
labels+=lab(780,235,'Sizes: 64 · 48 · 32 · 24 · 16 px (sparkle dropped below 32 px)')
labels+=lab(60,405,'Horizontal lockup')+lab(1180,405,'App icon')
sheet+=f'<path d="{labels}" fill="#5b5a55"/>'
cairosvg.svg2png(bytestring=svg(sheet,SW,SH).encode(), write_to='/sessions/blissful-gifted-volta/mnt/outputs/logo/sheet.png', output_width=SW, output_height=SH)
print('ok', W)
