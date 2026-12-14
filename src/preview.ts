/* LearnTW · Marks the preview copy of the site so it can't be mistaken for the live one.
   CI uploads one build, shows it at the preview link (next-learntw…, or pr-N-learntw… for a pull request), and
   Approve makes that same build live. So the build can't know which it is: the page checks its own address.
   Preview: named "LearnTW Next" (tab, Home Screen, installed app), its own icons (ink seal on construction yellow with
   a hazard band), a yellow status bar, and a yellow 施工中 ("under construction") strip at the top with a black and
   yellow hazard edge, the version and build. A 試營運 Next chip ("trial run", what Taipei Metro calls a line before it
   opens) sits by the name in the phone's Today header, and on PC by the logo; the tab bar gets a hazard edge and the loading screen
   turns yellow (css/base.css, css/shell.css; canvas board MT17). Each address keeps its own books, progress and
   offline copy; sign-in syncs the same account as live, so the strip says so. */

/* preview links are "<alias>-learntw.<account>.workers.dev"; "pv" in localStorage forces it (tests run on localhost) */
const PREVIEW = /^(next|pr-\d+)-learntw\./.test(location.hostname) || (() => {
  try {
    return localStorage.getItem("pv") === "1";
  } catch {
    return false;
  }
})();
const PREVIEW_BAR = "#ffd100";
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
  const t1 = document.createElement("div");
  t1.className = "pv1";
  const tag = document.createElement("span");
  tag.className = "pvz";
  tag.lang = "zh-Hant";
  tag.textContent = "施工中";
  const rest = document.createElement("span");
  rest.textContent = ` Under construction · Next ${v} · ${APP_BUILD}`;
  const real = document.createElement("span");
  real.className = "pvw";
  real.textContent = " · syncs your real account";
  t1.append(tag, rest, real);
  const t2 = document.createElement("div");
  t2.className = "pv2";
  t2.textContent = "The next version, being tested. Syncs your real account.";
  bar.append(t1, t2);
  /* chips by the name in the phone's Today header and by the logo in the PC sidebar, where the strip is easy to stop
     noticing */
  const chip = (cls: string) => {
    const c = document.createElement("span");
    c.className = "pvchip " + cls;
    c.lang = "zh-Hant";
    c.textContent = "試營運 Next";
    c.title = "Trial run: the next version, not the live app";
    return c;
  };
  document.querySelector(".tb-brand b")?.after(chip("pvlogo"));
  document.querySelector(".tdh-b>span")?.after(chip("pvtitle"));
  document.body.prepend(bar);
}
markPreview();
