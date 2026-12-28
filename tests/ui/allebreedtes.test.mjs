// 15 en 16 samen: elk scherm op elke breedte. Niets te breed, niets over elkaar, geen letters onder elkaar, en taken, toetsen en namen vallen niet weg achter puntjes.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, LAPTOP } from '../hulp/scherm.mjs';
let N, b; before(async () => { N = await bouw(); b = await browser(); }); after(async () => { await b.close(); await N.stop(); });
const S = { vandaag: "gaNaar('vandaag')", week: "agBeeld='week';gaNaar('agenda')", maand: "agBeeld='maand';gaNaar('agenda')", tedoen: "agBeeld='lijst';gaNaar('agenda')", planner: "agBeeld='planner';gaNaar('agenda')", punten: "gaNaar('punten');vakNaar('punten')", tabel: "vakNaar('tabel')", watals: "vakNaar('watals')", grafiek: "vakNaar('grafiek')", bestanden: "vakNaar('bestanden')", samen: "gaNaar('berichten')", focus: "gaNaar('focus')", boekentas: "gaNaar('profiel');instelOpen('boekentas')", spullen: "gaNaar('vandaag');tasVenster('Wiskunde')", profiel: "gaNaar('profiel')" };
const meet = () => {
  const uit = [], W = innerWidth, wie = n => ((n.closest('[class]')?.className || n.tagName) + '').slice(0, 26) + ' "' + n.textContent.trim().slice(0, 24) + '"', zie = n => { const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1 && n.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const schuift = n => { for (let q = n.parentElement; q; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowX) && q.scrollWidth > q.clientWidth + 1) return true; return false; };
  if (document.documentElement.scrollWidth > W) uit.push('pagina te breed: ' + document.documentElement.scrollWidth);
  const wortel = document.querySelector('dialog[open]') || document.querySelector('#app');
  for (const n of wortel.querySelectorAll('button,a,b,span,h2,h3,td,small,p')) { if (!zie(n) || n.closest('[aria-hidden=true],.sr,#vbalk')) continue; const r = n.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !schuift(n)) uit.push('buiten beeld: ' + wie(n));
    if (n.matches('.rijtekst *,.ftaak *,.gesprek b') && getComputedStyle(n).overflow === 'hidden' && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 2)) uit.push('afgekapt: ' + wie(n));
    if ([...n.childNodes].some(c => c.nodeType === 3 && c.data.trim().length > 3) && r.width < 24 && r.height > 50) uit.push('letters onder elkaar: ' + wie(n)); }
  const k = [...document.querySelectorAll('#titel,#kopsub,.kopknoppen>*,#koponder button,#scherm button')].filter(zie).filter(n => !n.closest('.lesgat')); if (!document.querySelector('dialog[open]')) for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { if (k[i].contains(k[j]) || k[j].contains(k[i])) continue; const a = k[i].getBoundingClientRect(), c = k[j].getBoundingClientRect(); if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 3 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 3) uit.push('over elkaar: ' + wie(k[i]) + ' en ' + wie(k[j])); }
  return [...new Set(uit)];
};
for (const breed of [[320, 360, 390, 480], [640, 768, 834, 960], [1000, 1100, 1239, 1240], [1366, 1440, 1920, 2560]]) test(`15 en 16: elk scherm past, ${breed.join(', ')} px`, async () => {
  const x = await open(b, N, { toestel: LAPTOP, pad: '/nieuw/?voorbeeld' }), p = x.pg, fout = {};
  for (const w of breed) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(300); for (const [n, js] of Object.entries(S)) { await p.evaluate(js); await p.waitForTimeout(n === 'grafiek' ? 700 : 450); const m = await p.evaluate(meet); if (m.length) { fout[w + ' ' + n] = m.slice(0, 6); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/breed_${w}_${n}.png` }); } await p.evaluate("document.querySelector('dialog[open]')?.close()"); } }
  assert.deepEqual(fout, {}); assert.deepEqual(x.fouten, []); await x.sluit();
});
