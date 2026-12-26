'use strict';
const test = require('node:test'), assert = require('node:assert');
const F = require('./load.js'), M = F.map, C = F.campaign, P = F.places;
const run = (S, days) => { for (let i = 0; i < days; i++) C.step(S); };
const go = (S, to, pace) => { assert.ok(C.march(S, to, pace), 'march to ' + to); let n = 0; while (S.army.goal && n++ < 400) C.step(S); return n; };

test('the rules never touch the screen', () => {
  const fs = require('fs'); for (const f of ['map', 'campaign']) assert.doesNotMatch(fs.readFileSync(__dirname + '/../js/rules/' + f + '.js', 'utf8'), /\b(document|window|canvas|localStorage|Math\.random)\b/);
});
test('every town sits in its own province, and every town can be reached', () => {
  for (const t of Object.values(P.towns)) { assert.equal(M.provinceAt(t.x, t.y), t.prov, t.name); assert.ok(M.route({ town: 'dresden' }, t.id), t.name); }
});
test('distances match the real map', () => {
  const crow = (a, b) => Math.hypot(P.towns[a].x - P.towns[b].x, P.towns[a].y - P.towns[b].y);
  const sphere = (a, b) => { const r = Math.PI / 180, A = P.towns[a], B = P.towns[b]; return 6371 * Math.acos(Math.sin(A.lat*r)*Math.sin(B.lat*r) + Math.cos(A.lat*r)*Math.cos(B.lat*r)*Math.cos((A.lon-B.lon)*r)); };
  for (const [a, b] of [['berlin', 'breslau'], ['dresden', 'prague'], ['leipzig', 'vienna'], ['stralsund', 'brunn'], ['gotha', 'ratibor']]) assert.ok(Math.abs(crow(a, b) / sphere(a, b) - 1) < .01, a + b);
  for (const r of M.roads) { const k = r.km / crow(r.a, r.b); assert.ok(k >= 1 && k < 1.75, r.a + '-' + r.b + ' winds ' + k.toFixed(2)); }
});
test('calendar', () => { assert.equal(C.sayLong(0), 'Monday 18 April 1757'); assert.equal(C.sayLong(C.dayOf('12-05')), 'Monday 5 December 1757'); assert.equal(C.say(C.LAST), '31 December'); });
test('the plan keeps its promise about the day of arrival', () => {
  for (const to of ['prague', 'breslau', 'erfurt', 'vienna', 'kolberg']) for (const pace of ['steady', 'forced']) { const S = C.newCampaign(1), p = C.plan(S, to, pace); go(S, to, pace); assert.equal(S.day, p.arrive, to + ' ' + pace); assert.equal(S.army.pos.town, to); }
});
test('orders can change on the road, and turning back takes as long as coming', () => {
  const S = C.newCampaign(1); C.march(S, 'prague', 'steady'); run(S, 3); assert.ok(S.army.pos.road != null);
  const back = C.plan(S, 'dresden', 'steady'); assert.ok(Math.abs(back.days - 3) <= 1); go(S, 'dresden', 'steady'); assert.equal(S.army.pos.town, 'dresden');
  C.march(S, 'berlin', 'steady'); run(S, 2); C.halt(S); const at = JSON.stringify(S.army.pos); run(S, 5); assert.equal(JSON.stringify(S.army.pos), at);
});
test('forced marches are faster, cost men, and rest brings some back', () => {
  const a = C.newCampaign(1), b = C.newCampaign(1), da = go(a, 'breslau', 'steady'), db = go(b, 'breslau', 'forced');
  assert.ok(db < da * .75); assert.equal(a.army.men, 60000); assert.ok(b.army.men < 60000 && b.army.men > 57000, String(b.army.men));
  const low = b.army.men; run(b, 20); assert.ok(b.army.men > low); assert.ok(b.army.men + b.army.behind + b.army.lost === 60000); assert.ok(b.army.tired === 0);
});
test('a saved campaign plays on exactly as before', () => {
  const S = C.newCampaign(1); C.march(S, 'olmutz', 'forced'); run(S, 6); const T = JSON.parse(JSON.stringify(S)); run(S, 30); run(T, 30); assert.deepEqual(S, T);
});
test('the year ends on 31 December', () => { const S = C.newCampaign(1); run(S, 400); assert.equal(S.day, C.LAST); assert.ok(S.over); assert.equal(C.march(S, 'prague', 'steady'), false); });
/* His routes are only known to the nearest town here, and some days are estimates, so two days’ grace. */
test('Frederick’s own marches can be done within two days of the record', () => {
  const S = C.newCampaign(1); const late = [];
  for (const h of C.history) {
    if (S.army.pos.town !== h.town) { const s = C.plan(S, h.town, 'steady'), pace = S.day + s.days <= h.day ? 'steady' : 'forced'; const n = go(S, h.town, pace); if (process.env.SHOW) console.log(C.say(h.day).padEnd(13), h.town.padEnd(12), pace, n + 'd', 'slack', h.day - S.day, C.mood(S), S.army.men); }
    if (S.day > h.day + 2) late.push(h.town + ' ' + C.say(h.day) + ' late ' + (S.day - h.day)); while (S.day < h.day) C.step(S);
  }
  assert.deepEqual(late, []);
});
