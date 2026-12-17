/* LearnTW · where the account server lives. Leave both empty to run without accounts (progress stays on this device).
   api: the Worker's address from `npm run deploy` in server/, e.g. "https://learntw-api.yourname.workers.dev"
   googleClientId: the OAuth client ID from Google Cloud, ending in .apps.googleusercontent.com
   Neither is a secret: both are meant to be visible in the page. */
const CLOUD: CloudConfig = {
  /* the Next site and phone previews (next.zhantai-app.pages.dev, wip-<name>.zhantai-app.pages.dev; until the old
     address closes also next-learntw… and wip-<name>-learntw…) talk to the Next API (main's server code, same database; CI uploads it on each
     push), so server changes are tried there before a release; the live site talks to the released API */
  api: /^(next|wip-[a-z0-9-]+)(-learntw\.|\.zhantai-app\.)/.test(location.hostname) ? "https://next-learntw-api.iamlaggingsobad.workers.dev" : "https://learntw-api.iamlaggingsobad.workers.dev",
  googleClientId: "925570235937-md1u2j93l7p5ce1er1dtbqlhehc8n19o.apps.googleusercontent.com"
};
