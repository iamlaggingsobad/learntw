/* LearnTW · "Draw after the answer": once an answer is shown, a small pad asks you to draw the word's characters
   stroke by stroke (hanzi-writer checks each stroke). It is practice only: nothing here changes the card's
   schedule, the score or the review log. Next, Enter or Skip moves on at any time, so it never holds you up. */
const DRAW_PX = 200; /* the pad's size: big enough for a finger on a phone, small enough to keep the answer in view */
const DRAW_MAX = 4; /* longer entries (whole phrases) are skipped: drawing them would slow every review down */
let drawRun = null;

const drawOn = () => LS.get("dr", "0") === "1";

/* the characters to draw: the first form of the hanzi field ("一點兒/一點" → 一點兒), hanzi only */
function drawChars(h) {
  const w = String(h || "").split(/[\/／（(,，;；、]/)[0];
  return [...w].filter(ch => CJK.test(ch));
}

/* the stroke data saved with the book on import. If any character lacks it, nothing is returned: drawing only part
   of a word would teach it wrong. So an old import, or a restored backup without audio and strokes, shows no pad. */
async function drawData(chars) {
  const out = [];
  for (const ch of chars) {
    const r = await dbGet("media", deck.id + "|hw|" + ch).catch(() => null);
    if (!r || !r.d) {
      return [];
    }
    out.push({ ch, data: JSON.parse(new TextDecoder().decode(r.d)) });
  }
  return out;
}

/* shows the pad for the card on screen, if the setting is on and the card has stroke data; true if it will show */
function drawStart(c) {
  drawStop();
  if (!drawOn() || !c || sess.sent || sess.cl || !deck) {
    return false;
  }
  const chars = drawChars(c.h);
  if (!chars.length || chars.length > DRAW_MAX) {
    return false;
  }
  const R = { c, n: 0, m: 0, list: [], w: null, t: 0, ok: false };
  drawRun = R;
  Promise.all([drawData(chars), need("strokes")]).then(([list]) => {
    if (drawRun !== R) {
      return;
    }
    if (!list.length) {
      /* no stroke data for this word: carry on as if the setting were off */
      drawRun = null;
      drawAutoNext(1400);
      return;
    }
    R.list = list;
    R.ok = true;
    $("draw").classList.remove("hid");
    drawPaintChars();
    drawChar(0);
    $("draw").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  }).catch(() => {
    /* the stroke library isn't saved yet (first use while offline): stay quiet, the answer card is enough */
    if (drawRun === R) {
      drawRun = null;
      drawAutoNext(1400);
    }
  });
  return true;
}

/* the characters above the pad: the one being drawn is marked, the done ones fade */
function drawPaintChars() {
  const R = drawRun;
  const box = $("drawc");
  box.textContent = "";
  if (R.list.length < 2) {
    return;
  }
  R.list.forEach((x, k) => {
    const s = document.createElement("span");
    s.textContent = x.ch;
    s.className = k < R.n ? "done" : k === R.n ? "p" : "";
    box.appendChild(s);
  });
}

function drawChar(k) {
  const R = drawRun;
  R.n = k;
  drawPaintChars();
  const b = $("drawb");
  b.textContent = "";
  $("drawm").textContent = R.list.length > 1 ? "Draw character " + (k + 1) + " of " + R.list.length + "." : "Draw the strokes in order.";
  const x = R.list[k];
  try {
    R.w = HanziWriter.create(b, x.ch, { width: DRAW_PX, height: DRAW_PX, padding: 12, showCharacter: false, showOutline: false, showHintAfterMisses: 3,
      strokeColor: cv("--tx"), outlineColor: cv("--rule"), drawingColor: cv("--ac"), highlightColor: cv("--ok"), drawingWidth: 6,
      charDataLoader: (ch, ok) => ok(x.data) });
    R.w.quiz({ onMistake: s => {
        $("drawm").textContent = s.mistakesOnStroke >= 3 ? "Follow the hint." : "Not quite, try that stroke again.";
      }, onComplete: s => {
        if (drawRun === R) {
          drawDone(R, s.totalMistakes || 0);
        }
      } });
  }
  catch (e) {
    $("drawm").textContent = "Couldn’t start the drawing pad.";
  }
}

function drawDone(R, slips) {
  R.m += slips;
  if (R.n < R.list.length - 1) {
    R.t = setTimeout(() => {
      if (drawRun === R) {
        drawChar(R.n + 1);
      }
    }, 450);
    return;
  }
  R.n = R.list.length;
  drawPaintChars();
  $("drawm").textContent = R.m ? "Done, with " + R.m + (R.m === 1 ? " slip." : " slips.") + " (Not graded.)" : "Done, no slips ✓";
  $("draws").textContent = "Next";
  sfx("tick");
  drawAutoNext(1200);
  if (!flashNow()) {
    $("go").focus({ preventScroll: true });
  }
}

/* "Auto-advance when right": a right typed answer moves on by itself after drawing (or when there was nothing to
   draw), as it would have without the pad */
function drawAutoNext(ms) {
  const L = lastRec;
  if (flashNow() || !checked || !L || L.card !== cur || L.r !== "ok" || !$("aa").checked) {
    return;
  }
  const me = cur;
  clearTimeout(autoT);
  autoT = setTimeout(() => {
    if (checked && cur === me && !$("quiz").classList.contains("hid")) {
      next();
    }
  }, ms);
}

/* hides the pad and forgets it; called on every new card, so callbacks from the last one do nothing */
function drawStop() {
  const R = drawRun;
  drawRun = null;
  if (R) {
    clearTimeout(R.t);
    if (R.w) {
      try {
        R.w.cancelQuiz();
      }
      catch (e) {
      }
    }
  }
  $("draw").classList.add("hid");
  $("drawb").textContent = "";
  $("drawc").textContent = "";
  $("drawm").textContent = "";
  $("draws").textContent = "Skip";
}

/* Skip: on a typed answer it moves on (like Next); on a flashcard the grade buttons still need a tap, so it only
   closes the pad */
$("draws").onclick = () => {
  if (flashNow()) {
    drawStop();
    $("fcr").querySelector(".g3").focus({ preventScroll: true });
    return;
  }
  if (checked) {
    next();
  }
};
$("draw").addEventListener("pointerdown", () => clearTimeout(autoT));
$("dr").checked = drawOn();
$("dr").onchange = () => LS.set("dr", $("dr").checked ? "1" : "0");
