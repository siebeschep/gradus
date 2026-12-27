// 19: alles wat je kan aanklikken reageert op aanwijzen en indrukken, met leesbare tekst.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b; before(async () => { N = await bouw(); b = await browser(); }); after(async () => { await b.close(); await N.stop(); });
const foto = (p, n) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}/re_${n}.png` });
const S = [['vandaag', "gaNaar('vandaag')"], ['week', "gaNaar('agenda');agBeeld='week';teken()"], ['maand', "agBeeld='maand';teken()"], ['lijst', "agBeeld='lijst';teken()"], ['planner', "agBeeld='planner';teken()"], ['punten', "gaNaar('punten')"], ['grafiek', "vakNaar('grafiek')"], ['tabel', "vakNaar('tabel')"], ['watals', "vakNaar('watals')"], ['bestanden', "vakNaar('bestanden')"], ['samen', "vakNaar('punten');gaNaar('berichten')"], ['focus', "gaNaar('focus')"], ['instellingen', "gaNaar('profiel')"], ['punt', "gaNaar('punten');bewerk('punt')"], ['toets', "$('venster').close();bewerk('agenda')"]];
// Zet elk onderdeel in de toestand "aangewezen" en meet: verandert het vlak, en blijft de tekst minstens 4,5 contrast hebben?
const meet = p => p.evaluate(() => {
  const mis = [], L = k => vlakLicht({ r: k[0], g: k[1], b: k[2] }), op = (o, k) => o.map((c, i) => c * (1 - k.a) + [k.r, k.g, k.b][i] * k.a), dicht = document.querySelector('dialog[open]') || document;
  for (const n0 of dicht.querySelectorAll(REAGEERT)) { const n = vlakVan(n0);
    if (!n.offsetWidth || n.matches(':disabled,[aria-disabled=true]') || n.closest('[inert]')) continue; const naam = n.tagName + '.' + n.className + ' ' + n.textContent.trim().slice(0, 24);
    reageert(n); const w = n.style.getPropertyValue('--wijs'), st = getComputedStyle(n); if (!w || !st.backgroundImage.includes('gradient') && !n.classList.contains('wijsvrij_')) mis.push('geen reactie: ' + naam); const wm = w.match(/[\d.]+/g).map(Number), over = { r: wm[0] / 255, g: wm[1] / 255, b: wm[2] / 255, a: wm[3] ?? 1 };
    const tw = document.createTreeWalker(n, 4); let t; while (t = tw.nextNode()) { const h = t.parentElement; if (!t.data.trim() || !h.offsetWidth || getComputedStyle(h).visibility === 'hidden') continue; const pad = []; for (let q = h; q; q = q.parentElement) pad.unshift(q); let v = [1, 1, 1], fl = false; for (const q of pad) { v = op(v, vlakKleur(q)); if (q === n) v = op(v, over); if (parseFloat(getComputedStyle(q).opacity) < 1 || (q !== n && getComputedStyle(q).backgroundImage !== 'none')) fl = true; }
      if (fl || /true|page/.test(n.getAttribute('aria-pressed') + n.getAttribute('aria-current') + n.getAttribute('aria-selected')) && vlakKleur(n).a < .02) continue; // het vlak van een gekozen tab is een los blokje
      const s = getComputedStyle(h), m = s.color.match(/[\d.]+/g).map(Number), d = /^color/.test(s.color) ? 1 : 255, k = op(v, { r: m[0] / d, g: m[1] / d, b: m[2] / d, a: m[3] ?? 1 }), a = L(k), b_ = L(v), c = (Math.max(a, b_) + .05) / (Math.min(a, b_) + .05); if (c < 4.5) mis.push(`contrast ${c.toFixed(2)}: ${naam} | ${t.data.trim().slice(0, 16)} ${s.color} ${v.map(x => Math.round(x * 255))}`); }
    laatLos(n);
  } return [...new Set(mis)];
});
for (const thema of ['licht', 'donker']) for (const w of [390, 1440]) test(`19: alles reageert en blijft leesbaar, ${thema}, ${w}`, async () => {
  const x = await open(b, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }), p = x.pg, mis = []; await p.setViewportSize({ width: w, height: 900 }); await p.evaluate(`inst.thema='${thema}';teken()`);
  for (const [n, js] of S) { await p.evaluate(js); await p.evaluate(`if (inst.thema !== '${thema}') { inst.thema = '${thema}'; teken(); }`); await p.waitForTimeout(550); for (const m of await meet(p)) mis.push(n + ': ' + m); }
  assert.deepEqual(mis, []); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('19: met de muis: aanwijzen, indrukken en loslaten, op elke breedte', async () => {
  const x = await open(b, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }), p = x.pg, st = s => p.locator(s).first().evaluate(n => (n = vlakVan(n), { k: [...n.classList].filter(c => /^(wijst|druk|wijsrij)_$/.test(c)).join(), w: n.style.getPropertyValue('--wijs'), s: getComputedStyle(n).scale })); await p.evaluate("gaNaar('vandaag')");
  for (const w of [390, 640, 768, 834, 1000, 1100, 1240, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(450); await p.mouse.move(2, 898); for (const s of ['.nupaneel', '#main .deelknop', '.rijtekst']) { if (!await p.locator(s).count()) continue; await p.locator(s).first().hover(); const a = await st(s), rij = s === '.rijtekst'; assert.equal(await p.locator(s).first().evaluate(n => { n = vlakVan(n); const h = n.offsetHeight + '/' + n.offsetWidth + '/' + document.documentElement.scrollWidth, c = n.className; n.classList.remove('wijst_', 'wijsrij_', 'wijsvrij_', 'wijsplek_'); const g = n.offsetHeight + '/' + n.offsetWidth + '/' + document.documentElement.scrollWidth; n.className = c; return h === g; }), true, 'de maat verandert niet'); assert.match(a.k, /wijst_/, w + s); assert.equal(/wijsrij_/.test(a.k), rij, w + s); if (w === 1440 || w === 390) await foto(p, w + s.replace(/\W/g, '')); await p.mouse.down(); await p.waitForTimeout(250); assert.equal((await st(s)).s, rij ? 'none' : '0.97', w + s); await p.mouse.move(2, 898); await p.mouse.up(); await p.waitForTimeout(200); assert.equal((await st(s)).k, '', w + s); } }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
test('19: met de vinger: enkel bij indrukken, en een uitgeschakelde knop doet niets', async () => {
  const x = await open(b, N, { pad: '/nieuw/?voorbeeld' }), p = x.pg; await p.evaluate("gaNaar('vandaag')"); await p.waitForTimeout(400); const doe = (s, t, soort) => p.evaluate(([s, t, soort]) => { const n = document.querySelector(s); n.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: soort, button: 0 })); return vlakVan(n).className; }, [s, t, soort]);
  assert.doesNotMatch(await doe('.rijtekst', 'pointerover', 'touch'), /wijst_/); assert.match(await doe('.rijtekst', 'pointerdown', 'touch'), /wijst_.*druk_|wijsrij_/); assert.doesNotMatch(await doe('.rijtekst', 'pointercancel', 'touch'), /wijst_|druk_/);
  await p.evaluate("document.querySelector('#scherm .deelknop').disabled = true"); assert.doesNotMatch(await doe('#scherm .deelknop', 'pointerdown', 'touch'), /wijst_/); await p.waitForTimeout(300); assert.equal(await p.evaluate("getComputedStyle(document.querySelector('#scherm .deelknop')).opacity"), '0.4'); assert.deepEqual(x.fouten, []); await x.sluit();
});
test('19: met de muis is er nooit vertraging: het nieuwe vlak staat er meteen, het oude is meteen weg', async () => {
  const x = await open(b, N, { toestel: { ...LAPTOP, viewport: { width: 1440, height: 900 } }, pad: '/nieuw/?voorbeeld' }), p = x.pg;
  for (const [js, s] of [["gaNaar('berichten')", '.gesprek'], ["gaNaar('vandaag')", '.taakrij .rijtekst'], ["gaNaar('punten')", '.vakrij_'], ["gaNaar('profiel')", '.zijkeus.izij']]) {
    await p.evaluate(js); await p.waitForTimeout(900); const l = p.locator(s); await l.nth(0).hover(); await p.waitForTimeout(250);
    // in hetzelfde ogenblik gemeten als de muis overgaat, zonder te wachten
    const r = await p.evaluate(s => { const [a, c] = document.querySelectorAll(s); c.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); const kl = n => { n = vlakVan(n); const w = n.classList.contains('wijsvrij_') ? getComputedStyle(n, '::before').backgroundColor : getComputedStyle(n).getPropertyValue('--wijs'); return { w, vol: n.style.getPropertyValue('--wijs').replace(/\s/g, '') }; }; return { a: vlakVan(a).className, c: kl(c), n: document.querySelectorAll('.wijst_,.los_').length }; }, s);
    assert.equal(r.n, 1, s + ' er is maar één vlak'); assert.doesNotMatch(r.a, /wijst_|los_|wijsvrij_/, s); const d = r.c.w.match(/[\d.]+/g).map(Number); assert.ok(d.length === 4 && Math.abs(d[3] - +/\/([\d.]+)/.exec(r.c.vol)[1]) < .005, s + ' meteen op volle kleur ' + JSON.stringify(r.c)); await p.mouse.move(2, 898); await p.waitForTimeout(100);
  }
  assert.deepEqual(x.fouten, []); await x.sluit();
});
