"use client";

import { useEffect, useRef } from "react";
import { INK_THREADS } from "@/lib/inkThreads";

/**
 * Torn sheets joined by one red pen line.
 *
 * On a wide screen the sheets sit side by side and scrolling down pans
 * across them. The line runs ahead of you: it is the telephone wire in one
 * drawing, the marking pen in the next, then a rope, then a fishing line.
 * Each drawing starts as a faint outline and is hatched in where the line
 * has been, and each check gets its tick, and its evidence marked, as the line
 * reaches it. Moving the pointer over a drawing inks it in by hand.
 *
 * On phones, short windows and with reduced motion the same sheets stack
 * and scroll normally. The markup is the page's own (app/evals/page.tsx);
 * this only finds the drawings (`[data-ink]`), the notes (`[data-notes]`)
 * and the ticked items (`[data-check]`) and draws on them. Without the
 * script the page is stacked and finished.
 */

/** Must match the query on the /evals sheets in globals.css. */
const WIDE =
  "(min-width: 1100px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)";

/** Sheet pixels moved per pixel scrolled. */
const PAN = 1.25;
/** How far across the window the line's tip runs ahead. */
const LEAD = 0.8;
const PEN_WIDTH = 4.5;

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
type Section = { id: string; n: string; label: string };
type Drawing = {
  el: HTMLElement;
  img: HTMLImageElement;
  canvas: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  strokes: Stroke[];
  /** The line through it, in the drawing's own pixels, and how far right it
   *  has got by each point. */
  line: Pt[];
  reach: number[];
  left: number;
  w: number;
  h: number;
  scale: number;
  done: boolean;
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

export default function ThreadSheets({
  sections,
  children,
}: {
  sections: Section[];
  children: React.ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const penRef = useRef<HTMLCanvasElement>(null);
  const indexRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const track = trackRef.current;
    const pen = penRef.current;
    const ctx = pen?.getContext("2d");
    if (!outer || !track || !pen || !ctx) return;

    const checks = Array.from(track.querySelectorAll<HTMLElement>("[data-check]"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) checks.forEach((c) => (c.dataset.on = ""));

    const wide = window.matchMedia(WIDE);
    const red = getComputedStyle(outer).getPropertyValue("--pen").trim();
    let pinned = false;
    let vw = 0;
    let vh = 0;
    let dpr = 1;
    let trackW = 0;
    let line: Pt[] = [];
    let reach: number[] = []; // furthest right the line has been, per point
    let checkAt: number[] = [];
    const jumps = Array.from(indexRef.current?.querySelectorAll("a") ?? []);
    let jumpAt: number[] = [];
    let tip = 0; // where the line's tip is, eased
    let last = 0;
    let frame = 0;

    const drawings: Drawing[] = Array.from(
      track.querySelectorAll<HTMLElement>("[data-ink]"),
    ).map((el) => ({
      el,
      img: el.querySelector("img")!,
      canvas: el.querySelector("canvas")!,
      mask: document.createElement("canvas"),
      strokes: [],
      line: [],
      reach: [],
      left: 0,
      w: 0,
      h: 0,
      scale: 1,
      done: false,
    }));

    /** Position inside the track, whatever the track is currently panned to. */
    const box = (el: Element) => {
      const t = track.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - t.left, y: r.top - t.top, w: r.width, h: r.height };
    };

    const maxPan = () => Math.max(0, trackW - vw);
    const panned = () => {
      const y = window.scrollY - (outer.getBoundingClientRect().top + window.scrollY);
      return Math.min(maxPan(), Math.max(0, y * PAN));
    };
    const scrollFor = (x: number) =>
      outer.getBoundingClientRect().top + window.scrollY + Math.min(maxPan(), Math.max(0, x)) / PAN;

    const layout = () => {
      pinned = wide.matches;
      vw = document.documentElement.clientWidth;
      vh = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);

      if (pinned) {
        trackW = track.scrollWidth;
        outer.style.height = `${maxPan() / PAN + track.offsetHeight}px`;
      } else {
        outer.style.height = "";
        track.style.transform = "";
      }

      const route: Pt[] = [];
      const joins: number[] = [];
      const start = track.querySelector("[data-thread-start]");
      if (start && pinned) {
        // Begins as the underline under the headline's last word.
        const b = box(start);
        const y = b.y + b.h * 0.93;
        route.push(
          { x: b.x - 4, y: y + 3 },
          { x: b.x + b.w * 0.5, y: y - 1 },
          { x: b.x + b.w + 14, y: y + 1 },
        );
      }

      drawings.forEach((d, i) => {
        const b = box(d.el);
        const name = d.el.dataset.ink as keyof typeof INK_THREADS;
        const traced: number[][] = INK_THREADS[name] ?? [];
        const local = traced.map(([x, y]) => ({ x: x * b.w, y: y * b.h }));
        d.left = b.x;
        if (d.w !== b.w || d.h !== b.h) {
          const old = d.strokes;
          d.w = b.w;
          d.h = b.h;
          d.strokes = hatch(b.w, b.h, local, 11 + i * 17);
          d.line = smooth(local);
          d.reach = furthest(d.line);
          d.scale = Math.min(d.img.width / b.w, Math.min(1.75, dpr));
          for (const c of [d.canvas, d.mask]) {
            c.width = Math.round(b.w * d.scale);
            c.height = Math.round(b.h * d.scale);
          }
          // Keep what was already inked when the window changes size.
          if (d.done || still) d.strokes.forEach((s) => (s.t = -2));
          else if (old.length) d.strokes.forEach((s) => (s.t = 0));
          d.done = false;
        }

        if (!pinned || !local.length) return;
        // Only the part of the line on this sheet: past the torn edges the
        // neighbouring sheet has it. The tower's wire swings in from the
        // headline, clear of the words under it.
        const s = box(d.el.closest("section")!);
        let from = s.x + 70;
        if (i === 0 && start) {
          const words = box(start.closest("header")!);
          const y = route[route.length - 1].y;
          from = words.x + words.w + 150;
          route.push({ x: words.x + words.w * 0.8, y: y + 3 }, { x: words.x + words.w + 20, y: y + 14 });
        }
        const part = local
          .map((p) => ({ x: p.x + b.x, y: p.y + b.y }))
          .filter((p) => p.x > from && p.x < s.x + s.w - 90);
        route.push(...part);
        joins.push(part[0].x, part[part.length - 1].x);

        // Then every notes sheet up to the next drawing, between its two rows,
        // rising and falling like handwriting.
        let sheet = d.el.closest("section")!.nextElementSibling;
        for (; sheet; sheet = sheet.nextElementSibling) {
          const list = sheet.querySelector("[data-notes]");
          if (!list) break;
          const n = box(list);
          const mid = n.y + n.h / 2;
          const waves = Math.max(2, Math.round(n.w / 210));
          for (let k = 0; k <= waves; k++) {
            route.push({ x: n.x + (n.w * k) / waves, y: mid + (k % 2 ? -7 : 7) });
          }
        }
      });

      const end = track.querySelector("[data-thread-end]");
      if (end && pinned) {
        // Finishes as one big tick.
        const b = box(end);
        route.push(
          { x: b.x + b.w * 0.08, y: b.y + b.h * 0.56 },
          { x: b.x + b.w * 0.34, y: b.y + b.h * 0.96 },
          { x: b.x + b.w * 0.4, y: b.y + b.h * 0.9 },
          { x: b.x + b.w * 0.98, y: b.y + b.h * 0.04 },
        );
      }

      if (pinned) {
        line = ease(smooth(route), joins);
        reach = furthest(line);
        checkAt = checks.map((c) => box(c).x + 40);
        jumpAt = sections.map((s) => box(document.getElementById(s.id)!).x);
        pen.width = Math.round(vw * dpr);
        pen.height = Math.round(track.offsetHeight * dpr);
      }
      outer.dataset.live = pinned ? "wide" : "stacked";
      queue();
    };

    const drawLine = (x: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      ctx.translate(-x, 0);
      ctx.strokeStyle = red;
      ctx.lineWidth = PEN_WIDTH;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      let on = false;
      for (let i = 0; i < line.length && reach[i] <= tip; i++) {
        const p = line[i];
        if (p.x < x - 200) {
          on = false;
          continue;
        }
        if (p.x > x + vw + 200) break;
        if (on) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        on = true;
      }
      ctx.stroke();
    };

    /** Stacked, each drawing carries its own stretch of the line. */
    const drawLocal = (d: Drawing, c: CanvasRenderingContext2D, at: number) => {
      c.globalCompositeOperation = "source-over";
      c.setTransform(d.scale, 0, 0, d.scale, 0, 0);
      c.strokeStyle = red;
      c.lineWidth = Math.max(2, (PEN_WIDTH * d.w) / 1100);
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      for (let i = 0; i < d.line.length && d.reach[i] <= at; i++) c.lineTo(d.line[i].x, d.line[i].y);
      c.stroke();
      c.setTransform(1, 0, 0, 1, 0, 0);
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
        // The stacked line is drawn over the whole drawing, so redo it all.
        const whole = !pinned && d.line.length > 0;
        const px = whole ? 0 : Math.max(0, Math.floor((x0 - pad) * k));
        const py = whole ? 0 : Math.max(0, Math.floor((y0 - pad) * k));
        const pw = (whole ? d.canvas.width : Math.min(d.canvas.width, Math.ceil((x1 + pad) * k))) - px;
        const ph = (whole ? d.canvas.height : Math.min(d.canvas.height, Math.ceil((y1 + pad) * k))) - py;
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
        if (!pinned && d.line.length) drawLocal(d, c, at);
      }
      if (!busy && !left) d.done = true;
      return busy;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      let busy = false;

      if (pinned) {
        const x = panned();
        track.style.transform = `translate3d(${-x}px,0,0)`;
        const share = maxPan() ? x / maxPan() : 0;
        const target = x + vw * (LEAD + (1 - LEAD) * share);
        // The tip only moves forward, with a top speed, so the first
        // drawing is drawn on load rather than appearing.
        if (target > tip) {
          const step = Math.min((target - tip) * dt * 6, dt * Math.max(1100, (target - tip) * 3));
          tip = target - tip < 0.5 ? target : tip + step;
          busy = tip < target;
        }
        drawLine(x);
        for (const d of drawings) {
          if (d.left > x + vw * 1.2) continue;
          busy = ink(d, now, tip - d.left) || busy;
        }
        checks.forEach((c, i) => {
          if (tip >= checkAt[i]) c.dataset.on = "";
        });
        // Which section is being read: the last one past the middle.
        let here = -1;
        jumpAt.forEach((at, i) => {
          if (at <= x + vw * 0.5) here = i;
        });
        jumps.forEach((a, i) => {
          if (i === here) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
        indexRef.current?.toggleAttribute("data-show", x > vw * 0.4);
      } else {
        for (const d of drawings) {
          const r = d.el.getBoundingClientRect();
          const p = (vh * 0.92 - r.top) / (vh * 0.5 + r.height * 0.4);
          const at = still ? Infinity : p * (d.w + d.h * 0.5 + 100);
          if (p > 0) busy = ink(d, now, at) || busy;
        }
        for (const c of checks) {
          if (c.getBoundingClientRect().top < vh * 0.82) c.dataset.on = "";
        }
      }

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
        const r = d.canvas.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        if (x < 0 || y < 0 || x > r.width || y > r.height) continue;
        for (const s of d.strokes) {
          if (s.t !== 0) continue;
          if (Math.hypot((s.x0 + s.x1) / 2 - x, (s.y0 + s.y1) / 2 - y) < 62) s.t = now;
        }
        queue();
      }
    };

    /** Anchors point along the sheets, which the browser can't work out. */
    const goTo = (hash: string, behavior: ScrollBehavior) => {
      const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!pinned || !el || !track.contains(el)) return false;
      const b = box(el);
      const x = el.tagName === "SECTION" ? b.x : b.x - vw * 0.35;
      window.scrollTo({ top: scrollFor(x), behavior });
      return true;
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href^="#"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const hash = a.getAttribute("href")!;
      if (goTo(hash, "smooth")) {
        e.preventDefault();
        history.pushState(null, "", hash);
      }
    };
    const onHash = () => void goTo(location.hash, "auto");
    const onFocus = (e: FocusEvent) => {
      if (!pinned) return;
      const el = e.target as Element;
      if (!el.matches(":focus-visible")) return;
      const r = el.getBoundingClientRect();
      if (r.left < 40 || r.right > vw - 40)
        window.scrollTo({ top: scrollFor(box(el).x - vw * 0.35) });
    };

    layout();
    if (location.hash) {
      onHash();
      // The browser makes its own attempt at the anchor after load.
      requestAnimationFrame(onHash);
    }

    const ro = new ResizeObserver(layout);
    ro.observe(track);
    drawings.forEach((d) => d.img.addEventListener("load", queue));
    document.fonts?.ready.then(layout);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", layout);
    window.addEventListener("hashchange", onHash);
    outer.addEventListener("click", onClick);
    outer.addEventListener("focusin", onFocus);
    outer.addEventListener("pointermove", scribble, { passive: true });
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      drawings.forEach((d) => d.img.removeEventListener("load", queue));
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", layout);
      window.removeEventListener("hashchange", onHash);
      outer.removeEventListener("click", onClick);
      outer.removeEventListener("focusin", onFocus);
      outer.removeEventListener("pointermove", scribble);
    };
  }, []);

  return (
    <div className="sheets" ref={outerRef}>
      <div className="sheets-stage">
        <div className="sheets-track" ref={trackRef}>
          {children}
        </div>
        <canvas className="sheets-pen" ref={penRef} aria-hidden="true" />
        <nav className="built-index sheets-index" ref={indexRef} aria-label="Sections">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              <span>{s.n}</span> {s.label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
