/* Leuthen — the troops. Every man, horse and gun is drawn where he stands: three ranks of foot, squadrons two deep,
   columns that trail along the road they have marched, routs that scatter. From far off the ranks thin to rows of
   dots; close in, each man is a figure in his regiment's coat. Nothing here changes the battle. */
(function () {
  'use strict';
  const L = globalThis.LEU, T = L.T, Sim = L.Sim, SCN = L.SCN, DT = Sim.DT;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = t => t * t * (3 - 2 * t);
  const INFO = {}; for (const d of SCN.P.concat(SCN.A)) INFO[d.id] = d;
  const h1 = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  const strHash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };

  /* ---------- who wears what, December 1757 ---------- */
  const BAY = ['#5b3a20', '#6f4423', '#3d2616', '#7d4a25'], DARK = ['#1d1916', '#2a1d14', '#3a2415', '#241a12'];
  const LOOKS = {
    pruInf: { coat: '#27457f', dark: '#121d3a', face: '#b3262d', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', flag: 'pru' },
    pruGren: { coat: '#27457f', dark: '#121d3a', face: '#b3262d', hat: 'mitre', hatC: '#cda845', bag: '#b3262d', flag: 'pru' },
    pruGuard: { coat: '#213c76', dark: '#101a36', face: '#d5d8de', hat: 'mitre', hatC: '#dfe2e6', bag: '#b3262d', flag: 'pru' },
    pruCuir: { coat: '#e2d4a6', dark: '#6b5f3c', face: '#b3262d', hat: 'tri', hatC: '#15151a', trim: '#15151a', cuirass: '#1b1b20', horses: DARK, cloth: '#b3262d', flag: 'pru' },
    pruDrag: { coat: '#8cb8e6', dark: '#3b5d84', face: '#b3262d', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', horses: BAY, cloth: '#8cb8e6', flag: 'pru' },
    pruBayr: { coat: '#8cb8e6', dark: '#3b5d84', face: '#b3262d', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', horses: BAY, cloth: '#e9e6da', flag: 'pru' },
    pruHusRed: { coat: '#b3202a', dark: '#58101a', face: '#e9e6da', pelisse: '#1f4b8f', hat: 'busby', hatC: '#4a3222', bag: '#b3202a', horses: BAY, cloth: '#1f4b8f', flag: 'pru' },
    pruHusBrown: { coat: '#6e4a2c', dark: '#35220f', face: '#d6b23c', pelisse: '#6e4a2c', hat: 'busby', hatC: '#231b15', bag: '#d6b23c', horses: BAY, cloth: '#6e4a2c', flag: 'pru' },
    pruHusMix: { coat: '#2f6b4a', dark: '#153422', face: '#b3262d', pelisse: '#b3262d', hat: 'busby', hatC: '#231b15', bag: '#b3262d', horses: BAY, cloth: '#2f6b4a', flag: 'pru' },
    pruArt: { coat: '#22386b', dark: '#101a36', face: '#22386b', hat: 'tri', hatC: '#15151a', trim: '#15151a', gun: '#5f84b0', gunDark: '#33506f', flag: 'pru' },
    king: { coat: '#22386b', dark: '#101a36', face: '#b3262d', hat: 'tri', hatC: '#15151a', trim: '#f4f2ea', horses: ['#c9c6be', '#6f4423', '#3d2616', '#1d1916'], cloth: '#b3262d', flag: 'pru' },
    ausInf: { coat: '#f4f0e2', dark: '#6f685a', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', flag: 'aus' },
    ausInfRed: { coat: '#f4f0e2', dark: '#6f685a', face: '#8f1d1d', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', flag: 'aus' },
    ausGren: { coat: '#f4f0e2', dark: '#6f685a', face: '#c02a2a', hat: 'bear', hatC: '#3a2a1e', bag: '#c02a2a', flag: 'aus' },
    ausCuir: { coat: '#f4f0e2', dark: '#6f685a', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#15151a', cuirass: '#1b1b20', horses: DARK, cloth: '#c02a2a', flag: 'aus' },
    ausDrag: { coat: '#b8322c', dark: '#5c1612', face: '#15151a', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', horses: BAY, cloth: '#b8322c', flag: 'aus' },
    bavInf: { mark: 1, coat: '#6c9bd6', dark: '#33527c', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', flag: 'bav' },
    wurInf: { mark: 1, coat: '#3a5ca6', dark: '#14244a', face: '#e6c23c', hat: 'tri', hatC: '#15151a', trim: '#d8b53c', flag: 'wur' },
    hunInf: { coat: '#f4f0e2', dark: '#6f685a', face: '#d8a53c', hat: 'tri', hatC: '#15151a', trim: '#d8b53c', flag: 'aus' },
    saxon: { coat: '#c4443c', dark: '#621e1a', face: '#2e7d4f', hat: 'tri', hatC: '#15151a', trim: '#e9e6da', horses: BAY, cloth: '#2e7d4f', flag: 'aus' },
    ausArt: { coat: '#8b6d4a', dark: '#46351f', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#15151a', gun: '#c9a030', gunDark: '#7d6218', flag: 'aus' },
    pruArtH: { coat: '#22386b', dark: '#101a36', face: '#22386b', hat: 'tri', hatC: '#15151a', trim: '#15151a', horses: BAY, cloth: '#3a2c1c' },
    ausArtH: { coat: '#8b6d4a', dark: '#46351f', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#15151a', horses: BAY, cloth: '#3a2c1c' },
    ausStaff: { coat: '#f4f0e2', dark: '#6f685a', face: '#c02a2a', hat: 'tri', hatC: '#15151a', trim: '#d6b84a', horses: ['#6f4423', '#3d2616', '#1d1916', '#8a4b22'], cloth: '#c02a2a', flag: 'aus' }
  };
  const lookOf = u => LOOKS[INFO[u.id].look] || (u.side === 'P' ? LOOKS.pruInf : LOOKS.ausInf);
  const ESCORT = { P: LOOKS.pruHusRed, A: LOOKS.ausCuir };

  /* ---------- figures, painted once per size ---------- */
  function el(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
  function ln(g, col, w, x0, y0, x1, y1) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  const SKIN = '#dcb69a', HAIR = '#3a2c22';
  /* Figures stand up out of the map like lead soldiers seen from the south. Origin at the feet; y runs up the picture as negative.
     dir: 0 facing you (south) · 1 back to you (north) · 2 side-on, facing east (mirrored for west) */
  function hat(g, lk, dir, gold, hy) {
    g.save(); g.translate(0, hy);
    if (lk.hat === 'tri') {
      g.fillStyle = lk.hatC; g.beginPath();
      if (dir === 2) { g.moveTo(-0.2, 0.06); g.quadraticCurveTo(0, -0.22, 0.31, 0.05); g.quadraticCurveTo(0.05, 0, -0.2, 0.06); }
      else { g.moveTo(-0.27, 0.06); g.quadraticCurveTo(0, -0.24, 0.27, 0.06); g.quadraticCurveTo(0, -0.03, -0.27, 0.06); }
      g.fill(); g.strokeStyle = gold ? '#d6b84a' : lk.trim; g.lineWidth = 0.032; g.stroke();
    } else if (lk.hat === 'mitre') {
      g.fillStyle = dir === 1 ? lk.bag : lk.hatC; g.beginPath();
      if (dir === 2) { g.moveTo(-0.13, 0.06); g.lineTo(0.08, -0.44); g.lineTo(0.15, 0.06); } else { g.moveTo(-0.15, 0.06); g.quadraticCurveTo(-0.11, -0.3, 0, -0.46); g.quadraticCurveTo(0.11, -0.3, 0.15, 0.06); }
      g.closePath(); g.fill(); g.strokeStyle = dir === 0 ? 'rgba(0,0,0,.35)' : lk.hatC; g.lineWidth = 0.035; g.stroke();
      if (dir === 2) { g.fillStyle = lk.bag; g.beginPath(); g.moveTo(-0.13, 0.06); g.lineTo(0.06, -0.4); g.lineTo(-0.02, 0.06); g.fill(); }
    } else if (lk.hat === 'bear') {
      g.fillStyle = lk.hatC; el(g, 0, -0.15, 0.17, 0.25); if (dir === 0) { g.fillStyle = '#cda845'; el(g, 0, -0.02, 0.07, 0.07); } else { g.fillStyle = lk.bag; el(g, dir === 2 ? -0.1 : 0, -0.3, 0.07, 0.09); }
    } else {
      g.fillStyle = lk.hatC; el(g, 0, -0.09, 0.16, 0.17); g.fillStyle = lk.bag; el(g, dir === 2 ? -0.13 : 0.13, -0.12, 0.06, 0.13);
    }
    g.restore();
  }
  /* A foot soldier. role: 0,1 private (left or right foot forward) · 2 sergeant · 3 officer or gunner · 4 drummer · 5 ensign · 6 fallen */
  function paintInf(g, lk, role, dir) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pale = lk.coat === '#f4f0e2', belt = pale ? '#c9c1ae' : '#f1eee4', small = '#ebe6d6';
    if (role === 6) {                    // lying where he fell
      g.fillStyle = 'rgba(18,24,48,.22)'; el(g, 0.04, -0.02, 0.62, 0.17);
      ln(g, '#22201e', 0.13, 0.25, -0.14, 0.72, -0.1); ln(g, small, 0.13, 0.12, -0.15, 0.36, -0.13);
      g.fillStyle = lk.coat; g.beginPath(); g.roundRect(-0.42, -0.28, 0.6, 0.27, 0.1); g.fill(); g.strokeStyle = lk.dark; g.lineWidth = 0.035; g.stroke();
      g.fillStyle = SKIN; el(g, -0.54, -0.16, 0.11, 0.11); g.fillStyle = lk.hatC; el(g, -0.5, 0.12, 0.14, 0.07); ln(g, '#5a4028', 0.05, -0.2, 0.2, 0.6, 0.12);
      return;
    }
    g.fillStyle = 'rgba(18,24,48,.3)'; el(g, 0.1, 0.02, 0.3, 0.1);
    const stepv = role === 1 ? 1 : 0, w = dir === 2 ? 0.3 : 0.44;
    // legs: breeches above, black winter gaiters below
    const leg = (x0, x1, lift) => { ln(g, small, 0.13, x0, -0.52, (x0 + x1) / 2, -0.3); ln(g, '#201d1b', 0.13, (x0 + x1) / 2, -0.3, x1, -0.04 - lift); };
    if (dir === 2) { leg(0, role <= 1 ? (stepv ? 0.16 : -0.14) : 0.03, 0); leg(0, role <= 1 ? (stepv ? -0.14 : 0.16) : -0.03, 0); }
    else { leg(-0.1, -0.1, role <= 1 && stepv ? 0.09 : 0); leg(0.1, 0.1, role <= 1 && !stepv ? 0.09 : 0); }
    // the musket goes up from the left shoulder
    const mx = dir === 0 ? 0.2 : dir === 1 ? -0.2 : -0.05;
    if (role <= 1 && dir !== 0) { ln(g, '#5a4028', 0.055, mx, -0.62, mx + 0.03, -1.5); ln(g, '#d7dade', 0.03, mx + 0.03, -1.5, mx + 0.04, -1.84); }
    if (role === 5) ln(g, '#5a4028', 0.06, dir === 2 ? 0.12 : 0.24, -0.4, dir === 2 ? 0.12 : 0.24, -1.5);
    // the coat
    g.fillStyle = lk.coat; g.beginPath(); g.moveTo(-w / 2, -1.02); g.lineTo(w / 2, -1.02); g.lineTo(w / 2 + 0.04, -0.44); g.lineTo(-w / 2 - 0.04, -0.44); g.closePath(); g.fill(); g.strokeStyle = lk.dark; g.lineWidth = 0.035; g.stroke();
    if (dir === 0) {
      g.fillStyle = small; g.fillRect(-0.05, -1.0, 0.1, 0.54); g.fillStyle = lk.face; g.fillRect(-0.14, -1.0, 0.08, 0.3); g.fillRect(0.06, -1.0, 0.08, 0.3);
      if (role !== 3) { ln(g, belt, 0.045, -0.19, -0.98, 0.17, -0.5); ln(g, belt, 0.045, 0.19, -0.98, -0.17, -0.5); }
      g.fillStyle = lk.face; el(g, -w / 2 - 0.03, -0.56, 0.05, 0.05); el(g, w / 2 + 0.03, -0.56, 0.05, 0.05);
    } else if (dir === 1) {
      if (role !== 3) { ln(g, belt, 0.045, -0.19, -0.98, 0.17, -0.52); ln(g, belt, 0.045, 0.19, -0.98, -0.17, -0.52); }
      if (role <= 2) { g.fillStyle = '#1d1a18'; g.fillRect(0.04, -0.66, 0.17, 0.14); }
      g.fillStyle = lk.face; g.beginPath(); g.moveTo(-w / 2 - 0.03, -0.45); g.lineTo(-w / 2 + 0.09, -0.45); g.lineTo(-w / 2 - 0.01, -0.6); g.fill(); g.beginPath(); g.moveTo(w / 2 + 0.03, -0.45); g.lineTo(w / 2 - 0.09, -0.45); g.lineTo(w / 2 + 0.01, -0.6); g.fill();
    } else {
      if (role !== 3) ln(g, belt, 0.045, -0.12, -0.98, 0.12, -0.55);
      if (role <= 2) { g.fillStyle = '#1d1a18'; g.fillRect(-0.2, -0.66, 0.12, 0.14); }
      ln(g, lk.coat, 0.1, 0.02, -0.95, 0.06, -0.6); g.fillStyle = lk.face; el(g, 0.06, -0.57, 0.055, 0.055);
      g.fillStyle = lk.face; g.beginPath(); g.moveTo(-w / 2 - 0.04, -0.45); g.lineTo(-w / 2 + 0.07, -0.45); g.lineTo(-w / 2 - 0.02, -0.6); g.fill();
    }
    if (role === 3) { ln(g, pale ? '#d6b84a' : '#cfd3d8', 0.06, -w / 2, -0.66, w / 2, -0.66); const sx2 = dir === 1 ? -0.28 : 0.28; ln(g, '#dfe2e6', 0.035, sx2, -0.62, sx2 + (dir === 1 ? -0.14 : 0.14), -1.3); }
    if (role === 2) { const px = dir === 1 ? -0.3 : 0.3; ln(g, '#6b5030', 0.05, px, -0.05, px, -1.85); ln(g, '#d7dade', 0.07, px, -1.85, px, -2.02); }
    if (role === 4) { const dx = dir === 0 ? -0.18 : dir === 1 ? 0.18 : 0.2; g.fillStyle = '#dccba2'; g.beginPath(); g.roundRect(dx - 0.14, -0.72, 0.28, 0.3, 0.04); g.fill(); g.strokeStyle = lk.face; g.lineWidth = 0.045; g.stroke(); }
    // head and hat
    if (dir === 1) { g.fillStyle = HAIR; el(g, 0, -1.12, 0.12, 0.13); if (lk.hat === 'tri') ln(g, '#1b1512', 0.05, 0, -1.02, 0, -0.84); }
    else { g.fillStyle = SKIN; el(g, dir === 2 ? 0.03 : 0, -1.12, 0.12, 0.13); if (dir === 2) { g.fillStyle = HAIR; el(g, -0.06, -1.12, 0.07, 0.11); } }
    hat(g, lk, dir, role === 3, -1.22);
    if (role <= 1 && dir === 0) { ln(g, '#5a4028', 0.055, mx, -0.62, mx + 0.03, -1.5); ln(g, '#d7dade', 0.03, mx + 0.03, -1.5, mx + 0.04, -1.84); }
  }
  /* A trooper. v: 0-3 at the walk (four horse colours) · 4-7 sword out · 8 leader on a grey · 9 standard-bearer · 10 draught horse */
  function paintCav(g, lk, v, dir) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const hc = v === 8 ? '#cfccc4' : v === 10 ? BAY[1] : lk.horses[v % lk.horses.length], charge = v >= 4 && v <= 7, sh = 'rgba(0,0,0,.4)';
    const legs = pts => { for (const q of pts) { ln(g, hc, 0.14, q[0], q[1], q[2], q[3]); ln(g, sh, 0.14, q[0], q[1], q[2], q[3]); } };
    if (dir === 2) {
      g.fillStyle = 'rgba(18,24,48,.3)'; el(g, 0.1, 0.04, 1.2, 0.2);
      legs(charge ? [[-0.7, -0.75, -1.2, -0.12], [-0.5, -0.75, -0.98, -0.05], [0.5, -0.75, 1.08, -0.22], [0.68, -0.75, 1.25, -0.34]] : [[-0.72, -0.75, -0.78, 0], [-0.5, -0.75, -0.42, 0], [0.45, -0.75, 0.4, 0], [0.68, -0.75, 0.76, 0]]);
      ln(g, '#15110e', 0.14, -0.9, -1.12, charge ? -1.45 : -1.2, charge ? -0.9 : -0.42);
      g.fillStyle = hc; el(g, -0.05, -0.96, 0.96, 0.37);
      g.beginPath(); g.moveTo(0.5, -1.24); g.lineTo(1.06, -1.8); g.lineTo(1.1, -1.94); g.lineTo(1.2, -1.8); g.lineTo(1.52, -1.6); g.lineTo(1.47, -1.43); g.lineTo(1.16, -1.42); g.lineTo(0.88, -0.82); g.closePath(); g.fill();
      ln(g, '#15110e', 0.09, 0.56, -1.3, 1.04, -1.78);
      if (v === 10) { ln(g, '#2a2019', 0.06, -0.8, -1.05, 0.7, -1.05); ln(g, '#2a2019', 0.06, 0.62, -1.3, 0.62, -0.7); return; }
      g.fillStyle = lk.cloth; g.beginPath(); g.roundRect(-0.52, -1.32, 0.76, 0.52, 0.1); g.fill();
      ln(g, '#17130f', 0.15, -0.02, -1.22, 0.1, -0.62);
      if (lk.pelisse) { g.fillStyle = lk.pelisse; g.beginPath(); g.roundRect(-0.38, -2.0, 0.22, 0.52, 0.07); g.fill(); }
      g.fillStyle = lk.coat; g.beginPath(); g.roundRect(-0.22, -2.02, 0.4, 0.84, 0.1); g.fill(); g.strokeStyle = lk.dark; g.lineWidth = 0.035; g.stroke();
      if (lk.cuirass) { g.fillStyle = lk.cuirass; g.beginPath(); g.roundRect(-0.03, -1.96, 0.2, 0.56, 0.07); g.fill(); }
      g.fillStyle = SKIN; el(g, 0.03, -2.13, 0.12, 0.13); g.fillStyle = HAIR; el(g, -0.06, -2.13, 0.07, 0.11); hat(g, lk, 2, v === 8, -2.23);
      if (charge) ln(g, '#e3e6ea', 0.045, 0.2, -1.62, 1.08, -2.18); else if (v === 9) ln(g, '#5a4028', 0.06, 0.2, -1.4, 0.2, -2.5); else ln(g, '#e3e6ea', 0.04, 0.2, -1.5, 0.27, -2.3);
      return;
    }
    g.fillStyle = 'rgba(18,24,48,.3)'; el(g, 0.06, 0.04, 0.52, 0.18);
    legs([[-0.19, -0.6, -0.19, 0], [0.19, -0.6, 0.19, 0]]);
    g.fillStyle = hc; el(g, 0, -0.96, 0.4, 0.5);
    if (dir === 1) ln(g, '#15110e', 0.15, 0, -1.25, 0.03, -0.36);
    else { g.beginPath(); g.roundRect(-0.14, -1.62, 0.28, 0.7, 0.11); g.fill(); g.fillStyle = sh; g.beginPath(); g.roundRect(-0.14, -1.62, 0.28, 0.7, 0.11); g.fill(); g.fillStyle = hc; g.beginPath(); g.roundRect(-0.11, -1.6, 0.22, 0.6, 0.09); g.fill(); if (v & 1) { g.fillStyle = '#e8e2d6'; g.fillRect(-0.03, -1.52, 0.06, 0.38); } ln(g, hc, 0.07, -0.1, -1.58, -0.13, -1.72); ln(g, hc, 0.07, 0.1, -1.58, 0.13, -1.72); }
    if (v === 10) return;
    g.fillStyle = lk.cloth; g.fillRect(-0.44, -1.28, 0.15, 0.42); g.fillRect(0.29, -1.28, 0.15, 0.42);
    ln(g, '#17130f', 0.14, -0.38, -1.25, -0.4, -0.72); ln(g, '#17130f', 0.14, 0.38, -1.25, 0.4, -0.72);
    g.fillStyle = lk.coat; g.beginPath(); g.roundRect(-0.23, -2.02, 0.46, dir === 1 ? 0.82 : 0.56, 0.1); g.fill(); g.strokeStyle = lk.dark; g.lineWidth = 0.035; g.stroke();
    if (lk.cuirass && dir === 0) { g.fillStyle = lk.cuirass; g.beginPath(); g.roundRect(-0.17, -1.96, 0.34, 0.44, 0.08); g.fill(); }
    if (lk.cuirass && dir === 1) { ln(g, '#f1eee4', 0.05, -0.2, -1.98, 0.18, -1.3); }
    if (lk.pelisse) { g.fillStyle = lk.pelisse; g.beginPath(); g.roundRect(dir === 1 ? -0.27 : 0.02, -2.0, 0.26, 0.46, 0.07); g.fill(); }
    if (dir === 1) { g.fillStyle = HAIR; el(g, 0, -2.13, 0.12, 0.13); } else { g.fillStyle = SKIN; el(g, 0, -2.13, 0.12, 0.13); }
    hat(g, lk, dir, v === 8, -2.23);
    const sx2 = dir === 1 ? 0.3 : -0.3;
    if (charge) ln(g, '#e3e6ea', 0.045, sx2, -1.7, sx2 * 1.5, -2.5); else if (v === 9) ln(g, '#5a4028', 0.06, sx2, -1.4, sx2, -2.5); else ln(g, '#e3e6ea', 0.04, sx2, -1.5, sx2, -2.3);
    if (v === 8 && dir === 0) { g.fillStyle = '#d6b84a'; el(g, 0.1, -1.8, 0.05, 0.05); }
  }
  function paintGun(g, lk) {
    g.fillStyle = 'rgba(18,24,48,.3)'; g.fillRect(-1.9, -0.55, 3.5, 1.4);
    g.fillStyle = lk.gunDark; g.fillRect(-0.6, -0.86, 1.2, 0.16); g.fillRect(-0.6, 0.7, 1.2, 0.16);
    ln(g, '#2a2620', 0.1, 0, -0.8, 0, 0.8);
    g.fillStyle = lk.gun; g.beginPath(); g.moveTo(0.5, -0.3); g.lineTo(0.5, 0.3); g.lineTo(-2.1, 0.12); g.lineTo(-2.1, -0.12); g.closePath(); g.fill(); g.strokeStyle = lk.gunDark; g.lineWidth = 0.06; g.stroke();
    g.fillStyle = '#b08c3e'; g.beginPath(); g.roundRect(-0.5, -0.15, 2.0, 0.3, 0.1); g.fill(); g.fillStyle = '#8d6e2c'; g.fillRect(1.36, -0.18, 0.16, 0.36); el(g, -0.5, 0, 0.14, 0.14);
    g.fillStyle = '#e6c56a'; g.fillRect(-0.3, -0.12, 1.5, 0.06);
  }
  function paintTeam(g, lk) {            // the limber: a chest on two wheels and its pole
    g.fillStyle = 'rgba(18,24,48,.26)'; g.fillRect(-1.0, -0.5, 2.2, 1.5);
    g.fillStyle = lk.gunDark; g.fillRect(-0.9, -0.82, 1.0, 0.14); g.fillRect(-0.9, 0.68, 1.0, 0.14);
    g.fillStyle = lk.gun; g.beginPath(); g.roundRect(-1.0, -0.5, 1.3, 1.0, 0.1); g.fill(); g.strokeStyle = lk.gunDark; g.lineWidth = 0.06; g.stroke(); ln(g, '#3a2c1c', 0.1, 0.3, 0, 4.6, 0);
  }
  const CELL = { inf: [1.3, 2.5, 0.65, 2.25, 7, 3], cav: [3.4, 3.0, 1.7, 2.72, 11, 3], gun: [4.4, 2.4, 2.2, 1.2, 1, 1], team: [6.0, 2.4, 1.2, 1.2, 1, 1] };
  const atlases = new Map(), FORE = 0.64;
  function atlas(kind, lk, name, b) {
    const key = kind + name + b; let a = atlases.get(key); if (a) return a;
    const [mw, mh0, axm, aym0, n, nd] = CELL[kind], fore = nd > 1 ? FORE : 1, mh = mh0 * fore, aym = aym0 * fore;   // seen from above and to the south, a standing man is foreshortened
    const cw = Math.ceil(mw * b), ch = Math.ceil(mh * b), c = document.createElement('canvas');
    c.width = cw * n; c.height = ch * nd; const g = c.getContext('2d');
    for (let d = 0; d < nd; d++) for (let i = 0; i < n; i++) {
      g.setTransform(b, 0, 0, b * fore, i * cw + axm * b, d * ch + aym * b);
      if (kind === 'inf') paintInf(g, lk, i, d); else if (kind === 'cav') paintCav(g, lk, i, d); else if (kind === 'gun') paintGun(g, lk); else paintTeam(g, lk);
    }
    a = { c, cw, ch, b, ax: axm * b, ay: aym * b }; atlases.set(key, a); return a;
  }
  const BUCKETS = [4, 5.66, 8, 11.3, 16, 22.6, 32, 45, 64];
  const bucket = sd => { for (const b of BUCKETS) if (b >= sd * 0.92) return b; return 64; };
  let puff = null, puffSh = null;
  function puffSprite(dark) {            // powder smoke, and the shadow it throws on the snow (white on white would vanish)
    if (!puff) for (const d of [0, 1]) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      if (d) { gr.addColorStop(0, 'rgba(52,62,88,.6)'); gr.addColorStop(0.5, 'rgba(52,62,88,.3)'); gr.addColorStop(1, 'rgba(52,62,88,0)'); }
      else { gr.addColorStop(0, 'rgba(252,252,250,.98)'); gr.addColorStop(0.4, 'rgba(238,236,230,.7)'); gr.addColorStop(0.75, 'rgba(196,196,198,.3)'); gr.addColorStop(1, 'rgba(180,182,188,0)'); }
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); if (d) puffSh = c; else puff = c;
    }
    return dark ? puffSh : puff;
  }

  /* ---------- what the eye remembers between frames ---------- */
  const vis = new Map(), smoke = [], fallen = [];
  let lastT = null, clock = 0;
  function V(u) {
    let v = vis.get(u.id);
    if (!v) { v = { colK: (u.kind === 'art' ? u.limbered && u.setup <= 0 : u.col) ? 1 : 0, routK: u.state === 'rout' ? 1 : 0, trail: [], men: u.men, fall: 0, flip: false, seed: strHash(u.id), fire: 0 }; vis.set(u.id, v); }
    return v;
  }
  function reset() { vis.clear(); smoke.length = 0; fallen.length = 0; lastT = null; }
  const toward = (a, b, d) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);

  /* ---------- how a formation is laid out ---------- */
  function plan(u, menOverride) {
    const d = INFO[u.id], men = Math.max(1, Math.round(menOverride == null ? u.men : menOverride));
    const F = Sim.frontage({ kind: u.kind === 'hq' ? 'cav' : u.kind, men: u.kind === 'hq' ? Math.max(men, 1) : u.men, guns: u.guns, col: false });
    if (u.kind === 'inf') {
      const R = 3, files = Math.ceil(men / R), nsub = clamp(Math.min(d.n || 1, Math.ceil(files / 50)), 1, 12);
      const gap = Math.min(9, F * 0.02), subW = (F - gap * (nsub - 1)) / nsub, perSub = Math.ceil(files / nsub), sections = Math.ceil(files / 14);
      return { cav: false, R, men, files, nsub, perSub, perLine: nsub, lines: 1, subW, gap, fs: subW / perSub, rs: 1.25, lineGap: 0, depth: 2.5, F, cf: 14, fsC: 0.62, rsC: 1.25, iv: 5.6, Lc: sections * 5.6, fw: 0.55, fl: 0.55 };
    }
    const R = 2, files = Math.ceil(men / R), nsub = clamp(Math.min(d.n || 1, Math.ceil(files / 16)), 1, 30), perSub = Math.ceil(files / nsub), gap = 6;
    const Fc = u.kind === 'hq' ? Math.min(60, perSub * 1.1) : F;
    const perLine = clamp(Math.floor((Fc + gap) / (perSub * 1.0 + gap)), 1, nsub), lines = Math.ceil(nsub / perLine), subW = (Fc - gap * (perLine - 1)) / perLine, sections = Math.ceil(files / 16);
    return { cav: true, R, men, files, nsub, perSub, perLine, lines, subW, gap, fs: Math.min(1.5, subW / perSub), rs: 3.0, lineGap: 24, depth: (lines - 1) * 24 + 3, F: Fc, cf: 16, fsC: 1.05, rsC: 3.0, iv: 8.6, Lc: sections * 8.6, fw: 0.8, fl: 2.3 };
  }
  const pose = { x: 0, y: 0, face: 0, c: 1, s: 0 };
  function setPose(u, k) {
    pose.x = lerp(u.px, u.x, k); pose.y = lerp(u.py, u.y, k);
    pose.face = u.pface + Sim.angDiff(u.face, u.pface) * k; pose.c = Math.cos(pose.face); pose.s = Math.sin(pose.face);
    return pose;
  }
  /* the line a column lies along: straight ahead of its centre, and behind it the way it has come */
  const sp = { n: 0, bx: new Float32Array(260), by: new Float32Array(260), bl: new Float32Array(260), i: 0, x: 0, y: 0, tx: 1, ty: 0 };
  function spineSetup(v) {
    let n = 0; sp.bx[0] = pose.x; sp.by[0] = pose.y; sp.bl[0] = 0; n = 1;
    for (let i = v.trail.length - 2; i >= 0 && n < 258; i -= 2) {
      const x = v.trail[i], y = v.trail[i + 1], d = Math.hypot(x - sp.bx[n - 1], y - sp.by[n - 1]); if (d < 0.5) continue;
      sp.bx[n] = x; sp.by[n] = y; sp.bl[n] = sp.bl[n - 1] + d; n++;
    }
    let ex = -pose.c, ey = -pose.s;
    if (n > 1) { const d = sp.bl[n - 1] - sp.bl[n - 2]; ex = (sp.bx[n - 1] - sp.bx[n - 2]) / d; ey = (sp.by[n - 1] - sp.by[n - 2]) / d; }
    sp.bx[n] = sp.bx[n - 1] + ex * 4000; sp.by[n] = sp.by[n - 1] + ey * 4000; sp.bl[n] = sp.bl[n - 1] + 4000; sp.n = n + 1; sp.i = 0;
  }
  function spineAt(d) {
    if (d >= 0) { sp.x = pose.x + pose.c * d; sp.y = pose.y + pose.s * d; sp.tx = pose.c; sp.ty = pose.s; return; }
    const a = -d; if (sp.bl[sp.i] > a) sp.i = 0;
    while (sp.i < sp.n - 2 && sp.bl[sp.i + 1] < a) sp.i++;
    const i = sp.i, l = sp.bl[i + 1] - sp.bl[i], t = (a - sp.bl[i]) / l;
    sp.x = lerp(sp.bx[i], sp.bx[i + 1], t); sp.y = lerp(sp.by[i], sp.by[i + 1], t); sp.tx = (sp.bx[i] - sp.bx[i + 1]) / l; sp.ty = (sp.by[i] - sp.by[i + 1]) / l;
  }

  /* ---------- gathering the figures of one block of men ---------- */
  const CAP = 70000, BX = new Float32Array(CAP), BY = new Float32Array(CAP), BA = new Float32Array(CAP), BR = new Uint8Array(CAP);
  let nb = 0;
  const flags = [];
  /* Fill the buffers with every figure of this plan that falls inside the view. lod: 0 rows of dots · 1 one dot a man · 2 figures */
  function gather(u, v, pl, view, lod, sd, t, offAx) {
    nb = 0;
    const W = view.cw * view.dpr, H = view.ch * view.dpr, m = 12 * view.dpr, vx = view.x, vy = view.y;
    const cK = smooth(v.colK), rK = smooth(v.routK), needL = cK < 1, needC = cK > 0;
    const R = pl.R, files = pl.files, men = pl.men, c = pose.c, s = pose.s;
    const pitch = clamp(2.3 + (0.7 - view.s) * 1.5, 2.3, 3.1) * view.dpr;
    const stepF = lod ? 1 : Math.max(1, Math.round(pitch / (pl.fs * sd))), stepC = lod ? 1 : Math.max(1, Math.round(pitch / (pl.fsC * sd)));
    const rs = lod ? pl.rs : Math.max(pl.rs, pitch / sd), rsC = lod ? pl.rsC : Math.max(pl.rsC, pitch / sd);
    const secSkip = lod ? 1 : Math.max(1, Math.round(pitch * R / (pl.iv * sd)));       // far off, a column thins to every nth section
    const depth = (pl.lines - 1) * pl.lineGap + (R - 1) * rs;
    if (needC) spineSetup(v);
    const RR = 6 + Math.sqrt(men) * 0.75, busy = (u.melee || u.charging) && lod > 0, seed = v.seed;
    let lastSec = -1, sx = 0, sy = 0, stx = 1, sty = 0, secOn = true;
    const walk = Math.hypot(u.x - u.px, u.y - u.py) > 1 ? Math.floor(clock * 1.6) : 0;
    const step = needL && needC ? Math.max(stepF, stepC) : needC ? stepC : stepF;
    for (let G = 0; G < files; G += step) {
      let lx = 0, ly = 0, cx = 0, cy = 0, ang = pose.face, q = 0, f = 0;
      if (needL) { q = (G / pl.perSub) | 0; f = G - q * pl.perSub; }
      const Gc = v.flip ? files - 1 - G : G, sec = (Gc / pl.cf) | 0, fc = Gc - sec * pl.cf;
      if (needC) {
        if (sec !== lastSec) { lastSec = sec; secOn = sec % secSkip === 0; if (secOn) { spineAt(pl.Lc / 2 - sec * pl.iv); sx = sp.x; sy = sp.y; stx = sp.tx; sty = sp.ty; } }
        if (!secOn && !needL) continue;
      }
      for (let r = 0; r < R; r++) {
        const idx = G * R + r; if (idx >= men) break;
        if (needL) {
          const lnn = (q / pl.perLine) | 0, qi = q - lnn * pl.perLine, nL = Math.min(pl.perLine, pl.nsub - lnn * pl.perLine);
          const lat = (qi - (nL - 1) / 2) * (pl.subW + pl.gap) + (f - (pl.perSub - 1) / 2) * pl.fs, ax = depth / 2 - lnn * pl.lineGap - r * rs + offAx;
          lx = pose.x + ax * c - lat * s; ly = pose.y + ax * s + lat * c;
        }
        if (needC) {
          const lat = (fc - (pl.cf - 1) / 2) * pl.fsC, back = r * rsC;
          cx = sx - stx * back - sty * lat; cy = sy - sty * back + stx * lat;
          if (cK > 0.5) ang = Math.atan2(sty, stx);
        }
        let x = needL ? (needC ? lerp(lx, cx, cK) : lx) : cx, y = needL ? (needC ? lerp(ly, cy, cK) : ly) : cy;
        if (rK > 0) {                    // a rout is a crowd, not a formation
          const hh = h1(seed + idx * 7919), a2 = hh * TAU, rr = Math.sqrt(h1(seed ^ (idx * 104729))) * RR;
          const ox = Math.cos(a2) * rr * 1.5 - RR * 0.3, oy = Math.sin(a2) * rr;
          x = lerp(x, pose.x + ox * c - oy * s, rK); y = lerp(y, pose.y + ox * s + oy * c, rK);
        }
        if (busy) { const hh = h1(seed + idx * 31) * 60; x += Math.sin(hh + t * 2.3) * 0.5; y += Math.cos(hh * 1.3 + t * 1.9) * 0.5; }
        const X = (x - vx) * sd, Y = (y - vy) * sd;
        if (X < -m || Y < -m || X > W + m || Y > H + m) continue;
        if (nb >= CAP) return;
        BX[nb] = X; BY[nb] = Y; BA[nb] = ang;
        if (lod === 2) {
          let role;
          if (pl.cav) role = (u.charging || u.melee ? 4 : 0) + ((idx * 7 + (idx >> 3)) & 3);
          else { const mid = (pl.perSub / 2) | 0; role = needL && r === 0 && f === mid ? 5 : r === 2 && (f === mid - 1 || f === mid + 1) ? 4 : r === 2 && f % 18 === 9 ? 2 : r === 0 && (f === 0 || f === pl.perSub - 1) ? 3 : (idx + walk) & 1; }
          BR[nb] = role;
        }
        nb++;
      }
    }
  }
  /* where one man of the block stands (used for the colours) */
  function slot(v, pl, G, r, offAx) {
    const cK = smooth(v.colK); let lx = pose.x, ly = pose.y, cx = pose.x, cy = pose.y;
    if (cK < 1) {
      const q = (G / pl.perSub) | 0, f = G - q * pl.perSub, lnn = (q / pl.perLine) | 0, qi = q - lnn * pl.perLine, nL = Math.min(pl.perLine, pl.nsub - lnn * pl.perLine);
      const lat = (qi - (nL - 1) / 2) * (pl.subW + pl.gap) + (f - (pl.perSub - 1) / 2) * pl.fs, ax = pl.depth / 2 - lnn * pl.lineGap - r * pl.rs + (offAx || 0);
      lx = pose.x + ax * pose.c - lat * pose.s; ly = pose.y + ax * pose.s + lat * pose.c;
    }
    if (cK > 0) { const Gc = v.flip ? pl.files - 1 - G : G, sec = (Gc / pl.cf) | 0; spineAt(pl.Lc / 2 - sec * pl.iv); cx = sp.x; cy = sp.y; }
    return [lerp(lx, cx, cK), lerp(ly, cy, cK)];
  }

  /* ---------- drawing ---------- */
  function drawBlock(g, u, v, pl, lk, view, sd, t, lod, offAx) {
    gather(u, v, pl, view, lod, sd, t, offAx || 0);
    if (!nb) return;
    const dp = view.dpr;
    if (lod === 2) {
      const a = atlas(pl.cav ? 'cav' : 'inf', lk, lk === LOOKS[INFO[u.id].look] ? INFO[u.id].look : (u.side + 'esc'), bucket(sd)), k = sd / a.b;
      const n = ysort(view.ch * dp);
      for (let j = 0; j < n; j++) { const i = ORD[j]; upright(g, a, BR[i], BA[i], BX[i], BY[i], k); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      return;
    }
    if (pl.cav) {                        // horses: little bars along the way they face, a rider's coat on each
      const hl = Math.max(1.7 * dp, pl.fl * sd) / 2, hw = Math.max(0.9 * dp, pl.fw * sd) / 2;
      g.fillStyle = lk.horses[0]; g.beginPath();
      for (let i = 0; i < nb; i++) { const c = Math.cos(BA[i]), s = Math.sin(BA[i]), X = BX[i], Y = BY[i]; g.moveTo(X + c * hl - s * hw, Y + s * hl + c * hw); g.lineTo(X + c * hl + s * hw, Y + s * hl - c * hw); g.lineTo(X - c * hl + s * hw, Y - s * hl - c * hw); g.lineTo(X - c * hl - s * hw, Y - s * hl + c * hw); g.closePath(); }
      g.fill();
      const cw = Math.max(1.1 * dp, 0.62 * sd), up = lod ? cw * 1.1 : 0; g.fillStyle = lk.coat; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - cw / 2, BY[i] - cw / 2 - up, cw, cw * (lod ? 1.3 : 1)); g.fill();
      if (cw >= 1.8 * dp) { const hs = cw * 0.45; g.fillStyle = lk.hatC; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - cw / 2, BY[i] - cw / 2 - up, cw, hs); g.fill(); }
      return;
    }
    const far = clamp(2.3 + (0.7 - view.s) * 1.5, 2.3, 3.1) / 2.3, pale = lk.coat === '#f4f0e2';
    const w = Math.max(1.5 * dp * (lod ? 1 : far), 0.56 * sd), o = Math.max(0.7 * dp, w * 0.32);
    g.fillStyle = pale ? 'rgba(16,22,44,.62)' : 'rgba(16,22,44,.42)'; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - w / 2 + o, BY[i] - w / 2 + o, w, w); g.fill();
    const tall = lod ? w * 1.7 : w;
    g.fillStyle = lk.coat; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - w / 2, BY[i] + w / 2 - tall, w, tall); g.fill();
    if (lod) { const hs = Math.max(dp, tall * 0.3); g.fillStyle = lk.hatC; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - w / 2, BY[i] + w / 2 - tall, w, hs); g.fill(); if (w >= 2.2 * dp) { g.fillStyle = lk.face; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - w / 2, BY[i] + w / 2 - tall * 0.38, w, Math.max(dp * 0.8, tall * 0.14)); g.fill(); } }
    else if (pale || lk.mark) { const hs = w * 0.62; g.fillStyle = lk.face; g.beginPath(); for (let i = 0; i < nb; i++) g.rect(BX[i] - hs / 2, BY[i] - hs / 2, hs, hs); g.fill(); }
  }
  function stamp(g, a, i, X, Y, ang, k) { const c = Math.cos(ang) * k, s = Math.sin(ang) * k; g.setTransform(c, s, -s, c, X, Y); g.drawImage(a.c, i * a.cw, 0, a.cw, a.ch, -a.ax, -a.ay, a.cw, a.ch); }
  let FIGK = 1;                         // from far off the figures are drawn a little over life size, so a rank still reads as men
  const DIRS = [2, 0, 2, 1];             // east: side · south: front · west: side, mirrored · north: back
  function upright(g, a, cell, ang, X, Y, k) {
    const q = Math.round(ang / (Math.PI / 2)) & 3; k *= FIGK;
    g.setTransform(q === 2 ? -k : k, 0, 0, k, X, Y); g.drawImage(a.c, cell * a.cw, DIRS[q] * a.ch, a.cw, a.ch, -a.ax, -a.ay, a.cw, a.ch);
  }
  const ORD = new Uint32Array(CAP), CNT = new Uint32Array(4200);
  function ysort(H) {                    // counting sort of the gathered figures by how far down the screen they stand
    const m = 60, n = Math.min(4198, Math.ceil(H) + 2 * m);
    CNT.fill(0, 0, n + 1);
    for (let i = 0; i < nb; i++) { const y = clamp((BY[i] + m) | 0, 0, n - 1); CNT[y + 1]++; }
    for (let y = 0; y < n; y++) CNT[y + 1] += CNT[y];
    for (let i = 0; i < nb; i++) { const y = clamp((BY[i] + m) | 0, 0, n - 1); ORD[CNT[y]++] = i; }
    return nb;
  }

  const TEAM = [[2.0, -0.55, 0], [2.0, 0.55, 10], [4.2, -0.55, 1], [4.2, 0.55, 10]];
  const GUNNERS = [[-0.7, -1.15], [-0.7, 1.15], [0.9, -1.05], [0.9, 1.05], [-2.4, 0.5], [-2.9, -0.6]], WALKERS = [[-1, -1.7], [-1, 1.7], [-3, -1.7], [-3, 1.7], [-5, -1.7], [-5, 1.7]];
  function drawGuns(g, u, v, lk, view, sd, t, lod) {
    const n = Math.max(0, Math.round(u.guns)), dp = view.dpr; if (!n) return;
    const F = Sim.frontage(u), cK = smooth(v.colK), gap = F / n, pairs = Math.ceil(n / 2), Lc = pairs * 17;
    const W = view.cw * dp, H = view.ch * dp, m = 40 * dp;
    if (cK > 0) spineSetup(v);
    const crew = Math.min(6, Math.max(2, Math.floor(u.men / n)));
    const aG = lod === 2 ? atlas('gun', lk, INFO[u.id].look, bucket(sd)) : null, aT = lod === 2 ? atlas('team', lk, INFO[u.id].look, bucket(sd)) : null, aC = lod === 2 ? atlas('inf', lk, INFO[u.id].look, bucket(sd)) : null, aH = lod === 2 ? atlas('cav', LOOKS[u.side === 'P' ? 'pruArtH' : 'ausArtH'], u.side + 'arth', bucket(sd)) : null;
    for (let i = 0; i < n; i++) {
      const lat = (i - (n - 1) / 2) * gap; let x = pose.x - lat * pose.s, y = pose.y + lat * pose.c, ang = pose.face, tx = pose.c, ty = pose.s;
      if (cK > 0) { spineAt(Lc / 2 - ((i / 2) | 0) * 17 - 9); const side = (i & 1 ? 1 : -1) * 3.6, cx = sp.x - sp.ty * side, cy = sp.y + sp.tx * side; x = lerp(x, cx, cK); y = lerp(y, cy, cK); if (cK > 0.5) { ang = Math.atan2(sp.ty, sp.tx); tx = sp.tx; ty = sp.ty; } }
      const X = (x - view.x) * sd, Y = (y - view.y) * sd; if (X < -m || Y < -m || X > W + m || Y > H + m) continue;
      const tb = lerp(-15, 7.6, cK), TX = X + tx * tb * sd, TY = Y + ty * tb * sd;       // the team waits behind the battery, or pulls ahead on the march
      if (lod === 2) {
        const k = sd / aG.b;
        stamp(g, aT, 0, TX, TY, ang, k); stamp(g, aG, 0, X, Y, cK > 0.5 ? ang + Math.PI : ang, k);
        for (const hp of TEAM) upright(g, aH, hp[2], ang, TX + (tx * hp[0] - ty * hp[1]) * sd, TY + (ty * hp[0] + tx * hp[1]) * sd, k);
        const pts = cK > 0.5 ? WALKERS : GUNNERS;
        for (let q = 0; q < crew; q++) { const px = pts[q][0], py = pts[q][1]; upright(g, aC, 3, ang, X + (tx * px - ty * py) * sd, Y + (ty * px + tx * py) * sd, k); }
      } else {
        const hl = Math.max(1.6 * dp, 1.5 * sd), hw = Math.max(0.6 * dp, 0.5 * sd);
        g.setTransform(tx, ty, -ty, tx, X, Y);
        if (sd > 0.9 * dp) { g.fillStyle = BAY[1]; g.fillRect(tb * sd + 0.8 * sd, -0.8 * sd, 4.6 * sd, 1.6 * sd); }
        g.fillStyle = lk.gunDark; g.fillRect(-hl, -hw * 1.7, hl * 2, hw * 3.4); g.fillStyle = '#c9a24a'; g.fillRect(-hl * 0.4, -hw * 0.6, hl * 1.5, hw * 1.2);
        if (sd > 1.4 * dp) { g.fillStyle = lk.coat; const cw = Math.max(1.2 * dp, 0.55 * sd); for (let q = 0; q < crew; q++) g.fillRect(GUNNERS[q][0] * sd - cw / 2, GUNNERS[q][1] * sd - cw / 2, cw, cw); }
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const rest = Math.round(u.men - n * crew);                                           // drivers, matrosses and the train stand behind
    if (rest > 6 && sd > 0.8 * dp) { const pl = plan({ id: u.id, kind: 'inf', men: rest * 2.2, guns: 0 }, rest); pl.nsub = pl.perLine = 1; pl.perSub = pl.files; pl.subW = Math.min(F, pl.files * 0.9); pl.fs = pl.subW / pl.files; pl.cf = 8; pl.Lc = Math.ceil(pl.files / 8) * pl.iv; drawBlock(g, u, v, pl, lk, view, sd, t, lod, -30); }
  }
  const STAFF = [[-3.2, -2.4], [-3.4, 2.2], [-6.2, -0.4], [-6.6, -4.2], [-6.4, 3.8], [-9.4, -2.2], [-9.2, 2.0], [-12, 0.2]];
  function drawHQ(g, u, v, lk, view, sd, t, lod) {
    const dp = view.dpr, X = (pose.x - view.x) * sd, Y = (pose.y - view.y) * sd;
    const esc = Math.max(0, Math.round(u.men) - 9);
    if (esc > 3 && sd > 0.5 * dp) { const pl = plan(u, esc); drawBlock(g, u, v, pl, ESCORT[u.side], view, sd, t, lod, -24); }
    if (lod === 2) {
      const a = atlas('cav', lk, INFO[u.id].look, bucket(sd)), k = sd / a.b;
      for (let i = 0; i < STAFF.length; i++) { const px = STAFF[i][0], py = STAFF[i][1]; upright(g, a, i % 4, pose.face, X + (pose.c * px - pose.s * py) * sd, Y + (pose.s * px + pose.c * py) * sd, k); }
      upright(g, a, 8, pose.face, X, Y, k); g.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      const r = Math.max(2.2 * dp, 1.1 * sd);
      g.fillStyle = lk.horses[1]; for (let i = 0; i < STAFF.length; i += (sd < 1.2 * dp ? 2 : 1)) { const px = STAFF[i][0], py = STAFF[i][1]; g.fillRect(X + (pose.c * px - pose.s * py) * Math.max(sd, 0.6 * dp) - r * 0.4, Y + (pose.s * px + pose.c * py) * Math.max(sd, 0.6 * dp) - r * 0.4, r * 0.8, r * 0.8); }
      g.fillStyle = '#d8d5cc'; g.beginPath(); g.arc(X, Y, r * 0.75, 0, TAU); g.fill(); g.fillStyle = lk.coat; g.beginPath(); g.arc(X, Y, r * 0.42, 0, TAU); g.fill();
    }
    flags.push(X, Y, u.side === 'P' ? 10 : 11, v.seed, 1);
  }

  /* a colour on its staff, standing up out of the map */
  const FLAG = { pru: 0, aus: 1, bav: 2, wur: 3 };
  function drawFlag(g, X, Y, kind, seed, big, sd, dp, t) {
    const h = big ? clamp(7 * sd, 28 * dp, 70 * dp) : clamp(3.6 * sd, 14 * dp, 46 * dp), w = h * (big ? 0.62 : 0.56), ch = h * (big ? 0.5 : 0.44), top = Y - h;
    g.strokeStyle = '#2e2216'; g.lineWidth = Math.max(dp, h * 0.045); g.beginPath(); g.moveTo(X, Y); g.lineTo(X, top - 1.5 * dp); g.stroke();
    const ph = t * 2.6 + (seed % 97) * 0.4, N = 4, wy = i => Math.sin(ph + i * 1.5) * ch * 0.08 * i / N + i * ch * 0.03;
    g.beginPath(); for (let i = 0; i <= N; i++) { const x = X + w * i / N, y = top + wy(i); if (i) g.lineTo(x, y); else g.moveTo(x, y); } for (let i = N; i >= 0; i--) g.lineTo(X + w * i / N, top + ch + wy(i) * 1.2); g.closePath();
    const k = kind % 10;
    g.fillStyle = k === 0 ? '#f3f0e6' : k === 1 ? '#e9c53a' : k === 2 ? '#e9eef4' : '#e9c53a'; g.fill();
    if (h > 15 * dp) {
      g.save(); g.clip();
      const cx = X + w * 0.5, cy = top + ch * 0.5 + wy(2);
      if (k === 0) { g.fillStyle = '#e07b24'; g.beginPath(); g.arc(cx, cy, ch * 0.33, 0, TAU); g.fill(); g.fillStyle = '#15151a'; g.beginPath(); g.arc(cx, cy, ch * 0.25, 0, TAU); g.fill(); g.fillRect(cx - ch * 0.42, cy - ch * 0.07, ch * 0.84, ch * 0.14); }
      else if (k === 1) { g.fillStyle = '#15151a'; g.beginPath(); g.ellipse(cx, cy, ch * 0.2, ch * 0.3, 0, 0, TAU); g.fill(); g.fillRect(cx - ch * 0.4, cy - ch * 0.12, ch * 0.8, ch * 0.16); g.fillStyle = '#c02a2a'; g.fillRect(X, top - ch * 0.2, w, ch * 0.3); g.fillRect(X, top + ch * 0.95, w, ch * 0.4); }
      else if (k === 2) { g.fillStyle = '#4f86c9'; const q = ch / 3; for (let a = -1; a < 5; a++) for (let b = -1; b < 5; b++) if ((a + b) & 1) { g.beginPath(); g.moveTo(X + a * q + q / 2, top + b * q); g.lineTo(X + a * q + q, top + b * q + q / 2); g.lineTo(X + a * q + q / 2, top + b * q + q); g.lineTo(X + a * q, top + b * q + q / 2); g.fill(); } }
      else { g.strokeStyle = '#15151a'; g.lineWidth = ch * 0.16; g.beginPath(); g.moveTo(X, top); g.lineTo(X + w, top + ch * 1.1); g.moveTo(X, top + ch * 1.1); g.lineTo(X + w, top); g.stroke(); }
      g.restore();
    } else { g.fillStyle = k === 2 ? '#4f86c9' : '#15151a'; g.fillRect(X + w * 0.32, top + ch * 0.3, w * 0.36, ch * 0.42); }
    g.strokeStyle = 'rgba(20,20,26,.75)'; g.lineWidth = Math.max(0.8 * dp, h * 0.02); g.stroke();
    if (big) { g.fillStyle = '#d6b84a'; g.beginPath(); g.arc(X, top - 2 * dp, Math.max(1.6 * dp, h * 0.05), 0, TAU); g.fill(); }
  }

  /* ---------- time passing: columns trail, muskets smoke, men fall ---------- */
  function tick(S, k) {
    const gt = S.t - DT * (1 - k);
    let dt = lastT == null ? 0 : gt - lastT; if (dt < -1 || lastT == null) { dt = 0; } else if (dt < 0) dt = 0; else if (dt > 2) dt = 2;
    const first = lastT == null; lastT = gt; clock += dt;
    for (const u of S.units) {
      if (!Sim.present(u)) continue;
      const v = V(u); setPose(u, k);
      const tc = u.state !== 'ok' ? 0 : u.kind === 'art' ? (u.limbered !== (u.setup > 0) ? 1 : 0) : u.kind === 'hq' ? 0 : u.col ? 1 : 0, was = v.colK;
      v.colK = toward(v.colK, tc, dt / 1.3);
      if (was === 0 && v.colK > 0) { v.flip = false; v.trail.length = 0; }
      if (was === 1 && v.colK < 1 && u.kind !== 'art') {       // wheeling into line: the head of the column takes the nearer flank
        const pl = plan(u), f = u.faceTo == null ? u.face : u.faceTo, hx = pose.c * pl.Lc / 2, hy = pose.s * pl.Lc / 2, rx = -Math.sin(f), ry = Math.cos(f);
        v.flip = hx * rx + hy * ry > 0;
      }
      v.routK = toward(v.routK, u.state === 'rout' ? 1 : 0, dt / 0.6);
      if (v.colK > 0) {
        const n = v.trail.length;
        if (!n || Math.hypot(pose.x - v.trail[n - 2], pose.y - v.trail[n - 1]) > 6) { v.trail.push(pose.x, pose.y); if (v.trail.length > 400) v.trail.splice(0, 2); }
      } else if (v.trail.length) v.trail.length = 0;
      const lost = v.men - u.men; v.men = u.men;
      if (lost > 0.2 && !first && dt > 0 && u.kind !== 'hq') {
        v.fall += lost * 0.55;                                 // roughly those who do not walk away
        const F = Sim.frontage(u);
        while (v.fall >= 8) { v.fall -= 8; if (fallen.length > 4200) fallen.shift(); const lat = (Math.random() - 0.5) * F, ax = (Math.random() - 0.5) * 9 - 2; fallen.push({ x: pose.x + ax * pose.c - lat * pose.s, y: pose.y + ax * pose.s + lat * pose.c, n: 8, id: u.id, seed: (Math.random() * 1e9) | 0, cav: u.kind === 'cav' }); }
      }
      if (S.t - u.fireT < 0.3 && dt > 0 && u.state === 'ok') {
        const F = Sim.frontage(u), art = u.kind === 'art';
        v.fire += (art ? u.guns * 1.6 : F / 11) * dt;
        while (v.fire >= 1) {
          v.fire -= 1; if (smoke.length > 1100) smoke.shift();
          const lat = (Math.random() - 0.5) * F, ax = art ? 4 : 3;
          smoke.push({ x: pose.x + ax * pose.c - lat * pose.s, y: pose.y + ax * pose.s + lat * pose.c, vx: pose.c * (art ? 22 : 9) + 5, vy: pose.s * (art ? 22 : 9) - 3, age: 0, life: art ? 1.8 : 1.3, r: art ? 9 : 5, flash: 1 });
        }
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i]; p.age += dt; if (p.age > p.life) { smoke.splice(i, 1); continue; }
      const drag = Math.exp(-dt * 2.2); p.x += p.vx * dt; p.y += p.vy * dt; p.vx = p.vx * drag + 5 * (1 - drag); p.vy = p.vy * drag - 3 * (1 - drag);
      if (dt > 0) p.flash = 0;
    }
  }

  /* Draw every unit. g is in device pixels with no transform. k is how far we are between two steps of the battle. */
  function draw(g, view, S, k, real) {
    tick(S, k); FIGK = clamp(1 + (22 - view.s) / 34, 1, 1.45);
    const dp = view.dpr, sd = view.s * dp, W = view.cw * dp, H = view.ch * dp, t = real || 0;
    const x0 = view.x, y0 = view.y, x1 = x0 + view.cw / view.s, y1 = y0 + view.ch / view.s;
    flags.length = 0;
    if (view.s >= 1.5) {                 // the fallen lie where they fell
      const big = view.s >= 5.5;
      for (const f of fallen) {
        if (f.x < x0 - 12 || f.x > x1 + 12 || f.y < y0 - 12 || f.y > y1 + 12) continue;
        const u = Sim.unit(S, f.id), lk = u ? lookOf(u) : LOOKS.pruInf, a = big ? atlas('inf', lk, INFO[f.id].look, bucket(sd)) : null;
        for (let i = 0; i < f.n; i++) {
          const hh = h1(f.seed + i * 53), a2 = hh * TAU, rr = Math.sqrt(h1(f.seed ^ (i * 977))) * 5.5, X = (f.x + Math.cos(a2) * rr - x0) * sd, Y = (f.y + Math.sin(a2) * rr - y0) * sd;
          if (big) { const k2 = sd / a.b; g.setTransform(hh < 0.5 ? -k2 : k2, 0, 0, k2, X, Y); g.drawImage(a.c, 6 * a.cw, 0, a.cw, a.ch, -a.ax, -a.ay, a.cw, a.ch); }
          else { g.fillStyle = f.cav && i % 3 === 0 ? '#3d2616' : lk.coat === '#f4f0e2' ? '#cfc8b4' : lk.coat; const w = Math.max(1.4 * dp, 0.8 * sd), hgt = Math.max(1 * dp, 0.4 * sd); g.fillRect(X - w / 2, Y - hgt / 2, w, hgt); }
        }
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    for (const u of S.units) {
      if (!Sim.present(u)) continue;
      const v = V(u), lk = lookOf(u); setPose(u, k);
      const pl = u.kind === 'inf' || u.kind === 'cav' ? plan(u) : null, rad = (pl ? Math.max(pl.F, pl.Lc * v.colK) / 2 + pl.depth : 260) + 70;
      if (pose.x + rad < x0 || pose.x - rad > x1 || pose.y + rad < y0 || pose.y - rad > y1) continue;
      const lod = u.kind === 'cav' || u.kind === 'hq' ? (view.s >= 3.4 ? 2 : view.s >= 1.6 ? 1 : 0) : (view.s >= 5.5 ? 2 : view.s >= 1.7 ? 1 : 0);
      if (u.kind === 'art') drawGuns(g, u, v, lk, view, sd, t, lod);
      else if (u.kind === 'hq') drawHQ(g, u, v, lk, view, sd, t, lod);
      else {
        drawBlock(g, u, v, pl, lk, view, sd, t, lod, 0);
        const fk = FLAG[lk.flag] || 0;
        if (view.s < 0.9 || v.routK > 0.5) { if (v.routK < 0.5) flags.push((pose.x - x0) * sd, (pose.y - y0) * sd, fk, v.seed, 0); }
        else {
          if (v.colK > 0) spineSetup(v);
          const every = u.kind === 'cav' ? (view.s < 2.2 ? 4 : 2) : (view.s < 1.6 ? 2 : 1);
          for (let q = 0; q < pl.nsub; q += every) { const G = Math.min(pl.files - 1, q * pl.perSub + (pl.perSub >> 1)), p = slot(v, pl, G, 0, 0), X = (p[0] - x0) * sd, Y = (p[1] - y0) * sd; if (X > -60 && Y > -60 && X < W + 60 && Y < H + 120) flags.push(X, Y, fk, v.seed + q * 13, 0); }
        }
      }
    }
    for (let i = 0; i < flags.length; i += 5) drawFlag(g, flags[i], flags[i + 1], flags[i + 2], flags[i + 3], flags[i + 4], sd, dp, t);
    if (smoke.length) {                  // powder smoke drifts over everything
      const ps = puffSprite(0), sh = puffSprite(1);
      for (const p of smoke) {             // shadows first, so smoke never darkens smoke
        if (p.x < x0 - 40 || p.x > x1 + 40 || p.y < y0 - 40 || p.y > y1 + 40) continue;
        const q = p.age / p.life, r = Math.max(2.2 * dp, p.r * (0.5 + q * 1.5) * sd), X = (p.x - x0) * sd, Y = (p.y - y0) * sd;
        g.globalAlpha = 0.5 * (1 - q); g.drawImage(sh, X - r + r * 0.55, Y - r + r * 0.55, r * 2, r * 2);
      }
      for (const p of smoke) {
        if (p.x < x0 - 40 || p.x > x1 + 40 || p.y < y0 - 40 || p.y > y1 + 40) continue;
        const q = p.age / p.life, r = Math.max(2.2 * dp, p.r * (0.5 + q * 1.5) * sd), X = (p.x - x0) * sd, Y = (p.y - y0) * sd;
        if (p.flash && sd > 1.2 * dp) { g.globalAlpha = 0.9; g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(X, Y, Math.max(1.5 * dp, p.r * 0.2 * sd), 0, TAU); g.fill(); }
        g.globalAlpha = 0.8 * (1 - q) * (1 - q * 0.3); g.drawImage(ps, X - r, Y - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
    }
  }

  /* The ground a unit covers, for picking it and for ringing it when chosen. */
  function shape(u, k) {
    setPose(u, k == null ? 1 : k); const v = V(u);
    if (u.kind === 'hq') return { col: false, x: pose.x - pose.c * 12, y: pose.y - pose.s * 12, face: pose.face, w: 62, d: 44 };
    if (u.kind === 'art') {
      if (v.colK > 0.5) { spineSetup(v); const L2 = Math.ceil(u.guns / 2) * 17, pts = []; for (let d = L2 / 2; d >= -L2 / 2 - 0.1; d -= 17) { spineAt(d); pts.push(sp.x, sp.y); } return { col: true, pts, w: 16 }; }
      return { col: false, x: pose.x - pose.c * 12, y: pose.y - pose.s * 12, face: pose.face, w: Sim.frontage(u) + 6, d: 44 };
    }
    const pl = plan(u);
    if (v.colK > 0.5) { spineSetup(v); const pts = []; const stepD = Math.max(12, pl.Lc / 40); for (let d = pl.Lc / 2; d >= -pl.Lc / 2 - 0.1; d -= stepD) { spineAt(d); pts.push(sp.x, sp.y); } return { col: true, pts, w: pl.cf * pl.fsC + 5 }; }
    if (v.routK > 0.5) { const rr = 6 + Math.sqrt(pl.men) * 0.75; return { col: false, x: pose.x - pose.c * rr * 0.3, y: pose.y - pose.s * rr * 0.3, face: pose.face, w: rr * 2, d: rr * 3, round: true }; }
    return { col: false, x: pose.x, y: pose.y, face: pose.face, w: pl.F + 4, d: pl.depth + 6 };
  }
  function distTo(sh, x, y) {
    if (sh.col) { let best = 1e9; for (let i = 0; i + 3 < sh.pts.length; i += 2) best = Math.min(best, T.segDistPt(x, y, sh.pts[i], sh.pts[i + 1], sh.pts[i + 2], sh.pts[i + 3])); return Math.max(0, best - sh.w / 2); }
    const c = Math.cos(sh.face), s = Math.sin(sh.face), dx = x - sh.x, dy = y - sh.y, ax = Math.abs(dx * c + dy * s) - sh.d / 2, lat = Math.abs(-dx * s + dy * c) - sh.w / 2;
    return Math.hypot(Math.max(0, ax), Math.max(0, lat));
  }
  function pick(S, x, y, tol, side) {
    let best = null, bd = tol;
    for (const u of S.units) { if (!Sim.present(u) || (side && u.side !== side)) continue; if (Math.abs(u.x - x) > 1200 || Math.abs(u.y - y) > 1200) continue; const d = distTo(shape(u, 1), x, y); if (d < bd) { bd = d; best = u; } }
    return best;
  }

  function rider(g, view, x, y, ang, side) {      // an aide carrying an order
    const sd = view.s * view.dpr, a = atlas('cav', ESCORT[side], side + 'esc', bucket(sd));
    upright(g, a, 4 + ((x | 0) & 3), ang, (x - view.x) * sd, (y - view.y) * sd, sd / a.b); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  L.Troops = { draw, reset, shape, pick, distTo, plan, rider, LOOKS, lookOf, INFO, get counts() { return { smoke: smoke.length, fallen: fallen.length }; } };
})();
