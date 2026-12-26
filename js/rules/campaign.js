/* The campaign: one army, one day at a time. State S is plain JSON, so it can be saved, replayed and tested.
   Nothing here knows about the screen. */
(function () {
  'use strict';
  const F = (globalThis.FRD = globalThis.FRD || {});
  const M = F.map, P = F.places;

  /* ---------- the calendar: day 0 is Monday 18 April 1757 ---------- */
  const DAY0 = Date.UTC(1757, 3, 18), LAST = 257;                 // 31 December
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const date = d => new Date(DAY0 + d * 864e5);
  const dayOf = mmdd => { const [m, d] = mmdd.split('-').map(Number); return Math.round((Date.UTC(1757, m - 1, d) - DAY0) / 864e5); };
  const say = d => { const t = date(d); return t.getUTCDate() + ' ' + MONTHS[t.getUTCMonth()]; };
  const sayLong = d => WEEK[date(d).getUTCDay()] + ' ' + say(d) + ' 1757';
  const AUTUMN = dayOf('10-10'), WINTER = dayOf('11-25');
  const season = d => d >= WINTER ? 'winter' : d >= AUTUMN ? 'autumn' : 'summer';

  /* ---------- marching (estimates tuned to dated marches; see SOURCES.md) ---------- */
  const RULE = {
    steady: 20, forced: 32,                                       // marching kilometres a day; steady includes the usual rest days
    ground: { summer: 1, autumn: .92, winter: .85 },
    tireForced: 6, restore: 8, steadyLevel: 20,
    straggle: .0012, straggleTired: .00005,                       // share of the army falling out on each forced day
    gone: .4, backResting: .15, backSteady: .06,                  // of those, how many never return, and how fast the rest come in
  };
  const speed = (pace, d) => RULE[pace] * RULE.ground[season(d)];
  const MOOD = [[20, 'Fresh'], [45, 'In good order'], [70, 'Tired'], [101, 'Worn out']];
  const mood = S => MOOD.find(m => S.army.tired < m[0])[1];

  function newCampaign(seed) {
    return { v: 1, stage: 1, seed: seed | 0, day: 0, over: false,
      army: { men: 60000, behind: 0, lost: 0, tired: 5, pos: { town: 'dresden' }, goal: null, pace: 'steady' },
      seen: ['dresden'], km: 0, forcedDays: 0, log: [{ d: 0, t: 'The army stands at Dresden, ready to march.' }] };
  }
  const note = (S, t) => S.log.push({ d: S.day, t });

  /* What a march would take: { legs, km, days, arrive } or null if already there */
  function plan(S, dest, pace) {
    const r = M.route(S.army.pos, dest); if (!r || !r.legs.length) return null;
    let left = r.cost, d = S.day, tired = S.army.tired; const marks = []; let forced = pace === 'forced';
    while (left > 1e-6 && d < S.day + 400) {
      if (tired >= 100) forced = false; const p = forced ? 'forced' : 'steady'; left -= speed(p, d); d++;
      tired = p === 'forced' ? Math.min(100, tired + RULE.tireForced) : tired + Math.sign(RULE.steadyLevel - tired) * Math.min(2, Math.abs(RULE.steadyLevel - tired));
      marks.push(Math.min(r.cost, r.cost - left));
    }
    return { legs: r.legs, cost: r.cost, km: r.km, days: d - S.day, arrive: d, marks };
  }
  function march(S, dest, pace) {
    if (S.over || !P.towns[dest]) return false;
    const p = plan(S, dest, pace); if (!p) return false;
    S.army.goal = dest; S.army.pace = pace === 'forced' ? 'forced' : 'steady';
    note(S, (pace === 'forced' ? 'Forced march' : 'March') + ' ordered to ' + P.towns[dest].name + '.'); return true;
  }
  function halt(S) { if (S.army.goal) { S.army.goal = null; note(S, 'The army halts.'); } }
  const provinceOf = S => S.army.pos.town ? P.towns[S.army.pos.town].prov : (q => M.provinceAt(q.x, q.y))(M.xy(S.army.pos));

  /* One day. Returns what happened, and the track the army followed so the screen can show it moving. */
  function step(S) {
    if (S.over) return { events: [], track: [M.xy(S.army.pos)] };
    const A = S.army, ev = [], from = provinceOf(S), was = season(S.day); let track = [M.xy(A.pos)];
    if (A.goal) {
      if (A.pace === 'forced' && A.tired >= 100) { A.pace = 'steady'; ev.push({ kind: 'spent', text: 'The men can do no more. The army drops to a steady march.' }); }
      let left = speed(A.pace, S.day); const r = M.route(A.pos, A.goal);
      for (const l of r.legs) {
        const road = M.roads[l.road], go = Math.min(left, road.cost - l.done), end = l.done + go;
        for (let k = 1; k <= 4; k++) track.push(M.xy({ road: l.road, from: l.from, done: l.done + go * k / 4 }));
        S.km += go / road.cost * road.km; left -= go;
        if (end >= road.cost - 1e-6) { A.pos = { town: l.to }; if (!S.seen.includes(l.to)) S.seen.push(l.to); } else A.pos = { road: l.road, from: l.from, done: end };
        if (left <= 1e-9) break;
      }
      if (A.pace === 'forced') {
        const out = Math.round(A.men * (RULE.straggle + RULE.straggleTired * A.tired)), gone = Math.round(out * RULE.gone);
        A.men -= out; A.lost += gone; A.behind += out - gone; A.tired = Math.min(100, A.tired + RULE.tireForced); S.forcedDays++;
      } else A.tired += Math.sign(RULE.steadyLevel - A.tired) * Math.min(2, Math.abs(RULE.steadyLevel - A.tired));
    } else A.tired = Math.max(0, A.tired - RULE.restore);
    if (A.behind && !(A.goal && A.pace === 'forced')) { const b = Math.min(A.behind, Math.max(20, Math.round(A.behind * (A.goal ? RULE.backSteady : RULE.backResting)))); A.behind -= b; A.men += b; }
    S.day++;
    const now = provinceOf(S);
    if (now && from && now !== from) { const p = P.provinces[now], h = M.holder(now); ev.push({ kind: 'border', prov: now, text: 'The army enters ' + p.name + (h !== 'prussia' && M.holder(from) === 'prussia' ? ', and leaves Prussian ground' : '') + '.' }); }
    if (A.goal && A.pos.town === A.goal) { ev.push({ kind: 'arrive', town: A.goal, text: 'The army reaches ' + P.towns[A.goal].name + '.' }); A.goal = null; }
    if (season(S.day) !== was) ev.push({ kind: 'season', text: season(S.day) === 'winter' ? 'Snow. Every march will be slower now.' : 'The autumn rains have come, and the roads are softening.' });
    if (S.day >= LAST) { S.over = true; A.goal = null; ev.push({ kind: 'end', text: 'The year is over. The army goes into winter quarters.' }); }
    for (const e of ev) note(S, e.text);
    return { events: ev, track };
  }

  /* ---------- where Frederick himself was ---------- */
  const H = F.history.rows.map(([d, town, text, src]) => ({ day: dayOf(d), town, text, src }));
  function frederick(d) {
    let i = 0; while (i < H.length - 1 && H[i + 1].day <= d) i++;
    const a = H[i], b = H[i + 1]; if (!b || a.town === b.town || d <= a.day) return { ...M.xy({ town: a.town }), row: a };
    const r = M.route({ town: a.town }, b.town); let go = r.cost * Math.min(1, (d - a.day) / (b.day - a.day));
    for (const l of r.legs) { const c = M.roads[l.road].cost; if (go <= c) return { ...M.xy({ road: l.road, from: l.from, done: go }), row: a }; go -= c; }
    return { ...M.xy({ town: b.town }), row: a };
  }

  F.campaign = { RULE, LAST, newCampaign, plan, march, halt, step, speed, mood, season, provinceOf, dayOf, say, sayLong, date, frederick, history: H };
})();
