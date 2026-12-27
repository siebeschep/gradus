// 29: elke kleur heeft één betekenis. Toets = vol label, taak = enkel een rand, rood = ongelezen of fout. 35: elke profielpagina heeft dezelfde zwarte kop.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b; before(async () => { N = await bouw(); b = await browser(); }); after(async () => { await b.close(); await N.stop(); });
const zet = async (w, thema) => { const x = await open(b, N, { toestel: { ...LAPTOP, viewport: { width: w, height: 844 } }, pad: '/nieuw/?voorbeeld' }); await x.pg.evaluate(`inst.thema='${thema}';teken()`); return x; };
for (const thema of ['licht', 'donker']) for (const w of [390, 1440]) test(`29: toets vol, taak een rand, ${thema}, ${w}`, async () => {
  const x = await zet(w, thema), p = x.pg; await p.evaluate("gaNaar('agenda');agBeeld='lijst';teken()"); await p.waitForTimeout(500); if (await p.evaluate(t => inst.thema !== t, thema)) await p.evaluate(`inst.thema='${thema}';teken()`);
  const l = await p.evaluate(() => [...document.querySelectorAll('.taakrij .merkje')].map(n => { const s = getComputedStyle(n); return { t: n.textContent, vol: !/, 0\)$|transparent/.test(s.backgroundColor), rand: s.boxShadow.includes('inset') }; }));
  assert.ok(l.some(m => m.t === 'Toets') && l.some(m => m.t === 'Taak'), JSON.stringify(l)); for (const m of l) { assert.equal(m.vol, /Toets|Examen/.test(m.t), JSON.stringify(m)); assert.equal(m.rand, !m.vol, JSON.stringify(m)); }
  const t = await p.evaluate(() => [...document.querySelectorAll('.teller')].filter(n => n.offsetWidth).map(n => getComputedStyle(n).backgroundColor)); assert.ok(t.length); for (const k of t) assert.equal(k, 'rgb(192, 38, 26)');
  assert.deepEqual(x.fouten, []); await x.sluit();
});
