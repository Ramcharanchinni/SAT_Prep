# Writing content for SAT Ascend

This guide is for anyone adding lessons or questions. It explains how the course is organised, where each kind of content lives, the rules the automated tests enforce, and how to publish new questions as a content pack without releasing a new version of the app.

You do not need to understand the rest of the code to follow it. For how content is loaded while the app runs, see [ARCHITECTURE.md](ARCHITECTURE.md#4-content-delivery).

## Contents

1. [How the course is organised](#1-how-the-course-is-organised)
2. [Two ways to add questions](#2-two-ways-to-add-questions)
3. [Anatomy of a question](#3-anatomy-of-a-question)
4. [Writing rules](#4-writing-rules)
5. [Publishing a content pack](#5-publishing-a-content-pack)
6. [Adding a built-in question](#6-adding-a-built-in-question)
7. [Adding a skill and its lesson](#7-adding-a-skill-and-its-lesson)
8. [Checklist before you commit](#8-checklist-before-you-commit)

## 1. How the course is organised

```
Section            Math, or Reading & Writing
└── Domain         a subject area, e.g. Algebra (8 in total)
    └── Skill      one teachable topic, e.g. Systems of Linear Equations (27 in total)
        ├── Lesson     one per skill, taught in six steps
        └── Questions  at least three per skill, each at a difficulty from 1 to 5
```

Separately, every skill belongs to one of five **stages**, which set the order in which skills unlock. A skill can list **prerequisites**: skills from earlier stages that should be practised first.

Everything is defined in [app/src/content/](../app/src/content/):

| File | Holds |
| --- | --- |
| [curriculum.ts](../app/src/content/curriculum.ts) | The stages, the domains with their exam weights, and every skill with its lesson. |
| [questions-math.ts](../app/src/content/questions-math.ts) | Built-in Math questions. |
| [questions-rw.ts](../app/src/content/questions-rw.ts) | Built-in Reading & Writing questions, with their passages. |
| [questions-math-2.ts](../app/src/content/questions-math-2.ts), [questions-rw-2.ts](../app/src/content/questions-rw-2.ts) | The second set of built-in questions: the hard tier, with ids that start `h-`. |
| [index.ts](../app/src/content/index.ts) | Combines the two question files into the question bank. No content of its own. |

The skills and their ids, which you will need when writing questions:

| Stage | Math | Reading & Writing |
| --- | --- | --- |
| 1 | `m-lin-eq` Linear Equations in One Variable · `m-ratios` Ratios, Rates, Proportions & Percents · `m-geo-basics` Lines, Angles & Triangles | `rw-words` Words in Context · `rw-central` Central Ideas & Details · `rw-boundaries` Sentence Boundaries & Punctuation |
| 2 | `m-lin-func` Linear Functions & Graphs · `m-expressions` Equivalent Expressions & Exponents · `m-stats` Mean, Median & Spread · `m-area-volume` Area & Volume | `rw-structure` Text Structure & Purpose · `rw-form` Agreement, Verb Tense & Form · `rw-transitions` Transitions |
| 3 | `m-systems` Systems of Linear Equations · `m-inequalities` Linear Inequalities & Modeling · `m-quadratics` Quadratic Equations & Functions · `m-probability` Probability & Two-Way Tables | `rw-evidence` Command of Evidence · `rw-inferences` Inferences |
| 4 | `m-exponential` Exponential Growth & Decay · `m-right-tri` Right Triangles & Trigonometry · `m-scatter` Scatterplots, Models & Study Design | `rw-cross-text` Cross-Text Connections · `rw-synthesis` Rhetorical Synthesis (Notes) |
| 5 | `m-nonlinear` Nonlinear Functions & Transformations · `m-circles` Circles: Equations, Arcs & Radians | `rw-punct-adv` Advanced Punctuation & Modifiers |

## 2. Two ways to add questions

| | Content pack | Built-in question |
| --- | --- | --- |
| **What it is** | A JSON file in `app/public/content/packs/`. | An entry in one of the TypeScript question files. |
| **How it reaches students** | The app downloads it by itself: at start-up, every six hours, and when a device comes back online. | It is part of the app, so it needs a new build and release. |
| **Works with no network on first use** | No. The pack must be downloaded once; after that it works offline. | Yes. |
| **Use it for** | Regular batches of new questions. This is the normal route. | The core set every skill needs to work at all. Each skill must have at least three built-in questions. |

Either way, a question can only belong to a skill that already exists in the app. A pack cannot add a skill or a lesson.

## 3. Anatomy of a question

There are two types. The fields are the same in a pack (JSON) and in the built-in files (TypeScript).

### Multiple choice (`mcq`)

```json
{
  "id": "p2611-lin-1",
  "skillId": "m-lin-eq",
  "difficulty": 2,
  "type": "mcq",
  "prompt": "If 7 − 2(x + 3) = 15, what is the value of x?",
  "choices": ["7", "−4", "−7", "4"],
  "answer": 2,
  "hints": [
    "Distribute the −2 to both terms inside the parentheses.",
    "7 − 2x − 6 = 15 simplifies to 1 − 2x = 15."
  ],
  "explanation": "Distribute: 7 − 2x − 6 = 15, so 1 − 2x = 15. Subtract 1: −2x = 14. Divide by −2: x = −7. Check: 7 − 2(−7 + 3) = 7 + 8 = 15. ✔",
  "whyWrong": [
    "Substituting x = 7 gives 7 − 2(10) = −13, not 15. The sign was lost when dividing by −2.",
    "Substituting x = −4 gives 7 − 2(−1) = 9, not 15.",
    null,
    "Substituting x = 4 gives 7 − 2(7) = −7, not 15."
  ]
}
```

### Grid-in (`spr`)

The student types a number. Grid-ins are for Math skills only.

```json
{
  "id": "p2611-lin-2",
  "skillId": "m-lin-eq",
  "difficulty": 4,
  "type": "spr",
  "prompt": "If (3x − 5)/4 = (x + 7)/2, what is the value of x?",
  "answer": ["19"],
  "hints": [
    "Clear the fractions by multiplying both sides by 4.",
    "You get 3x − 5 = 2(x + 7)."
  ],
  "explanation": "Multiply both sides by 4: 3x − 5 = 2x + 14. Subtract 2x: x − 5 = 14. Add 5: x = 19. Check: (57 − 5)/4 = 13 and (19 + 7)/2 = 13. ✔"
}
```

### The fields

| Field | Required | Meaning and limits |
| --- | --- | --- |
| `id` | Yes | Unique across the whole bank, built-in questions and all packs together. Lowercase letters, digits and hyphens, 2 to 64 characters, starting with a letter or digit. |
| `skillId` | Yes | The id of an existing skill, from the table in section 1. |
| `difficulty` | Yes | A whole number from 1 (easiest) to 5, on the real exam's scale. Students see it as *Level*. See rule 5 below. |
| `type` | Yes | `"mcq"` or `"spr"`. |
| `prompt` | Yes | The question itself. Up to 4,000 characters. |
| `passage` | No | Text shown beside the prompt, used by most Reading & Writing questions. Up to 4,000 characters. Line breaks are kept. |
| `hints` | Yes | Ordered from a gentle nudge to nearly the solution. Each up to 600 characters. |
| `explanation` | Yes | The full solution, shown after the student answers. Up to 4,000 characters. |
| `choices` | `mcq` | Exactly four, all different. Each up to 600 characters. |
| `answer` | Yes | For `mcq`: the position of the correct choice, counting from **0**. For `spr`: a list of one to six accepted answers. |
| `whyWrong` | See below | For `mcq`: four entries lined up with `choices`. `null` for the correct choice; for each wrong choice, the reason it is wrong. |

The length limits are enforced when a pack is loaded. Keep built-in questions within them as well.

How many hints and whether `whyWrong` is needed depends on where the question goes:

| | In a content pack | Built in |
| --- | --- | --- |
| Hints | At least 2, at most 5 | At least 1 |
| `whyWrong` | Required, with a reason for every wrong choice | Optional, but if present it must have four entries with `null` for the correct one |
| Explanation | Required | More than 60 characters |

Packs are held to the higher standard because they are the route for all new questions.

### Id conventions

- Built-in question ids start with `q-`, a short code for the skill and a number: `q-lin-1`.
- Pack question ids start with `p`, the pack's year and month, the same short code and a number: `p2611-lin-1` for the November 2026 pack.
- Skill ids start with `m-` for Math and `rw-` for Reading & Writing. **The app decides which section a question belongs to from this prefix.** A test fails if a skill's prefix does not match its subject.

## 4. Writing rules

The first group is checked automatically; a question that breaks one fails the tests. The second group is editorial and is on you.

### Checked by the tests

1. **Never refer to a choice by letter or position.** Choices are re-ordered every time a question is shown: numbers in ascending order, everything else shuffled. Do not write "Choice B", "the first choice" or "the last choice" in a hint, an explanation or a `whyWrong` note. Refer to a choice by what it says.
2. **Four different choices.** No two may have the same text.
3. **`whyWrong` lines up with `choices`.** The entry for the correct choice is `null`.
4. **Grid-in answers must be typeable.** A student can enter at most 5 characters, or 6 for a negative number, using only digits, one decimal point, one fraction bar and a leading minus sign. Every accepted answer must fit those rules, so `"0.3333"` is not allowed but `".3333"` and `"1/3"` are.
5. **Ids are unique** across built-in questions and every pack.
6. **Every question names a real skill.**

### Editorial rules

1. **Write original material.** Every passage and question in this project is original. Do not copy or closely adapt questions from official tests or commercial books.
2. **Make each wrong choice a real mistake.** A good distractor is what a student gets from a specific error. Then `whyWrong` can name that error, which is the most useful feedback the app gives.
3. **Hints should teach, not tell.** The first hint points at where to look. The last can show the first step. No hint should state the answer.
4. **Explanations show the steps and check the result.** Where it fits, end by substituting the answer back.
5. **Set difficulty honestly, on the real exam's scale.** The engine relies on it to pick questions, to move a student's rating, and to decide how high a score the app is allowed to show. As a guide: 1 is a single direct step; 2 is one idea with a small twist; 3 is a typical SAT question; 4 is a hard question that combines two ideas or hides its structure; 5 is the hardest kind found in the harder second module. A clean textbook exercise is at most a 3, however advanced its topic. When in doubt, label lower: a review on 2026-12-01 found 39 questions labelled two or more levels too high. The level that ships is never the author's alone; see *How new questions are checked* below.
6. **Reading and Writing questions follow the real test's format.** One passage of **25 to 150 words** per question. At most one blank. For a conventions question, each choice is the words on either side of the blank with its punctuation, such as `early; he`, never a bare mark or "(no punctuation)". Wrong choices must be real words and tempting for a reason. A test checks the length, the single blank and the choices.
7. **Keep to the skill.** A question should mainly test the skill it is filed under, because its result changes that skill's mastery.
8. **List the short decimal forms of a grid-in answer that does not end.** A typed answer is accepted when it is within 0.0001 of any answer you list. Exact forms therefore need only one entry: with `"1/8"` listed, `.125` and `0.125` are accepted too. A repeating decimal is different, because a student may shorten it to fit five characters. With only `"2/3"` listed, `.6667` is accepted but `0.667` is not. List those forms yourself: `["2/3", "0.666", "0.667"]`.
9. **Use the proper characters**: `−` for minus in displayed text, `×` for multiplication, and superscripts such as `x²`. In a grid-in `answer`, use the plain hyphen `-`; that is what students type.
10. **Keep it suitable for 13- to 18-year-olds** and free of anything that identifies a real private person.

### How new questions are checked

The second set of built-in questions ([questions-math-2.ts](../app/src/content/questions-math-2.ts) and [questions-rw-2.ts](../app/src/content/questions-rw-2.ts), December 2026) set the method. Use it for every new batch.

1. **Write to the real test's outline.** The topics come from the College Board's published description of the digital SAT. The questions themselves are original: real test questions are copyrighted and must never be copied or paraphrased into this project.
2. **Solve blind.** Someone who has not seen the answer key solves every question from scratch. Math is checked by computation, with all four choices tested. Reading and Writing questions are solved by two people independently. A question is kept only if every checker reproduces the key.
3. **Rate blind.** The same checkers rate each question's level without seeing the author's label. One checker: the lower of the two labels stands. Two checkers: the middle of the three, except that level 5, which opens the top of the score scale, stands only when both checkers gave it. In the December 2026 set the authors labelled 104 of 192 questions level 5; 10 stand at level 5, all in Math, and no Reading and Writing question was rated 5 by both checkers.
4. **Drop what is arguable.** If a checker can defend a second choice, the question is fixed and re-checked, or dropped. Three of the 192 were dropped this way.
5. **Check the teaching text.** With the keys settled, a checker reads every hint, explanation and wrong-choice note against the question.
6. **Run the tests.** They check the format rules above and that no two questions are near-copies of each other.

The checkers for the December 2026 set were AI models working independently of the authors. An experienced SAT teacher's review, and real students' results, are still the better test of difficulty.

## 5. Publishing a content pack

A pack is one JSON file:

```json
{
  "id": "2026-12",
  "title": "December 2026",
  "released": "2026-12-15",
  "questions": [ ... ]
}
```

| Field | Rule |
| --- | --- |
| `id` | Lowercase letters, digits and hyphens. **The file must be named `<id>.json`.** By convention the id is the year and month. |
| `title` | What students see in Settings. Up to 120 characters. |
| `released` | A date as `yyyy-mm-dd`. Packs are listed newest first. |
| `questions` | Between 1 and 500 questions. |

### Steps

1. **Create the file** `app/public/content/packs/<id>.json`. Copy the shape of [2026-11.json](../app/public/content/packs/2026-11.json).
2. **Rebuild the manifest.** The manifest is the list of packs that the app reads first.

   ```sh
   cd app
   npm run content:manifest
   ```

   This rewrites `public/content/manifest.json`. Commit it together with the pack. A test fails if the two do not match.
3. **Run the tests.**

   ```sh
   npm test
   ```

   They check every question in every pack against the rules above and report the id of any that fails.
4. **Try it.** Run `npm run dev`, open Settings, and look at the *Question bank* card. It lists each pack with the number of questions it added.
5. **Release.** Build and deploy the app as usual. Students' devices pick up the pack the next time they check, with a "new questions added" notice the first time.

### What happens on a student's device

- The app reads the manifest, then downloads each pack it has not yet loaded in this visit.
- Each question is checked again on the device. One that fails is left out, and the rest of the pack is still used. A pack that is malformed as a whole is skipped.
- A question whose id already exists is ignored. **A pack can never replace or correct an existing question.**
- Once downloaded, a pack is kept for offline use.

### Changing a pack after it is published

- **Adding questions to a published pack works.** Devices load the pack again on each visit and pick up the new ids.
- **Editing a published question works too**, because the file is fetched again. But a student who answered the old wording keeps that result, so do not change what a question asks. To replace a question, remove it and add a new one under a new id.
- **Removing a question** takes it out of new sessions. If it sits in a student's review queue it is skipped.
- **Do not reuse an id** for a different question, ever. Past answers and review items are stored by id.

## 6. Adding a built-in question

1. Open [questions-math.ts](../app/src/content/questions-math.ts) or [questions-rw.ts](../app/src/content/questions-rw.ts) and find the block for the skill.
2. Add an entry in the same shape as its neighbours. The fields are those in section 3, written as TypeScript:

   ```ts
   {
     id: 'q-lin-9', skillId: 'm-lin-eq', difficulty: 3, type: 'mcq',
     prompt: '…',
     choices: ['…', '…', '…', '…'], answer: 1,
     hints: ['…', '…'],
     explanation: '…',
     whyWrong: ['…', null, '…', '…'],
   },
   ```

3. Run `npm test` and `npm run typecheck` in `app/`.

Do not remove or renumber existing built-in questions: students' saved answers refer to them by id.

## 7. Adding a skill and its lesson

A skill is an entry in the `SKILLS` list in [curriculum.ts](../app/src/content/curriculum.ts):

```ts
{
  id: 'm-new-skill', domainId: 'algebra', name: 'Name Shown to Students', stage: 3, prerequisites: ['m-lin-func'],
  lesson: {
    overview: 'One paragraph: what the skill is and why it matters on the SAT.',
    keyIdeas: ['…', '…', '…'],
    strategy: ['…', '…'],
    workedExample: { problem: '…', steps: ['…', '…', '…'], answer: '…' },
    traps: ['…', '…'],
    eliteTip: 'What separates a 1500+ answer on this skill.',
  },
},
```

The lesson's parts become the six steps a student moves through:

| Step | Field | Guidance |
| --- | --- | --- |
| 1. What is this skill? | `overview` | One short paragraph. |
| 2. Key ideas | `keyIdeas` | At least three. One idea each. |
| 3. How to solve it | `strategy` | At least two steps, in the order a student should do them. |
| 4. Worked example | `workedExample` | The student reveals the steps one at a time and must reveal them all to continue, so make each step one clear move. |
| 5. Watch out for these traps | `traps` | At least two specific mistakes. |
| 6. 1500+ tip | `eliteTip` | How the hardest versions of this question type work. |

Rules the tests enforce for a skill:

- It has at least three key ideas, two strategy steps and two traps.
- It has **at least three built-in questions**. A skill with questions only in a pack fails.
- Every prerequisite exists and comes from an **earlier** stage.
- Every stage introduces skills in both sections.
- The exam weights of the domains in each section add up to 1. This matters only if you add or re-weight a domain.
- Its id starts with `m-` if its subject is in Math, and `rw-` if it is in Reading & Writing.

A new skill needs a new release of the app. Publish pack questions for it only after that release is out: a device still running the older app does not know the skill and will leave those questions out.

### Field labs

Twelve lessons have a *field lab*: a step where the student does something and sees what happens. The words a lab teaches are content, and are checked like a lesson.

| Lab | Skills | Where its content is |
| --- | --- | --- |
| Line, Crossing, Parabola, Growth, Balance, Triangle, Circle | `m-lin-func`, `m-systems`, `m-quadratics`, `m-exponential`, `m-stats`, `m-right-tri`, `m-circles` | [core/labs.ts](../app/src/core/labs.ts): each lab's blurb, sliders, tasks and takeaway |
| Join the clauses, Sort the signposts, Find the subject | `rw-boundaries`, `rw-transitions`, `rw-form` | [content/labs.ts](../app/src/content/labs.ts) |
| Main idea or detail?, Must be true or a step too far? | `rw-central`, `rw-inferences` | [content/labs.ts](../app/src/content/labs.ts) |

Rules for lab content:

- **A maths task says exactly what its test checks.** Each task is a sentence and a function. If the sentence could be satisfied in a way the function rejects, a student who did the right thing gets no tick. Give exact targets the sliders can land on.
- **Every verdict has a reason.** In *Join the clauses*, each of the six marks is either right or wrong for a pair, with a sentence saying why. State a rule with its limits: "between clauses, a semicolon needs a complete sentence on each side", not "a semicolon always needs…".
- **One defensible label per statement.** In the statement labs, a second label must not be arguable, and every label must be used at least once in each text, so no text can be cleared by pressing one button throughout.
- **Real-world facts must be true**; invented passages should be plainly everyday or plainly fiction.

`npm test` checks that every maths task can be reached with its own sliders and is not already done when the lab opens, and that the word labs' content is complete. It cannot check that a verdict is right: have someone else read new lab content before it ships.

### Vocabulary

The vocabulary section is [content/vocab.ts](../app/src/content/vocab.ts): sets of ten words, each with a part of speech, a plain meaning, and one sentence with a blank.

- **The sentence must give the meaning away.** Write it so that a student who has never seen the word could still choose it from the context, as in a Words in Context question.
- **The word fits exactly as written.** No ending is added, so use the base form of a verb ("began to ___", "could ___").
- **No "a" or "an" straight before the blank.** It would rule choices in or out by their first letter.
- **One defensible answer.** The wrong choices are other words of the same part of speech, drawn at random. If another word in the file could also fill a blank, list the two together in `VOCAB_NEAR` and they will never be offered against each other.

`npm test` checks the shape of every entry and that every word can get four valid choices. It cannot judge meaning: have someone else read new words, and check each new sentence against every other word of the same part of speech.

### Tables in a passage

Write a table as lines of cells separated by ` | `, with the heading row first and, if you like, a title on the line above:

```
Results of a vision screening at a clinic
Age group | Needs glasses | Total
Under 20 | 6 | 60
20 to 39 | 30 | 180
```

The app draws this as a real table with the title as its caption. Two or more such lines in a row make a table; a single line containing ` | ` is left as text.

## 8. Checklist before you commit

- [ ] Every new id is unique and follows the conventions.
- [ ] Each question is filed under the skill it mainly tests, at an honest difficulty.
- [ ] No hint, explanation or note mentions a choice by letter or position.
- [ ] Every wrong choice has a reason in `whyWrong`, and the correct choice has `null`.
- [ ] Every grid-in answer can be typed in 5 characters, or 6 if negative, and repeating decimals list their short forms.
- [ ] You worked each question yourself and the answer key is right.
- [ ] For a pack: the file is named `<id>.json` and you ran `npm run content:manifest`.
- [ ] `npm test` passes in `app/`.
