/* LearnTW · Settings › Send feedback: a message, an optional screenshot and, if the person keeps it on, app details
   they can read before sending (build, browser, screen, recent errors; in the sandbox, its event log too).
   Sent to POST /feedback (server/src/feedback.ts), read in the admin panel's Feedback tab. No sign-in needed, and
   no progress, account or device id goes with it.
   Offline, or when the server is busy, the message waits in localStorage (fbQ) and goes out when the app is online
   again: on start, and on the browser's "online" event. */

/* the server's caps (server/src/feedback.ts): message length, and a screenshot's data URL */
const FB_TEXT = 4000;
const FB_IMAGE = 690_000;
/* waiting messages: at most this many, each for at most two weeks */
const FB_QMAX = 5;
const FB_QDAYS = 14;

interface FbQueued {
  t: number;
  r: FeedbackReport;
}

let fbImage = "";

const fbOn = () => typeof CLOUD !== "undefined" && !!CLOUD.api;

function fbQueue(): FbQueued[] {
  try {
    const a = JSON.parse(localStorage.getItem("fbQ") || "[]") as FbQueued[];
    return Array.isArray(a) ? a.filter(x => x && x.r && Date.now() - x.t < FB_QDAYS * 864e5) : [];
  }
  catch (e) {
    return [];
  }
}

/* false: the browser wouldn't keep it (storage full or blocked) */
function fbSave(list: FbQueued[]): boolean {
  try {
    if (list.length) {
      localStorage.setItem("fbQ", JSON.stringify(list.slice(-FB_QMAX)));
    } else {
      localStorage.removeItem("fbQ");
    }
    return true;
  }
  catch (e) {
    return false;
  }
}

/* puts a message in the queue; when storage is too full for its screenshot, keeps the words without it */
function fbKeep(r: FeedbackReport): boolean {
  if (fbSave([...fbQueue(), { t: Date.now(), r }])) {
    return true;
  }
  if (!r.i) {
    return false;
  }
  const words: FeedbackReport = { ...r };
  delete words.i;
  return fbSave([...fbQueue(), { t: Date.now(), r: words }]);
}

/* a random id, so a retry after a lost answer is stored once */
function fbId(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return "f" + [...b].map(x => x.toString(36).padStart(2, "0")).join("");
}

/* what goes with the message when "Include app details" is on: shown in the form before sending */
async function fbDetails(): Promise<string> {
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const out = [
    "Zhàntái " + (typeof APP_FULL === "string" ? APP_FULL : ERR_V) + " on " + location.hostname,
    errBrowser() + " · " + screen.width + "x" + screen.height + " @" + (devicePixelRatio || 1) + "x · " + (standalone ? "installed app" : "browser tab") + " · " + (navigator.onLine ? "online" : "offline") + " · " + navigator.language,
    "Recent errors: " + (errRecent.length ? "" : "none"),
    ...errRecent.map(e => "  " + e),
  ];
  /* in the sandbox: its own diagnostics, with the event log (sync, saves, network) */
  if (typeof sbxOn === "function" && sbxOn()) {
    try {
      out.push("", await sbxDiag());
    }
    catch (e) {
    }
  }
  return errScrub(out.join("\n")).slice(0, 6000);
}

/* a picked image, made small enough to send: JPEG, at most 1280 px on its longer side (960 if that is still too big) */
async function fbShrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [side, q] of [[1280, 0.72], [960, 0.6], [720, 0.5]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d")!;
      /* a transparent PNG gets a white page under it, not black */
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", q);
      if (d.length <= FB_IMAGE && d.startsWith("data:image/jpeg")) {
        return d;
      }
    }
    throw new Error("too big");
  }
  finally {
    URL.revokeObjectURL(url);
  }
}

/* "sent", "kept" (offline, busy: waits in the queue) or the server's reason for refusing it */
async function fbPost(r: FeedbackReport): Promise<"sent" | "kept" | string> {
  let res: Response;
  try {
    res = await fetch(CLOUD.api.replace(/\/$/, "") + "/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r), credentials: "omit" });
  }
  catch (e) {
    return "kept";
  }
  if (res.ok) {
    return "sent";
  }
  if (res.status === 429 || res.status >= 500) {
    return "kept";
  }
  const j = await res.json().catch(() => ({})) as { error?: string };
  return j.error || "refused (" + res.status + ")";
}

let fbFlushing = false;
/* sends the waiting messages, oldest first; stops at the first that has to wait again */
async function fbFlush() {
  if (fbFlushing || !fbOn() || !navigator.onLine) {
    return;
  }
  fbFlushing = true;
  try {
    let q = fbQueue();
    let sent = 0;
    while (q.length) {
      const res = await fbPost(q[0].r);
      if (res === "kept") {
        break;
      }
      /* sent, or refused for good (a bad field): either way it leaves the queue */
      q = q.slice(1);
      fbSave(q);
      if (res === "sent") {
        sent++;
      }
    }
    fbSave(q);
    if (sent) {
      toast(sent === 1 ? "Your feedback was sent" : sent + " feedback messages were sent");
    }
  }
  finally {
    fbFlushing = false;
  }
}

function fbStatus(t: string, bad?: boolean) {
  const s = $("fbst");
  s.textContent = t;
  s.classList.toggle("bad", !!bad);
}

function fbSetImage(d: string) {
  fbImage = d;
  $("fbimg").src = d;
  $("fbshot").classList.toggle("hid", !d);
  $("fbadd").classList.toggle("hid", !!d);
}

async function paintFeedback() {
  $("fbdp").textContent = $("fbd").checked ? await fbDetails() : "Nothing: app details are off.";
  const n = fbQueue().length;
  if (n && !$("fbst").textContent) {
    fbStatus(n === 1 ? "One message is waiting to be sent." : n + " messages are waiting to be sent.");
  }
}

$("fbadd").onclick = () => $("fbfile").click();
$("fbfile").onchange = async () => {
  const f = $("fbfile").files?.[0];
  $("fbfile").value = "";
  if (!f) {
    return;
  }
  try {
    fbSetImage(await fbShrink(f));
  }
  catch (e) {
    fbStatus("Couldn’t use that image. Try a screenshot (PNG or JPEG).", true);
  }
};
$("fbrm").onclick = () => fbSetImage("");
$("fbd").onchange = () => void paintFeedback();
$("fbm").oninput = () => fbStatus("");
$("fbf").onsubmit = async e => {
  e.preventDefault();
  const m = $("fbm").value.trim();
  if (!m) {
    fbStatus("Write a few words first.", true);
    $("fbm").focus();
    return;
  }
  const k = ($("fbf").querySelector<HTMLInputElement>('input[name="fbk"]:checked') || { value: "other" }).value as FeedbackKind;
  const r: FeedbackReport = { q: fbId(), k, m: m.slice(0, FB_TEXT), v: ERR_V, l: ERR_L, b: errBrowser(), d: $("fbd").checked ? await fbDetails() : "" };
  if (fbImage) {
    r.i = fbImage;
  }
  const go = $("fbgo");
  go.disabled = true;
  fbStatus("Sending…");
  /* older messages first, so they arrive in order */
  await fbFlush();
  const res = fbQueue().length ? "kept" : await fbPost(r);
  go.disabled = false;
  if (res === "sent" || res === "kept") {
    if (res === "kept" && !fbKeep(r)) {
      fbStatus("Couldn’t keep it on this device. Try again when you’re online.", true);
      return;
    }
    $("fbm").value = "";
    fbSetImage("");
    fbStatus(res === "sent" ? "Thank you! Your feedback was sent." : "Saved. It will be sent when you’re back online.");
    return;
  }
  fbStatus("Not sent: " + res, true);
};

if (!fbOn()) {
  $("setfb").classList.add("hid");
}
addEventListener("online", () => void fbFlush());
/* after start-up has settled */
setTimeout(() => void fbFlush(), 8000);
