/* Builds the site into dist/: what GitHub Pages publishes, and what the tests serve.

   - src/*.ts → dist/js/*.js: the TypeScript's types are blanked out with spaces (ts-blank-space), nothing else
     changes. Every line and column stays where it was, so an error report's "js/answer.js:120:9" is line 120,
     column 9 of src/answer.ts. index.html loads the scripts in its own order, as before.
   - dist/js/changelog.js (the app's What's new) is made from CHANGELOG.md (scripts/changelog.mjs).
   - dist/sw.js gets its lists filled in from what was built, so the service worker never caches a file that isn't
     published (v1.4.0) and never misses one: VERSION from app-version in index.html, CORE from the styles and
     scripts index.html loads (and data/), STATIC from icons/ and vendor/.
   - Everything else the page needs is copied as it is. decks/ (200 MB) only with --decks: CI's publish step uses it;
     the tests serve decks/ straight from the repo.

   npm run build             builds dist/
   npm run build -- --decks  the same, with decks/ (what CI publishes) */
import { readFile, writeFile, readdir, mkdir, rm, cp, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import blank from "ts-blank-space";
import { build as changelog } from "./changelog.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DIST = join(ROOT, "dist");
/* copied as they are */
const STATIC_FILES = ["index.html", "manifest.json", "LICENSE", "THIRD_PARTY_NOTICES.md", "PRIVACY.md"];
const STATIC_DIRS = ["css", "icons", "vendor", "fonts", "data"];

const files = async (dir) => (await readdir(join(ROOT, dir), { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name).sort();
const exists = (p) => stat(p).then((s) => s.isFile(), () => false);

/* TypeScript → JavaScript, keeping every position. Syntax that can't simply be blanked out (enum, namespace,
   constructor parameter properties) is refused; tsconfig's erasableSyntaxOnly says the same while you type. */
export function strip(ts, name) {
  const bad = [];
  const js = blank(ts, (node) => bad.push(node));
  if (bad.length) {
    throw new Error(`${name}: TypeScript that can't be blanked out (enum, namespace, parameter property…): ${bad.map((n) => ts.slice(n.pos, n.end).trim().slice(0, 60)).join(" | ")}`);
  }
  return js;
}

/* the styles and scripts index.html loads, in order */
export function pageFiles(html) {
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  /* fonts/fonts.css has its own <link> inside <noscript>: it is one of the fonts, cached with them (FONT_SET) */
  const styles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]).filter((f) => f.startsWith("css/"));
  const version = /<meta name="app-version" content="(v\d+\.\d+\.\d+)">/.exec(html)?.[1];
  if (!version) {
    throw new Error('index.html has no <meta name="app-version" content="v1.2.3">');
  }
  return { scripts, styles, version };
}

/* src/sw.ts with its lists filled in. Each `declare const X: …;` line becomes `const X = …;` on the same line. */
export function fillSw(ts, lists) {
  let out = ts;
  for (const [name, value] of Object.entries(lists)) {
    const re = new RegExp(`^declare const ${name}: [^;]+;`, "m");
    if (!re.test(out)) {
      throw new Error(`src/sw.ts has no "declare const ${name}: …;" line to fill in`);
    }
    const v = Array.isArray(value) ? "[" + value.map((x) => JSON.stringify(x)).join(", ") + "]" : JSON.stringify(value);
    out = out.replace(re, `const ${name} = ${v};`);
  }
  return out;
}

/* the lists a service worker caches: CORE, STATIC and FONT_SET */
export function swList(sw, name) {
  const m = new RegExp(`const ${name} = (\\[[^\\]]*\\]);`).exec(sw);
  if (!m) {
    throw new Error(`sw.js has no ${name} list`);
  }
  return JSON.parse(m[1]);
}

export async function build({ decks = false, out = DIST } = {}) {
  const html = await readFile(join(ROOT, "index.html"), "utf8");
  const { scripts, styles, version } = pageFiles(html);

  /* every script and style is loaded by the page, and everything the page loads exists */
  const sources = (await files("src")).filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts") && f !== "sw.ts");
  for (const f of sources) {
    if (!scripts.includes("js/" + f.replace(/\.ts$/, ".js"))) {
      throw new Error(`src/${f} isn't loaded by index.html: add <script src="js/${f.replace(/\.ts$/, ".js")}"></script>`);
    }
  }
  for (const f of await files("css")) {
    if (f.endsWith(".css") && !styles.includes("css/" + f)) {
      throw new Error(`css/${f} isn't loaded by index.html`);
    }
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "js"), { recursive: true });
  for (const f of STATIC_FILES) {
    await cp(join(ROOT, f), join(out, f));
  }
  for (const d of STATIC_DIRS) {
    await cp(join(ROOT, d), join(out, d), { recursive: true });
  }
  if (decks) {
    await cp(join(ROOT, "decks"), join(out, "decks"), { recursive: true });
  }

  for (const s of scripts) {
    const m = /^js\/([\w-]+)\.js$/.exec(s);
    if (!m) {
      throw new Error(`index.html loads ${s}: scripts live in js/ (made from src/)`);
    }
    if (m[1] === "changelog") {
      await writeFile(join(out, s), await changelog());
      continue;
    }
    const ts = join(ROOT, "src", m[1] + ".ts");
    if (!(await exists(ts))) {
      throw new Error(`index.html loads ${s}, but there is no src/${m[1]}.ts`);
    }
    await writeFile(join(out, s), strip(await readFile(ts, "utf8"), `src/${m[1]}.ts`));
  }

  const data = (await files("data")).map((f) => "data/" + f);
  const core = ["./", "index.html", "manifest.json", ...styles, ...scripts, ...data];
  const libs = [...(await files("icons")).map((f) => "icons/" + f), ...(await files("vendor")).map((f) => "vendor/" + f)];
  const sw = strip(fillSw(await readFile(join(ROOT, "src", "sw.ts"), "utf8"), { VERSION: "learntw-" + version, CORE: core, STATIC: libs }), "src/sw.ts");
  await writeFile(join(out, "sw.js"), sw);

  /* the last check: a file the service worker caches on install but the site doesn't have fails the install, and
     installed copies quietly stay on the old version */
  for (const f of [...swList(sw, "CORE"), ...swList(sw, "STATIC"), ...swList(sw, "FONT_SET")]) {
    if (f !== "./" && !(await exists(join(out, f)))) {
      throw new Error(`sw.js caches ${f}, but the build has no such file`);
    }
  }
  return { version, core, libs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t = Date.now();
  const { version, core } = await build({ decks: process.argv.includes("--decks") });
  console.log(`built ${version} into dist/ (${core.length} app files) in ${Date.now() - t} ms`);
}
