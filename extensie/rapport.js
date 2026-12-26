// Rapport-pdf van Smartschool (Skore) omzetten naar cijfers en commentaar.
// Pure functie: krijgt de tekstblokjes met positie per pagina, geeft het rapport terug.
function leesRapportItems(paginas) {
  const rij = [];
  paginas.forEach((items, p) => items.forEach(i => { if (i.str.trim() && i.y > 45) rij.push({ p, x: i.x, y: i.y, s: i.str.trim() }); }));
  rij.sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x);
  const eerste = rij.filter(i => i.p === 0);
  const uit = { titel: '', naam: '', klas: '', schooljaar: '', kolommen: [], vakken: [], titularis: '', klassenraad: '', afwezig: [] };
  // Kop: vier regels onder elkaar vóór de kolomkoppen.
  const kop = eerste.filter(i => i.x > 150 && i.x < 260 && i.y > 650).map(i => i.s);
  [uit.titel, uit.naam, uit.klas, uit.schooljaar] = kop;
  // Kolommen (DW, PW, %): posities van de koppen.
  const kolommen = eerste.filter(i => /^(DW|PW|%|[A-Z]{1,3}\d?)$/.test(i.s) && i.x > 200 && i.y > 600 && i.y < 700).map(i => ({ naam: i.s, x: i.x }));
  uit.kolommen = kolommen.map(k => k.naam);
  const kolomVan = x => { let b = null; for (const k of kolommen) if (Math.abs(k.x - x) < 22 && (!b || Math.abs(k.x - x) < Math.abs(b.x - x))) b = k; return b; };
  const KOP = { Vakken: 'vakken', Vakcommentaar: 'vak', Titulariscommentaar: 'titularis', Klassenraadcommentaar: 'klassenraad', Afwezigheden: 'afwezig' };
  let deel = '', koppen = {};
  const regels = { vakken: [], vak: [], titularis: [], klassenraad: [], afwezig: [] };
  for (const i of rij) {
    if (i.x < 100 && KOP[i.s]) { deel = KOP[i.s]; continue; }
    if (i.x < 100 && /^Waarschuwing/.test(i.s)) { deel = ''; continue; }
    if (deel && regels[deel]) regels[deel].push(i);
  }
  // Vakken met cijfers: namen links (soms over twee regels), cijfers in de kolommen.
  const namen = [];
  for (const i of regels.vakken.filter(i => i.x < 150)) {
    const vorige = namen[namen.length - 1];
    if (vorige && vorige.p === i.p && vorige.laatsteY - i.y < 16) { vorige.naam += ' ' + i.s; vorige.laatsteY = i.y; }
    else namen.push({ p: i.p, naam: i.s, y: i.y, laatsteY: i.y });
  }
  const getal = s => { const n = parseFloat(s.replace(',', '.')); return isNaN(n) ? null : n; };
  for (const n of namen) {
    const v = { naam: n.naam, opmerking: '' };
    kolommen.forEach(k => { v[k.naam] = null; });
    for (const i of regels.vakken) {
      if (i.p !== n.p || i.x < 150 || i.y > n.y + 8 || i.y < n.laatsteY - 8) continue;
      const k = kolomVan(i.x);
      if (k) v[k.naam] = getal(i.s);
    }
    uit.vakken.push({ naam: v.naam, dw: v.DW ?? null, pw: v.PW ?? null, pct: v['%'] ?? null, opmerking: '' });
  }
  // Vakcommentaar: vaknaam links, tekst rechts tot de volgende vaknaam.
  const tekstBlok = lijst => {
    let uitTekst = '', vorigeY = null, vorigeP = null;
    for (const i of lijst) {
      if (vorigeP === i.p && vorigeY !== null) uitTekst += vorigeY - i.y > 16 ? '\n' : ' ';
      else if (vorigeP !== null) uitTekst += ' ';
      uitTekst += i.s; vorigeY = i.y; vorigeP = i.p;
    }
    return uitTekst.trim();
  };
  const blokken = [];
  for (const i of regels.vak) {
    if (i.x < 150) blokken.push({ naam: i.s, regels: [] });
    else if (blokken.length) blokken[blokken.length - 1].regels.push(i);
  }
  for (const b of blokken) {
    const v = uit.vakken.find(v => v.naam === b.naam);
    const tekst = tekstBlok(b.regels);
    if (v) v.opmerking = tekst; else uit.vakken.push({ naam: b.naam, dw: null, pw: null, pct: null, opmerking: tekst });
  }
  uit.titularis = tekstBlok(regels.titularis);
  uit.klassenraad = tekstBlok(regels.klassenraad);
  for (const i of regels.afwezig) {
    const m = /^(.+?):\s*(\d+)$/.exec(i.s);
    if (m) uit.afwezig.push({ naam: m[1], aantal: +m[2] });
  }
  return uit;
}
// Leest de pdf met pdf.js (staat al geladen als globalThis.pdfjsLib).
async function leesRapportPdf(bytes) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
  const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false, disableFontFace: true }).promise;
  const paginas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    paginas.push(tc.items.map(i => ({ x: Math.round(i.transform[4]), y: Math.round(i.transform[5]), str: i.str })));
  }
  return leesRapportItems(paginas);
}
// Alle rapporten uit Skore ophalen (lijst, pdf, uitlezen). Draait met jouw eigen Smartschool-aanmelding.
async function leesRapporten() {
  const uit = { items: [], fouten: [] };
  let lijst;
  try {
    const r = await ssFetch('/results/api/v1/reports/', { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('fout ' + r.status);
    lijst = await r.json();
    if (!Array.isArray(lijst)) throw new Error('onverwacht antwoord');
  } catch (e) { uit.fouten.push('Rapporten: ' + e.message); return uit; }
  if (typeof pdfjsLib === 'undefined') { uit.fouten.push('Rapporten: pdf-lezer niet geladen'); return uit; }
  for (const rp of lijst) {
    try {
      const j = await (await ssFetch(rp.downloadUrl, { headers: { Accept: 'application/json' } })).json();
      const b = await fetch(j.url);
      if (!b.ok) throw new Error('pdf fout ' + b.status);
      const inhoud = await leesRapportPdf(new Uint8Array(await b.arrayBuffer()));
      if (!inhoud.vakken.length) { console.warn('Gradus: rapport niet leesbaar', rp.id); continue; }
      uit.items.push({ id: String(rp.id), bron: {
        ...inhoud, naam: rp.name || inhoud.titel, datum: rp.date, klas: rp.class?.name || inhoud.klas, schooljaar: rp.schoolyearLabel || inhoud.schooljaar,
        // De pdf zelf (werkt zolang je in Smartschool aangemeld bent).
        link: j.url || ''
      } });
    } catch (e) { uit.fouten.push('Rapport ' + (rp.name || rp.id) + ': ' + e.message); }
  }
  return uit;
}
if (typeof module !== 'undefined') module.exports = { leesRapportItems };
