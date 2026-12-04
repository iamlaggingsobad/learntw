/* Release check: the things that are easy to forget when making a version. Runs without a browser. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const read = (p) => readFile(join(ROOT, p), "utf8");
const exists = (p) => stat(join(ROOT, p)).then((s) => s.isFile(), () => false);
const html = await read("index.html");
const sw = await read("sw.js");

/* a list such as `const CORE = ["a", "b"];` from sw.js */
function swList(name) {
  const m = new RegExp(`const ${name} = (\\[[^\\]]*\\]);`).exec(sw);
  assert.ok(m, `sw.js has no ${name} list`);
  return JSON.parse(m[1]);
}
function swConst(name) {
  const m = new RegExp(`const ${name} = "([^"]+)";`).exec(sw);
  assert.ok(m, `sw.js has no ${name}`);
  return m[1];
}
/* versions are vMAJOR.MINOR.PATCH, chosen by what a release holds: see "CHANGELOG.md follows the version rules" */
const SEMVER = /^v(\d+)\.(\d+)\.(\d+)$/;
const appVersion = () => /<meta name="app-version" content="(v[^"]+)">/.exec(html)?.[1];
const CATEGORIES = ["Added", "Changed", "Removed", "Fixed", "Security"];
const onDisk = async (dir, ext) => (await readdir(join(ROOT, dir))).filter((f) => f.endsWith(ext)).map((f) => `${dir}/${f}`);

test("the service worker's VERSION matches the app-version in index.html", () => {
  const v = appVersion();
  assert.ok(v, "index.html has no <meta name=\"app-version\" content=\"v1.2.3\">");
  assert.match(v, SEMVER, `app-version must look like v1.2.3 (got ${v})`);
  assert.equal(swConst("VERSION"), `learntw-${v}`);
});

test("the Content Security Policy allows the inline script, and nothing else is inline", async () => {
  const { createHash } = await import("node:crypto");
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  assert.ok(csp, "index.html has a CSP");
  assert.ok(html.indexOf(csp[0]) < html.indexOf("<script"), "the CSP comes before every script");
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  for (const js of inline) {
    const h = createHash("sha256").update(js).digest("base64");
    assert.ok(csp[1].includes(`'sha256-${h}'`), `the CSP has no hash for inline script: ${js.slice(0, 60)}… (want sha256-${h})`);
  }
  assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+=/i, "no inline event handlers (onclick=…): the CSP blocks them");
  assert.doesNotMatch(csp[1], /'unsafe-eval'|script-src[^;]*'unsafe-inline'/, "scripts stay locked down");
});

/* the release sections of CHANGELOG.md, newest first, each with its ### categories */
async function releases() {
  const log = await read("CHANGELOG.md");
  const heads = [...log.matchAll(/^## (v\d+\.\d+\.\d+) · .*$/gm)];
  const before = log.search(/^## Before /m);
  const last = before === -1 ? log.length : before;
  return heads.map((h, i) => {
    const body = log.slice(h.index + h[0].length, heads[i + 1] ? heads[i + 1].index : last);
    return { version: h[1], cats: [...body.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim()) };
  });
}

test("CHANGELOG.md starts with this version", async () => {
  const [top] = await releases();
  assert.ok(top, "CHANGELOG.md has no '## v1.2.3 · YYYY-MM-DD' heading");
  assert.equal(top.version, appVersion(), "add a '## v1.2.3 · YYYY-MM-DD' section to CHANGELOG.md for this version");
});

/* PATCH (1.2.3 → 1.2.4): only Fixed and Security. MINOR (1.2.3 → 1.3.0): anything new or changed that old data
   and other devices still work with. MAJOR (1.2.3 → 2.0.0): saved data, backups or sync change in a way an older
   copy can't handle, or a feature is removed. Each release goes up exactly one step from the one before. */
test("CHANGELOG.md follows the version rules", async () => {
  const list = await releases();
  for (const { version, cats } of list) {
    assert.ok(cats.length > 0, `${version} has no '### Added/Changed/Removed/Fixed/Security' section`);
    for (const c of cats) {
      assert.ok(CATEGORIES.includes(c), `${version}: '### ${c}' isn't one of ${CATEGORIES.join(", ")}`);
    }
  }
  for (let i = 0; i + 1 < list.length; i++) {
    const [, ma, mi, pa] = SEMVER.exec(list[i].version).map(Number);
    const [, pma, pmi, ppa] = SEMVER.exec(list[i + 1].version).map(Number);
    const step = ma === pma + 1 && mi === 0 && pa === 0 ? "major"
      : ma === pma && mi === pmi + 1 && pa === 0 ? "minor"
      : ma === pma && mi === pmi && pa === ppa + 1 ? "patch" : null;
    assert.ok(step, `${list[i].version} must be the next patch, minor or major after ${list[i + 1].version}`);
    const cats = list[i].cats;
    if (step === "patch") {
      const extra = cats.filter((c) => c !== "Fixed" && c !== "Security");
      assert.deepEqual(extra, [], `${list[i].version} is a patch but has ${extra.join(", ")}: make it ${ma}.${mi + 1}.0`);
    }
    if (cats.includes("Removed")) {
      assert.equal(step, "major", `${list[i].version} removes something: make it ${ma + 1}.0.0`);
    }
  }
});

/* the app's What's new is made from CHANGELOG.md: editing one without remaking the other would show old notes */
test("js/changelog.js is made from this CHANGELOG.md (run npm run changelog)", async () => {
  const { build, OUT } = await import("../scripts/changelog.mjs");
  const now = (await read(OUT)).replace(/\r\n?/g, "\n");
  assert.equal(now, await build(), `${OUT} is out of date: run npm run changelog`);
  const top = /"v": "(v[^"]+)"/.exec(now)?.[1];
  assert.equal(top, appVersion(), `${OUT} must start with this version`);
});

test("every js/ and css/ file is loaded by index.html and cached by the service worker, in the same order", async () => {
  const core = swList("CORE");
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const styles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  for (const f of await onDisk("js", ".js")) {
    assert.ok(scripts.includes(f), `${f} is missing from index.html`);
    assert.ok(core.includes(f), `${f} is missing from CORE in sw.js`);
  }
  for (const f of await onDisk("css", ".css")) {
    assert.ok(styles.includes(f), `${f} is missing from index.html`);
    assert.ok(core.includes(f), `${f} is missing from CORE in sw.js`);
  }
  /* scripts share one global scope, so CORE must not drift from the order index.html loads them in */
  assert.deepEqual(core.filter((f) => f.startsWith("js/")), scripts.filter((f) => f.startsWith("js/")));
  assert.deepEqual(core.filter((f) => f.startsWith("css/")), styles.filter((f) => f.startsWith("css/")));
});

test("every file the service worker caches on install exists", async () => {
  for (const f of [...swList("CORE"), ...swList("STATIC"), ...swList("FONT_SET")]) {
    if (f === "./") {
      continue;
    }
    assert.ok(await exists(f), `${f} is listed in sw.js but doesn't exist`);
  }
});

/* CI copies only a list of files and folders to GitHub Pages. A cached file left off it is a 404 there, which fails
   the service worker's install, so installed copies quietly stay on the old version (v1.4.0 missed data/). */
test("every file the service worker caches is published to the site", async () => {
  const ci = await read(".github/workflows/test.yml");
  const m = /cp -r (.+) _site\//.exec(ci);
  assert.ok(m, "test.yml has no `cp -r … _site/` line");
  const published = m[1].trim().split(/\s+/);
  for (const f of [...swList("CORE"), ...swList("STATIC"), ...swList("FONT_SET")]) {
    if (f === "./") {
      continue;
    }
    const ok = published.some((p) => f === p || f.startsWith(p + "/"));
    assert.ok(ok, `${f} is cached by sw.js but test.yml doesn't publish it`);
  }
});

test("fonts are self-hosted: every font file named in fonts.css exists, and nothing loads from Google Fonts", async () => {
  const css = await read("fonts/fonts.css");
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(urls.length > 0);
  for (const u of urls) {
    assert.ok(await exists(`fonts/${u}`), `fonts/${u} is missing (run npm run fonts)`);
  }
  for (const f of ["index.html", "sw.js", ...(await onDisk("css", ".css"))]) {
    assert.doesNotMatch(await read(f), /fonts\.(googleapis|gstatic)\.com/, `${f} still loads Google Fonts`);
  }
});
