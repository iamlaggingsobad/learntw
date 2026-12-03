/* LearnTW API: a Cloudflare Worker in front of a D1 (SQLite) database.

   Routes
     GET    /health          is the API up
     POST   /auth/google     sign in with a Google ID token → session token
     POST   /auth/logout     end this session
     GET    /me              who am I
     DELETE /me              delete my account and all my data
     POST   /sync/push       send this device's changes
     GET    /sync/pull       get changes made elsewhere                                                   */

import { deleteAccount, me, requireUser, signInWithGoogle, signOut } from "./auth";
import { Env, HttpError, corsHeaders, json, withHeaders } from "./http";
import { pull, push } from "./sync";

export type { Env };

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const key = `${req.method} ${url.pathname.replace(/\/+$/, "") || "/"}`;
  switch (key) {
    case "GET /health":
      return json({ ok: true });
    case "POST /auth/google":
      return signInWithGoogle(req, env);
    case "POST /auth/logout":
      return signOut(env, await requireUser(req, env));
    case "GET /me":
      return me(env, await requireUser(req, env));
    case "DELETE /me":
      return deleteAccount(env, await requireUser(req, env));
    case "POST /sync/push":
      return push(req, env, (await requireUser(req, env)).userId);
    case "GET /sync/pull":
      return pull(url, env, (await requireUser(req, env)).userId);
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
      if (e instanceof HttpError) return withHeaders(json({ error: e.message }, e.status), cors);
      console.error(e); // shows in `wrangler tail` / the Cloudflare dashboard, never in the response
      return withHeaders(json({ error: "server error" }, 500), cors);
    }
  },
};
