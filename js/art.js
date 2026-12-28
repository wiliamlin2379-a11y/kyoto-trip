/* ============================================================
   手繪風 SVG 插圖：平塗、墨灰粗線框、不用漸層
   ============================================================ */

const INK = '#3E3A39';
const PAPER = '#FFFCF6';
const CORAL = '#F2A497';
const YELLOW = '#F6D27A';
const AQUA = '#A8D3E6';
const GREEN = '#B9DAA5';

const sk = (w = 3) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/* 五重塔：k 是縮放，cx 是中線，base 是地面 y */
function pagoda(cx, base, k = 1, w = 3) {
  let s = `<rect x="${cx - 46 * k}" y="${base}" width="${92 * k}" height="${6 * k + 2}" rx="3" fill="${YELLOW}" ${sk(w)}/>`;
  for (let i = 0; i < 5; i++) {
    const rh = (36 - i * 5.5) * k;       // 屋簷半寬
    const bw = rh * 1.15;                // 塔身寬
    const th = 27 * k;                   // 每層高
    const yb = base - i * th;
    const bodyTop = yb - 15 * k;
    s += `<rect x="${cx - bw / 2}" y="${bodyTop}" width="${bw}" height="${15 * k}" fill="${PAPER}" ${sk(w)}/>`;
    s += `<rect x="${cx - 3 * k}" y="${bodyTop + 4 * k}" width="${6 * k}" height="${11 * k}" rx="${2 * k}" fill="${YELLOW}" ${sk(Math.max(1.6, w - 1))}/>`;
    const ye = bodyTop + 2 * k, yt = bodyTop - 12 * k;
    s += `<path d="M${cx - rh} ${ye + 3 * k} Q${cx - rh * 0.35} ${ye - 3 * k} ${cx} ${yt} Q${cx + rh * 0.35} ${ye - 3 * k} ${cx + rh} ${ye + 3 * k} Q${cx} ${ye + 8 * k} ${cx - rh} ${ye + 3 * k}Z" fill="${CORAL}" ${sk(w)}/>`;
  }
  const topY = base - 5 * 27 * k + 1;
  s += `<path d="M${cx} ${topY} V${topY - 20 * k}" ${sk(w)}/>`;
  for (let j = 0; j < 3; j++) {
    s += `<rect x="${cx - 5 * k}" y="${topY - (6 + j * 6) * k}" width="${10 * k}" height="${3.4 * k}" rx="1.5" fill="${YELLOW}" ${sk(Math.max(1.6, w - 1))}/>`;
  }
  s += `<circle cx="${cx}" cy="${topY - 22 * k}" r="${3.2 * k}" fill="${YELLOW}" ${sk(Math.max(1.6, w - 1))}/>`;
  return s;
}

/* 楓樹：樹冠會輕輕搖 */
function tree(cx, base, sc, cls, a = CORAL, b = YELLOW) {
  const h = 38 * sc;
  return `<g>
    <rect x="${cx - 4 * sc}" y="${base - h}" width="${8 * sc}" height="${h}" rx="3" fill="${INK}"/>
    <g class="sway ${cls}">
      <circle cx="${cx - 18 * sc}" cy="${base - h - 6 * sc}" r="${19 * sc}" fill="${a}" ${sk(3)}/>
      <circle cx="${cx + 18 * sc}" cy="${base - h - 4 * sc}" r="${18 * sc}" fill="${b}" ${sk(3)}/>
      <circle cx="${cx}" cy="${base - h - 22 * sc}" r="${22 * sc}" fill="${a}" ${sk(3)}/>
      <circle cx="${cx - 6 * sc}" cy="${base - h - 8 * sc}" r="${8 * sc}" fill="${b}"/>
    </g>
  </g>`;
}

/* 鳥居 */
function torii(cx, base, sc = 1, w = 3) {
  const W = 50 * sc, H = 62 * sc;
  return `<g>
    <rect x="${cx - W / 2 + 5 * sc}" y="${base - H + 8 * sc}" width="${7 * sc}" height="${H - 8 * sc}" fill="${CORAL}" ${sk(w)}/>
    <rect x="${cx + W / 2 - 12 * sc}" y="${base - H + 8 * sc}" width="${7 * sc}" height="${H - 8 * sc}" fill="${CORAL}" ${sk(w)}/>
    <rect x="${cx - W / 2 + 1 * sc}" y="${base - H + 20 * sc}" width="${W - 2 * sc}" height="${6 * sc}" fill="${CORAL}" ${sk(w)}/>
    <path d="M${cx - W / 2 - 8 * sc} ${base - H + 8 * sc} Q${cx} ${base - H + 2 * sc} ${cx + W / 2 + 8 * sc} ${base - H + 8 * sc} L${cx + W / 2 + 4 * sc} ${base - H - 2 * sc} Q${cx} ${base - H - 8 * sc} ${cx - W / 2 - 4 * sc} ${base - H - 2 * sc}Z" fill="${INK}" ${sk(w)}/>
  </g>`;
}

/* 電車 */
function trainArt(x, y, sc = 1, w = 3) {
  const L = 150 * sc, H = 30 * sc;
  let wins = '';
  for (let i = 0; i < 5; i++) {
    wins += `<rect x="${x + (14 + i * 24) * sc}" y="${y + 6 * sc}" width="${16 * sc}" height="${11 * sc}" rx="${3 * sc}" fill="${AQUA}" ${sk(Math.max(1.6, w - 1))}/>`;
  }
  return `<g>
    <rect x="${x}" y="${y}" width="${L}" height="${H}" rx="${10 * sc}" fill="${CORAL}" ${sk(w)}/>
    <rect x="${x + 2}" y="${y + 21 * sc}" width="${L - 4}" height="${4 * sc}" fill="${PAPER}"/>
    ${wins}
    <circle cx="${x + 28 * sc}" cy="${y + H + 1}" r="${5 * sc}" fill="${PAPER}" ${sk(w)}/>
    <circle cx="${x + L - 28 * sc}" cy="${y + H + 1}" r="${5 * sc}" fill="${PAPER}" ${sk(w)}/>
  </g>`;
}

/* 飛機 */
function planeArt(cx, cy, sc = 1, w = 3) {
  return `<g transform="translate(${cx} ${cy}) scale(${sc})">
    <path d="M-34 -4 L-44 -22 L-34 -22 L-18 -6Z" fill="${CORAL}" ${sk(w)}/>
    <ellipse cx="0" cy="0" rx="40" ry="12" fill="${PAPER}" ${sk(w)}/>
    <path d="M-6 4 L-18 24 L-6 24 L14 6Z" fill="${CORAL}" ${sk(w)}/>
    <circle cx="-8" cy="-1" r="2.6" fill="${AQUA}" ${sk(1.6)}/><circle cx="2" cy="-1" r="2.6" fill="${AQUA}" ${sk(1.6)}/><circle cx="12" cy="-1" r="2.6" fill="${AQUA}" ${sk(1.6)}/>
    <path d="M28 -6 Q38 -6 38 0" fill="none" ${sk(2)}/>
  </g>`;
}

/* 梅花 */
function ume(cx, cy, r, w = 2.5) {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * Math.PI / 180;
    s += `<circle cx="${(cx + Math.cos(a) * r * 1.05).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 1.05).toFixed(1)}" r="${r}" fill="${CORAL}" ${sk(w)}/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="${YELLOW}" ${sk(Math.max(1.6, w - 1))}/>`;
}

/* 楓葉（用 <use> 重複） */
const LEAF_DEFS = `<defs><symbol id="leaf" viewBox="0 0 24 24"><path d="M12 1 L14.5 7 L20 5 L18.5 11 L23 12.5 L18 16 L19 21 L13 19.5 L12 24 L11 19.5 L5 21 L6 16 L1 12.5 L5.5 11 L4 5 L9.5 7Z" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></symbol></defs>`;

/* ---------- 首頁大插圖 ---------- */
function heroArt() {
  const leaves = [
    [30, 10, CORAL, 'l1'], [92, 0, YELLOW, 'l2'], [150, 20, CORAL, 'l3'],
    [232, 4, YELLOW, 'l4'], [300, 16, CORAL, 'l5'], [356, 0, YELLOW, 'l6'], [262, 30, CORAL, 'l7']
  ].map(([x, y, c, k]) => `<use class="leaf ${k}" href="#leaf" x="${x}" y="${y}" width="21" height="21" fill="${c}"/>`).join('');
  return `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" role="img" aria-label="京都晚秋插圖：五重塔、楓樹、鳥居與電車" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="250" fill="${AQUA}"/>
    <circle cx="332" cy="54" r="21" fill="${YELLOW}" ${sk(3)}/>
    <g class="cloud c1"><path d="M30 78 q-12 0-12-11 q0-11 13-11 q4-13 20-10 q14-6 22 8 q16 0 16 12 q0 12-14 12Z" fill="${PAPER}" ${sk(3)}/></g>
    <g class="cloud c2"><path d="M250 46 q-10 0-10-9 q0-9 11-9 q4-10 16-8 q11-4 17 7 q13 0 13 10 q0 9-11 9Z" fill="${PAPER}" ${sk(3)}/></g>
    <path d="M-10 172 Q40 112 100 160 Q150 128 202 166 Q262 108 322 160 Q364 134 412 166 V200 H-10Z" fill="${GREEN}" ${sk(3)}/>
    <rect x="-5" y="190" width="410" height="70" fill="${PAPER}" ${sk(3)}/>
    <rect x="-5" y="192" width="410" height="14" fill="${YELLOW}"/>
    ${tree(62, 192, 1.0, 's1')}
    ${tree(356, 192, 0.8, 's2', YELLOW, CORAL)}
    ${pagoda(168, 190, 1)}
    ${torii(292, 192, 0.9)}
    <path d="M-5 252 H405" ${sk(3)}/>
    <path d="M-5 248 H405" ${sk(3)}/>
    <g class="train">${trainArt(120, 212, 1)}</g>
    ${leaves}
  </svg>`;
}

/* ---------- 每日小插圖 ---------- */
function dayArt(key) {
  const bg = (c) => `<rect x="2" y="2" width="116" height="76" rx="18" fill="${c}" ${sk(3)}/>`;
  const inner = {
    pagoda: () => bg(AQUA) + `<g class="sway s1">${pagoda(60, 66, 0.4, 2.5)}</g>`,
    ume: () => bg(YELLOW) +
      `<path d="M14 66 Q42 50 60 40 Q84 28 104 14" fill="none" ${sk(4)}/><path d="M60 40 Q70 52 90 54" fill="none" ${sk(3)}/>` +
      ume(34, 44, 7) + ume(64, 34, 8) + ume(94, 22, 7) + ume(88, 54, 6),
    torii: () => bg(GREEN) + torii(60, 70, 0.9, 2.5) + `<path d="M10 70 H110" ${sk(2.5)}/>`,
    train: () => bg(AQUA) + `<path d="M8 66 H112" ${sk(3)}/><g class="train">${trainArt(14, 30, 0.62, 2.5)}</g>` +
      `<use href="#leaf" x="18" y="8" width="12" height="12" fill="${CORAL}"/><use href="#leaf" x="82" y="6" width="12" height="12" fill="${YELLOW}"/>`,
    kinkaku: () => bg(AQUA) +
      `<path d="M10 64 Q35 58 60 64 T110 64" fill="none" ${sk(2.5)}/><path d="M14 71 Q38 66 62 71 T108 71" fill="none" ${sk(2.5)}/>` +
      `<rect x="34" y="44" width="52" height="16" fill="${YELLOW}" ${sk(2.5)}/><rect x="40" y="30" width="40" height="14" fill="${YELLOW}" ${sk(2.5)}/><rect x="46" y="18" width="28" height="12" fill="${YELLOW}" ${sk(2.5)}/>` +
      `<path d="M28 44 H92 L86 40 H34Z" fill="${INK}" ${sk(2)}/><path d="M34 30 H86 L80 26 H40Z" fill="${INK}" ${sk(2)}/><path d="M40 18 H80 L72 12 H48Z" fill="${INK}" ${sk(2)}/>` +
      `<circle cx="60" cy="8" r="3.4" fill="${CORAL}" ${sk(2)}/>`,
    plane: () => bg(CORAL) + `<g class="train">${planeArt(60, 40, 0.9, 2.5)}</g>` +
      `<path d="M10 62 H34 M86 62 H110" ${sk(2.5)}/>`
  };
  return `<svg viewBox="0 0 120 80" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${inner[key]()}</svg>`;
}

/* ---------- 航班卡的小飛機 ---------- */
function planeIcon() {
  return `<svg viewBox="0 0 90 50" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g class="train">${planeArt(45, 26, 0.78, 3)}</g></svg>`;
}

/* ---------- 選單圖示（24px，線條） ---------- */
const ICONS = {
  home: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7"/><path d="M6 10v9.5h12V10"/><path d="M10 19.5v-5h4v5"/></svg>`,
  plan: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/></svg>`,
  stay: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 18V7M3.5 14h17v4M20.5 14v-2.5a3 3 0 0 0-3-3H11v5.5"/><circle cx="7.3" cy="10.6" r="1.8"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3.5"/><path d="M9 8V6a3 3 0 0 1 6 0v2M4 13h16"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s6.5-5.6 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>`,
  chev: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`
};
