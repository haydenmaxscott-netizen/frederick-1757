/* Leuthen — the painted ground.
   Paints any piece of the field at any scale: snow lying over strip fields, woods tree by tree, rocky hilltops,
   the frozen marsh, roads, and every house in the nine villages. The map view keeps a cache of square tiles.
   Nothing here touches the battle: the sim reads terrain.js, this file only draws it. */
(function () {
  'use strict';
  const L = globalThis.LEU, T = L.T;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- hashing and noise ---------- */
  function h2(ix, iy, s) {
    let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function vn(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* ---------- smooth heights (the sim's grid is 50 m; shading needs a curve through it) ---------- */
  function cr(p0, p1, p2, p3, t) { return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); }
  function hC(x, y) {
    const fx = clamp(x / T.CELL, 1, T.NX - 2.001), fy = clamp(y / T.CELL, 1, T.NY - 2.001);
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, g = T.grid, NX = T.NX;
    let n = (j - 1) * NX + i;
    const r0 = cr(g[n - 1], g[n], g[n + 1], g[n + 2], u); n += NX;
    const r1 = cr(g[n - 1], g[n], g[n + 1], g[n + 2], u); n += NX;
    const r2 = cr(g[n - 1], g[n], g[n + 1], g[n + 2], u); n += NX;
    const r3 = cr(g[n - 1], g[n], g[n + 1], g[n + 2], u);
    return cr(r0, r1, r2, r3, v);
  }
  const trend = (x, y) => 140 - 0.55 * (x - T.OX) / 1000 + 0.2 * (y - T.OY) / 1000;

  /* ---------- colours ---------- */
  const PAL = {
    winter: {
      snow: [234, 239, 244], snowSh: [172, 189, 215],
      crops: [[104, 142, 72], [190, 166, 106], [112, 92, 74], [122, 146, 92], [156, 144, 104]],   // winter wheat, stubble, plough, meadow, fallow
      snowAmt: [0.70, 0.76, 0.60, 0.80, 0.80],
      heath: [128, 118, 96], balk: [150, 138, 112], hedge: [74, 80, 58], yard: [166, 154, 136],
      woodFloor: [118, 108, 94], woodSnow: 0.62, canopy: [44, 68, 52], canopy2: [112, 104, 96],
      ice: [172, 196, 210], iceSh: [138, 164, 184], sedge: [160, 148, 108],
      water: '#3b5565', waterEdge: 'rgba(206,222,230,.9)',
      road: '#978a76', roadEdge: 'rgba(196,188,174,.75)', rut: 'rgba(72,62,52,.55)',
      rock: '#8b8d92', rockSh: '#5c5e66', rockHi: '#eef2f4',
      shadow: 'rgba(38,52,92,.30)', shadowSoft: 'rgba(38,52,92,.20)',
      roofLit: ['#f6f8fa', '#f5f7f9', '#f3f6f8'], roofSh: ['#b3c2d8', '#b1c0d6', '#afbdd3'], eaveBand: ['#9c8559', '#a2553f', '#77736c'],
      eave: '#4a4038', wall: '#a8a49c', wallTop: '#e9edef', plot: ['rgba(120,104,84,.2)', 'rgba(128,140,100,.2)', 'rgba(150,132,100,.18)'],
      fence: 'rgba(70,58,46,.34)', tuft: ['#8f8a5a', '#a59a66', '#7d8456'], reed: '#b39a5c', stone: '#7d7f84'
    },
    summer: {
      snow: [0, 0, 0], snowSh: [0, 0, 0],
      crops: [[206, 186, 108], [170, 182, 100], [142, 114, 84], [112, 150, 80], [150, 160, 94]],      // wheat, barley, plough, meadow, fallow
      snowAmt: [0, 0, 0, 0, 0],
      heath: [156, 150, 96], balk: [128, 140, 80], hedge: [52, 96, 44], yard: [186, 166, 128],
      woodFloor: [62, 86, 50], woodSnow: 0, canopy: [44, 96, 46], canopy2: [86, 138, 62],
      ice: [84, 132, 168], iceSh: [62, 104, 140], sedge: [96, 140, 86],
      water: '#4a82b0', waterEdge: 'rgba(120,170,120,.8)',
      road: '#c2a777', roadEdge: 'rgba(150,150,92,.6)', rut: 'rgba(110,86,54,.5)',
      rock: '#9c9a94', rockSh: '#66645e', rockHi: '#c8c6bf',
      shadow: 'rgba(20,40,30,.34)', shadowSoft: 'rgba(20,40,30,.22)',
      roofLit: ['#cdb57a', '#bf6c50', '#96938c'], roofSh: ['#a08a58', '#94503a', '#72706a'], eaveBand: ['#8d7748', '#7e4230', '#5f5d58'],
      eave: '#4a3c2c', wall: '#b8b2a4', wallTop: '#d6d0c2', plot: ['rgba(96,140,62,.55)', 'rgba(150,120,80,.5)', 'rgba(120,160,80,.5)'],
      fence: 'rgba(80,62,40,.7)', tuft: ['#5f8a3c', '#86a84e', '#4c7a34'], reed: '#7fa055', stone: '#8d8b85'
    }
  };

  /* ---------- the strip fields: a patchwork of blocks, each ploughed in long strips ---------- */
  const BS = 430, BNX = Math.ceil(T.W / BS) + 2, BNY = Math.ceil(T.H / BS) + 2;
  const bX = new Float32Array(BNX * BNY), bY = new Float32Array(BNX * BNY), bC = new Float32Array(BNX * BNY), bS = new Float32Array(BNX * BNY),
        bW = new Float32Array(BNX * BNY), bK = new Uint8Array(BNX * BNY);
  for (let j = 0; j < BNY; j++) for (let i = 0; i < BNX; i++) {
    const n = j * BNX + i, ci = i - 1, cj = j - 1;
    bX[n] = (ci + 0.5 + (h2(ci, cj, 11) - 0.5) * 0.72) * BS; bY[n] = (cj + 0.5 + (h2(ci, cj, 12) - 0.5) * 0.72) * BS;
    const a = (h2(ci, cj, 13) < 0.5 ? 0.12 : 1.69) + (h2(ci, cj, 14) - 0.5) * 0.55;
    bC[n] = Math.cos(a); bS[n] = Math.sin(a); bW[n] = 24 + h2(ci, cj, 15) * 38; bK[n] = h2(ci, cj, 16) < 0.1 ? 1 : 0;   // 1: common pasture, unploughed
  }
  const B = { n: 0, edge: 0, x: 0, y: 0 };
  function blockAt(x0, y0) {
    const x = x0 + (vn(x0 / 210, y0 / 210, 201) - 0.5) * 120, y = y0 + (vn(x0 / 210, y0 / 210, 202) - 0.5) * 120;   // old fields are never quite straight
    B.x = x; B.y = y;
    const ci = Math.floor(x / BS) + 1, cj = Math.floor(y / BS) + 1;
    let d1 = 1e18, d2 = 1e18, bn = 0;
    for (let j = cj - 1; j <= cj + 1; j++) { if (j < 0 || j >= BNY) continue; for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 0 || i >= BNX) continue;
      const n = j * BNX + i, dx = x - bX[n], dy = y - bY[n], d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; bn = n; } else if (d < d2) d2 = d;
    } }
    B.n = bn; B.edge = (Math.sqrt(d2) - Math.sqrt(d1)) * 0.5;
  }
  const hedged = (x, y) => vn(x / 520, y / 520, 77) > 0.46;
  function cropOf(bn, strip) {
    if (bK[bn]) return 3;
    const h = h2(bn, strip, 21);
    return h < 0.30 ? 0 : h < 0.56 ? 1 : h < 0.76 ? 2 : h < 0.92 ? 3 : 4;
  }

  /* ---------- woods with ragged edges ---------- */
  const WOODS = T.woods.map((w, i) => ({ w, i, fir: [0.12, 0.5, 0.6, 0.18, 1][i] == null ? 0.4 : [0.12, 0.5, 0.6, 0.18, 1][i], bush: w.id === 'scrub' ? 0.6 : 0.08, pine: w.id === 'firs' }));
  function woodP(x, y) {
    for (let k = 0; k < WOODS.length; k++) {
      const w = WOODS[k].w, dx = (x - w.x) / w.rx, dy = (y - w.y) / w.ry, d = dx * dx + dy * dy;
      if (d < 1.3 && d < 0.78 + vn(x / 80, y / 80, 31 + k) * 0.36 + vn(x / 24, y / 24, 47) * 0.14) return k + 1;
    }
    return 0;
  }
  const MARSH = T.marsh[0];
  function marshP(x, y) {
    const dx = (x - MARSH.x) / MARSH.rx, dy = (y - MARSH.y) / MARSH.ry, d = dx * dx + dy * dy;
    return d < 1.3 && d < 0.8 + vn(x / 60, y / 60, 71) * 0.4;
  }
  function villageP(x, y) {   // 0 outside .. 1 at the street
    let best = 0;
    for (const v of T.villages) {
      const dx = x - v.x, dy = y - v.y; if (Math.abs(dx) > v.a + 40 || Math.abs(dy) > v.a + 40) continue;
      const c = Math.cos(v.rot), s = Math.sin(v.rot), u = (dx * c + dy * s) / v.a, w = (-dx * s + dy * c) / v.b, d = u * u + w * w;
      if (d < 1.15) best = Math.max(best, clamp((1.15 - d) * 2.2, 0, 1));
    }
    return best;
  }

  /* ---------- smooth lines through the road and stream points ---------- */
  function smooth(pts, step) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let k = 0; k < n; k++) { const t = k / n; out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]); }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }
  function bboxOf(pts, pad) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of pts) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a - pad, b - pad, c + pad, d + pad]; }
  const toW = k => { const p = T.K(k[0], k[1]); return [p.x, p.y]; };
  const ROADS = T.roads.map((r, i) => { const pts = smooth(r.pts.map(toW), 25); return { pts, main: i === 0, bb: bboxOf(pts, 20) }; });
  for (const v of T.villages) {   // every village has its street
    const c = Math.cos(v.rot), s = Math.sin(v.rot), w = (h2(v.x, v.y, 5) - 0.5) * 14;
    const pts = smooth([[v.x - c * v.a * 1.02, v.y - s * v.a * 1.02], [v.x - s * w, v.y + c * w], [v.x + c * v.a * 1.02, v.y + s * v.a * 1.02]], 25);
    ROADS.push({ pts, main: false, street: true, bb: bboxOf(pts, 20) });
  }
  const STREAMS = T.streams.map(r => { const pts = smooth(r.pts.map(toW), 20); return { pts, bb: bboxOf(pts, 20) }; });
  function offsetLine(pts, d) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      out.push([pts[i][0] - dy / l * d, pts[i][1] + dx / l * d]);
    }
    return out;
  }

  /* ---------- the villages, house by house ---------- */
  const BUILD = [], PLOTS = [], PONDS = [], FIXED = [];   // FIXED: trees that stand outside the woods
  let CHURCH = null;
  for (const v of T.villages) {
    const r = rng(Math.round(v.x * 7 + v.y * 13)), c = Math.cos(v.rot), s = Math.sin(v.rot);
    const at = (u, w) => [v.x + u * c - w * s, v.y + u * s + w * c];
    const big = v.id === 'leuthen';
    for (let u = -v.a * 0.9; u < v.a * 0.9; u += 19 + r() * 13) for (const side of [-1, 1]) {
      if (r() < 0.1) continue;
      const edge = Math.sqrt(Math.max(0, 1 - (u / v.a) * (u / v.a))) * v.b;
      if (big && Math.abs(u - 40) < 48 && side < 0) continue;            // the churchyard stands here
      const setback = 8 + r() * 7, gable = r() < 0.55, hw = 7 + r() * 2.6, hl = 13 + r() * 9;
      if (setback + hl > edge) continue;
      const hp = at(u, side * (setback + (gable ? hl / 2 : hw / 2)));
      BUILD.push({ x: hp[0], y: hp[1], w: hw, l: hl, a: v.rot + (gable ? Math.PI / 2 : 0) + (r() - 0.5) * 0.14, roof: r() < 0.14 ? 1 : 0, h: 5.5, house: true });
      let back = setback + (gable ? hl : hw) + 6;
      if (edge > back + 26 && r() < 0.78) {
        const bl = 15 + r() * 10, bw = 8.5 + r() * 3, across = r() < 0.6, bp = at(u + (r() - 0.5) * 8, side * (back + (across ? bw / 2 : bl / 2)));
        BUILD.push({ x: bp[0], y: bp[1], w: bw, l: bl, a: v.rot + (across ? 0 : Math.PI / 2) + (r() - 0.5) * 0.1, roof: r() < 0.3 ? 2 : 0, h: 6.5 });
        back += (across ? bw : bl) + 5;
      }
      if (r() < 0.4 && edge > back + 8) { const sp = at(u + (r() < 0.5 ? -9 : 9), side * (setback + 14 + r() * 8)); BUILD.push({ x: sp[0], y: sp[1], w: 4 + r() * 2, l: 6 + r() * 3, a: v.rot + (r() < 0.5 ? 0 : Math.PI / 2), roof: 2, h: 3 }); }
      if (edge > back + 14) {   // the garden and orchard behind the yard
        const g0 = back, g1 = Math.min(edge * 0.96, back + 30 + r() * 40), gw = 9 + r() * 5;
        PLOTS.push({ pts: [at(u - gw, side * g0), at(u + gw, side * g0), at(u + gw, side * g1), at(u - gw, side * g1)], kind: Math.floor(r() * 3) });
        const nt = 1 + Math.floor(r() * 5);
        for (let k = 0; k < nt; k++) { const tp = at(u + (r() - 0.5) * gw * 1.5, side * (g0 + 4 + r() * (g1 - g0 - 6))); FIXED.push({ x: tp[0], y: tp[1], r: 2.2 + r() * 1.4, kind: 1, v: Math.floor(r() * 6) }); }
      }
    }
    if (r() < 0.7 || big) { const pp = at((r() - 0.5) * v.a * 0.8, (r() < 0.5 ? -1 : 1) * 4); PONDS.push({ x: pp[0], y: pp[1], rx: 9 + r() * 7, ry: 6 + r() * 4, a: v.rot + r() }); }
    if (big) {
      const cp = at(40, -62);
      CHURCH = { x: cp[0], y: cp[1], a: v.rot, wall: 37 };
      BUILD.push({ x: cp[0], y: cp[1], w: 12, l: 27, a: v.rot, roof: 1, h: 13, church: true });
      const tp = at(40 - 17, -62); BUILD.push({ x: tp[0], y: tp[1], w: 8.5, l: 8.5, a: v.rot, roof: 2, h: 26, tower: true });
      for (let k = 0; k < 7; k++) { const a = r() * TAU, d = 22 + r() * 10, q = [cp[0] + Math.cos(a) * d, cp[1] + Math.sin(a) * d]; FIXED.push({ x: q[0], y: q[1], r: 3 + r() * 2, kind: r() < 0.4 ? 0 : 1, v: Math.floor(r() * 6) }); }
    }
  }
  const inAnyVillage = (x, y) => !!T.villageAt(x, y);
  /* the Breslau road is an avenue; a few pines hold the bare hilltops */
  {
    const r = rng(99), pts = ROADS[0].pts; let acc = 0, side = 1;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy); acc += l;
      if (acc > 31) { acc = 0; side = -side; const x = pts[i][0] - dy / l * 9 * side, y = pts[i][1] + dx / l * 9 * side; if (r() < 0.82 && !inAnyVillage(x, y)) FIXED.push({ x, y, r: 3.6 + r() * 1.8, kind: 1, v: Math.floor(r() * 6) }); }
    }
    for (const g of T.hills) {
      if (!g.name || g.id === 'kiefernberg' || g.id === 'windmill') continue;
      const n = 3 + Math.floor(r() * 7);
      for (let k = 0; k < n; k++) { const a = r() * TAU, d = 20 + r() * 90, x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d; if (!inAnyVillage(x, y)) FIXED.push({ x, y, r: 3 + r() * 2.2, kind: 3, v: Math.floor(r() * 6) }); }
    }
  }
  /* rock breaks the snow on every hilltop */
  const ROCKS = [];
  {
    const r = rng(404), gauss = () => (r() + r() + r() - 1.5) / 1.5;
    const add = (x, y, s) => { if (inAnyVillage(x, y)) return; const n = 5 + Math.floor(r() * 3), a0 = r() * TAU, pts = []; for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n + (r() - 0.5) * 0.5, rr = s * (0.62 + r() * 0.5); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (0.7 + r() * 0.3)]); } ROCKS.push({ x, y, s, pts }); };
    for (const g of T.hills) {
      const n = Math.round(16 + g.h * 3.2), sg = g.sx * 1000 * 0.3;
      for (let k = 0; k < n; k++) { const x = g.x + gauss() * sg, y = g.y + gauss() * sg * (g.sy / g.sx); const s = 1.4 + r() * r() * 5.5; add(x, y, s); if (r() < 0.6) add(x + (r() - 0.5) * s * 4, y + (r() - 0.5) * s * 4, s * (0.3 + r() * 0.4)); }
    }
    for (let i = 0; i < T.spine.length - 1; i++) {
      const a = T.K(T.spine[i][0], T.spine[i][1]), b = T.K(T.spine[i + 1][0], T.spine[i + 1][1]), n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 85);
      for (let k = 0; k < n; k++) { if (r() < 0.45) continue; const t = (k + r()) / n; add(a.x + (b.x - a.x) * t + gauss() * 60, a.y + (b.y - a.y) * t + gauss() * 60, 1.2 + r() * 3.4); }
    }
  }
  const MILL = T.hills.find(g => g.id === 'windmill');
  /* buckets so a tile finds its houses, rocks and lone trees quickly */
  const GB = 256, GNX = Math.ceil(T.W / GB), GNY = Math.ceil(T.H / GB);
  function bucket(list) { const g = []; for (const o of list) { const n = clamp(Math.floor(o.y / GB), 0, GNY - 1) * GNX + clamp(Math.floor(o.x / GB), 0, GNX - 1); (g[n] = g[n] || []).push(o); } return g; }
  const gBuild = bucket(BUILD), gRocks = bucket(ROCKS), gFixed = bucket(FIXED);
  function inBuckets(g, x0, y0, x1, y1, fn) {
    const i0 = clamp(Math.floor(x0 / GB), 0, GNX - 1), i1 = clamp(Math.floor(x1 / GB), 0, GNX - 1), j0 = clamp(Math.floor(y0 / GB), 0, GNY - 1), j1 = clamp(Math.floor(y1 / GB), 0, GNY - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = g[j * GNX + i]; if (l) for (const o of l) if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) fn(o); }
  }

  /* ---------- trees, drawn once per size and stamped ---------- */
  const TREE_R = [4.2, 5.6, 1.7, 4.6];        // fir, broadleaf, bush, pine: the radius each sprite is drawn at
  const sprites = new Map();
  function star(g, r, rad, n, rot, inner) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = (i % 2 ? rad * inner : rad) * (0.86 + r() * 0.26), x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath();
  }
  function lobes(g, r, rad, n, spread, size) {
    g.beginPath();
    for (let i = 0; i < n; i++) { const a = r() * TAU, d = rad * spread * Math.sqrt(r()), rr = rad * (size + r() * 0.2); g.moveTo(Math.cos(a) * d + rr, Math.sin(a) * d); g.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, TAU); }
  }
  function branch(g, r, x, y, a, len, wd, depth, winter) {
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    g.strokeStyle = depth === 2 ? '#463c34' : '#5f5349'; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
    if (winter) { g.strokeStyle = 'rgba(242,246,248,.8)'; g.lineWidth = wd * 0.5; g.beginPath(); g.moveTo(x - wd * 0.3, y - wd * 0.3); g.lineTo(x1 - wd * 0.3, y1 - wd * 0.3); g.stroke(); }
    if (depth > 0) { const n = 2 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) { const t = 0.3 + r() * 0.6; branch(g, r, x + (x1 - x) * t, y + (y1 - y) * t, a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.55), len * (0.42 + r() * 0.22), wd * 0.52, depth - 1, winter); } }
  }
  function sprite(kind, v, sc, season) {
    sc = Math.min(sc, 16);
    const key = season + kind + '.' + v + '.' + sc; let c = sprites.get(key); if (c) return c;
    const winter = season === 'winter', R = TREE_R[kind], size = Math.max(3, Math.ceil(R * 2.3 * sc));
    c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), k = size / (R * 2.3), r = rng(kind * 97 + v * 131 + 5);
    g.translate(size / 2, size / 2); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 0) {                      // a fir from above: whorls of branches, snow on the weather side
      const n = 8 + Math.floor(r() * 4), rot0 = r() * TAU, cols = winter ? ['#1f3427', '#294634', '#375a42', '#476e51'] : ['#1c4526', '#27592f', '#356f3a', '#478646'];
      for (let q = 0; q < 4; q++) {
        const rad = R * (1 - q * 0.23);
        star(g, r, rad, n, rot0 + q * 0.37, 0.56); g.fillStyle = cols[q]; g.fill();
        g.save(); g.clip(); g.fillStyle = winter ? 'rgba(238,243,246,' + (0.52 + q * 0.08) + ')' : 'rgba(190,220,140,' + (0.1 + q * 0.05) + ')';
        g.beginPath(); g.arc(-rad * 0.34, -rad * 0.34, rad * 0.8, 0, TAU); g.fill(); g.restore();
      }
    } else if (kind === 1 && winter) {     // a bare oak or lime: branches over a haze of twigs
      g.fillStyle = 'rgba(96,84,74,.16)'; g.beginPath(); g.arc(0, 0, R * 0.96, 0, TAU); g.fill();
      g.fillStyle = 'rgba(96,84,74,.12)'; lobes(g, r, R, 5, 0.5, 0.42); g.fill();
      const nb = 6 + Math.floor(r() * 3), a0 = r() * TAU;
      for (let b = 0; b < nb; b++) branch(g, r, 0, 0, a0 + b * TAU / nb + (r() - 0.5) * 0.5, R * (0.6 + r() * 0.36), 0.36, 2, true);
      g.fillStyle = '#3d342d'; g.beginPath(); g.arc(0, 0, 0.42, 0, TAU); g.fill();
    } else if (kind === 1) {               // the same tree in leaf
      g.fillStyle = '#2c5e2a'; lobes(g, r, R, 8, 0.52, 0.4); g.fill();
      g.save(); g.translate(-R * 0.1, -R * 0.1); g.fillStyle = '#4c8a3a'; lobes(g, r, R * 0.9, 7, 0.5, 0.34); g.fill();
      g.translate(-R * 0.1, -R * 0.1); g.fillStyle = '#7bb04f'; lobes(g, r, R * 0.72, 5, 0.5, 0.24); g.fill(); g.restore();
    } else if (kind === 2) {               // a bush
      g.fillStyle = winter ? '#54493a' : '#3c6a30'; lobes(g, r, R, 4, 0.45, 0.5); g.fill();
      g.save(); g.translate(-R * 0.14, -R * 0.14); g.fillStyle = winter ? 'rgba(240,244,246,.78)' : '#66984a'; lobes(g, r, R * 0.8, 3, 0.4, 0.34); g.fill(); g.restore();
    } else {                               // a pine: a broad uneven crown
      g.fillStyle = winter ? '#243a33' : '#23502f'; lobes(g, r, R, 7, 0.5, 0.42); g.fill();
      g.save(); g.translate(-R * 0.08, -R * 0.08); g.fillStyle = winter ? '#36564a' : '#35703f'; lobes(g, r, R * 0.86, 6, 0.5, 0.32); g.fill();
      g.translate(-R * 0.12, -R * 0.12); g.fillStyle = winter ? 'rgba(238,243,246,.74)' : 'rgba(150,200,110,.5)'; lobes(g, r, R * 0.7, 5, 0.5, 0.22); g.fill(); g.restore();
    }
    sprites.set(key, c); return c;
  }
  /* every tree whose crown could touch the box */
  function treesIn(x0, y0, x1, y1, out) {
    const G = 6.5, pad = 9;
    const woodsHere = WOODS.filter(k => k.w.x + k.w.rx * 1.2 > x0 - pad && k.w.x - k.w.rx * 1.2 < x1 + pad && k.w.y + k.w.ry * 1.2 > y0 - pad && k.w.y - k.w.ry * 1.2 < y1 + pad);
    const i0 = Math.floor((x0 - pad) / G), i1 = Math.floor((x1 + pad) / G), j0 = Math.floor((y0 - pad) / G), j1 = Math.floor((y1 + pad) / G);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5 + (h2(i, j, 51) - 0.5) * 0.9) * G, y = (j + 0.5 + (h2(i, j, 52) - 0.5) * 0.9) * G;
      if (x < 0 || y < 0 || x > T.W || y > T.H) continue;
      const hsh = h2(i, j, 53);
      let wk = 0; if (woodsHere.length) wk = woodP(x, y);
      if (wk) {
        const W = WOODS[wk - 1];
        if (hsh > 0.86 || vn(x / 120, y / 120, 61) > 0.8) continue;                      // gaps and clearings
        const t = h2(i, j, 54), sz = h2(i, j, 55);
        if (t < W.bush) out.push({ x, y, r: 1.3 + sz * 1.1, kind: 2, v: (hsh * 600) % 6 | 0 });
        else if (W.pine) out.push({ x, y, r: 3.2 + sz * 2.2, kind: 3, v: (hsh * 600) % 6 | 0 });
        else if (t < W.bush + W.fir) out.push({ x, y, r: 2.7 + sz * 2, kind: 0, v: (hsh * 600) % 6 | 0 });
        else out.push({ x, y, r: 3.8 + sz * 2.6, kind: 1, v: (hsh * 600) % 6 | 0 });
        continue;
      }
      if (hsh < 0.7) {                                                                   // hedges and hedgerow trees along the field edges
        if (!hedged(x, y) && ((i & 1) || (j & 1) || hsh > 0.4)) continue;
        blockAt(x, y);
        if (B.edge < 3.4 && !inAnyVillage(x, y) && !marshP(x, y)) out.push({ x, y, r: hsh < 0.42 ? 1.3 + h2(i, j, 55) * 1.2 : 2.8 + h2(i, j, 55) * 2.6, kind: hsh < 0.42 ? 2 : hsh < 0.5 ? 0 : 1, v: (hsh * 900) % 6 | 0 });
      } else if (hsh > 0.9992 && !inAnyVillage(x, y) && !marshP(x, y)) out.push({ x, y, r: 4.4 + h2(i, j, 55) * 2.2, kind: 1, v: (hsh * 9000) % 6 | 0 });
    }
    inBuckets(gFixed, x0 - pad, y0 - pad, x1 + pad, y1 + pad, o => out.push(o));
    return out;
  }

  /* ---------- the ground itself, pixel by pixel ---------- */
  const OCT = [640, 190, 60, 20, 7, 2.4, 0.8, 0.27], OW = [0.30, 0.30, 0.28, 0.24, 0.20, 0.16, 0.12, 0.09];
  const OC = OCT.map((_, k) => Math.cos(k * 1.3 + 0.4)), OS = OCT.map((_, k) => Math.sin(k * 1.3 + 0.4));
  const on = (k, x, y) => vn((x * OC[k] - y * OS[k]) / OCT[k], (x * OS[k] + y * OC[k]) / OCT[k], 100 + k);
  const OWALL = Math.sqrt(OW.reduce((a, w) => a + w * w, 0));
  const CROP_P = [0.30, 0.26, 0.20, 0.16, 0.08], MX = [0.68, 0.75, 0.62, 0.78, 0.82];
  function raster(x0, y0, sc, w, h, season, farTrees, lo) {
    const P = PAL[season], winter = season === 'winter';
    const full = sc < 0.2 && !lo, p = (full ? 1 : 2) / sc, rw = Math.ceil(w / (full ? 1 : 2)) + 2, rh = Math.ceil(h / (full ? 1 : 2)) + 2, ox = x0 - p, oy = y0 - p;
    const cv = document.createElement('canvas'); cv.width = rw; cv.height = rh;
    const cx = cv.getContext('2d'), img = cx.createImageData(rw, rh), d = img.data;
    // slopes on a coarse lattice
    const LS = 8, lw = Math.ceil(rw / LS) + 2, lh = Math.ceil(rh / LS) + 2, gx = new Float32Array(lw * lh), gy = new Float32Array(lw * lh), hs = new Float32Array(lw * lh);
    const del = Math.max(14, p * LS * 0.5);
    for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
      const x = ox + i * LS * p, y = oy + j * LS * p, n = j * lw + i;
      gx[n] = (hC(x + del, y) - hC(x - del, y)) / (2 * del); gy[n] = (hC(x, y + del) - hC(x, y - del)) / (2 * del); hs[n] = hC(x, y) - trend(x, y);
    }
    const X1 = ox + rw * p, Y1 = oy + rh * p;
    const anyWood = WOODS.some(k => k.w.x + k.w.rx * 1.2 > ox - 30 && k.w.x - k.w.rx * 1.2 < X1 + 30 && k.w.y + k.w.ry * 1.2 > oy - 30 && k.w.y - k.w.ry * 1.2 < Y1 + 30);
    const anyVil = T.villages.some(v => v.x + v.a + 60 > ox && v.x - v.a - 60 < X1 && v.y + v.a + 60 > oy && v.y - v.a - 60 < Y1);
    const anyMarsh = MARSH.x + MARSH.rx * 1.2 > ox && MARSH.x - MARSH.rx * 1.2 < X1 && MARSH.y + MARSH.ry * 1.2 > oy && MARSH.y - MARSH.ry * 1.2 < Y1;
    let nOct = 0; while (nOct < OCT.length && OCT[nOct] >= 6 * p) nOct++; if (nOct < 2) nOct = 2;
    let wsum = 0; for (let k = 0; k < nOct; k++) wsum += OW[k] * OW[k];
    const norm = OWALL / Math.sqrt(wsum), nv = new Float32Array(OCT.length), sharp = 4.2, kc = clamp(1.2 - p / 12, 0.3, 1), shK = 19 + clamp(p - 2, 0, 8) * 1.7;
    const S0 = P.snow, S1 = P.snowSh, CR = P.crops, SA = P.snowAmt;
    let ar = 0, ag = 0, ab = 0, aa = 0, am = 0; for (let k = 0; k < 5; k++) { ar += CR[k][0] * CROP_P[k]; ag += CR[k][1] * CROP_P[k]; ab += CR[k][2] * CROP_P[k]; aa += SA[k] * CROP_P[k]; am += MX[k] * CROP_P[k]; }
    for (let j = 0; j < rh; j++) {
      const wy = oy + (j + 0.5) * p, lj = j / LS, j0 = Math.floor(lj), fv = lj - j0;
      for (let i = 0; i < rw; i++) {
        const wx = ox + (i + 0.5) * p, li = i / LS, i0 = Math.floor(li), fu = li - i0, n = j0 * lw + i0;
        const a = (1 - fu) * (1 - fv), b = fu * (1 - fv), c2 = (1 - fu) * fv, e = fu * fv;
        const sx = gx[n] * a + gx[n + 1] * b + gx[n + lw] * c2 + gx[n + lw + 1] * e, sy = gy[n] * a + gy[n + 1] * b + gy[n + lw] * c2 + gy[n + lw + 1] * e;
        const rel = hs[n] * a + hs[n + 1] * b + hs[n + lw] * c2 + hs[n + lw + 1] * e;
        let cov = 0; for (let k = 0; k < nOct; k++) { const q = on(k, wx, wy); nv[k] = q; cov += (q - 0.5) * OW[k]; } cov *= norm;
        // the light comes from the north-west; small swells and drifts catch it too
        let sh = (sx + sy) * shK;
        for (let k = Math.max(1, nOct - 3); k < nOct; k++) { const q = OCT[k] * 0.2; sh += (on(k, wx + q, wy + q) - nv[k]) * (k >= nOct - 2 ? 0.46 : 0.26); }
        sh = clamp(sh, -0.45, 0.45);
        const fn = (nv[nOct - 1] + nv[nOct - 2]) * 0.5;                 // fine grain, about 0.5
        const hill = clamp((rel - 6) / 5, 0, 1);
        let R, G, Bl, snow;
        const wk = anyWood ? woodP(wx, wy) : 0, vil = anyVil ? villageP(wx, wy) : 0;
        if (wk && farTrees) {              // from far off a wood is one dark mass
          const W = WOODS[wk - 1], lit = 1 + sh * 1.5, t = clamp((fn - 0.5) * 2.4 + (winter ? (1 - W.fir) * 0.55 : 0.3), 0, 1);
          R = (P.canopy[0] + (P.canopy2[0] - P.canopy[0]) * t) * lit; G = (P.canopy[1] + (P.canopy2[1] - P.canopy[1]) * t) * lit; Bl = (P.canopy[2] + (P.canopy2[2] - P.canopy[2]) * t) * lit;
          snow = winter ? clamp(0.2 + cov * 1.4 + sh, 0, 0.55) : 0;
        } else if (wk) {
          const f = P.woodFloor, m = 0.86 + fn * 0.3; R = f[0] * m; G = f[1] * m; Bl = f[2] * m;
          snow = winter ? clamp((P.woodSnow - 0.5 - cov) * sharp + 0.5, 0, 1) : 0;
        } else if (anyMarsh && marshP(wx, wy)) {
          const pool = nv[Math.min(2, nOct - 1)] * 0.6 + nv[Math.min(3, nOct - 1)] * 0.4;
          if (pool > 0.5) { const k2 = clamp((pool - 0.5) * 12, 0, 1), f = P.ice, f2 = P.iceSh, q = clamp(0.5 + sh * 1.4 + (fn - 0.5) * 0.5, 0, 1); R = f2[0] + (f[0] - f2[0]) * q; G = f2[1] + (f[1] - f2[1]) * q; Bl = f2[2] + (f[2] - f2[2]) * q; snow = winter ? (1 - k2) * 0.8 : 0; if (!winter && k2 < 1) { R = R * k2 + P.sedge[0] * (1 - k2); G = G * k2 + P.sedge[1] * (1 - k2); Bl = Bl * k2 + P.sedge[2] * (1 - k2); } }
          else { const f = P.sedge, m = 0.84 + fn * 0.34; R = f[0] * m; G = f[1] * m; Bl = f[2] * m; snow = winter ? clamp((0.68 - 0.5 - cov) * sharp + 0.5, 0, 1) : 0; }
        } else {
          blockAt(wx, wy);
          const bn = B.n, dx = B.x - bX[bn], dy = B.y - bY[bn], v = -dx * bS[bn] + dy * bC[bn], sw = bW[bn], st = Math.floor(v / sw), crop = cropOf(bn, st);
          const ws = (bK[bn] ? 1 : clamp((sw / p - 1.6) / 2.4, 0, 1)) * kc, f = CR[crop], tv = (0.92 + 0.16 * h2(bn, st, 23) * ws) * (0.9 + fn * 0.2);   // far off, the strips blur into one tone
          R = (ar + (f[0] - ar) * ws) * tv; G = (ag + (f[1] - ag) * ws) * tv; Bl = (ab + (f[2] - ab) * ws) * tv;
          let amt = aa + (SA[crop] + (h2(bn, st, 24) - 0.5) * 0.14 - aa) * ws + (h2(bn, 0, 25) - 0.5) * 0.08;
          const arable = crop < 3 && !bK[bn];
          let mx = am + (MX[crop] - am) * ws + (h2(bn, st, 26) - 0.5) * 0.06 * ws;
          if (bK[bn]) mx += (nv[1] - 0.5) * 0.2 + (nv[Math.min(2, nOct - 1)] - 0.5) * 0.16;   // a common is never one even tone
          if (ws > 0 && !bK[bn] && sw > p * 1.6) {         // soften the join between two strips so it does not stair-step
            const fe = ((v % sw) + sw) % sw, de = Math.min(fe, sw - fe), bw = p * 0.7;
            if (de < bw) {
              const s2 = fe < sw - fe ? st - 1 : st + 1, c2n = cropOf(bn, s2), g2 = CR[c2n], t2 = (0.92 + 0.16 * h2(bn, s2, 23) * ws) * (0.9 + fn * 0.2), q = 0.5 * (1 - de / bw);
              R += ((ar + (g2[0] - ar) * ws) * t2 - R) * q; G += ((ag + (g2[1] - ag) * ws) * t2 - G) * q; Bl += ((ab + (g2[2] - ab) * ws) * t2 - Bl) * q;
              amt += (aa + (SA[c2n] + (h2(bn, s2, 24) - 0.5) * 0.14 - aa) * ws + (h2(bn, 0, 25) - 0.5) * 0.08 - amt) * q; mx += (am + (MX[c2n] - am) * ws + (h2(bn, s2, 26) - 0.5) * 0.06 * ws - mx) * q;
            }
          }
          if (arable && p < 3.2) {         // ridge and furrow: the snow lies in the furrows
            const ph = Math.cos(v * TAU / 9.4), k2 = clamp(3.2 / p - 1, 0, 1) * (1 - hill); amt += ph * (crop === 2 ? 0.2 : 0.1) * k2; mx += ph * 0.07 * k2;
            if (!winter) { const m = 1 + ph * 0.05 * k2; R *= m; G *= m; Bl *= m; }
          }
          if (crop === 2 && p < 0.3) { const m = ((v % 1.1) + 1.1) % 1.1 < 0.5 ? 0.86 : 1.06; R *= m; G *= m; Bl *= m; }
          if (p < 1.4 && !bK[bn]) { const fe = ((v % sw) + sw) % sw, de = Math.min(fe, sw - fe); if (de < 0.8) { const q = (1 - de / 0.8) * 0.5, bk = P.balk; R += (bk[0] - R) * q; G += (bk[1] - G) * q; Bl += (bk[2] - Bl) * q; amt -= 0.12 * (1 - de / 0.8); } }
          if (hill > 0) { const q = hill * 0.55, hf = P.heath, m = 0.8 + fn * 0.42; R += (hf[0] * m - R) * q; G += (hf[1] * m - G) * q; Bl += (hf[2] * m - Bl) * q; amt -= hill * 0.16; }
          const ew = Math.max(2.2, p * 0.7);
          if (B.edge < ew) { const hg = hedged(wx, wy), q = (1 - B.edge / ew) * clamp(2.6 / p, hg ? 0.55 : 0.3, 0.8), bk = hg ? P.hedge : P.balk; R += (bk[0] - R) * q; G += (bk[1] - G) * q; Bl += (bk[2] - Bl) * q; amt -= q * 0.22; mx -= hg ? q * 0.5 : 0; }
          if (vil > 0) { const q = vil * 0.8, yd = P.yard, m = 0.88 + fn * 0.26; R += (yd[0] * m - R) * q; G += (yd[1] * m - G) * q; Bl += (yd[2] * m - Bl) * q; amt -= vil * 0.16; }
          amt = 0.82 + (amt - 0.74) * (0.55 + 0.45 * kc) - (1 - kc) * 0.02; mx = 0.86 + (mx - 0.86) * kc;      // from far off it is one white field with the hills standing out
          snow = winter ? Math.min(clamp((amt - 0.5 - cov) * sharp + 0.5, 0, 1), mx + hill * 0.1) : 0;
        }
        const m = 1 + sh * 0.95; R *= m; G *= m; Bl *= m;
        if (snow > 0) { const q = clamp(0.6 + sh * 2, 0, 1), sr = S1[0] + (S0[0] - S1[0]) * q, sg = S1[1] + (S0[1] - S1[1]) * q, sb = S1[2] + (S0[2] - S1[2]) * q; R += (sr - R) * snow; G += (sg - G) * snow; Bl += (sb - Bl) * snow; }
        if (farTrees && anyWood && !wk && woodP(wx - 18, wy - 18)) { R *= 0.78; G *= 0.81; Bl *= 0.9; }   // the wood's shadow on the snow
        const o = (j * rw + i) * 4; d[o] = R; d[o + 1] = G; d[o + 2] = Bl; d[o + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    cv.k = full ? 1 : 2;
    return cv;
  }

  let grain = null;
  function grainTile() {
    if (grain) return grain;
    grain = document.createElement('canvas'); grain.width = grain.height = 128;
    const g = grain.getContext('2d'), img = g.createImageData(128, 128), r = rng(8);
    for (let i = 0; i < 128 * 128; i++) { const v = r(); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v < 0.5 ? 20 : 255; img.data[i * 4 + 3] = Math.abs(v - 0.5) * 2 * 16; }
    g.putImageData(img, 0, 0); return grain;
  }

  function poly(c, pts) { c.beginPath(); for (let i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); } }
  const hit = (bb, x0, y0, x1, y1) => bb[2] > x0 && bb[0] < x1 && bb[3] > y0 && bb[1] < y1;

  /* ---------- everything that stands on the ground ---------- */
  function details(c, x0, y0, sc, w, h, season) {
    const P = PAL[season], winter = season === 'winter', px = 1 / sc, x1 = x0 + w * px, y1 = y0 + h * px;
    c.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc); c.lineJoin = 'round'; c.lineCap = 'round';

    for (const s of STREAMS) if (hit(s.bb, x0, y0, x1, y1)) {
      poly(c, s.pts); c.strokeStyle = P.waterEdge; c.lineWidth = Math.max(11, 2.6 * px); c.stroke();
      c.strokeStyle = P.water; c.lineWidth = Math.max(5.5, 1.3 * px); c.stroke();
    }
    if (sc >= 1) {                         // reeds and sedge in the wet ground
      const G = 5, i0 = Math.floor(x0 / G) - 1, i1 = Math.floor(x1 / G) + 1, j0 = Math.floor(y0 / G) - 1, j1 = Math.floor(y1 / G) + 1;
      if (MARSH.x + MARSH.rx * 1.2 > x0 && MARSH.x - MARSH.rx * 1.2 < x1 && MARSH.y + MARSH.ry * 1.2 > y0 && MARSH.y - MARSH.ry * 1.2 < y1) {
        c.strokeStyle = P.reed; c.lineWidth = Math.max(0.16, 0.7 * px); c.beginPath();
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          if (h2(i, j, 81) > 0.5) continue; const x = (i + h2(i, j, 82)) * G, y = (j + h2(i, j, 83)) * G; if (!marshP(x, y)) continue;
          for (let k = 0; k < 4; k++) { const a = -1.9 + k * 0.42 + h2(i, j, 84 + k), l = 1.1 + h2(i, j, 88 + k) * 1.4; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
        }
        c.stroke();
      }
    }
    for (const r of ROADS) if (hit(r.bb, x0, y0, x1, y1)) {
      poly(c, r.pts); c.strokeStyle = P.roadEdge; c.lineWidth = Math.max(r.main ? 13 : 9, (r.main ? 2.8 : 2) * px); c.stroke();
      c.strokeStyle = P.road; c.lineWidth = Math.max(r.main ? 7 : 4.6, (r.main ? 1.5 : 1.1) * px); c.stroke();
      if (sc >= 2) { c.strokeStyle = P.rut; c.lineWidth = 0.34; for (const o of [-1.05, 1.05]) { poly(c, offsetLine(r.pts, o)); c.stroke(); } }
    }
    for (const q of PONDS) if (q.x > x0 - 20 && q.x < x1 + 20 && q.y > y0 - 20 && q.y < y1 + 20) {
      c.beginPath(); c.ellipse(q.x, q.y, q.rx + 1.2, q.ry + 1.2, q.a, 0, TAU); c.fillStyle = P.waterEdge; c.fill();
      c.beginPath(); c.ellipse(q.x, q.y, q.rx, q.ry, q.a, 0, TAU); c.fillStyle = winter ? '#a9c0cd' : P.water; c.fill();
    }
    if (sc >= 1) for (const q of PLOTS) {
      const a = q.pts[0]; if (a[0] < x0 - 90 || a[0] > x1 + 90 || a[1] < y0 - 90 || a[1] > y1 + 90) continue;
      poly(c, q.pts); c.closePath();
      if (sc >= 1) { c.fillStyle = P.plot[q.kind]; c.fill(); c.strokeStyle = P.fence; c.lineWidth = Math.max(0.3, 0.8 * px); c.setLineDash([2.2, 1.1]); c.stroke(); c.setLineDash([]); }
      if (sc >= 4 && q.kind !== 1) {       // the rows in a kitchen garden
        const [p0, p1, , p3] = q.pts, n = 7; c.strokeStyle = winter ? 'rgba(84,70,54,.5)' : 'rgba(54,96,40,.6)'; c.lineWidth = 0.4; c.beginPath();
        for (let k = 1; k < n; k++) { const t = k / n; c.moveTo(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t); c.lineTo(p3[0] + (q.pts[2][0] - p3[0]) * t, p3[1] + (q.pts[2][1] - p3[1]) * t); }
        c.stroke();
      }
    }
    if (CHURCH && CHURCH.x > x0 - 60 && CHURCH.x < x1 + 60 && CHURCH.y > y0 - 60 && CHURCH.y < y1 + 60) {   // the walled churchyard
      c.save(); c.translate(CHURCH.x, CHURCH.y); c.rotate(CHURCH.a);
      const wl = CHURCH.wall; c.beginPath(); c.roundRect(-wl - 4, -wl + 6, wl * 2 + 8, wl * 2 - 12, 10);
      c.fillStyle = winter ? 'rgba(236,240,242,.55)' : 'rgba(120,160,84,.5)'; c.fill();
      c.strokeStyle = P.shadow; c.lineWidth = Math.max(2.4, 1.6 * px); c.save(); c.translate(1.2, 1.2); c.stroke(); c.restore();
      c.strokeStyle = P.wall; c.lineWidth = Math.max(1.7, 1.3 * px); c.stroke();
      if (sc >= 2) { c.strokeStyle = P.wallTop; c.lineWidth = 0.7; c.stroke(); c.fillStyle = P.stone; for (let k = 0; k < 16; k++) c.fillRect(-wl + 6 + (k % 6) * 5.5 + h2(k, 1, 9) * 2, 14 + Math.floor(k / 6) * 5, 0.8, 1.5); }
      c.restore();
    }

    // shadows first, all in one path so they never double up
    const trees = sc >= 0.5 ? treesIn(x0, y0, x1, y1, []) : [];
    c.beginPath();
    inBuckets(gBuild, x0 - 40, y0 - 40, x1 + 40, y1 + 40, b => {
      const ca = Math.cos(b.a), sa = Math.sin(b.a), hl = b.l / 2, hw = b.w / 2, o = b.h * 0.5;
      for (const k of [0.5, 1]) { c.moveTo(b.x + (-hl) * ca - (-hw) * sa + o * k, b.y + (-hl) * sa + (-hw) * ca + o * k); c.lineTo(b.x + hl * ca - (-hw) * sa + o * k, b.y + hl * sa + (-hw) * ca + o * k); c.lineTo(b.x + hl * ca - hw * sa + o * k, b.y + hl * sa + hw * ca + o * k); c.lineTo(b.x - hl * ca - hw * sa + o * k, b.y - hl * sa + hw * ca + o * k); c.closePath(); }
    });
    for (const t of trees) { const thin = t.kind === 2 || (winter && t.kind === 1), o = t.r * (thin ? 0.3 : 0.6), rr = t.r * (thin ? 0.42 : 0.9); c.moveTo(t.x + o + rr, t.y + o); c.ellipse(t.x + o, t.y + o, rr, rr * 0.88, 0.78, 0, TAU); }
    if (sc >= 0.25) inBuckets(gRocks, x0 - 12, y0 - 12, x1 + 12, y1 + 12, k => { c.moveTo(k.x + k.s * 1.2, k.y + k.s * 0.4); c.ellipse(k.x + k.s * 0.35, k.y + k.s * 0.35, k.s * 0.85, k.s * 0.6, 0.78, 0, TAU); });
    if (MILL.x > x0 - 40 && MILL.x < x1 + 40 && MILL.y > y0 - 40 && MILL.y < y1 + 40) c.rect(MILL.x - 1, MILL.y - 1, 9, 9);
    c.fillStyle = P.shadow; c.fill('nonzero');

    if (sc >= 0.25) inBuckets(gRocks, x0 - 12, y0 - 12, x1 + 12, y1 + 12, k => {   // rock
      c.save(); c.translate(k.x, k.y);
      poly(c, k.pts); c.closePath(); c.fillStyle = P.rockSh; c.fill();
      c.translate(-k.s * 0.1, -k.s * 0.1); c.scale(0.76, 0.76); poly(c, k.pts); c.closePath(); c.fillStyle = P.rock; c.fill();
      if (k.s > 1.2) { c.translate(-k.s * 0.16, -k.s * 0.16); c.scale(0.62, 0.62); poly(c, k.pts); c.closePath(); c.fillStyle = P.rockHi; c.fill(); }
      c.restore();
    });
    if (sc >= 12) {                        // close in: stalks of stubble and dead grass through the snow
      const G = 0.62, i0 = Math.floor(x0 / G) - 1, i1 = Math.floor(x1 / G) + 1, j0 = Math.floor(y0 / G) - 1, j1 = Math.floor(y1 / G) + 1;
      c.strokeStyle = winter ? 'rgba(150,134,92,.7)' : 'rgba(70,110,48,.6)'; c.lineWidth = 0.035; c.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const hsh = h2(i, j, 291); if (hsh > 0.42) continue; const x = (i + h2(i, j, 292)) * G, y = (j + h2(i, j, 293)) * G, a = -1.9 + hsh * 1.6, l = 0.07 + hsh * 0.3; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
      c.stroke();
    }
    if (sc >= 4) {                         // tufts of grass and stubble, and field stones
      const G = 2.6, i0 = Math.floor(x0 / G) - 1, i1 = Math.floor(x1 / G) + 1, j0 = Math.floor(y0 / G) - 1, j1 = Math.floor(y1 / G) + 1;
      for (let q = 0; q < 3; q++) {
        c.strokeStyle = P.tuft[q]; c.lineWidth = 0.09; c.beginPath();
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const hsh = h2(i, j, 91); if (hsh > 0.3 || ((hsh * 1000) | 0) % 3 !== q) continue;
          const x = (i + h2(i, j, 92)) * G, y = (j + h2(i, j, 93)) * G;
          for (let k = 0; k < 4; k++) { const a = -2.2 + k * 0.42 + h2(i, j, 94 + k) * 0.3, l = 0.22 + h2(i, j, 98 + k) * 0.3; c.moveTo(x + (k - 1.5) * 0.07, y); c.lineTo(x + (k - 1.5) * 0.07 + Math.cos(a) * l, y + Math.sin(a) * l); }
        }
        c.stroke();
      }
      c.fillStyle = P.stone; c.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const hsh = h2(i, j, 191); if (hsh > 0.035) continue; const x = (i + h2(i, j, 192)) * G, y = (j + h2(i, j, 193)) * G; c.moveTo(x + 0.2, y); c.ellipse(x, y, 0.14 + hsh * 4, 0.1 + hsh * 3, hsh * 90, 0, TAU); }
      c.fill();
    }

    inBuckets(gBuild, x0 - 40, y0 - 40, x1 + 40, y1 + 40, b => {   // the houses
      c.save(); c.translate(b.x, b.y); c.rotate(b.a);
      const hl = b.l / 2, hw = b.w / 2, lit = Math.cos(b.a) - Math.sin(b.a) > 0;
      if (b.tower) {                       // a spire from above: four faces meeting at a point
        const f = [[-hl, -hw, hl, -hw], [hl, -hw, hl, hw], [hl, hw, -hl, hw], [-hl, hw, -hl, -hw]];
        for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(f[k][0], f[k][1]); c.lineTo(f[k][2], f[k][3]); c.closePath(); const nrm = b.a + (k - 1) * Math.PI / 2, l = Math.cos(nrm + 0.78 + Math.PI); c.fillStyle = l > 0.2 ? P.roofLit[2] : l > -0.3 ? (winter ? '#dbe2e9' : '#84827c') : P.roofSh[2]; c.fill(); }
        if (sc >= 1) { c.strokeStyle = P.eave; c.lineWidth = Math.max(0.3, 0.7 * px); c.strokeRect(-hl, -hw, b.l, b.w); }
        c.restore(); return;
      }
      c.fillStyle = lit ? P.roofLit[b.roof] : P.roofSh[b.roof]; c.fillRect(-hl, -hw, b.l, hw);
      c.fillStyle = lit ? P.roofSh[b.roof] : P.roofLit[b.roof]; c.fillRect(-hl, 0, b.l, hw);
      if (b.church) { c.fillStyle = P.roofSh[b.roof]; c.beginPath(); c.arc(hl, 0, hw, -Math.PI / 2, Math.PI / 2); c.fill(); }
      if (sc >= 1.5) {                     // where the snow has slid off the eaves, the thatch shows
        c.fillStyle = P.eaveBand[b.roof]; const e = Math.min(0.9, hw * 0.22); c.fillRect(-hl, -hw, b.l, e); c.fillRect(-hl, hw - e, b.l, e);
      }
      if (sc >= 0.8) { c.strokeStyle = P.eave; c.lineWidth = Math.max(0.26, 0.65 * px); c.strokeRect(-hl, -hw, b.l, b.w); c.beginPath(); c.moveTo(-hl, 0); c.lineTo(hl, 0); c.stroke(); }
      if (b.house && sc >= 1.5) { c.fillStyle = '#3a322c'; c.fillRect(hl * 0.42, -0.55, 1.1, 1.1); if (winter && sc >= 4) { c.fillStyle = 'rgba(90,86,84,.25)'; c.beginPath(); c.arc(hl * 0.42 + 1.4, -1.4, 1.3, 0, TAU); c.fill(); } }
      c.restore();
    });

    for (const t of trees) {               // and the trees over everything
      const s = sprite(t.kind, t.v, sc, season), k = t.r / TREE_R[t.kind] * 1.15;
      c.drawImage(s, t.x - TREE_R[t.kind] * k, t.y - TREE_R[t.kind] * k, TREE_R[t.kind] * 2 * k, TREE_R[t.kind] * 2 * k);
    }
    if (MILL.x > x0 - 40 && MILL.x < x1 + 40 && MILL.y > y0 - 40 && MILL.y < y1 + 40) {   // the post mill north of Leuthen
      c.save(); c.translate(MILL.x, MILL.y); c.rotate(0.5);
      c.fillStyle = winter ? '#dfe5ea' : '#8a7a62'; c.fillRect(-3.4, -3.4, 6.8, 6.8); c.strokeStyle = P.eave; c.lineWidth = Math.max(0.3, 0.7 * px); c.strokeRect(-3.4, -3.4, 6.8, 6.8);
      c.strokeStyle = '#3e342a'; c.lineWidth = Math.max(0.7, 1 * px); c.beginPath(); c.moveTo(-11, -4.6); c.lineTo(11, -4.6); c.stroke();
      if (sc >= 1) { c.strokeStyle = winter ? 'rgba(230,236,240,.9)' : 'rgba(210,200,170,.9)'; c.lineWidth = 2; c.setLineDash([3, 1.2]); c.beginPath(); c.moveTo(-11, -4.6); c.lineTo(-1.5, -4.6); c.moveTo(1.5, -4.6); c.lineTo(11, -4.6); c.stroke(); c.setLineDash([]); }
      c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* Paint the w × h pixel picture whose top-left corner is the map point (x0, y0), at sc pixels to the metre. */
  function render(x0, y0, sc, w, h, season, lo) {
    season = season || Paint.season;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), r = raster(x0, y0, sc, w, h, season, sc < 0.5, lo);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(r, -r.k, -r.k, r.width * r.k, r.height * r.k);
    c.fillStyle = c.createPattern(grainTile(), 'repeat'); c.globalAlpha = sc >= 1 ? 1 : 0.55; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    details(c, x0, y0, sc, w, h, season);
    return cv;
  }

  /* ---------- the tile cache ---------- */
  const ZMAX = 9, BASE = 0.125;
  const tiles = new Map(), queue = new Map();
  let TILE = 256, cap = 220, stamp = 0, over = null, overSc = 0.1;
  const levelFor = ds => clamp(Math.ceil(Math.log2(ds / BASE) - 0.32), 0, ZMAX);
  function overview() { if (!over) over = render(0, 0, overSc, Math.round(T.W * overSc), Math.round(T.H * overSc), Paint.season, true); return over; }
  function flush() { tiles.clear(); queue.clear(); over = null; }
  function setSeason(s) { if (s === Paint.season) return; Paint.season = s; flush(); }
  function setDpr(dpr) { const t = dpr > 1.4 ? 512 : 256; if (t !== TILE) { TILE = t; flush(); } cap = Math.floor(96e6 / (TILE * TILE * 4)); }

  /* Draw the ground for this view. g is in device pixels. */
  function drawMap(g, view) {
    const ds = view.s * view.dpr, z = levelFor(ds), zs = BASE * Math.pow(2, z), tw = TILE / zs, W = view.cw * view.dpr, H = view.ch * view.dpr;
    const i0 = Math.max(0, Math.floor(view.x / tw)), j0 = Math.max(0, Math.floor(view.y / tw)), i1 = Math.min(Math.ceil(T.W / tw) - 1, Math.floor((view.x + view.cw / view.s) / tw)), j1 = Math.min(Math.ceil(T.H / tw) - 1, Math.floor((view.y + view.ch / view.s) / tw));
    stamp++;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = ds >= zs ? 'high' : 'medium';
    const cxw = view.x + view.cw / view.s / 2, cyw = view.y + view.ch / view.s / 2;
    let missing = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const X0 = Math.round((i * tw - view.x) * ds), Y0 = Math.round((j * tw - view.y) * ds), X1 = Math.round(((i + 1) * tw - view.x) * ds), Y1 = Math.round(((j + 1) * tw - view.y) * ds);
      const key = z + '/' + i + '/' + j, t = tiles.get(key);
      if (t) { t.used = stamp; g.drawImage(t.c, X0, Y0, X1 - X0, Y1 - Y0); continue; }
      missing++;
      const dd = Math.hypot((i + 0.5) * tw - cxw, (j + 0.5) * tw - cyw); queue.set(key, { z, i, j, d: dd, stamp });
      // until it is painted, stretch whatever coarser picture we have
      let done = false;
      for (let q = z - 1; q >= 0 && !done; q--) {
        const f = Math.pow(2, z - q), pi = Math.floor(i / f), pj = Math.floor(j / f), pt = tiles.get(q + '/' + pi + '/' + pj);
        if (pt) { pt.used = stamp; const sz = TILE / f; g.drawImage(pt.c, (i - pi * f) * sz, (j - pj * f) * sz, sz, sz, X0, Y0, X1 - X0, Y1 - Y0); done = true; }
      }
      if (!done) { const o = overview(); g.drawImage(o, i * tw * overSc, j * tw * overSc, tw * overSc, tw * overSc, X0, Y0, X1 - X0, Y1 - Y0); }
    }
    return missing;
  }
  /* Paint queued tiles, nearest first, for at most ms milliseconds. Returns how many are still waiting. */
  function pump(ms) {
    if (!queue.size) return 0;
    const t0 = performance.now(); let list = null;
    do {
      if (!list) { list = [...queue.values()].filter(q => q.stamp >= stamp - 1).sort((a, b) => a.d - b.d); queue.clear(); for (const q of list) queue.set(q.z + '/' + q.i + '/' + q.j, q); }
      const q = list.shift(); if (!q) break;
      const key = q.z + '/' + q.i + '/' + q.j; queue.delete(key);
      const zs = BASE * Math.pow(2, q.z), tw = TILE / zs;
      tiles.set(key, { c: render(q.i * tw, q.j * tw, zs, TILE, TILE, Paint.season), used: stamp });
    } while (performance.now() - t0 < ms);
    if (tiles.size > cap) { const old = [...tiles.entries()].sort((a, b) => a[1].used - b[1].used); for (let k = 0; k < old.length - cap * 0.8; k++) tiles.delete(old[k][0]); }
    return queue.size;
  }

  const Paint = L.Paint = { season: 'winter', PAL, render, drawMap, pump, overview, setSeason, setDpr, flush, levelFor, hC, h2, vn, rng, BUILD, ROCKS, get tileCount() { return tiles.size; } };
})();
