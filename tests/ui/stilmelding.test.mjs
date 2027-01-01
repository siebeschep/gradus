// Een tik op "Niets nieuws sinds ..." opent meteen de Smartschool-pagina, ook als de app daarvoor nog moet starten.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('seintje opent Smartschool, ' + naam, async () => {
  const id = await N.gebruiker(`stil_${naam}@test.be`, { school: sch, ingesteld: true }, { akkoord }), [m] = await N.sql("insert into notificaties (user_id, soort, titel, tekst, scherm, sleutel) values ($1,'nieuw','Niets nieuws sinds woensdag 30 december','Open Chrome.','smartschool','stil:x') returning id", [id]);
  const x = await open(b, N, { wie: id, toestel, pad: '/nieuw/?scherm=smartschool&melding=' + m.id }), p = x.pg; await p.waitForTimeout(1500); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/stil_${naam}.png` });
  assert.equal(await p.locator('#titel').innerText(), 'Smartschool'); await p.evaluate("gaNaar('agenda')"); await p.waitForTimeout(400); await p.evaluate(i => openScherm('smartschool', i), m.id); await p.waitForTimeout(500); assert.equal(await p.locator('#titel').innerText(), 'Smartschool');
  assert.equal((await N.sql('select gelezen from notificaties where id=$1', [m.id]))[0].gelezen, true); assert.deepEqual(x.fouten, []); await x.sluit();
});
