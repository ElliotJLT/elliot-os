"""Makes the /evals pictures out of nine Whistler prints.

The drawings are James McNeill Whistler's, printed between 1859 and 1887 and
in the public domain (Cleveland Museum of Art, open access, CC0). Nothing here
draws or redraws them. This lifts the printed ink off each scan, places four of
them on torn sheets and one along the foot of the page, traces the red line along ropes and rails that are already
in them, and works out in what order the ink should appear as that line passes.

    pip install numpy scipy pillow scikit-image
    python3 scripts/evals-art.py [folder for the scans]

Writes public/evals/*.webp and lib/evalsArt.ts. Everything is measured in
heights of the collage: x runs 0 to WIDE, y runs 0 to 1.
"""

import json
import os
import sys
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public/evals")
SCANS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".scans")
H = 1500  # pixels per collage height in the finished files
WIDE = 3.68

# museum id, then how dark a mark has to be to count as ink, and to be solid
PRINTS = {
    "liverpool": (122499, 0.07, 0.74),  # Shipping at Liverpool, 1867
    "battersea": (104302, 0.10, 0.74),  # Old Battersea Bridge, 1879
    "hurlingham": (143832, 0.08, 0.80),  # Hurlingham, 1879
    "pool": (104295, 0.09, 0.80),  # The Pool, 1859
    "price": (105026, 0.07, 0.66),  # Price's Candle-Works, 1876-77
    "study": (106291, 0.05, 0.80),  # Study, 1878
    "storm": (106404, 0.08, 0.66),  # The Storm, 1861
    "tilbury": (105082, 0.10, 0.64),  # Return to Tilbury, 1887
    "westminster": (143088, 0.17, 0.82),  # Old Westminster Bridge, 1859
}
PALE = (0xEC, 0xE9, 0xDE)
INK, NAVY, GREEN = (0x1C, 0x22, 0x20), (0x1B, 0x33, 0x5E), (0x17, 0x2E, 0x25)
# The sheets: where the print sits (x, y, height), where the paper starts and
# ends, and how its four sides are torn (each from one corner to the next).
SHEETS = {
    "liverpool": dict(at=(0.30, -0.04, 1.10), x=(0, 1.08), cut=((0.02, 0), (1, 0.87), (0.035, 0), (0.975, 1)), paper=(0xD9, 0xBB, 0x78), ink=INK),
    "battersea": dict(at=(0.86, 0.05, 1.02), x=(0.90, 2.06), cut=((0.10, 0), (0.93, 1), (0, 0.03), (1, 0.965)), paper=(0xEE, 0xEC, 0xE5), ink=NAVY),
    "hurlingham": dict(at=(1.45, 0, 0.98), x=(1.88, 2.80), cut=((0, 0.12), (1, 0.86), (0.035, 0.01), (0.97, 1)), paper=(0xCD, 0xD3, 0xC5), ink=GREEN),
    "pool": dict(at=(2.55, -0.16, 1.20), x=(2.62, 3.68), cut=((0.13, 0), (1, 0.975), (0, 0.035), (1, 0.96)), paper=(0xF1, 0xE1, 0xA9), ink=INK),
}
# The ones that stand on a section's rule: the part used (left, top, right,
# bottom of the print) and the height it's kept at in pixels.
STANDING = {
    "price": dict(box=(0.02, 0.29, 0.985, 0.645), high=440),
    "study": dict(box=(0.17, 0.215, 0.86, 0.815), high=560),
    "storm": dict(box=(0.015, 0.03, 0.985, 0.925), high=520),
    "tilbury": dict(box=(0.03, 0.31, 0.97, 0.475), high=400),
}
# The last one, in pale ink across the foot of the page.
FOOT = dict(box=(0.045, 0.06, 0.957, 0.945), wide=2600)
# Stamps and stains that would float loose on a bare sheet, and sides where the
# print breaks up into bare paper instead of stopping at its plate mark.
GONE = {
    "battersea": [(0.4, 0.62, 1, 0.995), (0, 0.66, 1, 0.995)],
    "hurlingham": [(0.55, 0.91, 0.62, 0.97), (0, 0.88, 0.6, 1), (0.13, 0.76, 0.21, 0.87)],
    "study": [(0, 0.6, 0.24, 0.72)],
    "westminster": [(0, 0, 0.1, 0.088), (0, 0, 0.082, 0.128), (0.1, 0, 0.12, 0.078), (0.116, 0, 1, 0.118), (0.8, 0, 1, 0.26)],
    "price": [(0.23, 0, 0.55, 0.455), (0.59, 0, 0.875, 0.455), (0.9, 0, 1, 0.45)],
    "storm": [(0.88, 0.8, 1, 1)],
}
FADE = {
    "liverpool": [("l", 0.03, 0.24)],
    "pool": [("l", 0.03, 0.10), ("b", 0.05, 0.085)],
    "price": [("l", 0.0, 0.12), ("r", 0.0, 0.10), ("t", 0.26, 0.36)],
    "storm": [("l", 0.0, 0.10), ("r", 0.0, 0.12), ("t", 0.0, 0.2)],
    "tilbury": [("l", 0.0, 0.12), ("r", 0.0, 0.08)],
}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def scan(name):
    path = os.path.join(SCANS, name + ".jpg")
    if not os.path.exists(path):
        os.makedirs(SCANS, exist_ok=True)
        ask = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (open access script)"}), timeout=90).read()
        art = json.loads(ask(f"https://openaccess-api.clevelandart.org/api/artworks/{PRINTS[name][0]}"))["data"]
        assert art["share_license_status"] == "CC0", name
        with open(path, "wb") as f:
            f.write(ask(art["images"]["print"]["url"]))
    return Image.open(path).convert("RGB")


def lift(name):
    """The printed ink alone, 0 to 1: the scan divided by the paper around it."""
    _, lo, hi = PRINTS[name]
    grey = np.asarray(scan(name), float) / 255 @ [0.3, 0.5, 0.2]
    small = nd.gaussian_filter(grey, 2)[::6, ::6]
    paper = nd.percentile_filter(small, 80, size=23)
    # A dark sail is wider than that window, so look further out as well.
    far = nd.percentile_filter(small[::3, ::3], 80, size=61)
    far = nd.zoom(far, (paper.shape[0] / far.shape[0], paper.shape[1] / far.shape[1]), order=1)
    paper = nd.gaussian_filter(np.maximum(paper, far * 0.95), 8)
    paper = nd.zoom(paper, (grey.shape[0] / paper.shape[0], grey.shape[1] / paper.shape[1]), order=1)
    a = np.clip((1 - grey / np.maximum(paper, 0.05) - lo) / (hi - lo), 0, 1)
    # Dust: a tiny mark with nothing near it.
    lab, n = nd.label(nd.binary_dilation(a > 0.12, iterations=5))
    size = nd.sum(a > 0.12, lab, np.arange(n + 1))
    a[(size < 420)[lab]] = 0

    h, w = a.shape
    v, u = np.mgrid[0:h, 0:w].astype("f4")
    u, v = u / w, v / h
    rough = nd.zoom(np.random.default_rng(5).normal(size=(12, 16)), (h / 12, w / 16), order=1)[:h, :w]
    if name != "study":  # a lithograph, so it has no plate mark
        near, clear = (0.056, 0.064) if name == "westminster" else (0.052, 0.085)
        a *= smooth(near, clear, np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * h) / h + rough * 0.008)
    for u0, v0, u1, v1 in GONE.get(name, ()):
        a[int(v0 * h) : int(v1 * h), int(u0 * w) : int(u1 * w)] = 0
    # The faint lines go first, as if he hadn't got that far yet.
    for side, lo, hi in FADE.get(name, ()):
        k = smooth(lo, hi, {"l": u, "r": 1 - u, "t": v, "b": 1 - v}[side] + rough * 0.022)
        a = np.clip((a - (1 - k) * 0.9) / (1 - (1 - k) * 0.9 + 1e-3), 0, 1) * np.minimum(1, k * 4)
    return a.astype("f4")


# --------------------------------------------------------------- the red line


def on(name):
    """From a place on the print to a place in the collage."""
    x, y, h = SHEETS[name]["at"]
    with scan(name) as im:
        aspect = im.width / im.height
    return lambda u, v: (x + u * h * aspect, y + v * h)


def bezier(p, a, b, q, n=30):
    t = np.linspace(0, 1, n)[:, None]
    p, a, b, q = map(np.array, (p, a, b, q))
    return (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t**3 * q


def red_line():
    """Traced along what Whistler drew, and slack where it crosses a tear."""
    a, b, c, d = (on(n) for n in SHEETS)
    at = lambda f, pts: np.array([f(*p) for p in pts])
    # a halyard up to the yard, and along it
    rope = at(a, [(0.085, 0.425), (0.120, 0.36), (0.150, 0.305), (0.172, 0.268), (0.183, 0.25), (0.193, 0.22), (0.203, 0.19)])
    yard = at(a, [(0.215, 0.180), (0.30, 0.166), (0.40, 0.154), (0.47, 0.146), (0.55, 0.137), (0.62, 0.131), (0.70, 0.126), (0.80, 0.118), (0.90, 0.114)])
    # up the bridge's handrail and over the truss
    rail = at(b, [(0.165, 0.211), (0.20, 0.200), (0.25, 0.183), (0.283, 0.173), (0.300, 0.138), (0.35, 0.122), (0.40, 0.107), (0.46, 0.100), (0.52, 0.094), (0.57, 0.090), (0.608, 0.086), (0.632, 0.108), (0.655, 0.128), (0.69, 0.122)])
    # down the mast of the barge, and along its deck
    mast = at(c, [(0.611, 0.078), (0.609, 0.13), (0.605, 0.20), (0.601, 0.28), (0.597, 0.36), (0.592, 0.44), (0.588, 0.505)])
    deck = at(c, [(0.600, 0.527), (0.63, 0.536), (0.66, 0.538), (0.70, 0.538), (0.745, 0.545), (0.785, 0.553)])
    # through the boatman's hand, and out along his oar
    hand = np.array(d(0.326, 0.748))
    oar = at(d, [(0.412, 0.765), (0.45, 0.80), (0.50, 0.848), (0.55, 0.895), (0.585, 0.928)])
    end = np.array([3.625, 1.04])
    return [
        np.vstack([bezier((-0.14, 0.66), (0.10, 0.64), rope[0] + [-0.07, 0.15], rope[0]), rope[1:], yard]),
        np.vstack([bezier(yard[-1], yard[-1] + [0.04, 0.16], rail[0] - [0.09, -0.03], rail[0]), rail[1:]]),
        np.vstack([bezier(rail[-1], rail[-1] + [0.12, 0.06], mast[0] + [-0.10, 0.20], mast[0]), mast[1:], deck]),
        np.vstack([bezier(deck[-1], deck[-1] + [0.13, 0.07], hand + [-0.22, 0.10], hand), bezier(hand, hand + [0.05, 0.035], oar[0] - [0.05, 0.02], oar[0], 14)[1:], oar[1:], bezier(oar[-1], oar[-1] + [0.03, 0.025], end - [0, 0.05], end, 14)[1:]]),
    ]


def skyline():
    """Down a rope that hangs from a crane, over the roofs, up and down the
    towers and out along the bridge. Places on the print, not the collage."""
    pts = [(0.111, 0.092), (0.104, 0.115), (0.1005, 0.15), (0.0965, 0.19), (0.092, 0.225), (0.086, 0.262), (0.0785, 0.302)]
    pts += [(0.0835, 0.306), (0.087, 0.332), (0.112, 0.334), (0.1365, 0.342), (0.139, 0.364), (0.150, 0.364), (0.162, 0.347), (0.173, 0.366), (0.198, 0.358), (0.232, 0.357)]
    pts += [(0.2455, 0.352), (0.2462, 0.26), (0.2465, 0.186), (0.2515, 0.178), (0.2555, 0.126), (0.2595, 0.176), (0.2635, 0.186), (0.2645, 0.262), (0.2685, 0.262), (0.2705, 0.216), (0.2735, 0.262), (0.2765, 0.296), (0.2775, 0.356)]
    pts += [(0.295, 0.360), (0.3085, 0.357), (0.3105, 0.316), (0.315, 0.298), (0.3185, 0.332), (0.329, 0.334), (0.3305, 0.304), (0.3325, 0.334), (0.3425, 0.334), (0.3435, 0.31), (0.3455, 0.334), (0.3465, 0.424)]
    pts += [(0.352, 0.431), (0.40, 0.432), (0.44, 0.427), (0.48, 0.419), (0.52, 0.418), (0.56, 0.420), (0.60, 0.426)]
    l, t, r, b = FOOT["box"]
    return [((u - l) / (r - l), (v - t) / (b - t)) for u, v in pts]


def tidy(line, step=0.006):
    """Even points along it, with the corners just eased."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    keep = np.r_[True, np.diff(s) > 1e-9]
    t = np.linspace(0, s[-1], max(2, round(s[-1] / step)))
    p = np.c_[np.interp(t, s[keep], line[keep, 0]), np.interp(t, s[keep], line[keep, 1])]
    q = nd.gaussian_filter1d(p, 1.1, axis=0, mode="nearest")
    q[0], q[-1] = p[0], p[-1]
    return q


def reach(line):
    """How far across the line's tip has to be for each point to be drawn.
    The same sum as `furthest` in components/InkCollage.tsx."""
    far, out = -1e9, []
    for i, p in enumerate(line):
        q = line[max(0, i - 1)]
        far = max(far + np.hypot(*(p - q)) * 0.22, p[0])
        out.append(far)
    return np.array(out)


# ------------------------------------------------------------------- the paper


def wander(n, seed, steps):
    r, out, x = np.random.default_rng(seed), np.zeros(n), np.arange(n)
    for k, step in enumerate(steps):
        p = nd.gaussian_filter1d(r.normal(size=int(n / step) + 4), 0.6)
        out += 0.55**k * np.interp(x / step, np.arange(len(p)), p)
    return out


def tear(w, h, cut, seed):
    """The printed face of a sheet, and the white core that shows round it."""
    y, x = np.mgrid[0:h, 0:w].astype("f4")
    (l0, l1), (r0, r1), (t0, t1), (b0, b1) = cut
    fibre = nd.gaussian_filter(np.random.default_rng(seed).normal(size=(h, w)), 1.1) * 2.2
    face = np.full((h, w), 9.0, "f4")
    core, m = face.copy(), 0.012 * H
    sides = [
        (x - (l0 + (l1 - l0) * y / h) * w - m, h, 0.0105, 0),
        ((r0 + (r1 - r0) * y / h) * w - x - m, h, 0.0045, 0),
        (y - (t0 + (t1 - t0) * x / w) * h - m, w, 0.006, 1),
        ((b0 + (b1 - b0) * x / w) * h - y - m, w, 0.0075, 1),
    ]
    for k, (inside, n, wide, axis) in enumerate(sides):
        wob = wander(n, seed + k + 1, (H * 0.16, H * 0.05, H * 0.016, H * 0.006)) * H * 0.0048
        rim = np.clip(wander(n, seed + k + 51, (H * 0.11, H * 0.035, H * 0.01, H * 0.004)) * 0.5 + 0.62, 0.05, 2) * H * wide
        wob, rim = (wob[:, None], rim[:, None]) if axis == 0 else (wob[None], rim[None])
        core = np.minimum(core, inside + wob + fibre * 1.1)
        face = np.minimum(face, inside + wob - rim + fibre * 0.5)
    return np.clip(face + 0.5, 0, 1), np.clip(core / 1.6 + 0.5, 0, 1)


def grain(w, h, seed):
    """The grain of a blank patch of the real sheet, scrambled so that no mark
    in it and no repeat shows."""
    grey = np.asarray(scan("price").convert("L"), float)
    best = None
    for y in range(200, grey.shape[0] - 712, 100):
        for x in range(200, grey.shape[1] - 712, 100):
            p = grey[y : y + 512, x : x + 512]
            q = p - nd.gaussian_filter(p, 20)
            score = np.abs(q).max() / q.std() + q.std()
            if best is None or score < best[0]:
                best = (score, q)
    power = nd.gaussian_filter(np.abs(np.fft.fft2(best[1] * np.outer(np.hanning(512), np.hanning(512)))), 1.2)
    r = np.random.default_rng(seed)
    t = np.fft.ifft2(np.fft.fft2(r.normal(size=(512, 512))) * power).real
    t = np.tile(np.clip(t / t.std(), -2.6, 2.6), (h // 512 + 1, w // 512 + 1))[:h, :w]
    return t + nd.zoom(r.normal(size=(h // 200 + 3, w // 200 + 3)), 200, order=3)[:h, :w] * 0.5


# ------------------------------------------------------------------ the output


def order(ink, scale, seeds, unit=H):
    """When each place gets its ink. It starts where the red line touches and
    runs along the drawn lines much faster than it crosses bare paper, so a
    rope is drawn before the sky behind it. `seeds` are (row, column, when)."""
    small = nd.zoom(nd.maximum_filter(ink, 3), scale, order=1)
    h, w = small.shape
    # A column of extra cells holds each seed back until its turn.
    cost = 1.25 + 1.9 * (1 - np.clip(small * 1.8, 0, 1))
    when = np.full((h, w), np.inf)
    groups = {}
    for r, c, t in seeds:
        r, c = int(round(r)), int(round(c))
        if -h * 0.4 < r < h * 1.4 and -w * 0.4 < c < w * 1.4:
            groups.setdefault(round(t, 2), []).append((min(h - 1, max(0, r)), min(w - 1, max(0, c)), np.hypot(r - min(h - 1, max(0, r)), c - min(w - 1, max(0, c)))))
    for t, pts in groups.items():
        cells = [(r, c) for r, c, _ in pts]
        dist, _ = MCP_Geometric(cost).find_costs(cells)
        when = np.minimum(when, t + (dist + min(p[2] for p in pts) * 2) / (unit * scale) * 0.62)
    return when


def save(name, ink, colour, when):
    # A smaller one for phones.
    k = 0.6
    a = np.asarray(Image.fromarray(np.round(ink * 255).astype("u1")).resize((round(ink.shape[1] * k), round(ink.shape[0] * k)), Image.LANCZOS))
    small = np.zeros((*a.shape, 4), "u1")
    small[..., :3], small[..., 3] = colour, a
    Image.fromarray(small).save(os.path.join(OUT, name + "-small.webp"), quality=40, alpha_quality=66, method=6, exact=True)
    lo, hi = float(when[np.isfinite(when)].min()), float(when[np.isfinite(when)].max())
    rgba = np.zeros((*ink.shape, 4), "u1")
    rgba[..., :3], rgba[..., 3] = colour, np.round(ink * 255)
    Image.fromarray(rgba).save(os.path.join(OUT, name + ".webp"), quality=40, alpha_quality=72, method=6, exact=True)
    Image.fromarray(np.round((when - lo) / (hi - lo) * 255).astype("u1")).save(os.path.join(OUT, name + "-when.webp"), lossless=True, method=6)
    return dict(from_=round(lo, 4), to=round(hi, 4), aspect=round(ink.shape[1] / ink.shape[0], 4))


def sheet(name):
    s = SHEETS[name]
    n = list(SHEETS).index(name)
    ink = lift(name)
    x, y, h = s["at"]
    x0, x1 = s["x"]
    k = h * H / ink.shape[0]
    im = Image.fromarray((ink * 255).astype("u1")).resize((round(ink.shape[1] * k), round(h * H)), Image.LANCZOS)
    w = round((x1 - x0) * H)
    page = Image.new("L", (w, H))
    page.paste(im, (round((x - x0) * H), round(y * H)))
    face, core = tear(w, H, s["cut"], 40 + n * 9)
    ink = np.asarray(page, "f4") / 255 * face

    paper = np.array(s["paper"]) / 255
    g = grain(w, H, n)[..., None]
    rim = (paper * 0.18 + 0.82 * np.array([0.985, 0.975, 0.95])) * (1 + g * 0.018)
    col = rim * (1 - face[..., None]) + paper * (1 + g * 0.009) * face[..., None]
    out = np.dstack([np.clip(col, 0, 1), core])
    Image.fromarray(np.round(out * 255).astype("u1")).save(os.path.join(OUT, name + "-paper.webp"), quality=62, alpha_quality=80, method=6)

    line = np.vstack([tidy(p) for p in red_line()])
    scale = 1 / 4
    seeds = [((py) * H * scale, (px - x0) * H * scale, t) for (px, py), t in zip(line, reach(line))]
    got = save(name, ink, s["ink"], order(ink, scale, seeds))
    return name, dict(at=x0, wide=round(x1 - x0, 4), **got)


def standing(name):
    s = STANDING[name]
    ink = lift(name)
    h, w = ink.shape
    l, t, r, b = s["box"]
    ink = ink[int(t * h) : int(b * h), int(l * w) : int(r * w)]
    k = s["high"] / ink.shape[0]
    ink = np.asarray(Image.fromarray((ink * 255).astype("u1")).resize((round(ink.shape[1] * k), s["high"]), Image.LANCZOS), "f4") / 255
    # Up from the rule it stands on, left to right.
    scale = 0.4
    n = int(ink.shape[1] * scale)
    seeds = [(ink.shape[0] * scale - 1, c, c / (s["high"] * scale) * 0.8) for c in range(0, n, 3)]
    return name, save(name, ink, INK, order(ink, scale, seeds, s["high"]))


def foot(name):
    ink = lift(name)
    h, w = ink.shape
    l, t, r, b = FOOT["box"]
    ink = ink[int(t * h) : int(b * h), int(l * w) : int(r * w)]
    k = FOOT["wide"] / ink.shape[1]
    ink = np.asarray(Image.fromarray((ink * 255).astype("u1")).resize((FOOT["wide"], round(ink.shape[0] * k)), Image.LANCZOS), "f4") / 255
    h, w = ink.shape
    scale = 0.3
    line = tidy(np.array([(u * w / h, v) for u, v in skyline()]), 0.01)
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    seeds = [(y * h * scale, x * h * scale, t) for (x, y), t in zip(line, far)]
    got = save(name, ink, PALE, order(ink, scale, seeds, h))
    # Only its top edge is torn. The sheet itself is the footer's colour, which
    # changes at night, so this is a mask for it and the white core above.
    n, deep = FOOT["wide"], 150
    y = np.mgrid[0:deep, 0:n][0].astype("f4")
    fibre = nd.gaussian_filter(np.random.default_rng(90).normal(size=(deep, n)), 1.1) * 2.2
    edge = y - 52 - np.interp(np.arange(n), [0, 700, 1500, 2100, n], [26, 0, 22, 6, 30])
    core = edge + wander(n, 91, (240, 75, 26)) * 8 + fibre
    face = core - np.clip(wander(n, 95, (170, 60, 22)) * 0.5 + 0.7, 0.12, 2) * 17 + fibre * 0.5
    face, core = np.clip(face + 0.5, 0, 1), np.clip(core / 1.6 + 0.5, 0, 1)
    rim = np.zeros((deep, n, 4), "u1")
    rim[..., :3], rim[..., 3] = (0xF3, 0xF0, 0xE7), np.round(core * (1 - np.roll(face, 2, 0) * (y > 2)) * 255)
    Image.fromarray(rim).save(os.path.join(OUT, name + "-rim.webp"), quality=60, alpha_quality=80, method=6)
    mask = np.zeros((deep, n, 4), "u1")
    mask[..., 3] = np.round(face * 255)
    Image.fromarray(mask).save(os.path.join(OUT, name + "-mask.webp"), quality=40, alpha_quality=80, method=6)
    return name, got


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in PRINTS:
        scan(name).close()
    with ProcessPoolExecutor(4, mp_context=get_context("fork")) as pool:
        sheets = [pool.submit(sheet, n) for n in SHEETS]
        stands = [pool.submit(standing, n) for n in STANDING] + [pool.submit(foot, "westminster")]
        sheets, stands = dict(f.result() for f in sheets), dict(f.result() for f in stands)
    spans = [[[round(float(x), 4), round(float(y), 4)] for x, y in tidy(p)] for p in red_line()]
    js = lambda v: json.dumps(v, separators=(", ", ": ")).replace('"from_"', "from").replace('"to"', "to").replace('"aspect"', "aspect").replace('"at"', "at").replace('"wide"', "wide")
    with open(os.path.join(ROOT, "lib/evalsArt.ts"), "w") as f:
        f.write("// Written by scripts/evals-art.py. Don't edit it by hand.\n\n")
        f.write("/** `from` and `to` are where the red line's tip is when a drawing starts and\n *  is finished; `at` and `wide` place its sheet. All in heights of the collage,\n *  or of the drawing for the ones that stand on a rule. */\n")
        f.write("export type Art = { at?: number; wide?: number; from: number; to: number; aspect: number };\n\n")
        f.write(f"export const WIDE = {WIDE};\n\n")
        f.write("export const ART: Record<string, Art> = {\n" + "".join(f"  {n}: {js(v)},\n" for n, v in {**sheets, **stands}.items()) + "};\n\n")
        f.write("/** The red line, point by point. */\nexport const RED: [number, number][] = " + json.dumps(sum(spans, []), separators=(",", ":")) + ";\n\n")
        f.write("/** Where it goes in the last drawing: shares of its width and height. */\nexport const SKYLINE: [number, number][] = " + json.dumps([[round(u, 4), round(v, 4)] for u, v in skyline()], separators=(",", ":")) + ";\n")
    for n in sorted(os.listdir(OUT)):
        print(n, os.path.getsize(os.path.join(OUT, n)) // 1024, "KB")


if __name__ == "__main__":
    main()
