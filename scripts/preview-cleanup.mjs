/* Deletes phone preview versions (npm run preview:phone, alias wip-<name>) of the site Worker older than 14 days.
   A link follows its newest version, so a name updated in the last 14 days keeps working; a name left alone longer
   stops working. Never touches the deployed version, the Next preview (alias next) or PR previews.
     node scripts/preview-cleanup.mjs            deletes
     node scripts/preview-cleanup.mjs --dry-run  only lists
   Needs CLOUDFLARE_API_TOKEN (Workers Scripts Edit) and CLOUDFLARE_ACCOUNT_ID. Run weekly by
   .github/workflows/preview-cleanup.yml. */
import { fileURLToPath } from "node:url";

const WORKER = "learntw";
export const MAX_AGE_DAYS = 14;

/* the versions to delete: alias wip-*, older than the limit, not deployed */
export function pickStale(versions, deployedIds, now = Date.now()) {
  const limit = now - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  return versions.filter((v) => {
    const alias = v.annotations?.["workers/alias"] ?? "";
    if (!alias.startsWith("wip-")) {
      return false;
    }
    if (deployedIds.has(v.id)) {
      return false;
    }
    return Date.parse(v.metadata.created_on) < limit;
  });
}

async function api(method, path, query) {
  const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    url.searchParams.set(k, String(v));
  }
  const r = await fetch(url, { method, headers: { Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.success === false) {
    throw new Error(`${method} ${path}: HTTP ${r.status} ${JSON.stringify(body.errors ?? "")}`);
  }
  return body;
}

async function main(dryRun) {
  if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) {
    throw new Error("needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID");
  }
  const versions = [];
  for (let page = 1; ; page++) {
    const r = await api("GET", `/workers/scripts/${WORKER}/versions`, { page, per_page: 100 });
    const items = r.result?.items ?? [];
    versions.push(...items);
    if (items.length < 100) {
      break;
    }
  }
  const dep = await api("GET", `/workers/scripts/${WORKER}/deployments`);
  const deployed = new Set((dep.result?.deployments ?? []).flatMap((d) => d.versions.map((x) => x.version_id)));
  const stale = pickStale(versions, deployed);
  console.log(`${versions.length} versions, ${stale.length} old phone previews` + (dryRun ? " (dry run)" : ""));
  for (const v of stale) {
    console.log(`  ${v.annotations["workers/alias"]}  #${v.number}  ${v.metadata.created_on.slice(0, 10)}`);
    if (!dryRun) {
      await api("DELETE", `/workers/workers/${WORKER}/versions/${v.id}`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main(process.argv.includes("--dry-run")).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
