/* LearnTW · Shared helpers, app state, settings storage */

/* (sql.js binary now lives in vendor/sql-wasm-binary.js and loads on demand) */
const $ = id => document.getElementById(id);
const show_ = id => {
  ["home", "imp", "dk", "quiz", "done", "tn", "mw", "book"].forEach(x => $(x).classList.toggle("hid", x !== id));
  scrollTo(0, 0);
};
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
document.querySelectorAll("[data-i]").forEach(b => b.insertAdjacentHTML("afterbegin", ic(b.dataset.i)));
const setGo = t => {
  $("go").innerHTML = "<span>" + t + "</span>" + ic(t === "Next" ? "arrow" : "check");
};
const setSkip = intro => {
  const b = $("skip");
  b.innerHTML = intro ? ic("check") + "<span>Got it</span>" : ic("eye") + "<span>Show</span>";
  b.classList.toggle("w", !!intro);
  const t = intro ? "Got it" : "I don’t know (show the answer)";
  b.title = t;
  b.setAttribute("aria-label", t);
};
const syncSt = () => {
  $("nv").textContent = $("n").value;
  $("nnv").textContent = $("nn").value;
};

/* quiz fields and session size belong to each book; new books start from the last values used */
const bookGet = (k, d) => deck ? LS.get(k + "@" + deck.id, LS.get(k, d)) : LS.get(k, d);
const bookSet = (k, v) => {
  LS.set(k, v);
  if (deck) {
    LS.set(k + "@" + deck.id, v);
  }
};
const stepV = (id, d, lo, hi) => {
  $(id).value = Math.min(hi, Math.max(lo, (+$(id).value || 0) + d));
  syncSt();
  bookSet(id, String($(id).value));
};
$("nm").onclick = () => stepV("n", -5, 5, 200);
$("np").onclick = () => stepV("n", 5, 5, 200);
$("nnm").onclick = () => stepV("nn", -5, 0, 100);
$("nnp").onclick = () => stepV("nn", 5, 0, 100);
let lastRec = null;
/* when the card on screen was shown (performance.now()), for the time-to-answer in the review log */
let shownAt = 0;
let zipRef = null;
let media = {};
let groups = [];
let deck = null;
let prog = null;
let cur = null;
let queue = [];
let checked = false;
let right = 0;
let total = 0;
let seen = new Set();
let total0 = 0;
let sess = { a: "h", ao: false };
let hinted = false;
let playedShow = false;
let reviewAhead = false;
let logM = {};
const aud = new Audio();
const urls = {};
const DAY = 864e5;
const INT = [0, 1, 2, 4, 8, 16, 32, 64, 128];
const today = () => new Date().toLocaleDateString("sv");
const sod = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const strip = s => {
  s = String(s == null ? "" : s).replace(/\[sound:[^\]]*\]/g, "").replace(/<br\s*\/?>|<\/div>|<\/p>/gi, " ");
  return (new DOMParser().parseFromString(s, "text/html").body.textContent || "").replace(/\s+/g, " ").trim();
};
const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
/* a lesson tag ("B1L02") from a deck field or a save file; anything else becomes "". Lesson tags end up in the page,
   so only this exact shape is kept (a crafted save file could otherwise put HTML there). */
const lessonOf = t => {
  const m = /^B(\d+)L(\d+)/i.exec(String(t || "").trim());
  return m ? "B" + m[1] + "L" + m[2].padStart(2, "0") : "";
};

/* libraries used only for importing decks and for stroke order are loaded the first time they are needed */
const LIBS = { import: ["vendor/jszip.min.js", "vendor/fzstd.js", "vendor/sql-wasm.js", "vendor/sql-wasm-binary.js"], strokes: ["vendor/hanzi-writer.min.js"] };
const libP = {};

function loadJS(src) {
  return libP[src] || (libP[src] = new Promise((ok, bad) => {
    const e = document.createElement("script");
    e.src = src;
    e.onload = ok;
    e.onerror = () => {
      delete libP[src];
      bad(new Error("couldn’t load " + src));
    };
    document.head.appendChild(e);
  }));
}
const need = k => LIBS[k].reduce((p, src) => p.then(() => loadJS(src)), Promise.resolve());
const LS = { get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : v;
    }
    catch (e) {
      return d;
    }
  }, set(k, v) {
    try {
      localStorage.setItem(k, v);
    }
    catch (e) {
    }
  } };
