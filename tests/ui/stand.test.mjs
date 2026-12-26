// De controle om de 15 seconden: één vraag, niet op de achtergrond, en wat elders verandert staat er meteen (16).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { browser, open, GSM, LAPTOP } from '../hulp/scherm.mjs'; import { proef } from '../hulp/proef.mjs';
let P, b; before(async () => { P = await proef(); b = await browser(); }); after(async () => { await b.close(); await P.N.stop(); });
const score = (p, id = 'p1') => p.evaluate(i => lijst('punt').find(x => x.id === i)?.score ?? null, id), zet = (id, s) => P.N.sql('update items set bron = bron || $3::jsonb where user_id=$1 and id=$2', [P.id, id, JSON.stringify({ score: s })]);
const verberg = (p, w) => p.evaluate(w => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => w }); document.dispatchEvent(new Event('visibilitychange')); }, w);
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) test('16: openen en controleren, ' + naam, async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: toe }), p = x.pg; await p.waitForTimeout(2000); const keren = {}; for (const v of x.vragen) keren[v.methode + v.url] = (keren[v.methode + v.url] || 0) + 1; assert.deepEqual(Object.entries(keren).filter(([, n]) => n > 1), [], 'niets dubbel'); assert.ok(x.vragen.length <= 10, x.vragen.length + ' vragen');
  await p.evaluate("gaNaar('punten')"); x.vragen.length = 0; await zet('p1', '1/10'); await p.waitForTimeout(15500); assert.equal(await score(p), '1/10'); assert.deepEqual(x.vragen.map(v => v.url), ['/rest/v1/rpc/gradus_stand']); await zet('p1', '7/10');
  // een punt dat verdwijnt, en een nieuw punt
  await P.N.sql("delete from items where user_id=$1 and id='p2'", [P.id]); await P.N.sql("insert into items (user_id, soort, id, bron) values ($1,'punt','nieuw1',$2)", [P.id, { titel: 'Nieuw', vak: 'Frans', score: '10/10', datum: '2026-12-10' }]); await p.waitForTimeout(15500); assert.equal(await score(p, 'p2'), null); assert.equal(await score(p, 'nieuw1'), '10/10'); assert.equal(await score(p), '7/10');
  await P.N.sql("delete from items where user_id=$1 and id='nieuw1'", [P.id]); await P.N.sql("insert into items (user_id, soort, id, bron) values ($1,'punt','p2',$2)", [P.id, { titel: 'Toets 2', vak: 'Wiskunde', score: '8/10', datum: '2026-12-03' }]);
  // op de achtergrond stil, bij terugkomst meteen
  await verberg(p, true); await p.waitForTimeout(1500); x.vragen.length = 0; await zet('p3', '2/10'); await p.waitForTimeout(16500); assert.deepEqual(x.vragen, []); await verberg(p, false); await p.waitForTimeout(1200); assert.equal(await score(p, 'p3'), '2/10'); assert.equal(x.vragen.filter(v => /gradus_stand/.test(v.url)).length, 1); await zet('p3', '4/10');
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('16: wat je net afvinkt springt niet terug door een ouder antwoord', async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: GSM }), p = x.pg; await p.waitForTimeout(1000);
  await p.evaluate(async () => { const echt = db.rpc.bind(db); db.rpc = (n, v) => n === 'gradus_stand' ? echt(n, v).then(r => new Promise(k => setTimeout(() => k(r), 900))) : echt(n, v); window.k = ververs(); await new Promise(r => setTimeout(r, 300)); await zetKlaar(lijst('agenda').find(t => t.id === 't1')); await window.k; });
  assert.equal(await p.evaluate("lijst('agenda').find(t => t.id === 't1').klaar"), true); await p.evaluate('ververs()'); assert.equal(await p.evaluate("lijst('agenda').find(t => t.id === 't1').klaar"), true); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('16: duizenden items komen in stukken, en een ander account begint opnieuw', async () => {
  const u = await P.N.gebruiker('veel@test.be', { naam: 'Vee' }); await P.N.sql(`insert into items (user_id, soort, id, bron) select $1, 'punt', 'v' || n, '{"titel":"T","vak":"Frans","score":"5/10","datum":"2026-10-01"}' from generate_series(1, 4300) n`, [u]);
  const x = await open(b, P.N, { wie: u }), p = x.pg; await p.waitForTimeout(3500); assert.equal(await p.evaluate("rijen.filter(r => r.soort === 'punt').length"), 4300); x.vragen.length = 0; await p.evaluate('ververs()'); assert.equal(x.vragen.length, 1); assert.deepEqual(x.fouten, []); await x.sluit();
});
