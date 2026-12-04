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
const appVersion = () => /<meta name="app-version" content="v(\d+)">/.exec(html)?.[1];
const onDisk = async (dir, ext) => (await readdir(join(ROOT, dir))).filter((f) => f.endsWith(ext)).map((f) => `${dir}/${f}`);

test("the service worker's VERSION matches the app-version in index.html", () => {
  const v = appVersion();
  assert.ok(v, "index.html has no <meta name=\"app-version\" content=\"vNN\">");
  assert.equal(swConst("VERSION"), `learntw-v${v}`);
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

test("CHANGELOG.md starts with this version", async () => {
  const top = /^## v(\d+)\b/m.exec(await read("CHANGELOG.md"));
  assert.ok(top, "CHANGELOG.md has no '## vNN' heading");
  assert.equal(top[1], appVersion(), "add a '## vNN' section to CHANGELOG.md for this version");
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
