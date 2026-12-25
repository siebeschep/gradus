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
  const w = verborgenBereiken().find(w => w.van <= dagSleutel(eind) && w.tot >= van && w.tot >= dagNa(0)); if (!w) return null;
  return knop('xnota', () => gaNaar('examens'), teken_('potlood'), el('span', 'groei', el('b', '', `Examens tot en met ${dagKort(w.tot)}`), el('span', '', 'Je gewone lessen en taken zijn verborgen.')), ikoon(TEKEN.pijl));
}

const nieuwExamen = p => {
  const dag = p && p.van > dagNa(0) ? p.van : dagNa(0);
  bewerk('agenda', null, { soort: 'andere', type: 'Examen', van: new Date(dag + 'T08:25').toISOString(), tot: new Date(dag + 'T10:05').toISOString() });
};
const bewaarExamen = w => bewaarInst({ examen: { ...inst.examen, ...w } });
// Voorbij zodra het einduur voorbij is, niet pas de dag erna.
const examenVoorbij = e => (e.heleDag || !e.tot ? laatsteDag(e).getTime() + 864e5 : new Date(e.tot).getTime()) <= Date.now();
const GEEN_EXAMENS = 'Smartschool geeft het rooster niet altijd door. Voeg je examens dan zelf toe.';
// Alles over de examens van nu: wat voorbij is, wat nog komt en wat het eerst aan de beurt is.
function examenStand() {
  const p = examenNu(); if (!p) return null; const alles = examenLijst(p).sort((a, b) => new Date(a.van) - new Date(b.van)), komend = alles.filter(e => !examenVoorbij(e));
  return { p, alles, komend, af: alles.length - komend.length, volg: komend[0] || null };
}
const examenNaam = e => kortVak(e.vak) || e.naam || 'Examen', examenUur = e => e.heleDag ? 'Hele dag' : `${uur(e.van)}${metDuur(e) ? ' tot ' + uur(e.tot) : ''}`;
const overDagen = d => { const n = inDagen(d); return n <= 0 ? 'vandaag' : n === 1 ? 'morgen' : `over ${n} dagen`; };
const datumLang = s => new Date(s + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' });
// Je punt voor dit examen, zodra het er is.
const examenPunt = e => e.vak && lijst('punt').find(p => zelfdeVak(p.vak, e.vak) && (p.onderdeel === 'PW' || EXAMENLES.test(p.titel || '')) && p.score && String(p.datum || '') >= tijdVan(e).sleutel);
const examenActies = e => [['Details', () => detailItem(e)], !examenVoorbij(e) && kanLeren() && !timer() && ['Nu leren', () => leerNu(e)], !examenVoorbij(e) && kanLeren() && ['Leren inplannen', () => inplanVenster(e)], !BEKIJK && e.rij?.bron && ['Dit is geen examen', () => verbergExamen(e)], wijzigActie('agenda', e)];
const verbergExamen = e => { const was = inst.examen?.verberg || []; doe(async () => { await bewaarExamen({ verberg: [...new Set([...was, ...(e.leden || [e.id])])] }); toast(`${examenNaam(e)} staat niet meer bij je examens.`, () => doe(() => bewaarExamen({ verberg: was }))); }); };

// Eén blokje per examen: afgevinkt als het voorbij is, met een ring rond het volgende.
function examenStrook(s, klein) {
  const n = el('div', 'xstrook' + (klein ? ' klein_' : ''), ...s.alles.map(e => { const af = examenVoorbij(e), k = knop('xblok' + (af ? ' af_' : e === s.volg ? ' volg_' : ''), () => detailItem(e), af ? teken_('vink') : vakTegel(e.vak || e.naam)); k.setAttribute('aria-label', `${examenNaam(e)}, ${af ? 'voorbij' : overDagen(e.van)}`); if (muis()) k.dataset.tip = `${examenNaam(e)}, ${af ? 'voorbij' : overDagen(e.van)}`; return vakKleur(k, e.vak || e.naam); }));
  n.style.setProperty('--n', smal() && s.alles.length > 8 ? Math.ceil(s.alles.length / 2) : s.alles.length); if (s.alles.length > 8) n.classList.add('veel_'); return n;
}
const examenTelling = s => !s.alles.length ? '' : !s.af ? telTekst(s.alles.length, 'examen', 'examens') : !s.komend.length ? 'Alles achter de rug' : `${s.af} van ${s.alles.length} achter de rug`;
function examenKop() {
  const s = examenStand(), terug = smal() ? () => gaNaar('vandaag') : null; if (!s) return { titel: 'Examens', terug, kleur: smal() ? KOPKLEUR.vandaag : undefined, op: '#16181D' };
  const { van, tot } = s.p, zelfde = van.slice(0, 7) === tot.slice(0, 7), plus = BEKIJK || smal() || !s.alles.length ? [] : [knop('nupil', () => nieuwExamen(s.p), '+ Examen')];
  return { titel: 'Examens', sub: van === tot ? hoofd(volDatum(van + 'T00:00')) : `${zelfde ? Number(van.slice(8)) : datumLang(van)} tot en met ${datumLang(tot)}`, terug, kleur: smal() ? KOPKLEUR.vandaag : undefined, op: '#16181D', knoppen: plus, onder: s.alles.length ? el('div', 'xkop', el('b', '', examenTelling(s)), examenStrook(s)) : null };
}
// Het eerstvolgende examen, groot, met hoever je staat met leren.
function examenGroot(e) {
  const v = e.vak || e.naam, nu = !examenVoorbij(e) && new Date(e.van) <= new Date(), leren = kanLeren() && !nu;
  return vakKleur(el('section', 'xgroot', knop('xgrootkop', () => detailItem(e), vakTegel(v, false, 'groot'), el('span', 'groei', el('small', '', nu ? 'Nu bezig' : hoofd(overDagen(e.van)) + (inDagen(e.van) > 1 ? ', ' + weekdag(e.van) : '')), el('b', '', examenNaam(e)), el('span', '', [examenUur(e), plaats(e.lokaal)].filter(Boolean).join(', ')))),
    e.vak && e.naam ? el('p', 'xstof', e.naam) : null, leren ? el('div', 'xleer', el('div', 'xleerkop', el('b', '', leerZin(e)), el('span', '', leerTelling(e))), leerBalk(e), el('div', 'xknoppen', knop('knop', () => leerNu(e), 'Nu leren'), knop('knop stil', () => inplanVenster(e), 'Inplannen'))) : null), v);
}
function examenTegel(e) {
  const af = examenVoorbij(e), p = af && examenPunt(e), k = knop('xtegel' + (af ? ' af_' : ''), () => detailItem(e), vakTegel(e.vak || e.naam, af), el('span', 'groei', el('b', '', examenNaam(e)), el('span', 'knip', [plaats(e.lokaal), e.vak && e.naam].filter(Boolean).join(', '))), af ? (p ? el('b', 'score', p.score) : teken_('vink')) : e.heleDag ? null : el('span', 'tijden', el('b', '', uur(e.van)), metDuur(e) ? uur(e.tot) : ''));
  return metMenu(metOpen(vakKleur(k, e.vak || e.naam), 'a' + e.id, () => detailItem(e)), () => examenActies(e));
}
const leerbOp = d => leerBlokken().filter(l => dagSleutel(l.van) === dagSleutel(d));
// Wat er tussen twee examens ligt: dagen om te leren, met wat je daar al plande.
function examenVrij(van, n) {
  const tot = plusDagen(van, n - 1), min = Array.from({ length: n }, (_, i) => leerbOp(plusDagen(van, i))).flat().reduce((a, l) => a + l.min, 0), wd = d => inDagen(d) < 7 ? dagNaam(d) : weekdag(d);
  const k = kanLeren() ? knop('xvrij', () => { naarDag(van); agBeeld = 'planner'; gaNaar('agenda'); }) : el('div', 'xvrij'); k.append(teken_('boek'), el('span', 'groei', el('b', '', n === 1 ? hoofd(wd(van)) : `${hoofd(wd(van))} tot en met ${wd(tot)}`), el('span', '', min ? `${duurKort(min)} leren ingepland` : n === 1 ? 'Een dag om te leren' : `${n} dagen om te leren`)), kanLeren() ? ikoon(TEKEN.pijl) : ''); return k;
}
function examenDagen(s) {
  const per = new Map(); for (const e of s.komend.filter(e => e !== s.volg)) { const k = tijdVan(e).sleutel; per.set(k, [...(per.get(k) || []), e]); } const uit = []; let vorige = s.volg ? dag0(s.volg.van) : null; // het eerste staat er al groot boven
  for (const [k, l] of [...per].sort()) { const d = dag0(k + 'T12:00'), begin = vorige ? plusDagen(vorige, 1) : dag0(new Date()), n = Math.round((d - begin) / 864e5); if (vorige && n > 0) uit.push(examenVrij(begin, n)); uit.push(deel(hoofd(new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' })), overDagen(d), ...l.map(examenTegel))); vorige = d; }
  return uit;
}
// Laptop: je examens in een weekrooster.
function examenWeken(s) {
  const dagen = s.alles.map(e => dag0(e.van)), eerst = maandagVan(new Date(Math.min(...dagen))), laatst = new Date(Math.max(...dagen)), k = dagen.some(d => d.getDay() === 0) ? 7 : dagen.some(d => d.getDay() === 6) ? 6 : 5, uit = [];
  for (let m = eerst; m <= laatst; m = plusDagen(m, 7)) uit.push(el('div', 'xweek k' + k, ...Array.from({ length: k }, (_, i) => {
    const d = plusDagen(m, i), l = s.alles.filter(e => +dag0(e.van) === +d), leer = leerbOp(d).reduce((a, x) => a + x.min, 0), nu = isVandaag(d), voorbij = d < dag0(new Date()), buiten = d < Math.min(...dagen) || d > laatst;
    return el('div', 'xdag' + (nu ? ' nu_' : '') + (voorbij ? ' weg_' : '') + (buiten ? ' buiten_' : ''), el('div', 'xdagkop', el('b', '', hoofd(d.toLocaleDateString('nl-BE', { weekday: 'short' }).replace('.', ''))), el('span', '', String(d.getDate())), nu ? el('i', '', el('span', '', 'Vandaag')) : null),
      ...l.map(e => { const af = examenVoorbij(e), p = af && examenPunt(e), t = knop('xcel' + (af ? ' af_' : ''), () => detailItem(e), el('span', 'xcelkop', vakTegel(e.vak || e.naam, af), af ? (p ? el('b', 'score', p.score) : teken_('vink')) : el('span', '', e.heleDag ? 'Hele dag' : uur(e.van))), el('b', '', examenNaam(e)), el('span', '', [metDuur(e) && 'tot ' + uur(e.tot), plaats(e.lokaal)].filter(Boolean).join(', '))); if (e.vak && e.naam) t.dataset.tip = e.naam; return metMenu(metOpen(vakKleur(t, e.vak || e.naam), 'a' + e.id, () => detailItem(e)), () => examenActies(e)); }),
      !l.length && !voorbij && !buiten ? kanLeren() ? knop('xcelvrij', () => { naarDag(d); agBeeld = 'planner'; gaNaar('agenda'); }, leer ? duurKort(leer) + ' leren' : 'Leerdag') : el('div', 'xcelvrij', 'Leerdag') : leer && !voorbij ? el('span', 'xcelleer', duurKort(leer) + ' leren') : null);
  })));
  return el('div', 'xweken', ...uit);
}
const examenLeer = s => { const l = s.komend.filter(e => new Date(e.van) > new Date()).slice(1); return !kanLeren() || !l.length ? null : deel('Leren voor de rest', deelKnop('Studieplanner', () => { agBeeld = 'planner'; gaNaar('agenda'); }), ...l.map(e => { const k = el('div', 'xleerrij', vakTegel(e.vak || e.naam), knop('groei', () => detailItem(e), el('span', 'xleernaam', el('b', '', examenNaam(e)), el('span', '', leerZin(e))), leerBalk(e)), meerKnop(() => examenActies(e), examenNaam(e))); return metMenu(vakKleur(k, e.vak || e.naam), () => examenActies(e)); })); };
// Zijbalk op laptop: wisselen tussen Vandaag en je examenrooster.
const examenZij = () => !examenNu() ? [] : [['Bekijken', ...[['vandaag', 'Vandaag', 'zon'], ['examens', 'Examenrooster', 'potlood']].map(([n, naam, t]) => { const k = knop('zijkeus', () => gaNaar(n), teken_(t), naam); if (scherm === n) k.setAttribute('aria-current', 'page'); return k; })]];
let xafOpen = false;
function examenScherm() {
  const s = examenStand(), plus = BEKIJK ? null : knop('knop', () => nieuwExamen(s?.p), '+ Examen'), weg = (inst.examen?.verberg || []).length;
  if (!s || !s.alles.length) { const n = ileeg(s ? 'Nog geen examens in je rooster' : 'Er is nu geen examenperiode', s ? GEEN_EXAMENS : 'Twee weken voor je eerste examen vind je hier je rooster.', plus); n.classList.add('xleeg'); return [n]; }
  const terug = weg && !BEKIJK ? knop('deelknop xterug', () => doe(() => bewaarExamen({ verberg: [] })), `Zet ${telTekst(weg, 'weggehaald item', 'weggehaalde items')} terug`) : null, einde = s.komend.length ? null : el('div', 'vrijkaart', icoonTegel('beker', 'groot'), el('div', '', el('b', '', 'Alles achter de rug'), el('span', '', `${telTekst(s.alles.length, 'examen', 'examens')} gedaan. Je punten komen hier vanzelf bij.`)));
  if (!smal()) return [el('div', 'xkolommen', el('div', 'xlinks', einde, examenWeken(s), terug), s.volg ? el('div', 'xrechts', examenGroot(s.volg), examenLeer(s)) : null)];
  const af = s.alles.filter(examenVoorbij), klap = af.length ? nfKlap(xafOpen || !s.komend.length, el('div', 'xaf', ...af.map(examenTegel))) : null, kk = af.length && s.komend.length ? knop('nfmeer', () => { xafOpen = !xafOpen; kk.setAttribute('aria-expanded', xafOpen); klap.zet(xafOpen); }, el('span', 'groei', el('span', '', `${af.length} achter de rug`)), ikoon('M6 9l6 6 6-6')) : null; kk?.setAttribute('aria-expanded', xafOpen);
  return [el('div', 'xlijst', einde, s.volg ? examenGroot(s.volg) : null, ...examenDagen(s), kk || klap ? el('div', 'xafvak', kk, klap) : null, plus ? el('div', 'xonder', Object.assign(plus, { className: 'knop stil' }), terug) : null)];
}
// Het blok op Vandaag: wat na vandaag en morgen nog komt, want die staan al bij je lessen.
function examenDeel() {
  const s = examenStand(); if (!s || s.alles.length && !s.komend.length) return null; const naar = deelKnop('Rooster', () => gaNaar('examens'));
  if (!s.alles.length) return deel('Examens', deelKnop('+ Examen', () => nieuwExamen(s.p)), el('p', 'stil_', GEEN_EXAMENS));
  const v = vandaagStaat(), al = !v.bezig && !v.straks && v.volg ? +v.volg.d : 0, l = s.komend.filter(e => inDagen(e.van) > 0 && +dag0(e.van) !== al);
  return deel('Examens', naar, el('div', 'xvandaag', examenStrook(s, true), el('span', '', examenTelling(s))), ...l.slice(0, 3).map(e => { const r = rij_(vakTegel(e.vak || e.naam), examenNaam(e), hoofd([`${new Date(e.van).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')}`, !e.heleDag && uur(e.van)].filter(Boolean).join(', ')), el('b', 'xover', dagenTekst(inDagen(e.van))), () => detailItem(e)); return metMenu(metOpen(r, 'a' + e.id, () => detailItem(e)), () => examenActies(e)); }));
}

// ---------- volgende les ----------

// ---------- volgorde van het Vandaag-scherm ----------
const BREED = ['alarm', 'kpis'];
