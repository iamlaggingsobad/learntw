# Changelog

What changed in each version of Zhàntái (站臺, formerly LearnTW), newest first. The version is the one shown in the app's header.

## How versions are named

Versions are `vMAJOR.MINOR.PATCH`, and the number that goes up says what kind of release it is:

| Bump | Example | When | Sections allowed |
|---|---|---|---|
| PATCH | 1.0.0 → 1.0.1 | only bug or security fixes | Fixed, Security |
| MINOR | 1.0.1 → 1.1.0 | something new or changed; old saved data and other devices still work | any but Removed |
| MAJOR | 1.1.0 → 2.0.0 | saved data, backups or sync change so an older copy can't handle them, or a feature is removed | any |

- Each release adds a `## vX.Y.Z · YYYY-MM-DD` section at the top, under **Added**, **Changed**, **Removed**,
  **Fixed**, **Security** (in that order, skip empty ones). One short line per change, written for someone using the app.
- `npm test` fails if the top section isn't the version in `index.html`, if a section isn't one of those
  five, or if the version doesn't match the table (a patch with "Added" in it, or a skipped number).
- The app shows these lines too: once after it updates, and all of them in Settings › What's new. The build
  (`npm run build`) makes them into `js/changelog.js`; `npm run changelog` shows what will be listed. A line for work behind
  the scenes that nobody using the app would notice starts with `ci:`, `test:`, `chore:`, `refactor:`, `docs:`,
  `build:` or `Internal:`, and the app leaves it out.
- Each release is tagged `vX.Y.Z` in git. CI adds the tag after the tests pass on `main`; to tag by hand:
  `git tag -a v1.0.1 -m v1.0.1 && git push origin v1.0.1`. Then `git diff v1.0.0 v1.0.1` shows everything it changed.
- Commit messages start with the kind of change: `feat:` (new), `fix:`, `sec:` (security), `perf:`, `refactor:`,
  `test:`, `ci:`, `docs:`, `chore:`, and `release: vX.Y.Z` for the commit that bumps the version.

## v1.12.1 · 2026-12-17

### Fixed
- On a computer, the welcome on Today (before your first book) sits in the middle of the screen.
- Stamps before your first stamp: no "0 of N stamps" over the empty book, and its button fits its label.
- Internal: the old address learntw.iamlaggingsobad.workers.dev is closed: its moved note, CI uploads and API access are gone.
- Internal: the admin panel's Worker is zhantai-admin.

## v1.12.0 · 2026-12-17

### Added
- New name: 站臺 Zhàntái, "station platform". New address: zhantai-app.pages.dev. The old address shows a note with a sync code, so your progress comes with you.
- Your books are now Taipei Metro lines: each lesson is a station, and finishing one presses its stamp on your ticket.
- Trip: a metro map of the lines you ride, with Where you are. Pinch to zoom, tap a station to ride from there.
- Stamps: a stamp for every station you finish, a red 滿分 seal for a perfect ride, and milestones to work toward.
- Other decks ride Taiwan's other lines: Taoyuan Airport MRT, Taichung, Kaohsiung and the high speed rail.
- A beginner's guide: tips on your first ride, and short chapters on tones and typing pinyin in Help and about.
- Send feedback from Settings, with an optional screenshot. It waits and sends when you're back online.
- A version badge under the logo, and Settings › Update app checks for a new version right away.
- Internal: admin panel actions, sandbox testing panel, Next and phone preview builds, error reports by channel.

### Changed
- A new look all over: tabs for Today, Trip, Stamps and Settings (a sidebar on a computer), new colours and logo.
- Today shows your next ride as a ticket: the station, how many words wait, Depart and Change ride.
- A ride shows the track from the last station to the next; a wrong answer shows the right one with tone help.
- The finish screen stamps your ticket with a sound and a buzz, and names the next station and tomorrow's words.
- Each line has its own page: its stations, side trips (flashcards, tone drill, measure words and more), and its ⋯ menu.
- Settings are pages: Look, Study plan (Smart or Simple), Pinyin and tones, Practice card, Sound, Sync and backup.
- Chinese text is marked as Taiwan Mandarin, so phones draw Taiwan's character shapes and screen readers read it in Mandarin.
- ci: tests split across machines, retries for flaky ones, Playwright's image cached.

### Fixed
- An empty answer after moving on by itself is no longer marked wrong.
- Book downloads carry on in the background, and the progress bar only moves forward.
- Buttons keep their labels on one line, and the ride fits short phones.
- Updates are found on every deploy, and Update app can reload the app's files without losing books or progress.

### Security
- Internal: unbiased review ids, and book descriptions strip nested tags.

## v1.11.0 · 2026-12-13

### Added
- Sync code: keep your devices in step without a Google account. Make a code in Settings, then type it (or scan its QR code) on your other device.
- Internal: an admin page for the site owner (read-only for now) and a daily error report.
- ci: a weekly encrypted backup of the sync database; the preview link shows as "LearnTW Next" with its own icons.

### Changed
- New app icons, centred, with dark tab icons when your system is dark.
- Internal: the old GitHub Pages address and its "LearnTW has moved" note are gone.

### Fixed
- Due dates, streak and charts no longer go off by a day around daylight-saving changes.
- "Play the word's audio" and the other study switches stay as you set them after closing the app.
- A session started from Home's Today card ends back on Home.
- Short messages at the bottom of the screen are centred again, and long ones wrap.
- In the dark theme, the phone's top bar is dark from the start.
- A book imported while the app was updating book labels could be replaced by an older copy.

## v1.10.0 · 2026-12-06

### Added
- LearnTW has a new address: learntw.iamlaggingsobad.workers.dev. The old address shows how to take your progress along (sign in there, or save a backup and restore it).

### Changed
- ci: the site is published on Cloudflare, with a preview link for each change before it goes live; the books are cut into parts under Cloudflare's file size limit.

### Security
- The site can no longer be shown inside another site's frame (on the new address).

## v1.9.1 · 2026-12-06

### Fixed
- The iPhone tip no longer says "Safari" to people using Chrome or Firefox on an iPhone.
- ci: publishing the site tries the deploy once more when GitHub briefly can't find what was just uploaded.

## v1.9.0 · 2026-12-06

### Added
- On an iPhone, a one-time tip to add LearnTW to your Home Screen (and sign in), because Safari can delete a site's
  books and progress after about a week without a visit.

### Changed
- refactor: `src/github-sync.ts` is now `src/deck-install.ts`, since the books no longer come from GitHub's API.
- docs: the README's folder map is grouped (the site, the server, build and tests) and lists every test file.

## v1.8.0 · 2026-12-05

### Changed
- refactor: the app is written in strict TypeScript (`src/*.ts`). `npm run build` blanks out the types into the same
  `js/*.js` files as before, keeping every line and column, so the app runs the same code and error reports still
  point at the right line.
- refactor: the account API's requests and answers are typed once (`shared/api.ts`) for both the app and the server,
  so a field renamed on one side fails `npm run typecheck` instead of a sync.
- build: the service worker's version and file lists are made by the build from what it built, and the build fails
  if the service worker would cache a file the site doesn't have.
- ci: CI typechecks, then publishes the built site (`dist/`) instead of copying files from the branch.

## v1.7.5 · 2026-12-05

### Fixed
- On a small phone, More help no longer pushes the answer box off the screen: it only adds what the question
  doesn't already show.
- The hint line now sits right under the answer box, where you can see it on a small phone.
- The list of books to install is called "More books" (they come from the site, not GitHub).
- Sync waits up to a minute for the server instead of 30 seconds, so a big first sync on a weak signal can finish.

## v1.7.4 · 2026-12-05

### Fixed
- Sync no longer gets stuck when the account server doesn't answer: it gives up after 30 seconds and tries again
  later.
- When sync can't reach the server, it says so in plain words instead of the browser's own message.
- test: the app's tests also run in WebKit (iPhone) beside Chromium, on phone and computer screen sizes.
- test: failure tests: account server down, slow, silent, rate-limited or broken; GitHub refusing; offline.
- test: screenshot tests of the key screens, with pictures kept from every CI run.

## v1.7.3 · 2026-12-05

### Fixed
- Hint no longer gives away a one-character word such as 個: it shows the start of the pinyin instead.

## v1.7.2 · 2026-12-05

### Fixed
- The books to install no longer disappear when GitHub is busy: the app reads the list from the site itself, and
  keeps the last list it saw.
- Loading a book from the deck screen downloads it from the site too, so GitHub's hourly limit doesn't stop it.
- A book installed before example sentences had pinyin and English is offered as an update, which adds them and keeps
  your progress.
- More help no longer gives the answer away: it shows the rest of the card with half of the answer, and Show answer
  is the only step that shows all of it.

## v1.7.1 · 2026-12-05

### Fixed
- What's new is no longer used up when a reload during an update loads an old list of changes: it shows on the next
  start instead.
- Internal: error reports full of Chinese text are no longer refused for size.
- Internal: the server takes at most 100 new kinds of error a day, so junk reports can't push real ones out.

## v1.7.0 · 2026-12-05

### Added
- When something goes wrong, the app sends a short error report (the error and the browser's name, nothing about
  you or your progress), so bugs on your phone get fixed. See PRIVACY.md.
- Internal: error reports are stored on the account server; `npm run errors` in server/ lists the newest.
- test: end-to-end tests on the site as it is published, with the service worker on: installing, working offline,
  updating to a new version, a deploy with a missing file, and sign-in and sync.

### Fixed
- After an update, reloading could load the new page with the old scripts, so the What's new note was skipped.
- Internal: an update that failed to download no longer leaves its half-saved files in storage.

## v1.6.1 · 2026-12-05

### Fixed
- Measure word drill: a noun shows its own meaning. 一＿工作 said "to work" instead of "job".

## v1.6.0 · 2026-12-05

### Added
- Measure word drill (Practice modes): pick the measure word that fits, like 本 in 一＿書. It uses the measure words
  from your lessons so far, and the answer says what each one is for and which others fit too.

## v1.5.1 · 2026-12-04

### Fixed
- What's new now also shows after an update on a device that has no books yet.
- If the browser won't save settings, the What's new note no longer comes back on every start.

## v1.5.0 · 2026-12-04

### Added
- What's new: after the app updates, a short note on the home page says what changed. Settings › What's new lists
  every version.

## v1.4.1 · 2026-12-04

### Fixed
- The app updates itself again. v1.4.0 left out a file the update needed, so installed apps stayed on the old
  version, and books already installed didn't get their word types.

## v1.4.0 · 2026-12-04

### Added
- Word types: the answer shows the book's part of speech before the meaning (N, Vs, V-sep…). Tap it to see what it
  means, with examples. Books already installed get them too, without downloading again.
- Settings › People's names: learn the book's characters and famous people like other words, after all other new
  words, or not at all.
- Importing a deck: a 詞 field for its part of speech.

### Changed
- A person's name is no longer asked from its English alone ("a woman from Taiwan" fits several people). Typing the
  English for a name, the name in pinyin ("Chen Yuemei") or just "name" counts as right.

## v1.3.0 · 2026-12-04

### Added
- Back: when you look more than one card back, a Next button (or N) steps forward one card.

### Changed
- With Draw after the answer on, stroke order (Animate, Practise) is in the Draw it pad, and the note drawer is
  just notes and dictionaries. With it off, the drawer is as before.
- Back keeps the note drawer and the Draw it pad at the bottom, for the card you're looking at.

## v1.2.2 · 2026-12-04

### Fixed
- Back (the card before) no longer shows the drawing pad's character as big misshapen blobs; the pad is left out
  of that view.

## v1.2.1 · 2026-12-04

### Fixed
- Draw after the answer: a word is only offered for drawing when every character has stroke data, so you never
  draw half a word.
- Draw after the answer: ending a session while the pad is open now closes it.

## v1.2.0 · 2026-12-04

### Added
- Draw after the answer (Settings › On the card, off by default): after each answer, draw the word stroke by stroke
  on a small pad. Practice only: it doesn't change the score or when the word comes back. Skip, Next or Enter moves
  on. Works offline with the stroke data that comes with each book.

## v1.1.1 · 2026-12-04

### Fixed
- Restoring a backup made on a device whose clock ran ahead no longer overrides a recall target you chose later.
- Dimmed settings can't be changed by accident: Recall target with the Simple scheduler, and New words a day while
  Learn new words is off.

## v1.1.0 · 2026-12-04

### Added
- Recall target in Settings › Schedule (80–95%, default 90%): lower means fewer reviews but more forgetting.
  FSRS uses it from each word's next answer. It's saved in backup files.

## v1.0.0 · 2026-12-04

### Changed
- New version numbers: `v1.0.0` instead of `v76`. From now on the number says what kind of change it is.

### Fixed
- Undoing an answer while a sync was sending it now reaches your other devices too (before, they kept the answer).
- Answers restored from a backup keep their time when synced from a device whose clock is wrong.

## Before 1.0.0 · 2026-12-02 to 2026-12-04

Versions were one counter (up to v75); their tags were removed, and `git log` still has every commit. In short:
- The typing quiz in three directions, sentences, FSRS and Simple scheduling, forgiving grading, tone colours and
  zhuyin, the tone drill, listening, stroke order, stamps, deck import, backups and offline use.
- Accounts with Google sign-in and sync through the Cloudflare Worker; tests and CI (v70).
- Safer sync, a clearer start ticket that offers the next lesson, faster loads (v72).
- Self-hosted fonts, server rate limits, CI deploys and tags (v73).
- A Content Security Policy, per-account storage limits and a fix for unsafe backup files (v74).
- The review log: every answer saved, synced and kept in backups (v75).
