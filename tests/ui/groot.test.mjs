// 11: tekst van 200%, een gsm die plat ligt, en kunnen inzoomen. Op elk scherm: niets breder dan het scherm, en geen tekst die uit zijn vak valt of geknipt wordt.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { chromium } from 'playwright'; import { bouw } from '../hulp/nep.mjs'; import { open, GSM, LAPTOP } from '../hulp/scherm.mjs';
let N, gewoon, groot; const start = f => chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: f ? ['--blink-settings=defaultFontSize=' + f] : [] });
before(async () => { N = await bouw(); gewoon = await start(); groot = await start(32); }); after(async () => { await gewoon.close(); await groot.close(); await N.stop(); });
const LIG = { ...GSM, viewport: { width: 844, height: 390 } }, VOORBEELD = '/nieuw/?voorbeeld';
const i = p => `gaNaar('profiel');instelOpen('${p}')`, SCHERMEN = { vandaag: "gaNaar('vandaag')", dag: "gaNaar('agenda')", maand: "agBeeld='maand';teken()", lijst: "agBeeld='lijst';teken()", planner: "agBeeld='planner';teken()", punten: "agBeeld='week';gaNaar('punten')", vak: "openVak('Wiskunde')", grafiek: "detail=false;weergave='grafiek';teken()", tabel: "weergave='tabel';teken()", watals: "weergave='watals';teken()", bestanden: "gaNaar('bestanden')", samen: "gaNaar('groepen')", focus: "gaNaar('focus')", profiel: "gaNaar('profiel')", gegevens: i('gegevens'), kleuren: i('kleuren'), semesters: i('semesters'), berekening: i('berekening'), opvandaag: i('vandaag'), boekentas: i('boekentas'), meldingen: i('meldingen'), agendalink: i('agendalink'), linkaan: "document.querySelector('.alschakel').click()", smartschool: i('extensie'), examens: i('examens'), uitzicht: i('uitzicht'), account: i('account'), taak: "gaNaar('vandaag');bewerk('agenda',null,{soort:'taak'})" };
const fout = (p, breed) => p.evaluate(W => {
  const uit = [], naam = n => `${n.tagName.toLowerCase()}.${n.getAttribute('class') || ''} "${n.textContent.trim().slice(0, 26)}"`, d = document.querySelector('dialog[open]');
  if (innerWidth > W + 1) uit.push('pagina is ' + innerWidth + ' breed');
  for (const n of (d || document).querySelectorAll('*')) {
    if (![...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) || n.closest('svg,.sr,[aria-hidden=true],.nfklap:not(.open),.lijstbalk,.kiesbalk,.rondknop,#minititel')) continue;
    const s = getComputedStyle(n), g = document.createRange(); g.selectNodeContents(n); let r = g.getBoundingClientRect(); if (/hidden|clip/.test(s.overflowX) && (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none')) { const e = n.getBoundingClientRect(); r = { left: Math.max(r.left, e.left), top: Math.max(r.top, e.top), right: Math.min(r.right, e.right), bottom: Math.min(r.bottom, e.bottom), width: Math.min(r.width, e.width) }; } /* afgekort met puntjes telt niet als geknipt */ if (s.visibility === 'hidden' || +s.opacity < .1 || r.width < 2 || n.closest('.vandaagrij') && getComputedStyle(n.closest('.vandaagrij')).columnCount !== 'auto' && r.bottom > innerHeight) continue;
    if (r.right > W + 2 || r.left < -2) uit.push('buiten beeld: ' + naam(n));
    for (let o = n; o && o !== document.body && o !== d; o = o.parentElement) { const q = getComputedStyle(o), b = o.getBoundingClientRect(); if (/auto|scroll/.test(q.overflowY + q.overflowX) && o.scrollHeight + o.scrollWidth > o.clientHeight + o.clientWidth) break; if (q.overflowY !== 'visible' && (r.bottom > b.bottom + 4 || r.top < b.top - 4) || q.overflowX !== 'visible' && q.textOverflow !== 'ellipsis' && r.right > b.right + 4) { uit.push('geknipt: ' + naam(n)); break; } }
    const k = n.closest('button'); if (k && s.textOverflow !== 'ellipsis') { const b = k.getBoundingClientRect(); if (r.right > b.right + 3 || r.left < b.left - 3 || r.bottom > b.bottom + 4 || r.top < b.top - 4) uit.push('uit zijn knop: ' + naam(n)); }
  }
  // Naam en tijd (of punt) van een rij mogen niet over elkaar staan.
  for (const k of document.querySelectorAll('.pgblok,.lestegel,.dagtegelkop,.regelrij,.pgtoets')) { const d = [...k.querySelectorAll('b,.score,.tijden>b')].filter(n => n.offsetWidth && n.textContent.trim()).map(n => { const g = document.createRange(); g.selectNodeContents(n); return [n, g.getBoundingClientRect()]; }); for (const [a, r] of d) for (const [b, q] of d) if (a !== b && !a.contains(b) && !b.contains(a) && r.right > q.left + 2 && q.right > r.left + 2 && r.bottom > q.top + 4 && q.bottom > r.top + 4) uit.push('over elkaar: ' + naam(a) + ' en ' + naam(b)); }
  return [...new Set(uit)];
}, breed);
async function overal(b, toestel, map) {
  const x = await open(b, N, { toestel, pad: VOORBEELD }), p = x.pg, alles = {}; await p.waitForTimeout(400);
  for (const [k, c] of Object.entries(SCHERMEN)) { await p.evaluate(`(()=>{${c}})()`); await p.waitForTimeout(550); const f = await fout(p, toestel.viewport.width); if (f.length) alles[k] = f; if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/${map}_${k}.png` }); await p.evaluate(() => document.querySelector('dialog[open]')?.close()); }
  assert.deepEqual(alles, {}); assert.deepEqual(x.fouten, []); return x;
}
test('11: tekst op 200% op gsm', async () => { const x = await overal(groot, GSM, 'gsm200'); assert.equal(await x.pg.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize) >= 30), true); await x.sluit(); });
test('11: tekst op 200% op laptop', async () => { const x = await overal(groot, LAPTOP, 'laptop200'); await x.sluit(); });
test('11: een gsm die plat ligt werkt gewoon', async () => {
  const x = await overal(gewoon, LIG, 'liggend'), p = x.pg; await p.evaluate("gaNaar('vandaag')"); await p.waitForTimeout(400); assert.equal(await p.getByText('Draai je gsm rechtop').count(), 0);
  const menu = await p.locator('#menu').boundingBox(), kop = await p.locator('#kop').boundingBox(), inhoud = await p.locator('.vandaagrij').boundingBox(); assert.ok(menu.x < 1 && menu.width < 100 && kop.x >= menu.width - 1 && inhoud.x >= kop.x + kop.width - 1, JSON.stringify([menu, kop, inhoud]));
  await p.locator('#menu button', { hasText: 'Agenda' }).click(); await p.waitForTimeout(500); assert.ok([5, 6].includes(await p.locator('.lwkop').count()), 'maandag tot vrijdag, en zaterdag als er iets is'); assert.ok(await p.locator('.lwles').count() > 10);
  const was = await p.locator('#kopsub').innerText(); await p.getByRole('button', { name: 'Volgende week' }).click(); await p.waitForTimeout(500); assert.notEqual(await p.locator('#kopsub').innerText(), was);
  await p.getByRole('button', { name: 'Vorige week' }).click(); await p.waitForTimeout(500); await p.locator('.lwles').first().click(); await p.waitForTimeout(500); assert.ok(await p.locator('dialog[open]').isVisible()); await p.keyboard.press('Escape');
  // Rechtop zetten: weer de dag. En terug: weer de week.
  await p.waitForTimeout(400); await p.setViewportSize(GSM.viewport); await p.waitForTimeout(700); assert.ok(await p.locator('.dagstrip').isVisible()); assert.equal(await p.locator('.lweek').count(), 0); await p.setViewportSize(LIG.viewport); await p.waitForTimeout(700); assert.ok(await p.locator('.lweek').isVisible());
  // De + staat onderaan in het menu en zijn keuzes passen op het scherm.
  await p.evaluate("gaNaar('vandaag')"); await p.waitForTimeout(400); await p.locator('.plusrond').click(); await p.waitForTimeout(700); for (const k of await p.locator('.pluskeus').all()) { const r = await k.boundingBox(); assert.ok(r.y >= 0 && r.y + r.height <= 390 && r.x >= 0, JSON.stringify(r)); } await x.sluit();
});
test('11: inzoomen mag, en het manifest legt de richting niet vast', async () => {
  const x = await open(gewoon, N, { toestel: GSM, pad: VOORBEELD }), p = x.pg; assert.doesNotMatch(await p.locator('meta[name=viewport]').getAttribute('content'), /maximum-scale|user-scalable/);
  const { readFile } = await import('node:fs/promises'); assert.equal(JSON.parse(await readFile(new URL('../../nieuw/manifest.webmanifest', import.meta.url))).orientation, undefined);
  // Velden zijn minstens 16 px, anders zoomt een iPhone vanzelf in bij het typen.
  await p.evaluate("bewerk('agenda',null,{soort:'taak'})"); await p.waitForTimeout(500); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox],[type=range],[type=file],[type=hidden]),textarea,select')].filter(n => n.offsetWidth && parseFloat(getComputedStyle(n).fontSize) < 16).map(n => n.id || n.placeholder)), []); await x.sluit();
});
