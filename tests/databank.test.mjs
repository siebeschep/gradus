// De regels van de databank, met echte Postgres: account verwijderen, synchroniseren, afscherming tussen gebruikers.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from './hulp/nep.mjs';
let N, baas; before(async () => { N = await bouw(); baas = await N.gebruiker('baas@test.be', {}, { beheerder: true }); }); after(() => N.stop());
let nr = 0; const nieuw = (inst) => N.gebruiker(`leerling${++nr}@test.be`, inst);
const groep = async (eigenaar, ...leden) => { const g = await N.rpc(eigenaar, 'groep_maak', { p_naam: 'Groep', p_soort: 'groep' }); for (const l of leden) await N.rpc(l, 'groep_toetreden', { p_code: g.code }); return g; };
const sync = (s, soort, items, extra = {}) => N.rpc(null, 'gradus_sync', { p_sleutel: s, p_soort: soort, p_items: items, ...extra });
const punt = (id, score, x = {}) => ({ id, bron: { titel: 'Toets ' + id, vak: 'Wiskunde', score, datum: '2026-12-10', ...x } });
const item = async (u, id) => (await N.sql('select bron, eigen, gezien, bijgewerkt from items where user_id=$1 and id=$2', [u, id]))[0];

test('2: een account met een groepstaak van iemand anders kan weg', async () => {
  const a = await nieuw(), b = await nieuw(), c = await nieuw(), g = await groep(a, b, c);
  for (const wie of [b, c]) await N.als(a, 'insert into groep_taken (groep_id, titel, wie, door) values ($1, $2, $3, $4)', [g.id, 'Deel', wie, a]);
  await N.rpc(b, 'gradus_verwijder_account'); assert.equal((await N.sql('select 1 from auth.users where id=$1', [b])).length, 0);
  await N.rpc(baas, 'beheer_verwijder', { p_id: c }); assert.equal((await N.sql('select 1 from auth.users where id=$1', [c])).length, 0);
  assert.deepEqual((await N.sql('select wie from groep_taken where groep_id=$1', [g.id])).map(x => x.wie), [null, null]);
});
test('2: een lid kan een taak van een ander nog altijd niet aanpassen', async () => {
  const a = await nieuw(), b = await nieuw(), c = await nieuw(), g = await groep(a, b, c); await N.als(b, 'insert into groep_taken (groep_id, titel, wie, door) values ($1, $2, $3, $4)', [g.id, 'Deel', c, b]);
  const d = await nieuw(); const code = (await N.sql('select code from groepen where id=$1', [g.id]))[0].code; await N.rpc(d, 'groep_toetreden', { p_code: code });
  for (const w of ["titel='x'", 'wie=null', "deadline='2027-01-01'"]) await assert.rejects(N.als(d, `update groep_taken set ${w} where groep_id=$1`, [g.id]), /Enkel wie de taak maakte/);
  await assert.rejects(N.als(d, 'update groep_taken set klaar=true where groep_id=$1', [g.id]), /afvinken/); await N.als(c, 'update groep_taken set klaar=true where groep_id=$1', [g.id]);
});
test('4: een lege score vervangt nooit een ingevulde', async () => {
  const a = await nieuw(), s = await N.koppel(a); await sync(s, 'punt', [punt('1', '7/10'), punt('2', '')]); await sync(s, 'punt', [punt('1', '', { titel: 'Nieuwe titel' }), punt('2', '')]);
  const r = await item(a, '1'); assert.equal(r.bron.score, '7/10'); assert.equal(r.bron.titel, 'Nieuwe titel'); await sync(s, 'punt', [punt('1', '9/10'), punt('2', '5/10')]); assert.equal((await item(a, '1')).bron.score, '9/10'); assert.equal((await item(a, '2')).bron.score, '5/10');
});
test('5: na een correctie wint een nieuwe waarde uit Smartschool, per veld, met een melding', async () => {
  const a = await nieuw(), s = await N.koppel(a); await sync(s, 'punt', [punt('1', '6/10', { vak: 'Wisk' })]); await N.rpc(baas, 'beheer_pas_item', { p_user: a, p_soort: 'punt', p_id: '1', p_eigen: { score: '7/10', vak: 'Wiskunde' }, p_verwijderd: false });
  await N.als(a, `update items set eigen = eigen || '{"formatief":"ja"}' where id='1' and user_id=$1`, [a]);
  await sync(s, 'punt', [punt('1', '6/10', { vak: 'Wisk', feedback: 'Goed' })]); assert.deepEqual((await item(a, '1')).eigen, { score: '7/10', vak: 'Wiskunde', formatief: 'ja' });
  await sync(s, 'punt', [punt('1', '9/10', { vak: 'Wisk', feedback: 'Goed' })]); const r = await item(a, '1'); assert.deepEqual(r.eigen, { vak: 'Wiskunde', formatief: 'ja' }); assert.equal(r.bron.score, '9/10');
  const m = await N.sql("select titel, tekst from notificaties where user_id=$1 and sleutel like 'vervallen:%'", [baas]); assert.equal(m.length, 1); assert.match(m[0].tekst, /7\/10 wordt 9\/10/);
  await sync(s, 'agenda', [{ id: 't', bron: { soort: 'taak', naam: 'A', van: '2026-12-10T10:00:00+01:00' } }]); await N.als(a, `update items set eigen='{"klaar":true}' where id='t' and user_id=$1`, [a]); await sync(s, 'agenda', [{ id: 't', bron: { soort: 'taak', naam: 'B', van: '2026-12-10T10:00:00+01:00' } }]); assert.deepEqual((await item(a, 't')).eigen, { klaar: true });
});
test('6: een vreemde waarde legt de beheerapp niet plat', async () => {
  const a = await nieuw(); await N.sql('alter table instellingen disable trigger user'); await N.sql(`update instellingen set data = data || '{"aandeel":"veertig","school":"------------------------------------","niveau":7}' where user_id=$1`, [a]); await N.sql('alter table instellingen enable trigger user');
  const l = await N.rpc(baas, 'beheer_gebruikers'), r = l.find(x => x.id === a); assert.ok(l.length > 1); assert.equal(r.aandeel, null); assert.equal(r.school, null); assert.equal(r.niveau, null);
  await N.rpc(a, 'bewaar_instellingen', { p_velden: { naam: 'Nog altijd te bewaren' } });
});
test('6: de databank weigert ongeldige waarden bij het bewaren', async () => {
  const a = await nieuw(), sch = (await N.sql('select id from scholen limit 1'))[0].id;
  for (const w of [{ aandeel: 'veertig' }, { aandeel: 140 }, { school: 'x' }, { school: baas }, { niveau: 'kleuter' }, { sem1: 'morgen' }, { meld: { uur: 'vroeg' } }, { meld: { nieuw: 'misschien' } }, { naam: { a: 1 } }, { naam: 'x'.repeat(200) }]) await assert.rejects(N.rpc(a, 'bewaar_instellingen', { p_velden: w }), /Ongeldige waarde/, JSON.stringify(w));
  await N.rpc(a, 'bewaar_instellingen', { p_velden: { aandeel: 40, school: sch, niveau: 'hogeschool', sem1: '', sem2: '2027-02-01', thema: 'donker', meld: { uur: '16:15', nieuw: false, dagen: 2, weekDag: 7 } } });
});
test('16: grenzen op grootte en aantal, met een begrijpelijke uitleg', async () => {
  const a = await nieuw(), s = await N.koppel(a), groot = 'x'.repeat(60000);
  await assert.rejects(N.als(a, "insert into items (soort, id, eigen) values ('agenda', 'eigen-1', $1)", [{ naam: groot }]), /te groot/); await N.als(a, "insert into items (soort, id, eigen) values ('agenda', 'eigen-1', '{\"naam\":\"kort\"}')"); await assert.rejects(N.rpc(a, 'wijzig_item', { p_soort: 'agenda', p_id: 'eigen-1', p_ops: [{ p: ['naam'], w: groot }] }), /te groot/);
  await assert.rejects(N.rpc(a, 'wijzig_instellingen', { p_ops: [{ p: ['lesnotitie', 'x'], w: 'y'.repeat(260000) }] }), /instellingen zijn te groot/); await N.sql("insert into items (user_id, soort, id, eigen) select $1, 'agenda', 'eigen-x' || n, '{}' from generate_series(1, 4999) n", [a]); await assert.rejects(N.als(a, "insert into items (soort, id, eigen) values ('agenda', 'eigen-te-veel', '{}')"), /5000 eigen items/);
  await sync(s, 'bericht', [{ id: 'ok', bron: { onderwerp: 'gewoon' } }, { id: 'reus', bron: { tekst: 'z'.repeat(210000) } }]); assert.ok(await item(a, 'ok')); assert.equal(await item(a, 'reus'), undefined); assert.equal((await N.sql("select 1 from notificaties where user_id=$1 and sleutel like 'tegroot:%'", [baas])).length, 1);
});
test('18: verdwijnt iets in Smartschool, dan gaat het ook weg als het enkel afgevinkt of formatief was', async () => {
  const a = await nieuw(), s = await N.koppel(a), t = i => ({ id: i, bron: { soort: 'taak', naam: i, van: '2026-12-10T10:00:00+01:00' } }); await sync(s, 'agenda', ['weg', 'verbeterd', 'blijft'].map(t));
  await N.rpc(a, 'wijzig_item', { p_soort: 'agenda', p_id: 'weg', p_ops: [{ p: ['klaar'], w: true }] }); await N.rpc(baas, 'beheer_pas_item', { p_user: a, p_soort: 'agenda', p_id: 'verbeterd', p_eigen: { naam: 'Anders', klaar: true }, p_verwijderd: false }); await N.als(a, "insert into items (soort, id, eigen) values ('agenda', 'eigen-1', '{}')");
  await sync(s, 'agenda', [t('blijft')], { p_alle: ['blijft'] }); assert.deepEqual((await N.sql('select id from items where user_id=$1 order by id', [a])).map(x => x.id), ['blijft', 'eigen-1', 'verbeterd']);
});
test('19: het tijdstip van binnenkomst verandert nooit meer', async () => {
  const a = await nieuw(), s = await N.koppel(a), tijd = async () => new Date((await N.sql("select toegevoegd from items where user_id=$1 and id='1'", [a]))[0].toegevoegd).toISOString(); await sync(s, 'punt', [punt('1', '5/10')]);
  await N.sql('alter table items disable trigger toegevoegd_vast'); await N.sql("update items set toegevoegd=null, bijgewerkt='2026-10-01T10:00:00Z' where user_id=$1", [a]); await N.sql('alter table items enable trigger toegevoegd_vast'); // een rij van vóór deze wijziging
  await N.rpc(a, 'wijzig_item', { p_soort: 'punt', p_id: '1', p_ops: [{ p: ['formatief'], w: 'ja' }] }); assert.equal(await tijd(), '2026-10-01T10:00:00.000Z'); await sync(s, 'punt', [punt('1', '6/10')]); await N.als(a, "update items set toegevoegd=now()"); assert.equal(await tijd(), '2026-10-01T10:00:00.000Z');
});
