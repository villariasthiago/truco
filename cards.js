// ===== Mazo español dibujado en SVG (40 cartas) =====
const Cards = (() => {
  const INK = '#2b2118', SKIN = '#f1c9a0', HAIR = '#4a2b14';
  const SUIT = {
    oro:    { m: '#e0a81c', a: '#8a5a00', tint: '#fbefc4', horse: '#8a5a2b', horse2: '#6e4421', hose: '#8a2a1f' },
    copa:   { m: '#c2362b', a: '#e8b84a', tint: '#f8d9d3', horse: '#f1eee6', horse2: '#cfc9bb', hose: '#6b2a5a' },
    espada: { m: '#3f6fb5', a: '#d9e4f2', tint: '#d7e4f4', horse: '#3a3a42', horse2: '#222228', hose: '#2a3d66' },
    basto:  { m: '#4f8a26', a: '#7a4a1d', tint: '#dcebc2', horse: '#a1562b', horse2: '#82411f', hose: '#5a3a16' },
  };
  const FRAME = { oro: '#8a5a00', copa: '#a82217', espada: '#2f4f7f', basto: '#3a5f14' };
  const GAPS = { oro: 0, copa: 1, espada: 2, basto: 3 };
  const TALL = { oro: 1, copa: 1, espada: 1.18, basto: 1.18 };

  const DEFS = `<defs>
    <linearGradient id="gPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f1e7cf"/></linearGradient>
    <radialGradient id="gOro" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fff0a0"/><stop offset=".55" stop-color="#f0b72a"/><stop offset="1" stop-color="#c88a0c"/></radialGradient>
    <linearGradient id="gCopa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ec6a54"/><stop offset=".5" stop-color="#c2362b"/><stop offset="1" stop-color="#8f1d14"/></linearGradient>
    <linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe68e"/><stop offset="1" stop-color="#c58a10"/></linearGradient>
    <linearGradient id="gSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1f6fb"/><stop offset=".5" stop-color="#a9bccf"/><stop offset="1" stop-color="#6f869d"/></linearGradient>
    <linearGradient id="gWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8944a"/><stop offset=".5" stop-color="#9a6528"/><stop offset="1" stop-color="#63401a"/></linearGradient>
    <linearGradient id="gClub" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a3d24a"/><stop offset=".55" stop-color="#5b8f27"/><stop offset="1" stop-color="#3d6a17"/></linearGradient>
    <pattern id="gBack" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#26205e"/><rect width="4.5" height="9" fill="#3a2f8a"/></pattern>
  </defs>`;

  // ---- Palos (caja 100x100, centrado en 50,50) ----
  let petals = '';
  for (let i = 0; i < 8; i++) petals += `<ellipse cx="50" cy="32" rx="5.5" ry="11" fill="#f7cf55" stroke="#7a4e00" stroke-width="1.6" transform="rotate(${i * 45} 50 50)"/>`;
  const PIP = {
    oro: `<circle cx="50" cy="50" r="46" fill="url(#gOro)" stroke="#6e4600" stroke-width="3.5"/>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#fff6bf" stroke-width="2.4" stroke-dasharray="0.1 5.1" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="33" fill="none" stroke="#7a4e00" stroke-width="2"/>
      ${petals}
      <circle cx="50" cy="50" r="10" fill="#d99a14" stroke="#6e4600" stroke-width="2"/><circle cx="47" cy="47" r="3" fill="#fff0a0"/>`,
    copa: `<ellipse cx="50" cy="94" rx="24" ry="5.5" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.4"/>
      <path d="M43 64 H57 L55 84 H45 Z" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="50" cy="73" rx="10" ry="5" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.2"/>
      <path d="M10 16 H90 C90 50 74 66 50 66 C26 66 10 50 10 16 Z" fill="url(#gCopa)" stroke="#6b130c" stroke-width="3" stroke-linejoin="round"/>
      <path d="M17 36 Q50 48 83 36" fill="none" stroke="#f3c64f" stroke-width="3"/>
      <path d="M18 22 Q20 46 36 56" fill="none" stroke="#ffb7a8" stroke-width="3.2" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="50" cy="16" rx="40" ry="8" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.6"/>
      <ellipse cx="50" cy="16" rx="34" ry="5" fill="#6a160e"/>`,
    espada: `<path d="M50 0 L61 14 L61 62 L39 62 L39 14 Z" fill="url(#gSteel)" stroke="#2f3f52" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M50 5 V60" stroke="#ffffff" stroke-opacity=".85" stroke-width="2"/>
      <path d="M53 8 V60" stroke="#2f3f52" stroke-opacity=".35" stroke-width="1.2"/>
      <path d="M12 64 Q26 55 50 66 Q74 55 88 64 Q80 78 50 73 Q20 78 12 64 Z" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="45" y="72" width="10" height="19" rx="2" fill="#7a4a1d" stroke="#3b210a" stroke-width="2"/>
      <path d="M45 77 H55 M45 82 H55 M45 87 H55" stroke="#d1a366" stroke-width="1.4"/>
      <circle cx="50" cy="94" r="6.4" fill="url(#gGold)" stroke="#6e4600" stroke-width="2.4"/>`,
    basto: `<path d="M45 99 L43 72 C41 60 36 52 34 42 C31 28 33 13 39 7 C43 2 57 2 61 7 C67 13 69 28 66 42 C64 52 59 60 57 72 L55 99 Z" fill="url(#gClub)" stroke="#1f3d0c" stroke-width="3" stroke-linejoin="round"/>
      <path d="M39 12 C36 24 38 38 42 52" fill="none" stroke="#d6f08a" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <path d="M37 20 L45 22 M55 30 L63 28 M36 48 L44 50 M55 60 L61 58 M45 78 L51 79" fill="none" stroke="#1f3d0c" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="66" cy="45" rx="6" ry="4.6" transform="rotate(-25 66 45)" fill="#b7d86a" stroke="#1f3d0c" stroke-width="2.2"/><ellipse cx="66" cy="45" rx="2.6" ry="1.8" transform="rotate(-25 66 45)" fill="#6f9a2c"/>
      <ellipse cx="35" cy="64" rx="6" ry="4.6" transform="rotate(25 35 64)" fill="#b7d86a" stroke="#1f3d0c" stroke-width="2.2"/><ellipse cx="35" cy="64" rx="2.6" ry="1.8" transform="rotate(25 35 64)" fill="#6f9a2c"/>
      <path d="M68 38 Q80 24 94 24 Q88 40 70 42 Z" fill="#8fd13c" stroke="#1f3d0c" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M70 39 Q82 32 92 26" fill="none" stroke="#1f3d0c" stroke-width="1.2"/>
      <path d="M33 58 Q20 46 6 48 Q12 64 31 62 Z" fill="#8fd13c" stroke="#1f3d0c" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M31 59 Q19 54 8 50" fill="none" stroke="#1f3d0c" stroke-width="1.2"/>
      <path d="M44 92 H56" stroke="#1f3d0c" stroke-width="2.4"/>`,
  };
  const at = (s, x, y, size, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${size / 100}) translate(-50 -50)">${PIP[s]}</g>`;

  const LAYOUT = {
    1: [[50, 75, 64]],
    2: [[50, 46, 34], [50, 104, 34]],
    3: [[50, 38, 30], [50, 75, 30], [50, 112, 30]],
    4: [[33, 48, 30], [67, 48, 30], [33, 102, 30], [67, 102, 30]],
    5: [[33, 46, 28], [67, 46, 28], [50, 75, 28], [33, 104, 28], [67, 104, 28]],
    6: [[33, 42, 28], [67, 42, 28], [33, 75, 28], [67, 75, 28], [33, 108, 28], [67, 108, 28]],
    7: [[33, 40, 27], [67, 40, 27], [50, 57, 27], [33, 78, 27], [67, 78, 27], [33, 114, 27], [67, 114, 27]],
    8: [[25, 38, 22], [50, 38, 22], [75, 38, 22], [37, 75, 22], [63, 75, 22], [25, 112, 22], [50, 112, 22], [75, 112, 22]],
    9: [[25, 38, 22], [50, 38, 22], [75, 38, 22], [25, 75, 22], [50, 75, 22], [75, 75, 22], [25, 112, 22], [50, 112, 22], [75, 112, 22]],
  };

  // ---- Figuras ----
  const limb = (d, col, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const face = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SKIN}" stroke="${INK}" stroke-width="1.4"/><circle cx="${cx - r * .37}" cy="${cy + 1}" r="1" fill="${INK}"/><circle cx="${cx + r * .37}" cy="${cy + 1}" r="1" fill="${INK}"/><path d="M${cx - 2.4} ${cy + r * .55} Q${cx} ${cy + r * .8} ${cx + 2.4} ${cy + r * .55}" fill="none" stroke="${INK}" stroke-width="1"/>`;

  function sota(s) {
    const c = SUIT[s];
    return `<ellipse cx="36" cy="89" rx="22" ry="2.6" fill="#0003"/>
      ${limb('M29 62 V83', c.hose, 6)}${limb('M43 62 V83', c.hose, 6)}
      <ellipse cx="29" cy="86" rx="7" ry="3.2" fill="#3b210a" stroke="${INK}" stroke-width="1.2"/><ellipse cx="44" cy="86" rx="7" ry="3.2" fill="#3b210a" stroke="${INK}" stroke-width="1.2"/>
      ${limb('M23 40 L16 53 L25 57', c.m, 6)}
      <path d="M22 36 Q36 30 50 36 L55 68 Q36 73 17 68 Z" fill="${c.m}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M25 38 Q36 33 47 38" fill="none" stroke="${c.a}" stroke-width="2"/>
      <rect x="18.5" y="52" width="35" height="4.5" fill="${c.a}" stroke="${INK}" stroke-width="1"/>
      <rect x="33" y="51" width="6" height="6.5" rx="1" fill="#ffd24a" stroke="${INK}" stroke-width="1"/>
      ${at(s, 58, 29, 28)}
      ${limb('M49 40 L55 46 L59 39', c.m, 6)}
      <circle cx="60" cy="37" r="3.4" fill="${SKIN}" stroke="${INK}" stroke-width="1.2"/>
      <rect x="33" y="29" width="6" height="7" fill="${SKIN}" stroke="${INK}" stroke-width="1"/>
      ${face(36, 23, 8.5)}
      <path d="M27.5 22 Q28 13.5 36 13.5 Q44 13.5 44.5 22 Q41 17.5 36 17.5 Q31 17.5 27.5 22 Z" fill="${HAIR}"/>
      <ellipse cx="36" cy="14" rx="12" ry="4.5" fill="${c.m}" stroke="${INK}" stroke-width="1.4"/>
      <path d="M43 12 Q54 3 57 11 Q50 9 46 15 Z" fill="${c.a}" stroke="${INK}" stroke-width="1"/>`;
  }

  function caballo(s) {
    const c = SUIT[s], H = c.horse, H2 = c.horse2;
    const dark = s === 'copa' ? '#a9a395' : '#1d1410';
    const farLegs = `${limb('M16 58 L13 72 L15 85', H2, 5)}${limb('M48 58 L50 72 L53 85', H2, 5)}`;
    const nearLegs = `${limb('M23 58 L25 72 L22 85', H, 5)}${limb('M52 57 L58 65 L56 73', H, 5)}`;
    const hooves = ['15,86', '53,86', '22,86', '56,74.5'].map(p => { const [x, y] = p.split(','); return `<ellipse cx="${x}" cy="${y}" rx="3.2" ry="2" fill="#2a1a0e" stroke="${INK}" stroke-width=".9"/>`; }).join('');
    return `<ellipse cx="32" cy="89" rx="28" ry="2.6" fill="#0003"/>
      ${farLegs}
      <path d="M7 48 C-1 52 1 66 7 75 C5 64 9 58 11 54 Z" fill="${dark}" stroke="${INK}" stroke-width="1.2"/>
      <path d="M6 56 C4 48 10 43 20 43 L38 44 C44 44 47 42 49 38 L53 30 C54 26 57 24 60 24 L61 19 L64 24 C67 25 69 28 69 32 C70 36 69 39 66 40 C63 41 61 39 60 37 C58 40 56 44 54 48 C53 54 51 59 47 61 L16 61 C10 61 7 60 6 56 Z" fill="${H}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      ${nearLegs}${hooves}
      <path d="M49 38 C47 30 52 24 58 22 L60 26 C56 28 54 32 53 38 Z" fill="${dark}" stroke="${INK}" stroke-width="1"/>
      <circle cx="63" cy="29" r="1.3" fill="${INK}"/><circle cx="68" cy="35" r=".9" fill="${INK}"/>
      <path d="M67 34 L61 26" stroke="#c2362b" stroke-width="1.4" fill="none"/>
      <path d="M20 43 L38 44 L38 55 L20 54 Z" fill="${c.a}" stroke="${INK}" stroke-width="1.3"/>
      <path d="M22 27 C12 29 9 41 11 47 L22 45 Z" fill="${c.a}" stroke="${INK}" stroke-width="1.2"/>
      ${limb('M29 45 L37 55 L35 62', c.hose, 5)}<ellipse cx="35.5" cy="63.5" rx="4" ry="2.6" fill="#3b210a" stroke="${INK}" stroke-width="1"/>
      <path d="M21 27 Q28 22 35 27 L35 46 L21 46 Z" fill="${c.m}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <rect x="21" y="38" width="14" height="3.4" fill="${c.a}" stroke="${INK}" stroke-width=".9"/>
      ${at(s, 47, 16, 26)}
      ${limb('M33 29 L39 34 L43 30', c.m, 5)}<circle cx="44" cy="29" r="3" fill="${SKIN}" stroke="${INK}" stroke-width="1.1"/>
      ${face(28, 18, 6.3)}
      <path d="M21 17 Q21.5 8 28 8 Q34.5 8 35 17 Q31 13 28 13 Q25 13 21 17 Z" fill="${c.m}" stroke="${INK}" stroke-width="1.3"/>
      <path d="M31 9 Q42 1 44 8 Q37 7 34 12 Z" fill="#e5484d" stroke="${INK}" stroke-width=".9"/>`;
  }

  function rey(s) {
    const c = SUIT[s];
    let ermine = '';
    [[24, 45], [30, 48], [36, 49], [42, 48], [48, 45]].forEach(([x, y]) => { ermine += `<path d="M${x - 1.5} ${y} l1.5 3 l1.5 -3" fill="none" stroke="${INK}" stroke-width="1.1"/>`; });
    return `<path d="M8 92 V32 Q8 10 36 10 Q64 10 64 32 V92 Z" fill="${c.a}" opacity=".38" stroke="${INK}" stroke-width="1"/>
      <path d="M19 45 Q36 38 53 45 L61 91 L11 91 Z" fill="${c.m}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M36 52 V91" stroke="${c.a}" stroke-width="2.4" stroke-dasharray="3 2.5"/>
      <path d="M14 82 H58" stroke="${c.a}" stroke-width="2"/>
      ${limb('M22 47 L23 59 L31 57', c.m, 6)}<circle cx="32" cy="56.5" r="3.3" fill="${SKIN}" stroke="${INK}" stroke-width="1.1"/>
      ${at(s, 57, 30, 27)}
      ${limb('M50 47 L56 52 L57 44', c.m, 6)}<circle cx="57.5" cy="43" r="3.3" fill="${SKIN}" stroke="${INK}" stroke-width="1.1"/>
      <path d="M18 45 Q36 54 54 45 Q52 38 36 37 Q20 38 18 45 Z" fill="#faf5e8" stroke="${INK}" stroke-width="1.2"/>${ermine}
      <rect x="32.5" y="33" width="7" height="6" fill="${SKIN}" stroke="${INK}" stroke-width="1"/>
      <circle cx="36" cy="29" r="9" fill="${SKIN}" stroke="${INK}" stroke-width="1.4"/>
      <path d="M27 31 Q28 46 36 46 Q44 46 45 31 Q41 39 36 39 Q31 39 27 31 Z" fill="#7a5a3a" stroke="${INK}" stroke-width="1.1"/>
      <path d="M31 34 Q36 31.5 41 34" fill="none" stroke="#4d3520" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="32.7" cy="27.5" r="1" fill="${INK}"/><circle cx="39.3" cy="27.5" r="1" fill="${INK}"/>
      <path d="M26 22 L26 11 L31 17 L36 8 L41 17 L46 11 L46 22 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="26" cy="10" r="2" fill="#e5484d" stroke="${INK}" stroke-width=".8"/><circle cx="36" cy="7" r="2" fill="#4aa3ff" stroke="${INK}" stroke-width=".8"/><circle cx="46" cy="10" r="2" fill="#e5484d" stroke="${INK}" stroke-width=".8"/>`;
  }

  function indexMark(n, s, fc) {
    return `<text x="12" y="25" font-family="Georgia,'Times New Roman',serif" font-size="19" font-weight="700" fill="${fc}">${n}</text>`;
  }

  function frameRects(s, fc) {
    const g = GAPS[s];
    const gaps = [];
    for (let i = 1; i <= g; i++) gaps.push(6 + 88 * i / (g + 1));
    const seg = y => {
      let out = '', x = 12;
      for (const p of gaps) { out += `M${x} ${y} H${p - 4.5} `; x = p + 4.5; }
      return out + `M${x} ${y} H88 `;
    };
    const d = `M6 12 V138 M94 12 V138 M6 12 Q6 6 12 6 M88 6 Q94 6 94 12 M94 138 Q94 144 88 144 M12 144 Q6 144 6 138 ` + seg(6) + seg(144);
    return `<path d="${d}" fill="none" stroke="${fc}" stroke-width="1.7" stroke-linecap="butt"/>`;
  }

  function card(n, s) {
    const c = SUIT[s], fc = FRAME[s];
    let body = '';
    if (n <= 9) {
      const k = TALL[s];
      body = LAYOUT[n].map(([x, y, z]) => at(s, x, y, n === 1 ? z * (s === 'oro' || s === 'copa' ? 1 : 1.12) : z * (n >= 6 ? Math.min(k, 1.02) : k))).join('');
    } else {
      const fig = n === 10 ? sota(s) : n === 11 ? caballo(s) : rey(s);
      const nm = n === 10 ? 'SOTA' : n === 11 ? 'CABALLO' : 'REY';
      body = `<rect x="15" y="29" width="70" height="94" rx="4" fill="${c.tint}" stroke="${fc}" stroke-width="1.2"/>
        <svg x="14" y="29" width="72" height="94" viewBox="0 0 72 94" overflow="hidden">${fig}</svg>
        <text x="50" y="136" text-anchor="middle" font-family="Georgia,serif" font-size="7" font-weight="700" fill="${fc}" letter-spacing="1">${nm}</text>`;
    }
    const idx = indexMark(n, s, fc);
    return `<symbol id="k-${n}-${s}" viewBox="0 0 100 150">
      <rect x="1" y="1" width="98" height="148" rx="9" fill="url(#gPaper)" stroke="#cfc4a8" stroke-width="2"/>
      ${frameRects(s, fc)}
      ${body}
      ${idx}<g transform="rotate(180 50 75)">${idx}</g>
    </symbol>`;
  }

  function joker() {
    const bells = [[22, 30, '#4aa3ff'], [50, 20, '#e5484d'], [78, 30, '#f0b72a']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffd24a" stroke="#6e4600" stroke-width="1.6"/>`).join('');
    return `<symbol id="k-0-comodin" viewBox="0 0 100 150">
      <rect x="1" y="1" width="98" height="148" rx="9" fill="url(#gPaper)" stroke="#cfc4a8" stroke-width="2"/>
      <rect x="6" y="6" width="88" height="138" rx="6" fill="none" stroke="#6b2a5a" stroke-width="1.7"/>
      <path d="M22 62 Q18 40 22 30 Q34 44 42 58 Z" fill="#4aa3ff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M40 58 Q40 38 50 20 Q60 38 60 58 Z" fill="#e5484d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M58 58 Q66 44 78 30 Q82 40 78 62 Z" fill="#f0b72a" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="20" y="58" width="60" height="9" rx="3" fill="#6b2a5a" stroke="${INK}" stroke-width="1.6"/>
      ${bells}
      <circle cx="50" cy="82" r="17" fill="${SKIN}" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="43" cy="79" r="2" fill="${INK}"/><circle cx="57" cy="79" r="2" fill="${INK}"/>
      <path d="M42 89 Q50 97 58 89" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="37" cy="86" r="3" fill="#e8806b" opacity=".6"/><circle cx="63" cy="86" r="3" fill="#e8806b" opacity=".6"/>
      <path d="M26 106 L36 98 L44 106 L50 98 L56 106 L64 98 L74 106 L66 118 L34 118 Z" fill="#e5484d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M34 118 L40 108 L46 118 L52 108 L58 118 L64 108 L66 118" fill="#4aa3ff" stroke="${INK}" stroke-width="1.2"/>
      <text x="50" y="136" text-anchor="middle" font-family="Georgia,serif" font-size="8.5" font-weight="700" fill="#6b2a5a" letter-spacing="1">COMODÍN</text>
      <text x="12" y="25" font-family="Georgia,serif" font-size="17" font-weight="700" fill="#6b2a5a">★</text>
      <g transform="rotate(180 50 75)"><text x="12" y="25" font-family="Georgia,serif" font-size="17" font-weight="700" fill="#6b2a5a">★</text></g>
    </symbol>`;
  }

  function back() {
    return `<symbol id="k-back" viewBox="0 0 100 150">
      <rect x="1" y="1" width="98" height="148" rx="9" fill="#f4efe2" stroke="#cfc4a8" stroke-width="2"/>
      <rect x="7" y="7" width="86" height="136" rx="6" fill="url(#gBack)"/>
      <rect x="7" y="7" width="86" height="136" rx="6" fill="none" stroke="#f4efe2" stroke-width="1.5"/>
      <circle cx="50" cy="75" r="19" fill="#f4efe2"/><circle cx="50" cy="75" r="15" fill="none" stroke="#3a2f8a" stroke-width="1.6"/>
      <text x="50" y="83" text-anchor="middle" font-size="22" font-weight="900" fill="#3a2f8a" font-family="Georgia,serif">T</text>
    </symbol>`;
  }

  function sheet() {
    let out = DEFS + back();
    for (const s of ['oro', 'copa', 'espada', 'basto'])
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) out += card(n, s);
    return out + joker();
  }
  const svg = c => `<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><use href="#k-${c.n}-${c.s}" width="100" height="150"/></svg>`;
  const backSvg = () => `<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><use href="#k-back" width="100" height="150"/></svg>`;
  return { sheet, svg, backSvg };
})();
if (typeof module !== 'undefined') module.exports = Cards;
