/**
 * The red pen on /evals. A stroke is a filled shape, not a line with a width:
 * it swells where the hand pulls down, thins where it travels across or flicks
 * up, and its two edges wander separately, the way a dip pen's do. The line
 * through the drawings, the ticks and the underlining all come from here, so
 * they look like one hand. Every mark takes a seed, so no two are the same.
 */
export type Pt = { x: number; y: number };

/** Smooth noise from -1 to 1. */
function wander(seed: number) {
  const at = (i: number) => {
    const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  return (x: number) => {
    const i = Math.floor(x);
    const t = x - i;
    return at(i) + (at(i + 1) - at(i)) * t * t * (3 - 2 * t);
  };
}

/** A smooth curve through the points, as evenly spaced points. */
export function curve(pts: Pt[], step: number): Pt[] {
  const fine: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    const m = Math.hypot(c.x - b.x, c.y - b.y);
    const along = (p: Pt, q: Pt) => {
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return { x: ((q.x - p.x) / l) * m, y: ((q.y - p.y) / l) * m };
    };
    const [u, v] = [along(a, c), along(b, d)];
    const n = Math.max(4, Math.ceil((m / step) * 2));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const [t2, t3] = [t * t, t * t * t];
      const [h1, h2, h3, h4] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
      fine.push({ x: h1 * b.x + h2 * u.x + h3 * c.x + h4 * v.x, y: h1 * b.y + h2 * u.y + h3 * c.y + h4 * v.y });
    }
  }
  fine.push(pts[pts.length - 1]);
  return even(fine, step);
}

/** The same path, with its points `step` apart. */
export function even(pts: Pt[], step: number): Pt[] {
  const out = [pts[0]];
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1];
    const b = pts[i];
    let d = Math.hypot(b.x - a.x, b.y - a.y);
    while (d >= left) {
      a = { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
      out.push(a);
      d = Math.hypot(b.x - a.x, b.y - a.y);
      left = step;
    }
    left -= d;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export type Stroke = { mid: Pt[]; a: Pt[]; b: Pt[]; half: number[] };

/** The two edges of a stroke along evenly spaced points. `press` leans on the
 *  pen, from 0 at the start to 1 at the end. */
export function stroke(mid: Pt[], width: number, seed: number, press: (t: number) => number = () => 1): Stroke {
  const n = mid.length;
  const [slow, quick, ea, eb] = [wander(seed), wander(seed + 1), wander(seed + 2), wander(seed + 3)];
  const a: Pt[] = [];
  const b: Pt[] = [];
  const half: number[] = [];
  let s = 0;
  let lean = 0;
  for (let i = 0; i < n; i++) {
    const p = mid[Math.max(0, i - 2)];
    const q = mid[Math.min(n - 1, i + 2)];
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const [dx, dy] = [(q.x - p.x) / l, (q.y - p.y) / l];
    if (i) s += Math.hypot(mid[i].x - mid[i - 1].x, mid[i].y - mid[i - 1].y);
    lean = i ? lean + (dy - lean) * 0.25 : dy;
    const k = s / width;
    const w = (width / 2) * press(i / (n - 1)) * (0.92 + 0.26 * lean + 0.2 * slow(k / 13) + 0.1 * quick(k / 3));
    const [wa, wb] = [w * (1 + 0.16 * ea(k / 0.9)), w * (1 + 0.16 * eb(k / 0.9))];
    half.push(w);
    a.push({ x: mid[i].x + dy * wa, y: mid[i].y - dx * wa });
    b.push({ x: mid[i].x - dy * wb, y: mid[i].y + dx * wb });
  }
  return { mid, a, b, half };
}

/** The stroke's shape between two of its points, with rounded ends. */
export function shape({ mid, a, b, half }: Stroke, from = 0, to = mid.length - 1) {
  const f = (p: Pt) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  const cap = (i: number) => `A${half[i].toFixed(2)} ${half[i].toFixed(2)} 0 0 1 `;
  let d = `M${f(a[from])}`;
  for (let i = from + 1; i <= to; i++) d += `L${f(a[i])}`;
  d += cap(to) + f(b[to]);
  for (let i = to - 1; i >= from; i--) d += `L${f(b[i])}`;
  return d + cap(from) + f(a[from]) + "Z";
}

const at = (seed: number, by: number) => wander(seed * 7.3)(by + 0.5) as number;

/** A tick in a box 30 across. */
export function tick(seed: number) {
  const j = (k: number, by: number) => at(seed, k) * by;
  const mid = curve(
    [
      { x: 3.6 + j(1, 1), y: 16 + j(2, 1.4) },
      { x: 7.4 + j(3, 0.5), y: 19.8 + j(4, 0.6) },
      { x: 10.4 + j(5, 0.7), y: 25.4 + j(6, 0.8) },
      { x: 11.1 + j(5, 0.7), y: 25 + j(6, 0.8) },
      { x: 17 + j(7, 0.8), y: 14 + j(8, 1) },
      { x: 28 + j(9, 1.8), y: 3 + j(10, 1.8) },
    ],
    0.8,
  );
  return shape(stroke(mid, 4.3, seed, (t) => (t < 0.3 ? 0.6 + t * 1.6 : 1.15 - (t - 0.3) * 0.95)));
}

/** A query mark, for what hasn't passed. */
export function query(seed: number) {
  const j = (k: number, by: number) => at(seed, k) * by;
  const hook = curve(
    [
      { x: 7.6 + j(1, 0.8), y: 9.6 + j(2, 0.8) },
      { x: 10.4, y: 4.4 + j(3, 0.5) },
      { x: 16.4 + j(4, 0.6), y: 3 },
      { x: 21 + j(5, 0.8), y: 8 },
      { x: 17.6 + j(6, 0.6), y: 13.8 },
      { x: 14.4 + j(7, 0.6), y: 20.4 + j(8, 0.6) },
    ],
    0.8,
  );
  const dot = curve([{ x: 13.7 + j(9, 0.5), y: 25.6 }, { x: 14.4 + j(9, 0.5), y: 26.8 }], 0.4);
  return shape(stroke(hook, 3.8, seed, (t) => 0.75 + 0.35 * t)) + shape(stroke(dot, 4.4, seed + 5));
}

/** A line under some words and back again, in a box 200 by 40. */
export function under(seed: number) {
  const j = (k: number, by: number) => at(seed, k) * by;
  const mid = curve(
    [
      { x: 5 + j(1, 3), y: 32.5 + j(2, 1) },
      { x: 70, y: 31 + j(3, 1.4) },
      { x: 140, y: 29.4 + j(4, 1.2) },
      { x: 193 + j(5, 3), y: 27.4 + j(6, 1) },
      { x: 190 + j(5, 3), y: 29.8 + j(6, 1) },
      { x: 130, y: 33.6 + j(7, 0.9) },
      { x: 38 + j(8, 20), y: 36.4 + j(9, 1) },
    ],
    1.5,
  );
  return shape(stroke(mid, 3.2, seed, (t) => 1.05 - 0.55 * t * t));
}
