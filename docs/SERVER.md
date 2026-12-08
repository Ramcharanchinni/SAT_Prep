# Running the class server

The class server is the optional half of SAT Ascend. It lets a teacher or parent follow students' progress on a dashboard, and lets a student carry their progress to a second device. It works in one of two ways:

- **Without login**, the default. Students use the app with no account. Each student chooses whether to share their progress.
- **With login**, for a site on the public internet. Students sign in with a username and password, and their progress is saved to their account.

This guide is for the person who installs and looks after the server. It covers starting it, the settings, what must be in place before real students use it, what it stores, backups, and the full API. To put it on the internet, read [DEPLOYMENT.md](DEPLOYMENT.md) first. For how the server is built, see [ARCHITECTURE.md](ARCHITECTURE.md#6-the-class-server).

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
  Login:              off (no accounts; set SAT_REQUIRE_LOGIN=1 to turn it on)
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
| `SAT_REQUIRE_LOGIN` | off | Set it to `1` to turn on accounts; see [section 3.4](#34-turn-on-login-for-a-public-site). `true`, `yes` and `on` also work. |

Example:

```sh
PORT=9000 SAT_DATA_DIR=/var/lib/sat-ascend SAT_ADMIN_KEY='a-long-random-phrase-here' npm start
```

Settings are read once, at start-up. Restart the server after changing one.

## 3. Before real students use it

Out of the box the server is set up for trying things on one computer. The first three things below must be true before a class relies on it. The fourth applies when the address is open to the internet.

### 3.1 Serve it over HTTPS

The server speaks plain HTTP and leaves encryption to whatever sits in front of it. Over a plain `http://` address from another computer the app does run, and sharing does work, but:

- **nothing is encrypted.** The teacher key, every password and sync code, and every student's progress cross the network readable by anyone on it;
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

There is no enrolment step. **Anyone who can open the server's address can turn on sharing, or with login on create an account, and appear in the dashboard.** Give the address to your students and not more widely. If an entry appears that you do not recognise, delete it from the dashboard.

Keep the teacher key private. Anyone who has it can see and delete every student's progress, and can reset the password of any account.

### 3.4 Turn on login for a public site

```sh
SAT_REQUIRE_LOGIN=1 SAT_TRUST_PROXY=1 npm start
```

With login on:

- the app opens on a sign-in screen, and nobody can use it from this address without an account;
- progress is saved to the student's account without being asked, and follows them to any device they sign in on;
- the sharing option and sync codes are not offered, and the server refuses uploads that do not come from a signed-in student.

**Login needs HTTPS.** Passwords are sent to the server to be checked. If login is on, the server can be reached from other machines and no proxy has been declared with `SAT_TRUST_PROXY`, the server prints a warning at start-up.

Turning login on later does not convert students who were sharing without an account. Their old entries stay in the dashboard, but their devices can no longer update them. Each such student creates an account, and the progress on their device moves into it. That makes a second entry in the dashboard, so delete the old one.

[DEPLOYMENT.md](DEPLOYMENT.md) walks through a complete public set-up.

## 4. How students and teachers use it

### Students, without login

A student opens the server's address and gets the normal app. Because a class server is present, two extra things appear:

- **A share option**, on the first screen and in Settings: *Share my progress with my teacher or parent*. It is off unless the student ticks it. While it is on, the app uploads progress about a second and a half after each change.
- **A sync code**, in Settings. A student who wants to continue on another device opens the app there, chooses *Already use SAT Ascend on another device?* and pastes the code. The code works like a password: anyone who has it can read and change that student's progress.

A student can turn sharing off at any time, and can delete their data from the server in Settings. *Delete all data* removes the server copy as well as the copy on the device.

### Students, with login

A student opens the server's address and sees a sign-in screen with two tabs.

- **Create account** asks for a username and a password, and for nothing else. A username is 3 to 20 letters, digits, dots, hyphens or underscores. One that looks like an email address or a phone number is refused, so that students do not give those away. A password is at least 8 characters and may not be the username.
- **A recovery code** is then shown, once: 20 characters in four groups. The student must tick *I have saved my recovery code somewhere safe* before they can continue.
- **Sign in** on any device brings back the progress saved to the account.
- **Forgot your password?** takes the username, the recovery code and a new password. The code works once: the student is given a new one, and is signed out on every other device.
- **In Settings** a student can change their password, which signs out their other devices; sign out, which also removes their progress from that device; and delete their account, which removes the account and all its progress from the server.

Progress is uploaded about a second and a half after each change. A student who is offline keeps working, and the upload happens once they are online again.

If a student's session is ended from elsewhere, for example by a password reset, the device asks them to sign in again and keeps the work that was on it.

### The teacher dashboard

Open `/admin` and enter the teacher key. The key is remembered only until the browser tab is closed or you press *Sign out*.

The dashboard shows:

- **Four totals**: students sharing, students active in the last 7 days, the average estimated score (counting only students with at least 10 answers) and questions answered.
- **A table of students**, most recently active first, with a search box that matches nicknames and usernames: status, grade, stage, estimated score, goal, questions answered, accuracy, minutes studied, streak, skills mastered and last activity. A student who has an account has *signs in as* and their username under the nickname.
- **Detail for one student**, when you select a row: each skill practised with its mastery, weakest first; test results; and study time for the last 14 days.

A student's status is worked out from when they were last active:

| Status | Meaning |
| --- | --- |
| Not started | Has not answered a question yet. |
| Active | Answered something in the last 3 days. |
| Slowing down | Last active between 3 and 7 days ago. |
| Inactive | Not active for more than 7 days. |

An estimated score is shown only once a student has answered 10 questions. It is built from each question's first answer only and stops at what the course's questions can measure, 1560 at present, and at one level beyond the hardest questions the student has answered right. A figure the student has reached a limit on may really be higher.

Mastery percentages in the dashboard are on the full scale for every skill. The app measures each skill against its own hardest questions, so a skill a student has mastered there can read as about 60% here.

*Delete this student* removes everything the server holds for that student, including their account if they have one. It does not touch the student's own device. Without login, if they still have sharing on, their next change uploads their progress again. With login, their device asks them to sign in, and the username is free for anyone to register.

*Give a temporary password*, shown for a student who has an account, is for a student who has lost both their password and their recovery code. The server sets a new random password, shows it to you once, and signs the student out everywhere. Tell the student the password; they should change it in Settings after signing in. The recovery code they were given still works.

A student appears in the dashboard once their first progress has been saved, which happens when they finish the first screen. An account that was created and abandoned before that is not listed.

## 5. What is stored

For students who have turned sharing on, and with login on for every student who has finished the first screen, the server stores:

| Kept | Detail |
| --- | --- |
| A random id | Made up by the student's device. It is not derived from anything personal. |
| A hash of the student's secret token | Without login. The token itself is never stored. |
| Profile | Nickname, grade, target score and, if entered, test date. |
| Progress | Unlocked stage; per skill, the rating and the number of attempts and correct answers; test results; minutes studied per day. |
| Summary figures | Estimated scores, streak, skills mastered, badges earned and reviews due. |
| The full saved state | The same data as a student's exported progress file, including their settings and their recent answers (up to 2,000). This is what a second device downloads. |

With login on, it also stores for each account:

| Kept | Detail |
| --- | --- |
| The username | Lower-case. Shown to the teacher. |
| A hash of the password | Made with scrypt, a deliberately slow function, and a random salt. The password itself is never stored and cannot be worked out from the hash in any practical time. |
| A hash of the recovery code | The code itself is never stored. |
| One entry per signed-in device | A hash of that device's session token, when it was created and when it was last used. Removed at sign-out, or after 90 days without use. A student has at most 10. |

The server never receives a real name, an email address, a school or a location, because the app never asks for them. Nicknames and usernames that look like an email address or a phone number are refused by the app and again by the server.

The server does not write an access log, and does not record students' network addresses in the database. It holds addresses in memory, briefly, to apply the rate limits.

## 6. Looking after the data

Everything lives in the data folder: `sat-ascend.db` and `teacher-key.txt`. While the server is running you will also see `sat-ascend.db-wal` and `sat-ascend.db-shm`; these belong to the database and hold recent changes.

**Back up.** While the server is running, from `server/`:

```sh
npm run backup                    # writes server/data/backups/sat-ascend-<date and time>.db
npm run backup -- /path/to/folder # or into a folder you name
```

This asks SQLite for the copy, so it is complete even while students are saving. Move the copy to another machine: a backup on the same disk is lost with the disk. The other way is to stop the server, which merges recent changes into `sat-ascend.db`, and copy the data folder.

Do not copy `sat-ascend.db` by itself while the server is running: recent changes may be missing from it.

In a container the same command is `node src/backup.mjs`; see [DEPLOYMENT.md](DEPLOYMENT.md#10-backups-updates-and-going-back-a-version).

**Restore.** Stop the server, put the backup in the data folder under the name `sat-ascend.db`, remove any `-wal` and `-shm` files left beside it, and start the server.

**Change the teacher key.** Either set `SAT_ADMIN_KEY`, or delete `teacher-key.txt` so that a new key is created, then restart. The old key stops working at once.

**Delete one student.** Use *Delete this student* in the dashboard, or the student can do it from their own Settings. Backups made earlier still hold that student; delete those too if the student asked for their data to be removed.

**Delete everything.** Stop the server and delete the data folder. A fresh database and key are created at the next start. Students' own devices are not affected.

**Upgrade.** Replace the code and restart. The server creates any missing tables at start-up, which is how the two account tables arrive in a database made before accounts existed. There is no mechanism yet for changing an existing table, so a future release that alters the schema will need to come with its own instructions.

**Move to another machine.** Copy the data folder across, as for a backup, and point `SAT_DATA_DIR` at it.

### The release bundle

Every successful build of the `main` branch on GitHub publishes a container image, described in [DEPLOYMENT.md](DEPLOYMENT.md#2-what-the-pipeline-does). For a host that runs Node.js but not containers, the same build produces `sat-ascend-<commit>.tar.gz`, downloadable from that workflow run for 30 days. It contains the server and the built student app, laid out so that it runs without building anything:

```sh
tar -xzf sat-ascend-abc1234.tar.gz
cd server
npm start
```

## 7. Limits

| Limit | Value | What happens beyond it |
| --- | --- | --- |
| Students | 5,000 | New students, or with login on new accounts, are refused with 507. Existing students are unaffected. |
| Size of one upload | 1.5 MB | 413. A full saved state is well under this. |
| API requests | 240 a minute per address | 429 until the minute ends. |
| Wrong teacher keys | 30 a minute per address | 429 for every teacher request from that address, even with the right key, until the minute ends. Requests with the right key are never counted. |
| New students or new accounts | 300 an hour per address | 429. |
| Wrong passwords or recovery codes, from one address | 20 a minute | 429 for every sign-in from that address until the minute ends. |
| Wrong passwords or recovery codes, for one username | 10 in 15 minutes | 429 for every sign-in to that username, even with the right password, until the 15 minutes end. |
| Signed-in devices per student | 10 | Signing in on an eleventh signs out the one used least recently. |
| A signed-in device left unused | 90 days | It must sign in again. |
| Students listed in the dashboard | All of them, most recently active first | |
| Tests shown per student | The 200 most recent | |
| Study days returned per student | The 60 most recent; the dashboard shows 14 | |

Limits on what one student may upload: 200 skills, 2,000 tests, 1,500 study days, 2,000 answers, 5,000 review items and 5,000 first-try records. An upload beyond any of these is refused with 422.

The request limits are counted in memory, so they start again when the server restarts.

The server is a single process using one database file. It is meant for a class or a small school, not for many thousands of students at once. Run one copy only.

## 8. API reference

All API paths start with `/api/`. Requests and responses are JSON. Responses are never cached.

### Conventions

**Authentication** uses the `Authorization` header:

```
Authorization: Bearer <secret>
```

- For a student endpoint, the secret is that student's token: 48 to 128 hexadecimal characters. Without login it is the *device token* the app made for itself, 64 characters. With login it is the *session token* the server returned when the student signed in, also 64 characters.
- For a teacher endpoint, the secret is the teacher key.

**Student ids** are UUIDs. Without login the student's device chooses one, and there is no sign-up call: the first `PUT` for an id that does not exist creates the student and fixes their token; from then on, only that token works for that id. With login the server chooses the id when the account is created, and returns it with every session token.

**A record that belongs to an account can be reached only with one of that account's session tokens.** With login on, a device token is refused everywhere with 401.

**Errors** have a status code and a body with one field:

```json
{ "error": "Not allowed." }
```

| Status | Meaning |
| --- | --- |
| 400 | The body is not valid JSON, the upload was cut off, or the address is malformed. |
| 401 | Credentials are missing or malformed; the teacher key, password or recovery code is wrong; or the session has ended and the student must sign in again. |
| 403 | The token does not match this student, or the request came from another website. |
| 404 | No such student, file or endpoint. |
| 405 | The method is not supported on this path. |
| 409 | The username is already taken. |
| 413 | The body is larger than 1.5 MB. |
| 415 | The body was not sent as `application/json`. |
| 422 | The body is JSON but fails validation. The message names the field. |
| 429 | Too many requests from this address, or too many wrong teacher keys, passwords or recovery codes. |
| 500 | An unexpected error. Details are in the server's output, never in the response. |
| 507 | The server already holds the maximum number of students or accounts. |

**Cross-site protection.** A request that is not a `GET` and carries an `Origin` header is refused with 403 unless that origin's host matches the request's `Host` header or, when `SAT_TRUST_PROXY` is set, its `X-Forwarded-Host` header. Requests without an `Origin` header, such as those from scripts and command-line tools, are not affected.

**Client addresses.** Rate limits are applied per client address. That is the address of the connection, unless `SAT_TRUST_PROXY` is set to *N*, in which case it is the *N*th entry from the end of `X-Forwarded-For`. Entries further left were supplied by the client and are ignored.

### `GET /api/health`

No authentication. The app calls this to find out whether a class server is present, and whether it expects students to sign in.

```json
{ "ok": true, "name": "sat-ascend-server", "version": 1, "login": false }
```

### Accounts: `/api/auth/…`

These endpoints exist only when the server was started with `SAT_REQUIRE_LOGIN`. Otherwise each answers 404.

Three of them return a **session**: the student's id, a new session token for this device, and the username.

```json
{ "id": "5b1c…", "token": "64 hexadecimal characters", "username": "trailfox" }
```

The token is shown once. The server keeps only its hash. Use it as the bearer secret for the student endpoints below and for the account endpoints that need a signed-in student.

| Endpoint | Body | Answers |
| --- | --- | --- |
| `POST /api/auth/register` | `{ "username", "password" }` | `201` with a session and a `recoveryCode`, such as `K7QMX-2B9RT-HWN4D-P6VZC`. `409` if the username is taken, `422` if the username or password breaks a rule, `507` if the server is full. |
| `POST /api/auth/login` | `{ "username", "password" }` | `200` with a session. `401` *Wrong username or password.* for an unknown username and for a wrong password alike. |
| `POST /api/auth/recover` | `{ "username", "recoveryCode", "newPassword" }` | `200` with a session and a new `recoveryCode`. Every other session of that student is ended. `401` if the username and code do not match. |
| `POST /api/auth/password` | `{ "currentPassword", "newPassword" }`, signed in | `200` `{ "ok": true }`. Every other session of that student is ended; this one continues. `401` if the current password is wrong. |
| `POST /api/auth/logout` | none, signed in | `200` `{ "ok": true }`. Ends this session only. |
| `DELETE /api/auth/account` | none, signed in | `200` `{ "ok": true }`. Deletes the account, its sessions and its progress. |

Rules the server applies:

- **Usernames** are trimmed and lower-cased, and must be 3 to 20 characters from `a–z`, `0–9`, `.`, `-` and `_`, starting with a letter or digit. A username with seven or more digits in a row, with or without hyphens between them, is refused as a phone number. An `@` is not an allowed character, so an email address cannot be a username.
- **Passwords** are 8 to 128 characters and may not equal the username. There are no rules about capitals or symbols.
- **Recovery codes** are accepted in any letter case, with or without the hyphens.
- **An unknown username takes as long to refuse as a wrong password**, so the two cannot be told apart by timing either.
- **Wrong tries are limited** per address and per username; see [section 7](#7-limits).

### `PUT /api/students/:id`

Saves a student's progress, replacing whatever was stored for them. Authenticated with the student's token, as are the two endpoints after it.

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

Deletes the progress stored for the student. Authenticated with the student's token. Succeeds whether or not anything was stored. It does not delete an account: that is `DELETE /api/auth/account`.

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
      "created_at": "2026-11-29T03:59:04.078Z", "updated_at": "2026-11-29T03:59:04.089Z",
      "username": null
    }
  ]
}
```

`username` is the name the student signs in with, or `null` for a student without an account.

Teacher endpoints never return a token hash, a password hash, a recovery-code hash or a student's full saved state.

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

Deletes one student: their progress and, if they have one, their account and its sessions. Authenticated with the teacher key.

```json
{ "ok": true, "deleted": true }
```

### `POST /api/admin/students/:id/password`

Sets a new random password for the student's account and ends all of that student's sessions. Authenticated with the teacher key. No body.

```json
{ "username": "trailfox", "temporaryPassword": "k7qm-2b9r-hwn4" }
```

The password is returned once and stored only as a hash. Answers 404 for a student who has no account.

### Everything else

Any path outside `/api/` is a file, served for `GET` and `HEAD` only:

| Path | Serves |
| --- | --- |
| `/admin`, `/admin/…` | The teacher dashboard, from `server/public/`. |
| `/` and anything else | The built student app, from `SAT_APP_DIR`. Files under `assets/` may be cached for a year because their names change with their content. Everything else, including content packs, is checked with the server on each use. |

Every response carries these headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and a `Content-Security-Policy` that allows scripts, styles and images from the server itself only.

## 9. Database reference

The database is one SQLite file with six tables. It is created at first start, runs in write-ahead-log mode and enforces foreign keys. The definitions are in [db.mjs](../server/src/db.mjs).

### `students`

One row per student whose progress has been saved.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | TEXT, primary key | The student's UUID. |
| `token_hash` | TEXT | SHA-256 of the student's device token, in hexadecimal. For a student with an account it holds the word `account`, which no token hashes to. |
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

Deleting a row from `students` deletes that student's rows in the three tables above. Each upload replaces all of a student's rows in a single transaction, so the tables always describe the same moment as `state_json`.

### `accounts`

One row per account. Used only with login on.

| Column | Type | Meaning |
| --- | --- | --- |
| `username` | TEXT, primary key | Lower-case. |
| `student_id` | TEXT, unique | The student's UUID, chosen by the server. |
| `password_hash` | TEXT | `scrypt$N$r$p$salt$hash`. The cost settings are stored with the hash so that they can be raised later without locking anyone out. |
| `recovery_hash` | TEXT | SHA-256 of the recovery code, in hexadecimal. |
| `created_at`, `updated_at` | TEXT | |

### `sessions`

One row per signed-in device. Used only with login on.

| Column | Type | Meaning |
| --- | --- | --- |
| `token_hash` | TEXT, primary key | SHA-256 of the session token, in hexadecimal. |
| `student_id` | TEXT | |
| `created_at` | TEXT | When the device signed in. |
| `last_used` | TEXT | Updated at most once an hour. |

There is an index on `student_id`.

Neither table refers to `students`, because an account exists before its student has saved any progress. The server deletes a student's account and sessions itself, in the same transaction as the progress.

Dates and times are ISO 8601 text in UTC, except `day` and `test_date`, which are calendar dates.
