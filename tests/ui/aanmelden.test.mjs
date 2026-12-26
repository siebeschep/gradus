// Aanmelden met echte klikken: voor elk adres hetzelfde scherm (14), en een nieuwe leerling komt vlot binnen.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const tot2 = async (p, mail) => { await p.locator('#lvolg').click(); await p.waitForTimeout(700); await p.locator('#email').fill(mail); await p.locator('#lvolg').click(); await p.waitForTimeout(800); };
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) {
  test('14: een bestaand en een onbekend adres geven precies hetzelfde, ' + naam, async () => {
    await N.gebruiker(`bestaat${naam}@test.be`, { school: sch }, { akkoord }); const uit = [];
    for (const m of [`bestaat${naam}@test.be`, `onbekend${naam}@test.be`]) { const x = await open(b, N, { toestel }); x.vragen.length = 0; await tot2(x.pg, m); if (process.env.FOTO) await x.pg.screenshot({ path: `${process.env.FOTO}/ww_${naam}.png` }); uit.push([await x.pg.locator('#aanmelden').innerText(), x.vragen.map(v => v.url)]); await x.pg.locator('#wachtwoord').fill('fout'); await x.pg.locator('#lvolg').click(); await x.pg.waitForTimeout(500); uit.at(-1).push(await x.pg.locator('#loginstatus').innerText()); assert.deepEqual(x.fouten, []); await x.sluit(); }
    assert.deepEqual(uit[0], uit[1]); assert.deepEqual(uit[0][1], []); await assert.rejects(N.rpc(null, 'email_bestaat', { p_email: 'a@b.be' }), /does not exist/);
  });
  test('14: een nieuwe leerling maakt een account met een code, ' + naam, async () => {
    const m = `nieuw${naam}@test.be`, x = await open(b, N, { toestel }), p = x.pg; await tot2(p, m); await p.getByRole('button', { name: 'Stuur me een code' }).click(); await p.waitForTimeout(700); assert.ok(N.mails.includes(m)); await p.locator('#code').fill('12345678'); await p.locator('#lvolg').click(); await p.waitForTimeout(1000);
    await p.locator('#nieuwww').fill('Zomer2026!'); await p.locator('#herhaalww').fill('Zomer2026!'); await p.locator('#lvolg').click(); await p.waitForTimeout(2500); assert.match(await p.locator('#aanmelden').innerText(), /school|studeer|secundair/i); assert.deepEqual(x.fouten, []); await x.sluit();
  });
  test('aanmelden met wachtwoord, ' + naam, async () => { const x = await open(b, N, { toestel }), p = x.pg; await tot2(p, `bestaat${naam}@test.be`); await p.locator('#wachtwoord').fill('goed genoeg'); await p.locator('#lvolg').click(); await p.waitForTimeout(3000); assert.ok(await p.locator('#aanmelden').isHidden()); assert.ok(await p.locator('#scherm').isVisible()); await x.sluit(); });
}
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('21: een verlopen link uit de mail krijgt uitleg op het startscherm, ' + naam, async () => {
  const x = await open(b, N, { toestel, pad: '/nieuw/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired' }), p = x.pg; await p.waitForTimeout(800); assert.match(await p.locator('#loginstatus').innerText(), /link werkt niet meer/); assert.ok(await p.locator('#loginstatus').isVisible()); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/link_${naam}.png` });
  await p.locator('#lvolg').click(); await p.waitForTimeout(700); assert.ok(await p.locator('#email').isVisible()); assert.equal(await p.locator('#loginstatus').innerText(), ''); assert.doesNotMatch(p.url(), /error/); assert.deepEqual(x.fouten, []); await x.sluit();
});
