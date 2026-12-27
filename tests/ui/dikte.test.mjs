// 30: vet is er enkel voor wat eerst gelezen moet worden. Hoogstens 40% van de stukjes tekst is 700 of 800.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b; before(async () => { N = await bouw(); b = await browser(); }); after(async () => { await b.close(); await N.stop(); });
const S = { vandaag: "gaNaar('vandaag')", vakken: "gaNaar('punten')", 'te doen': "gaNaar('agenda');agBeeld='lijst';teken()", samen: "gaNaar('berichten')" };
for (const w of [390, 1440]) test(`30: hoogstens 40% vet, ${w}`, async () => {
  const x = await open(b, N, { toestel: { ...LAPTOP, viewport: { width: w, height: 844 } }, pad: '/nieuw/?voorbeeld' }), p = x.pg;
  for (const [n, js] of Object.entries(S)) { await p.evaluate(js); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const t = document.createTreeWalker(document.body, 4); let k, vet = 0, al = 0, titel = getComputedStyle(document.querySelector('#titel')).fontWeight; while (k = t.nextNode()) { const e = k.parentElement; if (!k.data.trim() || !e.getClientRects().length || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('script,style,.vt')) continue; al++; if (+getComputedStyle(e).fontWeight >= 700) vet++; } return { deel: vet / al, al, titel }; });
    assert.ok(r.al > 15, n); assert.ok(r.deel <= .4, `${n}: ${Math.round(r.deel * 100)}% vet`); assert.equal(r.titel, '800', n); }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
