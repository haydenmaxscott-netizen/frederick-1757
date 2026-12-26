'use strict';
const test = require('node:test'), assert = require('node:assert'); require('../js/june/rules.js');
const J = globalThis.FRD.june, W = J.WINGS;
const truths = []; for (const men of J.SIZES) for (const weak of W) for (const liar of J.LIARS) for (const lie of W.filter(w => w !== weak)) truths.push({ men, weak, liar, lie });
const E = J.EVENINGS, ids = k => E.find(e => e.key === k).options.map(o => o.id);
function play(truth, c, plan) { const S = J.newGame(1, { ...truth }); for (const e of E) if (!e.battle) { const id = c[e.key]; assert.ok(J.choose(S, typeof id === 'function' ? id(S) : id)); } J.fight(S, typeof plan === 'function' ? plan(S) : plan); return S; }
const share = (c, plan, ok = s => s >= 2) => truths.filter(t => ok(play(t, c, plan).result.score)).length / truths.length;

test('the rules never touch the screen or roll hidden dice', () => assert.doesNotMatch(require('fs').readFileSync(__dirname + '/../js/june/rules.js', 'utf8'), /\b(document|window|canvas|localStorage|Math\.random)\b/));
test('exactly one letter lies, and its clue is on the page', () => {
  for (const t of truths) {
    const S = play(t, { answer: 'stand', ride: 'count', force: 'ten', ruse: 'none', look: 'left' }, { decline: true }), L = Object.fromEntries(J.allLetters(S).map(l => [l.id, l]));
    assert.deepEqual(Object.values(L).filter(l => l.lie).map(l => l.id), [t.liar]);
    assert.match(L.bevern.text, /smell the bread/); assert.equal(/this morning/.test(L.miller.sent), t.liar === 'miller'); assert.equal(/Browne rides beside me/.test(L.intercept.text), t.liar === 'intercept'); assert.equal(/starve/.test(L.deserter.text), t.liar === 'deserter');
    for (const l of Object.values(L)) assert.doesNotMatch(JSON.stringify(l), /undefined|NaN/, l.id);
  }
});
test('no fixed plan, played blind, wins more than 65% of the time', () => {
  let top = [0]; const all = [];
  for (const answer of ids('answer')) for (const ride of ids('ride')) for (const force of ids('force')) for (const ruse of ids('ruse')) for (const blow of W) for (const show of J.SHOW) for (const hold of J.HOLD) { const p = share({ answer, ride, force, ruse, look: 'left' }, { blow, show: show.id, hold: hold.id }); all.push(p); if (p > top[0]) top = [p, answer, ride, force, ruse, blow, show.id, hold.id]; }
  console.log('best blind plan', top.join(' '), '| average', (all.reduce((a, b) => a + b) / all.length).toFixed(2)); assert.ok(top[0] <= .65, top.join(' '));
});
/* A reader: uses only what the letters say, and the clues in them */
const honest = S => { const ls = J.allLetters(S), g = id => ls.find(l => l.id === id), out = []; const i = g('intercept'), d = g('deserter'); if (i && !/rides beside me/.test(i.text)) out.push(i.wing); if (d && !/starve/.test(d.text)) out.push(d.wing); return out[0]; };
const roads = {
  'bold bluff': [{ answer: 'press', ride: 'count', force: 'ten', ruse: S => honest(S) === 'right' ? 'left' : 'right', look: honest }, S => ({ blow: honest(S), show: 'feint', hold: 'horse' })],
  'careful army': [{ answer: 'press', ride: 'show', force: 'twenty', ruse: S => honest(S) === 'right' ? 'left' : 'right', look: honest }, S => ({ blow: honest(S), show: 'feint', hold: 'horse' })],
  'draw him down': [{ answer: 'back', ride: 'count', force: 'twenty', ruse: 'retreat', look: honest }, S => ({ blow: honest(S), show: 'open', hold: 'horse' })],
  'every man': [{ answer: 'press', ride: 'show', force: 'thirty', ruse: S => honest(S) === 'right' ? 'left' : 'right', look: honest }, S => ({ blow: honest(S), show: 'feint', hold: 'horse' })],
  'fooled reader': [{ answer: 'press', ride: 'count', force: 'ten', ruse: 'right', look: 'left' }, S => ({ blow: J.letter(S, 'deserter').wing, show: 'feint', hold: 'horse' })],
  'as history': [{ answer: 'stand', ride: 'show', force: 'ten', ruse: 'none', look: 'left' }, { blow: 'right', show: 'open', hold: 'foot' }],
};
test('several careful roads work, and history’s own road mostly fails', () => {
  const r = {}; for (const k in roads) { r[k] = share(...roads[k]); const sc = [0, 0, 0, 0]; truths.forEach(t => sc[play(t, ...roads[k]).result.score]++); console.log(k.padEnd(14), 'wins', r[k].toFixed(2), 'scores 0-3', sc.join(' ')); }
  assert.ok(Object.values(r).filter(v => v >= .6).length >= 3); assert.ok(r['as history'] <= .35);
});
test('a saved game reads the same letters', () => { const S = J.newGame(7); J.choose(S, 'press'); J.choose(S, 'count'); const T = JSON.parse(JSON.stringify(S)); assert.deepEqual(J.allLetters(S), J.allLetters(T)); });
