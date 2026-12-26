// Aanmelden met echte klikken: voor elk adres hetzelfde scherm (8), en een nieuwe leerling komt vlot binnen.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const knop = (p, naam) => p.getByRole('button', { name: naam, exact: true }).click().then(() => p.waitForTimeout(700)), foto = (x, n) => process.env.FOTO && x.pg.screenshot({ path: `${process.env.FOTO}/${n}.png` });
const WEGEN = { nieuw: async (p, m) => { await knop(p, 'Maak een account'); await p.locator('#email').fill(m); await knop(p, 'Stuur me een code'); }, al: async (p, m) => { await knop(p, 'Ik heb al een account'); await p.locator('#email').fill(m); } };
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) {
  test('8: een bestaand en een onbekend adres geven precies hetzelfde, ' + naam, async () => {
    await N.gebruiker(`bestaat${naam}@test.be`, { school: sch }, { akkoord }); const uit = [], kaal = (t, m) => t.replaceAll(m, 'X');
    for (const m of [`bestaat${naam}@test.be`, `onbekend${naam}@test.be`]) { const l = [], pak = async x => l.push(kaal(await x.pg.locator('#aanmelden').innerText(), m), x.vragen.map(v => v.methode + v.url)); let x = await open(b, N, { toestel }), p = x.pg; await foto(x, 'start_' + naam); x.vragen.length = 0;
      await WEGEN.al(p, m); await foto(x, 'al_' + naam); await pak(x); await p.locator('#wachtwoord').fill('fout'); await knop(p, 'Aanmelden'); await pak(x); assert.match(l.at(-2), /klopt niet/); await p.locator('#wwvergeten').click(); await p.waitForTimeout(700); assert.ok(await p.locator('#code').isVisible()); await pak(x); assert.deepEqual(x.fouten, []); await x.sluit();
      x = await open(b, N, { toestel }); x.vragen.length = 0; await WEGEN.nieuw(x.pg, m); await foto(x, 'code_' + naam); await pak(x); await x.sluit(); uit.push(l); }
    assert.deepEqual(uit[0], uit[1]); await assert.rejects(N.rpc(null, 'email_bestaat', { p_email: 'a@b.be' }), /does not exist/);
  });
  test('8: een nieuwe leerling maakt een account met een code, ' + naam, async () => {
    const m = `nieuw${naam}@test.be`, x = await open(b, N, { toestel }), p = x.pg; await WEGEN.nieuw(p, m); assert.ok(N.mails.includes(m)); await p.locator('#code').fill('12345678'); await knop(p, 'Volgende'); await p.waitForTimeout(500);
    assert.match(await p.locator('#ptitel').innerText(), /^Kies een wachtwoord/); await p.locator('#nieuwww').fill('Zomer2026!'); await p.locator('#herhaalww').fill('Zomer2026!'); await p.locator('#lvolg').click(); await p.waitForTimeout(2500); assert.match(await p.locator('#aanmelden').innerText(), /studeer/i); assert.deepEqual(x.fouten, []); await x.sluit();
  });
  test('8: aanmelden met wachtwoord, ' + naam, async () => { const x = await open(b, N, { toestel }), p = x.pg; await WEGEN.al(p, `bestaat${naam}@test.be`); await p.locator('#wachtwoord').fill('goed genoeg'); await knop(p, 'Aanmelden'); await p.waitForTimeout(2300); assert.ok(await p.locator('#aanmelden').isHidden()); assert.ok(await p.locator('#scherm').isVisible()); assert.deepEqual(x.fouten, []); await x.sluit(); });
  test('8: wachtwoord vergeten: eerst je adres, dan de code, dan een nieuw wachtwoord, ' + naam, async () => {
    const m = `bestaat${naam}@test.be`, x = await open(b, N, { toestel }), p = x.pg; await knop(p, 'Ik heb al een account'); await knop(p, 'Wachtwoord vergeten?'); assert.match(await p.locator('#loginstatus').innerText(), /eerst je e-mailadres/); assert.ok(await p.locator('#wachtwoord').isVisible());
    await p.locator('#email').fill(m); await knop(p, 'Wachtwoord vergeten?'); await p.locator('#code').fill('00000000'); await knop(p, 'Volgende'); assert.match(await p.locator('#loginstatus').innerText(), /klopt niet/); await p.locator('#code').fill('12345678'); await knop(p, 'Volgende'); await p.waitForTimeout(500);
    assert.match(await p.locator('#ptitel').innerText(), /^Kies een nieuw wachtwoord/); await p.locator('#nieuwww').fill('Herfst2026!'); await p.locator('#herhaalww').fill('Herfst2026!'); await p.locator('#lvolg').click(); await p.waitForTimeout(3000); assert.ok(await p.locator('#aanmelden').isHidden()); assert.deepEqual(x.fouten, []); await x.sluit();
  });
  test('8: wisselen en terug, ' + naam, async () => {
    const x = await open(b, N, { toestel }), p = x.pg; await knop(p, 'Maak een account'); assert.ok(await p.locator('#wachtwoord').isHidden()); await p.locator('#email').fill('ik@test.be'); await knop(p, 'Ik heb al een account'); assert.ok(await p.locator('#wachtwoord').isVisible()); assert.equal(await p.locator('#email').inputValue(), 'ik@test.be');
    await knop(p, 'Wachtwoord vergeten?'); await knop(p, 'Terug'); assert.match(await p.locator('#ptitel').innerText(), /Welkom terug/); await knop(p, 'Maak een account'); assert.ok(await p.locator('#wachtwoord').isHidden()); await knop(p, 'Stuur me een code'); await knop(p, 'Terug'); assert.match(await p.locator('#ptitel').innerText(), /e-mailadres/); await knop(p, 'Terug'); assert.match(await p.locator('#ptitel').innerText(), /Gradus/); assert.ok(await p.getByRole('button', { name: 'Ik heb al een account' }).isVisible()); assert.deepEqual(x.fouten, []); await x.sluit();
  });
}
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) test('21: een verlopen link uit de mail krijgt uitleg op het startscherm, ' + naam, async () => {
  const x = await open(b, N, { toestel, pad: '/nieuw/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired' }), p = x.pg; await p.waitForTimeout(800); assert.match(await p.locator('#loginstatus').innerText(), /link werkt niet meer/); assert.ok(await p.locator('#loginstatus').isVisible()); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/link_${naam}.png` });
  await knop(p, 'Ik heb al een account'); assert.ok(await p.locator('#email').isVisible()); assert.equal(await p.locator('#loginstatus').innerText(), ''); assert.doesNotMatch(p.url(), /error/); assert.deepEqual(x.fouten, []); await x.sluit();
});
