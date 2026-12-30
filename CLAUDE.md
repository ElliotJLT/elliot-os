# elliot-os

Elliot's personal site, run like a product. Next.js static export to GitHub
Pages, plain CSS, no analytics. Live: https://elliotjlt.github.io/elliot-os/

## Commands

```bash
npm run dev            # local, served from /
npm run build          # static export to out/ (prebuild fetches Medium media)
npm run eval:check     # golden set over both agents; gates CI on scripts/ and evals/
npm run design:check   # type and colour against the design system; gates CI on CSS
npx tsc --noEmit       # typecheck
```

## Themes: the rule for all copy

Three themes run through the site, defined once in `lib/themes.ts`:

1. Shipping AI to people who can't afford it to be wrong
2. Product leadership while building
3. Working with agents

The question underneath all three: what got checked, what got rejected,
and who decided?

- Every nav row, section heading, /writing group, card blurb and home
  section ties to one theme, and its eyebrow names that theme.
- A label says what Elliot did, not which category it sits in. "Shipped AI
  to students and families", not "In production".
- Two readers must find their equivalent in under a minute: a
  founding-stage hirer, and a government fellowship reader looking for
  background, what was built and for whom, how it was validated, and the
  team. First person, plain, no hero lines.

## Design system

One set of roles, used the same way on every page. Check new UI against it
before shipping.

- Type. Display serif (Instrument Serif, `--display`) for headlines and
  numbers, always sentence case, never all caps or italic for emphasis.
  Grotesque (Archivo, `--sans`) for running text. Serif (Newsreader,
  `--serif`) for standfirsts and summaries. Mono (`--mono`) only for
  kickers, labels and links, in small caps-tracked uppercase.
- Sizes. Headings and the lead use the role tokens in `:root`
  (`--fs-display`, `--fs-h1` to `--fs-h4`, `--fs-lead`); everything else
  sits on 11 12 13 14 15 16 17 20 24 32px, no half pixels. Mono labels are
  11px tracked 0.12em, mono links and pills 12px. Line heights: 1.05
  display, 1.12 headings, 1.25 tight UI, 1.4 small text, 1.55 reading.
  Pick from these; don't add a new size for one element.
- Section pattern: claret mono kicker (`--kick`), display headline in the
  `.sec-title` size, muted standfirst, then the content.
- Colour. Only the tokens in `:root`: stone paper, ink, bottle green
  `#22543a`, ochre `#d4b46c`, butter `#f3df98`, claret `#8e2f4f`, navy
  `#1b3a6c`, terracotta `#9c4011`. Small labels in terracotta (`--label`),
  hand-drawn marks in `--c1`. No new hues.
- Marks. Pen marks come from `app/components/inkMarks.ts`, drawn in with
  one stroke-dashoffset. Don't hand-draw new ones in SVG.
- Rules, not boxes: hairlines (`--rule`, `--line-2`) separate things; a card
  only when the box means something.
- Panels. The one card, after Stripe's and x.ai's: `.panel`, or the shared
  surface `--panel` + `--lift`. Paper on a 1px hairline ring, no shadow,
  `--r-card` corners, `--pad-panel` inside (32px, 24px under 720, 20px
  under 560), `--gap-panel` (16px) between panels. Text sits top-left;
  images, quotes and stages inside take the same inset and `--r-inner`.
  A panel holds one thing that stands on its own: a story, a role, an
  article thread, a system. Never a panel in a panel, never a box round a
  grid of panels, never a panel for illustrated prose (/evals uses ruled
  lists)
  or a page head. Hover on a linked panel lifts it; nothing else moves.
- Etchings (/evals only). The page is the site's own: header, column, ruled
  lists. Set into it are four torn sheets in ochre, paper, pale green and
  butter, printed with real etchings by James McNeill Whistler (public
  domain, Cleveland Museum of Art, credited at the foot of the page). Real
  drawings only: nothing generated, nothing drawn in code, no strokes added
  or redrawn. Ink is printed in ink, navy or bottle green. A drawing breaks
  up into bare paper; it never stops at a straight edge.
  One red line (`--pen`, used nowhere else) runs through all four, always
  along something he drew: a halyard and a yard, the bridge's handrail, a
  mast and a deck, the boatman's oar. It then leaves the paper, runs down the
  margin and ticks each check, and comes down a crane's rope into a last
  drawing: Westminster at night, in pale ink on a sheet that's torn along the
  top and is the footer's own colour, so the page ends in one piece. There it
  follows the roofs and the bridge and finishes as the last tick. The collage holds still for the scroll and the
  ink spreads out from the line along the etched lines as it passes; reduced
  motion gets it finished, to scroll sideways. The ink must never outrun the
  line: seeing it drawn is the point.
  Every red mark is made by `lib/pen.ts`: a filled shape that swells on the
  downstroke and thins on the flick, seeded so no two ticks match. Don't use
  an even SVG stroke for one.
  The pen also goes back over evidence, one short phrase per check at most
  (`mark` in the page's data): underline a result, never a heading. The
  limits get a query mark instead of a tick, because nothing there has
  passed. Each section has one more Whistler standing on the rule that opens
  its list (white in dark mode): the works on the river, someone reading,
  someone walking into a storm for the limits, a small fleet for the agents.
  The question under the themes is set once across the sheets, in the display
  serif, on blank paper. `scripts/evals-art.py` makes all of it from the
  museum's scans (`public/evals/`, `lib/evalsArt.ts`), and
  `app/components/InkCollage.tsx` brings the ink up.
- Stages. Media inside a panel sits on `.stage`: a landscape painted from
  the palette, the story's cover blurred into it (`--stage-art`), and film
  grain over both. The product goes on top, crisp, low on the stage and
  running off its bottom edge.
- Corners. Five tokens, nothing else: `--r` (2px: code, bars, hairline
  bits), `--r-tight` (8px: rows and tooltips inside a menu), `--r-inner`
  (14px: anything set inside a card, including a card in a card, images,
  logo tiles, popovers), `--r-card` (26px: the panel itself), `--r-pill`
  (every button, chip and tag). Circles are 50%. `design:check` fails on
  any other radius.
- Buttons are pills, two sizes. The CTA is `.pill` (mono 13px, 13px 22px).
  Every smaller pill is mono 12px, tracking 0.04em, sentence case, padding
  8px 14px, or 8px 14px 8px 12px when it leads with a glyph (▶ ← ×). Filled
  pills use `--cta-bg`/`--cta-fg`; outlined ones `--paper` with a `--line`
  border. Close is always "Close ×". Never uppercase a pill: uppercase mono
  is for labels, not things you press.
- Media panels share one anatomy (the podcast and every /writing thread):
  panel, 16:9 image left at 1.15fr, mono kicker, display headline, serif
  standfirst, mono link, then a `--label` mono row label over ruled rows.
- Discs (/built). Each story is a disc printed in two palette colours, or
  a cover made by `scripts/gen-covers.mjs` (Gemini) in the visual language
  of a classic album from Elliot's own listening, credited on the open
  story. Covers never copy the original, carry no text and no real people.
  The disc shows the headline number with what it counts (on a cover, as a
  round shop sticker). Discs float, tilt to the pointer, spin when dragged,
  and never spin on scroll. Every story reads problem, what we explored,
  outcome, on one panel, and fits one screen when opened. A story with a
  recording or app screens shows them on a stage under the problem; that
  stage replaces the old play pill; a tap on the disc still plays. The stories live in
  `app/components/work.ts`; the numbers there are Elliot's.

## Layout rules

- One column, top to bottom: kicker, headline, standfirst under it, then
  the body. Never put a standfirst or a paragraph beside a headline, and
  never run body prose in two columns. A short column beside a long one
  leaves a void, and the reader's eye lands on the wrong side.
- Look at the space before writing into it. Outside a card, a section is
  one kicker, one standfirst of at most two lines at desktop width, then
  cards, a grid, a table or a list. No stacked paragraphs of prose on a
  page: if it needs three paragraphs it needs a card or a cut. Condense
  first, then add. /writing is the reference shape.
- Prose has no max-width. The container and the card padding set the line
  length. Do not add per-element caps; a paragraph that turns back early
  beside a full-width list reads as a mistake.
- Nav dropdown rows, intros and feature copy are one line each.
- The nav menu is state-driven: hover opens with a grace period, Escape or
  an outside click closes, and clicking the trigger navigates to the page.
  Do not go back to pure `:hover`.

## Rules that are easy to break

- New pages and components use the design system above, not their own
  values. `npm run design:check` fails on any font size, line height,
  letter-spacing, weight or hex colour outside it, and CI runs it on every
  change to the CSS. If something genuinely needs an exception (a display
  numeral, disc art), add `/* design-ok: why */` on that line; never widen
  the scale or the colour list in the script to make a check pass.

- `content/now.md` has two authors. The block between `agent:begin` and
  `agent:end` belongs to `scripts/agent-now.mjs`; never hand-edit it. The
  hand-written half below it is served by the MCP server's `get_now` and
  is not rendered on any page right now.
- `data/spend.json` and `data/loops.json` are written by the agents in CI.
  Edit `loops.json` prose by hand if needed, but leave `runs`, `last_run`
  and `spend_usd` to the scripts.
- The shipping digest and positioning review keep their decision logic in
  `scripts/lib/`. If you change behaviour there, bump `IMPL_VERSION` in the
  module and run `npm run eval:record` in the same commit, or CI fails.
- Public claims on the site (roles, outcomes, programme placements) are
  Elliot's. Do not soften, inflate, or reword numbers without asking.
- `lib/github.ts` and `mcp/server.mjs` each carry a featured-repo list.
  Keep them in sync, and check a repo exists before adding it.
- The site is translated in the browser (lib/i18n.ts, the globe in the
  nav) from `public/i18n/{fr,es,zh}.json`. After changing copy, run
  `npm run build && npm run i18n` (needs ANTHROPIC_API_KEY; only new
  strings are sent, so it costs pennies). Untranslated strings show in
  English, so nothing breaks if you forget, it just goes half-translated.
  Hand edits to the JSON are kept on later runs. Mark anything that must
  never be translated with `data-i18n-skip`.
- Main has no branch protection and the agent pushes to it daily. Rebase
  onto `origin/main` before merging anything that touches `content/now.md`
  or `data/*.json`.

## Layout

- `app/` routes: `/`, `/built`, `/writing`, `/evals` (how I check: the
  product, the reviewer, the limits, then my own agents). `/loops`, `/now` and `/next` are
  static redirects in `public/` to `/evals#agents`
- `app/components/work.ts` every story on /built, read by `DiscGallery.tsx`
- `lib/` build-time readers (GitHub API, content, loops, evals)
- `scripts/` the two agents plus `fetch-media.mjs`; `evals/` their cases
- `mcp/` zero-dependency MCP server over stdio exposing the site's data
- `public/llms.txt` the machine-readable profile agents read first
- `i18n/source.json` every string the site renders (from
  `scripts/i18n-collect.mjs`); `public/i18n/` the translations;
  `docs/intro-scripts.md` the spoken intros, wired up in `lib/intros.ts`
