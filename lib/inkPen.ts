// A ruling pen: everything on /evals is drawn with it. A drawing is a list of
// strokes in one unit, the height of the picture. There are no fills. Tone is
// parallel lines, closer together where it's darker, and a thing in front
// wipes out what's behind it. Seeded, so the server and the browser draw the
// same picture.

export type Pt = [number, number];
/** Points, thickness, and which pen: ink, navy or green. */
export type Stroke = { p: Pt[]; w: number; c: Ink };
export type Ink = 0 | 1 | 2;

export const FINE = 0.0017;
export const LINE = 0.0028;
export const BOLD = 0.0044;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const far = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function inside([x, y]: Pt, poly: Pt[]) {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) yes = !yes;
  }
  return yes;
}

/** A smooth curve through the points. */
export function curve(pts: Pt[], closed = false, step = 0.006): Pt[] {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const m = Math.max(2, Math.ceil(far(b, c) / step));
    for (let k = 0; k < m; k++) {
      const t = k / m;
      const f = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2, tilt = 0): Pt[] {
  // As few points as still look round.
  const step = Math.sqrt(8 * Math.min(rx, ry) * 0.0002);
  const n = Math.max(12, Math.ceil((Math.abs(to - from) * Math.max(rx, ry)) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
  });
}

/** Seen from `eye`, looking at `at`: `zoom` in heights, centred on `on`. */
export function camera(eye: number[], at: number[], zoom: number, on: Pt, roll = 0) {
  const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
  const unit = (a: number[]) => a.map((v) => v / Math.hypot(...a));
  const cross = (a: number[], b: number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = unit(sub(at, eye));
  const r = unit(cross(f, [0, 0, 1]));
  const u = cross(r, f);
  return (x: number, y: number, z: number): Pt => {
    const v = sub([x, y, z], eye);
    const d = Math.max(0.05, dot(v, f));
    const px = (dot(v, r) / d) * zoom;
    const py = (-dot(v, u) / d) * zoom;
    return [
      on[0] + px * Math.cos(roll) - py * Math.sin(roll),
      on[1] + px * Math.sin(roll) + py * Math.cos(roll),
    ];
  };
}

export class Sheet {
  strokes: Stroke[] = [];
  r: () => number;
  constructor(seed: number) {
    this.r = rng(seed);
  }

  /** Lays a stroke down as it is. */
  add(p: Pt[], w = LINE, c: Ink = 0) {
    if (p.length > 1) this.strokes.push({ p, w, c });
  }

  /** A straight line, as straight as a hand with a ruler gets it. */
  line(a: Pt, b: Pt, w = LINE, c: Ink = 0, over = 0) {
    const l = far(a, b);
    if (l < 0.001) return;
    const r = this.r;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const bow = (r() - 0.5) * Math.min(0.003, l * 0.008);
    const slip = (r() - 0.5) * 0.0012;
    const n = Math.max(1, Math.ceil(l / 0.03));
    const o = (over * (0.4 + r())) / l;
    this.add(
      Array.from({ length: n + 1 }, (_, i) => {
        const t = -o + ((1 + 2 * o) * i) / n;
        const d = bow * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) + slip * (t - 0.5);
        const p = mix(a, b, t);
        return [p[0] + nx * d, p[1] + ny * d] as Pt;
      }),
      w,
      c,
    );
  }

  path(pts: Pt[], w = LINE, c: Ink = 0, over = 0) {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], w, c, over);
  }

  shape(pts: Pt[], w = LINE, c: Ink = 0, over = 0) {
    this.path([...pts, pts[0]], w, c, over);
  }

  /** Lines across a four-sided face, running from edge ab to edge dc. */
  face([a, b, c, d]: Pt[], n: number, w = FINE, ink: Ink = 0, skip = 0) {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (this.r() < skip) continue;
      this.line(mix(a, b, t), mix(d, c, t), w, ink);
    }
  }

  /** Parallel lines clipped to a shape. `gap` can change as it goes. */
  rule(poly: Pt[], angle: number, gap: number | ((t: number) => number), w = FINE, c: Ink = 0, ragged = 0) {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const turned = poly.map(([x, y]) => [x * ca + y * sa, y * ca - x * sa] as Pt);
    const ys = turned.map((p) => p[1]);
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    const g = typeof gap === "number" ? () => gap : gap;
    const back = (x: number, y: number): Pt => [x * ca - y * sa, x * sa + y * ca];
    for (let y = lo + g(0) / 2; y < hi; y += g((y - lo) / (hi - lo))) {
      const at = y + (this.r() - 0.5) * g((y - lo) / (hi - lo)) * 0.18;
      const xs: number[] = [];
      for (let i = 0, j = turned.length - 1; i < turned.length; j = i++) {
        const [ax, ay] = turned[i];
        const [bx, by] = turned[j];
        if (ay > at !== by > at) xs.push(ax + ((at - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = xs[i] + this.r() * ragged;
        const x1 = xs[i + 1] - this.r() * ragged;
        if (x1 - x0 > 0.002) this.line(back(x0, at), back(x1, at), w, c);
      }
    }
  }

  /** Wipes out whatever is already drawn inside (or outside) a shape. */
  clear(poly: Pt[], keep: "outside" | "inside" = "outside") {
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const gone = (p: Pt) => {
      const within = p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && inside(p, poly);
      return keep === "outside" ? within : !within;
    };
    const out: Stroke[] = [];
    for (const s of this.strokes) {
      let run: Pt[] = [];
      const end = () => {
        if (run.length > 1) out.push({ ...s, p: run });
        run = [];
      };
      let before = gone(s.p[0]);
      if (!before) run.push(s.p[0]);
      for (let i = 1; i < s.p.length; i++) {
        // Short steps, so nothing thin is jumped over.
        const a = s.p[i - 1];
        const b = s.p[i];
        const n = Math.max(1, Math.ceil(far(a, b) / 0.004));
        for (let k = 1; k <= n; k++) {
          const p = mix(a, b, k / n);
          const now = gone(p);
          if (now !== before) {
            // The exact place it crosses.
            let lo = mix(a, b, (k - 1) / n);
            let hi = p;
            for (let j = 0; j < 7; j++) {
              const m = mix(lo, hi, 0.5);
              if (gone(m) === before) lo = m;
              else hi = m;
            }
            run.push(lo);
            if (now) end();
            else run = [hi];
          }
          if (!now && k === n) run.push(p);
          before = now;
        }
      }
      end();
    }
    this.strokes = out;
  }
}
