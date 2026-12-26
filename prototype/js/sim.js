/* Leuthen — the battle engine.
   Time is in minutes since midnight; one step is a quarter of a minute.
   The whole state S is plain JSON so it can be saved and restored. */
(function () {
  'use strict';
  const L = (globalThis.LEU = globalThis.LEU || {});
  const T = L.T;
  const DT = 0.25, D2R = Math.PI / 180, PI = Math.PI;

  /* ---------- small helpers ---------- */
  function rnd(S) {
    let a = (S.seed = (S.seed + 0x6D2B79F5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const angDiff = (a, b) => { let d = a - b; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const present = u => u.state === 'ok' || u.state === 'rout';
  function unit(S, id) { for (let i = 0; i < S.units.length; i++) if (S.units[i].id === id) return S.units[i]; return null; }
  function hqOf(S, side) { return unit(S, side === 'P' ? 'king' : 'hqA'); }
  function clock(t) { const h = Math.floor(t / 60), m = Math.floor(t % 60); return h + ':' + (m < 10 ? '0' : '') + m; }

  function frontage(u) {
    if (u.kind === 'hq') return 60;
    if (u.kind === 'art') return 130 + u.guns * 5;
    let w = u.kind === 'cav' ? u.men * 0.26 : u.men * 0.19;
    w = clamp(w, 170, 680);
    return u.col ? w * 0.5 : w;
  }
  function ends(u) {
    const w = frontage(u) / 2, sx = -Math.sin(u.face) * w, sy = Math.cos(u.face) * w;
    return [u.x - sx, u.y - sy, u.x + sx, u.y + sy];
  }
  function ptSeg(px, py, s) { return T.segDistPt(px, py, s[0], s[1], s[2], s[3]); }
  function cross(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
  function segSeg(a, b) {
    const d1 = cross(a[0], a[1], a[2], a[3], b[0], b[1]), d2 = cross(a[0], a[1], a[2], a[3], b[2], b[3]);
    const d3 = cross(b[0], b[1], b[2], b[3], a[0], a[1]), d4 = cross(b[0], b[1], b[2], b[3], a[2], a[3]);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
    return Math.min(ptSeg(a[0], a[1], b), ptSeg(a[2], a[3], b), ptSeg(b[0], b[1], a), ptSeg(b[2], b[3], a));
  }
  function sd(u, v) { return segSeg(ends(u), ends(v)); }
  function closestPoint(v, px, py) {
    const s = ends(v), dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - s[0]) * dx + (py - s[1]) * dy) / l2 : 0; t = clamp(t, 0, 1);
    return { x: s[0] + dx * t, y: s[1] + dy * t };
  }
  /* From which side does (ax, ay) strike the target?  0 front, 1 flank, 2 rear. */
  function aspect(tg, ax, ay) {
    if (tg.kind === 'hq') return 0;
    const d = Math.abs(angDiff(Math.atan2(ay - tg.y, ax - tg.x), tg.face));
    let a = d < 1.2 ? 0 : d < 2.3 ? 1 : 2;
    if ((tg.col || tg.deploy > 0) && a === 0) a = 1;   // a column has no front worth the name
    return a;
  }
  function inFrontArc(u, e, half) {
    const cp = closestPoint(e, u.x, u.y);
    return Math.abs(angDiff(Math.atan2(cp.y - u.y, cp.x - u.x), u.face)) <= (half || 1.1);
  }
  function rotateToward(u, ang, maxDeg) {
    const d = angDiff(ang, u.face), m = maxDeg * D2R;
    u.face += Math.abs(d) <= m ? d : Math.sign(d) * m;
    if (u.face > PI) u.face -= 2 * PI; else if (u.face < -PI) u.face += 2 * PI;
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const vb = (u, plural, singular) => u.pl ? plural : singular;
  function logEv(S, side, kind, text, x, y) {
    S.log.push({ t: S.t, side, kind, text, x: x | 0, y: y | 0 });
    if (S.log.length > 240) S.log.shift();
  }

  /* ---------- setting up ---------- */
  function makeUnit(d, side) {
    const p = T.K(d.k[0], d.k[1]);
    return {
      id: d.id, side, wing: d.wing, kind: d.kind, sub: d.sub || '', name: d.name, short: d.short || d.name, call: d.call || d.name, pl: !!d.pl,
      men: d.men, men0: d.men, guns: d.guns || 0, guns0: d.guns || 0, q: d.q, mor: d.mor, mor0: d.mor,
      x: p.x, y: p.y, px: p.x, py: p.y, face: d.face * D2R, pface: d.face * D2R,
      state: 'ok', mode: 'hold', dest: null, faceTo: null, col: false, deploy: 0,
      limbered: side === 'P' && d.kind === 'art', setup: 0, disorder: 0, contact: 0, repulse: 0, capT: 0, overrun: 0,
      charging: false, bounce: null, tg: null, fireAt: null, melee: null,
      seen: side === 'A', seenT: -999, sx: p.x, sy: p.y, oseq: 0, pend: 0,
      kw: 0, pris: 0, routT: 0, rallied: false, spent: false, hitT: -99, fireT: -99, brokenBy: null, dmg: 0, md: 0
    };
  }
  const LEVELS = [{ name: 'Fähnrich', pm: 0.85 }, { name: 'Hauptmann', pm: 1.0 }, { name: 'König', pm: 1.12 }];
  function newGame(seed, level) {
    const lv = LEVELS[level == null ? 1 : level] || LEVELS[1];
    const S = {
      v: 1, level: level == null ? 1 : level, pm: lv.pm, t: L.SCN.history.start, tEnd: L.SCN.history.end, seed: (seed | 0) || 1757, seq: 0, cid: 0,
      units: [], couriers: [], log: [], snaps: [], ai: {}, over: null,
      ev: { routs: [], reserve: [], crisis: null, firstContact: null, leuthen: null, hqA: null, cav: [], couriersLost: { P: 0, A: 0 },
            seenMin: 0, marchMin: 0, guns: 0, release: null, kingMoved: 0, orders: 0 }
    };
    for (const d of L.SCN.P) S.units.push(makeUnit(d, 'P'));
    for (const d of L.SCN.A) S.units.push(makeUnit(d, 'A'));
    updateVisibility(S);
    snapshot(S);
    logEv(S, 'N', 'info', 'Eleven o’clock. The fog has lifted and the Austrian line stands in plain view, from Nippern to Sagschütz.', 0, 0);
    return S;
  }

  /* ---------- seeing ---------- */
  function observers(S, side) {
    const out = [];
    for (const u of S.units) if (u.side === side && u.state === 'ok')
      out.push({ x: u.x, y: u.y, h: u.kind === 'hq' ? (side === 'A' ? 18 : 3) : 2.6 });
    return out;
  }
  function updateVisibility(S) {
    const R = T.visRange(S.t), obs = observers(S, 'A');
    for (const u of S.units) {
      if (u.side !== 'P' || !present(u)) continue;
      let seen = false;
      for (let i = 0; i < obs.length && !seen; i++) {
        const o = obs[i], d = Math.hypot(o.x - u.x, o.y - u.y);
        if (d > R) continue;
        if (d < 400 || T.los(o.x, o.y, o.h, u.x, u.y, 2.2)) seen = true;
      }
      u.seen = seen;
      if (seen) { u.seenT = S.t; u.sx = u.x; u.sy = u.y; }
    }
  }

  /* ---------- orders and the riders who carry them ---------- */
  function applyOrder(S, u, o) {
    u.oseq = o.seq; u.mode = o.mode; u.faceTo = o.face == null ? null : o.face;
    u.dest = o.mode !== 'hold' && o.dest ? { x: clamp(o.dest.x, 40, T.W - 40), y: clamp(o.dest.y, 40, T.H - 40) } : null;
    u.bounce = null;
    if (u.kind === 'art' && o.mode === 'hold' && u.limbered && u.setup <= 0) u.setup = 4;   // told to stand: unlimber
  }
  function mkOrder(S, order) { return { mode: order.mode, dest: order.dest ? { x: order.dest.x, y: order.dest.y } : null, face: order.face == null ? null : order.face, seq: ++S.seq }; }
  function recount(S) {
    for (const u of S.units) u.pend = 0;
    for (const c of S.couriers) {
      if (c.o) { const u = unit(S, c.to); if (u) u.pend++; }
      if (c.more) for (const m of c.more) { const u = unit(S, m.to); if (u) u.pend++; }
    }
  }
  /* A fresh order countermands whatever was still on its way to that unit. */
  function cancelPending(S, side, uid) {
    for (let i = S.couriers.length - 1; i >= 0; i--) {
      const c = S.couriers[i]; if (c.side !== side) continue;
      if (c.more) c.more = c.more.filter(m => m.to !== uid);
      const rest = c.more && c.more.length;
      if (c.to === uid && c.o) { if (c.wait != null || !rest) S.couriers.splice(i, 1); else c.o = null; }   // he still rides, with the others' orders
      else if (!c.o && !rest) S.couriers.splice(i, 1);
    }
  }
  function ride(S, side, uid, o, direct, more) {
    const u = unit(S, uid), hq = hqOf(S, side);
    let c;
    if (direct != null) c = { x: u.x, y: u.y, wait: direct };
    else if (!hq || hq.state !== 'ok') return null;
    else if (dist(hq, u) < 160) c = { x: u.x, y: u.y, wait: 0.5 };
    else c = { x: hq.x, y: hq.y, wait: null };
    c.id = ++S.cid; c.side = side; c.px = c.x; c.py = c.y; c.to = uid; c.o = o; c.born = S.t; c.more = more && more.length ? more : null;
    S.couriers.push(c);
    return c;
  }
  /* order: { mode: 'march' | 'attack' | 'hold', dest: {x, y} | null, face: radians | null }
     direct: minutes of delay when the order is given on the spot instead of from headquarters. */
  function issueOrder(S, side, uid, order, direct) {
    const u = unit(S, uid);
    if (!u || !present(u) || u.side !== side) return null;
    const o = mkOrder(S, order);
    if (u.kind === 'hq') { applyOrder(S, u, o); if (side === 'P') S.ev.kingMoved++; return null; }
    if (side === 'P') { cancelPending(S, side, uid); S.ev.orders++; }
    const c = ride(S, side, uid, o, direct, null);
    recount(S);
    return c;
  }
  /* Several orders at once: one rider goes to each wing and the wing's commander passes it down his line. */
  function sendMany(S, side, list) {
    const hq = hqOf(S, side); if (!hq || hq.state !== 'ok' || !list.length) return [];
    const byWing = {};
    for (const it of list) { cancelPending(S, side, it.u.id); (byWing[it.u.wing] = byWing[it.u.wing] || []).push({ u: it.u, o: mkOrder(S, it.order) }); }
    const out = [];
    for (const w in byWing) {
      const grp = byWing[w].sort((a, b) => dist(hq, a.u) - dist(hq, b.u));
      const c = ride(S, side, grp[0].u.id, grp[0].o, null, grp.slice(1).map(k => ({ to: k.u.id, o: k.o })));
      if (c) out.push(c);
    }
    if (side === 'P') S.ev.orders += list.length;
    recount(S);
    return out;
  }
  /* Call the riders back: whatever was still on its way to these units is cancelled. */
  function recall(S, side, ids) { for (const id of ids) cancelPending(S, side, id); recount(S); }
  /* The order now riding to this unit, if any. */
  function pending(S, u) { let o = null; for (const c of S.couriers) { if (c.side !== u.side) continue; if (c.to === u.id && c.o && (!o || c.o.seq > o.seq)) o = c.o; if (c.more) for (const m of c.more) if (m.to === u.id && (!o || m.o.seq > o.seq)) o = m.o; } return o; }
  const lineWidth = u => frontage({ kind: u.kind, guns: u.guns, men: u.men, col: false });
  /* Give one order to several units. form: 'keep' moves the group as it stands, 'line' draws it up in line at the destination. */
  function orderGroup(S, side, ids, ord) {
    const us = ids.map(id => unit(S, id)).filter(u => u && present(u) && u.side === side && u.kind !== 'hq');
    if (!us.length) return [];
    if (ord.direct != null) return us.map(u => issueOrder(S, side, u.id, ord, ord.direct));
    if (ord.mode === 'hold' || !ord.dest) return sendMany(S, side, us.map(u => ({ u, order: { mode: ord.mode, dest: null, face: ord.face } })));
    let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= us.length; cy /= us.length;
    const list = [];
    if (ord.form === 'line' && us.length > 1) {
      const f = ord.face != null ? ord.face : Math.atan2(ord.dest.y - cy, ord.dest.x - cx);
      const lx = -Math.sin(f), ly = Math.cos(f);            // along the line
      const sorted = us.slice().sort((a, b) => (a.x * lx + a.y * ly) - (b.x * lx + b.y * ly));
      const rows = sorted.length > 4 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        const row = sorted.filter((_, i) => i % rows === r);
        let total = 0; for (const u of row) total += lineWidth(u) + 60;
        let off = -total / 2;
        for (const u of row) {
          const w = lineWidth(u) + 60, along = off + w / 2; off += w;
          list.push({ u, order: { mode: ord.mode, dest: { x: ord.dest.x + lx * along - Math.cos(f) * 330 * r, y: ord.dest.y + ly * along - Math.sin(f) * 330 * r }, face: f } });
        }
      }
    } else {
      for (const u of us) list.push({ u, order: { mode: ord.mode, dest: { x: ord.dest.x + (u.x - cx), y: ord.dest.y + (u.y - cy) }, face: ord.face } });
    }
    return sendMany(S, side, list);
  }
  /* Where would these units stand on a line drawn from a (their left) to b (their right)?  They face to the left of the stroke. */
  function planLine(S, ids, a, b) {
    const us = ids.map(id => unit(S, id)).filter(u => u && u.state === 'ok' && u.kind !== 'hq');
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (!us.length || len < 1) return [];
    const ux = dx / len, uy = dy / len, face = Math.atan2(-ux, uy), fx = Math.cos(face), fy = Math.sin(face);
    const sorted = us.slice().sort((p, q) => (p.x * ux + p.y * uy) - (q.x * ux + q.y * uy));
    let total = 0, widest = 0; for (const u of sorted) { const w = lineWidth(u) + 50; total += w; if (w > widest) widest = w; }
    const rows = Math.min(sorted.length, Math.max(1, Math.ceil(total / Math.max(len, widest))));
    const out = [];
    for (let r = 0; r < rows; r++) {
      const row = sorted.filter((_, i) => i % rows === r);
      let sum = 0; for (const u of row) sum += lineWidth(u);
      const gap = row.length > 1 ? Math.max(40, (len - sum) / (row.length - 1)) : 0;
      let at = row.length > 1 ? (len - (sum + gap * (row.length - 1))) / 2 : (len - sum) / 2;
      for (const u of row) {
        const w = lineWidth(u), along = at + w / 2; at += w + gap;
        out.push({ u, x: a.x + ux * along - fx * 320 * r, y: a.y + uy * along - fy * 320 * r, face, w });
      }
    }
    return out;
  }
  function orderLine(S, side, ids, a, b, mode) {
    const plan = planLine(S, ids, a, b);
    return sendMany(S, side, plan.map(p => ({ u: p.u, order: { mode, dest: { x: p.x, y: p.y }, face: p.face } })));
  }
  /* Minutes until the order now riding to this unit reaches it, or null. */
  function eta(S, u) {
    let best = null;
    for (const c of S.couriers) {
      if (c.side !== u.side) continue;
      let m = null;
      const lead = unit(S, c.to), leg = c.wait != null ? c.wait : lead ? Math.hypot(c.x - lead.x, c.y - lead.y) / 380 : 0;
      if (c.to === u.id && c.o) m = leg;
      else if (c.more && c.more.some(k => k.to === u.id) && lead) m = leg + 0.3 + dist(lead, u) / 380;
      if (m != null && (best == null || m > best)) best = m;
    }
    return best;
  }
  function moveCouriers(S) {
    let changed = false;
    const passOn = (c, from) => {
      if (!c.more) return;
      for (const m of c.more) {
        const v = unit(S, m.to); if (!v || !present(v)) continue;
        const near = from && from.id !== undefined;
        S.couriers.push({ id: ++S.cid, side: c.side, x: near ? v.x : c.x, y: near ? v.y : c.y, px: near ? v.x : c.x, py: near ? v.y : c.y, to: m.to, o: m.o, born: S.t, wait: near ? 0.3 + dist(from, v) / 380 : null, more: null });
      }
    };
    for (let i = S.couriers.length - 1; i >= 0; i--) {
      const c = S.couriers[i], u = unit(S, c.to);
      c.px = c.x; c.py = c.y;
      if (!u || !present(u)) { S.couriers.splice(i, 1); changed = true; passOn(c, null); continue; }   // he finds nobody there and rides on to the rest
      let arrived = false;
      if (c.wait != null) { c.wait -= DT; c.x = u.x; c.y = u.y; if (c.wait <= 0) arrived = true; }
      else {
        const dx = u.x - c.x, dy = u.y - c.y, d = Math.hypot(dx, dy), sp = 380 * T.moveFactor(c.x, c.y, 'cav') * DT;
        if (d <= sp + 40) { c.x = u.x; c.y = u.y; arrived = true; }
        else {
          c.x += dx / d * sp; c.y += dy / d * sp;
          // riders who pass too close to the enemy do not always arrive
          for (const e of S.units) {
            if (e.side === c.side || e.state !== 'ok' || e.kind === 'hq') continue;
            if (Math.abs(e.x - c.x) > 500 || Math.abs(e.y - c.y) > 500) continue;
            if (ptSeg(c.x, c.y, ends(e)) < 120 && rnd(S) < (e.kind === 'cav' ? 0.5 : 0.22) * DT) {
              S.couriers.splice(i, 1); changed = true; S.ev.couriersLost[c.side]++;
              if (c.side === 'P') logEv(S, 'P', 'bad', 'The aide riding to ' + u.call + ' is cut down. ' + (c.more ? 'His orders never arrive.' : 'The order never arrives.'), c.x, c.y);
              arrived = null; break;
            }
          }
          if (arrived === null) continue;
        }
      }
      if (arrived) {
        S.couriers.splice(i, 1); changed = true;
        if (c.o && c.o.seq > u.oseq && u.state === 'ok') applyOrder(S, u, c.o);
        passOn(c, u);
      }
    }
    if (changed) recount(S);
  }

  /* ---------- movement ---------- */
  function advance(S, u, tx, ty, step, rotDeg, free, standoff) {
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
    if (d < 1) return false;
    const heading = Math.atan2(dy, dx), off = Math.abs(angDiff(heading, u.face));
    rotateToward(u, heading, rotDeg * DT);
    let s = step * T.moveFactor(u.x, u.y, u.kind === 'hq' ? 'cav' : u.kind);
    if (!u.col && u.kind === 'inf' && off > 0.6) s *= 0.5;      // a line wheels slowly
    if (s > d) s = d;
    const nx = clamp(u.x + dx / d * s, 20, T.W - 20), ny = clamp(u.y + dy / d * s, 20, T.H - 20);
    if (!free) {
      const minD = standoff || (u.kind === 'cav' ? 22 : u.kind === 'art' ? 160 : 42);
      const ox = u.x, oy = u.y;
      for (const e of S.units) {
        if (e.side === u.side || e.state !== 'ok' || e.kind === 'hq') continue;
        if (Math.abs(e.x - nx) > 900 || Math.abs(e.y - ny) > 900) continue;
        const before = sd(u, e); u.x = nx; u.y = ny; const after = sd(u, e); u.x = ox; u.y = oy;
        if (after < minD && after < before) return false;
      }
    }
    u.x = nx; u.y = ny;
    return true;
  }
  /* What is in front of this unit? */
  function scan(S, u, R) {
    let near = null, nd = 1e9, tgt = null, td = 1e9, horse = null, hd = 1e9;
    for (const e of S.units) {
      if (e.side === u.side || e.state !== 'ok' || e.kind === 'hq') continue;
      if (Math.abs(e.x - u.x) > R + 700 || Math.abs(e.y - u.y) > R + 700) continue;
      const d = sd(u, e);
      if (d < nd) { nd = d; near = e; }
      if (e.kind === 'cav' && d < hd) { hd = d; horse = e; }
      if (d <= 240 && d < td && inFrontArc(u, e)) { td = d; tgt = e; }
    }
    if (!tgt && u.kind === 'inf') {
      for (const e of S.units) {
        if (e.side === u.side || e.state !== 'rout') continue;
        if (Math.abs(e.x - u.x) > 600 || Math.abs(e.y - u.y) > 600) continue;
        const d = sd(u, e);
        if (d <= 200 && d < td && inFrontArc(u, e)) { td = d; tgt = e; }
      }
      if (tgt) return { near, nd, tgt: null, td: 1e9, horse, hd, fug: tgt, fd: td };
    }
    return { near, nd, tgt, td, horse, hd };
  }
  function infMove(S, u) {
    const f = scan(S, u, 900), threat = f.near && f.nd < 420;
    if (u.col && (threat || !u.dest || u.mode !== 'march')) { u.col = false; u.deploy = threat ? 3 : 1.5; }
    if (!u.col && u.mode === 'march' && u.dest && !threat && u.deploy <= 0 && dist(u, u.dest) > 250) u.col = true;
    let moved = false;
    if (u.dest) {
      if (dist(u, u.dest) < 25) u.dest = null;
      else {
        let tx = u.dest.x, ty = u.dest.y, halt = false;
        const speed = u.col ? (u.side === 'P' ? 62 : 55) : (f.near && f.nd < 700 ? 40 : 52);
        if (!u.col && f.tgt) {
          const want = T.coverAt(f.tgt.x, f.tgt.y) < 1 ? 50 : 80;
          if (f.td <= want) halt = true; else { const cp = closestPoint(f.tgt, u.x, u.y); tx = cp.x; ty = cp.y; }
        } else if (!u.col && threat && u.mode === 'march') halt = true;
        if (!halt && u.deploy <= 0) moved = advance(S, u, tx, ty, speed * DT, u.col ? 45 : 12);
      }
    }
    if (!moved && !u.dest && u.mode === 'attack' && u.deploy <= 0 && f.near && f.nd < 420) {
      const want = T.coverAt(f.near.x, f.near.y) < 1 ? 50 : 80;
      if (!(f.tgt && f.td <= want)) { const cp = closestPoint(f.tgt || f.near, u.x, u.y); moved = advance(S, u, cp.x, cp.y, 40 * DT, 12); }
    }
    if (!moved) {
      if (f.tgt) rotateToward(u, Math.atan2(f.tgt.y - u.y, f.tgt.x - u.x), 3 * DT);
      else if (f.horse && f.hd < 600) rotateToward(u, Math.atan2(f.horse.y - u.y, f.horse.x - u.x), 25 * DT);   // front to the cavalry
      else if (f.near && f.nd < 450) rotateToward(u, Math.atan2(f.near.y - u.y, f.near.x - u.x), 9 * DT);
      else if (u.faceTo != null) rotateToward(u, u.faceTo, 12 * DT);
    }
  }
  function cavMove(S, u) {
    if (u.bounce) {
      if (dist(u, u.bounce) < 30) u.bounce = null;
      else { advance(S, u, u.bounce.x, u.bounce.y, 170 * DT, 60, true); u.charging = false; u.melee = null; return; }
    }
    // already in contact?
    let mel = null, mscore = -1, best = null, bscore = 0, near = null, nd = 1e9;
    const R = u.mode === 'attack' ? 760 : 460;
    const ready = u.disorder <= 0 && u.mor >= 45;
    for (const e of S.units) {
      if (e.side === u.side || !present(e)) continue;
      if (Math.abs(e.x - u.x) > 1700 || Math.abs(e.y - u.y) > 1700) continue;
      const d = sd(u, e);
      if (e.state === 'ok' && e.kind !== 'hq' && d < nd) { nd = d; near = e; }
      if (d <= 55) {
        const sc = e.state === 'rout' ? 1 : e.kind === 'cav' ? 5 : e.kind === 'hq' ? 4 : 3;
        if (sc > mscore) { mscore = sc; mel = e; }
        continue;
      }
      if (!ready || d > R) continue;
      const cover = T.coverAt(e.x, e.y) < 1 || T.marshAt(e.x, e.y);
      let sc = 0;
      if (e.kind === 'hq') sc = d < 500 ? 6 : 0;
      else if (e.state === 'rout') sc = cover || d > 260 ? 0 : (u.mode === 'attack' ? 1.2 : 0);
      else if (e.kind === 'cav') sc = u.mode === 'march' ? (d < 300 ? 3 : 0) : 3.2;
      else if (cover) sc = 0;
      else if (e.kind === 'inf') { if (u.mode !== 'march' && vuln(e, u.x, u.y) >= 0.3) sc = 2.6; }
      else if (e.kind === 'art') { if (u.mode !== 'march' && (aspect(e, u.x, u.y) !== 0 || !supported(S, e))) sc = 2.2; }
      if (sc > 0) { sc -= d / 500; if (sc > bscore) { bscore = sc; best = e; } }
    }
    if (mel) {
      u.melee = mel.id; if (u.col) u.col = false;
      rotateToward(u, Math.atan2(mel.y - u.y, mel.x - u.x), 60 * DT);
      return;
    }
    u.melee = null; u.contact = 0; u.repulse = 0; u.capT = 0;
    if (best) {
      u.col = false; u.charging = true;
      const d = dist(u, best), aim = best.kind === 'inf' ? best : closestPoint(best, u.x, u.y);
      advance(S, u, aim.x, aim.y, (d < 450 ? 280 : 170) * DT, 70);
      return;
    }
    u.charging = false;
    if (S.t - u.hitT < 0.6 && u.brokenBy) {
      const src = unit(S, u.brokenBy);
      if (src && src.kind !== 'cav' && src.state === 'ok') {
        const ax = u.x - src.x, ay = u.y - src.y, l = Math.hypot(ax, ay) || 1;
        u.bounce = { x: clamp(u.x + ax / l * 450, 30, T.W - 30), y: clamp(u.y + ay / l * 450, 30, T.H - 30) }; u.dest = null;
        return;
      }
    }
    const threat = near && nd < 400;
    if (u.dest) {
      if (dist(u, u.dest) < 30) { u.dest = null; u.col = false; }
      else {
        u.col = u.mode === 'march' && !threat;
        advance(S, u, u.dest.x, u.dest.y, (u.mode === 'march' ? 115 : 150) * DT, 60, false, 300);   // horse not charging keeps out of musket shot
        return;
      }
    } else u.col = false;
    if (near && nd < 600) rotateToward(u, Math.atan2(near.y - u.y, near.x - u.x), 30 * DT);
    else if (u.faceTo != null) rotateToward(u, u.faceTo, 30 * DT);
  }
  /* How open is formed foot to a charge from (ax, ay)?  Below 0.5 the horse will be shot off. */
  function vuln(e, ax, ay) {
    if (T.coverAt(e.x, e.y) < 1 || T.marshAt(e.x, e.y)) return 0;
    const asp = aspect(e, ax, ay);
    let v = asp === 2 ? 0.9 : asp === 1 ? 0.35 : 0;
    if (e.mor < 45) v += 0.5;
    if (e.col || e.deploy > 0) v += 0.5;
    return Math.min(1.6, v);
  }
  function supported(S, e) {
    for (const v of S.units) if (v.side === e.side && v.state === 'ok' && v.kind === 'inf' && Math.abs(v.x - e.x) < 600 && Math.abs(v.y - e.y) < 600 && ptSeg(e.x, e.y, ends(v)) < 260) return true;
    return false;
  }
  function artMove(S, u) {
    if (u.setup > 0) { u.setup -= DT; if (u.setup <= 0) { u.setup = 0; u.limbered = !u.limbered; } return; }
    if (u.dest) {
      if (dist(u, u.dest) < 25) { u.dest = null; if (u.limbered) u.setup = 4; return; }
      if (!u.limbered) { u.setup = 3; u.tg = null; return; }
      const sp = u.sub === 'siege' ? 30 : u.sub === 'heavy' ? 42 : 48;
      if (!advance(S, u, u.dest.x, u.dest.y, sp * DT, 40)) { u.dest = null; u.setup = 4; }
      return;
    }
    if (u.limbered) return;                       // guns on the march wait for an order
    const tg = u.tg ? unit(S, u.tg) : null;
    if (tg && present(tg)) rotateToward(u, Math.atan2(tg.y - u.y, tg.x - u.x), 14 * DT);
    else if (u.faceTo != null) rotateToward(u, u.faceTo, 14 * DT);
  }
  function hqMove(S, u) {
    if (u.side === 'P') {
      // the escort will not let the King sit still while enemy troops close on him
      let e = null, ed = 420;
      for (const v of S.units) if (v.side !== u.side && v.state === 'ok' && v.kind !== 'hq' && v.kind !== 'art') { const d = ptSeg(u.x, u.y, ends(v)); if (d < ed) { ed = d; e = v; } }
      if (e) {
        const ax = u.x - e.x, ay = u.y - e.y, l = Math.hypot(ax, ay) || 1;
        advance(S, u, u.x + ax / l * 300, u.y + ay / l * 300, 230 * DT, 90, true);
        if (u.dest && Math.hypot(u.dest.x - e.x, u.dest.y - e.y) < 500) u.dest = null;
        if (!u.evading) { u.evading = true; logEv(S, 'P', 'bad', 'Enemy troops are within pistol shot of the King. His escort hurries him away.', u.x, u.y); }
        return;
      }
      u.evading = false;
    }
    if (u.dest) { if (dist(u, u.dest) < 20) u.dest = null; else advance(S, u, u.dest.x, u.dest.y, 200 * DT, 90, true); }
  }
  function routMove(S, u) {
    const rp = u.side === 'A' ? { x: T.W + 300, y: T.OY - 700 } : { x: -300, y: T.OY - 2900 };
    let vx = rp.x - u.x, vy = rp.y - u.y, l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l;
    let e = null, ed = 1300;
    for (const v of S.units) if (v.side !== u.side && v.state === 'ok' && v.kind !== 'hq') { const d = dist(u, v); if (d < ed) { ed = d; e = v; } }
    if (e) { const ax = u.x - e.x, ay = u.y - e.y, al = Math.hypot(ax, ay) || 1; vx += ax / al * 1.6; vy += ay / al * 1.6; l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l; }
    if (!e && S.t - u.routT > 4) { u.col = false; u.charging = false; u.melee = null; return; }
    const sp = (u.kind === 'cav' ? 165 : u.kind === 'hq' ? 200 : 76) * T.moveFactor(u.x, u.y, u.kind) * DT;
    u.x += vx * sp; u.y += vy * sp; u.face = Math.atan2(vy, vx); u.col = false; u.charging = false; u.melee = null;
    if (u.side === 'A' ? u.x > T.W - 8 : u.x < 8) { u.state = 'gone'; }
    u.x = clamp(u.x, 6, T.W - 6); u.y = clamp(u.y, 6, T.H - 6);
  }
  function behave(S, u) {
    u.still = Math.hypot(u.x - u.px, u.y - u.py) > 0.5 ? 0 : (u.still || 0) + DT;
    if (u.state === 'rout') return routMove(S, u);
    if (u.disorder > 0) u.disorder = Math.max(0, u.disorder - DT);
    if (u.deploy > 0) u.deploy = Math.max(0, u.deploy - DT);
    if (u.kind === 'hq') return hqMove(S, u);
    if (u.kind === 'art') return artMove(S, u);
    if (u.kind === 'cav') return cavMove(S, u);
    return infMove(S, u);
  }
  function separate(S) {
    const us = S.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i]; if (a.state !== 'ok' || a.kind === 'hq' || a.melee) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j]; if (b.side !== a.side || b.state !== 'ok' || b.kind === 'hq' || b.melee) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = 0.36 * (frontage(a) + frontage(b)) + 30;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.hypot(dx, dy); if (d >= min - 8) continue;
        const push = Math.min(22 * DT, (min - d) / 2), ux = d > 1 ? dx / d : (i % 2 ? 1 : -1), uy = d > 1 ? dy / d : 0;
        const aFix = a.fireT > S.t - 1 || (a.kind === 'art' && !a.limbered), bFix = b.fireT > S.t - 1 || (b.kind === 'art' && !b.limbered);
        if (!aFix) { a.x -= ux * push; a.y -= uy * push; }
        if (!bFix) { b.x += ux * push; b.y += uy * push; }
      }
    }
  }

  /* ---------- fighting ---------- */
  function hit(S, tg, cas, mm, src) {
    if (cas <= 0) return;
    tg.dmg += cas;
    const m = cas / Math.max(250, tg.men) * 100 * 4.2 * mm / Math.sqrt(tg.q);
    tg.md += m;
    if (S.dbg) { const k = src ? src.id : '?'; (tg.led = tg.led || {})[k] = (tg.led[k] || 0) + m; }
    tg.hitT = S.t; if (src) tg.brokenBy = src.id;
  }
  function takePrisoners(tg, n) { n = Math.min(Math.max(0, tg.men - 20), n); tg.men -= n; tg.pris += n; return n; }
  function fortified(u) { const v = T.villageAt(u.x, u.y); return !!(v && v.fort); }
  function fireInf(S, a, tg, d) {
    let f = Math.min(a.men, 3200) * 0.0042 * a.q * DT * (0.8 + 0.4 * rnd(S));
    f *= d <= 80 ? 1 : Math.max(0.2, 1 - (d - 80) / 160 * 0.8);
    if (a.deploy > 0 || a.col) f *= 0.3;
    if (a.mor < 45) f *= 0.6;
    if (a.spent) f *= 0.8;
    const asp = aspect(tg, a.x, a.y);
    if (tg.kind === 'cav') f *= 1.2; else { f *= T.coverAt(tg.x, tg.y); if (tg.kind === 'art') f *= 0.5; }
    if (tg.state === 'rout') f *= 0.7;
    f *= asp === 1 ? 1.35 : asp === 2 ? 1.5 : 1;
    if (d < 60 && a.mode === 'attack') f *= 1.2;
    let mm = asp === 1 ? 2.2 : asp === 2 ? 2.6 : (tg.still >= 6 ? 0.82 : 1);
    if (fortified(tg)) mm *= 0.6;
    hit(S, tg, f, mm, a);
    a.fireT = S.t; a.fireAt = { x: tg.x | 0, y: tg.y | 0 };
    if (!S.ev.firstContact && a.kind === 'inf') S.ev.firstContact = { t: S.t, by: a.id, on: tg.id, x: tg.x | 0, y: tg.y | 0 };
  }
  function artRange(a) { return a.sub === 'siege' ? 1600 : a.sub === 'heavy' ? 1250 : 950; }
  function pickArtTarget(S, a) {
    const R = Math.min(artRange(a), T.visRange(S.t));
    let best = null, bs = -1e9;
    for (const e of S.units) {
      if (e.side === a.side || !present(e) || e.kind === 'hq') continue;
      const d = dist(a, e); if (d > R) continue;
      if (a.side === 'A' && !e.seen) continue;
      if (!T.los(a.x, a.y, 2.6, e.x, e.y, 2.2)) continue;
      const off = Math.abs(angDiff(Math.atan2(e.y - a.y, e.x - a.x), a.face));
      let sc = 2 - d / R - off * 0.5;
      if (e.state === 'rout') sc -= 2;
      if (aspect(e, a.x, a.y) === 1) sc += 1;
      if (e.kind === 'art') sc -= 0.6;
      if (sc > bs) { bs = sc; best = e; }
    }
    a.tg = best ? best.id : null;
  }
  function fireArt(S, a, tg, d) {
    const R = artRange(a);
    let f = a.guns * (a.sub === 'siege' ? 0.5 : a.sub === 'heavy' ? 0.3 : 0.22) * a.q * DT * (0.75 + 0.5 * rnd(S));
    if (d < 350) f *= 1.8; else f *= 1 - 0.55 * ((d - 350) / (R - 350));
    const asp = aspect(tg, a.x, a.y);
    let mm = 1.2;
    if (asp === 1) { f *= 1.6; mm = 1.5; } else if (asp === 2) { f *= 1.3; mm = 1.5; }
    if (tg.kind !== 'cav') { const c = T.coverAt(tg.x, tg.y); if (c < 1) f *= (c + 1) / 2; }
    if (tg.state === 'rout') f *= 0.6;
    if (tg.kind === 'art') f *= 0.35;
    if (fortified(tg)) mm *= 0.75;
    hit(S, tg, f, mm, a);
    a.fireT = S.t; a.fireAt = { x: tg.x | 0, y: tg.y | 0 };
  }
  function capture(S, e, by) {
    if (e.kind === 'art') {
      e.state = 'captured'; S.ev.guns += e.side === 'A' ? e.guns : 0;
      logEv(S, by.side, e.side === 'A' ? 'good' : 'bad', (e.side === 'A' ? cap(by.call) + ' ' + vb(by, 'take', 'takes') + ' ' + e.call + ': ' + e.guns + ' guns.' : cap(e.call) + ' ' + vb(e, 'are', 'is') + ' overrun and ' + e.guns + ' guns are lost.'), e.x, e.y);
      if (e.side === 'P') e.gunsLost = e.guns;
    } else if (e.kind === 'hq') {
      e.state = 'captured';
      if (e.side === 'P') { S.over = { result: 'kingtaken', t: S.t }; logEv(S, 'A', 'bad', 'The King is taken.', e.x, e.y); }
      else {
        S.ev.hqA = { t: S.t, by: by.id };
        logEv(S, 'P', 'good', cap(by.call) + ' ' + vb(by, 'ride', 'rides') + ' over the Austrian headquarters. Prince Charles flees and his army is without orders.', e.x, e.y);
        for (const v of S.units) if (v.side === 'A' && v.state === 'ok') v.mor -= 8;
      }
    }
  }
  function hqCheck(S, u, e) {
    for (const v of S.units) if (v.side === e.side && v.state === 'ok' && v.kind !== 'hq' && v.kind !== 'art' && Math.abs(v.x - e.x) < 700 && Math.abs(v.y - e.y) < 700 && ptSeg(e.x, e.y, ends(v)) < 250) return;
    capture(S, e, u);
  }
  function typeMod(u) { return u.sub === 'cuir' ? 1.15 : u.sub === 'huss' ? 0.85 : 1; }
  function melee(S, c, e) {
    const reach = e.kind === 'cav' ? e.men * 1.5 + 300 : 2400;
    const effC = Math.min(c.men, reach) * c.q * (c.disorder > 0 ? 0.55 : 1) * (c.mor < 45 ? 0.7 : 1) * typeMod(c) * (c.charging && c.contact < 2 ? 1.35 : 1) * (0.8 + 0.4 * rnd(S));
    if (e.state === 'rout') { takePrisoners(e, e.men * 0.05 * DT + 5 * DT); return; }
    if (e.kind === 'hq') { hqCheck(S, c, e); return; }
    const asp = aspect(e, c.x, c.y);
    if (e.kind === 'cav') {
      const fm = asp === 1 ? 1.6 : asp === 2 ? 2.0 : 1;
      hit(S, e, 0.009 * effC * fm * DT, 1.5 * fm, c);
      return;
    }
    if (e.kind === 'art') {
      if (asp !== 0 || !supported(S, e) || e.limbered || e.setup > 0) { c.capT += DT; if (c.capT >= 1) { capture(S, e, c); c.capT = 0; } return; }
      hit(S, c, e.guns * 1.1 * DT, 1.5, e); c.repulse += DT;
    } else {
      const v = vuln(e, c.x, c.y);
      if (v < 0.3) {
        hit(S, e, 0.002 * effC * DT, 1, c);
        hit(S, c, Math.min(e.men, 3200) * 0.0045 * e.q * DT, 1.2, e);
        c.repulse += DT;
      } else {
        const loss = 0.012 * effC * DT * v;
        hit(S, e, loss * 0.5, 3.0, c); takePrisoners(e, loss * 0.5);
        hit(S, c, 0.003 * e.men * e.q * DT, 1, e);
        if (c.contact < 4) return;
        c.repulse = 9;
      }
    }
    if (c.repulse >= 1.5) {
      const ax = c.x - e.x, ay = c.y - e.y, l = Math.hypot(ax, ay) || 1;
      c.bounce = { x: clamp(c.x + ax / l * 420, 30, T.W - 30), y: clamp(c.y + ay / l * 420, 30, T.H - 30) };
      c.disorder = 10; c.mor -= 8; c.repulse = 0; c.contact = 0; c.melee = null; c.charging = false;
    }
  }
  function fight(S, u) {
    if (u.kind === 'hq') return;
    if (u.kind === 'inf') {
      const f = scan(S, u, 300);
      if (f.tgt) fireInf(S, u, f.tgt, f.td);
      else if (f.fug) fireInf(S, u, f.fug, f.fd);
      for (const e of S.units) {
        if (e.side === u.side || !present(e)) continue;
        if (Math.abs(e.x - u.x) > 800 || Math.abs(e.y - u.y) > 800) continue;
        if (e.state === 'rout') { if (sd(u, e) < 60) takePrisoners(e, e.men * 0.02 * DT + 2 * DT); }
        else if (e.kind === 'art') { if (sd(u, e) < 60) { e.overrun += DT; if (e.overrun >= 1) capture(S, e, u); } }
        else if (e.kind === 'hq') { if (sd(u, e) < 70) hqCheck(S, u, e); }
      }
      return;
    }
    if (u.kind === 'art') {
      if (u.limbered || u.setup > 0 || !u.tg) return;
      const tg = unit(S, u.tg); if (!tg || !present(tg)) { u.tg = null; return; }
      const d = dist(u, tg); if (d > artRange(u)) { u.tg = null; return; }
      if (Math.abs(angDiff(Math.atan2(tg.y - u.y, tg.x - u.x), u.face)) > 0.45) return;
      fireArt(S, u, tg, d);
      return;
    }
    // cavalry
    if (u.bounce) return;
    let any = false;
    for (const e of S.units) {
      if (e.side === u.side || !present(e)) continue;
      if (Math.abs(e.x - u.x) > 900 || Math.abs(e.y - u.y) > 900) continue;
      if (sd(u, e) <= 55) { if (!any) { u.contact += DT; any = true; } melee(S, u, e); if (u.bounce) break; }
    }
    if (any) u.fireT = S.t;
  }
  function rout(S, u) {
    u.state = 'rout'; u.routT = S.t; u.dest = null; u.mode = 'hold'; u.col = false; u.charging = false; u.melee = null; u.bounce = null;
    for (const v of S.units) {
      if (v.side !== u.side || v.state !== 'ok' || v === u || v.kind === 'hq') continue;
      const d = dist(u, v); if (d > 950) continue;
      const m = (d < 480 ? 8 : 4) * (v.wing === u.wing ? 1 : 0.8) * (v.kind === 'cav' && u.kind !== 'cav' ? 0.5 : 1);
      v.mor -= m; if (S.dbg) (v.led = v.led || {})['rout:' + u.id] = m;
    }
    S.ev.routs.push({ id: u.id, side: u.side, t: S.t, x: u.x | 0, y: u.y | 0, by: u.brokenBy });
    const by = u.brokenBy ? unit(S, u.brokenBy) : null;
    logEv(S, u.side === 'A' ? 'P' : 'A', u.side === 'A' ? 'good' : 'bad', cap(u.call) + ' ' + (u.side === 'A' ? vb(u, 'break and run', 'breaks and runs') : vb(u, 'give way', 'gives way')) + (by ? ' before ' + by.call + '.' : '.'), u.x, u.y);
  }
  function resolve(S) {
    const king = unit(S, 'king'), hqA = unit(S, 'hqA');
    for (const u of S.units) {
      if (!present(u) || u.kind === 'hq') continue;
      if (u.dmg > 0) { const c = Math.min(u.men - 10, u.dmg); if (c > 0) { u.men -= c; u.kw += c; } }
      if (u.state !== 'ok') continue;
      // outflanked troops lose heart
      if (u.kind !== 'cav') {
        for (const e of S.units) {
          if (e.side === u.side || e.state !== 'ok' || e.kind === 'hq' || e.kind === 'art') continue;
          if (Math.abs(e.x - u.x) > 900 || Math.abs(e.y - u.y) > 900) continue;
          const a = aspect(u, e.x, e.y);
          if (a === 2 && sd(u, e) < 320) { const m = 1.0 * DT * (fortified(u) ? 0.5 : 1); u.md += m; if (S.dbg) (u.led = u.led || {}).outflank = (u.led.outflank || 0) + m; break; }
        }
      }
      if (u.md > 0) {
        const lead = u.side === 'P' ? king : hqA;
        const near = lead && lead.state === 'ok' && dist(lead, u) < 700;
        u.mor -= u.md * (near ? (u.side === 'P' ? 0.82 : 0.92) : 1) * (u.side === 'P' ? S.pm : 1);
      }
      if (u.men < 90) { u.state = 'gone'; u.destroyed = true; continue; }
      if (u.mor <= 12) {
        if (u.kind === 'art') { u.state = 'captured'; if (u.side === 'A') S.ev.guns += u.guns; logEv(S, u.side === 'A' ? 'P' : 'A', u.side === 'A' ? 'good' : 'bad', 'The gunners of ' + u.call + ' abandon their pieces.', u.x, u.y); }
        else rout(S, u);
      }
    }
  }

  /* ---------- once a minute ---------- */
  function strength(S, side) {
    let now = 0, start = 0, kw = 0, pris = 0, routed = 0, wNow = 0, wStart = 0;
    for (const u of S.units) {
      if (u.side !== side || u.kind === 'hq') continue;
      const w = u.kind === 'cav' ? 0.6 : 1;          // an army lives or dies by its foot
      start += u.men0; wStart += u.men0 * w; kw += u.kw; pris += u.pris;
      if (u.state === 'ok') { now += u.men; wNow += u.men * w; } else if (u.state === 'rout' || u.state === 'gone') routed += u.men;
    }
    return { now, start, kw, pris, routed, lost: 1 - wNow / wStart };
  }
  function snapshot(S) {
    const row = [];
    for (const u of S.units) row.push([u.x | 0, u.y | 0, Math.round(u.face * 57.3), u.state === 'ok' ? (u.mor < 45 ? 1 : 0) : u.state === 'rout' ? 2 : 3, Math.round(u.men)]);
    S.snaps.push({ t: S.t, u: row });
  }
  const BREAK = { A: 0.55, P: 0.5 };
  function minuteTick(S) {
    updateVisibility(S);
    const t = S.t;
    let mainSeen = 0, mainN = 0;
    for (const u of S.units) {
      if (!present(u)) continue;
      if (u.side === 'P' && u.kind === 'inf') { mainN++; if (u.seen) mainSeen++; }
      if (u.kind === 'art' && !u.limbered && u.setup <= 0) pickArtTarget(S, u);
      if (u.kind === 'art') { let c = false; for (const e of S.units) if (e.side !== u.side && e.state === 'ok' && e.kind !== 'art' && e.kind !== 'hq' && dist(e, u) < 500 && sd(u, e) < 60) c = true; if (!c) u.overrun = 0; }
      // rest and rallying
      let ed = 1e9;
      for (const e of S.units) if (e.side !== u.side && e.state === 'ok' && e.kind !== 'hq') { const d = dist(u, e); if (d < ed) ed = d; }
      if (u.state === 'ok') {
        const cap = Math.min(u.spent ? 55 : 999, u.mor0 * (1 - 0.9 * (1 - u.men / u.men0)));
        if (ed > 700 && t - u.hitT > 2 && u.mor < cap) {
          const king = unit(S, 'king');
          u.mor = Math.min(cap, u.mor + (u.side === 'P' && king && king.state === 'ok' && dist(king, u) < 700 ? 1.0 : 0.5));
        }
      } else if (u.state === 'rout') {
        takeStragglers(u);
        if (!u.rallied && u.sub !== 'aux' && ed > 1200 && t - u.routT >= 15 && u.kind !== 'hq') {
          const lead = hqOf(S, u.side);
          u.mor += lead && lead.state === 'ok' && dist(lead, u) < 900 ? 2.0 : 0.7;
          if (u.mor >= 34) { u.state = 'ok'; u.rallied = true; u.spent = true; u.mode = 'hold'; u.dest = null; u.faceTo = null; logEv(S, u.side, 'info', cap(u.call) + ' ' + vb(u, 'rally', 'rallies') + '.', u.x, u.y); }
        }
      }
    }
    if (!S.ev.firstContact && mainN) { S.ev.marchMin++; if (mainSeen / mainN > 0.5) S.ev.seenMin++; }
    // Leuthen
    if (!S.ev.leuthen) {
      const v = T.villages[0]; let a = 0, p = 0;
      for (const u of S.units) {
        if (u.state !== 'ok' || u.kind !== 'inf') continue;
        const d = Math.hypot((u.x - v.x) / (v.a + 150), (u.y - v.y) / (v.b + 150));
        if (d <= 1) { if (u.side === 'A') a++; else p++; }
      }
      if (p > 0 && a === 0) { S.ev.leuthen = { t }; logEv(S, 'P', 'good', 'Leuthen is ours. The churchyard is carried.', v.x, v.y); }
    }
    if (t % 5 === 0) snapshot(S);
    // the end
    if (S.over) return finalize(S);
    const a = strength(S, 'A'), p = strength(S, 'P');
    if (a.lost >= BREAK.A || (S.ev.leuthen && a.lost >= 0.47) || (S.ev.hqA && a.lost >= 0.40)) { S.over = { result: 'won', t }; return finalize(S); }
    if (p.lost >= BREAK.P) { S.over = { result: 'defeat', t }; return finalize(S); }
    if (t >= S.tEnd) { S.over = { result: 'night', t }; return finalize(S); }
    if (t === 930) logEv(S, 'N', 'info', 'Half past three. The light is beginning to go.', 0, 0);
    if (t === 990) logEv(S, 'N', 'info', 'Half past four. Dusk. Half an hour of fighting light remains.', 0, 0);
  }
  function takeStragglers(u) { const n = Math.min(u.men - 20, u.men * 0.004); if (n > 0) { u.men -= n; u.strag = (u.strag || 0) + n; } }

  function finalize(S) {
    if (S.over.done) return;
    const o = S.over;
    if (o.result === 'won') {
      // the pursuit to Lissa in the dark
      let fresh = 0;
      for (const u of S.units) if (u.side === 'P' && u.kind === 'cav' && u.state === 'ok') fresh += u.men * (u.mor / u.mor0);
      const k = clamp(0.3 + fresh / 11000 * 0.4, 0.3, 0.7);
      const cut = (u, f) => { const c = u.men * f; u.men -= c; u.kw += c; };
      for (const u of S.units) if (u.side === 'A' && u.kind !== 'hq') {
        if (u.state === 'rout') { cut(u, 0.08); takePrisoners(u, u.men * k); }
        else if (u.state === 'gone' && !u.destroyed) { cut(u, 0.04); takePrisoners(u, u.men * k * 0.75); }
        else if (u.state === 'ok' && u.mor < 60) takePrisoners(u, u.men * k * 0.3);
      }
    }
    const a = strength(S, 'A'), p = strength(S, 'P');
    let pGuns = 0; for (const u of S.units) if (u.side === 'P' && u.kind === 'art' && u.state === 'captured') pGuns += u.guns;
    let aGuns = S.ev.guns;
    if (o.result === 'won') { for (const u of S.units) if (u.side === 'A' && u.kind === 'art' && u.state !== 'captured') aGuns += Math.round(u.guns * 0.5); aGuns += Math.round(a.pris / 160); }
    o.p = { kw: Math.round(p.kw), pris: Math.round(p.pris), loss: Math.round(p.kw + p.pris), guns: pGuns, left: Math.round(p.now) };
    o.a = { kw: Math.round(a.kw), pris: Math.round(a.pris), loss: Math.round(a.kw + a.pris), guns: aGuns, colours: Math.round(a.pris / 235), left: Math.round(a.now) };
    const H = L.SCN.history;
    if (o.result === 'won') o.grade = o.p.loss >= 9000 ? 'costly' : (o.a.loss >= H.austrianLoss && o.p.loss <= H.prussianLoss ? 'triumph' : 'decisive');
    else if (o.result === 'night') o.grade = (S.ev.leuthen || a.lost >= 0.25) ? 'marginal' : 'stalemate';
    else o.grade = o.result;
    o.done = true;
    snapshot(S);
  }

  /* ---------- one step of the clock ---------- */
  function step(S) {
    if (S.over) return;
    S.t += DT;
    for (const u of S.units) if (present(u)) { u.px = u.x; u.py = u.y; u.pface = u.face; }
    moveCouriers(S);
    if (L.AI && S.t >= (S.ai.next || 0)) { L.AI.think(S); S.ai.next = S.t + 5; }
    for (const u of S.units) if (present(u)) behave(S, u);
    separate(S);
    for (const u of S.units) { u.dmg = 0; u.md = 0; }
    for (const u of S.units) if (u.state === 'ok') { fight(S, u); if (S.over) break; }
    resolve(S);
    if (S.t % 1 === 0) minuteTick(S);
    else if (S.over) finalize(S);
  }
  function run(S, minutes) { const n = Math.round(minutes / DT); for (let i = 0; i < n && !S.over; i++) step(S); }

  L.Sim = { DT, LEVELS, newGame, step, run, issueOrder, orderGroup, orderLine, planLine, recall, pending, lineWidth, eta, unit, hqOf, frontage, ends, sd, strength, clock, present, aspect, dist, angDiff, observers, artRange, BREAK, closestPoint, logEv, rnd };
})();
