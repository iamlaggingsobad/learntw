/* Who may use the admin panel: Cloudflare Access stands in front of the admin Worker and only lets the admin's email
   through (one-time PIN sent to that address). Access then adds a signed JWT to every request, in the
   Cf-Access-Jwt-Assertion header. This file checks that JWT again, so the panel stays shut even if Access is switched
   off or misconfigured: signature (Access's public keys), issuer (our team), audience (this app), expiry, and the
   email against ADMIN_EMAILS. Nothing missing or unset ever lets a request through. */

import { b64urlDecode } from "../auth";
import { HttpError } from "../http";

export interface AccessEnv {
  /** the Zero Trust team name: <team>.cloudflareaccess.com */
  ACCESS_TEAM?: string;
  /** the Access application's "Application Audience (AUD) Tag" */
  ACCESS_AUD?: string;
  /** who may use the panel, comma-separated (a secret, so no email sits in the public repo) */
  ADMIN_EMAILS?: string;
}

type AccessKey = JsonWebKey & { kid: string };
export type AccessCertFetcher = (team: string) => Promise<AccessKey[]>;

const fetchCerts: AccessCertFetcher = async (team) => {
  const r = await fetch(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`);
  if (!r.ok) throw new HttpError(502, "couldn't reach Cloudflare Access to check the sign-in");
  return ((await r.json()) as { keys: AccessKey[] }).keys;
};
let certFetcher: AccessCertFetcher = fetchCerts;
let cache: { team: string; keys: AccessKey[]; until: number; at: number } | null = null;

/** Tests swap in their own key set. */
export function setAccessCertFetcher(f: AccessCertFetcher): void {
  certFetcher = f;
  cache = null;
}

/* An unknown key id fetches the keys again (Access rotates them), but at most once a minute, so made-up tokens can't
   make every request call out to Cloudflare. */
const REFETCH_MS = 60_000;
async function accessKey(team: string, kid: string): Promise<AccessKey | undefined> {
  const now = Date.now();
  const stale = !cache || cache.team !== team || now > cache.until;
  if (stale || (!cache!.keys.some((k) => k.kid === kid) && now - cache!.at > REFETCH_MS)) {
    cache = { team, keys: await certFetcher(team), until: now + 3_600_000, at: now };
  }
  return cache!.keys.find((k) => k.kid === kid);
}

const parse = (s: string): Record<string, unknown> => {
  try {
    return JSON.parse(new TextDecoder().decode(b64urlDecode(s)));
  } catch {
    throw new HttpError(401, "malformed Access token");
  }
};

/** The admin's email, or throws 401/403. */
export async function requireAdmin(req: Request, env: AccessEnv, now = Date.now()): Promise<string> {
  const team = env.ACCESS_TEAM?.trim(),
    aud = env.ACCESS_AUD?.trim();
  const admins = (env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!team || !aud || !admins.length) throw new HttpError(403, "admin panel not set up: ACCESS_TEAM, ACCESS_AUD and ADMIN_EMAILS are needed");
  if (!/^[a-z0-9-]+$/.test(team)) throw new HttpError(403, "ACCESS_TEAM must be the team name only");

  const token = req.headers.get("Cf-Access-Jwt-Assertion") ?? "";
  const parts = token.split(".");
  if (parts.length !== 3) throw new HttpError(401, "no Cloudflare Access sign-in");
  const head = parse(parts[0]);
  if (head.alg !== "RS256" || typeof head.kid !== "string") throw new HttpError(401, "unexpected Access token type");
  const jwk = await accessKey(team, head.kid);
  if (!jwk) throw new HttpError(401, "Access token signed with an unknown key");
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlDecode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new HttpError(401, "Access token signature doesn't match");

  const c = parse(parts[1]);
  const nowS = Math.floor(now / 1000);
  if (c.iss !== `https://${team}.cloudflareaccess.com`) throw new HttpError(401, "Access token from another team");
  const auds = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!auds.includes(aud)) throw new HttpError(401, "Access token for another application");
  if (typeof c.exp !== "number" || c.exp < nowS) throw new HttpError(401, "Access sign-in expired, reload the page");
  if (typeof c.nbf === "number" && c.nbf > nowS + 60) throw new HttpError(401, "Access token not valid yet");
  const email = typeof c.email === "string" ? c.email.toLowerCase() : "";
  if (!email || !admins.includes(email)) throw new HttpError(403, "not an admin");
  return email;
}
