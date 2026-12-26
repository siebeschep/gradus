// Wie ziet en wijzigt wat? Een vreemde, een gewoon lid en de eigenaar van een groep, op elke tabel met regels (17).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from './hulp/nep.mjs';
let N, a, b, v, g, code; const TABEL = { berichten: 'user_id', groep_taken: 'door', groep_links: 'door', groep_voorstellen: 'door', gedeelde_notities: 'door', groep_bestanden: 'door' };
const bij = { // één rij per tabel, door wie, op wiens naam
  berichten: (wie, als) => N.als(wie, "insert into berichten (groep_id, user_id, tekst) values ($1,$2,'hoi')", [g, als]), groep_taken: (wie, als) => N.als(wie, "insert into groep_taken (groep_id, titel, door) values ($1,'t',$2)", [g, als]),
  groep_links: (wie, als) => N.als(wie, "insert into groep_links (groep_id, titel, url, door) values ($1,'l','https://x.be',$2)", [g, als]), groep_voorstellen: (wie, als) => N.als(wie, `insert into groep_voorstellen (groep_id, titel, opties, door) values ($1,'v','["2027-01-04T16:00"]',$2)`, [g, als]),
  gedeelde_notities: (wie, als) => N.als(wie, "insert into gedeelde_notities (groep_id, titel, tekst, door) values ($1,'n','x',$2)", [g, als]), groep_bestanden: (wie, als) => N.als(wie, "insert into groep_bestanden (groep_id, door, naam, pad, grootte, mime) values ($1::uuid,$2,'a.pdf',$1::text || '/' || gen_random_uuid() || '.pdf',10,'application/pdf')", [g, als]) };
const tel = async t => Number((await N.sql(`select count(*) n from ${t}`))[0].n), rijen = async (wie, t) => (await N.als(wie, `select * from ${t}`)).length;
const doet = async (wie, t, sql, p) => { const was = await N.sql(`select * from ${t} order by 1,2`); await N.als(wie, sql, p).catch(() => {}); return JSON.stringify(was) !== JSON.stringify(await N.sql(`select * from ${t} order by 1,2`)); };
before(async () => { N = await bouw(); [a, b, v] = [await N.gebruiker('a@test.be', { naam: 'A' }), await N.gebruiker('b@test.be', { naam: 'B' }), await N.gebruiker('v@test.be', { naam: 'V' })]; for (const u of [a, b, v]) await N.als(u, 'insert into profielen (user_id, naam) values ($1,$2)', [u, 'x']);
  const x = await N.rpc(a, 'groep_maak', { p_naam: 'G', p_soort: 'groep' }); g = x.id; code = x.code; await N.rpc(b, 'groep_toetreden', { p_code: code }); await N.sql("insert into items (user_id, soort, id, bron) values ($1,'punt','p1','{\"titel\":\"T\",\"score\":\"5/10\"}')", [a]); });
after(() => N.stop());
for (const [t, k] of Object.entries(TABEL)) test(`17: ${t}`, async () => {
  await bij[t](a, a); await bij[t](b, b); const n = await tel(t); assert.equal(n, 2);
  for (const [wie, als] of [[v, v], [v, a], [b, a], [a, b]]) await assert.rejects(bij[t](wie, als), /row-level security|policy/i, 'niet op naam van een ander, en niet als vreemde'); assert.equal(await tel(t), n);
  assert.equal(await rijen(a, t), 2); assert.equal(await rijen(b, t), 2); assert.equal(await rijen(v, t), 0); assert.equal((await N.als(null, `select * from ${t}`).catch(() => [])).length, 0);
  assert.equal(await doet(v, t, `delete from ${t}`), false); await N.als(b, `delete from ${t} where ${k}=$1`, [a]).catch(() => {}); assert.equal(await tel(t), n, 'een gewoon lid wist niets van een ander');
  const kol = { berichten: 'tekst', groep_bestanden: 'naam' }[t] || 'titel'; assert.equal(await doet(v, t, `update ${t} set ${kol}='gestolen'`), false); await N.als(b, `update ${t} set ${kol}='gestolen' where ${k}=$1`, [a]).catch(() => {}); if (t !== 'groep_taken') assert.equal((await N.sql(`select 1 from ${t} where ${kol}='gestolen'`)).length, 0);
  if (t !== 'berichten') { await N.als(b, `delete from ${t} where ${k}=$1`, [b]); assert.equal(await tel(t), 1, 'je eigen rij mag je wissen'); await N.als(a, `delete from ${t}`); assert.equal(await tel(t), 0); }
});
test('17: groepen, leden, profielen en blokkades', async () => {
  assert.equal(await rijen(v, 'groepen'), 0); assert.equal(await rijen(b, 'groepen'), 1); assert.equal(await rijen(v, 'groep_leden'), 0); assert.equal(await rijen(b, 'profielen'), 2); assert.equal((await N.als(v, 'select * from profielen')).every(x => x.user_id === v), true);
  for (const u of [b, v]) { assert.equal(await doet(u, 'groepen', "update groepen set naam='x'"), false); assert.equal(await doet(u, 'groepen', 'delete from groepen'), false); assert.equal(await doet(u, 'groep_leden', 'delete from groep_leden where user_id=$1', [a]), false); assert.equal(await doet(u, 'groep_leden', 'update groep_leden set stil=true where user_id=$1', [a]), false); assert.equal(await doet(u, 'profielen', "update profielen set naam='x2' where user_id=$1", [a]), false); }
  await assert.rejects(N.als(v, 'insert into profielen (user_id, naam) values ($1,$2)', [N.sessie ? '00000000-0000-0000-0000-000000000001' : a, 'x'])); await N.als(a, 'insert into blokkades (user_id, geblokkeerd) values ($1,$2)', [a, v]); assert.equal(await rijen(a, 'blokkades'), 1); assert.equal(await rijen(v, 'blokkades'), 0); await assert.rejects(N.als(a, 'insert into blokkades (user_id, geblokkeerd) values ($1,$1)', [a])); await assert.rejects(N.als(v, 'insert into blokkades (user_id, geblokkeerd) values ($1,$2)', [a, b]));
  assert.equal(await doet(a, 'groep_leden', 'delete from groep_leden where user_id=$1', [b]), true, 'de eigenaar kan een lid verwijderen');
});
test('17: eigen gegevens blijven eigen', async () => { for (const t of ['items', 'instellingen', 'koppelingen', 'notities', 'meldingen', 'notificaties']) for (const u of [a, b, v]) assert.ok((await N.als(u, `select * from ${t}`)).every(x => x.user_id === u), t); assert.equal(await rijen(b, 'items'), 0); });
test('17: geen verwijzing zonder index en geen regel die auth.uid() per rij uitrekent', async () => {
  assert.deepEqual(await N.sql("select conrelid::regclass::text t, conname from pg_constraint c where contype='f' and connamespace='public'::regnamespace and not exists (select 1 from pg_index i where i.indrelid=c.conrelid and (i.indkey::int2[])[0:cardinality(c.conkey)-1] = c.conkey)"), []);
  assert.deepEqual(await N.sql("select tablename, policyname from pg_policies where schemaname='public' and (coalesce(qual,'')||coalesce(with_check,'')) ~ '(?<!SELECT )auth\\.uid\\(\\)'"), []);
});
