// Een tik op een pushmelding (13).
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const S = 'https://siebeschep.github.io/gradus/';
async function tik(data, vensters) {
  const uit = [], luister = {}, self = { addEventListener: (n, f) => { luister[n] = f; }, skipWaiting() {}, registration: { scope: S }, clients: { matchAll: async () => vensters.map(v => ({ frameType: 'top-level', visibilityState: 'hidden', focused: false, ...v, postMessage: m => uit.push(['bericht', v.url, m]), focus: async () => uit.push(['vooraan', v.url]) })), openWindow: async u => uit.push(['nieuw', new URL(u, S + 'sw.js').href]) } };
  vm.runInNewContext(readFileSync('sw.js', 'utf8'), { self, URL, Date, String, Number, encodeURIComponent }); let w; luister.notificationclick({ notification: { close() {}, data }, waitUntil: p => { w = p; } }); await w; return JSON.parse(JSON.stringify(uit));
}
test('13: niets open: nieuw/ op het juiste scherm', async () => assert.deepEqual(await tik({ scherm: 'punten', id: 7 }, []), [['nieuw', S + 'nieuw/?scherm=punten&melding=7']]));
test('13: een open venster gaat voor, het zichtbare eerst', async () => { const u = await tik({ scherm: 'groepen', id: 1 }, [{ url: S + 'privacy.html' }, { url: S + 'nieuw/' }, { url: S + 'nieuw/?x=1', visibilityState: 'visible' }]); assert.deepEqual(u, [['bericht', S + 'nieuw/?x=1', { gradus: 'open', scherm: 'groepen', id: 1 }], ['vooraan', S + 'nieuw/?x=1']]); });
test('13: de beheerapp, een bekeken leerling, een demo of een ingebed venster telt niet als open app', async () => { for (const v of [{ url: S + 'beheer/' }, { url: S + 'nieuw/?bekijk=abc' }, { url: S + 'nieuw/?demo' }, { url: S + 'nieuw/', frameType: 'nested' }, { url: S }]) assert.equal((await tik({ scherm: 'vandaag', id: 2 }, [v]))[0][0], 'nieuw', v.url); });
test('13: beheermeldingen gaan naar beheer/', async () => { assert.deepEqual(await tik({ scherm: 'admin:scholen', id: 3 }, [{ url: S + 'nieuw/' }]), [['nieuw', S + 'beheer/?scherm=admin%3Ascholen&melding=3']]); assert.equal((await tik({ scherm: 'admin:scholen', id: 3 }, [{ url: S + 'nieuw/' }, { url: S + 'beheer/' }]))[0][1], S + 'beheer/'); });
test('13: een vreemd scherm breekt niets', async () => assert.deepEqual(await tik(null, []), [['nieuw', S + 'nieuw/?scherm=vandaag&melding=0']]));
