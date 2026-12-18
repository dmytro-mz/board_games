"""Regenerate src/carcassonne/web/static/shapes.js: the outlines (city walls, roads, village spots, pennant spots) of the
24 tile kinds, measured on the tile distribution sheet so the tiles have the shapes of the printed ones.

Only geometry is taken from the sheet: every tile picture is split into field / road / city by colour and the borders
between them are smoothed into paths in a 100 x 100 tile. No pixels or painting are kept; the art is drawn in art.js.

uv run --with pymupdf --with opencv-python-headless --with scipy --with scikit-image --with pillow python \
    scripts/carcassonne/trace_shapes.py Base_Tiles.pdf
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d
from skimage.graph import MCP_Geometric
from skimage.morphology import skeletonize

names = [
    "B",
    "A",
    "C",
    "R",
    "Q",
    "T",
    "S",
    "N",
    "M",
    "P",
    "O",
    "G",
    "F",
    "I",
    "H",
    "E",
    "J",
    "K",
    "L",
    "D",
    "U",
    "V",
    "W",
    "X",
    "START",
]
IMAGES: dict[str, Image.Image] = {}


def masks(n):
    im = np.array(IMAGES[n].convert("RGB"))
    im = cv2.GaussianBlur(im, (3, 3), 0)
    hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV).astype(float)
    H, S, V = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    green = (H > 55) & (H < 150) & (S > 0.28)
    road = (S < 0.22) & (V > 0.55)
    halo = cv2.dilate(road.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    city = ~green & ~halo
    return im, green, road, city


ROADS = {  # tile -> list of road pieces (sides; one side = dead end)
    "A": [(2,)],
    "D": [(1, 3)],
    "J": [(2, 3)],
    "K": [(1, 2)],
    "L": [(1,), (2,), (3,)],
    "O": [(1, 2)],
    "P": [(1, 2)],
    "S": [(2,)],
    "T": [(2,)],
    "U": [(0, 2)],
    "V": [(2, 3)],
    "W": [(1,), (2,), (3,)],
    "X": [(0,), (1,), (2,), (3,)],
    "START": [(1, 3)],
}
CITIES = {
    "C": 1,
    "R": 1,
    "Q": 1,
    "T": 1,
    "S": 1,
    "N": 1,
    "M": 1,
    "P": 1,
    "O": 1,
    "G": 1,
    "F": 1,
    "I": 2,
    "H": 2,
    "E": 1,
    "J": 1,
    "K": 1,
    "L": 1,
    "D": 1,
}
ROT_BACK = {"G", "F"}  # drawn on the sheet turned a quarter clockwise
MID = [(50, 0), (100, 50), (50, 100), (0, 50)]


def to_print(n, pts):
    pts = np.asarray(pts, float)
    if n in ROT_BACK:
        pts = np.stack([pts[:, 1], 100 - pts[:, 0]], 1)
    return pts


def resample(pts, n, closed=False):
    pts = np.asarray(pts, float)
    if closed:
        pts = np.vstack([pts, pts[:1]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    t = np.linspace(0, d[-1], n, endpoint=not closed)
    return np.stack([np.interp(t, d, pts[:, 0]), np.interp(t, d, pts[:, 1])], 1)


def clean_city(city, k=11):
    m = city.astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    out = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] > 0.05 * m.size:
            out[lab == i] = 255
    # fill holes
    inv = 255 - out
    n, lab = cv2.connectedComponents(inv)
    for i in range(1, n):
        if (lab == i).sum() < 0.03 * m.size:
            out[lab == i] = 255
    return out > 0


def city_shapes(n, mask):
    H, W = mask.shape
    P = 14
    m = np.pad(mask.astype(np.uint8) * 255, P, mode="edge")
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cnts:
        c = c[:, 0, :].astype(float)
        if cv2.contourArea(c.astype(np.float32)) < 0.05 * H * W:
            continue
        r = resample(c, 260, closed=True)
        r = np.stack([gaussian_filter1d(r[:, 0], 5, mode="wrap"), gaussian_filter1d(r[:, 1], 5, mode="wrap")], 1)
        r = r - P + 0.5
        r[:, 0] = np.clip(r[:, 0] / W * 100, 0, 100)
        r[:, 1] = np.clip(r[:, 1] / H * 100, 0, 100)
        out.append(r)
    return out


def poly_to_path(pts, eps=0.12):
    c = cv2.approxPolyDP(np.round(pts * 10).astype(np.int32).reshape(-1, 1, 2), eps * 10, True)[:, 0, :] / 10
    return c


def walls_of(pts, tol=1.2):
    """interior runs (not on the tile border) of a closed polygon, as lists of points; each run reaches the border"""
    inner = ~((pts[:, 0] < tol) | (pts[:, 0] > 100 - tol) | (pts[:, 1] < tol) | (pts[:, 1] > 100 - tol))
    if inner.all():
        return [np.vstack([pts, pts[:1]])]
    if not inner.any():
        return []
    k = int(np.argmin(inner))
    pts = np.roll(pts, -k, 0)
    inner = np.roll(inner, -k)
    N = len(pts)
    runs = []
    i = 0
    while i < N:
        if inner[i]:
            j = i
            while j + 1 < N and inner[j + 1]:
                j += 1
            lo = max(i - 1, 0)
            hi = min(j + 1, N - 1)
            runs.append(pts[lo : hi + 1])
            i = j + 1
        else:
            i += 1
    return [r for r in runs if len(r) > 4]


def fmt(pts):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def d_poly(pts, close=True):
    return "M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + ("Z" if close else "")


def road_center(n, road, sides):
    H, W = road.shape
    m = cv2.morphologyEx(road.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    sk = skeletonize(m)

    def near(side, rad=7):
        mx, my = MID[side][0] / 100 * W, MID[side][1] / 100 * H
        ys, xs = np.nonzero(sk)
        d = np.hypot(xs - mx, ys - my)
        for _, (yy, xx) in sorted(zip(d, zip(ys, xs, strict=True), strict=True))[:200]:
            border = {0: yy, 1: W - 1 - xx, 2: H - 1 - yy, 3: xx}[side]
            if border <= rad * 1.6:
                return (yy, xx)
        return None

    s0 = near(sides[0])
    if s0 is None:
        raise SystemExit(f"{n}: no skeleton at side {sides[0]}")
    cost = np.where(sk, 1.0, np.inf)
    mcp = MCP_Geometric(cost, fully_connected=True)
    costs, _ = mcp.find_costs([s0])
    if len(sides) == 2:
        s1 = near(sides[1])
        path = mcp.traceback(s1)
    else:
        c2 = np.where(np.isfinite(costs), costs, -1)
        end = np.unravel_index(np.argmax(c2), c2.shape)
        path = mcp.traceback(end)
    path = np.array([(x, y) for y, x in path], float)
    return path, (W, H)


def smooth_road(path, WH, sides):
    W, H = WH
    p = resample(path, 80)
    p = np.stack([gaussian_filter1d(p[:, 0], 3.5, mode="nearest"), gaussian_filter1d(p[:, 1], 3.5, mode="nearest")], 1)
    p[:, 0] = p[:, 0] / W * 100
    p[:, 1] = p[:, 1] / H * 100

    def land(p, side):
        """make the start of the road leave the tile exactly through the middle of `side`"""
        tgt = np.array(MID[side], float)
        k = {0: 1, 1: 0, 2: 1, 3: 0}[side]
        edge = {0: 0, 1: 100, 2: 100, 3: 0}[side]  # coordinate that is the border's
        dist = np.abs(p[:, k] - edge)
        keep = np.argmax(dist >= 3.5)  # first point that is clear of the border
        q = p[keep].copy()
        lat = 1 - k  # lateral coordinate
        off = tgt[lat] - q[lat]
        q2 = p[keep:].copy()
        n = len(q2)
        w = np.clip(1 - np.arange(n) / (0.4 * n), 0, 1) ** 1.5
        q2[:, lat] += off * w
        return np.vstack([tgt, q2])

    p = land(p, sides[0])
    if len(sides) == 2:
        p = land(p[::-1], sides[1])[::-1]
    return p


def catmull(p):
    # smooth cubic path through points (sparse)
    p = resample(p, 9)
    d = [f"M{p[0][0]:.1f},{p[0][1]:.1f}"]
    P = np.vstack([p[0], p, p[-1]])
    for i in range(1, len(P) - 2):
        c1 = P[i] + (P[i + 1] - P[i - 1]) / 6
        c2 = P[i + 1] - (P[i + 2] - P[i]) / 6
        d.append(f"C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {P[i + 1][0]:.1f},{P[i + 1][1]:.1f}")
    return "".join(d)


def shield_at(n, im):
    hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV).astype(float)
    H, S, V = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    blue = (H > 200) & (H < 250) & (S > 0.45) & (V > 0.4)
    ys, xs = np.nonzero(blue)
    if len(xs) < 12:
        return None
    h, w = blue.shape
    return (xs.mean() / w * 100, ys.mean() / h * 100)


def sides_touched(poly):
    P = np.round(poly * 10).astype(np.float32).reshape(-1, 1, 2)
    out = []
    for sd, (mx, my) in enumerate(MID):
        ix = {0: (0, 3), 1: (-3, 0), 2: (0, -3), 3: (3, 0)}[sd]
        q = (float(mx + ix[0]) * 10, float(my + ix[1]) * 10)
        if cv2.pointPolygonTest(P, q, False) >= 0:
            out.append(sd)
    return out


def nearest(pts, xy):
    return int(np.argmin(np.hypot(*(pts - np.array(xy)).T)))


def load_images(pdf: str) -> None:
    import pymupdf  # the 25 tile pictures of the sheet, in reading order (the sheet stores them upside down)
    from PIL import ImageOps

    doc = pymupdf.open(pdf)
    page = doc[0]
    items = sorted(
        (round(r.y0 / 50), r.x0, im[0]) for im in page.get_images(full=True) for r in page.get_image_rects(im[0])
    )
    for n, (_, _, xref) in zip(names, items, strict=True):
        pix = pymupdf.Pixmap(doc, xref)
        if pix.n > 3:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        IMAGES[n] = ImageOps.flip(Image.open(__import__("io").BytesIO(pix.tobytes("png"))))


OUT = Path(__file__).resolve().parents[2] / "src/carcassonne/web/static/shapes.js"


def main() -> None:
    load_images(sys.argv[1])
    result = {}
    for n in names:
        im, _, road, city = masks(n)
        out = {}
        sh = shield_at(n, im)
        if sh:
            out["shield"] = [round(float(v), 1) for v in to_print(n, [sh])[0]]
        if n in CITIES:
            polys = [poly_to_path(to_print(n, r)) for r in city_shapes(n, clean_city(city, 5 if n == "I" else 11))]
            merged_walls = None
            if n == "I" and len(polys) == 1:
                c = polys[0]
                merged_walls = [d_poly(w, False) for w in walls_of(c)]
                # the wall the two cities share runs from where they meet on to the corner of the tile (as on the sheet)
                merged_walls.append(d_poly(np.array([[3.5, 0.0], [13.0, 20.0]]), False))
                ib = nearest(c, (11, 23))
                ia = nearest(c, (14, 19))
                i0 = nearest(c, (0, 0))
                iT = nearest(c, (91, 0))
                left = np.vstack([c[i0 : ib + 1], [[13, 20]]])
                cap = np.vstack([[[13, 20]], c[ia:], c[: i0 + 1]]) if iT < i0 else None
                # contour starts at (91,0): c[:i0+1] = (91,0)..(0,0)
                polys = [cap, left]
            cs = []
            for c in polys:
                cs.append(
                    {"sides": sides_touched(c), "fill": d_poly(c), "walls": [d_poly(w, False) for w in walls_of(c)]}
                )
                cs[-1]["_pts"] = c
            if merged_walls is not None:
                for x in cs:
                    x["walls"] = []
                cs[0]["walls"] = merged_walls
            out["cities"] = cs
        if n in ROADS and n != "START":
            rs = []
            for sides in ROADS[n]:
                path, wh = road_center(n, road, sides)
                p = smooth_road(path, wh, sides)
                rs.append({"sides": list(sides), "p": p})
            if n in ("L", "W", "X"):
                J = np.mean([r["p"][-1] for r in rs], axis=0)
                J = np.clip(J, [47, 47], [53, 58])
                out["village"] = [round(float(J[0]), 1), round(float(J[1]), 1)]
                for r in rs:
                    r["p"] = np.vstack([r["p"], J])
            for r in rs:
                r["d"] = catmull(r["p"])
                r["_pts"] = r["p"]
            out["roads"] = rs
        result[n] = out
    write(result)


def write(R):
    out = {}
    for n, v in R.items():
        if n in ("START", "B"):
            continue
        e = {}
        if v.get("cities"):
            e["cities"] = [{"sides": c["sides"], "fill": c["fill"], "walls": c["walls"]} for c in v["cities"]]
        if v.get("roads"):
            e["roads"] = [{"sides": r["sides"], "d": r["d"]} for r in v["roads"]]
        if v.get("village"):
            e["village"] = v["village"]
        if v.get("shield"):
            x, y = v["shield"]
            e["shield"] = [round(max(x, 10.5), 1), round(max(y, 11.5), 1)]
        if e:
            out[n] = e
    lines = [
        "// Outlines of the 24 tile kinds (printed orientation, 100 x 100): where the city walls and the roads run, so the",
        "// tiles have the shapes of the distribution sheet. Generated by scripts/carcassonne/trace_shapes.py from the",
        "// outlines only (no pixels or painting are used); regenerate it, do not edit it by hand.",
        "",
        "export const SHAPES = {",
    ]
    for k, e in out.items():
        lines.append(f"  {k}: {json.dumps(e, separators=(',', ':'))},")
    lines.append("};")
    OUT.write_text("\n".join(lines) + "\n")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
