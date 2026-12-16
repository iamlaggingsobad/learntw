/* Feedback from the app (Settings › Send feedback, src/feedback.ts), stored in the `feedback` table
   (migrations/0008_feedback.sql) and read in the admin panel's Feedback tab.

   No sign-in needed, so the route is careful, like POST /errors:
   - only from the app's own site or a phone preview of it (Origin), and FEEDBACK_LIMIT messages a minute per IP address;
   - the body is capped (MAX_BYTES), every field length-capped, the screenshot must be a small JPEG, PNG or WebP data
     URL; app details are scrubbed of emails, tokens and long numbers (what the person typed is kept as they wrote it:
     they may leave an address on purpose);
   - at most FEEDBACK_NEW_PER_DAY messages a day from everyone together (429 after that: the app keeps the message and
     tries again later); only the newest FEEDBACK_ROWS rows are kept, and screenshots only on the newest IMAGE_ROWS
     (D1's free plan caps a database at 500 MB: at most about 70 MB of screenshots);
   - the app's own id (q) makes a retry after a lost answer a no-op. No user, device or IP address is stored. */

import type { FeedbackKind, FeedbackReport, OkResult } from "../../shared/api";
import { buildOf, scrub } from "./errors";
import { Env, HttpError, json, originChannel, readJson, str, wipOrigin } from "./http";

export const FEEDBACK_ROWS = 1000;
export const IMAGE_ROWS = 100;
export const FEEDBACK_NEW_PER_DAY = 50;
export const FEEDBACK_TEXT = 4000;
const DETAILS = 6000;
/* the app makes screenshots about 100-250 kB; a data URL is a third bigger than the image */
export const IMAGE_CHARS = 700_000;
const MAX_BYTES = IMAGE_CHARS + 60_000;
const KINDS: FeedbackKind[] = ["bug", "idea", "other"];
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function sendFeedback(req: Request, env: Env): Promise<Response> {
  const origin = req.headers.get("Origin");
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
  if (!allowed.includes(origin ?? "") && !wipOrigin(origin, env)) {
    throw new HttpError(403, "not from the app");
  }
  const channel = originChannel(origin) ?? "live";
  const body = await readJson<FeedbackReport>(req, MAX_BYTES);
  const qid = str(body.q, "id", 40, 8);
  if (!/^[A-Za-z0-9_-]+$/.test(qid)) {
    throw new HttpError(400, "invalid id");
  }
  const kind = KINDS.find((k) => k === body.k);
  if (!kind) {
    throw new HttpError(400, "invalid kind");
  }
  const message = str(body.m, "message", FEEDBACK_TEXT).trim();
  if (!message) {
    throw new HttpError(400, "invalid message");
  }
  const version = str(body.v, "version", 20);
  if (!/^v\d+\.\d+\.\d+$/.test(version)) {
    throw new HttpError(400, "invalid version");
  }
  const build = buildOf(body.l);
  const browser = typeof body.b === "string" ? scrub(body.b.slice(0, 60)) : "";
  const details = typeof body.d === "string" ? scrub(body.d.slice(0, DETAILS * 2)).slice(0, DETAILS) : "";
  let image: string | null = null;
  if (body.i !== undefined && body.i !== null && body.i !== "") {
    image = str(body.i, "image", IMAGE_CHARS);
    if (!IMAGE_RE.test(image)) {
      throw new HttpError(400, "invalid image");
    }
  }

  const now = Date.now();
  /* a message already stored (a retry) answers ok without counting against the day */
  const seen = await env.DB.prepare("SELECT 1 FROM feedback WHERE qid = ?").bind(qid).first();
  if (seen) {
    return json({ ok: true } satisfies OkResult);
  }
  const today = await env.DB.prepare("SELECT count(*) AS n FROM feedback WHERE created > ?").bind(now - 86_400_000).first<{ n: number }>();
  if ((today?.n ?? 0) >= FEEDBACK_NEW_PER_DAY) {
    throw new HttpError(429, "too much feedback today, try again tomorrow", { "Retry-After": "3600" });
  }
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO feedback (qid, created, kind, message, version, build, channel, browser, details, image)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (qid) DO NOTHING`,
    ).bind(qid, now, kind, message, version, build, channel, browser, details, image),
    env.DB.prepare("DELETE FROM feedback WHERE id NOT IN (SELECT id FROM feedback ORDER BY id DESC LIMIT ?)").bind(FEEDBACK_ROWS),
    env.DB.prepare(
      "UPDATE feedback SET image = NULL WHERE image IS NOT NULL AND id NOT IN (SELECT id FROM feedback WHERE image IS NOT NULL ORDER BY id DESC LIMIT ?)",
    ).bind(IMAGE_ROWS),
  ]);
  return json({ ok: true } satisfies OkResult);
}
