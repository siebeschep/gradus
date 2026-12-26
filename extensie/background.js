importScripts('config.js', 'basis.js');
const opslag = chrome.storage.local;
const zet = async w => {
  const { voortgang = {} } = await opslag.get('voortgang');
  await opslag.set({ voortgang: { ...voortgang, ...w, tijd: Date.now() } });
};
const loopt = v => v?.bezig && Date.now() - v.tijd < 30000;

let opstarten = false; // twee aanvragen tegelijk starten maar één keer
async function start(volledig) {
  if (opstarten) return;
  opstarten = true;
  try { await ophalen(volledig); } finally { opstarten = false; }
}
async function ophalen(volledig) {
  const s = await opslag.get(['sleutel', 'basis', 'voortgang', 'klas', 'beschrijvingen', 'teksten', 'bijlagen', 'smscId', 'koppelNr', 'scores']);
  if (loopt(s.voortgang)) return;
  if (!s.sleutel) return zet({ bezig: false, fouten: ['Koppel de extensie eerst in Gradus (Profiel).'] });
  // Staat Smartschool open, dan kennen we het schooladres ook zonder dat het tabblad herladen werd.
  const tabs = (await chrome.tabs.query({ url: 'https://*.smartschool.be/*' })).filter(t => !t.url.startsWith('https://www.'));
  if (!s.basis && tabs.length) { s.basis = new URL(tabs[0].url).origin; await opslag.set({ basis: s.basis }); }
  if (!s.basis) return zet({ bezig: false, pct: 0, fouten: ['Open je Smartschool in Chrome, meld je aan en probeer opnieuw.'] });
  await opslag.set({ geprobeerd: Date.now() });
  await zet({ bezig: true, pct: 1, stap: 'Starten', fouten: [], mislukt: [] });
  const opdracht = { basis: s.basis, volledig, klas: s.klas || {}, beschrijvingen: s.beschrijvingen || {}, teksten: s.teksten || {}, bijlagen: s.bijlagen || {}, id: s.smscId || '', koppelNr: s.koppelNr || '', scores: s.scores };
  // Staat Smartschool open, dan via dat tabblad; anders onzichtbaar op de achtergrond.
  for (const tab of tabs.filter(t => t.url.startsWith(s.basis + '/'))) {
    try {
      // De pdf-lezer (groot) laden we enkel wanneer er rapporten opgehaald worden.
      if (volledig) {
        const [c] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => typeof pdfjsLib }).catch(() => [{}]);
        if (c?.result === 'undefined') await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['pdf.min.js', 'pdf.worker.min.js'] }).catch(() => {});
      }
      try { await chrome.tabs.sendMessage(tab.id, { type: 'haal', opdracht }); }
      catch (_) { // tabblad stond al open voor de extensie geladen werd
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['basis.js', 'lees.js', 'meer.js', 'rapport.js', 'haal.js', 'meld.js'] });
        await chrome.tabs.sendMessage(tab.id, { type: 'haal', opdracht });
      }
      return;
    } catch (_) { /* volgende */ }
  }
  try {
    if (!(await chrome.offscreen.hasDocument())) await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'], justification: 'Smartschool-pagina\'s lezen om ze in je eigen Gradus-account te zetten.' });
    await chrome.runtime.sendMessage({ type: 'haal-stil', opdracht });
  } catch (e) {
    await zet({ bezig: false, fouten: ['Ophalen kon niet starten: ' + e.message] });
  }
}

// Hoort dit nog bij deze koppeling en bij de leerling van toen? Bij de eerste keer onthouden we wie het is.
async function vanMij(b) {
  const { smscId, koppelNr } = await opslag.get(['smscId', 'koppelNr']);
  if (!b.wie || (b.koppelNr || '') !== (koppelNr || '')) return false;
  if (!smscId) await opslag.set({ smscId: b.wie });
  return !smscId || smscId === b.wie;
}
async function stuurDoor({ soort, items, alle, vanaf, ...b }) {
  const { sleutel } = await opslag.get('sleutel');
  if (!items.length || !sleutel || !await vanMij(b)) return;
  items = [...new Map(items.map(i => [i.id, i])).values()]; // dubbele weigert de database
  for (let i = 0; i < items.length; i += 400) {
    const laatste = i + 400 >= items.length;
    const r = await fetch(DB + '/rest/v1/rpc/gradus_sync', {
      method: 'POST', headers: { apikey: DB_SLEUTEL, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_sleutel: sleutel, p_soort: soort, p_items: items.slice(i, i + 400), p_alle: laatste ? alle ?? null : null, p_vanaf: vanaf ?? null })
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'fout ' + r.status);
  }
  // Wat er klaargezet kan worden voor je gsm: nieuwste eerst, enkel kleinere bestanden.
  const zetK = async (naam, l) => { const { kandidaten = {} } = await opslag.get('kandidaten'); await opslag.set({ kandidaten: { ...kandidaten, [naam]: l } }); };
  if (soort === 'bericht') await zetK('bericht', items.flatMap(i => (i.bron.bijlagen || []).filter(f => f.kb <= 10240).map(f => ({ id: 'msg:' + (/fileID=(\d+)/.exec(f.url)?.[1] || f.url), url: f.url, bericht: i.id, versie: '', datum: i.bron.datum || '' }))));
  if (soort === 'rapport') await zetK('rapport', items.filter(i => i.bron.link).map(i => ({ id: 'rap:' + i.id, url: i.bron.link, versie: i.bron.datum || '', datum: i.bron.datum || '' })));
  if (soort === 'bestand') await zetK('bestand', items.filter(i => i.bron.kb > 0 && i.bron.kb <= 5120).map(i => ({ id: i.id, url: i.bron.download || i.bron.url, versie: i.bron.datum || '', datum: i.bron.datum || '' })));
  // Onthouden wat niet opnieuw opgehaald moet worden.
  if (soort === 'punt') await opslag.set({ scores: items.filter(i => String(i.bron.score || '').trim()).length / items.length, klas: Object.fromEntries(items.filter(i => i.bron.klas?.length).map(i => [i.id, i.bron.klas])), beschrijvingen: Object.fromEntries(items.map(i => [i.id, i.bron.beschrijving || ''])) });
  if (soort === 'bericht') await opslag.set({ teksten: Object.fromEntries(items.filter(i => i.bron.tekst).map(i => [i.id, i.bron.tekst])), bijlagen: Object.fromEntries(items.filter(i => i.bron.bijlagen?.length).map(i => [i.id, i.bron.bijlagen])) });
}

const actueel = async b => (b.koppelNr || '') === ((await opslag.get('koppelNr')).koppelNr || '');
// Na elkaar verwerken, zodat "klaar" pas komt als alles doorgestuurd is.
let keten = Promise.resolve();
const straks = werk => (keten = keten.then(werk).catch(e => console.warn(e)));

chrome.runtime.onMessage.addListener((b, afzender, antwoord) => {
  if (afzender.id !== chrome.runtime.id) return;
  const vanApp = !afzender.tab || afzender.url?.startsWith(APP + '/') || afzender.url?.startsWith(chrome.runtime.getURL(''));
  if (b.type === 'haal-stap') straks(async () => await actueel(b) && zet({ bezig: true, pct: b.pct, stap: b.stap }));
  if (b.type === 'haal-data') straks(async () => {
    try { await stuurDoor(b); } catch (e) {
      const { voortgang } = await opslag.get('voortgang');
      await zet({ mislukt: [...(voortgang?.mislukt || []), 'Doorsturen: ' + e.message] });
    }
  });
  if (b.type === 'haal-klaar') straks(async () => {
    if (!await actueel(b)) return; // van een vorige koppeling
    const { voortgang } = await opslag.get('voortgang');
    let fouten = [...new Set([...b.fouten, ...(voortgang?.mislukt || [])])];
    // Smartschool niet open of niet aangemeld: geef één duidelijke melding in plaats van een rij technische fouten.
    if (fouten.some(f => /niet aangemeld|fout 40[13]|opnieuw aan/i.test(f))) fouten = ['Open eerst Smartschool in Chrome en meld je aan. Probeer daarna opnieuw.'];
    await zet({ bezig: false, pct: 100, stap: fouten.length ? 'Niet alles gelukt' : 'Alles bijgewerkt', fouten });
    if (!fouten.length) { await opslag.set({ opgehaald: Date.now(), ...(b.volledig ? { volledig: Date.now() } : {}) }); klaarzetten(true); }
  });
  if (b.type === 'bezocht' && /^https:\/\/(?!www\.)[a-z0-9-]+\.smartschool\.be$/.test(b.basis)) {
    // Eens we weten van wie de koppeling is, blijft ook het schooladres vast: een broer op een andere school verandert daar niets aan.
    opslag.get('smscId').then(({ smscId }) => smscId ? null : opslag.set({ basis: b.basis })).then(() => automatisch());
  }
  if (b.type === 'koppel' && vanApp && /^[0-9a-f]{64}$/.test(b.sleutel)) straks(async () => {
    // Een nieuwe koppeling begint met een schone lei: niets van wie hier vroeger aangemeld was.
    await opslag.remove(['smscId', 'klas', 'beschrijvingen', 'teksten', 'bijlagen', 'kandidaten', 'volledig', 'opgehaald', 'geprobeerd', 'voortgang', 'scores']);
    await opslag.set({ sleutel: b.sleutel, koppelNr: crypto.randomUUID() }); opstarten = false; antwoord(true); start(true);
  });
  if (b.type === 'nu' && vanApp) start(true);
  return b.type === 'koppel';
});

// Om de tien minuten, en twee keer per dag ook alle vakken en mappen.
async function automatisch() {
  const s = await opslag.get(['sleutel', 'basis', 'volledig', 'geprobeerd']);
  // Ook na een mislukte poging even wachten, niet bij elke Smartschool-pagina opnieuw.
  if (!s.sleutel || !s.basis || Date.now() - (s.geprobeerd || 0) < 9 * 60 * 1000) return;
  start(Date.now() - (s.volledig || 0) > 12 * 3600 * 1000);
}
const wekker = () => { chrome.alarms.create('gradus', { periodInMinutes: 10, delayInMinutes: 1 }); chrome.alarms.create('gradus-vraag', { periodInMinutes: 2, delayInMinutes: 1 }); };
chrome.runtime.onInstalled.addListener(wekker);
chrome.runtime.onStartup.addListener(wekker);
chrome.alarms.onAlarm.addListener(a => a.name === 'gradus-vraag' ? klaarzetten(false) : automatisch());

// ---------- bestanden van Smartschool ----------
// Enkel deze adressen, nooit iets anders van Smartschool.
const MAG = u => { try { const x = new URL(u); return x.protocol === 'https:' && /^(?!www\.)[a-z0-9-]+\.smartschool\.be$/.test(x.hostname) && (/^\/Documents\/Download\//i.test(x.pathname) || /^\/skore\/api\/.+\/(go-download|stream\/printout)$/.test(x.pathname) || x.pathname === '/' && x.searchParams.get('module') === 'Messages' && x.searchParams.get('file') === 'download'); } catch (_) { return false; } };
async function haalBestand(url, bericht) {
  if (!MAG(url)) throw new Error('adres');
  const { basis } = await opslag.get('basis'); if (basis && new URL(url).origin !== basis) throw new Error('adres');
  const vraag = async u => { const r = await fetch(u, { credentials: 'include' }); if (r.redirected && /\/(login|2fa|account-verification)/i.test(new URL(r.url).pathname)) throw new Error('aanmelden'); if (r.status === 401) throw new Error('aanmelden'); if (r.status === 403 || r.status === 404 || r.status === 410) throw new Error('weg'); if (!r.ok) throw new Error('fout ' + r.status); return r; };
  try { return await vraag(url); } catch (e) {
    // Een bijlage komt soms van een andere server van Smartschool. Lukt dat niet, dan langs de weg die Smartschool voor zijn eigen voorbeeld gebruikt.
    if (!bericht || !/^\d+$/.test(bericht) || !/module=Messages/.test(url) || e.message === 'aanmelden') throw e;
    const x = new URL(url); return vraag(`${x.origin}/?module=Messages&file=download&function=lightbox&msgID=${bericht}&fileID=${encodeURIComponent(x.searchParams.get('fileID'))}&boxType=inbox&target=0`);
  }
}
const b64 = u => { let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(t); };
chrome.runtime.onConnect.addListener(p => {
  if (p.name !== 'bestand') return;
  if (p.sender?.id !== chrome.runtime.id || !p.sender.url?.startsWith(APP + '/')) return p.disconnect();
  let weg = false; p.onDisconnect.addListener(() => { weg = true; });
  p.onMessage.addListener(async v => {
    try {
      const r = await haalBestand(v.url, v.bericht), n = +r.headers.get('content-length') || 0, l = r.body.getReader(), STUK = 3 * 1024 * 1024; let rest = new Uint8Array(0), af = 0;
      p.postMessage({ deel: 0 });
      for (;;) {
        const { done, value } = await l.read(); if (weg) return l.cancel();
        if (value) { const s = new Uint8Array(rest.length + value.length); s.set(rest); s.set(value, rest.length); rest = s; af += value.length; if (af > 400 * 1024 * 1024) throw new Error('te groot'); }
        while (rest.length >= STUK) { p.postMessage({ stuk: b64(rest.subarray(0, STUK)), deel: n ? Math.min(.99, af / n) : 0 }); rest = rest.slice(STUK); }
        if (done) { p.postMessage({ stuk: b64(rest), klaar: true }); return; }
      }
    } catch (e) { if (!weg) try { p.postMessage({ fout: /failed to fetch/i.test(e.message) ? 'netwerk' : e.message }); } catch (_) {} }
  });
});

// Klaarzetten voor je gsm: eerst wat je zelf vroeg, en na het ophalen ook de nieuwste kleinere bestanden (25 per keer).
let zetBezig = false;
async function klaarzetten(alles) {
  if (zetBezig) return; zetBezig = true;
  try {
    const { sleutel, basis, smscId, kandidaten = {} } = await opslag.get(['sleutel', 'basis', 'smscId', 'kandidaten']); if (!sleutel || !basis || !smscId) return;
    const r = await fetch(DB + '/rest/v1/rpc/school_vragen', { method: 'POST', headers: { apikey: DB_SLEUTEL, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_sleutel: sleutel, p_alles: !!alles }) }); if (!r.ok) return;
    const { vragen, heeft, gebruikt } = await r.json(), kan = [...(kandidaten.rapport || []), ...(kandidaten.bericht || []), ...(kandidaten.bestand || []).toSorted((a, b) => String(b.datum).localeCompare(String(a.datum)))];
    const doe = [...vragen.map(v => ({ ...kan.find(k => k.id === v.id), ...v, vraag: true })), ...(alles && gebruikt < 148 * 1048576 ? kan.filter(k => heeft?.[k.id] !== (k.versie || '') && !vragen.some(v => v.id === k.id)).slice(0, 25) : [])];
    if (!doe.length || await wieAangemeld(basis) !== smscId) return; // iemand anders aangemeld: niets klaarzetten
    for (const f of doe) { const u = await zetEen(sleutel, f); if (u === 'aanmelden' || u === 'vol' && !f.vraag) break; }
  } catch (e) { console.warn('Gradus klaarzetten', e); } finally { zetBezig = false; }
}
async function zetEen(sleutel, f) {
  const api = async w => { const r = await fetch(DB + '/functions/v1/schoolbestand', { method: 'POST', headers: { apikey: DB_SLEUTEL, 'Content-Type': 'application/json' }, body: JSON.stringify({ sleutel, id: f.id, versie: f.versie || '', ...w }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.fout || 'fout ' + r.status); return j; };
  try {
    const r = await haalBestand(f.url, f.bericht), n = +r.headers.get('content-length') || 0; if (n > 26214400) { r.body?.cancel(); throw new Error('te groot'); }
    const b = await r.blob(); if (!b.size) throw new Error('leeg'); if (b.size > 26214400) throw new Error('te groot');
    const { url } = await api({ actie: 'start', grootte: b.size });
    const o = await fetch(url, { method: 'PUT', headers: { apikey: DB_SLEUTEL, 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: b }); if (!o.ok) throw new Error('opslag ' + o.status);
    await api({ actie: 'klaar' });
  } catch (e) {
    // Enkel onthouden wat zeker niet lukt; de rest probeert de extensie later opnieuw.
    if (['te groot', 'leeg', 'weg', 'adres'].includes(e.message)) await api({ actie: 'mislukt', fout: e.message }).catch(() => {});
    return e.message;
  }
}
