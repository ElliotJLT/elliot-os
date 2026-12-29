"use client";

import { useEffect, useRef } from "react";
import { SHEETS_IN, SMALL, threads, type SheetName, type SmallName } from "@/lib/inkDrawings";
import { rng, type Pt as Unit, type Stroke } from "@/lib/inkPen";

/**
 * One picture torn into four sheets, and the red line that runs through it.
 *
 * The collage holds still while you scroll past it and slides along a little.
 * The red line runs ahead and the drawing follows it, one stroke at a time.
 * Then the line leaves the paper and runs down the margin of the page, and
 * each check gets its tick, and its evidence marked, as the line reaches it.
 * Moving the pointer over the paper draws what's near it.
 *
 * The drawings are lines from lib/inkDrawings.ts, not images. The markup is
 * the page's own (app/evals/page.tsx); this only finds the collage
 * (`[data-collage]`), the drawings (`[data-ink]`) and the checks
 * (`[data-check]`) and draws on them. With reduced motion everything is
 * already finished and the collage scrolls sideways. Without the script the
 * same drawings show as SVGs (scripts/draw-ink.mjs).
 */

/** Collage pixels moved per pixel scrolled. The stylesheet gives `.collage`
 *  its height from the same number, so links to a section land first time. */
const PAN = 0.8;
/** How far across the window the line's tip runs ahead. */
const LEAD = 0.72;
const LEAD_NARROW = 0.92;
/** How far down the window the line in the margin has got. */
const DOWN = 0.72;

/** The pens: ink, navy, green. */
const PENS = ["#1d2420", "#1b3a6c", "#22543a"];

type Pt = { x: number; y: number };
type Line = {
  /** The points in pixels, and how far along each one is. */
  p: Pt[];
  at: number[];
  w: number;
  c: string;
  /** Due once the red line has got this far across. */
  start: number;
  /** When it began; 0 is not yet, -1 is finished. */
  t: number;
  /** How much of it is on the paper, and a seed for the pen's pressure. */
  done: number;
  seed: number;
};
type Drawing = {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  source: Stroke[];
  lines: Line[];
  /** The left of its box in the collage. */
  left: number;
  w: number;
  h: number;
  done: boolean;
};

/** How far across the red line's tip has to be for each point to be drawn. It
 *  keeps going, slower, where the line runs straight down or back on itself. */
function furthest(line: Pt[]) {
  let far = -Infinity;
  return line.map((p, i) => {
    const q = line[Math.max(0, i - 1)];
    return (far = Math.max(far + Math.hypot(p.x - q.x, p.y - q.y) * 0.22, p.x));
  });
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
    let spans: { from: number; to: number; w: number; floats: number }[] = [];
    let long = 0; // the margin line's length
    let downs: number[] = []; // how far down it has got, at even steps along
    let checkAt: number[] = [];
    let tip = 0; // where the line's tip is, eased
    let along = 0; // how much of the margin line is drawn, eased
    let last = 0;
    let frame = 0;

    const drawings: Drawing[] = Array.from(
      outer.querySelectorAll<HTMLElement>("[data-ink]"),
    ).map((el) => {
      const name = el.dataset.ink!;
      return {
        el,
        canvas: el.querySelector("canvas")!,
        source: name in SHEETS_IN ? SHEETS_IN[name as SheetName]() : SMALL[name as SmallName].draw(),
        lines: [],
        left: 0,
        w: 0,
        h: 0,
        done: false,
      };
    });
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

      // The red line first: the drawings are timed by it.
      line = [];
      spans = threads().map(({ p, w, floats }) => {
        const from = Math.max(0, line.length - 1);
        line.push(...p.slice(from ? 1 : 0).map(([x, y]) => ({ x: x * high, y: y * high })));
        return { from, to: line.length - 1, w, floats: (floats ?? Infinity) * high };
      });
      // Out of the bottom of the collage, where the margin's line takes over.
      const foot = collage.querySelector<HTMLElement>("[data-stage]")!.offsetHeight - track.offsetTop;
      const end0 = line[line.length - 1];
      end0.y = foot + 4;
      const exit = end0.x + 6;
      reach = furthest(line);
      const lineAt = (x: number) => (line.find((p) => p.x >= x) ?? end0).y;

      const home = track.getBoundingClientRect();
      drawings.forEach((d, i) => {
        const w = d.el.offsetWidth;
        const h = d.el.offsetHeight;
        const sheet = track.contains(d.el);
        const left = sheet ? d.el.getBoundingClientRect().left - home.left : 0;
        if (d.w === w && d.h === h && d.left === left) return;
        const fresh = !d.lines.length;
        const old = d.lines;
        d.left = left;
        d.w = w;
        d.h = h;
        const r = rng(11 + i * 17);
        d.lines = d.source.map((s: Stroke, k) => {
          const p = s.p.map(([x, y]: Unit) => ({ x: x * h - left, y: y * h }));
          const at = [0];
          for (let n = 1; n < p.length; n++) at.push(at[n - 1] + Math.hypot(p[n].x - p[n - 1].x, p[n].y - p[n - 1].y));
          const x = Math.min(p[0].x, p[p.length - 1].x) + left;
          const y = p[0].y;
          return {
            p,
            at,
            w: Math.max(0.9, s.w * h),
            c: PENS[s.c],
            start: sheet ? x + Math.abs(y - lineAt(x)) * 0.35 + r() * h * 0.08 : x + r() * h * 0.3,
            // Keep what was already drawn when the window changes size.
            t: still || (!fresh && old[k].t !== 0) ? -2 : 0,
            done: 0,
            seed: r() * 6.28,
          };
        });
        d.canvas.width = Math.round(w * dpr);
        d.canvas.height = Math.round(h * dpr);
        d.done = false;
      });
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
        { x: x0 - lane * 0.02, y: y0 + lane * 0.18 },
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
      if (n < 2) return;
      // Part of the way to the next point, so it moves and doesn't step.
      const next = line[n];
      const last2 = line[n - 1];
      const part = next ? (tip - reach[n - 1]) / Math.max(1e-6, reach[n] - reach[n - 1]) : 0;
      ctx.strokeStyle = red;
      for (const s of spans) {
        if (s.from >= n) break;
        ctx.lineWidth = Math.max(1.8, s.w * high);
        ctx.beginPath();
        ctx.moveTo(line[s.from].x, line[s.from].y);
        for (let i = s.from + 1; i <= Math.min(s.to, n - 1); i++) ctx.lineTo(line[i].x, line[i].y);
        if (next && n <= s.to) ctx.lineTo(last2.x + (next.x - last2.x) * part, last2.y + (next.y - last2.y) * part);
        ctx.stroke();
        // The floats on the lane rope.
        ctx.beginPath();
        let run = 0;
        for (let i = s.from + 1; i <= Math.min(s.to, n - 1); i++) {
          const [a, b] = [line[i - 1], line[i]];
          if (b.x < s.floats) continue;
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          run += l;
          if (run < high * 0.036) continue;
          run = 0;
          const k = (high * 0.0065) / (l || 1);
          ctx.moveTo(b.x - (b.x - a.x) * k, b.y - (b.y - a.y) * k);
          ctx.lineTo(b.x + (b.x - a.x) * k, b.y + (b.y - a.y) * k);
        }
        ctx.lineWidth = high * 0.0155;
        ctx.lineCap = "butt";
        ctx.stroke();
        ctx.lineCap = "round";
      }
    };

    /** Draws a bit more of every stroke that is due. Returns whether any is
     *  still going. */
    const ink = (d: Drawing, now: number, at: number) => {
      if (d.done) return false;
      const c = d.canvas.getContext("2d")!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineCap = "round";
      let busy = false;
      let left = false;
      // A long stroke is quicker than a short one, but still takes longer.
      const pace = d.h * 1.1;
      for (const s of d.lines) {
        if (s.t === -1) continue;
        if (s.t === 0 && at >= s.start) s.t = now;
        if (s.t === 0) {
          left = true;
          continue;
        }
        const full = s.at[s.at.length - 1];
        const time = 160 + 620 * Math.sqrt(full / pace);
        const p = s.t === -2 ? 1 : Math.min(1, (now - s.t) / time);
        const to = full * (1 - (1 - p) * (1 - p));
        c.strokeStyle = s.c;
        for (let i = 1; i < s.p.length; i++) {
          if (s.at[i] <= s.done) continue;
          if (s.at[i - 1] >= to) break;
          const [a, b] = [s.p[i - 1], s.p[i]];
          const l = s.at[i] - s.at[i - 1] || 1;
          const u = Math.max(0, (s.done - s.at[i - 1]) / l);
          const v = Math.min(1, (to - s.at[i - 1]) / l);
          // The pen leans in a little as it goes and lifts at the end.
          const k = (s.at[i - 1] + l * v) / full;
          c.lineWidth = s.w * (0.94 + 0.1 * Math.sin(k * 5 + s.seed) - 0.16 * k * k);
          c.beginPath();
          c.moveTo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
          c.lineTo(a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v);
          c.stroke();
        }
        s.done = to;
        if (p >= 1) s.t = -1;
        else busy = true;
      }
      if (!busy && !left) d.done = true;
      return busy;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.12, (now - last) / 1000) : 1 / 60;
      last = now;
      let busy = false;

      const x = panned();
      if (!still) track.style.transform = `translate3d(${-x}px,0,0)`;
      const share = ending();
      const lead = vw < 700 ? LEAD_NARROW : LEAD;
      const ahead = x + vw * (lead + (1.1 - lead) * share);
      // Whatever the window's width, it's off the paper before the page moves on.
      const out = Math.max(0, reach[reach.length - 1] + 1 - ahead) * Math.max(0, share * 5 - 4);
      const target = still ? 1e6 : ahead + out;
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
        busy = ink(d, now, tip) || busy;
      }

      for (const d of onPage) {
        const r = d.el.getBoundingClientRect();
        const p = (vh * 0.9 - r.top) / (vh * 0.4);
        if (p > 0) busy = ink(d, now, still ? 1e6 : p * (d.w + d.h)) || busy;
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

    /** The pointer is a pen too: strokes near it start straight away. */
    const scribble = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const now = performance.now();
      for (const d of drawings) {
        if (d.done) continue;
        const r = d.el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        if (x < 0 || y < 0 || x > d.w || y > d.h) continue;
        for (const s of d.lines) {
          if (s.t === 0 && s.p.some((p) => Math.hypot(p.x - x, p.y - y) < 54)) s.t = now;
        }
        queue();
      }
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(outer);
    document.fonts?.ready.then(layout);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", layout);
    outer.addEventListener("pointermove", scribble, { passive: true });
    outer.dataset.live = "";
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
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
