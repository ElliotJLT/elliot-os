"use client";

import { useEffect, useRef } from "react";
import { INK_THREADS } from "@/lib/inkThreads";

/**
 * One collage of torn drawings, and the red line that runs through all of it.
 *
 * The collage holds still while you scroll past it and slides along a little.
 * The line runs ahead: a telephone wire in the first drawing, the marking pen
 * in the next, then a twisted rope, then a fishing line. Each drawing starts
 * as a faint outline and is hatched in where the line has been. Then the line
 * leaves the paper and runs down the margin of the page, and each check gets
 * its tick, and its evidence marked, as the line reaches it. Moving the
 * pointer over a drawing inks it in by hand.
 *
 * The markup is the page's own (app/evals/page.tsx); this only finds the
 * collage (`[data-collage]`), the drawings (`[data-ink]`) and the checks
 * (`[data-check]`) and draws on them. With reduced motion, or without the
 * script, everything is already finished and the collage scrolls sideways.
 */

/** Collage pixels moved per pixel scrolled. The stylesheet gives `.collage`
 *  its height from the same number, so links to a section land first time. */
const PAN = 0.8;
/** How far across the window the line's tip runs ahead. */
const LEAD = 0.72;
const LEAD_NARROW = 0.92;
/** How far down the window the line in the margin has got. */
const DOWN = 0.72;

/** What the line is made of in each drawing: its thickness as a share of the
 *  collage's height, and whether it's twisted like rope. */
const MADE_OF: Record<string, { w: number; rope?: boolean }> = {
  watch: { w: 0.0042 },
  marking: { w: 0.0062 },
  lifeguard: { w: 0.0125, rope: true },
  pond: { w: 0.0034 },
};

type Pt = { x: number; y: number };
type Stroke = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  bend: number;
  w: number;
  start: number;
  /** When it began drawing; 0 is not yet, -1 is finished. */
  t: number;
};
type Drawing = {
  el: HTMLElement;
  img: HTMLImageElement;
  canvas: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  strokes: Stroke[];
  left: number;
  w: number;
  h: number;
  scale: number;
  done: boolean;
  /** Where its centre is, and how far it is turned. */
  cx: number;
  cy: number;
  turn: number;
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Slanted pen strokes covering the drawing, each due when the line's tip
 *  has passed it: sooner near the line, later further off. */
function hatch(w: number, h: number, thread: Pt[], seed: number): Stroke[] {
  const r = rng(seed);
  const out: Stroke[] = [];
  const add = (cx: number, cy: number, half: number, wide: number, lag: number) => {
    let ty = thread.length ? h / 2 : h;
    for (const p of thread) {
      if (p.x >= cx) {
        ty = p.y;
        break;
      }
    }
    const flip = out.length % 2 ? 1 : -1;
    out.push({
      x0: cx - dx * half * flip,
      y0: cy - dy * half * flip,
      x1: cx + dx * half * flip,
      y1: cy + dy * half * flip,
      bend: (r() - 0.5) * 10,
      w: wide,
      start: cx + Math.abs(cy - ty) * 0.45 + r() * 90 + lag,
      t: 0,
    });
  };
  const gap = 9;
  const len = 120;
  const slant = -0.62;
  const dx = Math.cos(slant);
  const dy = Math.sin(slant);
  for (let y = -len; y < h + len; y += len * 0.4) {
    for (let x = -len; x < w + len; x += gap) {
      const cx = x + (r() - 0.5) * 8;
      const cy = y + (r() - 0.5) * 30;
      add(cx, cy, len * (0.52 + r() * 0.3), gap + 3 + r() * 5, 90);
      // Thin, quick strokes go down first, so the leading edge reads as a
      // ballpoint feeling its way and not as a marker filling in.
      add(cx + r() * gap, cy + (r() - 0.5) * 60, len * (0.3 + r() * 0.5), 1.6 + r() * 1.6, -r() * 130);
    }
  }
  return out;
}

/** The furthest right the line has been by each point, so it can loop back
 *  on itself and still be drawn in order. */
function furthest(line: Pt[]) {
  let far = -Infinity;
  return line.map((p) => (far = Math.max(far, p.x)));
}

/** A smooth curve through the points, as closely spaced points. */
function smooth(pts: Pt[], steps = 6): Pt[] {
  const out: Pt[] = [];
  if (!pts.length) return out;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const d = pts[Math.min(pts.length - 1, i + 2)];
    // Long legs between sheets need more points than the traced ones.
    const n = Math.max(steps, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 6));
    const m = Math.hypot(c.x - b.x, c.y - b.y);
    const tan = (p: Pt, q: Pt) => {
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return { x: ((q.x - p.x) / l) * m, y: ((q.y - p.y) / l) * m };
    };
    const t1 = tan(a, c);
    const t2 = tan(b, d);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t3 = t * t * t;
      const tt = t * t;
      const h1 = 2 * t3 - 3 * tt + 1;
      const h2 = t3 - 2 * tt + t;
      const h3 = -2 * t3 + 3 * tt;
      const h4 = t3 - tt;
      out.push({
        x: h1 * b.x + h2 * t1.x + h3 * c.x + h4 * t2.x,
        y: h1 * b.y + h2 * t1.y + h3 * c.y + h4 * t2.y,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Rounds off the line where it passes from one sheet to the next, so a
 *  traced stretch and a drawn one meet as one movement of the pen. */
function ease(line: Pt[], joins: number[], reachPx = 130): Pt[] {
  // Even spacing first, so the averaging pulls the same everywhere.
  const step = 5;
  let pts: Pt[] = [line[0]];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let at = step - carry;
    for (; at <= d; at += step) {
      pts.push({ x: a.x + ((b.x - a.x) * at) / d, y: a.y + ((b.y - a.y) * at) / d });
    }
    carry = d - (at - step);
  }
  pts.push(line[line.length - 1]);
  const pull = pts.map((p) => {
    const d = Math.min(...joins.map((x) => Math.abs(x - p.x)));
    return Math.max(0, 1 - d / reachPx);
  });
  for (let k = 0; k < 260; k++) {
    pts = pts.map((p, i) => {
      if (!pull[i] || !i || i === pts.length - 1) return p;
      const a = pts[i - 1];
      const b = pts[i + 1];
      return {
        x: p.x + ((a.x + b.x) / 2 - p.x) * pull[i],
        y: p.y + ((a.y + b.y) / 2 - p.y) * pull[i],
      };
    });
  }
  return pts;
}

export default function InkCollage({ children }: { children: React.ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const marginRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const margin = marginRef.current;
    const collage = outer?.querySelector<HTMLElement>("[data-collage]");
    const track = collage?.querySelector<HTMLElement>("[data-track]");
    const pen = collage?.querySelector<HTMLCanvasElement>("[data-pen]");
    const ctx = pen?.getContext("2d");
    if (!outer || !margin || !collage || !track || !pen || !ctx) return;

    const checks = Array.from(outer.querySelectorAll<HTMLElement>("[data-check]"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) checks.forEach((c) => (c.dataset.on = ""));

    const red = getComputedStyle(outer).getPropertyValue("--pen").trim();
    let vw = 0;
    let vh = 0;
    let dpr = 1;
    let pan = 0;
    let held = 1; // how far you scroll while the collage holds still
    let high = 0;
    let line: Pt[] = [];
    let reach: number[] = []; // furthest right the line has been, per point
    let spans: { from: number; w: number; rope?: boolean }[] = [];
    let long = 0; // the margin line's length
    let downs: number[] = []; // how far down it has got, at even steps along
    let checkAt: number[] = [];
    let tip = 0; // where the line's tip is, eased
    let along = 0; // how much of the margin line is drawn, eased
    let last = 0;
    let frame = 0;

    const drawings: Drawing[] = Array.from(
      outer.querySelectorAll<HTMLElement>("[data-ink]"),
    ).map((el) => ({
      el,
      img: el.querySelector("img")!,
      canvas: el.querySelector("canvas")!,
      mask: document.createElement("canvas"),
      strokes: [],
      left: 0,
      w: 0,
      h: 0,
      scale: 1,
      done: false,
      cx: 0,
      cy: 0,
      turn: 0,
    }));
    const inTrack = drawings.filter((d) => track.contains(d.el));
    const onPage = drawings.filter((d) => !track.contains(d.el));

    const panned = () => Math.min(pan, Math.max(0, -collage.getBoundingClientRect().top * PAN));
    const ending = () => Math.min(1, Math.max(0, -collage.getBoundingClientRect().top) / held);

    const layout = () => {
      vw = still ? pen.offsetWidth : collage.clientWidth;
      vh = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      high = track.offsetHeight;
      const wide = track.offsetWidth;
      pan = still ? 0 : Math.max(0, wide - vw);
      held = Math.max(1, collage.offsetHeight - collage.querySelector<HTMLElement>("[data-stage]")!.offsetHeight);

      const home = track.getBoundingClientRect();
      drawings.forEach((d, i) => {
        const name = d.el.dataset.ink as keyof typeof INK_THREADS;
        const w = d.el.offsetWidth;
        const h = d.el.offsetHeight;
        // The middle of a turned box is the middle of its bounds.
        const r = d.el.getBoundingClientRect();
        d.cx = r.left + r.width / 2 - home.left;
        d.cy = r.top + r.height / 2 - home.top;
        d.turn = (Number(d.el.dataset.turn ?? 0) * Math.PI) / 180;
        d.left = d.cx - w / 2;
        if (d.w === w && d.h === h) return;
        const traced: number[][] = INK_THREADS[name] ?? [];
        const local = traced.map(([x, y]) => ({ x: x * w, y: y * h }));
        const old = d.strokes;
        d.w = w;
        d.h = h;
        d.strokes = hatch(w, h, local, 11 + i * 17);
        d.scale = Math.min(d.img.width / w, Math.min(1.75, dpr));
        for (const c of [d.canvas, d.mask]) {
          c.width = Math.round(w * d.scale);
          c.height = Math.round(h * d.scale);
        }
        // Keep what was already inked when the window changes size.
        if (d.done || still) d.strokes.forEach((s) => (s.t = -2));
        else if (old.length) d.strokes.forEach((s) => (s.t = 0));
        d.done = false;
      });

      // The line through the collage: the traced stretch each strip shows,
      // joined across the tears.
      const route: Pt[] = [];
      const joins: number[] = [];
      spans = [];
      inTrack.forEach((d, i) => {
        const name = d.el.dataset.ink as keyof typeof INK_THREADS;
        const [from, to] = d.el.dataset.show!.split(" ").map(Number);
        const cos = Math.cos(d.turn);
        const sin = Math.sin(d.turn);
        const part = (INK_THREADS[name] as number[][])
          .filter(([x]) => x >= from && x <= to)
          .map(([x, y]) => {
            const px = (x - 0.5) * d.w;
            const py = (y - 0.5) * d.h;
            return { x: d.cx + px * cos - py * sin, y: d.cy + px * sin + py * cos };
          });
        if (!part.length) return;
        if (!i) route.push({ x: -20, y: part[0].y - high * 0.05 });
        const before = joins[joins.length - 1];
        spans.push({ from: i ? (before + part[0].x) / 2 : -Infinity, ...MADE_OF[name] });
        route.push(...part);
        joins.push(part[0].x, part[part.length - 1].x);
      });
      // Off the last sheet and out of the bottom of the collage.
      const out = route[route.length - 1];
      const exit = Math.min(out.x + high * 0.07, wide - 14);
      const foot = collage.querySelector<HTMLElement>("[data-stage]")!.offsetHeight - track.offsetTop;
      route.push({ x: exit, y: (out.y + foot) / 2 }, { x: exit - 6, y: foot + 4 });
      line = ease(smooth(route), joins, high * 0.14);
      reach = furthest(line);
      pen.width = Math.round(vw * dpr);
      pen.height = Math.round(pen.offsetHeight * dpr);

      // The rest of it, down the margin of the page to a last big tick.
      const o = outer.getBoundingClientRect();
      const y0 = collage.getBoundingClientRect().bottom - o.top;
      const ticks = checks.map((c) => {
        const t = c.querySelector(".note-tick")!.getBoundingClientRect();
        return { x: t.left - o.left + t.width * 0.12, y: t.top - o.top + t.height * 0.55 };
      });
      const x0 = exit - pan + collage.getBoundingClientRect().left - o.left - 6;
      const g = ticks[0].x;
      const first = outer.querySelector("[data-first]")!.getBoundingClientRect().top - o.top;
      const lane = Math.max(40, first - y0);
      const pts: Pt[] = [
        { x: x0, y: y0 - 2 },
        { x: x0 - lane * 0.06, y: y0 + lane * 0.22 },
        { x: x0 - lane * 0.5, y: y0 + lane * 0.5 },
        { x: g + (x0 - g) * 0.55, y: y0 + lane * 0.52 },
        { x: g + Math.min(90, (x0 - g) * 0.2), y: y0 + lane * 0.56 },
        { x: g - 4, y: first + 10 },
      ];
      const lastTick = ticks[ticks.length - 1];
      for (let y = first + 130, k = 0; y < lastTick.y; y += 130, k++) pts.push({ x: g + (k % 2 ? -3 : 3), y });
      const end = outer.querySelector("[data-end]")!.getBoundingClientRect();
      const ex = end.left - o.left;
      const ey = end.top - o.top;
      pts.push(
        { x: g, y: ey + end.height * 0.3 },
        { x: ex + end.width * 0.2, y: ey + end.height * 0.62 },
        { x: ex + end.width * 0.42, y: ey + end.height * 0.96 },
        { x: ex + end.width * 0.5, y: ey + end.height * 0.86 },
        { x: ex + end.width, y: ey + end.height * 0.04 },
      );
      margin.setAttribute("d", smooth(pts).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(""));
      long = margin.getTotalLength();
      let far = -Infinity;
      downs = Array.from({ length: 401 }, (_, i) => (far = Math.max(far, margin.getPointAtLength((long * i) / 400).y)));
      margin.style.strokeDasharray = `${long} ${long}`;
      checkAt = ticks.map((t) => t.y);
      queue();
    };

    /** The line in the collage, in whatever it's made of where it is. */
    const drawLine = (x: number) => {
      const top = track.offsetTop;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, pen.height / dpr);
      ctx.translate(-x, top);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      let n = 0;
      while (n < line.length && reach[n] <= tip) n++;
      spans.forEach((s, k) => {
        const to = spans[k + 1]?.from ?? Infinity;
        const w = Math.max(1.6, s.w * high);
        const part: Pt[] = [];
        for (let i = 0; i < n; i++) {
          if (reach[i] < s.from || reach[i] > to + 6) continue;
          if (line[i].x < x - 80 || line[i].x > x + vw + 80) continue;
          part.push(line[i]);
        }
        if (part.length < 2) return;
        const run = (dy: number) => {
          ctx.beginPath();
          part.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
          ctx.stroke();
        };
        ctx.strokeStyle = red;
        ctx.lineWidth = w;
        run(0);
        // A darker lower edge, so it has a round to it like the drawings do.
        ctx.strokeStyle = "rgba(29, 20, 40, 0.5)";
        ctx.lineWidth = Math.max(0.7, w * 0.16);
        if (w > 2.6) run(w * 0.42);
        if (!s.rope) return;
        // The twist, and the light catching the top of it.
        ctx.beginPath();
        for (let i = 1; i < part.length - 1; i += 1) {
          const a = part[i - 1];
          const b = part[i + 1];
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / l;
          const uy = (b.y - a.y) / l;
          const h = w * 0.46;
          ctx.moveTo(part[i].x - uy * -h - ux * 2.4, part[i].y + ux * -h - uy * 2.4);
          ctx.lineTo(part[i].x + uy * -h + ux * 2.4, part[i].y - ux * -h + uy * 2.4);
        }
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 240, 225, 0.45)";
        ctx.lineWidth = w * 0.14;
        run(-w * 0.24);
      });
      // Clamped where one thing becomes the next.
      ctx.fillStyle = "#1d2420";
      for (const s of spans.slice(1)) {
        const i = reach.findIndex((r) => r >= s.from);
        if (i < 1 || i >= n) continue;
        const p = line[i];
        const q = line[Math.max(0, i - 3)];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.y - q.y, p.x - q.x));
        const u = high * 0.0075;
        for (const dx of [-1.5, 0.5]) ctx.fillRect(dx * u, -u * 1.5, u, u * 3);
        ctx.restore();
      }
    };

    const STROKE_MS = 420;

    /** Hatches in every stroke that is due. Returns whether it's still going. */
    const ink = (d: Drawing, now: number, at: number) => {
      if (d.done || !d.img.complete || !d.img.naturalWidth) return !d.done && d.strokes.some((s) => s.t > 0);
      const m = d.mask.getContext("2d")!;
      const c = d.canvas.getContext("2d")!;
      m.setTransform(d.scale, 0, 0, d.scale, 0, 0);
      m.lineCap = "round";
      let busy = false;
      let touched = false;
      let left = 0;
      // Only the patch being worked on is put back together each frame.
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const s of d.strokes) {
        if (s.t === -1) continue;
        if (s.t === 0 && at >= s.start) s.t = now;
        if (s.t === 0) {
          left++;
          continue;
        }
        const p = s.t === -2 ? 1 : Math.min(1, (now - s.t) / STROKE_MS);
        const e = 1 - (1 - p) * (1 - p);
        const mx = (s.x0 + s.x1) / 2 + s.bend;
        const my = (s.y0 + s.y1) / 2 + s.bend;
        // The first part of the curve, cut at e.
        const qx = s.x0 + (mx - s.x0) * e;
        const qy = s.y0 + (my - s.y0) * e;
        const rx = mx + (s.x1 - mx) * e;
        const ry = my + (s.y1 - my) * e;
        m.lineWidth = s.w;
        m.beginPath();
        m.moveTo(s.x0, s.y0);
        m.quadraticCurveTo(qx, qy, qx + (rx - qx) * e, qy + (ry - qy) * e);
        m.stroke();
        touched = true;
        x0 = Math.min(x0, s.x0, s.x1);
        x1 = Math.max(x1, s.x0, s.x1);
        y0 = Math.min(y0, s.y0, s.y1);
        y1 = Math.max(y1, s.y0, s.y1);
        if (p >= 1) s.t = -1;
        else busy = true;
      }
      if (touched) {
        const k = d.scale;
        const pad = 24;
        const px = Math.max(0, Math.floor((x0 - pad) * k));
        const py = Math.max(0, Math.floor((y0 - pad) * k));
        const pw = Math.min(d.canvas.width, Math.ceil((x1 + pad) * k)) - px;
        const ph = Math.min(d.canvas.height, Math.ceil((y1 + pad) * k)) - py;
        c.save();
        c.beginPath();
        c.rect(px, py, Math.max(0, pw), Math.max(0, ph));
        c.clip();
        c.globalCompositeOperation = "copy";
        c.drawImage(d.mask, 0, 0);
        c.globalCompositeOperation = "source-in";
        // With reduced motion the finished drawing is already showing.
        if (still) c.clearRect(0, 0, d.canvas.width, d.canvas.height);
        else c.drawImage(d.img, 0, 0, d.canvas.width, d.canvas.height);
        c.restore();
      }
      if (!busy && !left) d.done = true;
      return busy;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      let busy = false;

      const x = panned();
      if (!still) track.style.transform = `translate3d(${-x}px,0,0)`;
      const share = ending();
      const lead = vw < 700 ? LEAD_NARROW : LEAD;
      const target = still ? 1e6 : x + vw * (lead + (1.1 - lead) * share);
      const seen = collage.getBoundingClientRect().top < vh * 0.8;
      // The tip only moves forward, with a top speed, so the first drawing
      // is drawn as it comes into view rather than appearing.
      if (seen && target > tip) {
        const step = Math.min((target - tip) * dt * 6, dt * Math.max(900, (target - tip) * 3));
        tip = still || target - tip < 0.5 ? target : tip + step;
        busy = tip < target;
      }
      drawLine(x);
      for (const d of inTrack) {
        if (d.left > x + vw * 1.2) continue;
        busy = ink(d, now, tip - d.left) || busy;
      }

      for (const d of onPage) {
        const r = d.el.getBoundingClientRect();
        const p = (vh * 0.9 - r.top) / (vh * 0.4);
        if (p > 0) busy = ink(d, now, still ? 1e6 : p * (d.w + d.h * 0.5 + 100)) || busy;
      }

      // Down the margin: as far along as gets it to the reading line.
      const y = still ? Infinity : vh * DOWN - outer.getBoundingClientRect().top;
      const bottomOut = window.scrollY + vh > document.documentElement.scrollHeight - 4;
      let i = downs.findIndex((d) => d > y);
      if (i < 0 || bottomOut) i = 400;
      const goal = share < 1 && !still ? 0 : (long * i) / 400;
      if (goal > along) {
        along = still || goal - along < 0.5 ? goal : along + Math.min((goal - along) * dt * 7, dt * Math.max(2600, (goal - along) * 2.5));
        busy = busy || along < goal;
      }
      margin.style.strokeDashoffset = String(long - along);
      margin.style.visibility = along > 1 ? "visible" : "hidden";
      const got = downs[Math.floor((along / long) * 400)] ?? 0;
      checks.forEach((c, k) => {
        if (along > 1 && got >= checkAt[k]) c.dataset.on = "";
      });

      if (busy) queue();
      else last = 0;
    };

    function queue() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    /** The pointer is a pen too: strokes near it go down straight away. */
    const scribble = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const now = performance.now();
      for (const d of drawings) {
        if (d.done) continue;
        const r = d.el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const x = dx * Math.cos(d.turn) + dy * Math.sin(d.turn) + d.w / 2;
        const y = dy * Math.cos(d.turn) - dx * Math.sin(d.turn) + d.h / 2;
        if (x < 0 || y < 0 || x > d.w || y > d.h) continue;
        for (const s of d.strokes) {
          if (s.t !== 0) continue;
          if (Math.hypot((s.x0 + s.x1) / 2 - x, (s.y0 + s.y1) / 2 - y) < 62) s.t = now;
        }
        queue();
      }
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(outer);
    drawings.forEach((d) => d.img.addEventListener("load", queue));
    document.fonts?.ready.then(layout);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", layout);
    outer.addEventListener("pointermove", scribble, { passive: true });
    outer.dataset.live = "";
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      drawings.forEach((d) => d.img.removeEventListener("load", queue));
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", layout);
      outer.removeEventListener("pointermove", scribble);
    };
  }, []);

  return (
    <div className="threaded" ref={outerRef}>
      <svg className="margin-line" aria-hidden="true">
        <path ref={marginRef} />
      </svg>
      {children}
    </div>
  );
}
