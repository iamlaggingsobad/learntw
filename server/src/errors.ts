/* Error reports from the app (src/errors.ts), stored in the `errors` table (migrations/0004_errors.sql).

   Anyone can send one (errors happen signed out too), so the route is careful:
   - only from the app's own site (Origin in ALLOWED_ORIGINS), and ERROR_LIMIT reports a minute per IP address;
   - at most ERROR_BATCH errors per report, every field length-capped, and scrubbed again here (emails, tokens, long
     numbers, URL queries) in case a copy of the app with older rules sends something it shouldn't;
   - each row says which build sent it (channel: live, next, wip or dev, by the page's address; build: e.g.
     v1.12.0-next.7+abc1234), so the Next site's and phone previews' errors stay apart from the live app's;
   - the same error (version, or a preview's build; kind, message, source) adds to one row's count, and only the
     newest ERROR_ROWS rows are kept, so the table can't grow without end. No user, device or IP address is stored.
   - the Next site's and phone previews' rows have their own caps (PREVIEW_ROWS, PREVIEW_NEW_PER_DAY);
   - at most ERROR_NEW_PER_DAY new rows a day (errors already seen still count up), so a script sending junk from many
     addresses can't push the real errors out: with 500 rows, a flood leaves at least four days of them.

   To read them: `npm run errors` in server/ (see README.md). */

import type { ErrorItem, ErrorReport, OkResult } from "../../shared/api";
import { Env, HttpError, int, json, list, obj, originChannel, readJson, str, wipOrigin } from "./http";

export const ERROR_BATCH = 5;
export const ERROR_ROWS = 500;
export const ERROR_NEW_PER_DAY = 100;
/* the Next site's and phone previews' errors have their own, smaller room, so testing never pushes the live app's
   errors out */
export const PREVIEW_ROWS = 200;
export const PREVIEW_NEW_PER_DAY = 50;
/* SQL: the row is the live app's (rows from before channels were kept count as live) */
const LIVE = "(COALESCE(channel, 'live') = 'live')";
/* a full report is about 10,000 characters; hanzi take 3 bytes each, and the limit counts bytes */
const MAX_BYTES = 40_000;
const KEEP_MS = 90 * 86_400_000;
const MAX_COUNT = 1000; // one report can't claim an error happened a million times
/** The build as the app shows it (scripts/build.mjs versionLabel, then the commit): v1.11.0+abc1234,
    v1.12.0-next.7+abc1234, v1.12.0-wip.option-a+abc1234. Also used by sync (users.app_build). */
export const BUILD_RE = /^v\d+\.\d+\.\d+(-(next\.\d{1,6}|wip\.[a-z0-9]+(-[a-z0-9]+)*))?(\+[0-9a-f]{7,40})?$/;
export const buildOf = (v: unknown): string | null => (typeof v === "string" && v.length <= 80 && BUILD_RE.test(v) ? v : null);

/** Removes personal data a message or stack could carry. The app does the same before sending (src/errors.ts). */
export function scrub(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "<email>")
    .replace(/(https?:\/\/[^\s?#)]*)[?#][^\s)]*/g, "$1")
    .replace(/(bearer\s+)\S+/gi, "$1<token>")
    .replace(/eyJ[\w-]*\.[\w-]*(\.[\w-]*)?/g, "<token>")
    .replace(/[A-Za-z0-9_+=-]{24,}/g, (t) => (/\d/.test(t) && /[A-Za-z]/.test(t) ? "<token>" : t))
    .replace(/\d{9,}/g, "<n>");
}

const text = (v: unknown, what: string, max: number): string => {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") throw new HttpError(400, `invalid ${what}`);
  return scrub(v.slice(0, max * 2)).slice(0, max);
};

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function reportErrors(req: Request, env: Env): Promise<Response> {
  const origin = req.headers.get("Origin");
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
  if (!allowed.includes(origin ?? "") && !wipOrigin(origin, env)) throw new HttpError(403, "not from the app");
  /* Next and phone previews run the same app-version as live: told apart by the page's address, so their errors
     never land in the live app's rows (older apps send no build, but the address still tells) */
  const channel = originChannel(origin) ?? "live";
  const body = await readJson<ErrorReport>(req, MAX_BYTES);
  const version = str(body.v, "version", 20);
  if (!/^v\d+\.\d+\.\d+$/.test(version)) throw new HttpError(400, "invalid version");
  const browser = text(body.b, "browser", 40);
  /* an unreadable build is left out rather than refused: the report itself is still worth keeping */
  const build = buildOf(body.l);
  /* live keeps the old signature, so its rows carry on; a preview's rows are per build (each Next push is new) */
  const key = channel === "live" ? version : channel + " " + (build ? build.replace(/\+.*/, "") : version);
  const raw = list(body.e, "errors");
  if (raw.length < 1 || raw.length > ERROR_BATCH) throw new HttpError(400, "invalid errors");

  const now = Date.now();
  const rows = await Promise.all(raw.map(async (x) => {
    const e = obj<ErrorItem>(x, "error");
    const kind = e.k === "rejection" ? "rejection" : "error";
    const message = text(e.m, "message", 300) || "(no message)";
    const source = text(e.s, "source", 120);
    const stack = text(e.st, "stack", 1500);
    const count = e.n === undefined ? 1 : int(e.n, "count", 1, MAX_COUNT);
    return { sig: await sha256([key, kind, message, source].join("\n")), kind, message, source, stack, count };
  }));

  /* a new row only while today's quota of new rows lasts; a known error is always counted */
  const insert = env.DB.prepare(
    `INSERT INTO errors (sig, version, kind, message, source, stack, browser, count, first_seen, last_seen, channel, build)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, ?11, ?12
        WHERE EXISTS (SELECT 1 FROM errors WHERE sig = ?1)
           OR (SELECT count(*) FROM errors WHERE first_seen > ?9 - 86400000 AND ${LIVE} = (?11 = 'live')) < ?10
     ON CONFLICT (sig) DO UPDATE
       SET count = min(errors.count + excluded.count, 1000000000), last_seen = excluded.last_seen, browser = excluded.browser,
           build = COALESCE(excluded.build, errors.build)`,
  );
  await env.DB.batch([
    ...rows.map((r) => insert.bind(r.sig, version, r.kind, r.message, r.source, r.stack, browser, r.count, now, channel === "live" ? ERROR_NEW_PER_DAY : PREVIEW_NEW_PER_DAY, channel, build)),
    env.DB.prepare(
      `DELETE FROM errors WHERE last_seen < ?1
          OR (${LIVE} AND sig NOT IN (SELECT sig FROM errors WHERE ${LIVE} ORDER BY last_seen DESC LIMIT ?2))
          OR (NOT ${LIVE} AND sig NOT IN (SELECT sig FROM errors WHERE NOT ${LIVE} ORDER BY last_seen DESC LIMIT ?3))`,
    ).bind(now - KEEP_MS, ERROR_ROWS, PREVIEW_ROWS),
  ]);
  return json({ ok: true } satisfies OkResult);
}
