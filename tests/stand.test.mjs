// Eén vraag voor alles: enkel wat veranderde, verdwenen items, en nooit iets van een ander (16).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import pg from 'pg'; import { userInfo } from 'node:os'; import { bouw } from './hulp/nep.mjs';
let N, a, b; before(async () => { N = await bouw(); a = await N.gebruiker('a@test.be', { naam: 'A' }); b = await N.gebruiker('b@test.be', { naam: 'B' }); for (const u of [a, b]) for (const i of ['p1', 'p2']) await zet(u, i, '5/10'); }); after(() => N.stop());
const zet = (u, id, score) => N.sql("insert into items (user_id, soort, id, bron) values ($1,'punt',$2,$3) on conflict (user_id, soort, id) do update set bron = excluded.bron, bijgewerkt = now()", [u, id, { titel: id, score }]), stand = (u, s) => N.rpc(u, 'gradus_stand', { p_sinds: s?.sinds ?? null, p_vast: s?.vast ?? {} }), ids = s => s.items.map(x => x.id);
test('16: de eerste keer alles, daarna enkel wat veranderde', async () => {
  const s = await stand(a); assert.equal(s.alles, true); assert.deepEqual(ids(s), ['p1', 'p2']); assert.equal(s.aantal, 2); assert.equal(s.delen.inst.naam, 'A'); let t = await stand(a, s); assert.deepEqual([t.alles, t.items, t.delen], [false, [], {}]);
  await zet(a, 'p2', '9/10'); t = await stand(a, t); assert.deepEqual(t.items.map(x => [x.id, x.bron.score]), [['p2', '9/10']]); assert.deepEqual(t.delen, {});
  await N.als(a, "insert into items (soort, id, eigen) values ('punt','eigen-1','{\"titel\":\"x\"}')"); t = await stand(a, t); assert.deepEqual(ids(t), ['eigen-1']); assert.equal(t.aantal, 3); await N.als(a, "delete from items where id='eigen-1'"); t = await stand(a, t); assert.deepEqual([ids(t), t.aantal], [[], 2]); assert.deepEqual((await N.rpc(a, 'gradus_ids')).map(x => x[1]).sort(), ['p1', 'p2']);
  await N.sql(`update instellingen set data = data || '{"klas":"5A"}' where user_id=$1`, [a]); t = await stand(a, t); assert.deepEqual(Object.keys(t.delen), ['inst']); assert.equal(t.delen.inst.klas, '5A');
});
test('16: een wijziging die nog bezig was toen je keek, komt de volgende keer mee', async () => {
  const [db_] = await N.sql('select current_database() d'), k = new pg.Client({ database: db_.d, host: process.env.PGHOST || '/var/run/postgresql', user: process.env.PGUSER || userInfo().username }); await k.connect(); let s = await stand(a);
  await k.query('begin'); await k.query("update items set bron = bron || '{\"score\":\"1/10\"}' where user_id=$1 and id='p1'", [a]); await zet(a, 'p2', '8/10'); s = await stand(a, s); assert.deepEqual(ids(s), ['p2']); await k.query('commit'); await k.end(); s = await stand(a, s); assert.equal(s.items.find(x => x.id === 'p1').bron.score, '1/10');
});
test('16: enkel wat van jou is', async () => {
  const g = await N.rpc(b, 'groep_maak', { p_naam: 'Geheim', p_soort: 'groep' }); await N.als(b, "insert into groep_taken (groep_id, titel, door) values ($1,'geheime taak',$2)", [g.id, b]); await N.als(b, "insert into notities (user_id, titel, tekst) values ($1,'geheim','x')", [b]).catch(() => {}); await zet(b, 'geheim', '3/10');
  const s = await stand(a); assert.ok(!/geheim/i.test(JSON.stringify(s))); assert.deepEqual(ids(s), ['p1', 'p2']); assert.equal(s.delen.beheerder, false); await assert.rejects(stand(null)); await assert.rejects(N.als(null, 'select gradus_ids()'));
  const baas = await N.gebruiker('baas@test.be', {}, { beheerder: true }), t = await stand(baas); assert.equal(t.delen.beheerder, true); assert.deepEqual([t.items, t.delen.groepen, t.delen.taken, t.delen.koppelingen], [[], [], [], []], 'ook de beheerder krijgt hier enkel het zijne');
});
test('16: een vreemd of te nieuw merkteken geeft gewoon alles', async () => { for (const x of ['999999999999999', 'abc', '']) assert.equal((await stand(a, { sinds: x, vast: {} })).alles, true); });
