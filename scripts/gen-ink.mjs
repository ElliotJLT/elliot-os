// Generates the ink drawings on /evals with Gemini image generation: ballpoint
// on white, one per sheet, each with a single red line running through it.
// Not run in the build; run by hand when a drawing changes, then run
// scripts/ink-sheets.py, which turns the white into transparency and traces
// the red line for the thread.
//
//   GEMINI_API_KEY=... node scripts/gen-ink.mjs <outdir> [name ...]
//
// Two takes of each are written, <name>-1.png and <name>-2.png; pick one.

import { mkdir, writeFile } from "node:fs/promises";

const MODEL = "gemini-3-pro-image";
const TAKES = 2;

const STYLE =
  "A virtuoso ballpoint-pen drawing from an architect's sketchbook, scanned on a PURE WHITE background (#ffffff, no paper texture, no shadow, no frame). " +
  "Dense, confident cross-hatching: thousands of fine directional strokes build the darks, with visible scribbled hatching and wobble; near-black, deep navy and bottle-green ballpoint only. " +
  "Dramatic, unexpected viewpoint with strong perspective and big scale. Deliberately unfinished: the focus is worked up to rich dense darks, while the outskirts dissolve into thin construction lines and open white. " +
  "No wash, no watercolour, no flat fills, no grey smudging: pen strokes only. ";

const LINE =
  "Exactly one thing in the whole picture is red: a single unbroken bright-red line, clean and clearly visible, about as thick as a bootlace, which starts at the LEFT edge of the image and leaves at the RIGHT edge, always travelling left to right and never looping back. Nothing else is red, orange, pink or brown. ";

const RULES =
  "No text, letters, numbers, signatures or logos anywhere. People are anonymous, seen from behind or at a distance. Leave clear white margins at the top and bottom.";

export const DRAWINGS = {
  watch:
    "The subject: a tall timber fire-lookout tower seen from a steep low angle, leaning up into the sky, its cross-braced legs receding, one small person at the cabin rail with binoculars, bottle-green pine tops crowding the bottom of the frame. " +
    "The red line is the telephone wire: it sweeps in from the left, passes over the pine tops, is clamped at the cabin's corner, and runs down and out to the right in one long sag.",
  marking:
    "The subject: a teacher's desk seen from high above and at a tilt, a leaning tower of exam papers with ruffled edges, scattered loose sheets, an anglepoise lamp, a mug, and the teacher's hand and navy sleeve gripping a pen as they mark. The writing on the papers is only illegible squiggles. " +
    "The red line is the marking pen's ink: it comes in from the left across the loose sheets, runs under the hand and through the nib, climbs over the edge of the stack of papers and leaves to the right.",
  lifeguard:
    "The subject: a very tall wooden lifeguard chair seen from close behind and below, towering over an open-air lake, the lifeguard seen from behind, seated and leaning forward to watch, a rescue ring hanging from the frame, five tiny swimmers far off in navy-hatched water. " +
    "The red line is a rope: it comes in from the left, is hitched round the chair's leg, and runs out across the water to the right as the swimming-lane rope with small floats.",
  pond:
    "The subject: a person in a navy jumper crouched on the bank of a still pond, seen from above and behind, looking down at their own clear reflection in the water; reeds, a gnarled overhanging tree with bottle-green leaves, concentric ripples drawn as fine rings. " +
    "The red line is a fishing line: it comes in from the left through the branches, passes through the person's hands and dips to the water at the right, leaving at the right edge.",
};

// Long, low drawings that run along the foot of the notes sheets. No red.
const FRIEZE =
  "Composition: a very wide, low frieze. Everything stands on one level ground line near the bottom of the image and runs the full width from the left edge to the right edge; nothing rises above the lower half, and the whole upper half is empty white. Absolutely nothing is red, orange, pink or brown. " +
  "No text, letters, signatures or logos anywhere.";

export const FRIEZES = {
  rule:
    "The subject: an old wooden folding carpenter's rule, enormous and close up, unfolded along the ground in long zigzagging sections with brass hinges and engraved tick marks but no numerals, some sections worked up densely, others only outlined; beside it a pair of brass dividers standing open and a set square leaning. ",
  telephone:
    "The subject: one old black rotary desk telephone whose cradle is EMPTY, the two metal prongs bare with nothing resting on them. Its only handset lies on the table far to the right, joined to the telephone by one long coiled cord stretched low along the table in loops. There is one handset in the whole picture, not two. No cup, no bell. The dial has blank holes with no numerals. ",
  deer:
    "The subject: exactly four deer strung out across long meadow grass, seen side-on: one stag with full antlers standing alert, head up, looking to the right; one grazing; one walking; one looking back over its shoulder. Tall seeding grasses and a few bottle-green ferns along the ground. ",
};

async function generate(name, take, out) {
  const low = name in FRIEZES;
  const prompt = low
    ? STYLE.replace("Dramatic, unexpected viewpoint with strong perspective and big scale. ", "") + FRIEZES[name] + FRIEZE
    : STYLE + DRAWINGS[name] + " " + LINE + RULES;
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: low ? "21:9" : "4:3", imageSize: "2K" } },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${name}: ${res.status} ${JSON.stringify(data.error ?? data).slice(0, 300)}`);
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error(`${name}: no image (${data.candidates?.[0]?.finishReason ?? "unknown"})`);
  await writeFile(`${out}/${name}-${take}.png`, Buffer.from(part.inlineData.data, "base64"));
  console.log(`ok  ${name}-${take}`);
}

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error("usage: node scripts/gen-ink.mjs <outdir> [name ...]");
await mkdir(out, { recursive: true });
const jobs = Object.keys({ ...DRAWINGS, ...FRIEZES })
  .filter((n) => !only.length || only.includes(n))
  .flatMap((n) => Array.from({ length: TAKES }, (_, i) => generate(n, i + 1, out)));
const results = await Promise.allSettled(jobs);
results.forEach((r) => r.status === "rejected" && console.error(`err ${r.reason.message}`));
