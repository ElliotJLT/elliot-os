// Torn paper edges as CSS polygons. Seeded, so the server and the browser
// draw the same tear and a sheet keeps its shape between builds.

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const STEPS = 64;

/** One edge as [distance along, depth in px]: a slow wander, small teeth. */
function edge(seed: number, depth: number, slope: number) {
  const r = rng(seed);
  const phase = r() * 6.28;
  let drift = 0;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    drift = drift * 0.8 + (r() - 0.5) * 7;
    const wave = Math.sin(t * 7 + phase) * 5 + Math.sin(t * 17 + phase * 2) * 3;
    const d = depth + (slope >= 0 ? t : 1 - t) * Math.abs(slope) + wave + drift + r() * 3;
    return [t, Math.max(0, d)] as const;
  });
}

const px = (n: number) => `${n.toFixed(1)}px`;
const pc = (n: number) => `${(n * 100).toFixed(2)}%`;

/** `across` tears the left and right edges (sheets side by side); `down`
 *  tears the top and bottom (sheets stacked on a phone). `inset` pulls the
 *  tear in, so the paper shows a pale fibre rim where the sheet under it
 *  is torn a little further out. */
export function torn(seed: number, slopes: [number, number], inset = 0) {
  const a = edge(seed, 12 + inset, slopes[0]);
  const b = edge(seed + 101, 12 + inset * 0.7, slopes[1]);
  const back = [...b].reverse();
  return {
    across: `polygon(${[
      ...a.map(([t, d]) => `${px(d)} ${pc(t)}`),
      ...back.map(([t, d]) => `calc(100% - ${px(d)}) ${pc(t)}`),
    ].join(",")})`,
    down: `polygon(${[
      ...a.map(([t, d]) => `${pc(t)} ${px(d * 0.45)}`),
      ...back.map(([t, d]) => `${pc(t)} calc(100% - ${px(d * 0.45)})`),
    ].join(",")})`,
  };
}
