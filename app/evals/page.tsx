import { pageMeta } from "@/lib/meta";
import Reveal from "../components/Reveal";
import InkCollage from "../components/InkCollage";
import { ART, WIDE } from "@/lib/evalsArt";
import { query, tick, under } from "@/lib/pen";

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

// The collage: four of Whistler's etchings of ships and the Thames, printed on
// torn sheets (scripts/evals-art.py), with one red line along the ropes and
// rails in them. The question under the site's three themes runs across it.
const SHEETS = [
  {
    name: "liverpool",
    alt: "Etching of a ship's deck under huge rigging, with men bent over the cargo. The red line is a rope up to the yard and along it.",
    words: ["what got", "checked,"],
  },
  {
    name: "battersea",
    alt: "Etching of Old Battersea Bridge, high timber piers with people crossing and a sail passing under. The red line runs along the handrail.",
    words: ["what got rejected,"],
  },
  {
    name: "hurlingham",
    alt: "Etching of two barges with dark sails, moored on a still river. The red line comes down a mast and along the deck.",
    words: ["and who"],
  },
  {
    name: "pool",
    alt: "Etching of a boatman among barges in the Pool of London, looking straight out. The red line passes through his hand and out along his oar.",
    words: ["decided?"],
  },
];

const inHeights = (n: number) => `calc(var(--h) * ${n})`;

/** A drawing: the finished image, and the canvas its ink arrives on. */
function Ink({ name, alt }: { name: string; alt?: string }) {
  return (
    <div className="ink" data-ink={name} role={alt ? "img" : undefined} aria-label={alt} style={{ aspectRatio: ART[name].aspect }}>
      <picture>
        <source media="(max-width: 700px)" srcSet={`${basePath}/evals/${name}-small.webp`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${basePath}/evals/${name}.webp`} alt="" loading="lazy" decoding="async" />
      </picture>
      <canvas aria-hidden="true" />
    </div>
  );
}

function Collage() {
  return (
    <div className="collage" data-collage="">
      <div className="collage-stage" data-stage="">
        <div className="collage-track" data-track="" style={{ width: inHeights(WIDE) }}>
          {SHEETS.map((s) => (
            <div
              key={s.name}
              className={`strip strip-${s.name}`}
              style={{ left: inHeights(ART[s.name].at!), width: inHeights(ART[s.name].wide!) }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="strip-paper" src={`${basePath}/evals/${s.name}-paper.webp`} alt="" decoding="async" />
              <Ink name={s.name} alt={s.alt} />
              <span className="jot">
                {s.words.map((w) => (
                  <span key={w}>{w} </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <canvas className="collage-pen" data-pen="" aria-hidden="true" />
      </div>
    </div>
  );
}

// A pen mark laid over the words it belongs to, stretched to fit them. As a
// background on the words' own span, so translating the page can't lose it.
const PEN = "#c8273c"; // --pen; a background image can't read a token
const markImage = (d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="${d}" fill="${PEN}"/></svg>`,
  )}")`;

function Marked({ text, mark }: { text: string; mark?: string }) {
  const at = mark ? text.indexOf(mark) : -1;
  if (!mark || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="pen-mark" style={{ "--mark": markImage(under(mark.length)) } as React.CSSProperties}>
        {mark}
      </span>
      {text.slice(at + mark.length)}
    </>
  );
}

// A drawing standing on the rule that opens a section's list.
function Standing({ name }: { name: string }) {
  return (
    <div className={`standing standing-${name}`} aria-hidden="true">
      <Ink name={name} />
    </div>
  );
}

function Tick({ n }: { n: number }) {
  return (
    <svg className="note-tick" viewBox="0 0 30 30" aria-hidden="true">
      <path d={tick(n)} />
    </svg>
  );
}

// The limits aren't passed, so the pen queries them instead of ticking.
function Query({ n }: { n: number }) {
  return (
    <svg className="note-tick" viewBox="0 0 30 30" aria-hidden="true">
      <path d={query(n)} />
    </svg>
  );
}

// The foot of the page: the river again, at night, on a sheet that runs into
// the footer. The red line comes down off the margin and finishes here.
function Foot() {
  const at = (f: string) => ({ backgroundImage: `url(${basePath}/evals/westminster-${f}.webp)` });
  return (
    <div className="foot-sheet" data-foot="">
      <div className="foot-rim" style={at("rim")} />
      <div
        className="foot-face"
        style={{ "--tear": `url(${basePath}/evals/westminster-mask.webp)` } as React.CSSProperties}
      />
      <Ink
        name="westminster"
        alt="Etching of the Thames at Westminster: two riders fording the river, a crane, the Houses of Parliament and the old bridge. The red line comes down the crane's rope, over the roofs and along the bridge, and ends as a tick."
      />
      <p className="foot-credit">
        Drawings: James McNeill Whistler, 1859 to 1887, from the{" "}
        <a href="https://clevelandart.org/art/1966.82">Cleveland Museum of Art</a>.
      </p>
    </div>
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
  standing: string;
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
      <Standing name={standing} />
      <ol>{children}</ol>
    </section>
  );
}

function Checks({ items, open }: { items: Check[]; open?: boolean }) {
  return items.map((c, i) => (
    <li data-check="" key={c.call}>
      {open ? <Query n={i + 3} /> : <Tick n={c.call.length} />}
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
          <Section n={0} title="Checking the product." standing="price">
            <Checks items={PRODUCT} />
          </Section>
          <Section n={1} title="Checking the person who checks it." standing="study">
            <Checks items={REVIEWER} />
          </Section>
          {/* Somebody walking into weather. */}
          <Section n={2} title="What the checks can't tell me." standing="storm">
            <Checks items={LIMITS} open />
          </Section>
          <div id="me" style={{ scrollMarginTop: 22 }} />
          {/* A small fleet for a small fleet. */}
          <Section
            n={3}
            title="The same checks, on my own agents."
            lede="I run four agents, called Cervo, that keep track of my work. They read my mail and sessions, so they get the strictest rules."
            standing="tilbury"
          >
            {RULES.map((r, i) => (
              <li data-check="" key={r}>
                <Tick n={i + 40} />
                <h3 className="note-label">rule {String(i + 1).padStart(2, "0")}, in code</h3>
                <p>{r}</p>
              </li>
            ))}
          </Section>
        </div>
        <Foot />
      </InkCollage>
    </main>
  );
}
