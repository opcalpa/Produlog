// Små wireframes för varje upplägg — "hur ser det här ut?" i en blick.
//
// Calle 2026-08-27: "För alla dessa template styles av alla specialsidor, men
// även produktsidorna, så beskriver vi bara med ord … Jag skulle hellre vilja
// ha lagom små visuella simpla illustrationer av hur varje template ser ut, men
// en kort simpel texttitel också … bara enkla linjer med text och bild block
// indikerat, kring placering och kolumner osv. tror valen blir mer tilltalande
// att prova på då."
//
// Ett vokabulär, inte 25 teckningar: en BILD är en fylld ruta, en TEXTRAD är
// ett tunt streck, en LOGO är en prick. Allt ritas i `currentColor` så det
// aktiva valet färgas av accenten utan en egen uppsättning bilder. Sidan är
// 40 × 56 (A4-proportion) så en helbild och ett rutnät läses lika stort.
//
// 🔑 REGISTRET ÄR SANNINGEN, INTE DEN HÄR FILEN. Varje `v` i PAGE_LAYOUTS, varje
// id i DISPOSITIONS och båda lägena i Table/Visual måste ha en teckning här —
// tests/unit/layoutThumbs.test.js faller annars. Det är så ett nytt upplägg
// inte tyst blir en tom ruta i väljaren.

const W = 40;
const H = 56;
const P = 3; // marginal
const IW = W - P * 2; // innerbredd
const IH = H - P * 2;

// Byggstenarna. `k` = React-nyckel, unik inom en teckning.
const img = (k, x, y, w, h, o = 0.35) => <rect key={k} x={x} y={y} width={w} height={h} fill="currentColor" opacity={o} />;
const line = (k, x, y, w, o = 0.8) => <rect key={k} x={x} y={y} width={w} height={1.2} fill="currentColor" opacity={o} />;
const dot = (k, cx, cy, r = 2) => <circle key={k} cx={cx} cy={cy} r={r} fill="currentColor" opacity={0.7} />;
const rule = (k, y) => <rect key={k} x={P} y={y} width={IW} height={0.6} fill="currentColor" opacity={0.35} />;

/** Tre textrader med avtagande bredd — en "textklump". */
function lines(k, x, y, w, n = 3, gap = 2.6) {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(line(`${k}${i}`, x, y + i * gap, i === n - 1 ? w * 0.6 : w));
  return out;
}

/** Ett rutnät av bild + textrad, `cols` × `rows`, bildförhållande h/w = `ratio`. */
function grid(cols, rows, ratio, { gapX = 2, gapY = 3, textLines = 1, y0 = P } = {}) {
  const cw = (IW - gapX * (cols - 1)) / cols;
  const ih = cw * ratio;
  const cellH = ih + 1.5 + textLines * 2.4;
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = P + c * (cw + gapX);
      const y = y0 + r * (cellH + gapY);
      if (y + ih > H - P) continue;
      out.push(img(`i${r}${c}`, x, y, cw, ih));
      for (let t = 0; t < textLines; t += 1) out.push(line(`t${r}${c}${t}`, x, y + ih + 1.8 + t * 2.4, t === 0 ? cw * 0.8 : cw * 0.5, 0.6));
    }
  }
  return out;
}

const THUMBS = {
  // ── Table vs Visual ────────────────────────────────────────────────────────
  'mode:table': () => {
    const out = [];
    for (let i = 0; i < 6; i += 1) {
      const y = P + 2 + i * 8;
      out.push(img(`i${i}`, P, y, 6, 6, 0.35), line(`a${i}`, P + 8, y + 1, 16), line(`b${i}`, P + 8, y + 4, 10, 0.5), line(`c${i}`, W - P - 7, y + 2.5, 7, 0.6));
      out.push(rule(`r${i}`, y + 7.4));
    }
    return out;
  },
  'mode:visual': () => grid(2, 2, 1.1, { textLines: 2 }),

  // ── Produktsidornas dispositioner ──────────────────────────────────────────
  'disposition:classic-grid': () => [...grid(3, 2, 1.33, { textLines: 2 }), rule('r', 29)],
  'disposition:lookbook': () => grid(2, 1, 1.5, { textLines: 1, gapX: 3 }),
  'disposition:spread': () => [img('i', P, P, IW * 0.55, IH), ...lines('t', P + IW * 0.55 + 3, P + 14, IW * 0.45 - 3, 5, 3)],
  'disposition:hero-grid': () => {
    const cw = (IW - 4) / 3;
    const heroW = cw * 2 + 2;
    return [
      img('h', P, P, heroW, heroW * 1.1),
      img('s1', P + heroW + 2, P, cw, cw * 1.1), line('l1', P + heroW + 2, P + cw * 1.1 + 2, cw * 0.8, 0.6),
      img('s2', P + heroW + 2, P + cw * 1.1 + 6, cw, cw * 1.1),
      line('hl', P, P + heroW * 1.1 + 2, heroW * 0.6),
      ...[0, 1, 2].map((c) => img(`b${c}`, P + c * (cw + 2), P + heroW * 1.1 + 7, cw, cw * 1.1)),
    ];
  },
  'disposition:contact-sheet': () => grid(4, 3, 1, { gapX: 1.5, gapY: 2, textLines: 1 }),
  'disposition:spec-sheet': () => {
    const out = [img('i', P, P, IW, IW * 0.75)];
    for (let i = 0; i < 5; i += 1) {
      const y = P + IW * 0.75 + 4 + i * 4;
      out.push(line(`a${i}`, P, y, 11, 0.5), line(`b${i}`, P + 14, y, 18), rule(`r${i}`, y + 2.4));
    }
    return out;
  },
  'disposition:accessory-block': () => {
    const s = (IW - 4) / 3;
    return [img('i', P, P, IW, IW), line('l', P, P + IW + 2, IW * 0.7), ...[0, 1, 2].map((c) => img(`a${c}`, P + c * (s + 2), P + IW + 6, s, s, 0.25))];
  },

  // ── Framsidan ──────────────────────────────────────────────────────────────
  'front:': () => [<rect key="d" x={P} y={P} width={IW} height={IH} fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 1.5" opacity={0.5} />],
  'front:center-low': () => [img('i', P, P, IW, IH, 0.28), line('a', W / 2 - 9, 36, 18), line('b', W / 2 - 6, 39.5, 12, 0.6), dot('d', W / 2, 30, 1.6)],
  'front:bottom-left': () => [img('i', P, P, IW, IH, 0.28), line('a', P + 3, H - P - 10, 18), line('b', P + 3, H - P - 6.5, 12, 0.6)],
  'front:top-left': () => [line('a', P + 2, P + 4, 22), line('b', P + 2, P + 8, 22), line('c', P + 2, P + 12, 14), line('d', P + 2, H - P - 4, 8, 0.5)],
  'front:panel': () => [img('i', P + 4, P + 4, IW - 8, IH - 18), line('a', P + 4, H - P - 9, 18), line('b', P + 4, H - P - 5.5, 10, 0.6)],
  'front:split-left': () => [img('i', P, P, IW * 0.58, IH), line('a', P + IW * 0.58 + 3, 22, 11), line('b', P + IW * 0.58 + 3, 25.5, 9, 0.6), line('c', P + IW * 0.58 + 3, 29, 7, 0.6)],
  // Typen överst på papperet, fotot inrymt under — samma komposition som
  // Collection redan hade en teckning för, så den återanvänds i stället för att
  // ritas två gånger.
  'front:type-led': () => THUMBS['season:type-led'](),
  // Bild upptill, solitt band nedtill med två textrader i.
  'front:band-bottom': () => [
    img('i', P, P, IW, IH * 0.62, 0.3),
    img('b', P, P + IH * 0.62, IW, IH * 0.38, 0.55),
    line('a', P + 3, P + IH * 0.62 + 7, 20),
    line('c', P + 3, P + IH * 0.62 + 11, 13, 0.6),
  ],
  // Streckad registreringsram med centrerad type — Swiss Index-omslaget.
  'front:frame': () => [
    <rect key="f" x={P + 2} y={P + 2} width={IW - 4} height={IH - 4} fill="none" stroke="currentColor" strokeWidth="0.7" opacity={0.55} />,
    line('a', W / 2 - 9, 24, 18),
    line('b', W / 2 - 6, 28, 12, 0.6),
    dot('d', W / 2, 34, 1.4),
  ],

  // ── Baksidan ───────────────────────────────────────────────────────────────
  'back:': () => THUMBS['front:'](),
  'back:quiet': () => [dot('l', W / 2, H / 2 - 3, 2.6), line('a', W / 2 - 5, H / 2 + 3, 10, 0.5)],

  // ── Brand Story ────────────────────────────────────────────────────────────
  'brand:image-top': () => [img('i', P, P, IW, IH * 0.5), ...lines('t', P, P + IH * 0.5 + 4, IW, 4, 3)],
  'brand:text-only': () => [line('h', P + 2, P + 6, 20), ...lines('t', P + 2, P + 13, IW - 4, 7, 3.4)],
  'brand:full-bleed': () => [img('i', P, P, IW, IH, 0.28), ...lines('t', P + 4, 30, IW - 8, 4, 3.2)],
  'brand:portrait': () => [img('i', P, P, IW * 0.42, IH), ...lines('t', P + IW * 0.42 + 3, P + 8, IW * 0.58 - 3, 6, 3.2)],

  // ── Collection ─────────────────────────────────────────────────────────────
  'season:': () => THUMBS['front:'](),
  'season:type-led': () => [line('a', P + 2, 14, 26), line('b', P + 2, 19, 26), line('c', P + 2, 24, 18), ...lines('t', P + 2, 34, IW - 4, 3, 3)],

  // ── Innehåll ───────────────────────────────────────────────────────────────
  'toc:': () => {
    const out = [line('h', P + 2, P + 4, 16)];
    for (let i = 0; i < 7; i += 1) {
      const y = P + 11 + i * 5.2;
      out.push(line(`a${i}`, P + 2, y, 18 + (i % 3) * 3, 0.7), line(`n${i}`, W - P - 4, y, 3, 0.5));
    }
    return out;
  },
  'toc:register': () => {
    const out = [line('h', P + 2, P + 4, 16)];
    const colW = (IW - 4) / 2;
    for (let c = 0; c < 2; c += 1) {
      for (let i = 0; i < 7; i += 1) {
        const y = P + 11 + i * 5.2;
        out.push(line(`a${c}${i}`, P + 2 + c * (colW + 2), y, colW - 6 + (i % 2) * 2, 0.7));
      }
    }
    return out;
  },

  // ── KAPITELBANDET (kortet `category-style-visual-thumbs`) ────────────────
  //
  // Alla fem visar SAMMA sida: bandet överst, produkterna under. Det är
  // skillnaden mellan behandlingarna som ska läsas, inte sidan — så rutnätet
  // hålls identiskt och bara toppen byts. `full-page` är undantaget som
  // bevisar regeln: där finns inga produkter, för bandet ÄR sidan.
  // Regeln: en hårlinje, spärrad versal, luft. Ingen bild — det ÄR karaktären.
  'section:rule': () => [
    rule('r', P + 4),
    line('t', P, P + 7, 13),
    ...grid(2, 2, 1.05, { y0: P + 12 }),
  ],
  // Numret: siffran stor i vänsterläget, titeln bredvid. Ingen bild.
  'section:numbered': () => [
    <text key="n" x={P} y={P + 9} fontSize="9" fill="currentColor" opacity={0.4} fontFamily="monospace">01</text>,
    line('t', P + 11, P + 5, 12),
    line('d', P + 11, P + 8, 8, 0.5),
    ...grid(2, 2, 1.05, { y0: P + 14 }),
  ],
  'section:inline': () => [
    line('t', P, P + 2, 15),
    rule('r', P + 5.5),
    ...grid(2, 2, 1.05, { y0: P + 9 }),
  ],
  // Färgytan: en hel, mättad ruta — färgen bär strukturen (Margaret Howell).
  'section:banner': () => [
    img('b', P, P, IW, 13, 0.8),
    <rect key="t" x={P + 3} y={P + 5} width={16} height={1.6} fill="var(--bg, #fff)" opacity={0.9} />,
    ...grid(2, 2, 1.05, { y0: P + 16 }),
  ],
  // Typografiskt uppslag: stor rubrik + ingress, produkterna längre ned.
  // Typen: översized rubrik i full bredd, epigraf under, INGEN bild.
  'section:editorial': () => [
    <rect key="t1" x={P} y={P + 2} width={IW} height={3.4} fill="currentColor" opacity={0.85} />,
    <rect key="t2" x={P} y={P + 7} width={IW * 0.62} height={3.4} fill="currentColor" opacity={0.85} />,
    ...lines('d', P, P + 14, 17, 2),
    ...grid(2, 1, 1.05, { y0: P + 23 }),
  ],
  // Bild med texten PÅ.
  'section:overlay': () => [
    img('i', P, P, IW, 16, 0.4),
    line('t', P + 3, P + 10, 14, 0.95),
    ...grid(2, 1, 1.05, { y0: P + 19 }),
  ],
  // Egen sida — helbild, titeln nedtill, inga produkter.
  'section:full-page': () => [
    img('i', P, P, IW, IH, 0.32),
    line('t', P + 3, H - P - 9, 18, 0.95),
    line('s', P + 3, H - P - 5.5, 11, 0.6),
  ],
  // Underkategorin: kompakt rad, respektive tyst avdelare.
  'section:sub-inline': () => [
    line('t', P + 3, P + 2, 11, 0.8),
    ...grid(2, 2, 1.05, { y0: P + 7 }),
  ],
  'section:sub-banner': () => [
    rule('r1', P + 3),
    line('t', W / 2 - 5, P + 5.5, 10, 0.8),
    rule('r2', P + 9),
    ...grid(2, 2, 1.05, { y0: P + 13 }),
  ],
};

/** Finns en teckning för det här valet? (För vakten i unit-testet.) */
export function hasThumb(kind, value) {
  return typeof THUMBS[`${kind}:${value ?? ''}`] === 'function';
}

export const THUMB_KEYS = Object.keys(THUMBS);

/**
 * @param {object} p
 * @param {'mode'|'disposition'|'front'|'back'|'brand'|'season'|'toc'|'section'} p.kind
 * @param {string} p.value  '' = mallens standard
 * @param {number} [p.width]  renderad bredd i px (höjden följer A4)
 */
export default function LayoutThumb({ kind, value = '', width = 34, style }) {
  const draw = THUMBS[`${kind}:${value}`];
  const shapes = draw ? draw() : THUMBS['front:']();
  return (
    <svg
      width={width}
      height={Math.round(width * (H / W))}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      <rect x="0.5" y="0.5" width={W - 1} height={H - 1} fill="var(--bg, #fff)" stroke="currentColor" strokeWidth="0.8" opacity={0.9} />
      {shapes}
    </svg>
  );
}
