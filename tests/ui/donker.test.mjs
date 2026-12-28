// 37: in het donker zijn de vier koppen 15% donkerder, met dezelfde zwarte tekst. Wat erin ligt is donker met lichte tekst. Het lichte thema en de kleuren van de vakken blijven zoals ze waren.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, LAPTOP } from '../hulp/scherm.mjs';
let N, b; before(async () => { N = await bouw(); b = await browser(); }); after(async () => { await b.close(); await N.stop(); });
const LICHT = { vandaag: 'rgb(255, 198, 41)', agenda: 'rgb(143, 211, 255)', punten: 'rgb(91, 224, 138)', berichten: 'rgb(255, 158, 138)' }, DONKER = { vandaag: 'rgb(217, 168, 35)', agenda: 'rgb(122, 179, 217)', punten: 'rgb(77, 190, 117)', berichten: 'rgb(217, 134, 117)' };
// elke tekst in een kop of formulierkop: contrast met het vlak dat er echt achter ligt
const meet = wortel => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgba = k => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = k; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [...d]; };
  const L = ([r, g, b]) => { const f = [r, g, b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, uit = [], plek = rgba(getComputedStyle(document.querySelector('#kopwas')).backgroundColor);
  for (const n of document.querySelectorAll(wortel + ' *')) {
    if (!n.offsetWidth || ![...n.childNodes].some(x => x.nodeType === 3 && x.data.trim()) || n.closest('i,.vt,.sr,:disabled')) continue;
    let p = n, v = null; for (; p && !v; p = p.parentElement) { const k = getComputedStyle(p); if (p.matches('.nfkop,#kop') || +k.opacity < 1) break; const a = rgba(k.backgroundColor); if (a[3] === 255) v = a; }
    if (n.matches('.nftabs [aria-pressed=true] *')) v = rgba(getComputedStyle(document.querySelector('.nfschuif')).backgroundColor);
    if (n.matches('#kop .met-balk [aria-pressed=true]')) v = rgba(getComputedStyle(n.closest('.met-balk').querySelector('.schuifbalk')).backgroundColor);
    v ||= n.closest('.nfkop') ? rgba(getComputedStyle(n.closest('.nfkop')).backgroundColor) : plek; const a = L(v), t = L(rgba(getComputedStyle(n).color)), r = (Math.max(a, t) + .05) / (Math.min(a, t) + .05); if (r < 4.5) uit.push(n.textContent.trim().slice(0, 20) + ' ' + r.toFixed(2));
  } return uit;
};
for (const w of [390, 1440]) for (const soort of ['zelf gekozen', 'volgt het toestel', 'licht']) test(`37: koppen en kaarten, ${soort}, ${w}`, async () => {
  const x = await open(b, N, { toestel: { ...LAPTOP, viewport: { width: w, height: 844 }, colorScheme: soort === 'volgt het toestel' ? 'dark' : 'light' }, pad: '/nieuw/?voorbeeld' }), p = x.pg, donker = soort !== 'licht'; await p.waitForTimeout(700);
  await p.evaluate(`inst.thema='${{ 'zelf gekozen': 'donker', licht: 'licht' }[soort] || 'auto'}';zetThema(inst.thema);teken()`); await p.waitForTimeout(300);
  for (const s of ['vandaag', 'agenda', 'punten', 'berichten']) {
    await p.evaluate(`gaNaar('${s}')`); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#kopwas')).backgroundColor), (donker ? DONKER : LICHT)[s], s);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#titel')).color), 'rgb(22, 24, 29)', s); assert.deepEqual(await p.evaluate(meet, '#kop'), [], s);
    const wit = await p.evaluate(() => [...document.querySelectorAll('#kop :is(.nupaneel,.rondknop:not(#avatar),.seg,.dagkies:not(.aan),.bladeren)')].filter(n => n.offsetWidth).map(n => [n.id || n.className, getComputedStyle(n).backgroundColor])); assert.ok(wit.length, s);
    for (const [n, k] of wit) if (donker) assert.equal(k, 'rgb(27, 31, 41)', s + ' ' + n); else assert.notEqual(k, 'rgb(27, 31, 41)', s + ' ' + n);
  }
  await p.evaluate("toevoegen('taak')"); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.nfkop')).backgroundColor), (donker ? DONKER : LICHT).agenda); assert.deepEqual(await p.evaluate(meet, '.nfkop'), []);
  if (w === 390) assert.equal(await p.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = document.querySelector('meta[name=theme-color]').content; return c.fillStyle; }), donker ? '#7ab3d9' : '#8fd3ff', 'balk bij de klok');
  assert.deepEqual(x.fouten.filter(f => !/dataset/.test(f)), []); await x.sluit();
});
// In een vakantie heeft de balk geen vakkleur. De vulling moet ook dan goed te zien zijn.
for (const thema of ['donker', 'licht', 'auto']) test('37: de balk van de vakantie is te zien, ' + thema, async () => {
  const sch = (await N.sql("select id from scholen where afkorting='KvRi'"))[0].id, id = await N.gebruiker(`vak${thema}@test.be`, { school: sch, naam: 'Ann', ...(thema === 'auto' ? {} : { thema }) }, { akkoord }), x = await open(b, N, { wie: id, tijd: '2026-12-28T12:00:00+01:00', toestel: { ...LAPTOP, viewport: { width: 390, height: 844 }, colorScheme: thema === 'auto' ? 'dark' : 'light' } }), p = x.pg; await p.clock.runFor(1500); await p.waitForTimeout(400);
  assert.match(await p.locator('.nupaneel').innerText(), /vakantie/i); const [vul, vlak, paneel] = await p.evaluate(() => ['.nubalk i', '.nubalk', '.nupaneel'].map(s => getComputedStyle(document.querySelector(s)).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number)));
  const L = k => { const f = k.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, v = (a, c) => (Math.max(L(a), L(c)) + .05) / (Math.min(L(a), L(c)) + .05); assert.ok(v(vul, vlak) >= 3 && v(vul, paneel) >= 3, JSON.stringify([vul, vlak, paneel])); assert.deepEqual(x.fouten, []); await x.sluit();
});
