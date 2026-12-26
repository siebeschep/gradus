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
const sem = `insert into semesters (start1, start2, bereik, doel) values ('2026-09-01', '2027-01-04', 'niveau', 'secundair')`;
test('25: een open tabblad volgt de semesterwissel, behalve als je zelf een andere periode koos', async () => {
  await N.sql(sem); const id = await N.gebruiker('w@test.be', { school: sch }, { akkoord }); await punten(id, [['1', 'Frans', '6/10', '2026-11-01']]); const uit = [];
  for (const kies of [null, "''"]) { const x = await open(b, N, { wie: id, tijd: '2027-01-03T23:50:00+01:00' }), p = x.pg; assert.equal(await p.evaluate('periode'), '1'); if (kies) await p.evaluate(`periode = ${kies}; teken()`); await p.clock.runFor(15 * 60e3); await p.waitForTimeout(300); uit.push(await p.evaluate('periode')); assert.deepEqual(x.fouten, []); await x.sluit(); }
  assert.deepEqual(uit, ['2', '']); await N.sql('delete from semesters');
});
test('20: net na middernacht staat een nieuw punt op vandaag', async () => {
  const id = await N.gebruiker('m@test.be', { school: sch }, { akkoord }), x = await open(b, N, { wie: id, tijd: '2026-12-10T00:30:00+01:00' }), p = x.pg; await p.evaluate("snelPunt()[1]()"); await p.clock.runFor(500); assert.match(await p.locator('#venster [aria-pressed=true]').evaluateAll(l => l.map(n => n.getAttribute('aria-label')).join()), /donderdag 10 december/); await x.sluit();
});
test('23: valt de verbinding weg bij afvinken, dan telt de taak later toch mee voor je streak', async () => {
  const id = await N.gebruiker('s@test.be', { school: sch }, { akkoord }); await N.als(id, `insert into items (soort, id, eigen) values ('agenda', 'eigen-1', '{"soort":"taak","type":"Taak","naam":"Lezen","vak":"Frans","van":"2026-12-28T10:00:00.000Z","tot":"2026-12-28T11:00:00.000Z"}')`);
  const x = await open(b, N, { wie: id }), p = x.pg, rijen = async () => (await N.sql('select id from activiteit where user_id=$1', [id])).length, vink = n => p.evaluate(`zetKlaar(lijst('agenda').find(t => t.id === 'eigen-1'), ${n})`); x.stuk = v => /activiteit/.test(v.url()) && v.method() !== 'GET';
  await vink(true); await p.waitForTimeout(400); assert.equal(await rijen(), 0); assert.equal(await p.evaluate('actieveDagen().size'), 1); await p.evaluate('laadExtra()'); assert.equal(await p.evaluate('actieveDagen().size'), 1);
  x.stuk = null; await p.evaluate('laadExtra()'); assert.equal(await rijen(), 1); x.stuk = v => /activiteit/.test(v.url()) && v.method() !== 'GET'; await vink(false); await p.evaluate('laadExtra()'); assert.equal(await p.evaluate('actieveDagen().size'), 0); x.stuk = null; await p.evaluate('laadExtra()'); assert.equal(await rijen(), 0); assert.equal(await p.evaluate("localStorage.getItem('gradus-sessies')"), null); await x.sluit();
});
test('22: 49,6% wordt niet als 50% getoond', async () => { const id = await N.gebruiker('r@test.be', { school: sch }, { akkoord }); await punten(id, [['1', 'Frans', '49,6/100', '2026-12-01']]); const x = await open(b, N, { wie: id, toestel: GSM }); await x.pg.evaluate("gaNaar('punten')"); await x.pg.waitForTimeout(600); const t = await x.pg.locator('#app').innerText(); assert.match(t, /49,6%/); assert.doesNotMatch(t, /\b50%/); await x.sluit(); });
