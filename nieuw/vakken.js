// Vakken: overzicht met balken, een vak open, grafiek, tabel, wat als, rapport en bestanden.
// Wordt vóór het opstarten geladen, na app.js-functies: hier staan enkel functies en kleine toestand.
let vakSorteer = (() => { try { return localStorage.getItem('gradus-vaksorteer') || 'hoog'; } catch (_) { return 'hoog'; } })();
let lijnVak = null, tabOrde = { k: 'datum', om: -1 }, tabWeg = new Set(), tabVak = '', typeWeg = new Set();
let alsStand = new Map(), alsExtra = null, nodigKeuze = {};

const MAAND = d => new Date(d).toLocaleDateString('nl-BE', { month: 'long' });
const dagMaand = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' }) : '';
const datumKort = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }).replace('.', '') : '';
// "Biologie + en labo (3)" en "Biologie" zijn hetzelfde vak.
const losseSleutel = n => vakSleutel(vakKaal(n).replace(/\s+en\s+labo$/i, ''));
const zelfdeVak = (a, b) => losseSleutel(a) === losseSleutel(b);
const soortPunt = p => isPWpunt(p) ? 'Proefwerk' : 'Dagelijks werk';
const semNaam = () => periode ? 'semester ' + periode : 'heel het jaar';
// Op Smartschool heet een vak vaak anders dan bij je punten ("LO - G1-G2-G3", "AARDR 5D"). Zoek de beste kandidaat:
// eerst dezelfde naam, dan hetzelfde soort vak, met voorrang voor je eigen klas en jaar.
const vakSoort = n => { const t = String(n || '').replace(/\bbio\b/i, 'biologie'); return VAKSTIJL.findIndex(([x]) => x.test(t)); };
function vakRecord(naam) {
  const l = mijnVakken(), zelf = l.find(v => v.naam === naam) || l.find(v => vakSleutel(v.naam) === vakSleutel(naam)) || l.find(v => zelfdeVak(v.naam, naam)); if (zelf) return zelf;
  const s = vakSoort(naam); if (s < 0) return null;
  const klas = String(inst.klas || '').toLowerCase().replace(/\s/g, ''), jaar = klas.match(/\d/)?.[0];
  const score = v => { const n = v.naam.toLowerCase().replace(/\s/g, ''), c = v.naam.match(/\b[1-7](?=\D|$)/)?.[0]; return (klas && n.includes(klas) ? 4 : 0) + (jaar && c ? (c === jaar ? 1 : -2) : 0) - (/examen|\{|\|/i.test(v.naam) ? 3 : 0) - v.naam.length / 100; };
  return l.filter(v => vakSoort(v.naam) === s).sort((a, b) => score(b) - score(a))[0] || null;
}
// De vakken uit je lessenrooster van de laatste en komende weken, plus wat je zelf toevoegde.
function lesVakken() { const nu = Date.now(), uit = new Map(); for (const e of agenda()) if (e.soort === 'les' && e.vak && Math.abs(new Date(e.van) - nu) < 45 * 864e5 && !uit.has(losseSleutel(e.vak))) uit.set(losseSleutel(e.vak), e.vak); return [...uit.values()]; }
function vakKoppels() { const m = new Map(); for (const n of [...new Set([...lijst('punt').map(p => p.vak).filter(Boolean), ...lesVakken()])]) { const r = vakRecord(n); if (r && !m.has(r.id)) m.set(r.id, n); } return m; }
let koppels = new Map();
const mapNaam = v => v ? koppels.has(v.id) ? vakKaal(koppels.get(v.id)) : v.naam.replace(/[{}|]/g, '').trim() || v.naam : '';
const rond1 = x => Math.round(x);

// ---------- verandering: vergeleken met het einde van de vorige maand waarin je punten kreeg ----------
function verandering(reeks) {
  const l = reeks.filter(p => p.datum); if (l.length < 2) return null;
  const m = l.at(-1).datum.slice(0, 7), oud = l.filter(p => p.datum.slice(0, 7) < m).at(-1);
  return oud ? { n: rond1(l.at(-1).totaal) - rond1(oud.totaal), maand: MAAND(oud.datum), was: oud.totaal } : null;
}
const verschilTekst = n => n === 0 ? 'gelijk' : (n > 0 ? '+' : '−') + Math.abs(n) + '%';

// ---------- wisselen van beeld ----------
const VAKBEELD = { overzicht: ['Overzicht', 'M4 6h16M4 12h11M4 18h7'], grafiek: ['Grafiek', 'M4 4v16h16M7.500 15l4-5 3 3 5-7'], tabel: ['Alle punten', 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14'], watals: ['Simulatie', 'M4 8h9M19 8h1M16 5.500v5M4 16h1M11 16h9M8 13.500v5'], rapport: ['Rapport', 'M6 3h9l4 4v14H6zM14.500 3.500V8H19M9 13h7M9 17h5'], bestanden: ['Bestanden', 'M4 6h6l2 2.500h8V19H4z'] };
const vakBeelden = () => [...(zichtbaar('punten') ? ['overzicht', ...(isHoger() ? [] : [aan('grafieken') && 'grafiek', 'tabel', aan('halen') && 'watals', lijst('rapport').length && 'rapport'])] : []), zichtbaar('bestanden') && 'bestanden'].filter(Boolean);
const vakBeeldNu = () => scherm === 'bestanden' ? 'bestanden' : vakBeelden().includes(weergave) ? weergave : 'overzicht';
function vakNaar(b) {
  detail = false; zoek = ''; pad = [];
  if (b === 'bestanden') scherm = 'bestanden'; else { scherm = 'punten'; weergave = b; }
  teken(); naarHoogte(0);
}
// De drie vakken die je het laatst opende, voor bij het zoeken. Enkel op dit toestel en van wie aangemeld is; bij afmelden zijn ze weg.
const LAATST = 'gradus-laatste-vakken', laatsteVakken = () => { const b = bewaard(LAATST); return b?.wie === gebruiker?.id && aan('punten') && !isHoger() ? b.l.filter(n => cijfers().vakken.some(v => v.naam === n)).slice(0, 3) : []; };
const onthoudVak = naam => { if (BEKIJK || VOORBEELD || !gebruiker) return; const b = bewaard(LAATST); zetBewaard(LAATST, { wie: gebruiker.id, l: [naam, ...(b?.wie === gebruiker.id ? b.l : []).filter(n => n !== naam)].slice(0, 6) }); };
function openVak(naam) {
  onthoudVak(naam);
  if (smal()) lijstStand = scherm === 'punten' ? schuiver().scrollTop : 0;
  gekozenVak = naam; weergave = 'overzicht'; scherm = 'punten'; zoek = ''; detail = smal(); teken(); naarHoogte(0);
}
const vakIsOpen = () => scherm === 'punten' && detail && smal() && vakBeeldNu() === 'overzicht' && !isHoger();
const terugNaarVakken = () => { detail = false; teken(); naarHoogte(lijstStand); };

function vakkenZij() {
  const b = vakBeeldNu(), uit = [], l = vakBeelden();
  if (l.length > 1) uit.push(['Bekijken', ...l.map(k => { const n = knop('zijkeus', () => vakNaar(k), ikoon(VAKBEELD[k][1]), VAKBEELD[k][0]); if (k === b) n.setAttribute('aria-current', 'page'); return n; })]);
  const vink = (naam, set, s) => zijVink(naam, !set.has(s), w => { w ? set.delete(s) : set.add(s); teken(); }, 'rustig_');
  if (b === 'overzicht' && !isHoger() && cijfers().vakken.length > 1) uit.push(['Volgorde', ...[['hoog', 'Hoogste eerst'], ['az', 'Van A tot Z']].map(([w, n]) => { const k = knop('zijkeus', () => { vakSorteer = w; try { localStorage.setItem('gradus-vaksorteer', w); } catch (_) {} teken(); }, ikoon(w === 'hoog' ? 'M7 5v14M4 16l3 3 3-3M13 7h7M13 12h5M13 17h3' : 'M7 5v14M4 16l3 3 3-3M14 11l3-7 3 7M15 9h4M14 14h6l-6 6h6'), n); if (vakSorteer === w) k.setAttribute('aria-current', 'true'); return k; })]);
  if (b === 'tabel') uit.push(['Tonen', vink('Dagelijks werk', tabWeg, 'DW'), vink('Proefwerken', tabWeg, 'PW')]);
  if (b === 'bestanden' && lijst('bestand').length) uit.push(['Tonen', ...Object.entries(BESTANDSOORT).map(([s, n]) => vink(n, typeWeg, s))]);
  return uit;
}
// Op gsm staan vier beelden als één balk onder de kop. De grafiek staat bovenaan Punten, Wat als zit achter een knop.
const GSMBEELD = ['overzicht', 'tabel', 'rapport', 'bestanden'], achterPunten = b => smal() && ['grafiek', 'watals'].includes(b);
function vakChips() {
  const b = vakBeeldNu(), l = GSMBEELD.filter(k => vakBeelden().includes(k)); if (!smal() || l.length < 2 || achterPunten(b)) return null;
  const n = el('nav', 'seg vakseg', ...l.map(k => { const c = knop('', () => vakNaar(k), VAKBEELD[k][0]); c.setAttribute('aria-pressed', k === b); return c; }));
  n.setAttribute('aria-label', 'Bekijken'); return n;
}

// ---------- kop ----------
function periodeSeg() {
  const sem = isHoger() ? [1, 2] : [...new Set([...jaarPunten().map(semesterVan), Number(huidigSemester())])].filter(Boolean).sort();
  const n = el('div', 'seg delen periodeseg', ...[...sem.map(s => [String(s), 'Semester ' + s]), ['', 'Heel jaar']].map(([w, t]) => { const k = knop('', () => { periode = w; alsStand.clear(); teken(); }, t); k.setAttribute('aria-pressed', periode === w); return k; }));
  n.setAttribute('role', 'group'); n.setAttribute('aria-label', 'Periode'); return n;
}
// Op gsm is de kop in elke tab van Vakken even hoog: titel en regel eronder op één lijn, daaronder één balk. Zo springen de tabs niet.
function vakkenKop() { const k = vakkenKop_(); return smal() && !isHoger() && !k.terug ? { ...k, eenregel: true } : k; }
function vakkenKop_() {
  const b = vakBeeldNu(), gsm = smal();
  if (isHoger()) return hogerKop();
  const c = cijfers(), met = c.vakken.filter(v => v.totaal !== null);
  if (vakIsOpen()) { const v = vakNu(c); return { titel: vakKaal(v.naam), sub: vakOnder(v), kleur: kleurVan(v.naam), op: tekstOp(kleurVan(v.naam)), terug: terugNaarVakken, rechts: v.totaal === null ? null : el('b', 'kopgetal', pct(v.totaal, doelVak(v.naam))) }; }
  const deel_ = { delen: gsm ? periodeSeg() : null, knoppen: gsm ? [] : [periodeSeg()] };
  const terug = achterPunten(b) ? { terug: () => { lijnVak = null; lijnen = []; vakNaar('overzicht'); } } : {};
  if (b === 'grafiek') return { titel: 'Je evolutie', sub: hoofd(semNaam()), ...deel_, ...terug };
  if (b === 'tabel') { const n = tabPunten(c).length; return { titel: 'Alle punten', sub: n ? telTekst(n, 'punt', 'punten') + ' van ' + semNaam() : 'Nog geen punten', delen: deel_.delen, knoppen: gsm ? [] : [n ? knop('nupil csvknop', naarExcel, ikoon('M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14'), 'Exporteren naar Excel') : null, periodeSeg()] }; }
  if (b === 'watals') return { titel: 'Simulatie', sub: 'Test punten. Er wordt niets opgeslagen.', delen: null, knoppen: alsStand.size && !gsm ? [knop('nupil', () => { alsStand.clear(); teken(); }, 'Opnieuw')] : [], ...terug };
  if (b === 'rapport') { const r = rapportNu(); if (gsm) return { titel: 'Rapport', sub: [r.klas, r.datum && dagMaand(r.datum)].filter(Boolean).join(', '), delen: rapportSeg() }; return { titel: r.naam || r.titel || 'Rapport', sub: [r.klas, r.schooljaar, r.datum && dagMaand(r.datum)].filter(Boolean).join(', '), knoppen: r.link && !gsm ? [isSchoolBestand({ url: r.link }) ? schoolLink(buiten('Origineel rapport', r.link, 'nupil'), schoolVanRapport(r)) : buiten('Origineel rapport', r.link, 'nupil')] : [], delen: null }; }
  if (gsm) deel_.delen = semMetWatAls(c);
  if (!met.length) return { titel: 'Punten', sub: 'Nog geen punten' + (gsm ? '' : ' van ' + semNaam()), ...deel_ };
  const d = verandering(totaalVerloop(c.punten)), doel = doelVan('totaal'), metDoel = met.filter(v => doelVak(v.naam)), gehaald = metDoel.filter(v => v.totaal >= doelVak(v.naam) - 1e-9).length;
  const zinnen = [d && (d.n ? `was ${pct(d.was, doel)} in ${d.maand}` : `Gelijk met ${d.maand}`), doel ? `doel ${getal(doel)}%` : metDoel.length ? `${gehaald} van je ${metDoel.length} ${metDoel.length === 1 ? 'doel' : 'doelen'} gehaald` : !d && telTekst(met.length, 'vak', 'vakken')].filter(Boolean);
  return gsm ? { titel: pct(c.totaal, doel), sub: ['Gemiddeld', ...zinnen.slice(-1)].join(', ').replace('Gelijk', 'gelijk'), ...deel_ } : { titel: pct(c.totaal, doel) + ' gemiddeld', sub: hoofd(zinnen.join(', ')), ...deel_ };
}

// ---------- overzicht: een balk per vak ----------
const vakNu = c => c.vakken.find(v => v.naam === gekozenVak) || (gekozenVak ? c.vakken.find(v => zelfdeVak(v.naam, gekozenVak)) || { naam: gekozenVak, eigen: [], totaal: null, dw: null, pw: null } : null) || vakVolgorde(c)[0];
const vakVolgorde = c => vakSorteer === 'az' ? c.vakken : [...c.vakken].sort((a, b) => (b.totaal ?? -1) - (a.totaal ?? -1) || a.naam.localeCompare(b.naam, 'nl'));
// Sommige punten zijn woorden ("Voldoende, maar voor verbetering vatbaar"): die komen onder de titel, niet in de cijferkolom.
const inWoorden = p => !!p.score && !leesScore(p.score) && p.score.length > 7;
const laatstePunt = v => { const l = opDatum(v.eigen); return l.find(p => leesScore(p.score)) || l.find(p => p.score); };
// De naam staat twee keer: gewoon op de lege baan, en als tekening in de vakkleur waar de balk loopt. Zo blijft hij altijd leesbaar.
function vakBalk(naam, procent, onder) {
  const kleur_ = kleurVan(naam), laag = klas => el('span', 'balklaag ' + klas, vakTegel(naam, klas === 'leeg_'), el('span', 'groei', ...[['b', kortVak(naam)], ['span', onder]].map(([t, w]) => { if (!w) return null; if (klas === 'leeg_') return el(t, '', w); const x = el(t, ''); x.dataset.l = w; return x; })));
  const vol = laag('vol_'), n = vakKleur(el('span', 'vakbalk', laag('leeg_'), vol), naam), p = Math.max(0, Math.min(100, procent || 0)); vol.setAttribute('aria-hidden', 'true');
  n.style.setProperty('--w', p + '%'); if (!p) vol.hidden = true;
  return n;
}
// Je doel staat in woorden naast het vak: gehaald, of hoeveel er nog bij moet.
const tekortDoel = (nu, doel) => { const r = rondVeilig(nu, doel); return Number.isInteger(r) ? Math.max(1, Math.round(doel) - r) : getal(doel - r); };
const doelStand = (nu, doel) => nu >= doel ? el('span', 'groen_ doelok', teken_('vink'), 'doel') : el('span', 'rood_', `nog ${tekortDoel(nu, doel)}%`);
function vakRij(v) {
  const p = laatstePunt(v), nieuw = v.eigen.filter(isNieuw).length, al = alarmVak(v), d = verandering(vakVerloop(v)), doel = doelVak(v.naam);
  const k = knop('vakrij_' + (!smal() && v.naam === gekozenVak ? ' gekozen' : ''), () => { v.eigen.length || smal() ? openVak(v.naam) : (gekozenVak = v.naam, teken()); },
    vakBalk(v.naam, v.totaal, p ? `${nieuw ? 'Nieuw: ' : smal() ? 'Laatste: ' : ''}${p.score}${smal() || !p.titel ? '' : ' ' + (/^\p{Lu}\p{Ll}/u.test(p.titel) ? p.titel.charAt(0).toLowerCase() + p.titel.slice(1) : p.titel)}` : 'Telt nog niet mee'),
    el('span', 'vakgetal', el('b', al === 'tekort' ? 'rood_' : '', pct(v.totaal, doel)), al === 'tekort' ? el('span', 'rood_', 'tekort') : doel && v.totaal !== null ? doelStand(v.totaal, doel) : d ? el('span', d.n > 0 ? 'groen_' : d.n < 0 ? 'rood_' : '', verschilTekst(d.n)) : null));
  k.dataset.flip = 'v' + v.naam; zegNaam(k, kortVak(v.naam) !== vakKaal(v.naam) && vakKaal(v.naam), al && al !== 'tekort' && ALARM[al].toLowerCase(), doel && (v.totaal === null || al === 'tekort' ? `doel ${getal(doel)}%` : v.totaal >= doel ? `van ${getal(doel)}% gehaald` : `tot je doel van ${getal(doel)}%`), d && (al === 'tekort' || doel ? `${verschilTekst(d.n)} sinds ${d.maand}` : `sinds ${d.maand}`), nieuw && 'nieuw punt');
  k.dataset.tip = [doel && v.totaal !== null && (v.totaal >= doel ? `Doel van ${getal(doel)}% gehaald` : `Doel ${getal(doel)}%, nog ${tekortDoel(v.totaal, doel)}% te gaan`), d && (d.n ? `${verschilTekst(d.n)} sinds ${d.maand}` : `gelijk met ${d.maand}`)].filter(Boolean).join(', '); if (!k.dataset.tip) delete k.dataset.tip;
  if (!smal() && v.naam === gekozenVak) k.setAttribute('aria-current', 'true');
  return k;
}
function zonderPunten(c) {
  const er = new Set(jaarPunten().filter(p => c.vakken.length || !p.vak).map(p => losseSleutel(p.vak))), les = lesVakken(), l = [];
  if (!c.vakken.length) er.clear();
  for (const naam of [...les, ...mijnVakken().filter(v => !v.rij?.bron || !les.length).map(v => v.naam)]) { const s = losseSleutel(naam); if (!er.has(s)) { er.add(s); l.push({ naam }); } }
  return l.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
}
function vakkenOverzicht() {
  const c = cijfers(), zonder = zonderPunten(c);
  if (!c.vakken.length && !zonder.length) return [vakChips(), geenPunten()];
  const v = vakNu(c) || { naam: zonder[0].naam, eigen: [], totaal: null }; if (!smal()) gekozenVak = v.naam;
  if (vakIsOpen()) return vakDelen(v);
  const lijst_ = el('div', 'vaklijst blijfstaan', ...(c.vakken.length ? vakVolgorde(c).map(vakRij) : [geenPunten()]),
    zonder.length ? el('section', 'deel', el('div', 'deelkop', el('h3', '', c.vakken.length ? 'Nog zonder punten' : 'Je vakken')), el('div', 'vakkenklein', ...zonder.map(x => knop('kleinvak' + (!smal() && x.naam === v.naam ? ' gekozen' : ''), () => { gekozenVak = x.naam; if (smal()) openVak(x.naam); else teken(); }, vakTegel(x.naam), el('b', '', kortVak(x.naam)))))) : null);
  return smal() ? [vakChips(), lijst_, evolutieRij(c)].filter(Boolean) : [el('div', 'vakkolommen', lijst_, el('div', 'vakpaneel_', vakBand(v), ...vakDelen(v)))];
}
// Gsm: onder je vakken één rij naar je evolutie, met een klein lijntje.
function evolutieRij(c) {
  const reeks = c.totaal !== null && aan('grafieken') ? totaalVerloop(c.punten) : []; if (reeks.length < 2) return null;
  const w = reeks.map(p => p.totaal), laag = Math.min(...w), hoog = Math.max(...w), y = v => hoog - laag < .5 ? 17 : 30 - (v - laag) / (hoog - laag) * 26, x = i => 3 + i / (w.length - 1) * 88;
  const s = svgEl('svg', { viewBox: '0 0 96 34', class: 'evolijn', 'aria-hidden': 'true' }); s.append(svgEl('polyline', { points: w.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') }), svgEl('circle', { cx: 91, cy: y(w.at(-1)).toFixed(1), r: 5 }));
  return knop('evorij', () => vakNaar('grafiek'), s, el('span', 'groei', el('b', '', 'Je evolutie'), el('span', '', pct(w[0]) === pct(w.at(-1)) ? `Je blijft op ${pct(w[0])}` : `Van ${pct(w[0])} naar ${pct(w.at(-1))}`)), ikoon(TEKEN.pijl));
}
// "Simulatie" staat op gsm naast je semester, zo duwt het je vakken niet naar beneden.
function semMetWatAls(c) {
  const seg = periodeSeg(); if (!aan('halen') || c.totaal === null) return seg; const l = [...seg.children]; if (l.length > 2) l.forEach(k => { const v = k.textContent; if (/^Semester/.test(v)) { k.setAttribute('aria-label', v); k.textContent = v.replace('Semester', 'Sem.'); } });
  const k = knop('watalsknop', () => vakNaar('watals'), ikoon(VAKBEELD.watals[1]), el('span', '', 'Simulatie')); k.setAttribute('aria-label', 'Simulatie van een punt'); return el('div', 'semrij', seg, k);
}
function geenPunten() {
  const ander = jaarPunten().length > 0;
  return el('div', 'deel legestart', leegTekening('vakken'), el('h3', '', ander ? `Nog geen punten van ${semNaam()}` : 'Nog geen punten'), el('p', 'stil_', ander ? 'Je punten van een andere periode staan er nog.' : gekoppeld ? 'Nieuwe punten op Smartschool verschijnen hier automatisch.' : 'Koppel Smartschool, of voeg zelf een punt toe.'),
    el('div', 'knoppen', ander ? knop('knop', () => { periode = ''; teken(); }, 'Toon heel het jaar') : null, BEKIJK ? null : knop(ander ? 'knop stil' : 'knop', () => bewerk('punt', null, { vak: gekozenVak, datum: dagSleutel(new Date()) }), '+ Punt')));
}

// ---------- een vak ----------
const vakToets = naam => leerTaken().find(t => zelfdeVak(t.vak, naam));
function vakOnder(v) {
  const doel = doelVak(v.naam), t = vakToets(v.naam);
  return hoofd([doel && `doel ${getal(doel)}%`, t && `${isExamenNu(t) ? 'examen' : 'toets'} ${/^\d|^(ma|di|wo|do|vr|za|zo) /.test(dagTekst(t.van)) ? 'op ' + dagMaand(t.van) : dagTekst(t.van)}`].filter(Boolean).join(', ') || (v.eigen.length ? telTekst(v.eigen.length, 'punt', 'punten') : 'nog geen punten'));
}
const vakBand = v => vakKleur(el('div', 'vakband', vakTegel(v.naam, false, 'groot'), el('div', 'groei', el('b', '', vakKaal(v.naam)), el('span', '', vakOnder(v))), v.totaal === null ? null : el('b', 'bandgetal', pct(v.totaal, doelVak(v.naam)))), v.naam);
const vakDeel = (naam, rechts, ...x) => el('section', 'deel', el('div', 'deelkop', el('h3', '', naam), typeof rechts === 'string' ? el('span', '', rechts) : rechts), ...x.filter(Boolean));

// Sleep om een doel te kiezen. De gele streep is waar je nu staat.
function doelBalk({ naam, doel, nu, zet, tijdens }) {
  const i = el('input'); Object.assign(i, { type: 'range', min: 0, max: 100, step: 1, value: rond1(doel ?? nu ?? 60) }); i.setAttribute('aria-label', 'Doel in procent');
  const tekst = el('b', 'doeltekst', ''), n = el('div', 'doelbalk' + (doel ? '' : ' leeg_'), el('span', 'doelvul'), nu === null ? null : Object.assign(el('i', 'doelnu')), tekst, i);
  if (naam) vakKleur(n, naam); else { n.style.setProperty('--vk', 'var(--nadruk)'); n.style.setProperty('--op', 'var(--opnadruk)'); }
  if (nu !== null) n.style.setProperty('--nu', nu + '%');
  const toon = () => { n.style.setProperty('--d', i.value + '%'); tekst.textContent = n.classList.contains('leeg_') ? 'Sleep naar je doel' : i.value + '%'; n.classList.toggle('kort', i.value < 24); i.setAttribute('aria-valuetext', i.value + '%'); };
  i.oninput = () => { n.classList.remove('leeg_'); toon(); tijdens?.(Number(i.value)); };
  i.onchange = () => zet(Number(i.value) || null);
  toon(); return n;
}
async function bewaarDoel(actie, w) {
  const had = document.activeElement?.closest?.('.doelbalk');
  try { const klaar = actie(w); tekenKop(); tekenInhoud(); if (had) $('scherm').querySelector('.doelbalk input')?.focus({ preventScroll: true }); await klaar; } catch (e) { meldFout('Niet opgeslagen: ' + e.message); }
}
function doelDeel(naam, doel, nu, actie, tijdens) {
  if (!aan('doelen') || BEKIJK) return null;
  return vakDeel('Stel je doel in', doel ? knop('deelknop', () => bewaarDoel(actie, null), 'Doel wissen') : nu === null ? '' : 'gele streep = je gemiddelde nu', doelBalk({ naam, doel, nu, zet: w => bewaarDoel(actie, w), tijdens }));
}
// Een punt dat je zelf typt, met of zonder komma: 14,5 op 20. zet(s, max) krijgt altijd geldige getallen, of s = null als het leeg is.
const cijf = x => String(Math.round(x * 100) / 100).replace('.', ',');
const leesCijf = t => /^\d{1,4}([.,]\d{0,2})?$/.test(t.trim()) ? Number(t.trim().replace(',', '.')) : null;
function puntVeld(nu, naam, zet, mis = () => {}) {
  const veld = (label, w) => { const i = el('input', 'puntin'); i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.maxLength = 7; i.setAttribute('aria-label', `${naam}, ${label}`); i.value = w === null ? '' : cijf(w); return i; };
  const s = veld('jouw punt', nu.s), max = veld('op hoeveel', nu.max), n = el('span', 'puntveld', s, el('i', '', '/'), max);
  const breed = () => { for (const i of [s, max]) i.style.width = Math.max(2, (i.value || i.placeholder).replace(/[.,]/, '').length + (/[.,]/.test(i.value || i.placeholder) ? .4 : 0)) + 'ch'; };
  const lees = () => { breed(); const m = leesCijf(max.value), p = s.value.trim() ? leesCijf(s.value) : null, fout = !m ? (max.value.trim() ? 'Vul in op hoeveel de toets staat.' : '') : s.value.trim() && p === null ? 'Typ een getal, bv. 14,5.' : p > m ? `Meer dan ${cijf(m)} kan niet op ${cijf(m)}.` : null;
    n.classList.toggle('fout', !!fout); if (fout === null) { nu.s = p; nu.max = m; zet(p, m); } else if (fout) mis(fout); };
  for (const i of [s, max]) {
    i.oninput = lees; i.onfocus = () => i.select();
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } else if (e.key === '/' && i === s) { e.preventDefault(); max.focus(); } };
    i.onblur = () => { if (n.contains(document.activeElement)) return; const was = n.classList.contains('fout') || !max.value.trim(); n.toon(nu.s, nu.max); if (was) zet(nu.s, nu.max); };
  }
  n.onclick = e => { if (e.target === n) s.focus(); };
  n.toon = (p, m) => { nu.s = p; nu.max = m; s.value = p === null ? '' : cijf(p); max.value = cijf(m); n.classList.remove('fout'); breed(); };
  n.leeg = t => { s.placeholder = t; breed(); };
  breed(); return n;
}
function nodigKaart(v) {
  if (!aan('halen')) return [null, null];
  const t = vakToets(v.naam), k = nodigKeuze[v.naam] ||= { max: 20, s: null, soort: t && isExamenNu(t) ? 'PW' : 'DW' }, tekst = el('div', 'nodigtekst'); let doel = doelVak(v.naam); tekst.setAttribute('aria-live', 'polite');
  const waar = t ? `je ${isExamenNu(t) ? 'examen' : 'toets'} van ${inDagen(t.van) < 2 ? dagTekst(t.van) : dagMaand(t.van)}` : 'je volgende toets';
  const groot = (w, zin, klas) => tekst.replaceChildren(el('b', 'nodiggetal ' + (klas || ''), w), el('p', '', zin));
  const punt = () => ({ onderdeel: k.soort, datum: dagSleutel(new Date()), periode: periode ? 'semester ' + periode : '' });
  const reken = () => {
    const m = cijf(k.max), u = doel ? nodigVoor(v.eigen, inst.aandeel, { max: k.max, onderdeel: k.soort, datum: punt().datum, periode: punt().periode }, doel) : null;
    veld.leeg(u && u.nodig !== undefined && u.status !== 'zeker' && u.status !== 'onhaalbaar' ? getal(u.nodig) : '...'); wis.hidden = k.s === null;
    if (k.s !== null) { const na = vakTotaal([...v.eigen, { ...punt(), score: `${k.s}/${k.max}` }], inst.aandeel).totaal, d = Math.round(Math.round(na * 10) - Math.round(v.totaal * 10)) / 10; return groot(pct1(na, doel), `met ${cijf(k.s)}/${m} op ${waar}${d ? `, ${getal(Math.abs(d))}% ${d > 0 ? 'erbij' : 'eraf'}` : ', dat blijft gelijk'}.`, doel ? na < doel ? 'oranje_' : '' : d < 0 ? 'oranje_' : ''); }
    if (!u) return tekst.replaceChildren(el('p', '', el('b', '', 'Kies een doel'), ' om te zien welk punt je nodig hebt, of vul een punt in om het resultaat te bekijken.'));
    if (u.status === 'zeker') return groot('Je doel blijft behaald', `Zelfs met 0/${m} blijf je op ${pct1(u.laag, doel)}.`);
    if (u.status === 'onhaalbaar') return groot('Niet haalbaar met één punt', `Met ${m}/${m} op ${waar} kom je op ${pct1(u.hoog, doel)}.`, 'oranje_');
    groot(`${getal(u.nodig)}/${m}`, `nodig op ${waar} om op ${getal(doel)}% te komen.`);
  };
  const menu = (acties, ...in_) => { const b = knop('nodigkeus', () => { if (pop?.van === b) return sluitPop(); openMenu(b.getBoundingClientRect(), acties(), b); }, ...in_, ikoon('M6 9l6 6 6-6')); b.setAttribute('aria-haspopup', 'menu'); return b; };
  const veld = puntVeld({ s: k.s, max: k.max }, vakKaal(v.naam), (s, max) => { k.s = s; k.max = max; reken(); }, f => groot('Kan niet', f, 'oranje_'));
  const wis = knop('puntknop', () => { k.s = null; veld.toon(null, k.max); reken(); }, ikoon('M6 6l12 12M18 6L6 18')); wis.setAttribute('aria-label', 'Punt wissen');
  const vak_ = el('span', 'puntvak', el('span', 'puntlabel', 'Punt'), veld, wis);
  const naamSoort = () => k.soort === 'PW' ? 'Proefwerk' : 'Dagelijks werk', lbl = el('span', '', naamSoort()), zetSoort = s => () => { k.soort = s; lbl.textContent = naamSoort(); reken(); };
  const n = el('div', 'nodigkaart', tekst, el('div', 'nodigkeuzes', vak_, menu(() => [['Dagelijks werk', zetSoort('DW')], ['Proefwerk', zetSoort('PW')]], lbl)));
  reken(); return [n, w => { doel = w; reken(); }];
}
// Eén punt in een lijst. Klik voor meer, veeg of ⋯ voor de acties.
function vakPuntRij(p, metVak) {
  const x = !isFormatief(p) && leesScore(p.score), laag = x && x.s / x.max < .5;
  const open = () => detailPunt(p), k = knop('puntopen', open, metVak ? vakTegel(p.vak) : null, el('span', 'groei', el('b', '', hoofd(p.titel || 'Toets')), el('span', '', [metVak && vakKaal(p.vak), metVak ? soortPunt(p).toLowerCase() : soortPunt(p), metVak ? datumKort(p.datum) : dagMaand(p.datum)].filter(Boolean).join(', ')), inWoorden(p) ? el('span', 'puntwoord', p.score) : null, p.feedback && !metVak ? el('span', 'puntfeed', p.feedback) : null),
    isNieuw(p) ? el('span', 'merkje nieuw_', 'Nieuw') : null, isFormatief(p) ? el('span', 'merkje vaag_', 'Telt niet mee') : null, inWoorden(p) ? null : el('b', 'score' + (laag ? ' rood_' : ''), p.score || '–'));
  return metMenu(metOpen(el('div', 'puntrij toets', k, meerKnop(() => puntActies(p), p.titel)), 'p' + p.id, open), () => puntActies(p));
}
// Op gsm eerst de vier laatste punten. Zo staat je doel er meteen onder.
let puntenOpen = '';
function puntenLijst(v, gsm) {
  const l = opDatum(v.eigen), kort = gsm && l.length > 5 && puntenOpen !== v.naam, n = el('div', 'puntlijst', ...(kort ? l.slice(0, 4) : l).map(p => vakPuntRij(p)));
  if (kort) n.append(knop('puntenmeer', () => { puntenOpen = v.naam; const na = puntenLijst(v, gsm); n.replaceWith(na); na.children[4]?.querySelector('button')?.focus({ preventScroll: true }); }, `Toon alle ${l.length} punten`));
  return n;
}
// Gsm: je doel en wat je daarvoor nodig hebt, als één blok. t = de toets binnen zeven dagen.
function doelBlok(v, t) {
  const doel = doelVak(v.naam), kan = aan('doelen') && !BEKIJK, [n, toon] = nodigKaart(v); if (!kan && !n) return null;
  const naam = el('h3', '', doel ? `Je doel: ${getal(doel)}%` : 'Je doel');
  const b = el('section', 'doelblok', t ? knop('doeltoets', () => detailItem(t), icoonTegel('kalender'), el('span', 'groei', el('b', '', `${isExamenNu(t) ? 'Examen' : 'Toets'} ${inDagen(t.van) < 1 ? 'vandaag' : inDagen(t.van) === 1 ? 'morgen' : `over ${inDagen(t.van)} dagen`}`), el('span', 'knip', `${isExamenNu(t) ? examenTitel(t) : titelTaak(t)}, ${dagTekst(t.van)}${t.heleDag ? '' : ' ' + uur(t.van)}`))) : null,
    kan ? el('div', 'deelkop', naam, el('span', '', `Je staat op ${pct(v.totaal, doel)}`)) : null,
    kan ? doelBalk({ naam: v.naam, doel, nu: v.totaal, zet: w => bewaarDoel(zetDoelVak(v.naam), w), tijdens: w => { naam.textContent = `Je doel: ${w}%`; toon?.(w); } }) : null, n,
    kan && doel ? knop('deelknop', () => bewaarDoel(zetDoelVak(v.naam), null), 'Doel wissen') : null);
  return b;
}
function vakDelen(v) {
  const r = vakRecord(v.naam), doel = doelVak(v.naam), uit = [], heeft = v.totaal !== null;
  const gsm = smal(), t = vakToets(v.naam), snel = !!t && new Date(t.van) - Date.now() < 7 * 864e5; // is er binnen zeven dagen een toets, dan staat je doel op gsm bovenaan
  if (heeft && !gsm) { const [n, toon] = nodigKaart(v); uit.push(doelDeel(v.naam, doel, v.totaal, zetDoelVak(v.naam), w => toon?.(w)), n); }
  const blok = heeft && gsm ? doelBlok(v, snel ? t : null) : null; if (snel) uit.push(blok);
  const plus = BEKIJK ? '' : knop('deelknop', () => bewerk('punt', null, { vak: v.naam, datum: dagSleutel(new Date()) }), '+ Punt');
  uit.push(vakDeel('Punten', plus, v.dw !== null && v.pw !== null && v.dw !== undefined && v.pw !== undefined ? el('div', 'dwpw', ...[['Dagelijks werk', v.dw], ['Proefwerken', v.pw]].map(([n, w]) => el('span', '', n, ' ', el('b', '', pct(w))))) : null,
    v.eigen.length ? puntenLijst(v, gsm)  : el('p', 'stil_', `Nog geen punten van ${semNaam()}.`)));
  if (!snel) uit.push(blok);
  const reeks = vakVerloop(v);
  if (aan('grafieken') && reeks.length > 1) uit.push(vakDeel('Verloop', knop('deelknop', () => { lijnVak = v.naam; vakNaar('grafiek'); }, 'Vergelijk'), evoGrafiek([{ naam: v.naam, kleur: kleurVan(v.naam), punten: reeks, nu: v.totaal }], doel, true)));
  if (r) {
    const b = zichtbaar('bestanden') ? lijst('bestand').filter(f => f.vak === r.id && veilig(f.url)).sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || ''))) : [];
    if (b.length) uit.push(vakDeel('Bestanden', knop('deelknop', () => { gekozenMap = r.id; pad = []; zoek = ''; scherm = 'bestanden'; detail = true; teken(); naarHoogte(0); }, b.length > 3 ? `Alle ${b.length}` : 'Mappen'), ...b.slice(0, 3).map(f => bestandRij(f))));
    if (zichtbaar('bestanden')) uit.push(notitieBlok(r));
    uit.push(vakVoet(r));
  }
  return uit.filter(Boolean);
}
const vakVoet = r => el('div', 'vakvoet', r.leerkracht ? el('span', 'groei', 'Leerkracht: ', el('b', '', r.leerkracht)) : null, veilig(r.url) ? buiten('Open in Smartschool', r.url, 'knop stil klein') : null, ligtVast(r) ? meldKnop('vak', r) : BEKIJK && !r.rij ? null : knop('knop stil klein', () => bewerk(r.hoger ? 'hvak' : 'vak', r), 'Vak aanpassen'));

// ---------- grafiek ----------
// Lijnen in een uitrekbare SVG, punten en tekst in HTML zodat ze niet vervormen.
// 34: elke lijn heeft haar naam aan het einde, en een label ligt nooit op een lijn of op een ander label.
let lijnen = [];
function evoGrafiek(reeksen, doel, klein) {
  const tijd = p => Date.parse(p.datum) || 0, alle = reeksen.flatMap(r => r.punten), w = alle.map(p => p.totaal).concat(doel || []);
  const onder = Math.max(0, Math.floor((Math.min(...w) - 4) / 10) * 10), boven = Math.min(100, Math.max(onder + 20, Math.ceil((Math.max(...w) + 4) / 10) * 10));
  const van = Math.min(...alle.map(tijd)), tot = Math.max(...alle.map(tijd)), xT = t => tot > van ? (t - van) / (tot - van) : .5, y = v => (boven - v) / (boven - onder);
  const vlak = el('div', 'evvlak'), stap = boven - onder > (klein ? 20 : smal() ? 40 : 60) ? 20 : 10, goot = el('div', 'evgoot'), as = el('div', 'evas');
  for (let v = onder; v <= boven; v += stap) { const s = el('i', 'evstreep', el('span', '', v + '%')); s.style.top = y(v) * 100 + '%'; vlak.append(s); }
  const lagen = svgEl('svg', { 'aria-hidden': 'true', class: 'evlijnen' }), stippen = el('div', 'evstippen'), datum = el('b', 'evdatum'), loper = el('i', 'evloper'); vlak.append(loper, lagen, stippen); as.append(datum);
  const naam = r => klein ? 'Nu' : r.gem ? 'Gemiddelde' : kortVak(r.naam), rijen_ = [...reeksen.map(r => ({ r, w: r.nu, n: naam(r), kleur: r.kleur })), doel && { w: doel, n: 'Doel', kleur: 'var(--tekst)', doel: true }].filter(Boolean).sort((a, b) => b.w - a.w);
  for (const q of rijen_) { q.b = el('b', '', pct(q.w)); q.el = el('span', 'evnaam' + (q.doel ? ' doel_' : ''), el('span', '', q.n), q.b); q.el.style.setProperty('--lk', q.kleur); goot.append(q.el); }
  const n = el('div', 'evgrafiek' + (klein ? ' klein' : ''), vlak, goot, as), maat = tekstMaat(); n.setAttribute('role', 'img');
  n.setAttribute('aria-label', reeksen.map(r => { const t = r.punten.map(p => p.totaal); return `${r.gem ? 'Je gemiddelde' : vakKaal(r.naam)}: van ${pct(t[0])} naar ${pct(r.nu)}, hoogste ${pct(Math.max(...t))}, laagste ${pct(Math.min(...t))}`; }).join('. ') + (doel ? `. Je doel is ${pct(doel)}` : ''));
  let oudB = 0;
  const leg = () => {
    const B = vlak.clientWidth, H = vlak.clientHeight, G = 16; if (!B || !H) return; const X = p => xT(tijd(p)) * B, Y = v => y(v) * H; oudB = B;
    lagen.replaceChildren(); stippen.replaceChildren(); lagen.setAttribute('viewBox', `0 0 ${B} ${H}`); const stukken = [], pad = (pt, r, klas) => { const s = svgEl('polyline', { points: pt.map(q => q.join()).join(' '), class: klas }); s.style.setProperty('--lk', r.kleur); if (r.kleur.startsWith('var')) s.classList.add('vast_'); lagen.append(s); };
    if (doel) { pad([[0, Y(doel)], [B, Y(doel)]], { kleur: 'var(--tekst)' }, 'doel_'); stukken.push([0, Y(doel), B, Y(doel)]); }
    for (const r of [...reeksen].reverse()) { const pt = r.punten.map(p => [X(p), Y(p.totaal)]); if (pt.at(-1)[0] < B) pt.push([B, pt.at(-1)[1]]); r.pt = pt; pad(pt, r, r.gem ? 'gem_' : ''); pt.slice(1).forEach((q, i) => stukken.push([...pt[i], ...q])); }
    if (maat > 1.2) { rijen_.forEach(q => { q.el.style.top = ''; }); } else { // op 200% staan de namen onder de grafiek
    // De namen: elk op de hoogte van zijn lijn, en uit elkaar geduwd waar het te druk is.
    const hoog = goot.firstChild.offsetHeight + 2, plek = rijen_.map(q => Y(q.w)); for (let k = 0; k < 60; k++) { let vast = true; for (let i = 1; i < plek.length; i++) { const te = hoog - (plek[i] - plek[i - 1]); if (te > .5) { plek[i] += te / 2; plek[i - 1] -= te / 2; vast = false; } } if (vast) break; }
    const over = plek.length ? Math.max(0, plek.at(-1) + hoog / 2 - H - 24) : 0; rijen_.forEach((q, i) => { const p = plek[i] - over; q.el.style.top = p + 'px'; pad([[B + 2, Y(q.w)], [B + G - 2, p]], { kleur: q.kleur }, q.doel ? 'draad_ doel_' : 'draad_'); });
    }
    // De labels: 12 px boven of onder het punt, enkel waar geen lijn en geen ander label staat.
    const dozen = [], raakt = (a, [x1, y1, x2, y2]) => { let t0 = 0, t1 = 1; for (const [p, q] of [[x1 - x2, x1 - a.l], [x2 - x1, a.r - x1], [y1 - y2, y1 - a.t], [y2 - y1, a.b - y1]]) { if (!p) { if (q < 0) return false; } else { const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } } return t0 <= t1; };
    for (const r of reeksen) {
      const t = r.punten.map(p => p.totaal), hoogst = t.indexOf(Math.max(...t)), laagst = t.lastIndexOf(Math.min(...t));
      for (const i of new Set([hoogst, laagst, 0])) { const b = 42 * maat, h = 20 * maat, px = X(r.punten[i]), py = Y(t[i]), l = Math.max(0, Math.min(B - b, px - b / 2)), kant = i === laagst ? [1, -1] : [-1, 1];
        for (const k of kant) { const m = k < 0 ? { t: py - 12 - h, b: py - 12 } : { t: py + 12, b: py + 12 + h }, a = { l: l - 3, r: l + b + 3, t: m.t - 3, b: m.b + 3 }; if (m.t < -24 || m.b > H - 2 || stukken.some(q => raakt(a, q)) || dozen.some(q => a.l < q.r && a.r > q.l && a.t < q.b && a.b > q.t)) continue;
          dozen.push(a); const lab = el('b', 'evlabel', pct(t[i])), st = el('i', 'evstip'); Object.assign(lab.style, { left: l + 'px', top: m.t + 'px', width: b + 'px', lineHeight: h + 'px' }); Object.assign(st.style, { left: px + 'px', top: py + 'px' }); st.style.setProperty('--lk', r.kleur); dozen.push({ l: px - 8, r: px + 8, t: py - 8, b: py + 8 }); stippen.append(st, lab); break; } }
    }
  };
  // Aanwijzen: elke lijn krijgt een stip, en de namen tonen hun waarde van die dag.
  const dagen = [...new Set(alle.map(tijd))].sort((a, b) => a - b), wijs = el('div', 'evwijs'); vlak.append(wijs);
  const wijzer = e => { const q = vlak.getBoundingClientRect(), m = van + (e.clientX - q.left) / q.width * (tot - van), t = dagen.reduce((a, d) => Math.abs(d - m) < Math.abs(a - m) ? d : a, dagen[0]), x = xT(t) * 100; n.classList.add('wijst'); loper.style.left = x + '%'; datum.textContent = datumKort(t); datum.style.left = x + '%'; datum.style.transform = `translateX(-${x}%)`;
    wijs.replaceChildren(); for (const r of rijen_) if (r.r) { const p = r.r.punten.filter(z => tijd(z) <= t).at(-1); r.b.textContent = p ? pct(p.totaal) : '–'; if (p) { const s = el('i', 'evstip'); s.style.left = x + '%'; s.style.top = y(p.totaal) * 100 + '%'; s.style.setProperty('--lk', r.kleur); wijs.append(s); } } };
  vlak.onpointermove = vlak.onpointerdown = wijzer; vlak.onpointerleave = () => { n.classList.remove('wijst'); wijs.replaceChildren(); for (const r of rijen_) r.b.textContent = pct(r.w); };
  const lang = (tot - van) / 864e5; if (lang > 45) { const d = new Date(van); d.setDate(1); d.setHours(12); let vorig = -99; for (; +d <= tot; d.setMonth(d.getMonth() + 1)) { const p = Math.max(0, xT(+d) * 100); if (p - vorig < (smal() ? 16 : 8) * maat || p > (maat > 1.2 || klein ? 78 : 92)) continue; vorig = p; const s = el('span', '', d.toLocaleDateString('nl-BE', { month: 'short' }).replace('.', '')); s.style.left = p + '%'; as.append(s); } }
  else [[0, van], [100, tot]].slice(0, tot > van ? 2 : 1).forEach(([p, t]) => { const s = el('span', p ? 'eind_' : '', datumKort(t)); s.style.left = (tot > van ? p : 50) + '%'; as.append(s); });
  new ResizeObserver(() => { if (vlak.clientWidth !== oudB) leg(); }).observe(vlak); document.fonts?.ready.then(leg); return n;
}
function grafiekScherm() {
  const c = cijfers(), gem = { gem: true, naam: 'Gemiddelde', kleur: 'var(--tekst)', punten: totaalVerloop(c.punten), nu: c.totaal }, vakken = vakVolgorde(c).map(v => ({ naam: v.naam, kleur: kleurVan(v.naam), punten: vakVerloop(v), nu: v.totaal })).filter(r => r.punten.length);
  if (gem.punten.length < 2) return [vakChips(), gem.punten.length ? el('div', 'deel legestart', leegTekening('vakken'), el('h3', '', 'Nog te weinig punten'), el('p', 'stil_', 'De grafiek verschijnt zodra je punten van twee verschillende dagen hebt.')) : geenPunten()];
  if (lijnVak) { lijnen = [lijnVak]; lijnVak = null; } lijnen = lijnen.filter(k => vakken.some(r => r.naam === k)).slice(-3);
  const doel = doelVan('totaal'), aan_ = lijnen.map(k => vakken.find(r => r.naam === k)), g = aan_.at(-1) || gem, m0 = (g.punten[0].datum || '').slice(0, 7), eerst = g.punten.filter(p => (p.datum || '').slice(0, 7) === m0).at(-1), n = rond1(g.nu) - rond1(eerst.totaal), m = MAAND(eerst.datum), wie = g.gem ? 'Je gemiddelde' : vakKaal(g.naam);
  const zin = g.punten.length < 2 ? `${wie} heeft nog maar één punt` : n ? `${wie} was ${pct(eerst.totaal)} in ${m}, nu ${pct(g.nu)}` : `${wie} is gelijk met ${m}`;
  const keus = r => { const i = lijnen.indexOf(r.naam), k = vakKleur(knop('evkeus' + (i >= 0 ? ' aan' : ''), () => { lijnen = i >= 0 ? lijnen.filter(x => x !== r.naam) : [...lijnen, r.naam].slice(-3); teken(); }, vakTegel(r.naam, i < 0 || kleurVan(r.naam).startsWith('var')), el('b', 'groei', vakKaal(r.naam)), el('span', 'evpct', pct(r.nu)), el('span', 'evvink', ikoon(i >= 0 ? TEKEN.vink : TEKEN.plus))), r.naam); k.setAttribute('aria-pressed', i >= 0); return k; };
  return [vakChips(), el('div', 'grafiekvak', el('div', 'groei', evoGrafiek([gem, ...aan_], doel), el('p', 'evzin', zin), !aan('halen') ? doelDeel('', doel, c.totaal, zetDoelTotaal('totaal')) : null), el('section', 'evkeuzes', el('div', 'deelkop', el('h3', '', 'Vergelijk'), el('span', '', lijnen.length ? `${lijnen.length} van 3` : 'tot 3 vakken')), ...vakken.map(keus)))];
}

// ---------- tabel ----------
const procentVan = p => { const x = leesScore(p.score); return x ? x.s / x.max * 100 : null; };
const tabPunten = c => c.punten.filter(p => !tabWeg.has(isPWpunt(p) ? 'PW' : 'DW') && (!tabVak || p.vak === tabVak));
function tabGesorteerd(c) {
  const w = { datum: p => p.datum || '', vak: p => vakKaal(p.vak).toLowerCase(), procent: p => procentVan(p) ?? -1 }[tabOrde.k];
  return tabPunten(c).sort((a, b) => { const x = w(a), y = w(b); return (x < y ? -1 : x > y ? 1 : 0) * tabOrde.om || (b.datum || '').localeCompare(a.datum || ''); });
}
function tabelScherm() {
  const c = cijfers(); if (!c.punten.length) return [vakChips(), geenPunten()];
  if (tabVak && !c.vakken.some(v => v.naam === tabVak)) tabVak = '';
  const l = tabGesorteerd(c), smalT = tabelSmal(), menuK = (tekst, acties, aan_) => { const k = knop('kiesknop' + (aan_ ? ' aan' : ''), () => { if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), acties(), k); }, tekst, ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-haspopup', 'menu'); return k; };
  const zetOrde = (k, om) => () => { tabOrde = { k, om }; teken(); };
  const soort = tabWeg.has('PW') ? 'Dagelijks werk' : tabWeg.has('DW') ? 'Proefwerken' : '';
  const balk = el('div', 'lijstbalk', smalT ? menuK({ datum: 'Op datum', vak: 'Per vak', procent: tabOrde.om < 0 ? 'Hoogste eerst' : 'Laagste eerst' }[tabOrde.k], () => [['Op datum', zetOrde('datum', -1)], ['Per vak', zetOrde('vak', 1)], ['Hoogste eerst', zetOrde('procent', -1)], ['Laagste eerst', zetOrde('procent', 1)]]) : null,
    menuK(tabVak ? vakKaal(tabVak) : 'Vak', () => [['Alle vakken', () => { tabVak = ''; teken(); }], ...c.vakken.map(v => [vakKaal(v.naam), () => { tabVak = v.naam; teken(); }])], tabVak),
    smalT && smal() ? menuK(soort || 'Soort', () => [['Alles', () => { tabWeg.clear(); teken(); }], ['Dagelijks werk', () => { tabWeg = new Set(['PW']); teken(); }], ['Proefwerken', () => { tabWeg = new Set(['DW']); teken(); }]], soort) : null);
  if (!l.length) return [vakChips(), balk, el('p', 'stil_', 'Geen punten voor deze selectie.')];
  if (smalT) return [vakChips(), balk, el('div', 'puntlijst', ...l.map(p => vakPuntRij(p, true)))];
  const kop = (naam, k) => { const th = el('th', '', k ? knop('sorteer', () => { tabOrde = { k, om: tabOrde.k === k ? -tabOrde.om : k === 'vak' ? 1 : -1 }; teken(); }, naam, ikoon(tabOrde.k === k && tabOrde.om > 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6')) : naam); th.scope = 'col'; if (k && tabOrde.k === k) th.setAttribute('aria-sort', tabOrde.om > 0 ? 'ascending' : 'descending'); return th; };
  const rij = p => { const pc = procentVan(p), b = el('i'); b.style.width = (pc || 0) + '%'; const open = () => detailPunt(p), wat = isFormatief(p) ? 'Telt niet mee' : soortPunt(p);
    const tr = vakKleur(el('tr', isFormatief(p) ? 'vaag_' : '', el('td', 'zacht_', datumKort(p.datum)), el('td', '', el('span', 'tabvak', vakTegel(p.vak), el('b', '', vakKaal(p.vak)))), el('td', '', knop('tabtitel', open, hoofd(p.titel || 'Toets')), el('span', 'tabonder', isNieuw(p) ? el('span', 'merkje nieuw_', 'Nieuw') : null, el('span', 'tabsoort', wat))), el('td', 'zacht_', wat), ...(inWoorden(p) && pc === null ? [Object.assign(el('td', 'tabwoord', p.score), { colSpan: 2 })] : [el('td', 'tabpunt', p.score || '–'), el('td', '', pc === null ? '' : el('span', 'tabbalk', el('span', '', b), el('b', '', pct(pc))))]), el('td', '', meerKnop(() => puntActies(p), p.titel))), p.vak);
    tr.onclick = e => { if (!e.target.closest('button,a')) open(); }; return metMenu(metOpen(tr, 'p' + p.id, open), () => puntActies(p)); };
  const leegkop = el('th'); leegkop.append(el('span', 'sr', 'Acties'));
  return [balk, el('table', 'punttabel', el('thead', '', el('tr', '', kop('Datum', 'datum'), kop('Vak', 'vak'), kop('Toets'), kop('Soort'), kop('Punt'), kop('Procent', 'procent'), leegkop)), el('tbody', '', ...l.map(rij)))];
}
function naarExcel() {
  const cel = t => { let s = String(t ?? '').replace(/\s+/g, ' ').trim(); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rijen_ = tabGesorteerd(cijfers()).map(p => { const x = leesScore(p.score); return [(p.datum || '').slice(0, 10), vakKaal(p.vak), p.titel, isFormatief(p) ? 'Telt niet mee' : soortPunt(p), x ? getalVol(x.s) : p.score, x ? getalVol(x.max) : '', x ? String(Math.round(x.s / x.max * 1000) / 10).replace('.', ',') : '', p.leerkracht]; });
  const tekst = '\ufeff' + [['Datum', 'Vak', 'Toets', 'Soort', 'Punt', 'Op', 'Procent', 'Leerkracht'], ...rijen_].map(r => r.map(cel).join(';')).join('\r\n');
  const a = el('a'); a.href = URL.createObjectURL(new Blob([tekst], { type: 'text/csv;charset=utf-8' })); a.download = `Gradus punten ${semNaam()}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Je punten staan bij je downloads.');
}
const getalVol = x => String(x).replace('.', ',');

// ---------- wat als ----------
function watAlsScherm() {
  const c = cijfers(), met = c.vakken.filter(v => v.totaal !== null); if (!met.length) return [vakChips(), geenPunten()];
  const toetsen = leerTaken().map(t => ({ t, v: met.find(v => zelfdeVak(v.naam, t.vak)) })).filter(x => x.v).slice(0, 8);
  if (!alsExtra) alsExtra = [...met].filter(v => !toetsen.some(x => x.v === v)).sort((a, b) => a.totaal - b.totaal).slice(0, Math.max(0, 4 - toetsen.length)).map(v => v.naam);
  const rijen_ = [...toetsen.map(x => ({ id: x.t.id, v: x.v, onder: `${titelTaak(x.t)}, ${dagTekst(x.t.van)}`, pw: isExamenNu(x.t) })), ...alsExtra.map(n => met.find(v => v.naam === n)).filter(Boolean).map(v => ({ id: 'x' + v.naam, v, onder: 'Volgende toets', extra: true }))];
  const waarde_ = r => alsStand.get(r.id) || { s: rond1(r.v.totaal / 5), max: 20, pw: !!r.pw }, uitvoer = new Map();
  const zet = (r, w) => { const eerst = !alsStand.size; alsStand.set(r.id, { ...waarde_(r), ...w }); reken(); if (eerst) { opnieuw.hidden = !smal(); tekenKop(); } };
  const nep = r => { const w = waarde_(r); return { score: `${w.s}/${w.max}`, onderdeel: w.pw ? 'PW' : 'DW', datum: dagSleutel(new Date()), periode: periode ? 'semester ' + periode : '' }; };
  const rij = r => {
    const veld = puntVeld({ ...waarde_(r) }, vakKaal(r.v.naam), (s, max) => { if (s !== null) zet(r, { s, max }); });
    const stap = (d, t, naam) => { const k = knop('alsstap', () => { const w = waarde_(r), s = Math.max(0, Math.min(w.max, Math.round((w.s + d) * 100) / 100)); veld.toon(s, w.max); zet(r, { s }); }, ikoon(t)); k.setAttribute('aria-label', `${vakKaal(r.v.naam)}: ${naam}`); return k; };
    const min = stap(-1, 'M5 12h14', 'een punt minder'), meer = stap(1, TEKEN.plus, 'een punt meer'), onder = el('span', ''), uit_ = el('b', ''), nu_ = el('span', ''), vol = el('i'), was = el('s'), balk = el('span', 'alsbalk', vol, was); balk.setAttribute('aria-hidden', 'true');
    uitvoer.set(r, n => { const w = waarde_(r), gezet = alsStand.has(r.id); min.disabled = w.s <= 0; meer.disabled = w.s >= w.max; vol.style.width = Math.max(3, Math.min(100, n)) + '%'; was.style.left = Math.min(100, r.v.totaal) + '%'; was.hidden = !gezet || rond1(n) === rond1(r.v.totaal); onder.textContent = r.onder + (w.pw ? ', proefwerk' : ''); uit_.textContent = pct(n, doelVak(r.v.naam)); nu_.textContent = gezet && rond1(n) !== rond1(r.v.totaal) ? 'nu ' + pct(r.v.totaal, doelVak(r.v.naam)) : gezet ? 'blijft gelijk' : 'nu'; });
    const acties = () => { const w = waarde_(r); return [[w.pw ? 'Telt als dagelijks werk' : 'Telt als proefwerk', () => zet(r, { pw: !w.pw })], r.extra && ['Verwijderen', () => { alsExtra = alsExtra.filter(x => x !== r.v.naam); alsStand.delete(r.id); teken(); }, true]]; };
    return vakKleur(el('div', 'alsrij', vakTegel(r.v.naam), el('span', 'groei', el('b', '', smal() ? kortVak(r.v.naam) : vakKaal(r.v.naam)), onder), balk, el('span', 'alskeuze', min, veld, meer), el('span', 'alsuit', uit_, nu_), meerKnop(acties, vakKaal(r.v.naam))), r.v.naam); };
  const over = met.filter(v => !rijen_.some(r => r.v === v)), plus = over.length ? knop('deelknop', () => openMenu(plus.getBoundingClientRect(), over.map(v => [vakKaal(v.naam), () => { alsExtra.push(v.naam); teken(); }]), plus), '+ Vak') : '';
  const uit = el('div', 'alstotaal'); uit.setAttribute('aria-live', 'polite');
  const opnieuw = knop('deelknop zachtknop', () => { alsStand.clear(); teken(); }, 'Opnieuw'); opnieuw.hidden = !smal() || !alsStand.size;
  // Rekent alles opnieuw uit zonder het scherm te hertekenen, zodat je kan blijven typen. Wat je niet verandert, blijft zoals het nu is.
  function reken() {
    const nieuw = new Map(met.map(v => { const l = rijen_.filter(r => r.v === v && alsStand.has(r.id)); return [v.naam, l.length ? vakTotaal([...v.eigen, ...l.map(nep)], inst.aandeel).totaal : v.totaal]; }));
    const totaal = [...nieuw.values()].reduce((a, b) => a + b, 0) / nieuw.size, dT = Math.round(totaal * 10) - Math.round(c.totaal * 10);
    for (const [r, f] of uitvoer) f(nieuw.get(r.v.naam));
    const doel = doelVan('totaal'), veranderd = alsStand.size > 0;
    uit.replaceChildren(el('b', 'alsgetal', pct1(totaal, doel)), el('span', 'groei', el('b', '', veranderd ? 'Nieuw gemiddelde' : 'Je gemiddelde'), el('span', '', veranderd ? `Nu ${pct1(c.totaal, doel)}` : 'Kies hieronder een punt')), veranderd ? el('span', 'alsverschil' + (dT > 0 ? ' op_' : dT < 0 ? ' neer_' : ''), el('b', '', dT ? (dT > 0 ? '+' : '−') + pct1(Math.abs(dT) / 10) : '='), el('span', '', dT > 0 ? 'hoger' : dT < 0 ? 'lager' : 'gelijk')) : '');
  }
  const lijst_ = rijen_.map(rij); reken();
  return [vakChips(), uit, vakDeel('Simulatie', el('span', 'deelknoppen', opnieuw, plus), el('div', 'alslijst', ...lijst_)), doelDeel('', doelVan('totaal'), c.totaal, zetDoelTotaal('totaal'))].filter(Boolean);
}

// ---------- rapport ----------
function rapportNu() {
  const alle = lijst('rapport').sort((x, y) => (y.datum || '').localeCompare(x.datum || ''));
  // Standaard het laatste rapport dat al uit is; anders het eerste.
  if (!alle.some(r => r.id === gekozenRapport)) gekozenRapport = (alle.find(r => !r.datum || Date.parse(r.datum) <= Date.now()) || alle[0]).id;
  return alle.find(x => x.id === gekozenRapport);
}
const rapporten = () => lijst('rapport').sort((x, y) => (y.datum || '').localeCompare(x.datum || ''));
// Op gsm kies je het rapport in de kop, op de plaats waar je bij Punten je semester kiest.
function rapportSeg() {
  const nu = rapportNu(), n = el('div', 'seg delen rapportseg', ...rapporten().map(x => { const k = knop('', () => { gekozenRapport = x.id; teken(); }, x.naam || x.titel || 'Rapport'); k.setAttribute('aria-pressed', x.id === nu.id); return k; }));
  n.setAttribute('role', 'group'); n.setAttribute('aria-label', 'Rapport kiezen');
  requestAnimationFrame(() => { const k = n.querySelector('[aria-pressed=true]'); if (k && n.scrollWidth > n.clientWidth) n.scrollLeft = k.offsetLeft - (n.clientWidth - k.offsetWidth) / 2; });
  return n;
}
function rapportScherm() {
  const r = rapportNu(), alle = rapporten();
  const kiezer = alle.length > 1 && !smal() ? el('div', 'lijstbalk', ...alle.map(x => { const k = knop('kiesknop kies' + (x.id === r.id ? ' aan' : ''), () => { gekozenRapport = x.id; teken(); }, x.naam || x.titel); k.setAttribute('aria-pressed', x.id === r.id); return k; })) : null;
  const vakken = r.vakken.filter(v => v.dw !== null || v.pw !== null || v.pct !== null), kol = (w, klas = '', d) => el('td', klas, w === null || w === undefined ? '–' : pct(w, d)), metDoel = vakken.some(v => doelVak(v.naam)), breed = metDoel && !smal();
  const kop = t => { const th = el('th', '', t); th.scope = 'col'; return th; };
  const tabel = vakken.length ? el('table', 'punttabel rapporttabel', el('thead', '', el('tr', '', kop('Vak'), kop(smal() ? 'DW' : 'Dagelijks werk'), kop(smal() ? 'PW' : 'Proefwerk'), kop('Totaal'), breed ? kop('Doel') : null)), el('tbody', '', ...vakken.map(v => { const t = v.pct ?? v.dw, d = doelVak(v.naam);
    const verschil = d && t !== null ? el('span', 'doelverschil ' + (t >= d ? 'groen_' : 'rood_'), (t >= d ? '+' : '−') + Math.abs(rond1(t - d)), el('span', 'sr', ' tegenover je doel')) : null, tot = kol(t, 'tabpunt' + (t !== null && t < 50 ? ' rood_' : ''), d); if (!breed && verschil) tot.append(verschil);
    return el('tr', '', el('td', '', el('span', 'tabvak', vakTegel(v.naam), el('b', '', vakKaal(v.naam)))), kol(v.dw, 'zacht_'), kol(v.pw, 'zacht_'), tot, breed ? el('td', 'zacht_', d ? pct(d) + ' ' : '', verschil) : null); }))) : el('p', 'stil_', 'Nog geen cijfers op dit rapport.');
  const opm = r.vakken.filter(v => v.opmerking), tekst = (titel, t) => t ? vakDeel(titel, '', el('p', 'rapporttekst', t)) : null;
  return [vakChips(), kiezer, tabel, opm.length ? vakDeel('Opmerkingen per vak', '', ...opm.map(v => el('div', 'rapopm_', vakTegel(v.naam), el('div', 'groei', el('b', '', vakKaal(v.naam)), el('p', 'rapporttekst', v.opmerking))))) : null,
    tekst('Titulariscommentaar', r.titularis), tekst('Klassenraad', r.klassenraad), r.afwezig?.length ? vakDeel('Afwezigheden', '', el('div', 'dwpw', ...r.afwezig.map(x => el('span', '', x.naam, ' ', el('b', '', String(x.aantal)))))) : null,
    r.link && smal() ? (isSchoolBestand({ url: r.link }) ? schoolLink(buiten('Origineel rapport', r.link, 'knop stil'), schoolVanRapport(r)) : buiten('Origineel rapport', r.link, 'knop stil')) : null].filter(Boolean);
}

// ---------- bestanden ----------
const BESTANDSOORT = { pdf: 'Pdf', ppt: 'Presentaties', beeld: 'Foto en video', ander: 'Andere' };
const extVan = f => (/\.([a-z0-9]{2,4})$/i.exec(f.naam)?.[1] || (/pdf/i.test(f.soort) ? 'pdf' : /word/i.test(f.soort) ? 'doc' : /powerpoint/i.test(f.soort) ? 'ppt' : /excel/i.test(f.soort) ? 'xls' : 'link')).toLowerCase();
const soortBestand = f => { const s = extVan(f); return s === 'pdf' ? 'pdf' : /^(ppt|key|odp)/.test(s) ? 'ppt' : /^(png|jpe?g|gif|webp|heic|svg|mp4|mov|avi|webm|m4v)$/.test(s) ? 'beeld' : 'ander'; };
const EXTNAAM = { pdf: 'Pdf', doc: 'Word', docx: 'Word', ppt: 'Presentatie', pptx: 'Presentatie', xls: 'Excel', xlsx: 'Excel', link: 'Link', jpg: 'Foto', jpeg: 'Foto', png: 'Foto', heic: 'Foto', mp4: 'Video', mov: 'Video' };
const BESTANDTEKEN = { pdf: 'M6 3h9l4 4v14H6zM14.500 3.500V8H19M9 13h7M9 17h5', ppt: 'M3.500 4.500h17v11h-17zM12 15.500V20M8 20h8', beeld: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.1', ander: 'M6 3h9l4 4v14H6zM14.500 3.500V8H19', link: 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1' };
function bestandRij(f, waar) {
  const s = extVan(f), t = el('span', 'vt bestandvt b-' + soortBestand(f), ikoon(BESTANDTEKEN[s === 'link' ? 'link' : soortBestand(f)])); t.setAttribute('aria-hidden', 'true');
  const naam = s !== 'link' && f.naam.toLowerCase().endsWith('.' + s) ? f.naam.slice(0, -s.length - 1) : f.naam;
  const a = buiten('', f.url, 'bestandopen'); if (isSchoolBestand(f)) schoolLink(a, schoolVanBestand(f, waar)); a.append(t, el('span', 'groei', el('b', '', naam), el('span', '', [EXTNAAM[s] || s.toUpperCase(), waar, f.datum && dagMaand(f.datum)].filter(Boolean).join(', '))));
  const laad = veilig(f.download) ? buiten('', f.download, 'meerknop') : null; if (laad) { laad.append(ikoon('M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14')); laad.setAttribute('aria-label', 'Downloaden ' + naam); laad.dataset.tip = 'Downloaden'; }
  return el('div', 'bestandrij', a, laad, ligtVast(f) ? null : meerKnop(() => [['Aanpassen', () => bewerk('bestand', f)], f.rij && !f.rij.bron && ['Verwijderen', itemWeg(f.rij), true]], naam));
}
const alleBestanden = () => { const v = mijnVakken(); return lijst('bestand').filter(f => !typeWeg.has(soortBestand(f)) && (!isHoger() || v.some(x => x.id === f.vak))).sort((a, b) => opNaam.compare(a.naam, b.naam)); };
const opNaam = new Intl.Collator('nl', { numeric: true });
const mapVakken = () => { koppels = vakKoppels(); return mijnVakken().sort((a, b) => koppels.has(b.id) - koppels.has(a.id) || mapNaam(a).localeCompare(mapNaam(b), 'nl')); };
const bestandPlus = () => mijnVakken().length ? bewerk('bestand', null, { vak: gekozenMap, pad }) : toast('Maak eerst een vak aan.');
const nieuwMapVak = () => isHoger() ? nieuwVak() : bewerk('vak', null);
const mapOpen = () => smal() && detail && !zoek;
function bestandenKop() {
  const n = alleBestanden().length, v = mapVakken().find(x => x.id === gekozenMap);
  if (mapOpen() && v) return { titel: pad.at(-1) || mapNaam(v), sub: pad.length ? [mapNaam(v), ...pad.slice(0, -1)].join(', ') : v.leerkracht || 'Bestanden', kleur: kleurVan(mapNaam(v)), op: tekstOp(kleurVan(mapNaam(v))), terug: () => { if (pad.length) { pad = pad.slice(0, -1); teken(); } else terugNaarVakken(); } };
  const z = $('zoek')?.closest('#koponder') ? $('zoek') : zoekveld('Zoek een bestand'); if (z.value !== zoek) z.value = zoek;
  return { titel: 'Bestanden', eenregel: smal(), sub: n ? telTekst(n, 'bestand', 'bestanden') + ' en links' : smal() ? 'Per vak' : 'Je bestanden, links en notities per vak', knoppen: smal() || BEKIJK ? [] : [knop('nupil', bestandPlus, '+ Link'), knop('nupil licht_', nieuwMapVak, '+ Vak')], onder: z };
}
function mapInhoud(v, bestanden) {
  const eigen = bestanden.filter(f => f.vak === v.id), paden = [...(v.mappen || []), ...eigen.map(f => f.pad || [])].flatMap(p => p.map((_, i) => p.slice(0, i + 1)));
  const sub = [...new Map(paden.filter(p => p.length === pad.length + 1 && pad.every((x, i) => p[i] === x)).map(p => [p.join('\n'), p])).values()], hier = eigen.filter(f => gelijk(f.pad || [], pad));
  const aantal = p => eigen.filter(f => p.every((x, i) => f.pad?.[i] === x)).length;
  const mappen = sub.map(p => knop('regelrij maprij', () => { pad = p; teken(); if (smal()) naarHoogte(0); }, icoonTegel('bestand'), el('span', 'groei', el('b', '', p.at(-1)), el('span', '', telTekst(aantal(p), 'bestand', 'bestanden'))), ikoon(TEKEN.pijl)));
  return [mappen.length || hier.length ? el('div', 'bestandlijst', ...mappen, ...hier.map(f => bestandRij(f))) : el('p', 'stil_', pad.length ? 'Deze map is leeg.' : 'Nog geen bestanden bij dit vak.'),
    !pad.length ? notitieBlok(v) : null, !pad.length ? vakVoet(v) : null].filter(Boolean);
}
function bestandenScherm() {
  const vakken = mapVakken(), bestanden = alleBestanden(), q = zoek.trim().toLowerCase(), plusLink = BEKIJK ? '' : knop('deelknop', bestandPlus, '+ Link');
  if (!vakken.length) return [vakChips(), el('div', 'deel legestart', leegTekening('vakken'), el('h3', '', 'Nog geen vakken'), el('p', 'stil_', 'Hier komen je vakken, met hun bestanden, links en notities.'), el('div', 'knoppen', knop('knop', nieuwMapVak, '+ Vak')))];
  if (!vakken.some(v => v.id === gekozenMap)) { gekozenMap = vakken[0].id; pad = []; }
  const v = vakken.find(x => x.id === gekozenMap);
  if (q) {
    const l = bestanden.filter(f => q.split(/\s+/).every(w => `${f.naam} ${(f.pad || []).join(' ')} ${mapNaam(vakken.find(x => x.id === f.vak))} ${vakken.find(x => x.id === f.vak)?.naam || ''}`.toLowerCase().includes(w))), toon_ = l.slice(0, 200);
    return [vakDeel(l.length ? telTekst(l.length, 'resultaat', 'resultaten') : 'Niets gevonden', l.length > 200 ? 'eerste 200' : '', l.length ? el('div', 'bestandlijst', ...toon_.map(f => bestandRij(f, [mapNaam(vakken.find(x => x.id === f.vak)), ...(f.pad || [])].filter(Boolean).join(', ')))) : el('p', 'stil_', `Geen bestand met "${zoek.trim()}".`))];
  }
  if (mapOpen()) { const [l, ...rest] = mapInhoud(v, bestanden); return [vakDeel(pad.length ? 'In deze map' : 'Bestanden', plusLink, l), ...rest]; }
  const rij = x => { const n = bestanden.filter(f => f.vak === x.id).length, k = knop('mapvak' + (!smal() && x.id === v.id ? ' gekozen' : ''), () => { gekozenMap = x.id; pad = []; zoek = ''; if (smal()) toonDetail(); else { teken(); } }, vakTegel(mapNaam(x)), el('b', 'groei', mapNaam(x)), el('small', '', n || ''), smal() ? ikoon(TEKEN.pijl) : null); if (!smal() && x.id === v.id) k.setAttribute('aria-current', 'true'); return k; };
  const eigen = vakken.filter(x => koppels.has(x.id)), ander = vakken.filter(x => !koppels.has(x.id)), lijst_ = eigen.length && ander.length ? [...eigen.map(rij), el('h3', 'mapkop', 'Andere vakken op Smartschool'), ...ander.map(rij)] : vakken.map(rij);
  if (smal()) return [vakChips(), vakDeel('Per vak', BEKIJK ? '' : knop('deelknop', nieuwMapVak, '+ Vak'), el('div', 'mapvakken', ...lijst_))];
  const kruimels = pad.length ? el('nav', 'kruimels_', ...[mapNaam(v), ...pad].map((n, i, a) => i === a.length - 1 ? el('b', '', n) : knop('', () => { pad = pad.slice(0, i); teken(); }, n, ikoon(TEKEN.pijl)))) : null;
  return [el('div', 'mapkolommen', el('div', 'mapvakken blijfstaan', ...lijst_), el('div', 'vakpaneel_', vakKleur(el('div', 'vakband', vakTegel(mapNaam(v), false, 'groot'), el('div', 'groei', el('b', '', mapNaam(v)), el('span', '', v.leerkracht || koppels.has(v.id) && v.naam !== mapNaam(v) && v.naam || telTekst(bestanden.filter(f => f.vak === v.id).length, 'bestand', 'bestanden')))) , mapNaam(v)), kruimels, ...mapInhoud(v, bestanden)))];
}

// ---------- hoger onderwijs: op 20, met studiepunten ----------
function hogerKop() {
  const o = hogerOverzicht(hVakken()), gsm = smal(), leeg_ = o.gemiddelde === null;
  return { titel: leeg_ ? 'Punten' : `${getal(o.gemiddelde)} op 20`, sub: hVakken().length ? [`${getal(o.spBehaald)} van ${getal(o.spTotaal)} studiepunten`, o.tweedeZit && telTekst(o.tweedeZit, 'vak', 'vakken') + ' in 2e zit'].filter(Boolean).join(', ') : 'Nog geen vakken', delen: gsm ? periodeSeg() : null, knoppen: gsm ? [] : [periodeSeg()] };
}
function hogerRij(v) {
  const s = hogerVak(v), k = knop('vakrij_', () => bewerk('hvak', v), vakBalk(v.naam, s.punt === null ? 0 : s.punt * 5, `${getal(s.sp)} SP, ${v.semester === 'jaar' ? 'jaarvak' : 'semester ' + v.semester}${s.zit2 !== null ? ', 2e zit' : ''}${Number(v.doel) ? ', doel ' + getal(Number(v.doel)) : ''}`),
    el('span', 'vakgetal', el('b', s.status === 'tweedezit' || s.status === 'nietgeslaagd' ? 'rood_' : '', punt20(s.punt)), el('span', s.status === 'geslaagd' ? 'groen_' : s.status === 'tweedezit' || s.status === 'nietgeslaagd' ? 'rood_' : '', s.status === 'open' ? 'open' : STATUS[s.status].toLowerCase())));
  return zegNaam(k, s.punt === null ? 'nog geen punt' : 'op 20');
}
function hogerPunten() {
  const vakken = hVakken();
  if (!vakken.length) return [vakChips(), el('div', 'deel legestart', leegTekening('vakken'), el('h3', '', 'Nog geen vakken'), el('p', 'stil_', 'Voeg je vakken toe met hun studiepunten. Een punt vul je in zodra je het kent.'), el('div', 'knoppen', knop('knop', nieuwVak, '+ Vak')))];
  const lijst_ = el('div', 'vaklijst', ...vakken.map(hogerRij)), evo = onderdeel('grafieken', () => hEvolutie(vakken, doelVan('hoger')));
  return smal() ? [vakChips(), lijst_, evo].filter(Boolean) : [el('div', 'vakkolommen', lijst_, el('div', 'vakpaneel_', evo))];
}
