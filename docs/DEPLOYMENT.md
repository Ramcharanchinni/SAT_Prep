# Publishing SAT Ascend

This guide is for the person who puts SAT Ascend on the internet for students outside their own network. It covers what the pipeline builds for you, what a host must provide, how to run it on a server of your own or on a hosting platform, how students sign in, and how the app reaches phones.

It assumes you can use a command line. It does not assume you have run a public website before.

Related documents: [SERVER.md](SERVER.md) is the reference for every server setting and the API. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the system is built.

## Contents

1. [What you are publishing](#1-what-you-are-publishing)
2. [What the pipeline does](#2-what-the-pipeline-does)
3. [What any host must provide](#3-what-any-host-must-provide)
4. [Settings for a public site](#4-settings-for-a-public-site)
5. [Option A: a server of your own](#5-option-a-a-server-of-your-own)
6. [Option B: a hosting platform](#6-option-b-a-hosting-platform)
7. [Deploying automatically](#7-deploying-automatically)
8. [How students sign in](#8-how-students-sign-in)
9. [Phones and tablets](#9-phones-and-tablets)
10. [Backups, updates and going back a version](#10-backups-updates-and-going-back-a-version)
11. [Before you invite students](#11-before-you-invite-students)
12. [The app on GitHub Pages](#12-the-app-on-github-pages)

## 1. What you are publishing

One program, packaged as one container image. It serves three things from one address:

| Address | What it is |
| --- | --- |
| `/` | The student app. |
| `/admin` | The teacher dashboard, opened with the teacher key. |
| `/api/…` | The API the other two use. |

It keeps everything it knows in one folder, `/data`: a SQLite database file and, unless you supply your own, the teacher key.

There are two simpler ways to publish, which this guide does not cover further:

- **The app with no server.** Upload the `app/dist` folder to any static file host. Students get the whole course, saved on their own device, with no sign-in, no dashboard and nothing for you to run. This repository does that on GitHub Pages; see [section 12](#12-the-app-on-github-pages).
- **Classic SAT Prep**, the separate paper-format site, is static files only. Upload `classic/dist` to any static file host.

## 2. What the pipeline does

The pipeline is [.github/workflows/ci.yml](../.github/workflows/ci.yml). It runs on GitHub's machines; you do not need Docker on your own computer.

| When | What runs | What is published |
| --- | --- | --- |
| A pull request is opened or updated | Type-check, tests and build for the app and the Classic site. Server tests on Node 22 and 24. The container image is built and started, and must serve the app, the dashboard and the API, and create an account. | Nothing. |
| A change reaches `main` | The same checks. | The image, tagged `latest` and with the first seven characters of the commit, for example `3f9c2ab`. Also a downloadable bundle of the server and the built app. |
| You push a tag that starts with `v` | The same checks. | The image, tagged with the tag's name, for example `v1.0.0`, and with the commit. |
| You press *Run workflow* on GitHub | The same checks. | Nothing. |

Nothing is published unless every check passes.

The image check starts the image three ways, because hosts differ: with a data volume Docker creates, with a data folder that only the administrator account can write to, and as an ordinary user from the start. All three must be able to save an account.

**Where the image is.** GitHub's container registry, under your account:

```
ghcr.io/ramcharanchinni/sat-ascend
```

**The first time it is published, the image is private.** A host cannot download a private image without signing in. Choose one:

- Make it public: on GitHub, open your profile, then *Packages*, then *sat-ascend*, then *Package settings*, then *Change visibility*. The image contains only what is already in this public repository.
- Keep it private, and sign the host in to the registry with a GitHub personal access token that has the `read:packages` permission: `docker login ghcr.io -u <your GitHub username>`.

**To publish a numbered version**, tag a commit on `main` and push the tag:

```sh
git tag v1.0.0
git push origin v1.0.0
```

The pipeline does not put the image on a host. [Section 7](#7-deploying-automatically) shows how to add that step once you have chosen one.

## 3. What any host must provide

| Need | Why |
| --- | --- |
| **It runs a container image.** | That is what the pipeline produces. A host that runs Node.js 22.13 or newer can use the release bundle instead; see [SERVER.md](SERVER.md#the-release-bundle). |
| **HTTPS.** | Passwords must not cross the internet unencrypted, and browsers allow installing the app and using it offline only on `https://` addresses. The server itself speaks plain HTTP, so the host, or a proxy you run beside it, provides HTTPS. |
| **Storage that survives a restart, mounted at `/data`.** | Every account and all saved progress are in that folder. On a host without it, each new deployment starts with an empty database. |
| **Exactly one copy running.** | The database is a file used by one process. Two copies would each have their own, and students would see their progress come and go. Turn off automatic scaling. |
| **A way to set environment variables.** | The settings in the next section. |

The server listens on port 8787. A host that chooses the port itself and passes it in `PORT` works without any change.

For a health check, use `GET /api/health`. It answers `200` when the server is ready.

## 4. Settings for a public site

| Variable | Set it to | What it does |
| --- | --- | --- |
| `SAT_REQUIRE_LOGIN` | `1` | Turns on accounts. Students must sign in with a username and password, and their progress is saved to the account. Without it, anyone who opens the address can use the app with no account. |
| `SAT_ADMIN_KEY` | A long random string, at least 16 characters | The teacher key, which opens the dashboard. Make one with `openssl rand -base64 32`. If you do not set it, the server makes one at first start and saves it in `/data/teacher-key.txt`. |
| `SAT_TRUST_PROXY` | `1` on almost every host | The number of proxies between students and the server. Whatever provides HTTPS is one. With the wrong number the server may mistake the whole class for one visitor and slow everyone down together, or refuse saves as cross-site requests. [SERVER.md](SERVER.md#32-tell-the-server-about-the-proxy) explains it. |

Treat the teacher key as a password. Anyone who has it can see every student's progress, delete students and reset their passwords. Store it in the host's secret settings, not in a file you commit.

## 5. Option A: a server of your own

This runs the app on one Linux machine you rent or own, with [Caddy](https://caddyserver.com) in front of it. Caddy obtains an HTTPS certificate by itself and renews it.

You need:

- a Linux machine with a public address. The smallest size most providers sell is enough for a class;
- [Docker Engine](https://docs.docker.com/engine/install/) installed on it;
- a domain name, with a DNS record of type A pointing at the machine's address;
- ports 80 and 443 open to the internet.

On the machine:

**1. Make a folder and fetch the two files in [deploy/](../deploy/).**

```sh
mkdir sat-ascend && cd sat-ascend
curl -fsSLO https://raw.githubusercontent.com/Ramcharanchinni/SAT_Prep/main/deploy/docker-compose.yml
curl -fsSLO https://raw.githubusercontent.com/Ramcharanchinni/SAT_Prep/main/deploy/Caddyfile
```

**2. Write your two settings into a file named `.env` in the same folder.**

```sh
echo "SITE_ADDRESS=study.example.org" > .env
echo "SAT_ADMIN_KEY=$(openssl rand -base64 32)" >> .env
chmod 600 .env
```

Use your own domain name. Open `.env` to read the teacher key; you will need it to sign in to the dashboard.

**3. Start it.**

```sh
docker compose up -d
```

**4. Check it.**

```sh
docker compose ps          # the app should be "healthy" within a minute
docker compose logs app    # the server's start-up message
```

Open `https://study.example.org`. You should see the sign-in screen. Open `https://study.example.org/admin` and enter the teacher key.

The first visit can take a few seconds while Caddy obtains the certificate. If it fails, the DNS record or the open ports are the usual cause, and `docker compose logs caddy` says which.

[docker-compose.yml](../deploy/docker-compose.yml) already sets `SAT_REQUIRE_LOGIN` and `SAT_TRUST_PROXY`, keeps the database in a Docker volume, restarts both programs if they stop or the machine reboots, and does not expose the app's own port: only Caddy can reach it.

## 6. Option B: a hosting platform

Container hosting platforms run the image for you and provide the HTTPS address. Fly.io, Render and Railway are three; there are many. Their plans and prices change, so check them against [section 3](#3-what-any-host-must-provide) yourself. The two requirements that rule platforms out are **storage that survives a restart** and **one copy that stays running**. Free plans often lack the first. Platforms built to start a copy per request, or to stop the program when nobody is visiting, are a poor fit.

Whatever the platform calls each step, you will:

1. Create a service from an existing image: `ghcr.io/ramcharanchinni/sat-ascend:latest`. If the image is private, give the platform the registry sign-in from [section 2](#2-what-the-pipeline-does).
2. Add persistent storage, a "volume" or "disk", mounted at `/data`.
3. Set the three variables in [section 4](#4-settings-for-a-public-site).
4. Set the number of copies to 1 and turn off automatic scaling.
5. Set the health check to `/api/health`, and the port to 8787 if the platform asks for one.

Then open the address the platform gives you and check it as in step 4 of the previous section.

You do not need to do anything about file permissions on the volume. The container starts as the administrator only long enough to give `/data` to the unprivileged user the server runs as.

## 7. Deploying automatically

Until you add a step, publishing a new version to students is something you do by hand: `docker compose pull && docker compose up -d` on your server, or the platform's *redeploy* button.

To have the pipeline do it, add a job to the end of [ci.yml](../.github/workflows/ci.yml). Passwords and keys go in the repository's *Settings*, under *Secrets and variables*, then *Actions*. Never write them into the file.

**A platform with a deploy hook.** Most platforms give each service a private web address that redeploys it when called. Save it as a secret named `DEPLOY_HOOK_URL`:

```yaml
  deploy:
    name: Deploy
    needs: image
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Ask the host to fetch the new image
        run: curl --fail --silent --show-error --request POST "${{ secrets.DEPLOY_HOOK_URL }}"
```

**A server of your own.** Create a key pair for deployments only, add its public half to `~/.ssh/authorized_keys` on the server, and save three secrets: `DEPLOY_SSH_KEY` (the private half), `DEPLOY_TARGET` (for example `deploy@study.example.org`) and `DEPLOY_HOST_KEY` (the output of `ssh-keyscan study.example.org`, which lets the pipeline confirm it is talking to your server):

```yaml
  deploy:
    name: Deploy
    needs: image
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Fetch the new image on the server and restart
        env:
          SSH_KEY: ${{ secrets.DEPLOY_SSH_KEY }}
          HOST_KEY: ${{ secrets.DEPLOY_HOST_KEY }}
          TARGET: ${{ secrets.DEPLOY_TARGET }}
        run: |
          mkdir -p ~/.ssh && chmod 700 ~/.ssh
          printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
          printf '%s\n' "$HOST_KEY" > ~/.ssh/known_hosts
          ssh "$TARGET" 'cd sat-ascend && docker compose pull && docker compose up -d'
```

Both examples name an environment, `production`. In the repository's *Settings*, under *Environments*, you can require your approval before any job that uses it runs. Each deployment then waits for you to press a button.

Neither example has been run against a real host, because none has been chosen. Treat the first run as a test.

## 8. How students sign in

With `SAT_REQUIRE_LOGIN=1`, the app opens on a sign-in screen.

- **Creating an account** takes a username and a password, and nothing else. There is no email address, because students are minors and the app is built to hold as little about them as it can. A username that looks like an email address or a phone number is refused.
- **A recovery code** is shown once, when the account is created. The student must tick a box saying they have saved it before they can go on. It is the only way for a student to reset a forgotten password by themselves.
- **Progress is saved to the account** a moment after each change. Signing in on another device brings it back. Signing out removes the student's progress from that device.
- **A forgotten password** has two cures. The student uses *Forgot your password?* with their recovery code. Or the teacher selects the student in the dashboard and presses *Give a temporary password*, tells the student what it is, and the student changes it in Settings.
- **A student can delete their account** in Settings. That removes the account and all its progress from the server.

Things to know before you rely on it:

- **Anyone who can open the address can create an account.** There is no invitation step. The server stops at 5,000 accounts, and at 300 new accounts an hour from one network address.
- **You cannot reset a password by email**, because there is no email. A student who has lost both the password and the recovery code needs the teacher.
- **A student appears in the dashboard after they finish the first screen**, where they choose a nickname. An account that was created and then abandoned before that point does not appear.

The rules, limits and API are in [SERVER.md](SERVER.md#4-how-students-and-teachers-use-it).

## 9. Phones and tablets

**The web app installs from the browser, today, with nothing more to build.** Once the site is on HTTPS:

| Device | How a student installs it |
| --- | --- |
| Android, Chrome | Open the site, open the browser menu, choose *Install app* or *Add to Home screen*. |
| iPhone or iPad, Safari | Open the site, press *Share*, choose *Add to Home Screen*. |
| Laptop, Chrome or Edge | Press the install icon in the address bar. |

The installed app has its own icon, opens without the browser's address bar, keeps working offline after the first visit, and updates itself when you publish a new version. A student who is signed in can keep studying offline; their progress is saved to the account once they are online again.

**App stores are a separate project that needs things only you can provide.** Nothing in this repository builds a store app.

| Store | What it takes |
| --- | --- |
| Google Play | A Google Play developer account, which has a one-time fee. The site can be packaged as a *Trusted Web Activity* with Google's Bubblewrap tool or with PWABuilder. The site must then serve a file that proves you own both the site and the app, at `/.well-known/assetlinks.json`. Put that file in `app/public/.well-known/`; the build copies it and the server serves it. |
| Apple App Store | Membership of the Apple Developer Program, which has a yearly fee, a Mac to build on, and a native wrapper around the site, for example Capacitor. Apple's review can reject an app that is only a website in a wrapper. |

Both stores ask for a privacy policy and for answers about what data the app collects, and both apply extra rules to apps used by children. Check each store's current fees and rules before you start; they change.

A sensible order is to publish the website, let students install it from the browser, and consider the stores only if students ask for them.

## 10. Backups, updates and going back a version

Commands in this section are for [option A](#5-option-a-a-server-of-your-own). On a platform, use its volume snapshots and its redeploy and rollback buttons.

**Back up.** This writes a complete copy of the database while the app keeps running, then copies it out of the container:

```sh
docker compose exec --user node app node src/backup.mjs
docker compose cp app:/data/backups/. ./backups
```

The copies are now in a `backups` folder beside `docker-compose.yml`. Move them to another machine. A backup on the same disk is lost with the disk. Each copy is a whole database, so delete old ones from `/data/backups` when you no longer need them.

**Restore.** Stop the app, put one backup file in place of the database, and start the app:

```sh
docker compose stop app
docker compose run --rm --no-deps --entrypoint sh -v "$PWD/backups:/restore:ro" app \
  -c 'rm -f /data/sat-ascend.db-wal /data/sat-ascend.db-shm && cp /restore/<backup file> /data/sat-ascend.db'
docker compose start app
```

**Update to the newest version.**

```sh
docker compose pull && docker compose up -d
```

Students' devices fetch the new app by themselves on their next visit.

**Go back a version.** Every published image keeps the tag of its commit. In `docker-compose.yml`, change `:latest` to that tag, for example `:3f9c2ab`, and run `docker compose up -d`. The database needs no change: so far, new versions have only added tables.

**Change the teacher key.** Change `SAT_ADMIN_KEY` in `.env` and run `docker compose up -d`. The old key stops working at once.

## 11. Before you invite students

- [ ] The site opens on `https://`, and `http://` redirects to it.
- [ ] `SAT_REQUIRE_LOGIN` is on: the first thing a new visitor sees is the sign-in screen.
- [ ] You created a test account, answered a few questions, signed in on a second device and found the same progress there.
- [ ] You can open the dashboard with the teacher key, and the key is stored somewhere safe.
- [ ] A backup has been made and copied off the machine, and you know how to restore it.
- [ ] Only one copy of the app is running.
- [ ] You have written a short privacy notice and linked it where students and parents will see it. It should say who runs the site, what is stored (a username, a scrambled form of the password that cannot be turned back into it, a nickname, a grade, a target score and study progress), that nothing is sold or shared, how to delete an account (in the app's Settings, or by asking you), and how to reach you.
- [ ] You have checked which rules apply to you. Laws about children's data differ by country and by age: in the United States, COPPA covers children under 13; in the European Union and the United Kingdom, data protection law applies to everyone and sets an age below which a parent must agree; and schools often have rules of their own. This guide is not legal advice.

## 12. The app on GitHub Pages

GitHub can host the student app itself, free, at a public address. This is the app **with no server**: students get the whole course and it installs and works offline, but there is no sign-in, no teacher dashboard, and progress stays on each student's own device. It is the quickest way to put the course in front of people, and it can run alongside a server deployment.

The workflow [.github/workflows/pages.yml](../.github/workflows/pages.yml) does the work. On every change to `main` it installs, runs the app's tests, builds the app, and publishes the result. If the tests fail, nothing is published.

**Turn it on, once.** GitHub does not publish anything until you allow it:

1. On GitHub, open the repository's *Settings*, then *Pages*.
2. Under *Build and deployment*, set *Source* to **GitHub Actions**.

Until you do this the workflow fails with a message saying Pages is not enabled. That is harmless and does not affect the other checks.

**Then merge to `main`.** The site appears at:

```
https://ramcharanchinni.github.io/SAT_Prep/
```

The address is also shown on the workflow run, and under *Settings*, *Pages*. To publish again without a new change, open the *Actions* tab, choose *Publish to GitHub Pages* and press *Run workflow*.

Things to know:

- **The address is public.** Anyone who has it can use the app. Nothing a student does there reaches you: there is no server to send it to.
- **Updates reach students by themselves**, as with any deployment of the app.
- **A custom domain** can be set under *Settings*, *Pages*. The app works from any address or folder.
- **Classic SAT Prep is not published by this workflow.** It is a separate static site; publish `classic/dist` the same way if you want it online.

