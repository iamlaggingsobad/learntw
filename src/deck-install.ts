/* LearnTW · Installing the books: the list from decks/index.json on the site, the files from the site (GitHub as a fallback) */

/* ---------- reading decks from the repo (public, no token needed). Progress syncs through your account (cloud.js). ---------- */
const GH = { owner: "iamlaggingsobad", repo: "learntw", branch: "main", decks: "decks" };
let lastFile: File | null = null;

/** a book in decks/index.json: its file name, size in bytes, and how many parts the site has it in (none: one file) */
interface GhFile {
  name: string;
  size: number;
  parts?: number;
}
const ghUrl = (p: string) => "https://api.github.com/repos/" + GH.owner + "/" + GH.repo + "/contents/" + p.split("/").map(encodeURIComponent).join("/");
const ghHdr = (raw: boolean) => ({ Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" });
const ghErr = (r: Response, what: string) => {
  const e = new Error("GitHub " + what + " failed (" + r.status + (r.status === 403 ? ", rate limit, try again in a while" : r.status === 404 ? ", not found" : "") + ")") as Error & { status?: number };
  e.status = r.status;
  return e;
};

/* decks: list the decks/ folder, load one into the normal import screen, or upload the file you just chose */

/* The list of books comes from decks/index.json on the site (made by `npm run deck-index`), never from GitHub's
   API: that allows only 60 requests an hour for each network address, and a phone network or a campus shares one
   address among many people, so it often answered 403 and the books vanished from the app (v1.7.1). The last list
   that loaded is kept for when the site can't be reached. */
const DECK_FILE = /\.(apkg|colpkg|txt|csv|tsv)$/i;
const deckFiles = (l: unknown): GhFile[] => (Array.isArray(l) ? l : []).filter((x: any) => x && typeof x.name === "string" && DECK_FILE.test(x.name)).map(x => ({ name: x.name, size: +x.size || 0, parts: Math.min(99, Math.floor(+x.parts || 0)) || undefined }));

async function ghDeckFiles() {
  try {
    const r = await fetch("decks/index.json", { cache: "no-store" });
    if (!r.ok) {
      throw new Error("The list of books couldn’t be loaded (" + r.status + ")");
    }
    const fs = deckFiles(await r.json());
    LS.set("ghDecks", JSON.stringify(fs));
    return fs;
  }
  catch (e) {
    const saved = LS.get("ghDecks", "");
    if (!saved) {
      throw e;
    }
    return deckFiles(JSON.parse(saved));
  }
}

async function ghListDecks() {
  const sel = $("ghd");
  sel.innerHTML = "";
  try {
    const fs = await ghDeckFiles();
    fs.forEach(x => sel.add(new Option(x.name + " (" + Math.max(1, Math.round(x.size / 1024)) + " KB)", x.name)));
    $("ghbox").classList.toggle("hid", !fs.length);
  }
  catch (e) {
    $("ghbox").classList.add("hid");
  }
}
$("ghl").onclick = async () => {
  const n = $("ghd").value;
  if (!n) {
    return;
  }
  $("msg").textContent = "Downloading from GitHub…";
  $("map").classList.add("hid");
  try {
    /* from the site first, like Install: GitHub's API downloads count against the same 60 an hour */
    const buf = await fetchDeck(n);
    await ($("file").onchange as unknown as FilePick)({ target: { files: [new File([buf], n)] } });
  }
  catch (e: any) {
    $("msg").textContent = "Couldn’t load from GitHub: " + e.message;
  }
};

/* on: progress, bytes so far and in all (0 when the server doesn't say) */
async function readStream(r: Response, on?: (n: number, tot: number) => void): Promise<ArrayBuffer> {
  const tot = +r.headers.get("content-length")! || 0;
  if (!r.body || !r.body.getReader || !on) {
    return r.arrayBuffer();
  }
  const rd = r.body.getReader();
  const ch: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) {
      break;
    }
    ch.push(value);
    n += value.length;
    on(n, tot);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of ch) {
    out.set(c, o);
    o += c.length;
  }
  return out.buffer as ArrayBuffer;
}

/* A book the site has in parts (Cloudflare refuses files over 25 MiB; scripts/build.mjs cuts them): the parts one
   after another, joined. on() counts bytes across all of them. */
async function fetchParts(n: string, parts: number, tot: number, on?: (n: number, tot: number) => void): Promise<ArrayBuffer> {
  const bufs: ArrayBuffer[] = [];
  let done = 0;
  for (let i = 1; i <= parts; i++) {
    const r = await fetch("decks/" + encodeURIComponent(n) + "." + i, { cache: "no-store" });
    if (!r.ok) {
      throw new Error("part " + i + " of " + n + " couldn’t be downloaded (" + r.status + ")");
    }
    const b = await readStream(r, on && ((a: number) => on(done + a, tot)));
    done += b.byteLength;
    bufs.push(b);
  }
  if (tot && done !== tot) {
    throw new Error(n + " came to " + done + " bytes instead of " + tot);
  }
  const out = new Uint8Array(done);
  let o = 0;
  for (const b of bufs) {
    out.set(new Uint8Array(b), o);
    o += b.byteLength;
  }
  return out.buffer as ArrayBuffer;
}

async function fetchDeck(n: string, on?: (n: number, tot: number) => void) {
  if (/^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)) {
    try {
      const f = (await ghMissing().catch(() => [] as GhFile[])).find(x => x.name === n);
      if (f && f.parts) {
        return await fetchParts(n, f.parts, f.size, on);
      }
      const r = await fetch("decks/" + encodeURIComponent(n), { cache: "no-store" });
      if (r.ok) {
        return await readStream(r, on);
      }
    }
    catch (e) {
    }
  }
  const r = await fetch(ghUrl(GH.decks + "/" + n) + "?ref=" + GH.branch, { headers: ghHdr(true), cache: "no-store" });
  if (!r.ok) {
    throw ghErr(r, "download");
  }
  return readStream(r, on);
}
let ghList: GhFile[] | null = null;
let ghListT = 0;
let ghInst = false;

async function ghMissing(force?: boolean) {
  if (!force && ghList && Date.now() - ghListT < 3e5) {
    return ghList;
  }
  const fs = await ghDeckFiles();
  ghList = fs;
  ghListT = Date.now();
  return fs;
}

function prettyDeck(n: string | undefined) {
  return String(n || "").replace(/\.(apkg|colpkg|txt|csv|tsv)$/i, "").replace(/_+/g, " ").replace(/([a-z])(\d)/gi, "$1 $2").replace(/\s+/g, " ").trim();
}

async function ghNewDecks() {
  const box = $("ghnew");
  if (!box || ghInst) {
    return;
  }
  try {
    const fs = await ghMissing();
    const ds = await dbAll("decks");
    const need: { f: GhFile; why: string }[] = [];
    for (const f of fs) {
      const base = f.name.replace(/\.[^.]+$/, "");
      const d = ds.find(x => nk(x.name) === nk(base) || nk(x.src || "") === nk(base)); /* also a book renamed since */
      const pk = /\.(apkg|colpkg)$/i.test(f.name);
      if (!d) {
        need.push({ f, why: "new" });
      } else if (pk && !d.cards.some(c => c.a)) {
        need.push({ f, why: "audio" });
      } else if (pk && d.cards.some(c => c.x) && !d.cards.some(c => c.xp || c.xe)) {
        /* installed before the app kept the example's pinyin and English: updating the book adds them */
        need.push({ f, why: "ex" });
      }
    }
    box.classList.toggle("hid", !need.length);
    if (!need.length) {
      box.innerHTML = "";
      return;
    }
    const mb = (f: GhFile) => Math.max(1, Math.round(f.size / 1048576)) + " MB";
    box.innerHTML = `<div class="gh-h"><span>More books</span>${need.length > 1 ? `<button class="lnk" id="ghall" type="button">Install all (${need.length})</button>` : ""}</div>`;
    need.forEach((x, i) => {
      const r = document.createElement("div");
      r.className = "gh-row stg";
      r.style.setProperty("--i", i);
      r.dataset.n = x.f.name;
      r.innerHTML = `<span class="dk-st"><span class="lslot gh-sl">冊</span></span><div class="nm"><b></b><span class="due"></span><div class="gh-bar"><i></i></div></div><button class="ob" type="button" data-k="${i}">${ic(x.why === "audio" ? "volume" : "download")}<span>${x.why === "audio" ? "Add audio" : x.why === "ex" ? "Update" : "Install"}</span></button>`;
      r.querySelector("b")!.textContent = prettyDeck(x.f.name);
      r.querySelector(".due")!.textContent = mb(x.f) + (x.why === "audio" ? " · progress here, audio and strokes missing" : x.why === "ex" ? " · adds pinyin and English to example sentences" : " · not on this device yet");
      r.querySelector("button")!.onclick = () => ghInstall([x.f.name]);
      box.appendChild(r);
    });
    const al = $("ghall");
    if (al) {
      al.onclick = () => ghInstall(need.map(x => x.f.name));
    }
  }
  catch (e) {
    box.classList.add("hid");
  }
}

/* opt.on: progress for a screen other than the list (the first run); opt.stay: no redraw afterwards, and a failure
   is thrown to the caller instead of shown under Trip */
async function ghInstall(names: string[], opt: { on?: (t: string, f: number | null) => void; stay?: boolean } = {}) {
  if (ghInst) {
    return;
  }
  ghInst = true;
  const row = (n: string) => [...document.querySelectorAll<HTMLElement>("#ghnew .gh-row")].find(r => r.dataset.n === n);
  /* f: how far along, 0 to 1 (null: leave the bar as it is) */
  const say = (n: string, t: string, f?: number | null, cls?: string) => {
    if (opt.on) {
      opt.on(t, f == null ? null : f);
    }
    const r = row(n);
    if (!r) {
      return;
    }
    r.querySelector(".due")!.textContent = t;
    r.className = "gh-row " + (cls || "busy");
    if (f != null) {
      r.querySelector<HTMLElement>(".gh-bar i")!.style.width = Math.round(f * 100) + "%";
    }
  };
  document.querySelectorAll<HTMLButtonElement>("#ghnew button").forEach(b => b.disabled = true);
  names.forEach(n => say(n, "Waiting…", 0, "wait"));
  autoYes = true;
  try {
    for (const n of names) {
      say(n, "Downloading…", 0);
      const buf = await fetchDeck(n, (a, t) => say(n, "Downloading " + Math.round(a / 1048576) + (t ? " / " + Math.round(t / 1048576) : "") + " MB", t ? .85 * a / t : null));
      say(n, "Unpacking audio and strokes…", .88);
      await ($("file").onchange as unknown as FilePick)({ target: { files: [new File([buf], n)] } });
      if ($("map").classList.contains("hid")) {
        throw new Error($("msg").textContent || "couldn’t read " + n);
      }
      await ($("save").onclick as unknown as () => Promise<void>)();
      if (/Couldn’t save/.test($("msg").textContent)) {
        throw new Error($("msg").textContent);
      }
      sfx("stamp", .27);
      say(n, "Installed", 1, "done");
      const r = row(n);
      if (r) {
        r.querySelector(".gh-sl")!.outerHTML = stampSVG({ shape: "circle", ink: "black", big: "冊", rot: hashRot(n) }).replace('class="st"', 'class="st press"');
      }
      buzz(16);
    }
    /* a new book may already have progress in your account: the next sync fetches it */
    if (typeof clSignedIn === "function" && clSignedIn()) {
      cloudSync(true);
    }
    ghInst = false;
    autoYes = false;
    ghList = null;
    if (!opt.stay) {
      setTimeout(() => redraw(), 700);
    }
  }
  catch (e: any) {
    ghInst = false;
    autoYes = false;
    if (opt.stay) {
      throw e;
    }
    await redraw();
    const b = $("bm");
    if (b) {
      b.textContent = "Couldn’t install: " + e.message;
    }
  }
}
