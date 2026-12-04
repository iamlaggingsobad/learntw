/* Test helpers: serve the app over http, open it in Chromium, and seed a deck.
   Every test gets its own browser context, so storage (IndexedDB, localStorage) never leaks between tests. */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const fixture = async (name) => JSON.parse(await readFile(join(ROOT, "tests", "fixtures", name), "utf8"));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };

/** A tiny static file server for the repo, on a random free port. */
export async function serveApp() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(ROOT, path.endsWith("/") ? path + "index.html" : path);
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    try {
      if (!(await stat(file)).isFile()) throw new Error();
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((ok) => server.close(ok)) };
}

let browser;
export async function launch() {
  // The test API runs on its own local port. Newer Chromium (Local Network Access) refuses a page's requests to another
  // local port unless a person allows it, and no one is there to click Allow in a test. Only this test browser is
  // changed; the live site and its CSP are not.
  browser ??= await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets"] });
  return browser;
}
export async function closeBrowser() {
  await browser?.close();
  browser = undefined;
}

/**
 * Opens the app in a fresh context.
 * - cloud: { api, googleClientId } to point the app at a test server; omitted = accounts switched off
 * - the network is cut off except the app itself and the test API, so no test depends on GitHub, Google or fonts
 */
export async function openApp(app, { cloud = { api: "", googleClientId: "" }, colorScheme = "light", viewport = { width: 400, height: 860 } } = {}) {
  const b = await launch();
  const context = await b.newContext({ viewport, colorScheme, serviceWorkers: "block", acceptDownloads: true });
  const errors = [];
  await context.route("**/*", async (route) => {
    const u = route.request().url();
    if (u.endsWith("/js/config.js")) {
      return route.fulfill({ contentType: "text/javascript", body: `const CLOUD=${JSON.stringify(cloud)};` });
    }
    // the test API runs on a random local port: let the page's CSP reach it, like the live API
    if (cloud.api && route.request().resourceType() === "document" && u.startsWith(app.url)) {
      const res = await route.fetch();
      const body = (await res.text()).replace("connect-src 'self'", "connect-src 'self' " + new URL(cloud.api).origin);
      return route.fulfill({ response: res, body });
    }
    if (u.startsWith(app.url) || (cloud.api && u.startsWith(cloud.api))) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  // anything the Content Security Policy blocks shows as a console error: count it as a failure
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) errors.push(m.text());
  });
  await page.goto(app.url);
  await page.waitForFunction(() => typeof home === "function");
  return { page, context, errors };
}

/** Puts a deck (and optional progress / settings) into the page's storage, then reloads. */
export async function seed(page, { cards, name = "ACICC_Book1", prog = null, logs = [], local = {} }) {
  await page.evaluate(
    async ([cards, name, prog, logs, local]) => {
      localStorage.clear();
      for (const k in local) localStorage.setItem(k, local[k]);
      await dbPut("decks", { id: "d1", name, cards });
      if (prog) await dbPut("prog", { id: "d1", c: {}, ...prog });
      for (const l of logs) await dbPut("log", l);
    },
    [cards, name, prog, logs, local],
  );
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await page.waitForTimeout(300);
}

/** Opens the seeded book and starts a session in the given quiz mode ("h" hanzi, "p" pinyin, "e" English). */
export async function startSession(page, mode = "h") {
  await page.evaluate((m) => localStorage.setItem("mode@d1", m), mode);
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(250);
  await page.evaluate(() => start());
  await page.waitForTimeout(400);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
