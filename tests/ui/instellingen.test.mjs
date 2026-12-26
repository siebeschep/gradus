// Instellingen: elk venster stuurt enkel wat veranderde (3), ook diep in een instelling of item (7).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const inst = async id => (await N.sql('select data from instellingen where user_id=$1', [id]))[0].data;
test('3: twee vensters met andere instellingen overschrijven elkaar niet', async () => {
  const id = await N.gebruiker('a@test.be', { school: sch, klas: '5A' }, { akkoord }), x = await open(b, N, { wie: id }), y = await open(b, N, { wie: id }); x.vragen.length = 0;
  await x.pg.evaluate("bewaarInst({ thema: 'donker' })"); await y.pg.evaluate("bewaarInst({ klas: '5B' })"); const i = await inst(id); assert.equal(i.thema, 'donker'); assert.equal(i.klas, '5B'); assert.equal(i.school, sch);
  assert.deepEqual(x.vragen.filter(v => /instellingen/.test(v.url) && v.methode !== 'GET').map(v => [v.url, v.lijf]), [['/rest/v1/rpc/wijzig_instellingen', { p_ops: [{ p: ['thema'], w: 'donker' }] }]]); await x.sluit(); await y.sluit();
});
test('3: nergens in de code worden alle instellingen tegelijk bewaard', async () => { const { readFileSync, readdirSync } = await import('node:fs'); for (const f of ['data.js', ...readdirSync('nieuw').filter(f => f.endsWith('.js')).map(f => 'nieuw/' + f)]) assert.doesNotMatch(readFileSync(f, 'utf8'), /from\('instellingen'\)\s*\.(upsert|update|insert)/, f); });
test('7: twee toestellen zetten elk een doel, en beide blijven staan', async () => {
  const id = await N.gebruiker('b@test.be', { school: sch }, { akkoord }), x = await open(b, N, { wie: id }), y = await open(b, N, { wie: id, toestel: GSM });
  await x.pg.evaluate("zetDoelVak('Wiskunde')(70)"); await y.pg.evaluate("zetDoelVak('Frans')(60)"); assert.deepEqual((await inst(id)).doelen, { vak: { Wiskunde: 70, Frans: 60 } });
  assert.deepEqual(await y.pg.evaluate('inst.doelen'), { vak: { Wiskunde: 70, Frans: 60 } }); // het tweede toestel weet het meteen ook
  await x.pg.evaluate("zetDoelVak('Wiskunde')(null)"); assert.deepEqual((await inst(id)).doelen, { vak: { Frans: 60 } }); await x.sluit(); await y.sluit();
});
test('7: afspraak aanpassen op twee toestellen: elk zijn eigen veld', async () => {
  const id = await N.gebruiker('c@test.be', { school: sch }, { akkoord }); await N.als(id, "insert into items (soort, id, eigen) values ('agenda', 'eigen-1', $1)", [{ soort: 'andere', type: 'Afspraak', vak: '', naam: 'Tandarts', van: '2027-01-15T15:00:00.000Z', tot: '2027-01-15T16:00:00.000Z', heleDag: false, lokaal: '', leerkracht: '' }]);
  const x = await open(b, N, { wie: id }), y = await open(b, N, { wie: id }); for (const s of [x, y]) await s.pg.evaluate("bewerk('agenda', lijst('agenda').find(e => e.id === 'eigen-1'))");
  await x.pg.locator('#venster input[placeholder="Bv. tandarts"]').fill('Orthodontist'); await x.pg.locator('#venster .knop', { hasText: 'Opslaan' }).click(); await x.pg.waitForTimeout(600);
  await y.pg.locator('#venster .nfuur').first().fill('17:00'); await y.pg.locator('#venster .knop', { hasText: 'Opslaan' }).click(); await y.pg.waitForTimeout(600);
  const e = (await N.sql("select eigen from items where user_id=$1", [id]))[0].eigen; assert.equal(e.naam, 'Orthodontist'); assert.equal(e.van, '2027-01-15T16:00:00.000Z'); assert.deepEqual([x.fouten, y.fouten], [[], []]); await x.sluit(); await y.sluit();
});
test('7: snel na elkaar tikken en slecht internet', async () => {
  const id = await N.gebruiker('d@test.be', { school: sch }, { akkoord }), x = await open(b, N, { wie: id });
  await x.pg.evaluate("Promise.all([1, 2, 1].map(n => bewaarInst({ beweging: n === 1 ? 'rustig' : '' })))"); assert.equal((await inst(id)).beweging, 'rustig');
  x.stuk = v => /wijzig_instellingen/.test(v.url()); await x.pg.evaluate("bewaarInst({ thema: 'donker' }).catch(() => {})"); x.stuk = null; await x.pg.evaluate("bewaarInst({ klas: '6C' })"); const i = await inst(id); assert.equal(i.klas, '6C'); assert.equal(i.beweging, 'rustig');
  await x.pg.evaluate("bewaarInst({ thema: 'donker' })"); assert.equal((await inst(id)).thema, 'donker'); await x.sluit();
});
