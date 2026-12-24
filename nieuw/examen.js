// Examenmodus, het blok "Volgende les" en de volgorde van het Vandaag-scherm.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- examenperiodes en examens ----------
const PROEF = /proefwerk|examen/i;
const EXAMENLES = /^\s*(proefwerk|examen)(en)?\b/i;
const VOORAF = 14; // zoveel dagen vooraf komt het rooster naar voren
const laatsteDag = e => { const b = dag0(e.van), t = e.tot ? dag0(new Date(new Date(e.tot) - 1)) : b; return t > b ? t : b; };
const dagNa = n => { const d = dag0(new Date()); d.setDate(d.getDate() + n); return dagSleutel(d); };

// Uit Smartschool herkend (bv. "Proefwerk" over meerdere dagen), aangevuld met wat je zelf instelde.
function examenPeriodes(alle = agenda(), ookUit = false) {
  const eigen = inst.examen?.periodes || [];
  const auto = alle.filter(e => e.soort === 'andere' && PROEF.test(e.naam || '') && laatsteDag(e) > dag0(e.van))
    .map(e => ({ sleutel: e.id, naam: e.naam, van: dagSleutel(dag0(e.van)), tot: dagSleutel(laatsteDag(e)), auto: true }));
  const beheer = examenperiodesBeheer.filter(voorMij).map(b => ({ sleutel: 'beheer-' + b.id, naam: b.naam, van: b.van, tot: b.tot, auto: true, beheer: true }));
  return [...[...auto, ...beheer].map(p => ({ ...p, ...eigen.find(x => x.sleutel === p.sleutel) })), ...eigen.filter(x => String(x.sleutel).startsWith('eigen-'))]
    .filter(p => ookUit || !p.uit).sort((a, b) => a.van.localeCompare(b.van));
}
// Zelf als examen toegevoegd: telt altijd, ook buiten een examenperiode.
const echtExamen = e => e.soort === 'andere' && /^examen$/i.test(e.type || '');
const inBereik = (d, periodes) => periodes.some(p => d >= p.van && d <= p.tot);
// Wat in de agenda als examen getekend wordt. Een toets buiten de examens blijft gewoon een toets.
const alsExamen = (e, periodes) => echtExamen(e) || (isExamenItem(e) && inBereik(dagSleutel(dag0(e.van)), periodes));
const examenTitel = e => 'Examen ' + (e.vak || e.naam || '');
const isExamenItem = e => echtExamen(e) || (e.soort === 'taak' ? soortTaak(e) === 'Toets' : e.soort === 'les' && !!e.vak && EXAMENLES.test(e.naam || ''));
// Twee lesuren voor hetzelfde vak op één dag zijn samen één examen.
function examenLijst(p, alle = agenda()) {
  const weg = new Set(inst.examen?.verberg || []), per = new Map();
  for (const e of alle) {
    const d = dagSleutel(dag0(e.van));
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
  const los = alle.filter(echtExamen).map(e => dagSleutel(dag0(e.van))).filter(d => d >= dagNa(0) && d <= dagNa(VOORAF) && !inBereik(d, periodes)).sort();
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
function zichtbareAgenda() {
  const vrij = vrijPeriodes(), alle = agenda().filter(e => !valtWeg(e, vrij)), weg = verborgenBereiken();
  if (!weg.length) return alle;
  // Wat je zelf toevoegde, blijft altijd staan.
  return alle.filter(e => { if ((e.soort !== 'les' && e.soort !== 'taak') || !e.rij?.bron) return true; const d = dagSleutel(dag0(e.van)); return !weg.some(w => d >= w.van && d <= w.tot) || isExamenItem(e); });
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
function periodeVenster(p) {
  const d = $('venster'), naam = el('input'), van = el('input'), tot = el('input'), mee = el('input');
  Object.assign(naam, { type: 'text', required: true, maxLength: 60, value: p?.naam || 'Examens' });
  Object.assign(van, { type: 'date', required: true, value: p?.van || dagNa(0) });
  Object.assign(tot, { type: 'date', required: true, value: p?.tot || dagNa(10) });
  Object.assign(mee, { type: 'checkbox', checked: !p?.uit });
  const kop = el('h3', '', p ? 'Examenperiode aanpassen' : 'Nieuwe examenperiode'); kop.id = 'vtitel';
  const zet = nieuw => doe(async () => {
    const rest = (inst.examen?.periodes || []).filter(x => x.sleutel !== (p?.sleutel ?? nieuw?.sleutel));
    await bewaarExamen({ periodes: nieuw ? [...rest, nieuw] : rest });
    d.close();
  });
  const form = el('form', '', kop, el('label', '', 'Naam', naam), el('label', '', 'Van', van), el('label', '', 'Tot en met', tot), el('label', 'keuze heledag', mee, 'Gebruik deze periode'),
    el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer'),
      p && !p.auto ? knop('knop stil rood', () => zet(null), 'Verwijder') : p && (inst.examen?.periodes || []).some(x => x.sleutel === p.sleutel) ? knop('knop stil', () => zet(null), 'Terug naar standaard') : null));
  form.onsubmit = e => {
    e.preventDefault();
    if (tot.value < van.value) return meldFout('Het einde ligt voor het begin.');
    zet({ sleutel: p?.sleutel || 'eigen-' + crypto.randomUUID(), naam: naam.value.trim(), van: van.value, tot: tot.value, uit: !mee.checked, auto: !!p?.auto, beheer: !!p?.beheer });
  };
  delete d.dataset.uitleg; delete d.dataset.ophalen;
  d.replaceChildren(form);
  toonDialoog(d);
}
function examenInstelKaart() {
  if (BEKIJK || !aan('examens')) return null;
  const kort = s => new Date(s + 'T00:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
  const l = examenPeriodes(agenda(), true).filter(p => p.tot >= dagNa(0));
  return kaart('Examenmodus', el('p', 'mut', 'Twee weken vooraf komt je examenrooster naar voren. Vanaf het eerste examen verdwijnen de lessen en taken uit Smartschool.'),
    ...l.map(p => el('div', 'regel', el('div', 'groei', el('b', '', p.naam || 'Examens'), el('small', 'mut', `${kort(p.van)} – ${kort(p.tot)}${p.beheer ? ' · van je school' : p.auto ? ' · uit Smartschool' : ''}${p.uit ? ' · uit' : ''}`)), knop('knop stil klein', () => periodeVenster(p), 'Aanpassen'))),
    l.length ? null : leeg('Geen examenperiode gepland.'),
    el('div', 'knoppen', knop('knop stil', () => periodeVenster(), '+ Examenperiode')));
}

// ---------- volgende les ----------
function volgendeLesKaart() {
  const nu = new Date(), alle = zichtbareAgenda(), lessen = alle.filter(e => e.soort === 'les' && !e.heleDag && e.tot && new Date(e.tot) > nu);
  const eerste = lessen[0];
  // Dubbele regels van hetzelfde lesuur: die met een onderwerp wint.
  const les = eerste && (lessen.find(e => e.van === eerste.van && e.vak === eerste.vak && e.naam) || eerste);
  const ook = alle.filter(e => e.soort === 'andere' && e.type !== 'Algemeen' && !(e.heleDag && isVrijItem(e)) && +laatsteDag(e) === +dag0(e.van) && +dag0(e.van) === +dag0(nu) && (e.heleDag || new Date(e.tot || e.van) > nu));
  const vrij = vrijOp(nu);
  return kaart('Volgende les',
    vrij ? el('p', '', `${vrij.naam} · vandaag geen lessen`) : null,
    ...(les ? [el('p', 'mut', new Date(les.van) <= nu ? 'Nu bezig' : +dag0(les.van) === +dag0(nu) ? 'Vandaag' : volDatum(les.van)), lesBlok(les)] : [leeg('Geen lessen gepland.')]),
    ...(ook.length ? [el('h4', '', 'Vandaag ook'), ...ook.map(lesBlok)] : []));
}

// ---------- volgorde van het Vandaag-scherm ----------
const blokNamen = () => ({ alarm: 'Let op', kpis: 'Overzichtcijfers', nieuwepunten: 'Nieuwe punten', examens: 'Examens', vakantie: 'Vakantie', boekentas: 'Boekentas', les: 'Volgende les', binnenkort: isHoger() ? 'Deadlines' : 'Binnenkort', aftellen: 'Aftellers', streak: 'Streak', punten: isHoger() ? '2e zit' : 'Laatste punten' });
const BREED = ['alarm', 'kpis'];
function blokVolgorde() {
  const alle = Object.keys(blokNamen()), uit = (inst.vandaag?.volgorde || []).filter(k => alle.includes(k));
  alle.forEach((k, i) => { if (!uit.includes(k)) uit.splice(i, 0, k); });
  return uit;
}
// Op de laptop om en om in twee kolommen; op de gsm onder elkaar, in precies jouw volgorde.
function vandaagBlokken(maak) {
  const weg = new Set(inst.vandaag?.uit || []), uit = [];
  let rij = [];
  const sluit = () => {
    if (!rij.length) return;
    const kol = [el('div'), el('div')];
    rij.forEach((n, i) => { n.style.order = i; kol[i % 2].append(n); });
    uit.push(el('div', 'kolommen vblokken', ...kol)); rij = [];
  };
  for (const k of blokVolgorde()) {
    const n = !weg.has(k) && maak[k]?.();
    if (!n) continue;
    if (BREED.includes(k)) { sluit(); uit.push(n); } else rij.push(n);
  }
  sluit();
  return uit;
}
function vandaagInstelKaart() {
  if (BEKIJK) return null;
  const namen = blokNamen(), volg = blokVolgorde(), weg = new Set(inst.vandaag?.uit || []);
  const bewaar = (volgorde, uit) => {
    const klaar = bewaarInst({ vandaag: { volgorde, uit: [...uit] } });
    $('vandaaginstel')?.replaceWith(vandaagInstelKaart());
    klaar.catch(e => meldFout('Niet gelukt: ' + e.message));
  };
  const schuif = (i, stap) => { const v = [...volg]; [v[i], v[i + stap]] = [v[i + stap], v[i]]; bewaar(v, weg); };
  const pijl = (tekst, naam, i, stap) => { const k = knop('pijlknop', () => schuif(i, stap), tekst); k.setAttribute('aria-label', `${namen[volg[i]]} ${naam}`); k.disabled = i + stap < 0 || i + stap >= volg.length; return k; };
  const kaart_ = kaart('Vandaag-scherm', el('p', 'mut', 'Kies de volgorde en wat je wil zien.'),
    ...volg.map((k, i) => {
      const v = el('input'); Object.assign(v, { type: 'checkbox', checked: !weg.has(k) });
      v.onchange = () => { v.checked ? weg.delete(k) : weg.add(k); bewaar(volg, weg); };
      return el('div', 'vblok', el('label', 'keuze heledag', v, namen[k]), pijl('↑', 'omhoog', i, -1), pijl('↓', 'omlaag', i, 1));
    }),
    el('div', 'knoppen', knop('knop stil', () => bewaar([], []), 'Standaard herstellen')));
  kaart_.id = 'vandaaginstel';
  return kaart_;
}
