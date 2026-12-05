/* LearnTW API: a Cloudflare Worker in front of a D1 (SQLite) database.

   Routes
     GET    /health          is the API up
     POST   /auth/google     sign in with a Google ID token → session token
     POST   /auth/logout     end this session
     GET    /me              who am I
     DELETE /me              delete my account and all my data
     POST   /sync/push       send this device's changes
     GET    /sync/pull       get changes made elsewhere
     GET    /sync/reviews    get the review log from the other devices
     POST   /errors          an error report from the app (no sign-in needed; see errors.ts)
   Too many requests in a minute get 429 with Retry-After (see signedIn below).                                                  */

import type { ErrorResult, OkResult } from "../../shared/api";
import { deleteAccount, me, requireUser, signInWithGoogle, signOut } from "./auth";
import { reportErrors } from "./errors";
import { Env, HttpError, clientIp, corsHeaders, json, rateLimit, withHeaders } from "./http";
import { pullReviews } from "./reviews";
import { pull, push } from "./sync";

export type { Env };

/* Rate limits (wrangler.toml): sign-in per IP address, everything else per user. A first sync of all six books takes
   about 20 requests, so normal use never comes near them. The looser per-IP limit comes first: checking a session costs
   a database read, so requests with made-up tokens must be limited before it. */
async function signedIn(req: Request, env: Env) {
  await rateLimit(env.IP_LIMIT, `ip:${clientIp(req)}`);
  const s = await requireUser(req, env);
  await rateLimit(env.API_LIMIT, `user:${s.userId}`);
  return s;
}

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const key = `${req.method} ${url.pathname.replace(/\/+$/, "") || "/"}`;
  switch (key) {
    case "GET /health":
      return json({ ok: true } satisfies OkResult);
    case "POST /auth/google":
      await rateLimit(env.AUTH_LIMIT, `ip:${clientIp(req)}`);
      return signInWithGoogle(req, env);
    case "POST /auth/logout":
      return signOut(env, await signedIn(req, env));
    case "GET /me":
      return me(env, await signedIn(req, env));
    case "DELETE /me":
      return deleteAccount(env, await signedIn(req, env));
    case "POST /sync/push":
      return push(req, env, (await signedIn(req, env)).userId);
    case "GET /sync/pull":
      return pull(url, env, (await signedIn(req, env)).userId);
    case "GET /sync/reviews":
      return pullReviews(url, env, (await signedIn(req, env)).userId);
    case "POST /errors":
      await rateLimit(env.ERROR_LIMIT, `ip:${clientIp(req)}`);
      return reportErrors(req, env);
    default:
      throw new HttpError(404, "not found");
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(req.headers.get("Origin"), env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      return withHeaders(await route(req, env), cors);
    } catch (e) {
      if (e instanceof HttpError) return withHeaders(json({ error: e.message } satisfies ErrorResult, e.status), { ...e.headers, ...cors });
      console.error(e); // shows in `wrangler tail` / the Cloudflare dashboard, never in the response
      return withHeaders(json({ error: "server error" } satisfies ErrorResult, 500), cors);
    }
  },
};
