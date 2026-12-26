/* Leuthen — the command post: the view over the field, the mouse, the few instruments on the glass, and the chronicle at the end. */
(function () {
  'use strict';
  const L = globalThis.LEU, T = L.T, Sim = L.Sim, SCN = L.SCN, Paint = L.Paint, Troops = L.Troops, DT = Sim.DT;
  const $ = id => document.getElementById(id);
  const RATE = [0, 0.6, 1.8, 5];                 // minutes of battle per second of yours
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const present = Sim.present;
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const INFO = {}; for (const d of SCN.P.concat(SCN.A)) INFO[d.id] = d;
  const GOLD = '214,173,85', WINGS = Object.keys(SCN.wings);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let S = null, acc = 0, lastTs = 0, logShown = 0, lastDom = 0, seed = (Date.now() & 0x7fff) + 11;
  const sel = new Set();
  const ui = { speed: 0, mode: 'march', hidden: false, names: true, hint: false, started: false, ended: false, level: 1, hover: null, drag: null, pings: [], keys: {}, tool: null, sig: '', mouse: null, moved: false, help: false };
  const view = { s: 0.2, x: 0, y: 0, cw: 100, ch: 100, dpr: 1, min: 0.1, max: 48, ts: 0.2, ax: 0, ay: 0, awx: 0, awy: 0, anim: null };
  const canvas = $('map'), g = canvas.getContext('2d');

  /* ---------------- the view ---------------- */
  function clampView() {
    const vw = view.cw / view.s, vh = view.ch / view.s;
    view.x = vw >= T.W ? -(vw - T.W) / 2 : clamp(view.x, 0, T.W - vw);
    view.y = vh >= T.H ? -(vh - T.H) / 2 : clamp(view.y, 0, T.H - vh);
  }
  const centre = () => [view.x + view.cw / view.s / 2, view.y + view.ch / view.s / 2];
  function centerOn(wx, wy) { view.x = wx - view.cw / view.s / 2; view.y = wy - view.ch / view.s / 2; clampView(); }
  function zoomTo(s, sx, sy) { view.anim = null; view.ts = clamp(s, view.min, view.max); view.ax = sx; view.ay = sy; view.awx = view.x + sx / view.s; view.awy = view.y + sy / view.s; }
  function flyTo(wx, wy, s, dur) {
    const c = centre(); s = clamp(s == null ? view.s : s, view.min, view.max);
    if (still() || !dur) { view.anim = null; view.s = view.ts = s; centerOn(wx, wy); return; }
    view.anim = { t0: performance.now(), dur, fx: c[0], fy: c[1], fs: view.s, tx: wx, ty: wy, ts: s };
  }
  const wideS = () => clamp(view.cw / 7600, view.min * 1.15, 1);
  let sized = false;
  function resize() {
    const r = canvas.getBoundingClientRect(); if (r.width < 20 || r.height < 20) return;
    const c = centre();
    view.cw = r.width; view.ch = r.height; view.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * view.dpr); canvas.height = Math.round(r.height * view.dpr);
    view.min = Math.min(r.width / T.W, r.height / T.H); Paint.setDpr(view.dpr);
    if (!sized) { sized = true; view.s = view.ts = wideS(); const p = T.K(-2.3, -1.3); centerOn(p.x, p.y); }
    else { view.s = clamp(view.s, view.min, view.max); view.ts = clamp(view.ts, view.min, view.max); centerOn(c[0], c[1]); }
    const m = $('mini'), mr = m.getBoundingClientRect(); m.width = Math.round(mr.width * view.dpr); m.height = Math.round(mr.height * view.dpr); miniBase = null;
  }
  const X = wx => (wx - view.x) * view.s * view.dpr, Y = wy => (wy - view.y) * view.s * view.dpr;
  const world = p => ({ x: view.x + p.x / view.s, y: view.y + p.y / view.s });

  /* ---------------- ground the enemy cannot see ---------------- */
  const vs = { busy: false, row: 0, obs: null, range: 0, tmp: null, t: -99, canvas: null };
  function vsKick() { vs.obs = Sim.observers(S, 'A'); vs.range = T.visRange(S.t); vs.row = 0; vs.tmp = new Uint8Array(T.VNX * T.VNY); vs.busy = true; vs.t = S.t; }
  function vsWork(rows) {
    if (!vs.busy) return;
    const { VNX, VNY, VC } = T; let n = 0;
    while (vs.row < VNY && n < rows) {
      const j = vs.row;
      for (let i = 0; i < VNX; i++) {
        const x = (i + 0.5) * VC, y = (j + 0.5) * VC; let seen = 0;
        for (let k = 0; k < vs.obs.length; k++) { const o = vs.obs[k], d = Math.hypot(o.x - x, o.y - y); if (d > vs.range) continue; if (T.los(o.x, o.y, o.h, x, y, 2.2)) { seen = 1; break; } }
        vs.tmp[j * VNX + i] = seen;
      }
      vs.row++; n++;
    }
    if (vs.row >= VNY) {
      vs.busy = false;
      if (!vs.canvas) { vs.canvas = document.createElement('canvas'); vs.canvas.width = VNX; vs.canvas.height = VNY; }
      let a = new Float32Array(VNX * VNY), b = new Float32Array(VNX * VNY);
      for (let n2 = 0; n2 < a.length; n2++) a[n2] = vs.tmp[n2] ? 0 : 1;
      for (let pass = 0; pass < 2; pass++) {       // soften the edge so it reads as shadow, not as squares
        for (let j = 0; j < VNY; j++) for (let i = 0; i < VNX; i++) {
          let sum = 0, cnt = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= VNX || jj >= VNY) continue; sum += a[jj * VNX + ii]; cnt++; }
          b[j * VNX + i] = sum / cnt;
        }
        const t2 = a; a = b; b = t2;
      }
      const c = vs.canvas.getContext('2d'), img = c.createImageData(VNX, VNY);
      for (let n2 = 0; n2 < VNX * VNY; n2++) { img.data[n2 * 4] = 26; img.data[n2 * 4 + 1] = 40; img.data[n2 * 4 + 2] = 104; img.data[n2 * 4 + 3] = Math.round(a[n2] * 112); }
      c.putImageData(img, 0, 0);
    }
  }

  /* ---------------- drawing over and under the troops ---------------- */
  function trace(sh, grow) {             // the outline of a formation; returns a stroke width for columns
    const k = view.s * view.dpr, dp = view.dpr;
    g.beginPath();
    if (sh.col) { for (let i = 0; i < sh.pts.length; i += 2) { const x = X(sh.pts[i]), y = Y(sh.pts[i + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } return Math.max(sh.w * k, 5 * dp) + grow * 2; }
    const c = Math.cos(sh.face), s = Math.sin(sh.face), hd = Math.max(sh.d * k / 2, 4 * dp) + grow, hw = Math.max(sh.w * k / 2, 4 * dp) + grow, cx = X(sh.x), cy = Y(sh.y);
    if (sh.round) { g.ellipse(cx, cy, hd, hw, sh.face, 0, TAU); return 0; }
    g.moveTo(cx + c * hd - s * hw, cy + s * hd + c * hw); g.lineTo(cx + c * hd + s * hw, cy + s * hd - c * hw); g.lineTo(cx - c * hd + s * hw, cy - s * hd - c * hw); g.lineTo(cx - c * hd - s * hw, cy - s * hd + c * hw); g.closePath();
    return 0;
  }
  function ring(u, k, fill, stroke, grow) {
    const sh = Troops.shape(u, k), w = trace(sh, grow), dp = view.dpr;
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (w) { g.strokeStyle = stroke; g.lineWidth = w + 3 * dp; g.stroke(); g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; g.lineWidth = w; g.stroke(); g.globalCompositeOperation = 'source-over'; return; }
    g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 1.5 * dp; g.stroke();
  }
  function ghost(x, y, face, w, pend, col) {   // where a formation has been told to stand
    const k = view.s * view.dpr, dp = view.dpr, c = Math.cos(face), s = Math.sin(face), hw = Math.max(w * k / 2, 5 * dp), hd = Math.max(5 * k, 3 * dp), cx = X(x), cy = Y(y);
    g.beginPath(); g.moveTo(cx + c * hd - s * hw, cy + s * hd + c * hw); g.lineTo(cx + c * hd + s * hw, cy + s * hd - c * hw); g.lineTo(cx - c * hd + s * hw, cy - s * hd - c * hw); g.lineTo(cx - c * hd - s * hw, cy - s * hd + c * hw); g.closePath();
    g.fillStyle = 'rgba(' + col + ',.12)'; g.fill(); g.strokeStyle = 'rgba(' + col + ',.95)'; g.lineWidth = 1.4 * dp; g.setLineDash(pend ? [5 * dp, 4 * dp] : []); g.stroke(); g.setLineDash([]);
    const t = hd + 7 * dp; g.beginPath(); g.moveTo(cx + c * t - s * 4 * dp, cy + s * t + c * 4 * dp); g.lineTo(cx + c * (t + 6 * dp), cy + s * (t + 6 * dp)); g.lineTo(cx + c * t + s * 4 * dp, cy + s * t - c * 4 * dp); g.strokeStyle = 'rgba(' + col + ',.95)'; g.stroke();
  }
  function arrow(pts, col, width, dash) {
    const dp = view.dpr; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = width * dp; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash ? [9 * dp, 7 * dp] : []);
    g.beginPath(); pts.forEach((p, i) => { if (i) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); }); g.stroke(); g.setLineDash([]);
    const a = pts[pts.length - 2], b = pts[pts.length - 1], an = Math.atan2(Y(b.y) - Y(a.y), X(b.x) - X(a.x)), h = (6 + width * 2.4) * dp;
    g.beginPath(); g.moveTo(X(b.x) + Math.cos(an) * h * 0.6, Y(b.y) + Math.sin(an) * h * 0.6); g.lineTo(X(b.x) - Math.cos(an - 0.5) * h, Y(b.y) - Math.sin(an - 0.5) * h); g.lineTo(X(b.x) - Math.cos(an + 0.5) * h, Y(b.y) - Math.sin(an + 0.5) * h); g.closePath(); g.fill();
  }
  function label(text, x, y, size, italic, col) {
    const dp = view.dpr; g.font = (italic ? 'italic ' : '') + '500 ' + size * dp + 'px Spectral, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(243,246,248,.82)'; g.lineWidth = 3.4 * dp; g.strokeText(text, x, y); g.fillStyle = col || '#27303d'; g.fillText(text, x, y);
  }
  function drawUnder(k) {
    const dp = view.dpr, W = canvas.width, H = canvas.height;
    if (ui.hidden && vs.canvas) {
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(vs.canvas, view.x / T.VC, view.y / T.VC, view.cw / view.s / T.VC, view.ch / view.s / T.VC, 0, 0, W, H);
    }
    if (ui.hint) {
      const M = SCN.fredericksMarch, K = p => T.K(p[0], p[1]);
      arrow(M.feint.map(K), 'rgba(' + GOLD + ',.9)', 3, true); arrow(M.route.map(K), 'rgba(' + GOLD + ',.95)', 4, true);
      for (const b of M.blows) arrow(b.map(K), 'rgba(190,48,58,.92)', 5, false);
      const f = K(M.feint[0]), r = K(M.route[2]), b = K(M.blows[0][0]);
      label('the feint', X(f.x), Y(f.y) - 14 * dp, 13, true); label('the march, out of sight', X(r.x) - 12 * dp, Y(r.y), 13, true); label('the blow', X(b.x), Y(b.y) + 16 * dp, 13, true);
    }
    if (ui.hover && !sel.has(ui.hover)) { const u = Sim.unit(S, ui.hover); if (u && present(u)) ring(u, k, u.side === 'P' ? 'rgba(255,255,255,.2)' : 'rgba(224,98,106,.22)', u.side === 'P' ? 'rgba(255,255,255,.85)' : 'rgba(224,98,106,.9)', 3 * dp); }
    const few = sel.size <= 8;
    for (const id of sel) {
      const u = Sim.unit(S, id); if (!u || !present(u)) continue;
      ring(u, k, 'rgba(' + GOLD + ',.28)', 'rgba(' + GOLD + ',1)', 3 * dp);
      const o = Sim.pending(S, u); let dest = null, face = null;
      if (o) { if (o.mode !== 'hold') { dest = o.dest; face = o.face; } } else if (u.dest && u.state === 'ok') { dest = u.dest; face = u.faceTo; }
      if (!dest) continue;
      if (face == null) face = Math.atan2(dest.y - u.y, dest.x - u.x);
      if (few) { g.strokeStyle = 'rgba(' + GOLD + ',.55)'; g.lineWidth = 1.2 * dp; g.setLineDash(o ? [4 * dp, 5 * dp] : []); g.beginPath(); g.moveTo(X(lerp(u.px, u.x, k)), Y(lerp(u.py, u.y, k))); g.lineTo(X(dest.x), Y(dest.y)); g.stroke(); g.setLineDash([]); }
      ghost(dest.x, dest.y, face, u.kind === 'hq' ? 30 : Sim.lineWidth(u), !!o, GOLD);
    }
  }
  function drawOver(k, now) {
    const dp = view.dpr, W = canvas.width, H = canvas.height;
    for (const c of S.couriers) {         // the aides, riding
      if (c.side !== 'P' || c.wait != null) continue;
      const x = lerp(c.px, c.x, k), y = lerp(c.py, c.y, k), an = Math.atan2(c.y - c.py, c.x - c.px);
      if (view.s >= 3.4) Troops.rider(g, view, x, y, an, 'P');
      else { g.fillStyle = 'rgba(20,20,26,.8)'; g.beginPath(); g.arc(X(x), Y(y), 3.6 * dp, 0, TAU); g.fill(); g.fillStyle = 'rgb(' + GOLD + ')'; g.beginPath(); g.arc(X(x), Y(y), 2.4 * dp, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(' + GOLD + ',.6)'; g.lineWidth = 1.2 * dp; g.beginPath(); g.moveTo(X(x) - Math.cos(an) * 5 * dp, Y(y) - Math.sin(an) * 5 * dp); g.lineTo(X(x) - Math.cos(an) * 15 * dp, Y(y) - Math.sin(an) * 15 * dp); g.stroke();
    }
    const d = ui.drag;
    if (d && d.moved && d.kind === 'box') {
      const x0 = Math.min(d.x0, d.x) * dp, y0 = Math.min(d.y0, d.y) * dp, w = Math.abs(d.x - d.x0) * dp, h = Math.abs(d.y - d.y0) * dp;
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, y0, w, h); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.2 * dp; g.setLineDash([5 * dp, 4 * dp]); g.strokeRect(x0, y0, w, h); g.setLineDash([]);
    }
    if (d && d.moved && d.kind === 'line') {   // the line being drawn, and where each formation will stand on it
      const a = { x: d.wx0, y: d.wy0 }, b = world(d), plan = Sim.planLine(S, live().filter(id => id !== 'king'), a, b), col = ui.mode === 'attack' ? '224,98,106' : GOLD;
      g.strokeStyle = 'rgba(' + col + ',.9)'; g.lineWidth = 1.5 * dp; g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke();
      for (const p of plan) ghost(p.x, p.y, p.face, p.w, false, col);
    }
    for (let i = ui.pings.length - 1; i >= 0; i--) {
      const p = ui.pings[i], t = (now - p.t) / 520; if (t > 1) { ui.pings.splice(i, 1); continue; }
      g.strokeStyle = 'rgba(' + p.col + ',' + (1 - t) + ')'; g.lineWidth = 2 * dp; g.beginPath(); g.arc(X(p.x), Y(p.y), (5 + t * 16) * dp, 0, TAU); g.stroke();
    }
    if (ui.names && view.s < 6) {
      for (const v of T.villages) { const x = X(v.x), y = Y(v.y) + (v.b * view.s + 13) * dp; if (x > -80 && y > -20 && x < W + 80 && y < H + 20) label(v.name, x, y, view.s < 0.16 ? 12 : 14, false); }
      if (view.s > 0.12) for (const h of T.hills) { if (!h.name) continue; const x = X(h.x), y = Y(h.y); if (x > -80 && y > -20 && x < W + 80 && y < H + 20) label(h.name, x, y, 12, true, '#3d4756'); }
      if (view.s > 0.16) for (const w of T.woods) { if (!w.name) continue; const x = X(w.x), y = Y(w.y); if (x > -80 && y > -20 && x < W + 80 && y < H + 20) label(w.name, x, y, 12, true, '#1f3327'); }
    }
    const dusk = clamp((S.t - 930) / 90, 0, 1) * 0.46;
    if (dusk > 0) { g.fillStyle = 'rgba(8,12,36,' + dusk + ')'; g.fillRect(0, 0, W, H); }
  }
  function draw(k, now) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const out = view.x < 0 || view.y < 0;
    if (out) { g.fillStyle = '#0d1117'; g.fillRect(0, 0, canvas.width, canvas.height); g.save(); g.beginPath(); g.rect(X(0), Y(0), T.W * view.s * view.dpr, T.H * view.s * view.dpr); g.clip(); }
    Paint.drawMap(g, view);
    drawUnder(k);
    Troops.draw(g, view, S, k, now / 1000);
    drawOver(k, now);
    if (out) g.restore();
  }

  /* ---------------- the small map ---------------- */
  let miniBase = null;
  function drawMini() {
    const m = $('mini'), c = m.getContext('2d'), w = m.width, h = m.height; if (!w) return;
    if (!miniBase || miniBase.season !== Paint.season) { const b = document.createElement('canvas'); b.width = w; b.height = h; const bc = b.getContext('2d'); bc.imageSmoothingQuality = 'high'; bc.drawImage(Paint.overview(), 0, 0, w, h); miniBase = { c: b, season: Paint.season }; }
    c.drawImage(miniBase.c, 0, 0);
    if (ui.hidden && vs.canvas) c.drawImage(vs.canvas, 0, 0, w, h);
    const k = w / T.W, dp = view.dpr;
    for (const u of S.units) {
      if (!present(u)) continue;
      const x = u.x * k, y = u.y * k;
      if (u.kind === 'hq') { c.fillStyle = '#111'; c.beginPath(); c.arc(x, y, 3.4 * dp, 0, TAU); c.fill(); c.fillStyle = u.side === 'P' ? 'rgb(' + GOLD + ')' : '#e0626a'; c.beginPath(); c.arc(x, y, 2.3 * dp, 0, TAU); c.fill(); continue; }
      const len = Math.max(3.5 * dp, Sim.frontage(u) * k), th = (u.state === 'rout' ? 1.2 : 2) * dp;
      c.save(); c.translate(x, y); c.rotate(u.face); c.fillStyle = sel.has(u.id) ? 'rgb(' + GOLD + ')' : u.side === 'P' ? '#1c4aa6' : '#b3262d'; c.globalAlpha = u.state === 'rout' ? 0.5 : 1; c.fillRect(-th / 2, -len / 2, th, len); c.restore();
    }
    const vx = view.x * k, vy = view.y * k, vw = view.cw / view.s * k, vh = view.ch / view.s * k;
    c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3 * dp; c.strokeRect(vx, vy, vw, vh); c.strokeStyle = '#fff'; c.lineWidth = 1.4 * dp; c.strokeRect(vx, vy, vw, vh);
  }
  function miniGo(e) { const r = $('mini').getBoundingClientRect(); view.anim = null; centerOn((e.clientX - r.left) / r.width * T.W, (e.clientY - r.top) / r.height * T.H); view.ts = view.s; }
  $('mini').addEventListener('pointerdown', e => { e.preventDefault(); $('mini').setPointerCapture(e.pointerId); miniGo(e); });
  $('mini').addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') miniGo(e); });

  /* ---------------- the instruments ---------------- */
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function say(text, kind, x, y, ms) {
    const box = $('news'), b = el('button', kind || '', text);
    if (x || y) b.addEventListener('click', () => { flyTo(x, y, Math.max(view.s, 1.2), 700); ui.pings.push({ x, y, t: performance.now() + 700, col: '255,255,255' }); });
    box.appendChild(b); while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => b.classList.add('out'), (ms || 6000) - 800); setTimeout(() => b.remove(), ms || 6000);
  }
  function mood(u) {
    if (u.state === 'rout') return ['Broken', 'var(--bad)'];
    if (u.state !== 'ok') return ['Gone', 'var(--bad)'];
    if (u.spent) return ['Rallied, brittle', 'var(--warn)'];
    if (u.mor < 45) return ['Shaken', 'var(--warn)'];
    if (u.mor < u.mor0 * 0.72) return ['Tried', 'var(--warn)'];
    return ['Steady', 'var(--good)'];
  }
  function doing(u) {
    if (u.state === 'rout') return 'Running';
    if (u.kind === 'hq') return u.dest ? 'Riding' : 'Watching';
    if (u.kind === 'art') { if (u.setup > 0) return u.limbered ? 'Unlimbering' : 'Limbering up'; if (u.limbered) return u.dest ? 'On the road' : 'Limbered, waiting'; return S.t - u.fireT < 1 ? 'Firing' : 'In battery'; }
    if (u.melee) return 'In the mêlée';
    if (S.t - u.fireT < 1) return 'Firing';
    if (u.deploy > 0) return 'Forming line';
    if (u.dest) return u.col ? 'Marching in column' : u.mode === 'attack' ? 'Advancing in line' : 'Moving';
    return u.mode === 'attack' ? 'Standing, ready' : 'Standing';
  }
  const live = () => [...sel].filter(id => { const u = Sim.unit(S, id); return u && u.state === 'ok'; });
  const cards = new Map();
  function buildTray() {
    const tray = $('tray'); tray.textContent = ''; cards.clear();
    const ids = [...sel].filter(id => { const u = Sim.unit(S, id); return u && present(u); });
    if (!ids.length) {
      const lead = el('div', 'lead'); lead.appendChild(el('b', null, 'Your army')); lead.appendChild(el('span', null, matchMedia('(pointer:coarse)').matches ? 'Tap a formation to choose it' : 'Click a formation, or drag a box')); tray.appendChild(lead);
      const box = el('div'); box.id = 'cards'; tray.appendChild(box);
      const chip = (name, sub, key, ids2) => { const b = el('button', 'chip'); const kb = el('kbd', null, key); b.appendChild(kb); b.appendChild(document.createTextNode(name)); const sm = el('small', null, sub); b.appendChild(sm); b.addEventListener('click', e => choose(ids2(), e.shiftKey)); b.addEventListener('dblclick', () => focusOn(ids2())); box.appendChild(b); return sm; };
      WINGS.forEach((w, i) => { const mine = () => S.units.filter(u => u.side === 'P' && u.wing === w && u.state === 'ok').map(u => u.id); cards.set('w:' + w, { sub: chip(SCN.wings[w].name, '', String(i + 1), mine), wing: w }); });
      chip('The King', 'orders ride from him', 'K', () => ['king']);
      chip('All', 'the whole army', 'Ctrl A', () => S.units.filter(u => u.side === 'P' && u.state === 'ok').map(u => u.id));
      return;
    }
    const lead = el('div', 'lead'); cards.set('lead', { b: lead.appendChild(el('b')), s: lead.appendChild(el('span')) }); tray.appendChild(lead);
    const seg = el('div', 'seg');
    const mb = (mode, name, sub, title) => { const b = el('button'); b.textContent = name; b.appendChild(el('small', null, sub)); b.title = title; b.setAttribute('aria-pressed', String(ui.mode === mode)); b.addEventListener('click', () => { ui.mode = mode; ui.sig = ''; }); seg.appendChild(b); };
    mb('march', 'March', 'in column', 'Right-click sends them marching in column: fast, but helpless if caught (M)');
    mb('attack', 'Attack', 'in line', 'Right-click sends them forward in line of battle, to fight what they meet (X)');
    const hb = el('button', null, 'Halt'); hb.appendChild(el('small', null, 'stand')); hb.title = 'Stop where they are (H)'; hb.addEventListener('click', halt); seg.appendChild(hb);
    const rb = el('button', null, 'Recall'); rb.appendChild(el('small', null, 'the rider')); rb.title = 'Call back an order still on its way (Backspace)'; rb.addEventListener('click', recall); seg.appendChild(rb); cards.set('recall', rb);
    tray.appendChild(seg);
    const tt = el('div', 'seg'); tt.id = 'touch';
    for (const [tool, name, sub] of [['box', 'Box', 'choose'], ['line', 'Line', 'draw']]) { const b = el('button', null, name); b.appendChild(el('small', null, sub)); b.setAttribute('aria-pressed', String(ui.tool === tool)); b.addEventListener('click', () => { ui.tool = ui.tool === tool ? null : tool; ui.sig = ''; }); tt.appendChild(b); }
    tray.appendChild(tt);
    const box = el('div'); box.id = 'cards'; tray.appendChild(box);
    for (const id of ids) {
      const u = Sim.unit(S, id), b = el('button', 'card'); b.title = u.name;
      const rec = { el: b, name: b.appendChild(el('b', null, INFO[id].short || u.name)), men: b.appendChild(el('span')), st: b.appendChild(el('span')), bar: b.appendChild(el('i')) };
      b.addEventListener('click', e => { if (e.shiftKey) { sel.delete(id); ui.sig = ''; } else choose([id]); });
      b.addEventListener('dblclick', () => focusOn([id]));
      box.appendChild(b); cards.set(id, rec);
    }
  }
  function refreshTray() {
    const ids = [...sel].filter(id => { const u = Sim.unit(S, id); return u && present(u); });
    for (const id of [...sel]) if (!ids.includes(id)) sel.delete(id);
    const sig = ids.join(',') + '|' + ui.mode + '|' + ui.tool;
    if (sig !== ui.sig) { ui.sig = sig; buildTray(); }
    if (!ids.length) {
      for (const [key, c] of cards) { if (!c.wing) continue; let men = 0, guns = 0; for (const u of S.units) if (u.side === 'P' && u.wing === c.wing && u.state === 'ok') { men += u.men; guns += u.guns; } c.sub.textContent = guns ? fmt(guns) + ' guns' : men ? fmt(men) + ' men' : 'gone'; }
      return;
    }
    let men = 0, pend = false;
    for (const id of ids) {
      const u = Sim.unit(S, id), c = cards.get(id), md = mood(u), eta = Sim.eta(S, u); if (u.kind !== 'hq') men += u.men; if (eta != null) pend = true;
      c.men.textContent = (u.kind === 'art' ? fmt(u.guns) + ' guns' : u.kind === 'hq' ? 'Headquarters' : fmt(u.men)) + ' · ' + md[0];
      c.st.textContent = eta != null ? 'Rider, ' + Math.max(1, Math.ceil(eta)) + ' min' : doing(u) + (u.state === 'ok' && !u.seen && u.kind !== 'hq' ? ' · unseen' : '');
      c.el.className = 'card' + (eta != null ? ' rider' : u.state !== 'ok' ? ' bad' : '');
      c.bar.style.setProperty('--m', clamp(u.mor / u.mor0 * 100, 4, 100) + '%'); c.bar.style.setProperty('--mc', md[1]);
    }
    const ld = cards.get('lead'); ld.b.textContent = ids.length === 1 ? Sim.unit(S, ids[0]).name : ids.length + ' formations, ' + fmt(men) + ' men';
    ld.s.textContent = matchMedia('(pointer:coarse)').matches ? 'Tap the ground to send them' : 'Right-click sends · right-drag draws their line';
    cards.get('recall').disabled = !pend;
  }
  function renderTop() {
    $('clock').textContent = Sim.clock(S.t); $('clock').classList.toggle('dusk', S.t >= 930);
    const p = Sim.strength(S, 'P'), a = Sim.strength(S, 'A');
    $('pNow').textContent = fmt(p.now); $('aNow').textContent = fmt(a.now);
    $('pBar').style.width = clamp((1 - p.lost) * 100, 0, 100) + '%'; $('aBar').style.width = clamp((1 - a.lost) * 100, 0, 100) + '%';
    $('pBrk').style.left = (1 - Sim.BREAK.P) * 100 + '%'; $('aBrk').style.left = (1 - Sim.BREAK.A) * 100 + '%';
  }
  function renderLog() {
    const ol = $('log');
    for (; logShown < S.log.length; logShown++) {
      const e = S.log[logShown], li = el('li', e.kind);
      li.appendChild(el('time', null, Sim.clock(e.t))); li.appendChild(el('span', null, e.text));
      if (e.x || e.y) li.addEventListener('click', () => { flyTo(e.x, e.y, Math.max(view.s, 1.2), 700); });
      ol.insertBefore(li, ol.firstChild);
      if (ui.started && e.kind !== 'info' && S.t > 661) say(e.text, e.kind, e.x, e.y);
    }
    while (ol.children.length > 40) ol.removeChild(ol.lastChild);
  }
  function setSpeed(n) {
    ui.speed = n; if (n) ui.lastSpeed = n;
    for (let i = 0; i < 4; i++) $('sp' + i).setAttribute('aria-pressed', String(i === n));
  }
  function tip() {
    const t = $('tip'), u = ui.hover && !ui.drag ? Sim.unit(S, ui.hover) : null;
    if (!u || !present(u) || !ui.mouse) { t.classList.remove('on'); return; }
    const md = mood(u); t.textContent = '';
    t.appendChild(el('b', null, u.name)); t.appendChild(el('span', null, '  ' + (u.kind === 'art' ? fmt(u.guns) + ' guns' : u.kind === 'hq' ? '' : fmt(u.men) + ' men') + (u.kind === 'hq' ? '' : ' · ') + md[0] + (u.side === 'P' ? ' · ' + doing(u) : '')));
    const w = t.offsetWidth; t.style.transform = 'translate(' + clamp(ui.mouse.x + 16, 6, view.cw - w - 6) + 'px,' + clamp(ui.mouse.y + 18, 6, view.ch - 40) + 'px)'; t.classList.add('on');
  }

  /* ---------------- choosing and ordering ---------------- */
  function choose(ids, add) { if (!add) sel.clear(); for (const id of ids) sel.add(id); ui.sig = ''; }
  function focusOn(ids) { let x = 0, y = 0, n = 0; for (const id of ids) { const u = Sim.unit(S, id); if (u) { x += u.x; y += u.y; n++; } } if (n) flyTo(x / n, y / n, Math.max(view.s, 0.9), 600); }
  const ping = (x, y, col) => ui.pings.push({ x, y, t: performance.now(), col: col || GOLD });
  function nudge() { if (ui.speed === 0 && S.t === SCN.history.start && !ui.nudged) { ui.nudged = true; say('The riders wait on the clock. Press Space or ▶ to let it run.', '', 0, 0, 7000); } }
  function send(x, y, mode) {
    const ids = live(); if (!ids.length) return;
    if (ids.includes('king')) Sim.issueOrder(S, 'P', 'king', { mode: 'march', dest: { x, y }, face: null });
    const rest = ids.filter(id => id !== 'king');
    if (rest.length) Sim.orderGroup(S, 'P', rest, { mode, dest: { x, y }, form: 'keep', face: null });
    ping(x, y, mode === 'attack' ? '224,98,106' : GOLD); if (rest.length) nudge();
  }
  function sendLine(a, b) {
    const rest = live().filter(id => id !== 'king'); if (!rest.length) return;
    Sim.orderLine(S, 'P', rest, a, b, ui.mode); ping((a.x + b.x) / 2, (a.y + b.y) / 2, ui.mode === 'attack' ? '224,98,106' : GOLD); nudge();
  }
  function halt() { const rest = live().filter(id => id !== 'king'); if (sel.has('king')) Sim.issueOrder(S, 'P', 'king', { mode: 'hold', dest: null, face: null }); if (rest.length) Sim.orderGroup(S, 'P', rest, { mode: 'hold', dest: null }); }
  function recall() { Sim.recall(S, 'P', live()); }
  const tol = () => Math.max(14, 12 / view.s);
  function click(p, shift) {
    const w = world(p), u = Troops.pick(S, w.x, w.y, tol());
    if (u && u.side === 'P') { if (shift) { if (sel.has(u.id)) sel.delete(u.id); else sel.add(u.id); ui.sig = ''; } else choose([u.id]); }
    else if (!u && !shift) choose([]);
  }
  function rightClick(w) {
    if (!live().length) return;
    const u = Troops.pick(S, w.x, w.y, tol(), 'A');
    if (u) send(u.x, u.y, 'attack'); else send(w.x, w.y, ui.mode);
  }
  function tap(p) {                       // a finger has no right button
    const w = world(p), u = Troops.pick(S, w.x, w.y, Math.max(24, 22 / view.s));
    if (u && u.side === 'P') { choose([u.id]); return; }
    if (!live().length) return;
    if (u) send(u.x, u.y, 'attack'); else send(w.x, w.y, ui.mode);
  }
  function boxSelect(a, b, add) {
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), ids = [], inside = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    for (const u of S.units) {
      if (u.side !== 'P' || u.state !== 'ok') continue;
      const sh = Troops.shape(u, 1); let hit = false;
      if (sh.col) { for (let i = 0; i < sh.pts.length && !hit; i += 2) hit = inside(sh.pts[i], sh.pts[i + 1]); }
      else { const e = Sim.ends(u); for (const t of [0, 0.25, 0.5, 0.75, 1]) if (inside(lerp(e[0], e[2], t), lerp(e[1], e[3], t))) { hit = true; break; } }
      if (hit) ids.push(u.id);
    }
    choose(ids, add);
  }

  /* the mouse: left chooses, right commands, the wheel zooms; a finger pans, taps, and pinches */
  const ptrs = new Map(); let pinch = null;
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (!ui.started) return;
    canvas.setPointerCapture(e.pointerId); const p = at(e), w = world(p); ptrs.set(e.pointerId, p); $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false');
    if (e.pointerType === 'touch') {
      if (ptrs.size === 2) { const q = [...ptrs.values()]; pinch = { d: Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), s: view.s }; ui.drag = null; return; }
      ui.drag = { kind: ui.tool || 'pan', touch: true, x0: p.x, y0: p.y, x: p.x, y: p.y, wx0: w.x, wy0: w.y, vx: view.x, vy: view.y, moved: false }; return;
    }
    if (e.button === 1) e.preventDefault();   // no autoscroll circle under the middle button
    const kind = e.button === 1 ? 'pan' : e.button === 2 ? (live().some(id => id !== 'king') ? 'line' : 'pan') : 'box';
    ui.drag = { kind, right: e.button === 2, x0: p.x, y0: p.y, x: p.x, y: p.y, wx0: w.x, wy0: w.y, vx: view.x, vy: view.y, moved: false, shift: e.shiftKey };
  });
  canvas.addEventListener('pointermove', e => {
    const p = at(e); ui.mouse = p; ui.moved = true;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
    if (pinch && ptrs.size === 2) { const q = [...ptrs.values()], d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y); zoomTo(pinch.s * d / pinch.d, (q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2); view.s = view.ts; view.x = view.awx - view.ax / view.s; view.y = view.awy - view.ay / view.s; clampView(); return; }
    const d = ui.drag; if (!d) return;
    d.x = p.x; d.y = p.y; if (!d.moved && Math.hypot(p.x - d.x0, p.y - d.y0) > (d.touch ? 9 : 5)) d.moved = true;
    if (d.kind === 'pan' && d.moved) { view.anim = null; view.x = d.vx - (p.x - d.x0) / view.s; view.y = d.vy - (p.y - d.y0) / view.s; clampView(); view.ts = view.s; }
  });
  function lift(e) {
    const p = at(e); ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; ui.drag = null; return; }
    const d = ui.drag; ui.drag = null; if (!d) return;
    const a = { x: d.wx0, y: d.wy0 }, b = world(p);
    if (d.kind === 'box') { if (d.moved) boxSelect(a, b, e.shiftKey || d.shift); else if (d.touch) tap(p); else click(p, e.shiftKey); }
    else if (d.kind === 'line') { if (d.moved && Math.hypot(b.x - a.x, b.y - a.y) > Math.max(40, 14 / view.s)) sendLine(a, b); else if (d.touch) tap(p); else rightClick(b); }
    else if (!d.moved) { if (d.touch) tap(p); else if (d.right) rightClick(b); }
    if (d.touch && ui.tool && d.moved) { ui.tool = null; ui.sig = ''; }
  }
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; ui.drag = null; });
  canvas.addEventListener('pointerleave', () => { ui.mouse = null; ui.hover = null; });
  canvas.addEventListener('dblclick', e => { const w = world(at(e)), u = Troops.pick(S, w.x, w.y, tol(), 'P'); if (u) choose(u.kind === 'hq' ? ['king'] : S.units.filter(v => v.side === 'P' && v.wing === u.wing && v.state === 'ok').map(v => v.id)); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!ui.started) return; const p = at(e), f = Math.exp(-clamp(e.deltaY * (e.deltaMode ? 33 : 1), -240, 240) * (e.ctrlKey ? 0.012 : 0.0022)); zoomTo(view.ts * f, p.x, p.y); }, { passive: false });

  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'Escape') { if (!$('menu').hidden) { $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false'); } else if (ui.help) closeHelp(); else choose([]); return; }
    if (!ui.started || ui.help || !$('chron').hidden) return;
    if ((e.ctrlKey || e.metaKey) && key === 'a') { e.preventDefault(); choose(S.units.filter(u => u.side === 'P' && u.state === 'ok').map(u => u.id)); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (key === ' ') { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); setSpeed(ui.speed ? 0 : (ui.lastSpeed || 1)); }
    else if (key === '+' || key === '=') setSpeed(Math.min(3, Math.max(1, ui.speed + 1)));
    else if (key === '-' || key === '_') setSpeed(Math.max(0, ui.speed - 1));
    else if (key >= '1' && key <= '7') { const w = WINGS[+key - 1]; if (w) choose(S.units.filter(u => u.side === 'P' && u.wing === w && u.state === 'ok').map(u => u.id), e.shiftKey); }
    else if (key === 'k') choose(['king'], e.shiftKey);
    else if (key === 'm') { ui.mode = 'march'; ui.sig = ''; }
    else if (key === 'h') halt();
    else if (key === 'Backspace' || key === 'Delete') recall();
    else if (key === 'v') toggle('hidden');
    else if (key === 'n') toggle('names');
    else if (key === 'f') toggle('hint');
    else if (key === 'Home' || key === '0') flyTo(T.W / 2, T.H / 2, view.min, 600);
    else if (key === 'x') { ui.mode = 'attack'; ui.sig = ''; }
    if ('wasd'.includes(key) || key.startsWith('Arrow')) { ui.keys[key] = true; if (key.startsWith('Arrow')) e.preventDefault(); }
  });
  addEventListener('keyup', e => { const key = e.key.length === 1 ? e.key.toLowerCase() : e.key; delete ui.keys[key]; });
  addEventListener('blur', () => { ui.keys = {}; });

  for (let i = 0; i < 4; i++) $('sp' + i).addEventListener('click', () => setSpeed(i));
  function toggle(name, v) { ui[name] = v == null ? !ui[name] : v; $('optHidden').checked = ui.hidden; $('optNames').checked = ui.names; $('optHint').checked = ui.hint; if (name === 'hidden' && ui.hidden) { vsKick(); vsWork(999); } }
  $('optHidden').addEventListener('change', e => toggle('hidden', e.target.checked));
  $('optNames').addEventListener('change', e => toggle('names', e.target.checked));
  $('optHint').addEventListener('change', e => toggle('hint', e.target.checked));
  $('optSummer').addEventListener('change', e => { Paint.setSeason(e.target.checked ? 'summer' : 'winter'); miniBase = null; });
  $('menuBtn').addEventListener('click', () => { const m = $('menu'); m.hidden = !m.hidden; $('menuBtn').setAttribute('aria-expanded', String(!m.hidden)); });
  $('helpBtn').addEventListener('click', () => { $('menu').hidden = true; ui.help = true; ui.wasSpeed = ui.speed; setSpeed(0); $('lvRow').hidden = true; $('briefStory').hidden = true; $('begin').textContent = 'Back to the field'; $('brief').hidden = false; });
  function closeHelp() { ui.help = false; $('brief').hidden = true; $('lvRow').hidden = false; $('briefStory').hidden = false; $('begin').textContent = 'Take command'; }
  $('againBtn').addEventListener('click', () => { $('menu').hidden = true; restart(); });

  /* ---------------- the end of the day ---------------- */
  let replayOn = 0;
  function drawReplay(r, cv, a, b, k) {
    const sc = cv.width / T.W;
    r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, cv.width, cv.height); r.drawImage(Paint.overview(), 0, 0, cv.width, cv.height);
    for (let i = 0; i < S.units.length; i++) {
      const u = S.units[i], p = a.u[i], q = b.u[i]; if (p[3] === 3) continue;
      const x = lerp(p[0], q[0], k) * sc, y = lerp(p[1], q[1], k) * sc, f = (p[2] + Sim.angDiff(q[2] * D2R, p[2] * D2R) / D2R * k) * D2R;
      r.save(); r.translate(x, y); r.globalAlpha = p[3] === 2 ? 0.4 : 1;
      if (u.kind === 'hq') { r.fillStyle = u.side === 'P' ? 'rgb(' + GOLD + ')' : '#c8414a'; r.beginPath(); r.arc(0, 0, 3.5, 0, 7); r.fill(); r.strokeStyle = '#111'; r.lineWidth = 1; r.stroke(); r.restore(); continue; }
      r.rotate(f);
      const w = Math.max(5, clamp(p[4] * (u.kind === 'cav' ? 0.26 : 0.19), 170, 680) * sc * 1.25), dp = u.kind === 'art' ? 3 : 4.5;
      if (u.kind === 'art') { r.fillStyle = u.side === 'P' ? '#0a1c36' : '#9c2430'; r.beginPath(); r.arc(0, 0, 2.6, 0, 7); r.fill(); r.restore(); continue; }
      r.fillStyle = u.side === 'P' ? (u.kind === 'cav' ? '#5d8fd0' : '#1f4b82') : (u.kind === 'cav' ? '#d98990' : '#f6f4ec');
      r.fillRect(-dp / 2, -w / 2, dp, w); r.strokeStyle = u.side === 'P' ? '#0a1c36' : '#9c2430'; r.lineWidth = 1; r.strokeRect(-dp / 2, -w / 2, dp, w);
      r.restore();
    }
    const dusk = clamp((lerp(a.t, b.t, k) - 930) / 90, 0, 1) * 0.4; if (dusk > 0) { r.fillStyle = 'rgba(8,12,36,' + dusk + ')'; r.fillRect(0, 0, cv.width, cv.height); }
  }
  function startReplay() {
    const cv = $('replay'), r = cv.getContext('2d'), snaps = S.snaps, id = ++replayOn, t0 = performance.now(), DUR = 30000, fixed = still() || snaps.length < 2;
    function tick(now) {
      if (id !== replayOn || $('chron').hidden) return;
      const ph = fixed ? 0.9999 : clamp((Math.max(0, now - t0) % (DUR + 3000)) / DUR, 0, 0.9999), fi = ph * (snaps.length - 1), i0 = Math.floor(fi), k = fi - i0;
      const a = snaps[i0], b = snaps[Math.min(snaps.length - 1, i0 + 1)];
      drawReplay(r, cv, a, b, k); $('rpClock').textContent = Sim.clock(lerp(a.t, b.t, k));
      if (!fixed) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function showChronicle() {
    const c = L.Chronicle.write(S), tale = $('tale');
    $('chTitle').textContent = c.title; $('chVerdict').textContent = c.verdict; tale.textContent = '';
    let n = 0; const stage = (e, step) => { e.style.animationDelay = (0.6 + n * 1.0) + 's'; n += step == null ? 1 : step; tale.appendChild(e); return e; };
    for (const p of c.paras) stage(el('p', null, p));
    stage(el('h2', null, 'The reckoning'), 0);
    const tb = el('table'), hr = el('tr'); ['', 'Yours', 'On the day'].forEach(h => hr.appendChild(el('th', null, h))); tb.appendChild(hr);
    for (const row of c.ledger) { const tr = el('tr'); row.forEach(v => tr.appendChild(el('td', null, v))); tb.appendChild(tr); }
    stage(tb);
    stage(el('h2', null, 'What the world will remember'), 0);
    for (const p of c.after) stage(el('p', null, p));
    stage(el('h2', null, 'What Frederick did'), 0);
    stage(el('p', 'how', c.how));
    const btns = el('div', 'btns'), again = el('button', 'go', 'Fight it again'), look = el('button', 'ghost', 'Look over the field');
    again.addEventListener('click', () => { $('chron').hidden = true; restart(); });
    look.addEventListener('click', () => { $('chron').hidden = true; const b = el('button', '', 'The field as night found it. Click here to read the chronicle again.'); b.addEventListener('click', () => { b.remove(); showChronicle(); }); $('news').textContent = ''; $('news').appendChild(b); });
    btns.appendChild(again); btns.appendChild(look); tale.appendChild(btns);
    $('chron').hidden = false; $('chron').scrollTop = 0; startReplay();
  }

  /* ---------------- starting, restarting, and the clock ---------------- */
  function fresh() {
    sel.clear(); ui.hover = null; ui.ended = false; ui.sig = ''; ui.nudged = false; acc = 0; logShown = 0; $('log').textContent = ''; $('news').textContent = '';
    Troops.reset(); vs.canvas = null; if (ui.hidden) { vsKick(); vsWork(999); }
    refreshTray(); renderTop(); renderLog(); setSpeed(0);
  }
  function restart() { seed = (seed * 31 + 7) & 0x7fff; S = Sim.newGame(seed, ui.level); ui.started = false; fresh(); closeHelp(); $('brief').hidden = false; intro(); }
  function intro() { const u = Sim.unit(S, 'm1'); view.anim = null; view.s = view.ts = clamp(9, view.min, view.max); centerOn(u.x - Math.max(0, view.cw / 2 - 170) / view.s, u.y - 170); }   // the Guards stand beside the briefing while you read
  const LV_NOTE = ['Your men stand more punishment.', 'As the day was.', 'Your men break sooner.'];
  function press(box, attr, val) { for (const b of box.querySelectorAll('button[' + attr + ']')) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)); }
  $('levels').addEventListener('click', e => { const b = e.target.closest('button[data-lv]'); if (!b) return; ui.level = +b.dataset.lv; press($('levels'), 'data-lv', b.dataset.lv); $('lvNote').textContent = LV_NOTE[ui.level]; });
  $('begin').addEventListener('click', () => {
    if (ui.help) { closeHelp(); setSpeed(ui.wasSpeed || 0); return; }
    if (S.level !== ui.level && S.t === SCN.history.start) { S = Sim.newGame(seed, ui.level); fresh(); }
    ui.started = true; $('brief').hidden = true; setSpeed(0);
    const p = T.K(-2.3, -1.3); flyTo(p.x, p.y, wideS(), 1600);
    say('The clock is stopped. Choose your formations and give your first orders.', '', 0, 0, 7000);
  });

  function frame(ts) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000 || 0); lastTs = ts;
    if (S && ui.started && ui.speed > 0 && !S.over) {
      acc += dt * RATE[ui.speed];
      let n = 0; while (acc >= DT && n < 30 && !S.over) { Sim.step(S); acc -= DT; n++; }
      if (n >= 30) acc = 0;
    }
    if (S) {
      // the camera
      if (view.anim) {
        const a = view.anim, t = clamp((ts - a.t0) / a.dur, 0, 1), e = t * t * (3 - 2 * t);
        view.s = a.fs * Math.pow(a.ts / a.fs, e); centerOn(lerp(a.fx, a.tx, e), lerp(a.fy, a.ty, e)); if (t >= 1) { view.anim = null; view.ts = view.s; }
      } else if (!ui.started) {
        if (!still() && $('brief').hidden === false) { view.y += dt * 2.2; clampView(); }
      } else {
        if (Math.abs(Math.log(view.ts / view.s)) > 0.001) { view.s *= Math.pow(view.ts / view.s, 1 - Math.exp(-dt * 16)); view.x = view.awx - view.ax / view.s; view.y = view.awy - view.ay / view.s; clampView(); }
        const kx = (ui.keys.d || ui.keys.ArrowRight ? 1 : 0) - (ui.keys.a || ui.keys.ArrowLeft ? 1 : 0), ky = (ui.keys.s || ui.keys.ArrowDown ? 1 : 0) - (ui.keys.w || ui.keys.ArrowUp ? 1 : 0);
        if (kx || ky) { view.x += kx * 620 * dt / view.s; view.y += ky * 620 * dt / view.s; clampView(); view.ts = view.s; }
      }
      if (ui.hidden) { if (!vs.busy && S.t - vs.t >= 3) vsKick(); vsWork(7); }
      const k = ui.speed > 0 && !S.over ? clamp(acc / DT, 0, 1) : 1;
      if (ui.moved && ui.mouse && !ui.drag && ui.started) { ui.moved = false; const w = world(ui.mouse), u = Troops.pick(S, w.x, w.y, tol()); ui.hover = u ? u.id : null; canvas.style.cursor = u && u.side === 'P' ? 'pointer' : 'default'; }
      draw(k, ts);
      Paint.pump(view.anim ? 5 : 9);
      if (ts - lastDom > 220) {
        lastDom = ts; renderTop(); renderLog(); refreshTray(); drawMini(); tip();
      }
      if (S.over && S.over.done && !ui.ended) { ui.ended = true; setSpeed(0); setTimeout(showChronicle, 1500); }
    }
    requestAnimationFrame(frame);
  }

  function start(data) {
    if (data && data.S && data.S.v === 1 && Array.isArray(data.S.units)) { S = data.S; ui.level = S.level; ui.started = !!data.started; }
    else S = Sim.newGame(seed, ui.level);
    resize(); fresh();
    press($('levels'), 'data-lv', String(ui.level)); $('lvNote').textContent = LV_NOTE[ui.level];
    if (ui.started) { $('brief').hidden = true; if (data.cam) { view.s = view.ts = clamp(data.cam[2], view.min, view.max); centerOn(data.cam[0], data.cam[1]); } }
    else intro();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas); else addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ S, started: ui.started, cam: [...centre(), view.s] }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});

  L.UI = { state: () => S, ui, view, sel, setSpeed, showChronicle, choose, send, sendLine, flyTo, centerOn, world };
})();
