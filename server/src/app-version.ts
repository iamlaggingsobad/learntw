/* The oldest app that may still sync: MIN_APP in wrangler.toml ([vars], e.g. "v1.12.0"; empty: any app). An app
   kept offline for weeks still runs its old code; when a release needs every app to move on (a change the old code
   would get wrong), raising MIN_APP turns the older ones away with 426 and a message to update, instead of the API
   staying compatible with them forever. Apps send their version: "app" in a push, ?app= on a pull. */

import { Env, HttpError } from "./http";

const VER_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** true when version a is older than b (both "v1.2.3") */
export function olderThan(a: string, b: string): boolean {
  const x = VER_RE.exec(a);
  const y = VER_RE.exec(b);
  if (!x || !y) return false;
  for (let i = 1; i <= 3; i++) {
    if (Number(x[i]) !== Number(y[i])) return Number(x[i]) < Number(y[i]);
  }
  return false;
}

/** refuses an app older than MIN_APP; an app that doesn't say its version is older than any */
export function checkApp(app: unknown, env: Env & { MIN_APP?: string }): void {
  const min = (env.MIN_APP ?? "").trim();
  if (!VER_RE.test(min)) return;
  if (typeof app !== "string" || !VER_RE.test(app) || olderThan(app, min)) {
    throw new HttpError(426, "this version of the app is too old to sync: update it (Settings › Check for updates)");
  }
}
