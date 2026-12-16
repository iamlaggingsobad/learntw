/* The app's sandbox (testing panel, src/sandbox.ts) on the Next site, which beta testers use too: it opens only for
   the owner. This route sits behind Access like the rest of the panel and hands out a link to Next carrying a token
   signed with SANDBOX_KEY (an ECDSA P-256 private key, as a JWK secret). The app checks the signature with the
   matching public key, the site and the expiry; anything missing or wrong keeps the panel hidden. Without the secret
   this route refuses. */

import { b64urlEncode } from "../auth";
import { HttpError, json } from "../http";

export interface SandboxEnv {
  SANDBOX_KEY?: string;
}

export const SANDBOX_HOST = "next-learntw.iamlaggingsobad.workers.dev";
/* a device keeps the panel this long, then needs a new link */
export const SANDBOX_DAYS = 90;

export async function sandboxLink(env: SandboxEnv, now = Date.now()): Promise<Response> {
  let jwk: JsonWebKey;
  try {
    jwk = JSON.parse(env.SANDBOX_KEY ?? "");
  } catch {
    throw new HttpError(403, "sandbox not set up: SANDBOX_KEY is needed");
  }
  if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d) throw new HttpError(403, "SANDBOX_KEY must be an EC P-256 private key (JWK)");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const exp = now + SANDBOX_DAYS * 864e5;
  const body = b64urlEncode(new TextEncoder().encode(JSON.stringify({ h: SANDBOX_HOST, exp })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body)));
  const token = body + "." + b64urlEncode(sig);
  return json({ link: `https://${SANDBOX_HOST}/#sbx=${token}`, exp });
}
