/* Plays the June episode in the real page, desktop and phone. node tests/june-browser.js [folder for screenshots] */
const { chromium, devices } = require('playwright'), path = require('path'), assert = require('assert'), out = process.argv[2];
async function play(b, name, opts, truth, picks, plan) {
  const p = await (await b.newContext(opts)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('failed ' + r.url())); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  let n = 0; const shot = async k => { if (out) await p.screenshot({ path: `${out}/june-${name}-${String(++n).padStart(2, '0')}-${k}.png` }); };
  await p.goto('file://' + path.join(__dirname, '../june.html')); await p.waitForTimeout(900); await shot('intro'); await p.evaluate(t => FRD.juneUi.start(t), truth); let shots = 0;
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(shots < 4 ? 1700 : 120); const kind = await p.evaluate(() => document.querySelector('#fight') ? 'plan' : document.querySelector('[data-o]') ? 'ask' : document.querySelector('[data-v]') ? 'judge' : 'next'); if (shots++ < 4 || kind === 'plan') await shot(kind);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    if (kind === 'plan') break; if (i === 4) { await p.click('#again'); assert.ok(await p.$('.old')); await p.click('#again'); }
    if (i === 5) { const before = await p.textContent('#page'); await p.reload(); await p.waitForTimeout(300); assert.equal(await p.textContent('#page'), before, 'a reload keeps your place'); }
    await p.click(kind === 'ask' ? `[data-o=${picks[await p.evaluate(() => FRD.june.EVENINGS[FRD.juneUi.state.evening].key)]}]` : kind === 'judge' ? '[data-v=believe]' : '#go');
  }
  if (plan) { assert.ok(await p.isDisabled('#fight')); for (const k in plan) await p.click(`[data-k=${k}][data-v=${plan[k]}]`); await shot('planned'); await p.click('#fight'); } else await p.click('#leave');
  await p.waitForSelector('#end:not([hidden])'); await shot('end'); if (out) { await p.evaluate(() => { document.querySelector('.plan').scrollIntoView({ block: 'center' }); }); await shot('truth'); }
  const t = await p.textContent('#end'); assert.doesNotMatch(t, /undefined|NaN/); assert.deepEqual(errs, []); console.log(name, 'ok:', await p.textContent('#end h1')); await p.click('#same'); assert.match(await p.textContent('#page'), /Duke of Bevern/); assert.deepEqual(await p.evaluate(() => FRD.juneUi.state.truth), truth);
}
(async () => { const b = await chromium.launch(), { defaultBrowserType, ...phone } = devices['iPhone 13'];
  const r = await Promise.allSettled([play(b, 'desktop', { viewport: { width: 1280, height: 800 } }, { men: 44, weak: 'centre', liar: 'miller', lie: 'left' }, { answer: 'press', ride: 'count', force: 'ten', ruse: 'right', look: 'centre' }, { blow: 'centre', show: 'feint', hold: 'horse' }),
    play(b, 'phone', phone, { men: 54, weak: 'left', liar: 'deserter', lie: 'right' }, { answer: 'stand', ride: 'follow', force: 'ten', ruse: 'none', look: 'right' }, { blow: 'right', show: 'open', hold: 'foot' }), play(b, 'refuse', phone, { men: 34, weak: 'right', liar: 'intercept', lie: 'left' }, { answer: 'back', ride: 'show', force: 'thirty', ruse: 'retreat', look: 'left' }, null)]);
  await b.close(); for (const x of r) if (x.status === 'rejected') { console.error(x.reason); process.exitCode = 1; } })();
