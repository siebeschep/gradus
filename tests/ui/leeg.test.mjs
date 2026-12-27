// 38: een leeg scherm toont de blokken die er straks staan, een schermlezer slaat ze over, en er staat een knop onder.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, id; before(async () => { N = await bouw(); b = await browser(); const sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; id = await N.gebruiker('leeg@test.be', { school: sch, naam: 'Noor' }, { akkoord }); }); after(async () => { await b.close(); await N.stop(); });
const S = { vandaag: ["gaNaar('vandaag')", 5, /Taak/], vakken: ["gaNaar('punten')", 3, /Punt/], week: ["agBeeld='week';gaNaar('agenda')", 5, /Toevoegen|Taak/], lijst: ["agBeeld='lijst';gaNaar('agenda')", 5, /Taak/], samen: ["gaNaar('berichten')", 2, /Nieuwe groep/] };
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('38: lege schermen, ' + naam, async () => {
  const x = await open(b, N, { wie: id, toestel, tijd: '2027-01-12T10:40:00+01:00' }), p = x.pg;
  for (const [n, [js, tel, knop]] of Object.entries(S)) { await p.evaluate(js); await p.clock.runFor(900); await p.waitForTimeout(500); const t = p.locator('.tekening:visible'); assert.equal(await t.count(), 1, n); assert.equal(await t.locator('i').count(), tel, n); assert.equal(await t.getAttribute('aria-hidden'), 'true'); assert.ok((await t.boundingBox()).height <= 160, n); assert.ok(await p.locator('#scherm button:visible', { hasText: knop }).count() > 0, n); }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('38: met gegevens staat er geen tekening', async () => { const x = await open(b, N, { toestel: GSM, pad: '/nieuw/?voorbeeld' }), p = x.pg; for (const n of ['vandaag', 'vakken', 'lijst', 'samen']) { await p.evaluate(S[n][0]); await p.waitForTimeout(500); assert.equal(await p.locator('.tekening').count(), 0, n); } await x.sluit(); });
