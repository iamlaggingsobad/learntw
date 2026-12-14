/* Runs a command where Playwright's browsers are ready: in Playwright's own image, which has both browsers and every
   library they need, so a CI machine installs nothing from the Ubuntu mirrors (that took 1 to 12 minutes, and now
   and then hung for good).

   node scripts/in-browsers.mjs <command...>      e.g. node scripts/in-browsers.mjs npm run test:preview

   - The image is the Playwright that package.json names, so the two can't drift apart.
   - Its download usually takes about 20 seconds, but one can stall for minutes: each try is cut off after
     PULL_SECONDS and tried again, up to PULL_TRIES times (what was already fetched is kept).
   - The command runs in this folder, on this machine's Node (the image has its own, newer one), with the variables
     the tests read (PASS).

   No package needed: it only calls docker. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const PULL_TRIES = 4;
export const PULL_SECONDS = 90;
/** the variables the tests read, passed into the image when set */
export const PASS = ["BROWSER", "CI", "SITE_URL", "EXPECT_VERSION"];

/** the image for the Playwright in package.json */
export function image() {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  return "mcr.microsoft.com/playwright:v" + pkg.devDependencies.playwright + "-resolute";
}

function pull(img) {
  for (let i = 1; i <= PULL_TRIES; i++) {
    const r = spawnSync("docker", ["pull", "-q", img], { stdio: "inherit", timeout: PULL_SECONDS * 1000 });
    if (r.status === 0) {
      return;
    }
    console.log("the browsers' download stalled or failed (try " + i + " of " + PULL_TRIES + "), trying again");
  }
  console.error("could not download " + img);
  process.exit(1);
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
  if (!cmd.length) {
    console.error("usage: node scripts/in-browsers.mjs <command...>");
    process.exit(2);
  }
  const img = image();
  pull(img);
  run(img, cmd);
}
