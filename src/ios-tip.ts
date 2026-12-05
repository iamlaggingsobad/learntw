/* LearnTW · The iPhone tip: add the app to the Home Screen.
   Safari can delete everything a site keeps (books, progress) after about 7 days without a visit; an app on the Home
   Screen is spared. So on an iPhone or iPad, in the browser, the home screen says so, once. */

/* every browser on an iPhone is Safari's engine; an iPad says it's a Mac, but has a touch screen */
const iosDevice = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/* opened from the Home Screen */
const iosInstalled = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;

/* On start, after What's new has had its turn */
async function iosTip() {
  /* not at the old address (moved.ts): the moved note says to add the new one instead */
  if (!iosDevice() || iosInstalled() || LS.get("iosTip", "") || MOVED_FROM.includes(location.hostname)) {
    return;
  }
  /* one note at a time: the tip waits for the next start */
  if (!$("wn").classList.contains("hid")) {
    return;
  }
  /* nothing to lose yet: wait until a book is on the device */
  let n = 0;
  try {
    n = (await dbKeys("decks")).length;
  }
  catch (e) {
  }
  if (!n) {
    return;
  }
  LS.set("iosTip", "1");
  /* a browser that won't keep it would show the tip on every start: better none */
  if (LS.get("iosTip", "") !== "1") {
    return;
  }
  const signIn = clOn() && !clSignedIn();
  $("iots").classList.toggle("hid", !signIn);
  $("iota").classList.toggle("hid", !signIn);
  $("iot").classList.remove("hid");
}
const hideIosTip = () => $("iot").classList.add("hid");
$("iotx").onclick = hideIosTip;
$("iotin").onclick = () => {
  hideIosTip();
  openSettings();
  /* after the sheet has laid out */
  setTimeout(() => $("acct").scrollIntoView({ block: "start" }), 80);
};
