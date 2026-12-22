import { pageMeta } from "@/lib/meta";
import { getLedger, type LedgerWeek } from "@/lib/ledger";
import { Reenie_Beanie } from "next/font/google";
import ThreadSheets from "../components/ThreadSheets";
import { torn } from "@/lib/torn";

// The jottings on the drawings, and nothing else on the site.
const hand = Reenie_Beanie({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-hand",
});

export const metadata = pageMeta({
  title: "How I check · Elliot Little",
  description:
    "How I know the AI I ship works: the exam boards' own mark schemes, red-teaming before students do, and a named person on every call.",
  path: "/evals/",
});

// One question: how do I know the AI I ship works? The checks on the model
// and on the person reviewing it lead; a short closing section applies the
// same checks to the agents I run and to me. /loops and /now redirect to
// #agents, and #me still lands on that section.
//
// Kept high level on purpose. The numbers live on /built, where each one has
// its context; this page says how the work is done and who decides.

type Check = {
  call: string;
  why: string;
  where: string;
};

const MODEL: Check[] = [
  {
    call: "Borrow the bar from whoever would know",
    why: "If the team writes the rubric, the model gets marked on our opinions. Examiners and regulators have spent years arguing about what good looks like, so I start from theirs.",
    where: "Tutor: the exam boards' mark schemes. ward: KCSIE. Farewill: the regulator's rules.",
  },
  {
    call: "Mark the conversation, not just the answer",
    why: "A tutor that gets the answer right and hands it over has still failed. So the whole conversation gets marked, and the model doing the marking has to agree with teacher-marked sessions before it runs on its own.",
    where: "Tutor: a judge on every session, against the Socratic spec.",
  },
  {
    call: "Read the transcripts yourself",
    why: "Evals catch what you thought to test. Reading real sessions catches the rest, and the failures that mattered were rarely on anyone's list.",
    where: "Tutor: production sessions sorted into failure modes, and every mark a teacher flagged turned into a test.",
  },
  {
    call: "Attack it before a student does",
    why: "The failure that hurts is rarely a wrong fact. In a tutor it's a student talking the model into the answer. In safeguarding it's a disclosure worded to slip past the filter. So I red-team for those first, with cases written to break the rubric.",
    where: "Tutor: red-teamed against the Socratic spec. ward: a held-out red-team set, all 16 disguised disclosures caught, against one for keywords.",
  },
  {
    call: "Keep one suite you're failing",
    why: "A regression suite should stay green. A second one you mostly fail shows where to go next. If everything passes, you've stopped learning.",
    where: "This site: its agent's suite failed half its cases on the first run, and CI now blocks any change that breaks it.",
  },
];

const REVIEWER: Check[] = [
  {
    call: "Decide which way it's allowed to fail",
    why: "Every model gets something wrong, so the product call is which kind of wrong you design for. In safeguarding that meant catching everything first, then cutting the noise.",
    where: "Tutor and ward: recall first, then precision.",
  },
  {
    call: "Budget the reviewer's attention",
    why: "The right to overrule a model is worth little to someone paged all day. So the false-alarm rate is a product number, and someone owns it.",
    where: "Tutor: conduct flags split from disclosures, so the designated lead is paged for the ones that need them.",
  },
  {
    call: "Put a name on every call",
    why: "Code can check a rule, but it can't own the outcome. Every decision that reaches a person carries their name and a reason.",
    where: "Nursing prototype: a named clinician records each change. Lease prototype: the lawyer decides whether the wording holds.",
  },
];

// Rule 02 carries its own evidence: the running count of facts the checks
// threw out, read from the ledger at build time so it stays current.
const rules = (thrown: number, found: number) => [
  "Nothing sends anything as me. The worst it can do is draft something and hand it to me.",
  found > 0
    ? `Every quote and number is checked against its source before it's written. If the source doesn't back it, it's thrown out: ${thrown.toLocaleString("en-GB")} of ${found.toLocaleString("en-GB")} so far.`
    : "Every quote and number is checked against its source before it's written. If the source doesn't back it, it's thrown out and counted.",
  "A model that reads text from strangers gets no tool that writes, sends or fetches.",
  "My corrections are stored as tests and replayed against the current model every week.",
  "Each job has a pinned model and a daily spend cap. Haiku gates, Sonnet extracts, Opus synthesises.",
];

const SECTIONS = [
  { id: "model", n: "01", label: "The model" },
  { id: "reviewer", n: "02", label: "The reviewer" },
  { id: "agents", n: "03", label: "My own agents" },
];

// The fact checks started on 5 Oct 2026; earlier weeks didn't count them.
const COUNTED_FROM = "2026-10-05";

const basePath = process.env.BASE_PATH || "";

// One sheet of torn paper: a pale fibre rim, then the paper itself, which
// clips whatever is drawn on it.
function Sheet({
  id,
  kind,
  paper,
  seed,
  slopes = [0, 0],
  drawing,
  children,
}: {
  id?: string;
  kind: "open" | "draw" | "notes";
  paper: "legal" | "grid" | "plain";
  seed: number;
  slopes?: [number, number];
  drawing?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const rim = torn(seed, slopes);
  const face = torn(seed, slopes, 5);
  return (
    <section
      id={id}
      className={`sheet sheet-${kind}`}
      data-paper={paper}
      style={
        {
          "--rim-x": rim.across,
          "--rim-y": rim.down,
          "--face-x": face.across,
          "--face-y": face.down,
        } as React.CSSProperties
      }
    >
      <div className="sheet-back" aria-hidden="true">
        <div className="sheet-rim" />
      </div>
      <div className="sheet-face">{drawing}</div>
      {children}
    </section>
  );
}

// Ballpoint drawings (scripts/gen-ink.mjs), each with the red line running
// through it. The outline shows faintly until ThreadSheets hatches it in.
function Ink({ name, alt, first }: { name: string; alt: string; first?: boolean }) {
  return (
    <div className={`ink ink-${name}`} data-ink={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${basePath}/evals/ink-${name}.webp`}
        alt={alt}
        width={1600}
        height={1195}
        loading={first ? "eager" : "lazy"}
        decoding="async"
      />
      <canvas aria-hidden="true" />
    </div>
  );
}

function Tick() {
  return (
    <svg className="note-tick" viewBox="0 0 30 30" aria-hidden="true">
      <path pathLength={1} d="M4 16.5c2.4 2.2 4.3 5 6 8.6C13.6 17 19 9.5 27 4" />
    </svg>
  );
}

function Head({ n, title, lede }: { n: number; title: string; lede?: string }) {
  const s = SECTIONS[n];
  return (
    <header className="note note-head">
      <h2 className="mai-kick">
        {s.n} · {s.label.toLowerCase()}
      </h2>
      <p className="sec-title">{title}</p>
      {lede && <p className="note-lede">{lede}</p>}
    </header>
  );
}

function Checks({ items }: { items: Check[] }) {
  return items.map((c) => (
    <article className="note" data-check="" key={c.call}>
      <Tick />
      <h3>{c.call}</h3>
      <p>{c.why}</p>
      <p className="note-where">{c.where}</p>
    </article>
  ));
}

export default function Evals() {
  const weeks = getLedger().weeks.filter(
    (w) => w.week_of >= COUNTED_FROM && w.ticks !== undefined,
  );
  const sum = (k: keyof LedgerWeek) =>
    weeks.reduce((n, w) => n + (Number(w[k]) || 0), 0);
  const kept = sum("facts_kept");
  const thrown = sum("facts_thrown");

  return (
    <main className={`evals-page ${hand.variable}`}>
      <ThreadSheets>
        <Sheet
          kind="open"
          paper="legal"
          seed={5}
          slopes={[0, 46]}
          drawing={
            <Ink
              name="watch"
              first
              alt="Ballpoint drawing of a timber fire lookout seen from below, one person at the rail with binoculars. A red telephone wire runs through it."
            />
          }
        >
          <header className="sheet-open-text">
            <span className="mai-kick">How I check</span>
            <h1 className="wr-title">
              How I know the AI I ship <span data-thread-start="">works.</span>
            </h1>
            <p className="mai-sub">
              Marked against the exam boards&apos; own standards, attacked before
              a student can, and a named person on every call that matters.
            </p>
            <nav className="built-index" aria-label="On this page">
              {SECTIONS.map((s) => (
                <a key={s.id} href={`#${s.id}`}>
                  <span>{s.n}</span> {s.label}
                </a>
              ))}
            </nav>
          </header>
        </Sheet>

        <Sheet
          id="model"
          kind="draw"
          paper="plain"
          seed={29}
          slopes={[46, -60]}
          drawing={
            <Ink
              name="marking"
              alt="Ballpoint drawing of a teacher's desk from above, a hand marking a tall stack of exam papers. The red line is the ink from the pen."
            />
          }
        >
          <p className="jot jot-model">what got checked?</p>
        </Sheet>
        <Sheet kind="notes" paper="grid" seed={43} slopes={[-60, 38]}>
          <div className="notes" data-notes="">
            <Head n={0} title="Checking the model." />
            <Checks items={MODEL} />
          </div>
        </Sheet>

        <Sheet
          id="reviewer"
          kind="draw"
          paper="legal"
          seed={61}
          slopes={[38, 52]}
          drawing={
            <Ink
              name="lifeguard"
              alt="Ballpoint drawing of a lifeguard on a tall wooden chair, seen from behind, watching swimmers in a lake. The red line is a rope with floats."
            />
          }
        >
          <p className="jot jot-reviewer">who decided?</p>
        </Sheet>
        <Sheet kind="notes" paper="plain" seed={83} slopes={[52, -44]}>
          <div className="notes" data-notes="">
            <Head n={1} title="Checking the person who checks it." />
            <Checks items={REVIEWER} />
          </div>
        </Sheet>

        <Sheet
          id="agents"
          kind="draw"
          paper="grid"
          seed={97}
          slopes={[-44, 50]}
          drawing={
            <Ink
              name="pond"
              alt="Ballpoint drawing of a person crouched under a gnarled tree at the edge of a pond, looking at their own reflection. The red line is a fishing line."
            />
          }
        >
          <p className="jot jot-agents">what got rejected?</p>
        </Sheet>
        <Sheet kind="notes" paper="legal" seed={113} slopes={[50, 0]}>
          <div className="notes" data-notes="">
            <Head
              n={2}
              title="The same checks, on my own agents and on me."
              lede="I run four agents, called Cervo, that keep track of my work. They read my mail and sessions, so they get the strictest rules."
            />
            {rules(thrown, kept + thrown).map((r, i) => (
              <article className="note note-rule" data-check="" key={r}>
                <Tick />
                <h3 className="note-label">rule {String(i + 1).padStart(2, "0")}, in code</h3>
                <p>{r}</p>
              </article>
            ))}
            <article className="note" data-check="" id="me">
              <Tick />
              <span className="note-label">and on me</span>
              <h3>
                <a href="https://elliotjlt.github.io/crux/research.html">crux</a>
              </h3>
              <p>
                I built crux to record the calls I make while a model types: what
                I pushed back on, what I redirected, what I let through. Run on my
                own sessions, the record came out thinner than I&apos;d assumed,
                and thinnest on the moves that are hard to undo.
              </p>
            </article>
            <article className="note" data-check="">
              <Tick />
              <span className="note-label">and on me</span>
              <h3>The weekly note</h3>
              <p>
                Once a week my system writes a short note on how I&apos;ve actually
                been working with AI, drawn from my sessions, and every new session
                starts with it. When a line&apos;s wrong I correct it, and the
                correction is kept.
              </p>
            </article>
          </div>
          <span className="sheet-end" data-thread-end="" aria-hidden="true" />
        </Sheet>
      </ThreadSheets>
    </main>
  );
}
