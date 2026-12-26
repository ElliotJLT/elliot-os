# Prepares the /evals ink drawings: white becomes transparency, the red line is
# pulled to the site's pen red, and its route is traced so the page can run one
# live thread along it. Not run in the build. Needs pillow, numpy, scikit-image.
#
#   python3 scripts/ink-sheets.py <dir from gen-ink.mjs>
#
# Reads the chosen takes below; writes public/evals/ink-<name>.webp and
# lib/inkThreads.ts. The low drawings above the lists (PIECES) are only cut
# out: they carry no line.
import json
import sys

import numpy as np
from PIL import Image, ImageFilter
from skimage.graph import route_through_array

SRC = sys.argv[1]
W = 1600
PEN = np.array([200, 39, 60]) / 255  # --pen in globals.css

# name: (take, points the line must pass, as fractions of the drawing).
# The points only settle the order where the line hides behind something.
PICKS = {
    "watch": (1, [(0.03, 0.55), (0.683, 0.183), (0.835, 0.36), (0.845, 0.43), (0.985, 0.78)]),
    "marking": (1, [(0.015, 0.505), (0.45, 0.605), (0.535, 0.56), (0.70, 0.245), (0.985, 0.60)]),
    "lifeguard": (1, [(0.02, 0.545), (0.283, 0.46), (0.223, 0.49), (0.365, 0.70), (0.42, 0.735), (0.62, 0.72), (0.91, 0.555), (0.985, 0.545)]),
    "pond": (1, [(0.004, 0.335), (0.30, 0.335), (0.385, 0.415), (0.50, 0.505), (0.65, 0.655), (0.99, 0.725)]),
}

threads = {}
for name, (take, via) in PICKS.items():
    im = Image.open(f"{SRC}/{name}-{take}.png").convert("RGB")
    im = im.resize((W, round(W * im.height / im.width)), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255
    h, w, _ = a.shape

    # Ink on white: opacity is how far the darkest channel is from white.
    alpha = np.clip((1 - a.min(2) - 0.06) / 0.94, 0, 1)
    rgb = np.where(alpha[..., None] > 0.01, 1 - (1 - a) / np.maximum(1 - a.min(2), 0.02)[..., None], 0)
    red = (a[..., 0] - np.maximum(a[..., 1], a[..., 2])) > 0.18
    soft = np.asarray(Image.fromarray((red * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1))) / 255
    # The page draws the line itself, so lift it off and patch the gap with the
    # drawing just above or below it, which keeps the hatching going. Only the
    # floats on the swimming rope stay: they're fatter than the line.
    floats = np.zeros_like(red)
    if name == "lifeguard":
        fat = Image.fromarray((red * 255).astype("uint8")).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(11))
        floats = np.asarray(fat) > 0
        # On the page the rope swings up before this, so none there.
        floats[:, : int(w * 0.66)] = False
    tint = (a[..., 0] - np.maximum(a[..., 1], a[..., 2])) > 0.05
    tint = np.asarray(Image.fromarray((tint * 255).astype("uint8")).filter(ImageFilter.MedianFilter(3))) > 0
    near = np.asarray(Image.fromarray(((red | tint) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))) > 0
    lift = near & ~floats
    for d in (15, 20, 26, 34):
        for dy, dx in ((-d, 0), (d, 0), (0, -d), (0, d)):
            if not lift.any():
                break
            src = np.roll(lift, (dy, dx), (0, 1))
            take_ = lift & ~src
            alpha = np.where(take_, np.roll(alpha, (dy, dx), (0, 1)), alpha)
            rgb = np.where(take_[..., None], np.roll(rgb, (dy, dx), (0, 1)), rgb)
            lift = lift & ~take_
    alpha = np.where(lift, 0, alpha)
    soft = soft * floats
    rgb = rgb * (1 - soft[..., None]) + PEN * soft[..., None]

    # Feather the scan's edges away.
    fx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w * 0.03), 0, 1)
    fy = np.clip((np.minimum(np.arange(h), h - 1 - np.arange(h)) - h * 0.02) / (h * 0.03), 0, 1)
    alpha = alpha * fx[None, :] * fy[:, None]
    out = (np.dstack([rgb, alpha]).clip(0, 1) * 255).round().astype("uint8")
    path = f"public/evals/ink-{name}.webp"
    Image.fromarray(out, "RGBA").save(path, quality=58, alpha_quality=62, method=6)

    # Cheapest route along the red, forced through the points in order.
    cost = np.where(red, 1.0, 40.0)
    pts = []
    for (x0, y0), (x1, y1) in zip(via, via[1:]):
        p0, p1 = (int(y0 * h), int(x0 * w)), (int(y1 * h), int(x1 * w))
        leg, _ = route_through_array(cost, p0, p1, fully_connected=True, geometric=True)
        pts += leg if not pts else leg[1:]
    p = np.array(pts, float)
    k = 21
    pad = np.vstack([np.repeat(p[:1], k // 2, 0), p, np.repeat(p[-1:], k // 2, 0)])
    p = np.column_stack([np.convolve(pad[:, i], np.ones(k) / k, "valid") for i in (0, 1)])
    p = np.vstack([p[::14], p[-1:]])
    threads[name] = [[round(x / w, 4), round(y / h, 4)] for y, x in p]
    print(name, w, h, len(p), len(open(path, "rb").read()) // 1024, "KB")

# name: (source, take, left and right of the cut as fractions, height in px).
PIECES = {
    "rule": ("rule", 1, 0.0, 0.76, 420),
    "dividers": ("rule", 1, 0.765, 1.0, 420),
    "unfinished": ("rule", 2, 0.0, 1.0, 420),
    "telephone": ("telephone", 2, 0.0, 1.0, 420),
    "deer-1": ("deer", 1, 0.0, 0.318, 420),
    "deer-2": ("deer", 1, 0.318, 0.513, 420),
    "deer-3": ("deer", 1, 0.513, 0.752, 420),
    "deer-4": ("deer", 1, 0.752, 1.0, 420),
}

sizes = {}
for name, (src, take, x0, x1, height) in PIECES.items():
    im = Image.open(f"{SRC}/{src}-{take}.png").convert("RGB")
    a = np.asarray(im).astype(float) / 255
    alpha = np.clip((1 - a.min(2) - 0.06) / 0.94, 0, 1)
    rgb = np.where(alpha[..., None] > 0.01, 1 - (1 - a) / np.maximum(1 - a.min(2), 0.02)[..., None], 0)
    h, w = alpha.shape
    body = alpha > 0.3
    # Pieces from one drawing share its top and foot, so they keep their scale.
    rows = np.where(body.sum(1) > 6)[0]
    top, foot = max(0, rows[0] - 12), min(h, rows[-1] + 6)
    cut = slice(int(x0 * w), int(x1 * w))
    cols = np.where(body[top:foot, cut].sum(0) > 2)[0] + cut.start
    left, right = max(cut.start, cols[0] - 20), min(cut.stop, cols[-1] + 20)
    piece = np.dstack([rgb, alpha])[top:foot, left:right].clip(0, 1)
    ph, pw, _ = piece.shape
    f = np.clip(np.minimum(np.arange(pw), pw - 1 - np.arange(pw)) / 70, 0, 1)
    piece[..., 3] *= f[None, :]
    out = Image.fromarray((piece * 255).round().astype("uint8"), "RGBA")
    out = out.resize((round(pw * height / ph), height), Image.LANCZOS)
    path = f"public/evals/ink-{name}.webp"
    out.save(path, quality=58, alpha_quality=62, method=6)
    sizes[name] = out.size
    print(name, out.size, len(open(path, "rb").read()) // 1024, "KB")

with open("lib/inkThreads.ts", "w") as f:
    f.write("// The route of the red line through each /evals drawing, as fractions of the\n")
    f.write("// drawing's box. Written by scripts/ink-sheets.py; don't edit by hand.\n\n")
    f.write("export const INK_THREADS = {\n")
    for n, t in threads.items():
        f.write(f"  {n}: {json.dumps(t, separators=(',', ':'))},\n")
    f.write("} satisfies Record<string, number[][]>;\n\n")
    f.write("/** Pixel sizes of the low drawings above the lists. */\n")
    f.write("export const INK_PIECES = {\n")
    for n, (pw, ph) in sizes.items():
        f.write(f'  "{n}": [{pw}, {ph}],\n')
    f.write("} satisfies Record<string, [number, number]>;\n")
