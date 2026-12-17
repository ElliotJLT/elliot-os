"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { THEMES } from "@/lib/themes";
import { EvalsWord } from "./WordMarks";

// Menu rows say what Elliot did, not which category it sits in, and each
// eyebrow names the site theme it belongs to (lib/themes.ts).
const [WRONG, LEADING, AGENTS] = THEMES;

type MenuItem = {
  eyebrow: string;
  title: string;
  href: string;
};

type Menu = {
  href: string;
  label: string;
  listLabel: string;
  intro: string;
  items: MenuItem[];
  feature: {
    eyebrow: string;
    title: string;
    copy: string;
    cta: string;
  };
};

const MENUS: Menu[] = [
  {
    href: "/built",
    label: "built",
    listLabel: "Explore the work",
    intro: "What I've shipped, prototyped and open-sourced.",
    items: [
      {
        eyebrow: `01 · ${WRONG.short}`,
        title: "Shipped AI to students and families",
        href: "/built#production",
      },
      {
        eyebrow: `02 · ${WRONG.short}`,
        title: "Built safeguarding and career tools",
        href: "/built#safety",
      },
      {
        eyebrow: `03 · ${WRONG.short}`,
        title: "Prototyped AI for lawyers and nurses",
        href: "/built#prototypes",
      },
      {
        eyebrow: `04 · ${AGENTS.short}`,
        title: "Checked the agents I run on my own work",
        href: "/evals#agents",
      },
      {
        eyebrow: `05 · ${AGENTS.short}`,
        title: "Measured the human in the loop",
        href: "/built#research",
      },
      {
        eyebrow: `06 · ${AGENTS.short}`,
        title: "Open-sourced tools for agent work",
        href: "/built#agent-tools",
      },
    ],
    feature: {
      eyebrow: "Selected work",
      title: "From a 30-school beta to 850+ UK schools.",
      copy: "An AI tutor at 99%+ on the A-level syllabus it covers.",
      cta: "See everything built",
    },
  },
  {
    href: "/writing",
    label: "writing",
    listLabel: "Read by subject",
    intro: "Essays from shipping AI where errors cost.",
    items: [
      {
        eyebrow: `01 · ${WRONG.short}`,
        title: "When wrong answers cost",
        href: `/writing#${WRONG.id}`,
      },
      {
        eyebrow: `02 · ${LEADING.short}`,
        title: "Leading the team while building it",
        href: `/writing#${LEADING.id}`,
      },
      {
        eyebrow: `03 · ${AGENTS.short}`,
        title: "Loops, stopping rules and evals",
        href: `/writing#${AGENTS.id}`,
      },
      {
        eyebrow: "04 · earlier",
        title: "Before the AI work",
        href: "/writing#earlier",
      },
      {
        eyebrow: "05 · conversation",
        title: "Listen",
        href: "/writing#podcast",
      },
    ],
    feature: {
      eyebrow: "Notes from the field",
      title: "Where wrong answers carry real cost.",
      copy: "Essays on Medium, and a podcast with Teresa Torres.",
      cta: "Read all writing",
    },
  },
];

function NavMenu({
  menu,
  active,
  basePath,
}: {
  menu: Menu;
  active: boolean;
  basePath: string;
}) {
  // Open state lives in React rather than in :hover alone. Pure :hover
  // failed because the trigger sits inside the nav pill: moving straight
  // down to the panel crossed the pill's padding, lost the hover and closed
  // the menu before the pointer reached it. Now hover opens with a short
  // grace on leave, and Escape, an outside click or a route change closes.
  // Clicking the trigger navigates: "built" takes you to /built.
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const hoverCapable = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const enter = () => {
    if (!hoverCapable()) return;
    clear();
    setOpen(true);
  };
  const leave = () => {
    if (!hoverCapable()) return;
    clear();
    timer.current = window.setTimeout(() => setOpen(false), 180);
  };

  // The panel grows out of its own trigger, not the middle of the nav: the
  // trigger's centre, measured against the shell, is the panel's origin.
  const trigger = useRef<HTMLAnchorElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const aim = () => {
    const t = trigger.current?.getBoundingClientRect();
    const sh = shell.current?.getBoundingClientRect();
    if (!t || !sh || !shell.current) return;
    shell.current.style.setProperty("--menu-ox", `${Math.round(t.left + t.width / 2 - sh.left)}px`);
  };

  useEffect(() => {
    aim();
    window.addEventListener("resize", aim);
    return () => window.removeEventListener("resize", aim);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      clear();
    };
  }, [open]);

  return (
    <div
      className="nav-menu"
      ref={ref}
      data-open={open || undefined}
      onMouseEnter={() => {
        aim();
        enter();
      }}
      onMouseLeave={leave}
      onFocus={aim}
    >
      <Link
        ref={trigger}
        className="nav-menu-trigger"
        href={menu.href}
        data-active={active || undefined}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {menu.label}
        <svg viewBox="0 0 10 6" aria-hidden="true">
          <path d="M1 1.5C3 4.5 7 4.5 9 1.5" />
        </svg>
      </Link>

      <div ref={shell} className="nav-menu-shell">
        <div className="nav-menu-panel">
          <div className="nav-menu-index">
            <span className="nav-menu-label">{menu.listLabel}</span>
            <p className="nav-menu-intro">{menu.intro}</p>
            <div className="nav-menu-items">
              {menu.items.map((item) => (
                <Link
                  key={`${menu.href}-${item.eyebrow}`}
                  href={item.href}
                  aria-label={`${item.title}, ${item.eyebrow.slice(5)}`}
                >
                  <span className="nav-menu-mark" aria-hidden="true">
                    {item.eyebrow.slice(0, 2)}
                  </span>
                  <strong>{item.title}</strong>
                  <span className="nav-menu-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <Link className="nav-menu-feature" href={menu.href}>
            {/* Decorative: the adjacent text names and describes the feature. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="nav-menu-art"
              src={`${basePath}/nav-${menu.label}.jpg`}
              alt=""
            />
            <span className="nav-feature-eyebrow">{menu.feature.eyebrow}</span>
            <strong>{menu.feature.title}</strong>
            <p>{menu.feature.copy}</p>
            <span className="nav-feature-cta">
              {menu.feature.cta} <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function NavLinks({ basePath = "" }: { basePath?: string }) {
  const pathname = usePathname();

  return (
    <>
      {MENUS.map((menu) => (
        <NavMenu
          key={menu.href}
          menu={menu}
          active={pathname.startsWith(menu.href)}
          basePath={basePath}
        />
      ))}
      <Link
        href="/evals"
        className="nav-evals-link"
        data-active={pathname.startsWith("/evals") || undefined}
        aria-label="Evals"
      >
        <EvalsWord />
      </Link>
    </>
  );
}
