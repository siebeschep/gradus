// 13: één wachtwoordveld met Toon en Verberg: nieuw account, vergeten, wijzigen en aanmelden.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const knop = (p, naam) => p.getByRole('button', { name: naam, exact: true }).click().then(() => p.waitForTimeout(700)), foto = (x, n) => process.env.FOTO && x.pg.screenshot({ path: `${process.env.FOTO}/${n}.png` });
async function veld(p, id, autocomplete, tekst) { // één veld, de knop is groot genoeg, wisselt en houdt de aandacht en je plaats in de tekst
  const i = p.locator(id), v = i.locator('..'), k = v.locator('.wwtoon'), soort = () => i.getAttribute('type'); assert.equal(await soort(), 'password'); assert.equal(await i.getAttribute('autocomplete'), autocomplete); await i.fill(tekst); await i.focus(); await i.evaluate(n => n.setSelectionRange(3, 3)); const r = await k.boundingBox(); assert.ok(r.width >= 44 && r.height >= 44, JSON.stringify(r)); assert.equal(await k.innerText(), 'Tonen');
  await k.click(); assert.equal(await soort(), 'text'); assert.equal(await k.innerText(), 'Verbergen'); assert.equal(await k.getAttribute('aria-label'), 'Wachtwoord verbergen'); assert.ok(await i.evaluate(n => document.activeElement === n)); assert.equal(await i.evaluate(n => n.selectionStart), 3); assert.equal(await i.inputValue(), tekst); return { i, k, soort };
}
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) {
  test('13: nieuw account en vergeten, ' + naam, async () => {
    for (const [weg, m] of [['nieuw', `ww1${naam}@test.be`], ['vergeten', `ww2${naam}@test.be`]]) {
      if (weg === 'vergeten') await N.gebruiker(m, { school: sch }, { akkoord }); const x = await open(b, N, { toestel }), p = x.pg; if (weg === 'nieuw') { await knop(p, 'Maak een account'); await p.locator('#email').fill(m); await knop(p, 'Code aanvragen'); } else { await knop(p, 'Ik heb al een account'); await p.locator('#email').fill(m); await knop(p, 'Wachtwoord vergeten?'); }
      await p.locator('#code').fill('12345678'); await knop(p, 'Volgende'); await p.waitForTimeout(500); assert.equal(await p.locator('.plaag[data-s="4"] input').count(), 1); assert.equal(await p.locator('#lvolg').innerText(), 'Kies minstens 8 tekens');
      const v = await veld(p, '#nieuwww', 'new-password', 'Zomer2026!'); await foto(x, `ww_${weg}_${naam}`); assert.equal(await p.locator('#lvolg').isEnabled(), true); await p.locator('#lvolg').click(); assert.equal(await v.soort(), 'password', 'bij het versturen weer dicht'); await p.waitForTimeout(2500); assert.match(await p.locator('body').innerText(), weg === 'nieuw' ? /studeer/i : /Vandaag/); assert.deepEqual(x.fouten, []); await x.sluit();
    }
  });
  test('13: aanmelden, ' + naam, async () => {
    const m = `ww3${naam}@test.be`; await N.gebruiker(m, { school: sch }, { akkoord }); const x = await open(b, N, { toestel }), p = x.pg; await knop(p, 'Ik heb al een account'); await p.locator('#email').fill(m); const v = await veld(p, '#wachtwoord', 'current-password', 'goed genoeg'); await foto(x, 'ww_aanmelden_' + naam);
    await knop(p, 'Maak een account'); await knop(p, 'Ik heb al een account'); assert.equal(await v.soort(), 'password', 'van scherm wisselen verbergt het weer'); await p.locator('#wachtwoord').fill('goed genoeg'); await knop(p, 'Aanmelden'); await p.waitForTimeout(2000); assert.ok(await p.locator('#aanmelden').isHidden()); assert.deepEqual(x.fouten, []); await x.sluit();
  });
  test('13: wijzigen bij Profiel, ' + naam, async () => {
    const m = `ww4${naam}@test.be`, wie = await N.gebruiker(m, { school: sch }, { akkoord }), x = await open(b, N, { toestel, wie, email: m }), p = x.pg; await p.evaluate("gaNaar('profiel');instelOpen('account')"); await p.waitForTimeout(500); await p.getByRole('button', { name: /^Wachtwoord/ }).click(); assert.equal(await p.locator('.wwform input:not([hidden])').count(), 1); const v = await veld(p, '.wwform input[name=nieuw]', 'new-password', 'Herfst2026!'); await foto(x, 'ww_profiel_' + naam);
    // Ververst het scherm intussen, dan blijft staan wat je typte.
    await p.evaluate(() => teken()); await p.waitForTimeout(200); assert.equal(await p.locator('.wwform input[name=nieuw]').inputValue(), 'Herfst2026!'); await p.locator('.wwform button.knop').click(); await p.waitForTimeout(700); assert.match(await p.locator('#toast').innerText(), /wachtwoord is opgeslagen/); assert.equal(await p.locator('.wwform input[name=nieuw]').inputValue(), ''); assert.ok(x.vragen.some(q => q.lijf?.password === 'Herfst2026!')); assert.deepEqual(x.fouten, []); await x.sluit();
  });
}
