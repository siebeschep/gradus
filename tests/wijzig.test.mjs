// Samenvoegen van wijzigingen (7): app en databank moeten precies hetzelfde doen.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { bouw } from './hulp/nep.mjs';
const { verschil, pasToe, maakWachtrij } = createRequire(import.meta.url)('../nieuw/wijzig.js'); let N; before(async () => { N = await bouw(); }); after(() => N.stop());
const sql = async (d, ops) => (await N.sql('select intern.pas_toe($1::jsonb, $2::jsonb) d', [JSON.stringify(d), JSON.stringify(ops)]))[0].d;
const paren = [
  [{}, { doelen: { vak: { 'a.b': 1 } } }], [{ a: 1, b: { c: 2, d: 3 } }, { a: 2, b: { c: 2 } }], [{ l: [{ id: '1', x: 1 }, { id: '2', x: 1 }] }, { l: [{ id: '2', x: 5 }, { id: '3', x: 1 }] }],
  [{ uit: ['a', 'b'] }, { uit: ['b', 'c'] }], [{ uit: ['a', 'b'] }, { uit: ['b', 'a'] }], [{ l: [{ id: '1' }, { id: '2' }] }, { l: [{ id: '2' }, { id: '1' }] }], [{ a: { b: 1 } }, { a: null }], [{ a: 'x' }, { a: {} }], [{ a: [1, { b: 2 }] }, { a: [{ b: 3 }] }], [{ l: [{ id: '1' }] }, { l: [] }], [{}, { a: [], b: {} }], [{ a: { b: 1 } }, { a: {} }]];
test('7: een wijziging geeft in de app en in de databank het juiste resultaat', async () => { for (const [a, b] of paren) { const o = verschil(a, b); assert.deepEqual(pasToe(a, o), b, JSON.stringify([a, b, o])); assert.deepEqual(await sql(a, o), b, 'databank ' + JSON.stringify([a, b, o])); } });
test('7: twee wijzigingen vanaf dezelfde begintoestand blijven allebei', async () => {
  const b = { leerblokken: [{ id: '1', van: 'ma', min: 30 }, { id: '2', van: 'di', min: 30 }], doelen: { vak: {} } }, k = f => { const c = structuredClone(b); f(c); return verschil(b, c); };
  const o = [...k(c => { c.leerblokken[0].van = 'wo'; c.doelen.vak.W = 7; }), ...k(c => { c.leerblokken[0].af = true; c.leerblokken.push({ id: '3', van: 'do', min: 15 }); c.doelen.vak.F = 6; })], uit = { leerblokken: [{ id: '1', van: 'wo', min: 30, af: true }, { id: '2', van: 'di', min: 30 }, { id: '3', van: 'do', min: 15 }], doelen: { vak: { W: 7, F: 6 } } };
  assert.deepEqual(pasToe(b, o), uit); assert.deepEqual(await sql(b, o), uit);
});
test('7: wat elders weg is, komt niet half terug', async () => { const o = verschil({ l: [{ id: '1', x: 1 }] }, { l: [{ id: '1', x: 2 }] }); assert.deepEqual(pasToe({ l: [] }, o), { l: [] }); assert.deepEqual(await sql({ l: [] }, o), { l: [] }); });
test('7: een wachtrij verliest niets bij terugdraaien of een ander account', async () => {
  let s = { a: 1 }, vast = []; const w = maakWachtrij(async o => { await new Promise(r => vast.push(r)); return s = pasToe(s, o); }); w.zet(s); const p = [w.bewaar({ a: 2 }), w.bewaar({ a: 1 })]; assert.deepEqual(w.straks(), { a: 1 }); while (vast.length < 1) await 0; vast[0](); while (vast.length < 2) await new Promise(r => setTimeout(r)); vast[1](); await Promise.all(p); assert.deepEqual(s, { a: 1 });
  const q = [w.bewaar({ a: 5 }), w.bewaar({ a: 6 })]; while (vast.length < 3) await new Promise(r => setTimeout(r)); w.zet({ a: 9 }, true); vast[2](); await Promise.all(q); assert.equal(vast.length, 3); assert.deepEqual(w.straks(), { a: 9 });
});
test('7: wijzig_item laat bij Smartschool enkel afvinken en formatief toe, en nooit bij een ander', async () => {
  const a = await N.gebruiker('a@test.be'), b = await N.gebruiker('b@test.be'), s = await N.koppel(a); await N.rpc(null, 'gradus_sync', { p_sleutel: s, p_soort: 'punt', p_items: [{ id: '1', bron: { titel: 'T', score: '5/10' } }] });
  await N.rpc(a, 'wijzig_item', { p_soort: 'punt', p_id: '1', p_ops: [{ p: ['formatief'], w: 'ja' }] }); await assert.rejects(N.rpc(a, 'wijzig_item', { p_soort: 'punt', p_id: '1', p_ops: [{ p: ['score'], w: '10/10' }] }), /Smartschool/); await assert.rejects(N.rpc(b, 'wijzig_item', { p_soort: 'punt', p_id: '1', p_ops: [{ p: ['formatief'], w: 'nee' }] }), /bestaat niet/);
  await assert.rejects(N.rpc(null, 'wijzig_instellingen', { p_ops: [] }), /permission|aangemeld/); assert.deepEqual((await N.sql('select eigen from items'))[0].eigen, { formatief: 'ja' });
});
