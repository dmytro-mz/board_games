"""Seven city vignettes, ink-and-wash, base at y=0, about 130 wide. Original drawings."""
import math, random

DEFS = '''
<linearGradient id="cWhite" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf5"/><stop offset=".6" stop-color="#e9e3d0"/><stop offset="1" stop-color="#b9b19a"/></linearGradient>
<linearGradient id="cGrey" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe3de"/><stop offset=".6" stop-color="#a9afaa"/><stop offset="1" stop-color="#6f7672"/></linearGradient>
<linearGradient id="cDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a4c48"/><stop offset=".5" stop-color="#2d2422"/><stop offset="1" stop-color="#120c0b"/></linearGradient>
<linearGradient id="cRoofR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0764a"/><stop offset="1" stop-color="#9a3a20"/></linearGradient>
<linearGradient id="cRoofB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7aa6d2"/><stop offset="1" stop-color="#35608f"/></linearGradient>
<linearGradient id="cThatch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".55" stop-color="#e2b441"/><stop offset="1" stop-color="#a97a1e"/></linearGradient>
<linearGradient id="cWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b88a58"/><stop offset="1" stop-color="#6a4426"/></linearGradient>
<linearGradient id="cRock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9a98a"/><stop offset="1" stop-color="#6d5d46"/></linearGradient>
<linearGradient id="cWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0d8"/><stop offset="1" stop-color="#4f8aa0"/></linearGradient>
<radialGradient id="cFire" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#ffe08a"/><stop offset=".4" stop-color="#ff8a2a"/><stop offset="1" stop-color="#c8321a" stop-opacity="0"/></radialGradient>
'''
INK = "#2f2418"

def shadow(rx=52, ry=7, op=.3): return f'<ellipse cx="0" cy="2" rx="{rx}" ry="{ry}" fill="#2a1d10" opacity="{op}"/>'

def merlons(x1, x2, y, h=3, w=3, gap=2.2, fill="url(#cWhite)", stroke=INK):
    o = ""; x = x1
    while x + w <= x2:
        o += f'<rect x="{x:.1f}" y="{y-h}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width=".5"/>'; x += w + gap
    return o

def window(x, y, w=1.8, h=3.4, lit=False, round_=True):
    r = w / 2 if round_ else 0
    return f'<path d="M{x-w/2:.1f} {y} v{-(h-r):.1f} a{r:.1f} {r:.1f} 0 0 1 {w:.1f} 0 v{h-r:.1f}z" fill="{"#ffd36a" if lit else "#3a2e26"}" opacity="{1 if lit else .75}"/>'

def house(x, y, w, h, roof="url(#cRoofR)", wall="url(#cWhite)", windows=1):
    o = f'<rect x="{x}" y="{y-h}" width="{w}" height="{h}" fill="{wall}" stroke="{INK}" stroke-width=".6"/>'
    o += f'<path d="M{x-.8} {y-h} L{x+w/2} {y-h-w*.55} L{x+w+.8} {y-h}Z" fill="{roof}" stroke="{INK}" stroke-width=".6" stroke-linejoin="round"/>'
    for i in range(windows): o += window(x + w * (i + 1) / (windows + 1), y - 1, 1.6, 3)
    return o

def conical(x, y, w, h, roof="url(#cRoofB)", wall="url(#cWhite)", wh=0, top=0):
    """tower: body w x h, cone roof"""
    o = f'<rect x="{x-w/2}" y="{y-h}" width="{w}" height="{h}" fill="{wall}" stroke="{INK}" stroke-width=".7"/><rect x="{x}" y="{y-h}" width="{w/2}" height="{h}" fill="#000" opacity=".12"/>'
    o += f'<path d="M{x-w/2-1.2} {y-h} L{x} {y-h-w*1.25} L{x+w/2+1.2} {y-h}Z" fill="{roof}" stroke="{INK}" stroke-width=".7" stroke-linejoin="round"/>'
    return o

def flag(x, y, h=12, col="#e8e8ff", edge="#3b4a7a", w=9):
    return f'<path d="M{x} {y} v{-h}" stroke="{INK}" stroke-width="1"/><path d="M{x} {y-h} h{w} l-2.4 2.6 2.4 2.6 h{-w}z" fill="{col}" stroke="{edge}" stroke-width=".7"/>'

# ------------------------------------------------------------------------------------------------ Minas Tirith
def minas_tirith():
    r = random.Random(3)
    o = shadow(58, 8)
    # Mount Mindolluin behind
    o += '<path d="M-60 0 L-46 -20 L-30 -36 L-12 -58 L6 -92 L18 -104 L30 -86 L40 -66 L56 -36 L66 0Z" fill="url(#cRock)" stroke="#3b2c1a" stroke-width="1.2"/>'
    o += '<path d="M18 -104 L30 -86 L40 -66 L56 -36 L66 0 L30 0 L26 -50Z" fill="#3a2a16" opacity=".35"/>'
    o += '<path d="M6 -92 L18 -104 L30 -86 L22 -90 L16 -82 L10 -88Z" fill="#fbfaf4" stroke="#6a5a46" stroke-width=".6"/>'
    # seven tiers: wall face + roof row of little houses
    tiers = [(60, 0, -11), (53, -11, -22), (46, -22, -33), (39, -33, -44), (32, -44, -54), (25, -54, -63), (18, -63, -71)]
    for i, (hw, y1, y2) in enumerate(tiers):
        wall = "url(#cWhite)" if i % 2 == 0 else "url(#cGrey)"
        o += f'<path d="M{-hw} {y1} Q0 {y1+6} {hw} {y1} V{y2} Q0 {y2+6} {-hw} {y2}Z" fill="{wall}" stroke="{INK}" stroke-width=".9"/>'
        o += f'<path d="M{-hw} {y1} Q0 {y1+6} {hw} {y1} V{y2} Q0 {y2+6} {-hw} {y2}" fill="none"/><path d="M{hw*.1} {y1+5} V{y2+5} M{hw*.55} {y1+4} V{y2+4} M{-hw*.5} {y1+4} V{y2+4}" stroke="#000" stroke-width=".4" opacity=".14"/>'
        o += f'<path d="M{-hw} {y2} Q0 {y2+6} {hw} {y2}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".7"/>'
        # houses on the tier above this wall
        n = max(3, int(hw / 5.2)); xs = [(-hw + 6) + (2 * hw - 12) * k / max(n - 1, 1) for k in range(n)]
        for k, hx in enumerate(xs):
            if abs(hx) > hw - 5: continue
            hy = y2 + 5 * (1 - (hx / hw) ** 2) + 1.4
            roof = ["url(#cRoofR)", "url(#cGrey)", "url(#cRoofR)", "url(#cThatch)"][(k + i) % 4]
            o += house(hx - 2.6, hy, 5.2, 3.4 + r.random() * 2, roof, "url(#cWhite)", 1)
    # the Great Gate in the lowest wall
    o += '<path d="M-6 6 V-5 a6 6 0 0 1 12 0 V6Z" fill="#2c211a" stroke="#fff" stroke-width="1"/><path d="M-3 4 V-4 M0 4 V-5 M3 4 V-4" stroke="#6a5a46" stroke-width=".6"/>'
    # the rock keel and the Citadel
    o += '<path d="M12 -71 C24 -68 34 -60 40 -44 C32 -48 24 -52 14 -52Z" fill="url(#cRock)" stroke="#3b2c1a" stroke-width=".8"/>'
    o += '<rect x="-12" y="-76" width="24" height="6" fill="url(#cWhite)" stroke="#2f2418" stroke-width=".8"/>' + merlons(-11, 10, -76, 2.4, 2.8, 1.8)
    o += '<rect x="-4.5" y="-110" width="9" height="40" fill="url(#cWhite)" stroke="#2f2418" stroke-width=".9"/><rect x="0" y="-110" width="4.5" height="40" fill="#000" opacity=".12"/>'
    o += '<rect x="-6.5" y="-114" width="13" height="5" fill="url(#cWhite)" stroke="#2f2418" stroke-width=".8"/>' + merlons(-6, 5, -114, 2.2, 2.2, 1.6)
    o += '<path d="M-3.8 -114 L0 -134 L3.8 -114Z" fill="url(#cWhite)" stroke="#2f2418" stroke-width=".8"/>'
    o += ''.join(window(x, y, 1.8, 4.2, lit=(y % 3 == 0)) for x, y in ((-1.6, -80), (1.6, -86), (-1.6, -94), (1.6, -102)))
    o += '<path d="M0 -134 V-150" stroke="#2f2418" stroke-width="1.1"/><path d="M0 -150 h12 l-3 3 3 3 h-12z" fill="#f4f6ff" stroke="#3b4a7a" stroke-width=".7"/>'
    o += '<path d="M-14 -76 l-1 -12 M-17 -76 l-1 -9 M14 -76 l1 -12" stroke="#6a5a46" stroke-width=".6"/><g transform="translate(-14 -80)"><path d="M0 4 V-2" stroke="#4a3a24" stroke-width="1"/><circle cx="0" cy="-5" r="3.4" fill="#f7fbff" stroke="#8a9ab0" stroke-width=".6"/></g>'   # the White Tree
    return o

# ------------------------------------------------------------------------------------------------ Barad-dûr
def barad_dur():
    o = shadow(60, 8, .5)
    o += '<path d="M-66 0 L-52 -12 L-40 -6 L-30 -20 L-14 -26 L0 -30 L14 -26 L30 -20 L40 -6 L52 -12 L66 0Z" fill="url(#cDark)" stroke="#0e0908" stroke-width="1.4"/>'
    o += '<path d="M-66 0 L-52 -12 L-40 -6 L-30 -20 L-14 -26" fill="none" stroke="#c4321f" stroke-width="1" opacity=".5"/>'
    # outer curtain wall with teeth
    o += '<path d="M-58 -8 V-22 H-30 V-10 M30 -10 V-22 H58 V-8" fill="url(#cDark)" stroke="#0e0908" stroke-width="1.2"/>' + merlons(-58, -30, -22, 3, 3, 2, "#2a201e", "#0e0908") + merlons(30, 58, -22, 3, 3, 2, "#2a201e", "#0e0908")
    # side towers
    for x, h in ((-44, 52), (44, 52)):
        o += f'<path d="M{x-8} -16 L{x-6} {-h} L{x} {-h-10} L{x+6} {-h} L{x+8} -16Z" fill="url(#cDark)" stroke="#0e0908" stroke-width="1.2"/>'
        o += f'<path d="M{x-6} {-h} h12 M{x-7} {-h+14} h14" stroke="#c4321f" stroke-width=".7" opacity=".5"/><path d="M{x-1} {-h-10} l-2 -9 3 5 2 -8 1 12" fill="#1c1413" stroke="#0e0908" stroke-width=".9"/>' + window(x, -h + 22, 2, 4.5, lit=True) + window(x, -h + 6, 2, 4.5, lit=True)
    # the main tower, tapering to a crown of horns
    o += '<path d="M-17 -24 L-13 -70 L-9 -100 L-7 -126 L7 -126 L9 -100 L13 -70 L17 -24Z" fill="url(#cDark)" stroke="#0e0908" stroke-width="1.5"/>'
    o += '<path d="M2 -24 L5 -70 L7 -126 L9 -100 L13 -70 L17 -24Z" fill="#000" opacity=".28"/><path d="M-17 -24 L-13 -70 L-9 -100 L-7 -126" fill="none" stroke="#e0562a" stroke-width="1.1" opacity=".65"/>'
    for y in (-40, -58, -76, -94, -112): o += f'<path d="M{-16+(y+24)*-0.03} {y} H{16-(y+24)*-0.03}" stroke="#0e0908" stroke-width=".8" opacity=".7"/>'
    o += ''.join(window(x, y, 2, 5, lit=True) for x, y in ((-5, -44), (4, -50), (-4, -66), (5, -80), (-3, -96)))
    o += '<path d="M-14 -70 L-24 -86 L-20 -72 M14 -70 L24 -86 L20 -72 M-10 -100 L-18 -118 L-13 -104 M10 -100 L18 -118 L13 -104" fill="#1c1413" stroke="#0e0908" stroke-width="1.1"/>'
    o += '<path d="M-8 -126 L-14 -148 L-6 -134 L-4 -156 L0 -138 L4 -156 L6 -134 L14 -148 L8 -126Z" fill="#241a18" stroke="#0e0908" stroke-width="1.2"/>'
    # the burning Eye in its ring of fire
    o += '<ellipse cx="0" cy="-140" rx="30" ry="24" fill="url(#cFire)"/><path d="M-14 -140 Q0 -156 14 -140 Q0 -126 -14 -140Z" fill="#ff7a1a" stroke="#ffe08a" stroke-width="1.6"/><ellipse cx="0" cy="-140" rx="2.8" ry="10" fill="#150805"/>'
    o += '<path d="M-3 -134 Q-12 -122 -8 -112 M3 -134 Q12 -122 8 -112" stroke="#ff8a2a" stroke-width="1.4" fill="none" opacity=".7"/>'
    o += '<path d="M-52 -4 q4 -8 8 0 M44 -4 q4 -8 8 0" stroke="#ff6a2a" stroke-width="1.2" fill="none" opacity=".8"/>'
    o += '<path d="M-6 0 V-14 a6 6 0 0 1 12 0 V0Z" fill="#1a0a05" stroke="#ff7a2a" stroke-width="1.1"/><path d="M-2 0 V-10 M2 0 V-10" stroke="#ff9a3a" stroke-width=".6" opacity=".7"/>'
    return o

# ------------------------------------------------------------------------------------------------ Edoras
def edoras():
    o = shadow(56, 8)
    o += '<path d="M-58 0 C-50 -14 -36 -26 -20 -34 C-8 -38 8 -38 20 -34 C36 -26 50 -14 58 0Z" fill="#9fb35a" stroke="#3b4a22" stroke-width="1.2"/>'
    o += '<path d="M-58 0 C-50 -14 -36 -26 -20 -34 L-24 -20 L-40 -6Z" fill="#c4d27a" opacity=".5"/><path d="M20 -34 C36 -26 50 -14 58 0 L28 0Z" fill="#2c3a14" opacity=".28"/>'
    # village huts at the foot
    for x, y, w in ((-44, -2, 10), (-30, -6, 9), (30, -6, 9), (44, -2, 10), (-14, 1, 8), (16, 1, 8)):
        o += f'<rect x="{x-w/2}" y="{y-5}" width="{w}" height="5" fill="#d8c08a" stroke="{INK}" stroke-width=".6"/><path d="M{x-w/2-1.4} {y-5} L{x} {y-5-w*.7} L{x+w/2+1.4} {y-5}Z" fill="url(#cThatch)" stroke="{INK}" stroke-width=".6" stroke-linejoin="round"/>'
        o += f'<rect x="{x-1}" y="{y-3.2}" width="2" height="3.2" fill="#5a3a1c"/>'
    # palisade ring on the hill
    o += '<path d="M-34 -22 C-20 -30 20 -30 34 -22" fill="none" stroke="#5a3a1c" stroke-width="1.2"/>' + "".join(f'<path d="M{x} {-22 - 8*(1-(x/34)**2)+7} v-6 l1.2 -2.4 l1.2 2.4 v6z" fill="url(#cWood)" stroke="#3a2412" stroke-width=".4"/>' for x in range(-32, 34, 4))
    # stairs
    o += '<path d="M-5 0 L-3 -30 H3 L5 0Z" fill="#cdb98a" stroke="#6b5530" stroke-width=".6"/>' + "".join(f'<path d="M{-4.6+i*.2} {-i*4.2} H{4.6-i*.2}" stroke="#7a6438" stroke-width=".5"/>' for i in range(1, 8))
    # Meduseld, the Golden Hall
    o += '<rect x="-26" y="-48" width="52" height="16" fill="url(#cWood)" stroke="#3a2412" stroke-width="1"/>' + "".join(f'<path d="M{x} -48 V-32" stroke="#3a2412" stroke-width=".5" opacity=".6"/>' for x in range(-22, 26, 6))
    o += '<path d="M-31 -46 L-20 -76 H20 L31 -46Z" fill="url(#cThatch)" stroke="#4a3320" stroke-width="1.2" stroke-linejoin="round"/>'
    o += '<path d="M-24 -50 L-16 -72 M-14 -50 L-8 -73 M-4 -50 L0 -74 M6 -50 L8 -73 M16 -50 L16 -72 M26 -50 L22 -72" stroke="#9a6a14" stroke-width=".7" opacity=".7"/>'
    o += '<path d="M-20 -76 L-12 -86 L12 -86 L20 -76Z" fill="#d6a838" stroke="#4a3320" stroke-width="1" stroke-linejoin="round"/>'
    o += '<path d="M-20 -76 l-5 -8 M-20 -76 l5 -8 M20 -76 l-5 -8 M20 -76 l5 -8" stroke="#6a4426" stroke-width="1.6" stroke-linecap="round"/>'      # crossed gable horns
    o += '<path d="M-7 -32 V-42 a7 7 0 0 1 14 0 V-32Z" fill="#2c1c10" stroke="#e8c76a" stroke-width="1.2"/><path d="M0 -32 V-48" stroke="#6a4426" stroke-width=".6"/>'
    o += ''.join(window(x, -38, 2.4, 5, lit=True) for x in (-20, -14, 14, 20))
    o += '<path d="M0 -86 V-104" stroke="#3a2412" stroke-width="1.2"/><path d="M0 -104 h18 l-4 4 4 4 h-18z" fill="#3d9a58" stroke="#1f4a2a" stroke-width=".8"/><path d="M5 -97 q3 -5 7 -3 q1 2 -2 3 l-1 2 -2 -.6z" fill="#f4f4ec"/>'
    return o

# ------------------------------------------------------------------------------------------------ Isengard
def isengard():
    o = shadow(60, 9, .4)
    # the Ring of Isengard: a great round wall around a green plain, with a river and trees
    o += '<ellipse cx="0" cy="-8" rx="60" ry="22" fill="#5a6e3a" stroke="#2c3a1c" stroke-width="1.4"/><ellipse cx="0" cy="-9" rx="52" ry="17" fill="#7f9852" stroke="#2c3a1c" stroke-width=".8"/>'
    o += '<path d="M-48 -9 C-24 -4 24 -4 48 -9" stroke="#6aa3b8" stroke-width="3" fill="none" opacity=".9"/>'
    # wall front with towers of black stone and a gate
    o += '<path d="M-60 -8 V4 Q0 30 60 4 V-8 Q0 14 -60 -8Z" fill="url(#cGrey)" stroke="#2f2f2c" stroke-width="1.2"/>'
    o += "".join(f'<path d="M{x} {-1+0.02*x*x/60} v-5" stroke="#111" stroke-width=".5" opacity=".4"/>' for x in range(-54, 56, 10))
    o += '<path d="M-60 -8 Q0 14 60 -8" fill="none" stroke="#e8e8e0" stroke-width="1.1" opacity=".6"/>'
    o += '<path d="M-8 14 V4 a8 8 0 0 1 16 0 V14Z" fill="#14100c" stroke="#e6d9b0" stroke-width="1.2"/><path d="M-4 14 V4 M0 14 V1 M4 14 V4" stroke="#5a4a36" stroke-width=".6"/>'
    for x in (-60, 60): o += f'<rect x="{x-5}" y="-22" width="10" height="26" fill="url(#cDark)" stroke="#0e0908" stroke-width="1"/><path d="M{x-6} -22 L{x} -34 L{x+6} -22Z" fill="#241c1a" stroke="#0e0908" stroke-width="1"/>' + window(x, -10, 1.8, 4, lit=True)
    # Orthanc: black, ridged, four horns
    o += '<path d="M-10 -10 L-8 -56 L-6 -90 L-4 -116 L4 -116 L6 -90 L8 -56 L10 -10Z" fill="url(#cDark)" stroke="#0a0706" stroke-width="1.4"/>'
    o += '<path d="M0 -10 L1 -56 L2 -90 L4 -116 L6 -90 L8 -56 L10 -10Z" fill="#000" opacity=".35"/>'
    o += '<path d="M-9 -30 L-8 -56 L-7 -76 M9 -30 L8 -56 L7 -76 M-5 -50 L-5 -100 M5 -50 L5 -100" stroke="#6a5a52" stroke-width=".6" opacity=".6"/>'
    for y in (-30, -50, -70, -90): o += f'<path d="M-9 {y} L9 {y}" stroke="#0a0706" stroke-width=".7" opacity=".7"/>'
    o += '<path d="M-6 -116 L-14 -138 L-5 -122 M6 -116 L14 -138 L5 -122 M-3 -116 L-4 -142 L0 -122 M3 -116 L4 -142 L0 -122" fill="#201816" stroke="#0a0706" stroke-width="1.2" stroke-linejoin="round"/>'
    o += '<path d="M-6 -116 H6 L8 -112 H-8Z" fill="#241c1a" stroke="#0a0706" stroke-width="1"/>'
    o += window(-2, -74, 2.2, 5, lit=True) + window(2, -92, 2.2, 5, lit=True) + window(0, -52, 2.2, 5, lit=True)
    o += '<ellipse cx="0" cy="-118" rx="9" ry="5" fill="url(#cFire)" opacity=".7"/>'
    # smoke and forges at the foot, felled stumps
    o += '<path d="M-30 -10 q-6 -14 4 -22 q8 -8 -2 -18" fill="none" stroke="#3a3430" stroke-width="7" opacity=".28" stroke-linecap="round"/><ellipse cx="-30" cy="-10" rx="6" ry="3" fill="url(#cFire)"/><ellipse cx="32" cy="-11" rx="6" ry="3" fill="url(#cFire)"/>'
    o += '<path d="M-20 -4 q0 -3 2 -3 M22 -3 q0 -3 2 -3" stroke="#3a2412" stroke-width="2" opacity=".8"/>'
    return o

# ------------------------------------------------------------------------------------------------ Erebor
def erebor():
    o = shadow(60, 8)
    o += '<path d="M-64 0 L-52 -16 L-40 -26 L-28 -44 L-18 -60 L-8 -86 L0 -108 L8 -88 L18 -70 L30 -50 L44 -28 L54 -14 L64 0Z" fill="url(#cRock)" stroke="#3b2c1a" stroke-width="1.4"/>'
    o += '<path d="M0 -108 L8 -88 L18 -70 L30 -50 L44 -28 L54 -14 L64 0 L18 0 L10 -50 L4 -80Z" fill="#2e2214" opacity=".42"/>'
    o += '<path d="M-8 -86 L0 -108 L8 -88 L4 -92 L0 -86 L-4 -92Z" fill="#fbfaf4" stroke="#6a5a46" stroke-width=".6"/>'
    o += '<path d="M-30 -44 L-22 -50 M-18 -60 L-10 -62 M20 -64 L26 -56 M34 -44 L40 -48" stroke="#3b2c1a" stroke-width=".9" opacity=".6"/>'
    # strata strokes
    for y, x1, x2 in ((-30, -34, 30), (-52, -22, 20), (-70, -12, 10)): o += f'<path d="M{x1} {y} Q0 {y-4} {x2} {y}" fill="none" stroke="#3b2c1a" stroke-width=".7" opacity=".35"/>'
    # the Front Gate: carved arch, pillars, golden light, steps
    o += '<path d="M-12 0 V-22 a12 12 0 0 1 24 0 V0Z" fill="#c9b289" stroke="#3b2c1a" stroke-width="1.3"/><path d="M-8 0 V-20 a8 8 0 0 1 16 0 V0Z" fill="#1a0f06"/>'
    o += '<path d="M-8 0 V-20 a8 8 0 0 1 16 0 V0Z" fill="url(#cFire)" opacity=".55"/><path d="M-12 -22 a12 12 0 0 1 24 0" fill="none" stroke="#e8c76a" stroke-width="1.4"/>'
    o += '<rect x="-15" y="-26" width="4" height="26" fill="#bba67a" stroke="#3b2c1a" stroke-width=".8"/><rect x="11" y="-26" width="4" height="26" fill="#bba67a" stroke="#3b2c1a" stroke-width=".8"/>'
    o += '<path d="M-16 -26 h6 M10 -26 h6" stroke="#e8c76a" stroke-width="1.6"/><path d="M-18 4 H18 M-16 2 H16 M-14 0 H14" stroke="#9a8a60" stroke-width="1.2"/>'
    # Dale below: houses, a bridge, the Running River
    o += '<path d="M-64 2 Q-30 10 0 6 Q30 2 64 8" fill="none" stroke="#5aa0b8" stroke-width="3.6" opacity=".9"/>'
    for x, y, w, c in ((-50, 0, 9, "url(#cRoofB)"), (-38, 3, 8, "url(#cRoofR)"), (-26, 4, 9, "url(#cRoofR)"), (28, 4, 9, "url(#cRoofB)"), (40, 2, 8, "url(#cRoofR)"), (52, 0, 9, "url(#cRoofR)")):
        o += house(x - w / 2, y, w, 5, c, "url(#cWhite)", 1)
    o += conical(-58, 0, 6, 14) + conical(58, -2, 6, 12)
    o += '<path d="M-6 6 Q0 -2 6 6" fill="none" stroke="#7a6a4a" stroke-width="1.4"/>' + flag(-58, -20, 9, "#2f6aa8", "#14305a", 8)
    return o

# ------------------------------------------------------------------------------------------------ the Grey Havens
def grey_havens():
    o = '<ellipse cx="0" cy="3" rx="64" ry="9" fill="#1d4a5a" opacity=".32"/>'
    o += '<path d="M-70 4 Q-40 12 0 8 Q40 4 70 12" fill="none" stroke="#e8f6f6" stroke-width="1.2" opacity=".6"/>'
    # the quay
    o += '<path d="M-58 2 Q-30 -10 0 -10 Q30 -10 58 2 L54 6 Q30 -4 0 -4 Q-30 -4 -54 6Z" fill="url(#cGrey)" stroke="#2f4a4a" stroke-width="1.1"/>'
    # white towers of Mithlond, slender, each with a slate roof, arched windows, slim bridges between
    spec = [(-40, 50, 7), (-22, 72, 9), (0, 96, 10), (22, 66, 8), (40, 46, 7)]
    o += '<path d="M-33 -22 Q-28 -28 -22 -22 M-14 -30 Q-8 -38 -2 -30 M6 -26 Q12 -34 18 -26 M26 -22 Q32 -30 38 -22" fill="none" stroke="#2f4a4a" stroke-width="3" opacity=".0"/>'
    for x, h, w in sorted(spec, key=lambda s: -s[1]):
        o += conical(x, -4, w, h, "url(#cRoofB)", "url(#cWhite)")
        for k in range(int(h // 14)): o += window(x - 1.4, -4 - 10 - k * 13, 1.8, 4.4) + window(x + 1.8, -4 - 10 - k * 13, 1.8, 4.4)
        o += f'<path d="M{x-w/2} {-4-h+6} h{w}" stroke="#2f4a4a" stroke-width=".7"/><path d="M{x-w/2-1} {-4-h} L{x} {-4-h-w*1.25} L{x+w/2+1} {-4-h}Z" fill="none"/>'
        o += f'<path d="M{x} {-4-h-w*1.25} v-6" stroke="#2f4a4a" stroke-width="1"/><circle cx="{x}" cy="{-4-h-w*1.25-7}" r="1.3" fill="#e8c76a"/>'
    o += '<path d="M-40 -34 Q-31 -42 -22 -34 M-22 -52 Q-11 -62 0 -50 M0 -58 Q11 -66 22 -54 M22 -42 Q31 -50 40 -38" fill="none" stroke="#7c93a3" stroke-width="2.4"/><path d="M-40 -34 Q-31 -42 -22 -34 M-22 -52 Q-11 -62 0 -50 M0 -58 Q11 -66 22 -54 M22 -42 Q31 -50 40 -38" fill="none" stroke="#f6f8f4" stroke-width="1.2"/>'
    # a swan-ship moored
    o += '<g transform="translate(-52 12)"><path d="M-22 -4 Q-12 6 4 6 Q16 6 24 -8 Q18 -2 8 -3 Z" fill="#f4eee0" stroke="#2f4a4a" stroke-width="1"/><path d="M24 -8 Q30 -16 24 -22 Q26 -14 20 -10" fill="#f4eee0" stroke="#2f4a4a" stroke-width="1"/><path d="M0 -3 V-30" stroke="#4a3320" stroke-width="1.4"/><path d="M0 -29 Q16 -22 2 -7Z" fill="#fbf9f0" stroke="#2f4a4a" stroke-width=".8"/><path d="M0 -27 Q-10 -20 0 -8Z" fill="#e6e1d0" stroke="#2f4a4a" stroke-width=".8"/></g>'
    o += '<path d="M-66 14 q6 -4 12 0 t12 0 M20 14 q6 -4 12 0 t12 0" fill="none" stroke="#f0fbfa" stroke-width="1" opacity=".7"/>'
    o += '<path d="M-62 -2 V-14 M-58 -2 V-10" stroke="#4a3320" stroke-width="1.2"/><circle cx="-62" cy="-15" r="2" fill="#ffd36a"/>'
    return o

# ------------------------------------------------------------------------------------------------ Arnor (Annúminas by the lake)
def arnor():
    o = shadow(60, 8, .3)
    o += '<ellipse cx="0" cy="3" rx="66" ry="11" fill="url(#cWater)" stroke="#2f5a6a" stroke-width="1"/><path d="M-50 4 q5 -3 10 0 t10 0 M10 7 q5 -3 10 0 t10 0" fill="none" stroke="#e8f6f6" stroke-width="1" opacity=".7"/>'
    o += '<path d="M-52 0 C-44 -16 -28 -26 -10 -30 L10 -30 C28 -26 44 -16 52 0Z" fill="#a3a77a" stroke="#3a3a22" stroke-width="1.1"/>'
    # curtain wall with a gatehouse, round towers with blue conical roofs
    o += '<path d="M-44 -4 V-22 H44 V-4 Q0 6 -44 -4Z" fill="url(#cGrey)" stroke="#2f3a3a" stroke-width="1.1"/>' + merlons(-44, 44, -22, 3, 3, 2.2, "url(#cGrey)", "#2f3a3a")
    o += "".join(f'<path d="M{x} -22 v16" stroke="#2f3a3a" stroke-width=".4" opacity=".4"/>' for x in range(-40, 44, 8))
    for x, h in ((-44, 36), (44, 36), (-24, 30), (24, 30)):
        o += conical(x, -2, 11, h, "url(#cRoofB)", "url(#cGrey)") + window(x - .8, -2 - h + 8, 1.8, 4, lit=True) + window(x + 2, -2 - h + 18, 1.8, 4)
    o += f'<path d="M-3 -2 V-20" stroke="{INK}" stroke-width=".4"/>'
    o += '<rect x="-10" y="-34" width="20" height="30" fill="url(#cGrey)" stroke="#2f3a3a" stroke-width="1"/>' + merlons(-10, 7, -34, 3, 3, 2, "url(#cGrey)", "#2f3a3a")
    o += '<path d="M-6 -2 V-14 a6 6 0 0 1 12 0 V-2Z" fill="#1a1612" stroke="#e8e2d2" stroke-width="1"/><path d="M-3 -2 V-12 M0 -2 V-14 M3 -2 V-12" stroke="#5a5a52" stroke-width=".6"/>'
    # the keep of Elendil, tall, with four turrets and the Star banner
    o += '<rect x="-12" y="-78" width="24" height="46" fill="url(#cWhite)" stroke="#2f3a3a" stroke-width="1.1"/><rect x="0" y="-78" width="12" height="46" fill="#000" opacity=".12"/>' + merlons(-12, 10, -78, 3, 3.2, 2.2, "url(#cWhite)", "#2f3a3a")
    for x in (-12, 12): o += conical(x, -50, 7, 36, "url(#cRoofB)", "url(#cWhite)")
    o += ''.join(window(x, y, 2, 5, lit=(x > 0)) for x, y in ((-5, -66), (5, -66), (-5, -50), (5, -50)))
    o += '<path d="M-3 -78 L0 -90 L3 -78Z" fill="url(#cRoofB)" stroke="#2f3a3a" stroke-width=".8"/>' + '<path d="M0 -90 V-108" stroke="#2f3a3a" stroke-width="1.1"/><path d="M0 -108 h16 l-4 5 4 5 h-16z" fill="#23468a" stroke="#0e1f44" stroke-width=".8"/><path d="M8 -103 l1 -3 1 3 3 .4 -2.3 2 .7 3 -2.4 -1.7 -2.4 1.7 .7 -3 -2.3 -2z" fill="#f4f6ff" transform="translate(-1 0) scale(.95)"/>'
    o += '<path d="M-52 4 H-70 M52 4 H66" stroke="#7a6a4a" stroke-width="2" opacity=".0"/>'
    return o

CITY_FN = dict(lindon=grey_havens, arnor=arnor, rhovanion=erebor, enedwaith=isengard, rohan=edoras, gondor=minas_tirith, mordor=barad_dur)

if __name__ == "__main__":
    cells = ""
    for i, (k, fn) in enumerate(CITY_FN.items()):
        x = 100 + (i % 4) * 190; y = 160 + (i // 4) * 200
        cells += f'<g transform="translate({x} {y}) scale(1.0)">{fn()}</g>'
    page = f'<!doctype html><meta charset="utf-8"><body style="margin:0;background:#e3cf9b"><svg width="1560" height="760" viewBox="0 0 780 380" xmlns="http://www.w3.org/2000/svg"><defs>{DEFS}</defs>{cells}</svg>'
    open("cities.html", "w").write(page)
