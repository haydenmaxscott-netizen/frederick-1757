/* Leuthen — Prince Charles and his generals.
   The Austrian command acts only on what its men can see, and its orders ride out from
   headquarters like anyone else's. Corps commanders on the spot react faster than the Prince does. */
(function () {
  'use strict';
  const L = (globalThis.LEU = globalThis.LEU || {});
  const T = L.T, Sim = L.Sim, K = T.K, D = Math.PI / 180;
  const U = (S, id) => Sim.unit(S, id);
  const ok = u => !!u && u.state === 'ok';
  const eng = (S, u) => u.fireT > S.t - 2 || u.hitT > S.t - 2;

  function sendXY(S, id, mode, x, y, face, direct, grain) {
    const u = U(S, id); if (!ok(u)) return;
    const g = grain || 150;
    const key = mode + '|' + (x == null ? '-' : Math.round(x / g) + ',' + Math.round(y / g)) + '|' + (face == null ? '-' : Math.round(face * 6));
    const prev = S.ai.sent[id];
    if (prev && prev.key === key && S.t - prev.t < 20) return;
    S.ai.sent[id] = { key, t: S.t };
    Sim.issueOrder(S, 'A', id, { mode, dest: x == null ? null : { x, y }, face }, direct);
  }
  function send(S, id, mode, kx, ky, faceDeg, direct) {
    const p = kx == null ? null : K(kx, ky);
    sendXY(S, id, mode, p ? p.x : null, p ? p.y : null, faceDeg == null ? null : faceDeg * D, direct);
  }
  function nearestSeen(S, u, vis, maxD, cavFirst) {
    let best = null, bd = maxD;
    for (const p of vis) { let d = Sim.dist(u, p); if (cavFirst && p.kind === 'cav') d *= 0.7; if (p.kind === 'art') d *= 1.2; if (d < bd) { bd = d; best = p; } }
    return best;
  }

  function think(S) {
    const ai = S.ai, t = S.t;
    if (!ai.init) Object.assign(ai, { init: true, th: { n: 0, c: 0, s: 0 }, res: 'home', resT: t, crisis: null, ack: false, ackT: 0, crisisT: 0, sent: {}, watch: 0, rel: 0, alert: false, focus: null });
    const hq = U(S, 'hqA'), headless = !ok(hq);

    /* --- what the white coats can see --- */
    const seen = { n: 0, c: 0, s: 0 }, vis = [];
    let flankS = 0, flankN = 0, front = 0, regS = 0, regN = 0, sx = 0, sy = 0, sw = 0;
    for (const u of S.units) {
      if (u.side !== 'P' || u.state !== 'ok' || u.kind === 'hq' || !u.seen) continue;
      const xk = (u.x - T.OX) / 1000, yk = (u.y - T.OY) / 1000;
      const w = u.men * (u.kind === 'inf' ? 1 : u.kind === 'cav' ? 0.7 : 0.4) * (xk > -3.3 ? 1 : 0.6);
      seen[yk < -1.6 ? 'n' : yk > 1.0 ? 's' : 'c'] += w;
      if (yk > 1.3 && xk > -2.5) flankS += w;
      if (yk < -4.8 && xk > -2.5) flankN += w;
      if (u.kind === 'inf' && xk > -1.4 && yk >= -4.8 && yk <= 1.3) front += u.men;
      if (yk > -1.0) regS += w; if (yk < -1.5) regN += w;
      sx += u.x * w; sy += u.y * w; sw += w; vis.push(u);
    }
    for (const k of ['n', 'c', 's']) ai.th[k] = Math.max(ai.th[k] * 0.94, seen[k]);
    if (sw > 0) ai.focus = { x: sx / sw, y: sy / sw };
    if (!ai.crisis && seen.s + seen.c * 0.5 >= 6000) ai.watch += 5;     // a mass has been watched moving on the left
    ai.cur = seen;
    // an enemy who vanishes altogether is looked for; one who leaves something to watch is not
    if (!ai.crisis && seen.n + seen.c + seen.s < 1500) ai.blind = (ai.blind || 0) + 5; else ai.blind = 0;
    if (!ai.crisis && !headless && ai.blind >= 25 && !ai.suspect) {
      ai.suspect = true; ai.watch = Math.max(ai.watch, 15); S.ev.suspect = { t };
      if (ai.res === 'north') {
        ai.res = 'home'; ai.resT = t; S.ev.reserve.push({ t, where: 'home' });
        send(S, 'ar1', 'march', 1.35, -2.7, 180); send(S, 'ar2', 'march', 1.45, -3.5, 180);
        send(S, 's1a', 'march', 1.0, -0.75, 180); send(S, 's2a', 'march', 1.05, -1.5, 180);
      }
      send(S, 'no', 'march', -1.8, 1.45, 180);          // hussars ride out to the hills to look
      Sim.logEv(S, 'N', 'info', 'The Austrians have lost sight of your whole army. Their reserve halts and hussars ride for the hills to find you.', hq.x, hq.y);
    }

    /* --- the reserve goes where the Prince believes the blow will fall --- */
    if (!headless) {
      let want = ai.res;
      if (ai.res === 'home') { if (ai.th.n >= 4000 && ai.th.n >= ai.th.s) want = 'north'; else if (ai.th.s >= 5000) want = 'south'; }
      else if (ai.res === 'north') { if ((ai.ack && ai.crisis === 'south') || (ai.watch >= 15 && !ai.suspect)) want = 'south'; }
      else if (ai.res === 'south') { if (ai.ack && ai.crisis === 'north') want = 'north'; }
      if (want !== ai.res) {
        ai.res = want; ai.resT = t; S.ev.reserve.push({ t, where: want });
        const p = K(1.2, -3.4);
        if (want === 'north') {
          send(S, 'ar1', 'march', 0.95, -4.3, 180); send(S, 'ar2', 'march', 1.05, -5.1, 180);
          send(S, 's1a', 'march', 1.7, -4.5, 180); send(S, 's2a', 'march', 1.75, -5.2, 180);
          Sim.logEv(S, 'N', 'info', 'Riders leave the windmill. Arenberg’s reserve and Serbelloni’s horse are marching north to Lucchesi.', p.x, p.y);
        } else if (want === 'south' && !ai.ack) {
          send(S, 'ar1', 'march', 0.45, 0.85, 180); send(S, 'ar2', 'march', 0.5, 0.2, 180);
          send(S, 's1a', 'march', 1.5, 1.6, 180); send(S, 's2a', 'march', 1.3, 0.3, 180);
          Sim.logEv(S, 'N', 'info', 'The Austrians have watched your columns. Their reserve is turning south.', p.x, p.y);
        }
      }
    }

    /* --- where is the blow falling? --- */
    const zone = { south: flankS, north: flankN, centre: front }, region = { south: regS, north: regN, centre: front };
    ai.strongT = ai.strongT || {};
    for (const k in region) if (region[k] >= 2500) ai.strongT[k] = t;
    if (ai.crisis && region[ai.crisis] < 2500 && t - (ai.strongT[ai.crisis] || 0) >= 15) {
      // the threat there has gone: is it somewhere else now?
      const other = Object.keys(zone).filter(k => k !== ai.crisis && zone[k] >= 5000)[0];
      if (other) { ai.crisis = null; ai.ack = false; }
    }
    if (!ai.crisis) {
      const nadBroken = ['w1', 'w2', 'b1', 'b2'].some(id => { const u = U(S, id); return u && u.state !== 'ok'; });
      const rn = U(S, 'rn');
      if (flankS >= 5000 || (nadBroken && !ai.hadSouth)) {
        const dec = ai.res === 'north' && ai.watch < 15;
        ai.crisis = 'south'; ai.hadSouth = true; ai.crisisT = t; ai.ackT = t + (dec ? Math.max(8, 25 - ai.watch) : 6);
        S.ev.crisis = { t, where: 'south', deceived: dec, ackT: null };
      } else if (flankN >= 6000 || (rn && rn.state !== 'ok' && !ai.hadNorth)) {
        ai.crisis = 'north'; ai.hadNorth = true; ai.crisisT = t; ai.ackT = t + 6;
        S.ev.crisis = { t, where: 'north', deceived: false, ackT: null };
      } else if (front >= 6000 && !ai.hadSouth && !ai.hadNorth) {
        ai.crisis = 'centre'; ai.crisisT = t; ai.ackT = t + 8;
        S.ev.crisis = { t, where: 'centre', deceived: false, ackT: null };
      }
    }
    if (ai.crisis && !ai.ack && t >= ai.ackT && !headless) {
      ai.ack = true; S.ev.crisis.ackT = t;
      Sim.logEv(S, 'N', 'info', ai.crisis === 'south'
        ? 'Prince Charles understands at last. The Austrian centre is turning to face south at Leuthen.'
        : ai.crisis === 'north' ? 'Prince Charles turns his centre north to meet you at Frobelwitz.'
        : 'Prince Charles sees where you mean to break his line. Both his wings are closing on you.', hq.x, hq.y);
    }

    /* --- Nádasdy, on the spot, does not wait for the Prince --- */
    const f = ai.focus;
    if (f && (seen.s >= 3500 || ai.crisis === 'south')) {
      if (!ai.alert) { ai.alert = true; S.ev.alertT = t; }
      const turn = id => { const u = U(S, id); if (ok(u) && !u.dest && !eng(S, u)) sendXY(S, id, 'hold', null, null, Math.atan2(f.y - u.y, f.x - u.x), 3); };
      ['w1', 'w2', 'b2', 'a4', 'a5'].forEach(turn);
      if (ai.crisis === 'south') {
        const f1 = U(S, 'f1'), f2 = U(S, 'f2');
        if (ok(f2)) { const p = K(0.2, 2.65); sendXY(S, 'f2', 'attack', p.x, p.y, Math.atan2(f.y - p.y, f.x - p.x), 3, 400); }
        if (ok(f1)) { const p = K(0.15, 1.75); sendXY(S, 'f1', 'attack', p.x, p.y, Math.atan2(f.y - p.y, f.x - p.x), 3, 400); }
        turn('b1');
        const horse = t >= ai.crisisT + 10 ? ['od', 'no', 'bu'] : ['od', 'no'];
        for (const id of horse) {
          const c = U(S, id); if (!ok(c) || c.disorder > 0 || c.melee) continue;
          const tg = nearestSeen(S, c, vis, 2600, true);
          if (tg) sendXY(S, id, 'attack', tg.x, tg.y, null, 3, 400);
        }
      }
    }

    /* --- the army's answer, once the Prince has understood --- */
    if (ai.ack && !headless && ai.crisis === 'south') {
      send(S, 'cl', 'hold', null, null, 90);
      { const u = U(S, 'c4'); if (ok(u) && !eng(S, u)) send(S, 'c4', 'hold', null, null, 90); }
      send(S, 'c2', 'march', -0.95, 0.12, 90); send(S, 'c3', 'march', 0.95, 0.15, 90);
      send(S, 'ar1', 'march', -1.5, 0.05, 90); send(S, 'ar2', 'march', 0.3, -0.42, 90);
      send(S, 'c1', 'march', -0.6, -0.45, 90); send(S, 'a3', 'hold', null, null, 90);
      send(S, 's1a', 'march', 1.85, 0.95, 90); send(S, 's2a', 'march', -1.35, -0.45, 135);
      if (t >= ai.ackT + 15) { send(S, 'r2', 'march', 0.75, -0.5, 90); send(S, 'r1', 'march', 1.5, 0.2, 90); }
      if (!ai.rel && t >= ai.ackT + 20) { ai.rel = 1; S.ev.release = { t }; }
      if (ai.rel) {
        const who = (seen.n >= 2500 && t < ai.ackT + 60) ? ['lu3'] : ['lu1', 'lu2', 'lu3'];
        let tg = null;
        for (const u of vis) { const yk = (u.y - T.OY) / 1000; if (yk < -1.6 || yk > 2.2 || u.kind === 'art') continue; if (!tg || u.x < tg.x) tg = u; }
        const d = tg ? { x: tg.x - 250, y: tg.y - 200 } : K(-1.3, -0.8);
        who.forEach((id, i) => sendXY(S, id, 'attack', d.x + i * 260, d.y - i * 260, null, undefined, 450));
      }
    }
    if (ai.ack && !headless && ai.crisis === 'north') {
      send(S, 'c1', 'hold', null, null, -90);
      send(S, 'c2', 'march', -0.9, -2.3, -90); send(S, 'c3', 'march', 0.95, -2.35, -90);
      send(S, 'ar1', 'march', -0.5, -1.8, -90); send(S, 'ar2', 'march', 0.5, -1.8, -90);
      { const u = U(S, 'r2'); if (ok(u) && !eng(S, u)) send(S, 'r2', 'hold', null, null, -90); }
      send(S, 'a2', 'hold', null, null, -90);
    }

    /* --- a blow at the front of the line: everything within reach closes on it --- */
    if (ai.ack && !headless && ai.crisis === 'centre' && vis.length) {
      const foot = vis.filter(u => u.kind === 'inf');
      for (const a of S.units) {
        if (a.side !== 'A' || a.state !== 'ok' || a.kind === 'hq' || a.kind === 'art' || a.id === 'rn' || a.id === 'cl') continue;
        if (a.kind === 'inf') {
          if (eng(S, a)) continue;
          const tg = nearestSeen(S, a, foot.length ? foot : vis, 4200, false);
          if (tg) sendXY(S, a.id, 'attack', tg.x, tg.y, null, undefined, 450);
        } else if (a.disorder <= 0 && !a.melee) {
          const tg = nearestSeen(S, a, vis, 6500, false);
          if (tg) sendXY(S, a.id, 'attack', tg.x, tg.y, null, undefined, 450);
        }
      }
    }

    /* --- any cavalry general will set his men at an enemy who comes close --- */
    for (const c of S.units) {
      if (c.side !== 'A' || c.kind !== 'cav' || c.state !== 'ok' || c.dest || c.mode === 'attack') continue;
      const tg = nearestSeen(S, c, vis, 1000, false);
      if (tg) sendXY(S, c.id, 'attack', null, null, Math.atan2(tg.y - c.y, tg.x - c.x), 2);
    }
  }

  L.AI = { think };
})();
