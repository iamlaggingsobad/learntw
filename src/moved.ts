/* LearnTW · The move to a new address (2026-12, v1.10.0): the site moved from GitHub Pages to Cloudflare.
   A browser keeps books and progress for each address separately, so at the new address everyone starts empty. On the
   old address the home screen says where the app is now and how to take progress along: signed in, just sign in there;
   otherwise save a backup here and restore it there. The same build runs at both addresses; only the old one shows it.
   An automatic hand-off was left out: an iPhone Home Screen app opens links in Safari, whose storage is separate, and
   a hand-off through the server is the planned sync code. */
const MOVED_FROM = ["iamlaggingsobad.github.io"];
const MOVED_TO = "https://learntw.iamlaggingsobad.workers.dev/";
const movedHere = () => MOVED_FROM.includes(location.hostname);

/* On start: shown on every start at the old address (closing it hides it until the next start) */
async function movedNote() {
  if (!movedHere()) {
    return;
  }
  let n = 0;
  try {
    n = (await dbKeys("decks")).length;
  }
  catch (e) {
  }
  const acct = clSignedIn();
  /* nothing on this device yet: only the new address */
  $("mvin").classList.toggle("hid", !n || !acct);
  $("mvout").classList.toggle("hid", !n || acct);
  $("mvsave").classList.toggle("hid", !n || acct);
  $("mvios").classList.toggle("hid", !iosDevice());
  $("mv").classList.remove("hid");
}
$("mvx").onclick = () => $("mv").classList.add("hid");
/* the same backup as Settings › Save a backup */
$("mvsave").onclick = () => $("exp").click();
