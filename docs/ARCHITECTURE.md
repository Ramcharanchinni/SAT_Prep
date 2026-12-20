# SAT Ascend architecture

This document explains how SAT Ascend is built and why it is built that way. It is written for a developer who is new to the code. It describes the code as it stood on 2026-12-01, after accounts and the delivery pipeline were added.

Four companion documents go deeper on one topic each:

- [LEARNING-ENGINE.md](LEARNING-ENGINE.md): every learning rule and the numbers behind it.
- [CONTENT.md](CONTENT.md): how to write lessons, questions and content packs.
- [SERVER.md](SERVER.md): how to run the class server, plus its full API reference.
- [DEPLOYMENT.md](DEPLOYMENT.md): how to publish the app on the internet, with sign-in.

## Contents

1. [The system at a glance](#1-the-system-at-a-glance)
2. [Design principles](#2-design-principles)
3. [The student app](#3-the-student-app)
4. [Content delivery](#4-content-delivery)
5. [Progress sharing and accounts](#5-progress-sharing-and-accounts)
6. [The class server](#6-the-class-server)
7. [Security and privacy](#7-security-and-privacy)
8. [Testing](#8-testing)
9. [Continuous integration and release](#9-continuous-integration-and-release)
10. [Decisions and their trade-offs](#10-decisions-and-their-trade-offs)
11. [Known limits](#11-known-limits)
12. [Where to make common changes](#12-where-to-make-common-changes)

## 1. The system at a glance

SAT Ascend has two programs. The **student app** runs entirely in the browser and is complete by itself. The **class server** is optional: it stores a copy of students' progress, either for those who choose to share it or, when it is set up with sign-in, for every account.

```mermaid
flowchart LR
  subgraph device["Student's device (browser)"]
    ui["UI<br/>React screens and the app store"]
    core["Core<br/>learning rules in pure TypeScript"]
    content["Content<br/>curriculum and built-in questions"]
    ls[("localStorage<br/>the student's progress")]
    sw["Service worker<br/>offline cache"]
    ui --> core
    ui --> content
    content -. "types only" .-> core
    ui --> ls
  end
  subgraph host["Web host (static files)"]
    files["App files"]
    packs["content/manifest.json<br/>content/packs/*.json"]
  end
  subgraph server["Class server (optional)"]
    api["HTTP API"]
    db[("SQLite database")]
    dash["Teacher dashboard"]
    api --> db
    dash --> api
  end
  sw -. "saves a copy of" .-> files
  ui -- "downloads new questions" --> packs
  ui -- "if the student opts in, or is signed in" --> api
```

The app can be deployed in three ways:

| Deployment | What serves the app | What students get |
| --- | --- | --- |
| **Static only** | Any static file host. Upload `app/dist`. GitHub Pages does this automatically; see [DEPLOYMENT.md](DEPLOYMENT.md#12-the-app-on-github-pages). | The full course, saved on their device. No sharing: the app looks for a class server, finds none and hides the sharing controls. |
| **With the class server** | The class server serves `app/dist` itself, along with the API and the teacher dashboard, all from one address. | Everything above, plus opt-in sharing with a teacher and moving progress between devices with a sync code. |
| **With the class server and login** | The same server, started with `SAT_REQUIRE_LOGIN=1`. This is the set-up for the public internet; [DEPLOYMENT.md](DEPLOYMENT.md) covers it. | The app opens on a sign-in screen. Progress is saved to the student's account and follows them to any device. |

In every case content packs are plain files that sit beside the app, in `content/`.

## 2. Design principles

These ideas explain most of the choices in the code.

1. **Local first.** The student's device holds the only required copy of their progress. The app never waits on a network call to teach, practise or save. Every network feature (new questions, sharing) fails quietly and leaves the app working.
2. **Private by default.** Students are minors. The app asks for a nickname, a grade, a target score and a daily goal, and nothing else. It rejects nicknames that look like an email address or a phone number. Nothing leaves the device until the student turns sharing on. Where the person running the server has turned sign-in on, an account is a username and a password, with no email address.
3. **Learning rules are pure functions.** Everything that decides what a student sees or how they are scored lives in [app/src/core/](../app/src/core/) as functions of plain data. They take the current state and return a new one. That makes each rule easy to test, and the same on every device.
4. **Content is data.** Lessons and questions are typed data, checked by tests. New questions can be delivered as JSON files without changing the program.
5. **Nothing a client sends is trusted.** The server validates and bounds every field, and recounts facts from the data instead of accepting totals. The app treats content packs the same way.
6. **Few moving parts.** The app depends on React and nothing else at run time. The server depends on nothing outside Node.js.

## 3. The student app

The app is a single-page application built with React 19, TypeScript in strict mode and Vite. Source lives in [app/src/](../app/src/).

### 3.1 Layers

The source has three layers. The rule is that imports only point downward in this table:

| Layer | Folder | May import | Holds |
| --- | --- | --- | --- |
| UI | [ui/](../app/src/ui/) | `core`, `content`, React | Screens, components, the store, and every network call. |
| Content | [content/](../app/src/content/) | types from `core` only | Stages, subjects, skills, lessons and built-in questions. |
| Core | [core/](../app/src/core/) | other `core` files only | The data model and every learning rule. No React, no content, no network. |

The core does not import the content: every function that needs skills, subjects or questions takes them as arguments. This is why the tests can run a rule against a tiny made-up curriculum, and why the server-facing summary can be built without a browser.

The core touches the browser in exactly one way: [storage.ts](../app/src/core/storage.ts) reads and writes `localStorage` by default, and accepts a substitute store so tests can pass a fake one.

### 3.2 Core modules

| File | Responsibility |
| --- | --- |
| [types.ts](../app/src/core/types.ts) | The data model: `Stage`, `Domain`, `Skill`, `Lesson`, `Question`, and the learner's `AppState`. |
| [session.ts](../app/src/core/session.ts) | The only functions that change learner state: `recordAnswer`, `recordTest`, `applyPlacement`, `markLessonDone`. |
| [mastery.ts](../app/src/core/mastery.ts) | The rating model that turns answers into a mastery level per skill. |
| [adaptive.ts](../app/src/core/adaptive.ts) | Chooses questions for practice, checkpoints, the placement check and mini-test modules. Also re-orders answer choices. |
| [courses.ts](../app/src/core/courses.ts) | Groups skills into subject courses, ranks the most valuable subjects and builds mixed practice. |
| [scoring.ts](../app/src/core/scoring.ts) | Estimated section scores from first tries, the ceiling the bank can vouch for, and mini-test scaled scores. |
| [review.ts](../app/src/core/review.ts) | The spaced-review queue for missed questions. |
| [recommender.ts](../app/src/core/recommender.ts) | Ranks which skills to work on next. |
| [today.ts](../app/src/core/today.ts) | Picks the single next step for the Home screen, and the grade pacing note. |
| [badges.ts](../app/src/core/badges.ts), [celebrate.ts](../app/src/core/celebrate.ts) | Badges derived from state, and what to celebrate when state changes. |
| [quests.ts](../app/src/core/quests.ts), [rank.ts](../app/src/core/rank.ts) | The three daily quests and the trail rank, both derived from state. |
| [guardrails.ts](../app/src/core/guardrails.ts) | Input validation, nickname safety, wellbeing limits and learning-integrity rules. |
| [contentPack.ts](../app/src/core/contentPack.ts) | Validates content packs and their manifest. |
| [storage.ts](../app/src/core/storage.ts) | Load, save, migrate, import and clear the saved state. Day keys and streaks. |
| [labs.ts](../app/src/core/labs.ts) | The maths field labs: their sliders, the tasks a student has to clear, and the functions that decide when a task is cleared. |
| [sync.ts](../app/src/core/sync.ts) | Builds the summary sent to the class server; parses and formats sync codes. Pure functions only. |
| [account.ts](../app/src/core/account.ts) | The username and password rules, and which progress a device shows after a sign-in. Pure functions only. |
| [themes.ts](../app/src/core/themes.ts) | The list of colour themes and the mapping from older saved names. |

The rules inside these files, with their numbers, are documented in [LEARNING-ENGINE.md](LEARNING-ENGINE.md).

### 3.3 State and how it changes

All of a student's data is one object, `AppState`, defined in [types.ts](../app/src/core/types.ts):

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Version of this shape. Currently 1. |
| `profile` | Nickname, grade (9–12), target score, daily minutes, optional test date. Absent until onboarding is finished. |
| `unlockedStage` | The highest stage the student may work in, 1 to 5. |
| `skills` | Per skill: rating, attempts, correct answers, when last practised. |
| `review` | The spaced-review queue: question id, box number and due time. |
| `attempts` | A log of answers. Only the most recent 2,000 are kept. |
| `tests` | Results of placement checks, checkpoints and mini-tests. |
| `studyLog` | Minutes studied per day, keyed `yyyy-mm-dd` in the device's local time. |
| `lessonsDone` | Ids of skills whose lesson was read to the end. |
| `firstTries` | For each question, the credit earned the first time it was answered. The score estimate is built from this alone. |
| `settings` | Break interval, late-night reminder, tour seen, large text, theme, and whether sharing is on. |

Badges, streaks, daily quests, trail rank, mastery percentages, score estimates and recommendations are **not** stored. They are recomputed from `AppState` whenever they are shown, so they can never disagree with it.

The store, [ui/store.tsx](../app/src/ui/store.tsx), holds `AppState` in React state inside `AppProvider` and exposes it through the `useApp()` hook. Screens never modify the state object. They call `update` with a function, and that function is almost always one of the transitions in [session.ts](../app/src/core/session.ts):

```mermaid
sequenceDiagram
  participant S as Student
  participant P as QuestionPlayer
  participant St as Store (AppProvider)
  participant C as core/session.ts
  participant L as localStorage
  participant Srv as Class server
  S->>P: Presses Check answer
  P->>St: update with recordAnswer
  St->>C: recordAnswer(state, answer)
  C-->>St: a new AppState
  St->>L: save the new state
  St->>St: work out celebrations (before vs after)
  Note over St,Srv: Only when sharing is on
  St->>Srv: upload after 1.5 seconds without changes
```

Two effects in the store react to every state change:

1. The first **saves** the state to `localStorage`, then **finds celebrations** by comparing the state before and after (a stage unlocked, a skill mastered, the daily goal reached, a badge earned) and queues them as toasts. Creating the profile and replacing the whole state (import, restore, delete) never celebrate.
2. The second, active only while sharing is on or a student is signed in, **schedules an upload**. It is described in [section 5](#5-progress-sharing-and-accounts).

The store also owns the things that are not part of `AppState`: the current route, the queue of celebrations, the minutes studied in this sitting (which drives the break reminder), the status of content packs, the status of sharing, what kind of server is beside the app, and who is signed in. Of these, only the last two are remembered between visits, under their own storage keys.

### 3.4 Navigation

There is no router library. A `Route` is a small tagged object, and [App.tsx](../app/src/ui/App.tsx) switches on its `name` to pick a screen.

| Route | Screen | URL hash |
| --- | --- | --- |
| `home` | [Home](../app/src/ui/screens/Home.tsx): the panorama, rank and streak, today's quests and next step, score dial, recommendations, reviews | `#/home` |
| `courses` | [Courses](../app/src/ui/screens/Courses.tsx): the eight subject courses, priorities first | `#/courses` |
| `subject` | [Subject](../app/src/ui/screens/Subject.tsx): one subject's modules | `#/courses/<domainId>` |
| `course` | [Course](../app/src/ui/screens/Course.tsx): the route, with each stage as a camp, each skill as a waypoint and each checkpoint as a gate | `#/course` |
| `lesson` | [Lesson](../app/src/ui/screens/Lesson.tsx): the lesson for one skill, in seven steps, or eight when the skill has a field lab | `#/lesson/<skillId>` |
| `vocab` | [Vocab](../app/src/ui/screens/Vocab.tsx): vocabulary sets for Reading and Writing, as study cards and fill-the-blank quizzes. Words are in [content/vocab.ts](../app/src/content/vocab.ts), the rules in [core/vocab.ts](../app/src/core/vocab.ts) | `#/vocab` |
| `practice-hub` | [PracticeHub](../app/src/ui/screens/PracticeHub.tsx): pick any unlocked skill | `#/practice-hub` |
| `tests` | [Tests](../app/src/ui/screens/Tests.tsx): start a test, see test history | `#/tests` |
| `progress` | [Progress](../app/src/ui/screens/Progress.tsx): totals, 14-day chart, badges, mastery by subject | `#/progress` |
| `settings` | [Settings](../app/src/ui/screens/Settings.tsx): plan, theme, wellbeing, question bank, sharing, data | `#/settings` |
| `session` | [Session](../app/src/ui/screens/Session.tsx): practice, review, checkpoint, placement or mixed practice | none |
| `mock` | [Mock](../app/src/ui/screens/Mock.tsx): a two-module timed mini-test | none |

Browsing screens have a URL hash so the browser's Back button and bookmarks work. Sessions and mini-tests deliberately have none: reloading or pressing Back into one would silently restart it, so a reload returns the student to the last browsing screen instead.

**Back during a session asks first.** With no hash of its own, a session would otherwise be thrown away by the browser's Back button, a phone's back button or an edge swipe, with no warning. So starting a session pushes one extra *guard* entry onto the browser history. Pressing Back removes that entry; the store sees it go, puts it back, and calls the handler the question player registered with `onBack`, which opens the same "Leave this session?" dialog as the Exit button. On a page with nothing in progress, such as a test's first page or its results, no handler is registered and Back simply leaves. When a session ends, the guard entry is taken off the history again, so a later Back does not land on a dead entry.

**One student, two tabs.** Each tab holds the whole state and saves the whole state, so the tab that saved last used to wipe out what the other had done. The store now listens for the browser's `storage` event and takes over what another tab saved; its next change builds on that. If another tab signs in or out, or deletes everything, the tab reloads so that it cannot write the previous student's progress back.

Each navigation increments a counter, `routeKey`, which is used as the React key for `Session` and `Mock`. That forces a fresh component, and so a fresh set of questions, each time one is opened.

Two screens come before any route. When the server beside the app expects sign-in and nobody is signed in, the app shows [Login](../app/src/ui/screens/Login.tsx). Then, until a profile exists, it shows [Onboarding](../app/src/ui/screens/Onboarding.tsx). The one exception is the placement check, which starts in the same instant the profile is created.

On a device's first visit the app does not yet know whether the server expects sign-in, so it shows a plain loading screen until the server answers or two and a half seconds pass. The answer is remembered, so later visits, including offline ones, start at once.

All question answering goes through one component, [QuestionPlayer](../app/src/ui/components/QuestionPlayer.tsx), in one of two modes:

| Mode | Used by | Behaviour |
| --- | --- | --- |
| `learn` | Practice, review, mixed practice | One question at a time. Hints on request, feedback and the full explanation straight after each answer. Each answer is recorded as it is checked. |
| `test` | Checkpoints, placement check, mini-tests | No hints or feedback until the end. A question navigator, free movement back and forward, flag for review, optional countdown. Answers are recorded together on submit; leaving early records nothing. |

In both modes a student can cross out choices they have ruled out. While a session or mini-test is open, the navigation is hidden so the question has the whole screen.

**Lessons are done, not only read.** A lesson has three kinds of step that ask the student to act:

| Step | What the student does | Where it lives |
| --- | --- | --- |
| Worked example | Reveals the solution one step at a time, after trying each step in their head. | [Lesson.tsx](../app/src/ui/screens/Lesson.tsx) |
| Field lab (twelve skills) | Moves sliders and watches a drawing respond, or taps and sorts words, until a short list of tasks is cleared. | [ui/labs/](../app/src/ui/labs/); rules in [core/labs.ts](../app/src/core/labs.ts), words in [content/labs.ts](../app/src/content/labs.ts) |
| Your turn | Answers the two gentlest questions the skill has, preferring ones not met before. The answers are recorded like any others. | [TryIt.tsx](../app/src/ui/components/TryIt.tsx), `buildTryIt` in [adaptive.ts](../app/src/core/adaptive.ts) |

A maths lab is data plus a drawing. [core/labs.ts](../app/src/core/labs.ts) lists each lab's sliders and its tasks, and each task is a function that says whether the sliders' current position clears it. A test tries every position the sliders can take and fails if a task can never be cleared, or is already cleared when the lab opens. The drawings are SVG made in code on one shared grid ([Graph.tsx](../app/src/ui/labs/Graph.tsx)), so they repaint with the theme and need no images. A lab keeps nothing: clearing its tasks is practice, not a score.

Passages may contain a table: consecutive lines written as cells separated by ` | ` are drawn as a real table, with the line above as its caption.

### 3.5 Storage on the device

| Key | Kept in | Holds |
| --- | --- | --- |
| `sat-ascend:state` | `localStorage` | The whole `AppState` as JSON. |
| `sat-ascend:state:corrupt-backup` | `localStorage` | The raw text of a saved state that could not be read, kept so progress is not silently destroyed. |
| `sat-ascend:sync` | `localStorage` | The sharing identity: a random id and a secret token. Exists only after sharing has been turned on once. For a signed-in student it holds their id and this device's session token instead. |
| `sat-ascend:account` | `localStorage` | The username of the student signed in on this device. Never the password. |
| `sat-ascend:server` | `localStorage` | What the server beside the app last said it was: present or not, and whether it expects sign-in. |
| `sat-ascend:content-seen` | `localStorage` | Ids of content packs this device has already announced, so the "new questions" notice appears once per pack. |
| `sat-ascend:teacher-key` | `sessionStorage` | Teacher dashboard only: the teacher key, until the tab is closed. |

Rules that protect the saved state, all in [storage.ts](../app/src/core/storage.ts):

- **Loading always succeeds.** `migrate` fills in any missing field from the defaults, so a save from an older version, or an imported file with gaps, still loads. Text that is not valid JSON is copied to the backup key and the app starts fresh.
- **Saving never throws.** If storage is full or blocked, as in some private-browsing modes, the app carries on in memory.
- **Size is bounded.** Only the last 2,000 attempts are saved, and at most 500 lesson ids.
- **Import is checked.** A file must look like a SAT Ascend export and must not come from a newer schema version. The Settings screen asks before replacing existing progress.
- **Versioning is in place but unused.** `schemaVersion` is 1. When the shape next changes in a way defaults cannot fix, the conversion goes in `migrate`.

### 3.6 Working offline

[public/sw.js](../app/public/sw.js) is a hand-written service worker. It is registered only in production builds, and browsers run service workers only on HTTPS or `localhost`.

It keeps two caches:

| Cache | Holds | Lifetime |
| --- | --- | --- |
| `sat-ascend-shell-<build id>` | The app's own files for one build: the page, its script, its stylesheet, the icon and the web manifest. | One release. A new build gets a new cache, and the old one is deleted. |
| `sat-ascend-content` | Question packs and their manifest. | Kept across releases, so questions already downloaded survive an update. |

It handles same-origin `GET` requests like this:

| Request | Strategy | Why |
| --- | --- | --- |
| `/api/…` and `/admin…` | Not handled; always the network. | Progress sharing and the dashboard must never show stale data. |
| Anything under `content/` | Network first; the saved copy if the network fails. | New questions arrive as soon as the device is online, and the last pack still works offline. |
| A page load | Network first, and the answer is saved as the offline page; the saved page if the network fails. | Students get the newest app when online, and that same version when not. |
| Everything else (scripts, styles, icons) | Saved copy first; otherwise fetch and save. | Vite gives these files a name that changes with their content, so a saved copy is never out of date. |

**Releases reach students by themselves.** The last step of `npm run build` is [stamp-sw.mjs](../app/scripts/stamp-sw.mjs), which writes a build id into the built worker. The id is a hash of every app file except the question packs. Because the id changes the worker's own bytes, the browser notices each release on a student's next online visit and installs the new worker. At install the worker fetches the page, reads the script and stylesheet names out of it, and saves them all, so the new version is complete before it takes over. When it activates it deletes the previous build's cache and keeps the content cache.

Nobody has to rename a cache by hand. If the placeholder that the stamp replaces ever goes missing from `sw.js`, the build fails.

The app is also installable: [manifest.webmanifest](../app/public/manifest.webmanifest) declares the name, icon and standalone display mode. Vite is configured with `base: './'`, so the built app works from any folder on a host, not only the root.

### 3.7 Look, themes and accessibility

The app is drawn as a trail map. The whole design is one stylesheet, [styles.css](../app/src/styles.css), organised as tokens, base elements, layout, components, screens, the question player, and overlays. Icons are the app's own line drawings in [Icon.tsx](../app/src/ui/components/Icon.tsx); there are no icon fonts, images, web fonts or emoji, so everything works offline.

The look comes from a few parts that are used everywhere, not from decoration added screen by screen:

| Part | Where it appears |
| --- | --- |
| **Ink outlines and flat colour.** Panels have a 2-pixel edge and no soft shadow. | Every card, field and button. |
| **Painted signs.** A button has a solid ledge beneath it that it presses down onto. The one main action on Home is a trail sign with a pointed end. | `primary`, `secondary`, `danger`, and `start-btn`. |
| **Trail lines.** Anything that is a sequence is drawn as waypoints on a dashed line. | The route, a subject's modules, recommended skills, the rank ladder, and the questions in a practice session. |
| **The ring.** A waypoint's marker fills clockwise with mastery. | [Ring](../app/src/ui/components/Bits.tsx), wherever a skill is listed. |
| **Signage type.** Headings, buttons and tags are condensed capitals. Figures and small labels are monospace. | Set once, on the base elements. |
| **The dark plate.** The theme's darkest tone with its lightest on top. | The navigation rail and the info panel beside the panorama. |

Three graphics are drawn in code and repaint with the theme:

- **The panorama** ([Scene.tsx](../app/src/ui/components/Scene.tsx)): one mountain, five camps and the student's flag at the stage they have reached. It appears on Home and on the welcome screen.
- **The altimeter** ([Altimeter.tsx](../app/src/ui/components/Altimeter.tsx)): the estimated score as a needle on a half-circle from 400 to 1600. The coloured bands are the five stages' target ranges, and a flag marks the student's goal.
- **Patches** ([Bits.tsx](../app/src/ui/components/Bits.tsx)): badges as stitched patches. Each family of badge has its own shape.

Rules that keep every screen consistent:

- **One size for controls.** Every button and field is 44 pixels tall, with a 36-pixel small size and 56 pixels for the main action. Buttons lay out their icon and label with flex, so the two are always centred on each other.
- **Four kinds of button.** `primary` for the main action, `secondary` for the alternative beside it, `ghost` for quiet links, `danger` for deleting. A pair of actions is always a secondary and a primary of equal size.
- **Cards are columns.** A card stacks its content with even gaps, and its actions sit on the bottom edge. That is what makes the buttons in a row of cards line up, however long the titles are.
- **Tinted surfaces have a text rule.** Strong tints (banners, hints, feedback) carry normal text only. Quieter grey text is used only on plain surfaces and soft tints.

**Themes.** There are twelve: nine light (Trail, Ocean, Forest, Berry, Sunrise, Cotton candy, Unicorn, Superhero, Robot lab) and three dark (Night hike, Outer space, Arcade). A theme is a block of colour tokens selected by a `data-theme` attribute on the root element. It changes colours and nothing else: sizes, shapes and spacing are the same in every theme. [themes.ts](../app/src/core/themes.ts) lists the themes for the picker. The older saved names `bright` and `dark` map to Trail and Night hike.

Three tests guard the themes. Every theme must have a stylesheet block. The colours in the picker's preview must match the stylesheet. And **every pairing of text and background the design uses must meet a minimum contrast in every theme**: 4.5 to 1 for text, which is the WCAG AA level, and 3 to 1 for icons, bars and outlines. That includes text on the dark plate. A new theme with a colour that is hard to read fails the build.

- **Large text.** All sizes are in `rem`, so the Larger text setting simply sets the root font size to 112.5%.
- **Keyboard.** Controls are real buttons, inputs and labels with a visible focus ring. In a question, A to D (or 1 to 4) choose an answer, H asks for a hint and Enter checks or moves on. The shortcuts are ignored while a student is typing an answer or a dialog is open.
- **Screen readers.** Status messages use live regions. Icons that carry meaning have a text label, and each drawn graphic has a sentence describing what it shows.
- **Motion.** Animations, including the pulse on the current camp, are switched off when the device asks for reduced motion.
- **Small screens.** Below 800 pixels wide, the navigation moves from a rail down the side to a row of tabs along the bottom, and multi-column layouts collapse to one column. In a test on a phone, the controls fill the width.

## 4. Content delivery

The question bank has two sources:

1. **Built-in questions**, compiled into the app from [questions-math.ts](../app/src/content/questions-math.ts) and [questions-rw.ts](../app/src/content/questions-rw.ts), and from the second set that adds the hard tier, [questions-math-2.ts](../app/src/content/questions-math-2.ts) and [questions-rw-2.ts](../app/src/content/questions-rw-2.ts).
2. **Content packs**, JSON files in [app/public/content/packs/](../app/public/content/packs/) that the app downloads while it runs.

A **manifest**, `content/manifest.json`, lists the packs: id, file name, title, release date, question count and a hash of the file. It is generated by [content-manifest.mjs](../app/scripts/content-manifest.mjs), which the build runs automatically. A test fails if the committed manifest does not match the pack files.

[ui/contentUpdates.ts](../app/src/ui/contentUpdates.ts) loads packs when the app starts, every six hours while it stays open, whenever the device comes back online, and when the student presses *Check for new questions* in Settings:

```mermaid
sequenceDiagram
  participant A as App (ui/contentUpdates.ts)
  participant W as Service worker
  participant H as Web host
  participant V as Validator (core/contentPack.ts)
  participant B as Question bank
  A->>W: get content/manifest.json
  W->>H: try the network first
  H-->>W: manifest
  W-->>A: manifest, or the saved copy when offline
  A->>V: checkManifest
  loop each pack not loaded in this visit
    A->>W: get the pack file
    W-->>A: pack
    A->>V: checkPack
    V-->>A: accepted questions and rejected ones with reasons
    A->>B: addQuestions(accepted)
  end
  A->>A: announce packs this device has not seen before
```

Points that matter:

- **A pack is untrusted input.** Every question is checked before it joins the bank: types, lengths, a known skill id, exactly four distinct choices, a valid grid-in answer. A question that fails is left out. A pack or manifest that is malformed as a whole is skipped entirely.
- **A pack can only add.** A question whose id is already in the bank is refused, so a pack can never replace a built-in question or change a past answer's meaning.
- **A pack cannot add skills or lessons.** Its questions must name a skill that exists in the installed app.
- **The bank grows in place.** `QUESTIONS` and `questionById` in [content/index.ts](../app/src/content/index.ts) are extended, not replaced, so every screen sees new questions without a reload.
- **Failure is harmless.** If the manifest or a pack cannot be fetched, the app keeps the questions it has and reports "offline" in Settings.
- **Packs are loaded again on each visit.** Pack questions live in memory, not in `localStorage`. The service worker's saved copy is what makes them available offline.
- **One check at a time.** If two checks are asked for together, for example at start-up and on coming back online, the second shares the first one's result instead of loading the packs twice.
- **Counts allow for packs that have not loaded.** Wherever the app counts due reviews, it leaves out any whose question is not in the bank at that moment, so the number always matches what a review session can show.

The authoring side of this is covered in [CONTENT.md](CONTENT.md).

## 5. Progress sharing and accounts

A copy of a student's progress reaches the class server in one of two ways, and the person who runs the server chooses which. Without login, each student may opt in to **sharing**. With login, every student has an **account**. The upload itself is the same in both; what differs is how a device proves which student it is.

### 5.1 Sharing, without login

Sharing is off by default and is offered only when a class server answers at `api/health` beside the app.

**Identity.** The first time a student turns sharing on, the device creates an identity ([ui/sync.ts](../app/src/ui/sync.ts)): a random UUID and a random 256-bit secret token. There is no sign-up and no password. The server keeps only a SHA-256 hash of the token. The app builds the UUID itself from random bytes instead of calling the browser's `crypto.randomUUID`, which exists only on HTTPS pages, so sharing also works on a class server reached over plain `http://`.

**Sync code.** The id and token joined by a dot form the sync code. Typing it on a second device gives that device the same identity, so the code is effectively a password. The app says so when it shows it.

```mermaid
sequenceDiagram
  participant D1 as First device
  participant S as Class server
  participant D2 as Second device
  participant T as Teacher dashboard
  D1->>D1: create identity (id and secret token)
  D1->>S: PUT /api/students/ID with the token (state and summary)
  S->>S: validate, recount, store the token hash and rows
  S-->>D1: 201 Created
  Note over D1,S: Every later change is sent the same way, 1.5 seconds after the last one
  D2->>S: GET /api/students/ID with the token from the sync code
  S-->>D2: the saved state
  D2->>D2: check it as an import, then replace local progress
  T->>S: GET /api/admin/students with the teacher key
  S-->>T: one summary row per student
```

How it behaves:

- **Upload.** While sharing is on, each state change restarts a 1.5-second timer. When it fires, the app sends the **whole** `AppState` plus a small computed summary. Sending everything makes an upload safe to repeat and means the server never has to merge.
- **What the summary is for.** Estimated scores, streak, skills mastered, badges earned and reviews due all depend on the app's own rules, so the app computes them. Plain facts, such as questions answered and minutes studied, are recounted by the server from the uploaded data.
- **Failure.** If the server cannot be reached, the app shows "Not saved yet" and tries again at the next change, or the next time the app is opened. Local progress is unaffected.
- **Restore.** Downloaded state passes through the same check as an imported file before it replaces local progress.
- **Conflicts.** There is no merging. Whichever device uploads last overwrites the server copy. Two devices used at the same time will overwrite each other.
- **Deleting.** A student can delete their server copy from Settings. *Delete all data* removes the server copy first and stops, with a message, if the server cannot be reached, so "delete all" really means all.

### 5.2 Accounts, with login

When the server is started with `SAT_REQUIRE_LOGIN=1`, its health answer says so, and the app shows the sign-in screen until a student is signed in. Sharing and sync codes are not offered.

**What an account is.** A username, a password and a recovery code. There is no email address, because students are minors; the cost is that a password cannot be reset by email. The recovery code, shown once at sign-up, lets a student reset it themselves, and a teacher can issue a temporary password from the dashboard.

**Sessions.** Signing in returns the student's id and a random 256-bit session token for that device. The app keeps the pair where the sharing identity is kept, so everything in section 5.1 about uploading works unchanged: a session token is used exactly as a device token is. The password is never kept on the device.

```mermaid
sequenceDiagram
  participant D1 as First device
  participant S as Class server
  participant D2 as Second device
  D1->>S: POST /api/auth/register (username, password)
  S->>S: hash the password with scrypt, make a recovery code, open a session
  S-->>D1: id, session token, recovery code (shown once)
  D1->>S: PUT /api/students/ID with the session token
  Note over D1,S: Every later change is sent the same way
  D2->>S: POST /api/auth/login (username, password)
  S-->>D2: id and a session token of its own
  D2->>S: GET /api/students/ID
  S-->>D2: the saved state
  D2->>D2: decide which progress to keep (core/account.ts)
```

**Which progress a device shows after sign-in** is decided by one pure function, `stateAfterSignIn` in [core/account.ts](../app/src/core/account.ts):

| Situation | The device then holds |
| --- | --- |
| The student who was last signed in here signs back in | What is on the device. It may include work that never reached the server. |
| Anyone else signs in, and their account has saved progress | The account's progress. |
| A new account, on a device no account has used | What is on the device. This is how a student who started without an account keeps their work. |
| A new account, on a device another account has used | A fresh start, keeping only the theme and text size. One student never inherits another's work. |

**Ending a session.**

- *Sign out* ends the session on the server and clears the student's progress from the device. If the last change has not been saved, the app warns first.
- A password change ends the student's sessions on other devices. Using a recovery code or a teacher's temporary password ends all of them.
- A device whose session has ended finds out when its next upload is refused. It then asks the student to sign in again, with the username filled in, and keeps the work that is on it.
- Sessions unused for 90 days are removed, and a student has at most 10.

**Offline.** A signed-in student keeps working offline, as in every other mode. The app remembers that the server expects sign-in, so a device that is offline still shows the sign-in screen to someone who is not signed in.

The network calls are in [ui/account.ts](../app/src/ui/account.ts), and the screens are [Login](../app/src/ui/screens/Login.tsx) and the account card in [Account.tsx](../app/src/ui/components/Account.tsx).

## 6. The class server

The server is about 850 lines of JavaScript in six files, with no packages to install. It uses the HTTP server, the SQLite module and the cryptography that ship with Node.js.

| File | Responsibility |
| --- | --- |
| [index.mjs](../server/src/index.mjs) | Start-up: reads settings from environment variables, creates the data folder and teacher key, opens the database, listens. |
| [app.mjs](../server/src/app.mjs) | HTTP: routing, authentication, accounts, rate limits, security headers, static files, error handling. |
| [validate.mjs](../server/src/validate.mjs) | Turns an untrusted request body into clean, bounded rows, or throws a message that is safe to return. Also the username and password rules. |
| [accounts.mjs](../server/src/accounts.mjs) | Password hashing, recovery codes, temporary passwords and session tokens. No database and no network. |
| [db.mjs](../server/src/db.mjs) | The schema and every SQL statement, all prepared with bound parameters. |
| [backup.mjs](../server/src/backup.mjs) | A separate command, `npm run backup`, that writes a complete copy of the database while the server runs. |

`createApp` takes the database and settings as arguments and returns a server without starting it. That is what lets the tests run the real HTTP code against an in-memory database on a random port.

### 6.1 Request handling

Every API request goes through the same steps:

1. **Rate limit** by client address. Directly connected, that is the socket's address. Behind a reverse proxy, with `SAT_TRUST_PROXY` set, it is the address the proxy reports, so each student has their own allowance.
2. **Same-site check**: a request that changes data and carries an `Origin` header must come from the server's own site: its `Host`, or behind a trusted proxy the host name the proxy received.
3. **Route** by path and method.
4. **Authenticate**: students with their device token or, with login on, a session token; the dashboard with the teacher key. Secrets are compared in constant time.
5. **Read the body**, refusing anything that is not JSON or is over 1.5 MB.
6. **Validate** into rows.
7. **Write** in a single transaction, then answer in JSON with `Cache-Control: no-store`.

Errors are turned into a JSON body with a plain message. Unexpected errors are logged on the server and answered with a generic message, so internal detail never reaches a client.

The API has four groups of endpoints, specified in full in [SERVER.md](SERVER.md):

| Endpoint | Who | Purpose |
| --- | --- | --- |
| `GET /api/health` | Anyone | Lets the app detect a class server, and learn whether it expects sign-in. |
| `POST /api/auth/register`, `login`, `recover` | Anyone, with login on | Create an account, sign in, or reset a password with a recovery code. Each returns a session. |
| `POST /api/auth/password`, `logout`; `DELETE /api/auth/account` | A signed-in student | Change the password, sign out, delete the account. |
| `PUT`, `GET`, `DELETE /api/students/:id` | The student with that id's token | Save, fetch and delete one student's progress. |
| `GET /api/admin/students`, `GET` and `DELETE /api/admin/students/:id`, `POST …/:id/password` | The teacher key | List students, see one in detail, delete one, issue a temporary password. |

One rule keeps the two kinds of student apart: a record that belongs to an account can be reached only with one of that account's sessions, and with login on a device token is refused everywhere.

Anything that is not under `/api/` is a static file: `/admin` serves the dashboard, and every other path serves the built student app if it exists.

### 6.2 Data model

```mermaid
erDiagram
  students ||--o{ skill_progress : "has"
  students ||--o{ test_results : "has"
  students ||--o{ daily_study : "has"
  students {
    TEXT id PK "random UUID chosen by the device"
    TEXT token_hash "SHA-256 of the secret token"
    TEXT nickname
    INTEGER grade
    INTEGER target_score
    INTEGER unlocked_stage
    INTEGER est_total "from the app's summary"
    INTEGER questions_answered "recounted by the server"
    REAL minutes_total "recounted by the server"
    TEXT last_active
    TEXT state_json "the full AppState, for restore"
  }
  skill_progress {
    TEXT student_id PK
    TEXT skill_id PK
    TEXT skill_name
    INTEGER rating
    INTEGER attempts
    INTEGER correct
  }
  test_results {
    TEXT student_id PK
    TEXT test_id PK
    TEXT kind
    INTEGER correct
    INTEGER total
    INTEGER scaled
  }
  daily_study {
    TEXT student_id PK
    TEXT day PK
    REAL minutes
  }
  accounts ||--o| students : "owns, once progress is saved"
  accounts ||--o{ sessions : "has"
  accounts {
    TEXT username PK
    TEXT student_id "unique; chosen by the server"
    TEXT password_hash "scrypt, with its salt and cost"
    TEXT recovery_hash "SHA-256 of the recovery code"
  }
  sessions {
    TEXT token_hash PK "SHA-256 of the session token"
    TEXT student_id
    TEXT last_used
  }
```

The diagram shows the main columns; [SERVER.md](SERVER.md) lists them all. Three ideas shape the schema:

- **One student, two forms.** `state_json` holds the exact state the app sent, which is what a restore returns. The other columns and the three child tables hold the same data broken out into rows, which is what the dashboard reads. The teacher endpoints never return `state_json` or `token_hash`.
- **Each upload replaces everything.** Saving a student updates their row, deletes their child rows and inserts new ones, all in one transaction. Deleting a student removes their child rows through `ON DELETE CASCADE`.
- **Accounts stand apart from progress.** An account exists before its student has saved anything, so `accounts` and `sessions` do not refer to `students`. The server removes a student's account, sessions and progress together, in one transaction. No secret is stored in a form that can be used: passwords are scrypt hashes, and recovery codes and session tokens, which are long and random already, are SHA-256 hashes.

### 6.3 The teacher dashboard

[server/public/](../server/public/) holds a plain HTML, CSS and JavaScript page with no build step. After the teacher enters the key it shows four summary tiles, a searchable table of students with a status (Not started, Active, Slowing down, Inactive) and, for a selected student, their skills, tests and recent study time. A teacher can delete a student's data from there and, for a student with an account, issue a temporary password.

The page builds every element with `textContent`, never `innerHTML`, so nothing a student typed can run as markup.

## 7. Security and privacy

| Concern | Control | Where |
| --- | --- | --- |
| Collecting personal data from minors | Nickname only; nicknames that look like an email or phone number are rejected. Accounts need a username and password, never an email address, and usernames are checked the same way. Checked in the app and again on the server. | [guardrails.ts](../app/src/core/guardrails.ts), [account.ts](../app/src/core/account.ts), [validate.mjs](../server/src/validate.mjs) |
| Data leaving the device without consent | Sharing is off by default, needs an explicit tick, and can be turned off or deleted at any time. | [Sharing.tsx](../app/src/ui/components/Sharing.tsx), [Onboarding.tsx](../app/src/ui/screens/Onboarding.tsx) |
| One student reading or changing another's progress | Ids are random UUIDs and each needs its own 256-bit token. Only the token's hash is stored; comparison is constant time. A record that belongs to an account accepts that account's sessions only. | [app.mjs](../server/src/app.mjs) |
| Stolen password database | Passwords are stored as scrypt hashes, each with its own random salt. Recovery codes and session tokens are stored as SHA-256 hashes. Teacher endpoints never select any of them. | [accounts.mjs](../server/src/accounts.mjs), [db.mjs](../server/src/db.mjs) |
| Guessing passwords | Wrong tries are limited per address (20 a minute) and per username (10 in 15 minutes). An unknown username is checked against a decoy hash, so it takes as long as a wrong password and gets the same message. | [app.mjs](../server/src/app.mjs) |
| A lost or shared device | Signing out clears the student's progress from the device. A password change or reset ends the sessions on other devices. Sessions unused for 90 days are removed. | [store.tsx](../app/src/ui/store.tsx), [app.mjs](../server/src/app.mjs) |
| Passwords sent without encryption | The server warns at start-up when login is on, it is reachable from other machines and no HTTPS proxy has been declared. It cannot enforce HTTPS itself. | [index.mjs](../server/src/index.mjs) |
| Running as the administrator in a container | The container starts as root only to make the data folder writable, then runs the server as an unprivileged user. The pipeline checks this. | [entrypoint.sh](../deploy/entrypoint.sh) |
| Access to the whole class | A teacher key of at least 16 characters, compared in constant time. After 30 wrong keys in a minute from one address, that address is locked out until the minute ends. Correct requests are never counted. | [app.mjs](../server/src/app.mjs), [index.mjs](../server/src/index.mjs) |
| SQL injection | Every statement is prepared once with bound parameters. No SQL is built from request text. | [db.mjs](../server/src/db.mjs) |
| Script injection in the dashboard | `textContent` only, a Content-Security-Policy that allows scripts from the server alone, and `nosniff`. | [admin.js](../server/public/admin.js), [app.mjs](../server/src/app.mjs) |
| Cross-site requests | Requests that change data are refused when their `Origin` is another site. Framing is denied. | [app.mjs](../server/src/app.mjs) |
| Oversized or malformed input | 1.5 MB body limit; every number, date, id and list is range-checked. | [app.mjs](../server/src/app.mjs), [validate.mjs](../server/src/validate.mjs) |
| Reading files outside the public folders | The resolved path must stay inside its root folder. | [app.mjs](../server/src/app.mjs) |
| Flooding | Per-address limits on API calls, wrong teacher keys and new registrations; a cap on total students and accounts. Forwarded-address headers are believed only when a proxy is declared with `SAT_TRUST_PROXY`, so a client cannot invent an address to dodge a limit. | [app.mjs](../server/src/app.mjs) |
| Inflated statistics | The server recounts answers, correct answers, minutes and last activity from the data. | [validate.mjs](../server/src/validate.mjs) |
| Malicious or broken content packs | Packs are fetched from the app's own address without credentials, validated question by question, and can only add. | [contentPack.ts](../app/src/core/contentPack.ts), [contentUpdates.ts](../app/src/ui/contentUpdates.ts) |
| Secrets on disk | The data folder is created readable by its owner only; the teacher key file likewise. Both are excluded from Git. | [index.mjs](../server/src/index.mjs), [.gitignore](../.gitignore) |
| Losing progress to a damaged save | The unreadable text is backed up before the app starts fresh. | [storage.ts](../app/src/core/storage.ts) |

The server speaks plain HTTP and does not handle TLS. For real use it should sit behind HTTPS; [SERVER.md](SERVER.md) explains how and why.

## 8. Testing

| Suite | Runs with | Covers |
| --- | --- | --- |
| [engine.test.ts](../app/tests/engine.test.ts) | Vitest | Mastery ratings, every guardrail, stage unlocking, review scheduling, streaks, damaged-save recovery, question selection, placement, the difficulty mix of each mini-test module, routing and scaling, score estimates and their confidence, recommendations. |
| [features.test.ts](../app/tests/features.test.ts) | Vitest | Today's plan, grade pacing, badges, celebrations, import and migration, URL routing, the sharing summary, sharing ids and sync codes, answer-choice ordering, subject courses, and the themes: each has a stylesheet block, a matching preview and readable contrast on every surface. Also accounts: the username and password rules, that the app and the server apply the same ones, and which progress a device keeps after each kind of sign-in. |
| [content.test.ts](../app/tests/content.test.ts) | Vitest | The built-in curriculum and bank: unique ids, real skills, skill ids that name their section, complete lessons, valid answers, prerequisite order, subject weights that sum to 1. |
| [content-packs.test.ts](../app/tests/content-packs.test.ts) | Vitest | The pack validator, every shipped pack, the manifest matching the files, the bank growing correctly, and the service worker's build stamp. |
| [ui.smoke.test.ts](../app/tests/ui.smoke.test.ts) | Vitest | Every screen and both question-player modes render to HTML without an error, using minimal stand-ins for browser objects. That includes the sign-in screen, the signed-in Settings, every field lab and the lesson's closing questions. |
| [labs.test.ts](../app/tests/labs.test.ts) | Vitest | The maths behind each lab; that every lab task can be cleared with the lab's own sliders and none is cleared at the start; the integrity of the Reading and Writing lab content; which questions a lesson ends with; and that tables in passages are drawn as tables. |
| [server.test.mjs](../server/test/server.test.mjs) | Node's test runner | The real HTTP server against an in-memory database: save, read, update, delete; recounted figures; access control between students; malformed input; SQL text stored harmlessly; cross-site writes; teacher access and its lockout; running with and without a trusted proxy; the full student list; path traversal. With login on: sign-up, sign-in, recovery, password change, sign-out and account deletion; that no secret is stored unhashed; that device tokens are refused; both guessing limits; temporary passwords. And the backup command, against a database file that is still open. |
| The image check in [ci.yml](../.github/workflows/ci.yml) | Docker, in CI only | The container image builds, serves the app, the dashboard and the API, runs the server as an unprivileged user, and can create an account on three kinds of host storage. |

Content is tested like code. A question with a duplicate id, a missing explanation, an answer that does not validate, or text that refers to "choice B" fails the build.

What the tests do not cover: nothing in the automated suites runs in a real browser. The service worker, the network calls in `ui/sync.ts`, `ui/account.ts` and `ui/contentUpdates.ts`, and click-by-click behaviour inside screens are checked by hand. Two such checks have been made with a scripted headless Chrome against the class server; the scripts are not part of the repository.

- On 2026-11-28: the app opens offline with its pack questions, a new release replaces the old cache and is what an offline student then gets, and sharing works in a browser with no `crypto.randomUUID`.
- On 2026-11-30, with login on, across three browser profiles standing in for three devices: sign-up and the recovery-code step, progress appearing on a second device, sign-out clearing the device, recovery, a device being asked to sign in again after its session ended and keeping its work, a teacher's temporary password, a password change, and account deletion.

The container image has not been built outside CI: there is no Docker on the machine this was developed on. Its file layout, its start script and the pipeline's own checks were run by hand against a copy of that layout first.

## 9. Continuous integration and release

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs on every push to `main`, every tag that starts with `v`, every pull request, and on demand. A newer run on the same branch cancels an older one.

| Job | Steps |
| --- | --- |
| **Student app** | Node 24. `npm ci`, type-check, tests, production build (which also stamps the service worker), `npm audit` on shipped dependencies (fails on high severity). Uploads `app/dist`. |
| **Class server** | Node 22 and Node 24. Runs the tests. There is nothing to install. |
| **Classic SAT Prep site** | Node 24. The same steps as the student app, for [classic/](../classic/). Uploads `classic/dist`. |
| **Container image** | After the app and server jobs pass. Builds the image from the [Dockerfile](../Dockerfile), starts it with login on, and checks it as described in [section 8](#8-testing). On a push, publishes it to GitHub's container registry as `ghcr.io/ramcharanchinni/sat-ascend`, tagged with the commit, plus `latest` from `main` or the tag's own name. A pull request builds and checks the image but publishes nothing. |
| **Release bundle** | Only on a push to `main`, after the app and server jobs pass. Packs `server/` (without its data and tests) with the built app into `sat-ascend-<commit>.tar.gz`, kept for 30 days. |

**The image.** The [Dockerfile](../Dockerfile) has two stages. The first installs the app's build tools and builds the app. The second starts from a small Node.js image and copies in the server's source and the built app; because the server has no dependencies, nothing is installed there except `su-exec`, the tool the start script uses to stop being root. The image listens on port 8787 and keeps its database in `/data`, which must be a volume.

**The bundle** is for hosts that run Node.js but not containers. It is laid out as `server/` and `app/dist/`, which is where the server looks for the app by default. Unpack it, run `npm start` inside `server/`, and it serves both.

**Deployment is not automatic.** The pipeline stops at a published image, because no host has been chosen. [DEPLOYMENT.md](DEPLOYMENT.md) describes what a host must provide, gives a ready set-up for a server of your own in [deploy/](../deploy/), and shows the job to add once a host is chosen.

## 10. Decisions and their trade-offs

| Decision | Why | What it costs |
| --- | --- | --- |
| Progress lives on the device; accounts are optional | Private, works offline, nothing to operate. | Without an account, progress is tied to one device unless the student exports it or uses a sync code, and clearing browser data erases it. |
| Accounts without an email address | Nothing personal is collected from minors, and there is no mail service to run. | No reset by email. A student needs their recovery code or their teacher. |
| Sessions as random tokens checked in the database, not signed tokens | One table lookup; any session can be ended at once by deleting its row. | A database read on every request, which is negligible with SQLite in the same process. |
| The container starts as root and drops to an ordinary user | It works on hosts that mount storage only root can write to, with no set-up by the person deploying. | The image does not declare an unprivileged user, which some scanners flag. The pipeline checks the server process instead. |
| Learning rules as pure functions over one state object | Each rule can be tested alone and behaves the same everywhere. | Every change copies parts of the state; fine at this size. |
| One JSON value in `localStorage` | Simple and synchronous, with no schema to manage. | Limited to a few megabytes, hence the 2,000-attempt cap. |
| A hand-written store and router on React context | No dependencies beyond React. | Any state change re-renders the screen in view. Not a problem at this size. |
| Upload the whole state; last write wins | Uploads are repeatable and the server never merges. | Two devices in use at once overwrite each other. |
| Server recounts facts, accepts model outputs | The dashboard cannot be inflated by editing a total. | Estimates and streaks are still whatever the app reports. |
| A server with no dependencies, on Node's built-in SQLite | Nothing to install, patch or audit. | Needs Node 22.13 or newer, and Node still prints an "experimental" warning for SQLite. One process, one file: it cannot be scaled by running more copies. |
| New questions as static JSON files | Any file host can deliver them; no release needed. | Packs can add questions but not skills or lessons. |
| Answer choices re-ordered each time a question is shown | The position of the right answer can never be memorised. | Question text must never refer to a choice by letter or position; a test enforces this. |
| A hand-written service worker | Three strategies and two caches in about sixty lines, with no build plugin. | One small build step stamps it with a build id. Behaviour in a real browser is not covered by the automated tests. |

## 11. Known limits

These are behaviours worth knowing about before relying on the system. Items 1 to 6 were confirmed against the code on 2026-11-28, and the rest on 2026-12-01.

1. **No merging between devices.** Whichever device uploads last overwrites the server copy. This applies to accounts too. See [section 5](#5-progress-sharing-and-accounts).
2. **Plain `http://` works, with less.** Sharing works over plain HTTP, but nothing is encrypted, so the teacher key and sync codes cross the network in the clear. Browsers also refuse to run a service worker there, so the app cannot be installed or used offline. Serve it over HTTPS for real use. See [SERVER.md](SERVER.md).
3. **A proxy must be declared.** Behind a reverse proxy, set `SAT_TRUST_PROXY`. Without it the server sees every student as the proxy's one address, so the class shares one rate-limit allowance and one wrong-key lockout, and saves are refused unless the proxy passes the `Host` header through unchanged.
4. **No browser-level tests in the automated suites.** See [section 8](#8-testing).
5. **The mountain panorama is always a daylight scene**, including in the three dark themes.
6. **The teacher dashboard has its own small stylesheet.** It does not use the student app's design system or themes.
7. **Sign-up is open.** With login on, anyone who can open the address can create an account, up to 5,000. There are no invitations or class codes.
8. **There is one teacher key.** Everyone who uses the dashboard shares it, and it sees every student. There are no separate teacher accounts or classes.
9. **An account with no saved progress is invisible to the teacher.** A student appears in the dashboard after finishing the first screen. An account abandoned before that can be removed only by its owner.
10. **Limits are counted in memory.** Restarting the server resets the request and guessing limits.
11. **The server cannot enforce HTTPS.** It warns when login is on without a declared proxy, but it is the host's job to refuse plain HTTP.
12. **One copy only.** The database is a file used by one process, so the server must not be scaled out.
13. **The score estimate is not calibrated, and it stops at 1560.** It is built from first tries and limited by what the question bank covers and by the hardest questions the student has answered right, but it has never been compared with real test results, and the difficulty levels behind it are checkers' judgements. Math's whole scale is open; Reading and Writing stops at 760 until it holds at least 8 level-5 questions. See [LEARNING-ENGINE.md](LEARNING-ENGINE.md#6-estimated-score).
14. **The course does not yet reach the top of the exam.** A second set of 189 questions, added on 2026-12-07, gave the course a hard tier (120 questions at level 4, and 10 at level 5 in Math) and passages of up to 146 words, and filled most of the missing topics. It still has no Reading and Writing question at the hardest level, and no graphs or figures. The stage names and target ranges describe the intended course, not what the current questions can deliver.

Problems found in the first review of this code and since fixed: sharing needing HTTPS, per-proxy rate limits, mini-test modules drawn from a single difficulty level, offline students staying on an old version until a cache was renamed by hand, review counts that included questions not yet loaded, a score estimate shown on Progress before there was enough evidence, a confidence label taken from one section only, a dashboard list cut off at 1,000 students, a teacher limit that counted correct requests, and a race that could show a content pack as holding no questions.

## 12. Where to make common changes

| To do this | Change this |
| --- | --- |
| Add a question or a lesson | [CONTENT.md](CONTENT.md) has the steps and the rules the tests enforce. |
| Publish a content pack | Add a file to `app/public/content/packs/`, run `npm run content:manifest`, run the tests. See [CONTENT.md](CONTENT.md). |
| Tune a learning rule | Find the constant in [LEARNING-ENGINE.md](LEARNING-ENGINE.md), change it in `core/`, and update the test that pins it. |
| Add a field to the student's data | Add it to `AppState` in `types.ts`, give it a default in `defaultState`, and handle its absence in `migrate`. If the teacher should see it, add it to `validate.mjs` and `db.mjs` too. |
| Add a screen | Add a member to `Route` in `store.tsx`, add it to the list of plain routes if it should have a URL, add a case in `App.tsx`, and add a render test. |
| Add a way to change state | Write a pure function in `session.ts` and call it through `update`. Do not modify state inside a component. |
| Add or change a field lab | For a maths lab, add its sliders and tasks to `MATH_LABS` in `core/labs.ts`, a drawing in `ui/labs/MathLabs.tsx`, and the skill to `MATH_LAB_FOR_SKILL`. For a word lab, edit the sentences and verdicts in `content/labs.ts`. The tests then check that every task can be cleared and that the content is complete. See [CONTENT.md](CONTENT.md). |
| Add a colour theme | Add the id to `ThemeId` and an entry to `THEMES` in `themes.ts`, and a matching `:root[data-theme='…']` block of colour tokens in `styles.css`. For a dark theme, also add it to the shared dark rule. The tests then check its contrast and its preview. |
| Restyle a component | Change its rule in `styles.css`. Use the tokens for colour, size and spacing instead of new fixed values, so every theme and screen stays consistent. |
| Add an API endpoint | Add the route in `app.mjs`, validation in `validate.mjs`, a prepared statement in `db.mjs`, and a test. Update [SERVER.md](SERVER.md). |
| Change a username or password rule | Change it in both `core/account.ts` and `server/src/validate.mjs`. A test fails if the two disagree. |
| Ship a release | Run `npm run ci`, open a pull request, and merge it once the checks pass. The pipeline publishes the image; putting it on the host is described in [DEPLOYMENT.md](DEPLOYMENT.md). The build stamps the service worker, so students' devices update by themselves. |
| Change what is in the container | Edit the [Dockerfile](../Dockerfile). Anything the server needs at run time must be copied in its second stage. The image check in the pipeline is the test. |
