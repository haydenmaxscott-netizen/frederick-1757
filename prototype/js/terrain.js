/* Leuthen — the ground.
   Map metres, origin top-left, x east, y south. Leuthen church sits at (OX, OY).
   Villages are placed at their real coordinates (modern Lutynia, Zakrzyce, Zrodla ...).
   The low hills are placed from the battle accounts, not from elevation data. */
(function () {
  'use strict';
  const L = (globalThis.LEU = globalThis.LEU || {});

  const W = 9000, H = 11400, OX = 6000, OY = 6800;
  const K = (xk, yk) => ({ x: OX + xk * 1000, y: OY + yk * 1000 });

  const villages = [
    { id: 'leuthen', name: 'Leuthen', k: [0, 0], a: 640, b: 190, rot: 0, fort: true, cover: 0.45 },
    { id: 'frobelwitz', name: 'Frobelwitz', k: [0.15, -2.22], a: 330, b: 150, rot: 0.15, cover: 0.6 },
    { id: 'nippern', name: 'Nippern', k: [0.39, -5.84], a: 360, b: 160, rot: -0.2, cover: 0.6 },
    { id: 'sagschutz', name: 'Sagschütz', k: [-0.12, 2.47], a: 260, b: 140, rot: 0.3, cover: 0.6 },
    { id: 'gohlau', name: 'Gohlau', k: [1.98, 2.6], a: 300, b: 140, rot: 0.1, cover: 0.6 },
    { id: 'radaxdorf', name: 'Radaxdorf', k: [-2.72, 0.62], a: 260, b: 130, rot: 1.2, cover: 0.6 },
    { id: 'lobetinz', name: 'Lobetinz', k: [-2.81, 1.58], a: 250, b: 130, rot: 0.4, cover: 0.6 },
    { id: 'borne', name: 'Borne', k: [-4.05, -2.81], a: 340, b: 140, rot: 0.05, cover: 0.6 },
    { id: 'heidau', name: 'Gross Heidau', k: [-2.23, -2.75], a: 270, b: 130, rot: 0, cover: 0.6 }
  ].map(v => Object.assign(v, K(v.k[0], v.k[1])));

  // name, km x, km y, height m, sigma x km, sigma y km
  const hills = [
    { id: 'schonberg', name: 'Schönberg', k: [-5.5, -2.85], h: 11, sx: 0.42, sy: 0.4 },
    { id: 'schleierberg', name: 'Schleierberg', k: [-1.95, -1.45], h: 10, sx: 0.4, sy: 0.6 },
    { id: 'sophienberg', name: 'Sophienberg', k: [-1.85, -0.15], h: 11, sx: 0.4, sy: 0.55 },
    { id: 'wachberg', name: 'Wachberg', k: [-1.9, 0.95], h: 9, sx: 0.4, sy: 0.5 },
    { id: 'link', name: '', k: [-1.85, 1.9], h: 7, sx: 0.4, sy: 0.5 },
    { id: 'glanzberg', name: 'Glanzberg', k: [-1.45, 2.75], h: 10, sx: 0.4, sy: 0.45 },
    { id: 'butterberg', name: 'Butterberg', k: [-0.95, 0.35], h: 8, sx: 0.34, sy: 0.34 },
    { id: 'judenberg', name: 'Judenberg', k: [-0.75, 1.75], h: 8, sx: 0.34, sy: 0.34 },
    { id: 'kirchberg', name: 'Kirchberg', k: [0.15, 1.55], h: 7, sx: 0.4, sy: 0.36 },
    { id: 'kiefernberg', name: 'Kiefernberg', k: [-0.35, 3.05], h: 9, sx: 0.38, sy: 0.34 },
    { id: 'windmill', name: 'Windmill', k: [0.1, -0.62], h: 6, sx: 0.3, sy: 0.28 }
  ].map(v => Object.assign(v, K(v.k[0], v.k[1])));

  // the swell that links the hillocks west of the Austrian line
  const spine = [[-1.95, -1.95], [-1.9, -0.8], [-1.85, 0.4], [-1.9, 1.4], [-1.7, 2.3], [-1.45, 2.95]];

  const woods = [
    { id: 'zettel', name: 'Zettelbusch', k: [-0.6, -6.15], rx: 560, ry: 380, marsh: true },
    { id: 'leuthener', name: 'Leuthener Busch', k: [1.45, 0.5], rx: 480, ry: 380 },
    { id: 'rathener', name: 'Rathener Busch', k: [2.3, 1.55], rx: 480, ry: 430 },
    { id: 'scrub', name: '', k: [0.8, 3.15], rx: 330, ry: 260 },
    { id: 'firs', name: '', k: [-0.28, 3.2], rx: 230, ry: 150, abatis: true }
  ].map(v => Object.assign(v, K(v.k[0], v.k[1])));

  const marsh = [
    { k: [0.25, -6.45], rx: 700, ry: 240 }
  ].map(v => Object.assign(v, K(v.k[0], v.k[1])));

  const roads = [
    { name: 'Breslau road', pts: [[-6.0, -2.98], [-4.05, -2.81], [-2.23, -2.75], [0.15, -2.22], [1.6, -1.9], [3.0, -1.55]] },
    { name: '', pts: [[0.62, 0], [1.9, -0.35], [3.0, -0.7]] },
    { name: '', pts: [[0.15, -2.22], [0.05, -1.1], [0, -0.19]] },
    { name: '', pts: [[0, 0.19], [-0.08, 1.3], [-0.12, 2.33]] },
    { name: '', pts: [[0.39, -5.68], [0.25, -4.0], [0.15, -2.37]] },
    { name: '', pts: [[-2.23, -2.62], [-2.6, -1.0], [-2.72, 0.5], [-2.81, 1.45]] },
    { name: '', pts: [[-0.12, 2.47], [0.9, 2.5], [1.7, 2.6]] }
  ];
  const streams = [
    { name: '', pts: [[0.55, 4.1], [1.1, 3.6], [1.75, 3.2], [2.5, 3.05], [3.0, 2.75]] }
  ];

  function segDistPt(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay; const l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t, cy = ay + dy * t; return Math.hypot(px - cx, py - cy);
  }

  function rawHeight(x, y) {
    const xk = (x - OX) / 1000, yk = (y - OY) / 1000;
    let h = 140 - 0.55 * xk + 0.2 * yk;
    h += 1.2 * Math.sin(xk * 1.1 + 0.7) * Math.cos(yk * 0.9 - 0.4) + 0.8 * Math.sin(xk * 2.3 - 1.1 + yk * 1.7) + 0.5 * Math.cos(yk * 2.9 + xk * 0.8);
    for (const g of hills) {
      const dx = (xk - g.k[0]) / g.sx, dy = (yk - g.k[1]) / g.sy; const r2 = dx * dx + dy * dy;
      if (r2 < 16) h += g.h * Math.exp(-0.5 * r2);
    }
    let dmin = 1e9;
    for (let i = 0; i < spine.length - 1; i++) {
      const d = segDistPt(xk, yk, spine[i][0], spine[i][1], spine[i + 1][0], spine[i + 1][1]); if (d < dmin) dmin = d;
    }
    h += 5 * Math.exp(-0.5 * (dmin / 0.3) * (dmin / 0.3));
    // the low wet ground north of Nippern
    { const dx = (xk - 0.25) / 0.9, dy = (yk + 6.45) / 0.4; h -= 3 * Math.exp(-0.5 * (dx * dx + dy * dy)); }
    return h;
  }

  const CELL = 50, NX = Math.floor(W / CELL) + 1, NY = Math.floor(H / CELL) + 1;
  const grid = new Float32Array(NX * NY), obst = new Float32Array(NX * NY), kind = new Uint8Array(NX * NY);

  function inEllipse(x, y, cx, cy, a, b, rot) {
    const dx = x - cx, dy = y - cy, c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    const u = (dx * c + dy * s) / a, v = (-dx * s + dy * c) / b; return u * u + v * v <= 1;
  }
  function villageAt(x, y) { for (const v of villages) if (inEllipse(x, y, v.x, v.y, v.a, v.b, v.rot)) return v; return null; }
  function woodAt(x, y) { for (const w of woods) if (inEllipse(x, y, w.x, w.y, w.rx, w.ry, 0)) return w; return null; }
  function marshAt(x, y) {
    for (const m of marsh) if (inEllipse(x, y, m.x, m.y, m.rx, m.ry, 0)) return true;
    const w = woodAt(x, y); return !!(w && w.marsh);
  }

  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = i * CELL, y = j * CELL, n = j * NX + i;
    grid[n] = rawHeight(x, y);
    if (woodAt(x, y)) { obst[n] = 10; kind[n] = 2; }
    else if (villageAt(x, y)) { obst[n] = 7; kind[n] = 1; }
    if (marshAt(x, y)) kind[n] = kind[n] === 2 ? 4 : 3;
  }

  function sample(arr, x, y) {
    let fx = x / CELL, fy = y / CELL;
    if (fx < 0) fx = 0; else if (fx > NX - 1.001) fx = NX - 1.001;
    if (fy < 0) fy = 0; else if (fy > NY - 1.001) fy = NY - 1.001;
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, n = j * NX + i;
    return arr[n] * (1 - u) * (1 - v) + arr[n + 1] * u * (1 - v) + arr[n + NX] * (1 - u) * v + arr[n + NX + 1] * u * v;
  }
  const hAt = (x, y) => sample(grid, x, y);
  function obstAt(x, y) {
    let i = Math.round(x / CELL), j = Math.round(y / CELL);
    if (i < 0) i = 0; else if (i >= NX) i = NX - 1; if (j < 0) j = 0; else if (j >= NY) j = NY - 1;
    return obst[j * NX + i];
  }

  /* Line of sight from a (eye height ah) to b (target height bh). */
  function los(ax, ay, ah, bx, by, bh) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d < 250) return true;
    const n = Math.ceil(d / 100), za = hAt(ax, ay) + ah, zb = hAt(bx, by) + bh;
    for (let i = 1; i < n; i++) {
      const t = i / n, x = ax + dx * t, y = ay + dy * t, z = za + (zb - za) * t;
      let g = hAt(x, y);
      const dn = t * d, df = d - dn;
      if (dn > 180 && df > 180) g += obstAt(x, y);
      if (g > z) return false;
    }
    return true;
  }

  /* How far a man can see: full daylight until mid-afternoon, then the December dusk closes in. */
  function visRange(t) {
    if (t <= 930) return 5000;         // until 15:30
    if (t >= 1020) return 900;         // 17:00
    return 5000 - (t - 930) / 90 * 4100;
  }

  /* Which ground can the observers see?  Coarse grid for the map overlay. */
  const VC = 200, VNX = Math.ceil(W / VC), VNY = Math.ceil(H / VC);
  function viewshed(observers, range) {
    const out = new Uint8Array(VNX * VNY);
    for (let j = 0; j < VNY; j++) for (let i = 0; i < VNX; i++) {
      const x = (i + 0.5) * VC, y = (j + 0.5) * VC; let seen = 0;
      for (let k = 0; k < observers.length; k++) {
        const o = observers[k], d = Math.hypot(o.x - x, o.y - y);
        if (d > range) continue;
        if (los(o.x, o.y, o.h, x, y, 2)) { seen = 1; break; }
      }
      out[j * VNX + i] = seen;
    }
    return out;
  }

  function moveFactor(x, y, type) {
    if (marshAt(x, y)) return 0.35;
    if (woodAt(x, y)) return type === 'cav' ? 0.4 : type === 'art' ? 0.3 : 0.6;
    if (villageAt(x, y)) return type === 'cav' ? 0.6 : 0.8;
    return 1;
  }
  function coverAt(x, y) {
    const v = villageAt(x, y); if (v) return v.cover;
    const w = woodAt(x, y); if (w) return w.abatis ? 0.6 : 0.72;
    return 1;
  }

  L.T = {
    W, H, OX, OY, K, CELL, NX, NY, grid, kind, villages, hills, woods, marsh, roads, streams, spine,
    hAt, obstAt, los, visRange, viewshed, VC, VNX, VNY, villageAt, woodAt, marshAt, moveFactor, coverAt, segDistPt
  };
})();
