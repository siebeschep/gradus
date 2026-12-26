// 23: de geheime agenda-link. Wie mag wat, wat staat erin, en klopt het bestand voor Apple en Google.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from './hulp/nep.mjs'; import { maakAgenda } from '../server/functies/agenda/ics.mjs';
let N, a, c; before(async () => { N = await bouw(); a = await N.gebruiker('a@test.be'); c = await N.gebruiker('c@test.be'); }); after(() => N.stop());
const lees = s => N.sql('select public.agenda_lees($1) x', [s]).then(r => r[0].x), over = d => new Date(Date.now() + d * 864e5).toISOString(), maak = id => N.rpc(id, 'agenda_link_maak');
const item = (id, soort, bron, eigen = null, weg = false) => N.sql('insert into public.items (user_id, soort, id, bron, eigen, verwijderd) values ($1,$2,$3,$4,$5,$6)', [a, soort, id, bron, eigen, weg]);
test('de link is lang en willekeurig, en vernieuwen of intrekken werkt meteen', async () => {
  const s1 = await maak(a); assert.match(s1, /^[A-Za-z0-9_-]{43}$/); assert.ok(await lees(s1)); const s2 = await maak(a); assert.notEqual(s1, s2); assert.equal(await lees(s1), null); assert.ok(await lees(s2));
  await N.rpc(c, 'agenda_link_weg'); assert.ok(await lees(s2)); await N.rpc(a, 'agenda_link_weg'); assert.equal(await lees(s2), null); assert.equal(await lees('x'), null); assert.equal(await lees(null), null);
});
test('enkel jij ziet je link, en niemand kan er rechtstreeks aan', async () => {
  const s = await maak(a); assert.deepEqual(await N.als(a, 'select sleutel from public.agenda_links'), [{ sleutel: s }]); assert.deepEqual(await N.als(c, 'select sleutel from public.agenda_links'), []);
  await assert.rejects(N.als(null, 'select * from public.agenda_links'), /permission denied/); await assert.rejects(N.rpc(null, 'agenda_link_maak'), /permission denied/);
  for (const q of ['delete from public.agenda_links', `update public.agenda_links set sleutel = '${'a'.repeat(43)}'`, `insert into public.agenda_links (user_id, sleutel) values ('${c}', '${'a'.repeat(43)}')`]) await assert.rejects(N.als(c, q), /permission denied/);
  await assert.rejects(N.als(a, 'select public.agenda_lees($1)', [s]), /permission denied/); await assert.rejects(N.als(null, 'select public.agenda_lees($1)', [s]), /permission denied/);
  await N.sql("update auth.users set banned_until = now() + interval '1 day' where id = $1", [a]); assert.equal(await lees(s), null); await assert.rejects(maak(a), /niet aangemeld/); await N.sql('update auth.users set banned_until = null where id = $1', [a]); assert.ok(await lees(s));
});
test('er staan toetsen, examens en taken in, en niets anders', async () => {
  const s = await maak(a);
  await item('ss-1234-t1', 'agenda', { soort: 'taak', type: 'Toets', vak: 'Biologie (2)', naam: 'Immuunsysteem, deel 1; met "aanhaling"', van: over(3), tot: over(3.03), lokaal: 'C204', leerkracht: 'An Claes', beschrijving: 'geheime uitleg' }); await item('t2', 'agenda', { soort: 'taak', type: 'Taak', vak: 'Frans', naam: 'Oefening', van: over(4) }, { klaar: true });
  await item('eigen', 'agenda', null, { soort: 'andere', type: 'Examen', vak: 'Wiskunde', heleDag: true, van: '2026-12-31T23:00:00.000Z' }); await item('les', 'agenda', { soort: 'les', vak: 'Chemie', naam: 'LesGeheim', van: over(2) }); await item('afspraak', 'agenda', null, { soort: 'andere', type: 'Afspraak', naam: 'Tandarts', van: over(2) });
  await item('weg', 'agenda', { soort: 'taak', naam: 'Weggegooid', van: over(2) }, null, true); await item('oud', 'agenda', { soort: 'taak', naam: 'Lang geleden', van: over(-200) }); await item('raar', 'agenda', { soort: 'taak', naam: 'Zonder datum', van: 'binnenkort' }); await item('p', 'punt', { titel: 'PuntGeheim', score: '3/20', vak: 'Frans' }); await item('b', 'bericht', { onderwerp: 'BerichtGeheim', van: over(1) });
  const d = await lees(s), t = maakAgenda(d, []), vol = JSON.stringify(d) + t; for (const x of ['LesGeheim', 'Tandarts', 'Weggegooid', 'Lang geleden', 'Zonder datum', 'PuntGeheim', '3/20', 'BerichtGeheim', 'An Claes', 'geheime uitleg', 'ss-1234']) assert.ok(!vol.includes(x), x); assert.ok(!t.includes(a)); assert.equal(t.match(/BEGIN:VEVENT/g).length, 3);
  const plat = t.replace(/\r\n /g, ''); assert.ok(plat.includes('SUMMARY:Toets Biologie: Immuunsysteem\\, deel 1\\; met "aanhaling"')); assert.ok(plat.includes('SUMMARY:✓ Taak Frans: Oefening')); assert.ok(plat.includes('SUMMARY:Examen Wiskunde\r\n')); assert.ok(plat.includes('LOCATION:C204')); assert.ok(plat.includes('DTSTART;VALUE=DATE:20270101\r\nDTEND;VALUE=DATE:20270102'));
  // De vaknaam van de beheerder geldt ook hier, voor wat uit Smartschool komt.
  assert.ok(maakAgenda(d, [{ id: 1, van: 'Biologie', sleutel: 'biologie', naar: 'Bio', bereik: 'iedereen', doel: '' }]).includes('Toets Bio:'));
});
test('het bestand volgt de regels van iCalendar', () => {
  const t = maakAgenda({ wie: {}, items: [{ id: 'x', soort: 'taak', type: 'Taak', vak: 'Nederlands', naam: 'é'.repeat(120) + '\nEND:VCALENDAR', van: '2026-07-01T08:25:00', tot: '2026-07-01T09:15:00' }, { id: 'w', soort: 'taak', naam: 'Winter', van: '2026-12-01T08:25:00+01:00' }, { id: 'n', soort: 'taak', naam: 'x', van: 'nooit' }] }), l = t.split('\r\n');
  assert.ok(l.every(r => Buffer.byteLength(r) <= 75)); assert.ok(!/[^\r]\n/.test(t)); assert.equal(l[0], 'BEGIN:VCALENDAR'); assert.equal(l.at(-2), 'END:VCALENDAR'); assert.equal(l.filter(r => r === 'END:VCALENDAR').length, 1); assert.ok(l.includes('DTSTART:20260701T062500Z') && l.includes('DTEND:20260701T071500Z')); assert.ok(l.includes('DTSTART:20261201T072500Z') && l.includes('DTEND:20261201T081500Z')); assert.equal(l.filter(r => r === 'BEGIN:VEVENT').length, 2);
  const leeg = maakAgenda(null); assert.match(leeg, /^BEGIN:VCALENDAR\r\n[^]*END:VCALENDAR\r\n$/); assert.ok(!leeg.includes('VEVENT'));
});
