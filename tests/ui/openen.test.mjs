// Snel openen (18): meteen een beeld, dan wat je de vorige keer zag, en dan pas het internet. En die kopie is enkel van jou.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { browser, open, GSM, LAPTOP, DB } from '../hulp/scherm.mjs'; import { proef, DAG } from '../hulp/proef.mjs';
let P, b; before(async () => { P = await proef(); b = await browser(); }); after(async () => { await b.close(); await P.N.stop(); });
const kopie = p => p.evaluate("kopieDoe('readonly', s => s.get('nu')).then(k => k ? { wie: k.wie, n: k.rijen.length } : null)"), tekst = p => p.evaluate("document.querySelector('#scherm').innerText");
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) test('18: zonder internet staan je gegevens van de vorige keer er, ' + naam, async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: toe }), p = x.pg; await p.waitForTimeout(2600); assert.equal((await kopie(p)).wie, P.id); const was = await tekst(p); assert.match(was, /Laatste punten/);
  x.stuk = () => true; await p.reload(); await p.waitForTimeout(1500); assert.match(await tekst(p), /Toets 5/); assert.equal(await p.locator('#netbalk').isVisible(), true, 'en je ziet dat het vernieuwen niet lukt');
  await P.N.sql(`update items set bron = bron || '{"score":"1/10"}' where user_id=$1 and id='p5'`, [P.id]); x.stuk = null; x.vragen.length = 0; await p.reload(); await p.waitForTimeout(1500); assert.match(await tekst(p), /1\/10/); assert.equal(x.vragen.filter(v => /gradus_stand/.test(v.url) && v.lijf.p_sinds).length, 1, 'enkel wat nieuw is'); await P.N.sql(`update items set bron = bron || '{"score":"6/10"}' where user_id=$1 and id='p5'`, [P.id]);
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('18: afmelden wist de kopie, en een ander account ziet niets van het vorige', async () => {
  const x = await open(b, P.N, { wie: P.id, toestel: GSM }), p = x.pg; await p.waitForTimeout(2600); assert.ok(await kopie(p)); await p.evaluate("db.auth.signOut({ scope: 'local' })"); await p.waitForTimeout(900); assert.equal(await kopie(p), null);
  await p.evaluate(s => localStorage.setItem('sb-ngcmkmyybqgtjmcjgpjo-auth-token', s), JSON.stringify(P.N.sessie(P.lid))); await p.reload(); await p.waitForTimeout(2600); assert.equal((await kopie(p)).wie, P.lid); assert.doesNotMatch(await tekst(p), /Toets/);
  // de sessie wisselt zonder afmelden: de kopie van de vorige verschijnt nooit
  await p.evaluate(s => localStorage.setItem('sb-ngcmkmyybqgtjmcjgpjo-auth-token', s), JSON.stringify(P.N.sessie(P.id))); x.stuk = () => true; await p.reload(); await p.waitForTimeout(1200); assert.equal(await p.evaluate('uitKopie'), false); assert.equal(await kopie(p), null);
  // sessie weg terwijl de app dicht was
  x.stuk = null; await p.reload(); await p.waitForTimeout(2600); assert.ok(await kopie(p)); await p.evaluate("localStorage.removeItem('sb-ngcmkmyybqgtjmcjgpjo-auth-token')"); await p.reload(); await p.waitForTimeout(900); assert.equal(await kopie(p), null); assert.equal(await p.locator('#aanmelden').isVisible(), true); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('18: je account verwijderen wist ook de kopie', async () => {
  const u = await P.N.gebruiker('weg@test.be', { naam: 'Weg' }), x = await open(b, P.N, { wie: u, toestel: GSM }), p = x.pg; await p.waitForTimeout(2600); assert.ok(await kopie(p)); await p.evaluate(async () => { await db.rpc('gradus_verwijder_account'); await db.auth.signOut({ scope: 'local' }); }); await p.waitForTimeout(900); assert.equal(await kopie(p), null); await x.sluit();
});
test('18: bij meekijken bewaren we niets', async () => {
  const baas = await P.N.gebruiker('baas@test.be', { naam: 'Baas' }, { beheerder: true }), x = await open(b, P.N, { wie: baas, pad: '/nieuw/?bekijk=' + P.id }), p = x.pg; await p.waitForTimeout(2600); assert.ok(await p.evaluate("lijst('punt').length")); assert.equal(await kopie(p), null); await x.sluit();
});
for (const [naam, toe] of [['gsm', GSM], ['laptop', LAPTOP]]) test('18: Vandaag staat er voor de rest geladen is, en een tik gaat dan door, ' + naam, async () => {
  for (const exam of [false, true]) { let los; const wacht = new Promise(r => { los = r; }), hou = async c => { await c.route(/pak\/laat\.js/, async r => { await wacht; await r.fallback(); }); }; if (exam) await P.N.sql(`insert into items (user_id, soort, id, bron) select $1, 'agenda', 'x' || n, jsonb_build_object('soort','taak','type','Examen','vak','Frans','naam','Examen','van','2026-12-' || (10 + n) || 'T08:25:00+01:00','tot','2026-12-' || (10 + n) || 'T10:15:00+01:00') from generate_series(1,5) n on conflict do nothing`, [P.id]);
    const x = await open(b, P.N, { wie: P.id, toestel: toe, tijd: DAG, voor: hou }), p = x.pg; assert.equal(await p.evaluate('laadFout'), ''); assert.ok((await tekst(p)).length > 60); assert.equal(await p.evaluate('laatAf'), false); if (exam) { assert.match(await tekst(p) + await p.locator('#kop').innerText(), /examen/i); los(); await x.sluit(); continue; }
    await p.locator('#menu [data-plek=vakken]').click(); assert.equal(await p.evaluate('scherm'), 'vandaag'); los(); await p.waitForTimeout(700); await p.clock.runFor(500); assert.equal(await p.evaluate('laatAf'), true); assert.equal(await p.evaluate('scherm'), 'punten'); assert.deepEqual(x.fouten, []); await x.sluit(); }
  await P.N.sql("delete from items where user_id=$1 and id like 'x%'", [P.id]);
});
test('18: het eerste beeld staat in de pagina zelf', async () => {
  for (const wie of [P.id, undefined]) { const x = await open(b, P.N, { wie, toestel: GSM, voor: c => c.route(/pak\/eerst\.js/, r => r.abort()) }), p = x.pg; assert.equal(await p.locator('#menu').isVisible(), !!wie); assert.equal(await p.locator('.skelet').isVisible(), !!wie); assert.equal(await p.locator('#ptitels h1').isVisible(), !wie); await x.sluit(); }
});
