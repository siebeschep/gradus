// Twee opnames van 2 januari: de tabs van Vakken sprongen omhoog en omlaag, en bij het vegen schoof de kop mee met een witte strook ernaast.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, b, B200; before(async () => { N = await bouw(); b = await browser(); B200 = await browser(32); }); after(async () => { await b.close(); await B200.close(); await N.stop(); });
const foto = (p, n) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}/veeg_${n}.png` });
const RAPPORT = `rijen.push({ soort: 'rapport', id: 'r1', bron: { naam: 'Semester 1 tussentijds', klas: '5BTCSW1', schooljaar: '2026-2027', datum: '2026-12-22', vakken: [{ naam: 'Wiskunde', dw: 77, pw: null, pct: 77 }] } }, { soort: 'rapport', id: 'r2', bron: { naam: 'Semester 1 einde', datum: '2035-02-01', vakken: [] } })`;
for (const [naam, toestel, groot, thema] of [['gsm', GSM, 0, ''], ['donker', GSM, 0, 'donker'], ['klein', { ...GSM, viewport: { width: 320, height: 640 } }, 0, ''], ['200', GSM, 1, '']]) for (const per of ['1', '2', '']) test(`Vakken: tabs op dezelfde plaats, ${naam}, periode ${per || 'jaar'}`, async () => {
  const x = await open(groot ? B200 : b, N, { toestel, pad: '/nieuw/?voorbeeld' }), p = x.pg; if (thema) await p.evaluate(`inst.thema="${thema}"`);
  await p.evaluate(`${RAPPORT}; gaNaar('punten'); periode = '${per}'; teken()`); await p.waitForTimeout(400); let eerst = null;
  for (const t of ['Alle punten', 'Rapport', 'Bestanden', 'Overzicht']) {
    await p.locator('.vakseg').getByRole('button', { name: t, exact: true }).click(); await p.waitForTimeout(450); await foto(p, `${naam}_${per || 'jaar'}_${t.replace(' ', '')}`);
    const m = await p.evaluate(() => ({ kop: document.querySelector('#kop').offsetHeight, tab: Math.round(document.querySelector('.vakseg').getBoundingClientRect().top), breed: document.documentElement.scrollWidth <= innerWidth, balk: document.querySelector('#koponder').getBoundingClientRect().right <= innerWidth }));
    assert.ok(m.breed && m.balk, 'past'); if (!groot) assert.deepEqual(m, eerst ||= m, t);
  }
  if (!groot) { await p.locator('.vakseg button', { hasText: 'Rapport' }).click(); await p.waitForTimeout(400); await p.locator('.rapportseg button', { hasText: 'einde' }).click(); await p.waitForTimeout(400); assert.equal(await p.evaluate('gekozenRapport'), 'r2'); assert.ok(await p.locator('.rapportseg button', { hasText: 'einde' }).evaluate(k => { const r = k.getBoundingClientRect(), s = k.parentElement.getBoundingClientRect(); return r.left >= s.left - 1 && r.right <= s.right + 1; }), 'je keuze staat in beeld'); }
  assert.deepEqual(x.fouten || [], []); await x.sluit();
});
const raak = (p, soort, x, y = 500) => p.evaluate(([soort, x, y]) => { const doel = window._d ||= document.querySelector('#scherm .deel, #scherm > *'), t = new Touch({ identifier: 1, target: doel, clientX: x, clientY: y }); doel.dispatchEvent(new TouchEvent(soort, { bubbles: true, cancelable: true, touches: soort === 'touchend' ? [] : [t], changedTouches: [t] })); if (soort === 'touchend') window._d = null; }, [soort, x, y]);
const maat = p => p.evaluate(() => { const m = document.querySelector('main'), k = document.querySelector('#kop').getBoundingClientRect(), i = document.querySelector('#scherm > *').getBoundingClientRect(); return { over: Math.max(m.scrollWidth - m.clientWidth, document.documentElement.scrollWidth - innerWidth), kop: [k.left, Math.round(k.right) === innerWidth], in: Math.round(i.left) }; });
test('vegen: de pagina wordt nooit breder en de kop blijft staan, heen, terug en half', async () => {
  const x = await open(b, N, { toestel: GSM, pad: '/nieuw/?voorbeeld' }), p = x.pg; await p.evaluate("gaNaar('punten')"); await p.waitForTimeout(500);
  for (const app of [0, 1]) {
    if (app) await p.evaluate("document.documentElement.classList.add('app-modus')");
    const rust = (await maat(p)).in;
    for (const [van, kant] of [['punten', 1], ['agenda', -1], ['punten', -1]]) {
      await p.evaluate(v => gaNaar(v), van); await p.waitForTimeout(400); if (van === 'agenda') continue;
      await raak(p, 'touchstart', 190); let m;
      for (const d of [20, 60, 120, 160]) { await raak(p, 'touchmove', 190 + kant * d); m = await maat(p); assert.equal(m.over, 0, `breder bij ${kant * d}`); assert.deepEqual(m.kop, [0, true]); }
      assert.ok(Math.abs(m.in - rust - kant * 160 * .55) < 3, 'de inhoud volgt je vinger ' + m.in); await foto(p, `halfweg${app}${kant}`);
      await raak(p, 'touchend', 190 + kant * 160); for (let i = 0; i < 6; i++) { m = await maat(p); assert.equal(m.over, 0, 'breder na het loslaten'); await p.waitForTimeout(30); }
      assert.notEqual(await p.evaluate('scherm'), van); await p.waitForTimeout(350); assert.equal(await p.evaluate("document.querySelector('#scherm').className.includes('schui')"), false);
    }
    await p.evaluate("gaNaar('punten')"); await p.waitForTimeout(400); await raak(p, 'touchstart', 190); await raak(p, 'touchmove', 215); await raak(p, 'touchmove', 240); await raak(p, 'touchend', 240); await p.waitForTimeout(400);
    assert.equal(await p.evaluate('scherm'), 'punten'); assert.equal((await maat(p)).in, rust, 'terug op zijn plaats');
  }
  assert.deepEqual(x.fouten || [], []); await x.sluit();
});
test('laptop: rapport houdt zijn eigen titel en keuze in de pagina', async () => {
  const x = await open(b, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }), p = x.pg; await p.evaluate(`${RAPPORT}; gaNaar('punten'); vakNaar('rapport')`); await p.waitForTimeout(500); await foto(p, 'laptop');
  assert.equal(await p.locator('#titel').innerText(), 'Semester 1 tussentijds'); assert.equal(await p.locator('#scherm .lijstbalk button').count(), 2); assert.equal(await p.locator('.rapportseg').count(), 0); await x.sluit();
});
