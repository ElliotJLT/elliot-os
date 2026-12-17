"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * One marker that slides to whichever option is selected, instead of each
 * option fading its own state in and out. The group is the positioning
 * context; the marker is an absolutely placed child of it, moved with a
 * transform and sized to the selected option. `key` is the selected
 * option's index, or -1 for none: the marker fades out where it is, and the
 * next pick fades it in on the spot rather than sliding in from the last.
 *
 * Measured from offsetLeft/Top, so a scrolling group carries the marker
 * with its content. Re-measured when the group or an option resizes (the
 * page translating in place changes label widths). Reduced motion is
 * handled globally: transitions collapse, so the marker just moves.
 */
export function useGlide(group: RefObject<HTMLElement | null>, key: number) {
  const marker = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);

  useLayoutEffect(() => {
    const box = group.current;
    const m = marker.current;
    if (!box || !m) return;

    const place = (animate: boolean) => {
      const options = box.querySelectorAll<HTMLElement>("[data-glide]");
      const el = key >= 0 ? options[key] : undefined;
      if (!el) {
        m.style.opacity = "0";
        shown.current = false;
        return;
      }
      const slide = animate && shown.current;
      if (!slide) m.style.transition = "opacity 0.15s ease-out";
      // Layout offsets, not rects: a rect would pick up the option's own
      // press scale and any reveal transform on the way in.
      m.style.width = `${el.offsetWidth}px`;
      m.style.height = `${el.offsetHeight}px`;
      m.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
      m.style.opacity = "1";
      if (!slide) {
        // Commit the jump, then hand transitions back to the stylesheet.
        void m.offsetWidth;
        m.style.transition = "";
      }
      shown.current = true;
    };

    place(true);
    // The observer reports every element once on observe; skip that batch,
    // or it would snap the marker to the end of the slide just started.
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) first = false;
      else place(false);
    });
    ro.observe(box);
    box.querySelectorAll("[data-glide]").forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [group, key]);

  return marker;
}
