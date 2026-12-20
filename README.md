# SAT Ascend

SAT Ascend is a step-by-step SAT prep course that takes a student from 9th-grade foundations to a 1500+ score. It has two parts:

- **The student app** ([app/](app/)) is a web app that installs on a phone or laptop and keeps working offline. By itself it needs no account and no server: all progress is saved on the student's own device.
- **The class server** ([server/](server/)) is optional. It stores a copy of students' progress so a teacher or parent can follow it on a dashboard, and so a student can continue on a second device. It can be run for a class, where each student chooses whether to share, or on the public internet, where students sign in with a username and password.

To put it online for students outside your own network, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Every lesson, passage and question is original, written for this project in the style of the digital SAT.

This repository also holds **Classic SAT Prep** ([classic/](classic/)), a separate practice site for the older paper-and-pencil SAT: long passages with numbered lines, four timed sections and the 1600-point scale. It shares nothing with SAT Ascend but the repository. See [classic/README.md](classic/README.md).

> SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this app.

## What the app does

| Area | What a student gets |
| --- | --- |
| Course | Five stages, from *Foundations* (target 900–1050) to *Elite 1500+* (target 1450–1600). 27 skills across the 8 subject areas the digital SAT tests. |
| Lessons | Every skill has a lesson taken one step at a time: overview, key ideas, strategy, a worked example revealed step by step, common traps, a 1500+ tip, and two real questions to answer before leaving. Twelve skills also have a hands-on *field lab*: sliders that move a line, a parabola, a circle or a triangle, a balance of mean and median, and tap-and-sort exercises for punctuation, transitions, agreement and reading. |
| Vocabulary | 80 words that Reading and Writing passages and answer choices lean on, in eight sets. Study them as cards, then fill the blank in a sentence; a word is known after two right answers in a row. |
| Practice | Short sets that adapt to the student's level, with hints, a reason for each wrong choice and a full explanation after every answer. |
| Subject courses | The same skills grouped by subject, with the student's highest-value subjects ranked first. |
| Tests | A short placement check, a 10-question checkpoint at the end of each stage (80% to pass), and timed two-module mini-tests that route to a harder or easier second module like the real exam. |
| Review | Missed questions come back after 1, 3, 7 and 14 days until the student gets them right. |
| Progress | An estimated score on an altimeter dial, mastery per skill, streaks, 16 badges drawn as stitched patches and a 14-day study chart. The estimate counts only a student's first try at each question, and stops at what the course's questions can measure (1560 at present) and at one level beyond the hardest questions the student has answered right. |
| Motivation | Three daily quests, a trail rank that grows with every question tried, an in-a-row streak during practice, and keyboard shortcuts for answering. |
| New questions | Extra questions arrive as *content packs*: JSON files the app downloads by itself, so the question bank grows without a new release. |
| Look | The app is drawn as a trail map: a mountain panorama on Home, the course as a route of camps and waypoints, buttons like painted signs. Twelve colour themes, nine light and three dark, repaint all of it, and every one is tested for readable contrast. |
| Wellbeing | Break reminders, a late-night reminder, a capped daily goal and a nudge when a student is guessing too fast. |
| Accounts | Optional, and chosen by whoever runs the server. A student signs in with a username and a password, with no email address, and finds their progress on any device. A recovery code, or the teacher, resets a forgotten password. |
| Privacy | A nickname only. The app never asks for a real name, email, school or location. Without accounts, sharing with a teacher is off unless the student turns it on. |

Size of the course on 2026-12-07: 5 stages, 8 subject areas, 27 skills, 302 built-in questions and 42 more in the first content pack (*November 2026*). Every answer key has been confirmed by a checker who solved the question without seeing it.

## Quick start

You need [Node.js](https://nodejs.org) 22.13 or newer. Continuous integration builds the app on Node 24 and tests the server on Node 22 and 24.

### Run the student app by itself

```sh
cd app
npm ci
npm run dev
```

Open the address Vite prints (normally `http://localhost:5173`). Nothing else is needed; progress is saved in the browser.

### Run the app with the class server

```sh
npm --prefix app ci     # once, to install the app's build tools
npm start               # builds the app, then starts the server
```

The server prints three things when it starts:

- the student app, at `http://127.0.0.1:8787/`
- the teacher dashboard, at `http://127.0.0.1:8787/admin`
- where the **teacher key** is. The first start creates one and saves it in `server/data/teacher-key.txt`. Type it into the dashboard to sign in.

The server has no dependencies to install. It listens only on this computer until you change `HOST`; see [docs/SERVER.md](docs/SERVER.md) before you put it in front of a class.

To try sign-in on your own computer, start it with `SAT_REQUIRE_LOGIN=1 npm start`. The app then opens on a sign-in screen.

### Work on both at once

```sh
npm --prefix server start      # terminal 1: API on port 8787
npm --prefix app run dev       # terminal 2: app with hot reload
```

The app's development server forwards every `/api` request to port 8787, so sharing works while you edit.

## Commands

Run these from the repository root.

| Command | What it does |
| --- | --- |
| `npm run ci` | Everything CI runs: type-check, tests and build for the app; server tests; then type-check, tests and build for the Classic site. |
| `npm run ci:app` | Type-check, test and build the student app. |
| `npm run ci:server` | Run the class server's tests. |
| `npm run ci:classic` | Type-check, test and build the Classic SAT Prep site. |
| `npm start` | Build the app and start the class server, which then serves both. |

Inside [app/](app/):

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload. |
| `npm test` | Unit tests and render tests (Vitest). |
| `npm run typecheck` | TypeScript, strict mode, no output files. |
| `npm run build` | Rebuild the content manifest, type-check, write the production build to `app/dist`, and stamp the service worker with a build id. |
| `npm run preview` | Serve the production build locally. |
| `npm run content:manifest` | Rebuild `public/content/manifest.json` after you add or edit a content pack. |

Inside [server/](server/): `npm start` runs the server, `npm test` runs its tests, and `npm run backup` writes a copy of the database while the server is running.

## Repository layout

```
SAT_Prep/
├── app/                      Student app (React 19, TypeScript, Vite)
│   ├── src/
│   │   ├── core/             Learning rules as pure TypeScript: no React, no browser calls except storage
│   │   ├── content/          The curriculum (stages, subjects, skills, lessons) and built-in questions
│   │   ├── ui/               React screens, components, the app store, network calls
│   │   ├── styles.css        The design system: tokens, components and the twelve colour themes
│   │   └── main.tsx          Entry point; registers the service worker in production
│   ├── public/
│   │   ├── content/          Content packs and their manifest, fetched by the app at run time
│   │   ├── sw.js             Service worker: makes the app work offline
│   │   └── manifest.webmanifest
│   ├── scripts/              Build steps: the pack manifest and the service worker's build id
│   └── tests/                Vitest suites
├── server/                   Optional class server (Node.js, no dependencies, SQLite)
│   ├── src/                  index.mjs (start-up), app.mjs (HTTP), db.mjs (SQLite), validate.mjs (input checks),
│   │                         accounts.mjs (passwords and sessions), backup.mjs (database backup)
│   ├── public/               Teacher dashboard: admin.html, admin.js, admin.css
│   ├── test/                 API and database tests
│   └── data/                 Created at first start: the database and the teacher key. Never committed.
├── classic/                  Classic SAT Prep: a separate site for the paper-format SAT (React, Tailwind, KaTeX)
├── deploy/                   A ready set-up for a server of your own: Docker Compose, Caddy for HTTPS, the container's start script
├── docs/                     The documents listed below
├── Dockerfile                Builds the app and the class server into one container image
├── .github/workflows/        ci.yml: the checks and the container image. pages.yml: the app on GitHub Pages
├── LICENSE                   MIT licence
└── package.json              Root scripts that run both halves
```

## Documentation

| Document | Read it when you want to |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Understand how the pieces fit together and why: layers, state, storage, offline behaviour, content delivery, sharing, the server, security, tests and CI. |
| [docs/LEARNING-ENGINE.md](docs/LEARNING-ENGINE.md) | Look up or change a learning rule: mastery, question selection, score estimates, review timing, recommendations, badges and the guardrails. Every number is listed with the file it lives in. |
| [docs/CONTENT.md](docs/CONTENT.md) | Write lessons or questions, or publish a content pack. |
| [docs/SERVER.md](docs/SERVER.md) | Run the class server for real students: settings, HTTPS, accounts, the API, the database, backups and deleting data. |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Publish SAT Ascend on the internet with sign-in: what the pipeline builds, what a host must provide, a walk-through for your own server, phones, and a checklist before inviting students. |
| [classic/README.md](classic/README.md) | Run, understand or extend the separate Classic SAT Prep site. |

## Checks

The same checks run locally (`npm run ci`) and on every push and pull request:

- **Type-check**: TypeScript in strict mode, with unused variables and parameters treated as errors.
- **App tests**: the learning rules, every guardrail, the integrity of all content, the content-pack validator, the text contrast of every colour theme, and a render of every screen.
- **Build**: the production bundle, with the content manifest rebuilt first.
- **Server tests**: the API against an in-memory database, including access control, accounts and password guessing, malformed input, cross-site requests, rate limits, running behind a proxy, path traversal, and the backup command.
- **Dependency audit** (CI only): `npm audit` on the packages that ship to students.
- **Container image** (CI only): the image is built and started, and must serve the app and create an account.

A push to `main` that passes also publishes that container image to GitHub's registry, and produces one downloadable bundle holding the server and the built app. A second workflow publishes the student app, with no server, to GitHub Pages. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Licence

SAT Ascend is released under the [MIT licence](LICENSE). You may use, copy, change and share it, including the lessons and questions, as long as the copyright notice stays with it.

The licence covers this project's own code and content. It does not cover the SAT name: SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this app.
