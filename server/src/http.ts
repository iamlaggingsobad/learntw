/* Small HTTP helpers shared by the routes: JSON responses, typed errors, CORS, safe body reading. */

export interface Env {
  DB: D1Database;
  GOOGLE_CLIENT_ID: string;
  ALLOWED_ORIGINS: string;
}

/** An error with an HTTP status. Anything else that is thrown becomes a 500 with no details leaked. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

/** CORS: only the sites listed in ALLOWED_ORIGINS may call the API from a browser. */
export function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
  const h: Record<string, string> = { Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

export function withHeaders(res: Response, extra: Record<string, string>): Response {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  return r;
}

/** Reads a JSON object body, refusing anything larger than maxBytes. */
export async function readJson(req: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const len = Number(req.headers.get("Content-Length") ?? "0");
  if (len > maxBytes) throw new HttpError(413, "request too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "request too large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "body is not valid JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "body must be a JSON object");
  return body as Record<string, unknown>;
}

/* ---- validation helpers: every value from the client is checked before it reaches SQL ---- */

export function str(v: unknown, what: string, max: number, min = 1): string {
  if (typeof v !== "string" || v.length < min || v.length > max) throw new HttpError(400, `invalid ${what}`);
  return v;
}

export function int(v: unknown, what: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new HttpError(400, `invalid ${what}`);
  return v;
}

export function list(v: unknown, what: string): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new HttpError(400, `${what} must be a list`);
  return v;
}

export function obj(v: unknown, what: string): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new HttpError(400, `invalid ${what}`);
  return v as Record<string, unknown>;
}

/** A device id: the app makes a random one per browser. */
export const device = (v: unknown): string => {
  const d = str(v, "device", 64, 8);
  if (!/^[A-Za-z0-9_-]+$/.test(d)) throw new HttpError(400, "invalid device");
  return d;
};

export const DAY_MS = 86_400_000;
