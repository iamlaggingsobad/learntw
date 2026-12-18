/* Puts the working tree (committed or not) on a link to open on a phone, without pushing:
     npm run preview:phone -- <name>     → https://wip-<name>.zhantai-app.pages.dev
   It uploads a Cloudflare Pages deployment on branch wip-<name>, never production, so the live and Next sites don't
   change. Each name has its own link (and so its own books and progress); the same name again updates it. Sign-in and
   sync don't work there: the API only allows the live and Next addresses. Needs `npx wrangler login` once, and `npm ci`
   in server/. */
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, build, buildId } from "./build.mjs";

/* the link for a name; a name that wouldn't make a valid address is refused */
export function previewLink(name) {
  /* Pages cuts a branch's link name at 28 characters: "wip-" + name must fit, or two names could share a link */
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? "") || name.length > 24) {
    throw new Error("give a short name in small letters, digits and dashes: npm run preview:phone -- option-a");
  }
  return { alias: "wip-" + name, url: `https://wip-${name}.zhantai-app.pages.dev` };
}

async function main(name) {
  const { alias, url } = previewLink(name);
  /* its own folder: tests and other builds rewrite dist/ */
  const out = await mkdtemp(join(tmpdir(), "zhantai-preview-"));
  /* shown on the preview's strip: the commit and the time, so an updated link can be told from the old one */
  process.env.BUILD_ID = buildId() + " " + new Date().toTimeString().slice(0, 5);
  process.env.BUILD_CHANNEL = alias.replace("-", ".");
  try {
    await build({ decks: true, out });
    const wrangler = join(ROOT, "server", "node_modules", "wrangler", "bin", "wrangler.js");
    /* run from the temp folder: a wrangler.toml nearby would turn "pages deploy" into a Worker deploy */
    const r = spawnSync(process.execPath, [wrangler, "pages", "deploy", out, "--project-name", "zhantai-app",
      "--branch", alias, "--commit-message", "phone preview " + name, "--commit-dirty=true"], { cwd: tmpdir(), stdio: "inherit" });
    if (r.status !== 0) {
      throw new Error("the upload failed (wrangler's message is above)");
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
  console.log("\nOpen on the phone: " + url);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main(process.argv[2]).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
