/* LearnTW · where the account server lives. Leave both empty to run without accounts (progress stays on this device).
   api: the Worker's address from `npm run deploy` in server/, e.g. "https://learntw-api.yourname.workers.dev"
   googleClientId: the OAuth client ID from Google Cloud, ending in .apps.googleusercontent.com
   Neither is a secret: both are meant to be visible in the page. */
const CLOUD: CloudConfig = {
  api: "https://learntw-api.iamlaggingsobad.workers.dev",
  googleClientId: "925570235937-md1u2j93l7p5ce1er1dtbqlhehc8n19o.apps.googleusercontent.com"
};
