// De balk met de klok op iPhone: iOS leest de kleur van #bovenrand. Die moet altijd zijn wat je echt bovenaan ziet, en vóór een open venster liggen.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { bouw } from '../hulp/nep.mjs'; import { browser, open, akkoord, GSM } from '../hulp/scherm.mjs';
let N, b, id; before(async () => { N = await bouw(); b = await browser(); id = await N.gebruiker('klok@test.be', { naam: 'Klok', school: (await N.sql('select id from scholen limit 1'))[0].id }, { akkoord, beheerder: true }); }); after(async () => { await b.close(); await N.stop(); });
async function klopt(p, waar) {
  await p.waitForTimeout(900); const png = (await p.screenshot({ clip: { x: 0, y: 0, width: 60, height: 2 } })).toString('base64');
  const r = await p.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const echt = [...x.getImageData(4, 1, 1, 1).data].slice(0, 3), n = document.querySelector('#bovenrand');
    x.fillStyle = document.querySelector('meta[name=theme-color]').content; x.fillRect(0, 0, 1, 1); const meta = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); x.fillStyle = getComputedStyle(n).backgroundColor; x.fillRect(0, 0, 1, 1); const rand = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3), q = n.getBoundingClientRect();
    return { echt, meta, rand, n: document.querySelectorAll('#bovenrand').length, plaats: [q.left, q.top, q.width], voor: n.matches(':popover-open'), venster: !!document.querySelector('dialog:modal:not(.focusvol),.ksblad') }; }, png);
  const ver = (a, c) => Math.max(...a.map((v, i) => Math.abs(v - c[i]))); assert.ok(ver(r.echt, r.rand) <= 3, `${waar}: je ziet ${r.echt}, iOS krijgt ${r.rand}`); assert.ok(ver(r.echt, r.meta) <= 3, waar + ' (meta)'); assert.equal(r.n, 1); assert.deepEqual(r.plaats, [0, 0, GSM.viewport.width], waar); assert.equal(r.voor, r.venster, waar + ': ligt het strookje voor het venster?');
}
for (const colorScheme of ['light', 'dark']) {
  test('Gradus: de klokbalk volgt alles wat bovenaan ligt, ' + colorScheme, async () => {
    const x = await open(b, N, { wie: id, toestel: { ...GSM, colorScheme } }), p = x.pg; await p.evaluate("document.documentElement.classList.add('app-strook')");
    for (const s of ['vandaag', 'agenda', 'punten', 'groepen', 'profiel']) { await p.evaluate(s => gaNaar(s), s); await klopt(p, s); }
    await p.evaluate("gaNaar('agenda')"); await p.locator('.plusrond').click(); await klopt(p, 'plusmenu'); await p.locator('.pluskeus', { hasText: 'Taak' }).click(); await klopt(p, 'formulier'); await p.evaluate("document.querySelector('dialog[open]').close()"); await klopt(p, 'formulier dicht');
    await p.evaluate("void bevestig('Zeker?', 'Ja')"); await klopt(p, 'bevestigen'); await p.keyboard.press('Escape'); await klopt(p, 'bevestigen dicht');
    await p.evaluate("toonDocument({ naam: 'a.txt', titel: 'A', sub: 'b', src: async () => 'data:text/plain,hallo' })"); await klopt(p, 'document'); await p.getByRole('button', { name: 'Sluiten' }).click(); await klopt(p, 'document dicht');
    await p.evaluate("toonFoto([{ id: 'f', naam: 'f.gif', sub: '', src: async () => 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', acties: () => [] }], 'f')"); await klopt(p, 'foto'); await p.getByRole('button', { name: 'Sluiten' }).click(); await klopt(p, 'foto dicht');
    await p.evaluate("vraagBlad({ titel: 'T', tekst: 'x', klein: 'y', ja: 'Ja', doe() {} })"); await klopt(p, 'vraag'); await p.getByRole('button', { name: 'Later' }).click(); await klopt(p, 'vraag dicht'); assert.deepEqual(x.fouten, []); await x.sluit();
  });
  test('Beheer: de klokbalk volgt alles wat bovenaan ligt, ' + colorScheme, async () => {
    const x = await open(b, N, { wie: id, toestel: { ...GSM, colorScheme }, pad: '/beheer/' }), p = x.pg;
    for (const s of ['doen', 'mensen', 'scholen', 'gradus', 'systeem']) { await p.evaluate(s => ga(s), s); await klopt(p, s); }
    await p.locator('#plus').click(); await klopt(p, 'plusmenu'); await p.locator('.pluskeus', { hasText: 'Semester' }).click(); await klopt(p, 'venster'); await p.keyboard.press('Escape'); await klopt(p, 'venster dicht'); assert.deepEqual(x.fouten, []); await x.sluit();
  });
}
