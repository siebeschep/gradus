// Minder beweging op het toestel (12): geen enkele animatie langer dan 50 ms, tenzij je zelf "Volledig" koos.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { browser, open, GSM, LAPTOP } from '../hulp/scherm.mjs'; import { proef, SCHERMEN } from '../hulp/proef.mjs';
let P, b; before(async () => { P = await proef(); b = await browser(); }); after(async () => { await b.close(); await P.N.stop(); });
const stil = { reducedMotion: 'reduce' }; // elke animatie en overgang die start, wordt genoteerd met haar duur
const spion = c => c.addInitScript(() => { window.duurt = []; const zie = () => { for (const a of document.getAnimations()) { const t = a.effect?.getComputedTiming(); if (t && t.endTime > 50) duurt.push(`${a.animationName || a.transitionProperty || 'js'} ${Math.round(t.endTime)} ms op ${a.effect.target?.id || a.effect.target?.className}`); } requestAnimationFrame(zie); }; document.addEventListener('DOMContentLoaded', zie); });
const lang = p => p.evaluate(() => [...new Set(window.duurt)]);
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) test('12: niets beweegt langer dan 50 ms, ' + naam, async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: { ...toe, ...stil }, voor: spion }), p = x.pg, mis = {}; for (const [k, c] of Object.entries(SCHERMEN)) { await p.evaluate(`(() => { ${c} })()`); await p.waitForTimeout(250); const l = await lang(p); if (l.length) mis[k] = l.slice(0, 4); await p.evaluate(() => { window.duurt = []; }); }
  assert.deepEqual(mis, {}); assert.deepEqual(x.fouten, []); await x.sluit();
  const y = await open(b, P.N, { toestel: { ...toe, ...stil }, voor: spion }); await y.pg.locator('#lvolg').click(); await y.pg.waitForTimeout(300); await y.pg.locator('#email').fill('foto@test.be'); await y.pg.locator('#lvolg').click(); await y.pg.waitForTimeout(300); await y.pg.locator('#wachtwoord').fill('goed genoeg'); await y.pg.locator('#lvolg').click(); await y.pg.waitForTimeout(2500); assert.deepEqual(await lang(y.pg), []); assert.ok(await y.pg.locator('#aanmelden').isHidden()); await y.sluit();
});
test('12: de eigen keuze gaat voor', async () => {
  await P.N.sql(`update instellingen set data = data || '{"beweging":"vol"}' where user_id=$1`, [P.id]); const x = await open(b, P.N, { wie: P.id, toestel: { ...GSM, ...stil }, voor: spion }), p = x.pg; assert.equal(await p.evaluate('rustig()'), false); await p.evaluate("window.duurt = []; gaNaar('punten')"); await p.waitForTimeout(500); assert.ok((await lang(p)).length > 0);
  await p.evaluate("gaNaar('profiel'); instelOpen('uitzicht')"); await p.getByRole('button', { name: 'Rustig' }).click(); await p.waitForTimeout(600); assert.equal(await p.evaluate('rustig()'), true); assert.equal(await p.getByRole('button', { name: 'Rustig' }).getAttribute('aria-pressed'), 'true'); await x.sluit(); await P.N.sql("update instellingen set data = data - 'beweging' where user_id=$1", [P.id]);
  const y = await open(b, P.N, { wie: P.id }); assert.equal(await y.pg.evaluate('rustig()'), false); await y.pg.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await y.pg.evaluate('rustig()'), true); await y.sluit();
});
