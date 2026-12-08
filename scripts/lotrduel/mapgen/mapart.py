"""The map of Middle-earth as one SVG: atlas style (ink on parchment). Everything is generated, nothing copied."""
import math, random, hashlib
import geo
from cells import CELLS, geo as _g
import cities as _cities

R = random.Random(11)
REGIONS = ["lindon", "arnor", "rhovanion", "enedwaith", "rohan", "gondor", "mordor"]
NAMES = dict(lindon="Lindon", arnor="Arnor", rhovanion="Rhovanion", enedwaith="Enedwaith", rohan="Rohan", gondor="Gondor", mordor="Mordor")
CITY = dict(lindon=(112, 262), arnor=(292, 214), rhovanion=(742, 186), enedwaith=(404, 392), rohan=(652, 350), gondor=(470, 604), mordor=(796, 548))
TINT = dict(lindon="#7fb9a4", arnor="#9fb0b8", rhovanion="#5f8f55", enedwaith="#b4a15a", rohan="#d4b955", gondor="#d9d6c8", mordor="#8c4a3a")
INK = "#4a3320"

def f(x): return f"{x:.1f}".rstrip("0").rstrip(".")

def wobble(p, q, amp=7):
    """deterministic jittered polyline between p and q (same both ways, so shared borders match)"""
    a, b = (p, q) if p <= q else (q, p)
    seed = int(hashlib.md5(f"{a}{b}".encode()).hexdigest()[:8], 16)
    rr = random.Random(seed)
    n = max(2, int(math.dist(a, b) / 22))
    dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
    pts = [a]; off = 0
    for i in range(1, n):
        off = off * .5 + rr.gauss(0, amp)
        t = i / n; pts.append((a[0] + dx * t + nx * off, a[1] + dy * t + ny * off))
    pts.append(b)
    return pts if (p, q) == (a, b) else pts[::-1]

def smooth_path(pts, closed=True):
    """catmull-rom → bezier"""
    n = len(pts); d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        if not closed:
            p0 = pts[max(i - 1, 0)]; p3 = pts[min(i + 2, n - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}"
    return d + ("Z" if closed else "")

def poly_wobbled(poly, amp=7):
    out = []
    for i in range(len(poly)):
        out += wobble(poly[i], poly[(i + 1) % len(poly)], amp)[:-1]
    return out

def path_of(pts): return "M" + "L".join(f"{f(x)} {f(y)}" for x, y in pts) + "Z"

LAND_PTS = poly_wobbled(geo.LAND, 6)
LAND_D = path_of(LAND_PTS)

# ------------------------------------------------------------------ terrain
def peak(x, y, s=1.0, dark=False, snow=True):
    w, h = 15 * s, 27 * s * R.uniform(.85, 1.15)
    ax = x + R.uniform(-2, 2) * s
    lit, shade = ("#d7c395", "#8a6c43") if not dark else ("#6c5a52", "#2c2220")
    out = f'<g class="pk">'
    out += f'<path d="M{f(x-w)} {f(y)}L{f(ax)} {f(y-h)}L{f(x+w)} {f(y)}Z" fill="{lit}" stroke="{INK}" stroke-width="1.1" stroke-linejoin="round"/>'
    out += f'<path d="M{f(ax)} {f(y-h)}L{f(x+w)} {f(y)}L{f(x+2*s)} {f(y)}L{f(ax+1*s)} {f(y-h*.55)}Z" fill="{shade}" opacity=".78"/>'
    for k in range(3):
        t = .3 + k * .22
        out += f'<path d="M{f(ax+(x+w-ax)*t*0.95)} {f(y-h+h*t)}l{f(-5*s)} {f(4*s)}" stroke="{INK}" stroke-width=".7" opacity=".55"/>'
    if snow and s > .7:
        sx = w * .42
        out += f'<path d="M{f(ax-sx*0.55)} {f(y-h+h*.34)}L{f(ax)} {f(y-h)}L{f(ax+sx*0.6)} {f(y-h+h*.32)}L{f(ax+sx*.2)} {f(y-h+h*.27)}L{f(ax-sx*.1)} {f(y-h+h*.36)}Z" fill="{"#f6f1e4" if not dark else "#8a7a72"}" opacity=".95"/>'
    return out + "</g>"

def chain(points, n, size=(.7, 1.1), dark=False, jitter=7):
    """peaks along a polyline, back to front"""
    segs = [(points[i], points[i + 1]) for i in range(len(points) - 1)]
    total = sum(math.dist(a, b) for a, b in segs); out = []
    for k in range(n):
        d = total * (k + .5) / n
        for a, b in segs:
            L = math.dist(a, b)
            if d <= L:
                t = d / L; out.append((a[0] + (b[0] - a[0]) * t + R.uniform(-jitter, jitter), a[1] + (b[1] - a[1]) * t + R.uniform(-jitter, jitter))); break
            d -= L
    out.sort(key=lambda p: p[1])
    return "".join(peak(x, y, R.uniform(*size), dark) for x, y in out)

def pine(x, y, s=1.0, col="#3f6b3a"):
    return (f'<g><path d="M{f(x)} {f(y-15*s)}l{f(5.5*s)} {f(9*s)}h{f(-3*s)}l{f(4.5*s)} {f(7*s)}h{f(-14*s)}l{f(4.5*s)} {f(-7*s)}h{f(-3*s)}z" fill="{col}" stroke="#1f3a1f" stroke-width=".7"/>'
            f'<path d="M{f(x)} {f(y-15*s)}l{f(5.5*s)} {f(9*s)}h{f(-3*s)}l{f(4.5*s)} {f(7*s)}h{f(-5*s)}z" fill="#000" opacity=".22"/></g>')

def oak(x, y, s=1.0):
    return (f'<g><rect x="{f(x-1)}" y="{f(y-4*s)}" width="2" height="{f(5*s)}" fill="#4a3320"/>'
            f'<circle cx="{f(x)}" cy="{f(y-9*s)}" r="{f(7*s)}" fill="#6f9a45" stroke="#2f4a22" stroke-width=".7"/>'
            f'<circle cx="{f(x+2*s)}" cy="{f(y-7*s)}" r="{f(4.5*s)}" fill="#000" opacity=".16"/></g>')

def forest(cx, cy, rx, ry, n, kind="pine", col="#3f6b3a"):
    pts = []
    for _ in range(n):
        a = R.uniform(0, 2 * math.pi); r = math.sqrt(R.random())
        pts.append((cx + math.cos(a) * rx * r, cy + math.sin(a) * ry * r))
    pts.sort(key=lambda p: p[1])
    return "".join((pine(x, y, R.uniform(.7, 1.05), col) if kind == "pine" else oak(x, y, R.uniform(.75, 1.1))) for x, y in pts)

def hills(cx, cy, n, spread):
    out = ""
    for _ in range(n):
        x, y = cx + R.uniform(-spread, spread), cy + R.uniform(-spread * .5, spread * .5); w = R.uniform(10, 18)
        out += f'<path d="M{f(x-w)} {f(y)}Q{f(x)} {f(y-w*.9)} {f(x+w)} {f(y)}" fill="#cdb67f" stroke="{INK}" stroke-width=".9" opacity=".9"/>'
    return out

def river(d, w=3.2):
    return (f'<path d="{d}" fill="none" stroke="#f3ead0" stroke-width="{w+3.4}" stroke-linecap="round" opacity=".6"/>'
            f'<path d="{d}" fill="none" stroke="#5d93a8" stroke-width="{w}" stroke-linecap="round"/>')

# ------------------------------------------------------------------ the cities (ink-and-wash vignettes, about 100 x 90, base at y=0)
def minas_tirith():
    o = '<ellipse cx="0" cy="2" rx="46" ry="7" fill="#3a2a1a" opacity=".28"/>'
    o += '<path d="M-44 0 L-30 -28 L-10 -50 L22 -60 L26 -40 L44 0Z" fill="#8f8070" stroke="#3b2e22" stroke-width="1.2"/>'   # the mountain behind
    tiers = [(-40, 40, 0, -9), (-34, 34, -9, -17), (-28, 28, -17, -25), (-22, 22, -25, -33), (-16, 16, -33, -41), (-10, 10, -41, -48)]
    for i, (l, r, y1, y2) in enumerate(tiers):
        o += f'<path d="M{l} {y1}Q0 {y1-3} {r} {y1}V{y2}Q0 {y2-3} {l} {y2}Z" fill="{"#f2efe6" if i%2==0 else "#e4e0d3"}" stroke="#4a3f33" stroke-width="1"/>'
        o += "".join(f'<path d="M{x} {y2-2}v-5h3v5z" fill="#d6d0c0" stroke="#4a3f33" stroke-width=".5"/>' for x in range(l + 4, r - 3, 9))
    o += '<path d="M-3 -48V-80l3-6 3 6V-48Z" fill="#f6f3ea" stroke="#4a3f33" stroke-width="1.1"/>'                       # the White Tower
    o += '<path d="M-6 -80h12" stroke="#4a3f33" stroke-width="1.2"/><path d="M0 -86V-96l8 3-8 3" fill="#e6e6ff" stroke="#3b4a7a" stroke-width="1"/>'
    o += '<path d="M-5 -62h10M-4 -70h8" stroke="#b8b09c" stroke-width="1.5"/>'
    o += '<path d="M-3 0v-9a3 3 0 0 1 6 0v9z" fill="#3b2e22"/>'
    return o

def barad_dur():
    o = '<ellipse cx="0" cy="2" rx="46" ry="7" fill="#000" opacity=".4"/>'
    o += '<path d="M-48 0 L-34 -14 L-22 -8 L-10 -22 L10 -22 L22 -8 L34 -14 L48 0Z" fill="#3a2d2a" stroke="#120c0a" stroke-width="1.3"/>'
    o += '<path d="M-14 -22 L-12 -62 L-9 -66 L-6 -62 L-5 -92 L5 -92 L6 -62 L9 -66 L12 -62 L14 -22Z" fill="#241b19" stroke="#0e0908" stroke-width="1.3"/>'
    o += '<path d="M-22 -34 L-15 -52 L-12 -42M22 -34 L15 -52 L12 -42" fill="#1c1413" stroke="#0e0908" stroke-width="1.2"/>'
    o += '<path d="M-5 -92 L-9 -106 L-3 -98 L0 -112 L3 -98 L9 -106 L5 -92Z" fill="#2b201d" stroke="#0e0908" stroke-width="1"/>'
    o += '<path d="M-9 -78 Q0 -90 9 -78 Q0 -70 -9 -78Z" fill="#ff7a1a" stroke="#ffd36a" stroke-width="1.2"/><ellipse cx="0" cy="-78" rx="1.6" ry="6" fill="#1b0a05"/>'
    o += '<circle cx="0" cy="-78" r="16" fill="url(#eyeglow)"/>'
    return o

def edoras():
    o = '<ellipse cx="0" cy="2" rx="46" ry="7" fill="#3a2a1a" opacity=".3"/>'
    o += '<path d="M-46 0 Q-36 -20 -16 -26 H18 Q38 -20 46 0Z" fill="#9dac5c" stroke="#3b3a1f" stroke-width="1.2"/>'
    o += '<path d="M-30 -24 H30 M-34 -16 H34" stroke="#6b5530" stroke-width="1.2" stroke-dasharray="2 2"/>'                # palisade
    o += '<path d="M-26 -26 L-16 -50 H18 L28 -26Z" fill="#e3b94a" stroke="#4a3320" stroke-width="1.2"/>'                         # golden thatch
    o += '<path d="M-16 -50 L0 -62 L18 -50" fill="#c79a30" stroke="#4a3320" stroke-width="1.2"/>'
    o += '<path d="M-6 -26 v-12 h12 v12z" fill="#5a3b1f"/><path d="M0 -62 V-76" stroke="#4a3320" stroke-width="1.3"/><path d="M0 -76 h14 l-4 5 4 5 h-14z" fill="#2f8a4a" stroke="#1f4a2a" stroke-width=".8"/>'
    o += '<path d="M-22 -26 l-4 -8 -4 8M22 -26 l4 -8 4 8" fill="none" stroke="#4a3320" stroke-width="1.2"/>'
    return o

def isengard():
    o = '<ellipse cx="0" cy="3" rx="48" ry="9" fill="#2c3a24" opacity=".35"/>'
    o += '<ellipse cx="0" cy="-6" rx="46" ry="14" fill="#7f8f58" stroke="#3b4a26" stroke-width="1.4"/><ellipse cx="0" cy="-8" rx="38" ry="10" fill="#6a7a48" stroke="#3b4a26" stroke-width="1"/>'
    o += '<path d="M-46 -6 V-14 M46 -6 V-14" stroke="#3b4a26" stroke-width="2"/>'
    o += '<path d="M-7 -10 L-5 -62 L-2 -92 L2 -92 L5 -62 L7 -10Z" fill="#26211f" stroke="#0e0b0a" stroke-width="1.2"/>'     # Orthanc
    o += '<path d="M-7 -60 L-12 -70 -6 -66 M7 -60 L12 -70 6 -66 M-4 -92 L-6 -104 0 -96 6 -104 4 -92" fill="none" stroke="#0e0b0a" stroke-width="1.2"/>'
    o += '<path d="M-3 -40 h6 v8 h-6z" fill="#e8d36a" opacity=".9"/>'
    return o

def erebor():
    o = '<ellipse cx="0" cy="2" rx="46" ry="7" fill="#3a2a1a" opacity=".3"/>'
    o += '<path d="M-52 0 L-34 -22 L-16 -48 L-5 -80 L2 -92 L12 -70 L22 -52 L38 -24 L52 0Z" fill="#a98f63" stroke="#3b2c1a" stroke-width="1.3"/>'
    o += '<path d="M2 -92 L12 -70 L22 -52 L38 -24 L52 0 L14 0 L8 -40Z" fill="#6a5336" opacity=".75"/>'
    o += '<path d="M-6 -80 L2 -92 L9 -76 L3 -80 L-1 -74Z" fill="#f6f1e4"/>'
    o += '<path d="M-9 0 V-16 a9 9 0 0 1 18 0 V0Z" fill="#1d130a" stroke="#e0b53c" stroke-width="1.4"/><path d="M-3 -4 l3 -5 3 5z" fill="#e0b53c" opacity=".8"/>'
    o += '<path d="M-34 0 v-8 l4 -5 4 5 v8 M26 0 v-8 l4 -5 4 5 v8" fill="#8a5a3a" stroke="#3b2c1a" stroke-width="1"/>'
    return o

def grey_havens():
    o = '<ellipse cx="0" cy="3" rx="46" ry="7" fill="#1d4a5a" opacity=".3"/>'
    o += '<path d="M-44 0 Q-30 -8 -10 -8 H20 Q36 -8 44 0Z" fill="#c9d4cf" stroke="#2f4a4a" stroke-width="1.2"/>'
    for x, h, w in ((-22, 54, 7), (-2, 70, 8), (20, 46, 6)):
        o += f'<path d="M{x-w} -6 V{-h+10} L{x} {-h-8} L{x+w} {-h+10} V-6Z" fill="#f4f6f2" stroke="#2f4a4a" stroke-width="1.1"/>'
        o += f'<path d="M{x-w} {-h+10} H{x+w}" stroke="#2f4a4a" stroke-width="1"/><path d="M{x-1.5} -14 v-9 a1.5 1.5 0 0 1 3 0 v9z" fill="#2f4a4a" opacity=".8"/>'
        o += f'<path d="M{x} {-h-8} L{x+w} {-h+10} H{x}Z" fill="#7c93a3" opacity=".6"/>'
    o += '<path d="M-52 10 q4 -9 12 -9 q8 0 12 9z" fill="#f2efe6" stroke="#2f4a4a" stroke-width="1"/><path d="M-41 1 v-22 l10 18z" fill="#fff" stroke="#2f4a4a" stroke-width="1"/>'   # a ship
    return o

def fornost():
    o = '<ellipse cx="0" cy="2" rx="46" ry="7" fill="#2c3a44" opacity=".3"/>'
    o += '<path d="M-46 0 Q-30 -22 -6 -26 H22 Q40 -20 46 0Z" fill="#9aa8a8" stroke="#2f3a3a" stroke-width="1.2"/>'
    o += '<path d="M-20 -24 V-58 H-8 V-24Z M10 -24 V-46 H22 V-24Z" fill="#c9ccc6" stroke="#2f3a3a" stroke-width="1.2"/>'
    o += '<path d="M-22 -58 V-64 h4 v3 h4 v-3 h4 v3 h2 v6z M8 -46 V-52 h4 v3 h4 v-3 h4 v3 h2 v6z" fill="#b2b6b0" stroke="#2f3a3a" stroke-width="1"/>'
    o += '<path d="M-8 -50 H10 V-36 H-8Z" fill="#b9bdb6" stroke="#2f3a3a" stroke-width="1"/><path d="M-14 -64 V-80 l12 4 -12 4" fill="#2f6aa8" stroke="#1d3f66" stroke-width="1"/>'
    o += '<path d="M-3 -24 v-8 a3 3 0 0 1 6 0 v8z" fill="#2f3a3a"/>'
    return o

CITY_FN_OLD = dict(lindon=grey_havens, arnor=fornost, rhovanion=erebor, enedwaith=isengard, rohan=edoras, gondor=minas_tirith, mordor=barad_dur)

# ------------------------------------------------------------------ the whole map
def tower(x, y, side, s=1.0):
    col, dk = ("#eef3fb", "#7a93b5") if side == 0 else ("#c4321f", "#4a0f08")
    return (f'<g transform="translate({f(x)} {f(y)}) scale({s})"><ellipse cx="0" cy="1" rx="9" ry="2.6" fill="#000" opacity=".35"/>'
            f'<path d="M-6 0 V-14 h-2 v-5 h3 v2 h2 v-2 h2 v2 h2 v-2 h3 v5 h-2 V0Z" fill="{col}" stroke="{dk}" stroke-width="1.1" stroke-linejoin="round"/>'
            f'<path d="M0 -14 H6 V0 H0Z" fill="#000" opacity=".16"/><path d="M-1.5 0 v-5 a1.5 1.5 0 0 1 3 0 v5z" fill="{dk}"/></g>')

def labels():
    def tp(i, d, txt, size=15, ls=6, col="#6b4a28", op=.8):
        return (f'<path id="tp{i}" d="{d}" fill="none"/><text font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600" font-size="{size}" letter-spacing="{ls}" fill="{col}" opacity="{op}">'
                f'<textPath href="#tp{i}" startOffset="50%" text-anchor="middle">{txt}</textPath></text>')
    return (tp(1, "M452 30 Q470 110 462 196", "MISTY MOUNTAINS", 15, 5) + tp(2, "M232 580 Q380 500 548 436", "WHITE MOUNTAINS", 14, 5)
            + tp(3, "M498 70 Q560 40 640 64", "MIRKWOOD", 15, 7, "#2f5a2f") + tp(4, "M34 340 Q40 440 96 530", "BELEGAER", 17, 9, "#e3f0ee", .9)
            + tp(5, "M676 468 Q790 400 930 372", "ERED LITHUI · ASH MOUNTAINS", 13, 4, "#e8c9b8", .9) + tp(6, "M545 140 Q516 320 548 410", "ANDUIN", 12, 5, "#3c6d83", .95)
            + tp(7, "M426 300 Q462 330 500 322", "FANGORN", 12, 4, "#3b5a24", .9))

def map_svg(cfg=None):
    cells = {k: poly_wobbled(CELLS[k], 9) for k in REGIONS}
    cell_d = {k: path_of(v) for k, v in cells.items()}
    o = ['<svg class="map-svg" viewBox="0 0 1000 680" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">']
    o.append('<defs>' + _cities.DEFS + '''
<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9"/></filter>
<filter id="rough2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter>
<filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .12  0 0 0 .22 0"/></filter>
<filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter><filter id="blur2"><feGaussianBlur stdDeviation="2"/></filter>
<linearGradient id="sea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fa8ae"/><stop offset=".5" stop-color="#6c98a4"/><stop offset="1" stop-color="#4f7d92"/></linearGradient>
<radialGradient id="land" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#f0e1b6"/><stop offset=".7" stop-color="#e3cf9b"/><stop offset="1" stop-color="#cdb27a"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".72"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1a0a" stop-opacity=".55"/></radialGradient>
<radialGradient id="eyeglow"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient>
<radialGradient id="lava" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#ffd36a"/><stop offset=".5" stop-color="#ff7a1a"/><stop offset="1" stop-color="#a02a0a"/></radialGradient>
<pattern id="waves" width="46" height="16" patternUnits="userSpaceOnUse"><path d="M0 9 q6 -7 11.5 0 t11.5 0 t11.5 0 t11.5 0" fill="none" stroke="#e8f1ee" stroke-width="1" opacity=".33"/></pattern>
''')
    for k in REGIONS: o.append(f'<clipPath id="clip-{k}"><path d="{cell_d[k]}"/></clipPath>')
    o.append('<clipPath id="landclip"><path d="' + LAND_D + '"/></clipPath><clipPath id="frame"><rect x="0" y="0" width="1000" height="680" rx="6"/></clipPath></defs>')
    o.append('<g clip-path="url(#frame)">')
    o.append('<rect width="1000" height="680" fill="url(#sea)"/><rect width="1000" height="680" fill="url(#waves)"/>')
    # shoals: lighter water close to the coast, in rings
    for w, op in ((46, .13), (32, .17), (20, .24), (10, .34)):
        o.append(f'<path d="{LAND_D}" fill="none" stroke="#dff0ec" stroke-width="{w}" opacity="{op}" stroke-linejoin="round" filter="url(#rough)"/>')
    o.append(f'<path d="{LAND_D}" fill="#2a3e48" opacity=".35" transform="translate(5 7)" filter="url(#blur6)"/>')
    o.append(f'<path d="{LAND_D}" fill="url(#land)" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" filter="url(#rough2)"/>')
    # region washes
    o.append('<g clip-path="url(#landclip)">')
    for k in REGIONS:
        o.append(f'<path d="{cell_d[k]}" fill="{TINT[k]}" opacity="{".42" if k!="mordor" else ".62"}" style="mix-blend-mode:multiply"/>')
    o.append('<path d="M630 497 L1000 240 V680 H636Z" fill="url(#ashglow)" opacity="0"/>')
    o.append('<ellipse cx="880" cy="600" rx="190" ry="120" fill="#ff5a0a" opacity=".22" filter="url(#blur6)"/>')   # the glow of Mount Doom
    # borders: soft inner wash edge + dashed ink
    for k in REGIONS:
        o.append(f'<path d="{cell_d[k]}" fill="none" stroke="{TINT[k]}" stroke-width="16" opacity=".35" clip-path="url(#clip-{k})" filter="url(#blur2)"/>')
    o.append(f'<g fill="none" stroke="#6a4a22" stroke-width="2" stroke-dasharray="9 5" stroke-linecap="round" opacity=".75">' + "".join(f'<path d="{cell_d[k]}"/>' for k in REGIONS) + "</g>")
    # rivers
    o.append(river("M540 -4 C560 70 500 130 524 214 S560 300 520 392 S590 520 566 690", 3.6))
    o.append(river("M410 380 C350 400 290 420 232 452", 2.4))
    o.append(river("M236 300 C230 330 222 360 214 392", 2.0))
    o.append(river("M900 60 C860 120 820 130 770 190", 2.0))
    # mountains
    o.append(chain([(196, 90), (200, 200), (204, 330), (210, 388)], 9, (.65, .9)))
    o.append(chain([(436, 8), (456, 100), (466, 190), (420, 250), (352, 300)], 15, (.8, 1.15)))
    o.append(chain([(222, 532), (330, 492), (430, 462), (532, 430), (574, 450), (628, 494)], 14, (.8, 1.15)))
    o.append(chain([(632, 490), (636, 600), (640, 668)], 6, (.8, 1.1), True))
    o.append(chain([(640, 486), (720, 436), (800, 392), (900, 330), (990, 262)], 12, (.8, 1.2), True))
    o.append(chain([(776, 612), (830, 640), (900, 650), (960, 620)], 5, (.8, 1.1), True))
    # forests and hills
    o.append(forest(556, 100, 90, 56, 54, "pine", "#2f5a30"))
    o.append(forest(452, 304, 52, 28, 16, "oak"))
    o.append(forest(300, 248, 48, 30, 12, "pine"))
    o.append(forest(344, 440, 40, 26, 8, "oak"))
    o.append(forest(840, 220, 70, 46, 14, "pine", "#3a6a3a"))
    o.append(forest(700, 410, 50, 24, 7, "oak"))
    o.append(forest(122, 300, 28, 38, 8, "oak"))
    o.append(hills(700, 260, 5, 70)); o.append(hills(330, 318, 3, 60)); o.append(hills(560, 590, 3, 40)); o.append(hills(120, 160, 3, 25))
    # a scorched plain in Mordor
    for _ in range(26):
        x, y = R.uniform(700, 940), R.uniform(470, 640); o.append(f'<path d="M{f(x)} {f(y)}l{f(R.uniform(6,12))} {f(R.uniform(-3,3))}" stroke="#3a1f18" stroke-width="1.1" opacity=".5" stroke-linecap="round"/>')
    o.append("</g>")
    # Mount Doom
    o.append('<g transform="translate(884 604)"><ellipse cx="0" cy="3" rx="60" ry="9" fill="#000" opacity=".4"/>'
             '<path d="M-58 0 L-36 -26 L-18 -52 L-8 -78 L8 -78 L18 -52 L38 -26 L60 0Z" fill="#3a2a26" stroke="#120a08" stroke-width="1.4"/>'
             '<path d="M8 -78 L18 -52 L38 -26 L60 0 L16 0 L10 -40Z" fill="#000" opacity=".4"/>'
             '<path d="M-8 -78 Q0 -84 8 -78 L5 -70 Q0 -66 -5 -70Z" fill="url(#lava)"/><path d="M-3 -72 Q-6 -52 -14 -30 M3 -70 Q8 -48 4 -22" stroke="#ff8a2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
             '<path d="M0 -84 q-10 -14 4 -26 q14 -10 2 -26" fill="none" stroke="#2a1a16" stroke-width="9" opacity=".35" stroke-linecap="round" filter="url(#blur2)"/></g>')
    o.append("</g>")
    # roads between neighbouring regions (these are the paths Units take), under the cities: a dark casing, a pale
    # dusty core and a dashed centre line, so they read on every terrain
    roads = []
    for a, b in geo.EDGES:
        (x1, y1), (x2, y2) = CITY[a], CITY[b]; mx, my = (x1 + x2) / 2, (y1 + y2) / 2; dx, dy = x2 - x1, y2 - y1
        roads.append(f'M{x1} {y1} Q{f(mx - dy*.12)} {f(my + dx*.12)} {x2} {y2}')
    d = "".join(roads)
    o.append(f'<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="{d}" stroke="#2a1708" stroke-width="9" opacity=".55"/>'
             f'<path d="{d}" stroke="#e9d49a" stroke-width="6" opacity=".95"/>'
             f'<path d="{d}" stroke="#7a4e20" stroke-width="1.8" stroke-dasharray="7 7" opacity=".95"/></g>')
    o.append(labels())
    for k in REGIONS:
        x, y = CITY[k]
        sc = dict(lindon=1.25, arnor=1.15, rhovanion=1.2, enedwaith=.98, rohan=1.12, gondor=.98, mordor=.88)[k]
        o.append(f'<g class="city" data-city="{k}" transform="translate({x} {y}) scale({sc})">{_cities.CITY_FN[k]()}</g>')
    # sea dressing: compass rose, ships, sea serpent
    o.append(compass(70, 600) + ship(130, 470, .9) + ship(48, 120, .7) + serpent(150, 640))
    # paper, vignette, frame
    o.append('<rect width="1000" height="680" filter="url(#paper)" opacity=".9"/><rect width="1000" height="680" fill="url(#vig)"/>')
    o.append('<rect x="3" y="3" width="994" height="674" rx="6" fill="none" stroke="#e8c76a" stroke-width="1.6" opacity=".8"/><rect x="9" y="9" width="982" height="662" rx="4" fill="none" stroke="#3a2a14" stroke-width=".8" opacity=".6"/>')
    o.append('</svg>')
    return "".join(o)

def compass(x, y):
    o = f'<g transform="translate({x} {y})"><circle r="46" fill="#e9dbb0" opacity=".28"/><circle r="36" fill="none" stroke="#f3e7c0" stroke-width="1.2" opacity=".9"/><circle r="29" fill="none" stroke="#f3e7c0" stroke-width=".7" opacity=".7" stroke-dasharray="2 3"/>'
    o += '<path d="M0 -42 L6 -6 L0 0 L-6 -6Z M0 42 L6 6 L0 0 L-6 6Z M-42 0 L-6 -6 L0 0 L-6 6Z M42 0 L6 -6 L0 0 L6 6Z" fill="#f6ecc8" stroke="#3a2a14" stroke-width="1"/>'
    o += '<path d="M0 -42 L6 -6 L0 0Z M0 42 L-6 6 L0 0Z M-42 0 L-6 6 L0 0Z M42 0 L6 -6 L0 0Z" fill="#7a2a1a" opacity=".85"/>'
    o += '<path d="M24 -24 L4 -4 L-4 4 L-24 24 M-24 -24 L-4 -4 M4 4 L24 24" stroke="#f3e7c0" stroke-width="1.2" opacity=".8"/>'
    o += '<text y="-48" text-anchor="middle" font-family="Cinzel,serif" font-weight="800" font-size="12" fill="#f6ecc8" stroke="#2a1a0a" stroke-width=".4">N</text></g>'
    return o

def ship(x, y, s):
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M-22 0 Q0 12 22 0 L18 -4 H-18Z" fill="#6a3f1f" stroke="#2a1a0a" stroke-width="1"/>'
            '<path d="M0 -4 V-34" stroke="#2a1a0a" stroke-width="1.4"/><path d="M0 -32 Q14 -22 0 -8Z" fill="#f4eddc" stroke="#2a1a0a" stroke-width="1"/><path d="M0 -30 Q-10 -20 0 -8Z" fill="#e4dcc6" stroke="#2a1a0a" stroke-width="1"/>'
            '<path d="M-28 6 q6 -4 12 0 t12 0 t12 0 t12 0" fill="none" stroke="#e8f1ee" stroke-width="1.2" opacity=".7"/></g>')

def serpent(x, y):
    return (f'<g transform="translate({x} {y})" opacity=".8"><path d="M0 0 q10 -26 20 0 t20 0 t20 0" fill="none" stroke="#2f5a54" stroke-width="5" stroke-linecap="round"/>'
            '<circle cx="62" cy="-4" r="5" fill="#2f5a54"/><circle cx="64" cy="-6" r="1.2" fill="#f3e7c0"/>'
            '<path d="M-8 8 q8 -4 16 0 t16 0 t16 0 t16 0" fill="none" stroke="#e8f1ee" stroke-width="1.2" opacity=".6"/></g>')

if __name__ == "__main__":
    open("map.html", "w").write(f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Cormorant+Garamond:ital,wght@1,600&display=swap" rel="stylesheet"><body style="margin:0;background:#15110d">{map_svg()}')
