/* LearnTW · FSRS scheduler (Free Spaced Repetition Scheduler, version 5, default weights).
   Each card keeps a stability S (days until recall drops to 90%, whatever the desired retention), a difficulty D (1–10) and the time of its last review L.
   Grades: 1 wrong (Again), 2 right with a hint (Hard), 3 right (Good), 4 easy (flashcards only). The older step ladder stays available as "Simple" in Settings. */
/** FSRS memory: S stability (days), D difficulty (1â€“10), L last review time */
interface FsrsState {
  S: number;
  D: number;
  L: number;
}
const FSRS = (() => {
  const w = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5;
  const FACTOR = 19 / 81;
  const D_ = 86400000;
  const clampD = (d: number) => Math.min(10, Math.max(1, d));
  const clampS = (s: number) => Math.min(36500, Math.max(0.1, s));
  const recall = (t: number, S: number) => Math.pow(1 + FACTOR * t / S, DECAY);
  const D0 = (g: number) => clampD(w[4] - Math.exp(w[5] * (g - 1)) + 1);
  const S0 = (g: number) => w[g - 1];
  /* a state for a card that was scheduled by the step ladder: its current interval stands in for stability */
  const LADDER = [0, 1, 2, 4, 8, 16, 32, 64, 128];
  function from(c: Partial<Rec> | null, now: number): FsrsState | null {
    if (!c || !c.s) {
      return null;
    }
    const S = Math.max(0.5, LADDER[Math.min(c.b || 0, LADDER.length - 1)] || 0.5);
    const D = clampD(3 + 6 * ((c.w || 0) / Math.max(1, c.s)));
    return { S, D, L: c.t || Math.min(now, (c.d || now) - S * D_) };
  }
  /* the state after one review with grade g at time now */
  function next(st: FsrsState | null, g: number, now: number): FsrsState {
    if (!st || !st.S) {
      return { S: S0(g), D: D0(g), L: now };
    }
    const t = Math.max(0, (now - st.L) / D_);
    let S;
    if (t < 1) {
      S = st.S * Math.exp(w[17] * (g - 3 + w[18]));
    } else {
      const r = recall(t, st.S);
      if (g === 1) {
        S = Math.min(st.S, w[11] * Math.pow(st.D, -w[12]) * (Math.pow(st.S + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r)));
      } else {
        S = st.S * (Math.exp(w[8]) * (11 - st.D) * Math.pow(st.S, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1) + 1);
      }
    }
    let D = st.D - w[6] * (g - 3) * (10 - st.D) / 9;
    D = clampD(w[7] * D0(4) + (1 - w[7]) * D);
    return { S: clampS(S), D, L: now };
  }
  /* days until recall is expected to fall to the desired retention (90% by default, set in Settings).
     At 90% this is S itself; a lower target spaces reviews further apart, a higher one brings them closer. */
  const ivl = (S: number, ret = fsrsRet()) => Math.max(1, Math.round(S / FACTOR * (Math.pow(ret, 1 / DECAY) - 1)));
  return { next, from, ivl, recall };
})();
const fsrsOn = () => LS.get("sched", "fsrs") === "fsrs";
/* Desired retention, in percent: how likely you are to still know a word when it comes back. Kept to 80–95%:
   below that you forget too much to learn well, above it the reviews pile up for very little gain. */
const RET_MIN = 80;
const RET_MAX = 95;
const RET_DEF = 90;
const retPct = (v: string | number) => {
  /* parseInt reads a number as its text */
  const n = parseInt(v as string, 10);
  if (Number.isNaN(n)) {
    return RET_DEF;
  }
  return Math.min(RET_MAX, Math.max(RET_MIN, n));
};
const fsrsRet = () => retPct(LS.get("ret", String(RET_DEF))) / 100;
