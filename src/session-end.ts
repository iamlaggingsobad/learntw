/* LearnTW · End-of-session screen */

/* ================= end of a session ================= */
let missed: Item[] = [];

/** how a session went. kind: "tone" or "mw" for the drills (picked from choices, not typed) */
interface SessionResult {
  right: number;
  total: number;
  missed?: Item[];
  kind?: "tone" | "mw";
  title?: string;
}

async function finishSession(o: SessionResult) {
  show_("done");
  const tot = o.total || 0;
  /* the tone and measure word drills pick from choices: no "Practise again" (that types the words), no Perfect stamp */
  const drill = o.kind === "tone" || o.kind === "mw";
  const r = tot ? o.right / tot : 1;
  const big = r >= .9 ? "優" : r >= .7 ? "好" : "加油";
  const word = r >= .9 ? "Excellent" : r >= .7 ? "Good work" : "Keep going";
  const ds = $("dstamp");
  ds.innerHTML = stampSVG({ shape: "square", ink: r >= .7 ? "red" : "black", big, rot: -5 });
  (ds.firstChild as SVGSVGElement).classList.add("press");
  buzz(r >= .7 ? [14, 40, 22] : 10);
  if (r >= .7) {
    sfx("done");
  }
  sfx("stamp", .27);
  $("dm").style.whiteSpace = "";
  $("dm").textContent = word;
  $("dsub").textContent = (o.title ? o.title + "\n" : "") + (tot ? o.right + " of " + tot + " right first try" : "");
  const ms = $("dmiss");
  ms.textContent = "";
  const mm = o.missed || [];
  if (mm.length) {
    const h = document.createElement("div");
    h.className = "lbl";
    h.textContent = (o.kind === "tone" ? "Listen to these again" : o.kind === "mw" ? "Look at these again" : "Words to look at again") + " (" + mm.length + ")";
    ms.appendChild(h);
    mm.forEach((x, mi) => {
      const c = x.c;
      const row = document.createElement("div");
      row.className = "miss stg";
      row.style.setProperty("--i", mi + 4);
      const pb = document.createElement("button");
      pb.type = "button";
      pb.className = "round";
      pb.innerHTML = ic("volume");
      pb.setAttribute("aria-label", "Play");
      pb.disabled = !c.a;
      pb.onclick = async () => {
        try {
          const u = await getUrl(c.a!);
          if (u) {
            aud.pause();
            aud.src = u;
            aud.playbackRate = 1;
            await aud.play();
          }
        }
        catch (e) {
        }
      };
      const hz = document.createElement("div");
      hz.className = "mh";
      hz.lang = "zh-TW";
      hz.appendChild(rubyNode(c.h, c.p) || document.createTextNode(c.h + (c.p ? "  " + c.p : "")));
      const en = document.createElement("div");
      en.className = "me";
      en.textContent = c.e || "";
      row.append(pb, hz, en);
      ms.appendChild(row);
    });
  }
  const rd = $("redo");
  rd.classList.toggle("hid", !mm.length || drill);
  rd.innerHTML = '<span class="zi">再</span>' + (mm.length === 1 ? "Practise this word again" : "Practise these " + mm.length + " again");
  rd.onclick = () => {
    queue = mm.map(x => ({ i: x.i, c: x.c }));
    total0 = queue.length;
    right = 0;
    total = 0;
    seen = new Set();
    missed = [];
    reviewAhead = false;
    $("qn").classList.add("hid");
    show_("quiz");
    next();
  };
  {
    $("again").innerHTML = ic("back") + (fromHome ? "Back to home" : "Back to deck");
    const nb = $("nxt");
    nb.classList.toggle("hid", !chain.length);
    nb.innerHTML = ic("arrow") + "<span>Next deck (" + chain.length + " left)</span>";
  }
  if (tot >= 10 && o.right === tot && !drill) {
    award("perfect");
  }
  if (o.kind === "tone" && tot && o.right === tot) {
    award("tone");
  }
  const nw = await checkStamps();
  const dn = $("dnew");
  dn.textContent = "";
  const all = [...nw];
  const g = stampsGot();
  if (all.length) {
    buzz([18, 70, 26]);
    all.slice(0, 6).forEach((x, k) => {
      const c = stampCell({ ...x, ok: true, date: g[x.id] || today() });
      c.querySelector("small")!.textContent = "New stamp!";
      (c.firstChild as SVGSVGElement).classList.add("press");
      (c.firstChild as SVGSVGElement).style.animationDelay = (0.35 + k * .28) + "s";
      dn.appendChild(c);
      sfx("stamp", .35 + k * .28 + .27);
    });
    sfx("bell", .35 + Math.min(all.length, 6) * .28 + .25);
    if (all.length > 6) {
      const m = document.createElement("div");
      m.className = "scell";
      m.textContent = "+" + (all.length - 6) + " more in your stamp book";
      dn.appendChild(m);
    }
  }
  cloudSync(true);
}
