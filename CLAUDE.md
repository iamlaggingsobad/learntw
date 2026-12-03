# LearnTW: notes for Claude

LearnTW (學台灣) is an offline-first PWA for practising Traditional Chinese vocabulary by typing hanzi, pinyin or
English. It is built on Valentin Herrmann's Anki decks "A Course in Contemporary Chinese B1–B6".
The site is static on GitHub Pages: https://iamlaggingsobad.github.io/learntw/
The owner is a computer science student and a Chinese beginner, and uses the app mostly on an Android phone.

## How to work here

- Don't commit or push unless asked. Never force-push; `git pull` before pushing.
- Every release:
  - bump `VERSION` in `sw.js` (`learntw-vNN`) and `<meta name="app-version">` in `index.html` to the same number;
  - add any new js/css file to both the `<script>`/`<link>` list in `index.html` and `CORE` in `sw.js`.
- `js/` files are plain classic scripts loaded in order and share global scope. A file can't call, at load time,
  a function from a later file.
- English must stay readable (beginner). Keep UI text short; the owner dislikes clutter.
- Code style: one statement per line, braces on every if/else/loop, 2-space indents, comments explaining why. In CSS,
  one rule per line. (The code was reformatted to this; keep new code the same.)
- Run `npm test` (app) and `npm run test:server` before saying a change works. Add a test for each bug fixed.

## Design language

Station stamp book: paper and ink.
- Colours: ink-red, black and gold. No green or blue: correct is gold, wrong is red.
- Tone colours are muted pigments, defined as `--t1`…`--t5` in `css/base.css`.
- Stamps are hollow and worn (SVG `#ink` filter). Chinese "zi" stamp labels sit beside English labels.
- Fonts: Source Serif 4 for content, Source Sans 3 for UI, Noto Serif TC for hanzi.
- Animations are CSS-only and respect prefers-reduced-motion. Collapsing panels animate grid-template-rows.

## Map

- `README.md`: file-by-file layout.
- Grading:
  - `js/grading.js`: English synonyms, place names, typos (OSA distance plus a list of confusable word pairs),
    pinyin graded syllable by syllable, hanzi variants.
  - `js/tones.js`: pinyin to zhuyin, tone colours.
- Scheduling: `js/fsrs.js` holds FSRS-5. The Simple step ladder is in `record()` in `js/answer.js`.
  - Progress model: `prog.m[mode][cardIndex] = {b,d,s,r,w,t,tw,S,D,L}`.
- Daily log: entries are `{id: "YYYY-MM-DD", n, ok, mn, mok, xn, xok}`.
  - `mn`/`mok` are this device's own answers; `xn`/`xok` are other devices' answers, pulled from the server.
  - Always change counts with `logAdd(l, dn, dok)` in `js/db.js`.
- Accounts and sync:
  - `js/config.js` holds the API URL and Google client ID. Leave both empty to keep everything on the device.
  - `js/cloud.js` is the client side; `server/` is a Cloudflare Worker (TypeScript) with D1. See `server/README.md`.
  - `js/github-sync.js` now only installs decks from the repo's `decks/` folder. The old GitHub-file progress sync
    (token + `progress/` file) was removed once account sync was working.

## Accounts: live

- API: https://learntw-api.iamlaggingsobad.workers.dev (Worker `learntw-api`, D1 database `learntw`, region APAC)
- Google OAuth client ID is in `server/wrangler.toml` and `js/config.js`. The client secret is unused and must never
  be committed (`.gitignore` covers `client_secret*.json`).
- Deploy server changes with `cd server && npm run deploy`. Add schema changes as new files in `server/migrations/`,
  then run `npm run db:migrate`.
- Tests: `npm test` for the app (tests/), `npm run test:server` for the server. CI runs both on push.
- Ideas: a GitHub Action for tests and deploys (needs a `CLOUDFLARE_API_TOKEN` repo secret, created by the owner),
  rate limiting, syncing settings and deck renames.

Known limits:
- Decks don't sync, only progress. Progress for a book waits on the server until that book is installed on the device.
- Settings and deck renames are per device.
