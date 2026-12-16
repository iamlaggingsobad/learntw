/* npm run serve: builds the site, serves dist/, and builds again when a file the site is made from is saved, so a
   reload of the page is enough. A build that fails leaves the last good one being served.

   It builds into a folder of its own and copies the result over dist/: a build empties its folder first, and doing that
   to dist/ would break the page being looked at (and stay broken after a typo). A deleted file stays in dist/ until the
   next build of another command. */
import { watch } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, DIST, build } from "./build.mjs";

/* folders and top-level files a build reads */
const DIRS = ["src", "css", "data", "icons", "vendor", "fonts", "sounds", "shared"];
const FILES = ["index.html", "manifest.json", "manifest-next.json", "CHANGELOG.md", "_headers", "PRIVACY.md", "LICENSE", "THIRD_PARTY_NOTICES.md"];
/* editors save in several writes: wait for them to finish */
const SETTLE_MS = 200;

/** is this changed path (relative to the repo) one a build reads? */
export function watched(path) {
  const p = path.split(sep).join("/");
  return FILES.includes(p) || DIRS.includes(p.split("/")[0]);
}

async function rebuild(out) {
  const t = Date.now();
  await build({ out });
  await cp(out, DIST, { recursive: true });
  return Date.now() - t;
}

async function main() {
  const out = await mkdtemp(join(tmpdir(), "learntw-serve-"));
  const clean = () => rm(out, { recursive: true, force: true }).finally(() => process.exit(0));
  process.on("SIGINT", clean);
  process.on("SIGTERM", clean);
  await build();
  const { serveApp } = await import("../tests/helpers/app.mjs");
  const server = await serveApp();
  console.log("LearnTW at " + server.url + "  (saved changes rebuild; reload the page)");

  let timer;
  let busy = false;
  let again = false;
  const run = async () => {
    /* a save during a build: build once more after it */
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    try {
      console.log("rebuilt in " + await rebuild(out) + " ms");
    } catch (e) {
      console.error("build failed, still serving the last one: " + e.message);
    }
    busy = false;
    if (again) {
      again = false;
      await run();
    }
  };
  watch(ROOT, { recursive: true }, (_, file) => {
    if (file && watched(file)) {
      clearTimeout(timer);
      timer = setTimeout(run, SETTLE_MS);
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
