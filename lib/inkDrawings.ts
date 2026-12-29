// The drawings on /evals. The collage is one picture 3.25 heights wide, torn
// into four sheets; each sheet draws its own part of it in the same
// coordinates, so the red line really is the wire, the sheet that got pulled
// out of the pile, the lane rope and the ring on the water.
import { BOLD, FINE, LINE, Sheet, camera, curve, ellipse, mix, type Pt, type Stroke } from "./inkPen.ts";

/** Where the red line goes, and what it's made of from there on. */
/** `floats`: strung with them from this far across. */
export type Thread = { p: Pt[]; w: number; floats?: number };

const quad = (cam: ReturnType<typeof camera>, pts: number[][]) => pts.map(([x, y, z]) => cam(x, y, z));

/* ---------------------------------------------------------- the lookout */

const tower = camera([-9.5, -13.5, 0.6], [0, 0, 7.4], 1.12, [0.53, 0.45], 0.045);
const RAIL = 1.95;

function watch(): Stroke[] {
  const s = new Sheet(5);
  const top = 8;
  const half = (z: number) => 1.75 - (0.75 * z) / top;
  const post = (i: number, z: number): number[] => {
    const h = half(z);
    return [[-h, -h, z], [h, -h, z], [h, h, z], [-h, h, z]][i];
  };
  const tiers = [-2.2, 1.6, 4.1, 6.2, 8];
  // Four sides, the two at the back first.
  for (const [a, b, w] of [[1, 2, FINE], [2, 3, FINE], [3, 0, LINE], [0, 1, LINE]] as const) {
    for (let k = 0; k + 1 < tiers.length; k++) {
      const [z0, z1] = [tiers[k], tiers[k + 1]];
      const at = (i: number, z: number) => tower(post(i, z)[0], post(i, z)[1], z);
      s.line(at(a, z0), at(b, z1), w);
      s.line(at(b, z0), at(a, z1), w);
      s.line(at(a, z1), at(b, z1), w);
    }
  }
  // The legs, square timbers: one lit side left as paper, one ruled.
  for (const i of [2, 1, 3, 0]) {
    const t = 0.13;
    const corner = (dx: number, dy: number, z: number) => {
      const p = post(i, z);
      return tower(p[0] + dx, p[1] + dy, z);
    };
    const lit = [corner(-t, -t, -4), corner(-t, t, -4), corner(-t, t, top), corner(-t, -t, top)];
    const dark = [corner(-t, -t, -4), corner(t, -t, -4), corner(t, -t, top), corner(-t, -t, top)];
    s.clear(lit);
    s.clear(dark);
    s.line(lit[1], lit[2]);
    s.face(dark, 4, LINE);
  }
  // The deck from underneath: the darkest thing on the sheet.
  const deck = quad(tower, [[-RAIL, -RAIL, top], [RAIL, -RAIL, top], [RAIL, RAIL, top], [-RAIL, RAIL, top]]);
  s.clear(deck);
  s.face(deck, 44, LINE);
  // The cabin.
  const c = 1.25;
  const [z0, z1] = [top + 0.12, top + 2.7];
  const left = quad(tower, [[-c, c, z0], [-c, -c, z0], [-c, -c, z1], [-c, c, z1]]);
  const right = quad(tower, [[-c, -c, z0], [c, -c, z0], [c, -c, z1], [-c, -c, z1]]);
  s.clear(left);
  s.clear(right);
  s.shape(left);
  s.face(right, 30, FINE);
  s.shape(right);
  const pane = (y0: number, y1: number) =>
    quad(tower, [[-c, y0, top + 1.15], [-c, y1, top + 1.15], [-c, y1, top + 2.25], [-c, y0, top + 2.25]]);
  for (const [a, b] of [[1.05, 0.4], [0.3, -0.3], [-0.4, -1.05]]) s.shape(pane(a, b), FINE);
  // A flat roof seen from below, and its edge.
  const e = 1.75;
  const eave = (z: number) => quad(tower, [[-e, e, z], [-e, -e, z], [e, -e, z], [e, e, z]]);
  const [low, high] = [eave(z1), eave(z1 + 0.3)];
  s.clear(low);
  s.face([low[1], low[2], low[3], low[0]], 26, FINE);
  for (const [i, j] of [[0, 1], [1, 2]]) {
    const edge = [low[i], low[j], high[j], high[i]];
    s.clear(edge);
    s.shape(edge, LINE);
  }
  s.path([low[0], low[3], low[2]], LINE);
  // Whoever is up there, at the rail.
  const f = tower(-RAIL + 0.1, 1.05, top);
  const person: Pt[] = curve(
    ([[-4, 0], [-5, -26], [-8, -44], [-5, -52], [5, -52], [9, -44], [6, -26], [5, 0]] as Pt[]).map(
      ([x, y]): Pt => [f[0] + x * 0.0011, f[1] + y * 0.0016],
    ),
    true,
    0.004,
  );
  s.clear(person);
  s.rule(person, Math.PI / 2, 0.0021, LINE, 1);
  const head = ellipse(f[0] + 0.0005, f[1] - 0.095, 0.0085, 0.0105);
  s.clear(head);
  s.rule(head, Math.PI / 2, 0.002, LINE, 1);
  // The rail: two bars and the uprights.
  const rail = (z: number) => quad(tower, [[-RAIL, RAIL, z], [-RAIL, -RAIL, z], [RAIL, -RAIL, z]]);
  for (let i = 0; i <= 8; i++) {
    s.line(mix(rail(top)[0], rail(top)[1], i / 8), mix(rail(top + 0.8)[0], rail(top + 0.8)[1], i / 8), FINE);
    s.line(mix(rail(top)[1], rail(top)[2], i / 8), mix(rail(top + 0.8)[1], rail(top + 0.8)[2], i / 8), FINE);
  }
  s.path(rail(top + 0.4), FINE);
  s.path(rail(top), BOLD);
  // The forest is only uprights, each as tall as the tree it stands for.
  const trees: [number, number, number][] = [
    [0.035, 0.5, 0.1], [0.135, 0.67, 0.075], [0.215, 0.59, 0.085], [0.315, 0.8, 0.06], [0.4, 0.875, 0.05],
    [0.64, 0.86, 0.055], [0.735, 0.77, 0.075],
  ];
  const wood = new Sheet(41);
  // Steep at the tip, spreading towards the ground.
  const skyline = (x: number) =>
    Math.min(
      1.2,
      ...trees.map(([tx, ty, tw]) => {
        const d = Math.abs(x - tx) / tw;
        return d < 1 ? ty + (1.04 - ty) * Math.pow(d, 0.82) : 1.2;
      }),
    );
  for (let x = -0.05, i = 0; x < 0.9; x += 0.0047, i++) {
    // Ragged, the way branches are.
    const y = skyline(x) + ((i * 7) % 5) * 0.006;
    if (y < 1) wood.line([x, y], [x + (wood.r() - 0.5) * 0.002, 1.03], i % 3 ? FINE : LINE, 2);
  }
  // The tower stands behind them.
  const edge = Array.from({ length: 240 }, (_, i): Pt => [-0.05 + i * 0.004, skyline(-0.05 + i * 0.004) - 0.004]);
  s.clear([...edge, [0.95, 1.3], [-0.05, 1.3]]);
  return [...s.strokes, ...wood.strokes];
}

/* ------------------------------------------------------------- the desk */

const desk = camera([-5.2, -8.4, 7.4], [0.2, 0, 1.15], 0.98, [1.375, 0.6], -0.03);
const SHEETS = 40;
const THICK = 0.075;
/** The one that got pulled out of the pile. */
const PULLED = 25;

function pile() {
  const r = new Sheet(77).r;
  return Array.from({ length: SHEETS }, (_, i) => {
    const drift = Math.sin(i * 0.23) * 0.1;
    const turn = (r() - 0.5) * 0.13 + Math.sin(i * 0.4) * 0.035;
    const out = i === PULLED;
    const [ox, oy] = [drift + (r() - 0.5) * 0.12 - (out ? 0.62 : 0), (r() - 0.5) * 0.12 - (out ? 0.42 : 0)];
    const a = turn + (out ? 0.17 : 0);
    const at = (x: number, y: number): Pt =>
      desk(ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a), i * THICK);
    const [w, h] = [1.02, 1.42];
    return [at(-w, h), at(-w, -h), at(w, -h), at(w, h)];
  });
}

function marking(): Stroke[] {
  const s = new Sheet(12);
  // Everything the lamp doesn't reach is ruled. The light is bare paper.
  const table: Pt[] = [[0.6, 0.545], [1.8, 0.515], [1.8, 1.05], [0.6, 1.05]];
  s.rule(table, -0.025, 0.0098, FINE, 1);
  s.line(table[0], table[1], LINE, 1);
  const pool = ellipse(1.045, 0.795, 0.235, 0.135, 0, Math.PI * 2, -0.06);
  s.clear(pool);
  // One paper in the light, being marked.
  const page: Pt[] = [[0.915, 0.765], [1.07, 0.715], [1.17, 0.815], [1.0, 0.872]];
  s.clear(page);
  s.shape(page);
  for (let i = 1; i < 9; i++) {
    if (i === 6) continue;
    const a = mix(page[0], page[3], i / 9.5);
    const b = mix(page[1], page[2], i / 9.5);
    s.line(mix(a, b, 0.12), mix(a, b, i % 4 === 3 ? 0.5 : 0.8 + s.r() * 0.08), FINE);
  }
  // The lamp: two straight arms and a cone.
  const mouth: Pt = [1.075, 0.45];
  const lean = 0.42;
  const rim = ellipse(mouth[0], mouth[1], 0.088, 0.024, 0, Math.PI * 2, lean);
  const across = (k: number): Pt => [mouth[0] + Math.cos(lean) * 0.088 * k, mouth[1] + Math.sin(lean) * 0.088 * k];
  const neck: Pt = [mouth[0] + Math.sin(lean) * 0.125, mouth[1] - Math.cos(lean) * 0.125];
  const cap = (k: number): Pt => [neck[0] + Math.cos(lean) * 0.026 * k, neck[1] + Math.sin(lean) * 0.026 * k];
  const elbow: Pt = [1.292, 0.225];
  const base: Pt = [1.232, 0.6];
  for (const d of [-0.005, 0.005]) {
    s.line([neck[0], neck[1] + d], [elbow[0], elbow[1] + d], LINE);
    s.line([elbow[0] + d, elbow[1]], [base[0] + d, base[1]], LINE);
  }
  // The pile, bottom to top, each sheet over the last.
  const sheets = pile();
  const foot = sheets[0];
  s.clear([foot[0], foot[1], foot[2], foot[3]]);
  sheets.forEach((q, i) => {
    s.clear(q);
    if (i === PULLED) {
      s.line(q[3], q[0], LINE);
      return;
    }
    const w = i % 9 === 4 ? BOLD : i % 3 ? FINE : LINE;
    s.line(q[0], q[1], w);
    s.line(q[1], q[2], w);
    // The side away from the lamp is in shadow: a second line under each.
    s.line([q[1][0], q[1][1] + 0.0042], [q[2][0], q[2][1] + 0.0042], FINE);
    s.line([q[1][0], q[1][1] + 0.0078], [q[2][0], q[2][1] + 0.0078], FINE);
  });
  const last = sheets[SHEETS - 1];
  s.line(last[2], last[3]);
  s.line(last[3], last[0]);
  for (let i = 1; i < 13; i++) {
    const a = mix(last[0], last[1], i / 14);
    const b = mix(last[3], last[2], i / 14);
    if (i === 4 || i === 9) continue;
    s.line(mix(a, b, 0.12), mix(a, b, i === 3 || i === 8 || i === 12 ? 0.45 : 0.78 + s.r() * 0.1), FINE);
  }
  const shade: Pt[] = [across(-1), cap(-1), cap(1), across(1)];
  s.clear(shade);
  s.clear(rim);
  for (let i = 0; i <= 26; i++) {
    const k = -1 + (2 * i) / 26;
    // Closer together towards the far side, the way a cone turns away.
    const t = Math.sin((k * Math.PI) / 2);
    s.line(cap(t), [across(t)[0] + Math.sin(lean) * 0.024 * Math.sqrt(1 - t * t), across(t)[1] - Math.cos(lean) * 0.024 * Math.sqrt(1 - t * t)], k > -0.15 ? LINE : FINE);
  }
  s.add(rim, LINE);
  s.line(cap(-1), cap(1), BOLD);
  const joint = ellipse(elbow[0], elbow[1], 0.0105, 0.0105);
  s.clear(joint);
  s.add(joint, LINE);
  return s.strokes;
}

/* ------------------------------------------------------------ the chair */

const chair = camera([-4.6, -7.2, 1.5], [0, 0, 4.5], 0.8, [1.93, 0.455], 0.03);
const HORIZON = 0.565;

/** Someone sitting on the edge of a high seat, in heights of a person. */
const LIFEGUARD: Pt[] = [
  [0.03, -0.78], [-0.1, -0.72], [-0.19, -0.54], [-0.21, -0.3], [-0.2, -0.06], [-0.1, 0.012], [0.14, 0.012], [0.29, 0.03],
  [0.3, 0.2], [0.285, 0.4], [0.3, 0.46], [0.47, 0.475], [0.47, 0.435], [0.385, 0.39], [0.41, 0.18], [0.425, -0.04],
  [0.37, -0.125], [0.22, -0.14], [0.1, -0.16], [0.1, -0.36], [0.14, -0.55], [0.11, -0.7],
];
const LEANING: Pt[] = [
  [0.02, -0.7], [-0.055, -0.6], [-0.03, -0.44], [0.05, -0.28], [0.16, -0.2], [0.33, -0.165], [0.345, -0.215], [0.2, -0.265],
  [0.11, -0.36], [0.065, -0.48], [0.085, -0.62],
];

const place = (pts: Pt[], from: Pt, to: Pt, k: number): Pt[] =>
  curve(pts.map(([x, y]): Pt => [to[0] + (x - from[0]) * k, to[1] + (y - from[1]) * k]), true, 0.004);

function lifeguard(): Stroke[] {
  const s = new Sheet(23);
  // Water: level lines, closer together the further away, let go here and
  // there where the light sits on it.
  for (let y = HORIZON, k = 0; y < 1.03; k++) {
    const d = (y - HORIZON) / (1 - HORIZON);
    let x = 1.4 + s.r() * 0.06;
    while (x < 2.6) {
      const l = k === 0 ? 2 : 0.16 + s.r() * (0.5 - d * 0.18);
      s.line([x, y + (x - 1.9) * 0.012], [Math.min(2.62, x + l), y + (Math.min(2.62, x + l) - 1.9) * 0.012], k === 0 ? LINE : FINE, 1);
      x += l + 0.012 + s.r() * s.r() * (0.05 + d * 0.32);
    }
    y += 0.0052 + d * 0.03;
  }
  // Two people swimming.
  for (const [x, y, k] of [[2.17, 0.675, 1], [2.235, 0.618, 0.62]]) {
    s.clear(ellipse(x, y, 0.034 * k, 0.017 * k));
    const head = ellipse(x, y - 0.008 * k, 0.0105 * k, 0.0125 * k);
    s.rule(head, Math.PI / 2, 0.0021, LINE, 1);
    s.add(ellipse(x, y + 0.004 * k, 0.03 * k, 0.0075 * k, 0.15, Math.PI - 0.15), FINE, 1);
  }
  const top = 5.4;
  const half = (z: number) => 1.45 - (0.62 * z) / top;
  const leg = (i: number, z: number) => {
    const h = half(z);
    return [[-h, -h], [h, -h], [h, h], [-h, h]][i];
  };
  const timber = (i: number) => {
    const t = 0.115;
    const at = (dx: number, dy: number, z: number) => chair(leg(i, z)[0] + dx, leg(i, z)[1] + dy, z);
    const lit = [at(-t, -t, -4), at(-t, t, -4), at(-t, t, top), at(-t, -t, top)];
    const dark = [at(-t, -t, -4), at(t, -t, -4), at(t, -t, top), at(-t, -t, top)];
    s.clear(lit);
    s.clear(dark);
    s.line(lit[1], lit[2]);
    s.face(dark, 5, LINE);
  };
  const rung = (a: number, b: number, z: number, dark: boolean) => {
    const p = [
      [...leg(a, z), z], [...leg(b, z), z], [...leg(b, z + 0.26), z + 0.26], [...leg(a, z + 0.26), z + 0.26],
    ];
    const q = quad(chair, p);
    s.clear(q);
    if (dark) s.face([q[0], q[3], q[2], q[1]], 4, LINE);
    s.shape(q, LINE);
  };
  timber(2);
  for (const z of [0.9, 2.3, 3.7]) rung(1, 2, z, true);
  timber(1);
  timber(3);
  for (const z of [0.2, 1.55, 2.95, 4.25]) rung(3, 0, z, false);
  timber(0);
  // The seat.
  const p = 1.12;
  const under = quad(chair, [[-p, -p, top], [p, -p, top], [p, p, top], [-p, p, top]]);
  s.clear(under);
  s.face(under, 30, LINE);
  const box = (y0: number[], y1: number[], z: number, h: number) =>
    quad(chair, [[...y0, z], [...y1, z], [...y1, z + h], [...y0, z + h]]);
  const side = box([-p, p], [-p, -p], top, 0.3);
  const front = box([-p, -p], [p, -p], top, 0.3);
  for (const q of [side, front]) {
    s.clear(q);
    s.shape(q, LINE);
  }
  s.face([front[0], front[3], front[2], front[1]], 6, FINE);
  // Whoever is watching, leaning out.
  const seat = chair(0.5, -0.5, top + 0.3);
  const lift = 0.27;
  const body = place(LIFEGUARD, [0, 0], seat, lift);
  const arm = place(LEANING, [0, 0], seat, lift);
  const head = place(SITTER_HEAD, [-0.02, -0.02], seat, lift);
  s.clear(body);
  s.rule(body, Math.PI / 2 + 0.03, 0.003, FINE, 1);
  s.clear(head);
  s.rule(head, Math.PI / 2 + 0.03, 0.0026, LINE, 1);
  s.clear(arm);
  s.rule(arm, 0.25, 0.0036, LINE, 1);
  // The back of the chair, three slats, in front of them.
  for (const z of [0.55, 1.12, 1.69]) {
    const q = box([-p, p], [-p, -p], top + z, 0.4);
    s.clear(q);
    s.face([q[0], q[3], q[2], q[1]], 5, FINE);
    s.shape(q, LINE);
  }
  for (const y of [p, -p]) {
    const q = box([-p - 0.02, y + 0.1], [-p - 0.02, y - 0.1], top, 2.35);
    s.clear(q);
    s.shape(q, LINE);
  }
  // The ring, hung on the near corner.
  const hook = chair(p, -p, top);
  const c: Pt = [hook[0] + 0.004, hook[1] + 0.176];
  s.line([c[0] - 0.004, hook[1] + 0.03], [c[0] - 0.004, c[1] - 0.068], LINE);
  const outer = ellipse(c[0], c[1], 0.05, 0.068, 0, Math.PI * 2, -0.06);
  const inner = ellipse(c[0], c[1], 0.026, 0.041, 0, Math.PI * 2, -0.06);
  s.clear(outer);
  s.add(outer, LINE);
  s.add(inner, LINE);
  for (const a of [0.5, 2.1, 3.65, 5.2]) {
    for (let i = 0; i < 7; i++) {
      const t = a + i * 0.075;
      s.line([c[0] + Math.cos(t) * 0.027, c[1] + Math.sin(t) * 0.042], [c[0] + Math.cos(t) * 0.049, c[1] + Math.sin(t) * 0.067], FINE);
    }
  }
  return s.strokes;
}

/* ------------------------------------------------------------- the pond */

const BANK = 0.535;
/** Where the line goes into the water, and the ring that it makes. */
const SPLASH: Pt = [2.975, 0.77];
const RING = 0.112;
const FLAT = 0.3;

/** Someone sitting on the bank with their knees up, in heights of a person. */
const SITTER: Pt[] = [
  [0.0, -0.8], [-0.12, -0.75], [-0.235, -0.6], [-0.3, -0.38], [-0.31, -0.15], [-0.25, 0.0], [-0.05, 0.012], [0.1, -0.02],
  [0.24, -0.16], [0.345, -0.25], [0.37, -0.14], [0.365, -0.03], [0.39, 0.012], [0.56, 0.012], [0.555, -0.03], [0.47, -0.065],
  [0.465, -0.22], [0.455, -0.375], [0.385, -0.42], [0.22, -0.335], [0.09, -0.27], [0.08, -0.4], [0.1, -0.52], [0.09, -0.68],
];
const ARM: Pt[] = [
  [0.0, -0.71], [-0.05, -0.62], [0.02, -0.5], [0.13, -0.435], [0.3, -0.485], [0.42, -0.52], [0.43, -0.565], [0.38, -0.58],
  [0.16, -0.535], [0.085, -0.6], [0.065, -0.7],
];
const SITTER_HEAD: Pt[] = [
  [0.02, -0.8], [-0.045, -0.88], [-0.05, -0.97], [0.0, -1.045], [0.09, -1.055], [0.155, -1.0], [0.165, -0.935], [0.19, -0.9],
  [0.16, -0.875], [0.15, -0.82], [0.1, -0.8],
];
const SEAT: Pt = [2.655, BANK];
const TALL = 0.31;
const HANDS: Pt = [SEAT[0] + 0.41 * TALL, SEAT[1] - 0.545 * TALL];
const TIP: Pt = [SPLASH[0], 0.2];
const ROD = Array.from({ length: 25 }, (_, i): Pt => {
  // Stiff in the hand, giving towards the tip.
  const t = i / 24;
  const bend: Pt = [HANDS[0] + 0.12, TIP[1] + 0.01];
  return mix(mix(HANDS, bend, t), mix(bend, TIP, t), t);
});
const BUTT: Pt = [HANDS[0] - 0.05, HANDS[1] + 0.036];

function pond(): Stroke[] {
  const s = new Sheet(31);
  // Rings going out from where the line went in.
  for (let i = 0, r = 0.03; r < 1.3; i++) {
    if (i !== 3) {
      let a = s.r() * 6.28;
      const end = a + 6.28;
      while (a < end) {
        const l = 0.9 + s.r() * 2.6;
        s.add(ellipse(SPLASH[0], SPLASH[1], r, r * FLAT, a, Math.min(end, a + l)), i % 4 === 0 ? LINE : FINE, 1);
        a += l + 0.05 + s.r() * s.r() * 1.1;
      }
    }
    r += 0.026 + i * 0.0014;
  }
  s.clear([[2, 0], [3.4, 0], [3.4, BANK + 0.02], [2, BANK + 0.002]]);
  const body = place(SITTER, [0, 0], SEAT, TALL);
  const arm = place(ARM, [0, 0], SEAT, TALL);
  const head = place(SITTER_HEAD, [0, 0], SEAT, TALL);
  // The reflection: the same shape in level strokes, coming apart.
  for (const [shape, gap, w] of [[body, 0.0085, LINE], [head, 0.0085, LINE]] as const) {
    const down = shape.map(([x, y]): Pt => [x, 2 * BANK - y + 0.012]);
    s.clear(down);
    const m = new Sheet(8);
    m.rule(down, 0, gap, w, 1, 0.012);
    for (const q of m.strokes) {
      const d = (q.p[0][1] - BANK) / 0.36;
      const slide = Math.sin(q.p[0][1] * 95) * 0.011 * d;
      s.add(q.p.map(([x, y]): Pt => [x + slide, y]), q.w, 1);
    }
  }
  // The bank is one line, and the person is all upright strokes on it.
  s.add(curve([[2.1, BANK - 0.004], [2.45, BANK + 0.004], [2.8, BANK + 0.001], [3.1, BANK + 0.009], [3.4, BANK + 0.012]]), LINE);
  s.clear(body);
  s.rule(body, Math.PI / 2 + 0.03, 0.003, FINE, 1);
  s.clear(head);
  s.rule(head, Math.PI / 2 + 0.03, 0.0026, LINE, 1);
  s.clear(arm);
  s.rule(arm, -0.12, 0.0036, LINE, 1);
  // The rod.
  s.add(ROD, LINE);
  s.path([BUTT, ROD[0], ROD[4]], BOLD);
  // Reeds.
  for (let i = 0; i < 17; i++) {
    const x = 3.08 + i * 0.0085 + s.r() * 0.006;
    const h = 0.14 + s.r() * 0.25;
    const lean = (s.r() - 0.42) * 0.12;
    const y = BANK + 0.012 + s.r() * 0.02;
    s.add(curve([[x, y], [x + lean * 0.12, y - h * 0.5], [x + lean, y - h]]), i % 3 ? FINE : LINE, 2);
  }
  return s.strokes;
}

/* --------------------------------------------------- the line through it */

function sag(a: Pt, b: Pt, drop: number): Pt[] {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const p = mix(a, b, t);
    return [p[0], p[1] + drop * 4 * t * (1 - t)] as Pt;
  });
}

/** From where it goes in, out to the ring and once round it. */
function spiral(): Pt[] {
  return Array.from({ length: 91 }, (_, i) => {
    const a = Math.PI * 4 * (i / 90);
    const r = RING * Math.min(1, Math.pow(a / (Math.PI * 2), 0.7));
    return [SPLASH[0] + Math.cos(a) * r, SPLASH[1] + Math.sin(a) * r * FLAT] as Pt;
  });
}

/** One easy sweep of the pen from a to d. */
function swing(a: Pt, b: Pt, c: Pt, d: Pt): Pt[] {
  return Array.from({ length: 30 }, (_, i) => {
    const t = (i + 1) / 30;
    const [p, q, r] = [mix(a, b, t), mix(b, c, t), mix(c, d, t)];
    return mix(mix(p, q, t), mix(q, r, t), t);
  });
}

export function threads(): Thread[] {
  const rail = [[-RAIL, RAIL], [-RAIL, -RAIL], [RAIL, -RAIL]].map(([x, y]) => tower(x, y, 8.8));
  const out = pile()[PULLED];
  const mark: Pt[] = [[0.945, 0.835], [0.975, 0.829], [1.04, 0.812], [1.098, 0.796]];
  const knot = chair(-1.02, -1.02, 2.75);
  const wide = 0.024;
  const lane = (x: number): Pt => [x, 0.79 + (x - 1.9) * 0.012 - 0.03 * Math.sin((x - 1.85) * 3.2)];
  return [
    // A wire, clamped along the lookout's rail.
    { w: 0.0036, p: [...sag([-0.03, 0.44], rail[0], 0.035), rail[1], rail[2], ...sag(rail[2], mark[0], 0.03).slice(1)] },
    // Ink, along the one line being marked, then the sheet it threw out.
    { w: 0.0042, p: [...curve(mark), ...swing(mark[3], [1.21, 0.755], [0.985, 0.66], out[0]), out[1], out[2]] },
    // Rope, twice round the chair and out across the water.
    {
      w: 0.0062,
      floats: 2.0,
      p: [
        ...sag(out[2], [knot[0] - wide, knot[1] + 0.008], 0.05),
        [knot[0] + wide, knot[1] - 0.008],
        [knot[0] + wide, knot[1] + 0.006],
        [knot[0] - wide, knot[1] + 0.022],
        [knot[0] - wide, knot[1] + 0.034],
        ...curve([[knot[0] + wide, knot[1] + 0.02], lane(1.98), lane(2.08), lane(2.18), lane(2.28)]),
      ],
    },
    // A fishing line, through the hands and into the water, and the ring.
    {
      w: 0.0032,
      p: [
        ...curve([lane(2.28), [2.37, 0.735], [2.47, 0.6], [2.6, 0.425], HANDS]),
        // Along the rod, and straight down.
        ...ROD.filter(([x]) => x > HANDS[0] + 0.004).map(([x, y]): Pt => [x + 0.0015, y + 0.0046]),
        ...sag(TIP, SPLASH, 0).slice(1),
        ...spiral(),
        ...curve([[SPLASH[0] + RING, SPLASH[1]], [3.12, 0.8], [3.185, 0.88], [3.2, 0.98]]).slice(1),
        // Straight on out of the bottom, however much room there is.
        [3.2, 1.08],
      ],
    },
  ];
}

/* ------------------------------------- the small ones over each section */

/** Drawn in their own height, standing on 1. */
type Small = { wide: number; draw: () => Stroke[] };
const THIN = 0.008;
const FIRM = 0.013;

/** A folding rule, half open, and the dividers it's checked against. */
function rule(): Stroke[] {
  const s = new Sheet(3);
  const at: Pt[] = [[0.1, 0.925], [0.93, 0.32], [1.52, 0.925], [2.3, 0.2], [2.72, 0.64]];
  const t = 0.062;
  at.slice(1).forEach((b, i) => {
    const a = at[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = (along: number, up: number): Pt => [a[0] + u[0] * along - u[1] * up, a[1] + u[1] * along + u[0] * up];
    const arm = [p(-t, -t), p(l + t, -t), p(l + t, t), p(-t, t)];
    s.clear(arm);
    s.shape(arm, FIRM);
    const n = Math.floor((l - 0.16) / 0.03);
    for (let k = 0; k <= n; k++) {
      const d = 0.08 + ((l - 0.16) * k) / n;
      s.line(p(d, -t), p(d, k % 10 === 0 ? t * 0.5 : k % 5 === 0 ? 0 : -t * 0.45), THIN);
    }
  });
  for (const c of at.slice(1, -1)) {
    const pin = ellipse(c[0], c[1], 0.026, 0.026);
    s.clear(pin);
    s.add(pin, FIRM);
  }
  // Dividers, one point on the line.
  const [top, a, b]: Pt[] = [[3.42, 0.2], [3.17, 0.99], [3.72, 0.99]];
  for (const q of [a, b]) {
    const k = q === a ? -1 : 1;
    s.line([top[0] + k * 0.03, top[1]], q, FIRM);
    s.line([top[0] + k * 0.005, top[1] + 0.09], mix(top, q, 0.97), THIN);
  }
  s.add(ellipse(top[0], 0.2, 0.33, 0.33, Math.PI * 0.34, Math.PI * 0.645), THIN);
  const hub = ellipse(top[0], top[1], 0.05, 0.05);
  s.clear(hub);
  s.add(hub, FIRM);
  s.line([top[0], top[1] - 0.05], [top[0], 0.03], FIRM);
  return s.strokes;
}

/** Off the hook: someone has to pick it up. */
function telephone(): Stroke[] {
  const s = new Sheet(9);
  // The cord first, so the phone and the receiver sit over it.
  const coils = 34;
  s.add(
    Array.from({ length: coils * 16 + 1 }, (_, i): Pt => {
      const t = i / (coils * 16);
      const a = t * coils * Math.PI * 2;
      const open = Math.min(1, t * 12, (1 - t) * 12);
      return [1.02 + t * 1.5 + Math.cos(a) * 0.036, 0.93 - Math.sin(Math.PI * t) * 0.03 + Math.sin(a) * 0.05 * open];
    }),
    THIN,
  );
  const body: Pt[] = curve([[0.08, 0.985], [0.1, 0.86], [0.24, 0.62], [0.33, 0.42], [0.42, 0.37], [0.8, 0.37], [0.89, 0.42], [0.98, 0.62], [1.12, 0.86], [1.14, 0.985], [0.6, 0.99]], true, 0.02);
  s.clear(body);
  s.rule(body, 0, (t) => 0.034 - t * 0.018, THIN);
  for (const x of [0.36, 0.77]) {
    const fork: Pt[] = [[x - 0.03, 0.38], [x - 0.07, 0.2], [x - 0.02, 0.2], [x + 0.045, 0.3], [x + 0.11, 0.2], [x + 0.16, 0.2], [x + 0.12, 0.38]];
    s.clear(fork);
    s.rule(fork, 0, 0.02, THIN);
  }
  const dial = ellipse(0.61, 0.66, 0.215, 0.215);
  s.clear(dial);
  s.add(dial, FIRM);
  for (let i = 0; i < 10; i++) {
    const a = -1.0 - i * 0.5;
    s.add(ellipse(0.61 + Math.cos(a) * 0.15, 0.66 + Math.sin(a) * 0.15, 0.033, 0.033), THIN);
  }
  s.add(ellipse(0.61, 0.66, 0.075, 0.075), THIN);
  const receiver = curve(
    [[2.5, 0.985], [2.46, 0.88], [2.54, 0.79], [2.68, 0.78], [2.78, 0.8], [3.06, 0.8], [3.16, 0.78], [3.3, 0.79], [3.38, 0.88], [3.34, 0.985], [3.12, 0.985], [3.08, 0.915], [2.92, 0.895], [2.76, 0.915], [2.72, 0.985]],
    true,
    0.02,
  );
  s.clear(receiver);
  s.rule(receiver, 0, 0.0165, THIN);
  return s.strokes;
}

/** A ruler that stops being sure of itself. */
function unfinished(): Stroke[] {
  const s = new Sheet(14);
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    if (s.r() < Math.max(0, t - 0.3) * 1.35) continue;
    const h = i % 10 === 0 ? 0.62 : i % 5 === 0 ? 0.4 : 0.24;
    const x = 0.03 + t * 4.4 + (s.r() - 0.5) * 0.03 * Math.max(0, t - 0.3);
    const lean = (s.r() - 0.5) * 0.22 * Math.max(0, t - 0.4);
    s.line([x, 0.99], [x + lean, 0.99 - h * (1 - Math.max(0, t - 0.3) * 0.45)], i % 10 === 0 ? FIRM : THIN);
  }
  return s.strokes;
}

/** Four deer for the four agents, all in upright strokes. */
const HERD: { from: number; wide: number; body: Pt[]; antlers?: Pt[][] }[] = [
  {
    from: 60, wide: 0.79,
    body: [
      [76, 214], [98, 182], [140, 172], [182, 176], [216, 171], [240, 152], [254, 126], [262, 112], [248, 96], [274, 104], [298, 100],
      [334, 97], [318, 114], [326, 128], [347, 142], [349, 154], [334, 160], [314, 160], [306, 178], [304, 212], [294, 240], [270, 256],
      [256, 280], [248, 322], [246, 384], [232, 384], [234, 320], [226, 278], [220, 320], [218, 384], [205, 384], [204, 320], [196, 276],
      [160, 290], [142, 290], [136, 312], [122, 342], [132, 384], [118, 384], [106, 344], [114, 304], [106, 290], [96, 326], [88, 384],
      [75, 384], [80, 322], [84, 280], [74, 244],
    ],
    antlers: [
      [[284, 102], [262, 92], [236, 84], [212, 58], [196, 22]], [[236, 84], [226, 60], [232, 40]], [[212, 58], [184, 46], [164, 30]],
      [[300, 100], [312, 82], [326, 62], [326, 30], [318, 6]], [[312, 82], [298, 58], [296, 34]], [[326, 62], [342, 50], [346, 34]],
    ],
  },
  {
    from: 405, wide: 0.62,
    body: [
      [414, 220], [424, 190], [456, 178], [502, 184], [542, 194], [572, 214], [592, 246], [606, 276], [619, 292], [630, 278], [637, 284], [634, 304],
      [640, 328], [634, 362], [624, 376], [611, 372], [606, 346], [592, 320], [572, 302], [566, 330], [574, 384], [561, 384], [548, 334],
      [534, 290], [520, 296], [518, 330], [517, 384], [504, 384], [506, 320], [502, 288], [470, 290], [462, 306], [449, 326], [454, 350],
      [458, 384], [444, 384], [435, 346], [437, 312], [426, 282], [416, 252],
    ],
  },
  {
    from: 680, wide: 0.76,
    body: [
      [708, 238], [722, 212], [760, 207], [812, 212], [852, 215], [882, 217], [904, 200], [914, 188], [906, 172], [924, 184], [928, 173],
      [936, 192], [952, 205], [973, 231], [974, 242], [955, 243], [936, 237], [920, 242], [902, 264], [882, 284], [878, 298], [888, 320], [885, 346],
      [872, 368], [860, 368], [872, 340], [866, 320], [854, 304], [852, 340], [852, 384], [839, 384], [840, 330], [834, 294], [800, 291], [766, 288],
      [759, 302], [747, 322], [754, 346], [768, 384], [755, 384], [738, 350], [734, 322], [736, 300], [724, 306], [710, 322], [707, 348],
      [699, 384], [686, 384], [694, 342], [700, 312], [714, 286], [708, 258],
    ],
  },
  {
    from: 1000, wide: 0.54,
    body: [
      [1038, 228], [1060, 206], [1100, 203], [1138, 206], [1146, 196], [1114, 197], [1110, 186], [1130, 172], [1138, 160], [1123, 137], [1148, 151],
      [1158, 150], [1170, 131], [1175, 158], [1183, 186], [1192, 216], [1201, 246], [1196, 276], [1186, 296], [1182, 320], [1180, 384], [1167, 384],
      [1166, 322], [1160, 302], [1156, 322], [1158, 384], [1146, 384], [1145, 330], [1138, 298], [1110, 293], [1088, 291], [1080, 306], [1063, 326],
      [1079, 350], [1092, 384], [1079, 384], [1061, 354], [1050, 326], [1054, 298], [1042, 306], [1027, 340], [1020, 384], [1007, 384], [1014, 336],
      [1033, 292], [1036, 256],
    ],
  },
];

function deer(i: number): Stroke[] {
  const s = new Sheet(50 + i);
  const to = ([x, y]: Pt): Pt => [(x - HERD[i].from) / 390, (y + 4) / 390];
  const body = curve(HERD[i].body.map(to), true, 0.02);
  s.rule(body, Math.PI / 2, 0.0142, 0.0078);
  for (const a of HERD[i].antlers ?? []) s.add(curve(a.map(to), false, 0.02), 0.0105);
  return s.strokes;
}

export const SMALL = {
  rule: { wide: 3.8, draw: rule },
  telephone: { wide: 3.5, draw: telephone },
  unfinished: { wide: 4.5, draw: unfinished },
  "deer-1": { wide: HERD[0].wide, draw: () => deer(0) },
  "deer-2": { wide: HERD[1].wide, draw: () => deer(1) },
  "deer-3": { wide: HERD[2].wide, draw: () => deer(2) },
  "deer-4": { wide: HERD[3].wide, draw: () => deer(3) },
} satisfies Record<string, Small>;
export type SmallName = keyof typeof SMALL;

export const SHEETS_IN = { watch, marking, lifeguard, pond };
export type SheetName = keyof typeof SHEETS_IN;

