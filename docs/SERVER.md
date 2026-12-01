# Running the class server

The class server is the optional half of SAT Ascend. It lets a teacher or parent follow the progress of students who choose to share it, and lets a student move their progress to a second device.

This guide is for the person who installs and looks after the server. It covers starting it, the settings, what must be in place before real students use it, what it stores, backups, and the full API. For how the server is built, see [ARCHITECTURE.md](ARCHITECTURE.md#6-the-class-server).

**You do not need the server to use the app.** Without it, students get the whole course and their progress stays on their own device.

## Contents

1. [Start it](#1-start-it)
2. [Settings](#2-settings)
3. [Before real students use it](#3-before-real-students-use-it)
4. [How students and teachers use it](#4-how-students-and-teachers-use-it)
5. [What is stored](#5-what-is-stored)
6. [Looking after the data](#6-looking-after-the-data)
7. [Limits](#7-limits)
8. [API reference](#8-api-reference)
9. [Database reference](#9-database-reference)

## 1. Start it

You need Node.js **22.13 or newer**. The server has no packages to install: it uses the web server and the SQLite database engine built into Node.js.

From the repository root:

```sh
npm --prefix app ci     # once: installs what is needed to build the student app
npm start               # builds the app, then starts the server
```

Or, if the app is already built, from `server/`:

```sh
npm start
```

The server prints where everything is:

```
SAT Ascend server on http://127.0.0.1:8787
  Student app:        http://127.0.0.1:8787/
  Teacher dashboard:  http://127.0.0.1:8787/admin
  Database:           …/server/data/sat-ascend.db
  Teacher key (new):  saved to …/server/data/teacher-key.txt
```

- **The teacher key** is the password for the dashboard. The first start creates a random one and saves it in `server/data/teacher-key.txt`. Open that file, copy the key and paste it into the dashboard's sign-in box.
- **The data folder**, `server/data/`, is created at first start and can be read only by the account that runs the server. It holds the database and the key. Git ignores it.
- Node prints `ExperimentalWarning: SQLite is an experimental feature`. This is expected and harmless.
- If the student app has not been built, the server still runs the API and the dashboard, and says so in the start-up message.

Stop the server with Ctrl+C. It closes the database cleanly before exiting.

## 2. Settings

All settings are environment variables. None is required.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | The port to listen on. |
| `HOST` | `127.0.0.1` | The address to listen on. The default accepts connections from this computer only. |
| `SAT_ADMIN_KEY` | *(a generated key in the data folder)* | The teacher key. Must be at least 16 characters, or the server refuses to start. When set, it is used instead of the key file. |
| `SAT_DATA_DIR` | `server/data` | Where the database and the key file are kept. |
| `SAT_APP_DIR` | `app/dist` beside the server folder | The built student app to serve. |
| `SAT_TRUST_PROXY` | `0` | How many reverse proxies sit in front of the server. Set it to `1` when you use one; see [section 3.2](#32-tell-the-server-about-the-proxy). Leave it at `0` when students connect to the server directly. |

Example:

```sh
PORT=9000 SAT_DATA_DIR=/var/lib/sat-ascend SAT_ADMIN_KEY='a-long-random-phrase-here' npm start
```

Settings are read once, at start-up. Restart the server after changing one.

## 3. Before real students use it

Out of the box the server is set up for trying things on one computer. Three things must be true before a class relies on it.

### 3.1 Serve it over HTTPS

The server speaks plain HTTP and leaves encryption to whatever sits in front of it. Over a plain `http://` address from another computer the app does run, and sharing does work, but:

- **nothing is encrypted.** The teacher key, every sync code and every student's progress cross the network readable by anyone on it;
- **the app cannot be installed or used offline.** Browsers allow the service worker that provides this only on `https://` addresses and on `localhost`;
- copy buttons may not work, because browsers restrict the clipboard in the same way. The app says so and the code can still be copied by hand.

Plain HTTP is fine for trying things out on a network you control. For a class, leave `HOST` at its default and put a reverse proxy that provides HTTPS in front of the server, on the same machine. With [Caddy](https://caddyserver.com), which obtains a certificate automatically, the whole configuration is:

```
class.example.org {
    reverse_proxy 127.0.0.1:8787
}
```

Any proxy or hosting platform that terminates HTTPS will do.

### 3.2 Tell the server about the proxy

When a reverse proxy is in front, start the server with `SAT_TRUST_PROXY=1`:

```sh
SAT_TRUST_PROXY=1 npm start
```

This tells the server to read two things from the headers the proxy adds:

- **Each student's own address**, from `X-Forwarded-For`. The server limits requests per address. Without this setting it sees every student as the proxy, so the whole class shares one allowance, and one person typing wrong teacher keys locks the dashboard for everyone.
- **The site's public name**, from `X-Forwarded-Host`. The server refuses a request that changes data when the page it came from does not belong to this site. Without this setting it can only compare against the `Host` header it receives, so a proxy that rewrites `Host` makes every save fail with *403 Cross-site requests are not allowed*.

Caddy sends both headers by default. In nginx, add:

```
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
client_max_body_size 2m;
```

The last line matters too: the server accepts uploads up to 1.5 MB, and nginx allows only 1 MB unless told otherwise.

Two cautions:

- **Set `SAT_TRUST_PROXY` only when a proxy really is in front, and students cannot reach the server around it.** With the setting on, the server believes the forwarded address. A client that can connect directly could then claim any address and dodge the limits. Leaving `HOST` at `127.0.0.1` guarantees that only the proxy on the same machine can connect.
- If there is a chain of proxies, for example a content delivery network in front of your own proxy, set the number to the length of the chain.

The server prints the setting at start-up, so you can confirm it took effect.

### 3.3 Share the address with your class only

There is no enrolment step. **Anyone who can open the server's address can turn on sharing and appear in the dashboard.** Give the address to your students and not more widely. If an entry appears that you do not recognise, delete it from the dashboard.

Keep the teacher key private. Anyone who has it can see and delete every student's shared progress.

## 4. How students and teachers use it

### Students

A student opens the server's address and gets the normal app. Because a class server is present, two extra things appear:

- **A share option**, on the first screen and in Settings: *Share my progress with my teacher or parent*. It is off unless the student ticks it. While it is on, the app uploads progress about a second and a half after each change.
- **A sync code**, in Settings. A student who wants to continue on another device opens the app there, chooses *Already use SAT Ascend on another device?* and pastes the code. The code works like a password: anyone who has it can read and change that student's progress.

A student can turn sharing off at any time, and can delete their data from the server in Settings. *Delete all data* removes the server copy as well as the copy on the device.

### The teacher dashboard

Open `/admin` and enter the teacher key. The key is remembered only until the browser tab is closed or you press *Sign out*.

The dashboard shows:

- **Four totals**: students sharing, students active in the last 7 days, the average estimated score (counting only students with at least 10 answers) and questions answered.
- **A table of students**, most recently active first, with a search box: status, grade, stage, estimated score, goal, questions answered, accuracy, minutes studied, streak, skills mastered and last activity.
- **Detail for one student**, when you select a row: each skill practised with its mastery, weakest first; test results; and study time for the last 14 days.

A student's status is worked out from when they were last active:

| Status | Meaning |
| --- | --- |
| Not started | Has not answered a question yet. |
| Active | Answered something in the last 3 days. |
| Slowing down | Last active between 3 and 7 days ago. |
| Inactive | Not active for more than 7 days. |

An estimated score is shown only once a student has answered 10 questions.

*Delete this student* removes everything the server holds for that student. It does not touch the student's own device. If they still have sharing on, their next change uploads their progress again.

## 5. What is stored

Only for students who have turned sharing on, the server stores:

| Kept | Detail |
| --- | --- |
| A random id | Made up by the student's device. It is not derived from anything personal. |
| A hash of the student's secret token | The token itself is never stored. |
| Profile | Nickname, grade, target score and, if entered, test date. |
| Progress | Unlocked stage; per skill, the rating and the number of attempts and correct answers; test results; minutes studied per day. |
| Summary figures | Estimated scores, streak, skills mastered, badges earned and reviews due. |
| The full saved state | The same data as a student's exported progress file, including their settings and their recent answers (up to 2,000). This is what a second device downloads. |

The server never receives a real name, an email address, a school or a location, because the app never asks for them. Nicknames that look like an email address or a phone number are refused by the app and again by the server.

The server does not write an access log, and does not record students' network addresses in the database. It holds addresses in memory, briefly, to apply the rate limits.

## 6. Looking after the data

Everything lives in the data folder: `sat-ascend.db` and `teacher-key.txt`. While the server is running you will also see `sat-ascend.db-wal` and `sat-ascend.db-shm`; these belong to the database and hold recent changes.

**Back up.** The simple way is to stop the server and copy the data folder. Stopping it merges recent changes into `sat-ascend.db`. To back up while the server is running, use SQLite's own tool, which takes a consistent copy:

```sh
sqlite3 server/data/sat-ascend.db ".backup '/path/to/backup.db'"
```

Do not copy `sat-ascend.db` by itself while the server is running: recent changes may be missing from it.

**Restore.** Stop the server, put the backed-up `sat-ascend.db` in the data folder, remove any `-wal` and `-shm` files left beside it, and start the server.

**Change the teacher key.** Either set `SAT_ADMIN_KEY`, or delete `teacher-key.txt` so that a new key is created, then restart. The old key stops working at once.

**Delete one student.** Use *Delete this student* in the dashboard, or the student can do it from their own Settings.

**Delete everything.** Stop the server and delete the data folder. A fresh database and key are created at the next start. Students' own devices are not affected.

**Upgrade.** Replace the code and restart. The server creates any missing tables at start-up. There is no mechanism yet for changing an existing table, so a future release that alters the schema will need to come with its own instructions.

**Move to another machine.** Copy the data folder across, as for a backup, and point `SAT_DATA_DIR` at it.

### The release bundle

Every successful build of the `main` branch on GitHub produces `sat-ascend-<commit>.tar.gz`, downloadable from that workflow run for 30 days. It contains the server and the built student app, laid out so that it runs without building anything:

```sh
tar -xzf sat-ascend-abc1234.tar.gz
cd server
npm start
```

## 7. Limits

| Limit | Value | What happens beyond it |
| --- | --- | --- |
| Students | 5,000 | New students are refused with 507. Existing students are unaffected. |
| Size of one upload | 1.5 MB | 413. A full saved state is well under this. |
| API requests | 240 a minute per address | 429 until the minute ends. |
| Wrong teacher keys | 30 a minute per address | 429 for every teacher request from that address, even with the right key, until the minute ends. Requests with the right key are never counted. |
| New students | 300 an hour per address | 429. |
| Students listed in the dashboard | All of them, most recently active first | |
| Tests shown per student | The 200 most recent | |
| Study days returned per student | The 60 most recent; the dashboard shows 14 | |

Limits on what one student may upload: 200 skills, 2,000 tests, 1,500 study days, 2,000 answers and 5,000 review items. An upload beyond any of these is refused with 422.

The server is a single process using one database file. It is meant for a class or a small school, not for many thousands of students at once.

## 8. API reference

All API paths start with `/api/`. Requests and responses are JSON. Responses are never cached.

### Conventions

**Authentication** uses the `Authorization` header:

```
Authorization: Bearer <secret>
```

- For a student endpoint, the secret is that student's token: 48 to 128 hexadecimal characters. The app generates 64.
- For a teacher endpoint, the secret is the teacher key.

**Student ids** are UUIDs chosen by the student's device. There is no sign-up call. The first `PUT` for an id that does not exist creates the student and fixes their token; from then on, only that token works for that id.

**Errors** have a status code and a body with one field:

```json
{ "error": "Not allowed." }
```

| Status | Meaning |
| --- | --- |
| 400 | The body is not valid JSON, the upload was cut off, or the address is malformed. |
| 401 | Credentials are missing or malformed, or the teacher key is wrong. |
| 403 | The token does not match this student, or the request came from another website. |
| 404 | No such student, file or endpoint. |
| 405 | The method is not supported on this path. |
| 413 | The body is larger than 1.5 MB. |
| 415 | The body was not sent as `application/json`. |
| 422 | The body is JSON but fails validation. The message names the field. |
| 429 | Too many requests from this address, or too many wrong teacher keys. |
| 500 | An unexpected error. Details are in the server's output, never in the response. |
| 507 | The server already holds the maximum number of students. |

**Cross-site protection.** A request that is not a `GET` and carries an `Origin` header is refused with 403 unless that origin's host matches the request's `Host` header or, when `SAT_TRUST_PROXY` is set, its `X-Forwarded-Host` header. Requests without an `Origin` header, such as those from scripts and command-line tools, are not affected.

**Client addresses.** Rate limits are applied per client address. That is the address of the connection, unless `SAT_TRUST_PROXY` is set to *N*, in which case it is the *N*th entry from the end of `X-Forwarded-For`. Entries further left were supplied by the client and are ignored.

### `GET /api/health`

No authentication. The app calls this to find out whether a class server is present.

```json
{ "ok": true, "name": "sat-ascend-server", "version": 1 }
```

### `PUT /api/students/:id`

Saves a student's progress, replacing whatever was stored for them. Authenticated with the student's token.

Request body:

```json
{
  "state": { "schemaVersion": 1, "profile": { "nickname": "MathFox", "grade": 10, "targetScore": 1500, "dailyMinutes": 30 }, "unlockedStage": 2, "skills": {}, "review": [], "attempts": [], "tests": [], "studyLog": {}, "settings": {} },
  "summary": { "estTotal": 1080, "estRw": 520, "estMath": 560, "streakDays": 2, "skillsMastered": 1, "badgesEarned": 3, "reviewsDue": 0, "skillNames": { "m-lin-eq": "Linear Equations in One Variable" } }
}
```

- `state` is the app's complete saved state, the `AppState` type in [types.ts](../app/src/core/types.ts). It must contain a `profile`.
- `summary` is optional. It carries the figures that only the app's own rules can produce, and readable names for the skills practised. A figure that is missing or out of range is stored as empty or zero.

The server validates every field, then **recounts** questions answered, correct answers, total minutes and last activity from `state`. It does not take those from the client.

Response: `201` the first time, `200` afterwards.

```json
{ "ok": true, "updatedAt": "2026-11-29T03:59:04.078Z" }
```

### `GET /api/students/:id`

Returns the state last saved, for restoring on another device. Authenticated with the student's token.

```json
{ "state": { "schemaVersion": 1, "…": "…" }, "updatedAt": "2026-11-29T03:59:04.089Z" }
```

Returns 404 when nothing is stored for the id, and 403 when the id exists but the token is wrong.

### `DELETE /api/students/:id`

Deletes everything stored for the student. Authenticated with the student's token. Succeeds whether or not anything was stored.

```json
{ "ok": true, "deleted": true }
```

### `GET /api/admin/students`

Lists every student, most recently active first. Authenticated with the teacher key.

```json
{
  "students": [
    {
      "id": "91c979c3-7ebd-4b3a-a724-0b306c397617",
      "nickname": "MathFox", "grade": 10, "target_score": 1500, "test_date": null,
      "unlocked_stage": 2, "est_total": 1080, "est_rw": 520, "est_math": 560,
      "questions_answered": 8, "questions_correct": 6, "minutes_total": 53.5,
      "streak_days": 2, "skills_mastered": 1, "badges_earned": 3, "reviews_due": 0,
      "last_active": "2026-11-27T10:00:00.000Z",
      "created_at": "2026-11-29T03:59:04.078Z", "updated_at": "2026-11-29T03:59:04.089Z"
    }
  ]
}
```

Teacher endpoints never return a token hash or a student's full saved state.

### `GET /api/admin/students/:id`

One student in detail. Authenticated with the teacher key.

```json
{
  "student": { "id": "…", "nickname": "MathFox", "…": "the same fields as in the list" },
  "skills": [
    { "skill_id": "m-lin-eq", "skill_name": "Linear Equations in One Variable", "rating": 1210, "attempts": 8, "correct": 6, "last_practiced": "2026-11-27T10:00:00.000Z" }
  ],
  "tests": [
    { "test_id": "checkpoint-1", "kind": "checkpoint", "stage": 1, "correct": 9, "total": 10, "scaled": null, "passed": 1, "route": null, "taken_at": "2026-11-26T10:00:00.000Z" }
  ],
  "days": [
    { "day": "2026-11-27", "minutes": 31 }
  ]
}
```

- `kind` is `diagnostic` (the placement check), `checkpoint`, `mock-rw` or `mock-math`.
- `passed` is `1`, `0` or `null`. `route` is `harder`, `easier` or `null`. `scaled` is a 200–800 score for mini-tests and `null` otherwise.
- A skill's mastery percentage is `(rating − 800) ÷ 700`, limited to between 0 and 1.

### `DELETE /api/admin/students/:id`

Deletes one student. Authenticated with the teacher key.

```json
{ "ok": true, "deleted": true }
```

### Everything else

Any path outside `/api/` is a file, served for `GET` and `HEAD` only:

| Path | Serves |
| --- | --- |
| `/admin`, `/admin/…` | The teacher dashboard, from `server/public/`. |
| `/` and anything else | The built student app, from `SAT_APP_DIR`. Files under `assets/` may be cached for a year because their names change with their content. Everything else, including content packs, is checked with the server on each use. |

Every response carries these headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and a `Content-Security-Policy` that allows scripts, styles and images from the server itself only.

## 9. Database reference

The database is one SQLite file with four tables. It is created at first start, runs in write-ahead-log mode and enforces foreign keys. The definitions are in [db.mjs](../server/src/db.mjs).

### `students`

One row per student who has shared.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | TEXT, primary key | The UUID chosen by the student's device. |
| `token_hash` | TEXT | SHA-256 of the student's token, in hexadecimal. |
| `nickname` | TEXT | |
| `grade` | INTEGER | 9 to 12. |
| `target_score` | INTEGER | 400 to 1600. |
| `test_date` | TEXT | `yyyy-mm-dd`, or empty. |
| `unlocked_stage` | INTEGER | 1 to 5. |
| `est_total`, `est_rw`, `est_math` | INTEGER | Estimated scores, from the app's summary. May be empty. |
| `questions_answered`, `questions_correct` | INTEGER | Added up by the server from the per-skill counts. |
| `minutes_total` | REAL | Added up by the server from the study log. |
| `streak_days`, `skills_mastered`, `badges_earned`, `reviews_due` | INTEGER | From the app's summary. |
| `last_active` | TEXT | The latest answer or test time in the upload. |
| `created_at`, `updated_at` | TEXT | First and most recent upload, by the server's clock. |
| `state_json` | TEXT | The complete saved state, as uploaded. |

There is an index on `last_active`.

### `skill_progress`

One row per student and skill practised. Primary key: `student_id`, `skill_id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `student_id` | TEXT | Refers to `students.id`. |
| `skill_id` | TEXT | For example `m-lin-eq`. |
| `skill_name` | TEXT | The readable name the app sent. May be empty. |
| `rating` | INTEGER | The skill rating; see [LEARNING-ENGINE.md](LEARNING-ENGINE.md#3-mastery). |
| `attempts`, `correct` | INTEGER | |
| `last_practiced` | TEXT | |

### `test_results`

One row per test taken. Primary key: `student_id`, `test_id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `student_id` | TEXT | Refers to `students.id`. |
| `test_id` | TEXT | The id the app gave the test. |
| `kind` | TEXT | `diagnostic`, `checkpoint`, `mock-rw` or `mock-math`. |
| `stage` | INTEGER | For checkpoints. |
| `correct`, `total` | INTEGER | |
| `scaled` | INTEGER | For mini-tests. |
| `passed` | INTEGER | 1 or 0, for checkpoints. |
| `route` | TEXT | `harder` or `easier`, for mini-tests. |
| `taken_at` | TEXT | |

### `daily_study`

One row per student and day studied. Primary key: `student_id`, `day`.

| Column | Type | Meaning |
| --- | --- | --- |
| `student_id` | TEXT | Refers to `students.id`. |
| `day` | TEXT | `yyyy-mm-dd`, in the student's local time. |
| `minutes` | REAL | |

Deleting a row from `students` deletes that student's rows in the other three tables. Each upload replaces all of a student's rows in a single transaction, so the tables always describe the same moment as `state_json`.

Dates and times are ISO 8601 text in UTC, except `day` and `test_date`, which are calendar dates.
