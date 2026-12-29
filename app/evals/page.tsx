import { pageMeta } from "@/lib/meta";
import Reveal from "../components/Reveal";
import InkCollage from "../components/InkCollage";
import { underline } from "../components/inkMarks";
import { SMALL, type SheetName, type SmallName } from "@/lib/inkDrawings";
import { torn } from "@/lib/torn";

export const metadata = pageMeta({
  title: "How I check · Elliot Little",
  description:
    "How I test AI products before they ship: the exam boards' own mark schemes, red-teaming before students do, a named person on every call, and what those checks can't tell me.",
  path: "/evals/",
});

// The question: is this product safe enough to ship? The checks on the
// product and on the person reviewing it lead, then what those checks can't
// tell me, then the rules my own agents run under. /loops and /now redirect
// to #agents, and #me still lands on that section.
//
// Kept high level on purpose. The numbers live on /built, where each one has
// its context; this page says how the work is done and who decides.

type Check = {
  call: string;
  why: string;
  where: string;
  /** The words in `why` or `where` the pen goes back to: the evidence. */
  mark?: string;
};

const PRODUCT: Check[] = [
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
    mark: "all 16 disguised disclosures caught",
  },
  {
    call: "Keep one suite you're failing",
    why: "A regression suite should stay green. A second one you mostly fail shows where to go next. If everything passes, you've stopped learning.",
    where: "This site: its agent's suite failed half its cases on the first run, and CI now blocks any change that breaks it.",
    mark: "failed half its cases",
  },
];

const REVIEWER: Check[] = [
  {
    call: "Decide which way it's allowed to fail",
    why: "Every model gets something wrong, so the product call is which kind of wrong you design for. In safeguarding that meant catching everything first, then cutting the noise.",
    where: "Tutor and ward: recall first, then precision.",
    mark: "recall first",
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
    mark: "their name and a reason",
  },
];

const LIMITS: Check[] = [
  {
    call: "Good marks aren't learning",
    why: "Getting past papers right shows the tutor knows the syllabus. It doesn't show that a student knows it any better afterwards, and no eval I can run on the model will tell me.",
    where: "Tutor: usage and marking accuracy measured, grades not.",
    mark: "grades not",
  },
  {
    call: "A perfect score says as much about the test",
    why: "I wrote the disguised disclosures ward was tested on, and one person can only write cases so hard. So when it caught all of them, I took that as the test running out. The next set needs cases labelled by more than one person.",
    where: "ward: 16 disguised disclosures, all synthetic, all caught.",
    mark: "all synthetic",
  },
  {
    call: "The judge shares our blind spots",
    why: "The model that marks conversations is checked against teachers, so whatever the teachers miss, it misses too. It's why I still read transcripts.",
    where: "Tutor: production sessions read and sorted into failure modes.",
  },
];

const RULES = [
  "Nothing sends anything as me. The worst it can do is draft something and hand it to me.",
  "Every quote and number is checked against its source before it's written. If the source doesn't back it, it's thrown out.",
  "A model that reads text from strangers gets no tool that writes, sends or fetches.",
  "My corrections are stored as tests and replayed against the current model every week.",
  "Each job has a pinned model and a daily spend cap.",
];

const SECTIONS = [
  { id: "model", n: "01", label: "The product" },
  { id: "reviewer", n: "02", label: "The reviewer" },
  { id: "limits", n: "03", label: "The limits" },
  { id: "agents", n: "04", label: "My own agents" },
];

const basePath = process.env.BASE_PATH || "";

// The collage: one drawing (lib/inkDrawings.ts) torn into four sheets, so one
// red line can run through all of it. Everything is in heights of the
// collage: `at` and `wide` place the sheet and `cut` tears it.
type Strip = {
  name: SheetName;
  alt: string;
  at: number;
  wide: number;
  cut: Parameters<typeof torn>[1];
  words: string;
};

const STRIPS: Strip[] = [
  {
    name: "watch",
    alt: "Line drawing of a timber fire lookout seen from below, one person at the rail. The red line is a wire clamped along it.",
    at: 0,
    wide: 0.98,
    cut: { left: [0, 0.03], right: [1, 0.76], top: [0.03, 0], bottom: [0.97, 1] },
    words: "what got checked,",
  },
  {
    name: "marking",
    alt: "Line drawing of a desk with a lamp, one paper in the light and a tall pile beside it. The red line marks the paper, then runs along the one sheet that got pulled out of the pile.",
    at: 0.7,
    wide: 0.98,
    cut: { left: [0.24, 0], right: [0.86, 1], top: [0, 0.02], bottom: [1, 0.96] },
    words: "what got rejected,",
  },
  {
    name: "lifeguard",
    alt: "Line drawing of a lifeguard on a tall chair, looking out over water with two people swimming. The red line is tied to the chair and becomes the lane rope.",
    at: 1.47,
    wide: 1,
    cut: { left: [0, 0.14], right: [1, 0.82], top: [0.04, 0], bottom: [0.98, 1] },
    words: "and who",
  },
  {
    name: "pond",
    alt: "Line drawing of a person sitting on a bank with a fishing rod, above their own reflection. The red line is the fishing line, and the ring it makes on the water.",
    at: 2.19,
    wide: 1.06,
    cut: { left: [0.22, 0], right: [1, 0.97], top: [0, 0.05], bottom: [1, 0.95] },
    words: "decided?",
  },
];

const inHeights = (n: number) => `calc(var(--h) * ${n})`;

function Collage() {
  const last = STRIPS[STRIPS.length - 1];
  return (
    <div className="collage" data-collage="">
      <div className="collage-stage" data-stage="">
        <div className="collage-track" data-track="" style={{ width: inHeights(last.at + last.wide) }}>
          {STRIPS.map((s, i) => (
            <div
              key={s.name}
              className={`strip strip-${s.name}`}
              style={
                {
                  left: inHeights(s.at),
                  width: inHeights(s.wide),
                  "--rim": torn(17 + i * 24, s.cut),
                  "--face": torn(17 + i * 24, s.cut, 1.6),
                } as React.CSSProperties
              }
            >
              <div className="strip-rim" />
              <div className="strip-face">
                <div className="ink" data-ink={s.name} role="img" aria-label={s.alt}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${basePath}/evals/${s.name}.svg`} alt="" loading="lazy" decoding="async" />
                  <canvas aria-hidden="true" />
                </div>
              </div>
              <span className="jot">{s.words}</span>
            </div>
          ))}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="collage-line" src={`${basePath}/evals/line.svg`} alt="" loading="lazy" decoding="async" />
        </div>
        <canvas className="collage-pen" data-pen="" aria-hidden="true" />
      </div>
    </div>
  );
}

// A pen mark laid over the words it belongs to, stretched to fit them. As a
// background on the words' own span, so translating the page can't lose it.
const PEN = "#c8273c"; // --pen; a background image can't read a token
const UNDER = underline({ left: 6, right: 194, top: 0, bottom: 34 });
const markImage = (d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${PEN}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`,
  )}")`;

function Marked({ text, mark }: { text: string; mark?: string }) {
  const at = mark ? text.indexOf(mark) : -1;
  if (!mark || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="pen-mark" style={{ "--mark": markImage(UNDER) } as React.CSSProperties}>
        {mark}
      </span>
      {text.slice(at + mark.length)}
    </>
  );
}

// Low drawings standing on the rule that opens a section's list.
function Standing({ names }: { names: SmallName[] }) {
  return (
    <div className="standing" aria-hidden="true">
      {names.map((name) => (
        <div key={name} className="ink" data-ink={name} style={{ aspectRatio: SMALL[name].wide, "--wide": SMALL[name].wide } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${basePath}/evals/${name}.svg`} alt="" loading="lazy" decoding="async" />
          <canvas />
        </div>
      ))}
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

// The limits aren't passed, so the pen queries them instead of ticking.
function Query() {
  return (
    <svg className="note-tick" viewBox="0 0 30 30" aria-hidden="true">
      <path pathLength={1} d="M8 9.5C8.4 4.4 13 2.6 17 3.8c4.6 1.4 5.2 6.4 2 9.4-2.6 2.4-4.6 3.6-4.7 7.6M14 26.2l.5.5" />
    </svg>
  );
}

function Section({
  n,
  title,
  lede,
  standing,
  children,
}: {
  n: number;
  title: string;
  lede?: string;
  standing: SmallName[];
  children: React.ReactNode;
}) {
  const s = SECTIONS[n];
  return (
    <section id={s.id} className="checks" data-first={n ? undefined : ""}>
      <h2 className="mai-kick">
        {s.n} · {s.label.toLowerCase()}
      </h2>
      <p className="sec-title">{title}</p>
      {lede && <p className="checks-lede">{lede}</p>}
      <Standing names={standing} />
      <ol>{children}</ol>
    </section>
  );
}

function Checks({ items, open }: { items: Check[]; open?: boolean }) {
  return items.map((c) => (
    <li data-check="" key={c.call}>
      {open ? <Query /> : <Tick />}
      <h3>{c.call}</h3>
      <p>
        <Marked text={c.why} mark={c.mark} />
      </p>
      <p className="note-where">
        <Marked text={c.where} mark={c.mark} />
      </p>
    </li>
  ));
}

export default function Evals() {
  return (
    <main>
      <div className="mai">
        <Reveal immediate>
          <header className="wr-head">
            <span className="mai-kick rv-settle">How I check</span>
            <h1 className="wr-title rv-settle">How I decide an AI product is safe enough to ship.</h1>
            <p className="mai-sub rv-settle" style={{ marginInline: 0 }}>
              Someone&apos;s already tested the model, but not inside a tutor a
              sixteen-year-old uses alone at 11pm. So I test the product.
            </p>
            <nav className="built-index rv-settle" aria-label="On this page">
              {SECTIONS.map((s) => (
                <a key={s.id} href={`#${s.id}`}>
                  <span>{s.n}</span> {s.label}
                </a>
              ))}
            </nav>
          </header>
        </Reveal>
      </div>

      <InkCollage>
        <Collage />
        <div className="mai">
          <Section n={0} title="Checking the product." standing={["rule"]}>
            <Checks items={PRODUCT} />
          </Section>
          <Section n={1} title="Checking the person who checks it." standing={["telephone"]}>
            <Checks items={REVIEWER} />
          </Section>
          {/* A ruler that stops being sure of itself. */}
          <Section n={2} title="What the checks can't tell me." standing={["unfinished"]}>
            <Checks items={LIMITS} open />
          </Section>
          <div id="me" style={{ scrollMarginTop: 22 }} />
          {/* Four deer for the four agents: a cervo is a deer. */}
          <Section
            n={3}
            title="The same checks, on my own agents."
            lede="I run four agents, called Cervo, that keep track of my work. They read my mail and sessions, so they get the strictest rules."
            standing={["deer-1", "deer-2", "deer-3", "deer-4"]}
          >
            {RULES.map((r, i) => (
              <li data-check="" key={r}>
                <Tick />
                <h3 className="note-label">rule {String(i + 1).padStart(2, "0")}, in code</h3>
                <p>{r}</p>
              </li>
            ))}
          </Section>
          <span className="line-end" data-end="" aria-hidden="true" />
        </div>
      </InkCollage>
    </main>
  );
}
