# Changelog

What changed in each version of LearnTW, newest first. The version is the one shown in the app's header.

How it works:
- Each release adds a `## vNN · YYYY-MM-DD` section at the top, under **Added**, **Changed**, **Fixed** (skip empty ones).
  One short line per change, written for someone using the app.
- `npm test` fails if the top section isn't the version in `index.html` and `sw.js`.
- Each release is tagged `vNN` in git. CI adds the tag after the tests pass on `main`; to tag by hand:
  `git tag -a v73 -m "v73" && git push origin v73`. Then `git diff v72 v73` shows everything a release changed.

## v76 · 2026-12-04

### Fixed
- Undoing an answer while a sync was sending it now reaches your other devices too (before, they kept the answer).
- Answers restored from a backup keep their time when synced from a device whose clock is wrong.

## v75 · 2026-12-04

### Added
- A review log: every answer is now saved on its own (when, how you rated it, how long you took, and the card's
  memory before and after). Nothing changes on screen yet; it is the start of better statistics and of a scheduler
  tuned to you. Undo and "Mark correct" change the logged answer too.
- The review log syncs with your account (answers from all your devices add up) and is saved in backup files.

## v74 · 2026-12-04

### Changed
- The app now has a Content Security Policy: it only runs its own scripts (and Google's sign-in), so injected code
  can't run or send your data elsewhere.
- Each account has a storage limit on the server, far above what all six books need, so no one can fill it up.
- The server also limits requests per address before checking the sign-in.

### Fixed
- A crafted backup file could put HTML into lesson names and run code when the book opened. Lesson names are now
  checked on import and always shown as plain text.

## v73 · unreleased

### Changed
- Fonts are stored with the app instead of loaded from Google Fonts: no requests to Google, and text looks right
  offline from the first visit.
- The server limits how often it can be called (sign-in: 10 a minute per address; sync: 120 a minute per person).

### Fixed
- A future version that adds a storage area can't stop the app from opening its saved data.
- A second open tab no longer blocks an app update from upgrading its storage.

## v72 · 2026-12-04

### Added
- The start ticket shows which book and lesson the reviews come from, and where new words come from.
- A finished lesson offers to move on to the next one.
- A warning in the account box when the device clock looks wrong.

### Changed
- Reviews from the start ticket serve what's due, ignoring the lesson filter.
- Faster loads: icons 501 KB → 33 KB, libraries cached across releases, the saved copy is used after 3 s on a slow
  network.

### Fixed
- 不客氣 accepts "no problem"; 漂亮 accepts "beautiful" (B4, B5).
- Sync could miss another device's changes (B1); a wrong device clock won every conflict (B2).
- Renaming a book no longer splits its sync. Book updates and Reset keep notes. "Save a copy" names the copy
  "Book (2)". A false "Couldn't sync" error.

## Before v72 · 2026-12-02 to 2026-12-04

No changelog was kept. In short: the typing quiz in three directions, sentences, FSRS and Simple scheduling, forgiving
grading, tone colours and zhuyin, the tone drill, listening, stroke order, stamps, deck import, backups and offline use;
then accounts with Google sign-in and sync through the Cloudflare Worker (v70 added tests and CI). Details: `git log`.
