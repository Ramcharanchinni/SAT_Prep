# Classic SAT Prep

A practice site for the paper-and-pencil SAT: long passages with numbered lines, four timed sections, and a score out of 1600. It is a separate site from SAT Ascend, which lives in [../app/](../app/) and covers the digital SAT. The two share this repository and nothing else.

Every passage and question is original, written for this site in the style of the test.

> SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this site.

## What it does

| Page | What is there |
| --- | --- |
| **Home** | What the paper-format SAT is (Evidence-Based Reading and Writing, then Math; 3 hours; 400–1600), and three ways to start: *Take Full Practice Test*, *Section Drills*, *Score Calculator*. A test in progress can be resumed from here. |
| **The test** | A top bar with the section's name, a countdown that can be hidden, *Pause Test* and *Submit Section*. Below it, the passage on the left and the questions on the right. On a narrow screen the passage sits above the questions. |
| **Section Drills** | One section by itself, against its own clock. Math has a toggle between *No-Calculator* and *Calculator Permitted*. |
| **Score Calculator** | Type in raw scores out of 52 (Reading), 44 (Writing and Language) and 58 (Math) and see the two section scores and the total. |
| **Results** | Scaled scores for a full test, raw scores for a drill, and every question with your answer, the correct answer and a step-by-step explanation. Past scores are listed underneath. |

In the test itself:

- **Reading passages are set in fixed lines**, with a number every five lines, as in a printed booklet. The lines a question points at are marked in the margin.
- **Writing and Language passages** carry numbered, underlined portions, and the one the current question asks about is highlighted.
- **Each question** has four choices with answer-sheet bubbles (real radio buttons), a *Flag for Review* bookmark, and a *Strike-through* tool for crossing out choices you have ruled out.
- **Math** is typeset with KaTeX. Grid-in questions have four answer boxes that take digits, a decimal point or a fraction bar.
- **When a section's time runs out** it is submitted as it stands, as in the test room.

The site comes with one test, the **Mini Diagnostic**: one Reading passage with five line-referenced questions, one Writing and Language passage with five questions, three no-calculator multiple-choice Math questions and two calculator grid-ins. *Take Full Practice Test* runs all four of its sections in order, in about 22 minutes.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```sh
cd classic
npm ci
npm run dev
```

Open the address it prints, normally `http://127.0.0.1:5173`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload. |
| `npm test` | Unit tests and render tests (Vitest). |
| `npm run typecheck` | TypeScript in strict mode, no output files. |
| `npm run build` | Type-check, then write the production site to `classic/dist`. |
| `npm run preview` | Serve the production build locally. |

`dist` is a folder of static files. Upload it to any static host; it works from any path.

## There is no server

Everything the site remembers is kept in the visitor's own browser, in `localStorage`:

| Key | Holds |
| --- | --- |
| `classic-sat:session` | The test in progress: the section and question you are on, your answers, flags, crossed-out choices, and the time left. Removed when the test is finished or abandoned. |
| `classic-sat:history` | Past scores, newest first, up to 50. Each keeps its answers so the review can be shown again. |

Nothing is sent anywhere, and the page loads nothing from other sites: the fonts and the maths typesetter are bundled.

A test that was running when the page closed comes back **paused**, with the clock where it stopped. Nothing is lost to a refresh, and no time passes while the page is shut.

## How it is built

React 19, TypeScript, Vite, Tailwind CSS 4, Lucide icons and KaTeX.

```
classic/
├── src/
│   ├── lib/                Rules as pure functions, with no React in them
│   │   ├── types.ts        The shape of a test
│   │   ├── passage.ts      Sets a passage in fixed lines; turns "these words" into "lines 12–14"
│   │   ├── gridin.ts       What the four answer boxes accept, and when an answer is right
│   │   ├── scoring.ts      Raw scores to the 1600 scale
│   │   ├── session.ts      A sitting: answering, flagging, crossing out, the clock, handing in, marking
│   │   └── storage.ts      Reading and writing localStorage safely
│   ├── data/diagnostic.ts  The Mini Diagnostic
│   ├── components/         Passage view, answer boxes, maths, page frame
│   ├── pages/              Landing, Test, Drills, Calculator, Results
│   ├── App.tsx             A small hash router and the two saved values
│   └── index.css           Tailwind, the colour and font tokens, fonts and KaTeX styles
└── tests/                  One file per module in lib, the sample test's integrity, and a render test of every page
```

### The look

Off-white paper `#FAF9F6`, charcoal text `#1F2937`, navy `#1E3A8A` for anything you can press, slate `#CBD5E1` for rules and borders. Passages are set in Merriweather, a serif face, as they are in print. Controls, timers and question text are in Inter. The tokens are defined once, in the `@theme` block of [src/index.css](src/index.css).

One thing to know when adding a colour: do not name it after a Tailwind keyword. A colour called `right` turns `text-right`, which means "align right", into a text colour. That is why the marking colours are called `good` and `bad`.

### Line numbers that mean something

A printed passage has the same line breaks for everyone, which is what lets a question say "in line 23". A web page normally re-wraps text to fit the screen, and then line 23 would hold different words on a phone.

So a Reading passage is broken into lines once, by character count (40 per line, see `LINE_WIDTH` in [src/lib/passage.ts](src/lib/passage.ts)), and those lines are the same on every screen. Forty characters fits a phone and reads like a booklet column on a desktop.

Line references are never typed by hand. A question names the words it means, and the numbers are looked up:

```ts
prompt: 'As used in {{lines:account}}, “account” most nearly means',
refs: { account: 'its own account of the hour' },
```

`{{lines:account}}` becomes "lines 5–6". If the passage is edited, the numbers follow. A test fails if a reference points at words that are missing from the passage or appear in it twice.

### Scoring

| Raw score | Becomes |
| --- | --- |
| Reading, 0–52 correct | A test score, 10–40 |
| Writing and Language, 0–44 correct | A test score, 10–40 |
| The two test scores, added and multiplied by 10 | Evidence-Based Reading and Writing, 200–800 |
| Math, 0–58 correct, both parts together | Math, 200–800 |
| The two section scores, added | Total, 400–1600 |

**The scaled scores are estimates.** Every real test has its own conversion table, set so that a slightly harder test is not marked more harshly. The curves in [src/lib/scoring.ts](src/lib/scoring.ts) are this site's own typical curve. They have the shape of published tables without copying any one of them, so a real table could differ by a few tens of points.

The Mini Diagnostic adds a second approximation. It has 15 questions and a real test has 154, so its raw scores are first stretched to full length: 4 right out of 5 in Reading is treated as about 42 out of 52. Each answer therefore moves the result a long way, and the report says so.

Drills show raw scores only.

### Grid-in answers

The four boxes behave like the paper grid. They accept digits, one decimal point or one fraction bar, and they cannot record a negative number. An answer is right if it has the same value as any accepted form, so `9/4` and `2.25` are both marked right.

Empty boxes are ignored, which means a mixed number cannot be entered: `2 1/4` is read as `21/4`. The real grid has the same limit.

## Adding a test

A test is data. Copy [src/data/diagnostic.ts](src/data/diagnostic.ts), change it, and add the new test to `TESTS` at the bottom of that file.

- **Passages** are a list of paragraphs. Set `numbered: true` for a Reading passage.
- **Underlined portions** in a Writing passage are written `[[3|its soil]]`, where 3 is the question number.
- **Maths** goes between `\(` and `\)`, in LaTeX. In a TypeScript string, write each backslash twice.
- **Line references** use `{{lines:key}}`, or `{{Lines:key}}` at the start of a sentence, with the words listed under `refs`.
- **Explanations** are a list of steps.

Run `npm test`. It checks that the sections are in order, that every line reference resolves, that every grid-in answer can actually be entered, that ids are unique, and that the Reading passage is 500 to 750 words long.

The front page and the drills currently offer the first test in `TESTS`. Offering a choice between several is the next thing to build once there is a second one.

## Checks

- `npm test`: 57 tests covering line layout and references, the scoring curves, the answer boxes, every rule of a sitting, storage, the sample test's integrity, and a render of every page.
- The built site was also driven in headless Chrome on 2026-11-29: 27 checks, including that a refresh keeps answers, flags and crossed-out choices and resumes the clock where it stopped; that the clock follows real time; that a perfect paper reports 1600; that the panes stack on a phone; and that no request leaves the site. That script is not part of the repository.

## Licences

The site's own code and content are under the repository's [MIT licence](../LICENSE). It bundles:

| Package | Licence |
| --- | --- |
| React, Tailwind CSS, KaTeX | MIT |
| Lucide icons | ISC |
| Merriweather and Inter fonts, through Fontsource | SIL Open Font License 1.1 |
