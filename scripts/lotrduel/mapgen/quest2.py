"""The Quest of the Ring as the real piece works: Frodo's road below, the Nazgûl's glass slider above it. Frodo's step
slides the glass on; the Nazgûl walks the glass towards Frodo's end of it. Bonus spaces on each strip are 3/6/9/12 from its own start."""
import math, random
from quest import icon
from mapart import f
import figures

W, H = 1000, 192
DX = 31.4
X0 = 40
Y_BASE, Y_GLASS = 156, 108
BONUS = {3: "coin", 6: "unit", 9: "turn", 12: "fortress"}

def x_of(a): return X0 + a * DX

def disc(x, y, kind=None, spent=False, tint="#d9a84a", n=None):
    o = f'<g opacity="{.42 if spent else 1}">'
    if kind:
        o += f'<circle cx="{f(x)}" cy="{f(y+1.5)}" r="14.5" fill="#000" opacity=".35"/><circle cx="{f(x)}" cy="{f(y)}" r="14.6" fill="#1b130b" stroke="{tint}" stroke-width="2.2"/><circle cx="{f(x)}" cy="{f(y)}" r="11.6" fill="#3a2a14" stroke="#8a6a24" stroke-width=".9"/>{icon(kind, x, y)}'
    else:
        o += (f'<circle cx="{f(x)}" cy="{f(y+1.6)}" r="12" fill="#000" opacity=".35"/><circle cx="{f(x)}" cy="{f(y)}" r="12" fill="#f4efe0" stroke="{tint}" stroke-width="1.4"/>'
              f'<circle cx="{f(x-2)}" cy="{f(y-3)}" r="4.5" fill="#fff" opacity=".5"/>'
              f'<path d="M{f(x)} {f(y-6)} l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5z" fill="#c9b27a" opacity=".75"/>')
    if spent: o += f'<path d="M{f(x-5)} {f(y)} l3.6 4 6.4 -8" stroke="#f6d663" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    return o + "</g>"

def quest_svg(fs=3, ks=5, spent_f=(3,), spent_n=(3,)):
    """fs: Frodo's steps from his start (0..14); ks: the Nazgûl's steps along the slider (0..14)"""
    r = random.Random(3)
    o = [f'<svg class="quest-svg" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">']
    o.append('''<defs>
<linearGradient id="qsky" x1="0" x2="1"><stop offset="0" stop-color="#3e6a3e"/><stop offset=".3" stop-color="#4b5a52"/><stop offset=".62" stop-color="#5a3a2e"/><stop offset="1" stop-color="#7a2410"/></linearGradient>
<linearGradient id="qlight" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd890" stop-opacity=".3"/><stop offset=".6" stop-color="#ffd890" stop-opacity="0"/></linearGradient>
<linearGradient id="qfade" x1="0" x2="0" y1="0" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
<linearGradient id="qmg" gradientUnits="userSpaceOnUse" x1="0" x2="800"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="qm"><rect width="1000" height="192" fill="url(#qmg)"/></mask>
<radialGradient id="doomglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".95"/><stop offset=".5" stop-color="#ff5a0a" stop-opacity=".4"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient>
<linearGradient id="glass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#cfe6ff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
<clipPath id="qclip"><rect width="1000" height="192" rx="8"/></clipPath></defs>''')
    o.append('<g clip-path="url(#qclip)"><rect width="1000" height="192" fill="url(#qsky)"/><rect width="1000" height="192" fill="url(#qlight)"/>')
    for _ in range(40):
        x = r.uniform(0, 1000); y = r.uniform(6, 70); k = x / 1000
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r.uniform(.5, 1.3))}" fill="{"#fff6d0" if k<.6 else "#ffb070"}" opacity="{f(r.uniform(.25,.7))}"/>')
    o.append('<g mask="url(#qm)"><path d="M0 144 Q60 112 130 128 T260 122 T400 134 L400 192 H0Z" fill="#2f5a30" opacity=".85"/><path d="M0 160 Q80 134 160 150 T330 144 L330 192 H0Z" fill="#274a27"/>')
    o.append('<path d="M120 192 L170 148 L220 116 L250 82 L292 112 L330 66 L380 116 L420 92 L470 128 L520 100 L580 136 L640 96 L700 134 L760 128 L800 192Z" fill="#59606a" opacity=".55"/><path d="M170 148 L220 116 L250 82 L270 100 L230 134Z" fill="#fff" opacity=".12"/></g>')
    o.append('<path d="M470 192 L520 154 L560 124 L590 100 L610 120 L640 78 L672 116 L700 90 L736 124 L770 100 L800 128 L830 114 L870 136 L1000 96 V192Z" fill="#2a1814"/>')
    o.append('<path d="M840 192 L900 134 L940 86 L964 56 L986 92 L1000 106 V192Z" fill="#3a2420"/><ellipse cx="940" cy="136" rx="170" ry="84" fill="url(#doomglow)" opacity=".85"/>')
    o.append('<path d="M956 60 q-10 -14 4 -26 q14 -10 2 -26" fill="none" stroke="#2a1a16" stroke-width="10" opacity=".4" stroke-linecap="round"/><path d="M962 58 Q954 86 940 116 M964 60 Q974 90 968 128" stroke="#ff8a2a" stroke-width="3" fill="none" opacity=".9" stroke-linecap="round"/>')
    o.append('<rect width="1000" height="192" fill="url(#qfade)"/>')
    # --- Frodo's road (the base): 15 spaces from his start (abs 14) to Mount Doom (abs 28)
    yb = Y_BASE
    o.append(f'<path d="M{x_of(14)-22} {yb+16} H{x_of(28)+22} a14 14 0 0 0 0 -32 H{x_of(14)-22} a14 14 0 0 0 0 32Z" fill="#14100a" opacity=".62"/>')
    o.append(f'<rect x="{f(x_of(14)-20)}" y="{yb-17}" width="{f(x_of(28)-x_of(14)+40)}" height="34" rx="16" fill="#26190d" stroke="#e8c76a" stroke-width="1.4" opacity=".92"/>')
    o.append(f'<rect x="{f(x_of(14)-17)}" y="{yb-14}" width="{f(x_of(28)-x_of(14)+34)}" height="28" rx="13" fill="#6a4f2c" opacity=".7"/>')
    for s in range(15):
        a = 14 + s; x = x_of(a)
        if s == 14: o.append(disc(x, yb, None, False, "#e8c76a") + f'<g transform="translate({f(x)} {yb})"><path d="M-9 6 L-4 -4 L-1 -1 L2 -8 L5 -1 L9 6Z" fill="#c4321f" stroke="#5a0f06" stroke-width="1"/><path d="M-1 -3 Q1 -8 3 -3" stroke="#ffd36a" stroke-width="1.6" fill="none"/></g>')
        else: o.append(disc(x, yb, BONUS.get(s), s in spent_f, "#e8c76a"))
    # --- the Nazgûl's glass slider, lying on Frodo's piece: its front end is Frodo's space
    xa, xb = x_of(fs), x_of(fs + 14)
    yg = Y_GLASS
    o.append(f'<rect x="{f(xa-19)}" y="{yg-19}" width="{f(xb-xa+38)}" height="38" rx="14" fill="#000" opacity=".25" transform="translate(0 5)"/>')
    o.append(f'<rect x="{f(xa-19)}" y="{yg-19}" width="{f(xb-xa+38)}" height="38" rx="14" fill="url(#glass)" stroke="#dff0ff" stroke-width="1.5" opacity=".95"/>')
    o.append(f'<path d="M{f(xa-8)} {yg-16} H{f(xb+8)}" stroke="#fff" stroke-width="1.4" opacity=".55" stroke-linecap="round"/>')
    for s in range(15):
        a = fs + s; x = x_of(a)
        if s == 14:
            o.append(f'<circle cx="{f(x)}" cy="{yg}" r="12" fill="#2a0a08" stroke="#c4321f" stroke-width="2"/><circle cx="{f(x)}" cy="{yg}" r="6" fill="none" stroke="#ff7a4a" stroke-width="1.2" stroke-dasharray="2 2"/>')
        else: o.append(disc(x, yg, BONUS.get(s), s in spent_n, "#c4321f"))
    # gap: the spaces the Nazgûl still has to cross, between him and Frodo
    ax = x_of(fs + ks)
    gap = 14 - ks
    o.append(f'<path d="M{f(ax+16)} {yg-26} Q{f((ax+xb)/2)} {yg-44} {f(xb-12)} {yg-26}" fill="none" stroke="#ff9a60" stroke-width="1.6" stroke-dasharray="3 5" stroke-linecap="round"/>')
    mx = (ax + xb) / 2
    o.append(f'<g transform="translate({f(mx)} {yg-42})"><rect x="-76" y="-11" width="152" height="20" rx="10" fill="#150f09" stroke="#e0562a" stroke-width="1.3"/><text y="3.6" text-anchor="middle" font-family="Cinzel,serif" font-weight="800" font-size="11" fill="#ffb78a">{gap} TO CATCH FRODO</text></g>')
    # --- the two pieces
    o.append(f'<g transform="translate({f(ax)} {yg-4})">{figures.ring_black(13.5)}</g>')
    o.append(f'<g transform="translate({f(ax)} {yg-13}) scale(.5)">{figures.nazgul()}</g>')
    fx = x_of(14 + fs)
    o.append(f'<g transform="translate({f(fx)} {yb-4})">{figures.ring_gold(14.5)}</g>')
    o.append(f'<g transform="translate({f(fx)} {yb-13}) scale(1.18)">{figures.frodo_and_sam()}</g>')
    o.append('</g></svg>')
    return "".join(o)

if __name__ == "__main__":
    open("quest.html", "w").write(f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Alegreya+Sans:wght@700&display=swap" rel="stylesheet"><body style="margin:0;background:#15110d"><svg width="0" height="0" style="position:absolute"><defs>{figures.DEFS}<radialGradient id="eyeglow"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient></defs></svg>{quest_svg()}')
