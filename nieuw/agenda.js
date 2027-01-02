// Agenda: week, maand, te doen (lijst) en planner; op de gsm dag in plaats van week.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- stand ----------
let agBeeld = null; // week (op gsm: dag), maand, lijst of planner
let maandNr = 0, dagNr = null, schuif = 0, lesOpen = null, paneelOpen = null;
const beeld = () => { agBeeld ||= bewaard('gradus-agenda')?.beeld || 'week'; return smal() && agBeeld === 'planner' && !kanLeren() ? 'lijst' : agBeeld; };
function zetBeeld(b) { if (beeld() === b) return; sluitPop(); agBeeld = b; schuif = 0; paneelOpen = lesOpen = null; kiesAan = null; zetBewaard('gradus-agenda', { beeld: b }); teken(); naarHoogte(0); }
const toont = () => ({ leer: true, les: true, toets: true, taak: true, afspraak: true, klaar: false, sorteer: 'datum', vak: '', ...bewaard('gradus-tonen') });
const zetToont = w => { zetBewaard('gradus-tonen', { ...toont(), ...w }); teken(); };
const maandagVan = d => { const x = dag0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const weekStart = () => { const x = maandagVan(new Date()); x.setDate(x.getDate() + week * 7); return x; };
const maandStart = () => { const x = new Date(); return new Date(x.getFullYear(), x.getMonth() + maandNr, 1); };
const plusDagen = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// Ga naar een dag: week en dag goed zetten.
function naarDag(d) { const van = dagKeuze(); week = Math.round((maandagVan(d) - maandagVan(new Date())) / 6048e5); dagNr = (new Date(d).getDay() + 6) % 7; schuif = Math.sign(dag0(d) - van); lesOpen = null; }
function dagKeuze() {
  if (dagNr === null) {
    dagNr = week === 0 ? (new Date().getDay() + 6) % 7 : 0;
    // In het weekend meteen de maandag die komt.
    if (week === 0 && dagNr > 4 && !dagInhoud(dag0(new Date())).alles.length) { week = 1; dagNr = 0; }
  }
  return plusDagen(weekStart(), dagNr);
}
const isExamenNu = e => alsExamen(e, aan('examens') ? examenPeriodes() : []);
// 2: een toets die je afvinkt, heb je geleerd. Ze blijft staan tot ze begint, want je moet er nog naartoe.
const isToetsTaak = t => t.soort === 'taak' && !t.groepTaak && soortTaak(t) === 'Toets';
const isGeleerd = t => isToetsTaak(t) && !!t.klaar && new Date(t.heleDag ? +dag0(t.van) + 864e5 : t.van) > new Date();
const nogOpen = t => !t.klaar || isGeleerd(t);
const geleerdZin = t => `Geleerd. De toets blijft staan tot ${t.heleDag ? 'en met ' : ''}${dagTekst(t.van)}${t.heleDag ? '' : ' ' + uur(t.van)}.`;
const toetsMerk = t => { const m = el('span', 'merkje s-toets' + (t.klaar ? ' geleerd' : '')); m.append(...(t.klaar ? [teken_('vink'), 'Geleerd'] : ['Toets'])); return m; };
const isToets = t => t.soort === 'taak' ? soortTaak(t) === 'Toets' : isExamenNu(t);
const telTekst = (n, een, meer) => n === 1 ? `1 ${een}` : `${n} ${meer}`;
// "3 toetsen en 1 taak"
function telItems(l) {
  const ex = l.filter(e => isToets(e) && (e.soort !== 'taak' || isExamenNu(e))), x = new Set(ex.map(e => e.vak || e.id)).size, t = l.filter(e => e.soort === 'taak' && isToets(e) && !ex.includes(e)).length, k = l.filter(e => e.soort === 'taak' && !isToets(e)).length;
  return [x && telTekst(x, 'examen', 'examens'), t && telTekst(t, 'toets', 'toetsen'), k && telTekst(k, 'taak', 'taken')].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' en $1');
}

// ---------- wat staat er op een dag ----------
// blokken = met een uur (lessen, examens, afspraken, leerblokken); los = de rest van die dag.
function dagInhoud(d) {
  const items = vanDag(+dag0(d)).filter(e => !(isVrijItem(e) && (e.heleDag || !metDuur(e)))), ruw = dagBlokken(items), blokken = voegSamen(ruw), in_ = new Set(blokken.flatMap(b => [...b.alle, ...b.taken]));
  const leer = leerBlokken().filter(l => +dag0(l.van) === +dag0(d)).map(l => { const van = minuten(l.van); return { van, tot: van + l.min, leer: l, les: { id: l.id, vak: l.taak.vak, naam: leerNaam(l) }, alle: [], taken: [] }; });
  const los = items.filter(e => !in_.has(e));
  return { d, vrij: vrijOp(d), blokken: [...blokken, ...leer].sort((a, b) => a.van - b.van), los, alles: items, taken: items.filter(e => e.soort === 'taak') };
}
const soortBlok = b => b.leer ? 'leer' : b.examen ? 'examen' : b.afspraak || b.les.soort === 'andere' ? 'afspraak' : 'les';
const blokNaam = b => b.leer ? leerNaam(b.leer) : naamBlok(b);
const openBlok = b => () => b.leer ? leerMenu(b.leer) : soortBlok(b) === 'les' ? detailLes(b) : detailItem(b.les);
// Het merkje op een tegel: het belangrijkste eerst.
function merkVan(b) {
  if (b.examen) return 'Examen';
  const t = toont(), l = b.taken.filter(x => soortTaak(x) === 'Toets' ? t.toets : t.taak); if (!l.length) return '';
  const orde = ['Toets', 'Taak', 'To-do', 'Meebrengen'], een = l.slice().sort((x, y) => x.klaar - y.klaar || orde.indexOf(soortTaak(x)) - orde.indexOf(soortTaak(y)))[0], s = soortTaak(een);
  return (s === 'Meebrengen' && titelTaak(een).length <= 9 ? titelTaak(een) : s === 'Meebrengen' ? 'Mee' : s) + (l.length > 1 ? ` +${l.length - 1}` : '');
}

// ---------- kop ----------
const kopPijl = (kant, naam, actie) => { const k = knop('rondknop', actie, ikoon(kant < 0 ? 'M14.5 5l-7 7 7 7' : TEKEN.pijl)); k.setAttribute('aria-label', naam); k.dataset.tip = naam; k.dataset.blijf = 'pijl' + kant; return k; };
function stapWeek(n) { week += n; schuif = n; paneelOpen = lesOpen = null; teken(); }
function stapMaand(n) { maandNr += n; schuif = n; teken(); }
function stapDag(n) {
  const dagen = dagenVan(weekStart()).map(x => x.i); dagKeuze(); const j = dagen.indexOf(dagNr) + n; lesOpen = null;
  if (j >= 0 && j < dagen.length) dagNr = dagen[j]; else { week += n; const nieuw_ = dagenVan(weekStart()).map(x => x.i); dagNr = n > 0 ? nieuw_[0] : nieuw_.at(-1); }
  schuif = n; teken();
}
function naarNu() { schuif = -Math.sign(beeld() === 'maand' ? maandNr : week); week = 0; dagNr = null; maandNr = 0; teken(); }
// Laptop: bladeren en terug naar vandaag in één witte knop. Vandaag staat er altijd, zodat het pijltje niet verspringt terwijl je klikt.
function bladerKnop(weg, wat, stap) {
  const nu = knop('nupil bladernu', naarNu, 'Vandaag'); nu.disabled = !weg;
  const n = el('div', 'bladeren', kopPijl(-1, 'Vorige ' + wat, () => stap(-1)), nu, kopPijl(1, 'Volgende ' + wat, () => stap(1))); n.setAttribute('role', 'group'); n.setAttribute('aria-label', 'Bladeren'); return n;
}
// Gsm, Maand: de maand ervoor en erna, met hun naam.
function maandKnop(m, stap) {
  const d = new Date(m.getFullYear(), m.getMonth() + stap, 1), naam = d.toLocaleDateString('nl-BE', { month: 'long' }), kort = liggend() || tekstMaat() >= 1.3 ? d.toLocaleDateString('nl-BE', { month: 'short' }) : naam, pijl = ikoon(stap < 0 ? 'M14.5 5l-7 7 7 7' : TEKEN.pijl), k = knop('maandknop', () => stapMaand(stap), ...(stap < 0 ? [pijl, el('span', '', hoofd(kort))] : [el('span', '', hoofd(kort)), pijl]));
  k.setAttribute('aria-label', (stap < 0 ? 'Vorige maand, ' : 'Volgende maand, ') + naam); k.dataset.blijf = 'pijl' + stap; return k;
}
function agendaKop() {
  const b = beeld(), gsm = smal(), start = weekStart(), hoofd_ = d => d.toLocaleDateString('nl-BE', { day: 'numeric', month: gsm && innerWidth <= 360 ? 'short' : 'long' });
  // Op gsm staan de tabs bovenaan in de kop, in elke weergave op dezelfde plaats.
  const tabs = gsm ? el('div', 'seg delen agtabs', ...[['week', liggend() ? 'Week' : 'Dag'], ['maand', 'Maand'], ['lijst', 'To-do'], ...(kanLeren() ? [['planner', 'Planner']] : [])].map(([w, n]) => { const k = knop('', () => zetBeeld(w), n); k.setAttribute('aria-pressed', b === w); k.dataset.blijf = 'tab' + w; return k; })) : null;
  const nu_ = weg => weg ? knop('nupil', naarNu, 'Vandaag') : null;
  if (b === 'maand') {
    const m = maandStart(), eind = new Date(m.getFullYear(), m.getMonth() + 1, 1), l = zichtbareAgenda().filter(e => new Date(e.van) >= m && new Date(e.van) < eind);
    return { titel: hoofd(m.toLocaleDateString('nl-BE', gsm && m.getFullYear() === new Date().getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' })), sub: gsm && maandNr ? telTekst(l.filter(isToets).length, 'toets', 'toetsen') : telItems(l) || 'Geen toetsen of taken', knoppen: gsm ? [] : [bladerKnop(maandNr, 'maand', stapMaand)], subknop: gsm ? nu_(maandNr) : null, delen: tabs, onder: gsm ? el('div', 'maandpijlen', ...[-1, 1].map(s => maandKnop(m, s))) : null };
  }
  if (b === 'lijst') { const l = lijstItems().filter(nogOpen); return { titel: 'To-do', sub: telItems(l) || 'Geen openstaande taken', delen: tabs, knoppen: [] }; }
  if (b === 'planner' && gsm) { const n = leerTaken().length, k = plannerKnoppen(); return { titel: 'Planner', sub: !n ? 'Geen toetsen op komst' : k.nog >= 5 ? `Nog ${duurKort(k.nog)} te plannen` : 'Alles is gepland', delen: tabs, knoppen: [] }; }
  if (b === 'planner') { const n = leerTaken().length, k = plannerKnoppen(); return { titel: 'Planner', sub: n ? telTekst(n, 'toets', 'toetsen') + ' op komst' + (k.nog >= 5 ? `, nog ${duurKort(k.nog)} te plannen` : k.komend ? ', alles staat in je week' : '') : 'Geen toetsen op komst', knoppen: [...k.knoppen, bladerKnop(week, 'week', stapWeek)] }; }
  if (!gsm) {
    const eind = plusDagen(start, 7), l = zichtbareAgenda().filter(e => new Date(e.van) >= start && new Date(e.van) < eind), t = telItems(l);
    return { titel: 'Week van ' + hoofd_(start), sub: t ? t + ' deze week' : 'Geen toetsen of taken deze week', knoppen: [bladerKnop(week, 'week', stapWeek)] };
  }
  if (liggend()) {
    const start = maandagVan(dagKeuze()), eind = plusDagen(start, 7), l = zichtbareAgenda().filter(e => new Date(e.van) >= start && new Date(e.van) < eind), laatste = dagenVan(start).at(-1).d, over = Math.round((start - maandagVan(new Date())) / 6048e5);
    return { titel: over === 0 ? 'Deze week' : over === 1 ? 'Volgende week' : over === -1 ? 'Vorige week' : 'Week van ' + start.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }), sub: (start.getMonth() === laatste.getMonth() ? start.getDate() : hoofd_(start)) + ' tot ' + hoofd_(laatste), delen: tabs, knoppen: [], onder: el('div', 'lwonder', el('p', '', telItems(l) || 'Geen openstaande taken'), el('div', 'weekblader', kopPijl(-1, 'Vorige week', () => stapWeek_(-1)), kopPijl(1, 'Volgende week', () => stapWeek_(1)), nu_(over && !(over === 1 && new Date().getDay() % 6 === 0)))) };
  }
  const d = dagKeuze(), x = dagInhoud(d), lessen = x.blokken.filter(schoolBlok_), nu = isVandaag(d), rest = lessen.filter(q => q.tot > nuMin()).length;
  const stand_ = x.vrij ? x.vrij.naam : !lessen.length ? 'geen lessen' : nu ? (rest ? `nog ${telTekst(rest, 'les', 'lessen')}` : 'lessen voorbij') : telTekst(lessen.length, 'les', 'lessen');
  return { titel: hoofd(weekdag(d)), sub: nu && !x.vrij ? [d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }), stand_].join(', ') : hoofd_(d), subknop: nu ? null : nu_(true), delen: tabs, knoppen: [], onder: dagStrip(d) };
}
const schoolBlok_ = b => !b.leer && schoolBlok(b);
// De week als strook in de kop. Bolletjes in de kleur van het vak: wat er die dag nog moet.
function dagStrip(d) {
  const dagen = dagenVan(weekStart()).map(x => x.d), al = dagen.some(x => +x === +dag0(d)) ? dagen : [...dagen, dag0(d)].sort((a, b) => a - b);
  const strip = el('div', 'dagstrip', ...al.map(x => {
    const l = dagInhoud(x).alles.filter(e => (e.soort === 'taak' && nogOpen(e)) || isExamenNu(e)), aan_ = +x === +dag0(d);
    const k = knop('dagkies' + (aan_ ? ' aan' : '') + (isVandaag(x) ? ' nu' : ''), () => { if (aan_) return; naarDag(x); teken(); }, el('span', '', x.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', x.getDate()),
      el('i', 'stippen', ...[...l.map(e => vakKleur(el('i', isToets(e) ? 'vol' : ''), e.vak)), ...leerOp(x).map(leerStip)].slice(0, 3)));
    k.setAttribute('aria-pressed', aan_); zegNaam(k, volDatum(x), telItems(l)); return k;
  }));
  return veeg(strip, n => stapWeek_(n));
}
const stapWeek_ = n => { const d = dagKeuze(); naarDag(plusDagen(d, 7 * n)); teken(); };
// Vegen met de vinger: het vlak volgt, en springt terug als je loslaat.
function veeg(n, stap) {
  let s = null;
  n.addEventListener('touchstart', e => { s = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 } : null; }, { passive: true });
  n.addEventListener('touchmove', e => {
    if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.aan) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (Math.abs(dx) < 12) return; s.aan = true; }
    s.dx = dx; n.style.transition = 'none'; n.style.transform = `translateX(${dx * .6}px)`; n.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 500);
  }, { passive: true });
  const los = () => { if (!s) return; const { aan: a, dx } = s; s = null; if (!a) return; if (Math.abs(dx) > 60) return stap(dx < 0 ? 1 : -1); n.style.transition = 'transform var(--gewoon) var(--vloei),opacity var(--gewoon)'; n.style.transform = n.style.opacity = ''; };
  n.addEventListener('touchend', los); n.addEventListener('touchcancel', () => { if (s) s.dx = 0; los(); });
  return n;
}

// ---------- scherm ----------
function agendaTeken() {
  const b = beeld(), uit = b === 'maand' ? maandBeeld() : b === 'lijst' ? lijstBeeld() : b === 'planner' ? (smal() ? plannerGsm() : plannerBeeld()) : liggend() ? weekKlein() : smal() ? dagBeeld() : weekBeeld();
  if (schuif) uit.classList.add(schuif > 0 ? 'van-rechts' : 'van-links');
  schuif = 0;
  return [b === 'week' ? examenNotitie(weekStart()) : null, uit].filter(Boolean);
}
function agendaZij() {
  const b = beeld(), t = toont(), kies = (w, ic, naam) => { const k = knop('zijkeus', () => zetBeeld(w), ikoon(ic), naam); if (b === w) k.setAttribute('aria-current', 'page'); k.dataset.blijf = 'b' + w; return k; };
  const v = (naam, s, kleur) => { const k = zijVink(naam, t[s], w => zetToont({ [s]: w })); k.style.setProperty('--plek', kleur); return k; };
  const leerVink = () => leerBlokken().length ? v('Leren', 'leer', 'var(--groen)') : null;
  const uit = [['Bekijken', kies('week', TEKEN.kalender, 'Week'), kies('maand', 'M4 5h16v15H4zM4 10h16M4 15h16M9.300 10v10M14.700 10v10', 'Maand'), kies('lijst', 'M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1', 'To-do'), kies('planner', TEKEN.klok, 'Planner')]];
  if (b === 'week') uit.push(['Tonen', v('Lessen', 'les', '#fff'), v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Afspraken', 'afspraak', 'var(--blauw)'), leerVink()].filter(Boolean));
  else if (b === 'maand') uit.push(['Tonen', v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Afspraken', 'afspraak', 'var(--blauw)'), leerVink()].filter(Boolean));
  else if (b === 'lijst') uit.push(['Tonen', v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Afgewerkte items', 'klaar', '#fff')]);
  else { const p = leerPlan(), o = (naam, s) => zijVink(naam, p[s], w => { inst.leerplan = { ...p, [s]: w }; teken(); doe(() => bewaarInst({ leerplan: inst.leerplan })); }, 'rustig_'); uit.push(['Leerblokken', o('Weekend toestaan', 'weekend'), o('Niet na 21:00', 'laat'), o('Pauzes voorzien', 'pauze'), ...(BEKIJK ? [] : plannerExtra())]); }
  return uit;
}

// ---------- week op de laptop: de hoogte van een les is haar duur ----------
// Zet een uur om naar een hoogte. Lesuren krijgen alle plaats, pauzes en gaten blijven klein.
function uurSchaal(blokken, uren, ruimte, klein) {
  const rand = [...new Set([...uren.flatMap(u => [u.van, u.tot]), ...blokken.flatMap(b => [b.van, b.tot])])].sort((a, b) => a - b); if (rand.length < 2) return null;
  const pauzes = uren.map((_, i) => pauzeNa(uren, i)).filter(Boolean), stuk = [];
  for (let i = 0; i < rand.length - 1; i++) {
    const a = rand[i], b = rand[i + 1], w = b - a, m = (a + b) / 2, p = pauzes.find(q => m > q.van && m < q.tot);
    if (uren.some(u => m > u.van && m < u.tot)) stuk.push({ a, b, w, les: true });
    else if (p) stuk.push({ a, b, w, h: w * (p.tot - p.van >= 40 ? 42 : 28) / (klein ? 3 : 1) / (p.tot - p.van) });
    else if (blokken.some(q => m > q.van && m < q.tot)) stuk.push({ a, b, w, h: w * 1.05 });
    else stuk.push({ a, b, w, h: Math.min(30, w * .6) });
  }
  const vast = stuk.reduce((a, s) => a + (s.h || 0), 0), les = stuk.reduce((a, s) => a + (s.les ? s.w : 0), 0), S = Math.max(klein ? .84 : innerHeight <= 820 ? 1.62 : 1.78, Math.min(2.3, (ruimte - vast) / Math.max(1, les)));
  stuk.forEach(s => { if (s.les) s.h = s.w * S; });
  // Een korte afspraak moet leesbaar blijven.
  for (const b of blokken) { const deel_ = stuk.filter(s => s.a >= b.van && s.b <= b.tot), h = deel_.reduce((a, s) => a + s.h, 0); const laagst = klein ? 40 : 58; if (h && h < laagst) deel_.forEach(s => { s.h *= laagst / h; }); }
  let y = 0; stuk.forEach(s => { s.y = y; y += s.h; });
  const op = m => { if (m <= rand[0]) return 0; const s = stuk.find(q => m <= q.b) || stuk.at(-1); return s.y + Math.min(1, (m - s.a) / s.w) * s.h; };
  const terug = h => { const s = stuk.find(q => h <= q.y + q.h) || stuk.at(-1); return s.a + (h - s.y) / s.h * s.w; };
  return { op, terug, hoog: y, pauzes, rand, van: rand[0], tot: rand.at(-1) };
}
// Wat tegelijk valt, staat naast elkaar.
function banen(l) {
  const uit = new Map(); let groep = [], eind = -1;
  const sluit = () => { const n = Math.max(0, ...groep.map(g => g.baan)) + 1; groep.forEach(g => uit.set(g.b, { baan: g.baan, n })); groep = []; };
  for (const b of l.slice().sort((x, y) => x.van - y.van || y.tot - x.tot)) {
    if (b.van >= eind) { sluit(); eind = -1; }
    const bezet = new Set(groep.filter(g => g.b.tot > b.van).map(g => g.baan)); let baan = 0; while (bezet.has(baan)) baan++;
    groep.push({ b, baan }); eind = Math.max(eind, b.tot);
  }
  sluit(); return uit;
}
function weekTegel(b, d, hoog, smal_) {
  const merk = merkVan(b), t = toont(), soort = soortBlok(b), toets = (b.examen || b.taken.some(x => soortTaak(x) === 'Toets')) && t.toets, nu = isVandaag(d) && nuMin() >= b.van && nuMin() < b.tot, voorbij = dag0(d) < dag0(new Date()) || (isVandaag(d) && nuMin() >= b.tot);
  // In een smalle kolom valt het einduur weg. In de naam staat het daarom achteraan, zodat die altijd begint met wat je ziet.
  const tot = el('span', 'wtot', ' tot ' + klok(b.tot)); tot.setAttribute('aria-hidden', 'true');
  const k = knop(['wtegel', toets && 'toets_', voorbij && 'voorbij', nu && 'bezig', soort === 'leer' && 'leer', soort === 'afspraak' && 'afspraak', hoog < 66 && 'laag', smal_ && 'nauw'].filter(Boolean).join(' '), openBlok(b),
    el('span', 'wkop', b.les.vak ? vakTegel(b.les.vak, voorbij || soort === 'leer') : icoonTegel(soort === 'leer' ? 'klok' : 'kalender'), el('span', 'wuur', klok(b.van), tot), merk ? el('span', 'merkje', merk) : null),
    el('b', /\S{13}/.test(blokNaam(b)) ? 'lang_' : '', (b.examen && b.les.vak ? kortVak(b.les.vak) : blokNaam(b)).replace(/^Lichamelijke opvoeding$/i, 'LO')), soort === 'leer' ? el('span', '', 'Leren, ' + duurKort(b.leer.min)) : plaats(b.les.lokaal) ? el('span', '', plaats(b.les.lokaal)) : null,
    hoog > 112 && b.les.vak && b.les.naam && soort !== 'leer' ? el('span', 'wover', b.les.naam) : null, nu && hoog > 120 ? el('b', 'wnog', hoofd(nogTijd(b.tot - nuMin()))) : null);
  vakKleur(k, b.les.vak || ''); const uitleg = [blokNaam(b), `${klok(b.van)} tot ${klok(b.tot)}`, plaats(b.les.lokaal)].filter(Boolean).join(', '); if (smal_ || hoog < 66) k.dataset.tip = uitleg;
  zegNaam(k, kortVak(b.les.vak || '') !== blokNaam(b) && !zichtTekst(k).includes(blokNaam(b)) && blokNaam(b), hoog <= 66 && plaats(b.les.lokaal), 'tot ' + klok(b.tot));
  metMenu(k, () => blokActies(b));
  return metOpen(k, (soort === 'les' ? 'l' : 'a') + b.les.id, openBlok(b));
}
// De nu-lijn is donker, behalve op een zwarte of neutrale tegel.
const lijnKlas = b => soortBlok(b) === 'les' || b.examen ? (vakStijl(b.les.vak || b.les.naam).kleur.startsWith('var') ? ' opfrans' : '') : ' neutraal';
const blokActies = b => b.leer ? leerActies(b.leer) : [['Openen', openBlok(b)], ...b.taken.slice(0, 3).map(t => [(isToetsTaak(t) ? t.klaar ? 'Markeren als niet geleerd: ' : 'Geleerd: ' : t.klaar ? 'Markeren als niet afgewerkt: ' : 'Klaar: ') + titelTaak(t).slice(0, 28), () => zetKlaar(t)]), b.les.vak && !BEKIJK && ['Taak toevoegen', () => bewerk('agenda', null, { soort: 'taak', vak: b.les.vak, van: b.les.van })], b.les.vak && !BEKIJK && ['Toets toevoegen', () => bewerk('agenda', null, { soort: 'taak', type: 'Toets', vak: b.les.vak, van: b.les.van })], wijzigActie('agenda', b.les)];
const losPil = e => { const k = knop('lospil' + (e.klaar && !isToetsTaak(e) ? ' af' : '') + (isToets(e) ? ' vol' : ''), () => detailItem(e), e.vak ? vakTegel(e.vak, !isToets(e)) : icoonTegel(e.soort === 'taak' ? 'vink' : 'kalender'), el('span', 'knip', isExamenNu(e) ? examenTitel(e) : e.naam || e.vak || e.type || 'Activiteit')); if (e.soort === 'taak') metMenu(k, () => taakActies(e)); return metOpen(vakKleur(k, e.vak || ''), 'a' + e.id, () => detailItem(e)); };
// Een studiemoment als regeltje in de maand: klokje, en waarvoor je leert.
const leerPil = l => { const k = knop('lospil leer' + (blokStaat(l) === 'gedaan' ? ' af' : ''), () => openBlokPop(l, k), el('span', 'vt om', teken_('klok')), el('span', 'knip', leerNaam(l))); zegNaam(k, 'leren', blokTijd(l)); k.dataset.tip = `Leren, ${blokTijd(l)}`; metMenu(k, () => leerActies(l)); return metOpen(vakKleur(k, l.taak.vak || l.taak.naam), 'a' + l.id, () => openBlokPop(l, k)); };
const leerOp = d => toont().leer ? leerBlokken().filter(l => +dag0(l.van) === +dag0(d)) : [];
const leerStip = l => vakKleur(el('i', 'leer'), l.taak.vak || l.taak.naam);
const toonItem = (e, t = toont()) => e.soort === 'taak' ? (soortTaak(e) === 'Toets' ? t.toets : t.taak) : isExamenNu(e) ? t.toets : t.afspraak;
function weekBeeld() {
  const start = weekStart(), t = toont(), uren = lesuren(), m = nuMin(), dagen = dagenVan(start).map(x => ({ ...dagInhoud(x.d), i: x.i }));
  for (const x of dagen) {
    x.uit = Math.max(0, ...x.blokken.filter(schoolBlok_).map(b => b.tot));
    x.blokken = x.blokken.filter(b => { const s = soortBlok(b); return s === 'les' ? t.les || merkVan(b) : s === 'examen' ? t.toets : s === 'leer' ? t.leer : t.afspraak; }); x.los = x.los.filter(e => toonItem(e, t));
  }
  const paneel = paneelOpen ? paneelNode() : null, losN = Math.max(0, ...dagen.map(x => Math.min(3, x.los.length))), ruimte = innerHeight - 32 - (VOORBEELD ? 72 : 0) - ($('kop').offsetHeight || 112) - 22 - 62 - losN * 36 - 24;
  const S = uurSchaal(dagen.flatMap(x => x.blokken), uren, ruimte), n = dagen.length;
  const raster = el('div', 'week'); raster.style.setProperty('--n', n);
  raster.append(el('span', 'weekhoek'), ...dagen.map(x => {
    const nu = isVandaag(x.d), voorbij = x.d < dag0(new Date()), tel = telItems(x.alles.filter(e => nogOpen(e) || voorbij)), mee = x.taken.find(e => soortTaak(e) === 'Meebrengen' && !e.klaar);
    const sub = voorbij ? 'Voorbij' : x.vrij ? 'Vrij' : tel === '1 taak' && mee && titelTaak(mee).length <= 12 ? titelTaak(mee) + ' mee' : tel || (x.uit ? 'Uit om ' + klok(x.uit) : 'Geen lessen');
    const kortsub = voorbij || x.vrij ? sub : tel ? tel.split(/, | en /)[0] : x.uit ? 'Tot ' + klok(x.uit) : 'Vrij';
    return el('div', 'wdag' + (nu ? ' nu' : ''), el('div', 'wdagkop', el('b', '', hoofd(weekdag(x.d)).slice(0, 2), el('span', 'dagrest', weekdag(x.d).slice(2)), ' ' + x.d.getDate()), el('span', 'knip', el('span', 'sublang', sub), el('span', 'subkort', kortsub))), ...x.los.slice(0, 3).map(losPil), x.los.length > 3 ? el('span', 'losmeer', `en nog ${x.los.length - 3}`) : null);
  }));
  // Heel de week vrij: geen leeg uurrooster, wel wanneer het weer begint.
  if (dagen.every(x => x.vrij && !x.blokken.length)) {
    const v = dagen.at(-1).vrij, terug = plusDagen(new Date(v.tot + 'T12:00'), 1), eerst = (() => { for (let i = 0; i < 9; i++) { const d = plusDagen(terug, i); if (d.getDay() % 6 && !vrijOp(d)) return d; } return terug; })(), nog = inDagen(v.tot + 'T12:00') + 1;
    return el('div', 'weekvlak', el('div', 'weekdeel', raster, el('div', 'vrijweek', icoonTegel('zon', 'groot'), el('h3', '', v.naam), el('p', '', `${dagKort(v.van)} tot en met ${dagKort(v.tot)}` + (nog > 0 && inDagen(v.van + 'T12:00') <= 0 ? `, nog ${telTekst(nog, 'dag', 'dagen')}` : '')), knop('knop', () => { naarDag(eerst); paneelOpen = null; teken(); }, 'Naar de week van ' + maandagVan(eerst).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' })))), paneel);
  }
  if (!S) return el('div', 'weekvlak', el('div', 'weekdeel', raster, el('div', 'leegvak open_', leegTekening('agenda'), el('b', '', 'Nog geen lessen in deze week'), el('p', '', 'Voeg een item toe of kies met de pijlen een andere week.'), BEKIJK ? null : knop('knop', () => bewerk('agenda'), '+ Toevoegen'))), paneel);
  const as = el('div', 'weekas'), h = S.hoog; as.style.height = h + 'px'; let vorig = -99;
  const uurRand = [...new Set([...uren.flatMap(u => [u.van, u.tot]), ...(uren.length ? S.rand.filter(r => r < uren[0].van || r > uren.at(-1).tot) : S.rand)])].sort((a, b) => a - b), ditWeek = dagen.some(x => isVandaag(x.d)) && m >= S.van && m <= S.tot;
  const veld = el('div', 'weekveld'); veld.style.height = h + 'px';
  for (const r of uurRand) { const y = S.op(r); if (y - vorig < 19) continue; vorig = y; if (!ditWeek || Math.abs(S.op(m) - y) > 19) { const u = el('span', '', klok(r)); u.style.top = y + 'px'; as.append(u); } const l = el('i', 'weeklijn'); l.style.top = y + 'px'; veld.append(l); }
  for (const p of S.pauzes) { const a = S.op(p.van), b = S.op(p.tot), x = el('div', 'weekpauze', el('b', '', p.naam), el('b', '', `${klok(p.van)} tot ${klok(p.tot)}`)); x.style.top = a + 3 + 'px'; x.style.height = b - a - 6 + 'px'; veld.append(x); }
  const kolommen = el('div', 'weekkolommen', ...dagen.map(x => {
    const kol = el('div', 'weekkol' + (isVandaag(x.d) ? ' nu' : '')), plek = banen(x.blokken);
    for (const b of x.blokken) { const { baan, n: k } = plek.get(b), y = S.op(b.van), hoog = Math.max(40, S.op(b.tot) - y), g = weekTegel(b, x.d, hoog, k > 1), r = g.classList.contains('toets_') ? 4 : 0; Object.assign(g.style, { top: y + 2 + r + 'px', height: hoog - 4 - 2 * r + 'px', left: `calc(${baan / k * 100}% + ${(baan ? 2 : 0) + r}px)`, width: `calc(${100 / k}% - ${(k > 1 ? 2 : 0) + 2 * r}px)` });
      if (isVandaag(x.d) && m >= b.van && m < b.tot) { const l = el('i', 'tegellijn' + lijnKlas(b)); l.style.top = S.op(m) - y - 2 - r + 'px'; g.prepend(l); } kol.append(g); }
    // Klik op een lege plek: daar een afspraak zetten.
    if (!BEKIJK) kol.addEventListener('click', e => { if (e.target !== kol) return; const van = Math.round(S.terug(e.offsetY) / 5) * 5, u = uren.find(q => van >= q.van && van < q.tot), a = u ? u.van : van, op = q => { const z = new Date(x.d); z.setHours(0, q, 0, 0); return z.toISOString(); }; bewerk('agenda', null, { soort: 'andere', type: 'Afspraak', van: op(a), tot: op(u ? u.tot : a + 60) }); });
    return kol;
  }));
  // Vrije dagen naast elkaar zijn één rustig vlak, geen rij kopieën.
  for (let i = 0; i < n; i++) { const x = dagen[i]; if (!x.vrij || x.blokken.length) continue; let j = i; while (dagen[j + 1]?.vrij?.naam === x.vrij.naam && !dagen[j + 1].blokken.length) j++; const v = el('div', 'weekvrij', icoonTegel('zon'), el('b', '', x.vrij.naam), el('span', '', 'Geen lessen')); v.style.gridColumn = `${i + 1} / ${j + 2}`; v.style.gridRow = 1; kolommen.append(v); i = j; }
  kolommen.querySelectorAll('.weekkol').forEach((k, i) => { k.style.gridColumn = i + 1; k.style.gridRow = 1; });
  veld.append(kolommen);
  if (ditWeek) { const y = S.op(m), l = el('i', 'weeknu'), u = el('b', 'weeknuuur', klok(m)); l.style.top = u.style.top = y + 'px'; veld.prepend(l); as.append(u); }
  raster.append(as, veld);
  return el('div', 'weekvlak' + (paneel ? ' metpaneel' : ''), el('div', 'weekdeel', raster), paneel);
}

// ---------- paneel naast de week ----------
const paneelKan = () => scherm === 'agenda' && beeld() === 'week' && innerWidth >= 1180;
// Openen en sluiten vloeien: de week schuift op en het paneel komt erbij.
function vloeiend(f) { if (document.startViewTransition && !rustig() && !smal()) { document.documentElement.classList.add('paneelvloei'); document.startViewTransition(f).finished.finally(() => document.documentElement.classList.remove('paneelvloei')); } else f(); }
function openPaneel(sleutel) { const was = paneelOpen; paneelOpen = sleutel; if (was) { teken(); } else vloeiend(teken); $('scherm').querySelector('.paneel h3')?.focus({ preventScroll: true }); }
function sluitPaneel() { const s = paneelOpen; paneelOpen = null; vloeiend(() => { teken(); [...document.querySelectorAll('#scherm [data-open]')].find(n => n.dataset.open === s)?.focus({ preventScroll: true }); }); }
function paneelNode() {
  const id = paneelOpen.slice(1); let info = null;
  if (paneelOpen[0] === 'l') { for (const x of dagenVan(weekStart())) { const b = voegSamen(x.blokken).find(b => b.alle.some(e => String(e.id) === id)); if (b) { info = lesInfo(b); break; } } }
  else { const e = zichtbareAgenda().find(e => String(e.id) === id); if (e) info = itemInfo(e); }
  if (!info) { paneelOpen = null; return null; }
  return el('section', 'paneel', ...detailDelen(info, sluitPaneel));
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && paneelOpen && typeof scherm !== 'undefined' && scherm === 'agenda' && !document.querySelector('dialog[open]') && !e.defaultPrevented) sluitPaneel(); });

// ---------- details van een les, taak of afspraak ----------
// Overal dezelfde opbouw: gekleurde kop, dan de inhoud. In een venster of in het paneel.
function detailDelen(o, sluit, pijlen = []) {
  const op = o.kleur.startsWith('var') || /^#[0-9a-f]{6}$/i.test(o.kleur) ? tekstOp(o.kleur) : '#fff', kop = el('h3', '', o.titel); kop.id = 'vtitel'; kop.tabIndex = -1;
  const weg = knop('detailknop', sluit, ikoon('M6 6l12 12M18 6L6 18')); weg.setAttribute('aria-label', 'Sluiten');
  const band = el('div', 'detailband' + (o.kleur.startsWith('var') ? ' frans' : ''), o.vak ? vakTegel(o.vak, false) : icoonTegel(o.teken || 'kalender'), el('div', 'groei', kop, o.onder ? el('p', '', o.onder) : null), ...pijlen, weg);
  band.style.setProperty('--vk', o.kleur); band.style.setProperty('--op', op);
  const rijen = (o.gegevens || []).filter(([, v]) => v);
  return [band, el('div', 'detaillijf', rijen.length ? el('dl', '', ...rijen.map(([n, v]) => el('div', '', el('dt', '', n), el('dd', '', v)))) : null, ...[o.extra].flat().filter(Boolean), (o.knoppen || []).some(Boolean) ? el('div', 'knoppen', ...o.knoppen) : null)];
}
function toonInfo(o) {
  if (o.sleutel && paneelKan() && !$('venster').open) return openPaneel(o.sleutel);
  const d = $('venster'); delete d.dataset.uitleg; delete d.dataset.haal;
  const buren = ladeBuren(o.sleutel), pijl = (t, naar, naam) => { const k = knop('detailknop ladeknop', () => naar && naar._open(), ikoon(t)); k.setAttribute('aria-label', naam); k.dataset.stap = naam; k.disabled = !naar; return k; };
  d.replaceChildren(el('div', 'detail', ...detailDelen(o, () => d.close(), buren ? [pijl('M6 15l6-6 6 6', buren.vorige, 'Vorige'), pijl('M6 9l6 6 6-6', buren.volgende, 'Volgende')] : [])));
  d._sleutel = o.sleutel; toonDialoog(d, true); d.scrollTop = 0; merkOpen(o.sleutel);
}
const detailVenster = (titel, kleur, onder, gegevens, extra, knoppen, sleutel, vak) => toonInfo({ titel, kleur, onder, gegevens, extra, knoppen, sleutel, vak });
const sluitDetail = () => { if ($('venster').open) $('venster').close(); };
const wijzigKnop = e => { const fout_ = e.rij?.bron && !BEKIJK; return knop(fout_ ? 'meldklein' : 'knop stil', () => { sluitDetail(); bewerk('agenda', e); }, fout_ ? 'Fout melden' : 'Aanpassen'); };
const kanLeren = () => aan('focus') && !BEKIJK;
function leerNu(t, min) {
  sluitDetail(); if (timer()) { focusOpen(); return toast('Er loopt al een timer.'); }
  zetKeuze({ voor: 't:' + t.id, ...(min ? { modus: 'vrij', minuten: min } : {}) }); if (min) startTimer(); else gaNaar('focus'); // een ingepland leerblok start meteen
}
const detailDeel = (naam, rechts, ...x) => el('section', '', el('div', 'detailkop_', el('h4', '', naam), rechts ? el('span', '', rechts) : null), ...x);
const dagUur = b => `${hoofd(dagNaam(b.les.van))} ${klok(b.van)}`;
const naarBestanden = v => { sluitDetail(); gekozenMap = v.id; pad = []; detail = true; scherm = 'bestanden'; teken(); naarHoogte(0); };
function lesInfo(b) {
  const e = b.les, uniek = s => [...new Set(b.alle.map(x => x[s]).filter(Boolean))].join(', '), af = b.taken.filter(t => t.klaar).length;
  const v = e.vak && lijst('vak').find(x => vakSleutel(x.naam) === vakSleutel(e.vak)), bst = v && aan('vakken') ? lijst('bestand').filter(f => f.vak === v.id && veilig(f.url)).sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || ''))) : [];
  const stand_ = e.vak && aan('punten') && !isHoger() ? cijfers().vakken.find(x => vakSleutel(x.naam) === vakSleutel(e.vak)) : null, toets = leerTaken().find(t => vakSleutel(t.vak) === vakSleutel(e.vak));
  return { titel: naamBlok(b), kleur: vakStijl(e.vak || e.naam).kleur, vak: e.vak, onder: [`${dagUur(b)} tot ${klok(b.tot)}`, uniek('lokaal') && plaats(uniek('lokaal')).replace(/^Lokaal/, 'lokaal')].filter(Boolean).join(', '), sleutel: 'l' + e.id,
    gegevens: [['Onderwerp', e.vak && uniek('naam')], ['Leerkracht', uniek('leerkracht')]],
    extra: [b.taken.length ? detailDeel('Taken en toetsen', b.taken.length > 1 ? `${af} van ${b.taken.length} klaar` : '', ...b.taken.map(t => taakRij(t, true, true))) : null,
      bst.length ? detailDeel('Bestanden', '', el('div', 'bestandlijst', ...bst.slice(0, 2).map(f => bestandRij(f))), knop('deelknop', () => naarBestanden(v), 'Alles van dit vak')) : null,
      BEKIJK ? null : notitieVeld(e),
      stand_ && stand_.totaal !== null || toets ? el('div', 'detailstand', el('div', 'groei', stand_ && stand_.totaal !== null ? el('b', '', 'Je staat op ' + pct(stand_.totaal, doelVak(stand_.naam))) : el('b', '', titelTaak(toets)), toets ? el('span', '', `${isExamenNu(toets) ? 'Examen' : 'Toets'} ${dagTekst(toets.van)}`) : null), toets && kanLeren() ? knop('knop', () => leerNu(toets), ikoon(TEKEN.klok), 'Leren') : null) : null],
    knoppen: [wijzigKnop(e)] };
}
// Je eigen notitie bij een les of taak. Bewaart vanzelf als je stopt met typen.
function notitieVeld(e, bij = 'deze les') {
  const i = el('textarea'); i.rows = 2; i.maxLength = 1000; i.value = inst.lesnotitie?.[e.id] || ''; i.placeholder = 'Notitie bij ' + bij; i.setAttribute('aria-label', 'Notitie');
  const zegt = el('span', '', ''); let t = null, was = i.value;
  const bewaar = () => { clearTimeout(t); const w = i.value.trim(); if (w === was) return; was = w; const l = { ...inst.lesnotitie }; if (w) l[e.id] = w; else delete l[e.id]; bewaarInst({ lesnotitie: l }).then(() => { zegt.textContent = 'Opgeslagen'; if (lesOpen && smal()) teken(); }, x => { was = null; meldFout('Je notitie is niet opgeslagen: ' + x.message); }); };
  i.oninput = () => { zegt.textContent = ''; clearTimeout(t); t = setTimeout(bewaar, 900); }; i.onblur = bewaar;
  const s = detailDeel('Notitie', ' ', i); s.querySelector('.detailkop_ span').replaceWith(zegt); zegt.setAttribute('role', 'status'); return s;
}
function itemInfo(e) {
  const examen = isExamenNu(e), taak = e.soort === 'taak' && !examen, toets = isToets(e), soort = examen ? 'Examen' : taak ? soortTaak(e) : ['Afspraak', 'Algemeen', 'Activiteit', 'Vrije dag'].includes(e.type) ? e.type : 'Activiteit';
  // Loopt het over meerdere dagen (vakantie, proefwerken), toon dan van wanneer tot wanneer.
  const laatste = e.tot && dag0(new Date(new Date(e.tot) - 1)), wanneer_ = laatste > dag0(e.van) ? `${hoofd(volDatum(e.van))} tot en met ${volDatum(laatste)}` : `${hoofd(volDatum(e.van))}, ${e.heleDag ? 'hele dag' : uur(e.van) + (metDuur(e) ? ' tot ' + uur(e.tot) : '')}`;
  const komt = new Date(e.tot || e.van) > new Date(), klaarKnop = taak ? knop(e.klaar || toets ? 'knop stil' : 'knop', () => { sluitDetail(); zetKlaar(e); }, e.klaar ? toets ? 'Markeren als niet geleerd' : 'Markeren als niet afgewerkt' : toets ? 'Geleerd' : 'Klaar') : null;
  const leer = toets && komt && !e.klaar && !e.groepTaak && kanLeren() ? leerDeel(e) : null;
  return { titel: examen ? examenTitel(e) : taak ? titelTaak(e) : e.naam || e.vak || soort, kleur: e.vak ? vakStijl(e.vak).kleur : '#555A66', vak: e.vak, teken: taak ? 'vink' : 'kalender', onder: [soort, taak && vakKaal(e.vak)].filter(Boolean).join(', '), sleutel: 'a' + e.id,
    gegevens: [['Wanneer', wanneer_], ['Leerkracht', e.leerkracht], ['Lokaal', e.lokaal], ['Omschrijving', e.beschrijving && String(e.beschrijving).slice(0, 1500)], ['Over', examen && e.vak && e.naam]], extra: [leer, e.soort === 'taak' && !e.groepTaak && !BEKIJK ? notitieVeld(e, toets ? 'deze toets' : 'deze taak') : null],
    knoppen: [examen && e.rij?.bron && !BEKIJK && !examenVoorbij(e) ? knop('knop stil', () => { sluitDetail(); verbergExamen(e); }, 'Geen examen') : null, klaarKnop, taak && !toets && !e.klaar && !e.groepTaak && kanLeren() ? knop('knop stil', () => leerNu(e), 'Focus') : null, wijzigKnop(e)] };
}
const detailLes = b => toonInfo(lesInfo(b));
const detailItem = e => toonInfo(itemInfo(e));

// ---------- week op een liggende gsm ----------
function weekKlein() {
  const dagen = dagenVan(maandagVan(dagKeuze())).map(x => dagInhoud(x.d)), S = uurSchaal(dagen.flatMap(x => x.blokken), lesuren(), innerHeight - 90, true), n = el('div', 'lweek'); n.style.setProperty('--n', dagen.length);
    n.append(...dagen.map(x => { const k = knop('', () => BEKIJK || bewerk('agenda', null, { soort: 'taak', van: dagVan(x.d) }), hoofd(weekdag(x.d)).slice(0, 2) + ' ' + x.d.getDate()); zegNaam(k, volDatum(x.d)); return el('div', 'lwkop' + (isVandaag(x.d) ? ' nu' : ''), k, ...x.los.map(losPil)); }));
  if (!S) n.append(...dagen.map(x => el('div', 'lwvrij', x.vrij ? x.vrij.naam : 'Vrij')));
  else n.append(...dagen.map(x => {
    if (!x.blokken.length) return el('div', 'lwvrij', x.vrij ? x.vrij.naam : 'Vrij');
    const plek = banen(x.blokken), kol = el('div', 'lwdag', ...x.blokken.map(b => {
      const { baan, n: k } = plek.get(b), y = S.op(b.van), hoog = S.op(b.tot) - y, naam = (b.les.vak ? kortVak(b.les.vak) : blokNaam(b)).replace(/^Lichamelijke opvoeding$/i, 'LO'), voorbij = x.d < dag0(new Date()) || (isVandaag(x.d) && nuMin() >= b.tot), t = knop('lwles' + (isToetsBlok(b) ? ' toets_' : '') + (voorbij ? ' voorbij' : ''), openBlok(b), el('b', naam.length > 12 ? 'lang_' : '', naam), el('span', '', klok(b.van)));
      Object.assign(t.style, { top: y + 'px', height: hoog - 3 + 'px', left: `${baan / k * 100}%`, width: `calc(${100 / k}% - ${k > 1 ? 2 : 0}px)` }); zegNaam(t, blokNaam(b), plaats(b.les.lokaal)); metMenu(t, () => blokActies(b)); return vakKleur(t, b.les.vak || '');
    })); kol.style.height = S.hoog + 'px'; return kol;
  }));
  return veeg(n, stapWeek_);
}

// ---------- dag op de gsm ----------
function dagBeeld() {
  const d = dagKeuze(), x = dagInhoud(d), nu = isVandaag(d), m = nuMin(), voorbij = nu ? x.blokken.filter(b => b.tot <= m) : [], rest = x.blokken.filter(b => !voorbij.includes(b)), uit = [];
  if (x.vrij && !x.blokken.length) { const volg = volgendeSchooldag(); uit.push(el('div', 'vrijkaart', icoonTegel('zon', 'groot'), el('div', '', el('b', '', x.vrij.naam), el('span', '', volg ? `Weer les op ${dagNaam(volg.d)}` : 'Geen lessen')))); if (volg) uit.push(knop('knop stil', () => { naarDag(volg.d); teken(); }, `Bekijk ${dagNaam(volg.d)}`)); }
  if (voorbij.length) uit.push(el('div', 'voorbijkaart', ...voorbij.map(b => { const k = knop('', openBlok(b), b.les.vak ? vakTegel(b.les.vak) : icoonTegel('kalender'), el('b', 'groei knip', blokNaam(b)), el('span', '', 'voorbij')); return metOpen(k, 'l' + b.les.id, openBlok(b)); })));
  uit.push(...rest.map(b => dagTegel(b, nu && m >= b.van)));
  if (!x.blokken.length && !x.vrij) uit.push(el('div', 'leegvak open_', leegTekening('agenda'), el('b', '', 'Geen lessen'), el('p', '', x.alles.length ? 'Er staan wel toetsen of taken hieronder.' : 'Er zijn geen lessen op deze dag.')));
  const taken = x.taken, ander = x.los.filter(e => e.soort !== 'taak');
  const onder = [ander.length ? deel('Ook deze dag', '', ...ander.map(e => rij_(e.vak ? vakTegel(e.vak) : icoonTegel('kalender'), e.naam || e.vak || e.type || 'Activiteit', e.heleDag ? 'Hele dag' : tijdvak(e), null, () => detailItem(e)))) : null,
    taken.length || !x.vrij ? deel(nu ? 'Voor vandaag' : 'Voor deze dag', BEKIJK ? '' : deelKnop('+ Taak', () => bewerk('agenda', null, { soort: 'taak', van: dagVan(d) })), ...(taken.length ? taken.map(taakRijKort) : [el('p', 'stil_', 'Geen toetsen of taken voor deze dag.')])) : null];
  return veeg(el('div', 'dagvlak', el('div', 'daglessen', ...uit), ...onder.filter(Boolean)), stapDag);
}
const dagVan = d => { const x = new Date(d); x.setHours(8, 25, 0, 0); return x.toISOString(); };
// Een les op de gsm. Tikken klapt ze open, met wat je ervoor nodig hebt.
function dagTegel(b, bezig) {
  const soort = soortBlok(b), toets = isToetsBlok(b), open = lesOpen === 'l' + b.les.id, merk = merkVan(b), id = 'les' + b.les.id;
  const kop = knop('dagtegelkop', () => { if (soort !== 'les' && soort !== 'examen') return openBlok(b)(); klap(tegel_, kop, 'l' + b.les.id, () => dagTegelMeer(b)); },
    b.les.vak ? vakTegel(b.les.vak, soort === 'leer') : icoonTegel('kalender'), el('span', 'groei', el('b', '', b.examen && b.les.vak ? kortVak(b.les.vak) : merk ? blokNaam(b).replace(/^Lichamelijke opvoeding$/i, 'LO') : blokNaam(b)), el('span', 'knip', [soort === 'leer' ? 'Leren, ' + duurKort(b.leer.min) : plaats(b.les.lokaal), bezig ? nogTijd(b.tot - nuMin()) : soort === 'leer' ? vakKaal(b.les.vak) : b.les.vak && b.les.naam].filter(Boolean).join(', '))), merk ? el('span', 'merkje' + (/Toets|Examen/.test(merk) ? ' m-toets' : ''), merk) : null, el('span', 'tijden', el('b', '', klok(b.van)), klok(b.tot)));
  if (soort === 'les' || soort === 'examen') kop.setAttribute('aria-expanded', open);
  const tegel_ = el('div', ['dagtegel', toets && 'toets_', bezig && 'bezig', soort === 'leer' && 'leer', soort === 'afspraak' && 'afspraak', open && 'open'].filter(Boolean).join(' '), kop);
  vakKleur(tegel_, b.les.vak || ''); tegel_.dataset.les = id; metMenu(tegel_, () => blokActies(b));
  tegel_._dicht = maakDicht(tegel_, kop); if (open) { tegel_.classList.add('klapt'); tegel_.append(dagTegelMeer(b)); }
  if (bezig) { const l = el('span', 'nustreep' + lijnKlas(b), el('b', '', klok(nuMin()))), deel_ = (nuMin() - b.van) / (b.tot - b.van); l.style.setProperty('--p', deel_); l.setAttribute('aria-hidden', 'true'); tegel_.append(el('span', 'nubaan', l)); }
  return tegel_;
}
// Uur, lokaal en leerkracht staan altijd bovenaan, bij een les en bij een taak.
const feiten = l => { const x = l.filter(([, v]) => v); return x.length ? el('dl', 'feiten', ...x.map(([n, v]) => el('div', '', el('dt', '', n), el('dd', '', v)))) : null; };
const meerRijen = l => { const x = l.filter(([, v]) => v); return x.length ? el('dl', '', ...x.map(([n, v]) => el('div', '', el('dt', '', n), el('dd', '', v)))) : null; };
const naarNotitie = info => { toonInfo(info); const i = $('venster').querySelector('.detaillijf textarea'); i?.focus(); i?.scrollIntoView({ block: 'center' }); };
function dagTegelMeer(b) {
  const e = b.les, uniek = s => [...new Set(b.alle.map(x => x[s]).filter(Boolean))].join(', '), toets = b.examen ? e : b.taken.find(t => soortTaak(t) === 'Toets' && !t.klaar), g = toets ? Math.round(geleerdVoor(toets.id) / 60) : 0;
  const v = e.vak && lijst('vak').find(x => vakSleutel(x.naam) === vakSleutel(e.vak)), bst = v && aan('vakken') && lijst('bestand').some(f => f.vak === v.id && veilig(f.url));
  return el('div', 'dagmeer', el('div', '', feiten([['Uur', `${klok(b.van)} tot ${klok(b.tot)}`], ['Lokaal', plaats(uniek('lokaal')).replace(/^Lokaal /, '')], ['Leerkracht', uniek('leerkracht')]]),
    meerRijen([['Onderwerp', uniek('naam')], ['Geleerd', toets && kanLeren() ? (g ? duurKort(g) : 'Nog niets') : ''], ['Notitie', inst.lesnotitie?.[e.id]]]), ...b.taken.map(t => taakRij(t, true, true)),
    el('div', 'dagmeerknoppen', toets && kanLeren() ? knop('', () => leerNu(toets), 'Leren') : null, BEKIJK || soortBlok(b) !== 'les' ? null : knop('', () => naarNotitie(lesInfo(b)), 'Notitie'), bst ? knop('', () => naarBestanden(v), 'Bestanden') : null, knop('', openBlok(b), 'Meer'))));
}
function taakMeer(t, kort) {
  const toets = isToets(t), uur_ = t.heleDag ? '' : uur(t.van) + (kort && metDuur(t) ? ' tot ' + uur(t.tot) : '');
  return el('div', 'dagmeer taakmeer', el('div', '', feiten([kort && uur_ ? ['Uur', uur_] : ['Wanneer', hoofd([dagTekst(t.van), uur_].filter(Boolean).join(' '))], ['Lokaal', t.lokaal && plaats(t.lokaal).replace(/^Lokaal /, '')], ['Leerkracht', t.leerkracht]]),
    meerRijen([['Omschrijving', t.beschrijving && String(t.beschrijving).slice(0, 300)], ['Notitie', inst.lesnotitie?.[t.id]]]),
    el('div', 'dagmeerknoppen', !t.klaar && !t.groepTaak && kanLeren() ? knop('', () => leerNu(t), toets ? 'Leren' : 'Focus') : null, BEKIJK || t.groepTaak ? null : knop('', () => naarNotitie(itemInfo(t)), 'Notitie'), knop('', () => detailItem(t), 'Meer'))));
}
// Een les of taak openklappen op gsm. Er staat er één tegelijk open, en wat eronder staat glijdt mee.
// Van een tegel die van vorm wisselt, blijft een afdruk liggen: die krimpt of vervaagt tot de nieuwe vorm er staat, zodat er nooit iets ineens verdwijnt.
function klapGeest(n) { const r = n.getBoundingClientRect(), g = n.cloneNode(true); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.removeAttribute('data-flip'); g.classList.add('klapgeest'); g.inert = true; g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); return { n, r, g, delen: Object.fromEntries(['.vinkje', '.rijtekst>b', '.rijtekst>span', '.merkje'].map(k => { const d = n.querySelector(':scope>' + k); return [':scope>' + k, d && klapPlek(n, d)]; })) }; }
// Waar een stukje in zijn tegel staat, los van elke beweging (een rechts uitgelijnd merkje houdt zijn plaats).
const klapPlek = (n, d) => { const a = n.getBoundingClientRect(), b = d.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top }; };
function klap(n, kop, sleutel, meer) {
  const open = !n.classList.contains('open'), oud = open ? $('scherm').querySelector('.klapt.open') : null, tegels = [oud, n].filter(Boolean), geesten = rustig() ? [] : tegels.map(t => { vlakWeg(t); return klapGeest(t); }), s = schuiver(); lesOpen = open ? sleutel : null;
  tegels.forEach(t => t.classList.add('klapwissel')); setTimeout(() => tegels.forEach(t => t.classList.remove('klapwissel')), GEWOON);
  glijMee(tegels, () => {
    oud?._dicht(); n._dicht(); if (open) { n.classList.add('klapt', 'open'); kop.setAttribute('aria-expanded', 'true'); n.append(meer()); }
    // De pagina schuift meteen naar haar nieuwe plaats en glijdt dan mee: één beweging in plaats van twee na elkaar.
    const q = n.getBoundingClientRect(), over = open ? q.bottom + 12 - (innerHeight - ruimteOnder()) : 0, hoog = q.top - ($('kop').classList.contains('klein') ? 0 : 60), max = s.scrollHeight - s.clientHeight, naar = Math.min(max, s.scrollTop + Math.max(0, Math.min(over, Math.max(0, hoog)))); if (Math.abs(naar - s.scrollTop) >= 1) s.scrollTop = naar;
    for (const g of geesten) g.q = g.n.getBoundingClientRect();
  });
  for (const { n: t, r, g, q, delen } of geesten) {
    const opt = { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' }, rand = t.classList.contains('toets_') ? 6 : 0, rond = `round ${parseFloat(getComputedStyle(g.classList.contains('open') ? g : t).borderRadius) + rand || 20}px`, knip = onder => `inset(${-rand}px ${-rand}px ${Math.max(0, onder) - rand}px ${-rand}px ${rond})`, van = { transform: 'none' }, tot = { transform: `translate(${q.left - r.left}px,${q.top - r.top}px)` }, rij = t.classList.contains('taakrij'); document.body.append(g);
    if (t === n && open) { t.animate([{ clipPath: knip(q.height - r.height) }, { clipPath: knip(0) }], opt); if (rij) t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TIK, easing: 'linear' }); t.querySelector('.dagmeer>div')?.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], opt); g.animate([van, tot], opt); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TIK, easing: 'linear', fill: 'forwards' }).onfinish = () => g.remove(); }
    else { g.animate([{ ...van, clipPath: knip(0), opacity: 1 }, { opacity: 1, offset: .7 }, { ...tot, clipPath: knip(r.height - q.height), opacity: 0 }], { ...opt, fill: 'forwards' }).onfinish = () => g.remove(); if (rij) t.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], opt); }
    // Vinkje, titel, zin en merkje van de oude en de nieuwe vorm schuiven samen naar hun plaats: zo zie je ze nooit dubbel.
    if (rij) for (const k in delen) { const a = g.querySelector(k), b = t.querySelector(k), o = delen[k]; if (!a || !b || !o) continue; const nu = klapPlek(t, b), dx = nu.x - o.x, dy = nu.y - o.y; a.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px)` }], { ...opt, fill: 'forwards' }); b.animate([{ transform: `translate(${-dx}px,${-dy}px)` }, { transform: 'none' }], opt); }
    setTimeout(() => g.remove(), GEWOON + 200);
  }
}
const ruimteOnder = () => { const m = $('menu'); return m.offsetHeight ? Math.max(0, ...[m, $('snelplus')].filter(n => n.offsetHeight).map(n => innerHeight - n.getBoundingClientRect().top)) : 0; };
const maakDicht = (n, kop) => () => { n.classList.remove('open'); kop.setAttribute('aria-expanded', 'false'); n.querySelector(':scope>.dagmeer')?.remove(); };
// Alles wat na deze blokken komt, glijdt naar zijn nieuwe plek. Zit een blok in een ander dat ook schuift, dan telt enkel het verschil.
function glijMee(blokken, doe_) {
  const na = new Set(); for (const b of blokken) for (let n = b; n && n.id !== 'scherm'; n = n.parentElement) for (let m = n.nextElementSibling; m; m = m.nextElementSibling) na.add(m);
  for (const b of blokken) na.add(b); for (const w of ['kop', 'scherm']) na.add($(w)); const voor = new Map([...na].map(n => [n, n.getBoundingClientRect()])); doe_(); if (rustig()) return;
  const weg = new Map([...voor].filter(([n]) => n.isConnected).map(([n, r]) => { const q = n.getBoundingClientRect(); return [n, [r.left - q.left, r.top - q.top]]; }));
  for (const [n, [x, y]] of weg) { let o = n.parentElement; while (o && !weg.has(o)) o = o.parentElement; const [ox, oy] = o ? weg.get(o) : [0, 0], dx = x - ox, dy = y - oy; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)' }); }
}

// ---------- maand ----------
function maandBeeld() {
  const eerste = maandStart(), t = toont(), gsm = smal(), start = maandagVan(eerste), eind = new Date(eerste.getFullYear(), eerste.getMonth() + 1, 0), weken = Math.ceil((Math.round((eind - start) / 864e5) + 1) / 7), periodes = vrijPeriodes(), alles = zichtbareAgenda().filter(e => (e.soort === 'taak' || e.soort === 'andere') && !isVrijItem(e) && toonItem(e, t)), lang_ = e => e.soort === 'andere' && !isExamenNu(e) && e.tot && dag0(new Date(new Date(e.tot) - 1)) > dag0(e.van), banden = alles.filter(lang_).sort((a, b) => new Date(a.van) - new Date(b.van));
  const raster = el('div', 'maand'); raster.style.setProperty('--w', weken); raster.append(...['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Za', 'Zo'].map(n => el('span', 'maandkop', gsm ? n.slice(0, 2) : n)));
  let vorigVrij = null;
  for (let i = 0; i < weken * 7; i++) {
    const d = plusDagen(start, i), vrij = vrijOp(d, periodes), in_ = d.getMonth() === eerste.getMonth(), gezien = new Set(), l = alles.filter(e => !lang_(e) && opDag(e, d)).filter(e => { const s = isExamenNu(e) ? 'x' + e.vak : e.id; if (gezien.has(s)) return false; gezien.add(s); return true; }).sort((a, b) => isToets(b) - isToets(a) || new Date(a.van) - new Date(b.van)), leer = leerOp(d);
    const open = () => { if (gsm) { naarDag(d); schuif = 0; agBeeld = 'week'; zetBewaard('gradus-agenda', { beeld: 'week' }); teken(); naarHoogte(0); } else { naarDag(d); zetBeeld('week'); } };
    const klas = 'maanddag' + (in_ ? '' : ' buiten') + (vrij ? ' vrij' : '') + (isVandaag(d) ? ' nu' : '') + (i % 7 > 4 ? ' we' : ''), naam = [volDatum(d), vrij?.naam, telItems(l), leer.length && telTekst(leer.length, 'studiemoment', 'studiemomenten')].filter(Boolean).join(', '), alles_ = [...l.map(losPil), ...leer.map(leerPil)];
    if (gsm) { const k = knop(klas, open, el('b', '', d.getDate()), el('i', 'stippen', ...[...l.filter(nogOpen).map(e => vakKleur(el('i', isToets(e) ? 'vol' : ''), e.vak)), ...leer.map(leerStip)].slice(0, 3))); zegNaam(k, naam); raster.append(k); }
    else {
      const nr = knop('maandnr', open, d.getDate()); zegNaam(nr, 'open de week van ' + naam);
      const c = el('div', klas, nr, vrij && (vrij.naam !== vorigVrij || i % 7 === 0) ? el('span', 'maandvrij', vrij.naam) : null, ...banden.filter(e => opDag(e, d)).slice(0, 2).map(e => { const begin = tijdVan(e).dag === +d, eind_ = +dag0(new Date(new Date(e.tot) - 1)) === +d, k = knop('maandband' + (begin || i % 7 === 0 ? ' begin' : '') + (eind_ || i % 7 === 6 ? ' eind' : ''), () => detailItem(e), begin || i % 7 === 0 ? el('span', '', e.naam || e.type) : ''); k.setAttribute('aria-label', e.naam || e.type || 'Activiteit'); if (!(begin || i % 7 === 0)) k.tabIndex = -1; return k; }), ...alles_.slice(0, alles_.length > 3 ? 2 : 3), alles_.length > 3 ? knop('losmeer', open, `en nog ${alles_.length - 2}`) : null);
      c.onclick = e => { if (e.target === c) open(); }; raster.append(c);
    }
    vorigVrij = vrij?.naam;
  }
  if (!gsm) return raster;
  const nu = dag0(new Date()), vanaf = maandNr === 0 ? nu : eerste, l = alles.filter(e => e.soort === 'taak' && nogOpen(e) && new Date(e.van) >= vanaf && new Date(e.van) <= plusDagen(eind, 1));
  return veeg(el('div', 'dagvlak maandvlak', raster, deel(maandNr === 0 ? 'Nog deze maand' : 'In deze maand', '', ...(l.length ? l.slice(0, 12).map(taakRij) : [el('p', 'stil_', 'Geen toetsen of taken.')]))), stapMaand);
}

// ---------- lijst ----------
let kiesAan = null, lijstAlles = false; // kiesAan: null, of een Set met wat je aanduidde
function lijstItems() {
  const nu = dag0(new Date()), t = toont(), exp = aan('examens') ? examenPeriodes() : [], gezien = new Set();
  return zichtbareAgenda().filter(e => { const x = alsExamen(e, exp); if (e.soort !== 'taak' && !x) return false; if (x) { const s = 'x' + e.vak + dagSleutel(e.van); if (gezien.has(s)) return false; gezien.add(s); } const d = dag0(e.van); return d >= nu ? toonItem(e, t) && (t.klaar || nogOpen(e)) : e.soort === 'taak' && !x && !alGeweest(e) && toonItem(e, t) && !e.klaar && nu - d <= 14 * 864e5; });
}
const lijstFilter = l => { const t = toont(); if (t.vak) l = l.filter(e => e.vak === t.vak); return l; };
function lijstBeeld() {
  const alle = lijstItems(), t = toont(), l = lijstFilter(alle), nu = dag0(new Date()), wk = maandagVan(new Date()), gsm = smal(), vakken = [...new Set(alle.map(e => e.vak).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  if (t.vak && !vakken.includes(t.vak)) vakken.push(t.vak);
  const SORTEER = { datum: 'Op datum', vak: 'Per vak', soort: 'Per soort' }, groepen = new Map(), zet = (g, e) => groepen.set(g, [...(groepen.get(g) || []), e]);
  if (t.sorteer === 'vak') l.slice().sort((a, b) => (a.vak || 'zz').localeCompare(b.vak || 'zz', 'nl')).forEach(e => zet(vakKaal(e.vak) || 'Zonder vak', e));
  else if (t.sorteer === 'soort') { for (const [s, n] of [['Toets', 'Toetsen'], ['Taak', 'Taken'], ['To-do', 'To-do'], ['Meebrengen', 'Meebrengen']]) l.filter(e => (e.soort === 'taak' ? soortTaak(e) : 'Toets') === s).forEach(e => zet(n, e)); }
  else l.forEach(e => { const d = dag0(e.van), w = Math.round((maandagVan(d) - wk) / 6048e5); zet(d < nu ? 'Achterstallig' : w === 0 ? 'Deze week' : w === 1 ? 'Volgende week' : w <= 5 ? 'Week van ' + maandagVan(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' }) : 'Later', e); });
  const menuKnop = (tekst, acties) => { const k = knop('kiesknop', () => { if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), acties(), k); }, tekst, ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-haspopup', 'menu'); return k; };
  const balk = el('div', 'lijstbalk', menuKnop(SORTEER[t.sorteer], () => Object.entries(SORTEER).map(([s, n]) => [n, () => zetToont({ sorteer: s })])), vakken.length > 1 ? menuKnop(t.vak ? vakKaal(t.vak) : 'Vak', () => [['Alle vakken', () => zetToont({ vak: '' })], ...vakken.map(v => [vakKaal(v), () => zetToont({ vak: v })])]) : null,
    gsm ? menuKnop(!t.toets ? 'Enkel taken' : !t.taak ? 'Enkel toetsen' : 'Soort', () => [['Toetsen en taken', () => zetToont({ toets: true, taak: true })], ['Enkel toetsen', () => zetToont({ toets: true, taak: false })], ['Enkel taken', () => zetToont({ toets: false, taak: true })], [t.klaar ? 'Afgewerkte items verbergen' : 'Afgewerkte items tonen', () => zetToont({ klaar: !t.klaar })]]) : null,
    BEKIJK || !l.length ? null : knop('kiesknop kies' + (kiesAan ? ' aan' : ''), () => { kiesAan = kiesAan ? null : new Set(); teken(); }, kiesAan ? 'Annuleren' : 'Selecteren'));
  let over = lijstAlles ? Infinity : 40;
  const delen = [...groepen].map(([g, xs]) => { const toon = xs.slice(0, Math.max(0, over)); over -= toon.length; return toon.length ? deel(g, String(xs.length), ...toon.map(gsm && !kiesAan ? taakRij : lijstRij)) : null; }).filter(Boolean);
  const leeg_ = !l.length ? el('div', 'leegvak open_', leegTekening('agenda'), el('b', '', 'Geen openstaande taken'), el('p', '', t.vak || !t.toets || !t.taak ? 'Geen resultaten voor deze selectie. Pas de filters aan.' : 'Alle toetsen en taken zijn afgewerkt.'), BEKIJK || t.vak ? null : knop('knop', () => bewerk('agenda', null, { soort: 'taak' }), '+ Taak')) : null;
  return el('div', 'lijstvlak', balk, leeg_, ...delen, l.length > 40 && !lijstAlles ? knop('knop stil', () => { lijstAlles = true; teken(); }, `Toon alle ${l.length}`) : null, kiesAan ? kiesBalk(l) : null);
}
function lijstRij(e) {
  const toets = isToets(e), x = e.soort !== 'taak', soort = x ? 'Examen' : soortTaak(e), g = Math.round(geleerdVoor(e.id) / 60), plan = leerBlokken().filter(l => l.t === e.id && new Date(l.van) > new Date());
  const status = e.klaar && !isToetsTaak(e) ? 'Klaar' : g ? `${duurKort(g)} geleerd` : plan.length ? 'Leren ingepland' : toets && !e.klaar ? 'Nog niet begonnen' : '';
  let v; const gekozen = kiesAan?.has(e.id);
  if (kiesAan) { v = knop('vinkje kies' + (gekozen ? ' aan' : ''), () => { gekozen ? kiesAan.delete(e.id) : kiesAan.add(e.id); teken(); }, teken_('vink')); v.setAttribute('role', 'checkbox'); v.setAttribute('aria-checked', !!gekozen); v.setAttribute('aria-label', titelTaak(e) + ' aanduiden'); v.dataset.blijf = 'k' + e.id; }
  else if (x) v = el('span', 'vinkplek'); else v = taakRij(e).querySelector('.vinkje');
  const rij = el('div', 'taakrij lijstrij' + (e.klaar && !isToetsTaak(e) ? ' af' : ''), v, vakTegel(e.vak || e.naam), knop('groei rijtekst', kiesAan ? () => v.click() : () => detailItem(e), el('b', '', x ? examenTitel(e) : titelTaak(e)), el('span', 'knip', vakKaal(e.vak) || ' ')), el('span', 'merkvak', isToetsTaak(e) ? toetsMerk(e) : el('span', 'merkje s-' + soort.toLowerCase(), soort)), el('b', 'lijstdag', hoofd(dagTekst(e.van)) + (e.heleDag ? '' : ' ' + uur(e.van))), el('span', 'lijststatus', status), x ? el('span', 'vinkplek') : meerKnop(() => taakActies(e), titelTaak(e)));
  if (e.rij?.id !== undefined) rij.dataset.flip = 'k' + e.rij.id;
  return metOpen(metMenu(vakKleur(rij, e.vak), () => x ? [['Openen', () => detailItem(e)]] : taakActies(e)), 'a' + e.id, () => detailItem(e));
}
function kiesBalk(l) {
  const w = l.filter(e => kiesAan.has(e.id)), taken = w.filter(e => e.soort === 'taak'), leer = w.filter(e => isToets(e) && !e.groepTaak), eigen = w.length && w.every(e => e.rij && !e.rij.bron && !e.groepTaak);
  const k = (klas, ic, naam, kan, f) => { const b = knop(klas, f, ikoon(ic), naam); b.disabled = !kan; return b; }, stop = () => { kiesAan = null; };
  if (!w.length) return el('div', 'kiesbalk leeg_', el('b', '', 'Selecteer een of meer items'));
  return el('div', 'kiesbalk', el('b', '', w.length + ' aangeduid'),
    k('groen', TEKEN.vink, 'Klaar', taken.length, () => { stop(); vinkAf(taken, true, taken.length + ' afgevinkt.'); }),
    kanLeren() ? k('blauw', TEKEN.klok, 'Inplannen', leer.length, () => { stop(); planLeren(leer); }) : null,
    k('wit', TEKEN.kalender, 'Verplaatsen', eigen, () => verplaatsVenster(w)));
}

addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { if (typeof geladen !== 'undefined' && geladen && scherm === 'agenda' && !smal() && !document.querySelector('dialog[open]') && !$('scherm').contains(document.activeElement?.matches?.('textarea,input') ? document.activeElement : null)) tekenInhoud(); }, 150); }; })());
