# LearnTW: notes for Claude

LearnTW (學台灣) is an offline-first PWA for practising Traditional Chinese vocabulary by typing hanzi, pinyin or
English. It is built on Valentin Herrmann's Anki decks "A Course in Contemporary Chinese B1–B6".
The site is static on GitHub Pages: https://iamlaggingsobad.github.io/learntw/
The owner is a computer science student and a Chinese beginner, and uses the app mostly on an Android phone.

## How to work here

- Don't commit or push unless asked. Never force-push: the app commits `progress/` to this repo after sessions,
  so always `git pull` before pushing.
- Every release:
  - bump `VERSION` in `sw.js` (`learntw-vNN`) and `<meta name="app-version">` in `index.html` to the same number;
  - add any new js/css file to both the `<script>`/`<link>` list in `index.html` and `CORE` in `sw.js`.
- `js/` files are plain classic scripts loaded in order and share global scope. A file can't call, at load time,
  a function from a later file.
- English must stay readable (beginner). Keep UI text short; the owner dislikes clutter.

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
  - Old GitHub-file sync lives in `js/github-sync.js` and is hidden once accounts are configured.

## Current task: setting up accounts (Cloudflare Workers + D1 + Google sign-in)

The code is written and tested; the deployment isn't done yet.
- Tests: 10 server tests pass via `cd server && npm test`, using a SQLite stand-in for D1 and real RSA signatures.
- A two-browser end-to-end sync test passed against a local copy of the server.

Next steps, from `server/README.md`:
1. `cd server && npm install`. This was failing on a workers-types version clash; it's fixed in `package.json`.
2. `npx wrangler login`, then `npx wrangler d1 create learntw`. Put the printed `database_id` into `server/wrangler.toml`.
3. Run `npm run db:migrate`.
4. Create a Google OAuth client ID:
   - type Web application;
   - authorized JavaScript origins `https://iamlaggingsobad.github.io` and `http://localhost:8000`;
   - put it into `GOOGLE_CLIENT_ID` in `wrangler.toml`.
5. `npm run deploy`. Check that `/health` on the printed URL returns `{"ok":true}`.
6. Fill in `js/config.js` with that URL and the client ID, bump the version, and push.
7. Sign in first on the device that has the most progress, then on the others.
   - Afterwards remove `progress/` from the repo and the GitHub tokens from devices.
8. Optional: a GitHub Action that runs `npm test` and deploys the Worker on push to `server/`. It needs a
   `CLOUDFLARE_API_TOKEN` repo secret, created by the owner and never pasted into chat.

Known limits:
- Decks don't sync, only progress. Progress for a book waits on the server until that book is installed on the device.
- Settings and deck renames are per device.
