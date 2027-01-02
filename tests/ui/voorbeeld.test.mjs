// Rondkijken met een voorbeeld, zonder account (20). Er gaat niets naar de databank en er blijft niets achter.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM, LAPTOP, APP } from '../hulp/scherm.mjs';
let N, b, sch; before(async () => { N = await bouw(); b = await browser(); sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id; }); after(async () => { await b.close(); await N.stop(); });
const foto = (x, n) => process.env.FOTO && x.pg.screenshot({ path: `${process.env.FOTO}/${n}.png` }), rust = (p, t = 800) => p.waitForTimeout(t), KLOK = 59;
const klok = async p => (await p.context().newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: KLOK, bottom: 34 } }), opslag = p => p.evaluate(async () => { const f = document.createElement('iframe'); f.src = '../privacy.html'; document.body.append(f); await new Promise(r => f.onload = r); const L = f.contentWindow.localStorage, uit = Object.fromEntries(Object.keys(L).sort().map(k => [k, L.getItem(k)])); f.remove(); return uit; });
for (const [naam, toestel] of [['gsm', GSM], ['laptop', LAPTOP]]) {
  test('20: van het startscherm naar het voorbeeld, rondkijken en zelf beginnen, ' + naam, async () => {
    const x = await open(b, N, { toestel }), p = x.pg; if (naam === 'gsm') await klok(p); await rust(p); await foto(x, 'start_' + naam); const voor = await opslag(p), n = x.vragen.length;
    await p.getByRole('link', { name: 'Bekijk een voorbeeld' }).click(); await rust(p, 2500); assert.ok(await p.locator('#aanmelden').isHidden()); assert.ok(await p.locator('#vbalk').isVisible()); assert.match(await p.locator('#scherm').innerText(), /Betoog over sociale media/); await foto(x, 'v_vandaag_' + naam);
    const top = () => p.evaluate(() => { const r = document.querySelector('#vbalk b').getBoundingClientRect(), k = document.getElementById('kop').getBoundingClientRect(), v = document.getElementById('vbalk').getBoundingClientRect(); return { tekst: r.top, balk: v.bottom, kop: k.top, open: k.height > 0 }; });
    if (naam === 'gsm') { const t = await top(); assert.ok(t.tekst >= KLOK, 'de tekst staat onder de klok'); assert.ok(t.kop >= t.balk - 1, 'de kop begint onder de balk'); assert.equal(await p.locator('#balkmeta').getAttribute('content'), '#16181D'); }
    for (const s of ['agenda', 'punten', 'bestanden', 'groepen', 'berichten', 'profiel', 'focus', 'vandaag']) {
      await p.evaluate(s => gaNaar(s), s); await rust(p, 900); await foto(x, `v_${s}_${naam}`); assert.ok(await p.locator('#vbalk').isVisible(), s); assert.equal(await p.locator('#scherm .skelet').count(), 0, s); assert.equal(await p.locator('#toast:not([hidden])').count(), 0, s); if (naam === 'gsm') { const t = await top(); assert.ok(!t.open || t.kop >= t.balk - 1, s + ': kop onder de balk'); }
    }
    // Elk vak, elke chat en elke pagina van Profiel gaat open.
    await p.evaluate(() => gaNaar('groepen')); await rust(p); await p.locator('.gesprek', { hasText: 'Labo biologie' }).click(); await rust(p); assert.match(await p.locator('main').innerText(), /Dan neem ik de inleiding/); await foto(x, 'v_chat_' + naam);
    await p.getByLabel('Bericht', { exact: true }).fill('Dag allemaal'); await p.getByRole('button', { name: 'Versturen' }).click(); await rust(p); assert.ok(await p.locator('.chatlijf', { hasText: 'Dag allemaal' }).isVisible());
    for (const k of await p.evaluate(() => Object.keys(IPAG))) { await p.evaluate(k => { scherm = 'profiel'; instelOpen(k); }, k); await rust(p, 350); }
    // Wat enkel met een eigen account kan, zegt dat ook.
    await p.evaluate(() => db.rpc('koppel', {}).then(r => meldFout(r.error.message))); await rust(p, 300); assert.match(await p.locator('#toast').innerText(), /Dit is een voorbeeld\. Dat kan met je eigen account\./);
    assert.equal(x.vragen.length, n, 'geen enkele vraag aan de databank'); assert.deepEqual(await opslag(p), voor, 'niets bewaard op dit toestel'); assert.deepEqual(await p.evaluate(() => navigator.serviceWorker?.getRegistrations().then(l => l.length)), 0);
    await p.locator('#vbalk a').click(); await rust(p, 2200); assert.match(await p.locator('#ptitel').innerText(), /Wat is je e-mailadres/); assert.ok(await p.locator('#vbalk').isHidden()); assert.equal(new URL(p.url()).search + new URL(p.url()).hash, ''); assert.ok(await p.locator('#installeer').isHidden()); assert.deepEqual(x.fouten, []); assert.deepEqual(x.ontbreekt, []); await x.sluit();
  });
  test('20: afvinken werkt en is weg na herladen, ' + naam, async () => {
    const x = await open(b, N, { toestel, pad: '/nieuw/?voorbeeld' }), p = x.pg; await rust(p, 1200); const vak = p.getByRole('checkbox', { name: /Betoog over sociale media/ }).first(); assert.equal(await vak.getAttribute('aria-checked'), 'false'); await vak.click(); await rust(p, 1500);
    assert.equal(await p.evaluate(() => agenda().find(e => e.id === 'vb-taak-1').klaar), true); await p.evaluate('ververs()'); await rust(p); assert.equal(await p.evaluate(() => agenda().find(e => e.id === 'vb-taak-1').klaar), true);
    await p.reload(); await rust(p, 2500); assert.equal(await p.evaluate(() => !!agenda().find(e => e.id === 'vb-taak-1').klaar), false); assert.equal(x.vragen.length, 0); assert.deepEqual(x.fouten, []); await x.sluit();
  });
}
test('20: wie aangemeld is, blijft dat en houdt zijn eigen gegevens', async () => {
  const id = await N.gebruiker('echt@test.be', { school: sch, naam: 'Echt' }, { akkoord }); await N.sql("insert into items (user_id, soort, id, eigen) values ($1,'punt','eigen-1',$2)", [id, { vak: 'Latijn', titel: 'Caesar', score: '7/10', datum: '2026-12-01T00:00:00Z' }]);
  const x = await open(b, N, { wie: id }), p = x.pg; await rust(p, 2500); const voor = await opslag(p); await p.goto(APP + '/nieuw/?voorbeeld'); await rust(p, 2500); assert.equal(await p.evaluate(() => rijen.some(r => r.eigen?.vak === 'Latijn')), false); assert.deepEqual(await opslag(p), voor);
  await p.locator('#vbalk a').click(); await rust(p, 2500); assert.ok(await p.locator('#aanmelden').isHidden()); assert.equal(await p.evaluate(() => rijen.some(r => r.eigen?.vak === 'Latijn') && !rijen.some(r => r.id.startsWith('vb-'))), true); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('20: het voorbeeld wordt enkel geladen als je het vraagt', async () => { const x = await open(b, N, { toestel: LAPTOP }); assert.equal(await x.pg.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('voorbeeld.js'))), false); assert.equal(await x.pg.evaluate(() => typeof voorbeeldDb), 'undefined'); await x.sluit(); });
