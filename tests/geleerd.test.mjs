// 2: de herinnering "je hebt een toets" blijft komen, ook als je de toets al geleerd hebt. Een afgewerkte taak niet.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from './hulp/nep.mjs';
let N, a; before(async () => { N = await bouw(); a = await N.gebruiker('a@test.be'); }); after(() => N.stop());
test('een geleerde toets telt mee in de herinnering, een afgewerkte taak niet', async () => {
  await N.sql("insert into public.instellingen (user_id, data) values ($1, '{\"ingesteld\":true}') on conflict (user_id) do update set data = excluded.data", [a]);
  const zet = (id, bron, eigen) => N.sql("insert into public.items (user_id, soort, id, bron, eigen) values ($1,'agenda',$2,$3,$4)", [a, id, { soort: 'taak', van: '2026-11-18T09:20:00Z', ...bron }, eigen]);
  await zet('t1', { type: 'Toets', vak: 'Biologie', naam: 'Immuunsysteem' }, { klaar: true }); await zet('t2', { type: 'Taak', vak: 'Frans', naam: 'Oefening' }, { klaar: true }); await zet('t3', { type: 'Taak', vak: 'Wiskunde', naam: 'Blad 4' }, null); await zet('t4', { type: '', afkorting: 'TO', vak: 'Chemie', naam: 'Zuren' }, { klaar: true });
  await N.sql("select intern.plan_meldingen('2026-11-17T16:30:00+01')"); const [m] = await N.sql("select titel, tekst from public.notificaties where user_id = $1 and soort = 'taken'", [a]);
  assert.equal(m.titel, 'Morgen: 3 taken en toetsen'); assert.match(m.tekst, /Immuunsysteem/); assert.match(m.tekst, /Zuren/); assert.match(m.tekst, /Blad 4/); assert.doesNotMatch(m.tekst, /Oefening/);
});
