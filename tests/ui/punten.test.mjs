// Punten in de app: enkel dit schooljaar (11), en de knoppen van twee semesters.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const punten = async (id, l) => { for (const [i, vak, score, datum, onderdeel = 'DW'] of l) await N.sql("insert into items (user_id, soort, id, bron) values ($1, 'punt', $2, $3)", [id, i, { titel: 'Toets ' + i, vak, score, datum, onderdeel, periode: '' }]); };
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('11: punten van vorig jaar tellen nergens mee, ' + naam, async () => {
  const id = await N.gebruiker(`p${naam}@test.be`, { school: sch, naam: 'Ann' }, { akkoord }); await punten(id, [['1', 'Wiskunde', '8/10', '2026-10-01'], ['2', 'Wiskunde', '0/10', '2025-10-01'], ['3', 'Latijn', '1/10', '2026-05-01'], ['4', 'Frans', '6/10', '2026-11-01']]);
  const x = await open(b, N, { wie: id, toestel, tijd: '2026-12-20T17:00:00+01:00' }), p = x.pg; const lees = () => p.evaluate("[cijfers().totaal, cijfers().vakken.map(v => v.naam).join(), cijfers().punten.length, totaalVerloop(cijfers().punten).length]");
  for (const per of ["huidigSemester()", "''"]) { await p.evaluate(`periode = ${per}; teken()`); assert.deepEqual(await lees(), [70, 'Frans,Wiskunde', 2, 2]); }
  await p.evaluate("gaNaar('punten')"); await p.clock.runFor(800); const t = await p.locator('#scherm').innerText(); assert.match(t, /80%/); assert.doesNotMatch(t, /Latijn/); assert.equal(await p.evaluate("lijst('punt').length"), 4); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('19: een oud punt formatief maken maakt het niet opnieuw "Nieuw"', async () => {
  const id = await N.gebruiker('n@test.be', { school: sch }, { akkoord }); await punten(id, [['1', 'Wiskunde', '8/10', '2026-10-01'], ['2', 'Frans', '6/10', '2026-10-02'], ['3', 'Frans', '9/10', '2026-12-24']]);
  await N.sql('alter table items disable trigger toegevoegd_vast'); await N.sql("update items set toegevoegd = now() - case id when '3' then interval '1 day' else interval '60 days' end where user_id=$1", [id]); await N.sql('alter table items enable trigger toegevoegd_vast');
  const x = await open(b, N, { wie: id }), nieuw = () => x.pg.evaluate("nieuwePunten().map(p => p.id).join()"); assert.equal(await nieuw(), '3'); await x.pg.evaluate("zetFormatief(lijst('punt').find(p => p.id === '1'))"); await x.pg.waitForTimeout(500); assert.equal(await nieuw(), '3'); await x.pg.evaluate('ververs()'); assert.equal(await nieuw(), '3'); await x.sluit();
});
