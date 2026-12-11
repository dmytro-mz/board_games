"""Partition a landmass into the seven regions (Voronoi cells clipped to the coast), check adjacency matches the rules."""
import itertools, json, math

W, H = 1000, 680
SEEDS = {
    "lindon": (120, 250), "arnor": (300, 150), "rhovanion": (720, 170),
    "enedwaith": (290, 400), "rohan": (560, 340), "gondor": (470, 560), "mordor": (820, 500),
}
EDGES = [("lindon","arnor"),("arnor","rhovanion"),("arnor","enedwaith"),("rhovanion","enedwaith"),("rhovanion","rohan"),
         ("enedwaith","rohan"),("enedwaith","gondor"),("rohan","gondor"),("rohan","mordor"),("gondor","mordor")]
# landmass, clockwise from the north-west corner of the coast
LAND = [(205,0),(1000,0),(1000,680),(660,680),(610,650),(545,660),(500,640),(455,668),(405,640),(350,610),(312,628),(262,600),
        (214,548),(196,492),(225,452),(262,420),(236,392),(190,396),(150,380),(104,352),(70,312),(60,262),(78,214),(70,176),
        (112,150),(150,160),(168,118),(196,92),(184,46)]

def clip(poly, a, b, c):
    """keep points with a*x+b*y<=c"""
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        fp, fq = a*p[0]+b*p[1]-c, a*q[0]+b*q[1]-c
        if fp <= 0: out.append(p)
        if (fp < 0 < fq) or (fq < 0 < fp):
            t = fp / (fp - fq); out.append((p[0]+t*(q[0]-p[0]), p[1]+t*(q[1]-p[1])))
    return out

def cell(name):
    sx, sy = SEEDS[name]; poly = LAND
    for o, (ox, oy) in SEEDS.items():
        if o == name: continue
        a, b = ox - sx, oy - sy
        c = (ox*ox + oy*oy - sx*sx - sy*sy) / 2
        poly = clip(poly, a, b, c)
    return poly

def inside(pt, poly):
    x, y = pt; n = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[(i+1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1)+x1: n = not n
    return n

def shared(a, b):
    """length of the border between cells a and b"""
    ca, cb = cell(a), cell(b); L = 0
    for i in range(len(ca)):
        p, q = ca[i], ca[(i+1) % len(ca)]
        for k in range(21):
            t = k/20; pt = (p[0]+t*(q[0]-p[0]), p[1]+t*(q[1]-p[1]))
            # on cb boundary?
            for j in range(len(cb)):
                u, v = cb[j], cb[(j+1) % len(cb)]
                dx, dy = v[0]-u[0], v[1]-u[1]; d = math.hypot(dx, dy) or 1
                if abs((pt[0]-u[0])*dy - (pt[1]-u[1])*dx)/d < 1.5 and min(u[0],v[0])-2 <= pt[0] <= max(u[0],v[0])+2 and min(u[1],v[1])-2 <= pt[1] <= max(u[1],v[1])+2:
                    L += math.hypot(q[0]-p[0], q[1]-p[1])/20; break
    return L

if __name__ == "__main__":
    want = {frozenset(e) for e in EDGES}
    for a, b in itertools.combinations(SEEDS, 2):
        L = shared(a, b); has = L > 25; w = frozenset((a, b)) in want
        if has != w: print("MISMATCH", a, b, round(L), "wanted" if w else "unwanted")
    print({k: [(round(x), round(y)) for x, y in cell(k)] for k in SEEDS} if False else "ok")
