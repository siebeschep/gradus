// Alle schermen nagekeken met axe, licht en donker, op gsm en laptop (10, 13).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { browser, open, GSM, LAPTOP } from '../hulp/scherm.mjs'; import { proef, SCHERMEN, DAG } from '../hulp/proef.mjs'; import { axe } from '../hulp/axe.mjs';
const REGELS = ['color-contrast', 'label-content-name-mismatch', 'nested-interactive']; let P, b; before(async () => { P = await proef(); b = await browser(); }); after(async () => { await b.close(); await P.N.stop(); });
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) for (const [thema, colorScheme] of [['licht', 'light'], ['donker', 'dark']]) test(`elk scherm, ${naam}, ${thema}`, async () => {
  const mis = new Set(), kijk = async (p, plek) => { for (const f of await axe(p, REGELS)) mis.add(plek + ' | ' + f); }, toestel = { ...toe, colorScheme, reducedMotion: 'reduce' };
  for (const wie of thema === 'licht' ? [P.id, P.hoger] : [P.id]) { const x = await open(b, P.N, { wie, toestel, tijd: DAG }), p = x.pg; for (const [k, c] of Object.entries(SCHERMEN)) { if (wie === P.hoger && ['chat', 'leden', 'detail'].includes(k)) continue; await p.evaluate(`(() => { ${c} })()`); await p.clock.runFor(1200); await p.waitForTimeout(150); await kijk(p, k); } assert.deepEqual(x.fouten, []); await x.sluit(); }
  const x = await open(b, P.N, { toestel }); for (const s of [0, 1, 2, 3, 4]) { await x.pg.evaluate(`toonLoginStap(${s})`); await x.pg.waitForTimeout(850); await kijk(x.pg, 'aanmelden ' + s); } await x.sluit();
  const w = await P.N.gebruiker(`nieuw${naam}${thema}@test.be`, { ingesteld: false }), y = await open(b, P.N, { wie: w, toestel }); if (await y.pg.evaluate('!wizard')) await y.pg.evaluate('instellen()');
  for (let s = 0; s < await y.pg.evaluate("instelStappen({ niveau: 'secundair' }).l.length"); s++) { await y.pg.evaluate(`Object.assign(wizard.w, { niveau: 'secundair', school: '${P.school}', klas: '5A', naam: 'Ann' }); wizard.stap = ${s}; tekenInstel(1)`); await y.pg.waitForTimeout(850); await kijk(y.pg, 'instellen ' + s); } await y.sluit();
  assert.deepEqual([...mis].slice(0, 40), []);
});
