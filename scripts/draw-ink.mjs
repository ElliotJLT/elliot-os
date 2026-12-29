// Writes the /evals drawings out as SVGs, for anyone the page's script never
// starts for. The page itself draws them live from the same lines. Run it
// after changing lib/inkDrawings.ts:
//
//   npm run draw

import { mkdir, writeFile } from "node:fs/promises";
import { SHEETS_IN, SMALL, threads } from "../lib/inkDrawings.ts";

const OUT = new URL("../public/evals/", import.meta.url);
const PENS = ["#1d2420", "#1b3a6c", "#22543a"];
const RED = "#c8273c"; // --pen
/** The sheet each drawing is cut to, in heights: left and width. */
const BOX = { watch: [0, 0.98], marking: [0.7, 0.98], lifeguard: [1.47, 1], pond: [2.19, 1.06] };

const n = (v) => Math.round(v * 2000);
const path = (p) => {
  let [x, y] = p[0].map(n);
  let d = `M${x} ${y}l`;
  for (const q of p.slice(1)) {
    const [a, b] = q.map(n);
    d += `${a - x} ${b - y} `;
    [x, y] = [a, b];
  }
  return d.trimEnd();
};
const svg = (x, w, strokes) => {
  // One path for each pen and thickness.
  const by = new Map();
  for (const s of strokes) {
    const key = `stroke="${s.c}" stroke-width="${n(s.w * 10) / 10}"`;
    by.set(key, (by.get(key) ?? "") + path(s.p));
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} 0 ${n(w)} 2000" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    [...by].map(([k, d]) => `<path ${k} d="${d}"/>`).join("") +
    "</svg>\n"
  );
};

await mkdir(OUT, { recursive: true });
const inked = (strokes) => strokes.map((s) => ({ ...s, c: PENS[s.c] }));
const files = {
  line: svg(0, 3.25, threads().map((t) => ({ ...t, c: RED }))),
  ...Object.fromEntries(Object.entries(SHEETS_IN).map(([k, draw]) => [k, svg(...BOX[k], inked(draw()))])),
  ...Object.fromEntries(Object.entries(SMALL).map(([k, v]) => [k, svg(0, v.wide, inked(v.draw()))])),
};
for (const [name, body] of Object.entries(files)) {
  await writeFile(new URL(`${name}.svg`, OUT), body);
  console.log(name, (body.length / 1024).toFixed(1), "KB");
}
