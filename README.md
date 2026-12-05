# LearnTW · 學台灣

Typing practice for Traditional Chinese (hanzi, pinyin, English) built on Anki decks.
A static web app: no server, works offline, installable as an app on Android, iPhone and PC.

Live at **https://iamlaggingsobad.github.io/learntw/**

## Folders

```
index.html        the page: markup only, loads the styles and scripts below
sw.js             service worker (offline cache). Bump VERSION when anything changes.
manifest.json     app name, colours and icons for "Install app" / "Add to Home screen"

css/              styles, loaded in this order
  base.css          colour tokens (light/dark), base elements, animations
  controls.css      buttons, inputs, collapsible sections
  home.css          header, Today ticket, book list, calendar, stamp-book row
  forms.css         switches, steppers, chips
  deck.css          deck screen, statistics panels, import screen
  quiz.css          question card, answers, pinyin over hanzi, tone drill
  stamps.css        stamps, stamp book, end-of-session screen
  overlays.css      stroke order, dialogs, toasts
  type.css          which font goes where (Source Serif 4, Source Sans 3, Noto Serif TC; files in fonts/)

js/               app code, plain scripts loaded in this order (later files use earlier ones)
  config.js         where the account server is (empty = no accounts, progress stays on the device)
  errors.js         error reports: sends uncaught errors (scrubbed, counted, capped) to the server's /errors
  core.js           shared helpers, app state, settings storage, on-demand library loader
  tones.js          pinyin syllables and tones, pinyin → zhuyin, tone colours
  fsrs.js           FSRS scheduler (the "Simple" step ladder lives in answer.js)
  sfx.js            sound effects, synthesised in the browser (no audio files)
  db.js             IndexedDB storage (decks, audio, progress, daily log, review log)
  anki-import.js    reading .apkg / .txt / .csv / .tsv decks
  stats.js          audio playback, quiz modes, per-deck statistics
  word-info.js      word types (part of speech) and their legend, the People's names setting
  home.js           home screen, calendar, deck screen
  dialog.js         in-app dialogs (instead of alert / confirm / prompt)
  stamps.js         stamps and the stamp book
  session-end.js    end-of-session screen
  answer-help.js    answer breakdown, pick-the-hanzi, practice modes, note drawer
  session.js        starting a session: lessons, pinyin over hanzi, theme, strokes, examples
  tone-drill.js     tone ear drill
  measure-words.js  measure word drill (一＿書 → 本), and which measure words go with which of the books' nouns
  quiz.js           showing cards, the help button
  grading.js        checking answers
  answer.js         recording answers, showing the result
  draw.js           "Draw after the answer": the ungraded stroke pad (and its stroke order) under each answer
  navigation.js     Android / browser back button
  settings.js       settings toggles, deck actions
  settings-sheet.js the Settings sheet (global settings), opened from every screen
  save-file.js      export / import save files
  github-sync.js    installing decks from this repo's decks/ folder
  cloud.js          accounts (Sign in with Google) and syncing progress with the server
  changelog.js      every version's changes for the app (made from CHANGELOG.md by `npm run changelog`, don't edit)
  whats-new.js      the "Updated to …" note after an update, and Settings › What's new
  main.js           start-up

vendor/           third-party libraries, loaded only when needed
  jszip.min.js, fzstd.js, sql-wasm.js, sql-wasm-binary.js   for importing Anki decks
  hanzi-writer.min.js                                        for stroke order

data/             deck-meta.json: each book word's part of speech and the people's names, for books installed before
                  v1.4.0 (made by `npm run deck-meta` from decks/; run it again when a deck there changes)
fonts/            the web fonts, self-hosted (made by `npm run fonts`, don't edit): fonts.css, files/, OFL.txt
scripts/          fetch-fonts.mjs: downloads the fonts from Google Fonts into fonts/
                  deck-meta.mjs: makes data/deck-meta.json from the books in decks/
                  deck-index.mjs: makes decks/index.json, the list of books the app shows (`npm run deck-index`)
                  changelog.mjs: makes js/changelog.js from CHANGELOG.md (lines for people using the app only)
server/           the account server: a Cloudflare Worker + D1 database. Setup guide in server/README.md
icons/            app and browser icons
decks/            Anki decks (.apkg) that the app can install, and index.json listing them (run `npm run deck-index`
                  after changing a book)
```

## Making changes

1. Edit the file you need.
2. If you add, rename or remove a file in `css/`, `js/`, `vendor/` or `icons/`, also update the
   `<link>` / `<script>` list in `index.html` and the `CORE` / `STATIC` lists in `sw.js`.
3. Bump `VERSION` in `sw.js` (for example `learntw-v1.0.0` → `learntw-v1.0.1`) and `app-version` in `index.html`
   to the same version, so installed copies update. Fixes only bump the last number, new or changed things the
   middle one, breaking changes the first (the table is at the top of `CHANGELOG.md`). Also bump `LIBS` if a
   library or icon changed, and `FONTS` if fonts/ changed.
4. Add a section for the new version at the top of `CHANGELOG.md`, then run `npm run changelog` so the app's
   What's new has it too. `npm test` checks steps 2–4.

## Tests

```
npm install                 # once: Playwright and tsx
npx playwright install chromium webkit
npm test                    # the app, in Chromium (Chrome on Android, Edge and Chrome on Windows)
npm run test:webkit         # the app, in WebKit (Safari's engine: every browser on an iPhone)
npm run test:screens        # only the screenshots of the key screens
npm run test:server         # the account server
```

Screenshot tests compare each key screen with the last good picture in `tests/screenshots/<system>-<browser>/`. Fonts
draw a little differently on each system, so only CI's (`linux-*`) are kept in git; a missing one is saved on the
first run. After a change to a screen on purpose, run with `UPDATE_SCREENSHOTS=1`, or take CI's new pictures from the
run's `screenshots-chromium` / `screenshots-webkit` artifact. Every picture and any difference image also land in
`test-results/screenshots/`.

| File | What it checks |
|---|---|
| `tests/release.test.mjs` | Release check, no browser: versions match and follow the naming rules, every js/css file is in `index.html` and `CORE`, CHANGELOG has this version, fonts are all there |
| `tests/whats-new.test.mjs` | What's new: only lines for people using the app reach `js/changelog.js`; the note shows once after an update (not on a first install), and Settings lists every version |
| `tests/storage.test.mjs` | A v1 database upgrades (the review log store is added); a future storage version opens without losing data |
| `tests/grading.test.mjs` | Every meaning, pinyin and zhuyin in the six books: right answers in any normal form are accepted, wrong ones aren't |
| `tests/study.test.mjs` | Sessions, FSRS and Simple scheduling, undo, Back, lesson tags, the daily limit, flashcards, moving on to the next lesson |
| `tests/review-log.test.mjs` | Every answer is logged with grade, timing and FSRS state; Undo, Mark correct, flashcards, backup and restore |
| `tests/measure-words.test.mjs` | Measure word drill: the noun list matches the books, only lessons so far are used, no wrong choice that also fits |
| `tests/settings-and-backup.test.mjs` | Settings redraws, tone colours and zhuyin, saving and restoring a backup file |
| `tests/sync.test.mjs` | Two devices and a second person syncing through the real server code, the review log included |
| `tests/pwa.test.mjs` | The site as CI publishes it, service worker on: installs with no missing file, works offline, an installed copy updates (Update ready, old cache removed, What's new), a deploy missing a file keeps the old version working, sign-in and sync |
| `tests/errors.test.mjs` | Error reports: sent once and counted, personal data removed (same rules as the server), at most five a visit, other sites' errors ignored |
| `tests/screens.test.mjs` | The key screens on a phone (home, answer card with the example's pinyin and meaning, Hint and More help, measure word drill, Settings): what must be on screen, then a screenshot compared with the last good one |
| `tests/devices.test.mjs` | Start a book and answer a card by tapping on an iPhone, an Android phone and a computer, with nothing wider than the screen |
| `tests/failures.test.mjs` | The account server down, slow, never answering, rate-limiting or answering garbage; GitHub refusing a download; a slow list of books; offline: studying keeps working, the message is plain, and sync catches up |
| `server/test/api.test.ts` | Sign-in checks, data isolation, conflict rules, paging, input validation, rate limits, error reports |

GitHub runs all of them on every push (`.github/workflows/test.yml`); results show on the repo's Actions tab.
When they pass on `main`, CI also deploys the server (once the `CLOUDFLARE_API_TOKEN` secret exists) and tags the
release `vX.Y.Z`. See the comments at the top of the workflow.
Tests never touch the internet: GitHub, Google and fonts are blocked, and the server runs locally on SQLite.

## Testing locally

Run `npm run serve` (or `python -m http.server 8000`) in this folder and open the address it prints.

then visit http://localhost:8000. Local copies keep their own progress, separate from the live site.

## License

The code is MIT licensed (see `LICENSE`). The decks and the libraries in `vendor/` keep their own terms: see
`THIRD_PARTY_NOTICES.md`. What the account feature stores is described in `PRIVACY.md`.
