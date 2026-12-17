/* Zhàntái · The move to a new address (2026-12): the site moved from learntw.iamlaggingsobad.workers.dev to Cloudflare
   Pages, zhantai-app.pages.dev (and Next from next-learntw… to next.zhantai-app.pages.dev).
   A browser keeps books and progress for each address separately, so at the new address everyone starts empty. On the
   old address the home screen says where the app is now and how to take progress along: synced (Google or a sync
   code), sign in the same way there; otherwise make a sync code here and enter it there. The same build runs at both
   addresses; only the old one shows it. Not automatic: an iPhone Home Screen app opens links in Safari, whose storage
   is separate. */
const MOVED: Record<string, string> = {
  "learntw.iamlaggingsobad.workers.dev": "https://zhantai-app.pages.dev/",
  "next-learntw.iamlaggingsobad.workers.dev": "https://next.zhantai-app.pages.dev/"
};
const movedTo = (): string | undefined => MOVED[location.hostname];

/* On start: shown on every start at the old address (closing it hides it until the next start) */
async function movedNote() {
  const to = movedTo();
  if (!to) {
    return;
  }
  let n = 0;
  try {
    n = (await dbKeys("decks")).length;
  }
  catch (e) {
  }
  const acct = clSignedIn();
  const host = to.replace(/^https:\/\/|\/$/g, "");
  $("mvaddr").textContent = host;
  $("mvaddr").href = to;
  $("mvgo").href = to;
  /* nothing on this device yet: only the new address */
  $("mvin").classList.toggle("hid", !n || !acct);
  $("mvout").classList.toggle("hid", !n || acct);
  $("mvcode").classList.toggle("hid", !n || acct || !clOn());
  $("mvios").classList.toggle("hid", !iosDevice());
  $("mv").classList.remove("hid");
}
$("mvx").onclick = () => $("mv").classList.add("hid");
/* a sync code made here, entered at the new address, brings the progress along */
$("mvcode").onclick = () => openSettings("sync");
