// Meerdere computers koppelen (15).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const h = n => String(n).repeat(64).slice(0, 64), sync = s => N.rpc(null, 'gradus_sync', { p_sleutel: s, p_soort: 'vak', p_items: [{ id: 'v', bron: { naam: 'W' + Math.random() } }] });
test('15: hoogstens 5 computers, bestaande blijven werken', async () => {
  const id = await N.gebruiker('k@test.be', { school: sch }, { akkoord }), oud = await N.koppel(id); for (let i = 1; i < 5; i++) await N.rpc(id, 'koppel', { p_hash: h(i), p_naam: 'Chrome op Mac' });
  await assert.rejects(N.rpc(id, 'koppel', { p_hash: h(5) }), /al 5 computers/); await assert.rejects(N.als(id, "insert into koppelingen (user_id, hash) values ($1, $2)", [id, h(6)]), /al 5 computers/); await N.rpc(id, 'koppel', { p_hash: h(5), p_vorige: h(1) }); assert.equal((await N.sql('select 1 from koppelingen where user_id=$1', [id])).length, 5);
  await sync(oud); assert.deepEqual((await N.sql('select naam, laatst is not null l from koppelingen where user_id=$1 and laatst is not null', [id])).length, 1); const ander = await N.gebruiker('m@test.be'); await N.als(ander, 'delete from koppelingen'); assert.equal((await N.sql('select 1 from koppelingen where user_id=$1', [id])).length, 5);
  const baas = await N.gebruiker('baas@test.be', {}, { beheerder: true }), l = await N.rpc(baas, 'beheer_gebruikers'); assert.equal(l.filter(x => x.id === id).length, 1); assert.equal(l.find(x => x.id === id).gekoppeld, true); assert.equal(l.find(x => x.id === ander).gekoppeld, false);
});
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('15: zien en loskoppelen bij Profiel, ' + naam, async () => {
  const id = await N.gebruiker(`p${naam}@test.be`, { school: sch }, { akkoord }), s1 = await N.koppel(id), s2 = await N.koppel(id); await N.sql("update koppelingen set naam='Chrome op Windows', gemaakt=now()-interval '2 days' where hash=encode(sha256(convert_to($1,'UTF8')),'hex')", [s1]); await sync(s2);
  const x = await open(b, N, { wie: id, toestel }), p = x.pg; await p.evaluate("gaNaar('profiel'); instelOpen('extensie')"); await p.waitForTimeout(500); const r = p.getByRole('button', { name: 'Chrome op Windows loskoppelen' }); await r.scrollIntoViewIfNeeded(); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/kop_${naam}.png` });
  await r.click(); await p.waitForTimeout(300); await p.locator('dialog[open] button', { hasText: 'Loskoppelen' }).click(); await p.waitForTimeout(700); assert.equal(await r.count(), 0); await assert.rejects(sync(s1), /ongeldige koppeling/); await sync(s2);
  assert.ok(await p.evaluate('document.documentElement.scrollWidth <= innerWidth')); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('15: opnieuw koppelen in dezelfde browser vervangt de vorige', async () => {
  const id = await N.gebruiker('o@test.be', { school: sch }, { akkoord }), x = await open(b, N, { wie: id }); await x.pg.evaluate('koppel()'); await x.pg.evaluate('koppel()'); const r = await N.sql('select naam from koppelingen where user_id=$1', [id]); assert.equal(r.length, 1); assert.match(r[0].naam, /^Chrome op /); await x.sluit();
});
