/* Plays the real page from a plain file, at desktop and phone size. node tests/browser.js [folder for screenshots] */
const { chromium, devices } = require('playwright'), path = require('path'), assert = require('assert');
const out = process.argv[2], url = 'file://' + path.join(__dirname, '../index.html');
async function play(b, name, opts) {
  const p = await (await b.newContext(opts)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('failed ' + r.url())); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const shot = async n => { if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); }, touch = opts.hasTouch;
  const state = () => p.evaluate(() => FRD.ui.state), hit = async id => { const q = await p.evaluate(id => { const t = FRD.places.towns[id]; return [FRD.view.sx(t.x), FRD.view.sy(t.y)]; }, id); touch ? await p.touchscreen.tap(...q) : await p.mouse.click(...q); };
  await p.goto(url); await p.waitForTimeout(1200); await shot('1-intro'); await p.click('#sheetButtons button'); await p.waitForTimeout(300); await shot('2-start');
  await hit('prague'); await p.waitForTimeout(900); assert.match(await p.textContent('#panel h2'), /Prague/); await shot('3-town');
  await p.click('#toProv'); await p.waitForTimeout(700); assert.match(await p.textContent('#panel h2'), /Central Bohemia/); await shot('3b-province');
  const q = await p.evaluate(() => { const a = FRD.places.towns.prague, v = FRD.view; return [v.sx(a.x - 30), v.sy(a.y + 6)]; }); await p.click('#panel .close'); touch ? await p.touchscreen.tap(...q) : await p.mouse.click(...q); await p.waitForTimeout(700); assert.match(await p.textContent('#panel h2'), /Central Bohemia/, 'open country opens its province');
  await p.click('#fast'); await p.click('[data-pace=forced]'); await p.waitForTimeout(1100); await shot('4-marching');
  await p.waitForFunction(() => FRD.ui.state.army.pos.town === 'prague' && !FRD.ui.state.army.goal, null, { timeout: 15000 }); await p.waitForTimeout(500);
  const S = await state(); assert.ok(S.day >= 4 && S.day <= 10, 'day ' + S.day); const d = S.day; await p.waitForTimeout(600); assert.equal((await state()).day, d, 'the clock stops on arrival');
  await p.click('#menuBtn'); await p.click('#fred'); await p.waitForTimeout(400); await shot('5-menu'); await p.click('#panel .close');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll');
  /* a reload carries on */
  await p.reload(); await p.waitForTimeout(500); assert.match(await p.textContent('#sheetButtons'), /Continue from/); await p.click('#sheetButtons button'); assert.equal((await state()).day, d);
  /* run on to the seasons and the end of the year */
  for (const [day, n] of [[183, '6-autumn'], [226, '7-winter']]) { await p.evaluate(day => { const S = FRD.ui.state; while (S.day < day) FRD.campaign.step(S); FRD.view.redraw(); }, day); await p.waitForTimeout(900); await shot(n); }
  await p.evaluate(() => { const S = FRD.ui.state; while (S.day < 256) FRD.campaign.step(S); }); await p.click('#play'); await p.waitForSelector('#sheet:not([hidden])', { timeout: 5000 }); assert.match(await p.textContent('#sheetTitle'), /Winter quarters/); await shot('8-end');
  assert.deepEqual(errs, []); console.log(name, 'ok');
}
(async () => { const b = await chromium.launch(); const { defaultBrowserType, ...phone } = devices['iPhone 13'];
  const r = await Promise.allSettled([play(b, 'desktop', { viewport: { width: 1280, height: 800 } }), play(b, 'phone', phone)]); await b.close();
  for (const x of r) if (x.status === 'rejected') { console.error(x.reason); process.exitCode = 1; } })();
