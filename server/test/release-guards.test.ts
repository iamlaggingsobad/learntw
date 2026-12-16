/* Guards for releases: the oldest app that may sync (MIN_APP), and the error reports' own room for the Next site and
   phone previews, so testing never pushes the live app's errors out. */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import worker from "../src/index.ts";
import { b64urlEncode, setCertFetcher } from "../src/auth.ts";
import { D1Shim } from "./d1-shim.ts";
import { olderThan } from "../src/app-version.ts";
import { ERROR_BATCH, ERROR_NEW_PER_DAY, PREVIEW_NEW_PER_DAY, PREVIEW_ROWS } from "../src/errors.ts";

const here = dirname(fileURLToPath(import.meta.url));
const CLIENT_ID = "test-client.apps.googleusercontent.com";
const ORIGIN = "https://learntw.iamlaggingsobad.workers.dev";
const NEXT = "https://next-learntw.iamlaggingsobad.workers.dev";
let env: any;
let keys: CryptoKeyPair;
let ipN = 0;

before(async () => {
  keys = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const pub = await crypto.subtle.exportKey("jwk", keys.publicKey);
  setCertFetcher(async () => ({ keys: [{ ...pub, kid: "k1" }], maxAge: 3600 }));
  env = { DB: new D1Shim(join(here, "..", "migrations")), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_ORIGINS: ORIGIN + "," + NEXT };
});

const enc = (o: unknown) => b64urlEncode(new TextEncoder().encode(JSON.stringify(o)));
async function googleToken(sub: string) {
  const now = Math.floor(Date.now() / 1000);
  const body = enc({ iss: "https://accounts.google.com", aud: CLIENT_ID, iat: now, exp: now + 3600, sub, email: sub + "@example.com", name: sub });
  const head = enc({ alg: "RS256", kid: "k1", typ: "JWT" });
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64urlEncode(sig)}`;
}
async function call(method: string, path: string, body?: unknown, token?: string, origin = ORIGIN) {
  const headers: Record<string, string> = { Origin: origin, "CF-Connecting-IP": `10.8.0.${++ipN}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}
const card = { deck: "ACICC_Book1", mode: "h", card: "你|nǐ|you", rec: { b: 1, d: 0, s: 1, r: 1, w: 0, t: Date.now() - 1000 } };

test("versions compare by number", () => {
  assert.ok(olderThan("v1.9.0", "v1.10.0"));
  assert.ok(olderThan("v1.11.9", "v1.12.0"));
  assert.ok(!olderThan("v1.12.0", "v1.12.0"));
  assert.ok(!olderThan("v2.0.0", "v1.99.99"));
});

test("MIN_APP: older apps, and apps that don't say, are told to update; newer ones and an empty MIN_APP sync", async () => {
  const r = await call("POST", "/auth/google", { credential: await googleToken("min-app"), device: "device-aaaa" });
  assert.equal(r.status, 200);
  const tok = r.body.token as string;
  const push = (app?: string) => call("POST", "/sync/push", { device: "device-aaaa", app, cards: [card] }, tok);
  const pull = (app?: string) => call("GET", "/sync/pull?device=device-aaaa&since=0" + (app ? "&app=" + app : ""), undefined, tok);
  const reviews = (app?: string) => call("GET", "/sync/reviews?device=device-aaaa&since=0" + (app ? "&app=" + app : ""), undefined, tok);
  assert.equal((await push()).status, 200, "off by default: any app syncs");
  assert.equal((await pull()).status, 200);
  env.MIN_APP = "v1.12.0";
  try {
    for (const res of [await push("v1.11.0"), await pull("v1.11.0"), await reviews("v1.11.0"), await push(), await pull()]) {
      assert.equal(res.status, 426);
      assert.match(res.body.error, /update/);
    }
    assert.equal((await push("v1.12.0")).status, 200);
    assert.equal((await pull("v1.12.0")).status, 200);
    assert.equal((await reviews("v1.13.1")).status, 200);
  } finally {
    delete env.MIN_APP;
  }
});

const oops = (m: string) => ({ k: "error", m, s: "js/answer.js:10:5", st: "" });
const report = (origin: string, ms: string[]) => call("POST", "/errors", { v: "v1.11.0", e: ms.map(oops) }, undefined, origin);
const rows = () => env.DB.db.prepare("SELECT COALESCE(channel, 'live') AS channel, message FROM errors").all() as { channel: string; message: string }[];

test("error reports: the Next site has its own daily room and row cap, apart from live", async () => {
  env.DB.db.exec("DELETE FROM errors");
  for (let i = 0; i < PREVIEW_NEW_PER_DAY + 20; i += ERROR_BATCH) {
    await report(NEXT, Array.from({ length: ERROR_BATCH }, (_, j) => "next " + (i + j)));
  }
  assert.equal(rows().filter((r) => r.channel === "next").length, PREVIEW_NEW_PER_DAY, "Next stops at its own quota");
  assert.equal((await report(ORIGIN, ["live bug"])).status, 200);
  assert.ok(rows().some((r) => r.message === "live bug"), "live still has room");
  // more preview rows than they may keep (first seen days ago, so the quota is free): the oldest go, live rows stay
  env.DB.db.exec("DELETE FROM errors WHERE channel = 'next'");
  const old = Date.now() - 3 * 86_400_000;
  const ins = env.DB.db.prepare("INSERT INTO errors (sig, version, kind, message, source, stack, browser, count, first_seen, last_seen, channel) VALUES (?, 'v1.11.0', 'error', ?, '', '', '', 1, ?, ?, 'next')");
  for (let i = 0; i < PREVIEW_ROWS; i++) {
    ins.run("p" + i, "old next " + i, old, old + i);
  }
  await report(NEXT, ["newest next"]);
  const r = rows();
  assert.equal(r.filter((x) => x.channel === "next").length, PREVIEW_ROWS);
  assert.ok(r.some((x) => x.message === "live bug"));
  assert.ok(r.some((x) => x.message === "newest next"));
  assert.ok(ERROR_NEW_PER_DAY > PREVIEW_NEW_PER_DAY);
});
