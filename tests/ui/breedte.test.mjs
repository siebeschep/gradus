// 15 en verder: elke breedte van gsm tot laptop. Je maakt het venster smaller of breder, en alles past zich aan.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b, B200; before(async () => { N = await bouw(); b = await browser(); B200 = await browser(32); }); after(async () => { await b.close(); await B200.close(); await N.stop(); });
export const BREED = [390, 640, 768, 834, 1000, 1100, 1240, 1440]; const foto = (p, n) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}/br_${n}.png` });
const start = async (br, thema, scherm) => { const x = await open(br, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }); await x.pg.evaluate(`inst.thema='${thema}';gaNaar('${scherm}')`); await x.pg.waitForTimeout(500); return x; };
for (const [naam, groot, thema] of [['licht', 0, 'licht'], ['donker', 0, 'donker'], ['200%', 1, 'licht']]) test('15: Alle punten past op elke breedte, ' + naam, async () => {
  const x = await start(groot ? B200 : b, thema, 'punten'), p = x.pg; await p.evaluate("vakNaar('tabel')");
  for (const w of BREED) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(500); await foto(p, `punten_${naam.replace('%', '')}_${w}`);
    const m = await p.evaluate(() => { const t = document.querySelector('.punttabel'), r = [...document.querySelectorAll(t ? '.punttabel tbody tr' : '.puntlijst .puntrij')], v = t && [...t.querySelectorAll('thead th')].filter(n => n.offsetWidth).map(n => n.textContent.trim()); return { tabel: !!t, hoog: Math.max(...r.map(n => n.offsetHeight)), n: r.length, toets: t && t.querySelector('thead th:nth-child(3)').offsetWidth, soort: v && v.includes('Soort'), regel: t && getComputedStyle(t.querySelector('.tabsoort')).display !== 'none', breed: document.documentElement.scrollWidth, em: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, over: r.filter(n => [...n.querySelectorAll('b')].some(q => q.offsetWidth && q.getBoundingClientRect().right > innerWidth + 1)).length }; });
    const maat = w / (groot ? 2 : 1); assert.equal(m.tabel, maat >= 1000, `${w}: tabel of lijst`); assert.ok(m.breed <= w, `${w}: pagina is ${m.breed} breed`); assert.ok(m.n > 20 && !m.over, JSON.stringify(m)); if (!groot) assert.ok(m.hoog <= 80, `${w}: rij van ${m.hoog}`); if (m.tabel) { assert.ok(m.toets >= 180, `${w}: naam ${m.toets}`); assert.equal(m.soort, maat >= 1240); assert.equal(m.regel, maat < 1240); }
  }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
