"""Frodo & Sam and the Nazgûl rider: painted-ink figures, feet/hooves at (0,0), facing right. All drawn here."""

DEFS = '''
<linearGradient id="gHorse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a6288"/><stop offset=".35" stop-color="#27344d"/><stop offset="1" stop-color="#0d121d"/></linearGradient>
<linearGradient id="gCloakN" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#39466a"/><stop offset=".45" stop-color="#151b2e"/><stop offset="1" stop-color="#07090f"/></linearGradient>
<linearGradient id="gSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8eef6"/><stop offset=".5" stop-color="#9fb1c8"/><stop offset="1" stop-color="#5a6a80"/></linearGradient>
<linearGradient id="gCloakF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fae5a"/><stop offset=".5" stop-color="#4a7a3a"/><stop offset="1" stop-color="#27492a"/></linearGradient>
<linearGradient id="gCloakS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a8a52"/><stop offset=".5" stop-color="#6a6a3a"/><stop offset="1" stop-color="#3a3a22"/></linearGradient>
<linearGradient id="gSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe2bb"/><stop offset="1" stop-color="#d79a6a"/></linearGradient>
<linearGradient id="gPack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b88a52"/><stop offset="1" stop-color="#6a4524"/></linearGradient>
<radialGradient id="gRingGold" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#f2c744"/><stop offset="1" stop-color="#a8761a"/></radialGradient>
'''

import math

def limb(pts, widths, fill="url(#gHorse)", stroke="#05070c"):
    """a tapered limb: outline offset along a polyline"""
    L, R = [], []
    for i, (x, y) in enumerate(pts):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; n = math.hypot(dx, dy) or 1
        nx, ny = -dy / n, dx / n; w = widths[i] / 2
        L.append((x + nx * w, y + ny * w)); R.append((x - nx * w, y - ny * w))
    pts2 = L + R[::-1]
    d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts2) + "Z"
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="1" stroke-linejoin="round"/>'

def nazgul():
    o = '<g class="nazgul-fig">'
    # tail and the cloak streaming behind, both ragged
    o += '<path d="M-36 -50 C-48 -56 -62 -50 -76 -38 C-68 -41 -62 -37 -70 -30 C-56 -35 -50 -31 -56 -22 C-46 -30 -40 -34 -34 -42Z" fill="#0a0e18" stroke="#05070c" stroke-width="1"/>'
    o += '<path d="M6 -88 C-10 -92 -34 -86 -58 -72 C-50 -72 -46 -68 -56 -62 C-44 -64 -40 -58 -48 -50 C-36 -56 -28 -52 -30 -44 C-20 -52 -10 -52 -2 -56 L14 -60Z" fill="url(#gCloakN)" stroke="#05070c" stroke-width="1.1" stroke-linejoin="round"/>'
    o += '<path d="M-2 -82 C-18 -82 -34 -76 -50 -68 M-4 -72 C-18 -72 -32 -66 -42 -60" stroke="#5a6fa0" stroke-width=".9" fill="none" opacity=".55"/>'
    # hind legs (far one darker), then the body, then the front legs
    o += limb([(-30, -44), (-44, -32), (-56, -24), (-66, -22), (-72, -16)], [11, 8, 4.6, 3.8, 5], "#161e30")
    o += limb([(-24, -40), (-34, -26), (-42, -14), (-46, -6), (-48, 0)], [12, 8, 4.6, 3.8, 5.4], "url(#gHorse)")
    o += '<path d="M-37 -50 C-35 -60 -22 -62 -10 -58 C2 -56 12 -58 20 -62 C26 -70 32 -80 40 -86 L40 -95 L46 -89 C54 -88 62 -80 66 -72 C67 -68 64 -66 61 -67 L54 -68 C50 -66 46 -62 42 -56 C38 -50 34 -44 32 -40 C22 -30 6 -30 -8 -32 C-20 -32 -30 -38 -37 -50Z" fill="url(#gHorse)" stroke="#05070c" stroke-width="1.3" stroke-linejoin="round"/>'
    o += '<path d="M-33 -56 C-20 -62 2 -57 20 -62 C26 -70 32 -80 40 -86 M46 -89 C54 -88 62 -80 66 -72" fill="none" stroke="#9fb6d8" stroke-width="1.5" opacity=".75" stroke-linecap="round"/>'
    o += '<path d="M-14 -34 C-4 -26 14 -26 26 -34" fill="none" stroke="#0a0e18" stroke-width="3" opacity=".6"/><path d="M-8 -50 C0 -54 10 -53 16 -50" stroke="#6a7fa5" stroke-width="1" fill="none" opacity=".5"/>'   # ribs and shoulder muscle
    o += '<circle cx="55" cy="-79" r="1.5" fill="#ff6a3a"/><circle cx="55" cy="-79" r="4" fill="url(#eyeglow)"/><path d="M62 -73 q3 2 1 4" stroke="#05070c" stroke-width="1.2" fill="none"/>'
    o += '<path d="M40 -86 C34 -90 30 -86 28 -82" stroke="#05070c" stroke-width="1" fill="none"/>'
    # flowing mane
    o += '<path d="M22 -66 C16 -72 8 -70 2 -66 C8 -66 12 -64 16 -62 C12 -74 4 -78 -4 -74 M30 -76 C24 -82 14 -82 8 -78 M38 -84 C32 -90 24 -92 18 -88" fill="none" stroke="#070a12" stroke-width="2.6" stroke-linecap="round"/>'
    o += '<path d="M41 -57 C46 -58 52 -62 55 -66 M38 -58 C44 -52 50 -56 54 -60" stroke="#6a2a22" stroke-width="1.4" fill="none"/>'   # bridle
    o += limb([(18, -44), (30, -40), (42, -34), (52, -28), (60, -26)], [12, 8, 5, 3.8, 5], "#161e30")
    o += limb([(24, -42), (34, -30), (42, -18), (46, -8), (48, 0)], [12, 8, 4.6, 3.8, 5.4], "url(#gHorse)")
    o += '<path d="M-72 -16 l-4 -2 M-48 0 l-5 0 M60 -26 l4 1 M48 0 l4 0" stroke="#7f95b8" stroke-width="1.3" opacity=".7" stroke-linecap="round"/>'
    # saddle blanket
    o += '<path d="M-14 -58 C-6 -53 8 -53 14 -59 L12 -44 C4 -40 -6 -40 -14 -44Z" fill="#101626" stroke="#05070c" stroke-width="1"/><path d="M-13 -46 L13 -46" stroke="#6a2a2a" stroke-width="1.4"/>'
    # the rider: torso leaning forward, black hood, a raised arm with a long sword
    o += '<path d="M-8 -56 C-10 -72 -4 -90 8 -100 C14 -105 20 -102 22 -95 C26 -84 26 -70 20 -56 C10 -52 0 -52 -8 -56Z" fill="url(#gCloakN)" stroke="#05070c" stroke-width="1.2" stroke-linejoin="round"/>'
    o += '<path d="M8 -100 C14 -105 20 -102 22 -95 C17 -93 12 -94 8 -100Z" fill="#020307"/><ellipse cx="17" cy="-94" rx="4" ry="5.2" fill="#020307" transform="rotate(-14 17 -94)"/>'
    o += '<circle cx="18.6" cy="-94.4" r="1.1" fill="#ff5a2a"/><circle cx="18.6" cy="-94.4" r="3.4" fill="url(#eyeglow)"/>'
    o += '<path d="M3 -84 C10 -80 16 -70 18 -62" stroke="#5a6fa0" stroke-width=".9" fill="none" opacity=".6"/>'
    o += '<path d="M14 -84 C24 -88 30 -96 34 -106" stroke="#05070c" stroke-width="6.4" fill="none" stroke-linecap="round"/><path d="M14 -84 C24 -88 30 -96 34 -106" stroke="#27345a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>'
    o += '<path d="M33 -107 L44 -146" stroke="#05070c" stroke-width="4.6" stroke-linecap="round"/><path d="M34.4 -108 L44 -144 L45.6 -143.4 L36.2 -107.4Z" fill="url(#gSteel)"/><path d="M28 -106 l10 3" stroke="#05070c" stroke-width="2.4" stroke-linecap="round"/><path d="M35 -112 L44.6 -146" stroke="#fff" stroke-width=".5" opacity=".7"/>'
    o += '<path d="M16 -78 C24 -72 36 -64 40 -58" stroke="#05070c" stroke-width="5.2" fill="none" stroke-linecap="round"/><path d="M16 -78 C24 -72 36 -64 40 -58" stroke="#27345a" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/>'
    o += '</g>'
    return o

def hobbit(kind):
    """kind 'frodo' or 'sam'; ~34 units tall, striding right, feet at y=0"""
    cloak = "url(#gCloakF)" if kind == "frodo" else "url(#gCloakS)"
    hair = "#2a1a0e" if kind == "frodo" else "#8a5a2a"
    o = '<g>'
    # feet, big and bare
    o += '<path d="M-6 -2 q-5 0 -6 3 q4 2 9 1 q3 -1 2 -4z" fill="url(#gSkin)" stroke="#5a3a1c" stroke-width=".8"/><path d="M5 -3 q6 0 8 3 q-5 2 -10 1 q-2 -1 2 -4z" fill="url(#gSkin)" stroke="#5a3a1c" stroke-width=".8"/>'
    o += '<path d="M-10 0 l-1 -1 M-8 1 l0 -1.4 M10 0 l1.4 -1 M7 1 l0 -1.4" stroke="#6a4020" stroke-width=".6"/>'
    # legs in breeches
    o += '<path d="M-5 -16 L-7 -3" stroke="#6a4a2c" stroke-width="5.4" stroke-linecap="round"/><path d="M4 -16 L7 -4" stroke="#6a4a2c" stroke-width="5.4" stroke-linecap="round"/><path d="M-5 -16 L-7 -3" stroke="#a07a4c" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>'
    # pack for Sam, drawn behind
    if kind == "sam":
        o += '<path d="M-13 -34 C-22 -32 -22 -16 -14 -12 C-8 -10 -6 -14 -6 -22 C-6 -30 -8 -34 -13 -34Z" fill="url(#gPack)" stroke="#2c1a0a" stroke-width="1"/>'
        o += '<path d="M-20 -30 L-8 -32 M-21 -25 L-8 -26 M-19 -19 L-8 -21" stroke="#2c1a0a" stroke-width=".8"/><circle cx="-17" cy="-36" r="3.4" fill="#7a7a82" stroke="#2c1a0a" stroke-width=".8"/><path d="M-21 -37 q4 -3 8 0" stroke="#2c1a0a" stroke-width=".8" fill="none"/>'
        o += '<rect x="-24" y="-28" width="5" height="12" rx="2.4" fill="#b8a07a" stroke="#2c1a0a" stroke-width=".8" transform="rotate(-8 -22 -22)"/>'
    # cloak (flaring behind) and tunic
    o += f'<path d="M-6 -34 C-14 -30 -16 -20 -13 -12 C-8 -14 -2 -14 6 -14 C8 -22 6 -30 1 -34 C-2 -36 -4 -36 -6 -34Z" fill="{cloak}" stroke="#14230f" stroke-width="1" stroke-linejoin="round"/>'
    o += '<path d="M-6 -33 C-10 -28 -11 -22 -10 -16" stroke="#cfe6a8" stroke-width=".9" fill="none" opacity=".6"/>'
    o += '<path d="M-3 -34 C4 -36 8 -30 7 -22 L2 -16 L-2 -22Z" fill="#c9b27a" stroke="#4a3a1c" stroke-width=".8"/>'   # waistcoat
    o += '<path d="M-5 -19 L5 -17" stroke="#5a3a1a" stroke-width="1.6"/><rect x="-1" y="-20" width="2.6" height="3" fill="#d8b04a" stroke="#4a3a1c" stroke-width=".5"/>'   # belt
    # arm and staff / sword
    if kind == "sam":
        o += '<path d="M3 -30 L11 -26" stroke="#c9b27a" stroke-width="3.4" stroke-linecap="round"/><circle cx="12" cy="-26" r="2" fill="url(#gSkin)" stroke="#5a3a1c" stroke-width=".6"/><path d="M13 -44 L11 2" stroke="#5a3a1c" stroke-width="1.8" stroke-linecap="round"/><path d="M12 -44 L14 -48" stroke="#5a3a1c" stroke-width="1.6" stroke-linecap="round"/>'
    else:
        o += '<path d="M3 -30 L10 -24" stroke="#c9b27a" stroke-width="3.4" stroke-linecap="round"/><circle cx="11" cy="-24" r="2" fill="url(#gSkin)" stroke="#5a3a1c" stroke-width=".6"/><path d="M-6 -17 L-12 -10" stroke="#5a4a2a" stroke-width="2.4" stroke-linecap="round"/><path d="M-12 -10 l-6 6" stroke="#cfdcec" stroke-width="1.2" stroke-linecap="round"/>'
        o += '<path d="M2 -33 l2 3 l2 -3 l-2 -1z" fill="#cfe9d0" stroke="#4a6a4a" stroke-width=".6"/>'   # the leaf brooch
    # head: face, hair, hood bunched on the shoulders
    o += f'<path d="M-6 -35 C-8 -39 -6 -43 -2 -44 C4 -45 8 -42 7 -37 C6 -33 -2 -32 -6 -35Z" fill="{cloak}" stroke="#14230f" stroke-width=".9"/>'
    o += '<ellipse cx="1.4" cy="-41" rx="5.2" ry="5.6" fill="url(#gSkin)" stroke="#5a3a1c" stroke-width=".9"/>'
    o += f'<path d="M-3.6 -43 C-4 -48 2 -49 5 -46 C7 -44 6 -42 5 -42 C4 -44 0 -45 -3.6 -43Z" fill="{hair}" stroke="#1a0f06" stroke-width=".5"/>'
    o += f'<circle cx="-3" cy="-44" r="1.8" fill="{hair}"/><circle cx="0" cy="-46.4" r="2" fill="{hair}"/><circle cx="3.4" cy="-46" r="1.8" fill="{hair}"/><circle cx="-4.4" cy="-41.6" r="1.6" fill="{hair}"/>'
    o += '<circle cx="4" cy="-41" r=".7" fill="#2a1a0e"/><path d="M5.4 -39 q1 .6 2 0" stroke="#9a5a3a" stroke-width=".6" fill="none"/><path d="M6.4 -41.6 l1.6 .8 l-1.4 .8" stroke="#b57a52" stroke-width=".6" fill="none"/><path d="M-3.4 -40 q-1.8 .2 -1 2" stroke="#b57a52" stroke-width=".6" fill="none"/>'
    o += '</g>'
    return o

def frodo_and_sam():
    return f'<g class="fs-fig"><g transform="translate(-14 0) scale(1.0)">{hobbit("frodo")}</g><g transform="translate(14 0) scale(1.02)">{hobbit("sam")}</g></g>'

def ring_black(r=15):
    return (f'<ellipse cx="0" cy="3" rx="{r}" ry="{r*.5}" fill="#000" opacity=".4"/><circle r="{r}" fill="#0b0b0e" stroke="#000" stroke-width="1"/><circle r="{r*.64}" fill="#efe9d6" stroke="#1a1a1a" stroke-width="1"/>'
            f'<circle r="{r*.64}" fill="none" stroke="#fff" stroke-width=".8" opacity=".5"/>')

def ring_gold(r=15):
    return (f'<ellipse cx="0" cy="3" rx="{r}" ry="{r*.5}" fill="#000" opacity=".4"/><circle r="{r}" fill="url(#gRingGold)" stroke="#6a4a0c" stroke-width="1"/><circle r="{r*.64}" fill="#efe9d6" stroke="#8a6a14" stroke-width="1"/>'
            f'<path d="M{-r*.85} {-r*.2} A{r*.9} {r*.9} 0 0 1 {-r*.2} {-r*.85}" fill="none" stroke="#fff6bf" stroke-width="1.6" opacity=".85" stroke-linecap="round"/>')

if __name__ == "__main__":
    page = f'''<!doctype html><meta charset="utf-8"><body style="margin:0;background:#8aa0a8"><svg width="1000" height="520" viewBox="-90 -150 230 150" xmlns="http://www.w3.org/2000/svg"><defs>{DEFS}<radialGradient id="eyeglow"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient></defs>
<g transform="translate(-20 -14)">{ring_black(17)}</g><g transform="translate(-20 -14)">{nazgul()}</g>
<g transform="translate(95 -14)">{ring_gold(17)}</g><g transform="translate(95 -14) scale(1.0)">{frodo_and_sam()}</g></svg>'''
    open("figs.html", "w").write(page)
