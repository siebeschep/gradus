// Een punt in een lijst: de rij is een knop, "Meer acties" staat ernaast. Werkt met muis, vinger en toetsenbord (13).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { browser, open, GSM, LAPTOP } from '../hulp/scherm.mjs'; import { proef, SCHERMEN, DAG } from '../hulp/proef.mjs';
let P, b; before(async () => { P = await proef(); b = await browser(); }); after(async () => { await b.close(); await P.N.stop(); });
const venster = p => p.evaluate(() => document.querySelector('#venster').open), dicht = async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(700); assert.equal(await venster(p), false); }, rust = p => p.waitForTimeout(700);
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) test(`punt openen en acties, ${naam}`, async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: { ...toe, reducedMotion: 'reduce' } }), p = x.pg; await p.evaluate(`(() => { ${SCHERMEN.tabel} })()`); await rust(p);
  if (!await p.locator('#scherm .puntrij').count()) { await p.evaluate(`(() => { ${SCHERMEN.vak} })()`); await rust(p); }
  const rij = p.locator('#scherm .puntrij').first(), knop = rij.locator('.puntopen'), meer = rij.locator('.meerknop'), tik = l => toe.hasTouch ? l.tap() : l.click();
  assert.equal(await rij.getAttribute('role'), null); assert.equal(await rij.locator('button button').count(), 0);
  await tik(knop); await rust(p); assert.equal(await venster(p), true); await dicht(p);
  await tik(meer); await rust(p); assert.equal(await venster(p), false); assert.ok(await p.locator('.menupop').count(), 'menu open'); await p.keyboard.press('Escape'); await rust(p); assert.equal(await p.locator('.menupop').count(), 0);
  await knop.focus(); await p.keyboard.press('Enter'); await rust(p); assert.equal(await venster(p), true); await dicht(p);
  await knop.focus(); await p.keyboard.press('Space'); await rust(p); assert.equal(await venster(p), true); await dicht(p);
  await knop.focus(); await p.keyboard.press('Tab'); assert.ok(await meer.evaluate(n => n === document.activeElement), 'Tab gaat naar Meer acties'); await p.keyboard.press('Enter'); await rust(p); assert.ok(await p.locator('.menupop').count()); await p.keyboard.press('Escape'); await rust(p);
  if (!toe.hasTouch) { await knop.click({ button: 'right' }); await rust(p); assert.ok(await p.locator('.menupop').count(), 'rechtermuisknop'); await p.keyboard.press('Escape'); }
  else { // vegen: de acties komen tevoorschijn en het punt gaat niet open
    const m = await rij.boundingBox(), y = m.y + m.height / 2, c = await p.context().newCDPSession(p), raak = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await raak('touchStart', 280); for (const x of [260, 220, 170, 110, 60]) await raak('touchMove', x); await raak('touchEnd'); await rust(p); assert.ok(await p.locator('.rijacties').count(), 'acties na vegen'); assert.equal(await venster(p), false);
  }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('elk scherm heeft zijn eigen paginatitel', async () => {
  const wil = { vandaag: 'Vandaag, Gradus', vakken: 'Punten, Gradus', grafiek: 'Grafiek, Gradus', tabel: 'Alle punten, Gradus', bestanden: 'Bestanden, Gradus', agenda: 'Agenda, Gradus', samen: 'Berichten, Gradus', focus: 'Focus, Gradus' };
  for (const toe of [GSM, LAPTOP]) { const x = await open(b, P.N, { wie: P.id, toestel: toe, tijd: DAG }), p = x.pg, uit = {}; for (const k in wil) { await p.evaluate(`(() => { ${SCHERMEN[k]} })()`); uit[k] = await p.title(); } assert.deepEqual(uit, wil);
    await p.evaluate("gaNaar('profiel')"); assert.match(await p.title(), /, Gradus$/); if (toe === GSM) { await p.evaluate("openVak('Wiskunde')"); assert.equal(await p.title(), 'Wiskunde, Gradus'); } await x.sluit(); }
  const y = await open(b, P.N, { toestel: GSM }); assert.equal(await y.pg.title(), 'Aanmelden, Gradus'); await y.sluit();
});
