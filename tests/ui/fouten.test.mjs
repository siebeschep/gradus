// 26: fouten in een formulier staan bij hun veld, allemaal tegelijk, en gaan weg zodra het klopt.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b, B200; before(async () => { N = await bouw(); b = await browser(); B200 = await browser(32); }); after(async () => { await b.close(); await B200.close(); await N.stop(); });
const BREED = [390, 640, 768, 834, 1000, 1100, 1240, 1440], foto = (p, n) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}/fout_${n}.png` });
const meet = p => p.evaluate(() => [...document.querySelectorAll('#venster .nfveld.mis_')].map(v => {
  const t = v.querySelector('.nfmis'), r = t.getBoundingClientRect(), boven = [...v.children].filter(n => n !== t && n.offsetHeight).at(-1).getBoundingClientRect(), i = v.querySelector('input:not([type=checkbox]),textarea') || v;
  const na = [...document.querySelectorAll('#venster .nflijf>*')].filter(n => n.offsetHeight > 2 && n.getBoundingClientRect().top > r.bottom - 1)[0]?.getBoundingClientRect(), st = getComputedStyle(i);
  return { tekst: t.textContent, onder: r.top - boven.bottom, erna: na ? na.top - r.bottom : 20, fout: i.getAttribute('aria-invalid'), koppel: i.getAttribute('aria-describedby') === t.id, rand: i === v || /2px|4px/.test(st.boxShadow), zicht: r.top >= 0 && r.bottom <= innerHeight };
}));
const start = async (br, thema) => { const x = await open(br, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }); await x.pg.evaluate(`inst.thema='${thema}';gaNaar('punten')`); await x.pg.waitForTimeout(400); return x; };
for (const [naam, groot, thema] of [['licht', 0, 'licht'], ['donker', 0, 'donker'], ['200%', 1, 'licht']]) test('26: alle fouten staan er tegelijk, dicht bij hun veld, ' + naam, async () => {
  const x = await start(groot ? B200 : b, thema), p = x.pg;
  for (const w of BREED) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(400); await p.evaluate("bewerk('punt')"); await p.waitForTimeout(700); await p.locator('#venster .nfknoppen .knop').last().click(); await p.waitForTimeout(700); await foto(p, `${naam.replace('%', '')}_${w}`);
    const l = await meet(p); assert.deepEqual(l.map(k => k.tekst), ['Kies eerst een vak.', 'Vul je punt in.'], w + ''); assert.ok(l[0].zicht, w + ' eerste fout in beeld');
    assert.equal(await p.locator('#venster .nfcijfer[aria-invalid]').count(), 1, 'enkel het lege vak is rood'); for (const k of l) assert.ok(Math.abs(k.onder - 6) <= 1.2 && Math.abs(k.erna - 20) <= 1.6 && k.fout === 'true' && k.koppel && k.rand, w + ' ' + JSON.stringify(k));
    await p.locator('#venster .nfvak').first().click(); await p.waitForTimeout(200); assert.deepEqual((await meet(p)).map(k => k.tekst), ['Vul je punt in.'], 'vak gekozen');
    const c = p.locator('#venster .nfcijfer').first(); await c.fill('abc'); await p.waitForTimeout(100); assert.deepEqual((await meet(p)).map(k => k.tekst), ['Typ een getal, bv. 14,5.'], 'nog fout'); await c.fill('15'); await p.waitForTimeout(100); assert.equal((await meet(p)).length, 0); assert.equal(await c.getAttribute('aria-invalid'), null); assert.equal(await c.getAttribute('aria-describedby'), null);
    await p.evaluate("const d = $('venster'); delete d.dataset.vuil; d.close()"); await p.waitForTimeout(400);
  }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('26: een vak kiezen lost ook de fout bij de tekst op, en andere vensters tonen alles tegelijk', async () => {
  const x = await start(b, 'licht'), p = x.pg, bewaar = () => p.locator('#venster .nfknoppen .knop').last().click(), dicht = () => p.evaluate("const d = $('venster'); delete d.dataset.vuil; d.close()"); await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate("bewerk('agenda', null, { soort: 'taak' })"); await p.waitForTimeout(700); await bewaar(); await p.waitForTimeout(300); const t = (await meet(p)).map(k => k.tekst); assert.ok(t.includes('Schrijf wat je moet doen of kies een vak.'), JSON.stringify(t)); await p.locator('#venster .nfvak').first().click(); await p.waitForTimeout(200); assert.ok(!(await meet(p)).some(k => /Schrijf/.test(k.tekst))); await dicht(); await p.waitForTimeout(400);
  await p.evaluate('aftelVenster()'); await p.waitForTimeout(700); await bewaar(); await p.waitForTimeout(500); await foto(p, 'aftel'); assert.deepEqual((await meet(p)).map(k => k.tekst), ['Geef het een naam.', 'Kies een dag.']); await p.locator('#venster .nfin').first().fill('Parijs'); await p.waitForTimeout(100); assert.deepEqual((await meet(p)).map(k => k.tekst), ['Kies een dag.']);  assert.equal(await p.locator('#venster .nfveld.mis_').evaluate(n => getComputedStyle(n).boxShadow), 'none');
  assert.deepEqual(x.fouten, []); await x.sluit();
});
