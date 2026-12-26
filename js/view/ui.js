/* The King's desk: the clock, the one panel, the mouse and the finger. */
(function () {
  'use strict';
  const F = globalThis.FRD, M = F.map, C = F.campaign, V = F.view, P = F.places, { towns, provinces, powers } = P;
  const $ = id => document.getElementById(id), KEY = 'frederick1757.campaign', fmt = n => Math.round(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const DAY = [680, 208];                                          // milliseconds a day takes on screen
  let S = null, running = false, fast = false, track = null, clock = 0, last = 0, panel = null, newsTimer = 0, sheetFrom = null;

  /* ---------- saving: a convenience only, so the game must work without it ---------- */
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window */ } }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 && s.army && (s.army.pos.town ? towns[s.army.pos.town] : M.roads[s.army.pos.road]) ? s : null; } catch (e) { return null; } }

  /* ---------- the bar ---------- */
  function where() { if (S.army.pos.town) return S.army.pos.town === S.army.goal ? towns[S.army.goal].name : 'At ' + towns[S.army.pos.town].name; const p = C.provinceOf(S); return p ? 'In ' + provinces[p].name : 'On the road'; }
  function bar() {
    $('date').textContent = C.sayLong(S.day); $('army').textContent = where() + ', ' + fmt(S.army.men) + ' men, ' + C.mood(S).toLowerCase();
    $('play').disabled = S.over; $('play').setAttribute('aria-label', running ? 'Stop the clock' : 'Let the days run'); $('play').title = (running ? 'Stop' : 'Let the days run') + ' (Space)';
    $('playIcon').setAttribute('d', running ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M5 3l12 7-12 7z');
  }
  function news(t) { const n = $('news'); n.textContent = t; n.classList.add('on'); clearTimeout(newsTimer); newsTimer = setTimeout(() => n.classList.remove('on'), 5000); }

  /* ---------- the clock ---------- */
  function run(on) { running = on && !S.over; last = 0; if (running && panel && panel.kind !== 'menu') close(); bar(); V.redraw(); }
  function nextDay() {
    const was = C.season(S.day), r = C.step(S); track = r.track; save(); let stop = false;
    for (const e of r.events) { news(e.text); if (e.kind !== 'border') stop = true; }
    if (C.season(S.day) !== was) V.drawEast(S.day);
    if (stop) { pendingStop = true; }
    bar(); if (panel && panel.kind === 'menu') menu();
  }
  let pendingStop = false;
  function pointOn(tr, t) { const n = tr.length - 1, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, a = tr[Math.max(0, k)], b = tr[Math.max(0, k) + 1] || a; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
  function frame(ts) {
    const dt = last ? Math.min(100, ts - last) : 16; last = ts;
    if (track) {                                                   // finish showing the day before counting the next one
      clock += dt / DAY[+fast]; if (clock >= 1) { clock = 0; track = null; V.show.at = null; if (pendingStop) { pendingStop = false; running = false; bar(); if (S.over) ending(); } } else if (track.length > 1) { V.show.at = pointOn(track, clock); V.follow(V.show.at); }
      V.redraw();
    }
    if (!track && running) { nextDay(); clock = 0; V.show.at = track.length > 1 ? track[0] : null; V.redraw(); }
    V.tick(dt); requestAnimationFrame(frame);
  }

  /* ---------- the panel: one at a time ---------- */
  function open(kind, id, html) { panel = { kind, id }; const p = $('panel'); p.innerHTML = '<button class="close" aria-label="Close">×</button>' + html; p.hidden = false; p.scrollTop = 0; p.querySelector('.close').onclick = close; $('menuBtn').setAttribute('aria-expanded', kind === 'menu'); V.redraw(); }
  function close() { panel = null; $('panel').hidden = true; V.show.pick = null; V.show.plan = null; $('menuBtn').setAttribute('aria-expanded', 'false'); V.redraw(); }
  function holds(id) { const p = provinces[id]; return p.held ? powers[p.power].name + ' by right, held by ' + powers[p.held].name : powers[p.power].name[0].toUpperCase() + powers[p.power].name.slice(1); }
  function marchButtons(id) {
    if (S.over) return ''; const a = C.plan(S, id, 'steady'), b = C.plan(S, id, 'forced'); if (!a) return '<p>The army is here.</p>'; V.show.plan = a;
    const btn = (p, pace, name) => `<button data-pace="${pace}" class="${pace === 'forced' ? 'hard' : ''}"><b>${name}</b><span>${p.arrive > C.LAST ? 'Not before winter ends' : 'There by ' + C.say(p.arrive)}</span></button>`;
    return `<p>${fmt(a.km)} km by road.</p><div class="go">${btn(a, 'steady', 'March')}${btn(b, 'forced', 'Forced march')}</div>`;
  }
  function wireMarch(id) { for (const b of $('panel').querySelectorAll('[data-pace]')) { b.onfocus = b.onpointerenter = () => { V.show.plan = C.plan(S, id, b.dataset.pace); V.redraw(); }; b.onclick = () => { if (C.march(S, id, b.dataset.pace)) { save(); close(); run(true); } }; } }
  const FIELD = { rossbach: 'Open, gently rolling ground west of the Saale.', leuthen: 'Snow-swept fields and low hills on the Breslau road. Frederick knew them from peacetime manoeuvres.', kolin: 'Long slopes above the high road to Vienna. A strong place for whoever stands on top.' };
  function place(id) {                                             // a town's id, or '@' and a province's
    V.show.plan = null; V.show.pick = id; const t = id[0] === '@' ? null : towns[id]; if (!t) id = id.slice(1);
    if (t) { const p = provinces[t.prov]; open('town', id, `<h2>${esc(t.name)}</h2><p class="sub">${t.kind === 'fort' ? 'Fortress' : t.kind === 'field' ? 'Town and field' : 'Town'} in ${esc(p.name)}</p>${FIELD[id] ? `<p>${esc(FIELD[id])}</p>` : ''}${marchButtons(id)}<button class="wide" id="toProv" style="margin-top:16px">About ${esc(p.name)}</button>`); $('toProv').onclick = () => place('@' + t.prov); wireMarch(id); }
    else {
      const p = provinces[id], w = powers[p.power], neutral = p.power === 'sweden' || p.power === 'states';
      open('province', id, `<h2>${esc(p.name)}</h2><p class="sub">${esc(holds(id))}</p><p>${esc(p.note)}</p><dl>${w.ruler ? `<dt>Ruler</dt><dd>${esc(w.ruler)}</dd>` : ''}<dt>People</dt><dd>${esc(p.culture)}</dd><dt>Faith</dt><dd>${esc(p.faith)}</dd></dl>${neutral ? '<p>Not at war with you. In this first stage nothing stops you from marching in.</p>' : ''}<h3>${esc(towns[p.seat].name)}</h3>${marchButtons(p.seat)}`); wireMarch(p.seat);
    }
    nudge(t ? t : towns[provinces[id].seat]);
  }
  /* bring the chosen town out from under the panel */
  function nudge(t) { const r = $('panel').getBoundingClientRect(), x = V.sx(t.x), y = V.sy(t.y), v = V.view; if (x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20) { if (r.width > v.w * .7) V.flyTo(t.x, t.y + (v.h / 2 - r.top / 2 - 30) / v.s); else V.flyTo(t.x - (r.right / 2) / v.s, t.y); } }
  function menu() {
    const h = C.frederick(S.day).row, opts = Object.values(towns).sort((a, b) => a.name.localeCompare(b.name)).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    V.show.pick = null; V.show.plan = null;
    open('menu', null, `<h2>Menu</h2><h3><label for="find">Find a town</label></h3><select id="find"><option value="">Choose…</option>${opts}</select>
      <label class="wide" for="fred"><input type="checkbox" id="fred" ${V.show.fred ? 'checked' : ''}>Show where Frederick was</label>${V.show.fred ? `<p class="sub">${C.say(h.day)}: ${esc(h.text)}</p>` : ''}
      <button class="wide" id="mHome">Find my army</button><button class="wide" id="mHelp">How to play</button><button class="wide" id="mNew">Start again</button>
      <h3>Journal</h3><ol>${S.log.slice(-14).reverse().map(l => `<li><time>${C.say(l.d)}</time><span>${esc(l.t)}</span></li>`).join('')}</ol>`);
    $('find').onchange = e => { const t = towns[e.target.value]; if (t) { V.flyTo(t.x, t.y, Math.max(V.view.s, 2)); place(t.id); } };
    $('fred').onchange = e => { V.show.fred = e.target.checked; menu(); $('fred').focus(); }; $('mHome').onclick = () => { const p = M.xy(S.army.pos); close(); V.flyTo(p.x, p.y, Math.max(V.view.s, 1.8)); };
    $('mHelp').onclick = help; $('mNew').onclick = () => sheet('Start again?', '<p>This campaign will be lost.</p>', [['Start again', fresh], ['Keep playing', null, 1]]);
  }
  function eastPanel() { const e = P.eastPrussia; V.show.pick = null; V.show.plan = null; open('east', null, `<h2>${e.name}</h2><p class="sub">Prussia</p><p>${esc(e.note)}</p><p>You cannot march here. From stage 2 this front will move on its own, and you will hear of it by letter.</p>`); }

  /* ---------- sheets ---------- */
  function sheet(title, html, buttons) { run(false); sheetFrom = document.activeElement; $('sheetTitle').textContent = title; $('sheetText').innerHTML = html; const row = $('sheetButtons'); row.textContent = ''; for (const [t, fn, plain] of buttons) { const b = document.createElement('button'); b.textContent = t; if (plain) b.className = 'plain'; b.onclick = () => { $('sheet').hidden = true; if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus(); if (fn) fn(); }; row.append(b); } $('sheet').hidden = false; row.firstChild.focus(); }
  const HOW = '<p>Choose a town and order the march. The days run until something happens.</p><p>A forced march is half as fast again, but men fall out along the road. Rest brings some of them back. To rest, let the days run without ordering a march.</p>';
  function help() { sheet('How to play', HOW + '<p>Drag to move the map, and scroll or pinch to zoom. Space stops and starts the clock.</p><p>Coloured borders show whose land it is by right. The wash inside shows who holds it.</p>', [['Close', null]]); }
  function intro(saved) {
    sheet('Frederick 1757', `<p>18 April. You are Frederick of Prussia, with ${fmt(60000)} men at Dresden. Austria is gathering in Bohemia. France, Russia and Sweden mean to join her before the year is out.</p>${HOW}<p class="stage"><em>Stage 1: the map and marching. The enemy arrives in stage 2, so for now the roads are yours.</em></p>`,
      saved ? [['Continue from ' + C.say(saved.day), null], ['New campaign', fresh, 1]] : [['Take command', null]]);
  }
  function ending() { const A = S.army, home = P.provinces[C.provinceOf(S)]; sheet('Winter quarters', `<p>31 December 1757. The army beds down ${A.pos.town ? 'at ' + esc(towns[A.pos.town].name) : 'in ' + esc(home ? home.name : 'open country')} with ${fmt(A.men)} men.</p><p>You marched ${fmt(S.km)} km and saw ${S.seen.length} of ${Object.keys(towns).length} towns. ${S.forcedDays ? `${S.forcedDays} days of forced marching cost ${fmt(A.lost)} men who never came back.` : 'You never once forced the pace, and lost nobody on the road.'}</p>`, [['New campaign', fresh], ['Look at the map', null, 1]]); }

  function begin(state) { S = state; V.show.S = S; V.show.at = null; track = null; clock = 0; pendingStop = false; close(); const p = M.xy(S.army.pos); V.view.s = Math.max(V.view.min, Math.min(2, V.view.w < 700 ? 1.6 : 1.75)); V.view.x = p.x + (V.view.w < 700 ? 0 : 40); V.view.y = p.y + 20; V.resize(); V.drawEast(S.day); bar(); }
  function fresh() { begin(C.newCampaign(Date.now() & 0x7fffffff)); save(); run(false); }

  /* ---------- mouse, finger, keys ---------- */
  const down = new Map(); let moved = 0, pinch = 0; const cv = V.cv;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down.size === 1) moved = 0; else { moved = 99; pinch = 0; } });
  cv.addEventListener('pointermove', e => {
    const p = down.get(e.pointerId);
    if (!p) { cv.style.cursor = V.hit(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (down.size === 1) { if (moved > 8) { V.pan(dx, dy); cv.style.cursor = 'grabbing'; } }
    else { const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) V.zoom(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = d; V.pan(dx / 2, dy / 2); }
  });
  const up = e => { const had = down.delete(e.pointerId); pinch = 0; if (!had || e.type === 'pointercancel' || down.size) return; if (moved <= 8) { const id = V.hit(e.clientX, e.clientY, e.pointerType === 'touch'); if (running) run(false); if (id) place(id); else close(); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); V.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
  addEventListener('keydown', e => {
    if (!$('sheet').hidden) { if (e.key === 'Escape' && $('sheetButtons').children.length === 1) $('sheetButtons').firstChild.click(); if (e.key === 'Tab') { const b = [...$('sheetButtons').children], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } return; }
    if (/^(SELECT|INPUT)$/.test(e.target.tagName)) return; const step = 90;
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); run(!running); } else if (e.key === 'Escape') close();
    else if (e.key === '+' || e.key === '=') V.zoom(1.25, V.view.w / 2, V.view.h / 2); else if (e.key === '-') V.zoom(.8, V.view.w / 2, V.view.h / 2);
    else if (e.key === 'ArrowLeft') V.pan(step, 0); else if (e.key === 'ArrowRight') V.pan(-step, 0); else if (e.key === 'ArrowUp') V.pan(0, step); else if (e.key === 'ArrowDown') V.pan(0, -step);
  });
  $('play').onclick = () => run(!running); $('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); };
  $('menuBtn').onclick = () => panel && panel.kind === 'menu' ? close() : menu(); $('east').onclick = eastPanel; addEventListener('resize', V.resize);

  V.resize(); const saved = load(); begin(saved || C.newCampaign(Date.now() & 0x7fffffff)); intro(saved && saved.day > 0 && !saved.over ? saved : null); if (saved && saved.over) fresh();
  if (document.fonts) document.fonts.ready.then(() => { V.redraw(); V.drawEast(S.day); });
  requestAnimationFrame(frame);
  F.ui = { get state() { return S; }, run, place };                // for tests
})();
