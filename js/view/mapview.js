/* Draws the campaign map: painted ground, hand-coloured borders, roads, towns, the army. Reads the state, never changes it. */
(function () {
  'use strict';
  const F = globalThis.FRD, M = F.map, C = F.campaign, { towns, provinces, powers } = F.places, geo = F.geo;
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const cv = document.getElementById('map'), g = cv.getContext('2d');
  const [BX, BY, BW, BH] = geo.box;
  const INK = '#2a2418', HALO = 'rgba(250,246,232,.86)';
  const view = { x: 10, y: 0, s: 1.5, w: 0, h: 0, dpr: 1, min: 1, max: 4.6, pad: [0, 0, 0, 0], anim: null };
  const show = { S: null, pick: null, plan: null, at: null, fred: false, moving: false };
  let dirty = true; const redraw = () => { dirty = true; };

  /* ---------- pictures: one per season, loaded when first needed ---------- */
  const pics = {};
  function pic(name) { if (!pics[name]) { const i = new Image(); i.onload = redraw; i.src = 'assets/' + name + '.webp'; pics[name] = i; } return pics[name]; }
  const ready = i => i.complete && i.naturalWidth > 0;
  /* the ground turns slowly: a fortnight's blend around each change of season */
  function blend(day) {
    for (const [mmdd, a, b] of [['10-10', 'summer', 'autumn'], ['11-25', 'autumn', 'winter']]) { const t = (day - C.dayOf(mmdd) + 8) / 16; if (t < 0) return [a, a, 0]; if (t < 1) return [a, b, t]; }
    return ['winter', 'winter', 0];
  }

  /* ---------- borders, coloured by hand as on an old atlas sheet: the band is the lawful owner, the wash is who holds it ---------- */
  const OS = 2.5; let tint = null;
  const line = (c, p, k, ox, oy) => { c.moveTo((p[0] - ox) * k, (p[1] - oy) * k); for (let i = 2; i < p.length; i += 2) c.lineTo((p[i] - ox) * k, (p[i + 1] - oy) * k); };
  function ringPath(c, id, k, ox, oy) { c.beginPath(); for (const r of M.shapes[id]) { r.forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p[0] - ox) * k, (p[1] - oy) * k)); c.closePath(); } }
  function paintTint() {
    tint = document.createElement('canvas'); tint.width = BW * OS; tint.height = BH * OS; const c = tint.getContext('2d');
    for (const id in provinces) {
      ringPath(c, id, OS, BX, BY); c.globalAlpha = .15; c.fillStyle = powers[M.holder(id)].col; c.fill('evenodd');
      c.save(); c.clip('evenodd'); c.lineJoin = 'round'; c.strokeStyle = powers[provinces[id].power].col;
      const mine = geo.arcs.filter(a => a.l === id || a.r === id);
      for (const a of mine) { const o = a.l === id ? a.r : a.l, hard = !o || provinces[o].power !== provinces[id].power; if (!hard) continue; for (const [w, al] of [[15, .22], [8, .34]]) { c.globalAlpha = al; c.lineWidth = w * OS / 2; c.beginPath(); line(c, a.p, OS, BX, BY); c.stroke(); } }
      c.restore();
    }
    c.globalAlpha = .5; c.strokeStyle = INK; c.lineWidth = 1.1; c.setLineDash([5, 4]); c.beginPath();
    for (const a of geo.arcs) if (a.l && a.r) line(c, a.p, OS, BX, BY);
    c.stroke();
  }

  /* ---------- the view ---------- */
  const sx = x => (x - view.x) * view.s + view.w / 2, sy = y => (y - view.y) * view.s + view.h / 2;
  const toMap = (px, py) => ({ x: (px - view.w / 2) / view.s + view.x, y: (py - view.h / 2) / view.s + view.y });
  function fit() {
    view.min = Math.max(view.w / BW, view.h / BH); view.s = clamp(view.s, view.min, view.max);
    const hw = view.w / 2 / view.s, hh = view.h / 2 / view.s; view.x = clamp(view.x, BX + hw, BX + BW - hw); view.y = clamp(view.y, BY + hh, BY + BH - hh);
  }
  function resize() { const r = cv.getBoundingClientRect(); view.dpr = Math.min(devicePixelRatio || 1, 2); view.w = r.width; view.h = r.height; cv.width = Math.round(r.width * view.dpr); cv.height = Math.round(r.height * view.dpr); fit(); redraw(); }
  function zoom(k, px, py) { const a = toMap(px, py); view.s = clamp(view.s * k, view.min, view.max); const b = toMap(px, py); view.x += a.x - b.x; view.y += a.y - b.y; view.anim = null; fit(); redraw(); }
  function pan(dx, dy) { view.x -= dx / view.s; view.y -= dy / view.s; view.anim = null; fit(); redraw(); }
  function flyTo(x, y, s) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { view.x = x; view.y = y; if (s) view.s = s; fit(); redraw(); return; } view.anim = { x0: view.x, y0: view.y, s0: view.s, x, y, s: s || view.s, t: 0 }; redraw(); }
  /* keep the marching army in sight without gluing the view to it */
  function follow(p) { const X = sx(p.x), Y = sy(p.y), m = Math.min(110, view.w * .2); if (X < m || X > view.w - m || Y < m + 30 || Y > view.h - m) if (!view.anim) flyTo(p.x, p.y); }

  /* ---------- drawing ---------- */
  const seen = t => t.rank === 1 || view.s >= (t.rank === 2 ? 1.45 : 2.5);
  const shown = t => seen(t) || t.id === show.pick || (show.S && (show.S.army.goal === t.id || show.S.army.pos.town === t.id));
  function text(s, x, y, size, o = {}) {
    g.font = (o.italic ? 'italic ' : '') + (o.bold ? '600 ' : '400 ') + size + 'px Spectral, Georgia, serif'; g.textAlign = o.align || 'left'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = (o.space || 0) + 'px';
    g.lineJoin = 'round'; g.strokeStyle = o.halo || HALO; g.lineWidth = o.hw || 3.5; g.strokeText(s, x, y); g.fillStyle = o.col || INK; g.fillText(s, x, y); if ('letterSpacing' in g) g.letterSpacing = '0px';
  }
  function town(t) {
    const x = sx(t.x), y = sy(t.y); if (x < -80 || y < -30 || x > view.w + 80 || y > view.h + 30) return;
    const big = t.rank === 1, r = big ? 5 : t.rank === 2 ? 4 : 3, on = t.id === show.pick;
    g.lineWidth = 1.4; g.strokeStyle = INK; g.fillStyle = '#fbf7ea';
    if (t.kind === 'fort') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = (i % 2 ? .62 : 1.45) * (r + 1); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = on ? '#e6bf62' : '#fbf7ea'; g.fill(); g.stroke(); }
    else if (t.kind === 'field') { g.lineWidth = 4.5; g.strokeStyle = HALO; for (const w of [0, 1]) { if (w) { g.lineWidth = 2; g.strokeStyle = '#8c2f27'; } g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); } }
    else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = on ? '#e6bf62' : '#fbf7ea'; g.fill(); g.stroke(); }
    if (on) { g.lineWidth = 2; g.strokeStyle = '#1f3f6b'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke(); }
  }
  /* Names go where there is room: right, left, above or below the town; a lesser town goes unnamed rather than overlap. */
  function names(list, taken) {
    for (const t of list) {
      const x = sx(t.x), y = sy(t.y); if (x < -80 || y < -30 || x > view.w + 80 || y > view.h + 30) continue;
      const size = t.rank === 1 ? 17 : t.rank === 2 ? 15 : 14, must = t.id === show.pick; g.font = (t.rank === 1 ? '600 ' : '400 ') + size + 'px Spectral, Georgia, serif';
      const w = g.measureText(t.name).width, h = size + 2;
      const spots = [[x + 10, y, 'left', x + 9, y - h / 2], [x - 10, y, 'right', x - 11 - w, y - h / 2], [x, y - 15, 'center', x - w / 2, y - 15 - h / 2], [x, y + 16, 'center', x - w / 2, y + 16 - h / 2]];
      const free = s => !taken.some(b => s[3] < b[0] + b[2] && s[3] + w > b[0] && s[4] < b[1] + b[3] && s[4] + h > b[1]);
      const s = spots.find(free) || (must ? spots[0] : null); if (!s) continue;
      taken.push([s[3], s[4], w, h]); text(t.name, s[0], s[1], size, { bold: t.rank === 1, align: s[2] });
    }
  }
  function roadPath(r, f0, f1) { const n = Math.max(2, Math.ceil(r.len * Math.abs(f1 - f0) / 3)); for (let i = 0; i <= n; i++) { const p = M.along(r, f0 + (f1 - f0) * i / n); g[i ? 'lineTo' : 'moveTo'](sx(p.x), sy(p.y)); } }
  function drawPlan(plan, firm) {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    for (const l of plan.legs) { const r = M.roads[l.road], f = l.done / r.cost; l.from === r.a ? roadPath(r, f, 1) : roadPath(r, 1 - f, 0); }
    g.strokeStyle = 'rgba(250,246,232,.9)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#1f3f6b'; g.lineWidth = 3.4; g.setLineDash(firm ? [] : [8, 7]); g.stroke(); g.setLineDash([]);
    /* a bead for each night on the road */
    let k = 0, base = 0; for (const l of plan.legs) { const r = M.roads[l.road], span = r.cost - l.done; while (k < plan.marks.length - 1 && plan.marks[k] <= base + span) { const d = l.done + plan.marks[k] - base, p = M.xy({ road: l.road, from: l.from, done: d }); g.beginPath(); g.arc(sx(p.x), sy(p.y), 4, 0, TAU); g.fillStyle = '#fbf7ea'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1f3f6b'; g.stroke(); k++; } base += span; }
  }
  /* The King's colours over a file of blue infantry */
  function drawArmy(p) {
    const x = Math.round(sx(p.x)), y = Math.round(sy(p.y)); g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(25,30,30,.3)'; g.beginPath(); g.ellipse(6, 3, 24, 7, 0, 0, TAU); g.fill();
    for (let i = 0; i < 5; i++) { const X = -16 + i * 8, Y = i % 2 ? 1 : -1; g.fillStyle = '#f1ead8'; g.fillRect(X - 2, Y - 5, 4, 6); g.fillStyle = '#23497d'; g.fillRect(X - 3, Y - 13, 6, 9); g.fillStyle = '#b03a30'; g.fillRect(X - 1, Y - 13, 2, 5); g.fillStyle = '#e8c39c'; g.fillRect(X - 2, Y - 16, 4, 3); g.fillStyle = '#17191d'; g.beginPath(); g.moveTo(X - 5, Y - 16); g.lineTo(X, Y - 20); g.lineTo(X + 5, Y - 16); g.fill(); }
    g.strokeStyle = '#3a2a18'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.stroke(); g.fillStyle = '#e6bf62'; g.beginPath(); g.arc(0, -54, 2.8, 0, TAU); g.fill();
    const flag = () => { g.beginPath(); g.moveTo(1, -51); g.bezierCurveTo(12, -56, 22, -45, 35, -50); g.lineTo(35, -27); g.bezierCurveTo(22, -22, 12, -33, 1, -28); g.closePath(); };
    flag(); g.fillStyle = '#fdfbf4'; g.fill(); g.strokeStyle = '#17191d'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#17191d'; g.save(); g.translate(18, -38.5);                                                    // the black eagle, much simplified
    g.beginPath(); g.ellipse(0, .5, 2.4, 5, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(-.6, -5.6, 1.9, 0, TAU); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(s * 5, -9, s * 11, -6); g.quadraticCurveTo(s * 9, -1, s * 9.5, 2.5); g.quadraticCurveTo(s * 5, .5, 0, 3); g.fill(); }
    g.beginPath(); g.moveTo(-1.5, 4); g.lineTo(-4, 9); g.lineTo(4, 9); g.lineTo(1.5, 4); g.fill(); g.fillStyle = '#e6bf62'; g.beginPath(); g.arc(-.6, -8.4, 1.3, 0, TAU); g.fill(); g.restore(); g.restore();
  }
  function drawFred(day) {
    const h = C.frederick(day), x = sx(h.x), y = sy(h.y); g.beginPath();
    for (let d = Math.max(0, day - 25), i = 0; d <= day; d++, i++) { const p = C.frederick(d); g[i ? 'lineTo' : 'moveTo'](sx(p.x), sy(p.y)); }
    g.strokeStyle = 'rgba(250,246,232,.8)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#a3352c'; g.lineWidth = 2; g.setLineDash([3, 5]); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fillStyle = '#a3352c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fbf7ea'; g.stroke();
    text('Frederick in 1757', x, y + 19, 15, { italic: true, align: 'center', col: '#8c2920' });
  }
  function draw() {
    const S = show.S, day = S ? S.day : 0, d = view.dpr; g.setTransform(d, 0, 0, d, 0, 0);
    const X = sx(BX), Y = sy(BY), W = BW * view.s, H = BH * view.s, [a, b, t] = blend(day);
    g.fillStyle = '#ddd3b6'; g.fillRect(0, 0, view.w, view.h); g.imageSmoothingQuality = 'high';
    const A = pic('map-' + a), B = pic('map-' + b); if (ready(A)) g.drawImage(A, X, Y, W, H); if (t && ready(B)) { g.globalAlpha = t; g.drawImage(B, X, Y, W, H); g.globalAlpha = 1; }
    if (!tint) paintTint(); g.drawImage(tint, X, Y, W, H);
    /* roads */
    g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (const r of M.roads) { r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); }
    const rw = clamp(view.s * .75, .9, 2.4); g.strokeStyle = 'rgba(252,246,226,.55)'; g.lineWidth = rw + 1.8; g.stroke(); g.strokeStyle = 'rgba(112,74,40,.78)'; g.lineWidth = rw; g.stroke();
    /* the province chosen */
    if (show.pick && show.pick[0] === '@') { ringPath(g, show.pick.slice(1), view.s, BX - X / view.s, BY - Y / view.s); g.fillStyle = 'rgba(230,191,98,.20)'; g.fill('evenodd'); g.strokeStyle = '#fbf7ea'; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = '#1f3f6b'; g.lineWidth = 2; g.stroke(); }
    const at = show.at || (S && M.xy(S.army.pos)), list = Object.values(towns).filter(shown).sort((p, q) => (q.id === show.pick) - (p.id === show.pick) || p.rank - q.rank);
    if (S && S.army.goal) drawPlan(C.plan(S, S.army.goal, S.army.pace) || { legs: [], marks: [] }, true); else if (show.plan) drawPlan(show.plan, false);
    for (const q of list) town(q);
    const taken = [[0, 0, view.pad[0], view.pad[1]]]; if (at) taken.push([sx(at.x) - 22, sy(at.y) - 58, 60, 62]);
    names(list, taken);
    /* province names only when far out enough that they help, and only where nothing else is written */
    for (const id in provinces) { const p = geo.provinces[id].at, n = provinces[id].name, x = sx(p[0]), y = sy(p[1]), size = clamp(view.s * 8.5, 13, 20); g.font = 'italic 400 ' + size + 'px Spectral, Georgia, serif'; if ('letterSpacing' in g) g.letterSpacing = '1px'; const w = g.measureText(n).width; if ('letterSpacing' in g) g.letterSpacing = '0px';
      if (taken.some(b => x - w / 2 - 4 < b[0] + b[2] && x + w / 2 + 4 > b[0] && y - 11 < b[1] + b[3] && y + 11 > b[1])) continue; taken.push([x - w / 2, y - 10, w, 20]); text(n, x, y, size, { italic: true, align: 'center', space: 1, col: 'rgba(60,48,28,.82)', halo: 'rgba(250,246,232,.55)', hw: 3 }); }
    if (S && show.fred) drawFred(day); if (at) drawArmy(at);
  }
  /* East Prussia, too far away for the main sheet */
  function drawEast(day) {
    const c = document.getElementById('eastMap'), e = c.getContext('2d'), [ex, ey, ew, eh] = geo.east.box, k = c.width / ew, i = pic('east-' + C.season(day)); if (!ready(i)) { i.onload = () => drawEast(day); return; }
    e.drawImage(i, 0, 0, c.width, c.height); e.textBaseline = 'middle'; e.lineJoin = 'round';
    const put = (s, x, y, f, al) => { e.font = f; e.textAlign = al; e.lineWidth = 7; e.strokeStyle = HALO; e.strokeText(s, x, y); e.fillStyle = INK; e.fillText(s, x, y); };
    for (const t of geo.east.towns.slice(0, 2)) { const x = (t.x - ex) * k, y = (t.y - ey) * k; e.beginPath(); e.arc(x, y, 7, 0, TAU); e.fillStyle = '#fbf7ea'; e.fill(); e.lineWidth = 3; e.strokeStyle = INK; e.stroke(); put(t.name, x + 16, y, '400 34px Spectral, Georgia, serif', 'left'); }
    put('East Prussia', c.width / 2, c.height - 34, 'italic 400 36px Spectral, Georgia, serif', 'center');
  }

  /* what lies under a finger or the mouse: a town's id if one is near, else '@' and the province's id (some share a name) */
  function hit(px, py, touch) {
    let best = null, bd = touch ? 26 : 16; for (const t of Object.values(towns)) if (shown(t)) { const d = Math.hypot(sx(t.x) - px, sy(t.y) - py); if (d < bd) { bd = d; best = t.id; } }
    if (best) return best; const m = toMap(px, py), p = M.provinceAt(m.x, m.y); return p && '@' + p;
  }
  function tick(dt) {
    const a = view.anim; if (a) { a.t = Math.min(1, a.t + dt / 600); const e = 1 - Math.pow(1 - a.t, 3); view.x = a.x0 + (a.x - a.x0) * e; view.y = a.y0 + (a.y - a.y0) * e; view.s = a.s0 + (a.s - a.s0) * e; fit(); if (a.t >= 1) view.anim = null; dirty = true; }
    if (dirty) { dirty = false; draw(); }
  }
  F.view = { cv, view, show, redraw, resize, zoom, pan, flyTo, follow, hit, tick, drawEast, sx, sy };
})();
