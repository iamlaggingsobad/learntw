/* LearnTW · Installing decks from the repo's decks/ folder */

/* ---------- reading decks from the repo (public, no token needed). Progress syncs through your account (cloud.js). ---------- */
const GH = { owner: "iamlaggingsobad", repo: "learntw", branch: "main", decks: "decks" };
let lastFile = null;
const ghUrl = p => "https://api.github.com/repos/" + GH.owner + "/" + GH.repo + "/contents/" + p.split("/").map(encodeURIComponent).join("/");
const ghHdr = raw => ({ Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" });
const ghErr = (r, what) => {
  const e = new Error("GitHub " + what + " failed (" + r.status + (r.status === 403 ? ", rate limit, try again in a while" : r.status === 404 ? ", not found" : "") + ")");
  e.status = r.status;
  return e;
};

async function ghInfo(p) {
  const r = await fetch(ghUrl(p) + "?ref=" + GH.branch + "&_=" + Date.now(), { headers: ghHdr(false), cache: "no-store" });
  if (r.status === 404) {
    return null;
  }
  if (!r.ok) {
    throw ghErr(r, "read");
  }
  return r.json();
}

async function ghBytes(p) {
  const r = await fetch(ghUrl(p) + "?ref=" + GH.branch + "&_=" + Date.now(), { headers: ghHdr(true), cache: "no-store" });
  if (!r.ok) {
    throw ghErr(r, "download");
  }
  return r.arrayBuffer();
}

/* decks: list the decks/ folder, load one into the normal import screen, or upload the file you just chose */

async function ghListDecks() {
  const sel = $("ghd");
  sel.innerHTML = "";
  try {
    const l = await ghInfo(GH.decks);
    const fs = (Array.isArray(l) ? l : []).filter(x => x.type === "file" && /\.(apkg|colpkg|txt|csv|tsv)$/i.test(x.name));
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
    const buf = await ghBytes(GH.decks + "/" + n);
    await $("file").onchange({ target: { files: [new File([buf], n)] } });
  }
  catch (e) {
    $("msg").textContent = "Couldn’t load from GitHub: " + e.message;
  }
};

async function readStream(r, on) {
  const tot = +r.headers.get("content-length") || 0;
  if (!r.body || !r.body.getReader || !on) {
    return r.arrayBuffer();
  }
  const rd = r.body.getReader();
  const ch = [];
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
  return out.buffer;
}

async function fetchDeck(n, on) {
  if (/^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)) {
    try {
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
let ghList = null;
let ghListT = 0;
let ghInst = false;

async function ghMissing(force) {
  if (!force && ghList && Date.now() - ghListT < 3e5) {
    return ghList;
  }
  const l = await ghInfo(GH.decks);
  const fs = (Array.isArray(l) ? l : []).filter(x => x.type === "file" && /\.(apkg|colpkg|txt|csv|tsv)$/i.test(x.name));
  ghList = fs;
  ghListT = Date.now();
  return fs;
}

function prettyDeck(n) {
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
    const need = [];
    for (const f of fs) {
      const base = f.name.replace(/\.[^.]+$/, "");
      const d = ds.find(x => nk(x.name) === nk(base) || nk(x.src || "") === nk(base)); /* also a book renamed since */
      const pk = /\.(apkg|colpkg)$/i.test(f.name);
      if (!d) {
        need.push({ f, why: "new" });
      } else if (pk && !d.cards.some(c => c.a)) {
        need.push({ f, why: "audio" });
      }
    }
    box.classList.toggle("hid", !need.length);
    if (!need.length) {
      box.innerHTML = "";
      return;
    }
    const mb = f => Math.max(1, Math.round(f.size / 1048576)) + " MB";
    box.innerHTML = `<div class="gh-h"><span>Also in your GitHub repo</span>${need.length > 1 ? `<button class="lnk" id="ghall" type="button">Install all (${need.length})</button>` : ""}</div>`;
    need.forEach((x, i) => {
      const r = document.createElement("div");
      r.className = "gh-row stg";
      r.style.setProperty("--i", i);
      r.dataset.n = x.f.name;
      r.innerHTML = `<span class="dk-st"><span class="lslot gh-sl">冊</span></span><div class="nm"><b></b><span class="due"></span><div class="gh-bar"><i></i></div></div><button class="ob" type="button" data-k="${i}">${ic(x.why === "audio" ? "volume" : "download")}<span>${x.why === "audio" ? "Add audio" : "Install"}</span></button>`;
      r.querySelector("b").textContent = prettyDeck(x.f.name);
      r.querySelector(".due").textContent = mb(x.f) + (x.why === "audio" ? " · progress here, audio and strokes missing" : " · not on this device yet");
      r.querySelector("button").onclick = () => ghInstall([x.f.name]);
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

async function ghInstall(names) {
  if (ghInst) {
    return;
  }
  ghInst = true;
  const row = n => [...document.querySelectorAll("#ghnew .gh-row")].find(r => r.dataset.n === n);
  const say = (n, t, f, cls) => {
    const r = row(n);
    if (!r) {
      return;
    }
    r.querySelector(".due").textContent = t;
    r.className = "gh-row " + (cls || "busy");
    if (f != null) {
      r.querySelector(".gh-bar i").style.width = Math.round(f * 100) + "%";
    }
  };
  document.querySelectorAll("#ghnew button").forEach(b => b.disabled = true);
  names.forEach(n => say(n, "Waiting…", 0, "wait"));
  autoYes = true;
  try {
    for (const n of names) {
      say(n, "Downloading…", 0);
      const buf = await fetchDeck(n, (a, t) => say(n, "Downloading " + Math.round(a / 1048576) + (t ? " / " + Math.round(t / 1048576) : "") + " MB", t ? .85 * a / t : null));
      say(n, "Unpacking audio and strokes…", .88);
      await $("file").onchange({ target: { files: [new File([buf], n)] } });
      if ($("map").classList.contains("hid")) {
        throw new Error($("msg").textContent || "couldn’t read " + n);
      }
      await $("save").onclick();
      if (/Couldn’t save/.test($("msg").textContent)) {
        throw new Error($("msg").textContent);
      }
      sfx("stamp", .27);
      say(n, "Installed", 1, "done");
      const r = row(n);
      if (r) {
        r.querySelector(".gh-sl").outerHTML = stampSVG({ shape: "circle", ink: "black", big: "冊", rot: hashRot(n) }).replace('class="st"', 'class="st press"');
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
    setTimeout(() => home(), 700);
  }
  catch (e) {
    ghInst = false;
    autoYes = false;
    await home();
    const b = $("bm");
    if (b) {
      b.textContent = "Couldn’t install: " + e.message;
    }
  }
}
