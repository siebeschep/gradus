// Examenmodus, het blok "Volgende les" en de volgorde van het Vandaag-scherm.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- examenperiodes en examens ----------
const PROEF = /proefwerk|examen/i;
const EXAMENLES = /^\s*(proefwerk|examen)(en)?\b/i;
const VOORAF = 14; // zoveel dagen vooraf komt het rooster naar voren
const laatsteDag = e => new Date(tijdVan(e).eind);
const dagNa = n => { const d = dag0(new Date()); d.setDate(d.getDate() + n); return dagSleutel(d); };

// Uit Smartschool herkend (bv. "Proefwerk" over meerdere dagen), aangevuld met wat je zelf instelde.
const examenPeriodes = (alle, ookUit = false) => alle || ookUit ? examenPeriodesVers(alle, ookUit) : perTik('ep', () => examenPeriodesVers()).slice();
function examenPeriodesVers(alle = agenda(), ookUit = false) {
  const eigen = inst.examen?.periodes || [];
  const auto = alle.filter(e => e.soort === 'andere' && PROEF.test(e.naam || '') && laatsteDag(e) > dag0(e.van))
    .map(e => ({ sleutel: e.id, naam: e.naam, van: tijdVan(e).sleutel, tot: dagSleutel(laatsteDag(e)), auto: true }));
  const beheer = examenperiodesBeheer.filter(voorMij).map(b => ({ sleutel: 'beheer-' + b.id, naam: b.naam, van: b.van, tot: b.tot, auto: true, beheer: true }));
  return [...[...auto, ...beheer].map(p => ({ ...p, ...eigen.find(x => x.sleutel === p.sleutel) })), ...eigen.filter(x => String(x.sleutel).startsWith('eigen-'))]
    .filter(p => ookUit || !p.uit).sort((a, b) => a.van.localeCompare(b.van));
}
// Zelf als examen toegevoegd: telt altijd, ook buiten een examenperiode.
const echtExamen = e => e.soort === 'andere' && /^examen$/i.test(e.type || '');
const inBereik = (d, periodes) => periodes.some(p => d >= p.van && d <= p.tot);
// Wat in de agenda als examen getekend wordt. Een toets buiten de examens blijft gewoon een toets.
const alsExamen = (e, periodes) => echtExamen(e) || (isExamenItem(e) && inBereik(tijdVan(e).sleutel, periodes));
const examenTitel = e => 'Examen ' + (e.vak || e.naam || '');
const isExamenItem = e => echtExamen(e) || (e.soort === 'taak' ? soortTaak(e) === 'Toets' : e.soort === 'les' && !!e.vak && EXAMENLES.test(e.naam || ''));
// Twee lesuren voor hetzelfde vak op één dag zijn samen één examen.
function examenLijst(p, alle = agenda()) {
  const weg = new Set(inst.examen?.verberg || []), per = new Map();
  for (const e of alle) {
    const d = tijdVan(e).sleutel;
    const binnen = (!p.virtueel && d >= p.van && d <= p.tot) || !!p.los?.includes(d) && echtExamen(e);
    if (!binnen || weg.has(e.id) || !isExamenItem(e)) continue;
    const k = `${d}|${e.vak || e.naam}`, al = per.get(k);
    if (!al) per.set(k, { ...e, leden: [e.id] });
    else { al.leden.push(e.id); if (e.tot && e.tot > al.tot) al.tot = e.tot; }
  }
  return [...per.values()];
}
// De periode die nu loopt of binnen twee weken begint.
function examenNu() {
  if (!aan('examens')) return null;
  const alle = agenda(), periodes = examenPeriodes(alle), p = periodes.find(x => x.tot >= dagNa(0) && x.van <= dagNa(VOORAF));
  const los = alle.filter(echtExamen).map(e => tijdVan(e).sleutel).filter(d => d >= dagNa(0) && d <= dagNa(VOORAF) && !inBereik(d, periodes)).sort();
  if (p) return { ...p, los };
  return los.length ? { naam: 'Examens', van: los[0], tot: los.at(-1), los, virtueel: true } : null;
}
// Vanaf het eerste examen tot het einde: gewone lessen en taken verbergen. Wat ervoor valt, blijft staan.
function verborgenBereiken(alle = agenda()) {
  if (!aan('examens')) return [];
  // Tot het laatste examen: zijn alle examens voorbij, dan komen de gewone lessen en taken terug.
  return examenPeriodes(alle).map(p => { const l = examenLijst(p, alle).sort((a, b) => new Date(a.van) - new Date(b.van)), eerste = l[0], laatste = l.at(-1);
    return { van: eerste ? dagSleutel(dag0(eerste.van)) : p.van, tot: laatste ? dagSleutel(laatsteDag(laatste)) : p.tot }; });
}
const zichtbareAgenda = () => perTik('za', zichtbareAgendaVers).slice();
function zichtbareAgendaVers() {
  const vrij = vrijPeriodes(), alle = agenda().filter(e => !valtWeg(e, vrij)), weg = verborgenBereiken();
  if (!weg.length) return alle;
  // Wat je zelf toevoegde, blijft altijd staan.
  return alle.filter(e => { if ((e.soort !== 'les' && e.soort !== 'taak') || !e.rij?.bron) return true; const d = tijdVan(e).sleutel; return !weg.some(w => d >= w.van && d <= w.tot) || isExamenItem(e); });
}
const dagKort = s => new Date(s + 'T00:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
function examenNotitie(start) {
  const van = dagSleutel(start), eind = new Date(start); eind.setDate(eind.getDate() + 6);
  const w = verborgenBereiken().find(w => w.van <= dagSleutel(eind) && w.tot >= van && w.tot >= dagNa(0));
  return w ? el('p', 'examennota', `Examenperiode (${dagKort(w.van)} – ${dagKort(w.tot)}): lessen en taken uit Smartschool zijn verborgen.`) : null;
}

const nieuwExamen = p => {
  const dag = p && p.van > dagNa(0) ? p.van : dagNa(0);
  bewerk('agenda', null, { soort: 'andere', type: 'Examen', van: new Date(dag + 'T08:25').toISOString(), tot: new Date(dag + 'T10:05').toISOString() });
};
const bewaarExamen = w => bewaarInst({ examen: { ...inst.examen, ...w } });
// Voorbij zodra het einduur voorbij is, niet pas de dag erna.
const examenVoorbij = e => (e.heleDag || !e.tot ? laatsteDag(e).getTime() + 864e5 : new Date(e.tot).getTime()) <= Date.now();
function examenRegel(e) {
  const dagen = Math.round((dag0(e.van) - dag0(new Date())) / 864e5);
  const voorbij = examenVoorbij(e), rij = el('div', 'examenregel' + (voorbij ? ' af' : ''),
    el('div', 'examentel', el('b', '', voorbij ? '✓' : dagen === 0 ? '!' : String(dagen)), el('span', '', voorbij ? 'klaar' : dagen === 0 ? 'vandaag' : dagen === 1 ? 'dag' : 'dagen')),
    el('div', 'groei', el('b', '', e.vak || e.naam || 'Examen'), el('small', 'mut', [volDatum(e.van), tijdvak(e), e.lokaal].filter(Boolean).join(' · ')), e.vak && e.naam ? el('small', '', e.naam) : null));
  if (ligtVast(e)) {
    if (scherm === 'examens') rij.querySelector('.groei').append(knop('knop stil klein nietexamen', ev => { ev.stopPropagation(); doe(() => bewaarExamen({ verberg: [...new Set([...(inst.examen?.verberg || []), ...e.leden])] })); }, 'Niet tonen'));
    return klikbaar(rij, () => detailItem(e));
  }
  const p = pen('agenda', e); if (p) rij.append(p);
  return rij;
}
const GEEN_EXAMENS = 'Nog geen examens. Smartschool geeft het rooster niet altijd door: voeg ze zelf toe.';
function examenKaart() {
  const p = examenNu();
  if (!p) return null;
  const alles = examenLijst(p), komend = alles.filter(e => !examenVoorbij(e));
  if (alles.length && !komend.length) return null; // alles voorbij: niets meer te tonen
  return kaart('Examens', ...(komend.length ? komend.slice(0, 4).map(examenRegel) : [leeg(GEEN_EXAMENS)]),
    el('div', 'knoppen', knop('knop stil', () => nieuwExamen(p), '+ Examen'), knop('knop stil', () => { scherm = 'examens'; teken(); naarHoogte(0); }, 'Hele rooster')));
}
function examenScherm() {
  const p = examenNu();
  if (!p) return [kaart('', leeg('Er is nu geen examenperiode.'))];
  const l = examenLijst(p), verborgen = (inst.examen?.verberg || []).length;
  return [kaart(p.naam || 'Examens', el('p', 'mut', `${volDatum(p.van + 'T00:00')} t.e.m. ${volDatum(p.tot + 'T00:00')}`),
    l.length && l.every(examenVoorbij) ? el('p', 'mut', 'Alle examens zijn voorbij.') : null,
    ...(l.length ? l.map(examenRegel) : [leeg(GEEN_EXAMENS)]),
    el('div', 'knoppen', knop('knop', () => nieuwExamen(p), '+ Examen'),
      verborgen ? knop('knop stil', () => doe(() => bewaarExamen({ verberg: [] })), `Toon verborgen (${verborgen})`) : null))];
}

// ---------- volgende les ----------

// ---------- volgorde van het Vandaag-scherm ----------
const BREED = ['alarm', 'kpis'];
