// Vandaag: wat er nu telt bovenaan, daaronder wat er nog komt.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- de dag ----------
// Lessen van één dag. Twee uur na elkaar hetzelfde vak is één blok.
function dagLijst(d) {
  const items = vanDag(+dag0(d)).filter(e => !(isVrijItem(e) && (e.heleDag || !metDuur(e))));
  return voegSamen(dagBlokken(items));
}
function voegSamen(blokken) {
  const uit = [];
  for (const b of blokken) {
    if (!b.les) continue;
    const v = uit.at(-1);
    if (v && b.les.vak && v.les.vak === b.les.vak && !v.examen && !b.examen && b.van >= v.tot - 1 && b.van - v.tot <= 5) { v.tot = b.tot; v.uren++; v.taken.push(...b.taken); v.alle.push(...b.alle); if (!v.les.naam && b.les.naam) v.les = b.les; }
    else uit.push({ ...b, alle: [...b.alle], taken: [...b.taken], uren: 1 });
  }
  return uit;
}
const schoolBlok = b => b.les.soort === 'les' || b.examen;
function volgendeSchooldag() {
  for (let i = 1; i <= 75; i++) { const d = dag0(new Date()); d.setDate(d.getDate() + i); const l = dagLijst(d); if (l.some(schoolBlok)) return { d, i, l }; }
  return null;
}
const inDagen = d => Math.round((dag0(d) - dag0(new Date())) / 864e5);
const weekdag = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long' });
const hoofd = t => t.charAt(0).toUpperCase() + t.slice(1);
const dagNaam = d => { const n = inDagen(d); return n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n < 7 ? weekdag(d) : new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' }); };
const dagTekst = d => { const n = inDagen(d); return n === 0 ? 'vandaag' : n === 1 ? 'morgen' : new Date(d).toLocaleDateString('nl-BE', n < 7 ? { weekday: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); };
const naamBlok = b => b.examen ? examenTitel(b.les) : vakKaal(b.les.vak) || b.les.naam || b.les.type || 'Activiteit';
const plaats = t => t ? (/^\d/.test(t) ? 'Lokaal ' + t : t) : '';
const infoBlok = b => [plaats(b.les.lokaal), b.les.vak && b.les.naam].filter(Boolean).join(', ');
const isToetsBlok = b => b.examen || b.taken.some(t => soortTaak(t) === 'Toets');
const nogTijd = m => m < 60 ? `nog ${m} min` : `nog ${Math.floor(m / 60)} u${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;

// Wat moet er klaar zijn voor de volgende schooldag: taken en de boekentas.
function voorMorgen(volg) {
  const d = volg?.d || (() => { const x = dag0(new Date()); x.setDate(x.getDate() + 1); return x; })();
  const taken = zichtbareAgenda().filter(e => e.soort === 'taak' && tijdVan(e).dag === +d), dag = dagSleutel(d);
  const vakken = !BEKIJK && aan('agenda') && aan('boekentas') && tasDag() === dag ? tasVakken(dag) : [], tasAf = vakken.length ? tasVan().af?.dag === dag && !!tasVan().af.klaar : null;
  return { d, taken, n: taken.length + (tasAf === null ? 0 : 1), af: taken.filter(t => t.klaar).length + (tasAf ? 1 : 0) };
}

// ---------- kop: les bezig, straks, avond, vrij ----------
function vandaagStaat() {
  const nu = new Date(), m = nuMin(), vandaag = dag0(nu), vrij = vrijOp(vandaag), l = vrij || !aan('agenda') ? [] : dagLijst(vandaag), volg = aan('agenda') ? volgendeSchooldag() : null;
  const lessen = l.filter(schoolBlok), bezig = l.filter(b => m >= b.van && m < b.tot).sort((a, b) => schoolBlok(b) - schoolBlok(a))[0], straks = l.find(b => b.van > m);
  const rest = l.filter(b => b.van > m), avond = !vrij && !bezig && !straks && volg?.i === 1 && (nu.getHours() >= 16 || lessen.length > 0);
  return { nu, m, vrij, l, lessen, bezig, straks, rest, volg, avond, ochtend: !!straks && !bezig && l[0] === straks };
}
function vandaagKop() {
  const k = vandaagKop0(), s = vandaagStaat(); if (!aan('agenda') || vandaagWeg().has('les')) return k;
  const straksNog = s.bezig || s.straks, rij = straksNog && s.l.length ? lesRij(s.l, s.nu) : s.volg ? lesRij(s.volg.l, s.volg.d) : s.l.length ? lesRij(s.l, s.nu) : null;
  return rij ? { ...k, onder: el('div', 'vandaagtop', k.onder, rij) } : k;
}
function vandaagKop0() {
  const s = vandaagStaat(), naam = inst.naam ? ' ' + inst.naam.split(' ')[0] : '', datum = hoofd(s.nu.toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' })), u = s.nu.getHours();
  const groet = u < 11 ? 'Goeiemorgen' : 'Dag' + (naam || '');
  const paneel = (klas, ...x) => el('div', 'nupaneel ' + klas, ...x);
  const wat = (label, b, rechts, onder, nog) => { const k = knop('nupaneel', () => detailLes(b), el('span', 'nurij', b.les.vak ? vakTegel(b.les.vak, true, 'groot') : icoonTegel('kalender', 'groot'), el('span', 'groei', el('small', '', label, nog ? el('span', 'nunog', ', ' + nog) : null), el('b', 'nunaam', naamBlok(b)), nuInfo(b) ? el('span', 'nuinfo', nuInfo(b)) : null), rechts ? el('b', 'nutijd' + (nog ? ' enkelbreed' : ''), rechts) : null), onder); return b.les.vak ? vakKleur(k, b.les.vak) : k; };
  const laatste = (s.bezig && !s.rest.length || s.straks && !s.bezig && s.rest.length === 1), nuInfo = b => laatste && !b.examen && schoolBlok(b) && (b === s.bezig || b === s.straks) ? hoofd([infoBlok(b), 'je laatste les'].filter(Boolean).join(', ')) : infoBlok(b); // 5: dat je laatste les bezig is, staat bij het lokaal
  const balk = (deel, van, tot, wat_) => { const i = el('i'); i.style.width = Math.max(2, Math.min(100, deel * 100)) + '%'; const b = el('span', 'nubalk', i); b.setAttribute('role', 'img'); b.setAttribute('aria-label', wat_); return el('span', 'nutijden', el('b', '', van), b, el('b', '', tot)); };
  if (s.vrij) {
    // Een halve dag of één dag vrij heeft geen balk nodig, een vakantie wel.
    const begin = dag0(s.vrij.van + 'T12:00'), eind = dag0(s.vrij.tot + 'T12:00'), n = Math.round((eind - begin) / 864e5) + 1, weg = inDagen(begin) * -1, over = n - weg;
    return { titel: 'Dag' + naam, sub: datum, onder: paneel('vrij', el('span', 'nurij', icoonTegel('zon', 'groot'), el('span', 'groei', el('small', '', s.vrij.naam), el('b', 'nunaam', over === 1 ? 'Laatste vrije dag' : `Nog ${over} dagen vrij`), s.volg ? el('span', 'nuinfo', `Terug op ${dagNaam(s.volg.d)}`) : null)),
      n > 2 ? balk((weg + .5) / n, kort(begin), kort(eind), `Dag ${weg + 1} van ${n}`) : null) };
  }
  if (s.bezig) { const b = s.bezig, over = b.tot - s.m; return { titel: groet, sub: datum, onder: wat(b.examen ? 'Nu bezig' : 'Je hebt nu', b, nogTijd(over), balk((s.m - b.van) / (b.tot - b.van), klok(b.van), klok(b.tot), nogTijd(over)), nogTijd(over)) }; }
  if (s.straks) { const b = s.straks, over = b.van - s.m; return { titel: groet, sub: datum, onder: wat(s.ochtend ? b.examen ? over <= 90 ? `Je examen, over ${over} min` : 'Vandaag je examen' : 'Eerste les' : over <= 90 ? `Straks, over ${over} min` : 'Straks', b, klok(b.van)) }; }
  // Tijdens de examens draait de kop rond het volgende examen.
  const x = examenStand(), gedaan = x?.alles.length && !x.komend.length && inDagen(x.alles.at(-1).van) === 0;
  if (gedaan) return { titel: `Dat was het${naam && ',' + naam}`, sub: datum, onder: paneel('vrij', el('span', 'nurij', icoonTegel('beker', 'groot'), el('span', 'groei', el('small', '', telTekst(x.alles.length, 'examen', 'examens') + ' achter de rug'), el('b', 'nunaam', 'Geniet ervan')))) };
  if (x?.volg && s.volg && +dag0(x.volg.van) === +s.volg.d) {
    const l = s.volg.l.filter(b => b.examen), b = l[0]; if (b) return { titel: u < 11 ? groet : s.volg.i === 1 ? 'Succes morgen' : 'Dag' + naam, sub: datum, onder: wat(l.length > 1 ? `${hoofd(dagNaam(s.volg.d))} ${l.length} examens, eerst` : `${hoofd(dagNaam(s.volg.d))} je examen`, b, klok(b.van)) };
  }
  if (s.avond) {
    const v = voorMorgen(s.volg), klaar = v.af >= v.n;
    if (v.n) { const i = el('i'); i.style.width = v.af / v.n * 100 + '%'; return { titel: klaar ? 'Klaar voor morgen' : 'Nog even voor morgen', sub: datum, onder: el('div', 'avondbalk', el('b', '', `${v.af} van ${v.n} klaar`), el('span', '', i)) }; }
  }
  if (s.volg) { const b = s.volg.l.find(schoolBlok); return { titel: groet, sub: datum, onder: wat(`${hoofd(dagNaam(s.volg.d))} begint met`, b, klok(b.van)) }; }
  return { titel: groet, sub: datum };
}

// ---------- rijen ----------
const deel = (titel, rechts, ...inhoud) => { const n = el('section', 'deel', el('div', 'deelkop', el('h3', '', titel), typeof rechts === 'string' ? el('span', '', rechts) : rechts), ...inhoud); return n; };
const deelKnop = (tekst, actie) => knop('deelknop', actie, tekst, tekst === 'Alles' ? ikoon('M9 6l6 6-6 6') : null);
function lesTegel(b) {
  const toets = isToetsBlok(b), k = knop('lestegel' + (toets ? ' toets_' : ''), () => detailLes(b), b.les.vak ? vakTegel(b.les.vak, false) : icoonTegel('kalender'),
    el('span', 'groei', el('b', '', toets && b.les.vak ? kortVak(b.les.vak) : naamBlok(b)), infoBlok(b) ? el('span', 'knip', infoBlok(b)) : null), toets ? el('span', 'merkje', b.examen ? 'Examen' : 'Toets') : null, el('span', 'tijden', el('b', '', klok(b.van)), klok(b.tot)));
  return metOpen(vakKleur(k, b.les.vak || ''), 'l' + b.les.id, () => detailLes(b));
}
// kort = de titel erboven zegt al welke dag het is.
const taakRijKort = t => taakRij(t, true);
// vast = in een les of een venster: dan klapt de rij niet open, maar toont ze het blad.
function taakRij(t, kort, vast) {
  kort = kort === true; vast = vast === true;
  const soort = soortTaak(t), toets = isToetsTaak(t); const merk = toets ? toetsMerk(t) : soort === 'Toets' ? el('span', 'merkje s-toets', soort) : /Taak|Meebrengen/.test(soort) ? el('span', 'merkje s-taak', soort === 'Taak' ? soort : 'Mee') : null, v = knop('vinkje' + (t.klaar ? ' aan' : ''), async () => {
    if (v._bezig) return; v._bezig = true;
    const wordt = !v.classList.contains('aan'); v.classList.toggle('aan', wordt); v.setAttribute('aria-checked', wordt); if (toets) { const m = toetsMerk({ klaar: wordt }); rij.querySelector('.merkje')?.replaceWith(m); } else rij.classList.toggle('af', wordt);
    if (wordt) { navigator.vibrate?.(8); deeltjes(...middenVan(v)); await new Promise(r => setTimeout(r, rustig() ? 0 : 520)); }
    v._bezig = false; zetKlaar(t, wordt);
  }, teken_('vink'));
  v.setAttribute('role', 'checkbox'); v.setAttribute('aria-checked', !!t.klaar); v.setAttribute('aria-label', titelTaak(t) + (toets ? ' geleerd' : ' afvinken')); v.disabled = !!BEKIJK;
  const d = new Date(t.van), laat = !t.klaar && !t.heleDag && d < new Date() && inDagen(d) === 0, wanneer_ = laat ? `was voor ${uur(t.van)}` : [(!kort || t.heleDag && inDagen(d) !== 0) && dagTekst(d), !t.heleDag && uur(t.van)].filter(Boolean).join(' '); // de dag eerst: die mag nooit wegvallen
  const onder = el('span', 'knip'), dicht_ = hoofd([soort === 'Meebrengen' && 'meebrengen', wanneer_, kortVak(t.vak)].filter(Boolean).join(', ')), open_ = hoofd([soort, t.vak && 'voor ' + vakKaal(t.vak)].filter(Boolean).join(' ')), klapt = !vast && smal(), open = klapt && lesOpen === 'a' + t.id;
  const tekst = knop('groei rijtekst', () => { if (!klapt || !smal()) return detailItem(t); klap(rij, tekst, 'a' + t.id, () => { onder.textContent = open_; return taakMeer(t, kort); }); }, el('b', '', titelTaak(t)), onder); onder.textContent = open ? open_ : dicht_;
  const rij = el('div', 'taakrij' + (t.klaar && !toets ? ' af' : ''), v, tekst, merk);
  if (klapt) { const dicht = maakDicht(rij, tekst); rij._dicht = () => { onder.textContent = dicht_; dicht(); }; tekst.setAttribute('aria-expanded', open); if (open) { rij.classList.add('klapt', 'open'); rij.append(taakMeer(t, kort)); } }
  if (t.rij?.id !== undefined) rij.dataset.flip = 'k' + t.rij.id;
  return metOpen(metMenu(vakKleur(rij, t.vak), () => taakActies(t)), 'a' + t.id, () => detailItem(t));
}
const rij_ = (links, naam, sub, rechts, actie, klas = '') => { const k = actie ? knop('regelrij ' + klas, actie) : el('div', 'regelrij ' + klas); k.append(...[links, el('span', 'groei', el('b', '', naam), sub ? el('span', 'knip', sub) : null), rechts].filter(Boolean)); return k; };
const dagenTekst = n => n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n + ' dagen';

// 31: de lessen van de dag als rij blokken in de kop, hoe langer de les, hoe breder. Een springuur is een open plek, een pauze niet.
const SPRINGUUR = 40;
const isSpring = (van, tot) => tot - van >= SPRINGUUR && !(tot - van <= 80 && van >= 690 && van <= 795); // de middagpauze telt niet
function lesRij(l, d) {
  const nu_ = inDagen(d) === 0, m = nuMin(), uit = []; let vorig = null;
  for (const b of l) {
    if (vorig !== null && isSpring(vorig, b.van)) { const w = el('li', 'lesgat', el('i'), el('small', '', 'Vrij')); w.style.flexGrow = b.van - vorig; w.setAttribute('aria-label', `Springuur, ${klok(vorig)} tot ${klok(b.van)}`); uit.push(w); }
    vorig = Math.max(vorig || 0, b.tot);
    const af = nu_ && b.tot <= m, bezig = nu_ && b.van <= m && m < b.tot, toets = isToetsBlok(b), merk = b.examen ? 'Examen' : 'Toets';
    const k = vakKleur(knop('lesblok', () => detailLes(b), b.les.vak ? vakTegel(b.les.vak, true) : icoonTegel('kalender'), el('span', 'groei', el('b', '', b.les.vak ? kortVak(b.les.vak) : naamBlok(b)), ' ', el('span', '', klok(b.van)))), b.les.vak || '');
    k.setAttribute('aria-label', [naamBlok(b), `${klok(b.van)} tot ${klok(b.tot)}`, plaats(b.les.lokaal), toets && merk.toLowerCase(), af ? 'voorbij' : bezig ? 'nu bezig' : ''].filter(Boolean).join(', '));
    const li = el('li', af ? 'af_' : bezig ? 'nu_' : '', k, el('small', '', af ? teken_('vink') : bezig ? 'Nu' : toets ? merk : '')); li.lastChild.setAttribute('aria-hidden', 'true'); if (bezig) k.setAttribute('aria-current', 'time'); li.style.flexGrow = Math.max(20, b.tot - b.van); uit.push(li);
  }
  const lijst_ = el('ol', 'lesrij' + (uit.some(n => n.lastChild.textContent || n.lastChild.firstElementChild) ? '' : ' kaal_'), ...uit);
  return el('div', 'lesvak', el('div', 'leskop', el('b', '', hoofd(dagNaam(d))), el('span', '', nu_ ? 'Uit om ' + klok(Math.max(...l.map(b => b.tot))) : `${klok(l[0].van)} tot ${klok(Math.max(...l.map(b => b.tot)))}`)), lijst_);
}

// ---------- de delen van Vandaag ----------
let tasOpen = false;
// Een toets of iets dat mee moest, is geen werk meer zodra het moment voorbij is.
const alGeweest = t => ['Toets', 'Meebrengen'].includes(soortTaak(t)) && !t.heleDag && new Date(t.tot || t.van) < new Date();
const laterDeel = (l, kort, rechts) => deel(kort ? 'Later' : 'Binnenkort', rechts, ...l.slice(0, kort ? 3 : 5).map(taakRij), l.length > 5 ? deelKnop(`Nog ${l.length - (kort ? 3 : 5)} in je agenda`, () => { agBeeld = 'lijst'; gaNaar('agenda'); }) : null);
// Wie enkel een deel aan- of uitzette, bewaarde vroeger de standaardvolgorde mee. Dat is geen eigen keuze.
const eigenVolgorde = () => { const l = (inst.vandaag?.volgorde || []).filter(k => VDELEN[k] && k !== 'later'), s = l.join(); return s === VSTANDAARD.join() || s === ['nieuwepunten', ...VSTANDAARD.filter(k => k !== 'nieuwepunten')].join() ? [] : l; };
const laterApart = () => smal() && !eigenVolgorde().length;
const VDELEN = {
  alarm: () => {
    const l = !aan('punten') ? [] : isHoger() ? hAlarmen(hVakken()) : vakAlarmen(cijfers()); if (!l.length) return null;
    const erg = l.filter(x => x.alarm === 'tekort').length;
    return deel(erg ? 'Let op' : 'Onder je doel', l.length > 3 ? `${l.length} vakken` : '', ...l.sort((a, b) => (b.alarm === 'tekort') - (a.alarm === 'tekort')).slice(0, 3).map(x => rij_(vakTegel(x.naam), vakKaal(x.naam), x.alarm === 'tekort' || isHoger() ? ALARM[x.alarm] : `Je doel is ${pct(doelVak(x.naam))}`, el('b', 'score', x.waarde), x.open)));
  },
  les: () => {
    if (!aan('agenda')) return onderdeel('agenda', () => null);
    return vandaagStaat().volg || vandaagStaat().l.length ? null : deel('Je lessen', '', el('p', 'stil_', 'Er staan nog geen lessen in je agenda.')); // je lessen staan in de kop
  },
  binnenkort: (stuk = laterApart() ? 'eerst' : 'alles') => {
    if (!aan('agenda')) return null;
    const p = examenNu(), bij = new Set(p ? examenLijst(p).flatMap(e => e.leden) : []), alle = takenOpen().filter(e => nogOpen(e) && !bij.has(e.id) && !alGeweest(e)), volg = volgendeSchooldag(), grens = volg ? +volg.d : +dag0(Date.now() + 864e5);
    const nu_ = alle.filter(e => tijdVan(e).dag === +dag0(new Date())), bijna = alle.filter(e => +dag0(e.van) > +dag0(new Date()) && +dag0(e.van) <= grens), later = alle.filter(e => +dag0(e.van) > grens);
    const nieuw_ = BEKIJK ? '' : deelKnop('+ Taak', () => bewerk('agenda', null, { soort: 'taak' })), uit = [];
    if (stuk === 'later') return later.length && (nu_.length || bijna.length) ? laterDeel(later, true, '') : null;
    if (nu_.length) uit.push(deel('Vandaag nog', nieuw_, ...nu_.map(taakRijKort)));
    if (bijna.length) uit.push(deel('Tegen ' + (volg ? dagNaam(volg.d) : 'morgen'), uit.length ? '' : nieuw_, ...bijna.map(volg ? taakRijKort : taakRij)));
    if (later.length && (stuk === 'alles' || !uit.length)) uit.push(laterDeel(later, !!uit.length, uit.length ? '' : nieuw_));
    if (!uit.length && p) return null; // tijdens de examens geen leeg blok
    if (!uit.length) uit.push(deel('Te doen', nieuw_, el('p', 'stil_', 'Niets te doen. Geniet ervan.')));
    const doos = el('div', 'deelgroep', ...uit); return doos;
  },
  // Op gsm, in de standaardvolgorde, komt Later pas na je punten en berichten.
  later: () => VDELEN.binnenkort('later'),
  leren: () => leerVandaag(),
  boekentas: () => {
    if (!aan('agenda') || !aan('boekentas')) return null;
    const kaart_ = boekentasKaart(); if (!kaart_) return null;
    const vakken = [...kaart_.querySelectorAll('[data-tas]')]; kaart_.querySelector('h3').remove();
    const sub = el('span', 'knip'), tel = el('b', 'tasgetal'), pijl_ = el('span', 'klappijl', teken_('M6 9.500l6 6 6-6'));
    const kop = knop('regelrij vlak', () => { tasOpen = !tasOpen; doos.classList.toggle('open', tasOpen); kop.setAttribute('aria-expanded', tasOpen); }, icoonTegel('tas'), el('span', 'groei', el('b', '', 'Boekentas'), sub), tel, pijl_);
    const stand_ = () => { const af = vakken.filter(x => x.checked).length, nog = vakken.filter(x => !x.checked).map(x => x.closest('label').querySelector('.tasnaam').textContent); tel.textContent = af === vakken.length ? '' : `${af} van ${vakken.length}`; sub.textContent = nog.length ? 'Nog: ' + nog.join(', ').toLowerCase() : 'Alles zit erin'; doos.classList.toggle('klaar_', !nog.length); };
    const doos = el('section', 'deel tasdeel' + (tasOpen ? ' open' : ''), kop, el('div', 'klap', el('div', '', kaart_))); kop.setAttribute('aria-expanded', tasOpen);
    kaart_.addEventListener('change', stand_); kaart_.addEventListener('click', () => requestAnimationFrame(stand_)); stand_(); return doos;
  },
  examens: () => examenDeel(),
  nieuwepunten: () => {
    if (!aan('punten') || isHoger()) return null;
    // Gsm: een vlak in de kleur van het vak. Laptop: bij Laatste punten, of hier als dat deel uit staat.
    if (smal()) { const l = versePunten(); return l.length ? el('section', 'deel npdeel', puntVlak(l[0]), l.length > 1 ? knop('npmeer', () => { tabOrde = { k: 'datum', om: -1 }; vakNaar('tabel'); }, el('span', 'nptegels', ...[...new Set(l.slice(1).map(p => p.vak))].slice(0, 3).map(v => vakTegel(v))), el('b', 'groei', l.length === 2 ? 'Nog een nieuw punt' : `Nog ${l.length - 1} nieuwe punten`), teken_('pijl')) : null) : null; }
    const l = vandaagWeg().has('punten') ? nieuwePunten() : []; return l.length ? deel(l.length === 1 ? 'Nieuw punt' : 'Nieuwe punten', l.length > 4 ? `${l.length} nieuw` : '', ...l.slice(0, 4).map(p => puntRij(p, true))) : null;
  },
  punten: () => {
    if (!aan('punten')) return null;
    if (isHoger()) { const her = hVakken().filter(v => hogerVak(v).status === 'tweedezit'); return her.length ? deel('2e zit', '', ...her.map(v => rij_(vakTegel(v.naam), v.naam, `${getal(Number(v.sp) || 0)} studiepunten`, el('b', 'score', punt20(hogerVak(v).punt)), () => bewerk('hvak', v)))) : mijnVakken().length ? null : deel('Je vakken', '', el('p', 'stil_', 'Voeg je vakken toe om je gemiddelde te volgen.'), knop('knop stil', nieuwVak, '+ Vak')); }
    // Wat pas binnenkwam staat eerst, met wat het deed. Wat al in het vlak bovenaan staat (gsm), komt hier niet nog eens.
    const metEffect = !vandaagWeg().has('nieuwepunten'), vlak = new Set(smal() && metEffect ? versePunten().map(p => p.id) : []), nieuw = metEffect ? nieuwePunten().filter(p => !vlak.has(p.id)) : [], er = new Set(nieuw.map(p => p.id));
    const over = [...nieuw, ...opDatum(cijfers().punten).filter(p => !er.has(p.id) && !vlak.has(p.id))].slice(0, Math.min(4, Math.max(3, nieuw.length)));
    return over.length ? deel('Laatste punten', deelKnop('Alles', () => gaNaar('punten')), ...over.map(p => puntRij(p, er.has(p.id)))) : null;
  },
  berichten: () => { const l = ongelezenBerichten().sort((a, b) => (b.datum || '').localeCompare(a.datum || '')); return l.length ? deel('Nieuwe berichten', l.length > 3 ? `${l.length} nieuw` : '', ...l.slice(0, 3).map(b => rij_(rondje(b.van), b.van || 'Smartschool', b.onderwerp || '(geen onderwerp)', el('small', '', kort(b.datum)), () => openBericht(b.id)))) : null; },
  // Eigen datums en de volgende vrije dagen samen. Toetsen staan al bij je taken.
  aftellen: () => {
    if (!aan('aftellen')) return null;
    const vrij = vandaagWeg().has('vakantie') ? null : vrijRij(), l = aftelLijst().filter(a => a.id).slice(0, 4); if (!l.length && !vrij) return null;
    return deel('Aftellen', BEKIJK ? '' : deelKnop('+ Datum', () => aftelVenster()), vrij, ...l.map(a => { const r = rij_(icoonTegel('vlag'), a.naam, hoofd(lang(a.datum)), el('b', 'dagen', dagenTekst(inDagen(a.datum)))); if (!BEKIJK) { metMenu(r, () => [['Verwijderen', () => doe(() => bewaarInst({ aftellers: inst.aftellers.filter(x => x.id !== a.id) })), true]]); r.append(meerKnop(r._menu, a.naam)); } return r; }));
  },
  vakantie: () => { const v = aan('aftellen') && !vandaagWeg().has('aftellen') ? null : vrijRij(); return v && deel('Volgende vrije dagen', '', v); },
  streak: () => {
    if (BEKIJK || !aan('focus') || !aan('streak')) return null;
    const dagen = actieveDagen(), n = streak(dagen, dagSleutel(new Date())), al = dagen.has(dagSleutel(new Date()));
    return deel('Studeren', '', rij_(icoonTegel('vuur'), n ? (n === 1 ? '1 dag op rij' : `${n} dagen op rij`) : 'Begin een reeks', al ? 'Vandaag telt al mee' : '15 min leren telt al', el('span', 'knoppil', 'Focus'), () => gaNaar('focus')));
  },
  kpis: () => {
    if (!aan('punten')) return null;
    if (isHoger()) { const o = hogerOverzicht(hVakken()); return o.gemiddelde === null ? null : deel('Overzicht', '', rij_(icoonTegel('punt'), 'Gemiddelde', `${getal(o.spBehaald)} van ${getal(o.spTotaal)} studiepunten`, el('b', 'score', `${getal(o.gemiddelde)}/20`), () => gaNaar('punten'))); }
    const c = cijfers(); if (c.totaal === null) return null; const a = c.rang[0], z = c.rang.at(-1);
    return deel('Overzicht', '', rij_(icoonTegel('punt'), 'Totaal', `Gemiddelde van ${c.vakken.filter(v => v.totaal !== null).length} vakken`, el('b', 'score', pct(c.totaal, doelVan('totaal'))), () => gaNaar('punten')), ...(a && z && a !== z ? [[a, 'Je sterkste vak'], [z, 'Je zwakste vak']].map(([v, t]) => rij_(vakTegel(v.naam), vakKaal(v.naam), t, el('b', 'score', pct(v.totaal)), () => openVak(v.naam))) : []));
  }
};
function vrijRij() {
  if (!aan('agenda') || vrijOp(dag0(new Date()))) return null;
  const p = vrijPeriodes().filter(x => !x.uren).find(x => x.van > dagSleutel(new Date()));
  return p ? rij_(icoonTegel('zon'), p.naam, p.van === p.tot ? hoofd(volDatum(p.van + 'T12:00')) : `${dagKort(p.van)} tot en met ${dagKort(p.tot)}`, el('b', 'dagen', dagenTekst(inDagen(p.van + 'T12:00'))), p.item ? () => detailItem(p.item) : null) : null;
}
const rondje = van => { const r = el('span', 'vt rond_ om'); r.dataset.l = (van || '?').trim()[0]?.toUpperCase() || '?'; r.setAttribute('aria-hidden', 'true'); r.style.setProperty('--vk', RESTKLEUR[[...(van || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % RESTKLEUR.length]); r.style.setProperty('--op', '#FFFFFF'); return r; };
// Wat deed dit punt met je gemiddelde? Zelfde berekening als overal (punteffect.js), telkens in het semester van het punt.
const effectVan = p => puntEffect(jaarPunten(), [p], inst.aandeel, doelVak(p.vak || 'Zonder vak'));
const effectNode = (e, p, klas) => { const z = effectZin(e, kortVak(p.vak)), i = e.soort === 'anders' ? z.lastIndexOf(e.naar) : -1; return i < 0 ? el('span', klas, z) : el('span', klas, z.slice(0, i), el('b', '', e.naar)); };
// In het vlak bovenaan op gsm: wat vandaag of gisteren binnenkwam en je nog niet opende.
const versePunten = () => nieuwePunten().filter(p => dag0(new Date()) - dag0(p.toegevoegd) <= 25 * 36e5);
function puntVlak(p) {
  const e = effectVan(p), k = vakKleur(knop('npvlak', () => detailPunt(p), vakTegel(p.vak, false), el('span', 'groei', el('span', '', 'Nieuw punt'), el('b', '', hoofd(p.titel || 'Toets'))), el('b', 'npscore', p.score), e ? effectNode(e, p, 'npzin') : null), p.vak);
  k.dataset.flip = 'k' + p.id; return metOpen(metMenu(k, () => puntActies(p)), 'p' + p.id, () => detailPunt(p));
}
function puntRij(p, nieuw_) {
  const e = nieuw_ && effectVan(p), r = rij_(vakTegel(p.vak), p.titel || 'Toets', [vakKaal(p.vak), kort(p.datum)].filter(Boolean).join(', '), inWoorden(p) ? null : el('b', 'score', p.score || '–'), () => detailPunt(p)); if (inWoorden(p)) r.querySelector('.groei').append(el('span', 'puntwoord', p.score)); if (e) r.querySelector('.groei').append(effectNode(e, p, 'npregel'));
  r.dataset.flip = 'k' + p.id; return metOpen(metMenu(r, () => puntActies(p)), 'p' + p.id, () => detailPunt(p));
}

// ---------- volgorde en tonen ----------
const VSTANDAARD = ['les', 'leren', 'binnenkort', 'nieuwepunten', 'alarm', 'boekentas', 'examens', 'punten', 'berichten', 'aftellen', 'vakantie', 'streak', 'kpis'];
// Gsm: eerst wat vandaag en morgen telt, dan je punten en berichten, en pas daarna wat later komt.
const VGSM = ['les', 'binnenkort', 'leren', 'boekentas', 'nieuwepunten', 'punten', 'berichten', 'later', 'alarm', 'examens', 'aftellen', 'vakantie', 'streak', 'kpis'];
const VNAAM = () => ({ les: 'Je lessen', binnenkort: 'Te doen', leren: 'Leren', nieuwepunten: 'Nieuwe punten', alarm: 'Let op', boekentas: 'Boekentas', examens: 'Examens', punten: isHoger() ? '2e zit' : 'Laatste punten', berichten: 'Nieuwe berichten', aftellen: 'Aftellen', vakantie: 'Vrije dagen', streak: 'Studeren', kpis: 'Overzicht' });
const vandaagWeg = () => new Set([...(inst.vandaag?.uit || []), ...(inst.vandaag?.aan ? [] : ['kpis'])]); // het overzicht staat al bij Vakken: enkel als je het zelf aanzet
function vandaagVolgorde() {
  const eigen = eigenVolgorde(), uit = [...eigen];
  const x = eigen.length ? null : examenStand(); if (x?.volg && inDagen(x.alles[0].van) <= 3) return ['les', 'examens', ...(laterApart() ? VGSM : VSTANDAARD).filter(k => k !== 'les' && k !== 'examens')]; // tijdens de examens komen ze naar voren
  if (laterApart()) return VGSM;
  VSTANDAARD.forEach((k, i) => { if (!uit.includes(k)) uit.splice(eigen.length ? Math.min(i, uit.length) : uit.length, 0, k); });
  return uit;
}
const zetDeel = (k, wel) => { const weg = vandaagWeg(); wel ? weg.delete(k) : weg.add(k); const w = { ...inst.vandaag, uit: [...weg], aan: true }; inst.vandaag = w; teken(); bewaarInst({ vandaag: w }).catch(e => meldFout('Niet gelukt: ' + e.message)); };
const vandaagDelen = () => { const weg = vandaagWeg(); return vandaagVolgorde().filter(k => !weg.has(k === 'later' ? 'binnenkort' : k)).map(k => { const n = VDELEN[k](); if (n) n.dataset.deel = k; return n; }).filter(Boolean); };
const vandaagHoog = d => 1.3 + d.querySelectorAll('.lestegel,.taakrij,.regelrij,.examenregel,p').length;
const vandaagVerdeel = (delen, n) => { const kol = Array.from({ length: n }, () => []), h = Array(n).fill(0); for (const d of delen) { const i = h.indexOf(Math.min(...h)); kol[i].push(d); h[i] += vandaagHoog(d); } return kol; };
// Kwam er langer dan een dag niets uit Smartschool? Dan staat dat helemaal onderaan, in het klein. Nooit gekoppeld of vakantie: niets.
function oudRegel(nu = new Date()) {
  if (isHoger() || BEKIJK || !gekoppeld || !laatstOpgehaald || nu - Date.parse(laatstOpgehaald) <= 864e5 || vrijOp(nu)) return null;
  const d = new Date(laatstOpgehaald), n = Math.round((dag0(nu) - dag0(d)) / 864e5), dag = n <= 1 ? 'gisteren' : 'op ' + d.toLocaleDateString('nl-BE', n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  return el('p', 'oudregel', `Bijgewerkt ${dag}. Open Chrome op je laptop.`);
}
function vandaagTeken() {
  if (!agenda().length && !lijst('punt').length && !BEKIJK) return [legeStart()];
  const delen = vandaagDelen();
  if (smal()) return [el('div', 'vandaagrij', ...delen), oudRegel()].filter(Boolean);
  // Laptop: elk deel komt in de kortste kolom, zo sluiten ze mooi aan.
  const breed_ = $('scherm').clientWidth || innerWidth - 280, n = breed_ > 900 ? 3 : breed_ > 560 ? 2 : 1;
  return [el('div', 'vandaagkol k' + n, ...vandaagVerdeel(delen, n).map(k => el('div', '', ...k))), oudRegel()].filter(Boolean);
}
function legeStart() {
  const taak = klas => knop(klas, () => bewerk('agenda', null, { soort: 'taak' }), '+ Taak');
  if (isHoger()) return el('section', 'deel legestart', leegTekening('vakken'), el('h3', '', 'Begin met je vakken'), el('p', '', 'Voeg je vakken en je deadlines toe. Dan zie je hier elke dag wat er telt.'), el('div', 'knoppen', knop('knop', nieuwVak, '+ Vak'), taak('knop stil')));
  return el('section', 'deel legestart', leegTekening('agenda'), el('div', '', el('h3', '', 'Nog niets te doen'), el('p', 'stil_', 'Zet je eerste taak of toets erin.')), taak('knop'), koppelRegel());
}
// Laptop: wat bij Vandaag hoort, staat in de zijbalk. Wat je op Vandaag ziet, kies je op één plek: Profiel, Vandaag.
function meerZij() {
  if (BEKIJK) return []; const naar = (naam, d, doe_, hier) => { const k = knop('zijkeus', doe_, ikoon(d), naam); if (hier) k.setAttribute('aria-current', 'page'); return k; };
  return [['Meer', ...[aan('focus') && naar('Focus', TEKEN.klok, () => gaNaar('focus'), scherm === 'focus'), aan('agenda') && aan('boekentas') && !isHoger() && naar('Boekentas', TEKEN.tas, naarBoekentas), zichtbaar('examens') && naar('Examens', TEKEN.potlood, () => gaNaar('examens'), scherm === 'examens'), naar('Vandaag indelen', 'M4 7h9M17 7h3M15 4.500v5M4 17h3M11 17h9M9 14.500v5', () => { gaNaar('profiel'); instelOpen('vandaag'); })].filter(Boolean)]];
}
// Staat je boekentas voor morgen op Vandaag, dan gaat ze daar open. Anders kies je wat er per vak in moet.
function naarBoekentas() {
  const er = !vandaagWeg().has('boekentas') && VDELEN.boekentas(); if (!er) { gaNaar('profiel'); return instelOpen('boekentas'); }
  tasOpen = true; if (scherm === 'vandaag') teken(); else gaNaar('vandaag');
  const n = $('scherm').querySelector('.tasdeel'); n?.scrollIntoView({ behavior: rustig() ? 'auto' : 'smooth', block: 'center' }); n?.querySelector('button')?.focus({ preventScroll: true });
}

// De kop loopt mee met de klok. Begint of eindigt er een les, dan tekent heel het scherm opnieuw.
let vandaagStand = '';
const standNu = () => { const s = vandaagStaat(); return [dagSleutel(s.nu), s.bezig?.van, s.straks?.van, s.avond, s.nu.getHours() < 11].join('|'); };
setInterval(() => {
  if (typeof geladen === 'undefined' || !geladen || scherm !== 'vandaag' || document.hidden) return;
  const s = standNu(); if (s !== vandaagStand) { if (magTekenen()) { teken(); } return; }
  const oud = $('koponder').querySelector('.nubalk i'); if (oud) { const k = vandaagKop().onder; oud.style.width = k.querySelector('.nubalk i').style.width; const t = $('koponder').querySelector('.nutijd'); if (t) t.textContent = k.querySelector('.nutijd')?.textContent || ''; const g = $('koponder').querySelector('.nunog'); if (g) g.textContent = k.querySelector('.nunog')?.textContent || ''; }
}, 15000);
