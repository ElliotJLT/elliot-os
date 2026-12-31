"use client";

import { useEffect, useRef } from "react";
import { ART, RED, SKYLINE, type Art } from "@/lib/evalsArt";
import { curve, even, shape, stroke, type Pt, type Stroke } from "@/lib/pen";

/**
 * Four etchings on torn paper, and the red line that runs through them.
 *
 * The collage holds still while you scroll past it and slides along a little.
 * The red line runs ahead along ropes and rails that are really in the
 * prints, and the ink spreads out from it along the etched lines. Then the
 * line leaves the paper and runs down the margin of the page, and each check
 * gets its tick, and its evidence marked, as the line reaches it. At the foot
 * of the page it runs down one more rope, over the roofs of Westminster and
 * along the bridge, and ends as the last tick. Moving the pointer over the paper brings up what's near it.
 *
 * The prints are Whistler's; scripts/evals-art.py made the files. Each comes
 * with a small map of when every place in it gets its ink, and one shared
 * WebGL canvas compares that map with how far the line has got. The markup is
 * the page's own (app/evals/page.tsx); this only finds the collage
 * (`[data-collage]`), the drawings (`[data-ink]`) and the checks
 * (`[data-check]`). With reduced motion, or without the script or WebGL, the
 * drawings are plain images, already finished.
 */

/** Collage pixels moved per pixel scrolled. The stylesheet gives `.collage`
 *  its height from the same number, so links to a section land first time. */
const PAN = 0.8;
/** How far across the window the line's tip runs ahead. */
const LEAD = 0.72;
const LEAD_NARROW = 0.92;
/** How far down the window the line in the margin has got. */
const DOWN = 0.72;
/** Points along the red line are this far apart, in pixels. */
const STEP = 4;
/** The margin line is laid down in pieces of this many points. */
const PIECE = 50;

type Drawing = {
  el: HTMLElement;
  img: HTMLImageElement;
  canvas: HTMLCanvasElement;
  art: Art;
  sheet: boolean;
  /** Its two textures: the ink, and when each place gets it. */
  tex?: WebGLTexture;
  when?: WebGLTexture;
  loading: boolean;
  /** How far its ink has got, in the same measure as the map. */
  front: number;
  /** Where the pointer has been. */
  touch?: CanvasRenderingContext2D;
  touchTex?: WebGLTexture;
  touched: boolean;
  w: number;
  h: number;
  done: boolean;
};

/** How far the ink takes to come up to full strength behind its front. */
const SOFT = 0.07;

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
// The heart of a line takes the ink first and its edges after, so it reads as
// a stroke going down and not as a fade.
const FRAG = `precision highp float; varying vec2 uv;
uniform sampler2D ink, when, touch; uniform float front; uniform vec2 range;
void main() {
  vec4 i = texture2D(ink, uv, -.7);
  float t = mix(range.x, range.y, texture2D(when, uv).r) + (1. - i.a) * .05;
  float on = clamp((front - t) / ${SOFT.toFixed(2)}, 0., 1.);
  on = max(on, smoothstep(.15, .7, texture2D(touch, uv).a - (1. - i.a) * .15));
  float a = i.a * on;
  gl_FragColor = vec4(i.rgb * a, a);
}`;

/** One WebGL canvas, off the page, that draws every sheet in turn. */
function press() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const at = (n: string) => gl.getUniformLocation(prog, n);
  const [front, range] = [at("front"), at("range")];
  ["ink", "when", "touch"].forEach((n, i) => gl.uniform1i(at(n), i));

  const load = (tex: WebGLTexture | undefined, src: TexImageSource, mips = false) => {
    const t = tex ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const print = (d: Drawing) => {
    const { width: w, height: h } = d.canvas;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    [d.tex!, d.when!, d.touchTex!].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.viewport(0, canvas.height - h, w, h);
    gl.uniform1f(front, d.front);
    gl.uniform2f(range, d.art.from, d.art.to);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = d.canvas.getContext("2d")!;
    c.globalCompositeOperation = "copy";
    c.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
  };
  const drop = (d: Drawing) => [d.tex, d.when, d.touchTex].forEach((t) => t && gl.deleteTexture(t));
  return { gl, load, print, drop };
}

/** How far across the red line's tip has to be for each point to be drawn. It
 *  keeps going, slower, where the line runs straight down or back on itself. */
function furthest(line: Pt[]) {
  let far = -Infinity;
  return line.map((p, i) => {
    const q = line[Math.max(0, i - 1)];
    return (far = Math.max(far + Math.hypot(p.x - q.x, p.y - q.y) * 0.22, p.x));
  });
}

export default function InkCollage({ children }: { children: React.ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const marginRef = useRef<SVGGElement>(null);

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
    let red1: Stroke; // its two edges
    let reach: number[] = []; // furthest right the line has been, per point
    let down: Stroke; // the margin line
    let far: number[] = []; // how far down it has got, per point
    let turn = 0; // the point where the last drawing's rope starts
    let cuts: number[] = []; // where its pieces start and end
    let laid = 0; // how many of them are on the page
    let tear = 0; // the point where it crosses onto the last sheet
    let checkAt: number[] = [];
    let tip = 0; // where the line's tip is, eased
    let along = 0; // how many points of the margin line are drawn, eased
    let last = 0;
    let frame = 0;

    const gl = still ? null : press();
    const drawings: Drawing[] = Array.from(outer.querySelectorAll<HTMLElement>("[data-ink]")).map((el) => {
      const art = ART[el.dataset.ink!];
      return {
        el,
        img: el.querySelector("img")!,
        canvas: el.querySelector("canvas")!,
        art,
        sheet: track.contains(el),
        loading: false,
        front: art.from,
        touched: false,
        w: 0,
        h: 0,
        done: !gl,
      };
    });
    // Without a graphics chip to lean on, the ink is drawn at half the
    // sharpness while it's moving. The finished image is always sharp.
    let sharp = 1;
    let slow = 0;
    const size = (d: Drawing) => {
      d.canvas.width = Math.round(d.w * dpr * sharp);
      d.canvas.height = Math.round(d.h * dpr * sharp);
    };
    // A finished drawing is just its image.
    const finish = (d: Drawing) => {
      d.done = true;
      d.el.dataset.done = "";
      gl?.drop(d);
    };
    if (!gl) drawings.forEach(finish);

    let gone = false;
    /** Gets a drawing's files ready for the press. */
    const fetchInk = async (d: Drawing) => {
      if (d.loading || !gl) return;
      d.loading = true;
      const map = new Image();
      map.src = d.img.src.replace(/(-small)?\.webp$/, "-when.webp");
      d.img.loading = "eager";
      try {
        await Promise.all([d.img.decode(), map.decode()]);
        // Unpacked away from the page's own thread.
        const flat = { premultiplyAlpha: "none" } as const;
        const [a, b] = await Promise.all([createImageBitmap(d.img, flat), createImageBitmap(map, flat)]);
        if (gone || d.done) return;
        d.when = gl.load(undefined, b);
        d.tex = gl.load(undefined, a, true);
        a.close();
        b.close();
      } catch {
        return finish(d);
      }
      const t = document.createElement("canvas");
      t.width = Math.round(96 * d.art.aspect);
      t.height = 96;
      d.touch = t.getContext("2d")!;
      d.touchTex = gl.load(undefined, t);
      queue();
    };
    const inTrack = drawings.filter((d) => track.contains(d.el));
    const foot = outer.querySelector<HTMLElement>("[data-foot]")!;
    const last1 = drawings.find((d) => foot.contains(d.el))!;
    const onPage = drawings.filter((d) => !d.sheet && d !== last1);
    // Everything's inked by the time the tip gets here.
    const full = Math.max(...inTrack.map((d) => d.art.to)) + SOFT + 0.06;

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
      line = RED.map(([x, y]) => ({ x: x * high, y: y * high }));
      const nib = Math.max(2.6, high * 0.0056);
      // Out of the bottom of the collage, where the margin's line takes over.
      const base = collage.querySelector<HTMLElement>("[data-stage]")!.offsetHeight - track.offsetTop;
      const end0 = line[line.length - 1];
      end0.y = base + 4;
      const exit = end0.x + 6;
      reach = furthest(line);
      red1 = stroke(line, nib, 3);

      for (const d of drawings) {
        const w = d.el.offsetWidth;
        const h = d.el.offsetHeight;
        if (d.done || (d.w === w && d.h === h)) continue;
        d.w = w;
        d.h = h;
        size(d);
        if (d.tex) gl!.print(d);
      }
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
      // Down onto the crane's rope, over the roofs and along the bridge.
      const f = last1.el.getBoundingClientRect();
      const on = ([u, v]: readonly [number, number]) => ({ x: f.left - o.left + u * f.width, y: f.top - o.top + v * f.height });
      const rope = on(SKYLINE[0]);
      pts.push({ x: g, y: lastTick.y + 40 }, { x: g + (rope.x - g) * 0.45, y: lastTick.y + (rope.y - lastTick.y) * 0.6 });
      const before = curve([...pts, rope], STEP);
      // On a narrow window the tick has to come sooner.
      const wide1 = f.left - o.left + f.width * 0.78 < outer.offsetWidth - 16;
      const until = wide1 ? 0.55 : 0.375;
      const roofs = SKYLINE.filter(([u]) => u < until).map(on);
      const mark = (
        wide1
          ? [[0.556, 0.437], [0.572, 0.53], [0.587, 0.63], [0.592, 0.62], [0.636, 0.45], [0.73, 0.16]]
          : [[0.392, 0.45], [0.402, 0.56], [0.41, 0.66], [0.414, 0.65], [0.432, 0.47], [0.472, 0.17]]
      ) as [number, number][];
      // Roofs have corners, so they're followed straight, with the points eased.
      const ridge = even(roofs, STEP);
      const eased = ridge.map((p, i) => {
        const [a, b] = [ridge[Math.max(0, i - 1)], ridge[Math.min(ridge.length - 1, i + 1)]];
        return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
      });
      const after = [...eased, ...curve([eased[eased.length - 1], ...mark.map(on)], STEP).slice(1)];
      const all = [...before, ...after.slice(1)];
      turn = before.length;
      // It leans on the pen for the last tick and lets go at the end of it.
      const tickAt = all.findIndex((p, i) => i > turn && p.x > on(mark[0]).x) / all.length;
      down = stroke(all, nib * 0.8, 11, (t) => (t < tickAt ? 1 : 1 + 1.3 * Math.sin(Math.min(1, ((t - tickAt) / (1 - tickAt)) * 1.02) * Math.PI) ** 0.8 - 0.3 * ((t - tickAt) / (1 - tickAt))));
      let deep = -Infinity;
      far = all.map((p) => (deep = Math.max(deep, p.y)));
      const torn = foot.getBoundingClientRect().top - o.top + last1.el.offsetWidth * 0.031;
      tear = all.findIndex((p) => p.y > torn);
      cuts = [];
      for (let i = 0; i < all.length - 1; i += PIECE) {
        cuts.push(i);
        if (i < tear && i + PIECE > tear) cuts.push(tear);
      }
      cuts.push(all.length - 1);
      margin.replaceChildren();
      laid = 0;
      checkAt = ticks.map((t) => t.y);
      queue();
    };

    /** The line in the collage, as far as its tip. */
    const drawLine = (x: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, pen.height / dpr);
      ctx.translate(-x, track.offsetTop);
      let n = 0;
      while (n < line.length && reach[n] <= tip) n++;
      if (n < 2) return;
      ctx.fillStyle = red;
      const { a, b, half } = red1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) ctx.lineTo(a[i].x, a[i].y);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(b[i].x, b[i].y);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(line[n - 1].x, line[n - 1].y, half[n - 1], 0, 7);
      ctx.fill();
    };

    /** The line in the margin, as far as point `n`: whole pieces stay put and
     *  only the last one is redrawn. */
    const layDown = (n: number) => {
      const to = Math.min(down.mid.length - 1, Math.floor(n));
      while (!laid || (cuts[laid] < to && laid < cuts.length - 1)) {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        if (laid) margin.lastElementChild!.setAttribute("d", shape(down, cuts[laid - 1], cuts[laid]));
        if (cuts[laid] >= tear) p.setAttribute("class", "on-foot");
        margin.append(p);
        laid++;
      }
      const from = cuts[laid - 1];
      if (to > from) margin.lastElementChild!.setAttribute("d", shape(down, from, to));
    };

    /** Brings a drawing's ink up to `to`, no faster than a hand would. Returns
     *  whether there's more to come. */
    const ink = (d: Drawing, dt: number, to: number) => {
      if (d.done) return false;
      if (!d.tex) {
        fetchInk(d);
        return false;
      }
      const end = d.art.to + SOFT + 0.05;
      const goal = Math.min(end, to);
      const moved = goal > d.front;
      if (!moved && !d.touched) return false;
      if (moved) d.front = Math.min(goal, d.front + dt * Math.max(0.75, (goal - d.front) * 2.2));
      if (d.touched) gl!.load(d.touchTex, d.touch!.canvas);
      d.touched = false;
      const t0 = performance.now();
      gl!.print(d);
      slow = performance.now() - t0 > 9 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 5 && sharp === 1) {
        sharp = 0.5;
        drawings.filter((o) => !o.done && o.w).forEach((o) => (size(o), o.tex && gl!.print(o)));
      }
      if (d.front >= end) {
        d.done = true;
        d.img.decode().then(() => finish(d), () => finish(d));
      }
      return d.front < goal;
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
      const out = Math.max(0, Math.max(reach[reach.length - 1], full * high) - ahead) * Math.max(0, share * 5 - 4);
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
        // Fetched a window ahead, drawn once the line gets to it.
        if (d.art.at! * high > x + vw * 2) continue;
        if (d.tex && ((d.art.at! + d.art.wide!) * high < x || d.art.at! * high > x + vw)) continue;
        busy = ink(d, dt, tip / high) || busy;
      }

      for (const d of onPage) {
        const r = d.el.getBoundingClientRect();
        if (r.top > vh * 2 || (d.tex && r.bottom < 0)) continue;
        const p = (vh * 0.86 - r.top) / (vh * 0.42);
        busy = ink(d, dt, p > 0 ? p * (d.art.to + 0.12) : d.art.from) || busy;
      }

      // Down the margin: as far along as gets it to the reading line.
      const y = still ? Infinity : vh * DOWN - outer.getBoundingClientRect().top;
      const bottomOut = window.scrollY + vh > document.documentElement.scrollHeight - 4;
      const all = down.mid.length - 1;
      let i = far.findIndex((d) => d > y);
      if (i < 0 || bottomOut) i = all;
      const goal = share < 1 && !still ? 0 : i;
      if (goal > along) {
        // Unhurried once it's in the last drawing: that's the part to watch.
        const top = along < turn - 60 ? Math.max(650, (goal - along) * 2.5) : 300;
        along = still || goal - along < 0.5 ? goal : along + Math.min((goal - along) * dt * 7, dt * top);
        busy = busy || along < goal;
        layDown(along);
      } else if (!laid && along) layDown((along = Math.min(along, all)));
      if (foot.getBoundingClientRect().top < vh * 2) {
        const done = along >= all;
        const near = foot.getBoundingClientRect().top < vh;
        if (near || !last1.tex) busy = ink(last1, dt, done ? 1e6 : ((along - turn) * STEP) / last1.el.offsetHeight) || busy;
      }
      const got = along > 1 ? far[Math.floor(along)] : -Infinity;
      checks.forEach((c, k) => {
        if (got >= checkAt[k]) c.dataset.on = "";
      });

      if (busy) queue();
      else last = 0;
    };

    function queue() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    /** Wherever the pointer goes, the drawing is already there. */
    const scribble = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      for (const d of drawings) {
        if (d.done || !d.touch) continue;
        const r = d.el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * d.touch.canvas.width;
        const y = ((e.clientY - r.top) / r.height) * 96;
        const size = Math.min(26, (110 / r.height) * 96);
        if (x < -size || y < -size || x > d.touch.canvas.width + size || y > 96 + size) continue;
        const g = d.touch.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, "rgba(0,0,0,0.5)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        d.touch.fillStyle = g;
        d.touch.fillRect(x - size, y - size, size * 2, size * 2);
        d.touched = true;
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
      gone = true;
      gl?.gl.getExtension("WEBGL_lose_context")?.loseContext();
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
        <g ref={marginRef} />
      </svg>
      {children}
    </div>
  );
}
