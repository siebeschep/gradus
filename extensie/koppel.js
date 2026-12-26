// Op de Gradus-app: koppelen en de voortgang tonen.
const zeg = bericht => window.postMessage(bericht, location.origin);
const stand = async () => zeg({ gradus: 'extensie', versie: chrome.runtime.getManifest().version, voortgang: (await chrome.storage.local.get('voortgang')).voortgang });
// Een bestand van Smartschool openen in Gradus: het komt in stukjes binnen en gaat rechtstreeks naar de pagina. Er wordt niets bewaard.
function bestand({ nr, url, bericht }) {
  const stukken = []; let af = 0, klaar = false; const stop = fout => { if (klaar) return; klaar = true; zeg({ gradus: 'bestand', nr, fout }); };
  let p; try { p = chrome.runtime.connect({ name: 'bestand' }); } catch (_) { return stop('extensie'); }
  p.onDisconnect.addListener(() => stop('extensie'));
  p.onMessage.addListener(b => {
    if (b.fout) return stop(b.fout);
    if (b.stuk !== undefined) { const t = atob(b.stuk), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); stukken.push(u); af += u.length; }
    if (b.klaar) { const heel = new Uint8Array(af); let o = 0; for (const s of stukken) { heel.set(s, o); o += s.length; } klaar = true; window.postMessage({ gradus: 'bestand', nr, buffer: heel.buffer }, location.origin, [heel.buffer]); return p.disconnect(); }
    zeg({ gradus: 'bestand', nr, deel: b.deel ?? 0 });
  });
  p.postMessage({ url: String(url || ''), bericht: String(bericht || '') });
}
addEventListener('message', async e => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.gradus === 'ping') stand();
  if (e.data?.gradus === 'bestand-vraag') bestand(e.data);
  if (e.data?.gradus === 'haal') chrome.runtime.sendMessage({ type: 'nu' });
  if (e.data?.gradus === 'koppel') { await chrome.runtime.sendMessage({ type: 'koppel', sleutel: e.data.sleutel }); zeg({ gradus: 'gekoppeld' }); }
});
chrome.storage.onChanged.addListener(w => { if (w.voortgang) zeg({ gradus: 'voortgang', voortgang: w.voortgang.newValue }); });
stand();
