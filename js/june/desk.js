/* The King's desk in June 1757: a map, a letter, a choice. Reads the game through FRD.june and changes it only there. */
(function () {
  'use strict';
  const F = globalThis.FRD, J = F.june, M = F.map, $ = id => document.getElementById(id), KEY = 'frederick1757.june';
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), paras = (t, c) => t.split('\n\n').map(p => `<p class="${c || ''}">${esc(p)}</p>`).join('');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let S = null, step = -1, plan = {}, reading = false;                 // step -1 is the introduction, then each letter, then the choice

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ S, step })); } catch (e) { /* fine without */ } };
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.S && d.S.v === 1 && !d.S.result && J.EVENINGS[d.S.evening] ? d : null; } catch (e) { return null; } };
  const ev = () => J.EVENINGS[S.evening], days = d => +d.split(' ')[0];

  /* ---------- the map ---------- */
  const IMG = new Image(), BOX = [-6, 72, 118, 84], TAU = Math.PI * 2; IMG.onload = () => draw(); IMG.src = 'assets/june-summer.webp';
  const at = (lon, lat) => M.project(lon, lat);
  const SPOT = { prague: at(14.42, 50.08), kaurzim: at(14.98, 50.0), planian: at(15.03, 50.05), kolin: at(15.2, 50.03), kuttenberg: at(15.27, 49.95), czaslau: at(15.39, 49.91), hills: at(15.12, 50.005) };
  const NAMES = [['prague', 'Prague', 1], ['kaurzim', 'Kaurzim'], ['planian', 'Planian'], ['kolin', 'Kolin', 1], ['kuttenberg', 'Kuttenberg'], ['czaslau', 'Czaslau', 1]];
  const cv = $('map'), g = cv.getContext('2d'); let army = null, showing = null, slide = 0;
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); const k = Math.max(w / BOX[2], h / BOX[3], Math.min(w / 84, 12)), small = w < 500;
    const cx = Math.max(BOX[0] + w / 2 / k, Math.min(BOX[0] + BOX[2] - w / 2 / k, 51)), cy = Math.max(BOX[1] + h / 2 / k, Math.min(BOX[1] + BOX[3] - h / 2 / k, small ? 104 : 110)), X = x => (x - cx) * k + w / 2, Y = y => (y - cy) * k + h / 2;
    if (IMG.complete && IMG.naturalWidth) g.drawImage(IMG, X(BOX[0]), Y(BOX[1]), BOX[2] * k, BOX[3] * k);
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const r of M.roads) r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.strokeStyle = 'rgba(252,246,226,.6)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = 'rgba(112,74,40,.85)'; g.lineWidth = 2.4; g.stroke();
    /* dusk: every scene here is an evening */
    const v = g.createRadialGradient(w * .5, h * .5, Math.min(w, h) * .25, w * .5, h * .5, Math.max(w, h) * .75); v.addColorStop(0, 'rgba(40,40,80,.10)'); v.addColorStop(1, 'rgba(14,24,54,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    const text = (s, x, y, size, o = {}) => { g.font = (o.it ? 'italic ' : '') + (o.b ? '600 ' : '400 ') + size + 'px Spectral, Georgia, serif'; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; const tw = g.measureText(s).width / 2 + 4; if (!o.al || o.al === 'center') x = Math.max(tw, Math.min(w - tw, x)); g.lineWidth = 4; g.strokeStyle = 'rgba(250,246,232,.88)'; g.strokeText(s, x, y); g.fillStyle = o.col || '#2a2418'; g.fillText(s, x, y); };
    /* the road the letter came by */
    if (showing && army) {
      const a = SPOT[showing.at], from = { prague: 'prague', czaslau: 'czaslau', kuttenberg: 'czaslau' }[showing.at], pts = [];
      const r = from && army === 'prague' && from !== 'prague' ? M.route({ town: from }, 'prague') : null;
      if (r) for (const l of r.legs) { const R = M.roads[l.road]; for (let i = 0; i <= 20; i++) { const p = M.along(R, l.from === R.a ? i / 20 : 1 - i / 20); pts.push(p); } } else pts.push(a, SPOT[army]);
      if (a !== SPOT[army]) { g.setLineDash([9, 7]); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.y))); g.strokeStyle = 'rgba(250,246,232,.9)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#a3352c'; g.lineWidth = 2.6; g.stroke(); g.setLineDash([]); const m = pts[Math.floor(pts.length * (from === 'czaslau' ? (small ? .8 : .62) : .5))]; if (r) text(Math.round(r.km) + ' km by road', X(m.x), Y(m.y) + 20, 16, { it: 1, col: '#8c2920' });
        const q = pts[Math.min(pts.length - 1, Math.floor(slide * (pts.length - 1)))]; g.beginPath(); g.arc(X(q.x), Y(q.y), 6, 0, TAU); g.fillStyle = '#a3352c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fbf7ea'; g.stroke(); }
    }
    for (const [id, n, big] of NAMES) { if (small && !big && id !== army) continue; const x = X(SPOT[id].x), y = Y(SPOT[id].y); g.beginPath(); g.arc(x, y, big ? 6 : 4.5, 0, TAU); g.fillStyle = '#fbf7ea'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#2a2418'; g.stroke(); text(n, x, y + (id === 'kolin' ? -18 : 18), big ? 18 : 16, { b: big }); }
    if (S && step >= 0) {
      const flag = (p, col, edge, label, dx) => { const q = small ? .7 : 1, X0 = X(p.x) + dx, Y0 = Y(p.y) - 8; g.save(); g.translate(X0, Y0); g.scale(q, q); const x = 0, y = 0; g.strokeStyle = '#3a2a18'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 44); g.stroke(); g.beginPath(); g.moveTo(x, y - 44); g.bezierCurveTo(x + 11, y - 49, x + 21, y - 38, x + 34, y - 43); g.lineTo(x + 34, y - 23); g.bezierCurveTo(x + 21, y - 18, x + 11, y - 29, x, y - 24); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = edge; g.lineWidth = 1.6; g.stroke(); g.restore(); text(label, X0 + 10 * q, Y0 - 58 * q, 16, { b: 1 }); };
      if (S.evening < 5) { if (S.evening < 3 && !small) flag(SPOT.kuttenberg, '#2f5a93', '#17191d', 'Bevern', -30); const dn = S.evening < 2 ? 'czaslau' : S.evening === 2 ? 'kuttenberg' : 'hills'; flag(SPOT[S.evening === 2 ? 'czaslau' : dn], '#efe3b4', '#a3352c', 'Daun?', 22); flag(SPOT[army], '#fdfbf4', '#17191d', 'You', -10); }
    }
  }
  function show(l) { showing = l || null; slide = calm.matches ? 1 : 0; if (!l) return draw(); const t0 = performance.now(); const go = t => { if (showing !== l) return; slide = calm.matches ? 1 : Math.max(0, Math.min(1, (t - t0) / 1600)); draw(); if (slide < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }

  /* ---------- the field of Kolin, seen from the north; before the battle it shows what you have been told, after it the truth ---------- */
  const WX = { left: 215, centre: 450, right: 685 };
  function field(told, truth, box) {
    const cw = box ? box.clientWidth : 900, ch = box ? box.clientHeight : 560, tall = Math.max(560, 900 * ch / (cw || 1)), up = (tall - 560) / 2, vb = cw < 600 ? '92 62 716 402' : `0 ${-up} 900 ${tall}`;
    const hach = []; for (let i = 0; i < 74; i++) { const x = 50 + i * 11, y = 262 + Math.sin(i * .37) * 16 + Math.abs(i - 37) * .5; hach.push(`<path d="M${x} ${y}l${(i % 5 - 2) * 1.5} ${24 + (i * 7) % 15}"/>`); }
    const corn = [[70, 60, 120, 60], [600, 50, 190, 70], [330, 70, 150, 46], [90, 440, 170, 70], [610, 450, 200, 66], [130, -110, 210, 84], [520, -150, 170, 90], [240, 600, 220, 80], [640, 640, 150, 70]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#dcc680" opacity=".75"/>` + Array.from({ length: Math.floor(w / 9) }, (_, i) => `<path d="M${x + 6 + i * 9} ${y + 6}v${h - 12}" stroke="#b79a50" stroke-width="1.5" opacity=".6"/>`).join('')).join('');
    const house = (x, y, n) => `<g>${[[-20, 0], [2, -8], [16, 6]].map(([a, b]) => `<path d="M${x + a} ${y + b}v-10l8-8 8 8v10z" fill="#e9dcc0" stroke="#5a4630"/><path d="M${x + a - 1} ${y + b - 10}l9-9 9 9z" fill="#a0533c"/>`).join('')}<text x="${x + 6}" y="${y + 26}" font-size="19" font-style="italic">${n}</text></g>`;
    const wing = w => { const x = WX[w], n = (told && told[w]) || [], weak = truth && truth.weak === w, sel = plan.blow === w && !truth, cols = truth ? (weak ? 4 : 9) : 7;
      const men = Array.from({ length: (truth && !weak) || !truth ? 2 : 1 }, (_, r) => Array.from({ length: cols }, (_, i) => `<g transform="translate(${x - cols * 9 + i * 18 + 3},${318 + r * 24})"><rect width="11" height="13" fill="#fbf8ee" stroke="#7a2a22"/><path d="M-2 0l7.5-7 7.5 7z" fill="#22242a"/></g>`).join('')).join('');
      return `<g ${truth ? '' : `class="wing" data-w="${w}" style="cursor:pointer"`}><rect x="${x - 108}" y="296" width="216" height="${truth ? 92 : 136}" rx="8" fill="${sel ? '#e6bf62' : '#fff'}" opacity="${sel ? .55 : .16}"/>${men}<text x="${x}" y="388" font-size="21" font-weight="600">His ${w}</text>${truth ? '' : n.slice(0, 2).map((t, i) => `<text x="${x}" y="${408 + i * 19}" font-size="16.5" fill="#6b2a22">${esc(t)}</text>`).join('')}</g>`; };
    let more = '';
    if (truth) { const rx = truth.looks === 'all' ? 450 : WX[truth.looks]; if (truth.looks !== 'down') more += `<g><rect x="${rx - 62}" y="412" width="124" height="22" rx="3" fill="#a3352c"/><text x="${rx}" y="457" font-size="19">His reserve</text></g>`; else more += `<text x="450" y="452" font-size="20" font-style="italic">His whole army had come down onto the plain</text>`; more += `<text x="${WX[truth.weak]}" y="288" font-size="19" font-weight="600" fill="#7a1f18">The weak wing</text>`; }
    const b = truth ? truth.blow : plan.blow; if (b) more += `<path d="M190 142 Q${(190 + WX[b]) / 2} ${b === 'left' ? 150 : 170} ${WX[b]} 268" fill="none" stroke="#fbf7ea" stroke-width="15"/><path d="M190 142 Q${(190 + WX[b]) / 2} ${b === 'left' ? 150 : 170} ${WX[b]} 268" fill="none" stroke="#1f3f6b" stroke-width="9" marker-end="url(#ah)"/>`;
    return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The field of Kolin. Daun holds hills south of the road. His left is nearest you, his right farthest." font-family="Spectral,Georgia,serif" text-anchor="middle" fill="#2a2418"><defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f3f6b"/></marker><linearGradient id="hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d9862"/><stop offset=".45" stop-color="#aab07c"/><stop offset="1" stop-color="#b9c08a"/></linearGradient></defs>
      <rect x="-200" y="-900" width="1300" height="2400" fill="#bcc48d"/>${corn}<path d="M0 290C120 235 240 262 380 250S690 226 900 268V480C700 520 260 520 0 470z" fill="url(#hl)"/><g stroke="#5f6840" stroke-width="2.4" stroke-linecap="round" opacity=".65">${hach.join('')}</g>
      <path d="M0 158C200 128 420 190 900 142" fill="none" stroke="#f4ead0" stroke-width="13"/><path d="M0 158C200 128 420 190 900 142" fill="none" stroke="#a88759" stroke-width="6"/><text x="640" y="142" font-size="17" font-style="italic">The high road to Vienna</text>${house(60, 118, 'Planian')}${house(565, 214, 'Chotzemitz')}${house(800, 236, 'Krzeczhorz')}
      <g>${Array.from({ length: 6 }, (_, i) => `<g transform="translate(${128 + i * 16},${104 + (i % 2) * 3})"><rect width="11" height="14" fill="#23497d"/><path d="M-2 0l7.5-7 7.5 7z" fill="#17191d"/></g>`).join('')}<text x="172" y="88" font-size="20" font-weight="600">Your army</text></g>${J.WINGS.map(wing).join('')}${more}</svg>`;
  }
  function told() { const o = { left: [], centre: [], right: [] }, who = { intercept: 'Seized letter', deserter: 'Deserter', look: 'Zieten' }; for (const l of J.allLetters(S)) { if (l.wing && who[l.id]) o[l.wing].push(`${who[l.id]}: weak${S.verdicts[l.id] === 'doubt' ? ' (doubted)' : ''}`); if (l.strong) o[l.strong].push('Zieten: strong'); } return o; }

  /* ---------- the desk ---------- */
  function seal(id) { const c = /daun|intercept/.test(id) ? '#8c2920' : /miller|deserter/.test(id) ? '#7b6a4b' : '#1f3f6b', broken = id === 'intercept' || id === 'daun'; return `<svg class="seal" viewBox="0 0 46 46" aria-hidden="true"><path d="M23 2c6 0 8 3 12 5s7 6 8 12-1 9-3 13-7 9-13 11-11 0-16-3S3 31 2 25 4 13 8 9 17 2 23 2z" fill="${c}"/><circle cx="23" cy="23" r="13.5" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6"/>${/miller|deserter/.test(id) ? '<path d="M17 17l12 12M29 17L17 29" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>' : '<path d="M23 15v17M15 19c4-2 12-2 16 0M18 32h10" stroke="#fff" stroke-opacity=".7" stroke-width="2.6" fill="none" stroke-linecap="round"/>'}${broken ? '<path d="M25 1l-5 12 6 9-7 10 4 13" stroke="#f3efe3" stroke-width="3" fill="none"/>' : ''}</svg>`; }
  const letterHtml = l => `<article class="letter"><p class="sent">${esc(l.sent)}</p>${paras(l.text, 'body')}<div class="sign">${seal(l.id)}<div><b>${esc(l.from)}</b><span>${esc(l.about)}</span></div></div></article>`;
  function put(html) { const p = $('page'); p.innerHTML = html; p.scrollTop = 0; p.focus({ preventScroll: true }); }
  function next() { step++; save(); render(); }
  function render() {
    reading = false; $('again').setAttribute('aria-expanded', 'false'); $('again').textContent = 'Letters'; $('end').hidden = true;
    const E = ev(), ls = J.lettersFor(S); army = E.king; $('date').textContent = `${E.date} 1757, evening`; $('place').textContent = E.place; $('again').hidden = step < 0 || (S.evening === 0 && step === 0);
    const isPlan = E.battle && step >= ls.length; $('map').hidden = isPlan; $('field').hidden = !isPlan;
    if (step < 0) { show(null); put(`<div class="intro"><h1>June 1757</h1><p>You are Frederick of Prussia. Forty-odd thousand Austrians are shut up in Prague, and with them old Marshal Browne, dying of the wound he took in May.</p><p>Another army is gathering in the east under Marshal Daun, a careful man. You cannot see him. You have only letters.</p><p><b>One of your letters is a lie.</b> It can be caught, if you read closely. And Daun is reading you too: what you do now decides what he will believe later.</p><button class="main" id="go">Open the first letter</button><p class="note" style="margin-top:16px">About ten minutes. The people, places and siege are real. The letters are invented.</p></div>`); $('go').onclick = next; return; }
    if (step < ls.length) {
      const l = ls[step]; show(l); put(letterHtml(l) + (l.judge ? '<div class="pair"><button data-v="believe">I believe it</button><button data-v="doubt" class="no">I doubt it</button></div>' : `<button class="main" id="go">${step + 1 < ls.length ? 'Next letter' : E.battle ? 'Plan the battle' : 'Decide'}</button>`));
      if (l.judge) for (const b of $('page').querySelectorAll('[data-v]')) b.onclick = () => { J.judge(S, l.id, b.dataset.v); next(); }; else $('go').onclick = next; return;
    }
    show(null); if (isPlan) return battle();
    put(`<h2>${esc(E.ask)}</h2>` + E.options.map(o => `<button class="opt" data-o="${o.id}"><b>${esc(o.name)}</b><span>${esc(o.text)}</span></button>`).join(''));
    for (const b of $('page').querySelectorAll('[data-o]')) b.onclick = () => { J.choose(S, b.dataset.o); step = 0; plan = {}; save(); render(); };
  }
  function battle() {
    const set = (k, v) => { plan[k] = v; paint(); }, row = (k, list) => list.map(o => `<button class="opt small" data-k="${k}" data-v="${o.id}" aria-pressed="${plan[k] === o.id}"><b>${esc(o.name)}</b><span>${esc(o.text)}</span></button>`).join('');
    const heard = told(), wings = [['left', 'By the Planian road, nearest you.'], ['centre', 'Above Chotzemitz.'], ['right', 'The far heights by Krzeczhorz.']].map(([id, t]) => ({ id, name: 'His ' + id, text: t + (heard[id].length ? ' ' + heard[id].join('. ') + '.' : '') }));
    put(`<h2>Tomorrow you fight, or you do not.</h2><h3>Where does the blow fall?</h3>${row('blow', wings)}<h3>What do you let him see?</h3>${row('show', J.SHOW)}<h3>What do you hold back?</h3>${row('hold', J.HOLD)}<button class="main" id="fight">Give battle</button><button class="quiet" id="leave">Refuse battle and march away</button>`);
    const paint = () => { for (const b of $('page').querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', plan[b.dataset.k] === b.dataset.v); $('fight').disabled = !(plan.blow && plan.show && plan.hold); $('field').innerHTML = field(told(), null, $('field')); for (const w of $('field').querySelectorAll('.wing')) w.onclick = () => set('blow', w.dataset.w); };
    for (const b of $('page').querySelectorAll('[data-k]')) b.onclick = () => set(b.dataset.k, b.dataset.v);
    $('fight').onclick = () => { J.fight(S, { ...plan }); save(); ending(); }; $('leave').onclick = () => { J.fight(S, { decline: true }); save(); ending(); }; paint();
  }
  /* read old letters again: half the clues are in the ones before */
  $('again').onclick = () => {
    if (reading) return render(); reading = true; $('again').setAttribute('aria-expanded', 'true'); $('again').textContent = 'Back';
    const now = J.lettersFor(S).slice(0, step + 1).map(l => l.id), list = J.allLetters(S).filter(l => !ev().letters.includes(l.id) || now.includes(l.id)).reverse();
    put('<h2>Your letters</h2>' + list.map(l => `<details class="old"><summary><b>${esc(l.from)}</b><span>${esc(l.sent)}${S.verdicts[l.id] ? '. You ' + (S.verdicts[l.id] === 'doubt' ? 'doubted' : 'believed') + ' it' : ''}</span></summary>${paras(l.text, 'body')}</details>`).join(''));
  };

  function ending() {
    const R = S.result, T = S.truth, m = J.mind(S.choices), n = x => (x * 1000).toLocaleString('en-US'), ls = J.allLetters(S);
    const cost = R.plan.decline ? S.choices.force === 'thirty' ? 'Not a man lost, and Prague already free.' : 'Not a man lost, and Prague slipping away.' : `You lost about ${n(R.lost)} men. Daun lost about ${n(R.his)}.`;
    const right = ls.filter(l => l.judge).filter(l => (S.verdicts[l.id] === 'doubt') === l.lie).length, of = ls.filter(l => l.judge).length;
    $('end').innerHTML = `<div class="top"><div class="in"><h1>${J.TITLE[R.tier]}</h1><p class="cost">${cost}</p>${J.account(S).map(p => `<p>${esc(p)}</p>`).join('')}</div></div><div class="rest"><div class="in">
      <h2>How history changes</h2><p>${esc(J.after(S))}</p>
      ${R.why.length ? `<h2>What decided it</h2><ul class="why">${R.why.map(w => `<li class="${w.good ? '' : 'bad'}"><b>${w.good ? 'For you' : 'Against you'}</b><span>${esc(w.text)}</span></li>`).join('')}</ul>` : `<h2>Were you right to refuse?</h2><p>${R.best >= 1.05 ? 'No. With the right plan there was a victory waiting on those hills.' : 'Yes. No plan could have won there with the men you had.'}</p>`}
      <h2>What was really there</h2><div class="plan"></div>
      <h2>Your letters, opened again</h2><p>You judged ${right} of ${of} rightly.</p>${ls.map(l => `<div class="truth"><b>${esc(l.from)}</b> <small>${l.lie ? '<span class="lied">The lie.</span> ' : ''}${S.verdicts[l.id] ? 'You ' + (S.verdicts[l.id] === 'doubt' ? 'doubted' : 'believed') + ' it.' : ''}</small><p>“${esc(l.claim)}.” ${esc(l.truth)}</p></div>`).join('')}
      <h2>What Frederick did</h2><p>${esc(J.HISTORY)}</p>
      <div class="row"><button class="main" id="new">Play again, new letters</button><button class="main" id="same">Same letters, better plan</button></div></div></div>`;
    $('end').hidden = false; const pl = $('end').querySelector('.plan'); pl.innerHTML = field(null, { weak: T.weak, looks: m.looks, blow: R.plan.blow }, pl); $('end').scrollTop = 0; $('end').focus({ preventScroll: true }); $('new').onclick = () => start(); $('same').onclick = () => start(S.truth);
  }
  function start(truth) { S = J.newGame(Date.now() & 0x7fffffff, truth ? { ...truth } : null); step = truth ? 0 : -1; plan = {}; save(); render(); }

  new ResizeObserver(() => draw()).observe(cv); if (document.fonts) document.fonts.ready.then(() => draw());
  const d = load(); if (d && d.step >= 0) { S = d.S; step = d.step; render(); } else { start(); }
  F.juneUi = { get state() { return S; }, start, field };           // for tests
})();
