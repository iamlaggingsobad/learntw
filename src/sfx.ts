/* LearnTW · Sound effects, mostly synthesised with Web Audio (nothing to download, works offline).
   One vocabulary: wood and paper. A right answer is a rubber stamp landing, a wrong one a soft wooden tap,
   a new stamp in the book gets a small temple-bell chime. Everything stays quiet and sits under the word audio.
   The stamp moment (the ticket stamped, the 滿分 seal) uses two short recorded wood knocks from Kenney's Impact
   Sounds (CC0, sounds/; see THIRD_PARTY_NOTICES.md), cached with the icons; until they load, the synthesised stamp
   plays instead. */
const SFX = (() => {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let out: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  const on = () => LS.get("sfx", "1") === "1";
  const vol = () => Math.max(0, Math.min(1, +LS.get("sfxv", ".7")));
  function init(): AudioContext | null {
    if (ctx) {
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return null;
    }
    ctx = new AC();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    noise = n;
    for (const k in SAMPLES) {
      load(k);
    }
    return ctx;
  }
  /* recorded sounds: name -> file, and the decoded audio once it has loaded */
  const SAMPLES: Record<string, string> = { press: "sounds/stamp.mp3", seal: "sounds/seal.mp3" };
  const buf: Record<string, AudioBuffer> = {};
  function load(k: string): void {
    fetch(SAMPLES[k]).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))
      .then(a => new Promise<AudioBuffer>((ok, bad) => ctx!.decodeAudioData(a, ok, bad)))
      .then(b => {
        buf[k] = b;
      })
      .catch(() => {
      });
  }
  function sample(k: string, t: number, gain: number, rate?: number): boolean {
    const b = buf[k];
    if (!b) {
      return false;
    }
    const s = ctx!.createBufferSource();
    const g = ctx!.createGain();
    s.buffer = b;
    s.playbackRate.value = rate || 1;
    g.gain.value = gain;
    s.connect(g);
    g.connect(out!);
    s.start(t);
    return true;
  }
  /* browsers only allow sound after a tap: unlock on the first one */
  const unlock = () => {
    const c = init();
    if (c && c.state === "suspended") {
      void c.resume();
    }
  };
  addEventListener("pointerdown", unlock, { passive: true });
  addEventListener("keydown", unlock);
  const level = () => vol() * (aud && !aud.paused ? .55 : 1); /* duck under the word audio */
  function env(g: GainNode, t: number, a: number, peak: number, dec: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(t: number, f: number, type: OscillatorType, peak: number, dec: number, f2?: number, a?: number): void {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) {
      o.frequency.exponentialRampToValueAtTime(f2, t + dec);
    }
    env(g, t, a || .004, peak, dec);
    o.connect(g);
    g.connect(out!);
    o.start(t);
    o.stop(t + (a || .004) + dec + .05);
  }
  function hiss(t: number, type: BiquadFilterType, f: number, q: number, peak: number, dec: number, f2?: number, a?: number): void {
    const s = ctx!.createBufferSource();
    const fl = ctx!.createBiquadFilter();
    const g = ctx!.createGain();
    s.buffer = noise;
    fl.type = type;
    fl.frequency.setValueAtTime(f, t);
    if (f2) {
      fl.frequency.exponentialRampToValueAtTime(f2, t + dec);
    }
    fl.Q.value = q;
    env(g, t, a || .003, peak, dec);
    s.connect(fl);
    fl.connect(g);
    g.connect(out!);
    s.start(t, Math.random() * .3);
    s.stop(t + (a || .003) + dec + .05);
  }
  const SOUNDS: Record<string, (t: number) => void> = {
    /* rubber stamp hitting paper: a soft body thump, the paper's slap, a tiny rattle of the handle */
    stamp(t: number) {
      tone(t, 150, "sine", .55, .16, 58);
      hiss(t, "lowpass", 900, .7, .32, .07);
      hiss(t + .004, "bandpass", 2600, 1.2, .08, .04);
      tone(t + .012, 420, "triangle", .05, .05, 300);
    },
    /* gentle wrong: two low wooden taps, falling */
    wrong(t: number) {
      tone(t, 240, "triangle", .22, .11, 200);
      hiss(t, "bandpass", 700, 2, .06, .05);
      tone(t + .13, 190, "triangle", .2, .16, 150);
      hiss(t + .13, "bandpass", 560, 2, .05, .06);
    },
    /* tones missing: one neutral wooden tap */
    warn(t: number) {
      tone(t, 260, "triangle", .2, .12, 230);
      hiss(t, "bandpass", 800, 2, .06, .05);
    },
    /* a fresh card slid onto the desk */
    deal(t: number) {
      hiss(t, "bandpass", 1800, .9, .045, .16, 4200, .05);
    },
    /* small UI tick for switches and chips */
    tick(t: number) {
      hiss(t, "highpass", 3500, .7, .07, .022);
      tone(t, 1300, "sine", .025, .03);
    },
    /* temple bell: inharmonic partials, long soft tail */
    bell(t: number) {
      [[880, .12, 1.4], [1320, .05, .9], [2210, .035, .6], [2970, .02, .4]].forEach(([f, p, d]) => tone(t, f, "sine", p, d, 0, .003));
    },
    /* the ticket stamped at the end of a ride: a wooden stamp coming down hard, with the paper's slap */
    press(t: number) {
      if (!sample("press", t, .16)) {
        SOUNDS.stamp(t);
        return;
      }
      hiss(t + .002, "lowpass", 1200, .7, .06, .05);
    },
    /* the 滿分 seal: a smaller, brighter knock */
    seal(t: number) {
      if (!sample("seal", t, .11, 1.18)) {
        SOUNDS.stamp(t);
      }
    },
    /* session finished: three rising pentatonic notes, then the stamp */
    done(t: number) {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        tone(t + i * .11, f, "sine", .09, .5);
        tone(t + i * .11, f * 2, "sine", .025, .3);
      });
    },
  };
  /* loudness of each sound, balanced on a phone speaker */
  const MIX: Record<string, number> = { stamp: 4.5, press: 4.5, seal: 4.5, wrong: 2.7, warn: 7, deal: 12, tick: 9, bell: 4.2, done: 3 };
  function play(name: string, delay?: number): void {
    if (!on() || !SOUNDS[name as keyof typeof SOUNDS]) {
      return;
    }
    const c = init();
    if (!c) {
      return;
    }
    if (c.state === "suspended") {
      void c.resume();
    }
    out = c.createGain();
    out.gain.value = level() * (MIX[name] || 1);
    out.connect(master!);
    SOUNDS[name as keyof typeof SOUNDS](c.currentTime + .01 + (delay || 0));
  }
  return { play, preview: () => {
      play("press");
      play("bell", .35);
    } };
})();
const sfx = (n: string, d?: number) => {
  try {
    SFX.play(n, d);
  }
  catch (e) {
  }
};
