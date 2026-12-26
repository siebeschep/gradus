// Instellingen: elk venster stuurt enkel wat veranderde (3).
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const inst = async id => (await N.sql('select data from instellingen where user_id=$1', [id]))[0].data;
test('3: twee vensters met andere instellingen overschrijven elkaar niet', async () => {
  const id = await N.gebruiker('a@test.be', { school: sch, klas: '5A' }, { akkoord }), x = await open(b, N, { wie: id }), y = await open(b, N, { wie: id }); x.vragen.length = 0;
  await x.pg.evaluate("bewaarInst({ thema: 'donker' })"); await y.pg.evaluate("bewaarInst({ klas: '5B' })"); const i = await inst(id); assert.equal(i.thema, 'donker'); assert.equal(i.klas, '5B'); assert.equal(i.school, sch);
  assert.deepEqual(x.vragen.filter(v => /instellingen/.test(v.url) && v.methode !== 'GET').map(v => [v.url, v.lijf]), [['/rest/v1/rpc/bewaar_instellingen', { p_velden: { thema: 'donker' } }]]); await x.sluit(); await y.sluit();
});
test('3: nergens in de code worden alle instellingen tegelijk bewaard', async () => { const { readFileSync, readdirSync } = await import('node:fs'); for (const f of ['data.js', ...readdirSync('nieuw').filter(f => f.endsWith('.js')).map(f => 'nieuw/' + f)]) assert.doesNotMatch(readFileSync(f, 'utf8'), /from\('instellingen'\)\s*\.(upsert|update|insert)/, f); });
