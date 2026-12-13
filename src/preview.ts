/* LearnTW · Marks the preview copy of the site so it can't be mistaken for the live one.
   CI uploads one build, shows it at the preview link (next-learntw…, or pr-N-learntw… for a pull request), and
   Approve makes that same build live. So the build can't know which it is: the page checks its own address.
   Preview: named "LearnTW Next" (tab, Home Screen, installed app), its own gold-on-black icons, a gold status bar,
   and a strip at the top with the version and build. Each address keeps its own books, progress and offline copy;
   sign-in syncs the same account as live, so the strip says so. */

/* preview links are "<alias>-learntw.<account>.workers.dev"; "pv" in localStorage forces it (tests run on localhost) */
const PREVIEW = /^(next|pr-\d+)-learntw\./.test(location.hostname) || (() => {
  try {
    return localStorage.getItem("pv") === "1";
  } catch {
    return false;
  }
})();
const PREVIEW_BAR = "#c9a24a";
/* the commit the build came from (scripts/build.mjs), "dev" when built without git */
const APP_BUILD = (document.querySelector<HTMLMetaElement>('meta[name="app-build"]') || {} as { content?: string }).content || "dev";

function markPreview() {
  if (!PREVIEW) {
    return;
  }
  const root = document.documentElement;
  root.classList.add("preview");
  document.title = "LearnTW Next";
  /* Chrome reads the manifest when it offers to install, and Safari the icon and title when added to the Home
     Screen: both after this runs */
  document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href = "manifest-next.json";
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach(l => {
    l.href = l.sizes.value === "64x64" ? "icons/next-favicon-64.png" : "icons/next-favicon-192.png";
  });
  document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!.href = "icons/next-apple-touch-icon.png";
  const t = document.createElement("meta");
  t.name = "apple-mobile-web-app-title";
  t.content = "LearnTW Next";
  document.head.append(t);
  const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
  if (m) {
    m.content = PREVIEW_BAR;
  }
  const v = (document.querySelector<HTMLMetaElement>('meta[name="app-version"]') || {} as { content?: string }).content || "";
  const bar = document.createElement("div");
  bar.id = "pvbar";
  bar.setAttribute("role", "note");
  bar.textContent = `Preview · ${v} · ${APP_BUILD} · syncs your real account`;
  document.body.prepend(bar);
}
markPreview();
