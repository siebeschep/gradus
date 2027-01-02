// Het venster achter het belletje: hoeveel meldingen er ook zijn, de knoppen staan altijd volledig in beeld.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, B200; before(async () => { N = await bouw(); b = await browser(); B200 = await browser(32); }); after(async () => { await b.close(); await B200.close(); await N.stop(); });
for (const [naam, toestel, groot] of [['gsm', GSM], ['kleine gsm', { ...GSM, viewport: { width: 320, height: 568 } }], ['gsm 200%', GSM, 1], ['laptop', LAPTOP], ['lage laptop', { ...LAPTOP, viewport: { width: 1280, height: 600 } }]]) test('meldingen: knoppen in beeld, enkel de lijst schuift, ' + naam, async () => {
  const id = await N.gebruiker(`m${naam.replace(/\W/g, '')}@test.be`, { naam: 'M', school: (await N.sql('select id from scholen limit 1'))[0].id }, { akkoord });
  for (const n of [1, 12]) {
    for (let i = n === 1 ? 0 : 1; i < n; i++) await N.sql("insert into notificaties (user_id,soort,titel,tekst,scherm,sleutel,verzonden) values ($1,'nieuw','2 nieuwe bestanden voor Klasafspraken','Semester 1 begint op 1 september, semester 2 op 4 januari.','punten',$2,now())", [id, 'k' + i]);
    const x = await open(groot ? B200 : b, N, { wie: id, toestel }), p = x.pg; await p.locator('#bel').click(); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const v = document.querySelector('.notivak'), d = v.parentElement.getBoundingClientRect(); return { knoppen: [...v.querySelectorAll('.knoppen .knop,.notikop button')].map(k => { const q = k.getBoundingClientRect(); return [k.getAttribute('aria-label') || k.textContent, q.top >= d.top && q.bottom <= Math.min(d.bottom, innerHeight) - 4 && q.right <= d.right]; }), schuift: v.querySelector('.notilijst').scrollHeight > v.querySelector('.notilijst').clientHeight + 1 }; });
    assert.deepEqual(r.knoppen, [['Sluiten', true], ['Instellingen', true], ['Alles wissen', true]]); assert.equal(r.schuift, n === 12); await p.getByRole('button', { name: 'Sluiten' }).click(); await p.waitForTimeout(400); assert.ok(!(await p.locator('.notivak').count()) || !(await p.locator('.notivak').isVisible())); assert.deepEqual(x.fouten, []); await x.sluit();
  }
});
