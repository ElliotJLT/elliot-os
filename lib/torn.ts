// Torn paper edges as CSS polygons. Seeded, so the server and the browser
// draw the same tear and a sheet keeps its shape between builds.

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const STEPS = 150;

/** One edge as [distance along, depth in px]: a slow wander, small teeth. */
function edge(seed: number, depth: number) {
  const r = rng(seed);
  const phase = r() * 6.28;
  let drift = 0;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    drift = drift * 0.86 + (r() - 0.5) * 3.2;
    const wave = Math.sin(t * 5 + phase) * 4 + Math.sin(t * 13 + phase * 2) * 1.6;
    const d = depth + wave + drift + r() * 1.6;
    return [t, Math.max(0, d)] as const;
  });
}

const px = (n: number) => `${n.toFixed(1)}px`;
const pc = (n: number) => `${(n * 100).toFixed(2)}%`;

/** A strip torn on all four sides. `left` and `right` are where each side
 *  sits at the top and at the foot, `top` and `bottom` where the ends sit at
 *  each side, all as fractions of the strip's box. `inset` pulls the tear in,
 *  so the paper shows a pale fibre rim where the sheet under it is torn a
 *  little further out. */
export function torn(
  seed: number,
  { left, right, top, bottom }: Record<"left" | "right" | "top" | "bottom", [number, number]>,
  inset = 0,
) {
  const side = (k: number, [a, b]: [number, number]) =>
    edge(seed + k * 101, 6 + inset * (0.6 + (k % 2) * 0.9)).map(
      ([t, d]) => [t, `${pc(a + (b - a) * t)} + ${px(d)}`, `${pc(a + (b - a) * t)} - ${px(d)}`] as const,
    );
  // The ends run between the corners the two sides leave.
  const along = (t: number, y: 0 | 1) => pc(left[y] + (right[y] - left[y]) * t);
  const down = (t: number, x: 0 | 1) => pc(top[x] + (bottom[x] - top[x]) * t);
  const inner = <T,>(list: T[]) => list.slice(1, -1);
  return `polygon(${[
    ...inner(side(0, top)).map(([t, d]) => `${along(t, 0)} calc(${d})`),
    ...inner(side(1, right)).map(([t, , d]) => `calc(${d}) ${down(t, 1)}`),
    ...inner(side(2, bottom)).reverse().map(([t, , d]) => `${along(t, 1)} calc(${d})`),
    ...inner(side(3, left)).reverse().map(([t, d]) => `calc(${d}) ${down(t, 0)}`),
  ].join(",")})`;
}
