/* Runs a command where Playwright's browsers are ready: in Playwright's own image, which has both browsers and every
   library they need, so a CI machine installs nothing from the Ubuntu mirrors (that took 1 to 12 minutes, and now
   and then hung for good).

   node scripts/in-browsers.mjs <command...>     runs it, e.g. node scripts/in-browsers.mjs npm run test:preview
   node scripts/in-browsers.mjs --key            prints the cache key of the image (CI keeps a copy in its cache)
   node scripts/in-browsers.mjs --save           downloads the image and packs it into CACHED, for CI's cache

   - The image is the Playwright that package.json names, so the two can't drift apart.
   - Where CI's cache gave us CACHED, the image comes from there: downloading it straight from Microsoft's registry
     on every machine at once was slow, and 2 machines in 15 gave up. Without it, it is downloaded, each try cut off
     after PULL_SECONDS and tried again, up to PULL_TRIES times.
   - The command runs in this folder, on this machine's Node (the image has its own, newer one), with the variables
     the tests read (PASS).

   No package needed: it only calls docker and zstd. */
import { spawnSync, execSync } from "node:child_process";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const PULL_TRIES = 3;
export const PULL_SECONDS = 240;
/** the image, packed, where CI's cache restores it */
export const CACHED = ".pw-image/image.tar.zst";
/** the variables the tests read, passed into the image when set */
export const PASS = ["BROWSER", "CI", "SITE_URL", "EXPECT_VERSION"];

/** the Playwright version in package.json */
const version = () => JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).devDependencies.playwright;

/** the image for the Playwright in package.json */
export const image = () => "mcr.microsoft.com/playwright:v" + version() + "-resolute";

/** CI's cache key for the packed image: a new Playwright is a new key */
export const cacheKey = () => "pw-image-v" + version() + "-resolute";

const haveImage = (img) => spawnSync("docker", ["image", "inspect", img], { stdio: "ignore" }).status === 0;

function pull(img) {
  for (let i = 1; i <= PULL_TRIES; i++) {
    const r = spawnSync("docker", ["pull", "-q", img], { stdio: "inherit", timeout: PULL_SECONDS * 1000 });
    if (r.status === 0) {
      return;
    }
    console.log("the browsers' download stalled or failed (try " + i + " of " + PULL_TRIES + ")");
  }
  console.error("could not download " + img);
  process.exit(1);
}

/** the image on this machine: already here, from CI's cache, or downloaded */
function get(img) {
  if (haveImage(img)) {
    return;
  }
  if (existsSync(CACHED)) {
    try {
      execSync("zstd -dc " + CACHED + " | docker load -q", { stdio: "inherit" });
      if (haveImage(img)) {
        return;
      }
    } catch {
      // a broken copy: download it instead
    }
    console.log("the cached browsers didn't load, downloading them");
  }
  pull(img);
}

function run(img, cmd) {
  const cwd = process.cwd();
  const bin = dirname(process.execPath);
  const args = ["run", "--rm", "--ipc=host", "-v", cwd + ":" + cwd, "-w", cwd];
  // this machine's Node, read-only, first on the PATH
  args.push("-v", dirname(bin) + ":" + dirname(bin) + ":ro");
  args.push("-e", "PATH=" + bin + ":/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");
  for (const k of PASS) {
    if (process.env[k] !== undefined) {
      args.push("-e", k);
    }
  }
  const r = spawnSync("docker", [...args, img, ...cmd], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv.slice(2);
  const img = image();
  if (cmd[0] === "--key") {
    console.log(cacheKey());
  } else if (cmd[0] === "--save") {
    pull(img);
    mkdirSync(dirname(CACHED), { recursive: true });
    execSync("docker save " + img + " | zstd -T0 -3 -q -o " + CACHED, { stdio: "inherit" });
  } else if (!cmd.length) {
    console.error("usage: node scripts/in-browsers.mjs <command...> | --key | --save");
    process.exit(2);
  } else {
    get(img);
    run(img, cmd);
  }
}
