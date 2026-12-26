// Wat doet een nieuw punt met je gemiddelde van dat vak? Met dezelfde berekening als de rest van de app (reken.js).
// Gebruikt door de app en door de meldingen op de server: zo zeggen ze altijd hetzelfde.
const PUNT_IMPORT = 6 * 36e5; // wat bij de eerste keer ophalen binnenkwam, staat op datum van de toets
// Alle punten op volgorde van binnenkomen.
function opAankomst(punten) {
  const t = p => Date.parse(p.toegevoegd) || 0, start = Math.min(...punten.map(t).filter(Boolean)) + PUNT_IMPORT, k = p => t(p) > start ? [1, t(p)] : [0, Date.parse(p.datum) || 0];
  return [...punten].map(p => [k(p), p]).sort(([a, p], [b, q]) => a[0] - b[0] || a[1] - b[1] || (p.id < q.id ? -1 : 1)).map(x => x[1]);
}
// punten: alles van dit schooljaar. nieuw: één punt, of een paar van hetzelfde vak die samen binnenkwamen.
// Geeft { soort: 'eerste' | 'anders' | 'gelijk' | 'formatief', van, naar }, of null als het punt geen cijfer is.
function puntEffect(punten, nieuw, aandeel, doel) {
  const tel = nieuw.filter(p => leesScore(p.score)); if (!tel.length) return null; if (tel.every(isFormatief)) return { soort: 'formatief' };
  const p0 = tel.find(p => !isFormatief(p)), sem = semesterVan(p0), vak = opAankomst(punten).filter(p => (p.vak || '') === (p0.vak || '')), rij = vak.filter(p => semesterVan(p) === sem), ids = new Set(nieuw.map(p => p.id));
  const laatst = rij.map(p => ids.has(p.id)).lastIndexOf(true); if (laatst < 0) return null; const na = rij.slice(0, laatst + 1), voor = na.filter(p => !ids.has(p.id)), totaal = l => vakTotaal(l, aandeel).totaal;
  const toon = x => String(rondVeilig(x, doel)).replace('.', ',') + '%', was = totaal(voor), is = totaal(na); if (is === null) return null;
  if (was === null) return { soort: 'eerste', naar: toon(is), jaar: vak.some(p => semesterVan(p) !== sem && !ids.has(p.id) && !isFormatief(p) && leesScore(p.score)) };
  return { soort: toon(was) === toon(is) ? 'gelijk' : 'anders', van: toon(was), naar: toon(is) };
}
// In woorden, altijd neutraal: ook als het zakt.
const effectZin = (e, vak) => !e ? '' : e.soort === 'formatief' ? 'Formatief, telt niet mee' : e.soort === 'eerste' ? `Je eerste punt voor ${vak}${e.jaar ? ' dit semester' : ''}` : e.soort === 'gelijk' ? `${vak} blijft ${e.naar}` : `${vak} gaat van ${e.van} naar ${e.naar}`;
// Wat er in de melding op je scherm mag staan. Dat kies je zelf bij Meldingen.
const PUNTMELD = { effect: 'Enkel het effect', punt: 'Enkel het punt', beide: 'Punt en effect', geen: 'Geen cijfers' };
function puntMeldTekst(keuze, nieuw, zin) {
  const wat = nieuw.filter(p => String(p.score || '').trim()).map(p => `${String(p.score).trim().slice(0, 60)}${p.titel ? ' voor ' + String(p.titel).trim().slice(0, 80) : ''}`), lijst_ = wat.slice(0, 3).join(', ') + (wat.length > 3 ? ` en nog ${wat.length - 3}` : '');
  const delen = keuze === 'geen' ? [] : [keuze !== 'effect' && lijst_, keuze !== 'punt' && zin].filter(Boolean);
  return delen.length ? delen.map(d => /[.!?]$/.test(d) ? d : d + '.').join(' ') : 'Open Gradus om het te zien.';
}
