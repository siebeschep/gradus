// Meldingen over wat er nieuw is of verandert op Smartschool: toetsen, taken en bestanden. Eén melding per vak.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from './hulp/nep.mjs';
let N, nr = 0; before(async () => { N = await bouw(); }); after(() => N.stop());
const dag = n => { const d = new Date(Date.now() + n * 864e5); return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }); }, nl = (n, w = true) => new Date(dag(n) + 'T12:00:00Z').toLocaleDateString('nl-BE', { ...(w ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', timeZone: 'UTC' });
const taak = (id, vak, naam, n, type = 'Toets', extra = {}) => ({ id, bron: { soort: 'taak', type, vak, naam, van: dag(n) + 'T10:20:00+01:00', pe: 'planned-assignments', klaar: false, ...extra } }), best = (id, naam, vak = 'v1', n = 0) => ({ id, bron: { naam, vak, datum: dag(n) + ' 10:00' } });
async function leerling(meld, oud = true) { const id = await N.gebruiker(`s${++nr}@test.be`, meld ? { meld } : {}), sl = await N.koppel(id); if (oud) await N.sql("update koppelingen set gemaakt = now() - interval '2 days' where user_id=$1", [id]); return { id, stuur: (soort, items, alle = null) => N.rpc(null, 'gradus_sync', { p_sleutel: sl, p_soort: soort, p_items: items, p_alle: alle, p_vanaf: alle ? dag(-300) : null }), meld: async () => (await N.sql('select titel, tekst, scherm from notificaties where user_id=$1 order by id', [id])).map(x => [x.titel, x.tekst, x.scherm]) }; }
test('nieuwe toets, taak en meebrengen, gebundeld per vak', async () => {
  const l = await leerling(); await l.stuur('agenda', [taak('a', 'Chemie', 'Zuren en basen', 5), taak('b', 'Frans', 'Brief', 4, 'Taak'), taak('c', 'LO', 'Zwemgerief', 3, 'Meebrengen'), ...[1, 2, 3, 4].map(i => taak('f' + i, 'Fysica (3)', 'Deel ' + i, i, 'Taak')), taak('w1', 'Wiskunde', 'Limieten', 2), taak('w2', 'Wiskunde', 'Afgeleiden', 3),
    taak('oud', 'Chemie', 'Voorbij', -2), taak('af', 'Engels', 'Al klaar', 2, 'Taak', { klaar: true }), taak('td', 'Engels', 'Zelf gemaakt', 2, '', { pe: 'planned-to-dos' }), { id: 'les', bron: { soort: 'les', vak: 'Chemie', van: dag(1) + 'T08:00:00+01:00' } }]);
  assert.deepEqual((await l.meld()).sort(), [['2 nieuwe toetsen voor Wiskunde', 'Limieten en Afgeleiden', 'agenda'], ['4 nieuwe taken voor Fysica', 'Deel 1, Deel 2 en 2 andere', 'agenda'], ['Meebrengen voor LO', 'Zwemgerief, ' + nl(3), 'agenda'], ['Nieuwe taak voor Frans', 'Brief, ' + nl(4), 'agenda'], ['Nieuwe toets voor Chemie', 'Zuren en basen, ' + nl(5), 'agenda']].sort());
  await l.stuur('agenda', [taak('a', 'Chemie', 'Zuren en basen', 5)]); assert.equal((await l.meld()).length, 5, 'opnieuw ophalen meldt niets');
});
test('nieuwe bestanden, met de naam van het vak', async () => {
  const l = await leerling(); await l.stuur('vak', [{ id: 'v1', bron: { naam: 'Fysica' } }, { id: 'v2', bron: { naam: '{Parijs}' } }]); await l.stuur('bestand', [...[1, 2, 3, 4, 5].map(i => best('b' + i, 'Blad ' + i)), best('p', 'Programma', 'v2'), best('oud', 'Van vorig jaar', 'v1', -200)]);
  assert.deepEqual((await l.meld()).sort(), [['5 nieuwe bestanden voor Fysica', 'Blad 1, Blad 2 en 3 andere', 'bestanden'], ['Nieuw bestand voor Parijs', 'Programma', 'bestanden']]);
});
test('verplaatst en weggevallen', async () => {
  const l = await leerling(), begin = [taak('a', 'Chemie', 'Zuren', 5), taak('b', 'Frans', 'Brief', 6, 'Taak'), taak('c', 'Engels', 'Tenses', 7), taak('v', 'Engels', 'Voorbij', -3), taak('k', 'LO', 'Klaar', 3, 'Taak', { klaar: true })]; await l.stuur('agenda', begin, begin.map(x => x.id)); await N.sql("delete from notificaties"); await N.sql("update items set toegevoegd = now() - interval '3 days', bijgewerkt = now() - interval '3 days' where user_id=$1", [l.id]);
  const straks = [taak('a', 'Chemie', 'Zuren', 40), { ...taak('b', 'Frans', 'Brief', 6, 'Taak', { lokaal: 'A1' }) }, taak('c2', 'Engels', 'Tenses', 9)]; await l.stuur('agenda', straks, straks.map(x => x.id));
  const m = await l.meld(); assert.deepEqual(m.map(x => x[0]).sort(), ['Nieuwe toets voor Engels', 'Toets Chemie is verplaatst'], 'een ander lokaal, iets van vroeger en een nieuw nummer geven geen melding "valt weg"'); assert.equal(m.find(x => /verplaatst/.test(x[0]))[1], `Zuren: van ${nl(5, false)} naar ${nl(40, false)}`);
  await l.stuur('agenda', [straks[0], straks[2]], ['a', 'c2']); assert.deepEqual((await l.meld()).at(-1), ['Taak Frans valt weg', 'Brief, ' + nl(6), 'agenda']);
});
test('ook verplaatst en weggevallen komt per vak samen', async () => {
  const l = await leerling({ toets: false, taak: false }), t = [1, 2, 3, 4].map(i => taak('t' + i, 'Chemie', 'Deel ' + i, 3 + i)); await l.stuur('agenda', t, t.map(x => x.id)); await N.sql("update items set toegevoegd = now() - interval '3 days', bijgewerkt = now() - interval '3 days' where user_id=$1", [l.id]);
  await l.stuur('agenda', [taak('t1', 'Chemie', 'Deel 1', 10), taak('t2', 'Chemie', 'Deel 2', 11)], ['t1', 't2']); assert.deepEqual((await l.meld()).map(x => x.slice(0, 2)), [['2 toetsen Chemie zijn verplaatst', `Deel 1 naar ${nl(10, false)}, Deel 2 naar ${nl(11, false)}`], ['2 toetsen Chemie vallen weg', 'Deel 3, Deel 4']]);
});
test('afvinken geeft nooit een melding, en een account verwijderen lukt nog', async () => {
  const l = await leerling(); await l.stuur('agenda', [taak('a', 'Chemie', 'Zuren', 5)]); await N.sql('delete from notificaties'); await N.rpc(l.id, 'wijzig_item', { p_soort: 'agenda', p_id: 'a', p_ops: [{ pad: ['klaar'], w: true }] }).catch(() => N.als(l.id, "update items set eigen = '{\"klaar\":true}' where id='a'")); assert.equal((await l.meld()).length, 0);
  await N.sql('delete from auth.users where id=$1', [l.id]); assert.equal((await N.sql('select 1 from items where user_id=$1', [l.id])).length, 0);
});
test('elke schakelaar werkt apart, en de eerste keer ophalen meldt niets', async () => {
  const alles = async l => { await l.stuur('vak', [{ id: 'v1', bron: { naam: 'Fysica' } }]); const s = [taak('a', 'Chemie', 'Zuren', 5), taak('b', 'Frans', 'Brief', 4, 'Taak'), taak('x', 'Engels', 'Weg', 8)]; await l.stuur('agenda', s); await l.stuur('bestand', [best('b1', 'Blad')]); await N.sql("update items set toegevoegd = now() - interval '3 days', bijgewerkt = now() - interval '3 days' where user_id=$1", [l.id]); await l.stuur('agenda', [taak('a', 'Chemie', 'Zuren', 6), s[1]], ['a', 'b']); return (await l.meld()).map(x => x[0].replace(/ (voor|Chemie|Engels).*/, '')); };
  assert.deepEqual((await alles(await leerling())).sort(), ['Nieuw bestand', 'Nieuwe taak', 'Nieuwe toets', 'Nieuwe toets', 'Toets', 'Toets']);
  for (const [m, weg] of [[{ toets: false }, /^Nieuwe toets/], [{ taak: false }, /^Nieuwe taak/], [{ bestand: false }, /^Nieuw bestand/], [{ anders: false }, /^Toets/]]) { const vol = await alles(await leerling()), l = await alles(await leerling(m)); assert.ok(vol.some(t => weg.test(t)), String(weg)); assert.deepEqual(l, vol.filter(t => !weg.test(t))); }
  assert.deepEqual(await alles(await leerling({ nieuw: false })), [], 'wie alles nieuw uitzette, krijgt dit ook niet'); assert.deepEqual(await alles(await leerling(null, false)), []);
});
