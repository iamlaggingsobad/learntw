/* LearnTW · Landmark stamps (plan/design/METRO-THEME.md, canvas MT11, style B "solid shapes with a light fill"): our own
   simple drawings, one per station, never traced from a photo or another map. A station that two books share has one
   drawing, inked in each line's colour. Stations without a drawing keep the 第N站 ring stamp.
   Each drawing sits in a 96 box, between y 9 and 60 (the name and code go under it). f is the line's ink, t a light
   tint of it, bg the paper under the stamp (for cut-outs). */

type LmArt = (f: string, t: string, bg: string) => string;

/* fill and stroke as style, so a colour can be a CSS variable or color-mix() */
const lmF = (c: string) => `style="fill:${c}"`;
const lmS = (c: string, w: number) => `style="fill:none;stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;
/* the ground most drawings stand on */
const lmGround = (f: string, y = 58.4, x0 = 18, x1 = 78) => `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="1.6" ${lmF(f)}/>`;

const LANDMARKS: Record<string, { en: string; art: LmArt }> = {
  tamsui: {
    en: "the old fort by the river at sunset",
    art: (f, t, bg) => `<path d="M57,46a9,9 0 0 1 18,0z" ${lmF(t)}/><path d="M24,52V36h3v-3h3v3h4v-3h3v3h4v-3h3v3h3V52Z" ${lmF(f)}/>`
      + `<path d="M33.5,52v-6a3,3 0 0 1 6,0v6z" ${lmF(bg)}/><path d="M45,33V22l6,2.5-6,2.5" ${lmS(f, 1.6)}/>`
      + lmGround(f, 51.2) + `<path d="M22,57q4,-2 8,0t8,0t8,0M50,57q4,-2 8,0t8,0t8,0" ${lmS(f, 1.6)}/>`,
  },
  beitou: {
    en: "a hot spring pool with steam",
    art: (f, t) => `<path d="M22,52q26,-8 52,0q-26,8 -52,0z" ${lmF(t)}/>`
      + `<path d="M38,42q-4,-5 0,-10t0,-10M48,40q-4,-5 0,-10t0,-11M58,42q-4,-5 0,-10t0,-10" ${lmS(f, 2.4)}/>`
      + `<path d="M18,54q3,-5 7,-2q2,-3 5,0zM66,52q3,-4 6,-1q3,-2 5,2z" ${lmF(f)}/><path d="M30,52q4,2 8,0M54,52q4,2 8,0" ${lmS(f, 1.6)}/>`,
  },
  cks: {
    en: "the memorial hall with its two-tier roof",
    art: (f, t) => `<path d="M20,60h56v-2.4h-5v-2.4H25v2.4h-5z" ${lmF(f)}/><rect x="31" y="36" width="34" height="19.2" ${lmF(t)}/>`
      + `<path d="M44,55.2v-8a4,4 0 0 1 8,0v8z" ${lmF(f)}/><path d="M26,37.4L34,30.6H62L70,37.4z" ${lmF(f)}/>`
      + `<path d="M33,31.2L41,23.6H55L63,31.2z" ${lmF(f)}/><rect x="47.2" y="15.6" width="1.6" height="8.4" ${lmF(f)}/><circle cx="48" cy="15.6" r="1.8" ${lmF(f)}/>`,
  },
  taipei101: {
    en: "the tower of eight stacked sections",
    art: (f, t) => {
      let o = "";
      for (let k = 0; k < 8; k++) {
        const y = 22 + k * 4.6;
        o += `M41.5,${(y + 4.6).toFixed(1)}L40,${y.toFixed(1)}H56L54.5,${(y + 4.6).toFixed(1)}Z`;
      }
      return `<path d="M22,60v-8h6v-4h5v12zM63,60v-10h5v4h6v6z" ${lmF(t)}/><path d="${o}" ${lmF(f)}/>`
        + `<path d="M47.2,9h1.6V21h-1.6zM44.5,20h7l-1,2.2h-5z" ${lmF(f)}/><rect x="38" y="58.8" width="20" height="1.6" ${lmF(f)}/>` + lmGround(f, 59.6);
    },
  },
  ximen: {
    en: "the red brick octagon hall",
    art: (f, t, bg) => `<circle cx="22" cy="51" r="5" ${lmF(t)}/><circle cx="74" cy="51" r="5" ${lmF(t)}/>`
      + `<path d="M28,58V38l5,-5h30l5,5V58z" ${lmF(f)}/><rect x="43" y="26" width="10" height="8" ${lmF(f)}/><path d="M41,26.5L48,19L55,26.5z" ${lmF(f)}/>`
      + `<path d="M33,53v-7a2.5,2.5 0 0 1 5,0v7zM45.5,53v-8a2.5,2.5 0 0 1 5,0v8zM58,53v-7a2.5,2.5 0 0 1 5,0v7z" ${lmF(bg)}/>`
      + `<rect x="28" y="40" width="40" height="1.2" ${lmF(bg)}/><rect x="46.5" y="28" width="3" height="4" ${lmF(bg)}/>` + lmGround(f),
  },
  arena: {
    en: "the low round arena dome",
    art: (f, t) => `<path d="M16,57Q48,22 80,57z" ${lmF(t)}/><path d="M32,57Q38,41 48,39.5M64,57Q58,41 48,39.5M48,39.5V57M22,50Q48,36 74,50" ${lmS(f, 1.4)}/>`
      + `<rect x="14" y="55.6" width="68" height="2.6" rx="1" ${lmF(f)}/><rect x="45" y="36.4" width="6" height="3" rx="1" ${lmF(f)}/>`,
  },
  longshan: {
    en: "the temple roof with curled ridge ends",
    art: (f, t, bg) => `<rect x="22" y="42" width="52" height="16" ${lmF(t)}/>`
      + `<path d="M14,40.4Q24,39.4 28,32H68Q72,39.4 82,40.4L78,42.6H18z" ${lmF(f)}/><rect x="25" y="29.6" width="46" height="2.4" ${lmF(f)}/>`
      + `<path d="M25,31q-3,-5 1,-8l1.4,1.2q-2.4,3 -0.4,6.8zM71,31q3,-5 -1,-8l-1.4,1.2q2.4,3 0.4,6.8z" ${lmF(f)}/><circle cx="48" cy="26.6" r="2.6" ${lmF(f)}/>`
      + `<path d="M26,42h2.4v16H26zM36.4,42h2.4v16h-2.4zM57.2,42h2.4v16h-2.4zM67.6,42h2.4v16h-2.4zM43,47h10v11H43z" ${lmF(f)}/><rect x="47.6" y="47" width=".8" height="11" ${lmF(bg)}/>`
      + lmGround(f, 58, 16, 80),
  },
  xingtian: {
    en: "the big incense burner with smoke",
    art: (f, t, bg) => `<path d="M48,29q-4,-4 0,-8t0,-8M43.6,31q-3,-3 -1,-7M52.4,31q3,-3 1,-7" ${lmS(t, 2.4)}/>`
      + `<path d="M44,43.5V31.5M48,43.5V29.5M52,43.5V31.5" ${lmS(f, 1.2)}/>`
      + `<path d="M30,46.5h36q0,9 -8,11h-20q-8,-2 -8,-11z" ${lmF(f)}/><rect x="28" y="43.4" width="40" height="3" rx="1.5" ${lmF(f)}/>`
      + `<path d="M30,44v-6h3v6zM63,44v-6h3v6zM36,56l-2,4h3l1.5,-4zM60,56l2,4h-3l-1.5,-4zM46.5,57v3h3v-3z" ${lmF(f)}/>`
      + `<rect x="34" y="49.6" width="28" height="1.2" ${lmF(bg)}/><path d="M42,53.6h12" ${lmS(bg, 1)}/>`,
  },
  banqiao: {
    en: "the garden wall with a round moon gate",
    art: (f, t, bg) => `<rect x="18" y="34" width="60" height="24.4" ${lmF(t)}/><circle cx="48" cy="46.6" r="10" ${lmF(bg)}/>`
      + `<path d="M48,56.6v-6" ${lmS(f, 1.6)}/><circle cx="49.4" cy="47.6" r="4" ${lmF(f)}/>`
      + `<path d="M15,34.4h66l-3.4,-4.4h-59.2z" ${lmF(f)}/><rect x="20" y="28.2" width="56" height="1.6" ${lmF(f)}/>`
      + `<rect x="23" y="41" width="8" height="8" ${lmF(bg)}/><rect x="65" y="41" width="8" height="8" ${lmF(bg)}/><path d="M27,41v8M23,45h8M69,41v8M65,45h8" ${lmS(f, 1)}/>`
      + lmGround(f, 58, 16, 80),
  },
  songshanair: {
    en: "a plane climbing over the runway and the control tower",
    art: (f, t, bg) => `<rect x="66" y="36" width="6" height="22" ${lmF(t)}/><path d="M62,30h14l-2,6h-10z" ${lmF(f)}/><rect x="68.5" y="25" width="1" height="5" ${lmF(f)}/>`
      + `<g transform="rotate(-12 40 34)"><path d="M22,34.5q0,-2.5 3,-2.5h28q6,0 8,2.5q-2,2.5 -8,2.5h-28q-3,0 -3,-2.5zM22,34L18,25.6h4l6,6.4zM36,35l-6,8h4l10,-7z" ${lmF(f)}/>`
      + `<rect x="30" y="33.4" width="22" height="1" ${lmF(bg)}/></g>`
      + `<rect x="16" y="54" width="48" height="4.4" ${lmF(t)}/><path d="M20,56.2h5M30,56.2h5M40,56.2h5M50,56.2h5" ${lmS(f, 1)}/>` + lmGround(f, 58.4, 16, 80),
  },
  zoo: {
    en: "a panda's face, with bamboo",
    art: (f, t, bg) => `<circle cx="35" cy="27.4" r="6" ${lmF(f)}/><circle cx="61" cy="27.4" r="6" ${lmF(f)}/><ellipse cx="48" cy="41" rx="17" ry="15" ${lmF(t)}/>`
      + `<ellipse cx="41" cy="39.4" rx="4" ry="5.6" transform="rotate(25 41 39.4)" ${lmF(f)}/><ellipse cx="55" cy="39.4" rx="4" ry="5.6" transform="rotate(-25 55 39.4)" ${lmF(f)}/>`
      + `<circle cx="41.6" cy="38.6" r="1.4" ${lmF(bg)}/><circle cx="54.4" cy="38.6" r="1.4" ${lmF(bg)}/><ellipse cx="48" cy="46.4" rx="2.6" ry="1.8" ${lmF(f)}/>`
      + `<path d="M48,48.2v1.4M45.4,50.6q2.6,1.6 5.2,0" ${lmS(f, 1.2)}/>`
      + `<path d="M74,58.4V34M74,44l4,-3M74,50l-4,-3" ${lmS(f, 1.6)}/><path d="M73,40.6h2M73,47h2" ${lmS(bg, .8)}/>` + lmGround(f, 58.4, 18, 80),
  },
};

let lmSeq = 0;

/** a station's landmark stamp (style B): the drawing in a double ring, the name under it, then its code and number.
    "" when the station has no drawing yet, or isn't on the Taipei map. ink: the line's colour; big: 第五站 */
function lmStamp(sp: MetroStop | null, ink: string, big: string, rot = 0) {
  const L = sp && netOf(sp.li).id === "taipei" ? LANDMARKS[sp.id] : undefined;
  if (!sp || !L) {
    return "";
  }
  const id = "lm" + (++lmSeq);
  const bg = "var(--card)";
  const t = `color-mix(in srgb, ${ink} 22%, ${bg})`;
  // the name fits the ring's width at its line: a Hanzi is 1em wide, a Latin letter or digit about .6em
  const em = [...sp.zh].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e7f ? 1 : .6), 0);
  const fs = Math.min(em > 3 ? 11 : 12, 54 / em);
  const sub = sp.code + " · " + big;
  return `<svg class="st lm" viewBox="0 0 96 96" aria-hidden="true"><defs>${grainMask(id, sp.id + big, 96, true)}</defs>`
    + `<g transform="rotate(${rot} 48 48)"><g mask="url(#${id})" opacity=".94">`
    + `<circle cx="48" cy="48" r="44" ${lmS(ink, 3.2)}/><circle cx="48" cy="48" r="39" ${lmS(ink, 1)}/>`
    + L.art(ink, t, bg)
    + `<text x="48" y="73" text-anchor="middle" style="fill:${ink};font:900 ${fs.toFixed(1)}px var(--tc)">${escH(sp.zh)}</text>`
    + `<text x="48" y="83" text-anchor="middle" letter-spacing=".4" style="fill:${ink};font:700 6.5px var(--tc)">${escH(sub)}</text>`
    + `</g></g></svg>`;
}
